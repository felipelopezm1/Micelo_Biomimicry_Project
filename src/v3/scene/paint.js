/**
 * v3 · Bosque: the painted cut-outs, drawn with Canvas 2D when the scene
 * starts (no texture files). Each atlas keeps three things per pixel:
 * R is the painted light (dark to bright), G marks foliage, B marks petals
 * and caps (coloured with a brand accent in the shader), A is the cut-out.
 */
import * as THREE from 'three';
import { rng } from '../util.js';

const rgb = (shade, leaf = 0, accent = 0) => `rgb(${Math.round(shade * 255)},${Math.round(leaf * 255)},${Math.round(accent * 255)})`;

function texture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function blob(ctx, x, y, rx, ry, shade, R) {
  ctx.fillStyle = rgb(shade, 1);
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.82 + R() * 0.3;
    const px = x + Math.cos(a) * rx * k;
    const py = y + Math.sin(a) * ry * k;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** a crown: dark mass, mid tones, then lit clumps towards the upper left */
function crown(ctx, cx, cy, w, h, R, count = 16) {
  for (let pass = 0; pass < 3; pass += 1) {
    const shade = [0.3, 0.55, 0.86][pass];
    const spread = [1, 0.82, 0.6][pass];
    const size = [0.36, 0.27, 0.17][pass];
    const dx = [0, -0.05, -0.12][pass] * w;
    const dy = [0, -0.06, -0.14][pass] * h;
    const n = Math.round(count * [1, 1, 0.7][pass]);
    for (let i = 0; i < n; i += 1) {
      const a = R() * Math.PI * 2;
      const r = Math.sqrt(R()) * spread;
      blob(ctx, cx + dx + Math.cos(a) * r * w * 0.5, cy + dy + Math.sin(a) * r * h * 0.5, w * size * (0.6 + R() * 0.6), h * size * (0.6 + R() * 0.6), shade + (R() - 0.5) * 0.1, R);
    }
  }
}

function trunk(ctx, x0, y0, x1, y1, w0, w1, R, shade = 0.5) {
  const bend = (R() - 0.5) * 30;
  ctx.fillStyle = rgb(shade, 0);
  ctx.beginPath();
  ctx.moveTo(x0 - w0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + bend - w0 * 0.6, (y0 + y1) / 2, x1 - w1, y1);
  ctx.lineTo(x1 + w1, y1);
  ctx.quadraticCurveTo((x0 + x1) / 2 + bend + w0 * 0.6, (y0 + y1) / 2, x0 + w0, y0);
  ctx.closePath();
  ctx.fill();
  // a lit edge on the left
  ctx.strokeStyle = rgb(shade + 0.28, 0);
  ctx.lineWidth = Math.max(1.5, w0 * 0.35);
  ctx.beginPath();
  ctx.moveTo(x0 - w0 * 0.55, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + bend - w0 * 0.45, (y0 + y1) / 2, x1 - w1 * 0.5, y1);
  ctx.stroke();
}

/** Six trees side by side: umbrella crowns, a fork, a palm, a slender pole, a young tree, a liana-hung giant. */
export function paintTrees() {
  const CELLS = 6;
  const W = 256;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W * CELLS;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const R = rng(7);
  for (let c = 0; c < CELLS; c += 1) {
    ctx.save();
    ctx.translate(c * W, 0);
    ctx.beginPath();
    ctx.rect(2, 0, W - 4, H);
    ctx.clip();
    const x = W / 2;
    if (c === 0) {
      trunk(ctx, x, H, x + 6, 150, 13, 6, R);
      crown(ctx, x + 4, 110, 220, 150, R, 20);
    } else if (c === 1) {
      trunk(ctx, x, H, x - 8, 300, 15, 9, R);
      trunk(ctx, x - 8, 305, x - 56, 150, 8, 4, R);
      trunk(ctx, x - 8, 305, x + 52, 130, 8, 4, R);
      crown(ctx, x - 56, 120, 130, 110, R, 12);
      crown(ctx, x + 54, 100, 140, 120, R, 13);
    } else if (c === 2) {
      // a palm
      trunk(ctx, x - 6, H, x + 10, 120, 8, 5, R, 0.46);
      for (let i = 0; i < 11; i += 1) {
        const a = -Math.PI / 2 + (i - 5) * 0.52 + (R() - 0.5) * 0.2;
        const len = 100 + R() * 26;
        const ex = x + 10 + Math.cos(a) * len;
        const ey = 120 + Math.sin(a) * len * 0.75 + Math.abs(i - 5) * 9;
        ctx.strokeStyle = rgb(0.38 + R() * 0.45, 1);
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 10, 120);
        ctx.quadraticCurveTo(x + 10 + Math.cos(a) * len * 0.6, 120 + Math.sin(a) * len * 0.9 - 12, ex, ey);
        ctx.stroke();
      }
    } else if (c === 3) {
      trunk(ctx, x, H, x + 3, 90, 8, 4, R, 0.56);
      crown(ctx, x + 2, 78, 120, 120, R, 12);
      crown(ctx, x - 16, 170, 70, 46, R, 5);
    } else if (c === 4) {
      trunk(ctx, x, H, x, 300, 7, 4, R);
      crown(ctx, x, 290, 170, 230, R, 22);
    } else {
      trunk(ctx, x, H, x - 4, 130, 20, 9, R, 0.44);
      crown(ctx, x - 2, 96, 236, 150, R, 24);
      ctx.strokeStyle = rgb(0.36, 1);
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i += 1) {
        const lx = 40 + R() * 180;
        ctx.beginPath();
        ctx.moveTo(lx, 130 + R() * 30);
        ctx.quadraticCurveTo(lx + (R() - 0.5) * 30, 250, lx + (R() - 0.5) * 20, 300 + R() * 120);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return { texture: texture(canvas), cells: CELLS };
}

function frond(ctx, x, y, angle, len, width, shade) {
  const ex = x + Math.cos(angle) * len;
  const ey = y + Math.sin(angle) * len;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const droop = len * 0.22;
  ctx.fillStyle = rgb(shade, 1);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + (ex - x) * 0.5 + nx * width, y + (ey - y) * 0.5 + ny * width - droop * 0.3, ex, ey + droop);
  ctx.quadraticCurveTo(x + (ex - x) * 0.5 - nx * width, y + (ey - y) * 0.5 - ny * width - droop * 0.3, x, y);
  ctx.fill();
}

/** Six plants of the forest floor: fern, grass, broad leaves, a pair of fungi, flowers, a sapling. */
export function paintCover() {
  const CELLS = 6;
  const S = 160;
  const canvas = document.createElement('canvas');
  canvas.width = S * CELLS;
  canvas.height = S;
  const ctx = canvas.getContext('2d');
  const R = rng(11);
  for (let c = 0; c < CELLS; c += 1) {
    ctx.save();
    ctx.translate(c * S, 0);
    ctx.beginPath();
    ctx.rect(2, 0, S - 4, S);
    ctx.clip();
    const x = S / 2;
    const y = S - 2;
    if (c === 0) {
      for (let i = 0; i < 9; i += 1) frond(ctx, x, y, -Math.PI / 2 + (i - 4) * 0.3 + (R() - 0.5) * 0.12, 96 + R() * 40, 12, 0.35 + R() * 0.5);
    } else if (c === 1) {
      for (let i = 0; i < 22; i += 1) {
        const a = -Math.PI / 2 + (R() - 0.5) * 1.3;
        ctx.strokeStyle = rgb(0.3 + R() * 0.6, 1);
        ctx.lineWidth = 3 + R() * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + (R() - 0.5) * 40, y);
        ctx.quadraticCurveTo(x + Math.cos(a) * 50, y - 60, x + Math.cos(a) * (70 + R() * 50), y - 70 - R() * 60);
        ctx.stroke();
      }
    } else if (c === 2) {
      for (let i = 0; i < 7; i += 1) {
        const a = -Math.PI / 2 + (i - 3) * 0.42;
        const len = 74 + R() * 40;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = rgb(0.34 + R() * 0.5, 1);
        ctx.beginPath();
        ctx.ellipse(0, -len * 0.62, 17 + R() * 8, len * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-1.5, -len * 0.3, 3, len * 0.3);
        ctx.restore();
      }
    } else if (c === 3) {
      for (const [mx, mh, mr] of [
        [x - 26, 78, 34],
        [x + 30, 52, 24],
        [x + 2, 30, 14],
      ]) {
        ctx.fillStyle = rgb(0.82, 0);
        ctx.fillRect(mx - mr * 0.16, y - mh, mr * 0.32, mh);
        ctx.fillStyle = rgb(0.72, 0, 1);
        ctx.beginPath();
        ctx.ellipse(mx, y - mh, mr, mr * 0.62, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = rgb(0.95, 0, 1);
        ctx.beginPath();
        ctx.ellipse(mx - mr * 0.3, y - mh - mr * 0.3, mr * 0.34, mr * 0.16, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (c === 4) {
      for (let i = 0; i < 7; i += 1) {
        const fx = x + (R() - 0.5) * 100;
        const fh = 60 + R() * 80;
        ctx.strokeStyle = rgb(0.45, 1);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(fx + (R() - 0.5) * 20, y);
        ctx.quadraticCurveTo(fx + 8, y - fh * 0.5, fx, y - fh);
        ctx.stroke();
        ctx.fillStyle = rgb(0.9, 0, 1);
        for (let p = 0; p < 6; p += 1) {
          const a = (p / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(a) * 7, y - fh + Math.sin(a) * 7, 6, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = rgb(0.5, 0, 1);
        ctx.beginPath();
        ctx.arc(fx, y - fh, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = rgb(0.5, 0);
      ctx.fillRect(x - 2.5, y - 110, 5, 110);
      for (let i = 0; i < 12; i += 1) blob(ctx, x + (R() - 0.5) * 80, y - 80 - R() * 66, 22 + R() * 14, 16 + R() * 10, 0.3 + R() * 0.6, R);
    }
    ctx.restore();
  }
  return { texture: texture(canvas), cells: CELLS };
}

/** A long strip of tree line for the far rings: it tiles around the horizon. */
export function paintTreeline() {
  const W = 1024;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const R = rng(23);
  const draw = (offset) => {
    const Q = rng(23);
    for (let i = 0; i < 46; i += 1) {
      const x = Q() * W + offset;
      const h = 90 + Q() * 150;
      const w = 30 + Q() * 46;
      const shade = 0.3 + Q() * 0.6;
      ctx.fillStyle = rgb(shade, 1);
      ctx.fillRect(x - 2, H - h * 0.8, 4, h * 0.8);
      const type = Q();
      if (type < 0.55) {
        ctx.beginPath();
        ctx.ellipse(x, H - h, w, h * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + (Q() - 0.5) * w, H - h * 0.86, w * 0.7, h * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (type < 0.8) {
        ctx.beginPath();
        ctx.ellipse(x, H - h * 0.62, w * 0.6, h * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let k = 0; k < 7; k += 1) {
          const a = -Math.PI / 2 + (k - 3) * 0.55;
          ctx.strokeStyle = rgb(shade, 1);
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(x, H - h);
          ctx.quadraticCurveTo(x + Math.cos(a) * w * 0.6, H - h + Math.sin(a) * w * 0.5 - 6, x + Math.cos(a) * w, H - h + Math.sin(a) * w * 0.5 + 14);
          ctx.stroke();
        }
      }
    }
  };
  // drawn three times, shifted by a whole width, so the strip wraps without a seam
  draw(-W);
  draw(0);
  draw(W);
  ctx.fillStyle = rgb(0.4, 1);
  ctx.fillRect(0, H - 34, W, 34);
  void R;
  return { texture: texture(canvas) };
}
