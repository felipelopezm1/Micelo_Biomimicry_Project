/**
 * v3 · Bosque: the full panels. Long content (members, publications, the
 * glossary, an event's programme, a nucleus, a symposium, an institution)
 * opens in one <dialog>, each with its own hash address. The native dialog
 * traps the focus and closes on Escape; the opener gets the focus back.
 */
import { esc, link, mediaLink, paras, img, pic, fmtDate, fold, flatInstitutions, initials, fileKind } from './util.js';
import { REGION_TONE, NUCLEUS_TONES } from './chapters.js';
import { eventICS, downloadText } from './ics.js';

/** the hash of a featured event: "mar-cantabrico-2026" is #evento-mar-cantabrico */
export const eventHash = (id) => `evento-${String(id).replace(/-\d{4}$/, '')}`;

/**
 * Read a hash as a panel route.
 * @returns {{kind: string, id?: string, arg?: string} | null}
 */
export function parseHash(hash) {
  const h = decodeURIComponent(String(hash || '').replace(/^#/, ''));
  if (!h) return null;
  let m;
  if ((m = /^panel-(fundadores|miembros|instituciones|publicaciones|glosario)(?:\/([\w-]+))?$/.exec(h))) return { kind: m[1], arg: m[2] || '' };
  if ((m = /^(evento|nucleo|simposio|curso|actividad|institucion|publicacion)-([\w-]+)$/.exec(h))) return { kind: m[1], id: m[2] };
  return null;
}

/* ------------------------------------------------------------- small parts */

const meta = (parts) => {
  const list = parts.filter(Boolean);
  return list.length ? `<p class="meta">${list.map(esc).join(' · ')}</p>` : '';
};

function personCard(p, c, s, { bio = false } = {}) {
  const group = c.ui.memberGroups[p.group] || '';
  const face = p.image
    ? pic(p.image, `${s.zoom}: ${p.name}`, { cls: 'face face--lg', w: 120, h: 120, wrap: 'lb-pic--face' })
    : `<span class="face face--lg face--blank" aria-hidden="true">${esc(initials(p.name))}</span>`;
  return `<li class="person">
    ${face}
    <div class="person__text">
      <h3 class="person__name">${esc(p.name)}</h3>
      ${group && !bio ? `<p class="meta">${esc(group)}</p>` : ''}
      ${p.role ? `<p>${esc(p.role)}</p>` : ''}
      ${p.focus ? `<p class="person__focus">${esc(p.focus)}</p>` : ''}
      ${p.institution ? `<p class="person__inst">${esc(p.institution)}</p>` : ''}
      ${p.country ? `<p class="meta">${esc(p.country)}</p>` : ''}
      ${bio && p.bio ? `<details class="more"><summary>${esc(c.ui.readMore)}</summary><p>${esc(p.bio)}</p></details>` : ''}
    </div>
  </li>`;
}

function pubActions(it, c, s) {
  const parts = [];
  if (it.file) parts.push(link(it.file, `${c.ui.downloadPdf}`, { s, cls: 'btn btn--small' }));
  if (!it.file && it.url) parts.push(link(it.url, `${c.ui.openOriginal}`, { s, cls: 'btn btn--small btn--ghost' }));
  return parts.join('');
}

function pubRow(it, c, s) {
  const cat = c.publications.categories.find((k) => k.id === it.category);
  const cover = it.cover
    ? img(it.cover, '', { w: 96, h: 136 })
    : `<span class="pub__nocover" aria-hidden="true">${esc(fileKind(it.file || it.url) || 'DOC')}</span>`;
  return `<li class="pub">
    <a class="pub__cover js-panel" href="#publicacion-${esc(it.id)}" tabindex="-1" aria-hidden="true">${cover}</a>
    <div class="pub__body">
      ${meta([cat?.name, it.dateLabel || it.year, it.pages ? `${it.pages} ${c.ui.pages.toLowerCase()}` : ''])}
      <h3 class="pub__title"><a class="js-panel" href="#publicacion-${esc(it.id)}">${esc(it.title)}</a></h3>
      ${it.subtitle ? `<p class="pub__sub">${esc(it.subtitle)}</p>` : ''}
      ${it.authors ? `<p class="pub__authors">${esc(it.authors)}</p>` : ''}
      <p class="pub__summary">${esc(it.summary)}</p>
      <p class="pub__actions">${pubActions(it, c, s)}${
        !it.file && it.url ? `<span class="tag tag--ext">${esc(s.pubsExternal)}</span>` : it.file ? `<span class="tag">${esc(s.pubsLocalPdf)}</span>` : ''
      }</p>
    </div>
  </li>`;
}

const logoList = (title, list) =>
  list.length
    ? `<div class="logo-group"><h3>${esc(title)}</h3><ul role="list" class="logo-row">${list
        .map((o) => `<li>${img(o.logo, '', { cls: 'logo logo--onlight' })}<span>${esc(o.name)}</span></li>`)
        .join('')}</ul></div>`
    : '';

/* ----------------------------------------------------------------- routes */

/**
 * Build a panel. `nav.go(hash, {push})` lets a panel change its own address
 * (a category, a group) without being built again.
 * @returns {{title: string, kicker?: string, html: string, home: string, wire?: (root: HTMLElement) => void} | null}
 */
export function buildPanel(route, c, s, lang, nav = {}) {
  const go = (hash, opts) => nav.go?.(hash, opts);
  const ui = c.ui;

  /* ---- founders */
  if (route.kind === 'fundadores') {
    const list = c.network.founders;
    return {
      title: s.foundersTitle,
      kicker: `${list.length} · ${c.network.title}`,
      home: 'la-ceiba',
      html: `<p class="panel__lede">${esc(s.foundersLede)}</p><ul role="list" class="people people--bio">${list
        .map((p) => personCard({ ...p, group: 'founder' }, c, s, { bio: true }))
        .join('')}</ul>`,
    };
  }

  /* ---- members */
  if (route.kind === 'miembros') {
    const people = c.members.people;
    const countries = [...new Set(people.map((p) => p.country).filter(Boolean))].sort((a, b) => a.localeCompare(b, lang));
    const groupOptions = c.members.groups
      .map((g) => `<option value="${esc(g.id)}"${route.arg === g.id ? ' selected' : ''}>${esc(g.name)} (${people.filter((p) => p.group === g.id).length})</option>`)
      .join('');
    return {
      title: c.members.title,
      kicker: `${people.length} · ${s.chapters.miembros.place}`,
      home: 'miembros',
      html: `<p class="panel__lede">${esc(c.members.lede)}</p>
        <form class="toolbar" role="search" data-toolbar>
          <div class="field"><label for="m-q">${esc(ui.search)}</label><input id="m-q" type="search" name="q" placeholder="${esc(ui.searchPlaceholder)}" autocomplete="off" /></div>
          <div class="field"><label for="m-g">${esc(s.membersGroup)}</label><select id="m-g" name="g"><option value="">${esc(ui.all)} (${people.length})</option>${groupOptions}</select></div>
          <div class="field"><label for="m-c">${esc(s.membersCountry)}</label><select id="m-c" name="c"><option value="">${esc(s.membersAllCountries)}</option>${countries
            .map((k) => `<option>${esc(k)}</option>`)
            .join('')}<option value="-">${esc(s.membersNoCountry)}</option></select></div>
          <button type="reset" class="btn btn--small btn--ghost">${esc(s.membersClear)}</button>
        </form>
        <p class="result-count" role="status" aria-live="polite" data-count></p>
        <ul role="list" class="people" data-list></ul>
        <p class="cta-row"><button type="button" class="btn btn--ghost" data-more>${esc(s.membersMore)}</button></p>
        <p class="note">${esc(s.membersNote)}</p>
        <p class="cta-row"><a class="btn btn--ghost js-panel" href="#panel-instituciones">${esc(s.institutionsOpen(c.members.institutions.length))}</a></p>`,
      wire(root) {
        const form = root.querySelector('[data-toolbar]');
        const listEl = root.querySelector('[data-list]');
        const count = root.querySelector('[data-count]');
        const more = root.querySelector('[data-more]');
        const PAGE = 24;
        let shown = PAGE;
        const draw = () => {
          const q = fold(form.q.value.trim());
          const g = form.g.value;
          const k = form.c.value;
          const hits = people.filter(
            (p) =>
              (!g || p.group === g) &&
              (!k || (k === '-' ? !p.country : p.country === k)) &&
              (!q || fold([p.name, p.role, p.focus, p.institution, p.country].filter(Boolean).join(' ')).includes(q)),
          );
          listEl.innerHTML = hits.length
            ? hits
                .slice(0, shown)
                .map((p) => personCard(p, c, s))
                .join('')
            : `<li class="empty">${esc(ui.none)}</li>`;
          count.textContent = s.membersCount(Math.min(shown, hits.length), hits.length);
          more.hidden = hits.length <= shown;
        };
        const reset = () => {
          shown = PAGE;
          draw();
        };
        form.addEventListener('input', reset);
        form.addEventListener('submit', (e) => e.preventDefault());
        // the group is part of the address (#panel-miembros/honorary): kept in step with the list
        form.g.addEventListener('change', () => go(form.g.value ? `panel-miembros/${form.g.value}` : 'panel-miembros', { push: false }));
        form.addEventListener('reset', () =>
          window.setTimeout(() => {
            // "Clear" means every group, even when the panel came from a group's address
            form.g.value = '';
            go('panel-miembros', { push: false });
            reset();
          }),
        );
        more.addEventListener('click', () => {
          const before = listEl.children.length;
          shown += PAGE;
          draw();
          listEl.children[before]?.querySelector('.person__name')?.setAttribute('tabindex', '-1');
          listEl.children[before]?.querySelector('.person__name')?.focus();
        });
        draw();
      },
    };
  }

  /* ---- associated institutions */
  if (route.kind === 'instituciones') {
    const list = c.members.institutions;
    const types = c.members.institutionTypes;
    const groups = Object.keys(types)
      .map((type) => {
        const items = list.filter((i) => i.type === type);
        if (!items.length) return '';
        return `<section class="inst-group"><h3>${esc(types[type])} <span class="count">${items.length}</span></h3><ul role="list" class="inst-grid">${items
          .map(
            (i) => `<li class="inst-card">
              <span class="inst-card__logo">${img(i.logo, '', { cls: 'logo logo--onlight' })}</span>
              <strong>${esc(i.name)}</strong>
              ${meta([i.city, i.country])}
              ${i.url ? link(i.url, s.uniWebsite, { s, cls: 'textlink' }) : ''}
            </li>`,
          )
          .join('')}</ul></section>`;
      })
      .join('');
    return {
      title: s.institutionsTitle,
      kicker: `${list.length} · ${s.chapters.miembros.place}`,
      home: 'miembros',
      html: `<p class="panel__lede">${esc(c.members.join)}</p>${groups}
        <p class="cta-row"><a class="btn btn--ghost js-panel" href="#panel-miembros">${esc(s.membersOpen(c.members.people.length))}</a></p>`,
    };
  }

  /* ---- one institution of the map */
  if (route.kind === 'institucion') {
    const inst = flatInstitutions(c.universities).find((i) => i.id === route.id);
    if (!inst) return null;
    return {
      title: inst.name,
      kicker: `${inst.regionName} · ${inst.country}`,
      home: 'bajo-tierra',
      narrow: true,
      html: `<div class="inst-detail inst-detail--${REGION_TONE[inst.region] || 'moss'}">
        ${inst.logo ? `<p class="inst-card__logo inst-card__logo--big">${img(inst.logo, '', { cls: 'logo logo--onlight' })}</p>` : ''}
        <dl class="facts facts--stack">
          <div><dt>${esc(s.uniRegion)}</dt><dd>${esc(inst.regionName)}</dd></div>
          <div><dt>${esc(ui.country)}</dt><dd>${esc(inst.country)}</dd></div>
          ${inst.city ? `<div><dt>${esc(ui.place)}</dt><dd>${esc(inst.city)}</dd></div>` : ''}
          <div><dt>${esc(ui.institution)}</dt><dd>${esc(s.uniTypes[inst.type] || inst.type)}</dd></div>
          <div><dt>${esc(s.uniBasis)}</dt><dd>${esc(c.universities.basisLabels[inst.basis] || '')}</dd></div>
        </dl>
        ${inst.url ? `<p class="cta-row">${link(inst.url, s.uniWebsite, { s, cls: 'btn' })}</p>` : ''}
      </div>`,
    };
  }

  /* ---- publications */
  if (route.kind === 'publicaciones') {
    const p = c.publications;
    const chips = [{ id: '', name: ui.all }, ...p.categories]
      .map((cat) => {
        const n = cat.id ? p.items.filter((it) => it.category === cat.id).length : p.items.length;
        return `<button type="button" class="chip" data-cat="${esc(cat.id)}" aria-pressed="${String((route.arg || '') === cat.id)}">${esc(cat.name)} <span class="count">${n}</span></button>`;
      })
      .join('');
    const j = p.journal;
    return {
      title: p.title,
      kicker: `${p.items.length} · ${s.chapters.biblioteca.place}`,
      home: 'biblioteca',
      html: `<p class="panel__lede">${esc(p.lede)}</p>
        <aside class="journal-block">
          <h3>${esc(j.title)}</h3><p class="kicker">${esc(j.subtitle)}</p>
          <p>${esc(j.description)}</p>
          <p class="meta">ISSN ${esc(j.issn)} · ${esc(s.pubsSince)} ${esc(j.since)}</p>
          <p class="cta-row">${j.howToPublish ? link(j.howToPublish, s.pubsHowTo, { s, cls: 'btn btn--small btn--ghost' }) : ''}<a class="btn btn--small btn--ghost js-panel" href="#panel-glosario">${esc(
            s.glossaryOpen(c.glossary.length),
          )}</a></p>
        </aside>
        <form class="toolbar" role="search" data-toolbar>
          <div class="field field--grow"><label for="p-q">${esc(ui.search)}</label><input id="p-q" type="search" name="q" placeholder="${esc(ui.searchPlaceholder)}" autocomplete="off" /></div>
        </form>
        <div class="chiprow" role="group" aria-label="${esc(s.pubsCategory)}">${chips}</div>
        <p class="result-count" role="status" aria-live="polite" data-count></p>
        <ul role="list" class="pubs" data-list></ul>`,
      wire(root) {
        const form = root.querySelector('[data-toolbar]');
        const listEl = root.querySelector('[data-list]');
        const count = root.querySelector('[data-count]');
        let cat = route.arg || '';
        const draw = () => {
          const q = fold(form.q.value.trim());
          const hits = p.items.filter(
            (it) =>
              (!cat || it.category === cat) &&
              (!q || fold([it.title, it.subtitle, it.authors, it.publisher, it.summary, it.year, it.id].filter(Boolean).join(' ')).includes(q)),
          );
          listEl.innerHTML = hits.length ? hits.map((it) => pubRow(it, c, s)).join('') : `<li class="empty">${esc(ui.none)}</li>`;
          count.textContent = s.pubsCount(hits.length, p.items.length);
        };
        form.addEventListener('input', draw);
        form.addEventListener('submit', (e) => e.preventDefault());
        root.querySelectorAll('[data-cat]').forEach((b) =>
          b.addEventListener('click', () => {
            if (cat === b.dataset.cat) return;
            cat = b.dataset.cat;
            root.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            draw();
            // each category has its address; Back steps back through them
            go(cat ? `panel-publicaciones/${cat}` : 'panel-publicaciones');
          }),
        );
        draw();
      },
    };
  }

  /* ---- one publication */
  if (route.kind === 'publicacion') {
    const it = c.publications.items.find((x) => x.id === route.id);
    if (!it) return null;
    const cat = c.publications.categories.find((k) => k.id === it.category);
    const facts = [
      [ui.date, it.dateLabel || it.year],
      [it.category === 'revista' ? ui.editors : ui.authors, it.authors],
      [s.pubsPublisher, it.publisher],
      ['ISBN', it.isbn],
      [ui.pages, it.pages],
      it.category === 'revista' ? ['ISSN', c.publications.journal.issn] : null,
    ]
      .filter((f) => f && f[1])
      .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
      .join('');
    const articles = it.articles.length
      ? `<h3>${esc(s.pubsArticles(it.articles.length))}</h3><ol class="articles">${it.articles
          .map(
            (a) =>
              `<li>${a.url ? link(a.url, a.title, { s, cls: 'textlink' }) : `<span>${esc(a.title)}</span>`}<span class="articles__meta">${esc(
                [a.authors, a.pages ? `pp. ${a.pages}` : ''].filter(Boolean).join(' · '),
              )}</span></li>`,
          )
          .join('')}</ol>`
      : '';
    const isTesauro = it.category === 'tesauro';
    return {
      title: it.title,
      kicker: cat?.name || c.publications.title,
      home: 'biblioteca',
      html: `<div class="pub-detail">
        <div class="pub-detail__cover">${it.cover ? pic(it.cover, `${s.zoom}: ${it.title}`, { w: 300, h: 424 }) : `<span class="pub__nocover pub__nocover--big" aria-hidden="true">${esc(fileKind(it.file || it.url) || 'DOC')}</span>`}</div>
        <div class="pub-detail__body">
          ${it.subtitle ? `<p class="panel__lede">${esc(it.subtitle)}</p>` : ''}
          <p>${esc(it.summary)}</p>
          <dl class="facts facts--stack">${facts}</dl>
          <p class="cta-row">${it.file ? link(it.file, `${ui.downloadPdf}`, { s, cls: 'btn' }) : ''}${
            it.url ? link(it.url, ui.openOriginal, { s, cls: 'btn btn--ghost' }) : ''
          }${isTesauro ? `<a class="btn btn--ghost js-panel" href="#panel-glosario">${esc(s.glossaryOpen(c.glossary.length))}</a>` : ''}</p>
          ${!it.file && it.url ? `<p class="note">${esc(s.pubsExternalNote)}</p>` : ''}
        </div>
      </div>
      ${articles}
      <p class="cta-row"><a class="btn btn--ghost js-panel" href="#panel-publicaciones/${esc(it.category)}">${esc(ui.seeAll)}: ${esc(cat?.name || '')}</a></p>`,
    };
  }

  /* ---- glossary */
  if (route.kind === 'glosario') {
    const g = c.glossary;
    const letters = [...new Set(g.map((t) => t.letter))];
    return {
      title: s.glossaryTitle,
      kicker: `${g.length} · ${s.chapters.biblioteca.place}`,
      home: 'biblioteca',
      html: `<p class="panel__lede">${esc(s.glossaryNote)}</p>
        <p class="cta-row"><a class="btn btn--small btn--ghost js-panel" href="#publicacion-tesauro-tomo-1">${esc(s.glossarySource)}</a></p>
        <form class="toolbar" role="search" data-toolbar>
          <div class="field field--grow"><label for="g-q">${esc(ui.search)}</label><input id="g-q" type="search" name="q" placeholder="${esc(ui.searchPlaceholder)}" autocomplete="off" /></div>
        </form>
        <div class="chiprow" role="group" aria-label="${esc(s.glossaryLetters)}"><button type="button" class="chip" data-letter="" aria-pressed="true">${esc(ui.all)}</button>${letters
          .map((l) => `<button type="button" class="chip chip--letter" data-letter="${esc(l)}" aria-pressed="false">${esc(l)}</button>`)
          .join('')}</div>
        <p class="result-count" role="status" aria-live="polite" data-count></p>
        <dl class="glossary" data-list></dl>`,
      wire(root) {
        const form = root.querySelector('[data-toolbar]');
        const listEl = root.querySelector('[data-list]');
        const count = root.querySelector('[data-count]');
        let letter = '';
        const draw = () => {
          const q = fold(form.q.value.trim());
          const hits = g.filter((t) => (!letter || t.letter === letter) && (!q || fold(`${t.term} ${t.definition} ${t.authors}`).includes(q)));
          listEl.innerHTML = hits.length
            ? hits
                .map(
                  (t) => `<div class="term"><dt><span class="term__letter" aria-hidden="true">${esc(t.letter)}</span>${esc(t.term)}</dt>
                    <dd><p>${esc(t.definition)}</p><p class="meta">${esc(t.authors)} · ${esc(s.glossaryPagesIn)} ${esc(t.pages)}</p></dd></div>`,
                )
                .join('')
            : `<div class="empty">${esc(ui.none)}</div>`;
          count.textContent = s.glossaryCount(hits.length, g.length);
        };
        form.addEventListener('input', draw);
        form.addEventListener('submit', (e) => e.preventDefault());
        root.querySelectorAll('[data-letter]').forEach((b) =>
          b.addEventListener('click', () => {
            letter = b.dataset.letter;
            root.querySelectorAll('[data-letter]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            draw();
          }),
        );
        draw();
      },
    };
  }

  /* ---- a nucleus */
  if (route.kind === 'nucleo') {
    const index = c.nuclei.findIndex((n) => n.id === route.id);
    const n = c.nuclei[index];
    if (!n) return null;
    const pics = [n.image, ...n.images].filter(Boolean);
    return {
      title: n.name,
      kicker: `${String(index + 1).padStart(2, '0')} / ${String(c.nuclei.length).padStart(2, '0')} · ${ui.nav.nuclei}`,
      home: 'nucleos',
      html: `<div class="nucleus-detail nucleus-detail--${NUCLEUS_TONES[index]}">
        <p class="panel__lede">${esc(n.summary)}</p>
        ${paras(n.body)}
        ${pics.length ? `<div class="gallery gallery--panel">${pics.map((src, i) => pic(src, `${s.zoom}: ${n.name} (${i + 1})`)).join('')}</div>` : ''}
        ${
          n.videos.length
            ? `<h3>${esc(s.videos)}</h3><ul class="links" role="list">${n.videos.map((v) => `<li>${mediaLink(v.url, v.title, { s, cls: 'textlink' })}</li>`).join('')}</ul>`
            : ''
        }
        ${!n.body.length ? `<p class="note">${esc(s.nucleusNoBody)}</p>` : ''}
      </div>
      <nav class="pager" aria-label="${esc(ui.nav.nuclei)}">${c.nuclei
        .map((x, i) => `<a class="chip js-panel${i === index ? ' is-current' : ''}" href="#nucleo-${esc(x.id)}"${i === index ? ' aria-current="true"' : ''}>${esc(x.shortName)}</a>`)
        .join('')}</nav>`,
    };
  }

  /* ---- a symposium */
  if (route.kind === 'simposio') {
    const sy = c.events.symposia.find((x) => x.id === route.id);
    if (!sy) return null;
    return {
      title: sy.name,
      kicker: `${sy.city}, ${sy.country} · ${sy.year}`,
      home: 'encuentros',
      html: `<p class="panel__lede">${esc(sy.title)}</p>
        <dl class="facts facts--grid">
          <div><dt>${esc(ui.date)}</dt><dd>${esc(sy.dates)}</dd></div>
          <div><dt>${esc(ui.place)}</dt><dd>${esc(sy.city)}, ${esc(sy.country)}</dd></div>
          <div><dt>${esc(s.symposiumMode)}</dt><dd>${esc(sy.mode)}</dd></div>
          <div><dt>${esc(s.symposiumHost)}</dt><dd>${esc(sy.host)}</dd></div>
        </dl>
        <p>${esc(sy.summary)}</p>
        ${paras(sy.body)}
        ${sy.images.length ? `<div class="gallery gallery--panel">${sy.images.map((src, i) => pic(src, `${s.zoom}: ${sy.name} (${i + 1})`)).join('')}</div>` : ''}
        ${
          sy.links.length
            ? `<h3>${esc(s.symposiumLinks)}</h3><ul class="links" role="list">${sy.links.map((l) => `<li>${mediaLink(l.url, l.label, { s, cls: 'textlink' })}</li>`).join('')}</ul>`
            : ''
        }
        <nav class="pager" aria-label="${esc(ui.sections.symposia)}">${c.events.symposia
          .map((x) => `<a class="chip js-panel${x.id === sy.id ? ' is-current' : ''}" href="#simposio-${esc(x.id)}"${x.id === sy.id ? ' aria-current="true"' : ''}>${esc(x.edition)} · ${esc(x.city)}</a>`)
          .join('')}</nav>`,
    };
  }

  /* ---- a course or an activity */
  if (route.kind === 'curso' || route.kind === 'actividad') {
    const isCourse = route.kind === 'curso';
    const k = (isCourse ? c.events.courses : c.events.activities).find((x) => x.id === route.id);
    if (!k) return null;
    const kindName = (isCourse ? s.coursesKinds : s.activityKinds)[k.kind] || '';
    const speakers = (k.speakers || []).map((sp) =>
      typeof sp === 'string' ? `<li>${esc(sp)}</li>` : `<li><strong>${esc(sp.name)}</strong>${sp.role ? `<span>${esc(sp.role)}</span>` : ''}</li>`,
    );
    return {
      title: k.title,
      kicker: `${kindName} · ${isCourse ? ui.sections.courses : ui.sections.activities}`,
      home: 'encuentros',
      html: `${k.subtitle ? `<p class="panel__lede">${esc(k.subtitle)}</p>` : ''}
        <dl class="facts facts--grid">
          <div><dt>${esc(ui.date)}</dt><dd>${esc(k.dates)}${k.dateDoubt ? ` <span class="tag tag--pending">${esc(s.dateDoubt)}</span>` : ''}</dd></div>
          ${k.place ? `<div><dt>${esc(ui.place)}</dt><dd>${esc(k.place)}</dd></div>` : ''}
          ${k.mode ? `<div><dt>${esc(s.symposiumMode)}</dt><dd>${esc(k.mode)}</dd></div>` : ''}
        </dl>
        <div class="split">
          <div>
            <p>${esc(k.summary)}</p>
            ${paras(k.body || [])}
            ${speakers.length ? `<h3>${esc(ui.speakers)}</h3><ul class="speakers" role="list">${speakers.join('')}</ul>` : ''}
            ${
              k.links?.length
                ? `<h3>${esc(s.symposiumLinks)}</h3><ul class="links" role="list">${k.links.map((l) => `<li>${mediaLink(l.url, l.label, { s, cls: 'textlink' })}</li>`).join('')}</ul>`
                : ''
            }
          </div>
          ${k.image ? `<figure class="poster">${pic(k.image, `${s.zoom}: ${k.title}`)}</figure>` : ''}
        </div>`,
    };
  }

  /* ---- the featured event, remade from its poster */
  if (route.kind === 'evento') {
    const f = c.events.featured.find((x) => eventHash(x.id) === `evento-${route.id}`);
    if (!f) return null;
    const past = new Date(`${f.date}T${f.end}:00Z`).getTime() < Date.now();
    const d = new Date(`${f.date}T12:00:00Z`);
    const locale = lang === 'en' ? 'en-GB' : 'es-ES';
    const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(d);
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(d);
    const rows = f.programme
      .map((p) => {
        const who = p.speakers
          .map((sp) => `<li><strong>${esc(sp.name)}</strong>${sp.role ? `<span>${esc(sp.role)}</span>` : ''}</li>`)
          .join('');
        const light = p.kind === 'break';
        return `<tr class="prog prog--${esc(p.kind)}">
          <th scope="row" class="prog__time"><time datetime="${esc(f.date)}T${esc(p.start)}">${esc(p.start)}</time><span aria-hidden="true">–</span><time datetime="${esc(f.date)}T${esc(p.end)}">${esc(p.end)}</time></th>
          <td class="prog__what">
            <span class="prog__kind">${esc(ui.eventKinds[p.kind] || p.kind)}</span>
            ${light ? `<span class="prog__title">${esc(p.title)}</span>` : `<strong class="prog__title">${esc(p.title)}</strong>`}
            ${p.titleEu ? `<span class="prog__eu" lang="eu">${esc(p.titleEu)}</span>` : ''}
          </td>
          <td class="prog__who">${who ? `<ul role="list">${who}</ul>` : ''}</td>
        </tr>`;
      })
      .join('');
    const seen = new Map();
    for (const p of f.programme) for (const sp of p.speakers) if (!seen.has(sp.name) || /^Modera/i.test(seen.get(sp.name))) seen.set(sp.name, sp.role);
    const speakers = [...seen]
      .map(([name, role]) => `<li><strong>${esc(name)}</strong>${role ? `<span>${esc(role)}</span>` : ''}</li>`)
      .join('');
    const days = f.relatedDays
      .map(
        (r) =>
          `<li><span class="meta">${esc(fmtDate(r.date, lang))} · ${esc(ui.eventKinds[r.kind] || r.kind)}</span><strong>${esc(r.title)}</strong><span lang="eu" class="prog__eu">${esc(r.titleEu)}</span></li>`,
      )
      .join('');
    const streams = f.stream.map((x) => `<li>${mediaLink(x.url, `${ui.watchLive}: ${x.label}`, { s, cls: 'btn btn--ghost btn--small' })}</li>`).join('');
    return {
      title: f.title,
      kicker: `${s.eventsFeatured} · ${f.dateLabel}`,
      home: 'encuentros',
      cls: 'panel--event',
      html: `<div class="event">
        <div class="event__head">
          <div class="dateplate dateplate--big"><span class="dateplate__day">${d.getUTCDate()}</span><span class="dateplate__month">${esc(month)}</span><span class="dateplate__year">${esc(weekday)} · ${d.getUTCFullYear()}</span></div>
          <div class="event__intro">
            <p class="event__eu"><span class="visually-hidden">${esc(s.eventBasque)}: </span><span lang="eu">${esc(f.titleEu)}</span></p>
            <p class="panel__lede">${esc(f.subtitle)}</p>
            <p>${esc(f.summary)}</p>
          </div>
        </div>
        <dl class="facts facts--grid event__facts">
          <div><dt>${esc(s.eventWhen)}</dt><dd>${esc(f.dateLabel)}, ${esc(f.start)}–${esc(f.end)} (${esc(s.eventTimezone)})</dd></div>
          <div><dt>${esc(s.eventWhere)}</dt><dd>${esc(f.place.venue)}. ${esc(f.place.city)}, ${esc(f.place.country)}</dd></div>
          <div><dt>${esc(s.eventFormat)}</dt><dd>${esc(f.format)}</dd></div>
          <div><dt>${esc(s.eventLanguages)}</dt><dd>${esc(f.languages.map((l) => s.eventLangNames[l] || l).join(', '))}</dd></div>
        </dl>
        <div class="event__actions">
          <button type="button" class="btn" data-ics>${esc(s.eventCalendar)}</button>
          ${link(f.file, s.eventPdf, { s, cls: 'btn btn--ghost' })}
          ${mediaLink(f.poster, s.eventPoster, { s, cls: 'btn btn--ghost' })}
          <span class="visually-hidden" role="status" aria-live="polite" data-ics-status></span>
        </div>

        <section class="event__section" aria-labelledby="ev-days">
          <h3 id="ev-days">${esc(s.eventRelated)}</h3>
          <ul role="list" class="days">${days}</ul>
        </section>

        <section class="event__section" aria-labelledby="ev-prog">
          <h3 id="ev-prog">${esc(s.eventProgramme)}</h3>
          <p class="note">${esc(s.eventProgrammeNote)}</p>
          <div class="table-wrap">
          <table class="programme">
            <caption class="visually-hidden">${esc(s.eventProgramme)}: ${esc(f.title)}</caption>
            <thead><tr><th scope="col">${esc(s.eventTime)}</th><th scope="col">${esc(s.eventSession)}</th><th scope="col">${esc(s.eventWho)}</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          </div>
        </section>

        <section class="event__section" aria-labelledby="ev-speakers">
          <h3 id="ev-speakers">${esc(s.eventSpeakers)}</h3>
          <ul role="list" class="speakers speakers--grid">${speakers}</ul>
        </section>

        <section class="event__section" aria-labelledby="ev-stream">
          <h3 id="ev-stream">${esc(s.eventStream)}</h3>
          ${past ? `<p class="note">${esc(s.eventPast)}</p>` : ''}
          <ul role="list" class="streams">${streams}</ul>
        </section>

        <section class="event__section event__logos" aria-label="${esc(ui.organisers)}">
          ${logoList(ui.organisers, f.organisers)}
          ${logoList(ui.collaborators, f.collaborators)}
          ${logoList(ui.supporters, f.supporters)}
        </section>

        <section class="event__section" aria-labelledby="ev-poster">
          <h3 id="ev-poster">${esc(s.eventOriginal)}</h3>
          <details class="more"><summary>${esc(ui.open)}</summary><figure class="poster poster--full">${pic(f.poster, `${s.zoom}: ${s.eventPosterAlt}`)}</figure></details>
        </section>
      </div>`,
      wire(root) {
        root.querySelector('[data-ics]')?.addEventListener('click', () => {
          const url = `${window.location.origin}${window.location.pathname}#${eventHash(f.id)}`;
          downloadText(`${f.id}.ics`, eventICS(f, { url, programmeLabel: s.eventProgramme }));
          const status = root.querySelector('[data-ics-status]');
          if (status) status.textContent = s.eventCalendarDone;
        });
      },
    };
  }

  return null;
}
