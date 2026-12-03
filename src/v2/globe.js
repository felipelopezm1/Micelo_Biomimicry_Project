/**
 * RI³ v2 · the globe of institutions: an orthographic world on a 2D canvas
 * (d3-geo + Natural Earth outlines from world-atlas), with every institution
 * as a glowing node joined by an arc to the seed, the Network's permanent seat.
 *
 * Two canvases: the globe itself is redrawn only when it turns or the filter
 * changes; a second one carries the beads that travel along the arcs.
 */
import { geoOrthographic, geoPath, geoGraticule10, geoInterpolate, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { palette } from '../shared/brand/mark.js';
import { prefersReducedMotion, cappedDPR, whenVisible } from '../shared/motion.js';

const rgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const MOON = rgb(palette.moon);
export const REGION_COLORS = {
  europa: rgb(palette.teal.glow),
  'america-latina': rgb(palette.moss.glow),
  asia: rgb(palette.pollen.glow),
  oceania: rgb(palette.spore.glow),
  africa: rgb(palette.moon),
};

/** ISO 3166-1 numeric ids (as world-atlas names its countries) for the alpha-2 codes the content uses. */
const NUMERIC = {
  ES: '724', IT: '380', PT: '620', FR: '250', GB: '826', CO: '170', MX: '484', AR: '032', BR: '076', EC: '218',
  PE: '604', BO: '068', CU: '192', CL: '152', KR: '410', AU: '036', GQ: '226', MZ: '508', US: '840', CH: '756',
  DE: '276', NL: '528', CR: '188', VE: '862', UY: '858', PY: '600', PA: '591', GT: '320', JP: '392', CN: '156',
  IN: '356', ZA: '710', MA: '504', CA: '124', BE: '056', IE: '372', DO: '214', HN: '340', NI: '558', SV: '222',
};
/** Never marked as part of the network, whatever the data says (the owner's instruction). */
const NEVER = new Set(['740', '328']); // Suriname, Guyana

/**
 * @param {object} options
 * @param {HTMLElement} options.root holds the two canvases
 * @param {HTMLCanvasElement} options.base
 * @param {HTMLCanvasElement} options.over
 * @param {HTMLElement} options.tip the chip that names the node under the pointer
 * @param {{id,name,lat,lng,region,country,city}[]} options.nodes
 * @param {{iso2,lat,lng,name,region,pending}[]} options.countries
 * @param {{lat,lng,label}} options.seed
 * @param {(id: string|null) => void} [options.onHover]
 * @param {(id: string) => void} [options.onPick]
 * @param {() => boolean} [options.isPaused]
 */
export async function createGlobe({ root, base, over, tip, nodes, countries, seed, onHover, onPick, isPaused }) {
  const ctx = base.getContext('2d');
  const octx = over.getContext('2d');
  if (!ctx || !octx) return null;
  const world = (await import('world-atlas/countries-110m.json')).default;
  const land = feature(world, world.objects.countries).features;
  const member = new Set(countries.filter((c) => !c.pending).map((c) => NUMERIC[c.iso2]).filter((id) => id && !NEVER.has(id)));
  const pending = new Set(countries.filter((c) => c.pending).map((c) => NUMERIC[c.iso2]).filter((id) => id && !NEVER.has(id)));
  const regionOfCountry = new Map(countries.map((c) => [NUMERIC[c.iso2], c.region]));

  // institutions in the same city would hide each other: fan them out a little
  const seen = new Map();
  const pts = nodes.map((n) => {
    const key = `${n.lat.toFixed(1)},${n.lng.toFixed(1)}`;
    const k = seen.get(key) || 0;
    seen.set(key, k + 1);
    const a = k * 2.39996;
    const r = k ? 0.55 * Math.sqrt(k) : 0;
    return { ...n, lngLat: [n.lng + Math.cos(a) * r, n.lat + Math.sin(a) * r], sx: 0, sy: 0, front: false };
  });
  const seedLngLat = [seed.lng, seed.lat];
  const arcs = pts.map((p) => ({ node: p, interp: geoInterpolate(seedLngLat, p.lngLat), phase: Math.random() }));
  const pendingPts = countries.filter((c) => c.pending).map((c) => ({ ...c, lngLat: [c.lng, c.lat], sx: 0, sy: 0, front: false }));

  const projection = geoOrthographic().clipAngle(90).precision(0.5);
  const path = geoPath(projection, ctx);
  const graticule = geoGraticule10();
  const HOME = [58, 4];
  const rot = { l: HOME[0], p: HOME[1] };
  let size = 0;
  let dpr = 1;
  let filter = 'all';
  let hot = null; // highlighted node id
  let dirty = true;
  const reduced = prefersReducedMotion();

  function resize() {
    const w = Math.round(root.clientWidth);
    if (!w || w === size) return;
    size = w;
    dpr = cappedDPR(2);
    for (const c of [base, over]) {
      c.width = Math.round(size * dpr);
      c.height = Math.round(size * dpr);
    }
    projection.translate([size / 2, size / 2]).scale(size / 2 - 10);
    dirty = true;
  }

  const active = (region) => filter === 'all' || filter === region;

  function draw() {
    projection.rotate([rot.l, rot.p]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const r = size / 2 - 10;
    // the sphere: night water with a soft rim
    const g = ctx.createRadialGradient(size * 0.38, size * 0.32, r * 0.1, size / 2, size / 2, r);
    g.addColorStop(0, palette.teal.washDark);
    g.addColorStop(0.75, palette.nightSunk);
    g.addColorStop(1, palette.nightSunk);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(rgb(palette.spore.glow), 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    path(graticule);
    ctx.strokeStyle = rgba(MOON, 0.055);
    ctx.lineWidth = 0.6;
    ctx.stroke();

    // land, quiet; the countries of the network a little lit
    ctx.beginPath();
    for (const f of land) if (!member.has(f.id) && !pending.has(f.id)) path(f);
    ctx.fillStyle = rgba(MOON, 0.075);
    ctx.fill();
    ctx.strokeStyle = rgba(MOON, 0.12);
    ctx.lineWidth = 0.5;
    ctx.stroke();
    for (const f of land) {
      if (!member.has(f.id)) continue;
      const region = regionOfCountry.get(f.id);
      const color = REGION_COLORS[region] || MOON;
      const on = active(region);
      ctx.beginPath();
      path(f);
      ctx.fillStyle = rgba(color, on ? 0.2 : 0.07);
      ctx.fill();
      ctx.strokeStyle = rgba(color, on ? 0.55 : 0.18);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    for (const f of land) {
      if (!pending.has(f.id)) continue;
      const color = REGION_COLORS[regionOfCountry.get(f.id)] || MOON;
      ctx.beginPath();
      path(f);
      ctx.fillStyle = rgba(color, 0.06);
      ctx.fill();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = rgba(color, active(regionOfCountry.get(f.id)) ? 0.7 : 0.25);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // the hyphae from the seed to every institution
    const centre = [-rot.l, -rot.p];
    ctx.lineCap = 'round';
    for (const pass of [0, 1]) {
      for (const arc of arcs) {
        const on = active(arc.node.region);
        const isHot = hot === arc.node.id;
        const color = REGION_COLORS[arc.node.region] || MOON;
        ctx.beginPath();
        path({ type: 'LineString', coordinates: [seedLngLat, arc.node.lngLat] });
        if (pass === 0) {
          ctx.strokeStyle = rgba(color, on ? (isHot ? 0.3 : 0.1) : 0.02);
          ctx.lineWidth = isHot ? 6 : 4;
        } else {
          ctx.strokeStyle = rgba(color, on ? (isHot ? 1 : 0.55) : 0.1);
          ctx.lineWidth = isHot ? 1.8 : 0.9;
        }
        ctx.stroke();
      }
    }

    // nodes
    const place = (p) => {
      const xy = projection(p.lngLat);
      p.front = geoDistance(p.lngLat, centre) < Math.PI / 2 - 0.02;
      if (xy) {
        p.sx = xy[0];
        p.sy = xy[1];
      }
    };
    for (const p of pts) {
      place(p);
      if (!p.front) continue;
      const on = active(p.region);
      const color = REGION_COLORS[p.region] || MOON;
      const isHot = hot === p.id;
      const rad = isHot ? 6 : 3.4;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rad * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color, on ? (isHot ? 0.35 : 0.16) : 0.04);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color, on ? 1 : 0.25);
      ctx.fill();
      if (isHot) {
        ctx.strokeStyle = rgba(MOON, 0.95);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    // a country still to be confirmed: an empty, dashed ring
    for (const p of pendingPts) {
      place(p);
      if (!p.front) continue;
      const color = REGION_COLORS[p.region] || MOON;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, 7, 0, Math.PI * 2);
      ctx.setLineDash([2.5, 2.5]);
      ctx.strokeStyle = rgba(color, active(p.region) ? 0.95 : 0.3);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // the seed
    const s = projection(seedLngLat);
    if (s && geoDistance(seedLngLat, centre) < Math.PI / 2) {
      const pollen = rgb(palette.pollen.glow);
      ctx.beginPath();
      ctx.arc(s[0], s[1], 13, 0, Math.PI * 2);
      ctx.fillStyle = rgba(pollen, 0.2);
      ctx.fill();
      for (let i = 0; i < 9; i += 1) {
        const a = i * 2.39996;
        const d = Math.sqrt((i + 0.5) / 9) * 6.5;
        ctx.beginPath();
        ctx.arc(s[0] + Math.cos(a) * d, s[1] + Math.sin(a) * d, 1.1 + (i / 9) * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(i % 3 === 0 ? pollen : MOON, 1);
        ctx.fill();
      }
    }
  }

  /* beads travelling from the seed along the arcs */
  let raf = 0;
  let last = 0;
  let clock = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    clock += dt;
    if (inertia.on) spin(dt);
    if (dirty) {
      dirty = false;
      draw();
    }
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.clearRect(0, 0, size, size);
    if (isPaused?.()) return;
    const centre = [-rot.l, -rot.p];
    octx.globalCompositeOperation = 'lighter';
    for (const arc of arcs) {
      if (!active(arc.node.region)) continue;
      const t = (clock * 0.11 + arc.phase) % 1;
      const ll = arc.interp(t);
      if (geoDistance(ll, centre) > Math.PI / 2 - 0.03) continue;
      const xy = projection(ll);
      if (!xy) continue;
      const color = REGION_COLORS[arc.node.region] || MOON;
      const fade = Math.sin(t * Math.PI);
      octx.beginPath();
      octx.arc(xy[0], xy[1], 4.5, 0, Math.PI * 2);
      octx.fillStyle = rgba(color, 0.22 * fade);
      octx.fill();
      octx.beginPath();
      octx.arc(xy[0], xy[1], 1.6, 0, Math.PI * 2);
      octx.fillStyle = rgba(MOON, 0.9 * fade);
      octx.fill();
    }
    octx.globalCompositeOperation = 'source-over';
  }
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

  /* turning */
  const inertia = { on: false, vl: 0, vp: 0 };
  const turn = (dl, dp) => {
    rot.l = ((rot.l + dl + 540) % 360) - 180;
    rot.p = Math.max(-70, Math.min(70, rot.p + dp));
    dirty = true;
    if (reduced || !raf) draw();
  };
  function spin(dt) {
    turn(inertia.vl * dt, inertia.vp * dt);
    inertia.vl *= 0.92;
    inertia.vp *= 0.92;
    if (Math.abs(inertia.vl) < 1 && Math.abs(inertia.vp) < 1) inertia.on = false;
  }
  let drag = null;
  let glide = 0;
  const onDown = (e) => {
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    inertia.on = false;
    cancelAnimationFrame(glide);
    over.setPointerCapture?.(e.pointerId);
    root.classList.add('is-dragging');
  };
  const onMove = (e) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      const now = performance.now();
      const k = 180 / (size * 0.9);
      turn(dx * k, -dy * k);
      const dt = Math.max(8, now - drag.t) / 1000;
      inertia.vl = (dx * k) / dt;
      inertia.vp = (-dy * k) / dt;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = now;
      setHot(null, false);
      return;
    }
    const hit = nearest(e);
    setHot(hit ? hit.id : null, true);
  };
  const onUp = (e) => {
    if (!drag) return;
    const wasClick = drag.moved < 5;
    drag = null;
    root.classList.remove('is-dragging');
    if (wasClick) {
      // a tap or a click shows what hover shows (a finger has no hover): the name, the light, the list's mark
      const hit = nearest(e);
      setHot(hit ? hit.id : null, true);
      if (hit) onPick?.(hit.id);
    } else if (!reduced) inertia.on = true;
  };
  const nearest = (e) => {
    const rect = over.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best = null;
    let bestD = 16 * 16;
    for (const p of pts) {
      if (!p.front || !active(p.region)) continue;
      const d = (p.sx - x) ** 2 + (p.sy - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };
  function setHot(id, tell) {
    if (id === hot) return;
    hot = id;
    dirty = true;
    if (reduced || !raf) draw();
    showTip();
    if (tell) onHover?.(id);
  }
  function showTip() {
    const p = hot ? pts.find((n) => n.id === hot) : null;
    if (!p || !p.front) {
      tip.hidden = true;
      return;
    }
    tip.hidden = false;
    tip.textContent = `${p.name} · ${[p.city, p.country].filter(Boolean).join(', ')}`;
    // kept whole inside the globe's square, by its real width
    const half = Math.min(size / 2, tip.offsetWidth / 2 + 4);
    tip.style.left = `${Math.max(half, Math.min(size - half, p.sx))}px`;
    tip.style.top = `${p.sy}px`;
  }
  const onKey = (e) => {
    const step = e.shiftKey ? 30 : 12;
    if (e.key === 'ArrowLeft') turn(step, 0);
    else if (e.key === 'ArrowRight') turn(-step, 0);
    else if (e.key === 'ArrowUp') turn(0, -step);
    else if (e.key === 'ArrowDown') turn(0, step);
    else if (e.key === 'Home') glideTo(-HOME[0], -HOME[1]);
    else return;
    e.preventDefault();
  };
  /** turn until a place faces the reader */
  function glideTo(lng, lat, then) {
    cancelAnimationFrame(glide);
    inertia.on = false;
    const to = { l: -lng, p: Math.max(-70, Math.min(70, -lat)) };
    if (reduced) {
      rot.l = to.l;
      rot.p = to.p;
      draw();
      then?.();
      return;
    }
    const from = { l: rot.l, p: rot.p };
    let dl = to.l - from.l;
    dl = ((dl + 540) % 360) - 180;
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / 800);
      const e = 1 - Math.pow(1 - t, 3);
      rot.l = from.l + dl * e;
      rot.p = from.p + (to.p - from.p) * e;
      dirty = true;
      if (!raf) draw();
      if (t < 1) glide = requestAnimationFrame(tick);
      else {
        showTip();
        then?.();
      }
    };
    glide = requestAnimationFrame(tick);
  }

  over.addEventListener('pointerdown', onDown);
  over.addEventListener('pointermove', onMove);
  over.addEventListener('pointerup', onUp);
  over.addEventListener('pointercancel', onUp);
  // a finger leaves the globe the moment it lifts: what it tapped stays shown until the next tap
  over.addEventListener('pointerleave', (e) => !drag && e.pointerType !== 'touch' && setHot(null, true));
  over.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => {
    resize();
    if (reduced || !raf) draw();
  });
  ro.observe(root);
  resize();
  draw();
  const unwatch = whenVisible(root, start, stop, { rootMargin: '60px' });

  return {
    setFilter(region) {
      filter = region || 'all';
      dirty = true;
      if (reduced || !raf) draw();
      const list = filter === 'all' ? null : countries.filter((c) => c.region === filter);
      if (list && list.length) {
        const lng = list.reduce((s, c) => s + c.lng, 0) / list.length;
        const lat = list.reduce((s, c) => s + c.lat, 0) / list.length;
        glideTo(lng, lat);
      } else glideTo(-HOME[0], -HOME[1]);
    },
    focus(id) {
      const p = pts.find((n) => n.id === id);
      if (!p) return;
      hot = id;
      glideTo(p.lngLat[0], p.lngLat[1]);
    },
    highlight(id) {
      setHot(id, false);
    },
    reset() {
      hot = null;
      tip.hidden = true;
      glideTo(-HOME[0], -HOME[1]);
    },
    redraw() {
      dirty = true;
      if (reduced || !raf) draw();
    },
    destroy() {
      unwatch();
      stop();
      ro.disconnect();
      cancelAnimationFrame(glide);
    },
  };
}
