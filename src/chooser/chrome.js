/**
 * Behaviour shared by the chooser (/) and the brand sheet (/brand/): the
 * strings in two languages, the language switch, the theme button and the
 * logo in the top bar. The three versions do not use this file; they use
 * src/shared/i18n.js and src/shared/theme.js directly.
 */
import { getLang, setLang, onLangChange } from '../shared/i18n.js';
import { getTheme, toggleTheme, onThemeChange } from '../shared/theme.js';
import { logoSVG, descriptor } from '../shared/brand/logo.js';
import { palette } from '../shared/brand/mark.js';

const common = {
  es: {
    'lang.label': 'Idioma',
    'theme.toDark': 'Cambiar a tema oscuro',
    'theme.toLight': 'Cambiar a tema claro',
  },
  en: {
    'lang.label': 'Language',
    'theme.toDark': 'Switch to dark theme',
    'theme.toLight': 'Switch to light theme',
  },
};

/**
 * @param {{es: Record<string,string>, en: Record<string,string>}} strings the page's own strings
 * @param {{onChange?: (state: {lang: string, theme: string, t: (key: string) => string}) => void}} [options]
 *   onChange runs once at start and again whenever the language or the theme changes
 * @returns {{t: (key: string) => string}}
 */
export function initChrome(strings, options = {}) {
  const t = (key) => {
    const lang = getLang();
    return strings[lang]?.[key] ?? common[lang]?.[key] ?? strings.es?.[key] ?? common.es[key] ?? key;
  };
  const wide = window.matchMedia('(min-width: 36rem)');

  function apply() {
    const lang = getLang();
    const theme = getTheme();
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-attr]')) {
      for (const pair of el.dataset.i18nAttr.split(',')) {
        const [attr, key] = pair.split(':').map((s) => s.trim());
        el.setAttribute(attr, t(key));
      }
    }
    if (strings[lang]?.title) document.title = strings[lang].title;
    for (const button of document.querySelectorAll('[data-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    }
    const toggle = document.querySelector('[data-theme-toggle]');
    if (toggle) toggle.setAttribute('aria-label', t(theme === 'dark' ? 'theme.toLight' : 'theme.toDark'));
    // the browser's own bar (a phone's address bar) takes the ground of the theme
    // in use, also when the reader chose the opposite of the system's
    const ground = theme === 'dark' ? palette.night : palette.paper;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', ground);
    renderLogo();
    options.onChange?.({ lang, theme, t });
  }

  // The logo in the top bar. It is the only thing that depends on the width of
  // the window, so a phone turned on its side redraws the logo alone and the
  // page keeps its state (a mark that has grown, curves that have run).
  function renderLogo() {
    const logo = document.querySelector('[data-logo]');
    if (!logo) return;
    const lang = getLang();
    logo.setAttribute('aria-label', `RI³ · ${descriptor[lang]}`);
    logo.innerHTML = logoSVG({
      layout: wide.matches ? 'horizontal' : 'compact',
      mark: wide.matches ? 'full' : 'seed', // under 48 px tall the seed reads better
      lang,
      tone: getTheme() === 'dark' ? 'reversed' : 'color',
      height: null,
      title: null,
    });
  }

  for (const button of document.querySelectorAll('[data-lang]')) {
    button.addEventListener('click', () => setLang(button.dataset.lang));
  }
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => toggleTheme());
  onLangChange(apply);
  onThemeChange(apply);
  wide.addEventListener('change', renderLogo);
  apply();
  return { t };
}
