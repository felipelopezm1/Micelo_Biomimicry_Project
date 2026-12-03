/**
 * RI³ · contact without a backend.
 *
 * A contact form here writes an email in the visitor's own mail program: it
 * builds a `mailto:` address with the subject and the message filled in and
 * opens it. Nothing is sent to any server and no third-party form service is
 * used. When no mail program answers (a shared computer, a browser with no
 * handler), a visible fallback shows the address with a copy button, and a
 * second button copies the whole message.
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
 *   - data-label="..." on a control overrides the label used in the message;
 *   - an element with [data-contact-status] receives the status text (else one is added);
 *   - an element with [data-contact-fallback] is used as the fallback panel (else one is added).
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
    opened: 'Tu programa de correo se abrió con el mensaje listo. Revísalo y envíalo desde ahí.',
    fallbackTitle: '¿No se abrió tu programa de correo?',
    fallbackText: 'Escríbenos directamente a esta dirección. Puedes copiarla, y copiar también el mensaje que acabas de escribir.',
    copy: 'Copiar dirección',
    copyMessage: 'Copiar mensaje',
    copied: 'Copiado',
    retry: 'Intentar abrir de nuevo',
    yes: 'Sí',
  },
  en: {
    required: 'This field is required.',
    email: 'Enter a valid email, for example name@university.edu.',
    invalid: 'Check this field.',
    summary: 'Some fields are missing. Check the ones marked.',
    opening: 'Opening your mail program…',
    opened: 'Your mail program opened with the message ready. Review it and send it from there.',
    fallbackTitle: 'Did your mail program not open?',
    fallbackText: 'Write to us directly at this address. You can copy it, and copy the message you just wrote as well.',
    copy: 'Copy address',
    copyMessage: 'Copy message',
    copied: 'Copied',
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
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function labelOf(control) {
  if (control.dataset.label) return control.dataset.label;
  const label = control.labels && control.labels[0];
  if (label) {
    // the label's own text, without the text of anything nested in it (hints, the control itself)
    const text = [...label.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE || (node.nodeType === Node.ELEMENT_NODE && !node.matches('input,select,textarea,small,.hint,[aria-hidden="true"]')))
      .map((node) => node.textContent)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) return text.replace(/[:*\s]+$/, '');
  }
  return control.getAttribute('aria-label') || control.name;
}

/**
 * Wire a form to the visitor's mail program.
 *
 * On submit it checks the required fields (and email formats), shows an
 * error under each field that fails and moves the focus to the first, then
 * builds the mailto and opens it. If the page shows no sign that a mail
 * program took over, the fallback panel appears.
 *
 * @param {HTMLFormElement} form
 * @param {object} options
 * @param {string|string[]} options.to
 * @param {string} [options.subjectPrefix] put before the subject, e.g. "[RI³ web]"
 * @param {'es'|'en'|(() => string)} [options.lang] language of the messages (default: <html lang>); a function is read at each submit
 * @param {object} [options.labels] override any message (see LABELS in this file), per language: `{ es: {...}, en: {...} }`
 * @param {'auto'|'always'} [options.fallback='auto'] 'always' shows the fallback panel after every submit
 * @param {number} [options.fallbackDelay=1400] ms to wait for a mail program before showing the fallback
 * @param {(detail: {url: string, subject: string, body: string}) => void} [options.onCompose] called just before the mailto opens
 * @returns {{ destroy: () => void, showFallback: () => void, compose: () => {url: string, subject: string, body: string} }}
 */
export function bindContactForm(form, options = {}) {
  const {
    to = CONTACT_EMAIL,
    subjectPrefix = '',
    fallback = 'auto',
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

  const fillPanel = () => {
    const t = text();
    const set = (selector, value) => {
      const el = panel.querySelector(selector);
      if (el && (built || !el.textContent.trim())) el.textContent = value;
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

  const flash = async (button, value) => {
    const t = text();
    const before = button.textContent;
    const ok = await copyText(value);
    if (!ok) return;
    button.textContent = t.copied;
    status.textContent = `${t.copied}: ${value.length > 80 ? `${value.slice(0, 77)}…` : value}`;
    window.setTimeout(() => {
      button.textContent = before;
    }, 1800);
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
    control.removeAttribute('aria-invalid');
    const id = errorId(control);
    document.getElementById(id)?.remove();
    const described = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter((d) => d && d !== id);
    if (described.length) control.setAttribute('aria-describedby', described.join(' '));
    else control.removeAttribute('aria-describedby');
  };
  const showError = (control, message) => {
    clearError(control);
    control.setAttribute('aria-invalid', 'true');
    const id = errorId(control);
    const note = document.createElement('p');
    note.className = 'field-error';
    note.id = id;
    note.textContent = message;
    // for a group of radios or checkboxes the note goes after the group
    const anchor = control.type === 'radio' || control.type === 'checkbox' ? control.closest('fieldset, label') || control : control;
    anchor.insertAdjacentElement('afterend', note);
    control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  };
  const validate = () => {
    const t = text();
    let first = null;
    const seenGroups = new Set();
    for (const control of controls()) {
      if (control.type === 'radio') {
        if (seenGroups.has(control.name)) continue;
        seenGroups.add(control.name);
      }
      clearError(control);
      if (control.checkValidity()) continue;
      const v = control.validity;
      const message = v.valueMissing ? t.required : v.typeMismatch && control.type === 'email' ? t.email : control.dataset.error || t.invalid;
      showError(control, message);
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
    const t = text();
    const firstInvalid = validate();
    if (firstInvalid) {
      status.textContent = t.summary;
      firstInvalid.focus();
      return;
    }
    last = compose();
    onCompose?.(last);
    status.textContent = t.opening;
    fillPanel();

    // A mail program taking over blurs the window or hides the page. No such
    // sign within the delay: assume nothing answered and show the fallback.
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
        status.textContent = t.opened;
        if (fallback === 'always') showFallback();
      } else {
        status.textContent = '';
        showFallback();
        panel.focus({ preventScroll: false });
      }
    }, fallbackDelay);

    // some mail clients refuse very long addresses: offer the copy route at once
    if (last.url.length > 1900 || fallback === 'always') showFallback();
    window.location.href = last.url;
  };
  form.addEventListener('submit', onSubmit);

  return {
    compose,
    showFallback,
    destroy() {
      window.clearTimeout(timer);
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onInput);
      panel.removeEventListener('click', onPanelClick);
      if (built) panel.remove();
    },
  };
}
