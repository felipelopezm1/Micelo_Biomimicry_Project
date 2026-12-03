/**
 * RI³ · the mark as data and functions.
 *
 * The primary mark is a phyllotaxis seed head: dots placed on Vogel's spiral
 * (each dot turned by the golden angle from the one before, its distance from
 * the centre growing with the square root of its index). In any seed head the
 * eye sees families of spiral arms whose counts are Fibonacci numbers. The mark
 * uses the family of 8 and picks out three of its arms, about a third of a turn
 * apart, for the three I's of the network's name: Internacional,
 * Interuniversitaria, Interinstitucional.
 *
 * Everything here is pure (no DOM), so it runs in the browser, in a worker and
 * in Node (scripts/build-brand.mjs writes the files in public/brand from it).
 *
 * Builders: use `phyllotaxisPoints()` to get the points and draw them yourself
 * (canvas, SVG, three.js instances), `markSVG()` for a ready SVG string,
 * `drawMark()` for a 2D canvas, and `palette` for colours in JS. `palette`
 * mirrors src/shared/brand/tokens.css: change both together.
 */

/** The golden angle in radians (about 137.508 degrees). */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/* ------------------------------------------------------------------ palette */

/**
 * The palette. Mirrors tokens.css.
 * Each accent has four steps: `ink` (text on light grounds, AA), `base`
 * (fills, large shapes), `glow` (text and fills on dark grounds, AA) and
 * `wash` / `washDark` (tinted surfaces).
 */
export const palette = {
  soil: '#1B1813',
  soilSoft: '#57524A',
  forest: '#0F3D2E',
  forestDeep: '#0A2A20',
  paper: '#F7F2E8',
  paperBright: '#FFFDF8',
  paperShade: '#EEE7D8',
  night: '#0D1512',
  nightRaised: '#15211C',
  nightSunk: '#080E0C',
  moon: '#F2EDE0',
  moonSoft: '#B3B8A8',

  moss: { ink: '#3D6719', base: '#5C8A2E', glow: '#9FCE6C', wash: '#E6EDD3', washDark: '#1B2A17' },
  teal: { ink: '#0D6165', base: '#17858A', glow: '#5FD0C7', wash: '#D9ECE8', washDark: '#12292A' },
  pollen: { ink: '#855600', base: '#E9A31A', glow: '#F4BC4B', wash: '#F8E9C4', washDark: '#2E2410' },
  spore: { ink: '#5B41A6', base: '#8C6FD1', glow: '#BBA7F6', wash: '#E9E2F6', washDark: '#221D38' },

  light: {
    bg: '#F7F2E8',
    bgRaised: '#FFFDF8',
    bgSunk: '#EEE7D8',
    text: '#1B1813',
    textMuted: '#57524A',
    heading: '#0F3D2E',
    line: '#D8CFBB',
    lineStrong: '#857E6C',
    brand: '#0F3D2E',
    onBrand: '#F7F2E8',
    link: '#0D6165',
    focus: '#5B41A6',
    accent: { moss: '#5C8A2E', teal: '#17858A', pollen: '#E9A31A', spore: '#8C6FD1' },
    ink: { moss: '#3D6719', teal: '#0D6165', pollen: '#855600', spore: '#5B41A6' },
    wash: { moss: '#E6EDD3', teal: '#D9ECE8', pollen: '#F8E9C4', spore: '#E9E2F6' },
  },
  dark: {
    bg: '#0D1512',
    bgRaised: '#15211C',
    bgSunk: '#080E0C',
    text: '#F2EDE0',
    textMuted: '#B3B8A8',
    heading: '#F2EDE0',
    line: '#26352E',
    lineStrong: '#6F7C72',
    brand: '#9FCE6C',
    onBrand: '#0D1512',
    link: '#5FD0C7',
    focus: '#F4BC4B',
    accent: { moss: '#9FCE6C', teal: '#5FD0C7', pollen: '#F4BC4B', spore: '#BBA7F6' },
    ink: { moss: '#9FCE6C', teal: '#5FD0C7', pollen: '#F4BC4B', spore: '#BBA7F6' },
    wash: { moss: '#1B2A17', teal: '#12292A', pollen: '#2E2410', spore: '#221D38' },
  },
};

/* ------------------------------------------------------------- the geometry */

/**
 * The mark's fixed numbers. `family` is the family of spiral arms the three
 * I's are taken from (8, a Fibonacci number); `arms` are the three residues
 * (index modulo `family`) that are picked out. Arms 0, 1 and 7 of the family
 * of 8 leave the centre at about 0, 137.5 and 242.5 degrees: the closest a
 * true seed head comes to a three-fold figure.
 */
export const MARK = Object.freeze({
  n: 55,
  seedN: 34,
  family: 8,
  arms: Object.freeze([0, 1, 7]),
  /** radians; turns the whole figure so one arm leaves towards the top */
  rotation: -1.92,
  /** dot radii as a share of the head's radius: [at the centre, at the rim] */
  dot: Object.freeze([0.028, 0.06]),
  armDot: Object.freeze([0.044, 0.1]),
  /** the first index that counts as part of an arm (the innermost dots stay neutral) */
  armStart: 7,
  seedArmStart: 6,
  /** in the seed, a bead's radius as a share of the gap to its neighbour on the arm */
  seedBead: 0.5,
});

/**
 * Points of a phyllotaxis seed head (Vogel's model).
 *
 * @param {number} [n=55] how many dots
 * @param {object} [options]
 * @param {number} [options.radius=1] radius of the head (centre of the outermost dots)
 * @param {number} [options.cx=0]
 * @param {number} [options.cy=0]
 * @param {number} [options.rotation] radians added to every angle (default: the mark's)
 * @param {number} [options.angle] divergence angle in radians (default: the golden angle)
 * @param {number} [options.family=8] the family of arms to label
 * @param {number[]} [options.arms=[0,1,7]] which arms of that family are the three I's
 * @param {number} [options.armStart] first index that may belong to an arm
 * @param {[number, number]} [options.dot] radius of an ordinary dot at the centre and at the rim (share of `radius`)
 * @param {[number, number]} [options.armDot] the same for a dot on one of the three arms
 * @param {number} [options.start=0] index of the first dot (skip the innermost ones)
 * @returns {{index:number,x:number,y:number,angle:number,distance:number,r:number,arm:number,order:number}[]}
 *   `distance` runs 0..1 from the centre to the rim, `arm` is 0, 1, 2 or -1,
 *   `order` is the dot's rank along its arm (0 nearest the centre) or -1.
 */
export function phyllotaxisPoints(n = MARK.n, options = {}) {
  const {
    radius = 1,
    cx = 0,
    cy = 0,
    rotation = MARK.rotation,
    angle = GOLDEN_ANGLE,
    family = MARK.family,
    arms = MARK.arms,
    armStart = MARK.armStart,
    dot = MARK.dot,
    armDot = MARK.armDot,
    start = 0,
  } = options;
  const total = Math.max(1, Math.floor(n));
  const order = arms.map(() => 0);
  const points = [];
  for (let index = start; index < total; index += 1) {
    const distance = Math.sqrt((index + 0.5) / total);
    const theta = index * angle + rotation;
    const arm = index >= armStart ? arms.indexOf(index % family) : -1;
    const size = arm >= 0 ? armDot : dot;
    points.push({
      index,
      x: cx + Math.cos(theta) * distance * radius,
      y: cy + Math.sin(theta) * distance * radius,
      angle: theta,
      distance,
      r: (size[0] + (size[1] - size[0]) * distance) * radius,
      arm,
      order: arm >= 0 ? order[arm]++ : -1,
    });
  }
  return points;
}

/**
 * The points of the mark itself.
 *
 * `full` is the whole seed head, 55 dots, with the three arms picked out. Use
 * it from about 48 px up.
 *
 * `seed` is the small-size mark: the three arms alone, 4 beads each, sized so
 * each just touches the next, meant to sit on a solid disc (see `markSVG`). The beads
 * are centred on their own centre of mass, an optical correction, so the
 * figure sits in the middle of the disc. Use it below 48 px: favicons, app
 * icons, a nav bar on a phone.
 *
 * @param {'full'|'seed'} [variant='full']
 * @param {object} [options] the options of `phyllotaxisPoints`
 */
export function markPoints(variant = 'full', options = {}) {
  if (variant !== 'seed') return phyllotaxisPoints(MARK.n, options);
  const { radius = 1, cx = 0, cy = 0, ...rest } = options;
  const beads = phyllotaxisPoints(MARK.seedN, { armStart: MARK.seedArmStart, ...rest }).filter(
    (p) => p.arm >= 0,
  );
  let mass = 0;
  let mx = 0;
  let my = 0;
  for (const p of beads) {
    let gap = Infinity;
    for (const q of beads) {
      if (q !== p && q.arm === p.arm) gap = Math.min(gap, Math.hypot(q.x - p.x, q.y - p.y));
    }
    p.r = gap * MARK.seedBead;
    const area = p.r * p.r;
    mass += area;
    mx += p.x * area;
    my += p.y * area;
  }
  mx /= mass;
  my /= mass;
  // after centring, scale so the outermost bead edge sits exactly on `radius`
  let reach = 0;
  for (const p of beads) reach = Math.max(reach, Math.hypot(p.x - mx, p.y - my) + p.r);
  const k = radius / reach;
  for (const p of beads) {
    p.x = cx + (p.x - mx) * k;
    p.y = cy + (p.y - my) * k;
    p.r *= k;
  }
  return beads;
}

/* ---------------------------------------------------------------- colouring */

/**
 * The colours of the mark for a tone.
 * - `color`: for light grounds. Full: forest dots, the arms in pollen, moss
 *   and teal. Seed: a forest disc, the arms glowing on it.
 * - `reversed`: for dark grounds. Full: pale dots, glowing arms. Seed: a pale
 *   disc, the arms in the base accents.
 * - `mono`: one colour. Full: the arms told apart by size alone. Seed: the
 *   arms cut out of the disc.
 *
 * @param {'color'|'reversed'|'mono'} [tone='color']
 * @param {string} [color] the single colour of `mono` (default `currentColor`)
 * @param {'full'|'seed'} [variant='full']
 * @returns {{dot:string, arms:string[], disc:string}}
 */
export function markColors(tone = 'color', color = 'currentColor', variant = 'full') {
  if (tone === 'mono') return { dot: color, arms: [color, color, color], disc: color };
  const glow = [palette.pollen.glow, palette.moss.glow, palette.teal.glow];
  const base = [palette.pollen.base, palette.moss.base, palette.teal.base];
  if (tone === 'reversed') {
    return variant === 'seed'
      ? { dot: palette.forest, arms: [palette.pollen.base, palette.moss.ink, palette.teal.ink], disc: palette.moon }
      : { dot: '#DCE8D9', arms: glow, disc: palette.moon };
  }
  return variant === 'seed'
    ? { dot: palette.paper, arms: glow, disc: palette.forest }
    : { dot: palette.forest, arms: base, disc: palette.forest };
}

const f = (v) => Number(v.toFixed(2));

/** A circle as a closed path (two arcs), for cut-outs with fill-rule evenodd. */
function circlePath(x, y, r) {
  return `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`;
}

/**
 * The mark as an SVG string, drawn in a 100-unit box.
 *
 * @param {object} [options]
 * @param {number|string|null} [options.size=128] width and height attribute; null leaves them out (size it with CSS)
 * @param {'full'|'seed'} [options.variant='full'] `seed` is the small-size mark: the three arms on a disc
 * @param {'color'|'reversed'|'mono'} [options.tone='color']
 * @param {string} [options.color='currentColor'] the colour of `mono`
 * @param {{dot?:string, arms?:string[], disc?:string}} [options.colors] override the tone's colours
 * @param {'disc'|'tile'|'none'} [options.ground] what the seed sits on: a disc (default), a rounded
 *   square that fills the box (app icons), or nothing (the beads alone)
 * @param {number} [options.tileRadius=22] corner radius of the tile
 * @param {string|null} [options.title='RI³'] accessible name; null marks the SVG as decorative
 * @param {boolean} [options.animate=false] gives every dot `class="ri3-dot"` and a `--i` custom
 *   property (its rank from the centre out) so CSS or JS can grow the mark dot by dot
 * @param {string} [options.className] class on the <svg>
 * @param {object} [options.points] options handed on to `phyllotaxisPoints`
 * @returns {string}
 */
export function markSVG(options = {}) {
  const {
    size = 128,
    variant = 'full',
    tone = 'color',
    color = 'currentColor',
    ground = variant === 'seed' ? 'disc' : 'none',
    tileRadius = 22,
    title = 'RI³',
    animate = false,
    className = '',
    points: pointOptions = {},
  } = options;
  const colors = { ...markColors(tone, color, variant), ...options.colors };
  const seed = variant === 'seed';
  // full: dot centres reach 44 units (edges about 48); seed: bead edges reach `radius`
  const radius = seed ? (ground === 'tile' ? 37 : ground === 'disc' ? 41 : 49) : 44;
  const pts = markPoints(variant, { radius, cx: 50, cy: 50, ...pointOptions });
  let body = '';
  if (seed && tone === 'mono' && ground !== 'none') {
    // one colour: the beads are holes in the ground
    const outline =
      ground === 'tile'
        ? `M${tileRadius} 0h${100 - 2 * tileRadius}a${tileRadius} ${tileRadius} 0 0 1 ${tileRadius} ${tileRadius}v${100 - 2 * tileRadius}a${tileRadius} ${tileRadius} 0 0 1 -${tileRadius} ${tileRadius}h-${100 - 2 * tileRadius}a${tileRadius} ${tileRadius} 0 0 1 -${tileRadius} -${tileRadius}v-${100 - 2 * tileRadius}a${tileRadius} ${tileRadius} 0 0 1 ${tileRadius} -${tileRadius}z`
        : circlePath(50, 50, 49);
    body = `<path fill="${colors.disc}" fill-rule="evenodd" d="${outline}${pts
      .map((p) => circlePath(p.x, p.y, p.r))
      .join('')}"/>`;
  } else {
    if (seed && ground === 'disc') body += `<circle cx="50" cy="50" r="49" fill="${colors.disc}"/>`;
    if (seed && ground === 'tile') {
      body += `<rect width="100" height="100" rx="${tileRadius}" fill="${colors.disc}"/>`;
    }
    body += pts
      .map((p, i) => {
        const fill = p.arm >= 0 ? colors.arms[p.arm] : colors.dot;
        const extra = animate
          ? ` class="ri3-dot${p.arm >= 0 ? ` ri3-arm ri3-arm-${p.arm}` : ''}" style="--i:${i}"`
          : '';
        return `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(p.r)}" fill="${fill}"${extra}/>`;
      })
      .join('');
  }
  const dims = size == null ? '' : ` width="${size}" height="${size}"`;
  const cls = className ? ` class="${className}"` : '';
  const a11y = title
    ? ` role="img" aria-label="${title}"`
    : ' aria-hidden="true" focusable="false"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims}${cls}${a11y}>${body}</svg>`;
}

/**
 * Draw the full mark on a 2D canvas (the seed head, growing from the centre out).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} [options]
 * @param {number} [options.x=0] centre
 * @param {number} [options.y=0]
 * @param {number} [options.radius=100]
 * @param {'color'|'reversed'|'mono'} [options.tone='color']
 * @param {string} [options.color='#0F3D2E'] the colour of `mono`
 * @param {{dot:string, arms:string[]}} [options.colors] override the tone's colours
 * @param {number} [options.progress=1] 0..1: how much of the head has grown
 * @param {number} [options.n=55] how many dots (more for a backdrop: 233, 377 ...)
 * @param {number} [options.rotation] radians
 * @param {object} [options.points] more options for `phyllotaxisPoints`
 */
export function drawMark(ctx, options = {}) {
  const {
    x = 0,
    y = 0,
    radius = 100,
    tone = 'color',
    color = palette.forest,
    progress = 1,
    n = MARK.n,
    rotation = MARK.rotation,
    points: pointOptions = {},
  } = options;
  const colors = options.colors || markColors(tone, color);
  const pts = phyllotaxisPoints(n, { radius, cx: x, cy: y, rotation, ...pointOptions });
  const shown = Math.max(0, Math.min(1, progress)) * pts.length;
  for (let i = 0; i < pts.length && i < shown; i += 1) {
    const p = pts[i];
    // the newest dot swells in rather than popping
    const grow = Math.min(1, shown - i);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.3 + 0.7 * grow), 0, Math.PI * 2);
    ctx.fillStyle = p.arm >= 0 ? colors.arms[p.arm] : colors.dot;
    ctx.globalAlpha = grow;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
