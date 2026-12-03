/** 2 · Biomímesis: what it is, three principles, patterns, five success cases. */
import { esc, icon, img, link, zoom, shown, foldedParas } from '../util.js';
import { threshold, block } from './common.js';
// a case told by a video alone still shows a picture: a frame of that video (youtube.com/watch?v=y4ljuXPaJ3w, The Nature Conservancy), kept with the site
import naturePoster from '../assets/case-soluciones-naturaleza.jpg';

const POSTERS = { y4ljuXPaJ3w: naturePoster };
const videoId = (url) => (url && /[?&]v=([\w-]{6,})/.exec(url)?.[1]) || null;

/**
 * The picture of a case, shown whole over a blurred fill of itself; a video's frame when it has no picture.
 * The picture opens in the lightbox (the cases are one gallery); a video's frame plays its video there.
 */
function caseMedia(k, ctx) {
  const { t, ui } = ctx;
  const poster = k.image || POSTERS[videoId(k.video)] || null;
  if (!poster) return `<div class="case__media case__media--none"><span class="case__glyph" aria-hidden="true">${icon('play2', 44)}</span></div>`;
  const cover = `style="--cover: url('${esc(shown(poster))}')"`;
  if (k.image) return `<div class="case__media" ${cover}>${zoom(k.image, img(k.image, ''), { label: `${t.viewImage}: ${k.title}`, group: 'biomimesis-casos', className: 'zoom--fill' })}</div>`;
  const play = `<span class="case__play" aria-hidden="true">${icon('play2', 34)}</span>`;
  return `<div class="case__media" ${cover}><a class="zoom--fill" href="${esc(k.video)}" data-lightbox>${img(poster, '')}${play}<span class="visually-hidden">${esc(ui.watchVideo)}: ${esc(k.title)}</span></a></div>`;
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
        <div class="lens__img">${zoom(f.image, img(f.image, ''), { label: `${t.viewImage}: ${f.caption}`, group: 'biomimesis-figuras', className: 'zoom--fill' })}</div>
        <figcaption>${esc(f.caption)}</figcaption>
      </figure>`,
    )
    .join('');
  const cases = b.cases
    .map(
      (k, i) => `
      <li class="case" id="caso-${k.id}">
        ${caseMedia(k, ctx)}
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
