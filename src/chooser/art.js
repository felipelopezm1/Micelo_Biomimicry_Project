/**
 * The three pictures on the chooser's cards, drawn by code as SVG (400 x 300).
 * Each is a small promise of its version, not a screenshot:
 *   claro   - a light editorial page over calm nature-toned shapes
 *   micelio - a mycelium network grown from three spores on a night ground
 *   bosque  - a forest at dawn with the network glowing under the soil
 * The same seed always gives the same picture.
 */
import { palette, markPoints } from '../shared/brand/mark.js';

const f = (v) => Number(v.toFixed(1));

/** A small seeded random generator (mulberry32). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">';

/* -------------------------------------------------------------------- claro */

export function claroArt() {
  const p = palette;
  const seed = markPoints('seed', { radius: 9, cx: 0, cy: 0 })
    .map((b) => `<circle cx="${f(b.x)}" cy="${f(b.y)}" r="${f(b.r)}" fill="${[p.pollen.glow, p.moss.glow, p.teal.glow][b.arm]}"/>`)
    .join('');
  const line = (x, y, w, h = 4, fill = '#CFC6B2') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`;
  return (
    open +
    `<defs><filter id="art-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22"/></filter></defs>` +
    `<rect width="400" height="300" fill="${p.paper}"/>` +
    // the calm multi-colour ground
    `<g filter="url(#art-soft)">` +
    `<circle class="art-drift art-drift--a" cx="70" cy="60" r="110" fill="${p.moss.glow}" opacity="0.6"/>` +
    `<circle class="art-drift art-drift--b" cx="350" cy="70" r="100" fill="${p.teal.glow}" opacity="0.5"/>` +
    `<circle class="art-drift art-drift--c" cx="330" cy="285" r="110" fill="${p.pollen.glow}" opacity="0.62"/>` +
    `<circle class="art-drift art-drift--b" cx="40" cy="290" r="90" fill="${p.spore.glow}" opacity="0.55"/>` +
    `</g>` +
    // a second page behind, a first page in front
    `<g class="art-page"><rect x="150" y="52" width="196" height="232" rx="10" fill="${p.paperBright}" opacity="0.7"/></g>` +
    `<g class="art-page" style="transition-delay:60ms">` +
    `<rect x="72" y="36" width="216" height="252" rx="12" fill="${p.soil}" opacity="0.07" transform="translate(0 5)"/>` +
    `<rect x="72" y="36" width="216" height="252" rx="12" fill="${p.paperBright}"/>` +
    `<g transform="translate(101 64)"><circle r="11" fill="${p.forest}"/>${seed}</g>` +
    line(120, 60, 40, 5, p.forest) +
    line(224, 60, 14, 4) +
    line(244, 60, 14, 4) +
    line(264, 60, 10, 4) +
    line(90, 98, 150, 11, p.forest) +
    line(90, 118, 104, 11, p.forest) +
    line(90, 146, 178) +
    line(90, 158, 168) +
    line(90, 170, 120) +
    `<rect x="90" y="190" width="84" height="62" rx="8" fill="${p.moss.wash}"/>` +
    `<path d="M112 240c0-22 14-36 40-38c0 24-14 38-40 38Z" fill="${p.moss.base}"/>` +
    line(186, 194, 84) +
    line(186, 206, 76) +
    line(186, 218, 84) +
    line(186, 230, 50) +
    `<rect x="186" y="242" width="44" height="12" rx="6" fill="${p.pollen.base}"/>` +
    // pagination: this version has pages
    `<circle cx="166" cy="271" r="4" fill="${p.forest}"/><circle cx="180" cy="271" r="4" fill="#CFC6B2"/><circle cx="194" cy="271" r="4" fill="#CFC6B2"/>` +
    `</g></svg>`
  );
}

/* ------------------------------------------------------------------ micelio */

export function micelioArt() {
  const p = palette;
  const rand = rng(89);
  const glow = [p.moss.glow, p.teal.glow, p.pollen.glow];
  const paths = [];
  const nodes = [];
  const taken = [];
  const free = (x, y, gap) => taken.every(([tx, ty]) => Math.hypot(tx - x, ty - y) > gap);
  // three spores; each sends hyphae that wander, fork and stop when they meet another
  const spores = [
    [92, 210],
    [214, 96],
    [322, 214],
  ];
  spores.forEach(([sx, sy], s) => {
    const tips = [];
    const first = 5;
    for (let i = 0; i < first; i += 1) tips.push({ x: sx, y: sy, a: (i / first) * Math.PI * 2 + rand() * 0.8, depth: 0 });
    let budget = 46;
    while (tips.length && budget > 0) {
      const tip = tips.shift();
      let { x, y, a } = tip;
      let d = `M${f(x)} ${f(y)}`;
      const steps = 2 + Math.floor(rand() * 3);
      let alive = true;
      for (let i = 0; i < steps && alive; i += 1) {
        a += (rand() - 0.5) * 0.9;
        const len = 15 + rand() * 13;
        const nx = x + Math.cos(a) * len;
        const ny = y + Math.sin(a) * len;
        if (nx < -10 || nx > 410 || ny < -10 || ny > 310) alive = false;
        const cx1 = x + Math.cos(a - 0.35) * len * 0.5;
        const cy1 = y + Math.sin(a - 0.35) * len * 0.5;
        d += `Q${f(cx1)} ${f(cy1)} ${f(nx)} ${f(ny)}`;
        x = nx;
        y = ny;
        if (!free(x, y, 11)) alive = false; // it met another hypha: they join
        taken.push([x, y]);
      }
      budget -= 1;
      const width = Math.max(0.9, 2.6 - tip.depth * 0.5);
      paths.push(
        `<path class="art-hypha" style="--d:${tip.depth}" pathLength="1" d="${d}" fill="none" stroke="${glow[s]}" stroke-opacity="${f(0.85 - tip.depth * 0.12)}" stroke-width="${f(width)}" stroke-linecap="round"/>`,
      );
      nodes.push(`<circle class="art-node" style="--d:${nodes.length % 9}" cx="${f(x)}" cy="${f(y)}" r="${f(alive ? 2.2 : 3.1)}" fill="${glow[(s + (alive ? 0 : 1)) % 3]}"/>`);
      if (alive && tip.depth < 4) {
        tips.push({ x, y, a: a + 0.5 + rand() * 0.5, depth: tip.depth + 1 });
        if (rand() < 0.8) tips.push({ x, y, a: a - 0.5 - rand() * 0.5, depth: tip.depth + 1 });
      }
    }
  });
  const hubs = spores
    .map(
      ([x, y], s) =>
        `<circle cx="${x}" cy="${y}" r="26" fill="${glow[s]}" opacity="0.1"/><circle cx="${x}" cy="${y}" r="13" fill="${glow[s]}" opacity="0.18"/><circle cx="${x}" cy="${y}" r="5.5" fill="${glow[s]}"/>`,
    )
    .join('');
  return (
    open +
    `<defs><radialGradient id="art-night" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#16261F"/><stop offset="1" stop-color="${p.nightSunk}"/></radialGradient></defs>` +
    `<rect width="400" height="300" fill="url(#art-night)"/>` +
    paths.join('') +
    nodes.join('') +
    hubs +
    `</svg>`
  );
}

/* ------------------------------------------------------------------- bosque */

export function bosqueArt() {
  const p = palette;
  const rand = rng(144);
  const ground = 192;
  // a trunk: a tall, slightly tapered column that leaves the frame at the top
  const trunk = (x, w, fill, lean = 0) =>
    `<path d="M${f(x - w / 2)} ${ground + 4}L${f(x - w * 0.36 + lean)} -10L${f(x + w * 0.36 + lean)} -10L${f(x + w / 2)} ${ground + 4}Z" fill="${fill}"/>`;
  const row = (count, wMin, wMax, fill, jitter) => {
    let out = '';
    for (let i = 0; i < count; i += 1) {
      const x = ((i + 0.5) / count) * 430 - 15 + (rand() - 0.5) * jitter;
      out += trunk(x, wMin + rand() * (wMax - wMin), fill, (rand() - 0.5) * 8);
    }
    return out;
  };
  // the near trees, kept so the network can reach their roots
  const near = [38, 112, 178, 262, 330, 388].map((x) => ({ x: x + (rand() - 0.5) * 16, w: 17 + rand() * 12 }));
  const nearTrees = near.map((t) => trunk(t.x, t.w, '#0A241B', (rand() - 0.5) * 6)).join('');
  // under the soil: each tree's root reaches a node, and the nodes are linked in a network
  const glow = [p.teal.glow, p.moss.glow, p.pollen.glow];
  let net = '';
  const under = near.map((t, i) => ({ x: t.x + (rand() - 0.5) * 22, y: 232 + rand() * 42, c: glow[i % 3] }));
  near.forEach((t, i) => {
    const n = under[i];
    net += `<path class="art-hypha" style="--d:${i}" pathLength="1" d="M${f(t.x)} ${ground + 4}Q${f(t.x + 8)} ${f((ground + n.y) / 2)} ${f(n.x)} ${f(n.y)}" fill="none" stroke="${n.c}" stroke-width="1.8" stroke-opacity="0.85" stroke-linecap="round"/>`;
  });
  for (let i = 0; i < under.length - 1; i += 1) {
    const a = under[i];
    const b = under[i + 1];
    net += `<path class="art-hypha" style="--d:${i + 3}" pathLength="1" d="M${f(a.x)} ${f(a.y)}Q${f((a.x + b.x) / 2)} ${f(Math.max(a.y, b.y) + 18)} ${f(b.x)} ${f(b.y)}" fill="none" stroke="${a.c}" stroke-width="1.5" stroke-opacity="0.7" stroke-linecap="round"/>`;
    // a side thread now and then, ending in a small node
    if (i % 2 === 0) {
      const mx = (a.x + b.x) / 2;
      const my = Math.max(a.y, b.y) + 8;
      net += `<path class="art-hypha" style="--d:${i + 5}" pathLength="1" d="M${f(mx)} ${f(my)}Q${f(mx + 10)} ${f(my + 12)} ${f(mx + 4)} ${f(my + 24)}" fill="none" stroke="${b.c}" stroke-width="1.2" stroke-opacity="0.6" stroke-linecap="round"/><circle cx="${f(mx + 4)}" cy="${f(my + 24)}" r="2" fill="${b.c}"/>`;
    }
  }
  net += under
    .map(
      (n, i) =>
        `<circle cx="${f(n.x)}" cy="${f(n.y)}" r="10" fill="${n.c}" opacity="0.16"/><circle class="art-node" style="--d:${i}" cx="${f(n.x)}" cy="${f(n.y)}" r="3.4" fill="${n.c}"/>`,
    )
    .join('');
  return (
    open +
    `<defs>` +
    `<linearGradient id="art-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#143A40"/><stop offset="0.45" stop-color="#3A7A70"/><stop offset="0.8" stop-color="#E8B45A"/><stop offset="1" stop-color="#F8DC9A"/></linearGradient>` +
    `<radialGradient id="art-sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFF3CF"/><stop offset="0.35" stop-color="#FCE2A0" stop-opacity="0.8"/><stop offset="1" stop-color="#F6D38A" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="art-soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A2018"/><stop offset="1" stop-color="${p.nightSunk}"/></linearGradient>` +
    `</defs>` +
    `<rect width="400" height="${ground + 6}" fill="url(#art-sky)"/>` +
    `<circle cx="238" cy="${ground - 26}" r="110" fill="url(#art-sun)"/>` +
    `<g class="art-far" opacity="0.55">${row(16, 4, 8, '#2E6C5C', 16)}</g>` +
    `<g class="art-mid" opacity="0.85">${row(10, 8, 14, '#1B5140', 24)}</g>` +
    `<rect y="${ground}" width="400" height="${300 - ground}" fill="url(#art-soil)"/>` +
    `<g class="art-near">${nearTrees}${net}</g>` +
    `</svg>`
  );
}
