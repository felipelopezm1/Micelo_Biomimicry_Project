/**
 * v1 · the shared header and footer in the browser: re-rendered in the
 * reader's language and theme, with the dropdowns, the mobile menu, the
 * language and theme switches and the "pause the background" button.
 */
import { setLang } from '../shared/i18n.js';
import { toggleTheme, getTheme } from '../shared/theme.js';
import { headerHTML, footerHTML } from './shell-html.js';

let background = null;
let bound = false;
let strings = (key) => key;

export function setBackground(api) {
  background = api;
}

function closeSubs(except = null) {
  for (const button of document.querySelectorAll('.nav__more[aria-expanded="true"]')) {
    if (button !== except) button.setAttribute('aria-expanded', 'false');
  }
}

function syncPause() {
  document.documentElement.classList.toggle('is-still', Boolean(background?.paused()));
  const button = document.querySelector('[data-bg-toggle]');
  if (!button) return;
  const paused = Boolean(background?.paused());
  button.setAttribute('aria-pressed', String(paused));
  const label = button.querySelector('[data-bg-toggle-label]');
  if (label) label.textContent = strings(paused ? 'bg.resume' : 'bg.pause');
}

/** Render the header and footer for a context `{ c, t, lang, page }`. */
export function renderShell(ctx) {
  strings = ctx.t;
  const header = document.querySelector('[data-header]');
  const footer = document.querySelector('[data-footer]');
  const theme = getTheme();
  // the reader may be changing the language or the theme from inside the open
  // menu: it stays open, with the focus on the control that was used
  const wasOpen = header.querySelector('dialog[open]');
  const used = wasOpen?.contains(document.activeElement) ? document.activeElement : null;
  const usedSelector = used?.matches('[data-lang]') ? `[data-lang="${used.dataset.lang}"]` : used?.matches('[data-theme-toggle]') ? '[data-theme-toggle]' : null;
  const menuScroll = wasOpen?.scrollTop || 0;
  wasOpen?.close();
  header.innerHTML = String(headerHTML({ ...ctx, theme }));
  footer.innerHTML = String(footerHTML(ctx));
  if (wasOpen) {
    const menu = header.querySelector('#mobile-menu');
    menu.classList.add('is-reopened'); // no arrival animation the second time
    menu.showModal();
    menu.scrollTop = menuScroll;
    (usedSelector ? menu.querySelector(usedSelector) : null)?.focus({ preventScroll: true });
  }
  syncPause();
  if (bound) return;
  bound = true;

  /* one set of delegated listeners serves every re-render */
  document.addEventListener('click', (event) => {
    const target = event.target;
    const lang = target.closest('[data-lang]');
    if (lang) {
      setLang(lang.dataset.lang);
      return;
    }
    if (target.closest('[data-theme-toggle]')) {
      toggleTheme();
      return;
    }
    const more = target.closest('.nav__more');
    if (more) {
      const open = more.getAttribute('aria-expanded') === 'true';
      closeSubs(more);
      more.setAttribute('aria-expanded', String(!open));
      return;
    }
    if (!target.closest('.sub')) closeSubs();
    if (target.closest('[data-menu-open]')) {
      document.getElementById('mobile-menu')?.showModal();
      return;
    }
    const menu = target.closest('#mobile-menu');
    if (menu && (target.closest('[data-menu-close]') || target === menu || target.closest('a'))) {
      menu.close();
      return;
    }
    if (target.closest('[data-bg-toggle]')) {
      background?.setPaused(!background.paused());
      syncPause();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = document.querySelector('.nav__more[aria-expanded="true"]');
    if (open) {
      closeSubs();
      open.focus();
    }
  });
  // a dropdown closes when the focus leaves its item
  document.addEventListener('focusin', (event) => {
    const open = document.querySelector('.nav__more[aria-expanded="true"]');
    if (open && !open.closest('.nav__item').contains(event.target)) closeSubs();
  });
  // the header gains a shadow once the page has moved under it
  const header$ = document.querySelector('[data-header]');
  const onScroll = () => header$.classList.toggle('is-stuck', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
