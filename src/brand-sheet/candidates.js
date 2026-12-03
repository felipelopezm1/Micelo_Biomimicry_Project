/**
 * The two logo candidates that were not chosen, kept as code so the brand
 * sheet can show them beside the primary mark and scripts/build-brand.mjs can
 * write them to public/brand. Both are drawn in a 100-unit box, like the mark.
 *
 * (b) `myceliumSVG`: a mycelial node. Three hyphae leave one point, fork, and
 *     their tips join into a ring: a small network inside a circle.
 * (c) `leafSVG`: a leaf whose veins are a network graph, with a node at every
 *     junction and every vein end.
 */
import { palette } from '../shared/brand/mark.js';

const f = (v) => Number(v.toFixed(2));
const polar = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
};

function tones(tone, color) {
  if (tone === 'mono') {
    return { main: color, arms: [color, color, color], ground: 'none', knock: null };
  }
  if (tone === 'reversed') {
    return {
      main: '#DCE8D9',
      arms: [palette.pollen.glow, palette.moss.glow, palette.teal.glow],
      knock: palette.night,
    };
  }
  return {
    main: palette.forest,
    arms: [palette.pollen.base, palette.moss.base, palette.teal.base],
    knock: palette.paper,
  };
}

function wrap(body, { size, title }) {
  const dims = size == null ? '' : ` width="${size}" height="${size}"`;
  const a11y = title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true" focusable="false"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims}${a11y}>${body}</svg>`;
}

/**
 * Candidate (b): the mycelial node.
 * @param {{size?:number|string|null, tone?:'color'|'reversed'|'mono', color?:string, title?:string|null}} [options]
 */
export function myceliumSVG(options = {}) {
  const { size = 128, tone = 'color', color = 'currentColor', title = 'RI³, candidato B: nodo de micelio' } = options;
  const t = tones(tone, color);
  const C = [50, 50];
  const fork = 19;
  const tip = 36;
  const spread = 30;
  let links = '';
  let hyphae = '';
  let nodes = '';
  const tips = [];
  [-90, 30, 150].forEach((deg, i) => {
    const j = polar(...C, fork, deg);
    const a = polar(...C, tip, deg - spread);
    const b = polar(...C, tip, deg + spread);
    tips.push(a, b);
    const ca = polar(...C, tip * 0.8, deg - spread * 0.3);
    const cb = polar(...C, tip * 0.8, deg + spread * 0.3);
    hyphae +=
      `<path d="M${C[0]} ${C[1]}L${f(j[0])} ${f(j[1])}` +
      `M${f(a[0])} ${f(a[1])}Q${f(ca[0])} ${f(ca[1])} ${f(j[0])} ${f(j[1])}Q${f(cb[0])} ${f(cb[1])} ${f(b[0])} ${f(b[1])}"` +
      ` fill="none" stroke="${t.arms[i]}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
    nodes += `<circle cx="${f(j[0])}" cy="${f(j[1])}" r="4" fill="${t.arms[i]}"/>`;
    nodes += `<circle cx="${f(a[0])}" cy="${f(a[1])}" r="5.4" fill="${t.arms[i]}"/><circle cx="${f(b[0])}" cy="${f(b[1])}" r="5.4" fill="${t.arms[i]}"/>`;
  });
  // anastomosis: each tip joins the next hypha's nearest tip
  for (let i = 0; i < 3; i += 1) {
    const from = tips[i * 2 + 1];
    const to = tips[((i + 1) % 3) * 2];
    const mid = polar(...C, tip * 1.03, [-90, 30, 150][i] + 60);
    links += `<path d="M${f(from[0])} ${f(from[1])}Q${f(mid[0])} ${f(mid[1])} ${f(to[0])} ${f(to[1])}" fill="none" stroke="${t.main}" stroke-width="2.6" stroke-linecap="round"/>`;
  }
  const ring = `<circle cx="50" cy="50" r="46.5" fill="none" stroke="${t.main}" stroke-width="3"/>`;
  const centre = `<circle cx="50" cy="50" r="6.4" fill="${t.main}"/>`;
  return wrap(ring + links + hyphae + nodes + centre, { size, title });
}

/**
 * Candidate (c): the leaf whose veins are a network.
 * @param {{size?:number|string|null, tone?:'color'|'reversed'|'mono', color?:string, title?:string|null}} [options]
 */
export function leafSVG(options = {}) {
  const { size = 128, tone = 'color', color = 'currentColor', title = 'RI³, candidato C: hoja en red' } = options;
  const t = tones(tone, color);
  const mono = tone === 'mono';
  const vein = mono ? null : t.knock;
  // the blade, base at the bottom, tip at the top, tilted 32 degrees
  const blade = 'M50 95C22 78 14 44 50 5C86 44 78 78 50 95Z';
  const rib = [
    [50, 86],
    [50, 70],
    [50, 53],
    [50, 37],
    [50, 20],
  ];
  const ends = [
    [[31, 66], [69, 66]],
    [[29, 46], [71, 46]],
    [[35, 29], [65, 29]],
  ];
  const lines = [];
  const dots = [];
  lines.push(`M${rib[0][0]} ${rib[0][1]}L${rib[4][0]} ${rib[4][1]}`);
  ends.forEach((pair, i) => {
    const from = rib[i + 1];
    pair.forEach((end) => lines.push(`M${from[0]} ${from[1]}L${end[0]} ${end[1]}`));
  });
  // the cross links that turn veins into a network
  [0, 1].forEach((side) => {
    lines.push(`M${ends[0][side][0]} ${ends[0][side][1]}L${ends[1][side][0]} ${ends[1][side][1]}L${ends[2][side][0]} ${ends[2][side][1]}`);
  });
  rib.slice(1).forEach((p, i) => dots.push([p[0], p[1], 3.4, i === 3 ? 0 : -1]));
  ends.forEach((pair, i) => pair.forEach((p) => dots.push([p[0], p[1], 3.8, i])));
  if (mono) {
    // one colour: veins and nodes are cut out of the blade with a mask-free trick, a thick
    // stroke in the page colour is not available, so the blade is drawn as an outline instead
    const body =
      `<path d="${blade}" fill="none" stroke="${t.main}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="${lines.join('')}" fill="none" stroke="${t.main}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
      dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 0.6}" fill="${t.main}"/>`).join('');
    return wrap(`<g transform="rotate(32 50 50)">${body}</g>`, { size, title });
  }
  const body =
    `<path d="${blade}" fill="${t.main}"/>` +
    `<path d="${lines.join('')}" fill="none" stroke="${vein}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    dots
      .map(([x, y, r, arm]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${arm >= 0 ? t.arms[arm] : vein}"/>`)
      .join('');
  return wrap(`<g transform="rotate(32 50 50)">${body}</g>`, { size, title });
}
