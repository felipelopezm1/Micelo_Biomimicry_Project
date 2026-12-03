/**
 * The hero of the chooser: the mark as the heart of a larger seed head.
 *
 * A seed head of 144 dots is drawn on a canvas. Its first 55 dots are exactly
 * the logo (the same angles, the same three arms); the other 89 carry the
 * pattern on outward, smaller and paler, the three arms still traceable. The
 * head grows from the centre out when it first appears, sways very slowly,
 * and its dots lean away from the pointer and spring back.
 */
import { MARK, phyllotaxisPoints, palette } from '../shared/brand/mark.js';
import { cappedDPR, prefersReducedMotion, visibleLoop } from '../shared/motion.js';

const TOTAL = 144;
const CORE = MARK.n; // 55
const CORE_SHARE = Math.sqrt(CORE / TOTAL); // 0.618: the logo ends at the golden section of the radius

function colours(theme) {
  const dark = theme === 'dark';
  return {
    dot: dark ? '#DCE8D9' : palette.forest,
    arms: dark
      ? [palette.pollen.glow, palette.moss.glow, palette.teal.glow]
      : [palette.pollen.base, palette.moss.base, palette.teal.base],
    outer: dark ? '#8FA596' : '#6F7F6A',
    outerAlpha: dark ? 0.5 : 0.55,
    outerArmAlpha: dark ? 0.75 : 0.7,
  };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{theme?: 'light'|'dark'}} [options]
 * @returns {{setTheme: (theme: string) => void, dispose: () => void}}
 */
export function initSeedhead(canvas, options = {}) {
  const ctx = canvas.getContext('2d');
  let ink = colours(options.theme);
  let size = 0;
  let dpr = 1;
  const pointer = { x: 0, y: 0, active: false };

  // unit geometry: the head has radius 1, the logo inside it radius CORE_SHARE
  const dots = phyllotaxisPoints(TOTAL, { rotation: 0, armStart: MARK.armStart }).map((p) => {
    const core = p.index < CORE;
    let r;
    if (core) {
      const t = p.distance / CORE_SHARE;
      const range = p.arm >= 0 ? MARK.armDot : MARK.dot;
      r = (range[0] + (range[1] - range[0]) * t) * CORE_SHARE;
    } else {
      const t = (p.distance - CORE_SHARE) / (1 - CORE_SHARE);
      r = (p.arm >= 0 ? 0.024 : 0.016) * (1 - 0.5 * t);
    }
    // when each dot is born, in seconds: the logo first, then the rest
    const born = core ? 0.15 + 1.5 * (p.index / CORE) ** 0.85 : 1.75 + 2.4 * ((p.index - CORE) / (TOTAL - CORE));
    return { ...p, core, r, born, ox: 0, oy: 0, vx: 0, vy: 0 };
  });

  const draw = (time, delta) => {
    const still = prefersReducedMotion();
    const R = size * 0.46; // head radius in CSS pixels
    const cx = size / 2;
    const cy = size / 2;
    const sway = still ? 0 : Math.sin(time * 0.22) * 0.06;
    const rotation = MARK.rotation + sway;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const reach = R * 0.34;
    for (const d of dots) {
      const age = still ? 1 : Math.max(0, Math.min(1, (time - d.born) / 0.5));
      if (age <= 0) continue;
      // ease with a small overshoot, like a bud opening
      const grow = still ? 1 : 1 + 2.2 * (age - 1) ** 3 + 1.2 * (age - 1) ** 2;
      const bx = cx + (d.x * cos - d.y * sin) * R;
      const by = cy + (d.x * sin + d.y * cos) * R;
      if (!still) {
        let tx = 0;
        let ty = 0;
        if (pointer.active) {
          const dx = bx - pointer.x;
          const dy = by - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < reach) {
            const push = (1 - dist / reach) ** 2 * R * 0.11;
            tx = (dx / dist) * push;
            ty = (dy / dist) * push;
          }
        }
        const step = Math.min(delta, 0.033) * 60;
        d.vx = (d.vx + (tx - d.ox) * 0.09 * step) * 0.82 ** step;
        d.vy = (d.vy + (ty - d.oy) * 0.09 * step) * 0.82 ** step;
        d.ox += d.vx * step;
        d.oy += d.vy * step;
      }
      let alpha = 1;
      if (d.core) {
        ctx.fillStyle = d.arm >= 0 ? ink.arms[d.arm] : ink.dot;
      } else {
        const fade = 1 - 0.5 * ((d.distance - CORE_SHARE) / (1 - CORE_SHARE));
        const twinkle = still ? 1 : 0.82 + 0.18 * Math.sin(time * 0.9 + d.index * 1.7);
        ctx.fillStyle = d.arm >= 0 ? ink.arms[d.arm] : ink.outer;
        alpha = (d.arm >= 0 ? ink.outerArmAlpha : ink.outerAlpha) * fade * twinkle;
      }
      ctx.globalAlpha = alpha * Math.min(1, age * 1.6);
      ctx.beginPath();
      ctx.arc(bx + d.ox, by + d.oy, Math.max(0.5, d.r * R * grow), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    const box = canvas.getBoundingClientRect();
    size = Math.max(1, Math.min(box.width, box.height));
    dpr = cappedDPR(2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    if (prefersReducedMotion()) draw(99, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const move = (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.active = true;
  };
  const leave = () => {
    pointer.active = false;
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('pointercancel', leave);

  // Growth runs on the wall clock, so a slow or throttled device still ends on
  // the whole head; and if no frame arrives at all, the finished head is drawn.
  let born = null;
  const stop = visibleLoop(canvas, (_, delta, info) => {
    // under reduced motion the loop draws one still frame: the whole head
    if (info?.still) {
      born = born ?? performance.now();
      draw(99, 0);
      return;
    }
    const now = performance.now();
    if (born === null) born = now;
    draw((now - born) / 1000, delta);
  });
  const rescue = window.setTimeout(() => {
    if (born === null) draw(99, 0);
  }, 1500);

  return {
    setTheme(theme) {
      ink = colours(theme);
      if (prefersReducedMotion()) draw(99, 0);
    },
    dispose() {
      stop();
      window.clearTimeout(rescue);
      observer.disconnect();
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointercancel', leave);
    },
  };
}
