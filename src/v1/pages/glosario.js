/**
 * v1 · Glosario: the 30 terms of the Tesauro de Biomímesis, Tomo I, with an
 * A to Z index and a search. The definitions are summaries of the Tesauro's
 * articles, and the page says so: each entry carries its authors and pages.
 */
import { h, raw, icon, norm } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, docAction, more } from '../parts.js';
import { readQuery, writeQuery, slug } from '../ui.js';
import { refresh } from '../fx.js';

export const title = (ctx) => ctx.t('gloss.title');
export const description = (ctx) => ctx.c.ui.sections.glossaryLede;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function groups(c, q) {
  const needle = norm(q.trim());
  const found = c.glossary.filter((g) => !needle || norm(`${g.term} ${g.definition} ${g.authors}`).includes(needle));
  const by = new Map();
  for (const g of found) {
    if (!by.has(g.letter)) by.set(g.letter, []);
    by.get(g.letter).push(g);
  }
  return { found, by };
}

function listHTML(ctx, q) {
  const { c, t } = ctx;
  const { found, by } = groups(c, q);
  if (!found.length) return h`<div class="empty"><p>${t('gloss.empty')}</p><p><button type="button" class="btn btn--quiet" data-clear>${t('filters.clear')}</button></p></div>`;
  return h`${[...by.keys()].sort().map(
    (letter) => h`
    <section class="letter" id="letra-${letter.toLowerCase()}" aria-labelledby="h-letra-${letter.toLowerCase()}">
      <h2 class="letter__h" id="h-letra-${letter.toLowerCase()}">${letter}</h2>
      <dl class="terms">
        ${by.get(letter).map(
          (g) => h`
          <div class="term" id="${slug(g.term)}">
            <dt class="term__name">${g.term}</dt>
            <dd class="term__def">${g.definition}</dd>
            <dd class="term__src"><span>${g.authors}</span><span>${t('gloss.tesauro')}, pp. ${g.pages}</span></dd>
          </div>`,
        )}
      </dl>
    </section>`,
  )}`;
}

export function render(ctx) {
  const { c, t } = ctx;
  const q = readQuery().q || '';
  const tesauro = c.publications.items.find((i) => i.category === 'tesauro');
  const has = new Set(c.glossary.map((g) => g.letter));
  return h`
  ${pageHead(ctx, {
    num: '06',
    eyebrow: c.ui.nav.publications,
    title: t('gloss.title'),
    lede: c.ui.sections.glossaryLede,
    accent: 'spore',
    crumbs: [{ href: href('publicaciones'), label: c.publications.title }],
    motif: { n: 89, family: 5, arms: [0, 2, 3] },
    extra: h`<p class="honest">${icon('doc', 18)}<span>${t('gloss.honest')}</span></p>${tesauro ? h`<p class="page-head__actions">${docAction(tesauro, ctx)}${more(`${href('publicaciones')}?cat=tesauro#catalogo`, t('gloss.tesauro.see'), 'textlink')}</p>` : ''}`,
  })}

  <section class="sheet sheet--raised glossary">
    <div class="glossary__bar">
      <form class="toolbar" role="search" aria-label="${t('gloss.search.label')}" data-toolbar>
        <label class="field field--search">
          <span class="field__label">${t('gloss.search')}</span>
          <span class="field__box">${icon('search', 18)}<input type="search" name="q" value="${q}" placeholder="${t('gloss.search.ph')}" autocomplete="off" /></span>
        </label>
      </form>
      <nav class="az" aria-label="${t('gloss.az')}">
        <ol role="list">
          ${LETTERS.map((l) => (has.has(l) ? h`<li><a href="#letra-${l.toLowerCase()}" data-letter="${l}">${l}</a></li>` : h`<li><span aria-disabled="true" title="${t('gloss.az.none')}">${l}</span></li>`))}
        </ol>
      </nav>
    </div>
    <p class="result-count" role="status" aria-live="polite" data-count-line></p>
    <div data-results>${listHTML(ctx, q)}</div>
  </section>`;
}

export function mount(root, ctx) {
  const { c, t } = ctx;
  const form = root.querySelector('[data-toolbar]');
  const out = root.querySelector('[data-results]');
  const line = root.querySelector('[data-count-line]');
  const count = (q) => {
    const n = groups(c, q).found.length;
    line.textContent = n ? t('gloss.count').replace('{n}', n).replace('{t}', c.glossary.length) : c.ui.none;
    const letters = new Set(groups(c, q).found.map((g) => g.letter));
    for (const a of root.querySelectorAll('.az a')) a.classList.toggle('is-out', !letters.has(a.dataset.letter));
  };
  const update = () => {
    const q = form.elements.q.value;
    out.innerHTML = String(listHTML(ctx, q));
    count(q);
    writeQuery({ q: q.trim() });
    refresh();
  };
  count(form.elements.q.value);
  form.addEventListener('submit', (event) => event.preventDefault());
  let timer = 0;
  form.elements.q.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, 120);
  });
  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear]')) {
      form.elements.q.value = '';
      update();
      form.elements.q.focus();
      return;
    }
    // a letter that the search has filtered out: clear the search, then go
    const letter = event.target.closest('.az a.is-out');
    if (letter) {
      form.elements.q.value = '';
      update();
    }
  });
}
