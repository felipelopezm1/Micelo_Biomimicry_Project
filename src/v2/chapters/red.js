/** 3 · La Red: origin and timeline, what we do, CEIBA, the founders as a seed head, figures, harmony. */
import { esc, icon, img, link, zoom, paras, foldedParas, niceDate } from '../util.js';
import { threshold, block } from './common.js';
import { phyllotaxisPoints } from '../../shared/brand/mark.js';

export function html(ctx) {
  const { c, t, lang } = ctx;
  const n = c.network;

  const stats = n.stats
    .map(
      (s) => `
      <div class="stat">
        <dt class="stat__label">${esc(s.label)}</dt>
        <dd class="stat__value" data-count="${esc(s.value)}">${esc(s.value)}</dd>
      </div>`,
    )
    .join('');

  const timeline = n.origin.timeline
    .map(
      (item) => `
      <li class="tl__item">
        <span class="tl__node" aria-hidden="true"></span>
        <p class="tl__year">${esc(item.year)}</p>
        <h4 class="tl__title">${esc(item.title)}</h4>
        <p class="tl__text">${esc(item.text)}</p>
      </li>`,
    )
    .join('');

  const doing = n.whatWeDo.items
    .map((item) => `<li class="mini"><h4 class="mini__title">${esc(item.title)}</h4><p>${esc(item.text)}</p></li>`)
    .join('');
  const areas = n.whatWeDo.areas.map((a) => `<li class="tag">${esc(a)}</li>`).join('');

  const ceiba = n.ceiba;
  const ceibaImages = ceiba.images
    .map((src) => zoom(src, img(src, ''), { label: `${t.viewImage}: ${ceiba.title}`, group: 'red-ceiba', className: 'thumb' }))
    .join('');

  // the founders, placed like the seeds of the mark
  const founders = n.founders;
  const withBio = founders.filter((f) => f.bio).length;
  const spots = phyllotaxisPoints(founders.length, { radius: 0.445, cx: 0.5, cy: 0.5, rotation: -1.92 });
  const seeds = founders
    .map((f, i) => {
      const p = spots[i];
      const size = 8.6 + 3.2 * p.distance;
      return `
      <li class="seed ${f.bio ? 'seed--bio' : ''} ${p.x < 0.4 ? 'seed--l' : p.x > 0.6 ? 'seed--r' : ''}" style="--x:${(p.x * 100).toFixed(2)}%;--y:${(p.y * 100).toFixed(2)}%;--s:${size.toFixed(2)}%;--i:${i}">
        <button type="button" class="seed__btn" data-open="persona-${esc(f.id)}" aria-label="${esc(f.name)}${f.bio ? `, ${esc(t.hasBio)}` : ''}">
          ${img(f.image, '')}
        </button>
        <span class="seed__name" aria-hidden="true">${esc(f.name)}</span>
      </li>`;
    })
    .join('');
  const founderList = founders
    .map(
      (f) => `
      <li>
        <button type="button" class="namelink" data-open="persona-${esc(f.id)}">${esc(f.name)}${f.bio ? `<span class="dot-bio" title="${esc(t.hasBio)}"><span class="visually-hidden"> (${esc(t.hasBio)})</span></span>` : ''}</button>
        ${f.country ? `<span class="namelink__meta">${esc(f.country)}</span>` : ''}
      </li>`,
    )
    .join('');

  const h = c.harmony;
  const event = c.events.featured.find((e) => e.id === h.relatedEvent);

  return `
  ${threshold(ctx, 2, { title: n.title, lede: n.lede })}
  <div class="chapter__body">
    <div class="split split--wide">
      ${block({ className: 'prose', body: paras(n.body) })}
      ${block({
        title: t.inFigures,
        className: 'stats-block',
        body: `<dl class="stats">${stats}</dl><p class="fine">${esc(t.figuresSource)}</p>`,
      })}
    </div>

    <section class="block plate origin" id="red-origen" data-reveal>
      <div class="origin__text">
        <h3 class="block__title">${esc(n.origin.title)}</h3>
        <figure class="origin__fig">${zoom(n.origin.image, img(n.origin.image, ''), { label: `${t.viewImage}: ${n.origin.title}`, group: 'red-origen', className: 'zoom--fill' })}</figure>
        ${foldedParas(n.origin.body, t, { keep: 1 })}
        <p class="fine">${zoom(n.map.image, `${icon('pin', 16)} ${esc(t.mapOf2019)}: ${esc(n.map.caption)}`, { group: 'red-origen' })}</p>
      </div>
      <div class="origin__time">
        <h4 class="mono-label">${esc(t.timeline)}</h4>
        <ol class="tl" role="list" data-timeline>${timeline}</ol>
      </div>
    </section>

    <section class="block plate doing" id="red-que-hacemos" data-reveal>
      <div class="doing__head">
        <h3 class="block__title">${esc(n.whatWeDo.title)}</h3>
        <p class="block__lede">${esc(n.whatWeDo.lede)}</p>
      </div>
      <ul class="minis" role="list">${doing}</ul>
      <div class="doing__areas">
        <h4 class="mono-label">${esc(n.whatWeDo.areasTitle)}</h4>
        <ul class="tags" role="list">${areas}</ul>
      </div>
    </section>

    <section class="block plate ceiba" id="red-ceiba" data-reveal>
      <div class="ceiba__text">
        <p class="mono-label">${esc(t.seat)} · ${esc(ceiba.place.city)}, ${esc(ceiba.place.country)}</p>
        <h3 class="block__title">${esc(ceiba.title)}</h3>
        <p class="ceiba__name">${esc(ceiba.name)}</p>
        <p class="block__lede">${esc(ceiba.lede)}</p>
        ${foldedParas(ceiba.body, t, { keep: 1 })}
        <dl class="facts">
          <div><dt>${esc(ctx.ui.institution)}</dt><dd>${esc(ceiba.place.institution)}</dd></div>
          <div><dt>${esc(t.leadBy)}</dt><dd>${esc(ceiba.lead)}</dd></div>
        </dl>
      </div>
      <div class="ceiba__gallery">${ceibaImages}</div>
    </section>

    <section class="block founders" id="red-fundadores" data-reveal>
      <div class="founders__head plate">
        <h3 class="block__title">${esc(t.foundersTitle)}</h3>
        <p class="block__lede">${esc(t.foundersLede(founders.length, withBio))}</p>
        <h4 class="mono-label">${esc(t.foundersList)}</h4>
        <ol class="names" role="list">${founderList}</ol>
      </div>
      <div class="founders__seeds">
        <ol class="seedhead" role="list" aria-label="${esc(t.foundersTitle)}">${seeds}</ol>
      </div>
    </section>

    <section class="block plate harmony" id="armonia" data-reveal>
      <div class="harmony__text">
        <h3 class="block__title">${esc(h.title)}</h3>
        <p class="block__lede">${esc(h.lede)}</p>
        ${foldedParas(h.body, t, { keep: 1 })}
        <ul class="linklist" role="list">${h.links.map((l) => `<li>${link(l.url, l.label, { t })}</li>`).join('')}</ul>
      </div>
      <aside class="harmony__card">
        <p class="mono-label">${esc(t.highlight)} · <time datetime="${esc(h.highlight.date)}">${esc(niceDate(h.highlight.date, lang))}</time></p>
        <h4>${esc(h.highlight.title)}</h4>
        <p>${esc(h.highlight.text)}</p>
        <p>${link(h.highlight.video, `${icon('play2', 18)} ${esc(ctx.ui.watchVideo)}`, { t, raw: true, className: 'btn btn--ghost' })}</p>
        ${
          event
            ? `<p class="harmony__event"><span class="mono-label">${esc(t.relatedEvent)}</span>
               <a href="#evento-mar-cantabrico" data-open="evento-mar-cantabrico" class="arrowlink">${esc(event.title)} ${icon('arrow', 16)}</a></p>`
            : ''
        }
      </aside>
    </section>
  </div>`;
}
