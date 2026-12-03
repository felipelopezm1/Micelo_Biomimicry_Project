/**
 * RI³ · language (Spanish first, English second) and content loading.
 *
 *   import { getLang, setLang, loadContent, onLangChange } from '/src/shared/i18n.js';
 *
 *   let content = await loadContent();          // the current language
 *   onLangChange(async (lang) => { content = await loadContent(lang); render(); });
 *   button.addEventListener('click', () => setLang(getLang() === 'es' ? 'en' : 'es'));
 *
 * The content lives in src/shared/content/es.json and en.json (another
 * spider writes them). Nothing here assumes any key in those files.
 */

export const LANGS = Object.freeze(['es', 'en']);
export const DEFAULT_LANG = 'es';
const STORAGE_KEY = 'ri3:lang';
const EVENT = 'ri3:langchange';

const listeners = new Set();
let current = null;

const normalise = (value) => {
  if (typeof value !== 'string') return null;
  const short = value.trim().toLowerCase().slice(0, 2);
  return LANGS.includes(short) ? short : null;
};

function stored() {
  try {
    return normalise(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null; // storage can be blocked: carry on without it
  }
}

function fromBrowser() {
  const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
  for (const pref of prefs) {
    const lang = normalise(pref);
    if (lang) return lang;
  }
  return null;
}

/**
 * The language to show: `?lang=` in the address, then the reader's earlier
 * choice (localStorage), then the browser's languages, then Spanish.
 * @returns {'es'|'en'}
 */
export function getLang() {
  if (current) return current;
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const fromUrl = normalise(new URLSearchParams(window.location.search).get('lang'));
  current = fromUrl || stored() || fromBrowser() || DEFAULT_LANG;
  document.documentElement.lang = current;
  return current;
}

/**
 * Change the language: remembers it, sets <html lang>, keeps `?lang=` in the
 * address in step when it is there, and tells every subscriber.
 * @param {string} lang 'es' or 'en' (anything else is ignored)
 * @returns {'es'|'en'} the language now in use
 */
export function setLang(lang) {
  const next = normalise(lang);
  if (!next) return getLang();
  const changed = next !== getLang();
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* not remembered, still applied */
  }
  document.documentElement.lang = next;
  const url = new URL(window.location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', next);
    window.history.replaceState(window.history.state, '', url);
  }
  if (changed) {
    for (const fn of listeners) fn(next);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { lang: next } }));
  }
  return next;
}

/**
 * Subscribe to language changes.
 * @param {(lang: 'es'|'en') => void} fn
 * @returns {() => void} call it to unsubscribe
 */
export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// another tab changed the language: follow it
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = normalise(event.newValue);
    if (next && next !== current) {
      current = next;
      document.documentElement.lang = next;
      for (const fn of listeners) fn(next);
    }
  });
}

// Vite turns this into one lazy chunk per file that exists at build time.
const files = import.meta.glob('./content/*.json');
const cache = new Map();

/**
 * Load the content of a language (a dynamic import, cached).
 * Falls back to Spanish when the language's file is missing, and resolves to
 * an empty object when there is no content at all, so a page can still render.
 * @param {string} [lang] default: `getLang()`
 * @returns {Promise<object>}
 */
export function loadContent(lang = getLang()) {
  const want = normalise(lang) || DEFAULT_LANG;
  if (cache.has(want)) return cache.get(want);
  const load = files[`./content/${want}.json`] || files[`./content/${DEFAULT_LANG}.json`];
  const promise = load
    ? load().then((module) => module.default ?? module)
    : Promise.resolve({});
  if (!load) console.warn(`[i18n] no content file for "${want}" in src/shared/content/`);
  cache.set(want, promise);
  return promise;
}

/**
 * Read a value by a dotted path ("home.hero.title") without throwing.
 * A convenience only: nothing requires content to be read this way.
 * @param {object} content
 * @param {string} path
 * @param {*} [fallback]
 */
export function pick(content, path, fallback = undefined) {
  let node = content;
  for (const key of String(path).split('.')) {
    if (node == null || typeof node !== 'object') return fallback;
    node = node[key];
  }
  return node === undefined ? fallback : node;
}
