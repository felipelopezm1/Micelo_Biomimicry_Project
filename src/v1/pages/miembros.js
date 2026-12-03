/**
 * v1 · Miembros: 121 people with a group filter, a country filter, a name
 * search and numbered pages; and the associated institutions as a wall of
 * logos. The filters live in the address, so a filtered view can be shared.
 */
import { h, raw, icon, norm } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, portrait, personPanel, logoPlate, more } from '../parts.js';
import { readQuery, writeQuery, paginationHTML, clampPage, openPanel } from '../ui.js';
import { swapIn, refresh } from '../fx.js';

export const title = (ctx) => ctx.c.members.title;
export const description = (ctx) => ctx.c.members.lede;

const PER_PAGE = 24;
const GROUP_TONE = { founder: 'pollen', active: 'moss', honorary: 'spore' };

function state(c) {
  const q = readQuery();
  return {
    grupo: c.members.groups.some((g) => g.id === q.grupo) ? q.grupo : '',
    pais: q.pais || '',
    q: q.q || '',
    p: Number(q.p) || 1,
    tipo: q.tipo && c.members.institutionTypes[q.tipo] ? q.tipo : '',
  };
}

/* every word of the search must be found somewhere in the name or the
   institution, in any order: "Edilberto Perez" finds Edilberto Abel Pérez */
function filter(c, s) {
  const words = norm(s.q).split(/\s+/).filter(Boolean);
  return c.members.people.filter((p) => {
    if ((s.grupo && p.group !== s.grupo) || (s.pais && p.iso2 !== s.pais)) return false;
    const text = norm(`${p.name} ${p.institution || ''}`);
    return words.every((word) => text.includes(word));
  });
}

function personCard(p, ctx, bios) {
  const { c, t } = ctx;
  // a card that opens a biography is a button: its portrait stays a picture
  // there (the panel shows it large); every other portrait opens large itself
  const inner = h`
    ${portrait(p, 'md', { open: !bios.has(p.id), group: 'miembros' })}
    <span class="person__text">
      <span class="person__name">${p.name}</span>
      ${p.role ? h`<span class="person__role">${p.role}</span>` : p.focus ? h`<span class="person__role">${p.focus}</span>` : ''}
      ${p.institution ? h`<span class="person__inst">${p.institution}</span>` : ''}
      <span class="person__tags"><span class="tag tag--${GROUP_TONE[p.group]}">${t(`members.group.${p.group}`)}</span>${p.country ? h`<span class="tag">${p.country}</span>` : ''}</span>
    </span>`;
  return bios.has(p.id)
    ? h`<li><button type="button" class="person person--card person--open" data-person="${p.id}" aria-haspopup="dialog">${inner}<span class="person__more">${icon('arrow', 15)}<span class="visually-hidden">${t('red.founders.open')}</span></span></button></li>`
    : h`<li><div class="person person--card">${inner}</div></li>`;
}

function results(ctx, s) {
  const { c, t } = ctx;
  const found = filter(c, s);
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const page = clampPage(s.p, pages);
  const slice = found.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const bios = new Set(c.network.founders.filter((f) => f.bio).map((f) => f.id));
  const from = found.length ? (page - 1) * PER_PAGE + 1 : 0;
  const line = found.length
    ? t('members.count').replace('{a}', from).replace('{b}', from + slice.length - 1).replace('{n}', found.length)
    : c.ui.none;
  return {
    line,
    page,
    pages,
    html: found.length
      ? h`<ul class="people people--grid" role="list">${slice.map((p) => personCard(p, ctx, bios))}</ul>${paginationHTML({ page, pages, t })}`
      : h`<div class="empty"><p>${t('members.empty')}</p><p><button type="button" class="btn btn--quiet" data-clear>${t('filters.clear')}</button></p></div>`,
  };
}

function wall(ctx, tipo) {
  const { c } = ctx;
  return c.members.institutions
    .filter((i) => !tipo || i.type === tipo)
    .map(
      (i) => h`
      <li class="wall__item">
        ${logoPlate(i.logo, i.name, { url: i.url, ctx, named: true })}
        <span class="wall__name">${i.name}</span>
        <span class="wall__meta">${[c.members.institutionTypes[i.type], i.country].filter(Boolean).join(' · ')}</span>
      </li>`,
    );
}

export function render(ctx) {
  const { c, t } = ctx;
  const m = c.members;
  const s = state(c);
  const r = results(ctx, s);
  const countries = [...new Map(m.people.filter((p) => p.iso2).map((p) => [p.iso2, p.country])).entries()].sort((a, b) => a[1].localeCompare(b[1], ctx.lang));
  const withCountry = m.people.filter((p) => p.iso2).length;
  const groupCount = (id) => m.people.filter((p) => p.group === id).length;
  const typeCount = (id) => m.institutions.filter((i) => i.type === id).length;
  return h`
  ${pageHead(ctx, {
    num: '05',
    eyebrow: t('members.eyebrow'),
    title: m.title,
    lede: m.lede,
    accent: 'pollen',
    index: [
      { id: 'personas', label: t('members.people') },
      { id: 'instituciones', label: t('members.institutions') },
      { id: 'unirse', label: t('members.join') },
    ],
    motif: { n: 121, family: 8, arms: [0, 3, 5] },
  })}

  <section class="sheet sheet--raised" id="personas" data-chapter="${t('members.people')}">
    ${sectionHead({ num: '01', title: t('members.people'), lede: t('members.people.lede').replace('{n}', m.people.length) })}
    <form class="toolbar" role="search" aria-label="${t('members.search.label')}" data-toolbar>
      <div class="pills" role="group" aria-label="${t('members.filter.group')}">
        <button type="button" class="pill" data-grupo="" aria-pressed="${String(!s.grupo)}">${c.ui.all} <span class="pill__n">${m.people.length}</span></button>
        ${m.groups.map((g) => h`<button type="button" class="pill pill--${GROUP_TONE[g.id]}" data-grupo="${g.id}" aria-pressed="${String(s.grupo === g.id)}"><span class="pill__dot" aria-hidden="true"></span>${t(`members.groups.${g.id}`)} <span class="pill__n">${groupCount(g.id)}</span></button>`)}
      </div>
      <div class="toolbar__row">
        <label class="field field--search">
          <span class="field__label">${t('members.search')}</span>
          <span class="field__box">${icon('search', 18)}<input type="search" name="q" value="${s.q}" placeholder="${t('members.search.ph')}" autocomplete="off" /></span>
        </label>
        <label class="field">
          <span class="field__label">${c.ui.country}</span>
          <select name="pais">
            <option value="">${t('members.country.all')}</option>
            ${countries.map(([iso, name]) => h`<option value="${iso}" ${raw(s.pais === iso ? 'selected' : '')}>${name} (${m.people.filter((p) => p.iso2 === iso).length})</option>`)}
          </select>
        </label>
      </div>
      <p class="toolbar__note">${t('members.country.note').replace('{a}', withCountry).replace('{n}', m.people.length)}</p>
    </form>
    <p class="result-count" role="status" aria-live="polite" tabindex="-1" data-count-line>${r.line}</p>
    <div data-results>${r.html}</div>
  </section>

  <section class="sheet" id="instituciones" data-chapter="${t('members.institutions')}" data-reveal>
    ${sectionHead({ num: '02', title: t('members.institutions'), lede: t('members.institutions.lede').replace('{n}', m.institutions.length) })}
    <div class="pills" role="group" aria-label="${t('members.filter.type')}">
      <button type="button" class="pill" data-tipo="" aria-pressed="${String(!s.tipo)}">${c.ui.all} <span class="pill__n">${m.institutions.length}</span></button>
      ${Object.entries(m.institutionTypes).map(([id, label]) => h`<button type="button" class="pill" data-tipo="${id}" aria-pressed="${String(s.tipo === id)}">${label} <span class="pill__n">${typeCount(id)}</span></button>`)}
    </div>
    <ul class="wall" role="list" data-wall>${wall(ctx, s.tipo)}</ul>
    <p class="sheet__foot">${more(href('universidades'), t('members.map.more'))}</p>
  </section>

  <section class="sheet sheet--wash-pollen" id="unirse" data-chapter="${t('members.join')}" data-reveal>
    <div class="split">
      ${sectionHead({ num: '03', title: t('members.join.title') })}
      <div class="prose"><p>${m.join}</p><p>${more(`${href('contacto')}?topic=adhesion`, t('uni.join.cta'), 'btn btn--primary')}</p></div>
    </div>
  </section>`;
}

export function mount(root, ctx) {
  const { c } = ctx;
  const s = state(c);
  const form = root.querySelector('[data-toolbar]');
  const out = root.querySelector('[data-results]');
  const line = root.querySelector('[data-count-line]');

  const update = ({ scroll = false } = {}) => {
    const r = results(ctx, s);
    s.p = r.page;
    out.innerHTML = String(r.html);
    line.textContent = r.line;
    for (const pill of form.querySelectorAll('[data-grupo]')) pill.setAttribute('aria-pressed', String(pill.dataset.grupo === s.grupo));
    writeQuery({ grupo: s.grupo, pais: s.pais, q: s.q.trim(), p: s.p > 1 ? s.p : '', tipo: s.tipo });
    // a new page of results: the reader lands on its first line ("25–48 of
    // 121", just above the list), and so does the focus
    if (scroll) {
      line.scrollIntoView({ block: 'start', behavior: 'instant' });
      line.focus({ preventScroll: true });
    }
    swapIn(out.querySelectorAll('.person'));
    refresh();
  };

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('click', (event) => {
    const pill = event.target.closest('[data-grupo]');
    if (!pill) return;
    s.grupo = pill.dataset.grupo;
    s.p = 1;
    update();
  });
  let timer = 0;
  form.elements.q.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      s.q = form.elements.q.value;
      s.p = 1;
      update();
    }, 140);
  });
  form.elements.pais.addEventListener('change', () => {
    s.pais = form.elements.pais.value;
    s.p = 1;
    update();
  });
  out.addEventListener('click', (event) => {
    // the pager's own buttons only: <body> carries a data-page too, and it is an ancestor of every click
    const turn = event.target.closest('.pager__btn[data-page]');
    if (turn && !turn.disabled) {
      s.p = Number(turn.dataset.page);
      update({ scroll: true });
      return;
    }
    if (event.target.closest('[data-clear]')) {
      Object.assign(s, { grupo: '', pais: '', q: '', p: 1 });
      form.elements.q.value = '';
      form.elements.pais.value = '';
      update();
      form.elements.q.focus();
      return;
    }
    const person = event.target.closest('[data-person]');
    if (person) {
      const f = c.network.founders.find((x) => x.id === person.dataset.person);
      if (f) openPanel(personPanel({ ...f, group: 'founder' }, ctx), { label: f.name, closeLabel: c.ui.close });
    }
  });

  const wallEl = root.querySelector('[data-wall]');
  root.querySelector('#instituciones').addEventListener('click', (event) => {
    const pill = event.target.closest('[data-tipo]');
    if (!pill) return;
    s.tipo = pill.dataset.tipo;
    for (const other of root.querySelectorAll('[data-tipo]')) other.setAttribute('aria-pressed', String(other.dataset.tipo === s.tipo));
    wallEl.innerHTML = String(h`${wall(ctx, s.tipo)}`);
    writeQuery({ tipo: s.tipo });
    swapIn(wallEl.children);
    refresh();
  });
}
