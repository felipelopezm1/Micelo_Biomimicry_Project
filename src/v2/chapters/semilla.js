/** 1 · Semilla: the hero. The seed-head logo is drawn by the network canvas beside it. */
import { esc, icon } from '../util.js';
import { CHAPTER_LIST, TARGETS } from '../strings.js';

export function html(ctx) {
  const { c, t } = ctx;
  const hero = c.hero;
  const event = c.events.featured[0];
  const cta = hero.cta
    .map(
      (item, i) =>
        `<a class="btn ${i === 0 ? 'btn--primary' : ''}" href="#${TARGETS[item.target] || item.target}">${esc(item.label)}</a>`,
    )
    .join('');
  return `
  <div class="hero">
    <div class="hero__text">
      <p class="eyebrow"><span class="eyebrow__num">01</span><span class="eyebrow__of" aria-hidden="true">/ ${CHAPTER_LIST.length}</span><span class="eyebrow__name">${esc(hero.kicker)}</span></p>
      <h1 class="hero__title" id="semilla-titulo">${esc(hero.title)}</h1>
      <p class="hero__lede">${esc(hero.lede)}</p>
      <div class="hero__cta">${cta}</div>
      <p class="hero__tagline">${esc(c.meta.tagline)}</p>
    </div>
    <div class="hero__seed" aria-hidden="true"><span class="hero__halo" data-breath></span></div>
    <div class="hero__foot">
      ${
        event
          ? `<a class="ticket" href="#evento-mar-cantabrico" data-open="evento-mar-cantabrico">
              <span class="ticket__tag">${esc(t.heroFeatured)}</span>
              <span class="ticket__title">${esc(event.title)}</span>
              <span class="ticket__meta">${esc(event.dateLabel)} · ${esc(event.place.city)}</span>
              ${icon('arrow', 18)}
            </a>`
          : ''
      }
      <div class="hero__doors">
        <a class="door door--small" href="#universidades">${esc(t.heroMap)}</a>
        <a class="door" href="#biomimesis"><span>${esc(t.heroWalk)}</span>${icon('down', 22)}</a>
      </div>
    </div>
    <p class="caption hero__caption"><span class="caption__dot" aria-hidden="true"></span>${esc(t.heroCaption)}</p>
  </div>`;
}
