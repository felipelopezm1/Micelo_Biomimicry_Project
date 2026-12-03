/** v1 · Armonía con la Naturaleza: Nature as a subject of rights. */
import { h, icon, fmtDate } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, linkList, more } from '../parts.js';
import { bindGlossary, glossify } from '../ui.js';
import { eventDatePlate, isPast } from './home.js';

export const title = (ctx) => ctx.c.harmony.title;
export const description = (ctx) => ctx.c.harmony.lede;

export function render(ctx) {
  const { c, t, lang } = ctx;
  const m = c.harmony;
  const seen = new Set();
  const g = (text) => glossify(text, c.glossary, seen);
  const event = c.events.featured.find((e) => e.id === m.relatedEvent);
  return h`
  ${pageHead(ctx, {
    num: '02',
    eyebrow: c.ui.nav.network,
    title: m.title,
    lede: g(m.lede),
    accent: 'teal',
    crumbs: [{ href: href('red'), label: c.network.title }],
    motif: { n: 89, family: 8, arms: [0, 3, 5] },
  })}

  <section class="sheet sheet--raised" data-reveal>
    <div class="split split--read">
      ${sectionHead({ title: t('harmony.paradigm') })}
      <div class="prose prose--lead">
        ${m.body.map((p, i) => h`<p class="${i === 0 ? 'prose__first' : ''}">${g(p)}</p>`)}
      </div>
    </div>
  </section>

  <section class="sheet sheet--wash-moss" data-reveal>
    <div class="split">
      <div>
        <p class="eyebrow"><span>${fmtDate(m.highlight.date, lang)}</span></p>
        <h2 class="section-head__title">${m.highlight.title}</h2>
      </div>
      <div class="prose">
        <p>${g(m.highlight.text)}</p>
        ${m.highlight.video ? h`<p><a class="btn btn--primary is-external" href="${m.highlight.video}" target="_blank" rel="noopener noreferrer">${icon('play', 16)}<span>${t('harmony.video')}</span><span class="visually-hidden"> (${c.ui.external})</span></a></p>` : ''}
      </div>
    </div>
  </section>

  <section class="sheet" data-reveal>
    <div class="split">
      ${sectionHead({ title: t('harmony.links') })}
      ${linkList(m.links, ctx, 'links--big')}
    </div>
  </section>

  ${
    event
      ? h`
  <section class="sheet sheet--wash-teal" data-reveal>
    ${sectionHead({ eyebrow: isPast(event.date) ? t('event.held') : t('event.next'), title: t('harmony.related') })}
    <article class="feature feature--slim">
      <div class="feature__body">
        ${eventDatePlate(event, lang)}
        <p class="feature__kind">${event.format}</p>
        <h3 class="feature__title"><a href="${href('evento')}">${event.title}</a></h3>
        <p class="feature__sub">${event.subtitle}</p>
        <p class="feature__actions">${more(href('evento'), t('event.see'), 'btn btn--primary')}</p>
      </div>
    </article>
  </section>`
      : ''
  }

  <nav class="next" aria-label="${t('next.label')}" data-reveal>
    <a class="next__a" href="${href('nucleos', 'derechos')}"><span class="next__k">${t('next')}</span><span class="next__t">${c.nuclei.find((n) => n.id === 'derechos')?.name}</span>${icon('arrow', 22)}</a>
    <a class="next__a" href="${href('red')}"><span class="next__k">${c.ui.back}</span><span class="next__t">${c.network.title}</span>${icon('arrow', 22)}</a>
  </nav>`;
}

export function mount(root, ctx) {
  bindGlossary(root, { glossary: ctx.c.glossary, t: ctx.t, glossaryHref: href('glosario') });
}
