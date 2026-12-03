/**
 * v3 · Bosque: the lie of the land and the camera's way through it.
 * Ten clearings along a winding path (the fourth is under the third, below
 * the soil). Path position u runs 0..9: around a whole number the camera
 * drifts slowly about that clearing; between two it walks.
 */
import { clamp, lerp, smooth } from '../util.js';

/** Clearing centres (x, z) and radii, in metres. Index is the chapter. */
export const CLEARINGS = [
  { x: 0, z: 0, r: 8 }, // 0 the lookout
  { x: -9, z: -44, r: 10 }, // 1 the glade of forms
  { x: 9, z: -94, r: 17 }, // 2 the ceiba
  { x: 9, z: -94, r: 17 }, // 3 under the ceiba
  { x: -10, z: -148, r: 10 }, // 4 the seedbed
  { x: 9, z: -194, r: 12 }, // 5 the grove
  { x: -8, z: -240, r: 9 }, // 6 the leaf litter
  { x: 9, z: -288, r: 11 }, // 7 the gathering clearing
  { x: -5, z: -334, r: 9 }, // 8 the threshold
  { x: -17.8, z: -376, r: 11 }, // 9 night (straight on through the threshold)
];

export const WORLD = { x0: -125, x1: 125, z0: 46, z1: -426 };

/** The centre line of the path, for the lie of the land. */
const LINE = [
  { x: 2, z: 30 },
  ...CLEARINGS.filter((_, i) => i !== 3),
  { x: -24, z: -410 },
];

/** Distance from (x, z) to the centre line of the path. */
export function distToPath(x, z) {
  let best = Infinity;
  for (let i = 0; i < LINE.length - 1; i += 1) {
    const a = LINE[i];
    const b = LINE[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) best = d;
  }
  return best;
}

/** The x of the path's centre line at a given z. */
export function pathX(z) {
  for (let i = 0; i < LINE.length - 1; i += 1) {
    const a = LINE[i];
    const b = LINE[i + 1];
    if (z <= a.z && z >= b.z) return lerp(a.x, b.x, (a.z - z) / (a.z - b.z || 1));
  }
  return z > LINE[0].z ? LINE[0].x : LINE[LINE.length - 1].x;
}

/** The height of the ground: a rise under the lookout, low hills away from the path, flat clearings. */
export function groundH(x, z) {
  const c0 = CLEARINGS[0];
  const mound = 4.2 * smooth(34, 5, Math.hypot(x - c0.x, z - c0.z));
  let flat = smooth(7, 26, distToPath(x, z));
  for (let i = 0; i < CLEARINGS.length; i += 1) {
    const c = CLEARINGS[i];
    flat *= smooth(c.r, c.r + 10, Math.hypot(x - c.x, z - c.z));
  }
  const hills = Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.053) * 1.5 + Math.sin(x * 0.19 + z * 0.13) * 0.55;
  return mound + hills * flat;
}

/** The unit direction (x, z) in which the camera reaches clearing i. */
export function approach(i) {
  const from = i === 0 ? CLEARINGS[0] : CLEARINGS[i === 4 ? 2 : i - 1];
  const to = i === 0 ? CLEARINGS[1] : CLEARINGS[i];
  let dx = to.x - from.x;
  let dz = to.z - from.z;
  if (i === 3) {
    dx = CLEARINGS[2].x - CLEARINGS[1].x;
    dz = CLEARINGS[2].z - CLEARINGS[1].z;
  }
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}

/** A point at distance r from clearing i, at angle `ang` from where the camera comes from. */
export function around(i, r, ang = 0) {
  const c = CLEARINGS[i];
  const d = approach(i);
  const bx = -d.x;
  const bz = -d.z;
  const cs = Math.cos(ang);
  const sn = Math.sin(ang);
  return { x: c.x + (bx * cs + bz * sn) * r, z: c.z + (-bx * sn + bz * cs) * r };
}

/*
 * The poses. For each clearing: where the camera arrives (r0, a0, e0: radius,
 * angle, eye height) and where it has drifted to when it leaves (r1, a1, e1),
 * and how high it looks (t0, t1) above the clearing's centre.
 */
/* prettier-ignore */
const POSES = [
  { r0: 7, a0: 0, e0: 2.3, r1: 4.6, a1: -0.2, e1: 2.1, t0: 7.2, t1: 6.6, far: 40 },
  { r0: 12.5, a0: 0.12, e0: 2.2, r1: 8.6, a1: 0.6, e1: 1.9, t0: 1.7, t1: 1.4 },
  { r0: 26, a0: 0, e0: 2.3, r1: 19.5, a1: 0.5, e1: 2.1, t0: 8.2, t1: 7.2 },
  { r0: 22, a0: 0.95, e0: -6.3, r1: 19.5, a1: 1.7, e1: -6.8, t0: -2.4, t1: -2.2 },
  { r0: 11, a0: -0.1, e0: 1.9, r1: 7.6, a1: -0.55, e1: 1.6, t0: 0.9, t1: 0.8 },
  { r0: 15, a0: 0.1, e0: 2.2, r1: 11, a1: 0.6, e1: 2.0, t0: 4.2, t1: 4.6 },
  { r0: 9.5, a0: -0.1, e0: 2.0, r1: 6.2, a1: -0.6, e1: 1.7, t0: 0.7, t1: 0.6 },
  { r0: 14, a0: 0.1, e0: 2.1, r1: 10, a1: 0.55, e1: 1.9, t0: 1.7, t1: 1.6 },
  { r0: 14, a0: 0, e0: 2.0, r1: 7, a1: 0, e1: 1.8, t0: 2.4, t1: 2.4 },
  { r0: 14, a0: 0, e0: 2.0, r1: 9.5, a1: 0.3, e1: 1.9, t0: 3.6, t1: 4.3 },
];

const KEYS = POSES.map((p, i) => {
  const c = CLEARINGS[i];
  const a = around(i, p.r0, p.a0);
  const b = around(i, p.r1, p.a1);
  const d = approach(i);
  const far = p.far || 0;
  return {
    a: [a.x, p.e0, a.z],
    b: [b.x, p.e1, b.z],
    ta: [c.x + d.x * far, p.t0, c.z + d.z * far],
    tb: [c.x + d.x * far, p.t1, c.z + d.z * far],
  };
});

const mix3 = (out, a, b, t) => {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
};

const ahead = [0, 0, 0];

/**
 * The camera at path position u.
 * @param {number} u 0..9
 * @param {number[]} pos out: [x, y, z], y already above (or below) the ground
 * @param {number[]} look out: the point looked at
 * @returns {number} 0 while resting in a clearing, up to 1 in the middle of a walk
 */
export function poseAt(u, pos, look) {
  const last = KEYS.length - 1;
  const x = clamp(u, 0, last);
  const i = Math.min(last, Math.round(x));
  const f = x - i; // -0.5..0.5 around clearing i
  let walking = 0;
  if (Math.abs(f) <= 0.25) {
    const t = (f + 0.25) / 0.5;
    mix3(pos, KEYS[i].a, KEYS[i].b, t);
    mix3(look, KEYS[i].ta, KEYS[i].tb, t);
  } else {
    const from = f > 0 ? i : i - 1;
    const k = f > 0 ? (f - 0.25) / 0.5 : (f + 0.75) / 0.5;
    const e = lerp(k, k * k * (3 - 2 * k), 0.75);
    const A = KEYS[from];
    const B = KEYS[from + 1];
    mix3(pos, A.b, B.a, e);
    mix3(look, A.tb, B.ta, e);
    // while walking, look where you are going
    walking = Math.sin(Math.PI * k);
    const dx = B.a[0] - A.b[0];
    const dz = B.a[2] - A.b[2];
    const len = Math.hypot(dx, dz) || 1;
    ahead[0] = pos[0] + (dx / len) * 14;
    ahead[1] = pos[1] + 0.4;
    ahead[2] = pos[2] + (dz / len) * 14;
    const under = from === 2 || from === 3;
    mix3(look, look, ahead, walking * (under ? 0.2 : 0.55));
  }
  // eye height is measured from the ground, so the path follows the land
  const g = groundH(pos[0], pos[2]);
  pos[1] += g;
  look[1] += groundH(look[0], look[2]) * 0.5 + g * 0.5;
  return walking;
}

/**
 * Points (x, z pairs) along the lines of sight from the camera to what it
 * looks at while it rests in each clearing: nothing tall may stand there.
 */
export function sightLines(step = 2.5, reach = 18) {
  const out = [];
  const p = [0, 0, 0];
  const l = [0, 0, 0];
  for (let i = 0; i < KEYS.length; i += 1) {
    if (i === 3) continue;
    for (let f = -0.25; f <= 0.2501; f += 0.05) {
      poseAt(clamp(i + f, 0, KEYS.length - 1), p, l);
      const dx = l[0] - p[0];
      const dz = l[2] - p[2];
      const len = Math.hypot(dx, dz) || 1;
      for (let d = 0; d <= Math.min(len, reach); d += step) out.push(p[0] + (dx / len) * d, p[2] + (dz / len) * d);
    }
  }
  return out;
}
