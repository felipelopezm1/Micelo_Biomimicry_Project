/** 4 · Universidades: the globe, and beside it the same institutions as a plain list by region. */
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
        <div class="filters" role="group" aria-label="${esc(t.regionsFilter)}">${chips}</div>
        <div class="globe" data-globe>
          <canvas class="globe__base" aria-hidden="true"></canvas>
          <canvas class="globe__over" tabindex="0" role="img" aria-label="${esc(t.globeLabel)}"></canvas>
          <p class="globe__tip" hidden></p>
          <noscript>${esc(t.listTitle)}</noscript>
        </div>
        <div class="atlas__tools">
          <span class="fine">${icon('reset', 14)} ${esc(t.globeHint)}</span>
          <button type="button" class="btn btn--small" data-globe-reset>${esc(t.globeReset)}</button>
        </div>
        <div class="legend">
          <h4 class="mono-label">${esc(t.globeLegendTitle)}</h4>
          <ul role="list">
            <li><span class="legend__seed" aria-hidden="true"></span>${esc(t.legendSeed)}</li>
            <li><span class="legend__node" aria-hidden="true"></span>${esc(t.legendNode)}</li>
            <li><span class="legend__arc" aria-hidden="true"></span>${esc(t.legendArc)}</li>
            <li><span class="legend__pending" aria-hidden="true"></span>${esc(t.legendPending)}</li>
          </ul>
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
  const list = root.querySelector('.regions');
  let globe = null;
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
      const { createGlobe } = await import('../globe.js');
      if (disposed) return;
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
      if (!globe) holder.classList.add('globe--none');
    },
    () => {},
    { rootMargin: '900px' },
  );

  const onClick = (event) => {
    const chip = event.target.closest('[data-region]');
    if (chip) {
      const region = chip.dataset.region;
      for (const b of root.querySelectorAll('[data-region]')) b.setAttribute('aria-pressed', String(b === chip));
      for (const section of root.querySelectorAll('[data-region-list]')) {
        section.hidden = region !== 'all' && section.dataset.regionList !== region;
      }
      globe?.setFilter(region);
      const shown = u.regions.filter((r) => region === 'all' || r.id === region);
      const inst = shown.reduce((s, r) => s + r.countries.reduce((q, k) => q + k.institutions.length, 0), 0);
      const cn = shown.reduce((s, r) => s + r.countries.length, 0);
      root.querySelector('[data-atlas-count]').textContent = t.summaryLine(inst, cn);
      return;
    }
    const locate = event.target.closest('[data-locate]');
    if (locate) {
      globe?.focus(locate.dataset.locate);
      mark(locate.dataset.locate, false);
      return;
    }
    if (event.target.closest('[data-globe-reset]')) {
      globe?.reset();
      mark(null);
    }
  };
  root.addEventListener('click', onClick);
  const onOver = (event) => {
    const item = event.target.closest('.inst');
    if (item && globe) globe.highlight(item.dataset.inst);
  };
  list.addEventListener('pointerover', onOver);
  list.addEventListener('focusin', onOver);

  return () => {
    disposed = true;
    unwatch();
    globe?.destroy();
    root.removeEventListener('click', onClick);
  };
}
