/**
 * v3 · Bosque: the world. Everything is made here, once, from code: the
 * ground, the painted trees and plants (instanced cut-outs), the solid things
 * of each clearing (one merged mesh), the ring of institution trees
 * (instanced), the network under the ground, the lights and the sky.
 * About twenty draw calls in all; nothing casts a shadow or needs a light.
 */
import * as THREE from 'three';
import { palette, phyllotaxisPoints } from '../../shared/brand/mark.js';
import { rng, clamp, lerp, smooth } from '../util.js';
import { hex } from './hours.js';
import * as G from './glsl.js';
import { paintTrees, paintCover, paintTreeline } from './paint.js';
import { CLEARINGS, WORLD, groundH, distToPath, pathX, approach, poseAt, sightLines } from './track.js';

const REGION_GLOW = {
  europa: palette.teal.glow,
  'america-latina': palette.moss.glow,
  asia: palette.spore.glow,
  oceania: palette.pollen.glow,
  africa: palette.moon,
};
const TONES = [palette.pollen.glow, palette.moss.glow, palette.teal.glow, palette.spore.glow];
const PUB_COLORS = {
  revista: palette.pollen.base,
  tesauro: palette.teal.base,
  libro: palette.spore.base,
  memoria: palette.moss.base,
  documento: '#c9b27a',
  afiliado: '#b5651d',
};

/** Ids of the solid things that can be lit from a link (uHiId). */
const ID = { ceiba: 1, seed: 2, stump: 3, fire: 4, door: 5, nucleus: 10, symposium: 30 };

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/* ------------------------------------------------------------ geometry tools */

const tmpV = new THREE.Vector3();
const qY = new THREE.Quaternion();
const qX = new THREE.Quaternion();
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);

/** A matrix: scale, then lean by `tilt` from the vertical, then turn by `yaw`, then move. */
function mat(px, py, pz, sx, sy, sz, yaw = 0, tilt = 0) {
  qY.setFromAxisAngle(AY, yaw);
  qX.setFromAxisAngle(AX, tilt);
  qY.multiply(qX);
  return new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), qY, new THREE.Vector3(sx, sy, sz));
}

/** Collects vertex-coloured pieces into one geometry (position, color, aP, aId). */
class Mesher {
  constructor() {
    this.pos = [];
    this.col = [];
    this.ap = [];
    this.id = [];
    this.idx = [];
    this.n = 0;
  }

  /**
   * @param {THREE.BufferGeometry} geo
   * @param {THREE.Matrix4} m
   * @param {{c0: number[], c1?: number[], sway?: number, leaf?: number, emit?: number, id?: number}} o
   *   c0 at the bottom of the piece, c1 at its top
   */
  add(geo, m, { c0, c1 = c0, sway = 0, leaf = 0, emit = 0, id = 0 }) {
    const p = geo.attributes.position;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const y0 = geo.boundingBox.min.y;
    const span = geo.boundingBox.max.y - y0 || 1;
    for (let i = 0; i < p.count; i += 1) {
      tmpV.fromBufferAttribute(p, i);
      const t = (tmpV.y - y0) / span;
      tmpV.applyMatrix4(m);
      this.pos.push(tmpV.x, tmpV.y, tmpV.z);
      this.col.push(lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t));
      this.ap.push(sway * (0.4 + 0.6 * t), leaf, emit);
      this.id.push(id);
    }
    if (geo.index) {
      const ix = geo.index;
      for (let i = 0; i < ix.count; i += 1) this.idx.push(this.n + ix.getX(i));
    } else {
      for (let i = 0; i < p.count; i += 1) this.idx.push(this.n + i);
    }
    this.n += p.count;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(this.ap, 3));
    g.setAttribute('aId', new THREE.Float32BufferAttribute(this.id, 1));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const up = (g) => g.translate(0, 0.5, 0);
const TRUNK = up(new THREE.CylinderGeometry(0.62, 1, 1, 7, 1, true)); // tapered, open
const POST = up(new THREE.CylinderGeometry(1, 1, 1, 8, 1, false));
const HEX = up(new THREE.CylinderGeometry(1, 1, 1, 6, 1, false));
const CONE = up(new THREE.ConeGeometry(1, 1, 6, 1, true));
const BLOB = new THREE.IcosahedronGeometry(1, 1);
const PEBBLE = new THREE.IcosahedronGeometry(1, 0);
const CAP = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const ringFlat = (r0, r1) => new THREE.RingGeometry(r0, r1, 22).rotateX(-Math.PI / 2);

const C = {
  bark0: hex('#463627'),
  bark1: hex('#7b6a55'),
  root0: hex('#5c4936'),
  root1: hex('#a58f6d'),
  leaf0: hex('#2c5a34'),
  leaf1: hex('#6f9d3c'),
  stone0: hex('#6f6a5d'),
  stone1: hex('#a9a391'),
  pale0: hex('#b9ad90'),
  pale1: hex(palette.paper),
  wood0: hex('#a8824f'),
  wood1: hex('#d9b98a'),
  stem: hex('#efe6d2'),
  ember: hex('#ff8a3a'),
};

/* --------------------------------------------------------------- materials */

function material(shared, vert, frag, uniforms = {}, options = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...uniforms },
    vertexShader: vert,
    fragmentShader: frag,
    ...options,
  });
}
const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const U = (value) => ({ value });

/* ------------------------------------------------------------------- build */

/**
 * @param {object} data what main.js hands over (regions, nuclei, symposia, members, publications, issues)
 * @param {{antialias: boolean}} options
 */
export function buildWorld(data, { antialias }) {
  const R = rng(20260);
  const scene = new THREE.Scene();
  const anchors = new Map();
  const anchor = (key, x, y, z, ch) => anchors.set(key, { p: new THREE.Vector3(x, y, z), ch });

  const shared = {
    uTime: U(0),
    uSunDir: U(new THREE.Vector3(0, 1, 0)),
    uSunCol: U(new THREE.Vector3(1, 1, 1)),
    uSkyCol: U(new THREE.Vector3(0.6, 0.6, 0.6)),
    uGndCol: U(new THREE.Vector3(0.3, 0.3, 0.3)),
    uFogCol: U(new THREE.Vector3(0.9, 0.9, 0.9)),
    uFogDen: U(0.02),
    uScatter: U(0.5),
    uGlow: U(0),
    uUnder: U(0),
  };
  const uPx = U(600);
  const uLeafTint = U(new THREE.Vector3(1, 1, 1));

  /* ---- the camera's track, sampled: nothing may grow on it */
  const track = [];
  {
    const p = [0, 0, 0];
    const l = [0, 0, 0];
    for (let u = 0; u <= 9.0001; u += 0.02) {
      poseAt(u, p, l);
      track.push(p[0], p[2]);
    }
  }
  const nearTrack = (x, z, d) => {
    const d2 = d * d;
    for (let i = 0; i < track.length; i += 2) {
      const dx = track[i] - x;
      const dz = track[i + 1] - z;
      if (dx * dx + dz * dz < d2) return true;
    }
    return false;
  };
  const sight = sightLines();
  const inSight = (x, z, d) => {
    const d2 = d * d;
    for (let i = 0; i < sight.length; i += 2) {
      const dx = sight[i] - x;
      const dz = sight[i + 1] - z;
      if (dx * dx + dz * dz < d2) return true;
    }
    return false;
  };
  const inClearing = (x, z, pad = 0) => {
    for (const c of CLEARINGS) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
    return false;
  };

  /* ---- sky */
  const skyU = { uSkyTop: U(new THREE.Vector3()), uDisc: U(new THREE.Vector3()), uDiscOn: U(1), uStars: U(0) };
  const sky = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 3),
    material(shared, G.SKY_VERT, G.SKY_FRAG, skyU, { side: THREE.BackSide, depthTest: false, depthWrite: false }),
  );
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---- far rings of tree line, carried along with the camera */
  const treeline = paintTreeline().texture;
  const uSil = U(new THREE.Vector3());
  const rings = [
    { r: 96, h: 30, haze: 0.5, shift: 0.13 },
    { r: 150, h: 46, haze: 0.78, shift: 0.61 },
  ].map((o) => {
    const geo = new THREE.CylinderGeometry(o.r, o.r, o.h, 40, 1, true).translate(0, o.h / 2 - 2.5, 0);
    const mesh = new THREE.Mesh(
      geo,
      material(shared, G.RING_VERT, G.RING_FRAG, { uMap: U(treeline), uSil, uHaze: U(o.haze), uShift: U(o.shift) }, { side: THREE.BackSide }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 4; // the far tree line last of all: most of it is behind something
    mesh.userData.shift = o.shift;
    scene.add(mesh);
    return mesh;
  });

  /* ---- the ground: one plane; from below it is the ceiling of the underground */
  const groundU = {
    uDapple: U(1),
    uVeinCol: U(v3(hex(palette.teal.glow))),
    uVeinCol2: U(v3(hex(palette.moss.glow))),
    uSoil: U(v3(hex('#3b2c1e'))),
  };
  {
    const w = WORLD.x1 - WORLD.x0;
    const d = WORLD.z0 - WORLD.z1;
    const geo = new THREE.PlaneGeometry(w, d, 50, 96).rotateX(-Math.PI / 2).translate((WORLD.x0 + WORLD.x1) / 2, 0, (WORLD.z0 + WORLD.z1) / 2);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const moss = hex('#57732f');
    const mossDark = hex('#3f5f2c');
    const soil = hex('#7a6846');
    const litter = hex('#a67631');
    const c6 = CLEARINGS[6];
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setY(i, groundH(x, z));
      const worn = smooth(9, 2, distToPath(x, z));
      const far = smooth(10, 50, distToPath(x, z));
      const amber = smooth(c6.r + 8, 2, Math.hypot(x - c6.x, z - c6.z));
      for (let j = 0; j < 3; j += 1) {
        let v = lerp(moss[j], mossDark[j], far);
        v = lerp(v, soil[j], worn * 0.75);
        v = lerp(v, litter[j], amber * 0.8);
        col[i * 3 + j] = v;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const ground = new THREE.Mesh(geo, material(shared, G.GROUND_VERT, G.GROUND_FRAG, groundU, { vertexColors: true, side: THREE.DoubleSide }));
    ground.frustumCulled = false;
    ground.renderOrder = 3; // after the trees and the plants: what they hide of it is not shaded
    scene.add(ground);
  }

  /* ---- painted cut-outs: trees and the plants of the forest floor */
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const cardOptions = antialias ? { defines: { A2C: '' }, alphaToCoverage: true } : {};
  const trees = paintTrees();
  const cover = paintCover();
  const accents = [palette.pollen.glow, palette.spore.glow, palette.teal.glow, palette.moon].map((h) => v3(hex(h)));
  const treeMat = material(
    shared,
    G.CARD_VERT,
    G.CARD_FRAG,
    {
      uMap: U(trees.texture),
      uCells: U(trees.cells),
      uTrunk: U(v3(hex('#4d3d2d'))),
      uLeafA: U(v3(hex('#4f7f2d'))),
      uLeafB: U(v3(hex('#2c5f3c'))),
      uLeafTint,
      uAccent: U(accents),
      uFlower: U(0),
    },
    cardOptions,
  );
  const coverMat = material(
    shared,
    G.CARD_VERT,
    G.CARD_FRAG,
    {
      uMap: U(cover.texture),
      uCells: U(cover.cells),
      uTrunk: U(v3(hex('#e9dfc8'))),
      uLeafA: U(v3(hex('#74a23c'))),
      uLeafB: U(v3(hex('#3d7d4a'))),
      uLeafTint,
      uAccent: U(accents),
      uFlower: U(1),
    },
    cardOptions,
  );

  const BAND = 62;
  const bandOf = (z) => clamp(Math.floor((WORLD.z0 - z) / BAND), 0, 7);
  const chunks = []; // { mesh, z, full }
  /** items: [x, y, z, w, h, cell, seed, sway, flip] */
  /**
   * @param {number[][]} items
   * @param {THREE.Material} cardMat
   * @param {number} range how far along the path a band is still drawn
   * @param {[number, number]} share the share of the items kept at low and at medium quality
   * @param {number} order render order: the bands are drawn front to back, so what is hidden is not shaded
   */
  const cards = (items, cardMat, range, share, order) => {
    const byBand = Array.from({ length: 8 }, () => []);
    for (const it of items) byBand[bandOf(it[2])].push(it);
    const m4 = new THREE.Matrix4();
    byBand.forEach((list, band) => {
      if (!list.length) return;
      // three groups (kept at every quality, from medium up, at high only), each sorted from the
      // near end of the band to the far end: the camera walks towards -z
      for (const it of list) {
        const r = R();
        it.group = r < share[0] ? 0 : r < share[1] ? 1 : 2;
      }
      list.sort((a, b) => a.group - b.group || b[2] - a[2]);
      const low = list.filter((it) => it.group === 0).length;
      const medium = list.filter((it) => it.group < 2).length;
      const geo = quad.clone();
      const mesh = new THREE.InstancedMesh(geo, cardMat, list.length);
      const a = new Float32Array(list.length * 4);
      list.forEach((it, i) => {
        m4.makeScale(it[3], it[4], 1).setPosition(it[0], it[1], it[2]);
        mesh.setMatrixAt(i, m4);
        a.set([it[5], it[6], it[7], it[8]], i * 4);
      });
      geo.setAttribute('aCard', new THREE.InstancedBufferAttribute(a, 4));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = order + band * 0.01;
      scene.add(mesh);
      chunks.push({ mesh, z: WORLD.z0 - (band + 0.5) * BAND, counts: { low: Math.max(1, low), medium: Math.max(1, medium), high: list.length }, range });
    });
  };

  {
    const items = [];
    const pick = [0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
    let guard = 0;
    while (items.length < 780 && guard < 20000) {
      guard += 1;
      const z = lerp(WORLD.z0 - 4, WORLD.z1 + 4, R());
      const side = R() < 0.5 ? -1 : 1;
      const x = pathX(z) + side * (3.6 + Math.pow(R(), 1.7) * 66);
      if (x < WORLD.x0 + 3 || x > WORLD.x1 - 3) continue;
      if (inClearing(x, z, -0.5) || nearTrack(x, z, 3.6) || inSight(x, z, 3.4)) continue;
      const cell = pick[Math.floor(R() * pick.length)];
      const h = cell === 4 ? 5 + R() * 3.5 : cell === 5 ? 16 + R() * 7 : cell === 3 ? 12 + R() * 6 : 9.5 + R() * 8;
      items.push([x, groundH(x, z) - 0.15, z, h * 0.5, h, cell, R(), 0.12 + R() * 0.14, R() < 0.5 ? 1 : 0]);
    }
    // the grove: slender trees inside the members' clearing
    const g = CLEARINGS[5];
    for (let i = 0; i < 18; i += 1) {
      const a = R() * Math.PI * 2;
      const r = 3.5 + R() * (g.r - 2);
      const x = g.x + Math.sin(a) * r;
      const z = g.z + Math.cos(a) * r;
      if (nearTrack(x, z, 2.6) || inSight(x, z, 1.6)) continue;
      const h = 13 + R() * 6;
      items.push([x, groundH(x, z) - 0.15, z, h * 0.5, h, 3, R(), 0.2, R() < 0.5 ? 1 : 0]);
    }
    cards(items, treeMat, 118, [0.42, 0.66], 1);
  }
  {
    const items = [];
    const pick = [0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 4, 4, 5];
    let guard = 0;
    while (items.length < 2100 && guard < 40000) {
      guard += 1;
      const z = lerp(WORLD.z0 - 8, WORLD.z1 + 8, R());
      const side = R() < 0.5 ? -1 : 1;
      const x = pathX(z) + side * (0.9 + Math.pow(R(), 1.6) * 30);
      if (nearTrack(x, z, 1.5)) continue;
      let centre = false;
      for (const c of CLEARINGS) if (Math.hypot(x - c.x, z - c.z) < Math.min(5.5, c.r * 0.6)) centre = true;
      if (centre) continue;
      let cell = pick[Math.floor(R() * pick.length)];
      const night = z < -300;
      if (night && R() < 0.4) cell = 3; // glowing caps where it is dark
      const h = [1.0 + R() * 0.7, 0.5 + R() * 0.5, 0.8 + R() * 0.6, 0.34 + R() * 0.3, 0.6 + R() * 0.5, 1.5 + R() * 0.9][cell];
      items.push([x, groundH(x, z) - 0.03, z, h, h, cell, R(), cell === 3 ? 0 : 0.1 + R() * 0.2, R() < 0.5 ? 1 : 0]);
    }
    cards(items, coverMat, 58, [0.26, 0.5], 2);
  }

  /* ---- the solid things of each clearing, in one mesh */
  const m = new Mesher();
  const glowLamps = []; // [x, y, z, r, g, b, size, phase]
  const lamp = (x, y, z, color, size) => glowLamps.push([x, y, z, ...color, size, R()]);

  // a seed head on its stalk: the logo, grown
  const seedHead = (x, z, { stalk, radius, yaw, emit, id, tone, lamps = false }) => {
    const y = groundH(x, z);
    const st = tone === 'night' ? hex('#3f6f52') : hex(palette.forest);
    m.add(POST, mat(x, y, z, 0.045 * radius + 0.02, stalk, 0.045 * radius + 0.02, yaw, 0.06), { c0: st, c1: st, sway: 0.15, id });
    const dotC = tone === 'night' ? hex(palette.moon, 0.85) : hex(palette.forest);
    const arms = (tone === 'night' ? [palette.pollen.glow, palette.moss.glow, palette.teal.glow] : [palette.pollen.base, palette.moss.base, palette.teal.base]).map((h) => hex(h));
    const cy = y + stalk + radius * 0.75;
    const sx = Math.cos(yaw);
    const sz = -Math.sin(yaw);
    for (const p of phyllotaxisPoints(55, { radius })) {
      const px = x + sx * p.x;
      const pz = z + sz * p.x;
      const py = cy - p.y;
      const bulge = (1 - p.distance * p.distance) * radius * 0.35;
      const bx = px + Math.sin(yaw) * bulge;
      const bz = pz + Math.cos(yaw) * bulge;
      const col = p.arm >= 0 ? arms[p.arm] : dotC;
      m.add(PEBBLE, mat(bx, py, bz, p.r, p.r, p.r), { c0: col, c1: col, emit: p.arm >= 0 ? emit : emit * 0.5, sway: 0.15, id });
      if (lamps && p.arm >= 0) lamp(bx, py, bz, col, p.r * 7);
    }
    return cy;
  };

  // 0 · the lookout
  {
    const c = CLEARINGS[0];
    const d = approach(0);
    const sx = c.x + d.x * 3.2 + -d.z * 2.3;
    const sz = c.z + d.z * 3.2 + d.x * 2.3;
    const top = seedHead(sx, sz, { stalk: 2.9, radius: 0.78, yaw: Math.atan2(-d.x, -d.z) + 0.25, emit: 0.3, id: ID.seed, tone: 'day' });
    anchor('seed', sx, top, sz, 0);
    for (let i = 0; i < 7; i += 1) {
      const a = R() * 6.28;
      const r = 3 + R() * 5;
      const x = c.x + Math.sin(a) * r;
      const z = c.z + Math.cos(a) * r - 2;
      if (nearTrack(x, z, 1.8)) continue;
      const s = 0.35 + R() * 0.7;
      m.add(PEBBLE, mat(x, groundH(x, z) + s * 0.2, z, s * 1.3, s * 0.7, s, R() * 6, 0.2), { c0: C.stone0, c1: C.stone1 });
    }
  }

  // 1 · the glade of forms: basalt honeycomb and a golden spiral of stones
  {
    const c = CLEARINGS[1];
    const cells = [[0, 0]];
    for (let ring = 1; ring <= 2; ring += 1) {
      let q = -ring;
      let r = ring;
      for (const [dq, dr] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) {
        for (let k = 0; k < ring; k += 1) {
          cells.push([q, r]);
          q += dq;
          r += dr;
        }
      }
    }
    const s = 0.62;
    const ox = c.x - 2.2;
    const oz = c.z - 1.6;
    for (const [q, r] of cells) {
      const x = ox + s * 1.5 * q;
      const z = oz + s * Math.sqrt(3) * (r + q / 2);
      const dist = Math.hypot(x - ox, z - oz);
      const h = 0.35 + (2.6 - dist) * 0.75 * (0.6 + R() * 0.6);
      m.add(HEX, mat(x, groundH(x, z) - 0.1, z, s * 0.97, Math.max(0.3, h), s * 0.97), { c0: C.stone0, c1: C.stone1 });
    }
    const px = c.x + 3.4;
    const pz = c.z + 1.8;
    for (let i = 0; i < 36; i += 1) {
      const th = i * 0.5;
      const r = 0.25 * Math.exp(0.118 * th);
      const x = px + Math.cos(th) * r;
      const z = pz + Math.sin(th) * r;
      const sz = 0.07 + i * 0.0085;
      m.add(PEBBLE, mat(x, groundH(x, z) + sz * 0.45, z, sz, sz * 0.7, sz, th, 0), { c0: C.pale0, c1: C.pale1 });
    }
  }

  // 2 · the ceiba, and under it (3) its roots
  const ceibaC = CLEARINGS[2];
  {
    const c = ceibaC;
    m.add(TRUNK, mat(c.x, -0.2, c.z, 1.75, 15.5, 1.75), { c0: C.bark0, c1: C.bark1, id: ID.ceiba });
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * 6.283 + 0.3;
      m.add(CONE, mat(c.x + Math.sin(a) * 1.7, -0.1, c.z + Math.cos(a) * 1.7, 0.42, 4.6 + R() * 1.6, 2.1, a, 0), { c0: C.bark0, c1: C.bark1, id: ID.ceiba });
    }
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * 6.283 + R() * 0.5;
      const tilt = 1.02 + R() * 0.2;
      const len = 6.5 + R() * 2;
      m.add(TRUNK, mat(c.x + Math.sin(a) * 0.4, 13.2 + R() * 1.4, c.z + Math.cos(a) * 0.4, 0.42, len, 0.42, a, tilt), { c0: C.bark0, c1: C.bark1, id: ID.ceiba });
    }
    for (let k = 0; k < 15; k += 1) {
      const a = (k / 15) * 6.283 + R() * 0.4;
      const r = k < 3 ? R() * 2 : 4 + R() * 5.5;
      const s = 3.1 + R() * 1.8;
      m.add(BLOB, mat(c.x + Math.sin(a) * r, 16.2 + R() * 2.2 - r * 0.12, c.z + Math.cos(a) * r, s, s * 0.46, s, R() * 6, 0), {
        c0: C.leaf0,
        c1: C.leaf1,
        leaf: 1,
        sway: 0.3,
        id: ID.ceiba,
      });
    }
    // below the soil
    m.add(CONE, mat(c.x, 0.1, c.z, 1.6, 6.2, 1.6, 0, Math.PI), { c0: C.root0, c1: C.root1 });
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * 6.283 + 0.2;
      m.add(CONE, mat(c.x + Math.sin(a) * 0.8, -0.1, c.z + Math.cos(a) * 0.8, 0.5, 8 + R() * 4, 0.5, a, 1.95 + R() * 0.35), { c0: C.root0, c1: C.root1 });
    }
    anchor('ceiba', c.x, 5.2, c.z, 2);
  }

  // 4 · the seedbed: eight clusters of fungi, one per nucleus
  {
    const c = CLEARINGS[4];
    const d = approach(4);
    const n = data.nuclei.length;
    data.nuclei.forEach((id, k) => {
      const a = lerp(-1.95, 1.95, n > 1 ? k / (n - 1) : 0.5);
      const fx = d.x * Math.cos(a) + d.z * Math.sin(a);
      const fz = -d.x * Math.sin(a) + d.z * Math.cos(a);
      const x = c.x + fx * 4.4;
      const z = c.z + fz * 4.4;
      const y = groundH(x, z);
      const tone = hex(TONES[k % TONES.length]);
      const dark = tone.map((v) => v * 0.55);
      let top = 0;
      for (let j = 0; j < 3; j += 1) {
        const h = j === 0 ? 1.15 + R() * 0.5 : 0.45 + R() * 0.45;
        const cr = j === 0 ? 0.62 + R() * 0.2 : 0.3 + R() * 0.15;
        const jx = x + (j === 0 ? 0 : Math.sin(j * 2.4 + k) * 0.75);
        const jz = z + (j === 0 ? 0 : Math.cos(j * 2.4 + k) * 0.75);
        m.add(POST, mat(jx, y - 0.05, jz, cr * 0.2, h, cr * 0.2, 0, (R() - 0.5) * 0.2), { c0: C.stem, c1: C.stem, id: ID.nucleus + k });
        m.add(CAP, mat(jx, y + h - 0.05, jz, cr, cr * 0.62, cr), { c0: dark, c1: tone, emit: 0.8, id: ID.nucleus + k });
        if (j === 0) {
          top = y + h + cr * 0.62;
          lamp(jx, top - 0.1, jz, tone, 1.5);
        }
      }
      anchor(`nucleo-${id}`, x, top + 0.25, z, 4);
    });
  }

  // 5 · the grove: one light for each member (the lights themselves are sprites, below)
  const groveC = CLEARINGS[5];
  anchor('cloud', groveC.x, 5.4, groveC.z, 5);

  // 6 · the leaf litter: the stump with a ring for each issue, a leaf for each publication
  {
    const c = CLEARINGS[6];
    const y = groundH(c.x, c.z);
    m.add(POST, mat(c.x, y - 0.1, c.z, 1.5, 0.95, 1.5), { c0: C.bark0, c1: C.bark1, id: ID.stump });
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * 6.283 + 0.4;
      m.add(CONE, mat(c.x + Math.sin(a) * 1.3, y - 0.05, c.z + Math.cos(a) * 1.3, 0.3, 0.62, 0.85, a, 0), { c0: C.bark0, c1: C.bark1, id: ID.stump });
    }
    const rings = Math.max(3, data.issues || 13);
    for (let k = 0; k < rings; k += 1) {
      const r0 = (k / rings) * 1.42;
      const r1 = ((k + 1) / rings) * 1.42 - 0.02;
      const col = k % 2 ? C.wood0 : C.wood1;
      m.add(ringFlat(r0, r1), mat(c.x, y + 0.86 + k * 0.0006, c.z, 1, 1, 1), { c0: col, c1: col, id: ID.stump, emit: k % 2 ? 0 : 0.25 });
    }
    m.add(POST, mat(c.x + 3.4, y + 0.3, c.z - 2.2, 0.36, 3.6, 0.36, 0.9, Math.PI / 2), { c0: C.bark0, c1: C.bark1 });
    m.add(POST, mat(c.x - 3.8, y + 0.25, c.z - 0.6, 0.3, 2.8, 0.3, -0.6, Math.PI / 2), { c0: C.bark0, c1: C.bark1 });
    data.publications.forEach((cat, k) => {
      const a = k * 2.399963;
      const r = 2.1 + Math.sqrt((k + 0.5) / data.publications.length) * 6;
      const x = c.x + Math.sin(a) * r;
      const z = c.z + Math.cos(a) * r;
      const col = hex(PUB_COLORS[cat] || '#c9b27a');
      m.add(PEBBLE, mat(x, groundH(x, z) + 0.05, z, 0.36, 0.035, 0.22, R() * 6, (R() - 0.5) * 0.5), { c0: col, c1: col, emit: 0.3 });
    });
    anchor('stump', c.x, y + 1.3, c.z, 6);
  }

  // 7 · the gathering clearing: the fire, and a lantern for each symposium
  const fireC = CLEARINGS[7];
  const fireY = groundH(fireC.x, fireC.z);
  {
    const c = fireC;
    const d = approach(7);
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * 6.283;
      const s = 0.26 + R() * 0.12;
      m.add(PEBBLE, mat(c.x + Math.sin(a) * 1.15, fireY + 0.1, c.z + Math.cos(a) * 1.15, s * 1.2, s * 0.8, s, a, 0), { c0: C.stone0, c1: C.stone1 });
    }
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * 6.283;
      m.add(POST, mat(c.x + Math.sin(a) * 0.62, fireY, c.z + Math.cos(a) * 0.62, 0.09, 1.25, 0.09, a + Math.PI, 0.5), { c0: C.bark0, c1: C.bark0, id: ID.fire });
    }
    m.add(PEBBLE, mat(c.x, fireY + 0.14, c.z, 0.5, 0.16, 0.5), { c0: C.ember, c1: hex(palette.pollen.glow), emit: 1, id: ID.fire });
    lamp(c.x, fireY + 0.7, c.z, hex(palette.pollen.glow), 3.4);
    for (let k = 0; k < 4; k += 1) {
      const a = k * 1.571 + 0.6;
      m.add(POST, mat(c.x + Math.sin(a) * 3.5, fireY + 0.24, c.z + Math.cos(a) * 3.5, 0.26, 2.3, 0.26, a + Math.PI / 2, Math.PI / 2), { c0: C.bark0, c1: C.bark1 });
    }
    anchor('fire', c.x, fireY + 1.5, c.z, 7);
    const n = data.symposia.length;
    data.symposia.forEach((id, k) => {
      const a = lerp(-1.25, 1.25, n > 1 ? k / (n - 1) : 0.5);
      const fx = d.x * Math.cos(a) + d.z * Math.sin(a);
      const fz = -d.x * Math.sin(a) + d.z * Math.cos(a);
      const x = c.x + fx * 6.4;
      const z = c.z + fz * 6.4;
      const y = groundH(x, z);
      const h = 2.3 + (k % 2) * 0.5;
      const tone = hex(TONES[k % TONES.length]);
      m.add(POST, mat(x, y - 0.1, z, 0.07, h, 0.07), { c0: C.bark0, c1: C.bark1, id: ID.symposium + k });
      m.add(PEBBLE, mat(x, y + h + 0.2, z, 0.3, 0.38, 0.3), { c0: tone, c1: tone, emit: 1, id: ID.symposium + k });
      lamp(x, y + h + 0.2, z, tone, 2.2);
      anchor(`simposio-${id}`, x, y + h + 0.75, z, 7);
    });
  }

  // 8 · the threshold: two roots that meet over the path
  const doorC = CLEARINGS[8];
  const doorYaw = (() => {
    const d = approach(8);
    return Math.atan2(d.x, d.z);
  })();
  {
    const c = doorC;
    const y = groundH(c.x, c.z);
    const place = new THREE.Matrix4().makeRotationY(doorYaw).setPosition(c.x, y, c.z);
    const root = (pts, r) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      m.add(new THREE.TubeGeometry(curve, 14, r, 6, false), place, { c0: C.bark0, c1: C.root1, id: ID.door });
    };
    root([[-2.7, -0.4, 0.4], [-2.45, 1.6, 0.15], [-1.7, 3.5, -0.1], [-0.2, 4.6, 0], [1.3, 5.1, 0.25]], 0.46);
    root([[2.7, -0.4, -0.4], [2.5, 1.5, -0.15], [1.8, 3.4, 0.1], [0.3, 4.4, 0.05], [-1.2, 4.95, -0.3]], 0.42);
    root([[-3.5, -0.3, -0.5], [-2.9, 0.9, -0.1], [-2.3, 2.6, 0.3], [-1.3, 4.0, 0.2]], 0.2);
    root([[3.6, -0.3, 0.6], [3.0, 1.0, 0.2], [2.2, 2.7, -0.3], [1.1, 3.9, -0.2]], 0.2);
    lamp(c.x, y + 2.3, c.z, hex(palette.teal.glow), 4.2);
    anchor('door', c.x, y + 2.3, c.z, 8);
  }

  // 9 · night: the seed head again, lit
  {
    const c = CLEARINGS[9];
    const d = approach(9);
    seedHead(c.x, c.z, { stalk: 3.4, radius: 2.1, yaw: Math.atan2(-d.x, -d.z), emit: 1, id: 0, tone: 'night', lamps: true });
    for (let i = 0; i < 9; i += 1) {
      const a = R() * 6.28;
      const r = 4 + R() * 6;
      const x = c.x + Math.sin(a) * r;
      const z = c.z + Math.cos(a) * r;
      if (nearTrack(x, z, 1.8)) continue;
      const s = 0.3 + R() * 0.6;
      m.add(PEBBLE, mat(x, groundH(x, z) + s * 0.2, z, s * 1.3, s * 0.7, s, R() * 6, 0.2), { c0: C.stone0, c1: C.stone1 });
    }
  }

  const propsU = { uLeafTint, uHiCol: U(v3(hex(palette.pollen.glow, 0.9))), uEmitDay: U(0.3), uHiId: U(-1) };
  const props = new THREE.Mesh(m.build(), material(shared, G.SOLID_VERT, G.SOLID_FRAG, propsU, { vertexColors: true, defines: { USE_ID: '' } }));
  props.frustumCulled = false;
  scene.add(props);

  /* ---- the ring of institution trees around the ceiba, and the network under them */
  const nodes = []; // { x, y, z, color, size, id }
  const nodeIndex = new Map(); // institution id -> { node id, instance }
  let ringTrees = null;
  let ringHi = null;
  const hyphae = new HyphaMesher();
  const strands = []; // sampled points of hyphae, for the spores
  {
    const c = ceibaC;
    const tg = new Mesher();
    tg.add(TRUNK, mat(0, -0.1, 0, 0.3, 5.4, 0.3), { c0: C.bark0, c1: C.bark1 });
    tg.add(BLOB, mat(0, 6.1, 0, 1.9, 1.5, 1.9), { c0: C.leaf0, c1: C.leaf1, leaf: 1, sway: 0.3 });
    tg.add(BLOB, mat(0.9, 5.2, 0.4, 1.3, 1.0, 1.3, 1, 0), { c0: C.leaf0, c1: C.leaf1, leaf: 1, sway: 0.3 });
    tg.add(BLOB, mat(-0.8, 5.5, -0.6, 1.35, 1.05, 1.35, 2, 0), { c0: C.leaf0, c1: C.leaf1, leaf: 1, sway: 0.3 });
    tg.add(CONE, mat(0, 0.1, 0, 0.26, 3.0, 0.26, 0, Math.PI), { c0: C.root0, c1: C.root1 });
    tg.add(CONE, mat(0, 0, 0, 0.14, 2.3, 0.14, 0.5, 2.3), { c0: C.root0, c1: C.root1 });
    tg.add(CONE, mat(0, 0, 0, 0.14, 2.1, 0.14, 2.9, 2.2), { c0: C.root0, c1: C.root1 });

    const slots = [];
    for (const region of data.regions) {
      for (const country of region.countries) {
        const list = country.institutions.length ? country.institutions : [null];
        list.forEach((inst) => slots.push({ region: region.id, iso2: country.iso2, pending: !inst, inst }));
      }
      slots.push({ gap: true });
    }
    const total = slots.length;
    const count = slots.filter((s) => s.inst).length;
    const treeGeo = tg.build();
    ringTrees = new THREE.InstancedMesh(
      treeGeo,
      material(
        shared,
        G.SOLID_VERT,
        G.SOLID_FRAG,
        { uLeafTint, uHiCol: U(v3(hex(palette.pollen.glow, 1.1))), uEmitDay: U(0), uHiId: U(-1) },
        { vertexColors: true, defines: { USE_TINT: '', USE_IHI: '' } },
      ),
      Math.max(1, count),
    );
    const tint = new Float32Array(Math.max(1, count) * 3).fill(1);
    ringHi = new Float32Array(Math.max(1, count));
    const centre = { x: c.x, y: -5.9, z: c.z, color: hex(palette.moon), size: 2.3, id: 0 };
    nodes.push(centre);
    const regionAcc = new Map();
    const countryAcc = new Map();
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let ti = 0;
    slots.forEach((s, k) => {
      if (s.gap) return;
      const ang = ((k + 0.5) / total) * Math.PI * 2 + 0.6;
      const row = k % 2;
      const r = row ? 14.1 : 11.6;
      const x = c.x + Math.sin(ang) * r;
      const z = c.z + Math.cos(ang) * r;
      const glow = hex(REGION_GLOW[s.region] || palette.moss.glow);
      const acc = regionAcc.get(s.region) || { sx: 0, sz: 0, n: 0, glow, ids: [] };
      acc.sx += Math.sin(ang);
      acc.sz += Math.cos(ang);
      acc.n += 1;
      regionAcc.set(s.region, acc);
      const cacc = countryAcc.get(s.iso2) || { sx: 0, sz: 0, n: 0, r: 0 };
      cacc.sx += Math.sin(ang);
      cacc.sz += Math.cos(ang);
      cacc.r += r;
      cacc.n += 1;
      countryAcc.set(s.iso2, cacc);
      const id = 10 + k;
      if (s.pending) {
        nodes.push({ x, y: -2.6, z, color: glow.map((v) => v * 0.5), size: 0.5, id, region: s.region });
        acc.ids.push(nodes.length - 1);
        return;
      }
      const scale = 0.85 + R() * 0.4;
      q.setFromAxisAngle(AY, R() * 6.283);
      m4.compose(new THREE.Vector3(x, groundH(x, z), z), q, new THREE.Vector3(scale, scale, scale));
      ringTrees.setMatrixAt(ti, m4);
      tint.set([lerp(1, glow[0] * 1.25, 0.3), lerp(1, glow[1] * 1.25, 0.3), lerp(1, glow[2] * 1.25, 0.3)], ti * 3);
      const ny = groundH(x, z) - 2.9 * scale;
      nodes.push({ x, y: ny, z, color: glow, size: 0.85, id, region: s.region });
      acc.ids.push(nodes.length - 1);
      nodeIndex.set(s.inst, { node: id, instance: ti });
      anchor(`institucion-${s.inst}`, x, ny, z, 3);
      ti += 1;
    });
    treeGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
    treeGeo.setAttribute('aHi', new THREE.InstancedBufferAttribute(ringHi, 1));
    ringTrees.instanceMatrix.needsUpdate = true;
    ringTrees.frustumCulled = false;
    scene.add(ringTrees);

    for (const [iso2, a] of countryAcc) {
      const len = Math.hypot(a.sx, a.sz) || 1;
      const r = a.r / a.n + 1.6;
      anchor(`pais-${iso2}`, c.x + (a.sx / len) * r, -4.7, c.z + (a.sz / len) * r, 3);
    }

    // hyphae: the ceiba's root to a hub for each region, each hub to its trees, neighbours to each other
    let hubId = 1;
    for (const [regionId, a] of regionAcc) {
      const len = Math.hypot(a.sx, a.sz) || 1;
      const hub = { x: c.x + (a.sx / len) * 6.2, y: -3.9 - R() * 0.8, z: c.z + (a.sz / len) * 6.2, color: a.glow, size: 1.35, id: hubId };
      hubId += 1;
      nodes.push(hub);
      anchor(`region-${regionId}`, c.x + (a.sx / len) * 8.4, -1.5, c.z + (a.sz / len) * 8.4, 3);
      strands.push(hyphae.add(centre, hub, { radius: 0.06, color: a.glow, seed: R(), birth: 0.02, span: 0.3, sag: 0.5, R }));
      a.ids.forEach((ni, j) => {
        const n = nodes[ni];
        strands.push(hyphae.add(hub, n, { radius: 0.032, color: a.glow, seed: R(), birth: 0.3 + R() * 0.12, span: 0.4, sag: 0.9, R }));
        const next = nodes[a.ids[j + 1]];
        if (next) strands.push(hyphae.add(n, next, { radius: 0.022, color: a.glow, seed: R(), birth: 0.72 + R() * 0.1, span: 0.18, sag: 0.35, R }));
      });
    }
    // and a few threads that leave the clearing: the network goes on
    for (let k = 0; k < 14; k += 1) {
      const a = R() * 6.283;
      const from = nodes[1 + Math.floor(R() * (nodes.length - 1))];
      const far = { x: c.x + Math.sin(a) * 30, y: -2 - R() * 5, z: c.z + Math.cos(a) * 30, id: -5 };
      strands.push(hyphae.add(from, far, { radius: 0.02, color: hex(palette.moon, 0.6), seed: R(), birth: 0.6 + R() * 0.3, span: 0.3, sag: 1.2, R }));
    }
  }
  const hyphaU = { uGrow: U(1), uHiNode: U(-9), uPower: U(1) };
  const hyphaMesh = new THREE.Mesh(
    hyphae.build(),
    material(shared, G.HYPHA_VERT, G.HYPHA_FRAG, hyphaU, { ...ADD, vertexColors: true, side: THREE.DoubleSide }),
  );
  hyphaMesh.frustumCulled = false;
  scene.add(hyphaMesh);

  /* ---- glowing sprites: the nodes of the network, the members' lights, lanterns and caps */
  const sprites = (list, { bob = 0 }) => {
    const n = list.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const aG = new Float32Array(n * 3);
    list.forEach((s, i) => {
      pos.set([s[0], s[1], s[2]], i * 3);
      col.set([s[3], s[4], s[5]], i * 3);
      aG.set([s[6], s[7], s[8] ?? -1], i * 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aG', new THREE.BufferAttribute(aG, 3));
    const u = { uPx, uHiId: U(-9), uPower: U(1), uBob: U(bob) };
    const points = new THREE.Points(geo, material(shared, G.GLOW_VERT, G.GLOW_FRAG, u, { ...ADD, vertexColors: true }));
    points.frustumCulled = false;
    scene.add(points);
    return { points, u };
  };
  const nodeSprites = sprites(
    nodes.map((n) => [n.x, n.y, n.z, ...n.color, n.size, R(), n.id]),
    { bob: 0 },
  );
  const memberSprites = sprites(
    Array.from({ length: Math.max(1, data.members) }, (_, i) => {
      const a = i * 2.399963;
      const r = 1.5 + Math.sqrt((i + 0.5) / data.members) * (groveC.r - 1.5);
      const tone = hex([palette.pollen.glow, palette.moss.glow, palette.teal.glow, palette.spore.glow, palette.moon][i % 5]);
      return [groveC.x + Math.sin(a) * r, 1.3 + R() * 6.5, groveC.z + Math.cos(a) * r, ...tone, 0.5 + R() * 0.45, R(), -1];
    }),
    { bob: 0.28 },
  );
  const lampSprites = sprites(glowLamps, { bob: 0 });

  /* ---- spores that settle into the network */
  const sporeU = { uSettle: U(0), uPx, uPointer: U(new THREE.Vector3(0, -99, 0)) };
  let spores = null;
  {
    const n = 520;
    const pos = new Float32Array(n * 3);
    const tgt = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const a = R() * 6.283;
      const r = Math.sqrt(R()) * 22;
      pos.set([ceibaC.x + Math.sin(a) * r, -1 - R() * 7.5, ceibaC.z + Math.cos(a) * r], i * 3);
      const st = strands[Math.floor(R() * strands.length)];
      const k = Math.floor(R() * (st.pts.length / 3)) * 3;
      tgt.set([st.pts[k], st.pts[k + 1], st.pts[k + 2]], i * 3);
      col.set(st.color, i * 3);
      seed[i] = R();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(tgt, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    spores = new THREE.Points(geo, material(shared, G.SPORE_VERT, G.SPORE_FRAG, sporeU, { ...ADD, vertexColors: true }));
    spores.frustumCulled = false;
    scene.add(spores);
  }

  /* ---- motes by day, fireflies by night, around the camera */
  const dustU = { uPx, uMotes: U(1), uFlies: U(0), uFlyA: U(v3(hex(palette.pollen.glow))), uFlyB: U(v3(hex(palette.moss.glow))) };
  let dust = null;
  {
    const n = 440;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      pos.set([R(), R(), R()], i * 3);
      const fly = i % 3 === 2;
      seed.set([R(), fly ? 1 : 0, fly ? 0.2 + R() * 0.12 : 0.05 + R() * 0.06], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    dust = new THREE.Points(geo, material(shared, G.DUST_VERT, G.DUST_FRAG, dustU, ADD));
    dust.frustumCulled = false;
    scene.add(dust);
  }

  /* ---- light through the canopy */
  const shaftU = { uShafts: U(1) };
  let shafts = null;
  {
    const tops = [];
    const shapes = [];
    for (const i of [0, 1, 2, 4, 5, 6]) {
      const c = CLEARINGS[i];
      const n = i === 2 ? 7 : 5;
      for (let k = 0; k < n; k += 1) {
        const a = R() * 6.283;
        const r = c.r * (0.3 + R() * 1.1);
        tops.push(c.x + Math.sin(a) * r, 13 + R() * 6, c.z + Math.cos(a) * r);
        shapes.push(1.2 + R() * 1.9, 17 + R() * 8, R());
      }
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, -1, 0, 0.5, -1, 0], 3));
    geo.setIndex([0, 2, 1, 1, 2, 3]);
    geo.setAttribute('aTop', new THREE.InstancedBufferAttribute(new Float32Array(tops), 3));
    geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(new Float32Array(shapes), 3));
    geo.instanceCount = shapes.length / 3;
    shafts = new THREE.Mesh(geo, material(shared, G.SHAFT_VERT, G.SHAFT_FRAG, shaftU, { ...ADD, side: THREE.DoubleSide }));
    shafts.frustumCulled = false;
    scene.add(shafts);
  }

  /* ---- the fire and the light of the threshold */
  const flames = [];
  const fireU = { uWobble: U(0.09), uColA: U(v3(hex(palette.pollen.glow))), uColB: U(v3(hex('#ff5a1f'))), uPower: U(1), uMode: U(0) };
  {
    const a = new THREE.PlaneGeometry(1.5, 2.3, 1, 6).translate(0, 1.15, 0);
    const b = a.clone().rotateY(Math.PI / 2);
    for (const g of [a, b]) {
      const mesh = new THREE.Mesh(g, material(shared, G.SOFT_VERT, G.SOFT_FRAG, fireU, { ...ADD, side: THREE.DoubleSide }));
      mesh.position.set(fireC.x, fireY + 0.1, fireC.z);
      mesh.frustumCulled = false;
      scene.add(mesh);
      flames.push(mesh);
    }
  }
  let veil = null;
  const veilU = { uWobble: U(0), uColA: U(v3(hex(palette.teal.glow))), uColB: U(v3(hex(palette.spore.glow))), uPower: U(1), uMode: U(1) };
  {
    veil = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.6), material(shared, G.SOFT_VERT, G.SOFT_FRAG, veilU, { ...ADD, side: THREE.DoubleSide }));
    veil.position.set(doorC.x, groundH(doorC.x, doorC.z) + 2.2, doorC.z);
    veil.rotation.y = doorYaw;
    veil.frustumCulled = false;
    scene.add(veil);
  }

  /* ------------------------------------------------------------- per frame */

  const counts = { high: 1, medium: 0.65, low: 0.4 };
  let tier = 'high';

  return {
    scene,
    anchors,
    shared,
    uPx,

    setQuality(q) {
      tier = counts[q] ? q : 'high';
      const d = counts[tier];
      for (const ch of chunks) ch.mesh.count = ch.counts[tier];
      dust.geometry.setDrawRange(0, Math.floor(440 * d));
      spores.geometry.setDrawRange(0, Math.floor(520 * d));
      shafts.geometry.instanceCount = tier === 'low' ? 0 : Math.floor((shafts.geometry.attributes.aShape.count * (tier === 'medium' ? 0.6 : 1)));
    },

    /**
     * @param {object} hour the light (hours.js), already mixed for underground
     * @param {number} u path position
     * @param {number} time seconds
     * @param {number} under 0 above the ground, 1 below
     * @param {THREE.Camera} camera
     */
    update(hour, u, time, under, camera) {
      shared.uTime.value = time;
      shared.uSunDir.value.fromArray(hour.sunDir);
      shared.uSunCol.value.fromArray(hour.sun);
      shared.uSkyCol.value.fromArray(hour.sky);
      shared.uGndCol.value.fromArray(hour.gnd);
      shared.uFogCol.value.fromArray(hour.fog);
      shared.uFogDen.value = hour.fogDen;
      shared.uScatter.value = hour.scatter;
      shared.uGlow.value = hour.glow;
      shared.uUnder.value = under;
      uLeafTint.value.fromArray(hour.leaf);
      skyU.uSkyTop.value.fromArray(hour.skyTop);
      skyU.uDisc.value.fromArray(hour.disc);
      skyU.uDiscOn.value = hour.discOn;
      skyU.uStars.value = hour.stars;
      uSil.value.fromArray(hour.sil);
      groundU.uDapple.value = hour.dapple;
      dustU.uMotes.value = hour.motes;
      dustU.uFlies.value = hour.flies;
      shaftU.uShafts.value = hour.shafts * (1 - under);

      const cx = camera.position.x;
      const cz = camera.position.z;
      const above = under < 0.98;
      for (const ring of rings) {
        ring.visible = above;
        ring.position.set(cx, 0, cz);
        ring.material.uniforms.uShift.value = ring.userData.shift + cx * 0.0012;
      }
      for (const ch of chunks) ch.mesh.visible = above && Math.abs(ch.z - cz) < ch.range;
      shafts.visible = above && hour.shafts > 0.01 && tier !== 'low';
      dust.visible = above;

      // the network grows as the camera goes down to it
      const nearCeiba = u > 1.9 && u < 4.2;
      hyphaMesh.visible = nearCeiba && under > 0.01;
      nodeSprites.points.visible = hyphaMesh.visible;
      spores.visible = hyphaMesh.visible;
      hyphaU.uGrow.value = smooth(2.42, 3.02, u) * 1.08;
      hyphaU.uPower.value = under * 0.5;
      nodeSprites.u.uPower.value = under * smooth(2.45, 2.85, u) * 1.1;
      sporeU.uSettle.value = smooth(2.55, 3.2, u);
      ringTrees.visible = u > 0.9 && u < 5.1;

      memberSprites.points.visible = above && u > 4.2 && u < 6.9;
      memberSprites.u.uPower.value = (0.7 + hour.glow * 0.5) * smooth(4.3, 4.8, u);
      lampSprites.points.visible = above;
      lampSprites.u.uPower.value = 0.22 + hour.glow * 0.95;
      // the fire and the threshold are only drawn from where they can be seen
      for (const f of flames) f.visible = above && u > 5.6 && u < 8.4;
      veil.visible = above && u > 6.6;
      fireU.uPower.value = 0.75 + hour.glow * 0.7;
      veilU.uPower.value = 0.25 + hour.glow * 0.75;
      propsU.uEmitDay.value = 0.3;
    },

    /** Light the twin of a link: a tree and its node, a cluster of fungi, a lantern... */
    highlight(key, on) {
      let propId = -1;
      if (key.startsWith('institucion-')) {
        const hit = nodeIndex.get(key.slice(12));
        ringHi.fill(0);
        if (hit && on) ringHi[hit.instance] = 1;
        ringTrees.geometry.attributes.aHi.needsUpdate = true;
        const id = hit && on ? hit.node : -9;
        hyphaU.uHiNode.value = id;
        nodeSprites.u.uHiId.value = id;
        return;
      }
      if (on) {
        if (key.startsWith('nucleo-')) propId = ID.nucleus + data.nuclei.indexOf(key.slice(7));
        else if (key.startsWith('simposio-')) propId = ID.symposium + data.symposia.indexOf(key.slice(9));
        else if (ID[key]) propId = ID[key];
      }
      propsU.uHiId.value = propId;
    },

    setPointer(v) {
      sporeU.uPointer.value.copy(v);
    },

    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) {
          for (const k of Object.keys(o.material.uniforms || {})) o.material.uniforms[k].value?.dispose?.();
          o.material.dispose();
        }
      });
    },
  };
}

/* ----------------------------------------------------------------- hyphae */

/** Thin three-sided tubes with the attributes the mycelium shader reads. */
class HyphaMesher {
  constructor() {
    this.pos = [];
    this.col = [];
    this.aH = [];
    this.aN = [];
    this.idx = [];
    this.n = 0;
  }

  add(a, b, { radius, color, seed, birth, span, sag, R }) {
    const SEG = 12;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    // two directions across the strand
    let ux = -dz;
    let uz = dx;
    const ul = Math.hypot(ux, uz) || 1;
    ux /= ul;
    uz /= ul;
    const vx = (dy * uz) / len;
    const vy = (dz * ux - dx * uz) / len;
    const vz = (-dy * ux) / len;
    const w1 = (R() - 0.5) * len * 0.16;
    const w2 = (R() - 0.5) * len * 0.1;
    const f1 = 1 + Math.floor(R() * 2);
    const pts = [];
    for (let s = 0; s <= SEG; s += 1) {
      const t = s / SEG;
      const env = Math.sin(Math.PI * t);
      const off = Math.sin(Math.PI * t * f1) * w1 + Math.sin(Math.PI * t * 3 + seed * 6) * w2 * env;
      const px = a.x + dx * t + ux * off;
      const py = a.y + dy * t - sag * env + vy * off * 0.3;
      const pz = a.z + dz * t + uz * off;
      pts.push(px, py, pz);
      const rad = radius * (0.75 + 0.5 * (1 - t));
      for (let k = 0; k < 3; k += 1) {
        const ang = (k / 3) * Math.PI * 2;
        const cs = Math.cos(ang) * rad;
        const sn = Math.sin(ang) * rad;
        this.pos.push(px + ux * cs + vx * sn, py + vy * sn, pz + uz * cs + vz * sn);
        this.col.push(color[0], color[1], color[2]);
        this.aH.push(t, seed, birth, span);
        this.aN.push(a.id ?? -5, b.id ?? -5);
      }
      if (s < SEG) {
        const o = this.n + s * 3;
        for (let k = 0; k < 3; k += 1) {
          const k1 = (k + 1) % 3;
          this.idx.push(o + k, o + 3 + k, o + k1, o + k1, o + 3 + k, o + 3 + k1);
        }
      }
    }
    this.n += (SEG + 1) * 3;
    return { pts, color };
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(this.aH, 4));
    g.setAttribute('aNodes', new THREE.Float32BufferAttribute(this.aN, 2));
    g.setIndex(this.idx);
    return g;
  }
}
