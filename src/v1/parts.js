/**
 * v1 · the pieces every page is made of, as HTML: the page head, section
 * heads, figures, galleries, document actions, portraits and the seed motif.
 * Pure string functions.
 */
import { phyllotaxisPoints, markSVG } from '../shared/brand/mark.js';
import { h, raw, icon, link, isExternal, isVideo, fmtBytes, initials, pad2 } from './lib/html.js';
import { img, zoom } from './media.js';
import { href } from './site.js';
import sizes from './data/doc-sizes.json';

/**
 * A field of seed-head dots, drawn with the logo's own rule, as decoration in
 * the open part of a page head. One arm family is picked out in the page's
 * accent; it is not text and carries no meaning, so it is hidden from
 * assistive technology.
 */
export function seedMotif({ n = 144, accent = 'moss', family = 13, arms = [0, 5, 8], cls = '' } = {}) {
  const pts = phyllotaxisPoints(n, { radius: 46, cx: 50, cy: 50, family, arms, armStart: 8, dot: [0.012, 0.03], armDot: [0.02, 0.052] });
  const dots = pts
    .map((p) => `<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${p.r.toFixed(2)}"${p.arm >= 0 ? ` class="motif__arm motif__arm--${p.arm}"` : ''}/>`)
    .join('');
  return raw(`<svg class="motif motif--${accent} ${cls}" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-seed="0.006">${dots}</svg>`);
}

/** The logo's seed head, ready to grow dot by dot (fx.js animates its circles). */
export const seedHead = (tone = 'color') => raw(markSVG({ size: null, tone, title: null, animate: true }).replace('<svg ', '<svg data-seed="0.02" class="seedhead" '));

/**
 * The head of a page: a paper sheet with the number and name of the section,
 * the title, the lede and the index of what is on the page; beside it the
 * background shows through, with a seed motif.
 */
export function pageHead(ctx, { num, eyebrow, title, lede, index = [], extra = '', accent = 'moss', motif = {}, crumbs = [] }) {
  return h`
  <header class="page-head">
    <div class="sheet page-head__sheet">
      ${crumbs.length ? h`<nav class="crumbs" aria-label="${ctx.t('crumbs.label')}"><ol role="list">${crumbs.map((cr) => h`<li><a href="${cr.href}">${cr.label}</a></li>`)}</ol></nav>` : ''}
      <p class="eyebrow eyebrow--${accent}" data-rise>${num ? h`<span class="eyebrow__num">${num}</span>` : ''}<span>${eyebrow}</span></p>
      <h1 class="page-head__title" data-split>${title}</h1>
      ${lede ? h`<p class="lede" data-rise>${lede}</p>` : ''}
      ${extra ? h`<div class="page-head__extra" data-rise>${extra}</div>` : ''}
      ${
        index.length
          ? h`<nav class="index" aria-label="${ctx.t('index.label')}" data-rise>
              <p class="index__label">${ctx.t('index.label')}</p>
              <ol role="list">${index.map((item, i) => h`<li><a href="#${item.id}"><span class="index__num">${pad2(i + 1)}</span>${item.label}</a></li>`)}</ol>
            </nav>`
          : ''
      }
    </div>
    <div class="page-head__open" aria-hidden="true">${seedMotif({ accent, ...motif })}</div>
  </header>`;
}

/** The head of a section inside a page: thin rule, number, title, an optional lede. */
export function sectionHead({ num = '', eyebrow = '', title, lede = '', level = 2, id = '' }) {
  const tag = `h${level}`;
  return h`
  <div class="section-head">
    ${num || eyebrow ? h`<p class="eyebrow">${num ? h`<span class="eyebrow__num">${num}</span>` : ''}${eyebrow ? h`<span>${eyebrow}</span>` : ''}</p>` : ''}
    ${raw(`<${tag} class="section-head__title"${id ? ` id="${id}"` : ''}>`)}${title}${raw(`</${tag}>`)}
    ${lede ? h`<p class="section-head__lede">${lede}</p>` : ''}
  </div>`;
}

/** Paragraphs of running text. `map` lets a page mark glossary terms in them. */
export const prose = (paragraphs = [], map = (text) => text) => h`<div class="prose">${paragraphs.map((p) => h`<p>${map(p)}</p>`)}</div>`;

/** A picture with its caption. Opens in the lightbox (`group` makes it one of a set). */
export function figure({ image, caption = '', alt = '', cls = '', group = '' }) {
  if (!image) return '';
  return h`
  <figure class="figure ${cls}">
    ${zoom(image, { alt: alt || caption, group })}
    ${caption ? h`<figcaption>${caption}</figcaption>` : ''}
  </figure>`;
}

/**
 * A row of thumbnails that open in the lightbox, one gallery the arrows step
 * through. `label` names the set for the alt texts; `group` (default `label`)
 * names the gallery, so a figure elsewhere can join it.
 */
export function gallery(images = [], { label = '', ctx, group = label }) {
  if (!images.length) return '';
  return h`
  <ul class="gallery" role="list" data-lightbox-group="${group}">
    ${images.map((src, i) => h`<li>${zoom(src, { alt: `${label} · ${ctx.t('image.n')} ${i + 1} ${ctx.t('of')} ${images.length}` })}</li>`)}
  </ul>`;
}

/**
 * Links of a `links[]` list from the content: documents, videos, outside
 * pages. The videos play in the lightbox; `group` makes them one set.
 */
export function linkList(links = [], ctx, cls = '', { group = '' } = {}) {
  if (!links.length) return '';
  return h`
  <ul class="links ${cls}" role="list" ${raw(group ? h`data-lightbox-group="${group}"` : '')}>
    ${links.map((l) => {
      const video = isVideo(l.url);
      const pdf = /\.pdf($|\?)/i.test(l.url);
      const size = sizes[l.url];
      return h`<li>${link(l.url, h`${icon(video ? 'play' : pdf ? 'doc' : isExternal(l.url) ? 'globe' : 'doc', 16)}<span>${l.label}${size ? h` <small>(${fmtBytes(size, ctx.lang)})</small>` : ''}</span>`, { cls: 'links__a', externalLabel: ctx.c.ui.external })}</li>`;
    })}
  </ul>`;
}

/**
 * What a reader can do with a publication: the PDF when the site holds a copy
 * (with its size), otherwise the original address, marked as leaving the site.
 */
export function docAction(item, ctx, { cls = 'btn btn--sm' } = {}) {
  const { c, t, lang } = ctx;
  if (item.file) {
    const size = sizes[item.file];
    return h`<a class="${cls} btn--primary" href="${item.file}" target="_blank" rel="noopener" download>${icon('download', 16)}<span>PDF${size ? h` <small>· ${fmtBytes(size, lang)}</small>` : ''}</span><span class="visually-hidden">: ${item.title}</span></a>`;
  }
  if (item.url) {
    return h`<a class="${cls} btn--quiet is-external" href="${item.url}" target="_blank" rel="noopener noreferrer"><span>${c.ui.openOriginal}</span>${icon('ext', 15)}<span class="visually-hidden">: ${item.title} (${c.ui.external})</span></a>`;
  }
  return h`<span class="note">${t('pubs.nofile')}</span>`;
}

/**
 * A person's portrait in a circle (v1's graded copy); initials on a disc when
 * there is none. `open`: the portrait opens large in the lightbox, so give it
 * only where it is not already inside a button or a link (`label` names it,
 * `group` makes it one of a set).
 */
export function portrait(person, size = 'md', { open = false, label = '', group = '' } = {}) {
  if (!person.image) return h`<span class="portrait portrait--${size} portrait--initials" aria-hidden="true">${initials(person.name)}</span>`;
  return open
    ? zoom(person.image, { cls: `portrait portrait--${size} portrait--open`, label: label || person.name, group })
    : h`<span class="portrait portrait--${size}">${img(person.image)}</span>`;
}

/**
 * A logo on a plate that stays light in both themes (the logos are drawn for white).
 * `named`: the name is printed right beside the plate, so a plate that is not
 * a link leaves its picture without a text of its own (it would be read twice).
 */
export function logoPlate(src, name, { url = null, ctx, cls = '', named = false } = {}) {
  // other institutions' marks: shown as they are, never graded, never opened in the lightbox
  const mark = h`<img src="${src}" alt="${named && !url ? '' : name}" loading="lazy" decoding="async" data-lightbox="off" />`;
  return url
    ? h`<a class="logo-plate ${cls}" href="${url}" target="_blank" rel="noopener noreferrer" title="${name}" data-theme="light" data-lightbox="off">${mark}<span class="visually-hidden"> (${ctx.c.ui.external})</span></a>`
    : h`<span class="logo-plate ${cls}" title="${name}" data-theme="light">${mark}</span>`;
}

/** What the side panel shows about a person: who, where, and the biography when there is one. */
export function personPanel(f, ctx) {
  const { c, t } = ctx;
  return h`
  <article class="bio">
    <header class="bio__head">
      ${portrait(f, 'lg', { open: true })}
      <div>
        <p class="eyebrow"><span>${c.ui.memberGroups[f.group || 'founder'] || c.ui.memberGroups.founder}</span></p>
        <h2 class="bio__name">${f.name}</h2>
        ${f.role ? h`<p class="bio__role">${f.role}</p>` : ''}
      </div>
    </header>
    <dl class="facts facts--stack">
      ${f.institution ? h`<div><dt>${c.ui.institution}</dt><dd>${f.institution}</dd></div>` : ''}
      ${f.country ? h`<div><dt>${c.ui.country}</dt><dd>${f.country}</dd></div>` : ''}
      ${f.focus ? h`<div><dt>${t('people.focus')}</dt><dd>${f.focus}</dd></div>` : ''}
    </dl>
    ${f.bio ? h`<p class="bio__text">${f.bio}</p>` : ''}
  </article>`;
}


export const chip = (label, cls = '') => h`<span class="chip ${cls}">${label}</span>`;

/** A link styled as a button with an arrow that moves on hover. */
export const more = (url, label, cls = 'btn btn--quiet') => h`<a class="${cls}" href="${url}"><span>${label}</span>${icon('arrow', 16)}</a>`;

export { href };
