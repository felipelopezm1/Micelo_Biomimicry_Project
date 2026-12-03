/**
 * RI³ v2 · the members as a field of portrait nodes, clustered by group or by
 * country with d3-force. The nodes are real buttons, so names, focus and
 * activation come from the page itself; the canvas under them only draws the
 * hyphae from each person to the heart of their cluster.
 */
import { forceSimulation, forceX, forceY, forceCollide } from 'd3-force';
import { palette } from '../shared/brand/mark.js';
import { cappedDPR } from '../shared/motion.js';

const TONE = { pollen: palette.pollen.glow, moss: palette.moss.glow, teal: palette.teal.glow, spore: palette.spore.glow, moon: palette.moonSoft };
const GROUP_TONE = { founder: 'pollen', active: 'moss', honorary: 'spore' };
const CYCLE = ['teal', 'moss', 'pollen', 'spore'];

/**
 * @param {object} options
 * @param {HTMLElement} options.root the .field element (holds a canvas, .field__nodes and .field__labels)
 * @param {{id, group, country, iso2}[]} options.people in the order of the buttons inside .field__nodes
 * @param {{id, name}[]} options.groups
 * @param {string} options.noCountry label of the cluster of people with no country on record
 */
export function createField({ root, people, groups, noCountry }) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const nodesEl = root.querySelector('.field__nodes');
  const labelsEl = root.querySelector('.field__labels');
  const buttons = [...nodesEl.children];
  let mode = 'group';
  let W = 0;
  let H = 0;
  let D = 44;
  let visible = null; // a Set of ids, or null for everyone
  let clusters = [];
  const pos = people.map(() => ({ x: 0, y: 0, cluster: 0 }));

  function clustersFor() {
    if (mode === 'group') {
      return groups
        .map((g) => ({ key: g.id, name: g.name, tone: GROUP_TONE[g.id] || 'moss', members: people.map((p, i) => (p.group === g.id ? i : -1)).filter((i) => i >= 0) }))
        .filter((k) => k.members.length);
    }
    const by = new Map();
    people.forEach((p, i) => {
      const key = p.country || '';
      if (!by.has(key)) by.set(key, []);
      by.get(key).push(i);
    });
    const named = [...by.entries()].filter(([k]) => k).sort((a, b) => b[1].length - a[1].length);
    const out = named.map(([name, members], i) => ({ key: name, name, tone: CYCLE[i % CYCLE.length], members }));
    if (by.has('')) out.unshift({ key: '', name: noCountry, tone: 'moon', members: by.get(''), unknown: true });
    return out;
  }

  function layout() {
    W = Math.round(root.clientWidth);
    if (!W) return;
    D = W >= 900 ? 44 : W >= 600 ? 38 : 30;
    const gap = D + 7;
    H = Math.round(Math.max(W >= 900 ? 560 : 420, (people.length * gap * gap * (mode === 'country' ? 2.5 : 1.95)) / W));
    root.style.setProperty('--field-h', `${H}px`);
    root.style.setProperty('--node', `${D}px`);

    clusters = clustersFor();
    // pack the clusters as circles
    for (const k of clusters) k.r = Math.sqrt(k.members.length) * gap * 0.6 + 10;
    const wide = W > H;
    if (mode === 'group') {
      // along the long side, in order, each taking room for its size
      const total = clusters.reduce((s, k) => s + k.r * 2, 0);
      let at = 0;
      for (const k of clusters) {
        const centre = ((at + k.r) / total) * (wide ? W : H);
        at += k.r * 2;
        k.x = wide ? centre : W / 2;
        k.y = wide ? H / 2 + 8 : centre;
      }
    } else {
      const sim = forceSimulation(clusters.map((k, i) => ({ ...k, index: i, x: W / 2 + Math.cos(i * 2.4) * (40 + i * 16), y: H / 2 + Math.sin(i * 2.4) * (40 + i * 10) })))
        .force('x', forceX(W / 2).strength(wide ? 0.012 : 0.09))
        .force('y', forceY(H / 2 + 8).strength(wide ? 0.09 : 0.012))
        .force('hit', forceCollide((d) => d.r + 8).iterations(3))
        .stop();
      for (let i = 0; i < 300; i += 1) sim.tick();
      sim.nodes().forEach((n, i) => {
        clusters[i].x = Math.max(clusters[i].r * 0.7, Math.min(W - clusters[i].r * 0.7, n.x));
        clusters[i].y = Math.max(clusters[i].r * 0.7 + 22, Math.min(H - clusters[i].r * 0.7, n.y));
      });
    }
    // then the people around the heart of their cluster
    const sims = [];
    clusters.forEach((k, ci) => {
      k.members.forEach((i, j) => {
        const a = j * 2.39996;
        const r = Math.sqrt(j + 0.5) * gap * 0.55;
        sims.push({ i, ci, x: k.x + Math.cos(a) * r, y: k.y + Math.sin(a) * r });
      });
    });
    const sim = forceSimulation(sims)
      .force('x', forceX((d) => clusters[d.ci].x).strength(0.16))
      .force('y', forceY((d) => clusters[d.ci].y).strength(0.16))
      .force('hit', forceCollide(D / 2 + 3.5).iterations(2))
      .stop();
    for (let i = 0; i < 180; i += 1) sim.tick();
    // a portrait grows by half on hover and focus (around its own centre): room for that inside the field
    const half = D * 0.75 + 2;
    for (const n of sims) {
      pos[n.i].x = Math.max(half, Math.min(W - half, n.x));
      pos[n.i].y = Math.max(half + 20, Math.min(H - half, n.y));
      pos[n.i].cluster = n.ci;
    }
    // the cluster's real extent, for its label
    for (const k of clusters) {
      let top = Infinity;
      let sumX = 0;
      for (const i of k.members) {
        top = Math.min(top, pos[i].y);
        sumX += pos[i].x;
      }
      k.cx = sumX / k.members.length;
      k.top = top - D / 2;
    }
    place();
    draw();
  }

  function place() {
    buttons.forEach((b, i) => {
      // the CSS `translate` property, not `transform`: it is applied after `scale`, so a portrait that
      // grows on hover or focus grows where it stands instead of having its offset multiplied too
      b.style.transform = '';
      b.style.translate = `${(pos[i].x - D / 2).toFixed(1)}px ${(pos[i].y - D / 2).toFixed(1)}px`;
      b.dataset.tone = clusters[pos[i].cluster]?.tone || 'moss';
    });
    labelsEl.innerHTML = clusters
      .map((k) => `<span class="field__label" data-tone="${k.tone}" style="left:${k.cx.toFixed(0)}px;top:${Math.max(2, k.top - 26).toFixed(0)}px">${escapeText(k.name)} <b>${k.members.length}</b></span>`)
      .join('');
    // each label kept whole inside the field, by its real width
    for (const label of labelsEl.children) {
      const half = label.offsetWidth / 2 + 6;
      const x = parseFloat(label.style.left);
      label.style.left = `${Math.round(half * 2 > W ? W / 2 : Math.max(half, Math.min(W - half, x)))}px`;
    }
  }
  const escapeText = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

  function draw() {
    const dpr = cappedDPR(2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    clusters.forEach((k, ci) => {
      const color = TONE[k.tone] || TONE.moss;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      let any = false;
      k.members.forEach((i, j) => {
        if (visible && !visible.has(people[i].id)) return;
        any = true;
        const p = pos[i];
        // a slight bend, always the same for the same person
        const mx = (p.x + k.x) / 2 + (p.y - k.y) * 0.18 * (j % 2 ? 1 : -1);
        const my = (p.y + k.y) / 2 - (p.x - k.x) * 0.18 * (j % 2 ? 1 : -1);
        ctx.moveTo(k.x, k.y);
        ctx.quadraticCurveTo(mx, my, p.x, p.y);
      });
      ctx.globalAlpha = 0.28;
      ctx.stroke();
      if (any) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(k.x, k.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      void ci;
    });
    ctx.globalAlpha = 1;
  }

  // the field clips what overflows it, and the browser would scroll it to show a focused portrait
  // whose glow reaches past the edge: it stays put, and the portrait is moved into view with the page
  const keepStill = () => {
    if (root.scrollLeft || root.scrollTop) root.scrollTo(0, 0);
  };
  root.addEventListener('scroll', keepStill);
  root.addEventListener('focusin', keepStill);

  const ro = new ResizeObserver(() => {
    if (Math.round(root.clientWidth) !== W && root.clientWidth) layout();
  });
  ro.observe(root);
  layout();

  return {
    setMode(next) {
      if (next === mode) return;
      mode = next;
      layout();
    },
    setVisible(set) {
      visible = set;
      buttons.forEach((b, i) => b.classList.toggle('is-dim', Boolean(set) && !set.has(people[i].id)));
      draw();
    },
    relayout: layout,
    destroy() {
      ro.disconnect();
      root.removeEventListener('scroll', keepStill);
      root.removeEventListener('focusin', keepStill);
    },
  };
}
