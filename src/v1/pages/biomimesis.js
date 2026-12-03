/** v1 · Biomímesis: what it is, its three principles, the figures and five success cases. */
import { h, icon, pad2 } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, figure, more } from '../parts.js';
import { bindZoom, bindGlossary, glossify } from '../ui.js';

export const title = (ctx) => ctx.c.biomimesis.title;
export const description = (ctx) => ctx.c.biomimesis.lede;

export function render(ctx) {
  const { c, t } = ctx;
  const b = c.biomimesis;
  const seen = new Set();
  const g = (text) => glossify(text, c.glossary, seen);
  const index = [
    { id: 'que-es', label: t('bio.what') },
    { id: 'principios', label: t('bio.principles') },
    { id: 'figuras', label: t('bio.figures') },
    { id: 'casos', label: b.casesTitle },
  ];
  const [lead, ...rest] = b.body;
  return h`
  ${pageHead(ctx, { num: '01', eyebrow: t('bio.eyebrow'), title: b.title, lede: g(b.lede), index, accent: 'moss', motif: { n: 233, family: 21, arms: [0, 8, 13] } })}

  <section class="sheet sheet--raised" id="que-es" data-chapter="${index[0].label}" data-reveal>
    <div class="split split--read">
      ${sectionHead({ num: '01', title: index[0].label })}
      <div class="prose prose--lead">
        <p class="prose__first">${g(lead)}</p>
        ${rest.map((p) => h`<p>${g(p)}</p>`)}
      </div>
    </div>
  </section>

  <section class="sheet sheet--wash-moss" id="principios" data-chapter="${index[1].label}" data-reveal>
    ${sectionHead({ num: '02', title: t('bio.principles.title'), lede: g(t('bio.principles.lede')) })}
    <ol class="principles principles--big" role="list">
      ${b.principles.map(
        (p, i) => h`
        <li class="principle principle--${['pollen', 'moss', 'teal'][i % 3]}" id="${p.id}">
          <span class="principle__n" aria-hidden="true">${pad2(i + 1)}</span>
          <h3 class="principle__title">${p.title}</h3>
          <p>${g(p.text)}</p>
        </li>`,
      )}
    </ol>
  </section>

  <section class="sheet" id="figuras" data-chapter="${index[2].label}" data-reveal>
    ${sectionHead({ num: '03', title: t('bio.figures.title') })}
    <div class="figures">
      ${b.figures.map((f) => figure({ image: f.image, caption: f.caption }))}
    </div>
  </section>

  <section class="sheet sheet--raised" id="casos" data-chapter="${index[3].label}" data-reveal>
    ${sectionHead({ num: '04', title: b.casesTitle, lede: g(b.casesLede) })}
    <ol class="cases" role="list">
      ${b.cases.map(
        (k, i) => h`
        <li class="case" id="${k.id}">
          <div class="case__media">
            ${
              k.image
                ? h`<a href="${k.image}" data-zoom data-alt="${k.title}"><img src="${k.image}" alt="${k.title}" loading="lazy" decoding="async" /></a>`
                : h`<div class="case__blank" aria-hidden="true">${icon('play', 28)}</div>`
            }
          </div>
          <div class="case__body">
            <p class="case__n" aria-hidden="true">${t('bio.case')} ${pad2(i + 1)}</p>
            <h3 class="case__title">${k.title}</h3>
            <p>${g(k.text)}</p>
            ${k.video ? h`<p><a class="btn btn--quiet btn--sm is-external" href="${k.video}" target="_blank" rel="noopener noreferrer">${icon('play', 15)}<span>${c.ui.watchVideo}</span><span class="visually-hidden"> (${c.ui.external})</span></a></p>` : ''}
          </div>
        </li>`,
      )}
    </ol>
  </section>

  <nav class="next" aria-label="${t('next.label')}" data-reveal>
    <a class="next__a" href="${href('red')}"><span class="next__k">${t('next')}</span><span class="next__t">${c.network.title}</span>${icon('arrow', 22)}</a>
    <a class="next__a" href="${href('glosario')}"><span class="next__k">${t('next.also')}</span><span class="next__t">${c.ui.nav.glossary}</span>${icon('arrow', 22)}</a>
  </nav>`;
}

export function mount(root, ctx) {
  bindZoom(root, { closeLabel: ctx.c.ui.close });
  bindGlossary(root, { glossary: ctx.c.glossary, t: ctx.t, glossaryHref: href('glosario') });
}
