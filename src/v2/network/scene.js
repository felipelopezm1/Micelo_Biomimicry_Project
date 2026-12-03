/**
 * RI³ v2 · drawing the mycelium.
 *
 * Two fixed canvases, one over the other:
 *  - the still layer holds the network itself. It is redrawn only when the
 *    camera or the amount of network shown changes (while scrolling);
 *  - the live layer holds what moves by itself: pulses along the hyphae,
 *    spores, the glow at the growing tips and near the pointer. It is small
 *    work per frame and it stops when motion is paused, reduced or hidden.
 *
 * The network is grown once (grow.js). Scroll only chooses how much of it is
 * drawn and where the camera rests.
 */
import { grow, SPACING, CHAPTERS, rng } from './grow.js';
import { palette, phyllotaxisPoints } from '../../shared/brand/mark.js';
import { prefersReducedMotion, cappedDPR, whenVisible } from '../../shared/motion.js';

const hexToRgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const ACCENT = {
  pollen: hexToRgb(palette.pollen.glow),
  moss: hexToRgb(palette.moss.glow),
  teal: hexToRgb(palette.teal.glow),
  spore: hexToRgb(palette.spore.glow),
};
const MOON = hexToRgb(palette.moon);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const STEPS = 4; // colour steps per chapter
const WIDTHS = [0.75, 1.1, 1.65, 2.4, 3.4]; // px at a 900 px tall viewport
const CORE_ALPHA = [0.42, 0.55, 0.7, 0.82, 0.9];
const widthClass = (r) => (r < 1.6 ? 0 : r < 3.2 ? 1 : r < 6.5 ? 2 : r < 12 ? 3 : 4);

/** A soft round glow as a sprite, so the live layer never builds gradients per frame. */
function glowSprite(color, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, rgba(color, 0.95));
  grad.addColorStop(0.18, rgba(color, 0.5));
  grad.addColorStop(0.5, rgba(color, 0.12));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * @param {object} options
 * @param {HTMLElement} options.wrap the fixed element that holds both canvases
 * @param {HTMLCanvasElement} options.still
 * @param {HTMLCanvasElement} options.live
 * @param {string[]} options.accents one accent name per chapter
 * @param {(value: number) => void} [options.onBreath] called with 0..1 on the shared five-second breath
 */
export function createScene({ wrap, still, live, accents, onBreath }) {
  const sctx = still.getContext('2d', { alpha: true });
  const lctx = live.getContext('2d', { alpha: true });
  if (!sctx || !lctx) return null;

  const chapterColor = accents.map((name) => ACCENT[name] || ACCENT.moss);
  /** colour of the network at a world depth */
  const colorAt = (y) => {
    const u = Math.min(CHAPTERS - 1, Math.max(0, (y - 0.5) / SPACING));
    const k = Math.min(CHAPTERS - 1, Math.floor(u));
    const next = Math.min(CHAPTERS - 1, k + 1);
    return mix(chapterColor[k], chapterColor[next], smooth(0.3, 0.92, u - k));
  };

  let net = null; // the grown network
  let buckets = [];
  let cells = new Map(); // world cell -> segment indices, for the pointer
  const CELL = 0.1;
  let W = 0;
  let H = 0;
  let scale = 1;
  let dpr = 1;
  let layout = '';

  const cam = { y: 0.5, target: 0.5 };
  const shown = { reach: 0, target: 0 };
  let reduced = prefersReducedMotion();
  let paused = false;
  let quality = 2; // 2 full, 1 lighter, 0 bare
  let dirty = true;
  let grownAt = 0; // for the opening growth
  let clock = 0;
  const pointer = { x: -9999, y: -9999, seen: -1e9, inside: false, moved: 0 };

  const sprites = {};
  for (const [name, color] of Object.entries(ACCENT)) sprites[name] = glowSprite(color);
  sprites.moon = glowSprite(MOON);
  const spriteFor = (y) => {
    const u = Math.min(CHAPTERS - 1, Math.max(0, Math.round((y - 0.5) / SPACING + 0.1)));
    return sprites[accents[u]] || sprites.moss;
  };

  const sx = (x) => W / 2 + x * scale;
  const sy = (y) => H / 2 + (y - cam.y) * scale;

  /* ------------------------------------------------------------- building */
  function build() {
    const want = W / H < 0.8 ? 'tall' : 'wide';
    if (net && want === layout) return;
    layout = want;
    net = grow({ layout });
    const { data, count } = net;
    // group the segments by colour step and width, in reach order
    const groups = new Map();
    for (let i = 0; i < count; i += 1) {
      const o = i * 6;
      const y = (data[o + 1] + data[o + 3]) / 2;
      const step = Math.max(0, Math.round(((y - 0.5) / SPACING) * STEPS));
      const wc = widthClass(data[o + 5]);
      const key = step * 8 + wc;
      let g = groups.get(key);
      if (!g) {
        g = { step, wc, idx: [] };
        groups.set(key, g);
      }
      g.idx.push(i);
    }
    buckets = [...groups.values()].map((g) => {
      const n = g.idx.length;
      const xy = new Float32Array(n * 4);
      const reach = new Float32Array(n);
      let y0 = Infinity;
      let y1 = -Infinity;
      for (let k = 0; k < n; k += 1) {
        const o = g.idx[k] * 6;
        xy.set(data.subarray(o, o + 4), k * 4);
        reach[k] = data[o + 4];
        y0 = Math.min(y0, data[o + 1], data[o + 3]);
        y1 = Math.max(y1, data[o + 1], data[o + 3]);
      }
      const yMid = (g.step / STEPS) * SPACING + 0.5;
      return { wc: g.wc, xy, reach, n, y0, y1, color: colorAt(yMid) };
    });
    cells = new Map();
    for (let i = 0; i < count; i += 1) {
      const o = i * 6;
      const key = Math.floor(((data[o] + data[o + 2]) / 2 + 4) / CELL) * 1000 + Math.floor((data[o + 1] + data[o + 3]) / 2 / CELL);
      let list = cells.get(key);
      if (!list) cells.set(key, (list = []));
      list.push(i);
    }
    pulses.length = 0;
  }

  /** how many leading entries of a sorted array are <= value */
  const upper = (arr, value, n = arr.length) => {
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] <= value) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  /** the reach the network needs to have grown to a world depth */
  function reachFor(y) {
    const { reachAt, band, maxReach } = net;
    const f = y / band;
    const i = Math.floor(f);
    if (i < 0) return 0;
    if (i >= reachAt.length - 1) return maxReach + 1;
    return reachAt[i] + (reachAt[i + 1] - reachAt[i]) * (f - i);
  }

  /* ------------------------------------------------------------ still layer */
  function drawSeed(ctx, station, radius, amount, alpha = 1) {
    const pts = phyllotaxisPoints(55, { radius: radius * scale, cx: sx(station.x), cy: sy(station.y) });
    const arms = [ACCENT.pollen, ACCENT.moss, ACCENT.teal];
    const n = Math.round(pts.length * Math.min(1, Math.max(0, amount)));
    for (let i = 0; i < n; i += 1) {
      const p = pts[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.arm >= 0 ? rgba(arms[p.arm], alpha) : rgba([220, 232, 217], alpha * 0.92);
      ctx.fill();
    }
  }

  function drawStill() {
    const ctx = sctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!net) return;
    const top = cam.y - H / 2 / scale - 0.02;
    const bottom = cam.y + H / 2 / scale + 0.02;
    const k = Math.max(0.8, scale / 900);
    ctx.lineCap = 'round';
    for (const b of buckets) {
      if (b.y1 < top || b.y0 > bottom) continue;
      const n = upper(b.reach, shown.reach, b.n);
      if (!n) continue;
      const xy = b.xy;
      ctx.beginPath();
      for (let i = 0; i < n; i += 1) {
        const o = i * 4;
        ctx.moveTo(sx(xy[o]), sy(xy[o + 1]));
        ctx.lineTo(sx(xy[o + 2]), sy(xy[o + 3]));
      }
      const w = WIDTHS[b.wc] * k;
      if (quality > 0 && b.wc >= 1) {
        // the cheap glow: the same lines again, wide and faint
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(b.color, 0.09);
        ctx.lineWidth = w * 3.4 + 2.5;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(b.color, CORE_ALPHA[b.wc]);
      ctx.lineWidth = w;
      ctx.stroke();
    }
    // the nodes of the chapters: small seed heads that light when the network reaches them
    const { stations, seedRadius } = net.plan;
    for (let i = 1; i < stations.length - 1; i += 1) {
      const s = stations[i];
      if (s.y < top - 0.1 || s.y > bottom + 0.1) continue;
      const lit = smooth(net.stationReach[i] - 0.05, net.stationReach[i] + 0.25, shown.reach);
      if (lit <= 0) continue;
      const pts = phyllotaxisPoints(21, { radius: 0.036 * scale, cx: sx(s.x), cy: sy(s.y), armStart: 99 });
      const color = chapterColor[i];
      for (let j = 0; j < Math.round(pts.length * lit); j += 1) {
        const p = pts[j];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.25, 0, Math.PI * 2);
        ctx.fillStyle = rgba(mix(color, MOON, 0.25), 0.95);
        ctx.fill();
      }
    }
    // the seed the network leaves, and the seed it comes back to
    const first = stations[0];
    if (first.y > top - 0.3 && first.y < bottom + 0.3) {
      const born = reduced ? 1 : smooth(0, 1100, performance.now() - grownAt);
      drawSeed(ctx, first, seedRadius, born);
    }
    const last = stations[stations.length - 1];
    if (last.y > top - 0.3 && last.y < bottom + 0.3) {
      const arrive = smooth(net.stationReach[stations.length - 1] - 0.5, net.stationReach[stations.length - 1] + 0.35, shown.reach);
      if (arrive > 0) drawSeed(ctx, last, seedRadius * 0.82, arrive);
    }
  }

  /* ------------------------------------------------------------- live layer */
  const pulses = [];
  const spores = [];
  const rand = rng(77);
  const MAX_PULSES = 34;

  function spawnPulse(from = -1) {
    if (!net || pulses.length >= MAX_PULSES) return;
    const { data, count } = net;
    const lastShown = upper(reachView, shown.reach, count);
    if (lastShown < 20) return;
    let seg = from;
    if (seg < 0) {
      const lowReach = reachFor(cam.y - H / scale);
      const first = Math.min(lastShown - 1, upper(reachView, lowReach, count));
      for (let tries = 0; tries < 10; tries += 1) {
        const i = first + Math.floor(rand() * (lastShown - first));
        const o = i * 6;
        const y = sy(data[o + 1]);
        if (y < -20 || y > H + 20) continue;
        if (data[o + 5] < 1.6 && rand() < 0.75) continue; // prefer the trunks
        seg = i;
        break;
      }
    }
    if (seg < 0) return;
    pulses.push({ seg, t: 0, speed: 0.16 + rand() * 0.2, life: 1, trail: [] });
  }

  let reachView = new Float32Array(0); // every segment's reach, in order
  function indexReach() {
    reachView = new Float32Array(net.count);
    for (let i = 0; i < net.count; i += 1) reachView[i] = net.data[i * 6 + 4];
  }

  let settle = [];
  function seedSpores() {
    spores.length = 0;
    settle = phyllotaxisPoints(46, { radius: 74, cx: 0, cy: 0 });
    const n = W < 700 ? 22 : 46;
    const names = ['pollen', 'moss', 'teal', 'spore', 'moon'];
    for (let i = 0; i < n; i += 1) {
      spores.push({
        x: rand() * W,
        y: rand() * H,
        vx: 0,
        vy: 0,
        phase: rand() * Math.PI * 2,
        size: 2.2 + rand() * 3.4,
        sprite: sprites[names[i % names.length]],
        slot: i,
        held: 0,
      });
    }
  }

  function drawLive(dt, breath) {
    const ctx = lctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, live.width, live.height);
    if (!net) return;
    ctx.globalCompositeOperation = 'lighter';
    const { data, count, firstChild, children, plan } = net;
    const lastShown = upper(reachView, shown.reach, count);

    // halos that breathe at the chapters' nodes and at the two seeds
    for (let i = 0; i < plan.stations.length; i += 1) {
      const s = plan.stations[i];
      const y = sy(s.y);
      if (y < -200 || y > H + 200) continue;
      const lit = i === 0 ? 1 : smooth(net.stationReach[i] - 0.05, net.stationReach[i] + 0.25, shown.reach);
      if (lit <= 0) continue;
      const seedLike = i === 0 || i === plan.stations.length - 1;
      const r = (seedLike ? plan.seedRadius * 2.5 : 0.12) * scale * (0.92 + 0.16 * breath);
      ctx.globalAlpha = (seedLike ? 0.2 : 0.3) * lit * (0.7 + 0.3 * breath);
      ctx.drawImage(sprites[accents[i]] || sprites.moss, sx(s.x) - r, y - r, r * 2, r * 2);
    }

    // the growing tips: a bright bead on what has just been reached
    const moving = Math.abs(shown.target - shown.reach) > 0.004;
    if (moving && quality > 0) {
      const from = upper(reachView, shown.reach - 0.05, count);
      ctx.globalAlpha = 0.85;
      for (let i = from; i < lastShown; i += 3) {
        const o = i * 6;
        const x = sx(data[o + 2]);
        const y = sy(data[o + 3]);
        if (y < -10 || y > H + 10) continue;
        ctx.drawImage(spriteFor(data[o + 3]), x - 7, y - 7, 14, 14);
      }
    }

    // hyphae near the pointer brighten
    const heat = pointer.inside ? smooth(2.6, 0.2, clock - pointer.seen) : 0;
    if (heat > 0.01) {
      const wx = (pointer.x - W / 2) / scale;
      const wy = (pointer.y - H / 2) / scale + cam.y;
      const R = Math.min(0.17, 150 / scale);
      const cx = Math.floor((wx + 4) / CELL);
      const cy = Math.floor(wy / CELL);
      ctx.lineCap = 'round';
      const levels = [[], [], []];
      for (let gx = cx - 2; gx <= cx + 2; gx += 1) {
        for (let gy = cy - 2; gy <= cy + 2; gy += 1) {
          const list = cells.get(gx * 1000 + gy);
          if (!list) continue;
          for (const i of list) {
            if (i >= lastShown) continue;
            const o = i * 6;
            const d = Math.hypot((data[o] + data[o + 2]) / 2 - wx, (data[o + 1] + data[o + 3]) / 2 - wy);
            if (d > R) continue;
            levels[d < R * 0.4 ? 2 : d < R * 0.7 ? 1 : 0].push(i);
          }
        }
      }
      for (let l = 0; l < 3; l += 1) {
        if (!levels[l].length) continue;
        ctx.beginPath();
        for (const i of levels[l]) {
          const o = i * 6;
          ctx.moveTo(sx(data[o]), sy(data[o + 1]));
          ctx.lineTo(sx(data[o + 2]), sy(data[o + 3]));
        }
        ctx.globalAlpha = heat * [0.22, 0.45, 0.8][l];
        ctx.strokeStyle = rgba(mix(colorAt(wy), MOON, 0.45), 1);
        ctx.lineWidth = 1.2 + l * 0.7;
        ctx.stroke();
      }
      // and a message leaves along the nearest one now and then
      if (clock - pointer.moved < 0.12 && levels[2].length && rand() < 0.12) spawnPulse(levels[2][0]);
    }

    // pulses: nutrients and messages travelling outwards along the hyphae
    if (pulses.length < (quality > 1 ? MAX_PULSES : 14) && rand() < 0.3) spawnPulse();
    for (let p = pulses.length - 1; p >= 0; p -= 1) {
      const pulse = pulses[p];
      let o = pulse.seg * 6;
      const len = Math.hypot(data[o + 2] - data[o], data[o + 3] - data[o + 1]) || 0.01;
      pulse.t += (pulse.speed * dt) / len;
      while (pulse.t >= 1) {
        const a = firstChild[pulse.seg];
        const b = firstChild[pulse.seg + 1];
        let next = -1;
        if (b > a) {
          // follow the thicker branch most of the time
          let best = children[a];
          for (let c = a + 1; c < b; c += 1) if (data[children[c] * 6 + 5] > data[best * 6 + 5]) best = children[c];
          next = rand() < 0.7 ? best : children[a + Math.floor(rand() * (b - a))];
        }
        if (next < 0 || next >= lastShown) {
          pulse.life = 0;
          break;
        }
        pulse.seg = next;
        pulse.t -= 1;
        o = next * 6;
      }
      pulse.life -= dt * 0.16;
      const x = data[o] + (data[o + 2] - data[o]) * Math.min(1, pulse.t);
      const y = data[o + 1] + (data[o + 3] - data[o + 1]) * Math.min(1, pulse.t);
      const px = sx(x);
      const py = sy(y);
      if (pulse.life <= 0 || py < -60 || py > H + 60) {
        pulses.splice(p, 1);
        continue;
      }
      const fade = Math.min(1, pulse.life * 4) * Math.min(1, (1 - pulse.life) * 12 + 0.2);
      const sprite = spriteFor(y);
      pulse.trail.push(x, y);
      if (pulse.trail.length > 10) pulse.trail.splice(0, 2);
      for (let k = 0; k < pulse.trail.length; k += 2) {
        const a = ((k + 2) / pulse.trail.length) * 0.5 * fade;
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, sx(pulse.trail[k]) - 5, sy(pulse.trail[k + 1]) - 5, 10, 10);
      }
      ctx.globalAlpha = fade;
      ctx.drawImage(sprite, px - 11, py - 11, 22, 22);
      ctx.drawImage(sprites.moon, px - 4, py - 4, 8, 8);
    }

    // spores: they drift, and settle around the pointer like the seeds of the mark
    if (quality > 0) {
      const near = pointer.inside && clock - pointer.seen < 4;
      for (const s of spores) {
        const dx = pointer.x - s.x;
        const dy = pointer.y - s.y;
        const d = Math.hypot(dx, dy);
        if (near && d < 240 && s.slot < 26) {
          const tx = pointer.x + settle[s.slot].x;
          const ty = pointer.y + settle[s.slot].y;
          s.vx += (tx - s.x) * 3.2 * dt;
          s.vy += (ty - s.y) * 3.2 * dt;
          s.vx *= 0.9;
          s.vy *= 0.9;
          s.held = Math.min(1, s.held + dt * 2);
        } else {
          s.held = Math.max(0, s.held - dt);
          s.vx += Math.cos(s.phase + clock * 0.21) * 4 * dt;
          s.vy += (Math.sin(s.phase * 1.7 + clock * 0.17) * 4 - 2.5) * dt;
          s.vx *= 0.985;
          s.vy *= 0.985;
        }
        s.x += s.vx * dt * 6;
        s.y += s.vy * dt * 6;
        if (s.y < -20) s.y = H + 20;
        if (s.y > H + 30) s.y = -10;
        if (s.x < -20) s.x = W + 20;
        if (s.x > W + 20) s.x = -20;
        const tw = 0.35 + 0.3 * Math.sin(s.phase + clock * 0.9) + 0.25 * breath + 0.4 * s.held;
        const r = s.size * (1 + 0.5 * s.held);
        ctx.globalAlpha = Math.max(0.08, Math.min(0.95, tw * 0.6));
        ctx.drawImage(s.sprite, s.x - r * 2, s.y - r * 2, r * 4, r * 4);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* --------------------------------------------------------------- the loop */
  let slow = 0;
  let frames = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    if (lastTime) {
      // too slow for too long: do less
      const ms = now - lastTime;
      frames += 1;
      if (ms > 30) slow += 1;
      if (frames >= 120) {
        if (slow > 50 && quality > 0) {
          quality -= 1;
          dirty = true;
        }
        frames = 0;
        slow = 0;
      }
    }
    lastTime = now;
    clock += dt;
    const breath = 0.5 - 0.5 * Math.cos((clock / 5) * Math.PI * 2);
    step(dt);
    if (dirty) {
      dirty = false;
      drawStill();
    }
    if (!paused) {
      onBreath?.(breath);
      drawLive(dt, breath);
    }
  }
  let raf = 0;
  let lastTime = 0;

  /** ease the camera and the amount shown towards their targets */
  function step(dt) {
    const opening = performance.now() - grownAt < 1200;
    if (opening) dirty = true; // the seed is still drawing itself
    const k = 1 - Math.pow(0.0018, dt); // frame-rate independent easing
    const dy = cam.target - cam.y;
    if (Math.abs(dy) > 0.0004) {
      cam.y += dy * k;
      dirty = true;
    } else if (dy !== 0) {
      cam.y = cam.target;
      dirty = true;
    }
    const dr = shown.target - shown.reach;
    if (Math.abs(dr) > 0.0008) {
      // grow a little slower than the camera moves, so growth can be seen
      shown.reach += dr * (1 - Math.pow(0.012, dt));
      dirty = true;
    } else if (dr !== 0) {
      shown.reach = shown.target;
      dirty = true;
    }
  }

  function renderOnce() {
    cam.y = cam.target;
    shown.reach = shown.target;
    drawStill();
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, live.width, live.height);
    onBreath?.(0.5);
  }

  const start = () => {
    if (raf || reduced) return;
    lastTime = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  function resize() {
    const rect = wrap.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (!w || !h) return;
    // a phone's address bar sliding away is not worth a redraw of everything
    if (w === W && Math.abs(h - H) < 130 && H) return;
    W = w;
    H = h;
    dpr = cappedDPR(W * H > 1600000 ? 1.25 : 1.5);
    still.width = Math.round(W * dpr);
    still.height = Math.round(H * dpr);
    live.width = W;
    live.height = H;
    build();
    indexReach();
    scale = Math.max(W / net.plan.width, H);
    seedSpores();
    dirty = true;
    if (reduced) renderOnce();
  }

  /**
   * Where the page is: the chapter (0..9) and how far through it (0..1).
   * The camera rests at the chapter's station and travels to the next.
   */
  function setScroll(chapter, within) {
    if (!net) return;
    const last = CHAPTERS - 1;
    const c = Math.min(last, Math.max(0, chapter));
    const t = c === last ? 0 : Math.min(1, Math.max(0, within));
    if (reduced) {
      // whole and still: one view per chapter, everything grown
      cam.target = 0.5 + c * SPACING;
      shown.target = net.maxReach + 1;
      renderOnce();
      return;
    }
    cam.target = 0.5 + (c + t) * SPACING;
    const travelled = cam.target - 0.5;
    const ahead = reachFor(cam.target + (layout === 'tall' ? 0.2 : 0.3));
    const opening = layout === 'tall' ? 0.2 : 0.3;
    let target = opening + (ahead - opening) * smooth(0, 0.42, travelled);
    if (c === last) target = Math.max(target, net.maxReach * (0.985 + 0.02 * within) + 0.05 * within);
    shown.target = Math.max(opening, target);
    if (!raf) renderOnce();
  }

  function onPointer(event) {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.inside = true;
    pointer.seen = clock;
    pointer.moved = clock;
  }
  const onLeave = () => {
    pointer.inside = false;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  };
  window.addEventListener('resize', onResize);

  grownAt = performance.now();
  resize();
  const unwatch = whenVisible(wrap, start, stop);

  return {
    setScroll,
    get quality() {
      return quality;
    },
    get stats() {
      return net ? { segments: net.count, layout, ...net.stats } : null;
    },
    setPaused(value) {
      paused = Boolean(value);
      if (paused) {
        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.clearRect(0, 0, live.width, live.height);
        onBreath?.(0.5);
      }
    },
    setReduced(value) {
      reduced = Boolean(value);
      if (reduced) {
        stop();
        renderOnce();
      } else start();
    },
    destroy() {
      unwatch();
      stop();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('resize', onResize);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    },
  };
}

/**
 * The first screen of the network as an SVG, for a browser without canvas.
 * @param {'wide'|'tall'} layout
 */
export function stillSVG(layout = 'wide') {
  const net = grow({ layout });
  const { data, count, plan } = net;
  const w = plan.width;
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const o = i * 6;
    if (data[o + 1] > 1.02) continue;
    d += `M${(data[o] + w / 2).toFixed(3)} ${data[o + 1].toFixed(3)}L${(data[o + 2] + w / 2).toFixed(3)} ${data[o + 3].toFixed(3)}`;
  }
  const seed = phyllotaxisPoints(55, { radius: plan.seedRadius, cx: plan.stations[0].x + w / 2, cy: plan.stations[0].y })
    .map((p) => `<circle cx="${p.x.toFixed(3)}" cy="${p.y.toFixed(3)}" r="${p.r.toFixed(3)}" fill="${p.arm >= 0 ? [palette.pollen.glow, palette.moss.glow, palette.teal.glow][p.arm] : '#DCE8D9'}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 1" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="${palette.pollen.glow}" stroke-opacity="0.6" stroke-width="0.0016" stroke-linecap="round"/>${seed}</svg>`;
}
