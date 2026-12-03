/**
 * RI³ v2 · the graph of institutions: how the Network is joined, drawn with
 * d3-force. The seed (the permanent seat) is the heart; a hypha leaves it for
 * each region, forks into its countries and ends in every institution.
 *
 * The layout is computed once for the size of its box (the simulation is run
 * to rest, then fitted to the box), so it is the same picture on every visit
 * and costs nothing while it stands. Two canvases, as in the globe: the graph
 * itself, redrawn only when something changes, and the beads that travel
 * along the hyphae.
 */
import { forceSimulation, forceLink, forceManyBody, forceCollide, forceX, forceY } from 'd3-force';
import { palette } from '../shared/brand/mark.js';
import { prefersReducedMotion, cappedDPR, whenVisible } from '../shared/motion.js';

const rgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const MOON = rgb(palette.moon);
const POLLEN = rgb(palette.pollen.glow);
const COLORS = {
  europa: rgb(palette.teal.glow),
  'america-latina': rgb(palette.moss.glow),
  asia: rgb(palette.pollen.glow),
  oceania: rgb(palette.spore.glow),
  africa: rgb(palette.moon),
};
/** where each region starts before the forces settle it: roughly where it lies on a map */
const ANGLE = { europa: -1.05, asia: -0.2, oceania: 0.6, africa: 1.35, 'america-latina': 2.75 };

/**
 * @param {object} options
 * @param {HTMLElement} options.root holds the two canvases and the tip
 * @param {HTMLCanvasElement} options.base
 * @param {HTMLCanvasElement} options.over
 * @param {HTMLElement} options.tip
 * @param {{id, name, countries: {name, pending, institutions: {id, name, city}[]}[]}[]} options.regions
 * @param {string} options.seedLabel
 * @param {(id: string|null) => void} [options.onHover]
 * @param {(id: string) => void} [options.onPick]
 * @param {() => boolean} [options.isPaused]
 */
export function createGraph({ root, base, over, tip, regions, seedLabel, onHover, onPick, isPaused }) {
  const ctx = base.getContext('2d');
  const octx = over.getContext('2d');
  if (!ctx || !octx) return null;
  const reduced = prefersReducedMotion();

  /* the nodes and the hyphae between them */
  const nodes = [{ key: 'seed', kind: 'seed', name: seedLabel, r: 13, depth: 0 }];
  const links = [];
  const insts = [];
  for (const region of regions) {
    const rn = { key: `r:${region.id}`, kind: 'region', region: region.id, name: region.name, r: 8, depth: 1, parent: nodes[0] };
    nodes.push(rn);
    links.push({ source: nodes[0], target: rn, region: region.id });
    for (const country of region.countries) {
      const cn = { key: `c:${region.id}:${country.name}`, kind: 'country', region: region.id, name: country.name, pending: Boolean(country.pending), r: 5, depth: 2, parent: rn };
      nodes.push(cn);
      links.push({ source: rn, target: cn, region: region.id, pending: cn.pending });
      for (const inst of country.institutions) {
        const n = { key: inst.id, id: inst.id, kind: 'inst', region: region.id, name: inst.name, city: inst.city, country: country.name, r: 4, depth: 3, parent: cn };
        nodes.push(n);
        insts.push(n);
        links.push({ source: cn, target: n, region: region.id });
      }
    }
  }
  for (const link of links) link.phase = Math.random();

  let W = 0;
  let H = 0;
  let dpr = 1;
  let filter = 'all';
  let hot = null; // the institution under the pointer, the keyboard or the list
  let dirty = true;
  const active = (region) => filter === 'all' || filter === region;

  /* the view: world coordinates (where the forces left each node) to the box */
  const view = { kx: 1, ky: 1, ox: 0, oy: 0 };
  const goal = { kx: 1, ky: 1, ox: 0, oy: 0 };
  let moving = false;
  const place = () => {
    for (const n of nodes) {
      n.x = n.wx * view.kx + view.ox;
      n.y = n.wy * view.ky + view.oy;
    }
  };

  /** Settle the forces for a box of this shape. Run once per size: the same picture every time. */
  function layout() {
    const tall = H > W * 1.15;
    const S = Math.min(W, H);
    for (const n of nodes) {
      if (n.kind === 'seed') {
        n.x = 0;
        n.y = 0;
      } else if (n.kind === 'region') {
        const a = ANGLE[n.region] ?? 0;
        n.x = Math.cos(a) * S * 0.3;
        n.y = Math.sin(a) * S * 0.3;
      } else {
        // a child starts just beyond its parent, fanned out, so the simulation always opens the same way
        const i = nodes.indexOf(n);
        const a = Math.atan2(n.parent.y, n.parent.x) + ((i % 9) - 4) * 0.22;
        const d = n.kind === 'country' ? S * 0.16 : S * 0.08;
        n.x = n.parent.x + Math.cos(a) * d;
        n.y = n.parent.y + Math.sin(a) * d;
      }
      n.vx = 0;
      n.vy = 0;
    }
    const dist = { seed: 0, region: S * 0.25, country: S * 0.17, inst: S * 0.085 };
    const sim = forceSimulation(nodes)
      .force(
        'link',
        forceLink(links)
          .distance((l) => dist[l.target.kind])
          .strength(0.85),
      )
      .force('charge', forceManyBody().strength((n) => (n.kind === 'inst' ? -S * 0.2 : n.kind === 'country' ? -S * 0.5 : -S * 0.9)))
      .force('hit', forceCollide((n) => n.r + (n.kind === 'inst' ? 7 : 20)).iterations(2))
      // a tall box (a phone) wants a tall graph, a wide box a wide one
      .force('x', forceX(0).strength(tall ? 0.09 : 0.02))
      .force('y', forceY(0).strength(tall ? 0.02 : 0.05))
      .stop();
    for (let i = 0; i < 480; i += 1) sim.tick();
    for (const n of nodes) {
      n.wx = n.x;
      n.wy = n.y;
    }
    fit(false);
  }

  /** Frame what the filter shows: the whole Network, or one region with the seed it hangs from. */
  function fit(glide = true) {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const n of nodes) {
      if (n.kind !== 'seed' && !active(n.region)) continue;
      x0 = Math.min(x0, n.wx);
      x1 = Math.max(x1, n.wx);
      y0 = Math.min(y0, n.wy);
      y1 = Math.max(y1, n.wy);
    }
    const padX = W < 500 ? 40 : 64;
    const padY = 38;
    let kx = (W - padX * 2) / Math.max(40, x1 - x0);
    let ky = (H - padY * 2) / Math.max(40, y1 - y0);
    // fill the box, but never stretch the drawing far out of shape, nor blow a small region up
    const k = Math.min(kx, ky);
    kx = Math.min(kx, k * 1.45, 3.2);
    ky = Math.min(ky, k * 1.45, 3.2);
    goal.kx = kx;
    goal.ky = ky;
    goal.ox = (W - (x1 - x0) * kx) / 2 - x0 * kx;
    goal.oy = (H - (y1 - y0) * ky) / 2 - y0 * ky;
    if (!glide || reduced || !raf) {
      Object.assign(view, goal);
      moving = false;
      place();
    } else moving = true;
    dirty = true;
  }

  function resize() {
    const w = Math.round(root.clientWidth);
    const h = Math.round(root.clientHeight);
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    dpr = cappedDPR(2);
    for (const c of [base, over]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    layout();
  }

  /** is this node on the way from the seed to the highlighted institution? */
  const onPath = (n) => {
    for (let p = hot; p; p = p.parent) if (p === n) return true;
    return false;
  };

  function label(text, x, y, { color, size = 11, bold = false, alpha = 1, align = 'center' }) {
    ctx.font = `${bold ? '700' : '500'} ${size}px "Atkinson Hyperlegible Next Variable", "Atkinson Hyperlegible Next", system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    // keep the words inside the box
    const shift = Math.max(4 - left, 0) + Math.min(W - 4 - (left + w), 0);
    ctx.fillStyle = rgba(rgb(palette.nightSunk), 0.82 * alpha);
    ctx.beginPath();
    ctx.roundRect(left + shift - 5, y - size * 0.75, w + 10, size * 1.5, size * 0.75);
    ctx.fill();
    ctx.fillStyle = rgba(color, alpha);
    ctx.fillText(text, x + shift, y);
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    // hyphae: a soft glow under a fine thread, as in the network behind the page
    for (const pass of [0, 1]) {
      for (const l of links) {
        const on = active(l.region);
        const lit = hot && onPath(l.target);
        const color = COLORS[l.region] || MOON;
        const mx = (l.source.x + l.target.x) / 2 + (l.target.y - l.source.y) * 0.12;
        const my = (l.source.y + l.target.y) / 2 - (l.target.x - l.source.x) * 0.12;
        ctx.beginPath();
        ctx.moveTo(l.source.x, l.source.y);
        ctx.quadraticCurveTo(mx, my, l.target.x, l.target.y);
        const thick = l.target.kind === 'region' ? 2.2 : l.target.kind === 'country' ? 1.4 : 0.9;
        if (l.pending) ctx.setLineDash([3, 4]);
        if (pass === 0) {
          ctx.strokeStyle = rgba(color, on ? (lit ? 0.3 : 0.1) : 0.02);
          ctx.lineWidth = thick * 3.4 + (lit ? 2 : 0);
        } else {
          ctx.strokeStyle = rgba(color, on ? (lit ? 1 : 0.6) : 0.12);
          ctx.lineWidth = lit ? thick + 0.8 : thick;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // nodes
    for (const n of nodes) {
      if (n.kind === 'seed') continue;
      const color = COLORS[n.region] || MOON;
      const on = active(n.region);
      const isHot = n === hot;
      const rad = isHot ? n.r + 2.5 : n.r;
      ctx.beginPath();
      ctx.arc(n.x, n.y, rad * 2.4, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color, on ? (isHot ? 0.35 : 0.14) : 0.03);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
      if (n.kind === 'country') {
        // a country is a ring; an empty, dashed one while it waits to be confirmed
        ctx.fillStyle = rgba(rgb(palette.nightSunk), 1);
        ctx.fill();
        if (n.pending) ctx.setLineDash([2.5, 2.5]);
        ctx.strokeStyle = rgba(color, on ? 0.95 : 0.25);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = rgba(color, on ? 1 : 0.22);
        ctx.fill();
        if (isHot) {
          ctx.strokeStyle = rgba(MOON, 0.95);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }
    // the seed, drawn as the seed of the mark
    const seed = nodes[0];
    ctx.beginPath();
    ctx.arc(seed.x, seed.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = rgba(POLLEN, 0.18);
    ctx.fill();
    for (let i = 0; i < 13; i += 1) {
      const a = i * 2.39996;
      const d = Math.sqrt((i + 0.5) / 13) * 10;
      ctx.beginPath();
      ctx.arc(seed.x + Math.cos(a) * d, seed.y + Math.sin(a) * d, 1.3 + (i / 13) * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = rgba(i % 3 === 0 ? POLLEN : MOON, 1);
      ctx.fill();
    }

    // words: the regions always, the countries where there is room
    const small = W < 520;
    for (const n of nodes) {
      if (n.kind !== 'country') continue;
      const on = active(n.region);
      if (!on) continue;
      // the whole Network on a phone is too tight for country names: choose a region to read them
      if (small && filter === 'all') continue;
      const dx = n.x - n.parent.x;
      const dy = n.y - n.parent.y;
      const sideways = Math.abs(dx) > Math.abs(dy) * 1.2;
      if (sideways) label(n.name, n.x + (dx > 0 ? 11 : -11), n.y - 11, { color: MOON, size: 11, alpha: 0.92, align: dx > 0 ? 'left' : 'right' });
      else label(n.name, n.x, n.y + (dy > 0 ? 15 : -15), { color: MOON, size: 11, alpha: 0.92 });
    }
    for (const n of nodes) {
      if (n.kind !== 'region') continue;
      const on = active(n.region);
      const above = n.y <= seed.y;
      label(n.name, n.x, n.y + (above ? -20 : 20), { color: COLORS[n.region] || MOON, size: small ? 12 : 13, bold: true, alpha: on ? 1 : 0.35 });
    }
  }

  /* beads leaving the seed along the hyphae */
  let raf = 0;
  let last = 0;
  let clock = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    clock += dt;
    if (moving) {
      const k = 1 - Math.pow(0.002, dt);
      let far = 0;
      for (const key of ['kx', 'ky', 'ox', 'oy']) {
        view[key] += (goal[key] - view[key]) * k;
        far = Math.max(far, Math.abs(goal[key] - view[key]) / (key[0] === 'k' ? 0.01 : 1));
      }
      if (far < 0.4) {
        Object.assign(view, goal);
        moving = false;
      }
      place();
      showTip();
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      draw();
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, W, H);
    if (isPaused?.()) return;
    octx.globalCompositeOperation = 'lighter';
    for (const l of links) {
      if (!active(l.region) || l.pending) continue;
      // each ring of the graph takes its turn, so a bead seems to travel from the seed outwards
      const t = (clock * 0.22 + l.phase * 0.4 - l.target.depth * 0.33 + 9) % 1.6;
      if (t > 1) continue;
      const mx = (l.source.x + l.target.x) / 2 + (l.target.y - l.source.y) * 0.12;
      const my = (l.source.y + l.target.y) / 2 - (l.target.x - l.source.x) * 0.12;
      const u = 1 - t;
      const x = u * u * l.source.x + 2 * u * t * mx + t * t * l.target.x;
      const y = u * u * l.source.y + 2 * u * t * my + t * t * l.target.y;
      const fade = Math.sin(t * Math.PI);
      const color = COLORS[l.region] || MOON;
      octx.beginPath();
      octx.arc(x, y, 4.2, 0, Math.PI * 2);
      octx.fillStyle = rgba(color, 0.22 * fade);
      octx.fill();
      octx.beginPath();
      octx.arc(x, y, 1.5, 0, Math.PI * 2);
      octx.fillStyle = rgba(MOON, 0.9 * fade);
      octx.fill();
    }
    octx.globalCompositeOperation = 'source-over';
  }
  const redraw = () => {
    dirty = true;
    if (reduced || !raf) {
      dirty = false;
      draw();
    }
  };
  const start = () => {
    if (reduced) {
      draw();
      return;
    }
    if (raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  /* pointing, touching, the keyboard */
  function setHot(node, tell) {
    if (node === hot) return;
    hot = node;
    redraw();
    showTip();
    if (tell) onHover?.(node ? node.id : null);
  }
  function showTip() {
    if (!hot) {
      tip.hidden = true;
      return;
    }
    tip.hidden = false;
    tip.textContent = `${hot.name} · ${[hot.city, hot.country].filter(Boolean).join(', ')}`;
    tip.style.left = `${Math.max(90, Math.min(W - 90, hot.x))}px`;
    tip.style.top = `${Math.max(46, hot.y)}px`;
  }
  const nearest = (event) => {
    const rect = over.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const reach = event.pointerType === 'touch' ? 26 : 16;
    let best = null;
    let bestD = reach * reach;
    for (const n of insts) {
      if (!active(n.region)) continue;
      const d = (n.x - x) ** 2 + (n.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  };
  const onMove = (event) => {
    if (event.pointerType === 'touch') return;
    setHot(nearest(event), true);
  };
  const onClick = (event) => {
    const hit = nearest(event);
    setHot(hit, false);
    if (hit) onPick?.(hit.id);
    else onHover?.(null);
  };
  const onLeave = (event) => {
    if (event.pointerType !== 'touch') setHot(null, true);
  };
  const onKey = (event) => {
    const list = insts.filter((n) => active(n.region));
    if (!list.length) return;
    const at = list.indexOf(hot);
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') setHot(list[(at + 1) % list.length], true);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') setHot(list[(at - 1 + list.length) % list.length], true);
    else if ((event.key === 'Enter' || event.key === ' ') && hot) onPick?.(hot.id);
    else if (event.key === 'Escape' && hot) setHot(null, true);
    else return;
    event.preventDefault();
  };
  over.addEventListener('pointermove', onMove);
  over.addEventListener('pointerleave', onLeave);
  over.addEventListener('click', onClick);
  over.addEventListener('keydown', onKey);

  const ro = new ResizeObserver(() => {
    resize();
    if (reduced || !raf) draw();
    showTip();
  });
  ro.observe(root);
  resize();
  draw();
  const unwatch = whenVisible(root, start, stop, { rootMargin: '60px' });

  return {
    setFilter(region) {
      filter = region || 'all';
      if (hot && !active(hot.region)) {
        hot = null;
        tip.hidden = true;
      }
      fit(true);
      redraw();
      showTip();
    },
    /** light the way from the seed to one institution */
    highlight(id) {
      setHot(insts.find((n) => n.id === id) || null, false);
    },
    reset() {
      setHot(null, false);
    },
    destroy() {
      unwatch();
      stop();
      ro.disconnect();
      over.removeEventListener('pointermove', onMove);
      over.removeEventListener('pointerleave', onLeave);
      over.removeEventListener('click', onClick);
      over.removeEventListener('keydown', onKey);
    },
  };
}
