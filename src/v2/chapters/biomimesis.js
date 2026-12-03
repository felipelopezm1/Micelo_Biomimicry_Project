/** 2 · Biomímesis: what it is, three principles, patterns, five success cases. */
import { esc, icon, img, link, foldedParas } from '../util.js';
import { threshold, block } from './common.js';
// a case told by a video alone still shows a picture: a frame of that video (youtube.com/watch?v=y4ljuXPaJ3w, The Nature Conservancy), kept with the site
import naturePoster from '../assets/case-soluciones-naturaleza.jpg';

const POSTERS = { y4ljuXPaJ3w: naturePoster };
const videoId = (url) => (url && /[?&]v=([\w-]{6,})/.exec(url)?.[1]) || null;

/** The picture of a case, shown whole over a blurred fill of itself; a video's frame when it has no picture. */
function caseMedia(k) {
  const poster = k.image || POSTERS[videoId(k.video)] || null;
  if (!poster) return `<div class="case__media case__media--none"><span class="case__glyph" aria-hidden="true">${icon('play2', 44)}</span></div>`;
  const play = !k.image && k.video ? `<span class="case__play" aria-hidden="true">${icon('play2', 34)}</span>` : '';
  return `<div class="case__media" style="--cover: url('${esc(poster)}')">${img(poster, '')}${play}</div>`;
}

export function html(ctx) {
  const { c, t } = ctx;
  const b = c.biomimesis;
  const principles = b.principles
    .map(
      (p, i) => `
      <li class="principle">
        <span class="principle__node" aria-hidden="true">${i + 1}</span>
        <h4 class="principle__title">${esc(p.title)}</h4>
        <p>${esc(p.text)}</p>
      </li>`,
    )
    .join('');
  const figures = b.figures
    .map(
      (f) => `
      <figure class="lens">
        <div class="lens__img">${img(f.image, '')}</div>
        <figcaption>${esc(f.caption)}</figcaption>
      </figure>`,
    )
    .join('');
  const cases = b.cases
    .map(
      (k, i) => `
      <li class="case" id="caso-${k.id}">
        ${caseMedia(k)}
        <div class="case__text">
          <p class="mono-label">${esc(t.caseOf(i + 1, b.cases.length))}</p>
          <h4 class="case__title">${esc(k.title)}</h4>
          <p>${esc(k.text)}</p>
          ${k.video ? `<p class="case__link">${link(k.video, `${icon('play2', 18)} ${esc(ctx.ui.watchVideo)}`, { t, raw: true, className: 'btn btn--ghost' })}</p>` : ''}
        </div>
      </li>`,
    )
    .join('');

  return `
  ${threshold(ctx, 1, { title: b.title, lede: b.lede })}
  <div class="chapter__body">
    <div class="split">
      ${block({ className: 'prose', body: foldedParas(b.body, t, { keep: 2 }) })}
      ${block({
        title: t.principles,
        className: 'principles-block',
        body: `<ol class="principles" role="list">${principles}</ol>`,
      })}
    </div>
    ${block({ title: t.figures, className: 'figures-block', plate: false, body: `<div class="lenses">${figures}</div>` })}
  </div>
  <div class="hscroll" data-hscroll id="casos">
    <div class="hscroll__head">
      <h3 class="hscroll__title">${esc(b.casesTitle)}</h3>
      <p class="hscroll__lede">${esc(b.casesLede)}</p>
      <p class="hscroll__hint mono-label">${icon('arrow', 16)} ${esc(t.casesHint)}</p>
    </div>
    <ol class="hscroll__track cases" role="list">${cases}</ol>
  </div>`;
}
