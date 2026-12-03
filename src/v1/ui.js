/**
 * v1 · small interface pieces with behaviour: pagination, the state kept in
 * the address, the side panel (a native <dialog>), tabs, glossary popovers
 * and the chapter rail.
 */
import { h, raw, icon, norm, esc, pad2 } from './lib/html.js';

/* ------------------------------------------------------------ address state */

export function readQuery() {
  return Object.fromEntries(new URLSearchParams(window.location.search));
}

/** Write filter state into the address without adding history entries. Empty values are dropped. */
export function writeQuery(state) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(state)) {
    if (value == null || value === '' || value === false) url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  window.history.replaceState(window.history.state, '', url);
}

/* --------------------------------------------------------------- pagination */

/** Numbered pages with previous and next, as real buttons (the step buttons keep their name in aria-label: on a phone only their arrow shows). */
export function paginationHTML({ page, pages, t }) {
  if (pages <= 1) return '';
  const nums = [];
  for (let i = 1; i <= pages; i += 1) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1 || pages <= 7) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return h`
  <nav class="pager" aria-label="${t('pager.label')}">
    <button type="button" class="pager__btn pager__btn--step" data-page="${page - 1}" aria-label="${t('pager.prev')}" ${raw(page <= 1 ? 'disabled' : '')}>${icon('arrow', 16)}<span>${t('pager.prev')}</span></button>
    <ul class="pager__list" role="list">
      ${nums.map((n) =>
        n === '…'
          ? h`<li class="pager__gap" aria-hidden="true">…</li>`
          : h`<li><button type="button" class="pager__btn" data-page="${n}" ${raw(n === page ? 'aria-current="page"' : '')}><span class="visually-hidden">${t('pager.page')} </span>${n}</button></li>`,
      )}
    </ul>
    <button type="button" class="pager__btn pager__btn--step pager__btn--next" data-page="${page + 1}" aria-label="${t('pager.next')}" ${raw(page >= pages ? 'disabled' : '')}><span>${t('pager.next')}</span>${icon('arrow', 16)}</button>
  </nav>`;
}

export const clampPage = (page, pages) => Math.min(Math.max(1, Number(page) || 1), Math.max(1, pages));

/* -------------------------------------------------------------------- panel */

let dialog = null;

/**
 * Open the side panel with some content. It is a modal <dialog>: the browser
 * traps the focus, closes it with Escape and gives the focus back.
 */
export function openPanel(content, { label = '', closeLabel = 'Cerrar', wide = false } = {}) {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'panel';
    document.body.append(dialog);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.closest('[data-panel-close]')) dialog.close();
    });
  }
  dialog.classList.toggle('panel--wide', wide);
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = String(h`
    <div class="panel__inner">
      <button type="button" class="panel__close" data-panel-close>${icon('close', 20)}<span class="visually-hidden">${closeLabel}</span></button>
      ${content}
    </div>`);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  return dialog;
}

/** Thumbnails that open large in the panel: <a data-zoom href="big.jpg"><img alt=...></a> */
export function bindZoom(root, { closeLabel }) {
  root.addEventListener('click', (event) => {
    const a = event.target.closest('a[data-zoom]');
    if (!a || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const img = a.querySelector('img');
    const alt = a.dataset.alt || img?.alt || '';
    openPanel(h`<figure class="zoom"><img src="${a.getAttribute('href')}" alt="${alt}" />${a.dataset.caption ? h`<figcaption>${a.dataset.caption}</figcaption>` : ''}</figure>`, { label: alt, closeLabel, wide: true });
  });
}

/* --------------------------------------------------------------------- tabs */

/**
 * Tabs by the ARIA practice: arrow keys move, Home and End jump, one panel
 * shows. Markup: [role=tablist] > [role=tab][aria-controls], and panels
 * [role=tabpanel][id].
 */
export function bindTabs(root, { onChange } = {}) {
  const list = root.querySelector('[role="tablist"]');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const select = (tab, focus = false) => {
    for (const other of tabs) {
      const on = other === tab;
      other.setAttribute('aria-selected', String(on));
      other.tabIndex = on ? 0 : -1;
      const panel = root.querySelector(`#${CSS.escape(other.getAttribute('aria-controls'))}`);
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
    root.style.setProperty('--tab-progress', tabs.length > 1 ? tabs.indexOf(tab) / (tabs.length - 1) : 0);
    onChange?.(tab, tabs.indexOf(tab));
  };
  list.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab);
  });
  list.addEventListener('keydown', (event) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    let next = null;
    if (move) next = tabs[(i + move + tabs.length) % tabs.length];
    if (event.key === 'Home') next = tabs[0];
    if (event.key === 'End') next = tabs[tabs.length - 1];
    if (next) {
      event.preventDefault();
      select(next, true);
    }
  });
  for (const step of root.querySelectorAll('[data-tab-step]')) {
    step.addEventListener('click', () => {
      const i = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
      const next = tabs[i + Number(step.dataset.tabStep)];
      if (next) select(next);
    });
  }
  select(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || tabs[0]);
  return { select: (index) => tabs[index] && select(tabs[index]) };
}

/* ----------------------------------------------------------------- glossary */

/**
 * Mark glossary terms inside a paragraph of plain text. Returns HTML: the
 * text escaped, with the first use of each short term turned into a button
 * that opens its definition. `seen` is shared across the paragraphs of a page
 * so a term is marked once.
 */
export function glossify(text, glossary, seen = new Set()) {
  const plain = String(text ?? '');
  if (!glossary?.length) return raw(esc(plain));
  // fold letter by letter and remember where each folded letter came from: an
  // accented letter may fold to one letter or to two code units less, so the
  // positions found in the folded text are mapped back to the original
  let folded = '';
  const origin = [];
  for (let i = 0; i < plain.length; i += 1) {
    const f = norm(plain[i]);
    for (let k = 0; k < f.length; k += 1) origin.push(i);
    folded += f;
  }
  const hits = [];
  glossary.forEach((entry, index) => {
    const term = entry.term;
    if (seen.has(index) || term.split(/\s+/).length > 3 || term.length < 6) return;
    const needle = norm(term);
    let from = 0;
    while (from < folded.length) {
      const at = folded.indexOf(needle, from);
      if (at < 0) break;
      const before = folded[at - 1];
      const after = folded[at + needle.length];
      const edge = (ch) => !ch || !/[a-z0-9]/.test(ch);
      if (edge(before) && edge(after) && !hits.some((hit) => at < hit.end && at + needle.length > hit.at)) {
        hits.push({ at, end: at + needle.length, index });
        seen.add(index);
        break;
      }
      from = at + needle.length;
    }
  });
  if (!hits.length) return raw(esc(plain));
  hits.sort((a, b) => a.at - b.at);
  let out = '';
  let cursor = 0;
  for (const hit of hits) {
    const start = origin[hit.at];
    const end = hit.end < origin.length ? origin[hit.end] : plain.length;
    out += esc(plain.slice(cursor, start));
    out += `<button type="button" class="gloss" data-gloss="${hit.index}" aria-haspopup="dialog">${esc(plain.slice(start, end))}</button>`;
    cursor = end;
  }
  return raw(out + esc(plain.slice(cursor)));
}

/** One shared popover for every marked term in `root` (the Popover API, with a plain panel as fallback). */
export function bindGlossary(root, { glossary, t, glossaryHref }) {
  if (!root.querySelector('.gloss')) return;
  let pop = document.getElementById('gloss-pop');
  if (!pop) {
    pop = document.createElement('div');
    pop.id = 'gloss-pop';
    pop.className = 'gloss-pop';
    pop.setAttribute('popover', 'auto');
    pop.setAttribute('role', 'dialog');
    document.body.append(pop);
  }
  root.addEventListener('click', (event) => {
    const button = event.target.closest('.gloss');
    if (!button) return;
    const entry = glossary[Number(button.dataset.gloss)];
    if (!entry) return;
    const content = h`
      <p class="gloss-pop__kicker">${t('gloss.kicker')}</p>
      <p class="gloss-pop__term">${entry.term}</p>
      <p class="gloss-pop__def">${entry.definition}</p>
      <p class="gloss-pop__src">${t('gloss.source')}: ${entry.authors} (pp. ${entry.pages})</p>
      <p><a href="${glossaryHref}#${slug(entry.term)}">${t('gloss.see')}${icon('arrow', 14)}</a></p>`;
    if (typeof pop.showPopover !== 'function') {
      openPanel(content, { label: entry.term, closeLabel: t('close') });
      return;
    }
    pop.setAttribute('aria-label', entry.term);
    pop.innerHTML = String(content);
    pop.showPopover();
    const box = button.getBoundingClientRect();
    const width = Math.min(380, window.innerWidth - 24);
    pop.style.width = `${width}px`;
    pop.style.left = `${Math.max(12, Math.min(window.innerWidth - width - 12, box.left))}px`;
    const below = box.bottom + 10 + pop.offsetHeight < window.innerHeight || box.top < pop.offsetHeight + 20;
    pop.style.top = `${below ? box.bottom + 10 : box.top - pop.offsetHeight - 10}px`;
  });
  window.addEventListener('scroll', () => pop.matches(':popover-open') && pop.hidePopover(), { passive: true });
}

export const slug = (text) =>
  norm(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/* --------------------------------------------------------------------- rail */

/**
 * The chapter rail: a fixed list of the page's chapters at the right edge
 * with a "03 / 07" counter. Built from every [data-chapter] with an id.
 * Ordinary links, so it works by keyboard (each carries its name in
 * aria-label: the visible label only appears on hover and on focus); hidden on narrow screens, where
 * the index in the page head does the same job.
 */
export function initRail(root, { label }) {
  document.querySelector('.rail')?.remove();
  const chapters = [...root.querySelectorAll('[data-chapter][id]')];
  if (chapters.length < 3) return () => {};
  const nav = document.createElement('nav');
  nav.className = 'rail';
  nav.setAttribute('aria-label', label);
  nav.innerHTML = String(h`
    <p class="rail__count" aria-hidden="true"><span data-rail-now>01</span> / ${pad2(chapters.length)}</p>
    <ol class="rail__list" role="list">
      ${chapters.map((el, i) => h`<li><a class="rail__link" href="#${el.id}" aria-label="${pad2(i + 1)} ${el.dataset.chapter}"><span class="rail__dot" aria-hidden="true"></span><span class="rail__label"><span class="rail__num">${pad2(i + 1)}</span> ${el.dataset.chapter}</span></a></li>`)}
    </ol>`);
  document.body.append(nav);
  const links = [...nav.querySelectorAll('.rail__link')];
  const now = nav.querySelector('[data-rail-now]');
  let current = -1;
  const mark = () => {
    const line = window.innerHeight * 0.38;
    let index = 0;
    chapters.forEach((el, i) => {
      if (el.getBoundingClientRect().top <= line) index = i;
    });
    if (index === current) return;
    current = index;
    links.forEach((a, i) => (i === index ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    now.textContent = pad2(index + 1);
  };
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      mark();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  mark();
  return () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    nav.remove();
  };
}
