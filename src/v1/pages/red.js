/** v1 · La Red: origin and timeline, what we do, CEIBA, the founders, harmony with Nature. */
import { h, icon, pad2 } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, figure, gallery, portrait, personPanel, more } from '../parts.js';
import { timeline, bindTimelines } from '../timeline.js';
import { bindGlossary, glossify, openPanel } from '../ui.js';

export const title = (ctx) => ctx.c.network.title;
export const description = (ctx) => ctx.c.network.lede;

export function render(ctx) {
  const { c, t } = ctx;
  const n = c.network;
  const seen = new Set();
  const g = (text) => glossify(text, c.glossary, seen);
  const index = [
    { id: 'origen', label: n.origin.title },
    { id: 'que-hacemos', label: n.whatWeDo.title },
    { id: 'ceiba', label: n.ceiba.title },
    { id: 'fundadores', label: c.ui.founders },
    { id: 'armonia', label: c.harmony.title },
  ];
  const withBio = n.founders.filter((f) => f.bio).length;
  return h`
  ${pageHead(ctx, { num: '02', eyebrow: t('red.eyebrow'), title: n.title, lede: g(n.lede), index, accent: 'teal', motif: { n: 144, family: 13, arms: [0, 5, 8] } })}

  <section class="sheet sheet--raised" data-reveal>
    <div class="split split--read">
      ${sectionHead({ title: t('red.why') })}
      <div class="prose prose--lead">${n.body.map((p, i) => h`<p class="${i === 0 ? 'prose__first' : ''}">${g(p)}</p>`)}</div>
    </div>
  </section>

  <section class="sheet" id="origen" data-chapter="${index[0].label}" data-reveal>
    ${sectionHead({ num: '01', title: n.origin.title, lede: t('red.origin.lede') })}
    ${timeline({
      id: 'historia',
      label: t('red.timeline.label'),
      t,
      selected: 0,
      items: n.origin.timeline.map((e) => ({
        year: e.year,
        panel: h`<p class="tl__big" aria-hidden="true">${e.year}</p><div><h3 class="tl__title">${e.title}</h3><p>${e.text}</p></div>`,
      })),
    })}
    <div class="split split--media">
      <div class="prose">${n.origin.body.map((p) => h`<p>${g(p)}</p>`)}</div>
      ${figure({ image: n.origin.image, alt: `${n.origin.title} · ${n.title}` })}
    </div>
  </section>

  <section class="sheet sheet--raised" id="que-hacemos" data-chapter="${index[1].label}" data-reveal>
    <div class="split split--media split--flip">
      <div>
        ${sectionHead({ num: '02', title: n.whatWeDo.title, lede: g(n.whatWeDo.lede) })}
      </div>
      ${figure({ image: n.whatWeDo.image, alt: n.whatWeDo.title })}
    </div>
    <ol class="deeds" role="list">
      ${n.whatWeDo.items.map((item, i) => h`<li class="deed"><span class="deed__n" aria-hidden="true">${pad2(i + 1)}</span><h3 class="deed__title">${item.title}</h3><p>${g(item.text)}</p></li>`)}
    </ol>
    <div class="areas">
      <div>
        <h3 class="areas__title">${n.whatWeDo.areasTitle}</h3>
        <ul class="areas__list" role="list">${n.whatWeDo.areas.map((a) => h`<li>${g(a)}</li>`)}</ul>
        <p>${more(href('nucleos'), t('red.nuclei.more'))}</p>
      </div>
      ${figure({ image: n.whatWeDo.areasImage, alt: n.whatWeDo.areasTitle, cls: 'figure--plain' })}
    </div>
  </section>

  <section class="sheet sheet--wash-moss" id="ceiba" data-chapter="${index[2].label}" data-reveal>
    <div class="split">
      <div>
        ${sectionHead({ num: '03', eyebrow: n.ceiba.title, title: n.ceiba.name, lede: g(n.ceiba.lede) })}
        <dl class="facts">
          <div><dt>${c.ui.institution}</dt><dd>${n.ceiba.place.institution}</dd></div>
          <div><dt>${c.ui.place}</dt><dd>${n.ceiba.place.city}, ${n.ceiba.place.country}</dd></div>
          <div><dt>${t('red.ceiba.lead')}</dt><dd>${n.ceiba.lead}</dd></div>
        </dl>
      </div>
      <div class="prose">${n.ceiba.body.map((p) => h`<p>${g(p)}</p>`)}</div>
    </div>
    ${gallery(n.ceiba.images, { label: n.ceiba.title, ctx, group: 'ceiba' })}
  </section>

  <section class="sheet" id="fundadores" data-chapter="${index[3].label}" data-reveal>
    ${sectionHead({ num: '04', title: c.ui.memberGroups.founder, lede: `${n.founders.length} ${t('red.founders.lede')} ${withBio} ${t('red.founders.bio')}` })}
    <ul class="people people--founders" role="list">
      ${n.founders.map((f, i) => {
        // a founder without a biography is not a button: the portrait opens large itself
        const body = h`${portrait(f, 'md', { open: !f.bio, group: 'fundadores' })}<span class="person__text"><span class="person__name">${f.name}</span>${f.role ? h`<span class="person__role">${f.role}</span>` : f.focus ? h`<span class="person__role">${f.focus}</span>` : ''}${f.country ? h`<span class="person__where">${f.country}</span>` : ''}</span>`;
        return f.bio
          ? h`<li><button type="button" class="person person--open" data-founder="${i}" aria-haspopup="dialog">${body}<span class="person__more">${icon('arrow', 15)}<span class="visually-hidden">${t('red.founders.open')}</span></span></button></li>`
          : h`<li><div class="person">${body}</div></li>`;
      })}
    </ul>
    <p class="sheet__foot">${more(href('miembros'), t('red.members.more'))}</p>
  </section>

  <section class="sheet sheet--wash-teal" id="armonia" data-chapter="${index[4].label}" data-reveal>
    <div class="split">
      ${sectionHead({ num: '05', title: c.harmony.title, lede: c.harmony.lede })}
      <div class="prose">
        <p>${g(c.harmony.body[0])}</p>
        <p>${more(href('armonia'), c.ui.readMore, 'btn btn--primary')}</p>
      </div>
    </div>
  </section>

  <section class="sheet sheet--raised" data-reveal>
    <div class="split split--media">
      <div>
        ${sectionHead({ eyebrow: c.ui.nav.universities, title: c.universities.title, lede: c.universities.lede })}
        <p>${more(href('universidades'), t('red.map.more'), 'btn btn--primary')}</p>
      </div>
      ${figure({ image: n.map.image, caption: n.map.caption })}
    </div>
  </section>`;
}

export function mount(root, ctx) {
  const { c, t } = ctx;
  bindGlossary(root, { glossary: c.glossary, t, glossaryHref: href('glosario') });
  bindTimelines(root);
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-founder]');
    if (!button) return;
    const f = c.network.founders[Number(button.dataset.founder)];
    openPanel(personPanel({ ...f, group: 'founder' }, ctx), { label: f.name, closeLabel: c.ui.close });
  });
}
