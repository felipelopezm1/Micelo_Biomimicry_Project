/**
 * v1 · the background: a slow mesh gradient of the brand's nature tones
 * (moss, water, pollen, spore on paper), computed by our own small field
 * function on a tiny pixel buffer and stretched over the window (a 2D
 * canvas, no WebGL and no library).
 *
 * - Five soft colour spots drift on slow paths over the paper colour; the
 *   plane they sit on is warped by two octaves of noise, so the edges look
 *   grown rather than drawn.
 * - The field leans toward the pointer and the nearest spot is dragged
 *   after it with heavy easing.
 * - Scrolling sways the spots and blends the palette from the page's first
 *   set of colours to its second; each page has its own two sets, and a page
 *   starts from the colours the previous page ended on.
 * - The field is blurry by nature, so it is computed at about 160 pixels on
 *   its long side whatever the size of the screen (the browser smooths it
 *   as it stretches it) and at about thirty frames a second: one or two
 *   milliseconds a frame on a laptop, with or without a graphics card, and a
 *   smaller buffer on a device that turns out to be slower.
 *   Paused when the tab is hidden; one still frame under reduced motion,
 *   with Save-Data, or when the reader pauses it.
 * - It used to be a WebGL fragment shader. On a computer without a graphics
 *   card the browser then runs the shader in software (slow, and Chrome
 *   warns in the console on every page), and nothing tells a page that
 *   beforehand. The same arithmetic on a small buffer looks the same and
 *   costs less everywhere.
 * - Until the first frame is drawn (and if a canvas cannot be had at all)
 *   the CSS gradient under the canvas (styles/base.css) shows.
 *
 * Every colour is read from the brand tokens at run time, so the field has
 * no colour of its own and follows the light and dark themes.
 */
import { prefersReducedMotion, onReducedMotionChange, whenVisible } from '../shared/motion.js';
import { onThemeChange, getTheme } from '../shared/theme.js';
import { PAGES } from './site.js';

/* ------------------------------------------------------------ the field */

const LONG_SIDE = 160; // pixels of the buffer along the window's long side
const MIN_LONG_SIDE = 80;
const FRAME_BUDGET = 4; // milliseconds a frame may cost on average before the buffer is made smaller
const GRID = 8; // the noise warp is computed every GRID pixels and interpolated between

/* exp(-x) from a table: seven of them a pixel is the whole cost of a frame */
const EXP_MAX = 16;
const EXP_STEPS = 2048;
const EXP_TABLE = new Float32Array(EXP_STEPS + 2);
for (let i = 0; i < EXP_TABLE.length; i += 1) EXP_TABLE[i] = Math.exp((-i * EXP_MAX) / EXP_STEPS);
const expNeg = (x) => {
  if (x >= EXP_MAX) return 0;
  const f = x * (EXP_STEPS / EXP_MAX);
  const i = f | 0;
  const a = EXP_TABLE[i];
  return a + (EXP_TABLE[i + 1] - a) * (f - i);
};

const fract = (v) => v - Math.floor(v);
function hash(x, y) {
  let px = fract(x * 123.34);
  let py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d;
  py += d;
  return fract(px * py);
}
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const c = hash(ix, iy + 1);
  const top = a + (hash(ix + 1, iy) - a) * ux;
  const bottom = c + (hash(ix + 1, iy + 1) - c) * ux;
  return top + (bottom - top) * uy;
}
const fbm = (x, y) => noise(x, y) * 0.65 + noise(x * 2.03 + 7.1, y * 2.03 + 7.1) * 0.35;

/**
 * The painter of one frame into an ImageData. Coordinates are those of the
 * drawing: x from 0 to the aspect ratio, y from 0 (bottom) to 1 (top).
 */
function makeField() {
  let w = 0;
  let h = 0;
  let gw = 0;
  let gh = 0;
  let warpX = new Float32Array(0);
  let warpY = new Float32Array(0);

  function size(width, height) {
    w = width;
    h = height;
    gw = Math.ceil(w / GRID) + 2;
    gh = Math.ceil(h / GRID) + 2;
    warpX = new Float32Array(gw * gh);
    warpY = new Float32Array(gw * gh);
  }

  /**
   * @param {Uint8ClampedArray} out RGBA, w * h * 4
   * @param {{time: number, pointerX: number, pointerY: number, lean: number, base: number[], colors: Float32Array, spots: Float32Array, radii: Float32Array}} u
   */
  function paint(out, u) {
    const asp = w / h;
    const t = u.time;

    // organic distortion: the plane itself is warped by slow noise
    for (let gy = 0; gy < gh; gy += 1) {
      const py = 1 - (gy * GRID) / h;
      for (let gx = 0; gx < gw; gx += 1) {
        const px = ((gx * GRID) / w) * asp;
        const k = gy * gw + gx;
        warpX[k] = (fbm(px * 1.15, py * 1.15 + t * 0.021) - 0.5) * 0.46;
        warpY[k] = (fbm(px * 1.15 + 4.7, py * 1.15 - t * 0.017) - 0.5) * 0.46;
      }
    }

    const midX = asp * 0.5;
    const swirl = 0.14 * Math.sin(t * 0.05);
    const mx = u.pointerX * asp;
    const my = u.pointerY;
    const lean = 0.24 * u.lean;
    const c = u.colors;
    const s = u.spots;
    const inv = [0, 0, 0, 0, 0];
    for (let i = 0; i < 5; i += 1) inv[i] = 1 / (u.radii[i] * u.radii[i]);
    const [br, bg, bb] = u.base;

    let o = 0;
    for (let j = 0; j < h; j += 1) {
      const y = 1 - (j + 0.5) / h;
      const fy = (j + 0.5) / GRID;
      const gy = fy | 0;
      const ty = fy - gy;
      const row0 = gy * gw;
      const row1 = row0 + gw;
      for (let i = 0; i < w; i += 1) {
        const fx = (i + 0.5) / GRID;
        const gx = fx | 0;
        const tx = fx - gx;
        const a0 = warpX[row0 + gx];
        const a1 = warpX[row1 + gx];
        const b0 = warpY[row0 + gx];
        const b1 = warpY[row1 + gx];
        const wx0 = a0 + (warpX[row0 + gx + 1] - a0) * tx;
        const wx1 = a1 + (warpX[row1 + gx + 1] - a1) * tx;
        const wy0 = b0 + (warpY[row0 + gx + 1] - b0) * tx;
        const wy1 = b1 + (warpY[row1 + gx + 1] - b1) * tx;
        let qx = ((i + 0.5) / w) * asp + wx0 + (wx1 - wx0) * ty;
        let qy = y + wy0 + (wy1 - wy0) * ty;

        // a slight swirl around the middle (the angle is small: two terms of the series are exact enough)
        const cx = qx - midX;
        const cy = qy - 0.5;
        const a = swirl * expNeg((cx * cx + cy * cy) * 1.2);
        const sin = a - (a * a * a) / 6;
        const cos = 1 - (a * a) / 2;
        qx = midX + cos * cx + sin * cy;
        qy = 0.5 - sin * cx + cos * cy;

        // lean toward the pointer
        if (lean > 0.0005) {
          const dx = qx - mx;
          const dy = qy - my;
          const pull = lean * expNeg((dx * dx + dy * dy) * 4);
          qx -= dx * pull;
          qy -= dy * pull;
        }

        let r = 0;
        let g = 0;
        let b = 0;
        let sum = 0;
        for (let n = 0; n < 5; n += 1) {
          const ex = qx - s[n * 2];
          const ey = qy - s[n * 2 + 1];
          const weight = expNeg((ex * ex + ey * ey) * inv[n]);
          r += c[n * 3] * weight;
          g += c[n * 3 + 1] * weight;
          b += c[n * 3 + 2] * weight;
          sum += weight;
        }
        const cover = ((1 - expNeg(sum * 1.5)) * 0.96) / (sum > 0.0001 ? sum : 0.0001);
        const keep = 1 - cover * sum;
        out[o] = (br * keep + r * cover) * 255;
        out[o + 1] = (bg * keep + g * cover) * 255;
        out[o + 2] = (bb * keep + b * cover) * 255;
        out[o + 3] = 255;
        o += 4;
      }
    }
  }

  return { size, paint };
}

/* the spots: where each lives (0..1, y up), how big, how it drifts and how it answers the scroll */
const SPOTS = [
  { x: 0.1, y: 0.86, r: 0.46, ox: 0.1, oy: 0.07, s: 0.061, ph: 0.3, sx: 0.5, sy: 0.9, sp: 1.1 },
  { x: 0.92, y: 0.72, r: 0.4, ox: 0.08, oy: 0.11, s: 0.047, ph: 2.1, sx: 0.7, sy: 0.6, sp: 2.4 },
  { x: 0.78, y: 0.14, r: 0.48, ox: 0.12, oy: 0.08, s: 0.053, ph: 4.0, sx: 0.4, sy: 0.8, sp: 0.2 },
  { x: 0.16, y: 0.18, r: 0.38, ox: 0.09, oy: 0.1, s: 0.07, ph: 5.2, sx: 0.6, sy: 0.7, sp: 3.6 },
  { x: 0.52, y: 0.52, r: 0.3, ox: 0.16, oy: 0.12, s: 0.039, ph: 1.4, sx: 0.9, sy: 0.5, sp: 5.0 },
];

const STORE = 'ri3:v1:bg';
const PAUSE = 'ri3:v1:bg-paused';

const hexToRgb = (hex) => {
  const m = String(hex).trim().replace('#', '');
  const full = m.length === 3 ? [...m].map((ch) => ch + ch).join('') : m;
  const n = parseInt(full, 16);
  return Number.isNaN(n) ? [1, 1, 1] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The spot colours of the current theme, from the tokens. */
function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const token = (name) => hexToRgb(css.getPropertyValue(name));
  const dark = getTheme() === 'dark';
  const k = dark ? 0.2 : 0.36; // how far each wash is pushed toward its accent
  const tone = (name) => mix(token(`--wash-${name}`), token(`--accent-${name}`), k);
  return {
    base: token('--bg'),
    moss: tone('moss'),
    teal: tone('teal'),
    pollen: tone('pollen'),
    spore: tone('spore'),
  };
}

export function isBackgroundPaused() {
  try {
    return window.localStorage.getItem(PAUSE) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {string} page a key of PAGES
 * @returns {{ setPaused: (paused: boolean) => void, paused: () => boolean }}
 */
export function initBackground(page) {
  const holder = document.querySelector('.bg');
  const canvas = holder?.querySelector('canvas');
  const api = { setPaused() {}, paused: isBackgroundPaused };
  if (!holder || !canvas) return api;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return api;
  const field = makeField();

  const conf = PAGES[page] || PAGES.home;
  let pal = readPalette();
  const target = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const k = Math.min(1, Math.max(0, window.scrollY / max));
    return conf.tint.map((name, i) => mix(pal[name], pal[conf.tintEnd[i]], k));
  };

  // start from where the previous page left off, so a page change is one continuous drift
  let time = 14;
  let shown = target();
  let base = pal.base;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STORE) || 'null');
    if (saved && Date.now() - saved.at < 6000 && saved.theme === getTheme()) {
      time = saved.time;
      shown = saved.colors;
    }
  } catch {
    /* a fresh start */
  }

  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, lean: 0, tlean: 0 };
  const pulls = SPOTS.map(() => ({ x: 0, y: 0 }));
  const flatC = new Float32Array(15);
  const flatP = new Float32Array(10);
  const flatR = new Float32Array(5);
  let width = 0;
  let height = 0;

  let image = null;
  let longSide = LONG_SIDE;

  function resize() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const scale = longSide / Math.max(vw, vh);
    const w = Math.max(8, Math.round(vw * scale));
    const h = Math.max(8, Math.round(vh * scale));
    if (w === width && h === height) return;
    width = w;
    height = h;
    canvas.width = w;
    canvas.height = h;
    image = ctx.createImageData(w, h);
    field.size(w, h);
  }

  /* if a device turns out to be slow at this, it gets a smaller buffer */
  let cost = 0;
  let costFrames = 0;
  function account(ms) {
    cost += ms;
    costFrames += 1;
    if (costFrames < 24) return;
    const mean = cost / costFrames;
    cost = 0;
    costFrames = 0;
    if (mean > FRAME_BUDGET && longSide > MIN_LONG_SIDE) longSide = Math.max(MIN_LONG_SIDE, Math.round(longSide * 0.75));
  }

  function draw(dt, still) {
    resize();
    const asp = width / height;
    const narrow = asp < 0.8;
    const goal = target();
    const ease = still ? 1 : 1 - Math.exp(-dt * 2.2);
    for (let i = 0; i < 5; i += 1) shown[i] = mix(shown[i], goal[i], ease);
    base = mix(base, pal.base, still ? 1 : 1 - Math.exp(-dt * 6));

    const pe = still ? 1 : 1 - Math.pow(0.96, dt * 60);
    pointer.x += (pointer.tx - pointer.x) * pe;
    pointer.y += (pointer.ty - pointer.y) * pe;
    pointer.lean += (pointer.tlean - pointer.lean) * pe;

    const s = window.scrollY / Math.max(1, window.innerHeight);
    let nearest = -1;
    let best = Infinity;
    const pos = SPOTS.map((spot, i) => {
      const x = spot.x + spot.ox * Math.cos(time * spot.s + spot.ph) + 0.1 * Math.sin(s * spot.sx + spot.sp);
      const y = spot.y + spot.oy * Math.sin(time * spot.s * 1.3 + spot.ph) + 0.2 * Math.sin(s * spot.sy + spot.sp * 1.7);
      const dx = (pointer.tx - x) * asp;
      const dy = pointer.ty - y;
      const dist = dx * dx + dy * dy;
      if (dist < best) {
        best = dist;
        nearest = i;
      }
      return [x, y];
    });
    const drag = still ? 0 : 1 - Math.pow(0.97, dt * 60);
    for (let i = 0; i < 5; i += 1) {
      const want = i === nearest && pointer.tlean > 0 ? [(pointer.tx - pos[i][0]) * 0.38, (pointer.ty - pos[i][1]) * 0.38] : [0, 0];
      pulls[i].x += (want[0] - pulls[i].x) * drag;
      pulls[i].y += (want[1] - pulls[i].y) * drag;
      flatP[i * 2] = (pos[i][0] + pulls[i].x) * asp;
      flatP[i * 2 + 1] = pos[i][1] + pulls[i].y;
      flatR[i] = SPOTS[i].r * (narrow ? 0.72 : Math.min(1.25, 0.7 + asp * 0.25));
      flatC.set(shown[i], i * 3);
    }
    const before = performance.now();
    field.paint(image.data, {
      time,
      pointerX: pointer.x,
      pointerY: pointer.y,
      lean: still ? 0 : pointer.lean,
      base,
      colors: flatC,
      spots: flatP,
      radii: flatR,
    });
    ctx.putImageData(image, 0, 0);
    if (!still) account(performance.now() - before);
    holder.classList.add('is-live');
  }

  /* the loop: about thirty frames a second, only while the tab is in front */
  let raf = 0;
  let last = 0;
  let acc = 0;
  let running = false;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033;
    last = now;
    acc += dt;
    if (acc < 1 / 32) return;
    time += acc;
    draw(acc, false);
    acc = 0;
  };
  const start = () => {
    if (running || still()) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  let paused = isBackgroundPaused();
  const still = () => paused || saveData || prefersReducedMotion();
  const stillFrame = () => {
    shown = target();
    draw(0, true);
  };

  let visible = false;
  whenVisible(
    canvas,
    () => {
      visible = true;
      if (still()) stillFrame();
      else start();
    },
    () => {
      visible = false;
      stop();
    },
    { rootMargin: '0px' },
  );
  const refresh = () => {
    stop();
    if (still()) stillFrame();
    else if (visible) start();
  };
  onReducedMotionChange(refresh);
  onThemeChange(() => {
    pal = readPalette();
    if (still()) stillFrame();
  });
  window.addEventListener('resize', () => {
    if (still()) stillFrame();
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      pointer.tx = event.clientX / window.innerWidth;
      pointer.ty = 1 - event.clientY / window.innerHeight;
      pointer.tlean = 1;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.tlean = 0;
  });

  window.addEventListener('pagehide', () => {
    try {
      window.sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), time, colors: shown, theme: getTheme() }));
    } catch {
      /* nothing to carry over */
    }
  });
  api.setPaused = (value) => {
    paused = Boolean(value);
    try {
      if (paused) window.localStorage.setItem(PAUSE, '1');
      else window.localStorage.removeItem(PAUSE);
    } catch {
      /* applies to this page only */
    }
    refresh();
  };
  api.paused = () => paused;
  return api;
}
