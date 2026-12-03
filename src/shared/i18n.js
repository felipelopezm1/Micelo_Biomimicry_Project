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

function remember(lang) {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* not remembered, still applied */
  }
}

/** Take ?lang= out of the address, keeping the rest of it and the hash. */
function dropLangParam() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    /* an address that cannot be rewritten: the choice is remembered all the same */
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
 * The language to show: `?lang=` in the address (taken as the reader's
 * choice, remembered, and removed from the address so it counts once), then
 * the reader's earlier choice (localStorage), then the browser's languages,
 * then Spanish.
 * @returns {'es'|'en'}
 */
export function getLang() {
  if (current) return current;
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const fromUrl = normalise(new URLSearchParams(window.location.search).get('lang'));
  if (fromUrl) {
    // A valid ?lang= (a shared link) counts once: it becomes the reader's
    // choice and leaves the address, so a later Back or reload of this entry
    // does not undo a language the reader picked since.
    if (fromUrl !== stored()) remember(fromUrl);
    dropLangParam();
  }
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
  remember(next);
  document.documentElement.lang = next;
  const url = new URL(window.location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', next);
    window.history.replaceState(window.history.state, '', url);
  }
  if (changed) announce(next);
  return next;
}

/** Tell every subscriber, and the window (`ri3:langchange`, detail.lang). */
function announce(lang) {
  for (const fn of listeners) fn(lang);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { lang } }));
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

// another tab changed the language: follow it, the same way setLang tells it
if (typeof window !== 'undefined') {
  // a page brought back from the back-forward cache missed the changes made
  // meanwhile: catch up with the reader's choice
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || !current) return;
    const next = stored();
    if (next && next !== current) {
      current = next;
      document.documentElement.lang = next;
      announce(next);
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const next = normalise(event.newValue);
    if (next && next !== getLang()) {
      current = next;
      document.documentElement.lang = next;
      announce(next);
    }
  });
}

// Vite turns this into one lazy chunk per file that exists at build time.
const files = import.meta.glob('./content/*.json');
const cache = new Map();

/**
 * Load the content of a language (a dynamic import, cached).
 * Falls back to Spanish when the language's file is missing or fails to load
 * (a failure is not cached, so a later call tries again), and resolves to
 * an empty object when there is no content at all, so a page can still render.
 * @param {string} [lang] default: `getLang()`
 * @returns {Promise<object>}
 */
export function loadContent(lang = getLang()) {
  const want = normalise(lang) || DEFAULT_LANG;
  if (cache.has(want)) return cache.get(want);
  const load = files[`./content/${want}.json`] || files[`./content/${DEFAULT_LANG}.json`];
  if (!load) console.warn(`[i18n] no content file for "${want}" in src/shared/content/`);
  const promise = load
    ? load()
        .then((module) => module.default ?? module)
        .catch((error) => {
          // a failed import (a lost connection, a chunk gone after a deploy) is
          // not kept: the next call tries again. Meanwhile Spanish stands in.
          cache.delete(want);
          if (want === DEFAULT_LANG) throw error;
          console.warn(`[i18n] could not load the "${want}" content; showing Spanish`, error);
          return loadContent(DEFAULT_LANG);
        })
    : Promise.resolve({});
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
