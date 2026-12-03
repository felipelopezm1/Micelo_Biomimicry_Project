/**
 * v1 · El Mar Cantábrico como Sujeto de Derechos y los ODS (2026-11-09): the
 * poster remade as a page. Title, date and place as text, a programme you
 * can read (keynotes stand out, breaks stay quiet), the speakers, who
 * organised and supported it with their logos, the two stream links, the
 * downloads, and "add to calendar" as an .ics file made in the browser.
 */
import { h, icon, norm, initials, fmtBytes, link } from '../lib/html.js';
import { href } from '../site.js';
import { sectionHead, logoPlate, seedMotif } from '../parts.js';
import { bindZoom } from '../ui.js';
import { eventDatePlate, isPast } from './home.js';
import sizes from '../data/doc-sizes.json';

const event = (c) => c.events.featured[0];
export const title = (ctx) => event(ctx.c).title;
export const description = (ctx) => event(ctx.c).subtitle;

/** A member of the network whose name starts like the speaker's: used only to show a portrait. */
function memberFor(name, people) {
  const key = norm(name).split(/\s+/).slice(0, 2).join(' ');
  if (key.split(' ').length < 2) return null;
  return people.find((p) => norm(p.name).startsWith(key)) || null;
}

function speakersOf(e) {
  const seen = new Map();
  for (const item of e.programme) {
    for (const s of item.speakers) {
      if (/^modera/i.test(s.role || '') || /^moderat/i.test(s.role || '')) continue;
      if (!seen.has(s.name)) seen.set(s.name, { ...s, keynote: item.kind === 'keynote' });
      else if (item.kind === 'keynote') seen.get(s.name).keynote = true;
    }
  }
  return [...seen.values()];
}

export function render(ctx) {
  const { c, t, lang } = ctx;
  const e = event(c);
  const ui = c.ui;
  const past = isPast(e.date);
  const speakers = speakersOf(e);
  const langNames = e.languages.map((code) => t(`lang.${code}`)).join(` ${t('and')} `);
  const pdfSize = sizes[e.file];
  const index = [
    { id: 'resumen', label: t('ev.summary') },
    { id: 'programa', label: ui.programme },
    { id: 'ponentes', label: ui.speakers },
    { id: 'organizan', label: t('ev.orgs') },
    { id: 'descargas', label: t('ev.downloads') },
  ];
  return h`
  <header class="page-head page-head--event">
    <div class="sheet page-head__sheet">
      <nav class="crumbs" aria-label="${t('crumbs.label')}"><ol role="list"><li><a href="${href('eventos')}">${c.events.title}</a></li></ol></nav>
      <div class="event-top">
        ${eventDatePlate(e, lang)}
        <div>
          <p class="eyebrow eyebrow--teal" data-rise><span>${e.format}</span></p>
          <p class="status status--${past ? 'past' : 'next'}" data-rise>${icon(past ? 'check' : 'calendar', 15)}<span>${past ? t('event.held') : t('event.next')}</span></p>
        </div>
      </div>
      <h1 class="page-head__title page-head__title--event" data-split>${e.title}</h1>
      <p class="event-eu" lang="eu" data-rise>${e.titleEu}</p>
      <p class="lede" data-rise>${e.subtitle}</p>
      <dl class="facts facts--table facts--event" data-rise>
        <div><dt>${t('ev.when')}</dt><dd><time datetime="${e.date}T${e.start}">${e.dateLabel}</time>, ${e.start}–${e.end} <small>(${t('ev.tz')})</small></dd></div>
        <div><dt>${t('ev.where')}</dt><dd>${e.place.venue}. ${e.place.city}, ${e.place.country}</dd></div>
        <div><dt>${t('ev.langs')}</dt><dd>${langNames}</dd></div>
        <div><dt>${t('ev.format')}</dt><dd>${e.format}</dd></div>
      </dl>
      <p class="page-head__actions" data-rise>
        <button type="button" class="btn btn--primary" data-ics>${icon('calendar', 16)}<span>${t('ev.ics')}</span></button>
        <a class="btn btn--quiet" href="${e.file}" target="_blank" rel="noopener" download>${icon('download', 16)}<span>${ui.programme} · PDF${pdfSize ? h` <small>· ${fmtBytes(pdfSize, lang)}</small>` : ''}</span></a>
        <a class="btn btn--quiet" href="#programa"><span>${t('ev.seeprog')}</span>${icon('down', 16)}</a>
      </p>
      <nav class="index" aria-label="${t('index.label')}" data-rise>
        <p class="index__label">${t('index.label')}</p>
        <ol role="list">${index.map((item, i) => h`<li><a href="#${item.id}"><span class="index__num">${String(i + 1).padStart(2, '0')}</span>${item.label}</a></li>`)}</ol>
      </nav>
    </div>
    <div class="page-head__open" aria-hidden="true">${seedMotif({ accent: 'teal', n: 233, family: 21, arms: [0, 8, 13] })}</div>
  </header>

  <section class="sheet sheet--raised" id="resumen" data-chapter="${index[0].label}" data-reveal>
    <div class="split split--read">
      ${sectionHead({ num: '01', title: index[0].label })}
      <div class="prose prose--lead">
        <p class="prose__first">${e.summary}</p>
        <ul class="days" role="list">
          ${e.relatedDays.map(
            (d) => h`
            <li class="day">
              <time class="day__date" datetime="${d.date}">${new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d.date}T00:00:00Z`))}</time>
              <span class="tag tag--teal">${ui.eventKinds[d.kind] || d.kind}</span>
              <span class="day__title">${d.title}</span>
              <span class="day__eu" lang="eu">${d.titleEu}</span>
            </li>`,
          )}
        </ul>
        <div class="callout callout--stream">
          <h3 class="callout__title">${t('ev.stream')}</h3>
          <p>${past ? t('ev.stream.past') : t('ev.stream.next')}</p>
          <ul class="links" role="list">
            ${e.stream.map((s) => h`<li>${link(s.url, h`${icon('play', 16)}<span>${s.label}</span>`, { cls: 'links__a', externalLabel: ui.external })}</li>`)}
          </ul>
        </div>
      </div>
    </div>
  </section>

  <section class="sheet" id="programa" data-chapter="${index[1].label}" data-reveal>
    <div class="split split--head">
      ${sectionHead({ num: '02', title: ui.programme, lede: `${e.dateLabel} · ${e.start}–${e.end} (${t('ev.tz')})` })}
      <ul class="legend legend--prog" role="list">
        <li><span class="legend__swatch legend__swatch--key" aria-hidden="true"></span>${ui.eventKinds.keynote}</li>
        <li><span class="legend__swatch legend__swatch--talk" aria-hidden="true"></span>${ui.eventKinds.talk}</li>
        <li><span class="legend__swatch legend__swatch--break" aria-hidden="true"></span>${ui.eventKinds.break}</li>
      </ul>
    </div>
    <ol class="programme" role="list">
      ${e.programme.map(
        (item) => h`
        <li class="slot slot--${item.kind}">
          <p class="slot__time"><time datetime="${e.date}T${item.start}">${item.start}</time><span aria-hidden="true">–</span><span class="visually-hidden"> ${t('to')} </span><time datetime="${e.date}T${item.end}">${item.end}</time></p>
          <div class="slot__body">
            <p class="slot__kind">${ui.eventKinds[item.kind] || item.kind}</p>
            <h3 class="slot__title">${item.title}</h3>
            <p class="slot__eu" lang="eu">${item.titleEu}</p>
            ${
              item.speakers.length
                ? h`<ul class="slot__speakers" role="list">${item.speakers.map((s) => h`<li><b>${s.name}</b>${s.role ? h`<span>${s.role}</span>` : ''}</li>`)}</ul>`
                : ''
            }
          </div>
        </li>`,
      )}
    </ol>
    <p class="source">${t('ev.prog.note')}</p>
  </section>

  <section class="sheet sheet--raised" id="ponentes" data-chapter="${index[2].label}" data-reveal>
    ${sectionHead({ num: '03', title: ui.speakers, lede: `${speakers.length} ${t('ev.speakers.lede')}` })}
    <ul class="speakers" role="list">
      ${speakers.map((s) => {
        const m = memberFor(s.name, c.members.people);
        return h`
        <li class="speaker${s.keynote ? ' speaker--key' : ''}">
          ${m ? h`<span class="portrait portrait--md"><img src="${m.image}" alt="" loading="lazy" decoding="async" width="160" height="160" /></span>` : h`<span class="portrait portrait--md portrait--initials" aria-hidden="true">${initials(s.name)}</span>`}
          <span class="speaker__text">
            ${s.keynote ? h`<span class="tag tag--pollen">${ui.eventKinds.keynote}</span>` : ''}
            <span class="speaker__name">${s.name}</span>
            <span class="speaker__role">${s.role}</span>
          </span>
        </li>`;
      })}
    </ul>
  </section>

  <section class="sheet" id="organizan" data-chapter="${index[3].label}" data-reveal>
    ${sectionHead({ num: '04', title: t('ev.orgs') })}
    <div class="orgs">
      <div class="orgs__group">
        <h3 class="minor-title">${ui.organisers}</h3>
        <ul class="orgs__list orgs__list--big" role="list">${e.organisers.map((o) => h`<li>${logoPlate(o.logo, o.name, { ctx, named: true })}<span class="orgs__name">${o.name}</span></li>`)}</ul>
      </div>
      <div class="orgs__group">
        <h3 class="minor-title">${ui.collaborators}</h3>
        <ul class="orgs__list orgs__list--big" role="list">${e.collaborators.map((o) => h`<li>${logoPlate(o.logo, o.name, { ctx, named: true })}<span class="orgs__name">${o.name}</span></li>`)}</ul>
      </div>
      <div class="orgs__group orgs__group--wide">
        <h3 class="minor-title">${ui.supporters}</h3>
        <ul class="orgs__list" role="list">${e.supporters.map((o) => h`<li>${logoPlate(o.logo, o.name, { ctx, named: true })}<span class="orgs__name">${o.name}</span></li>`)}</ul>
      </div>
    </div>
  </section>

  <section class="sheet sheet--wash-teal" id="descargas" data-chapter="${index[4].label}" data-reveal>
    <div class="split split--media">
      <div>
        ${sectionHead({ num: '05', title: t('ev.downloads'), lede: t('ev.downloads.lede') })}
        <ul class="downloads" role="list">
          <li><a class="download" href="${e.file}" target="_blank" rel="noopener" download>${icon('doc', 22)}<span><b>${t('ev.dl.pdf')}</b><small>PDF${pdfSize ? ` · ${fmtBytes(pdfSize, lang)}` : ''} · ${langNames}</small></span>${icon('download', 18)}</a></li>
          <li><a class="download" href="${e.poster}" target="_blank" rel="noopener" download>${icon('doc', 22)}<span><b>${t('ev.dl.poster')}</b><small>JPG</small></span>${icon('download', 18)}</a></li>
          <li><a class="download" href="${e.cover}" target="_blank" rel="noopener" download>${icon('doc', 22)}<span><b>${t('ev.dl.cover')}</b><small>JPG</small></span>${icon('download', 18)}</a></li>
          <li><button type="button" class="download" data-ics>${icon('calendar', 22)}<span><b>${t('ev.ics')}</b><small>.ics</small></span>${icon('download', 18)}</button></li>
        </ul>
      </div>
      <figure class="figure figure--poster">
        <a href="${e.poster}" data-zoom data-alt="${t('ev.poster.alt')}"><img src="${e.poster}" alt="${t('ev.poster.alt')}" loading="lazy" decoding="async" /></a>
        <figcaption>${t('ev.poster.caption')}</figcaption>
      </figure>
    </div>
  </section>

  <nav class="next" aria-label="${t('next.label')}" data-reveal>
    <a class="next__a" href="${href('armonia')}"><span class="next__k">${t('next')}</span><span class="next__t">${c.harmony.title}</span>${icon('arrow', 22)}</a>
    <a class="next__a" href="${href('eventos')}"><span class="next__k">${ui.back}</span><span class="next__t">${c.events.title}</span>${icon('arrow', 22)}</a>
  </nav>`;
}

/* ------------------------------------------------------------------- .ics */

/** A wall-clock time in a time zone, as a UTC Date. */
function zonedToUtc(date, time, timeZone) {
  const [y, mo, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, hh, mm);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(guess));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const shown = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return new Date(guess - (shown - guess));
}

const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
/** TEXT values (RFC 5545, 3.3.11): a backslash, a semicolon and a comma are
    escaped with a backslash, and a line break is written as \n. */
const icsText = (text) =>
  String(text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
/** Lines longer than 75 octets are folded (RFC 5545). */
function fold(line) {
  const out = [];
  let rest = line;
  const bytes = (s) => new TextEncoder().encode(s).length;
  while (bytes(rest) > 73) {
    let cut = 60;
    while (bytes(rest.slice(0, cut + 1)) <= 73 && cut < rest.length) cut += 1;
    out.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  out.push(rest);
  return out.join('\r\n');
}

export function buildICS(e, c, pageUrl) {
  const start = zonedToUtc(e.date, e.start, e.timezone);
  const end = zonedToUtc(e.date, e.end, e.timezone);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RI3 Red Internacional de Biomimesis//Sitio web v1//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.id}@redinternacionalbiomimesis.org`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(e.title)}`,
    `LOCATION:${icsText(`${e.place.venue}, ${e.place.city}, ${e.place.country}`)}`,
    `GEO:${e.place.lat};${e.place.lng}`,
    `DESCRIPTION:${icsText(`${e.subtitle}\n\n${e.summary}\n\n${e.stream.map((s) => `${s.label}: ${s.url}`).join('\n')}\n\n${pageUrl}`)}`,
    `URL:${pageUrl}`,
    `ORGANIZER;CN=${icsText(e.organisers[0]?.name || c.meta.shortName)}:mailto:${c.meta.email}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export function mount(root, ctx) {
  const { c } = ctx;
  const e = event(c);
  bindZoom(root, { closeLabel: c.ui.close });
  root.addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-ics]')) return;
    const text = buildICS(e, c, `${window.location.origin}${href('evento')}`);
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${e.id}.ics`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    window.__lastICS = text; // lets a test read what was offered
  });
}
