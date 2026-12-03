/** 7 · Publicaciones: the journal, 43 items with filters and search, and the glossary from the Tesauro. */
import { esc, icon, img, link, fold, debounce } from '../util.js';
import { threshold } from './common.js';

const FIRST = 8; // shown before "see all"

/** The address of a glossary term: #termino-<slug>. */
export const termId = (term) =>
  `termino-${fold(term)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

function pubCard(p, ctx, catName) {
  const { t } = ctx;
  const local = Boolean(p.file);
  const href = p.file || p.url;
  const when = p.dateLabel || p.year || '';
  const action = href
    ? local
      ? link(href, `${icon('pdf', 16)} ${esc(t.readPdf)}`, { t, raw: true, className: 'btn btn--small btn--primary' })
      : link(href, `${esc(t.externalOnly)}`, { t, raw: true, className: 'btn btn--small', attrs: `title="${esc(t.externalWarn)}"` })
    : '';
  return `
  <li class="pub" data-pub="${esc(p.id)}" data-cat="${esc(p.category)}">
    <a class="pub__cover ${p.cover ? '' : 'pub__cover--none'}" href="#publicacion-${esc(p.id)}" data-open="publicacion-${esc(p.id)}" tabindex="-1" aria-hidden="true">
      ${p.cover ? img(p.cover, '') : `<span class="pub__blank">${icon('doc', 34)}<span>${esc(catName)}</span></span>`}
    </a>
    <div class="pub__text">
      <p class="mono-label">${esc(catName)}${when ? ` · ${esc(when)}` : ''}</p>
      <h4 class="pub__title"><a href="#publicacion-${esc(p.id)}" data-open="publicacion-${esc(p.id)}">${esc(p.title)}</a></h4>
      ${p.subtitle ? `<p class="pub__sub">${esc(p.subtitle)}</p>` : ''}
      ${p.authors ? `<p class="pub__authors">${esc(p.authors)}</p>` : ''}
      <p class="pub__actions">${action}</p>
    </div>
  </li>`;
}

export function html(ctx) {
  const { c, t, ui } = ctx;
  const p = c.publications;
  const j = p.journal;
  const catName = Object.fromEntries(p.categories.map((k) => [k.id, k.name]));
  const chips = [
    `<button type="button" class="chip" data-cat="all" aria-pressed="true">${esc(ui.all)} <span class="chip__n">${p.items.length}</span></button>`,
    ...p.categories.map((k) => `<button type="button" class="chip" data-cat="${esc(k.id)}" aria-pressed="false">${esc(k.name)} <span class="chip__n">${p.items.filter((i) => i.category === k.id).length}</span></button>`),
  ].join('');
  const cards = p.items.map((item) => pubCard(item, ctx, catName[item.category] || item.category)).join('');

  const letters = [...new Set(c.glossary.map((g) => g.letter))].sort((a, b) => a.localeCompare(b, 'es'));
  const tesauro = p.items.find((i) => i.category === 'tesauro');
  const terms = c.glossary
    .slice()
    // by the letter the Tesauro files each entry under, then by name: the letters run in order down the list
    .sort((a, b) => a.letter.localeCompare(b.letter, 'es') || a.term.localeCompare(b.term, 'es'))
    .map(
      (g) => `
      <li class="term" id="${esc(termId(g.term))}" data-letter="${esc(g.letter)}">
        <details>
          <summary><span class="term__letter" aria-hidden="true">${esc(g.letter)}</span><span class="term__name">${esc(g.term)}</span></summary>
          <div class="term__body">
            <p>${esc(g.definition)}</p>
            <p class="fine">${esc(t.termBy)} ${esc(g.authors)} · ${esc(t.termPages)} ${esc(g.pages)}</p>
          </div>
        </details>
      </li>`,
    )
    .join('');

  return `
  ${threshold(ctx, 6, { title: p.title, lede: p.lede })}
  <div class="chapter__body">
    <section class="block plate journal" id="revista" data-reveal>
      <div class="journal__text">
        <p class="mono-label">${esc(t.issn)} ${esc(j.issn)} · ${esc(t.since)} ${esc(j.since)}</p>
        <h3 class="block__title">${esc(j.title)}</h3>
        <p class="journal__sub">${esc(j.subtitle)}</p>
        <p>${esc(j.description)}</p>
        <p class="journal__actions">
          ${j.howToPublish ? link(j.howToPublish, `${icon('pdf', 16)} ${esc(t.howToPublish)}`, { t, raw: true, className: 'btn btn--small btn--primary' }) : ''}
          ${j.howToPublishUrl ? link(j.howToPublishUrl, t.howToPublishOriginal, { t, className: 'btn btn--small' }) : ''}
          <a class="btn btn--small" href="#publicacion-revista-13" data-open="publicacion-revista-13">${esc(t.articlesOf(p.items[0].articles.length))}</a>
        </p>
      </div>
      <a class="journal__cover" href="#publicacion-revista-13" data-open="publicacion-revista-13" tabindex="-1" aria-hidden="true">${p.items[0].cover ? img(p.items[0].cover, '') : ''}</a>
    </section>

    <section class="block plate shelf" id="publicaciones-lista" data-reveal>
      <div class="toolbar">
        <label class="search">
          <span class="visually-hidden">${esc(t.searchPubs)}</span>
          ${icon('search', 18)}
          <input type="search" name="q" placeholder="${esc(t.searchPubs)}" autocomplete="off" data-pub-search />
        </label>
        <div class="filters" role="group" aria-label="${esc(t.categories)}">${chips}</div>
      </div>
      <p class="count" aria-live="polite" data-pub-count>${esc(t.results(p.items.length))}</p>
      <ul class="pubs is-short" role="list" data-pubs>${cards}</ul>
      <p class="empty" data-pub-empty hidden>${esc(ui.none)}. <button type="button" class="namelink" data-pub-clear>${esc(t.clearFilters)}</button></p>
      <p class="shelf__more"><button type="button" class="btn" data-pub-all aria-expanded="false">${esc(t.seeAllPubs(p.items.length))} ${icon('down', 16)}</button></p>
      <p class="fine">${esc(ui.footer.openAccess)} ${esc(t.externalWarn)}: «${esc(t.externalOnly)}».</p>
    </section>

    <section class="block plate glossary" id="glosario" data-reveal>
      <h3 class="block__title">${esc(t.glossaryTitle)}</h3>
      <p class="block__lede">${esc(t.glossaryNote)}</p>
      <div class="toolbar">
        <label class="search">
          <span class="visually-hidden">${esc(t.glossarySearch)}</span>
          ${icon('search', 18)}
          <input type="search" name="term" placeholder="${esc(t.glossarySearch)}" autocomplete="off" data-term-search />
        </label>
        <div class="filters letters" role="group" aria-label="${esc(t.glossaryLetters)}">
          <button type="button" class="chip chip--letter" data-letter="all" aria-pressed="true">A-Z</button>
          ${letters.map((l) => `<button type="button" class="chip chip--letter" data-letter="${esc(l)}" aria-pressed="false">${esc(l)}</button>`).join('')}
        </div>
        ${tesauro ? `<a class="btn btn--small" href="#publicacion-${esc(tesauro.id)}" data-open="publicacion-${esc(tesauro.id)}">${icon('doc', 16)} ${esc(t.glossarySource)}</a>` : ''}
      </div>
      <p class="count" aria-live="polite" data-term-count>${esc(t.termsCount(c.glossary.length, c.glossary.length))}</p>
      <ul class="terms" role="list" data-terms>${terms}</ul>
    </section>
  </div>`;
}

export function init(root, ctx) {
  const { c, t, app } = ctx;
  const items = c.publications.items;
  const listEl = root.querySelector('[data-pubs]');
  const search = root.querySelector('[data-pub-search]');
  const allBtn = root.querySelector('[data-pub-all]');
  const countEl = root.querySelector('[data-pub-count]');
  const emptyEl = root.querySelector('[data-pub-empty]');
  const hay = items.map((p) => fold([p.title, p.subtitle, p.authors, p.publisher, p.summary, p.year, ...(p.articles || []).map((a) => `${a.title} ${a.authors}`)].filter(Boolean).join(' ')));
  let cat = 'all';
  let expanded = false;

  function apply() {
    const q = fold(search.value.trim());
    const filtered = cat !== 'all' || q;
    let shown = 0;
    [...listEl.children].forEach((li, i) => {
      const ok = (cat === 'all' || items[i].category === cat) && (!q || hay[i].includes(q));
      li.hidden = !ok;
      if (ok) shown += 1;
    });
    // with a filter on, everything that matches is shown; without one, the first few
    listEl.classList.toggle('is-short', !filtered && !expanded);
    allBtn.parentElement.hidden = Boolean(filtered) || expanded;
    countEl.textContent = t.results(shown);
    emptyEl.hidden = shown > 0;
    app.refresh();
  }

  const terms = [...root.querySelectorAll('.term')];
  const termSearch = root.querySelector('[data-term-search]');
  const termCount = root.querySelector('[data-term-count]');
  const termHay = terms.map((li) => fold(li.textContent));
  let letter = 'all';
  function applyTerms() {
    const q = fold(termSearch.value.trim());
    let shown = 0;
    terms.forEach((li, i) => {
      const ok = (letter === 'all' || li.dataset.letter === letter) && (!q || termHay[i].includes(q));
      li.hidden = !ok;
      if (ok) shown += 1;
    });
    termCount.textContent = t.termsCount(shown, terms.length);
  }

  const onClick = (event) => {
    const chip = event.target.closest('.shelf button[data-cat]');
    if (chip) {
      cat = chip.dataset.cat;
      for (const b of root.querySelectorAll('.shelf button[data-cat]')) b.setAttribute('aria-pressed', String(b === chip));
      apply();
      return;
    }
    if (event.target.closest('[data-pub-all]')) {
      expanded = true;
      apply();
      listEl.children[FIRST]?.querySelector('a[data-open]:not([tabindex])')?.focus({ preventScroll: true });
      return;
    }
    if (event.target.closest('[data-pub-clear]')) {
      search.value = '';
      cat = 'all';
      for (const b of root.querySelectorAll('.shelf button[data-cat]')) b.setAttribute('aria-pressed', String(b.dataset.cat === 'all'));
      apply();
      search.focus();
      return;
    }
    const l = event.target.closest('button[data-letter]');
    if (l) {
      letter = l.dataset.letter;
      for (const b of root.querySelectorAll('button[data-letter]')) b.setAttribute('aria-pressed', String(b === l));
      applyTerms();
    }
  };
  root.addEventListener('click', onClick);
  search.addEventListener('input', debounce(apply, 120));
  termSearch.addEventListener('input', debounce(applyTerms, 120));
  // an open term has its own address (#termino-…), so it can be linked and reloaded
  const onToggle = (event) => {
    const li = event.target.closest?.('.term');
    if (li && event.target.open && window.__site?.ready) history.replaceState(history.state, '', `#${li.id}`);
    app.refresh();
  };
  root.querySelector('[data-terms]').addEventListener('toggle', onToggle, true);
  // an address that names a term the filters are hiding: the filters step aside
  const onReveal = (event) => {
    const li = event.target.closest?.('.term');
    if (!li || !li.hidden) return;
    termSearch.value = '';
    letter = 'all';
    for (const b of root.querySelectorAll('button[data-letter]')) b.setAttribute('aria-pressed', String(b.dataset.letter === 'all'));
    applyTerms();
  };
  root.addEventListener('ri3:reveal', onReveal);

  return () => {
    root.removeEventListener('click', onClick);
    root.removeEventListener('ri3:reveal', onReveal);
  };
}
