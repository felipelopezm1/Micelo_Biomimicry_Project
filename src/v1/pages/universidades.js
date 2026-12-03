/**
 * v1 · Universidades: a real world map (d3-geo over Natural Earth outlines,
 * drawn as SVG) synced both ways with the list by region. The list is the
 * content and is complete without the map.
 */
import { geoEqualEarth, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { h, raw, icon, link } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, more } from '../parts.js';
import { readQuery, writeQuery } from '../ui.js';
import { tweenViewBox, refresh } from '../fx.js';

export const title = (ctx) => ctx.c.universities.title;
export const description = (ctx) => ctx.c.universities.lede;

const W = 960;
const H = 470;
/* ISO 3166-1 alpha-2 (the content) to numeric (the atlas) for the countries of the network */
const NUMERIC = { ES: '724', IT: '380', PT: '620', FR: '250', GB: '826', CO: '170', MX: '484', AR: '032', BR: '076', EC: '218', PE: '604', BO: '068', CU: '192', CL: '152', KR: '410', AU: '036', GQ: '226', MZ: '508' };
const REGION_TONE = { europa: 'spore', 'america-latina': 'moss', asia: 'pollen', oceania: 'teal', africa: 'forest' };

let geo = null;
/** The outlines, projected once. France's overseas polygons are set apart: French Guiana is not a member's territory to light up. */
function atlas() {
  if (geo) return geo;
  const all = feature(world, world.objects.countries).features.filter((f) => f.id !== '010'); // no Antarctica
  const projection = geoEqualEarth().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'FeatureCollection', features: all });
  const path = geoPath(projection);
  const byId = new Map();
  const extra = [];
  for (const f of all) {
    if (f.id === '250' && f.geometry.type === 'MultiPolygon') {
      const mainland = f.geometry.coordinates.filter((polygon) => polygon[0][0][0] > -20 && polygon[0][0][1] > 35);
      const overseas = f.geometry.coordinates.filter((polygon) => !mainland.includes(polygon));
      byId.set(f.id, { ...f, geometry: { type: 'MultiPolygon', coordinates: mainland } });
      if (overseas.length) extra.push({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: overseas } });
    } else byId.set(f.id, f);
  }
  geo = { all, projection, path, byId, extra };
  return geo;
}

function model(c) {
  const regions = c.universities.regions.map((r) => ({
    ...r,
    tone: REGION_TONE[r.id] || 'moss',
    nCountries: r.countries.length,
    nInstitutions: r.countries.reduce((n, k) => n + k.institutions.length, 0),
  }));
  return {
    regions,
    nCountries: regions.reduce((n, r) => n + r.nCountries, 0),
    nInstitutions: regions.reduce((n, r) => n + r.nInstitutions, 0),
    nPending: regions.reduce((n, r) => n + r.countries.filter((k) => k.pending).length, 0),
  };
}

const countLabel = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function mapSVG(ctx, m) {
  const { c, t } = ctx;
  const { path, projection, byId, extra } = atlas();
  const member = new Set(m.regions.flatMap((r) => r.countries.map((k) => NUMERIC[k.iso2])));
  const others = { type: 'FeatureCollection', features: [...[...byId.values()].filter((f) => !member.has(f.id)), ...extra] };
  const views = { all: [0, 0, W, H] };
  const shapes = [];
  const dots = [];
  for (const r of m.regions) {
    let box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const k of r.countries) {
      const f = byId.get(NUMERIC[k.iso2]);
      if (!f) continue;
      const [[x0, y0], [x1, y1]] = path.bounds(f);
      box = [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)];
      const small = (x1 - x0) * (y1 - y0) < 260;
      const [cx, cy] = projection([k.lng, k.lat]);
      const label = k.pending ? `${k.name}: ${t('uni.pending')}` : `${k.name}: ${countLabel(k.institutions.length, t('uni.inst.one'), t('uni.inst.many'))}`;
      shapes.push(h`
        <a class="map__country map__country--${r.tone}${k.pending ? ' is-pending' : ''}" href="#pais-${k.iso2.toLowerCase()}" data-iso="${k.iso2}" data-region="${r.id}" aria-label="${label}">
          <title>${label}</title>
          <path d="${path(f)}" />
          ${small ? h`<circle class="map__halo" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" />` : ''}
          <circle class="map__hit" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" />
        </a>`);
      for (const inst of k.institutions) {
        if (inst.lat == null || inst.lng == null) continue;
        const [x, y] = projection([inst.lng, inst.lat]);
        dots.push(h`<circle class="map__dot" data-iso="${k.iso2}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" />`);
      }
    }
    // the view of a region: its box, padded, at the map's own proportions
    const pad = Math.max(26, (box[2] - box[0]) * 0.22);
    let [x, y, w, hh] = [box[0] - pad, box[1] - pad, box[2] - box[0] + 2 * pad, box[3] - box[1] + 2 * pad];
    if (w / hh > W / H) {
      const nh = (w * H) / W;
      y -= (nh - hh) / 2;
      hh = nh;
    } else {
      const nw = (hh * W) / H;
      x -= (nw - w) / 2;
      w = nw;
    }
    views[r.id] = [x, y, w, hh].map((v) => Math.round(v * 10) / 10);
  }
  return h`
  <svg class="map" viewBox="0 0 ${W} ${H}" role="group" aria-label="${t('uni.map.label')}" data-views="${JSON.stringify(views)}" style="--k:1">
    <defs>
      <pattern id="map-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="map__hatch" x1="0" y1="0" x2="0" y2="5" /></pattern>
    </defs>
    <path class="map__graticule" d="${path(geoGraticule10())}" />
    <path class="map__land" d="${path(others)}" />
    <g class="map__countries">${shapes}</g>
    <g class="map__dots" aria-hidden="true">${dots}</g>
  </svg>`;
}

function institutionRow(inst, ctx) {
  const { c } = ctx;
  const type = c.members.institutionTypes[inst.type] || '';
  return h`
  <li class="inst">
    <span class="inst__logo" data-theme="light" aria-hidden="true">${inst.logo ? h`<img src="${inst.logo}" alt="" loading="lazy" decoding="async" />` : icon('globe', 18)}</span>
    <span class="inst__text">
      <span class="inst__name">${inst.url ? link(inst.url, inst.name, { externalLabel: c.ui.external }) : inst.name}</span>
      <span class="inst__meta">${[inst.city, type].filter(Boolean).join(' · ')}</span>
      <span class="inst__basis">${c.universities.basisLabels[inst.basis] || ''}</span>
    </span>
  </li>`;
}

export function render(ctx) {
  const { c, t } = ctx;
  const u = c.universities;
  const m = model(c);
  const q = readQuery();
  const active = m.regions.some((r) => r.id === q.region) ? q.region : 'all';
  return h`
  ${pageHead(ctx, {
    num: '03',
    eyebrow: t('uni.eyebrow'),
    title: u.title,
    lede: u.lede,
    accent: 'teal',
    motif: { n: 377, family: 34, arms: [0, 13, 21] },
    extra: h`<p class="bignums"><span><b data-count="${m.nCountries}">${m.nCountries}</b> ${c.ui.countries.toLowerCase()}</span><span><b data-count="${m.nInstitutions}">${m.nInstitutions}</b> ${c.ui.institutions.toLowerCase()}</span><span><b data-count="${m.regions.length}">${m.regions.length}</b> ${t('uni.regions')}</span></p>`,
  })}

  <section class="sheet sheet--raised atlas" id="mapa" aria-labelledby="mapa-title" data-reveal>
    <div class="atlas__top">
      <div>
        <h2 class="visually-hidden" id="mapa-title">${t('uni.map.title')}</h2>
        <div class="pills" role="group" aria-label="${t('uni.filter')}">
          <button type="button" class="pill" data-region="all" aria-pressed="${String(active === 'all')}">${c.ui.all} <span class="pill__n">${m.nInstitutions}</span></button>
          ${m.regions.map((r) => h`<button type="button" class="pill pill--${r.tone}" data-region="${r.id}" aria-pressed="${String(active === r.id)}"><span class="pill__dot" aria-hidden="true"></span>${r.name} <span class="pill__n">${r.nInstitutions}</span></button>`)}
        </div>
      </div>
      <p class="atlas__hint atlas__hint--pointer">${t('uni.hint')}</p>
      <p class="atlas__hint atlas__hint--touch">${t('uni.hint.touch')}</p>
    </div>
    <div class="atlas__stage">
      <div class="atlas__map">${mapSVG(ctx, m)}</div>
      <aside class="atlas__read" data-readout>
        <p class="atlas__read-k">${t('uni.read.k')}</p>
        <p class="atlas__read-name" data-read-name>${t('uni.read.none')}</p>
        <ul class="atlas__read-list" role="list" data-read-list></ul>
        <ul class="legend" role="list">
          <li><span class="legend__swatch legend__swatch--fill" aria-hidden="true"></span>${t('uni.legend.country')}</li>
          <li><span class="legend__swatch legend__swatch--dot" aria-hidden="true"></span>${t('uni.legend.inst')}</li>
          <li><span class="legend__swatch legend__swatch--hatch" aria-hidden="true"></span>${t('uni.legend.pending')}</li>
        </ul>
      </aside>
    </div>
    <p class="source">${t('uni.map.summary').replace('{i}', m.nInstitutions).replace('{c}', m.nCountries).replace('{p}', m.nPending)}</p>
  </section>

  <section class="sheet" id="lista" data-reveal>
    ${sectionHead({ title: t('uni.list.title'), lede: t('uni.list.lede') })}
    <p class="result-count" role="status" aria-live="polite" data-count-line></p>
    <div class="regions">
      ${m.regions.map(
        (r) => h`
        <section class="region region--${r.tone}" id="region-${r.id}" data-region-block="${r.id}">
          <header class="region__head">
            <h3 class="region__name">${r.name}</h3>
            <p class="region__count">${countLabel(r.nCountries, t('uni.country.one'), t('uni.country.many'))} · ${countLabel(r.nInstitutions, t('uni.inst.one'), t('uni.inst.many'))}</p>
          </header>
          ${r.note ? h`<p class="region__note">${r.note}</p>` : ''}
          <div class="countries">
            ${r.countries.map(
              (k) => h`
              <article class="country${k.pending ? ' is-pending' : ''}" id="pais-${k.iso2.toLowerCase()}" data-country="${k.iso2}" tabindex="-1">
                <header class="country__head">
                  <h4 class="country__name">${k.name}</h4>
                  <span class="country__n">${k.pending ? t('uni.pending') : k.institutions.length}</span>
                </header>
                ${k.pending ? h`<p class="country__pending">${t('uni.pending.text')}</p>` : h`<ul class="insts" role="list">${k.institutions.map((inst) => institutionRow(inst, ctx))}</ul>`}
              </article>`,
            )}
          </div>
        </section>`,
      )}
    </div>
  </section>

  <section class="sheet sheet--wash-pollen" data-reveal>
    <div class="split">
      ${sectionHead({ title: t('uni.join.title') })}
      <div class="prose"><p>${c.members.join}</p><p>${more(href('contacto') + '?topic=adhesion', t('uni.join.cta'), 'btn btn--primary')} ${more(href('miembros', 'instituciones'), t('uni.all48'))}</p></div>
    </div>
  </section>`;
}

export function mount(root, ctx) {
  const { c, t } = ctx;
  const m = model(c);
  const svg = root.querySelector('.map');
  const views = JSON.parse(svg.dataset.views);
  const byIso = new Map(m.regions.flatMap((r) => r.countries.map((k) => [k.iso2, { ...k, region: r }])));
  const readName = root.querySelector('[data-read-name]');
  const readList = root.querySelector('[data-read-list]');
  const countLine = root.querySelector('[data-count-line]');
  let region = root.querySelector('.pill[aria-pressed="true"]')?.dataset.region || 'all';
  let hot = null;

  const light = (iso, from) => {
    if (iso === hot) return;
    hot = iso;
    for (const el of root.querySelectorAll('.is-hot')) el.classList.remove('is-hot');
    if (!iso) {
      readName.textContent = t('uni.read.none');
      readList.innerHTML = '';
      return;
    }
    for (const el of root.querySelectorAll(`[data-iso="${iso}"], [data-country="${iso}"]`)) el.classList.add('is-hot');
    const k = byIso.get(iso);
    readName.textContent = `${k.name} · ${k.region.name}`;
    readList.innerHTML = String(k.pending ? h`<li class="is-muted">${t('uni.pending.text')}</li>` : k.institutions.map((inst) => h`<li>${inst.name}${inst.city ? h` <small>${inst.city}</small>` : ''}</li>`));
    void from;
  };

  // every country has an invisible circle a finger can find (map__hit): at
  // least 24 px across on the screen, whatever the map's width and zoom
  let shown = [0, 0, W, H];
  const fitHits = () => {
    if (svg.clientWidth) svg.style.setProperty('--u', (shown[2] / svg.clientWidth).toFixed(3));
  };
  const sizes = new ResizeObserver(fitHits);
  sizes.observe(svg);

  const show = (next, { move = true } = {}) => {
    region = next;
    for (const pill of root.querySelectorAll('.pill[data-region]')) pill.setAttribute('aria-pressed', String(pill.dataset.region === region));
    for (const block of root.querySelectorAll('[data-region-block]')) block.hidden = region !== 'all' && block.dataset.regionBlock !== region;
    svg.dataset.active = region;
    for (const a of svg.querySelectorAll('.map__country')) a.classList.toggle('is-dim', region !== 'all' && a.dataset.region !== region);
    const r = m.regions.find((x) => x.id === region);
    countLine.textContent = r
      ? `${r.name}: ${countLabel(r.nInstitutions, t('uni.inst.one'), t('uni.inst.many'))} · ${countLabel(r.nCountries, t('uni.country.one'), t('uni.country.many'))}`
      : `${countLabel(m.nInstitutions, t('uni.inst.one'), t('uni.inst.many'))} · ${countLabel(m.nCountries, t('uni.country.one'), t('uni.country.many'))}`;
    writeQuery({ region: region === 'all' ? '' : region });
    const view = views[region] || views.all;
    const apply = (box) => {
      shown = box;
      svg.style.setProperty('--k', (box[2] / W).toFixed(3));
      fitHits();
    };
    if (move) tweenViewBox(svg, view, apply);
    else {
      svg.setAttribute('viewBox', view.join(' '));
      apply(view);
    }
    refresh();
  };

  root.addEventListener('click', (event) => {
    const pill = event.target.closest('.pill[data-region]');
    if (pill) {
      show(pill.dataset.region);
      return;
    }
    const country = event.target.closest('.map__country');
    if (country) {
      // the list must be showing the country before the anchor takes the reader there
      if (region !== 'all' && region !== country.dataset.region) show('all');
      const block = root.querySelector(`[data-country="${country.dataset.iso}"]`);
      event.preventDefault();
      block?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      block?.focus({ preventScroll: true });
      window.history.replaceState(window.history.state, '', country.getAttribute('href'));
    }
  });
  // map to list
  for (const type of ['pointerover', 'focusin']) {
    svg.addEventListener(type, (event) => light(event.target.closest('.map__country')?.dataset.iso || null, 'map'));
  }
  svg.addEventListener('pointerleave', () => light(null));
  // list to map
  const list = root.querySelector('.regions');
  for (const type of ['pointerover', 'focusin']) {
    list.addEventListener(type, (event) => light(event.target.closest('[data-country]')?.dataset.country || null, 'list'));
  }
  list.addEventListener('pointerleave', () => light(null));

  show(region, { move: false });
  return () => sizes.disconnect();
}
