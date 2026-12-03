/**
 * RI³ · light and dark theme.
 *
 * The page follows the system unless the reader chose a theme. The choice is
 * remembered (localStorage) and written to <html data-theme>, which
 * tokens.css reads. The browser's own bar (<meta name="theme-color">) follows
 * the theme in effect, and a choice made in another tab is followed here.
 *
 *   import { getTheme, toggleTheme, onThemeChange } from '/src/shared/theme.js';
 *
 * To avoid a flash of the wrong theme, put this one line in the <head> of a
 * page, before the stylesheet:
 *   <script>try{var t=localStorage.getItem('ri3:theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
 *
 * A page with a theme of its own (v2 is always dark) is left alone: a page
 * whose <html> carries data-theme-fixed, or whose theme-color has no media
 * query (one fixed colour), never takes a reader's choice made elsewhere, and
 * its theme-color is never rewritten. Only an explicit setTheme() on that
 * page changes its theme.
 */
const STORAGE_KEY = 'ri3:theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set();

const systemDark = () => typeof window !== 'undefined' && window.matchMedia(DARK_QUERY).matches;

function chosen() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

const metas = () => [...document.querySelectorAll('meta[name="theme-color"]')];

/** A page that keeps its own theme (see the header). */
function fixedPage() {
  const root = document.documentElement;
  if (root.hasAttribute('data-theme-fixed')) return true;
  const list = metas();
  return list.length > 0 && list.some((meta) => !meta.getAttribute('media'));
}

// the page's own colours for each scheme, as its <head> gave them
const original = new Map();
function remember() {
  for (const meta of metas()) if (!original.has(meta)) original.set(meta, meta.getAttribute('content'));
}
function colourFor(theme) {
  for (const [meta, content] of original) {
    const media = (meta.getAttribute('media') || '').replace(/\s+/g, '');
    if (theme === 'dark' && media.includes('prefers-color-scheme:dark')) return content;
    if (theme === 'light' && media.includes('prefers-color-scheme:light')) return content;
  }
  return null;
}

/**
 * Point the browser's bar at the theme in effect: when the reader chose one,
 * every theme-color takes that theme's colour (also against the system's);
 * when the page follows the system, each goes back to its own.
 */
function syncMeta() {
  if (typeof document === 'undefined' || fixedPage()) return;
  remember();
  const choice = document.documentElement.dataset.theme;
  const colour = choice === 'light' || choice === 'dark' ? colourFor(choice) : null;
  for (const [meta, content] of original) {
    if (!meta.isConnected) continue;
    meta.setAttribute('content', colour || content);
  }
}

const notify = () => {
  const now = getTheme();
  for (const fn of listeners) fn(now);
};

/** The theme in effect now. @returns {'light'|'dark'} */
export function getTheme() {
  const attr = document.documentElement.dataset.theme;
  if (attr === 'light' || attr === 'dark') return attr;
  return chosen() || (systemDark() ? 'dark' : 'light');
}

/**
 * Choose a theme, or go back to following the system.
 * @param {'light'|'dark'|'system'} theme
 * @returns {'light'|'dark'} the theme in effect
 */
export function setTheme(theme) {
  const root = document.documentElement;
  try {
    if (theme === 'light' || theme === 'dark') window.localStorage.setItem(STORAGE_KEY, theme);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* not remembered, still applied */
  }
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
  syncMeta();
  const now = getTheme();
  for (const fn of listeners) fn(now);
  return now;
}

/** Switch between light and dark. @returns {'light'|'dark'} */
export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

/**
 * Subscribe to theme changes (the reader's choice, here or in another tab, or
 * the system's when the reader has not chosen). Canvas and WebGL scenes need
 * this to repaint.
 * @param {(theme: 'light'|'dark') => void} fn
 * @returns {() => void} call it to unsubscribe
 */
export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

if (typeof window !== 'undefined') {
  const root = document.documentElement;
  remember();
  const saved = chosen();
  if (saved && !root.dataset.theme && !fixedPage()) root.dataset.theme = saved;
  syncMeta();

  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    if (chosen()) return;
    syncMeta();
    notify();
  });

  // another tab chose a theme (or went back to the system's): follow it,
  // unless this page keeps a theme of its own
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    if (fixedPage()) return;
    const next = chosen();
    const before = getTheme();
    if (next) root.dataset.theme = next;
    else delete root.dataset.theme;
    syncMeta();
    if (getTheme() !== before) notify();
  });
}
