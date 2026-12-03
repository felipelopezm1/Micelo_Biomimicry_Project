// The graded copy of a picture for one version: upscaled where the original was small,
// toned to the version's look. Originals stay in /media/; copies live in /media/vN/ and /media/hd/.
// Data: src/shared/content/media-variants.json, written by scripts/media-grade.mjs.
import variants from './content/media-variants.json';

const items = variants.items || {};

function entry(path) {
  if (!path) return null;
  const key = path.split('?')[0].split('#')[0];
  const v = items[key];
  return v && v.status === 'done' ? v : null;
}

/** { path, width, height } of the version's copy (v1 | v2 | v3 | hd), or null when there is none. */
export function variantFor(path, version) {
  const v = entry(path);
  return (v && v[version]) || null;
}

/** The address to show for a picture in this version: its graded copy when there is one, else the original. */
export function mediaSrc(path, version) {
  return variantFor(path, version)?.path || path;
}

/** Rewrite every <img src="/media/..."> under root to the version's copy (for markup written elsewhere). */
export function gradeImages(root, version) {
  for (const img of root.querySelectorAll('img[src^="/media/"]')) {
    const v = variantFor(img.getAttribute('src'), version);
    if (!v) continue;
    img.dataset.original = img.getAttribute('src');
    img.src = v.path;
    if (!img.getAttribute('width')) { img.width = v.width; img.height = v.height; }
  }
}
