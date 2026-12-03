/**
 * v1 · Publicaciones: the journal with its latest issue's articles, and the
 * whole catalogue (43 items) with category pills, search, a year sort, a
 * list or cards view and numbered pages. The state lives in the address.
 */
import { h, raw, icon, norm, link } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, docAction, more } from '../parts.js';
import { readQuery, writeQuery, paginationHTML, clampPage, bindZoom } from '../ui.js';
import { swapIn, refresh } from '../fx.js';

export const title = (ctx) => ctx.c.publications.title;
export const description = (ctx) => ctx.c.publications.lede;

const PER_PAGE = { lista: 8, tarjetas: 12 };
const CAT_TONE = { revista: 'spore', tesauro: 'pollen', libro: 'moss', memoria: 'teal', documento: 'soil', afiliado: 'forest' };

function state(c) {
  const q = readQuery();
  return {
    cat: c.publications.categories.some((k) => k.id === q.cat) ? q.cat : '',
    q: q.q || '',
    orden: ['nuevo', 'antiguo'].includes(q.orden) ? q.orden : '',
    vista: q.vista === 'tarjetas' ? 'tarjetas' : 'lista',
    p: Number(q.p) || 1,
  };
}

function filter(c, s) {
  const needle = norm(s.q.trim());
  const found = c.publications.items.filter(
    (i) => (!s.cat || i.category === s.cat) && (!needle || norm([i.title, i.subtitle, i.authors, i.publisher, i.summary, i.year, i.isbn].filter(Boolean).join(' ')).includes(needle)),
  );
  if (s.orden) {
    const dir = s.orden === 'nuevo' ? -1 : 1;
    // items without a year always go last
    found.sort((a, b) => (a.year == null) - (b.year == null) || dir * ((a.year || 0) - (b.year || 0)) || dir * String(a.date || '').localeCompare(String(b.date || '')));
  }
  return found;
}

function cover(item, ctx, catName) {
  return item.cover
    ? h`<a class="pub__cover" href="${item.cover}" data-zoom data-alt="${ctx.t('cover.of')} ${item.title}"><img src="${item.cover}" alt="${ctx.t('cover.of')} ${item.title}" loading="lazy" decoding="async" /></a>`
    : h`<span class="pub__cover pub__cover--blank pub__cover--${CAT_TONE[item.category]}" aria-hidden="true"><span class="pub__cover-k">${catName}</span><span class="pub__cover-y">${item.year || ''}</span>${icon('doc', 26)}</span>`;
}

function itemHTML(item, ctx, view) {
  const { c, t } = ctx;
  const catName = c.publications.categories.find((k) => k.id === item.category)?.name || '';
  const meta = h`<p class="meta-line"><span class="tag tag--${CAT_TONE[item.category]}">${catName}</span>${item.dateLabel || item.year ? h`<span>${item.dateLabel || item.year}</span>` : ''}${item.pages ? h`<span>${item.pages} ${c.ui.pages.toLowerCase()}</span>` : ''}</p>`;
  if (view === 'tarjetas') {
    return h`
    <li class="pubcard" id="pub-${item.id}">
      ${cover(item, ctx, catName)}
      ${meta}
      <h3 class="pubcard__title">${item.title}</h3>
      ${item.subtitle ? h`<p class="pubcard__sub">${item.subtitle}</p>` : ''}
      <p class="pubcard__act">${docAction(item, ctx)}</p>
    </li>`;
  }
  return h`
  <li class="pub" id="pub-${item.id}">
    ${cover(item, ctx, catName)}
    <div class="pub__body">
      ${meta}
      <h3 class="pub__title">${item.title}</h3>
      ${item.subtitle ? h`<p class="pub__sub">${item.subtitle}</p>` : ''}
      ${item.authors ? h`<p class="pub__authors">${item.authors}</p>` : ''}
      <p class="pub__sum">${item.summary}</p>
      ${item.isbn || item.publisher ? h`<p class="pub__small">${[item.publisher, item.isbn ? `ISBN ${item.isbn}` : null].filter(Boolean).join(' · ')}</p>` : ''}
    </div>
    <p class="pub__act">${docAction(item, ctx)}${item.category === 'afiliado' && item.id.startsWith('amassunu') ? more(href('evento'), t('event.see'), 'textlink') : ''}</p>
  </li>`;
}

function results(ctx, s) {
  const { c, t } = ctx;
  const found = filter(c, s);
  const per = PER_PAGE[s.vista];
  const pages = Math.max(1, Math.ceil(found.length / per));
  const page = clampPage(s.p, pages);
  const slice = found.slice((page - 1) * per, page * per);
  const from = found.length ? (page - 1) * per + 1 : 0;
  return {
    page,
    pages,
    line: found.length ? t('pubs.count').replace('{a}', from).replace('{b}', from + slice.length - 1).replace('{n}', found.length) : c.ui.none,
    html: found.length
      ? h`<ol class="${s.vista === 'tarjetas' ? 'pubcards' : 'pubs'}" role="list">${slice.map((i) => itemHTML(i, ctx, s.vista))}</ol>${paginationHTML({ page, pages, t })}`
      : h`<div class="empty"><p>${t('pubs.empty')}</p><p><button type="button" class="btn btn--quiet" data-clear>${t('filters.clear')}</button></p></div>`,
  };
}

export function render(ctx) {
  const { c, t } = ctx;
  const p = c.publications;
  const j = p.journal;
  const s = state(c);
  const r = results(ctx, s);
  const latest = p.items.find((i) => i.category === 'revista');
  const issues = p.items.filter((i) => i.category === 'revista').length;
  const count = (id) => p.items.filter((i) => i.category === id).length;
  const ext = c.ui.external;
  return h`
  ${pageHead(ctx, {
    num: '06',
    eyebrow: t('pubs.eyebrow'),
    title: p.title,
    lede: p.lede,
    accent: 'spore',
    index: [
      { id: 'revista', label: j.title },
      { id: 'catalogo', label: t('pubs.catalogue') },
      { id: 'glosario', label: c.ui.nav.glossary },
    ],
    motif: { n: 233, family: 13, arms: [0, 5, 8] },
  })}

  <section class="sheet sheet--raised" id="revista" data-chapter="${j.title}" data-reveal>
    <div class="split">
      <div>
        ${sectionHead({ num: '01', eyebrow: c.ui.sections.journal, title: j.title, lede: j.subtitle })}
        <dl class="facts">
          <div><dt>ISSN</dt><dd>${j.issn}</dd></div>
          <div><dt>${t('pubs.since')}</dt><dd>${j.since}</dd></div>
          <div><dt>${t('pubs.issues')}</dt><dd>${issues}</dd></div>
        </dl>
      </div>
      <div class="prose">
        <p>${j.description}</p>
        <div class="callout">
          <h3 class="callout__title">${t('pubs.how')}</h3>
          <p>${t('pubs.how.text')}</p>
          <p class="callout__act">
            ${j.howToPublish ? docAction({ file: j.howToPublish, title: t('pubs.how.doc') }, ctx) : ''}
            ${j.howToPublishUrl && !j.howToPublish ? link(j.howToPublishUrl, t('pubs.how.doc'), { externalLabel: ext }) : ''}
            ${more(`${href('contacto')}?topic=revista`, t('pubs.how.write'), 'textlink')}
          </p>
        </div>
      </div>
    </div>
    ${
      latest
        ? h`
    <article class="issue issue--toc">
      <div class="issue__side">
        <a class="issue__cover" href="${latest.cover}" data-zoom data-alt="${t('cover.of')} ${latest.title}"><img src="${latest.cover}" alt="${t('cover.of')} ${latest.title}" loading="lazy" decoding="async" /></a>
        <p class="issue__actions">${docAction(latest, ctx, { cls: 'btn' })}</p>
      </div>
      <div class="issue__body">
        <p class="meta-line"><span class="tag tag--spore">${t('home.latest')}</span><span>${latest.dateLabel}</span><span>${latest.pages} ${c.ui.pages.toLowerCase()}</span></p>
        <h3 class="issue__title">${latest.title}</h3>
        <p class="issue__sub">${latest.subtitle}</p>
        <p class="issue__eds">${latest.authors}</p>
        ${
          latest.articles.length
            ? h`
        <h4 class="minor-title">${t('pubs.articles')} (${latest.articles.length})</h4>
        <ol class="toc" role="list">
          ${latest.articles.map(
            (a) => h`
            <li class="toc__row">
              <span class="toc__pp">${a.pages ? `pp. ${a.pages}` : ''}</span>
              <span class="toc__main">${a.url ? link(a.url, a.title, { cls: 'toc__title', externalLabel: ext }) : h`<span class="toc__title">${a.title}</span>`}<span class="toc__authors">${a.authors}</span></span>
            </li>`,
          )}
        </ol>
        <p class="source">${t('pubs.articles.note')}</p>`
            : ''
        }
      </div>
    </article>`
        : ''
    }
  </section>

  <section class="sheet" id="catalogo" data-chapter="${t('pubs.catalogue')}">
    ${sectionHead({ num: '02', title: t('pubs.catalogue'), lede: t('pubs.catalogue.lede').replace('{n}', p.items.length).replace('{f}', p.items.filter((i) => i.file).length) })}
    <form class="toolbar" role="search" aria-label="${t('pubs.search.label')}" data-toolbar>
      <div class="pills" role="group" aria-label="${t('pubs.filter.cat')}">
        <button type="button" class="pill" data-cat="" aria-pressed="${String(!s.cat)}">${c.ui.all} <span class="pill__n">${p.items.length}</span></button>
        ${p.categories.map((k) => h`<button type="button" class="pill pill--${CAT_TONE[k.id]}" data-cat="${k.id}" aria-pressed="${String(s.cat === k.id)}"><span class="pill__dot" aria-hidden="true"></span>${k.name} <span class="pill__n">${count(k.id)}</span></button>`)}
      </div>
      <div class="toolbar__row">
        <label class="field field--search">
          <span class="field__label">${c.ui.search}</span>
          <span class="field__box">${icon('search', 18)}<input type="search" name="q" value="${s.q}" placeholder="${t('pubs.search.ph')}" autocomplete="off" /></span>
        </label>
        <label class="field">
          <span class="field__label">${t('pubs.sort')}</span>
          <select name="orden">
            <option value="" ${raw(!s.orden ? 'selected' : '')}>${t('pubs.sort.default')}</option>
            <option value="nuevo" ${raw(s.orden === 'nuevo' ? 'selected' : '')}>${t('pubs.sort.new')}</option>
            <option value="antiguo" ${raw(s.orden === 'antiguo' ? 'selected' : '')}>${t('pubs.sort.old')}</option>
          </select>
        </label>
        <div class="field">
          <span class="field__label" id="vista-label">${t('pubs.view')}</span>
          <div class="seg" role="group" aria-labelledby="vista-label">
            <button type="button" class="seg__btn" data-vista="lista" aria-pressed="${String(s.vista === 'lista')}">${icon('list', 17)}<span>${t('pubs.view.list')}</span></button>
            <button type="button" class="seg__btn" data-vista="tarjetas" aria-pressed="${String(s.vista === 'tarjetas')}">${icon('grid', 17)}<span>${t('pubs.view.cards')}</span></button>
          </div>
        </div>
      </div>
    </form>
    <p class="result-count" role="status" aria-live="polite" tabindex="-1" data-count-line>${r.line}</p>
    <div data-results>${r.html}</div>
    <p class="source">${t('pubs.external.note')}</p>
  </section>

  <section class="sheet sheet--wash-spore" id="glosario" data-chapter="${c.ui.nav.glossary}" data-reveal>
    <div class="split">
      ${sectionHead({ num: '03', title: t('gloss.title'), lede: c.ui.sections.glossaryLede })}
      <div class="prose">
        <p class="bignums bignums--one"><span><b>${c.glossary.length}</b> ${t('gloss.unit')}</span></p>
        <p>${more(href('glosario'), t('gloss.open'), 'btn btn--primary')}</p>
      </div>
    </div>
  </section>`;
}

export function mount(root, ctx) {
  const { c } = ctx;
  bindZoom(root, { closeLabel: c.ui.close });
  const s = state(c);
  const form = root.querySelector('[data-toolbar]');
  const out = root.querySelector('[data-results]');
  const line = root.querySelector('[data-count-line]');

  const update = ({ scroll = false } = {}) => {
    const r = results(ctx, s);
    s.p = r.page;
    out.innerHTML = String(r.html);
    line.textContent = r.line;
    for (const pill of form.querySelectorAll('[data-cat]')) pill.setAttribute('aria-pressed', String(pill.dataset.cat === s.cat));
    for (const seg of form.querySelectorAll('[data-vista]')) seg.setAttribute('aria-pressed', String(seg.dataset.vista === s.vista));
    writeQuery({ cat: s.cat, q: s.q.trim(), orden: s.orden, vista: s.vista === 'tarjetas' ? 'tarjetas' : '', p: s.p > 1 ? s.p : '' });
    // a new page of results: the reader lands on its first line ("25–48 of
    // 121", just above the list), and so does the focus
    if (scroll) {
      line.scrollIntoView({ block: 'start', behavior: 'instant' });
      line.focus({ preventScroll: true });
    }
    swapIn(out.querySelectorAll('.pub, .pubcard'));
    refresh();
  };

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('click', (event) => {
    const pill = event.target.closest('[data-cat]');
    const seg = event.target.closest('[data-vista]');
    if (pill) s.cat = pill.dataset.cat;
    else if (seg) s.vista = seg.dataset.vista;
    else return;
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
  form.elements.orden.addEventListener('change', () => {
    s.orden = form.elements.orden.value;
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
      Object.assign(s, { cat: '', q: '', p: 1 });
      form.elements.q.value = '';
      update();
      form.elements.q.focus();
    }
  });
}
