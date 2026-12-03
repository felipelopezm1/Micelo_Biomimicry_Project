/** v1 · Simposios y eventos: the five symposia as a timeline, courses, other activities and the featured event. */
import { h, icon, pad2 } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, gallery, linkList, more } from '../parts.js';
import { timeline, bindTimelines } from '../timeline.js';
import { bindZoom } from '../ui.js';
import { eventDatePlate, isPast } from './home.js';

export const title = (ctx) => ctx.c.events.title;
export const description = (ctx) => ctx.c.events.lede;

function symposiumPanel(s, ctx) {
  const { c, t } = ctx;
  const [poster, ...rest] = s.images;
  return h`
  <article class="symposium">
    <div class="symposium__main">
      <p class="eyebrow"><span class="eyebrow__num">${s.edition}</span><span>${s.city}, ${s.country} · ${s.year}</span></p>
      <h3 class="symposium__name">${s.name}</h3>
      <p class="symposium__motto">«${s.title}»</p>
      <dl class="facts facts--table">
        <div><dt>${c.ui.date}</dt><dd><time datetime="${s.dateStart}">${s.dates}</time></dd></div>
        <div><dt>${c.ui.place}</dt><dd>${s.city}, ${s.country}</dd></div>
        <div><dt>${t('events.host')}</dt><dd>${s.host}</dd></div>
        <div><dt>${t('events.mode')}</dt><dd>${s.mode}</dd></div>
      </dl>
      <p class="symposium__sum">${s.summary}</p>
      ${s.body.length ? h`<details class="more"><summary><span>${c.ui.readMore}</span>${icon('down', 16)}</summary><div class="prose">${s.body.map((p) => h`<p>${p}</p>`)}</div></details>` : ''}
      ${linkList(s.links, ctx)}
    </div>
    <div class="symposium__media">
      ${poster ? h`<a class="symposium__poster" href="${poster}" data-zoom data-alt="${s.name} · ${t('image.n')} 1 ${t('of')} ${s.images.length}"><img src="${poster}" alt="${s.name} · ${t('image.n')} 1 ${t('of')} ${s.images.length}" loading="lazy" decoding="async" /></a>` : ''}
      ${rest.length ? h`<ul class="gallery gallery--small" role="list">${rest.map((src, i) => h`<li><a href="${src}" data-zoom data-alt="${s.name} · ${t('image.n')} ${i + 2} ${t('of')} ${s.images.length}"><img src="${src}" alt="${s.name} · ${t('image.n')} ${i + 2} ${t('of')} ${s.images.length}" loading="lazy" decoding="async" /></a></li>`)}</ul>` : ''}
    </div>
  </article>`;
}

function activityCard(a, ctx, kindLabel) {
  const { c, t } = ctx;
  const speakers = (a.speakers || []).map((s) => (typeof s === 'string' ? { name: s, role: null } : s));
  return h`
  <li class="activity" id="${a.id}">
    ${a.image ? h`<a class="activity__media" href="${a.image}" data-zoom data-alt="${t('poster.of')} ${a.title}"><img src="${a.image}" alt="${t('poster.of')} ${a.title}" loading="lazy" decoding="async" /></a>` : h`<span class="activity__media activity__media--blank" aria-hidden="true">${icon('calendar', 28)}</span>`}
    <div class="activity__body">
      <p class="meta-line"><span class="tag tag--pollen">${kindLabel}</span><span>${a.dates}</span></p>
      ${a.dateDoubt ? h`<p class="doubt">${icon('calendar', 15)}<span>${t('events.doubt')}</span></p>` : ''}
      <h3 class="activity__title">${a.title}</h3>
      ${a.subtitle ? h`<p class="activity__sub">${a.subtitle}</p>` : ''}
      ${a.place || a.mode ? h`<p class="activity__where">${icon('pin', 15)}<span>${[a.place, a.mode].filter(Boolean).join(' · ')}</span></p>` : ''}
      <p>${a.summary}</p>
      ${
        (a.body && a.body.length) || speakers.length
          ? h`<details class="more"><summary><span>${speakers.length ? `${c.ui.speakers} (${speakers.length})` : c.ui.readMore}</span>${icon('down', 16)}</summary>
              ${a.body && a.body.length ? h`<div class="prose">${a.body.map((p) => h`<p>${p}</p>`)}</div>` : ''}
              ${speakers.length ? h`<ul class="speakers-mini" role="list">${speakers.map((s) => h`<li><b>${s.name}</b>${s.role ? h`<span>${s.role}</span>` : ''}</li>`)}</ul>` : ''}
            </details>`
          : ''
      }
      ${linkList(a.links, ctx)}
    </div>
  </li>`;
}

export function render(ctx) {
  const { c, t, lang } = ctx;
  const e = c.events;
  const event = e.featured[0];
  const index = [
    ...(event ? [{ id: 'destacado', label: c.ui.sections.featured }] : []),
    { id: 'simposios', label: c.ui.sections.symposia },
    { id: 'cursos', label: c.ui.sections.courses },
    { id: 'actividades', label: c.ui.sections.activities },
  ];
  return h`
  ${pageHead(ctx, { num: '07', eyebrow: t('events.eyebrow'), title: e.title, lede: e.lede, index, accent: 'pollen', motif: { n: 144, family: 5, arms: [0, 1, 2, 3, 4] } })}

  ${
    event
      ? h`
  <section class="sheet sheet--wash-teal" id="destacado" data-chapter="${c.ui.sections.featured}" data-reveal>
    ${sectionHead({ num: '01', eyebrow: isPast(event.date) ? t('event.held') : t('event.next'), title: c.ui.sections.featured })}
    <article class="feature">
      <a class="feature__media" href="${href('evento')}" tabindex="-1" aria-hidden="true"><img src="${event.cover}" alt="" loading="lazy" decoding="async" /></a>
      <div class="feature__body">
        ${eventDatePlate(event, lang)}
        <p class="feature__kind">${event.format}</p>
        <h3 class="feature__title"><a href="${href('evento')}">${event.title}</a></h3>
        <p class="feature__sub">${event.subtitle}</p>
        <p class="feature__meta">${icon('pin', 16)}<span>${event.place.venue}</span></p>
        <p class="feature__actions">${more(href('evento'), t('event.see'), 'btn btn--primary')}<a class="btn btn--quiet" href="${event.file}" target="_blank" rel="noopener">${icon('doc', 16)}<span>${c.ui.programme} (PDF)</span></a></p>
      </div>
    </article>
  </section>`
      : ''
  }

  <section class="sheet" id="simposios" data-chapter="${c.ui.sections.symposia}" data-reveal>
    ${sectionHead({ num: '02', title: c.ui.sections.symposia, lede: t('events.symposia.lede') })}
    ${timeline({
      id: 'simposio',
      label: c.ui.sections.symposia,
      t,
      selected: e.symposia.length - 1,
      items: e.symposia.map((s) => ({ year: s.year, name: `${s.edition} · ${s.city}`, panel: symposiumPanel(s, ctx) })),
    })}
  </section>

  <section class="sheet sheet--raised" id="cursos" data-chapter="${c.ui.sections.courses}" data-reveal>
    ${sectionHead({ num: '03', title: c.ui.sections.courses, lede: t('events.courses.lede') })}
    <ol class="activities" role="list">
      ${e.courses.map((k) => activityCard(k, ctx, t(`events.kind.${k.kind}`)))}
    </ol>
  </section>

  <section class="sheet" id="actividades" data-chapter="${c.ui.sections.activities}" data-reveal>
    ${sectionHead({ num: '04', title: c.ui.sections.activities })}
    <ol class="activities" role="list">
      ${e.activities.map((a) => activityCard(a, ctx, t(`events.kind.${a.kind}`)))}
    </ol>
  </section>

  <nav class="next" aria-label="${t('next.label')}" data-reveal>
    <a class="next__a" href="${href('publicaciones')}?cat=memoria#catalogo"><span class="next__k">${t('next')}</span><span class="next__t">${c.publications.categories.find((k) => k.id === 'memoria')?.name}</span>${icon('arrow', 22)}</a>
    <a class="next__a" href="${href('contacto')}?topic=eventos"><span class="next__k">${t('next.also')}</span><span class="next__t">${c.ui.contact}</span>${icon('arrow', 22)}</a>
  </nav>`;
}

export function mount(root, ctx) {
  bindZoom(root, { closeLabel: ctx.c.ui.close });
  bindTimelines(root);
}
