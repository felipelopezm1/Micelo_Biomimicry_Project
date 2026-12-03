/**
 * RI³ · the logo lock-ups as SVG strings: the mark with the wordmark "RI³"
 * and the descriptor ("Red Internacional de Biomímesis" / "Biomimicry Network").
 *
 * The letters are outlines (src/shared/brand/wordmark.js, generated from the
 * brand's own fonts), so a logo looks the same whether or not the web fonts
 * have loaded, and can be saved as a file.
 *
 *   import { logoSVG } from '/src/shared/brand/logo.js';
 *   header.innerHTML = logoSVG({ layout: 'compact', height: 40 });
 *
 * The same lock-ups exist as files in public/brand (logo-horizontal.svg and
 * so on) for <img> tags, social cards and documents.
 */
import { markSVG, palette } from './mark.js';
import { wordmark } from './wordmark.js';

const f = (v) => Number(v.toFixed(2));

/** The descriptor in both languages, as text (for aria labels and alt text). */
export const descriptor = {
  es: 'Red Internacional de Biomímesis',
  en: 'Biomimicry Network',
};

function inks(tone, color) {
  if (tone === 'mono') return { text: color, cube: color, rule: color };
  if (tone === 'reversed') return { text: palette.moon, cube: palette.moss.glow, rule: palette.moon };
  return { text: palette.forest, cube: palette.moss.base, rule: palette.forest };
}

/** The inside of a mark SVG, placed at x, y with a given size. */
function placeMark(x, y, size, options) {
  const inner = markSVG({ ...options, size: null, title: null }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(size / 100)})">${inner}</g>`;
}

/** "RI³" with its cap height set to `cap`, the baseline at `baseline`. Returns the markup and the width. */
function acronym(x, baseline, cap, ink) {
  const a = wordmark.acronym;
  const k = cap / a.capHeight;
  return {
    width: a.width * k,
    svg:
      `<g transform="translate(${f(x)} ${f(baseline)}) scale(${f(k)})">` +
      `<path fill="${ink.text}" d="${a.ri.d}"/><path fill="${ink.cube}" d="${a.cube.d}"/></g>`,
  };
}

function textLine(line, x, baseline, size, fill) {
  const k = size / wordmark.em;
  return `<path fill="${fill}" transform="translate(${f(x)} ${f(baseline)}) scale(${f(k)})" d="${line.d}"/>`;
}

/**
 * A logo lock-up as an SVG string.
 *
 * @param {object} [options]
 * @param {'horizontal'|'stacked'|'compact'} [options.layout='horizontal']
 *   `horizontal`: mark, RI³, a rule and the descriptor on two lines (headers on wide screens, documents).
 *   `stacked`: mark above RI³ above the descriptor (covers, posters, square spaces).
 *   `compact`: mark and RI³ only (nav bars, small spaces; say the descriptor nearby in text).
 * @param {'es'|'en'} [options.lang='es'] the descriptor's language
 * @param {'color'|'reversed'|'mono'} [options.tone='color'] `reversed` is for dark grounds
 * @param {string} [options.color='currentColor'] the single colour of `mono`
 * @param {'full'|'seed'} [options.mark='full'] use `seed` when the logo will be under about 48 px tall
 * @param {number|string|null} [options.height] height attribute (the width follows); null leaves both out
 * @param {string|null} [options.title] accessible name (default "RI³ · " + the descriptor); null hides the SVG
 * @param {string} [options.className]
 * @returns {string}
 */
export function logoSVG(options = {}) {
  const {
    layout = 'horizontal',
    lang = 'es',
    tone = 'color',
    color = 'currentColor',
    mark = 'full',
    height,
    className = '',
  } = options;
  const title = options.title === undefined ? `RI³ · ${descriptor[lang] || descriptor.es}` : options.title;
  const ink = inks(tone, color);
  const words = wordmark.descriptor[lang] || wordmark.descriptor.es;
  const markOptions = { variant: mark, tone, color };
  let w;
  let h;
  let body;

  if (layout === 'stacked') {
    const cap = 40;
    const size = 15.5;
    const leading = 20;
    const lines = words.lines;
    const widths = lines.map((l) => (l.width * size) / wordmark.em);
    const ri3Width = (wordmark.acronym.width * cap) / wordmark.acronym.capHeight;
    w = Math.max(100, ri3Width, ...widths);
    const baseline = 100 + 14 + cap;
    const ri3 = acronym((w - ri3Width) / 2, baseline, cap, ink);
    const first = baseline + 15 + (wordmark.descriptor.capHeight * size) / wordmark.em;
    body =
      placeMark((w - 100) / 2, 0, 100, markOptions) +
      ri3.svg +
      lines.map((l, i) => textLine(l, (w - widths[i]) / 2, first + i * leading, size, ink.text)).join('');
    h = first + (lines.length - 1) * leading + 5;
  } else {
    const cap = 54;
    const top = 23;
    const baseline = top + cap;
    const ri3 = acronym(100 + 16, baseline, cap, ink);
    let x = 100 + 16 + ri3.width;
    body = placeMark(0, 0, 100, markOptions) + ri3.svg;
    if (layout === 'horizontal') {
      const size = 27;
      const capD = (wordmark.descriptor.capHeight * size) / wordmark.em;
      x += 15;
      body += `<rect x="${f(x)}" y="${top}" width="1.6" height="${cap}" fill="${ink.rule}"${tone === 'mono' ? '' : ' fill-opacity="0.35"'}/>`;
      x += 1.6 + 15;
      body += textLine(words.lines[0], x, top + capD, size, ink.text);
      body += textLine(words.lines[1], x, baseline, size, ink.text);
      x += Math.max(...words.lines.map((l) => (l.width * size) / wordmark.em));
    }
    w = x;
    h = 100;
  }

  const hh = height === undefined ? (layout === 'stacked' ? 200 : 64) : height;
  const dims =
    hh == null
      ? ''
      : typeof hh === 'number'
        ? ` width="${f((hh * w) / h)}" height="${hh}"`
        : ` height="${hh}"`;
  const cls = className ? ` class="${className}"` : '';
  const a11y = title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true" focusable="false"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(w)} ${f(h)}"${dims}${cls}${a11y}>${body}</svg>`;
}
