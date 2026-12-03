/** v1 · Inicio: the letter of presentation and a door to every section. */
import { h, raw, icon, fmtDate, pad2 } from '../lib/html.js';
import { href } from '../site.js';
import { sectionHead, seedHead, docAction, logoPlate, more } from '../parts.js';
import { bindZoom } from '../ui.js';

const TARGET = { network: 'red', publications: 'publicaciones', events: 'eventos', biomimesis: 'biomimesis', members: 'miembros', universities: 'universidades', nuclei: 'nucleos', glossary: 'glosario', harmony: 'armonia', portal: 'portal', contact: 'contacto' };

export const title = (ctx) => ctx.c.ui.home;

export function eventDatePlate(event, lang) {
  const d = new Date(`${event.date}T00:00:00Z`);
  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  const part = (opts) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', ...opts }).format(d);
  return h`<time class="dateplate" datetime="${event.date}"><span class="dateplate__day">${part({ day: 'numeric' })}</span><span class="dateplate__month">${part({ month: 'short' }).replace('.', '')}</span><span class="dateplate__year">${part({ year: 'numeric' })}</span></time>`;
}

export const isPast = (iso) => new Date(`${iso}T23:59:59`) < new Date();

export function render(ctx) {
  const { c, t, lang } = ctx;
  const ui = c.ui;
  const uni = c.universities.regions.flatMap((r) => r.countries);
  const counts = {
    countries: uni.length,
    institutions: uni.reduce((n, k) => n + k.institutions.length, 0),
  };
  const latest = c.publications.items.find((i) => i.category === 'revista');
  const event = c.events.featured[0];
  const doors = [
    { page: 'biomimesis', label: ui.nav.biomimesis, text: c.biomimesis.lede, meta: t('home.door.bio'), wide: true },
    { page: 'red', label: ui.nav.network, text: c.network.lede, meta: `${t('since')} ${c.meta.founded}` },
    { page: 'universidades', label: ui.nav.universities, text: c.universities.lede, meta: `${counts.countries} ${ui.countries.toLowerCase()} · ${counts.institutions} ${ui.institutions.toLowerCase()}` },
    { page: 'nucleos', label: ui.nav.nuclei, text: t('home.door.nuclei'), meta: `${c.nuclei.length} ${t('nuclei.unit')}` },
    { page: 'miembros', label: ui.nav.members, text: c.members.lede, meta: `${c.members.people.length} ${t('people.unit')}` },
    { page: 'publicaciones', label: ui.nav.publications, text: c.publications.lede, meta: `${c.publications.items.length} ${t('pubs.unit')}` },
    { page: 'glosario', label: ui.nav.glossary, text: ui.sections.glossaryLede, meta: `${c.glossary.length} ${t('gloss.unit')}` },
    { page: 'eventos', label: ui.nav.events, text: c.events.lede, meta: `${c.events.symposia.length} ${t('symposia.unit')}` },
    { page: 'armonia', label: ui.nav.harmony, text: c.harmony.lede, meta: t('home.door.harmony') },
    { page: 'portal', label: ui.nav.portal, text: c.portal.lede, meta: t('portal.proto.short') },
    { page: 'contacto', label: ui.nav.contact, text: c.contact.lede, meta: c.meta.email },
  ];
  const chapters = [t('home.ch.letter'), t('home.ch.bio'), t('home.ch.figures'), t('home.ch.explore'), t('home.ch.event'), t('home.ch.journal'), t('home.ch.institutions')];
  const logos = c.members.institutions;

  return h`
  <section class="hero" id="presentacion" data-chapter="${chapters[0]}">
    <div class="sheet hero__sheet">
      <p class="eyebrow" data-rise><span class="eyebrow__num">01</span><span>${c.hero.kicker}</span></p>
      <h1 class="hero__title" data-split>${c.hero.title}</h1>
      <p class="lede" data-rise>${c.hero.lede}</p>
      <p class="hero__cta" data-rise>
        ${c.hero.cta.map((cta, i) => h`<a class="btn ${i === 0 ? 'btn--primary' : 'btn--quiet'}" href="${href(TARGET[cta.target] || 'home')}"><span>${cta.label}</span>${i === 0 ? icon('arrow', 16) : ''}</a>`)}
      </p>
      ${
        latest
          ? h`<p class="hero__latest" data-rise><span class="chip chip--spore">${t('home.latest')}</span><a href="${href('publicaciones', 'revista')}">${latest.title} · <span>${latest.dateLabel || latest.year}</span>${icon('arrow', 15)}</a></p>`
          : ''
      }
    </div>
    <div class="hero__open">
      <div class="hero__seed" aria-hidden="true">${seedHead()}</div>
      <p class="hero__tagline"><span>${c.meta.tagline}</span></p>
    </div>
  </section>

  <section class="sheet sheet--raised" id="biomimesis" data-chapter="${chapters[1]}" data-reveal>
    <div class="split">
      ${sectionHead({ num: '02', eyebrow: t('home.bio.eyebrow'), title: t('home.bio.title'), lede: c.biomimesis.lede })}
      <ol class="principles" role="list">
        ${c.biomimesis.principles.map(
          (p, i) => h`
          <li class="principle principle--${['pollen', 'moss', 'teal'][i % 3]}">
            <span class="principle__n" aria-hidden="true">${pad2(i + 1)}</span>
            <h3 class="principle__title">${p.title}</h3>
            <p>${p.text}</p>
          </li>`,
        )}
      </ol>
    </div>
    <p class="sheet__foot">${more(href('biomimesis'), t('home.bio.more'))}</p>
  </section>

  <section class="sheet sheet--brand" id="cifras" data-theme="dark" data-chapter="${chapters[2]}" data-reveal>
    ${sectionHead({ num: '03', eyebrow: ui.nav.network, title: t('home.figures.title'), lede: c.network.lede })}
    <dl class="stats">
      ${c.network.stats.map(
        (s) => h`
        <div class="stat">
          <dt class="stat__label">${s.label}</dt>
          <dd class="stat__value" ${raw(/^\d+$/.test(s.value) ? `data-count="${s.value}"` : '')}>${s.value}</dd>
        </div>`,
      )}
    </dl>
    <p class="sheet__foot sheet__foot--split"><small class="source">${t('home.figures.source')}</small>${more(href('red'), t('home.figures.more'), 'btn btn--light')}</p>
  </section>

  <section class="sheet" id="explora" data-chapter="${chapters[3]}" data-reveal>
    ${sectionHead({ num: '04', eyebrow: t('home.explore.eyebrow'), title: t('home.explore.title') })}
    <ul class="doors" role="list">
      ${doors.map(
        (d, i) => h`
        <li class="door${d.wide ? ' door--wide' : ''}">
          <a href="${href(d.page)}">
            <span class="door__num" aria-hidden="true">${pad2(i + 1)}</span>
            <span class="door__label">${d.label}</span>
            <span class="door__text">${d.text}</span>
            <span class="door__meta">${d.meta}</span>
            <span class="door__arrow" aria-hidden="true">${icon('arrow', 20)}</span>
          </a>
        </li>`,
      )}
    </ul>
  </section>

  ${
    event
      ? h`
  <section class="sheet sheet--wash-teal" id="destacado" data-chapter="${chapters[4]}" data-reveal>
    ${sectionHead({ num: '05', eyebrow: isPast(event.date) ? t('event.held') : t('event.next'), title: ui.sections.featured })}
    <article class="feature">
      <a class="feature__media" href="${href('evento')}" tabindex="-1" aria-hidden="true"><img src="${event.cover}" alt="" loading="lazy" decoding="async" /></a>
      <div class="feature__body">
        ${eventDatePlate(event, lang)}
        <p class="feature__kind">${event.format}</p>
        <h3 class="feature__title"><a href="${href('evento')}">${event.title}</a></h3>
        <p class="feature__sub">${event.subtitle}</p>
        <p class="feature__meta">${icon('pin', 16)}<span>${event.place.venue}</span></p>
        <p class="feature__actions">${more(href('evento'), t('event.see'), 'btn btn--primary')}<a class="btn btn--quiet" href="${href('eventos')}">${t('home.event.all')}</a></p>
      </div>
    </article>
  </section>`
      : ''
  }

  ${
    latest
      ? h`
  <section class="sheet sheet--raised" id="revista" data-chapter="${chapters[5]}" data-reveal>
    ${sectionHead({ num: '06', eyebrow: c.publications.journal.title, title: t('home.journal.title') })}
    <article class="issue">
      <a class="issue__cover" href="${latest.cover}" data-zoom data-alt="${t('cover.of')} ${latest.title}"><img src="${latest.cover}" alt="${t('cover.of')} ${latest.title}" loading="lazy" decoding="async" /></a>
      <div class="issue__body">
        <p class="meta-line"><span>${latest.dateLabel}</span><span>ISSN ${c.publications.journal.issn}</span>${latest.pages ? h`<span>${latest.pages} ${ui.pages.toLowerCase()}</span>` : ''}</p>
        <h3 class="issue__title">${latest.title}</h3>
        <p class="issue__sub">${latest.subtitle}</p>
        <p class="issue__sum">${latest.summary}</p>
        <p class="issue__actions">
          ${docAction(latest, ctx, { cls: 'btn' })}
          ${latest.articles.length ? more(href('publicaciones', 'revista'), `${t('home.journal.articles')} (${latest.articles.length})`) : ''}
          <a class="btn btn--quiet" href="${href('publicaciones')}?cat=revista">${t('home.journal.all')}</a>
        </p>
      </div>
    </article>
  </section>`
      : ''
  }

  <section class="sheet" id="instituciones" data-chapter="${chapters[6]}" data-reveal>
    <div class="split split--head">
      ${sectionHead({ num: '07', eyebrow: ui.institutions, title: t('home.inst.title') })}
      <p class="split__side">${c.members.join} ${more(href('miembros', 'instituciones'), `${t('home.inst.all')} (${logos.length})`, 'textlink')}</p>
    </div>
    <div class="marquee" data-marquee>
      <ul class="marquee__track" role="list">
        ${logos.map((i) => h`<li>${logoPlate(i.logo, i.name, { url: i.url, ctx })}</li>`)}
      </ul>
      <ul class="marquee__track marquee__track--copy" role="presentation" aria-hidden="true" inert>
        ${logos.map((i) => h`<li><span class="logo-plate" data-theme="light"><img src="${i.logo}" alt="" loading="lazy" decoding="async" /></span></li>`)}
      </ul>
    </div>
  </section>`;
}

export function mount(root, ctx) {
  bindZoom(root, { closeLabel: ctx.c.ui.close });
}
