/**
 * v3 · Bosque: the ten chapters as HTML. The same DOM serves the forest
 * (plates over the scene) and the reading mode (a plain document): only the
 * styles change. Every string comes from the content file `c` or from the
 * interface strings `s`.
 */
import { CHAPTERS, TARGETS } from './strings.js';
import { esc, link, paras, img, pic, mediaLink, fmtDate, flatInstitutions, initials } from './util.js';

const two = (n) => String(n).padStart(2, '0');

function eyebrow(s, id, index) {
  const ch = s.chapters[id];
  return `<p class="eyebrow"><span class="eyebrow__num" aria-hidden="true">${two(index + 1)}</span><span class="eyebrow__place">${esc(ch.place)}</span><span class="eyebrow__sep" aria-hidden="true">·</span><span class="eyebrow__label">${esc(ch.label)}</span><span class="eyebrow__hour">${esc(ch.hour)}</span></p>`;
}

const plate = (inner, { id = '', cls = '', wide = false } = {}) =>
  `<article class="plate${wide ? ' plate--wide' : ''}${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}>${inner}</article>`;

/** paragraphs: the first `keep` shown, the rest behind "Leer más" (opened in reading mode) */
function foldedParas(list, s, keep = 1) {
  if (!list || !list.length) return '';
  if (list.length <= keep) return paras(list);
  return `${paras(list.slice(0, keep))}<details class="more"><summary>${esc(s.more)}</summary>${paras(list.slice(keep))}</details>`;
}

const panelLink = (hash, label, cls = 'btn') => `<a class="${cls} js-panel" href="#${esc(hash)}">${esc(label)}</a>`;

/* ------------------------------------------------------------------ 1 dawn */

function chAmanecer(c, s, lang) {
  const { hero, meta } = c;
  const ctas = hero.cta
    .map((cta, i) => `<a class="btn${i ? ' btn--ghost' : ''}" href="#${TARGETS[cta.target] || 'la-ceiba'}">${esc(cta.label)}</a>`)
    .join('');
  const toc = CHAPTERS.map((ch, i) => {
    const t = s.chapters[ch.id];
    return `<li><a href="#${ch.id}"><span class="toc__num" aria-hidden="true">${two(i + 1)}</span><span class="toc__place">${esc(t.place)}</span><span class="toc__label">${esc(t.label)}</span></a></li>`;
  }).join('');
  return (
    plate(
      `${eyebrow(s, 'amanecer', 0)}
      <p class="kicker">${esc(hero.kicker)}</p>
      <h1 class="hero-title" id="amanecer-title">${esc(hero.title)}</h1>
      <p class="lede">${esc(hero.lede)}</p>
      <p class="cta-row">${ctas}</p>
      <p class="hero-mode"><button type="button" class="hero-mode__btn" data-skip><span class="mode-toggle__icon" aria-hidden="true"></span><span data-skip-label>${esc(s.skipWalk)}</span></button></p>
      <p class="scroll-hint" data-forest-only><span class="scroll-hint__mark" aria-hidden="true"></span>${esc(s.scrollHint)}</p>`,
      { cls: 'plate--hero' },
    ) +
    plate(
      `<h2 class="plate__title">${esc(s.letterTitle)}</h2>
      <blockquote class="tagline">${esc(meta.tagline)}</blockquote>
      <p>${esc(meta.description)}</p>
      <h3 class="plate__sub">${esc(s.tocTitle)}</h3>
      <ol class="toc" role="list">${toc}</ol>`,
      { id: 'carta' },
    )
  );
}

/* ------------------------------------------------------------ 2 biomimesis */

function chBiomimesis(c, s) {
  const b = c.biomimesis;
  const principles = b.principles
    .map(
      (p, i) =>
        `<li class="principle principle--${i}"><span class="principle__dot" aria-hidden="true"></span><h4>${esc(p.title)}</h4><p>${esc(p.text)}</p></li>`,
    )
    .join('');
  const figures = b.figures
    .map((f) => `<figure class="fig">${pic(f.image, `${s.zoom}: ${f.caption}`)}<figcaption>${esc(f.caption)}</figcaption></figure>`)
    .join('');
  const cases = b.cases
    .map(
      (k) => `<details class="case" id="caso-${esc(k.id)}">
        <summary><span class="case__title">${esc(k.title)}</span></summary>
        <div class="case__body">${k.image ? pic(k.image, `${s.zoom}: ${k.title}`, { cls: 'case__img' }) : ''}<p>${esc(k.text)}</p>${
          k.video ? `<p>${mediaLink(k.video, c.ui.watchVideo, { s, cls: 'textlink' })}</p>` : ''
        }</div>
      </details>`,
    )
    .join('');
  return (
    plate(
      `${eyebrow(s, 'biomimesis', 1)}
      <h2 class="chapter-title" id="biomimesis-title">${esc(b.title)}</h2>
      <p class="lede">${esc(b.lede)}</p>
      ${foldedParas(b.body, s, 1)}`,
    ) +
    plate(`<h3 class="plate__title">${esc(s.principlesTitle)}</h3><ul class="principles" role="list">${principles}</ul>`, { id: 'principios' }) +
    plate(`<h3 class="plate__title">${esc(s.figuresTitle)}</h3><div class="figs">${figures}</div>`, { id: 'patrones', wide: true }) +
    plate(`<h3 class="plate__title">${esc(b.casesTitle)}</h3><p>${esc(b.casesLede)}</p><div class="cases">${cases}</div>`, { id: 'casos' })
  );
}

/* --------------------------------------------------------------- 3 la ceiba */

function chCeiba(c, s, lang) {
  const n = c.network;
  const stats = n.stats.map((st) => `<li><strong>${esc(st.value)}</strong><span>${esc(st.label)}</span></li>`).join('');
  const timeline = n.origin.timeline
    .map((t) => `<li><span class="tl__year">${esc(t.year)}</span><div><h4>${esc(t.title)}</h4><p>${esc(t.text)}</p></div></li>`)
    .join('');
  const items = n.whatWeDo.items.map((it) => `<li><h4>${esc(it.title)}</h4><p>${esc(it.text)}</p></li>`).join('');
  const areas = n.whatWeDo.areas.map((a) => `<li>${esc(a)}</li>`).join('');
  const ceibaImgs = n.ceiba.images.map((src, i) => pic(src, `${s.zoom}: ${n.ceiba.name} (${i + 1})`)).join('');
  const faces = n.founders
    .slice(0, 9)
    .map((p) =>
      p.image
        ? `<li>${pic(p.image, `${s.zoom}: ${p.name}`, { cls: 'face', w: 96, h: 96, wrap: 'lb-pic--face' })}</li>`
        : `<li><span class="face face--blank">${esc(initials(p.name))}</span><span class="visually-hidden">${esc(p.name)}</span></li>`,
    )
    .join('');
  const h = c.harmony;
  const related = c.events.featured.find((e) => e.id === h.relatedEvent);
  return (
    plate(
      `${eyebrow(s, 'la-ceiba', 2)}
      <h2 class="chapter-title" id="la-ceiba-title">${esc(n.title)}</h2>
      <p class="lede">${esc(n.lede)}</p>
      ${foldedParas(n.body, s, 1)}`,
    ) +
    plate(
      `<h3 class="plate__title">${esc(s.statsTitle)}</h3>
      <ul class="stats" role="list">${stats}</ul>
      <p class="note">${esc(s.statsNote)}</p>`,
      { id: 'cifras' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(n.origin.title)}</h3>
      ${pic(n.origin.image, `${s.zoom}: ${n.origin.title}`, { cls: 'plate__img' })}
      ${foldedParas(n.origin.body, s, 1)}
      <h4 class="plate__sub">${esc(s.timelineTitle)}</h4>
      <ol class="timeline" role="list">${timeline}</ol>
      <figure class="fig fig--map">${pic(n.map.image, `${s.zoom}: ${n.map.caption}`)}<figcaption>${esc(n.map.caption)} ${esc(s.mapHistoric)}</figcaption></figure>`,
      { id: 'origen' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(n.whatWeDo.title)}</h3>
      <p class="lede lede--small">${esc(n.whatWeDo.lede)}</p>
      <ul class="does" role="list">${items}</ul>
      <h4 class="plate__sub">${esc(n.whatWeDo.areasTitle)}</h4>
      <ul class="chips" role="list">${areas}</ul>`,
      { id: 'que-hacemos' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(n.ceiba.title)}</h3>
      <p class="kicker">${esc(n.ceiba.name)}</p>
      <p class="lede lede--small">${esc(n.ceiba.lede)}</p>
      ${foldedParas(n.ceiba.body, s, 1)}
      <dl class="facts">
        <div><dt>${esc(s.ceibaPlace)}</dt><dd>${esc(n.ceiba.place.institution)}, ${esc(n.ceiba.place.city)} (${esc(n.ceiba.place.country)})</dd></div>
        <div><dt>${esc(s.ceibaLead)}</dt><dd>${esc(n.ceiba.lead)}</dd></div>
      </dl>
      <div class="gallery">${ceibaImgs}</div>`,
      { id: 'ceiba-centro' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(s.foundersTitle)}</h3>
      <p>${esc(s.foundersLede)}</p>
      <ul class="faces" role="list">${faces}</ul>
      <p class="cta-row">${panelLink('panel-fundadores', s.foundersOpen(n.founders.length))}</p>`,
      { id: 'fundadores' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(h.title)}</h3>
      <p class="lede lede--small">${esc(h.lede)}</p>
      ${foldedParas(h.body, s, 1)}
      <div class="callout">
        <h4>${esc(h.highlight.title)}</h4>
        <p class="meta">${esc(fmtDate(h.highlight.date, lang))}</p>
        <p>${esc(h.highlight.text)}</p>
        <p>${mediaLink(h.highlight.video, c.ui.watchVideo, { s, cls: 'textlink' })}</p>
      </div>
      <ul class="links" role="list">${h.links.map((l) => `<li>${mediaLink(l.url, l.label, { s, cls: 'textlink' })}</li>`).join('')}</ul>
      ${
        related
          ? `<p class="related"><span class="meta">${esc(s.relatedEvent)}</span> <a class="textlink js-panel" href="#evento-mar-cantabrico">${esc(related.title)}</a></p>`
          : ''
      }`,
      { id: 'armonia' },
    )
  );
}

/* ------------------------------------------------------------ 4 underground */

export const REGION_TONE = { europa: 'teal', 'america-latina': 'moss', asia: 'spore', oceania: 'pollen', africa: 'moon' };

function chBajoTierra(c, s) {
  const u = c.universities;
  const all = flatInstitutions(u);
  const countries = u.regions.reduce((n, r) => n + r.countries.length, 0);
  const basisUsed = new Set(all.map((i) => i.basis));
  const regions = u.regions
    .map((r, ri) => {
      const count = r.countries.reduce((n, k) => n + k.institutions.length, 0);
      const list = r.countries
        .map((k) => {
          if (k.pending) {
            return `<li class="country country--pending"><h4>${esc(k.name)} <span class="tag tag--pending">${esc(s.uniPending)}</span></h4><p class="note">${esc(s.uniPendingNote)}</p></li>`;
          }
          const insts = k.institutions
            .map(
              (i) =>
                `<li><a class="inst js-panel" href="#institucion-${esc(i.id)}" data-node="${esc(i.id)}">${esc(i.name)}</a><span class="inst__meta">${esc(
                  [i.city, s.uniTypes[i.type]].filter(Boolean).join(' · '),
                )}</span></li>`,
            )
            .join('');
          return `<li class="country"><h4>${esc(k.name)} <span class="count">${k.institutions.length}</span></h4><ul role="list" class="insts">${insts}</ul></li>`;
        })
        .join('');
      return `<details class="region region--${REGION_TONE[r.id] || 'moss'}" data-region="${esc(r.id)}"${ri < 1 ? ' open' : ''}>
        <summary><span class="region__dot" aria-hidden="true"></span><span class="region__name">${esc(r.name)}</span><span class="count">${count}</span></summary>
        ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
        <ul role="list" class="countries">${list}</ul>
      </details>`;
    })
    .join('');
  const basis = Object.entries(u.basisLabels)
    .filter(([key]) => basisUsed.has(key))
    .map(([, label]) => `<li>${esc(label)}</li>`)
    .join('');
  return (
    plate(
      `${eyebrow(s, 'bajo-tierra', 3)}
      <h2 class="chapter-title" id="bajo-tierra-title">${esc(u.title)}</h2>
      <p class="lede">${esc(u.lede)}</p>
      <p class="bigcount">${esc(s.uniCounts(u.regions.length, countries, all.length))}</p>
      <h3 class="plate__sub">${esc(s.uniLegendTitle)}</h3>
      <ul class="legend">${s.uniLegend.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`,
    ) +
    plate(
      `<h3 class="plate__title">${esc(s.uniListTitle)}</h3>
      <p class="note" data-forest-only>${esc(s.uniHighlightHint)}</p>
      <div class="regions">${regions}</div>
      <h4 class="plate__sub">${esc(s.uniBasisTitle)}</h4>
      <ul class="legend legend--small">${basis}</ul>`,
      { id: 'universidades' },
    )
  );
}

/* ----------------------------------------------------------------- 5 nuclei */

export const NUCLEUS_TONES = ['pollen', 'moss', 'teal', 'spore', 'pollen', 'moss', 'teal', 'spore'];

function chNucleos(c, s) {
  const list = c.nuclei
    .map(
      (n, i) => `<li><a class="nucleus nucleus--${NUCLEUS_TONES[i]} js-panel" href="#nucleo-${esc(n.id)}" data-hot="nucleo-${esc(n.id)}">
        <span class="nucleus__cap" aria-hidden="true"></span>
        <span class="nucleus__text"><strong>${esc(n.name)}</strong><span>${esc(n.summary)}</span></span>
      </a></li>`,
    )
    .join('');
  return plate(
    `${eyebrow(s, 'nucleos', 4)}
    <h2 class="chapter-title" id="nucleos-title">${esc(c.ui.nav.nuclei)}</h2>
    <p class="lede">${esc(s.nucleiLede)}</p>
    <ul class="nuclei" role="list">${list}</ul>`,
  );
}

/* ---------------------------------------------------------------- 6 members */

function chMiembros(c, s) {
  const m = c.members;
  const counts = m.groups
    .map((g) => {
      const n = m.people.filter((p) => p.group === g.id).length;
      return `<li><a class="js-panel" href="#panel-miembros/${esc(g.id)}"><strong>${n}</strong><span>${esc(g.name)}</span></a></li>`;
    })
    .join('');
  const pick = [0, 36, 40, 3, 52, 7, 60, 11, 75, 15, 90, 20].map((i) => m.people[i]).filter(Boolean);
  const faces = pick
    .map((p) =>
      p.image
        ? `<li>${pic(p.image, `${s.zoom}: ${p.name}`, { cls: 'face', w: 96, h: 96, wrap: 'lb-pic--face' })}</li>`
        : `<li><span class="face face--blank">${esc(initials(p.name))}</span><span class="visually-hidden">${esc(p.name)}</span></li>`,
    )
    .join('');
  const logos = m.institutions
    .slice(2, 14)
    .map((i) => `<li>${img(i.logo, i.name, { cls: 'logo' })}</li>`)
    .join('');
  return (
    plate(
      `${eyebrow(s, 'miembros', 5)}
      <h2 class="chapter-title" id="miembros-title">${esc(m.title)}</h2>
      <p class="lede">${esc(m.lede)}</p>
      <ul class="stats stats--links" role="list">${counts}</ul>
      <ul class="faces" role="list">${faces}</ul>
      <p class="cta-row">${panelLink('panel-miembros', s.membersOpen(m.people.length))}</p>`,
    ) +
    plate(
      `<h3 class="plate__title">${esc(s.institutionsTitle)}</h3>
      <ul class="logos" role="list">${logos}</ul>
      <p class="cta-row">${panelLink('panel-instituciones', s.institutionsOpen(m.institutions.length))}</p>
      <h4 class="plate__sub">${esc(s.joinTitle)}</h4>
      <p>${esc(m.join)}</p>
      <p class="cta-row"><a class="btn btn--ghost" href="#contacto">${esc(s.joinCta)}</a></p>`,
      { id: 'instituciones' },
    )
  );
}

/* ---------------------------------------------------------------- 7 library */

function chBiblioteca(c, s, lang) {
  const p = c.publications;
  const cats = p.categories
    .map((cat) => {
      const n = p.items.filter((it) => it.category === cat.id).length;
      return `<li><a class="chip js-panel" href="#panel-publicaciones/${esc(cat.id)}">${esc(cat.name)} <span class="count">${n}</span></a></li>`;
    })
    .join('');
  const latest = p.items.find((it) => it.category === 'revista');
  const shelfIds = ['tesauro-tomo-1', 'libro-vivir-en-armonia-2025', 'libro-fragmentos-universo-gaudiniano', 'revista-12'];
  const shelf = shelfIds
    .map((id) => p.items.find((it) => it.id === id))
    .filter(Boolean)
    .map(
      (it) =>
        `<li><a class="cover js-panel" href="#publicacion-${esc(it.id)}">${img(it.cover, '', { w: 120, h: 170 })}<span>${esc(it.title)}</span></a></li>`,
    )
    .join('');
  const j = p.journal;
  const letters = [...new Set(c.glossary.map((g) => g.letter))].join(' · ');
  const sample = c.glossary
    .slice(0, 4)
    .map((g) => `<li>${esc(g.term)}</li>`)
    .join('');
  return (
    plate(
      `${eyebrow(s, 'biblioteca', 6)}
      <h2 class="chapter-title" id="biblioteca-title">${esc(p.title)}</h2>
      <p class="lede">${esc(p.lede)}</p>
      <ul class="chips chips--links" role="list">${cats}</ul>
      <p class="cta-row">${panelLink('panel-publicaciones', s.pubsOpen(p.items.length))}</p>
      <h3 class="plate__sub">${esc(s.pubsShelf)}</h3>
      <ul class="shelf" role="list">${shelf}</ul>`,
    ) +
    plate(
      `<h3 class="plate__title">${esc(j.title)}</h3>
      <p class="kicker">${esc(j.subtitle)}</p>
      <p>${esc(j.description)}</p>
      <dl class="facts">
        <div><dt>ISSN</dt><dd>${esc(j.issn)}</dd></div>
        <div><dt>${esc(s.pubsSince)}</dt><dd>${esc(j.since)}</dd></div>
      </dl>
      ${
        latest
          ? `<a class="latest js-panel" href="#publicacion-${esc(latest.id)}">${img(latest.cover, '', { w: 120, h: 170 })}<span><span class="meta">${esc(
              s.pubsLatest,
            )} · ${esc(latest.dateLabel || latest.year)}</span><strong>${esc(latest.title)}</strong><span>${esc(latest.subtitle || '')}</span><span class="meta">${esc(
              s.pubsArticles(latest.articles.length),
            )}</span></span></a>`
          : ''
      }
      <p class="cta-row">${
        j.howToPublish ? link(j.howToPublish, s.pubsHowTo, { s, cls: 'btn btn--ghost' }) : link(j.howToPublishUrl, s.pubsHowToAlt, { s, cls: 'btn btn--ghost' })
      }</p>`,
      { id: 'revista' },
    ) +
    plate(
      `<h3 class="plate__title">${esc(s.glossaryTitle)}</h3>
      <p>${esc(s.glossaryNote)}</p>
      <p class="letters"><span class="visually-hidden">${esc(s.glossaryLetters)}: </span>${esc(letters)}</p>
      <ul class="legend legend--small">${sample}<li aria-hidden="true">…</li></ul>
      <p class="cta-row">${panelLink('panel-glosario', s.glossaryOpen(c.glossary.length))}<a class="btn btn--ghost js-panel" href="#publicacion-tesauro-tomo-1">${esc(
        s.glossarySource,
      )}</a></p>`,
      { id: 'glosario' },
    )
  );
}

/* ----------------------------------------------------------------- 8 events */

function chEncuentros(c, s, lang) {
  const e = c.events;
  const f = e.featured[0];
  const symposia = e.symposia
    .map(
      (sy) => `<li><a class="row js-panel" href="#simposio-${esc(sy.id)}" data-hot="simposio-${esc(sy.id)}">
        <span class="row__mark">${esc(sy.edition)}</span>
        <span class="row__text"><strong>${esc(sy.city)}, ${esc(sy.country)}</strong><span>${esc(sy.dates)} · ${esc(sy.mode)}</span></span>
      </a></li>`,
    )
    .join('');
  const courses = e.courses
    .map(
      (k) => `<li><a class="row js-panel" href="#curso-${esc(k.id)}">
        <span class="row__text"><span class="meta">${esc(s.coursesKinds[k.kind] || '')} · ${esc(k.dates)}</span><strong>${esc(k.title)}</strong></span>
      </a></li>`,
    )
    .join('');
  const acts = e.activities
    .map(
      (k) => `<li><a class="row js-panel" href="#actividad-${esc(k.id)}">
        <span class="row__text"><span class="meta">${esc(s.activityKinds[k.kind] || '')} · ${esc(k.dates)}${
          k.dateDoubt ? ` <span class="tag tag--pending">${esc(s.dateDoubt)}</span>` : ''
        }</span><strong>${esc(k.title)}</strong></span>
      </a></li>`,
    )
    .join('');
  const d = new Date(`${f.date}T12:00:00Z`);
  const month = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'es-ES', { month: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
  return (
    plate(
      `${eyebrow(s, 'encuentros', 7)}
      <h2 class="chapter-title" id="encuentros-title">${esc(e.title)}</h2>
      <p class="lede">${esc(e.lede)}</p>`,
    ) +
    plate(
      `<p class="kicker">${esc(s.eventsFeatured)}</p>
      <a class="feature js-panel" href="#evento-mar-cantabrico" data-hot="fire">
        <span class="dateplate" aria-hidden="true"><span class="dateplate__day">${d.getUTCDate()}</span><span class="dateplate__month">${esc(month)}</span><span class="dateplate__year">${d.getUTCFullYear()}</span></span>
        <span class="feature__text">
          <strong class="feature__title">${esc(f.title)}</strong>
          <span>${esc(f.subtitle)}</span>
          <span class="meta">${esc(f.dateLabel)} · ${esc(f.start)}–${esc(f.end)} · ${esc(f.place.city)}</span>
        </span>
      </a>
      <p>${esc(f.format)}. ${esc(f.place.venue)}.</p>
      <p class="cta-row">${panelLink('evento-mar-cantabrico', s.eventOpen)}</p>`,
      { id: 'destacado', cls: 'plate--feature' },
    ) +
    plate(`<h3 class="plate__title">${esc(c.ui.sections.symposia)}</h3><ol class="rows" role="list">${symposia}</ol>`, { id: 'simposios' }) +
    plate(
      `<h3 class="plate__title">${esc(c.ui.sections.courses)}</h3><ul class="rows" role="list">${courses}</ul>
      <h3 class="plate__title plate__title--second">${esc(c.ui.sections.activities)}</h3><ul class="rows" role="list">${acts}</ul>`,
      { id: 'cursos' },
    )
  );
}

/* ----------------------------------------------------------------- 9 portal */

export function portalDashHTML(c, s, session, lang) {
  const p = c.portal;
  const d = p.demo;
  const nucleus = c.nuclei.find((n) => n.id === d.member.nucleus);
  const nuc = (id) => c.nuclei.find((n) => n.id === id)?.shortName || id;
  const who = session?.name ? esc(session.name) : esc(d.member.name);
  return `<div class="dash" data-theme="dark">
    <p class="proto-badge proto-badge--small">${esc(s.portalProto)}</p>
    <h3 class="dash__title" tabindex="-1" data-dash-title>${esc(p.labels.welcome)}, ${who}</h3>
    <p class="note">${esc(p.labels.demoNotice)}</p>
    <div class="dash__grid">
      <section class="dash__card"><h4>${esc(s.portalMember)}</h4>
        <dl class="facts facts--stack">
          <div><dt>${esc(c.ui.members)}</dt><dd>${esc(d.member.role)}</dd></div>
          <div><dt>${esc(c.ui.institution)}</dt><dd>${esc(d.member.institution)}</dd></div>
          <div><dt>${esc(s.portalNucleus)}</dt><dd>${esc(nucleus ? nucleus.name : d.member.nucleus)}</dd></div>
          <div><dt>${esc(s.portalSince)}</dt><dd>${esc(d.member.since)}</dd></div>
        </dl>
      </section>
      <section class="dash__card"><h4>${esc(p.labels.documents)}</h4>
        <ul role="list" class="dash__list">${d.documents
          .map(
            (doc) =>
              `<li><span class="meta">${esc(doc.type.toUpperCase())} · ${esc(fmtDate(doc.date, lang))}</span>${
                doc.file ? link(doc.file, doc.title, { s, cls: 'textlink' }) : `<span>${esc(doc.title)}</span><span class="note">${esc(s.portalNoFile)}</span>`
              }</li>`,
          )
          .join('')}</ul>
      </section>
      <section class="dash__card"><h4>${esc(p.labels.announcements)}</h4>
        <ul role="list" class="dash__list">${d.announcements
          .map((a) => `<li><span class="meta">${esc(fmtDate(a.date, lang))}</span><strong>${esc(a.title)}</strong><span>${esc(a.text)}</span></li>`)
          .join('')}</ul>
      </section>
      <section class="dash__card"><h4>${esc(p.labels.directory)}</h4>
        <ul role="list" class="dash__list">${d.directory
          .map((x) => `<li><strong>${esc(x.name)}</strong><span>${esc(x.institution)} · ${esc(x.country)}</span><span class="meta">${esc(nuc(x.nucleus))}</span></li>`)
          .join('')}</ul>
      </section>
    </div>
    <p class="cta-row"><button type="button" class="btn btn--ghost" data-portal-leave>${esc(p.labels.leave)}</button></p>
  </div>`;
}

function chPortal(c, s) {
  const p = c.portal;
  const features = p.features.map((f) => `<li><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></li>`).join('');
  return plate(
    `${eyebrow(s, 'portal', 8)}
    <p class="proto-badge">${esc(s.portalProto)}</p>
    <h2 class="chapter-title" id="portal-title">${esc(p.title)}</h2>
    <p class="lede">${esc(p.lede)}</p>
    <ul class="does does--3" role="list">${features}</ul>
    <p class="note">${esc(s.portalProtoText)}</p>
    <div data-portal-gate>
      <form class="portal-form" data-portal-form>
        <div class="field">
          <label for="portal-name">${esc(p.labels.yourName)}</label>
          <input id="portal-name" name="nombre" type="text" autocomplete="off" maxlength="80" />
        </div>
        <p class="cta-row">
          <button type="submit" class="btn" data-hot="door">${esc(s.portalEnter)}</button>
          <a class="btn btn--ghost" data-portal-request href="mailto:${esc(c.meta.email)}">${esc(s.portalRequest)}</a>
        </p>
      </form>
    </div>
    <div data-portal-dash aria-live="polite"></div>`,
    { cls: 'plate--portal', wide: true },
  );
}

/* ---------------------------------------------------------------- 10 night */

function chContacto(c, s) {
  const k = c.contact;
  const L = k.labels;
  const req = `<small class="req">(${esc(L.required.toLowerCase())})</small>`;
  const opt = `<small class="req">(${esc(L.optional.toLowerCase())})</small>`;
  const topics = k.topics.map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`).join('');
  return plate(
    `${eyebrow(s, 'contacto', 9)}
    <h2 class="chapter-title" id="contacto-title">${esc(k.title)}</h2>
    <p class="lede">${esc(k.lede)}</p>
    <p>${esc(k.join)}</p>
    <form class="contact-form" id="formulario" novalidate>
      <div class="field"><label for="cf-name">${esc(L.name)} ${req}</label><input id="cf-name" name="nombre" type="text" autocomplete="name" required /></div>
      <div class="field"><label for="cf-email">${esc(L.email)} ${req}</label><input id="cf-email" name="correo" type="email" autocomplete="email" required /></div>
      <div class="field"><label for="cf-inst">${esc(L.institution)} ${opt}</label><input id="cf-inst" name="institucion" type="text" autocomplete="organization" /></div>
      <div class="field"><label for="cf-topic">${esc(L.topic)}</label><select id="cf-topic" name="asunto">${topics}</select></div>
      <div class="field field--full"><label for="cf-msg">${esc(L.message)} ${req}</label><textarea id="cf-msg" name="mensaje" rows="5" required></textarea></div>
      <p class="note field--full">${esc(s.contactHow)}</p>
      <p class="cta-row field--full"><button type="submit" class="btn">${esc(L.send)}</button></p>
      <p class="contact-status field--full" data-contact-status></p>
    </form>
    <p class="direct">${esc(s.contactDirect)}: <a class="textlink" href="mailto:${esc(k.email)}">${esc(k.email)}</a></p>`,
    { cls: 'plate--contact', wide: true },
  );
}

export function footerHTML(c, s) {
  const m = c.meta;
  const social = m.social.map((x) => `<li>${link(x.url, x.label, { s })}</li>`).join('');
  return `<footer class="site-footer" data-theme="dark">
    <div class="site-footer__in">
      <div class="site-footer__brand">
        <img src="/brand/logo-stacked${c.lang === 'en' ? '-en' : ''}-reversed.svg" alt="RI³" width="150" height="150" loading="lazy" />
      </div>
      <div>
        <h2 class="site-footer__h">${esc(s.footerLegal)}</h2>
        <p class="site-footer__name">${esc(m.name)}</p>
        <p class="note">${esc(m.altName)} · ${esc(s.footerFounded(m.founded))} · ${esc(s.footerIssn)} ${esc(m.issn)}</p>
        <p><a href="mailto:${esc(m.email)}">${esc(m.email)}</a></p>
        <p class="note">${esc(c.ui.footer.openAccess)}</p>
      </div>
      <div>
        <h2 class="site-footer__h">${esc(s.footerFollow)}</h2>
        <ul role="list" class="site-footer__list">${social}</ul>
      </div>
      <div>
        <h2 class="site-footer__h">${esc(s.footerSite)}</h2>
        <ul role="list" class="site-footer__list">
          <li><a href="https://ri3-tres-versiones.vercel.app">${esc(s.backToChooser)}</a></li>
          <li><a href="/brand/">${esc(s.brandSheet)}</a></li>
          <li><a href="#amanecer">${esc(c.ui.backToTop)}</a></li>
        </ul>
        <p class="note">${esc(s.version)}</p>
      </div>
    </div>
  </footer>`;
}

const BUILDERS = {
  amanecer: chAmanecer,
  biomimesis: chBiomimesis,
  'la-ceiba': chCeiba,
  'bajo-tierra': chBajoTierra,
  nucleos: chNucleos,
  miembros: chMiembros,
  biblioteca: chBiblioteca,
  encuentros: chEncuentros,
  portal: chPortal,
  contacto: chContacto,
};

/** The whole <main>: ten chapters, each followed by its walk to the next. */
export function renderChapters(c, s, lang) {
  return CHAPTERS.map((ch, i) => {
    const side = i % 2 ? 'right' : 'left';
    const walk = i < CHAPTERS.length - 1 ? `<p class="walk" data-forest-only><span>${esc(s.walks[i])}</span></p>` : '';
    return `<section class="chapter chapter--${side}" id="${ch.id}" data-chapter="${i}" data-plate-theme="${ch.theme}" aria-labelledby="${ch.id}-title">
      <div class="chapter__plates">${BUILDERS[ch.id](c, s, lang)}</div>
      <ul class="hotspots" role="list" data-hotspots="${ch.id}"></ul>
      ${walk}
    </section>`;
  }).join('');
}