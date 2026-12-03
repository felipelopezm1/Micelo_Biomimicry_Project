/**
 * 4 · Universidades: where the institutions are (the globe) and how they are
 * joined (the graph), and beside both the same institutions as a plain list by region.
 */
import { esc, icon, link } from '../util.js';
import { threshold } from './common.js';
import { whenVisible } from '../../shared/motion.js';

const REGION_TOKEN = { europa: 'teal', 'america-latina': 'moss', asia: 'pollen', oceania: 'spore', africa: 'moon' };

function totals(u) {
  let institutions = 0;
  let countries = 0;
  let pending = 0;
  for (const r of u.regions) {
    for (const c of r.countries) {
      countries += 1;
      if (c.pending) pending += 1;
      institutions += c.institutions.length;
    }
  }
  return { institutions, countries, pending };
}

export function html(ctx) {
  const { c, t, ui } = ctx;
  const u = c.universities;
  const all = totals(u);

  const chips = [
    `<button type="button" class="chip" data-region="all" aria-pressed="true">${esc(ui.all)} <span class="chip__n">${all.institutions}</span></button>`,
    ...u.regions.map((r) => {
      const n = r.countries.reduce((s, k) => s + k.institutions.length, 0);
      const pend = r.countries.filter((k) => k.pending).length;
      return `<button type="button" class="chip" data-region="${esc(r.id)}" aria-pressed="false"><span class="chip__dot" data-tone="${REGION_TOKEN[r.id] || 'moon'}" aria-hidden="true"></span>${esc(r.name)} <span class="chip__n">${n}${pend ? ` + ${pend} ${esc(t.pending.toLowerCase())}` : ''}</span></button>`;
    }),
  ].join('');

  const regions = u.regions
    .map((r) => {
      const n = r.countries.reduce((s, k) => s + k.institutions.length, 0);
      const countries = r.countries
        .map((k) => {
          if (k.pending) {
            return `
            <div class="country country--pending">
              <h5 class="country__name">${esc(k.name)} <span class="badge badge--pending">${esc(t.pending)}</span></h5>
              <p class="fine">${esc(r.note || t.pendingNote)}</p>
            </div>`;
          }
          const list = k.institutions
            .map((inst) => {
              const type = inst.type === 'research' ? t.typeResearch : t.typeUniversity;
              const basis = inst.basis && inst.basis !== 'associate' ? u.basisLabels[inst.basis] : '';
              return `
              <li class="inst" data-inst="${esc(inst.id)}">
                <button type="button" class="inst__locate" data-locate="${esc(inst.id)}" aria-label="${esc(t.showOnGlobe)}: ${esc(inst.name)}">${icon('pin', 16)}</button>
                <div class="inst__body">
                  <span class="inst__name">${inst.url ? link(inst.url, inst.name, { t, mark: false }) : esc(inst.name)}</span>
                  <span class="inst__meta">${esc([inst.city, type].filter(Boolean).join(' · '))}</span>
                  ${basis ? `<span class="inst__basis">${esc(basis)}</span>` : ''}
                </div>
              </li>`;
            })
            .join('');
          return `
          <div class="country">
            <h5 class="country__name">${esc(k.name)} <span class="country__n">${k.institutions.length}</span></h5>
            <ul class="insts" role="list">${list}</ul>
          </div>`;
        })
        .join('');
      return `
      <section class="region" data-region-list="${esc(r.id)}">
        <h4 class="region__name"><span class="chip__dot" data-tone="${REGION_TOKEN[r.id] || 'moon'}" aria-hidden="true"></span>${esc(r.name)} <span class="country__n">${n}</span></h4>
        ${countries}
      </section>`;
    })
    .join('');

  return `
  ${threshold(ctx, 3, { title: u.title, lede: u.lede })}
  <div class="chapter__body">
    <div class="atlas plate" data-reveal>
      <div class="atlas__map">
        <div class="atlas__head">
          <div class="seg" role="group" aria-label="${esc(t.atlasView)}">
            <span class="seg__label" aria-hidden="true">${esc(t.atlasView)}</span>
            <button type="button" class="seg__btn" data-atlas-view="globe" aria-pressed="true">${icon('pin', 15)} ${esc(t.viewGlobe)}</button>
            <button type="button" class="seg__btn" data-atlas-view="graph" aria-pressed="false">${icon('net', 15)} ${esc(t.viewGraph)}</button>
          </div>
        </div>
        <div class="filters" role="group" aria-label="${esc(t.regionsFilter)}">${chips}</div>
        <div class="globe" id="universidades-globo" data-globe>
          <canvas class="globe__base" aria-hidden="true"></canvas>
          <canvas class="globe__over" tabindex="0" role="img" aria-label="${esc(t.globeLabel)}"></canvas>
          <p class="globe__tip" hidden></p>
          <noscript>${esc(t.listTitle)}</noscript>
        </div>
        <div class="graph" id="universidades-grafo" data-graph hidden>
          <canvas class="graph__base" aria-hidden="true"></canvas>
          <canvas class="graph__over" tabindex="0" role="img" aria-label="${esc(t.graphLabel)}"></canvas>
          <p class="globe__tip" hidden></p>
        </div>
        <div class="atlas__tools">
          <span class="fine" data-view-only="globe">${icon('reset', 14)} ${esc(t.globeHint)}</span>
          <span class="fine" data-view-only="graph" hidden>${icon('net', 14)} ${esc(t.graphHint)}</span>
          <button type="button" class="btn btn--small" data-globe-reset>${esc(t.globeReset)}</button>
        </div>
        <div class="legend" data-view-only="globe">
          <h3 class="mono-label">${esc(t.globeLegendTitle)}</h3>
          <ul role="list">
            <li><span class="legend__seed" aria-hidden="true"></span>${esc(t.legendSeed)}</li>
            <li><span class="legend__node" aria-hidden="true"></span>${esc(t.legendNode)}</li>
            <li><span class="legend__arc" aria-hidden="true"></span>${esc(t.legendArc)}</li>
            <li><span class="legend__pending" aria-hidden="true"></span>${esc(t.legendPending)}</li>
          </ul>
        </div>
        <div class="legend" data-view-only="graph" hidden>
          <h3 class="mono-label">${esc(t.graphLegendTitle)}</h3>
          <ul role="list">
            <li><span class="legend__seed" aria-hidden="true"></span>${esc(t.legendSeed)}</li>
            <li><span class="legend__region" aria-hidden="true"></span>${esc(t.legendRegion)}</li>
            <li><span class="legend__country" aria-hidden="true"></span>${esc(t.legendCountry)}</li>
            <li><span class="legend__node" aria-hidden="true"></span>${esc(t.legendNode)}</li>
            <li><span class="legend__pending" aria-hidden="true"></span>${esc(t.legendPending)}</li>
          </ul>
          <p class="fine">${esc(t.graphNote)}</p>
        </div>
      </div>
      <div class="atlas__list" id="universidades-lista">
        <h3 class="block__title">${esc(t.listTitle)}</h3>
        <p class="atlas__count" aria-live="polite" data-atlas-count>${esc(t.summaryLine(all.institutions, all.countries))}${all.pending ? ` (${all.pending} ${esc(t.pending.toLowerCase())})` : ''}</p>
        <div class="regions" tabindex="0" role="region" aria-label="${esc(t.listTitle)}">${regions}</div>
        <p class="fine">* ${esc(u.basisLabels.associate)}.</p>
      </div>
    </div>
  </div>`;
}

export function init(root, ctx) {
  const { c, t, app } = ctx;
  const u = c.universities;
  const holder = root.querySelector('[data-globe]');
  const graphHolder = root.querySelector('[data-graph]');
  const list = root.querySelector('.regions');
  let globe = null;
  let graph = null;
  let view = 'globe';
  let region = 'all';
  let disposed = false;

  const nodes = [];
  const countries = [];
  for (const r of u.regions) {
    for (const k of r.countries) {
      countries.push({ iso2: k.iso2, lat: k.lat, lng: k.lng, name: k.name, region: r.id, pending: k.pending });
      for (const inst of k.institutions) {
        if (inst.lat == null || inst.lng == null) continue;
        nodes.push({ id: inst.id, name: inst.name, lat: inst.lat, lng: inst.lng, region: r.id, country: k.name, city: inst.city });
      }
    }
  }
  const place = c.network.ceiba.place;

  const mark = (id, scroll) => {
    for (const el of list.querySelectorAll('.inst.is-hot')) el.classList.remove('is-hot');
    if (!id) return;
    const el = list.querySelector(`[data-inst="${CSS.escape(id)}"]`);
    if (!el) return;
    el.classList.add('is-hot');
    if (scroll && list.scrollHeight > list.clientHeight) {
      list.scrollTo({ top: el.offsetTop - list.offsetTop - list.clientHeight / 3, behavior: app.reduced() ? 'auto' : 'smooth' });
    }
  };

  // the globe is built when the chapter comes near: its outlines are a file of their own
  const unwatch = whenVisible(
    holder,
    async () => {
      if (globe || disposed) return;
      let createGlobe;
      try {
        ({ createGlobe } = await import('../globe.js'));
      } catch (error) {
        // its code or its outlines did not arrive: the list beside it says the same
        console.error(error);
        holder.classList.add('globe--none');
        return;
      }
      if (disposed) return;
      try {
        globe = await createGlobe({
          root: holder,
          base: holder.querySelector('.globe__base'),
          over: holder.querySelector('.globe__over'),
          tip: holder.querySelector('.globe__tip'),
          nodes,
          countries,
          seed: { lat: place.lat, lng: place.lng, label: t.seedPlace },
          onHover: (id) => mark(id, false),
          onPick: (id) => mark(id, true),
          isPaused: () => app.paused(),
        });
      } catch (error) {
        console.error(error); // the world's outlines did not arrive
        globe = null;
      }
      if (!globe) holder.classList.add('globe--none');
    },
    () => {},
    { rootMargin: '900px' },
  );

  /** the graph is built the first time it is asked for */
  async function ensureGraph() {
    if (graph || disposed) return;
    let createGraph;
    try {
      ({ createGraph } = await import('../graph.js'));
    } catch (error) {
      console.error(error);
      graphHolder.classList.add('globe--none');
      return;
    }
    if (disposed || graph) return;
    graph = createGraph({
      root: graphHolder,
      base: graphHolder.querySelector('.graph__base'),
      over: graphHolder.querySelector('.graph__over'),
      tip: graphHolder.querySelector('.globe__tip'),
      regions: u.regions,
      seedLabel: t.seedPlace,
      onHover: (id) => mark(id, false),
      onPick: (id) => mark(id, true),
      isPaused: () => app.paused(),
    });
    if (!graph) graphHolder.classList.add('globe--none');
    graph?.setFilter(region);
  }

  /** globe or graph: one of the two is on show, the list beside them is the same */
  function setView(next, { tell = true } = {}) {
    if (next !== 'globe' && next !== 'graph') return;
    view = next;
    holder.hidden = view !== 'globe';
    graphHolder.hidden = view !== 'graph';
    for (const b of root.querySelectorAll('[data-atlas-view]')) b.setAttribute('aria-pressed', String(b.dataset.atlasView === view));
    for (const el of root.querySelectorAll('[data-view-only]')) el.hidden = el.dataset.viewOnly !== view;
    for (const b of root.querySelectorAll('[data-locate]')) {
      const name = b.closest('.inst')?.querySelector('.inst__name')?.textContent.trim() || '';
      b.setAttribute('aria-label', `${view === 'graph' ? t.showOnGraph : t.showOnGlobe}: ${name}`);
    }
    mark(null);
    if (view === 'graph') ensureGraph();
    // each view has its own address
    if (tell && window.__site?.ready) history.replaceState(history.state, '', `#${view === 'graph' ? graphHolder.id : holder.id}`);
    app.refresh();
  }
  // an address that names the graph (or the globe) opens that view
  const onReveal = (event) => {
    if (event.target === graphHolder) setView('graph', { tell: false });
    else if (event.target === holder) setView('globe', { tell: false });
  };
  root.addEventListener('ri3:reveal', onReveal);

  const onClick = (event) => {
    const viewBtn = event.target.closest('[data-atlas-view]');
    if (viewBtn) {
      setView(viewBtn.dataset.atlasView);
      return;
    }
    const chip = event.target.closest('[data-region]');
    if (chip) {
      region = chip.dataset.region;
      for (const b of root.querySelectorAll('[data-region]')) b.setAttribute('aria-pressed', String(b === chip));
      for (const section of root.querySelectorAll('[data-region-list]')) {
        section.hidden = region !== 'all' && section.dataset.regionList !== region;
      }
      globe?.setFilter(region);
      graph?.setFilter(region);
      const shown = u.regions.filter((r) => region === 'all' || r.id === region);
      const inst = shown.reduce((s, r) => s + r.countries.reduce((q, k) => q + k.institutions.length, 0), 0);
      const cn = shown.reduce((s, r) => s + r.countries.length, 0);
      root.querySelector('[data-atlas-count]').textContent = t.summaryLine(inst, cn);
      return;
    }
    const locate = event.target.closest('[data-locate]');
    if (locate) {
      if (view === 'graph') graph?.highlight(locate.dataset.locate);
      else globe?.focus(locate.dataset.locate);
      mark(locate.dataset.locate, false);
      // on a narrow screen the globe or graph is above the list: bring it back into view
      const shownEl = view === 'graph' ? graphHolder : holder;
      const rect = shownEl.getBoundingClientRect();
      if (rect.bottom < 80 || rect.top > window.innerHeight - 80) shownEl.scrollIntoView({ behavior: app.reduced() ? 'auto' : 'smooth', block: 'center' });
      return;
    }
    if (event.target.closest('[data-globe-reset]')) {
      if (view === 'graph') graph?.reset();
      else globe?.reset();
      mark(null);
    }
  };
  root.addEventListener('click', onClick);
  const onOver = (event) => {
    const item = event.target.closest('.inst');
    if (!item) return;
    if (view === 'graph') graph?.highlight(item.dataset.inst);
    else globe?.highlight(item.dataset.inst);
  };
  list.addEventListener('pointerover', onOver);
  list.addEventListener('focusin', onOver);

  return () => {
    disposed = true;
    unwatch();
    globe?.destroy();
    graph?.destroy();
    root.removeEventListener('click', onClick);
    root.removeEventListener('ri3:reveal', onReveal);
  };
}
