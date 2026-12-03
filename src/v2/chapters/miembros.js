/** 6 · Miembros: 121 people as a field of nodes or as a list, and the 48 associated institutions. */
import { esc, icon, img, link, fold, debounce } from '../util.js';
import { threshold } from './common.js';
import { whenVisible } from '../../shared/motion.js';

const personCard = (p, ctx) => {
  const { ui } = ctx;
  return `
  <li class="person" data-person="${esc(p.id)}">
    <button type="button" class="person__btn" data-open="persona-${esc(p.id)}">
      <span class="person__img">${img(p.image, '')}</span>
      <span class="person__text">
        <span class="person__name">${esc(p.name)}</span>
        <span class="person__group">${esc(ui.memberGroups[p.group] || p.group)}</span>
        ${p.role ? `<span class="person__role">${esc(p.role)}</span>` : ''}
        ${p.institution ? `<span class="person__inst">${esc(p.institution)}</span>` : ''}
        ${p.country ? `<span class="person__country">${esc(p.country)}</span>` : ''}
      </span>
    </button>
  </li>`;
};

export function html(ctx) {
  const { c, t, ui } = ctx;
  const m = c.members;
  const total = m.people.length;
  const withCountry = m.people.filter((p) => p.country).length;
  const counts = Object.fromEntries(m.groups.map((g) => [g.id, m.people.filter((p) => p.group === g.id).length]));
  const chips = [
    `<button type="button" class="chip" data-group="all" aria-pressed="true">${esc(ui.all)} <span class="chip__n">${total}</span></button>`,
    ...m.groups.map((g) => `<button type="button" class="chip" data-group="${esc(g.id)}" aria-pressed="false">${esc(g.name)} <span class="chip__n">${counts[g.id]}</span></button>`),
  ].join('');
  const nodes = m.people
    .map((p) => `<button type="button" class="pnode" data-open="persona-${esc(p.id)}" aria-label="${esc(p.name)}" title="${esc(p.name)}">${img(p.image, '')}</button>`)
    .join('');
  const logos = m.institutions
    .map((i) => {
      const inner = `<span class="logo__img">${img(i.logo, '')}</span><span class="logo__name">${esc(i.name)}</span><span class="logo__meta">${esc([m.institutionTypes[i.type], i.country].filter(Boolean).join(' · '))}</span>`;
      return `<li class="logo" data-lightbox="off">${i.url ? link(i.url, inner, { t, raw: true, mark: false, className: 'logo__link' }) : `<span class="logo__link">${inner}</span>`}</li>`;
    })
    .join('');

  return `
  ${threshold(ctx, 5, { title: m.title, lede: m.lede })}
  <div class="chapter__body">
    <section class="block plate people-block" id="miembros-red" data-reveal>
      <div class="toolbar">
        <label class="search">
          <span class="visually-hidden">${esc(t.searchPeople)}</span>
          ${icon('search', 18)}
          <input type="search" name="q" placeholder="${esc(t.searchPeople)}" autocomplete="off" data-people-search />
        </label>
        <div class="filters" role="group" aria-label="${esc(ui.filter)}">${chips}</div>
        <div class="toolbar__right">
          <div class="seg" role="group" aria-label="${esc(t.groupBy)}" data-groupby>
            <span class="seg__label" aria-hidden="true">${esc(t.groupBy)}</span>
            <button type="button" class="seg__btn" data-mode="group" aria-pressed="true">${esc(t.byGroup)}</button>
            <button type="button" class="seg__btn" data-mode="country" aria-pressed="false">${esc(t.byCountry)}</button>
          </div>
          <button type="button" class="btn btn--small" data-view-toggle aria-pressed="false">${icon('list', 16)} <span>${esc(t.viewAsList)}</span></button>
        </div>
      </div>
      <p class="count" aria-live="polite" data-people-count>${esc(t.peopleCount(total, total))}</p>
      <div class="field" data-field role="group" aria-label="${esc(t.fieldLabel)}">
        <canvas aria-hidden="true"></canvas>
        <div class="field__labels" aria-hidden="true"></div>
        <div class="field__nodes">${nodes}</div>
      </div>
      <ul class="people is-short" role="list" data-people-list hidden></ul>
      <p class="shelf__more" data-people-more hidden><button type="button" class="btn" data-people-all>${esc(t.seeAllPeople(total))} ${icon('down', 16)}</button></p>
      <p class="empty" data-people-empty hidden>${esc(ui.none)}. <button type="button" class="namelink" data-people-clear>${esc(t.clearFilters)}</button></p>
      <p class="caption" data-field-caption><span class="caption__dot" aria-hidden="true"></span>${esc(t.fieldCaption(withCountry, total))}</p>
    </section>

    <section class="block plate" id="instituciones" data-reveal>
      <h3 class="block__title">${esc(t.associated)}</h3>
      <p class="block__lede">${esc(t.associatedLede(m.institutions.length))}</p>
      <ul class="logos" role="list">${logos}</ul>
    </section>

    <aside class="block plate join" data-reveal>
      <div>
        <h3 class="block__title">${esc(t.joinTitle)}</h3>
        <p>${esc(m.join)}</p>
      </div>
      <a class="btn btn--primary" href="#contacto">${icon('mail', 18)} ${esc(t.writeUs)}</a>
    </aside>
  </div>`;
}

export function init(root, ctx) {
  const { c, t, app } = ctx;
  const m = c.members;
  const people = m.people;
  const fieldEl = root.querySelector('[data-field]');
  const listEl = root.querySelector('[data-people-list]');
  const countEl = root.querySelector('[data-people-count]');
  const emptyEl = root.querySelector('[data-people-empty]');
  const search = root.querySelector('[data-people-search]');
  const toggle = root.querySelector('[data-view-toggle]');
  const groupBy = root.querySelector('[data-groupby]');
  const caption = root.querySelector('[data-field-caption]');
  const haystack = people.map((p) => fold([p.name, p.institution, p.country, p.role, p.focus].filter(Boolean).join(' ')));
  let field = null;
  let fieldFailed = false;
  let disposed = false;
  let group = 'all';
  let listBuilt = false;
  let expanded = false; // the list starts with its first dozen
  const moreEl = root.querySelector('[data-people-more]');
  // on a phone the portraits of the field are too small to tap: start with the list
  let view = window.matchMedia('(max-width: 699px)').matches ? 'list' : 'field';

  const matches = () => {
    const q = fold(search.value.trim());
    const set = new Set();
    people.forEach((p, i) => {
      if (group !== 'all' && p.group !== group) return;
      if (q && !haystack[i].includes(q)) return;
      set.add(p.id);
    });
    return set;
  };

  function apply() {
    const set = matches();
    const everyone = set.size === people.length;
    countEl.textContent = t.peopleCount(set.size, people.length);
    emptyEl.hidden = set.size > 0;
    field?.setVisible(everyone ? null : set);
    if (listBuilt) for (const li of listEl.children) li.hidden = !set.has(li.dataset.person);
    // with a search or a filter on, everything that matches is shown; without, the first dozen
    const short = everyone && !expanded;
    listEl.classList.toggle('is-short', short);
    moreEl.hidden = view !== 'list' || !short;
  }

  function setView(next) {
    view = fieldFailed ? 'list' : next;
    const list = view === 'list';
    if (list && !listBuilt) {
      listEl.innerHTML = people.map((p) => personCard(p, ctx)).join('');
      listBuilt = true;
    }
    listEl.hidden = !list;
    fieldEl.hidden = list;
    caption.hidden = list;
    groupBy.hidden = list;
    toggle.setAttribute('aria-pressed', String(list));
    toggle.querySelector('span').textContent = list ? t.viewAsField : t.viewAsList;
    toggle.querySelector('svg').outerHTML = icon(list ? 'net' : 'list', 16);
    if (!list && !fieldFailed) ensureField();
    apply();
    app.refresh();
  }

  async function ensureField() {
    if (field || disposed) {
      field?.relayout();
      return;
    }
    let createField;
    try {
      ({ createField } = await import('../field.js'));
    } catch (error) {
      // the field's code did not arrive: the same people as a list, which needs nothing more
      console.error(error);
      if (disposed) return;
      fieldFailed = true;
      toggle.hidden = true;
      setView('list');
      return;
    }
    if (disposed || field) return;
    field = createField({ root: fieldEl, people, groups: m.groups, noCountry: t.noCountry });
    // the grouping chosen before the field was drawn (or carried over from the other language)
    const mode = root.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode;
    if (mode && mode !== 'group') field.setMode(mode);
    apply();
    app.refresh();
  }

  const unwatch = whenVisible(root, () => view === 'field' && !fieldFailed && ensureField(), () => {}, { rootMargin: '1200px' });

  const onClick = (event) => {
    const chip = event.target.closest('[data-group]');
    if (chip) {
      group = chip.dataset.group;
      for (const b of root.querySelectorAll('[data-group]')) b.setAttribute('aria-pressed', String(b === chip));
      apply();
      return;
    }
    const modeBtn = event.target.closest('[data-mode]');
    if (modeBtn) {
      for (const b of root.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b === modeBtn));
      field?.setMode(modeBtn.dataset.mode);
      app.refresh();
      return;
    }
    if (event.target.closest('[data-people-all]')) {
      expanded = true;
      apply();
      listEl.children[12]?.querySelector('button')?.focus({ preventScroll: true });
      app.refresh();
      return;
    }
    if (event.target.closest('[data-view-toggle]')) {
      setView(view === 'list' ? 'field' : 'list');
      return;
    }
    if (event.target.closest('[data-people-clear]')) {
      search.value = '';
      group = 'all';
      for (const b of root.querySelectorAll('[data-group]')) b.setAttribute('aria-pressed', String(b.dataset.group === 'all'));
      apply();
      search.focus();
    }
  };
  root.addEventListener('click', onClick);
  const onInput = debounce(apply, 120);
  search.addEventListener('input', onInput);
  setView(view);

  return () => {
    disposed = true;
    unwatch();
    field?.destroy();
    root.removeEventListener('click', onClick);
  };
}
