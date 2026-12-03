/**
 * RI³ v2 · panels: the long things that open over the story, each with its own
 * address. One native <dialog> (it traps focus, closes on Escape and hands
 * focus back to what opened it) shows one of five kinds of content:
 *
 *   #evento-mar-cantabrico      the featured event, remade as a page
 *   #persona-<id>               a member or founder
 *   #nucleo-<id>                a nucleus
 *   #simposio-<id>              a symposium
 *   #publicacion-<id>           a publication (and the articles of issue 13)
 */
import { esc, icon, img, link, zoom, paras, niceDate } from './util.js';
import { dateParts } from './chapters/eventos.js';
import { fruitGlyph } from './chapters/nucleos.js';
import { zonedInstant, downloadICS } from './ics.js';

export const EVENT_ROUTE = 'evento-mar-cantabrico';

/** Which chapter a panel belongs to (to rest there when a panel's address is opened directly). */
export function ownerOf(route, c) {
  if (route === EVENT_ROUTE) return 'eventos';
  const [kind] = route.split('-');
  const id = route.slice(kind.length + 1);
  if (kind === 'persona') {
    const p = c.members.people.find((x) => x.id === id);
    return p ? (p.group === 'founder' ? 'red' : 'miembros') : null;
  }
  if (kind === 'nucleo') return c.nuclei.some((n) => n.id === id) ? 'nucleos' : null;
  if (kind === 'simposio') return c.events.symposia.some((s) => s.id === id) ? 'eventos' : null;
  if (kind === 'publicacion') return c.publications.items.some((p) => p.id === id) ? 'publicaciones' : null;
  return null;
}

/* ------------------------------------------------------------------ person */
function personPanel(id, ctx) {
  const { c, t, ui } = ctx;
  const p = c.members.people.find((x) => x.id === id);
  if (!p) return null;
  const founder = c.network.founders.find((f) => f.id === id);
  const bio = founder?.bio;
  const facts = [
    [t.group, ui.memberGroups[p.group] || p.group],
    [t.role, p.role],
    [t.focus, p.focus],
    [ui.institution, p.institution],
    [ui.country, p.country],
  ].filter(([, v]) => v);
  return {
    variant: 'drawer',
    accent: p.group === 'founder' ? 'pollen' : p.group === 'honorary' ? 'spore' : 'moss',
    html: `
    <article class="pp">
      <div class="pp__img">${zoom(p.image, img(p.image, '', { eager: true }), { label: `${t.viewImage}: ${p.name}`, className: 'zoom--fill' })}</div>
      <p class="mono-label">${esc(ui.memberGroups[p.group] || p.group)}</p>
      <h2 class="panel__title" id="panel-title" tabindex="-1">${esc(p.name)}</h2>
      <dl class="facts facts--stack">${facts.slice(1).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${bio ? `<h3 class="mono-label">${esc(t.bio)}</h3><p class="pp__bio">${esc(bio)}</p>` : ''}
      ${!bio && facts.length <= 1 ? `<p class="fine">${esc(t.noMoreData)}</p>` : ''}
    </article>`,
  };
}

/* ----------------------------------------------------------------- nucleus */
function nucleusPanel(id, ctx) {
  const { c, t } = ctx;
  const index = c.nuclei.findIndex((n) => n.id === id);
  if (index < 0) return null;
  const n = c.nuclei[index];
  const pictures = [...new Set([n.image, ...(n.images || [])].filter(Boolean))];
  return {
    variant: 'sheet',
    accent: ['pollen', 'moss', 'teal', 'spore'][index % 4],
    html: `
    <article class="np">
      <header class="np__head">
        <span class="np__glyph" aria-hidden="true">${fruitGlyph(n.id, index)}</span>
        <div>
          <p class="mono-label">${esc(t.nucleus)} ${index + 1} · ${esc(n.shortName)}</p>
          <h2 class="panel__title" id="panel-title" tabindex="-1">${esc(n.name)}</h2>
        </div>
      </header>
      <p class="panel__lede">${esc(n.summary)}</p>
      ${n.body.length ? paras(n.body) : `<p class="fine">${esc(t.nucleusOnlySummary)}</p>`}
      ${
        pictures.length
          ? `<h3 class="mono-label">${esc(t.images)}</h3>
             <div class="gallery">${pictures.map((src) => zoom(src, img(src, ''), { label: `${t.viewImage}: ${n.name}`, group: `nucleo-${n.id}`, className: 'thumb' })).join('')}</div>`
          : ''
      }
      ${
        n.videos.length
          ? `<h3 class="mono-label">${esc(t.videos)}</h3>
             <ul class="linklist" role="list">${n.videos.map((v) => `<li>${link(v.url, `${icon('play2', 16)} ${esc(v.title)}`, { t, raw: true })}</li>`).join('')}</ul>`
          : ''
      }
    </article>`,
  };
}

/* --------------------------------------------------------------- symposium */
function symposiumPanel(id, ctx) {
  const { c, t, ui } = ctx;
  const s = c.events.symposia.find((x) => x.id === id);
  if (!s) return null;
  return {
    variant: 'sheet',
    accent: 'spore',
    html: `
    <article class="sp">
      <p class="mono-label">${esc(s.edition)} · ${esc(s.city)}, ${esc(s.country)} · <time datetime="${esc(s.dateStart)}">${esc(s.dates)}</time></p>
      <h2 class="panel__title" id="panel-title" tabindex="-1">${esc(s.name)}</h2>
      <p class="panel__lede">«${esc(s.title)}»</p>
      <dl class="facts">
        <div><dt>${esc(t.host)}</dt><dd>${esc(s.host)}</dd></div>
        <div><dt>${esc(ui.place)}</dt><dd>${esc(s.city)}, ${esc(s.country)}</dd></div>
        <div><dt>${esc(ui.date)}</dt><dd>${esc(s.dates)}</dd></div>
        <div><dt>${esc(t.mode)}</dt><dd>${esc(s.mode)}</dd></div>
      </dl>
      <p>${esc(s.summary)}</p>
      ${paras(s.body)}
      ${s.links.length ? `<h3 class="mono-label">${esc(t.links)}</h3><ul class="linklist" role="list">${s.links.map((l) => `<li>${link(l.url, l.label, { t })}</li>`).join('')}</ul>` : ''}
      ${
        s.images.length
          ? `<h3 class="mono-label">${esc(t.images)}</h3>
             <div class="gallery">${s.images.map((src) => zoom(src, img(src, ''), { label: `${t.viewImage}: ${s.name}`, group: `simposio-${s.id}`, className: 'thumb' })).join('')}</div>`
          : ''
      }
    </article>`,
  };
}

/* ------------------------------------------------------------- publication */
function publicationPanel(id, ctx) {
  const { c, t, ui } = ctx;
  const p = c.publications.items.find((x) => x.id === id);
  if (!p) return null;
  const cat = c.publications.categories.find((k) => k.id === p.category)?.name || p.category;
  const facts = [
    [ui.date, p.dateLabel || p.year],
    [p.category === 'revista' ? ui.editors : ui.authors, p.authors],
    [t.publisher, p.publisher],
    [t.isbn, p.isbn],
    [ui.pages, p.pages ? t.pagesCount(p.pages) : null],
    [t.issn, p.category === 'revista' ? c.publications.journal.issn : null],
  ].filter(([, v]) => v);
  const actions = [
    p.file ? link(p.file, `${icon('pdf', 16)} ${esc(t.readPdf)}`, { t, raw: true, className: 'btn btn--primary' }) : '',
    p.url ? link(p.url, ui.openOriginal, { t, className: 'btn' }) : '',
  ].join('');
  const isEventDoc = p.id === 'amassunu-jornada-mar-cantabrico';
  return {
    variant: 'sheet',
    accent: 'teal',
    html: `
    <article class="bp">
      <div class="bp__top">
        ${p.cover ? `<div class="bp__cover">${zoom(p.cover, img(p.cover, '', { eager: true }), { label: `${t.viewImage}: ${p.title}`, className: 'zoom--fill' })}</div>` : ''}
        <div>
          <p class="mono-label">${esc(cat)}${p.number ? ` · ${esc(t.issue)} ${esc(p.number)}` : ''}</p>
          <h2 class="panel__title" id="panel-title" tabindex="-1">${esc(p.title)}</h2>
          ${p.subtitle ? `<p class="panel__lede">${esc(p.subtitle)}</p>` : ''}
          <dl class="facts facts--stack">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          <p class="bp__actions">${actions}</p>
          ${!p.file && p.url ? `<p class="fine">${esc(t.externalWarn)}.</p>` : ''}
        </div>
      </div>
      <p>${esc(p.summary)}</p>
      ${isEventDoc ? `<p><a class="arrowlink" href="#${EVENT_ROUTE}" data-open="${EVENT_ROUTE}">${esc(t.featuredOpen)} ${icon('arrow', 16)}</a></p>` : ''}
      ${
        p.articles.length
          ? `<h3 class="mono-label">${esc(t.articlesOf(p.articles.length))}</h3>
             <ol class="articles">${p.articles
               .map(
                 (a) => `<li>
                   <span class="articles__title">${a.url ? link(a.url, a.title, { t }) : esc(a.title)}</span>
                   <span class="fine">${esc(a.authors)} · pp. ${esc(a.pages)}</span>
                 </li>`,
               )
               .join('')}</ol>`
          : ''
      }
    </article>`,
  };
}

/* ------------------------------------------------------- the featured event */
function logoRow(title, list) {
  if (!list.length) return '';
  return `
  <div class="evp__credits">
    <h4 class="mono-label">${esc(title)}</h4>
    <ul class="credits" role="list" data-lightbox="off">${list.map((o) => `<li class="credit"><span class="credit__img">${img(o.logo, '')}</span><span class="credit__name">${esc(o.name)}</span></li>`).join('')}</ul>
  </div>`;
}

function eventPanel(ctx) {
  const { c, t, ui, lang } = ctx;
  const e = c.events.featured[0];
  if (!e) return null;
  const d = dateParts(e.date, lang);
  const past = e.date < new Date().toISOString().slice(0, 10);

  // the visitor's own clock, when it is not Madrid's
  let local = '';
  try {
    const start = zonedInstant(e.date, e.start, e.timezone);
    const end = zonedInstant(e.date, e.end, e.timezone);
    const fmt = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'es-ES', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
    const here = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
    const there = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: e.timezone });
    if (here.format(start) !== there.format(start)) local = `${fmt.format(start)} – ${fmt.format(end)}`;
  } catch {
    /* no Intl time zones: Madrid time alone */
  }

  const rows = e.programme
    .map((item) => {
      const kind = ui.eventKinds[item.kind] || item.kind;
      const who = item.speakers.map((s) => `<li><b>${esc(s.name)}</b>${s.role ? `<span>${esc(s.role)}</span>` : ''}</li>`).join('');
      return `
      <tr class="tt__row tt__row--${esc(item.kind)}">
        <th scope="row" class="tt__time"><time datetime="${esc(e.date)}T${esc(item.start)}">${esc(item.start)}</time><span aria-hidden="true"> – </span><span class="visually-hidden"> a </span><time datetime="${esc(e.date)}T${esc(item.end)}">${esc(item.end)}</time></th>
        <td class="tt__what">
          <span class="tt__kind">${esc(kind)}</span>
          <span class="tt__title">${esc(item.title)}</span>
          <span class="tt__eu" lang="eu">${esc(item.titleEu)}</span>
        </td>
        <td class="tt__who">${who ? `<ul role="list">${who}</ul>` : ''}</td>
      </tr>`;
    })
    .join('');

  // everyone who speaks, once, with what they do in the day
  const people = new Map();
  for (const item of e.programme) {
    for (const s of item.speakers) {
      if (!people.has(s.name)) people.set(s.name, { name: s.name, roles: [], sessions: [] });
      const person = people.get(s.name);
      if (s.role && !/^modera$/i.test(s.role) && !person.roles.includes(s.role)) person.roles.push(s.role);
      person.sessions.push(`${item.start} · ${item.title}`);
    }
  }
  const speakers = [...people.values()]
    .map(
      (p) => `<li class="spk">
        <span class="spk__name">${esc(p.name)}</span>
        ${p.roles.length ? `<span class="spk__role">${esc(p.roles.join(' · '))}</span>` : ''}
        <span class="fine">${esc(p.sessions.join(' / '))}</span>
      </li>`,
    )
    .join('');

  const days = e.relatedDays
    .map((day) => {
      const dp = dateParts(day.date, lang);
      return `<li class="day ${day.date === e.date ? 'is-main' : ''}">
        <span class="day__date">${esc(dp.weekday)} ${esc(dp.day)} ${esc(dp.month)}</span>
        <span class="day__kind">${esc(ui.eventKinds[day.kind] || day.kind)}</span>
        <span class="day__title">${esc(day.title)}</span>
        <span class="tt__eu" lang="eu">${esc(day.titleEu)}</span>
      </li>`;
    })
    .join('');

  const doc = c.publications.items.find((p) => p.id === 'amassunu-jornada-mar-cantabrico');

  return {
    variant: 'full',
    accent: 'teal',
    html: `
    <article class="evp">
      <header class="evp__head">
        <div class="evp__plate">
          <span class="dateplate dateplate--big">
            <span class="dateplate__day">${esc(d.day)}</span>
            <span class="dateplate__month">${esc(d.month)}</span>
            <span class="dateplate__year">${esc(d.year)}</span>
          </span>
          <span class="badge ${past ? 'badge--past' : 'badge--live'}">${esc(past ? t.eventOver : t.eventUpcoming)}</span>
        </div>
        <div class="evp__title">
          <p class="mono-label">${esc(ui.sections.featured)} · ${esc(e.format)}</p>
          <h2 class="panel__title" id="panel-title" tabindex="-1">${esc(e.title)}</h2>
          <p class="evp__eu" lang="eu">${esc(e.titleEu)}</p>
          <p class="panel__lede">${esc(e.subtitle)}</p>
        </div>
      </header>

      <dl class="evp__facts">
        <div><dt>${icon('cal', 16)} ${esc(t.when)}</dt><dd><time datetime="${esc(e.date)}T${esc(e.start)}">${esc(e.dateLabel)}</time><br />${esc(e.start)} – ${esc(e.end)} <span class="fine">(${esc(t.timezoneNote)})</span>${local ? `<br /><span class="fine">${esc(t.yourTime)}: ${esc(local)}</span>` : ''}</dd></div>
        <div><dt>${icon('pin', 16)} ${esc(t.where)}</dt><dd>${esc(e.place.venue)}<br />${esc(e.place.city)}, ${esc(e.place.country)}</dd></div>
        <div><dt>${esc(t.languagesLabel)}</dt><dd>${esc(e.languages.map((l) => t.langNames[l] || l).join(' · '))}</dd></div>
        <div><dt>${esc(ui.organisers)}</dt><dd>${esc(e.organisers.map((o) => o.name).join(' · '))}</dd></div>
      </dl>

      <div class="evp__actions">
        <button type="button" class="btn btn--primary" data-ics>${icon('cal', 16)} ${esc(t.addToCalendar)}</button>
        ${link(e.file, `${icon('pdf', 16)} ${esc(t.downloadProgramme)}`, { t, raw: true, className: 'btn' })}
        ${link(e.poster, `${icon('doc', 16)} ${esc(t.downloadPoster)}`, { t, raw: true, className: 'btn', attrs: 'download' })}
        <span class="evp__status" role="status" data-ics-status></span>
      </div>

      <section class="evp__sec">
        <p class="evp__summary">${esc(e.summary)}</p>
        <ul class="days" role="list" aria-label="${esc(t.relatedDays)}">${days}</ul>
      </section>

      <section class="evp__sec" aria-labelledby="evp-programa">
        <h3 class="evp__h" id="evp-programa">${esc(t.timetable)}</h3>
        <p class="fine">${esc(t.remade)}</p>
        <div class="tt__wrap" tabindex="0" role="region" aria-label="${esc(t.timetableCaption)}">
          <table class="tt">
            <caption class="visually-hidden">${esc(t.timetableCaption)}</caption>
            <thead><tr><th scope="col">${esc(t.colTime)}</th><th scope="col">${esc(t.colSession)}</th><th scope="col">${esc(t.colWho)}</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>

      <section class="evp__sec" aria-labelledby="evp-ponentes">
        <h3 class="evp__h" id="evp-ponentes">${esc(t.speakersTitle)} <span class="country__n">${people.size}</span></h3>
        <ul class="spks" role="list">${speakers}</ul>
      </section>

      <section class="evp__sec evp__sec--two" aria-labelledby="evp-directo">
        <div>
          <h3 class="evp__h" id="evp-directo">${esc(t.stream)}</h3>
          ${past ? `<p class="fine">${esc(t.streamPast)}</p>` : ''}
          <ul class="linklist" role="list">${e.stream.map((s) => `<li>${link(s.url, `${icon('play2', 16)} ${esc(ui.watchLive)}: ${esc(s.label)}`, { t, raw: true })}</li>`).join('')}</ul>
        </div>
        <div>
          <h3 class="evp__h">${esc(t.downloads)}</h3>
          <div class="evp__papers">
            ${zoom(e.poster, `${img(e.poster, t.posterAlt)}<span class="thumb__cap">${esc(t.poster)}</span>`, { className: 'thumb thumb--paper' })}
            <a class="thumb thumb--paper" href="${esc(e.file)}" target="_blank" rel="noopener noreferrer">${img(e.cover, t.coverAlt)}<span class="thumb__cap">PDF</span></a>
          </div>
          ${doc ? `<p><a class="arrowlink" href="#publicacion-${esc(doc.id)}" data-open="publicacion-${esc(doc.id)}">${esc(t.seeInPublications)} ${icon('arrow', 16)}</a></p>` : ''}
        </div>
      </section>

      <section class="evp__sec evp__sec--credits">
        ${logoRow(ui.organisers, e.organisers)}
        ${logoRow(ui.collaborators, e.collaborators)}
        ${logoRow(ui.supporters, e.supporters)}
      </section>
    </article>`,
    bind(root) {
      root.querySelector('[data-ics]')?.addEventListener('click', () => {
        downloadICS(
          {
            id: e.id,
            title: e.title,
            description: `${e.subtitle}\n\n${e.summary}\n\n${e.stream.map((s) => `${s.label}: ${s.url}`).join('\n')}`,
            location: `${e.place.venue}, ${e.place.city}, ${e.place.country}`,
            date: e.date,
            start: e.start,
            end: e.end,
            timezone: e.timezone,
            url: `${location.origin}${location.pathname}#${EVENT_ROUTE}`,
          },
          'ri3-mar-cantabrico-2026.ics',
        );
        root.querySelector('[data-ics-status]').textContent = t.calendarDone;
      });
    },
  };
}

function build(route, ctx) {
  if (route === EVENT_ROUTE) return eventPanel(ctx);
  const kind = route.split('-')[0];
  const id = route.slice(kind.length + 1);
  if (kind === 'persona') return personPanel(id, ctx);
  if (kind === 'nucleo') return nucleusPanel(id, ctx);
  if (kind === 'simposio') return symposiumPanel(id, ctx);
  if (kind === 'publicacion') return publicationPanel(id, ctx);
  return null;
}

/**
 * @param {object} options
 * @param {HTMLDialogElement} options.dialog
 * @param {() => object} options.getCtx the current content, strings and language
 * @param {() => string} options.chapterHash the address to go back to when a panel closes
 * @param {(open: boolean) => void} [options.onToggle] told when a panel opens and when it closes
 * @param {(opener?: Element) => object} [options.remember] where the reader is, kept in the entry being left
 * @param {(route: string) => Element | null} [options.openerOf] the control that opens a panel, to take the focus back
 */
export function createPanels({ dialog, getCtx, chapterHash, onToggle, remember, openerOf }) {
  const body = dialog.querySelector('[data-panel-body]');
  const closeBtn = dialog.querySelector('[data-panel-close]');
  let current = null;
  let pushed = false;
  let closingAll = false; // a close (button, Escape, backdrop) steps back over every panel opened one from another

  function show(route) {
    const ctx = getCtx();
    const view = build(route, ctx);
    if (!view) return false;
    current = route;
    dialog.className = `panel panel--${view.variant}`;
    dialog.dataset.accent = view.accent || 'moss';
    closeBtn.setAttribute('aria-label', ctx.ui.close);
    closeBtn.title = ctx.ui.close;
    body.innerHTML = view.html;
    view.bind?.(body);
    body.scrollTop = 0;
    if (!dialog.open) {
      dialog.showModal();
      onToggle?.(true);
    }
    dialog.scrollTop = 0;
    // the title takes the focus, so a screen reader starts at the top of the panel
    body.querySelector('#panel-title')?.focus({ preventScroll: true });
    return true;
  }

  function open(route, { push = true, opener = null } = {}) {
    const wasOpen = dialog.open;
    // read before the new panel is shown: where the reader is, on the page or down the panel open now
    const kept = wasOpen ? { panelScroll: [dialog.scrollTop, body.scrollTop] } : { place: remember?.(opener) };
    if (!show(route)) return false;
    if (push) {
      // a panel opened from another (a publication from the event) is a step of its own: Back returns to the first.
      // `panel` counts the panels opened one from another, so a close can step back over all of them at once
      const depth = wasOpen && pushed ? (Number(history.state?.panel) || 1) + 1 : 1;
      history.replaceState({ ...(history.state || {}), ...kept }, '');
      history.pushState({ panel: depth }, '', `#${route}`);
      pushed = true;
    }
    return true;
  }

  function shut() {
    const was = current;
    if (dialog.open) dialog.close();
    current = null;
    if (!was) return;
    // the focus goes back to what opened the panel; opened by its address, to the control that opens it.
    // The browser may let go of it again as it steps back to the chapter's address: it is given back after
    const back = document.activeElement?.closest('main') ? document.activeElement : openerOf?.(was);
    back?.focus({ preventScroll: true });
    setTimeout(() => {
      if (back?.isConnected && !dialog.open && (!document.activeElement || document.activeElement === document.body)) back.focus({ preventScroll: true });
    }, 120);
  }

  function close() {
    if (!dialog.open) return;
    if (pushed) {
      pushed = false;
      closingAll = true;
      history.go(-(Number(history.state?.panel) || 1)); // popstate closes it and puts the chapter's address back
    } else {
      shut();
      history.replaceState(null, '', chapterHash());
    }
  }

  dialog.addEventListener('close', () => onToggle?.(false));
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close(); // the backdrop
    else if (event.target.closest('[data-panel-close]')) close();
  });

  /** Follow the address: back and forward buttons, typed hashes, links. */
  function sync() {
    const route = decodeURIComponent(location.hash.slice(1));
    const all = closingAll;
    closingAll = false;
    if (all && route && ownerOf(route, getCtx().c) && !history.state?.panel) {
      // stepped back to a panel that was opened by its own address: it closes too, onto its chapter
      pushed = false;
      shut();
      history.replaceState(null, '', chapterHash());
      return false;
    }
    if (route && ownerOf(route, getCtx().c)) {
      if (route !== current || !dialog.open) {
        show(route);
        // back to a panel left for another: as far down it as the reader was
        const at = history.state?.panelScroll;
        if (at) {
          dialog.scrollTop = at[0];
          body.scrollTop = at[1];
        }
      }
      pushed = Boolean(history.state?.panel);
      return true;
    }
    pushed = false;
    shut();
    return false;
  }
  window.addEventListener('popstate', sync);

  return {
    open,
    close,
    sync,
    get current() {
      return dialog.open ? current : null;
    },
    /** the language changed: say the open panel again */
    refresh() {
      if (dialog.open && current) show(current);
    },
  };
}

void niceDate;
