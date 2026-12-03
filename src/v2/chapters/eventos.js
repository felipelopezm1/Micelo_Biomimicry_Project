/** 8 · Eventos: the featured day, the five symposia as a journey, courses and other activities. */
import { esc, icon, img, link, niceDate } from '../util.js';
import { threshold } from './common.js';

const TODAY = new Date().toISOString().slice(0, 10);

export function dateParts(iso, lang) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  return {
    day: String(d),
    month: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(date).replace('.', ''),
    year: String(y),
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(date),
  };
}

function smallEvent(e, ctx, kindLabel) {
  const { t, ui } = ctx;
  const speakers = (e.speakers || []).map((s) => (typeof s === 'string' ? `<li>${esc(s)}</li>` : `<li><b>${esc(s.name)}</b>${s.role ? `: ${esc(s.role)}` : ''}</li>`)).join('');
  const links = (e.links || []).map((l) => `<li>${link(l.url, l.label, { t })}</li>`).join('');
  const more = (e.body && e.body.length) || speakers || links || e.image;
  return `
  <li class="ev" id="actividad-${esc(e.id)}">
    <p class="mono-label">${esc(kindLabel)} · <time datetime="${esc(e.date)}">${esc(e.dates)}</time></p>
    <h4 class="ev__title">${esc(e.title)}</h4>
    ${e.subtitle ? `<p class="ev__sub">${esc(e.subtitle)}</p>` : ''}
    ${e.dateDoubt ? `<p class="ev__doubt">${icon('clock', 15)} ${esc(t.dateDoubt)}</p>` : ''}
    <p class="ev__place">${esc([e.place, e.mode].filter(Boolean).join(' · '))}</p>
    <p>${esc(e.summary)}</p>
    ${
      more
        ? `<details class="more"><summary><span class="more__open">${esc(t.moreInfo)}</span><span class="more__close">${esc(t.showLess)}</span></summary>
            ${(e.body || []).map((p) => `<p>${esc(p)}</p>`).join('')}
            ${speakers ? `<h5 class="mono-label">${esc(ui.speakers)}</h5><ul class="ev__speakers">${speakers}</ul>` : ''}
            ${links ? `<ul class="linklist" role="list">${links}</ul>` : ''}
            ${e.image ? `<p>${link(e.image, `${icon('doc', 16)} ${esc(t.viewPoster)}`, { t, raw: true })}</p>` : ''}
          </details>`
        : ''
    }
  </li>`;
}

/** An opened course or activity has its own address (#actividad-…). */
export function init(root) {
  const onToggle = (event) => {
    const li = event.target.closest?.('.ev');
    if (li && event.target.open && window.__site?.ready) history.replaceState(history.state, '', `#${li.id}`);
  };
  root.addEventListener('toggle', onToggle, true);
  return () => root.removeEventListener('toggle', onToggle, true);
}

export function html(ctx) {
  const { c, t, ui, lang } = ctx;
  const ev = c.events;
  const f = ev.featured[0];
  const d = f ? dateParts(f.date, lang) : null;
  const past = f && f.date < TODAY;

  const featured = f
    ? `
    <section class="block featured" id="destacado" data-reveal>
      <a class="featured__card plate" href="#evento-mar-cantabrico" data-open="evento-mar-cantabrico">
        <span class="dateplate" aria-hidden="true">
          <span class="dateplate__day">${esc(d.day)}</span>
          <span class="dateplate__month">${esc(d.month)}</span>
          <span class="dateplate__year">${esc(d.year)}</span>
        </span>
        <span class="featured__text">
          <span class="mono-label">${esc(ui.sections.featured)} · ${esc(past ? t.eventOver : t.eventUpcoming)} · ${esc(f.dateLabel)}</span>
          <span class="featured__title">${esc(f.title)}</span>
          <span class="featured__sub">${esc(f.subtitle)}</span>
          <span class="featured__meta">${icon('pin', 16)} ${esc(f.place.venue)} · ${esc(f.place.city)}</span>
          <span class="btn btn--primary featured__cta">${esc(t.featuredOpen)} ${icon('arrow', 16)}</span>
        </span>
        <span class="featured__img" aria-hidden="true">${img(f.cover, '')}</span>
      </a>
    </section>`
    : '';

  const stops = ev.symposia
    .map(
      (s) => `
      <li class="stop" id="simposio-ancla-${esc(s.id)}">
        <div class="stop__mark" aria-hidden="true"><span class="stop__node"></span><span class="stop__year">${esc(s.year)}</span></div>
        <article class="stop__card plate">
          <div class="stop__img">${s.images[0] ? img(s.images[0], '') : ''}</div>
          <div class="stop__text">
            <p class="mono-label">${esc(s.edition)} · ${esc(s.city)}, ${esc(s.country)} · <time datetime="${esc(s.dateStart)}">${esc(s.dates)}</time></p>
            <h4 class="stop__title">${esc(s.name)}</h4>
            <p class="stop__motto">«${esc(s.title)}»</p>
            <p class="stop__sum">${esc(s.summary)}</p>
            <p class="stop__meta">${esc(s.host)} · ${esc(s.mode)}</p>
            <a class="btn btn--small" href="#simposio-${esc(s.id)}" data-open="simposio-${esc(s.id)}">${esc(t.openSymposium)} ${icon('arrow', 14)}</a>
          </div>
        </article>
      </li>`,
    )
    .join('');

  const courses = ev.courses.map((e) => smallEvent(e, ctx, t.kinds[e.kind] || e.kind)).join('');
  const activities = ev.activities.map((e) => smallEvent(e, ctx, t.kinds[e.kind] || e.kind)).join('');

  return `
  ${threshold(ctx, 7, { title: ev.title, lede: ev.lede })}
  <div class="chapter__body">${featured}</div>
  <div class="hscroll hscroll--journey" data-hscroll id="simposios">
    <div class="hscroll__head">
      <h3 class="hscroll__title">${esc(ui.sections.symposia)}</h3>
      <p class="hscroll__hint mono-label">${icon('arrow', 16)} ${esc(t.journeyHint)}</p>
    </div>
    <ol class="hscroll__track journey" role="list">${stops}</ol>
  </div>
  <div class="chapter__body">
    <div class="split split--even">
      <section class="block plate" id="cursos" data-reveal>
        <h3 class="block__title">${esc(ui.sections.courses)}</h3>
        <ul class="evs" role="list">${courses}</ul>
      </section>
      <section class="block plate" id="actividades" data-reveal>
        <h3 class="block__title">${esc(ui.sections.activities)}</h3>
        <ul class="evs" role="list">${activities}</ul>
      </section>
    </div>
  </div>`;
}

void niceDate;
