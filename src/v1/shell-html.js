/**
 * v1 · the header and the footer as HTML strings. Pure (no DOM), so the page
 * generator writes the same markup into every page's static HTML that the
 * browser later re-renders in the reader's language.
 */
import { logoSVG, descriptor } from '../shared/brand/logo.js';
import { h, raw, icon, link } from './lib/html.js';
import { href, navModel, SECTION_OF } from './site.js';

export function headerHTML({ c, t, lang, page, theme = 'light' }) {
  const nav = navModel(c, t);
  const current = SECTION_OF[page];
  const tone = theme === 'dark' ? 'reversed' : 'color';
  const langSwitch = (id) => h`
    <div class="lang" role="group" aria-label="${c.ui.language}">
      <button type="button" class="lang__btn" data-lang="es" aria-pressed="${String(lang === 'es')}" lang="es"><span aria-hidden="true">ES</span><span class="visually-hidden">Español</span></button>
      <button type="button" class="lang__btn" data-lang="en" aria-pressed="${String(lang === 'en')}" lang="en"><span aria-hidden="true">EN</span><span class="visually-hidden">English</span></button>
    </div>`;
  const themeBtn = h`
    <button type="button" class="theme" data-theme-toggle aria-label="${t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark')}">
      <span class="theme__moon">${icon('moon', 18)}</span><span class="theme__sun">${icon('sun', 18)}</span>
    </button>`;
  return h`
  <div class="site-header__plate">
    <div class="util">
      <p class="util__tag">${c.meta.tagline}</p>
      <div class="util__tools">
        <a class="util__portal" href="${href('portal')}" ${raw(page === 'portal' ? 'aria-current="page"' : '')}>${icon('lock', 15)}<span>${c.ui.nav.portal}</span></a>
        ${langSwitch()}
        ${themeBtn}
      </div>
    </div>
    <div class="bar">
      <a class="logo" href="${href('home')}" aria-label="RI³ · ${descriptor[lang]} · ${c.ui.home}" ${raw(page === 'home' ? 'aria-current="page"' : '')}>
        <span class="logo__wide">${raw(logoSVG({ layout: 'horizontal', lang, tone, height: null, title: null }))}</span>
        <span class="logo__small">${raw(logoSVG({ layout: 'compact', mark: 'seed', lang, tone, height: null, title: null }))}</span>
      </a>
      <nav class="nav" aria-label="${t('nav.main')}">
        <ul class="nav__list" role="list">
          ${nav.map(
            (item) => h`
            <li class="nav__item${item.sub ? ' has-sub' : ''}">
              <a class="nav__link" href="${item.href}" ${raw(current === item.id ? `aria-current="${page === item.id ? 'page' : 'true'}"` : '')}>${item.label}</a>
              ${
                item.sub
                  ? h`<button type="button" class="nav__more" aria-expanded="false" aria-controls="sub-${item.id}" aria-label="${t('nav.more')}: ${item.label}">${icon('down', 16)}</button>
                <div class="sub" id="sub-${item.id}">
                  <ul role="list">${item.sub.map((s) => h`<li><a href="${s.href}">${s.label}</a></li>`)}</ul>
                </div>`
                  : ''
              }
            </li>`,
          )}
        </ul>
      </nav>
      <div class="bar__end">
        <div class="bar__lang">${langSwitch()}</div>
        <a class="btn btn--primary btn--sm bar__contact" href="${href('contacto')}" ${raw(page === 'contacto' ? 'aria-current="page"' : '')}>${c.ui.contact}</a>
        <button type="button" class="menu-btn" data-menu-open aria-haspopup="dialog" aria-controls="mobile-menu">${icon('menu', 20)}<span>${c.ui.menu}</span></button>
      </div>
    </div>
  </div>
  <dialog class="mobile-menu" id="mobile-menu" aria-label="${c.ui.menu}">
    <div class="mobile-menu__top">
      <span class="mobile-menu__title">${c.ui.menu}</span>
      <button type="button" class="menu-btn" data-menu-close>${icon('close', 20)}<span>${c.ui.close}</span></button>
    </div>
    <nav aria-label="${t('nav.main')}">
      <ul class="mobile-menu__list" role="list">
        <li><a class="mobile-menu__link" href="${href('home')}" ${raw(page === 'home' ? 'aria-current="page"' : '')}>${c.ui.home}</a></li>
        ${nav.map(
          (item) => h`
          <li>
            <a class="mobile-menu__link" href="${item.href}" ${raw(current === item.id ? 'aria-current="true"' : '')}>${item.label}</a>
            ${item.sub ? h`<ul class="mobile-menu__sub" role="list">${item.sub.filter((s) => s.href !== item.href).map((s) => h`<li><a href="${s.href}">${s.label}</a></li>`)}</ul>` : ''}
          </li>`,
        )}
        <li><a class="mobile-menu__link" href="${href('portal')}">${c.ui.nav.portal}</a></li>
        <li><a class="mobile-menu__link" href="${href('contacto')}">${c.ui.contact}</a></li>
      </ul>
    </nav>
    <div class="mobile-menu__tools">${langSwitch()}${themeBtn}</div>
  </dialog>`;
}

export function footerHTML({ c, t, lang }) {
  const nav = navModel(c, t);
  const extLabel = c.ui.external;
  return h`
  <div class="site-footer__plate" data-theme="dark">
    <div class="site-footer__top">
      <div class="site-footer__brand">
        <a class="site-footer__logo" href="${href('home')}" aria-label="RI³ · ${descriptor[lang]} · ${c.ui.home}">${raw(logoSVG({ layout: 'horizontal', lang, tone: 'reversed', height: null, title: null }))}</a>
        <p class="site-footer__name">${c.meta.name}</p>
        <p class="site-footer__tag">${c.meta.tagline}</p>
      </div>
      <nav class="site-footer__nav" aria-label="${t('footer.map')}">
        <ul role="list">
          ${nav.slice(0, 4).map((i) => h`<li><a href="${i.href}">${i.label}</a></li>`)}
          <li><a href="${href('armonia')}">${c.ui.nav.harmony}</a></li>
        </ul>
        <ul role="list">
          ${nav.slice(4).map((i) => h`<li><a href="${i.href}">${i.label}</a></li>`)}
          <li><a href="${href('glosario')}">${c.ui.nav.glossary}</a></li>
          <li><a href="${href('portal')}">${c.ui.nav.portal}</a></li>
        </ul>
      </nav>
      <div class="site-footer__contact">
        <p class="site-footer__label">${c.ui.contact}</p>
        <p><a href="mailto:${c.meta.email}" class="site-footer__mail">${c.meta.email}</a></p>
        <ul role="list" class="site-footer__social">
          ${c.meta.social.map((s) => h`<li>${link(s.url, s.id === 'youtube' ? 'YouTube' : s.label, { externalLabel: extLabel, attrs: `title="${s.label.replace(/"/g, '&quot;')}"` })}</li>`)}
        </ul>
        <p><a class="btn btn--light btn--sm" href="${href('contacto')}">${t('footer.write')}${icon('arrow', 16)}</a></p>
      </div>
    </div>
    <div class="site-footer__bottom">
      <p class="site-footer__legal">© ${String(new Date().getFullYear())} ${c.ui.footer.rights}. ${c.ui.footer.openAccess}</p>
      <div class="site-footer__actions">
        <button type="button" class="site-footer__pause" data-bg-toggle aria-pressed="false">${icon('pause', 15)}<span data-bg-toggle-label>${t('bg.pause')}</span></button>
        <a class="site-footer__versions" href="https://ri3-tres-versiones.vercel.app">${t('footer.versions')}</a>
      </div>
    </div>
  </div>`;
}