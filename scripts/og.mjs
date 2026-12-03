/** The Open Graph image, 1200 x 630, as an SVG string. Used by build-brand.mjs. */
import { phyllotaxisPoints } from '../src/shared/brand/mark.js';

export function ogSVG({ logoSVG, palette, wordmark }) {
  const f = (v) => Number(v.toFixed(1));
  // a large seed head leaving the frame on the right
  const dots = phyllotaxisPoints(377, {
    radius: 430,
    cx: 985,
    cy: 330,
    dot: [0.006, 0.017],
    armDot: [0.01, 0.027],
    armStart: 12,
  })
    .map((p) => {
      const fill = p.arm >= 0 ? [palette.pollen.glow, palette.moss.glow, palette.teal.glow][p.arm] : '#2F6A53';
      return `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(p.r)}" fill="${fill}"/>`;
    })
    .join('');
  const logo = logoSVG({ layout: 'compact', tone: 'reversed', height: null, title: null }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const k = (size) => size / wordmark.em;
  const line = (l, x, y, size, fill) => `<path fill="${fill}" transform="translate(${x} ${y}) scale(${k(size)})" d="${l.d}"/>`;
  const es = wordmark.descriptor.es;
  const en = wordmark.descriptor.en;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="RI³ · Red Internacional de Biomímesis · Biomimicry Network">` +
    `<defs><radialGradient id="g" cx="78%" cy="52%" r="75%"><stop offset="0" stop-color="#14503C"/><stop offset="1" stop-color="${palette.forestDeep}"/></radialGradient>` +
    `<linearGradient id="fade" x1="0" x2="1"><stop offset="0.38" stop-color="${palette.forestDeep}"/><stop offset="0.7" stop-color="${palette.forestDeep}" stop-opacity="0"/></linearGradient></defs>` +
    `<rect width="1200" height="630" fill="url(#g)"/>${dots}<rect width="1200" height="630" fill="url(#fade)"/>` +
    `<g transform="translate(80 86) scale(1.5)">${logo}</g>` +
    line(es.lines[0], 80, 372, 64, palette.moon) +
    line(es.lines[1], 80, 448, 64, palette.moon) +
    line(en.lines[0], 82, 524, 30, palette.moss.glow) +
    line(en.lines[1], 82 + (en.lines[0].width + 26) * k(30), 524, 30, palette.moss.glow) +
    `<rect x="80" y="566" width="64" height="4" rx="2" fill="${palette.pollen.glow}"/>` +
    `</svg>`
  );
}
