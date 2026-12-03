/** v3 · Bosque: small helpers for building the page's HTML. */
import { variantFor } from '../shared/media-variant.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for HTML text or an attribute. */
export const esc = (value) => (value == null ? '' : String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]));

/** Is this an address outside the site? */
export const isExternal = (url) => /^https?:\/\//i.test(String(url || ''));

/** A file's extension in capitals ("PDF"), or ''. */
export const fileKind = (url) => {
  const m = /\.([a-z0-9]{2,5})(?:[?#].*)?$/i.exec(String(url || ''));
  return m ? m[1].toUpperCase() : '';
};

/**
 * A link. Outside addresses and documents open in a new tab and say so.
 * @param {string} url
 * @param {string} label already-escaped HTML or plain text (escaped unless `raw`)
 * @param {{cls?: string, s: object, raw?: boolean, download?: boolean, attrs?: string}} options
 */
export function link(url, label, { cls = '', s, raw = false, download = false, attrs = '' } = {}) {
  const external = isExternal(url);
  const doc = !external && /^\/(docs|media)\//.test(url) && /\.(pdf|jpe?g|png|docx?)$/i.test(url);
  const text = raw ? label : esc(label);
  const hint = external ? s.externalHint : doc ? s.newTabHint : '';
  const target = external || doc ? ' target="_blank" rel="noopener noreferrer"' : '';
  const mark = external ? '<span class="ext" aria-hidden="true">↗</span>' : '';
  const sr = hint ? `<span class="visually-hidden"> (${esc(hint)})</span>` : '';
  const dl = download ? ' download' : '';
  return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}"${target}${dl}${attrs ? ` ${attrs}` : ''}>${text}${mark}${sr}</a>`;
}

/** Paragraphs from an array of strings. */
export const paras = (list, cls = '') =>
  (list || []).map((p) => `<p${cls ? ` class="${cls}"` : ''}>${esc(p)}</p>`).join('');

/**
 * v3's graded copy of a /media/ picture ({ path, width, height }), or null
 * (logos and good photographs have none and are shown as they are).
 */
export function graded(src) {
  if (!/^\/media\//.test(String(src || ''))) return null;
  return variantFor(src, 'v3');
}

const isLogo = (cls) => /(^|\s)logo(\s|$)/.test(cls);

/**
 * An image that never shifts the layout and loads when near. A /media/
 * picture is shown as v3's graded copy and keeps its original's address in
 * data-original (the lightbox captions it from there). Logos are never graded
 * and never open in the lightbox.
 */
export function img(src, alt = '', { cls = '', w = 0, h = 0, eager = false } = {}) {
  if (!src) return '';
  const logo = isLogo(cls);
  const v = logo ? null : graded(src);
  const dims = w && h ? ` width="${w}" height="${h}"` : '';
  const orig = !logo && /^\/media\//.test(src) ? ` data-original="${esc(src)}"` : '';
  const off = logo ? ' data-lightbox="off"' : '';
  return `<img${cls ? ` class="${cls}"` : ''} src="${esc(v ? v.path : src)}" alt="${esc(alt)}"${dims}${orig}${off} loading="${eager ? 'eager' : 'lazy'}" decoding="async" />`;
}

/**
 * A picture that opens in the lightbox: the image inside a button, which
 * opens v3's graded copy and is captioned by the original's entry in the
 * media manifest. `label` names the button (the picture itself is decorative).
 */
export function pic(src, label, { cls = '', w = 0, h = 0, eager = false, wrap = '' } = {}) {
  if (!src) return '';
  const v = graded(src);
  return `<button type="button" class="lb-pic${wrap ? ` ${wrap}` : ''}" data-lightbox data-src="${esc(v ? v.path : src)}" data-original="${esc(
    src,
  )}" aria-label="${esc(label)}">${img(src, '', { cls, w, h, eager })}</button>`;
}

const VIEWABLE = /(youtube\.com|youtu\.be|vimeo\.com|kaltura\.com|hlsplayer\.net)|\.(jpe?g|png|webp|avif|gif|mp4|webm|m4v|mov)(?:[?#].*)?$/i;

/**
 * A link to a video, a stream or a picture: it opens in the lightbox (a
 * picture as v3's graded copy), and stays a plain link to the same address
 * without JavaScript. Any other address is an ordinary link().
 */
export function mediaLink(url, label, { cls = '', s } = {}) {
  if (!VIEWABLE.test(String(url || ''))) return link(url, label, { cls, s });
  const v = graded(url);
  const local = /^\/media\//.test(url);
  const attrs = `data-lightbox${v ? ` data-src="${esc(v.path)}"` : ''}${local ? ` data-original="${esc(url)}"` : ''}`;
  const video = !/\.(jpe?g|png|webp|avif|gif)(?:[?#].*)?$/i.test(url);
  const mark = video ? '<span class="lb-play" aria-hidden="true"></span>' : '';
  const external = isExternal(url);
  const target = external || local ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a${cls ? ` class="${cls} lb-link"` : ' class="lb-link"'} href="${esc(url)}"${target} ${attrs}>${mark}${esc(label)}<span class="visually-hidden"> (${esc(
    s.viewerHint,
  )})</span></a>`;
}

/** A date like 2026-11-09, 2026-08 or 2024 in the reader's language. */
export function fmtDate(iso, lang) {
  if (!iso) return '';
  const parts = String(iso).split('-').map(Number);
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  try {
    if (parts.length === 1) return String(parts[0]);
    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] || 1, 12));
    const options = parts.length === 2 ? { year: 'numeric', month: 'long' } : { year: 'numeric', month: 'long', day: 'numeric' };
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
  } catch {
    return String(iso);
  }
}

/** Lower case, no accents: for searching. */
export const fold = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** A seeded random generator (mulberry32): the same forest for everyone. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Initials for a person without a portrait. */
export const initials = (name) =>
  String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** All the institutions of `universities`, flat, each with its region and country. */
export function flatInstitutions(universities) {
  const list = [];
  for (const region of universities.regions) {
    for (const country of region.countries) {
      for (const inst of country.institutions) {
        list.push({ ...inst, region: region.id, regionName: region.name, country: country.name, iso2: country.iso2 });
      }
    }
  }
  return list;
}
