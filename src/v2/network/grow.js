/**
 * RI³ v2 · the mycelium, grown once.
 *
 * A space-colonisation network written for this site from the published
 * method (Runions, Lane and Prusinkiewicz, "Modeling Trees with a Space
 * Colonization Algorithm", 2007, and the leaf venation paper of 2005):
 * scatter attractors; every attractor pulls on the network node nearest to
 * it; each pulled node puts out a new node one step towards the mean of its
 * pulls; an attractor that has been reached is removed.
 *
 * Everything is deterministic (a seeded generator) and pure: no DOM, so it
 * also runs in a worker and in Node. The world is measured in viewport
 * heights: x runs from -width/2 to width/2, y from 0 down to `height`.
 * Chapter k rests at y = 0.5 + k * spacing.
 *
 * The result is a list of segments in the order the network reaches them
 * (their distance from the seed along the hyphae), so the page can draw "the
 * first N" for a scroll position and the network advances and retracts.
 */

/** A small seeded generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SPACING = 0.9;
export const CHAPTERS = 10;

/**
 * Where things are in the world for a layout.
 * @param {'wide'|'tall'} layout
 */
export function worldPlan(layout = 'wide') {
  const wide = layout !== 'tall';
  const width = wide ? 1.6 : 0.56;
  const height = 0.5 + (CHAPTERS - 1) * SPACING + 0.5;
  const stations = [];
  for (let k = 0; k < CHAPTERS; k += 1) {
    const y = 0.5 + k * SPACING;
    const side = k % 2 === 1 ? -1 : 1;
    stations.push(
      wide
        ? { x: side * (k === 0 ? 0.37 : 0.43), y: y + (k === 0 ? -0.04 : 0) }
        : { x: side * (k === 0 ? 0 : 0.13), y: y + (k === 0 ? -0.27 : -0.3) },
    );
  }
  return {
    layout: wide ? 'wide' : 'tall',
    width,
    height,
    stations,
    seedRadius: wide ? 0.17 : 0.105,
    // the calm ground under the hero's headline: few attractors here
    quiet: wide ? { x0: -0.8, x1: 0.08, y0: 0.1, y1: 0.86 } : { x0: -0.3, x1: 0.3, y0: 0.42, y1: 0.95 },
  };
}

/**
 * Grow the network.
 * @param {{layout?: 'wide'|'tall', seed?: number, density?: number, maxNodes?: number}} [options]
 */
export function grow(options = {}) {
  const { seed = 20150427, density = 250, maxNodes = 17000 } = options;
  const plan = worldPlan(options.layout);
  const { width: W, height: H, stations, quiet } = plan;
  const rand = rng(seed);
  const gauss = () => {
    // sum of three uniforms: close enough to a bell, and cheap
    return (rand() + rand() + rand() - 1.5) / 0.5;
  };

  const STEP = 0.0105; // one growth step
  const REACH = 0.13; // how far an attractor is felt
  const KILL = 0.021; // an attractor this close is reached

  /* ------------------------------------------------------------ attractors */
  const ax = [];
  const ay = [];
  const put = (x, y) => {
    if (y < 0.03 || y > H - 0.03) return;
    if (x < -W / 2 - 0.04 || x > W / 2 + 0.04) return;
    ax.push(x);
    ay.push(y);
  };
  // a field of them everywhere, thin where the hero's words sit
  const count = Math.round(density * (W + 0.08) * H);
  for (let i = 0; i < count; i += 1) {
    const x = (rand() - 0.5) * (W + 0.08);
    const y = rand() * H;
    const inQuiet = x > quiet.x0 && x < quiet.x1 && y > quiet.y0 && y < quiet.y1;
    if (inQuiet && rand() < 0.86) continue;
    put(x, y);
  }
  // a knot at each chapter's node, so the hyphae find it
  for (let k = 1; k < stations.length; k += 1) {
    const s = stations[k];
    const last = k === stations.length - 1;
    const n = last ? 110 : 50;
    const spread = last ? 0.085 : 0.06;
    for (let i = 0; i < n; i += 1) put(s.x + gauss() * spread, s.y + gauss() * spread);
  }
  // and a wandering trail from node to node, so no chapter is missed
  for (let k = 0; k < stations.length - 1; k += 1) {
    const a = stations[k];
    const b = stations[k + 1];
    const bend = (rand() - 0.5) * 0.5 * W * 0.4;
    const n = 46;
    for (let i = 1; i < n; i += 1) {
      const t = i / n;
      const mx = a.x + (b.x - a.x) * t + Math.sin(t * Math.PI) * bend;
      const my = a.y + (b.y - a.y) * t;
      put(mx + gauss() * 0.03, my + gauss() * 0.02);
    }
  }
  // sort by depth: only the attractors near the growing front are looked at
  const order = ax.map((_, i) => i).sort((i, j) => ay[i] - ay[j]);
  const AX = Float32Array.from(order, (i) => ax[i]);
  const AY = Float32Array.from(order, (i) => ay[i]);
  const A = AX.length;
  const alive = new Uint8Array(A).fill(1);
  const age = new Uint16Array(A);

  /* ----------------------------------------------------------------- nodes */
  const cap = maxNodes + 64;
  const NX = new Float32Array(cap);
  const NY = new Float32Array(cap);
  const NP = new Int32Array(cap).fill(-1);
  let n = 0;

  const CELL = 0.034;
  const cols = Math.ceil((W + 0.3) / CELL);
  const rows = Math.ceil((H + 0.3) / CELL);
  const grid = new Array(cols * rows);
  const cellOf = (x, y) => {
    const cx = Math.min(cols - 1, Math.max(0, Math.floor((x + W / 2 + 0.15) / CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor((y + 0.15) / CELL)));
    return cy * cols + cx;
  };
  let deepest = 0;
  const addNode = (x, y, parent) => {
    NX[n] = x;
    NY[n] = y;
    NP[n] = parent;
    const c = cellOf(x, y);
    (grid[c] || (grid[c] = [])).push(n);
    if (y > deepest) deepest = y;
    n += 1;
    return n - 1;
  };

  // the seed: the heart of the logo, and three short starts along its three arms
  const s0 = stations[0];
  const root = addNode(s0.x, s0.y, -1);
  const armAngles = [-1.92, -1.92 + 2.4, -1.92 + 4.232]; // the mark's three arms
  for (const angle of armAngles) {
    let prev = root;
    for (let i = 1; i <= 5; i += 1) {
      prev = addNode(s0.x + Math.cos(angle) * STEP * i, s0.y + Math.sin(angle) * STEP * i, prev);
    }
  }

  const RINGS = Math.ceil(REACH / CELL);
  const nearest = (x, y) => {
    const cx = Math.floor((x + W / 2 + 0.15) / CELL);
    const cy = Math.floor((y + 0.15) / CELL);
    let best = -1;
    let bestD = REACH * REACH;
    for (let ring = 0; ring <= RINGS; ring += 1) {
      // a node in a nearer ring can still be beaten only by one closer than the ring's inner edge
      if (best >= 0 && (ring - 1) * CELL > Math.sqrt(bestD)) break;
      const y0 = cy - ring;
      const y1 = cy + ring;
      const x0 = cx - ring;
      const x1 = cx + ring;
      for (let gy = y0; gy <= y1; gy += 1) {
        if (gy < 0 || gy >= rows) continue;
        const edgeRow = gy === y0 || gy === y1;
        for (let gx = x0; gx <= x1; gx += edgeRow ? 1 : x1 - x0 || 1) {
          if (gx < 0 || gx >= cols) continue;
          const cell = grid[gy * cols + gx];
          if (!cell) continue;
          for (let k = 0; k < cell.length; k += 1) {
            const j = cell[k];
            const dx = NX[j] - x;
            const dy = NY[j] - y;
            const d = dx * dx + dy * dy;
            if (d < bestD) {
              bestD = d;
              best = j;
            }
          }
        }
      }
    }
    return best < 0 ? null : [best, Math.sqrt(bestD)];
  };

  /* ---------------------------------------------------------------- growth */
  const pullX = new Float32Array(cap);
  const pullY = new Float32Array(cap);
  const pulled = [];
  const made = new Set(); // rounded positions, so one spot is not grown twice
  let lo = 0; // every attractor before this is gone
  let hi = 0; // attractors before this are within sight of the front
  for (let iter = 0; iter < 2600 && n < maxNodes; iter += 1) {
    while (hi < A && AY[hi] < deepest + REACH) hi += 1;
    while (lo < hi && !alive[lo]) lo += 1;
    pulled.length = 0;
    for (let i = lo; i < hi; i += 1) {
      if (!alive[i]) continue;
      const hit = nearest(AX[i], AY[i]);
      if (!hit) continue;
      const [j, d] = hit;
      if (d < KILL) {
        alive[i] = 0;
        continue;
      }
      age[i] += 1;
      if (age[i] > 90) {
        alive[i] = 0; // out of reach of anything that can still grow
        continue;
      }
      if (pullX[j] === 0 && pullY[j] === 0) pulled.push(j);
      pullX[j] += (AX[i] - NX[j]) / d;
      pullY[j] += (AY[i] - NY[j]) / d;
    }
    let grew = 0;
    for (let k = 0; k < pulled.length; k += 1) {
      const j = pulled[k];
      let dx = pullX[j];
      let dy = pullY[j];
      pullX[j] = 0;
      pullY[j] = 0;
      // tips wobble a little; the wobble is part of the seed, so it repeats
      dx += (rand() - 0.5) * 0.5;
      dy += (rand() - 0.5) * 0.5;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      const x = NX[j] + (dx / len) * STEP;
      const y = NY[j] + (dy / len) * STEP;
      const key = Math.round(x / (STEP * 0.5)) * 100003 + Math.round(y / (STEP * 0.5));
      if (made.has(key)) continue;
      made.add(key);
      addNode(x, y, j);
      grew += 1;
      if (n >= maxNodes) break;
    }
    if (!grew && hi >= A) break;
    if (!grew) {
      // nothing in sight can be reached: look further down once, then stop
      if (deepest + REACH >= H) break;
      deepest += REACH * 0.5;
    }
  }

  /* ------------------------------------------- lengths, widths and joining */
  const dist = new Float32Array(n); // along the hyphae, from the seed
  const kids = new Uint16Array(n);
  for (let i = 1; i < n; i += 1) {
    const p = NP[i];
    dist[i] = dist[p] + Math.hypot(NX[i] - NX[p], NY[i] - NY[p]);
    kids[p] += 1;
  }
  // the pipe model: a branch carries what its children carry (r^e adds up)
  const E = 2.3;
  const flow = new Float32Array(n);
  for (let i = n - 1; i >= 1; i -= 1) {
    if (kids[i] === 0) flow[i] = 1;
    flow[NP[i]] += flow[i];
  }
  const radius = (i) => Math.pow(Math.max(1, flow[i]), 1 / E);

  // segments: [x0, y0, x1, y1], a reach value and a width
  const segs = [];
  for (let i = 1; i < n; i += 1) {
    const p = NP[i];
    segs.push({ x0: NX[p], y0: NY[p], x1: NX[i], y1: NY[i], reach: dist[i], r: radius(i), node: i, parent: p });
  }
  // hyphae meet and join: a tip that ends beside another branch fuses with it
  let fused = 0;
  const mine = new Set();
  for (let i = 1; i < n && fused < 520; i += 1) {
    if (kids[i] !== 0) continue;
    // its own branch: the tip's ancestors, and anything that forks off them close by
    mine.clear();
    for (let a = i, hops = 0; a >= 0 && hops < 26; a = NP[a], hops += 1) mine.add(a);
    const cx = Math.floor((NX[i] + W / 2 + 0.15) / CELL);
    const cy = Math.floor((NY[i] + 0.15) / CELL);
    let best = -1;
    let bestD = 0.046 * 0.046;
    for (let gy = cy - 2; gy <= cy + 2; gy += 1) {
      for (let gx = cx - 2; gx <= cx + 2; gx += 1) {
        if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
        const cell = grid[gy * cols + gx];
        if (!cell) continue;
        for (const j of cell) {
          const d = (NX[j] - NX[i]) ** 2 + (NY[j] - NY[i]) ** 2;
          if (d >= bestD || d < (STEP * 1.1) ** 2) continue;
          let own = false;
          for (let a = j, hops = 0; a >= 0 && hops < 12; a = NP[a], hops += 1) {
            if (mine.has(a)) {
              own = true;
              break;
            }
          }
          if (own) continue;
          bestD = d;
          best = j;
        }
      }
    }
    if (best >= 0) {
      segs.push({
        x0: NX[i],
        y0: NY[i],
        x1: NX[best],
        y1: NY[best],
        reach: Math.max(dist[i], dist[best]) + Math.sqrt(bestD),
        r: 1,
        node: -1,
        parent: i,
      });
      fused += 1;
    }
  }
  segs.sort((a, b) => a.reach - b.reach);

  const S = segs.length;
  const data = new Float32Array(S * 6); // x0 y0 x1 y1 reach r
  const nodeSeg = new Int32Array(n).fill(-1); // node -> the segment that ends at it
  for (let i = 0; i < S; i += 1) {
    const s = segs[i];
    data.set([s.x0, s.y0, s.x1, s.y1, s.reach, s.r], i * 6);
    if (s.node >= 0) nodeSeg[s.node] = i;
  }
  // for the pulses: each segment's children, as a flat list
  const firstChild = new Int32Array(S + 1);
  const childCount = new Uint16Array(S);
  for (let i = 0; i < S; i += 1) {
    const s = segs[i];
    if (s.node < 0) continue;
    const ps = nodeSeg[s.parent];
    if (ps >= 0) childCount[ps] += 1;
  }
  let total = 0;
  for (let i = 0; i < S; i += 1) {
    firstChild[i] = total;
    total += childCount[i];
  }
  firstChild[S] = total;
  const children = new Int32Array(total);
  const fill = new Uint16Array(S);
  for (let i = 0; i < S; i += 1) {
    const s = segs[i];
    if (s.node < 0) continue;
    const ps = nodeSeg[s.parent];
    if (ps >= 0) children[firstChild[ps] + fill[ps]++] = i;
  }

  /* ---------------- how far the network has to have grown to reach a depth */
  const BAND = 0.05;
  const bands = Math.ceil(H / BAND) + 1;
  const perBand = Array.from({ length: bands }, () => []);
  for (let i = 0; i < S; i += 1) {
    const b = Math.min(bands - 1, Math.max(0, Math.floor(data[i * 6 + 3] / BAND)));
    perBand[b].push(data[i * 6 + 4]);
  }
  const reachAt = new Float32Array(bands);
  let running = 0;
  for (let b = 0; b < bands; b += 1) {
    const list = perBand[b];
    if (list.length) {
      list.sort((a, c) => a - c);
      running = Math.max(running, list[Math.floor(list.length * 0.72)]);
    }
    reachAt[b] = running;
  }
  const maxReach = S ? data[(S - 1) * 6 + 4] : 0;

  // when each chapter's node lights: the reach of the network node nearest to it
  const stationReach = stations.map((s) => {
    const hit = nearest(s.x, s.y);
    return hit ? dist[hit[0]] : maxReach;
  });

  return {
    plan,
    count: S,
    data,
    firstChild,
    children,
    reachAt,
    band: BAND,
    maxReach,
    stationReach,
    stats: { nodes: n, attractors: A, fused },
  };
}
