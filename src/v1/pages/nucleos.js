/** v1 · Núcleos bioinspirados: the eight working groups, each with its own anchor. */
import { h, icon, pad2 } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, figure, gallery, linkList, more } from '../parts.js';
import { bindGlossary, glossify } from '../ui.js';

export const title = (ctx) => ctx.c.ui.nav.nuclei;
export const description = (ctx) => ctx.t('nuclei.lede');

const TONES = ['pollen', 'spore', 'moss', 'teal', 'spore', 'pollen', 'teal', 'moss'];

export function render(ctx) {
  const { c, t } = ctx;
  const seen = new Set();
  const g = (text) => glossify(text, c.glossary, seen);
  return h`
  ${pageHead(ctx, {
    num: '04',
    eyebrow: t('nuclei.eyebrow'),
    title: c.ui.nav.nuclei,
    lede: g(t('nuclei.lede')),
    accent: 'spore',
    motif: { n: 89, family: 8, arms: [0, 1, 2, 3, 4, 5, 6, 7] },
  })}

  <nav class="sheet sheet--raised" aria-label="${t('nuclei.index')}" data-reveal>
    <ol class="nuclei-index" role="list">
      ${c.nuclei.map(
        (n, i) => h`
        <li class="nucleus-tile nucleus-tile--${TONES[i % TONES.length]}">
          <a href="#${n.id}">
            <span class="nucleus-tile__n" aria-hidden="true">${pad2(i + 1)}</span>
            <span class="nucleus-tile__short">${n.shortName}</span>
            <span class="nucleus-tile__name">${n.name}</span>
            <span class="nucleus-tile__arrow" aria-hidden="true">${icon('down', 18)}</span>
          </a>
        </li>`,
      )}
    </ol>
  </nav>

  ${c.nuclei.map((n, i) => {
    const tone = TONES[i % TONES.length];
    const media = n.image ? figure({ image: n.image, alt: n.name, group: `nucleo-${n.id}` }) : '';
    return h`
    <section class="sheet nucleus nucleus--${tone}${i % 2 ? ' sheet--raised' : ''}" id="${n.id}" data-chapter="${n.shortName}" data-reveal>
      <div class="nucleus__head${media ? ' has-media' : ''}">
        <div>
          <p class="eyebrow eyebrow--${tone}"><span class="eyebrow__num">${pad2(i + 1)}</span><span>${n.shortName}</span></p>
          <h2 class="nucleus__name">${n.name}</h2>
          <p class="lede">${g(n.summary)}</p>
        </div>
        ${media}
      </div>
      ${n.body.length ? h`<div class="prose prose--cols">${n.body.map((p) => h`<p>${g(p)}</p>`)}</div>` : ''}
      ${gallery(n.images, { label: n.name, ctx, group: `nucleo-${n.id}` })}
      ${n.videos.length ? h`<div class="nucleus__videos"><h3 class="minor-title">${t('nuclei.videos')}</h3>${linkList(n.videos.map((v) => ({ label: v.title, url: v.url })), ctx, '', { group: `nucleo-${n.id}-videos` })}</div>` : ''}
    </section>`;
  })}

  <nav class="next" aria-label="${t('next.label')}" data-reveal>
    <a class="next__a" href="${href('miembros')}"><span class="next__k">${t('next')}</span><span class="next__t">${c.members.title}</span>${icon('arrow', 22)}</a>
    <a class="next__a" href="${href('publicaciones')}"><span class="next__k">${t('next.also')}</span><span class="next__t">${c.publications.journal.title}</span>${icon('arrow', 22)}</a>
  </nav>`;
}

export function mount(root, ctx) {
  bindGlossary(root, { glossary: ctx.c.glossary, t: ctx.t, glossaryHref: href('glosario') });
}
