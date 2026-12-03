/**
 * RI³ · contact without a backend.
 *
 * A contact form here writes an email in the visitor's own mail program: it
 * builds a `mailto:` address with the subject and the message filled in and
 * opens it. Nothing is sent to any server and no third-party form service is
 * used. A page cannot know whether a mail program answered (a shared computer,
 * a browser with no handler, a "choose an app" dialog the visitor cancelled),
 * so after every submit a visible fallback shows the address with a copy
 * button, and a second button copies the whole message.
 *
 *   import { bindContactForm, composeMailto, CONTACT_EMAIL } from '/src/shared/contact.js';
 *
 *   bindContactForm(document.querySelector('#contacto'), {
 *     to: CONTACT_EMAIL,
 *     subjectPrefix: '[RI³ web]',
 *   });
 *
 * The form needs nothing special: real <label>s, `name` on every control,
 * `required` where it applies. Optional hooks:
 *   - a control named "subject" or "asunto" (or with data-subject) feeds the subject line;
 *   - data-label="..." on a control overrides the label used in the message
 *     (without it, the <label>'s own words are used, leaving out hints,
 *     "required"/"optional" notes, aria-hidden marks and visually hidden text);
 *   - an element with [data-contact-status] receives the status text (else one is added);
 *   - an element with [data-contact-fallback] is used as the fallback panel (else one is added).
 *
 * Messages already on screen (the status line, the errors, the fallback
 * panel) follow a change of language while they show.
 */

/** The network's coordination address. */
export const CONTACT_EMAIL = 'coordinacion@redinternacionalbiomimesis.org';

const enc = (value) => encodeURIComponent(String(value)).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** RFC 6068 wants CRLF line breaks in a mailto body. */
const crlf = (text) => String(text).replace(/\r\n|\r|\n/g, '\r\n');

function fieldLines(fields) {
  if (!fields) return [];
  const pairs = Array.isArray(fields)
    ? fields.map((item) => (Array.isArray(item) ? item : [item?.label, item?.value]))
    : Object.entries(fields);
  const lines = [];
  for (const [label, raw] of pairs) {
    const value = raw == null ? '' : String(raw).trim();
    if (!value) continue;
    const name = label == null ? '' : String(label).trim().replace(/[:\s*]+$/, '');
    // a long or multi-line answer goes under its label, not beside it
    if (!name) lines.push(value, '');
    else if (value.includes('\n') || value.length > 90) lines.push(`${name}:`, value, '');
    else lines.push(`${name}: ${value}`);
  }
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/**
 * The plain-text body a set of fields makes (also used for "copy message").
 * @param {object|Array} fields `{ Label: value }`, or `[[label, value], ...]`, or `[{ label, value }, ...]`
 * @param {string} [body] free text put before the fields
 * @returns {string}
 */
export function composeBody(fields, body = '') {
  const parts = [];
  if (body && String(body).trim()) parts.push(String(body).trim(), '');
  parts.push(...fieldLines(fields));
  return parts.join('\n').trim();
}

/**
 * A correct, encoded `mailto:` URL.
 *
 * @param {object} options
 * @param {string|string[]} options.to one address or several
 * @param {string} [options.subject]
 * @param {object|Array} [options.fields] `{ Label: value }`, `[[label, value], ...]` or `[{ label, value }, ...]`;
 *   each becomes a "Label: value" line of the body, empty ones are left out
 * @param {string} [options.body] free text put before the fields
 * @param {string|string[]} [options.cc]
 * @param {string|string[]} [options.bcc]
 * @returns {string}
 */
export function composeMailto({ to, subject = '', fields, body = '', cc, bcc } = {}) {
  const list = (value) =>
    (Array.isArray(value) ? value : [value])
      .filter(Boolean)
      .map((address) => enc(String(address).trim()).replace(/%40/g, '@'))
      .join(',');
  const params = [];
  if (cc) params.push(`cc=${list(cc)}`);
  if (bcc) params.push(`bcc=${list(bcc)}`);
  const cleanSubject = String(subject).replace(/\s+/g, ' ').trim();
  if (cleanSubject) params.push(`subject=${enc(cleanSubject)}`);
  const text = composeBody(fields, body);
  if (text) params.push(`body=${enc(crlf(text))}`);
  return `mailto:${list(to)}${params.length ? `?${params.join('&')}` : ''}`;
}

/* ----------------------------------------------------------------- the form */

const LABELS = {
  es: {
    required: 'Este campo es obligatorio.',
    email: 'Escribe un correo válido, por ejemplo nombre@universidad.edu.',
    invalid: 'Revisa este campo.',
    summary: 'Falta completar algún campo. Revisa los marcados.',
    opening: 'Abriendo tu programa de correo…',
    opened: 'Si tu programa de correo se abrió, el mensaje está listo: revísalo y envíalo desde ahí.',
    fallbackTitle: '¿No se abrió tu programa de correo?',
    fallbackText: 'Escríbenos directamente a esta dirección. Puedes copiarla, y copiar también el mensaje que acabas de escribir.',
    copy: 'Copiar dirección',
    copyMessage: 'Copiar mensaje',
    copied: 'Copiado',
    copyFailed: 'No se pudo copiar. Selecciona el texto y cópialo a mano.',
    retry: 'Intentar abrir de nuevo',
    yes: 'Sí',
  },
  en: {
    required: 'This field is required.',
    email: 'Enter a valid email, for example name@university.edu.',
    invalid: 'Check this field.',
    summary: 'Some fields are missing. Check the ones marked.',
    opening: 'Opening your mail program…',
    opened: 'If your mail program opened, the message is ready there: review it and send it from there.',
    fallbackTitle: 'Did your mail program not open?',
    fallbackText: 'Write to us directly at this address. You can copy it, and copy the message you just wrote as well.',
    copy: 'Copy address',
    copyMessage: 'Copy message',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the text and copy it by hand.',
    retry: 'Try opening again',
    yes: 'Yes',
  },
};

/** Copy text to the clipboard. Resolves true when it worked. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older browsers, or a page that is not in a secure context
    const focused = document.activeElement;
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      // 16px: iOS does not zoom into it
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.append(area);
      area.select();
      area.setSelectionRange(0, area.value.length); // select() alone selects nothing on iOS
      const ok = document.execCommand('copy');
      area.remove();
      if (focused && typeof focused.focus === 'function') focused.focus({ preventScroll: true });
      return ok;
    } catch {
      return false;
    }
  }
}

// what a label holds besides its name: the control, hints, "required" and
// "optional" notes, marks for the eye only and words for screen readers only
const NOT_NAME = 'input,select,textarea,button,output,small,.hint,[data-hint],[aria-hidden="true"],.visually-hidden,.sr-only,[hidden]';
const NOTE_CLASS = /(^|[_-])(req|required|opt|optional|hint|help|note)$/;

function nameText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  if (node.matches(NOT_NAME) || [...node.classList].some((c) => NOTE_CLASS.test(c))) return '';
  return [...node.childNodes].map(nameText).join(' ');
}

function labelOf(control) {
  if (control.dataset.label) return control.dataset.label;
  const label = control.labels && control.labels[0];
  if (label) {
    // the label's own words, at any depth, without the notes nested in it
    const text = [...label.childNodes]
      .map(nameText)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*\((?:obligatori[oa]|opcional|required|optional)\)\s*$/i, '');
    if (text) return text.replace(/[:*\s]+$/, '');
  }
  return control.getAttribute('aria-label') || control.name;
}

/**
 * Wire a form to the visitor's mail program.
 *
 * On submit it checks the required fields (and email formats), shows an
 * error under each field that fails and moves the focus to the first, then
 * builds the mailto and opens it, and shows the fallback panel: a page cannot
 * tell whether a mail program answered (a cancelled "choose an app" dialog
 * blurs the window just as a mail program does).
 *
 * @param {HTMLFormElement} form
 * @param {object} options
 * @param {string|string[]} options.to
 * @param {string} [options.subjectPrefix] put before the subject, e.g. "[RI³ web]"
 * @param {'es'|'en'|(() => string)} [options.lang] language of the messages (default: <html lang>); a function is read at each submit
 * @param {object} [options.labels] override any message (see LABELS in this file), per language: `{ es: {...}, en: {...} }`
 * @param {'always'|'auto'} [options.fallback='always'] 'always' shows the fallback panel after every
 *   submit; 'auto' (the old guess) shows it only when the window did not blur or hide within the delay
 * @param {number} [options.fallbackDelay=1400] ms to wait for a sign of a mail program (the status line, and 'auto')
 * @param {(detail: {url: string, subject: string, body: string}) => void} [options.onCompose] called just before the mailto opens
 * @returns {{ destroy: () => void, showFallback: () => void, compose: () => {url: string, subject: string, body: string} }}
 */
export function bindContactForm(form, options = {}) {
  const {
    to = CONTACT_EMAIL,
    subjectPrefix = '',
    fallback = 'always',
    fallbackDelay = 1400,
    onCompose,
  } = options;
  const address = Array.isArray(to) ? to.join(', ') : to;
  const text = () => {
    const lang = typeof options.lang === 'function' ? options.lang() : options.lang || document.documentElement.lang;
    const key = String(lang || 'es').slice(0, 2) === 'en' ? 'en' : 'es';
    return { ...LABELS[key], ...(options.labels && options.labels[key]) };
  };
  const uid = `contact-${Math.random().toString(36).slice(2, 8)}`;
  form.noValidate = true; // the browser's bubbles are replaced by messages that stay on screen

  const controls = () =>
    [...form.elements].filter(
      (el) => el.name && !el.disabled && !['submit', 'button', 'reset', 'hidden', 'file'].includes(el.type),
    );

  /* status line */
  let status = form.querySelector('[data-contact-status]');
  if (!status) {
    status = document.createElement('p');
    status.className = 'contact-status';
    status.dataset.contactStatus = '';
    form.append(status);
  }
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  /* fallback panel */
  let panel = form.parentElement?.querySelector('[data-contact-fallback]') || null;
  const built = !panel;
  if (built) {
    panel = document.createElement('div');
    panel.className = 'contact-fallback';
    panel.dataset.contactFallback = '';
    panel.innerHTML =
      '<p class="contact-fallback__title" data-contact-title></p>' +
      '<p class="contact-fallback__text" data-contact-text></p>' +
      '<p class="contact-fallback__address"><a data-contact-address></a></p>' +
      '<p class="contact-fallback__actions">' +
      '<button type="button" data-contact-copy></button> ' +
      '<button type="button" data-contact-copy-message></button> ' +
      '<a data-contact-retry></a></p>';
    form.insertAdjacentElement('afterend', panel);
  }
  panel.hidden = true;
  panel.setAttribute('role', 'region');
  panel.tabIndex = -1;
  let last = { url: composeMailto({ to }), subject: '', body: '' };
  const filled = new WeakSet(); // the panel's words this file wrote (the page's own are left alone)

  const fillPanel = () => {
    const t = text();
    const set = (selector, value) => {
      const el = panel.querySelector(selector);
      if (el && (built || filled.has(el) || !el.textContent.trim())) {
        el.textContent = value;
        filled.add(el);
      }
      return el;
    };
    const title = set('[data-contact-title]', t.fallbackTitle);
    if (title) {
      title.id = title.id || `${uid}-title`;
      panel.setAttribute('aria-labelledby', title.id);
    } else {
      panel.setAttribute('aria-label', t.fallbackTitle);
    }
    set('[data-contact-text]', t.fallbackText);
    const link = panel.querySelector('[data-contact-address]');
    if (link) {
      link.textContent = address;
      if (link.tagName === 'A') link.href = composeMailto({ to });
    }
    set('[data-contact-copy]', t.copy);
    set('[data-contact-copy-message]', t.copyMessage);
    const retry = set('[data-contact-retry]', t.retry);
    if (retry && retry.tagName === 'A') retry.href = last.url;
  };

  /* status line: what it says is kept as a key, so it can be said again in another language */
  let said = null;
  const say = (key, extra = '') => {
    said = key ? { key, extra } : null;
    status.textContent = key ? `${text()[key]}${extra}` : '';
  };

  let flashTimer = 0;
  let unflash = null; // puts back the words of the button that says "Copied"
  const flash = async (button, value) => {
    const ok = await copyText(value);
    window.clearTimeout(flashTimer);
    unflash?.();
    if (!ok) {
      say('copyFailed');
      return;
    }
    say('copied', `: ${value.length > 80 ? `${value.slice(0, 77)}…` : value}`);
    const before = button.textContent;
    unflash = () => {
      unflash = null;
      // words this file wrote come back in the language of now; the page's own as they were
      if (filled.has(button)) fillPanel();
      else button.textContent = before;
    };
    button.textContent = text().copied;
    flashTimer = window.setTimeout(unflash, 1800);
  };
  const onPanelClick = (event) => {
    const copy = event.target.closest('[data-contact-copy]');
    const copyMessage = event.target.closest('[data-contact-copy-message]');
    if (copy) flash(copy, address);
    if (copyMessage) flash(copyMessage, last.subject ? `${last.subject}\n\n${last.body}` : last.body);
  };
  panel.addEventListener('click', onPanelClick);

  const showFallback = () => {
    fillPanel();
    panel.hidden = false;
  };

  /* validation */
  const errorId = (control) => `${uid}-error-${control.name.replace(/[^\w-]/g, '_')}`;
  const clearError = (control) => {
    errorKinds.delete(control);
    control.removeAttribute('aria-invalid');
    const id = errorId(control);
    document.getElementById(id)?.remove();
    const described = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter((d) => d && d !== id);
    if (described.length) control.setAttribute('aria-describedby', described.join(' '));
    else control.removeAttribute('aria-describedby');
  };
  const errorKinds = new Map(); // control -> the LABELS key of its message (null: the page's own data-error)
  const messageFor = (control) => {
    const t = text();
    const v = control.validity;
    const kind = v.valueMissing ? 'required' : v.typeMismatch && control.type === 'email' ? 'email' : control.dataset.error ? null : 'invalid';
    return { kind, message: kind ? t[kind] : control.dataset.error };
  };
  const showError = (control, message, kind = null) => {
    clearError(control);
    control.setAttribute('aria-invalid', 'true');
    const id = errorId(control);
    const note = document.createElement('p');
    note.className = 'field-error';
    note.id = id;
    note.textContent = message;
    errorKinds.set(control, kind);
    // for a group of radios or checkboxes the note goes after the group
    const anchor = control.type === 'radio' || control.type === 'checkbox' ? control.closest('fieldset, label') || control : control;
    anchor.insertAdjacentElement('afterend', note);
    control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  };
  const validate = () => {
    let first = null;
    const seenGroups = new Set();
    for (const control of controls()) {
      if (control.type === 'radio') {
        if (seenGroups.has(control.name)) continue;
        seenGroups.add(control.name);
      }
      clearError(control);
      if (control.checkValidity()) continue;
      const { kind, message } = messageFor(control);
      showError(control, message, kind);
      first = first || control;
    }
    return first;
  };
  const onInput = (event) => {
    const control = event.target;
    if (control.name && control.getAttribute('aria-invalid') === 'true' && control.checkValidity()) clearError(control);
  };
  form.addEventListener('input', onInput);
  form.addEventListener('change', onInput);

  /* compose */
  const compose = () => {
    const t = text();
    const fields = [];
    let subjectValue = '';
    const groups = new Map();
    for (const control of controls()) {
      let value;
      if (control.type === 'checkbox') {
        if (!control.checked) continue;
        value = control.value && control.value !== 'on' ? control.value : t.yes;
        // several checkboxes with one name: one line, values joined
        const same = [...form.elements].filter((el) => el.name === control.name && el.type === 'checkbox');
        if (same.length > 1) {
          const groupLabel = control.closest('fieldset')?.querySelector('legend')?.textContent.trim() || control.name;
          if (!groups.has(control.name)) {
            groups.set(control.name, fields.length);
            fields.push([groupLabel, labelOf(control)]);
          } else {
            fields[groups.get(control.name)][1] += `, ${labelOf(control)}`;
          }
          continue;
        }
      } else if (control.type === 'radio') {
        if (!control.checked) continue;
        const groupLabel = control.closest('fieldset')?.querySelector('legend')?.textContent.trim() || control.name;
        fields.push([groupLabel, labelOf(control)]);
        continue;
      } else if (control.tagName === 'SELECT') {
        value = [...control.selectedOptions].map((o) => o.textContent.trim()).filter(Boolean).join(', ');
        if (!control.value) value = '';
      } else {
        value = control.value;
      }
      if (/^(subject|asunto)$/i.test(control.name) || 'subject' in control.dataset) {
        subjectValue = String(value).trim();
        continue;
      }
      fields.push([labelOf(control), value]);
    }
    const subject = [subjectPrefix, subjectValue].filter(Boolean).join(' ').trim();
    const body = composeBody(fields);
    return { url: composeMailto({ to, subject, fields }), subject, body };
  };

  let timer = 0;
  const onSubmit = (event) => {
    event.preventDefault();
    const firstInvalid = validate();
    if (firstInvalid) {
      say('summary');
      firstInvalid.focus();
      return;
    }
    last = compose();
    onCompose?.(last);
    say('opening');
    fillPanel();

    // A mail program taking over blurs the window or hides the page, and so
    // does a "choose an app" dialog the visitor cancels: a sign, not a proof.
    // With a sign the status line says the message may be ready there; with
    // none the panel takes the focus. 'always' (the default) shows the panel
    // either way; 'auto' shows it only without a sign.
    let answered = false;
    const mark = () => {
      answered = true;
    };
    const onVisibility = () => {
      if (document.hidden) mark();
    };
    window.addEventListener('blur', mark, { once: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      window.removeEventListener('blur', mark);
      document.removeEventListener('visibilitychange', onVisibility);
      if (answered) {
        say('opened');
        if (fallback === 'always') showFallback();
      } else {
        say(null);
        showFallback();
        panel.focus({ preventScroll: false });
      }
    }, fallbackDelay);

    // some mail clients refuse very long addresses: offer the copy route at once
    if (last.url.length > 1900 || fallback === 'always') showFallback();
    window.location.href = last.url;
  };
  form.addEventListener('submit', onSubmit);

  /* a change of language: what is on screen now says it again in the new one */
  let langTimer = 0;
  const relabel = () => {
    window.clearTimeout(langTimer);
    // after the page's own handlers, so options.lang() already gives the new language
    langTimer = window.setTimeout(() => {
      if (!form.isConnected) return;
      if (said) status.textContent = `${text()[said.key]}${said.extra}`;
      for (const [control, kind] of errorKinds) {
        const note = document.getElementById(errorId(control));
        if (note && kind) note.textContent = text()[kind];
      }
      if (!panel.hidden) fillPanel();
    }, 0);
  };
  window.addEventListener('ri3:langchange', relabel);
  const langWatch = typeof MutationObserver !== 'undefined' ? new MutationObserver(relabel) : null;
  langWatch?.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  return {
    compose,
    showFallback,
    destroy() {
      window.clearTimeout(timer);
      window.clearTimeout(langTimer);
      window.clearTimeout(flashTimer);
      window.removeEventListener('ri3:langchange', relabel);
      langWatch?.disconnect();
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onInput);
      panel.removeEventListener('click', onPanelClick);
      if (built) panel.remove();
    },
  };
}
