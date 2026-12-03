/**
 * v1 · pictures and videos as the lightbox wants them. Every /media/ picture
 * is shown as v1's graded copy when there is one (src/shared/media-variant.js),
 * keeps the original's address in data-original (the lightbox captions it from
 * media.json, which is keyed by the original), and opens in the lightbox
 * (src/shared/lightbox) with data-lightbox, grouped by data-lightbox-group.
 * Logos never come here: other institutions' marks keep their own colours.
 * Pure string functions (no DOM), like parts.js.
 */
import { variantFor } from '../shared/media-variant.js';
import variants from '../shared/content/media-variants.json';
import { h, raw } from './lib/html.js';

const VERSION = 'v1';

/* media-variants.json keeps its entries under `items`; read them there as
   well, so v1 shows its copies whichever shape the shared helper expects */
const listed = (path) => {
  const entry = variants.items?.[path];
  return entry?.status === 'done' ? entry[VERSION] || null : null;
};

/** { src, width, height, original } of the picture v1 shows for a /media/ path. */
export function pic(path) {
  if (!path) return null;
  const key = String(path).split(/[?#]/)[0];
  const copy = key.startsWith('/media/') ? variantFor(key, VERSION) || listed(key) : null;
  return copy ? { src: copy.path, width: copy.width, height: copy.height, original: key } : { src: path, width: null, height: null, original: key.startsWith('/media/') ? key : null };
}

/** The address of the picture v1 shows (its graded copy, or the original). */
export const src = (path) => pic(path)?.src || path;

/** An <img> of a /media/ picture: the graded copy, its size and its original. */
export function img(path, { alt = '', attrs = '' } = {}) {
  const p = pic(path);
  if (!p) return '';
  return h`<img src="${p.src}" alt="${alt}" ${raw(p.width ? `width="${p.width}" height="${p.height}"` : '')} ${raw(p.original ? `data-original="${p.original}"` : '')} loading="lazy" decoding="async" ${raw(attrs)} />`;
}

/**
 * A thumbnail that opens in the lightbox: a link to the full picture (the
 * graded copy), the thumbnail inside. Title, date and context come from
 * media.json by the original's address, in the page's language.
 */
export function zoom(path, { alt = '', cls = '', group = '', label = '' } = {}) {
  const p = pic(path);
  if (!p) return '';
  return h`<a class="${cls}" href="${p.src}" data-lightbox ${raw(group ? h`data-lightbox-group="${group}"` : '')} ${raw(p.original ? h`data-original="${p.original}"` : '')} ${raw(label ? h`aria-label="${label}"` : '')}>${img(path, { alt })}</a>`;
}

