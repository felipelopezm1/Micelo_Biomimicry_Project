/**
 * v1 · tiny HTML helpers. `h` is a tagged template that escapes every value
 * put into it unless the value is itself the result of `h` or `raw`, so text
 * from the content files can never become markup by accident.
 * Pure (no DOM): the page generator in tools/ uses it from Node too.
 */
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

export class Raw {
  constructor(s) {
    this.s = String(s ?? '');
  }
  toString() {
    return this.s;
  }
}

export const raw = (s) => new Raw(s);

const val = (v) => {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(val).join('');
  return esc(v);
};

export function h(strings, ...values) {
  let out = '';
  for (let i = 0; i < strings.length; i += 1) {
    out += strings[i];
    if (i < values.length) out += val(values[i]);
  }
  return new Raw(out);
}

/** Lower case without accents, for searching. */
export const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export const isExternal = (url) => /^(https?:)?\/\//i.test(String(url || ''));

/** Addresses the lightbox plays in place: YouTube, Vimeo, the Kaltura player, the HLS live player, video files. */
export const isVideo = (url) => /youtu\.?be|vimeo\.com|kaltura\.com|hlsplayer\.net|\.m3u8|\.(mp4|webm)(\?|$)/i.test(String(url || ''));

const ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  ext: '<path d="M8 16 17 7M9 7h8v8"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  pin: '<path d="M12 21s6.5-5.6 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  play: '<path d="M8 5.500v13l11-6.500z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.500V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 6 7.5-6"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="4.8" cy="7" r="1"/><circle cx="4.8" cy="12" r="1"/><circle cx="4.8" cy="17" r="1"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  doc: '<path d="M7 3.500h7l4 4V20.500H7z"/><path d="M14 3.500v4h4M9.5 12.500h5M9.5 16h5"/>',
  user: '<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c1-3.8 4-5.5 7.5-5.500s6.5 1.7 7.5 5.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.500c2.7 2.6 2.7 14.4 0 17M12 3.500c-2.7 2.6-2.7 14.4 0 17"/>',
  check: '<path d="m5 12.5 4.5 4.500L19 7.5"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.500v2.400M12 19.100v2.400M2.5 12h2.400M19.1 12h2.400M5.3 5.3 7 7M17 17l1.7 1.700M18.7 5.3 17 7M7 17l-1.7 1.7"/>',
  moon: '<path d="M20 14.500A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.500Z"/>',
};

/** A small line icon, decorative (aria-hidden). */
export function icon(name, size = 18) {
  return raw(
    `<svg class="icon icon--${name}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`,
  );
}

/**
 * A link that knows whether it leaves the site. Outside links open in a new
 * tab and say so, in text for screen readers and with an arrow for the eye.
 */
export function link(url, label, { cls = '', externalLabel = '', attrs = '' } = {}) {
  if (!url) return h`<span class="${cls}">${label}</span>`;
  // a video plays in the lightbox, on the page: no "leaves the site" arrow (the
  // address stays, so a middle click or a page without script still reaches it)
  if (isVideo(url)) return h`<a class="${cls}" href="${url}" target="_blank" rel="noopener noreferrer" data-lightbox ${raw(attrs)}>${label}</a>`;
  if (isExternal(url)) {
    // the arrow never wraps onto a line alone: it is held to the last letters
    // of the label (a short span that does not wrap), and a long last word
    // can still break before them when the text is enlarged
    const tail = typeof label === 'string' ? label.trimEnd().match(/^([\s\S]*?)(\S{1,3})$/) : null;
    const text = tail ? h`${tail[1]}<span class="ext-tail">${tail[2]}${icon('ext', 14)}</span>` : h`${label}${icon('ext', 14)}`;
    return h`<a class="${cls} is-external" href="${url}" target="_blank" rel="noopener noreferrer" ${raw(attrs)}>${text}<span class="visually-hidden"> (${externalLabel})</span></a>`;
  }
  const doc = /\.(pdf|jpg|jpeg|png)$/i.test(url);
  return h`<a class="${cls}" href="${url}" ${raw(doc ? 'target="_blank" rel="noopener"' : '')} ${raw(attrs)}>${label}</a>`;
}

const MONTHS_UTC = { timeZone: 'UTC' };

/** '2026-11-09', '2026-08' or '2026' as a readable date in the page's language. */
export function fmtDate(iso, lang = 'es', style = 'long') {
  if (!iso) return '';
  const s = String(iso);
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  if (/^\d{4}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) {
    const d = new Date(`${s}-01T00:00:00Z`);
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', ...MONTHS_UTC }).format(d);
  }
  const d = new Date(`${s.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return s;
  const opts =
    style === 'short'
      ? { day: 'numeric', month: 'short', year: 'numeric' }
      : style === 'weekday'
        ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
        : { day: 'numeric', month: 'long', year: 'numeric' };
  return new Intl.DateTimeFormat(locale, { ...opts, ...MONTHS_UTC }).format(d);
}

/** 2184485 -> "2,1 MB" */
export function fmtBytes(bytes, lang = 'es') {
  if (!bytes) return '';
  const mb = bytes / 1e6;
  const n = mb >= 1 ? mb.toFixed(1) : (bytes / 1e3).toFixed(0);
  const unit = mb >= 1 ? 'MB' : 'kB';
  return `${lang === 'es' ? n.replace('.', ',') : n} ${unit}`;
}

/** Two-digit number: 3 -> "03". */
export const pad2 = (n) => String(n).padStart(2, '0');

/** Initials of a name, for a disc where there is no portrait. */
export const initials = (name) =>
  String(name || '')
    .split(/\s+/)
    .filter((w) => /^[A-ZÁÉÍÓÚÑÜ]/i.test(w) && w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
