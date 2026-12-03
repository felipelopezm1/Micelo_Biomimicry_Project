/** RI³ v2 · small helpers for building the page's HTML. */
import { variantFor, mediaSrc } from '../shared/media-variant.js';

const VERSION = 'v2';
/** v2's graded copy of a picture ({ path, width, height }), or null when it is shown as it is (logos, sharp photographs). */
export const graded = (src) => variantFor(src, VERSION);
/** The address to show for a picture in v2: its graded copy when there is one. */
export const shown = (src) => mediaSrc(src, VERSION);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escape text for HTML. */
export const esc = (value) => (value == null ? '' : String(value).replace(/[&<>"']/g, (ch) => ESC[ch]));

export const isExternal = (url) => /^https?:\/\//i.test(url || '');
export const isPdf = (url) => /\.pdf(\?|#|$)/i.test(url || '');
export const isPicture = (url) => /\.(jpe?g|png|webp|avif|gif)(\?|#|$)/i.test(url || '');
/** A video or a stream the lightbox plays in place: YouTube, Vimeo, and the Kaltura and HLS players media.json lists. */
export const isVideo = (url) => /^https?:\/\/([\w-]+\.)*(youtube(-nocookie)?\.com|youtu\.be|vimeo\.com|kaltura\.com|hlsplayer\.net)\//i.test(url || '');

/** Lower-case, accent-free text for searching. */
export const fold = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

const ICONS = {
  ext: '<path d="M7 17 17 7M9 7h8v8"/>',
  pdf: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  play2: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 6 3.5-6 3.5z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  net: '<circle cx="6" cy="7" r="2.2"/><circle cx="18" cy="6" r="2.2"/><circle cx="12" cy="17" r="2.6"/><path d="M7.4 8.8 10.6 15M16.6 7.8 13.4 15M8.2 6.8l7.6-.6"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/>',
  doc: '<path d="M7 3h7l4 4v14H7zM14 3v4h4"/>',
};
/** A small line icon, decorative. */
export const icon = (name, size = 18) =>
  `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;

/**
 * A link. Outside addresses open in a new tab and say so; local PDFs too.
 * @param {string} url
 * @param {string} label already-escaped HTML or plain text (escaped here when `raw` is false)
 * @param {{t: object, className?: string, raw?: boolean, mark?: boolean, attrs?: string}} options
 */
export function link(url, label, { t, className = '', raw = false, mark = true, attrs = '' } = {}) {
  const text = raw ? label : esc(label);
  const download = /(^|\s)download(\s|=|$)/.test(attrs);
  // a picture or a video opens in the lightbox, in place (a picture as v2's graded copy); a download stays a download
  if (!download && (isVideo(url) || isPicture(url))) {
    const original = graded(url) ? ` data-original="${esc(url)}"` : '';
    return `<a href="${esc(shown(url))}"${className ? ` class="${className}"` : ''} data-lightbox${original}${attrs ? ` ${attrs}` : ''}>${text}</a>`;
  }
  const out = isExternal(url);
  const pdf = isPdf(url);
  const blank = out || pdf || isPicture(url);
  const cls = [className, out ? 'is-ext' : '', pdf && !out ? 'is-pdf' : ''].filter(Boolean).join(' ');
  const tail = blank
    ? `${mark && out ? `<span class="ext-mark">${icon('ext', 14)}<span>${esc(t.externalMark)}</span></span>` : ''}<span class="visually-hidden"> (${esc(t.newTab)})</span>`
    : '';
  return `<a href="${esc(url)}"${cls ? ` class="${cls}"` : ''}${blank ? ' target="_blank" rel="noopener noreferrer"' : ''}${download ? ' data-lightbox="off"' : ''}${attrs ? ` ${attrs}` : ''}>${text}${tail}</a>`;
}

/**
 * A lazy image in a box that keeps its place before it loads. A /media/ picture is shown as v2's graded copy
 * when there is one, with its size and its original's address (data-original, which the lightbox captions by).
 */
export function img(src, alt = '', { className = '', eager = false, attrs = '' } = {}) {
  const v = graded(src);
  const extra = v ? ` width="${v.width}" height="${v.height}" data-original="${esc(src)}"` : '';
  return `<img src="${esc(v ? v.path : src)}" alt="${esc(alt)}"${className ? ` class="${className}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${extra}${attrs ? ` ${attrs}` : ''} />`;
}

/**
 * A picture that opens in the lightbox, in place: a link to its full size (v2's graded copy when there is one),
 * so the lightbox captions it from its original. `group` makes a gallery the lightbox steps through.
 * @param {string} src the picture's address (the /media/ original)
 * @param {string} inner what the link shows (usually img(src))
 * @param {{label?: string, group?: string, className?: string, attrs?: string}} options
 */
export function zoom(src, inner, { label = '', group = '', className = '', attrs = '' } = {}) {
  const original = graded(src) ? ` data-original="${esc(src)}"` : '';
  return `<a href="${esc(shown(src))}" class="${['zoom', className].filter(Boolean).join(' ')}" data-lightbox${group ? ` data-lightbox-group="${esc(group)}"` : ''}${original}${attrs ? ` ${attrs}` : ''}>${inner}${label ? `<span class="visually-hidden">${esc(label)}</span>` : ''}</a>`;
}

/** Paragraphs from an array of strings. */
export const paras = (list, className = '') =>
  (list || []).map((p) => `<p${className ? ` class="${className}"` : ''}>${esc(p)}</p>`).join('');

/** First paragraph in view, the rest behind "show more" (native details: works without script). */
export function foldedParas(list, t, { keep = 1 } = {}) {
  const all = list || [];
  if (all.length <= keep) return paras(all);
  return `${paras(all.slice(0, keep))}<details class="more"><summary><span class="more__open">${esc(t.showMore)}</span><span class="more__close">${esc(t.showLess)}</span></summary>${paras(all.slice(keep))}</details>`;
}

/** A date for people, from an ISO string (2026-11-09, 2026-08, 2024). */
export function niceDate(iso, lang) {
  if (!iso) return '';
  const parts = String(iso).split('-').map(Number);
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  try {
    if (parts.length === 1) return String(parts[0]);
    const date = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1, 12));
    return new Intl.DateTimeFormat(locale, parts.length === 2 ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
  } catch {
    return iso;
  }
}

/** Two digits. */
export const pad2 = (n) => String(n).padStart(2, '0');

/** A deterministic number 0..1 from a string (for small generated ornaments). */
export function hash01(text, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

export const debounce = (fn, ms = 150) => {
  let id = 0;
  return (...args) => {
    clearTimeout(id);
    id = setTimeout(() => fn(...args), ms);
  };
};
