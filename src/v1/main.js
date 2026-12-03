/**
 * v1 «Claro» · the one script every page loads. It starts the background at
 * once, loads the content in the reader's language and the page's own
 * module, renders, and re-renders when the language changes.
 */
import { getLang, loadContent, onLangChange } from '../shared/i18n.js';
import { onThemeChange } from '../shared/theme.js';
import { initBackground } from './bg.js';
import { renderShell, setBackground } from './shell.js';
import { makeT } from './strings.js';
import { enter } from './fx.js';
import { initRail } from './ui.js';
import { initLightbox } from '../shared/lightbox/lightbox.js';

const page = document.body.dataset.page || 'home';
const main = document.querySelector('[data-main]');
const modules = import.meta.glob('./pages/*.js');

// a language given in the address is remembered by src/shared/i18n.js (and
// taken out of the address, so Back does not undo a later choice): read it now
getLang();

setBackground(initBackground(page));

// every picture and video opens on the page, with its title, date and place
// (src/shared/lightbox): once, for every render; it follows <html lang>
initLightbox({ version: 'v1', auto: true });

let cleanup = null;
let dropRail = null;
let ctx = null;

async function render({ first }) {
  const lang = getLang();
  const [c, mod] = await Promise.all([loadContent(lang), modules[`./pages/${page}.js`]()]);
  if (lang !== getLang()) return; // the reader switched again while this was loading
  const scroll = window.scrollY;
  ctx = { c, lang, page, t: makeT(lang) };
  document.documentElement.lang = lang;
  renderShell(ctx);
  cleanup?.();
  // a fresh wrapper each time: the listeners a page puts on it go away with it
  main.innerHTML = `<div class="page page--${page}">${String(mod.render(ctx))}</div>`;
  const root = main.firstElementChild;
  document.title = `${mod.title(ctx)} · ${c.meta.shortName} ${ctx.t('site.suffix')}`;
  document.querySelector('meta[name="description"]')?.setAttribute('content', mod.description?.(ctx) || c.meta.description);
  document.querySelector('.skip-link').textContent = c.ui.skipToContent;
  cleanup = mod.mount?.(root, ctx) || null;
  dropRail?.();
  dropRail = initRail(root, { label: ctx.t('rail.label') });
  if (first) {
    // the content arrives after the browser looked for the anchor: go there now
    const id = decodeURIComponent(window.location.hash.slice(1));
    const target = id && document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
  } else {
    window.scrollTo({ top: scroll, behavior: 'instant' });
  }
  enter(root, { first, lang });
  window.__site = { version: 'v1', lang, page, ready: true };
  document.documentElement.classList.remove('is-failed'); // an early error the render got past
  document.documentElement.classList.add('is-ready');
}

onLangChange(() => render({ first: false }));
onThemeChange(() => ctx && renderShell(ctx));

render({ first: true }).catch((error) => {
  console.error('[v1] the page could not be rendered', error);
  window.__site = { version: 'v1', lang: getLang(), page, ready: false };
  // a short message in the reader's language, with a link to load the page
  // again (written into every page by make-pages.mjs, from early.js)
  window.__v1fail?.();
});
