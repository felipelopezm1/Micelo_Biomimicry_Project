/**
 * v3 · Bosque: the hours. One key of light per chapter, from dawn at the top
 * of the page to night at its end; the walk between two clearings is where
 * the light changes. Colours are in display space (see glsl.js).
 */
import { palette } from '../../shared/brand/mark.js';
import { clamp } from '../util.js';

/** '#rrggbb' to [r, g, b] in 0..1, scaled by k. */
export function hex(h, k = 1) {
  const n = parseInt(String(h).slice(1), 16);
  return [(((n >> 16) & 255) / 255) * k, (((n >> 8) & 255) / 255) * k, ((n & 255) / 255) * k];
}

/** A direction from an azimuth (0 is ahead, towards -z; positive to the right) and an elevation, in degrees. */
function dir(az, el) {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}

const P = palette;

/* prettier-ignore */
export const HOURS = [
  { // 0 dawn: the sun low and ahead, the forest in a warm haze
    sunDir: dir(14, 7), sun: hex('#ffd49a', 0.95), sky: hex('#b7c6c0', 0.62), gnd: hex('#6b5a48', 0.46),
    fog: hex('#f2dcb4', 0.93), fogDen: 0.024, scatter: 0.6, glow: 0, skyTop: hex('#a9cfd0'), disc: hex(P.paperBright),
    discOn: 1, stars: 0, shafts: 0.7, motes: 0.9, flies: 0, dapple: 0.35, leaf: [1.02, 0.98, 0.86], sil: hex('#6f8a68'),
  },
  { // 1 morning
    sunDir: dir(28, 30), sun: hex('#ffe9c2', 1.0), sky: hex('#c6d8d0', 0.7), gnd: hex('#5f5a44', 0.5),
    fog: hex('#e3ecd9'), fogDen: 0.0165, scatter: 0.5, glow: 0, skyTop: hex('#8fc6d0'), disc: hex(P.paperBright),
    discOn: 1, stars: 0, shafts: 1, motes: 1, flies: 0, dapple: 0.85, leaf: [1, 1, 0.94], sil: hex('#47694a'),
  },
  { // 2 noon: the ceiba
    sunDir: dir(40, 60), sun: hex('#fff4dc', 1.05), sky: hex('#cfe0dc', 0.76), gnd: hex('#5c6042', 0.52),
    fog: hex(P.teal.wash, 0.98), fogDen: 0.0125, scatter: 0.25, glow: 0, skyTop: hex('#6fb6cc'), disc: hex(P.paperBright),
    discOn: 1, stars: 0, shafts: 0.85, motes: 0.8, flies: 0, dapple: 1, leaf: [1, 1, 1], sil: hex('#3c6247'),
  },
  { // 3 below the soil: above it, the day goes on
    sunDir: dir(-20, 58), sun: hex('#fff2d6', 1.05), sky: hex('#cddfd8', 0.75), gnd: hex('#5c6042', 0.52),
    fog: hex('#dbe9da'), fogDen: 0.013, scatter: 0.25, glow: 0, skyTop: hex('#74b8cb'), disc: hex(P.paperBright),
    discOn: 1, stars: 0, shafts: 0.85, motes: 0.8, flies: 0, dapple: 1, leaf: [1, 1, 1], sil: hex('#3c6247'),
  },
  { // 4 early afternoon
    sunDir: dir(-34, 46), sun: hex('#ffeecb', 1.02), sky: hex('#cbdacb', 0.72), gnd: hex('#5e5a40', 0.5),
    fog: hex('#e1e8cf'), fogDen: 0.0145, scatter: 0.4, glow: 0, skyTop: hex('#7fbcc8'), disc: hex(P.paperBright),
    discOn: 1, stars: 0, shafts: 1, motes: 1, flies: 0, dapple: 0.9, leaf: [1.02, 1, 0.92], sil: hex('#40654a'),
  },
  { // 5 golden hour
    sunDir: dir(-22, 19), sun: hex('#ffc777', 1.06), sky: hex('#c9b89c', 0.6), gnd: hex('#5a4630', 0.5),
    fog: hex('#eac98c', 0.9), fogDen: 0.018, scatter: 0.55, glow: 0.06, skyTop: hex('#9fb9b6'), disc: hex('#fff3d2'),
    discOn: 1, stars: 0, shafts: 1, motes: 1, flies: 0.05, dapple: 0.75, leaf: [1.1, 0.95, 0.7], sil: hex('#5b6a3f'),
  },
  { // 6 sunset
    sunDir: dir(-8, 5), sun: hex('#ff9a58', 0.95), sky: hex('#a08f9a', 0.5), gnd: hex('#4a3a34', 0.44),
    fog: hex('#d6976f', 0.92), fogDen: 0.02, scatter: 0.7, glow: 0.2, skyTop: hex('#6f7fa8'), disc: hex('#ffd9a0'),
    discOn: 1, stars: 0.05, shafts: 0.5, motes: 0.7, flies: 0.3, dapple: 0.4, leaf: [1.1, 0.82, 0.62], sil: hex('#4a3f3c'),
  },
  { // 7 dusk
    sunDir: dir(-4, -3), sun: hex('#c06a58', 0.3), sky: hex('#5c6690', 0.5), gnd: hex('#2a2a38', 0.5),
    fog: hex('#494a6a'), fogDen: 0.0215, scatter: 0.5, glow: 0.6, skyTop: hex('#2a3562'), disc: hex('#ffd9a0'),
    discOn: 0, stars: 0.4, shafts: 0, motes: 0.2, flies: 0.85, dapple: 0, leaf: [0.82, 0.82, 0.9], sil: hex('#1f2438'),
  },
  { // 8 blue hour: the moon takes over
    sunDir: dir(-40, 38), sun: hex('#8fa9d8', 0.32), sky: hex('#3d4d76', 0.5), gnd: hex('#161d28', 0.5),
    fog: hex('#1b2944'), fogDen: 0.0235, scatter: 0.3, glow: 0.88, skyTop: hex('#101c42'), disc: hex(P.moon),
    discOn: 0.6, stars: 0.85, shafts: 0, motes: 0, flies: 1, dapple: 0, leaf: [0.7, 0.84, 0.95], sil: hex('#0d1628'),
  },
  { // 9 night: the forest glows
    sunDir: dir(-30, 46), sun: hex('#a4b8dc', 0.36), sky: hex('#27344a', 0.5), gnd: hex(P.night, 0.6),
    fog: hex('#0e1620'), fogDen: 0.025, scatter: 0.25, glow: 1, skyTop: hex('#070c18'), disc: hex(P.moon),
    discOn: 1, stars: 1, shafts: 0, motes: 0, flies: 1, dapple: 0, leaf: [0.66, 0.84, 0.94], sil: hex(P.nightSunk),
  },
];

/** What the light becomes under the ground. */
export const UNDER = {
  sun: hex('#3a4a40', 0.5),
  sky: hex('#27362f', 0.9),
  gnd: hex('#141c18', 0.9),
  fog: hex('#070c0a'),
  fogDen: 0.021,
  soil: hex('#17110b'),
};

const SCALARS = ['fogDen', 'scatter', 'glow', 'discOn', 'stars', 'shafts', 'motes', 'flies', 'dapple'];
const VECTORS = ['sunDir', 'sun', 'sky', 'gnd', 'fog', 'skyTop', 'disc', 'leaf', 'sil'];

/** An empty hour to interpolate into. */
export function blankHour() {
  const out = {};
  for (const k of SCALARS) out[k] = 0;
  for (const k of VECTORS) out[k] = [0, 0, 0];
  return out;
}

/**
 * The light at path position u (0..9). It holds while the camera is in a
 * clearing and changes during the walk to the next one.
 */
export function hourAt(u, out) {
  const x = clamp(u, 0, HOURS.length - 1);
  const i = Math.min(HOURS.length - 2, Math.floor(x));
  let t = clamp((x - i - 0.2) / 0.6);
  t = t * t * (3 - 2 * t);
  const a = HOURS[i];
  const b = HOURS[i + 1];
  for (const k of SCALARS) out[k] = a[k] + (b[k] - a[k]) * t;
  for (const k of VECTORS) {
    const o = out[k];
    for (let j = 0; j < 3; j += 1) o[j] = a[k][j] + (b[k][j] - a[k][j]) * t;
  }
  const d = out.sunDir;
  const len = Math.hypot(d[0], d[1], d[2]) || 1;
  d[0] /= len;
  d[1] /= len;
  d[2] /= len;
  return out;
}
