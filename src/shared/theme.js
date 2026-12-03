/**
 * RI³ · light and dark theme.
 *
 * The page follows the system unless the reader chose a theme. The choice is
 * remembered (localStorage) and written to <html data-theme>, which
 * tokens.css reads.
 *
 *   import { getTheme, toggleTheme, onThemeChange } from '/src/shared/theme.js';
 *
 * To avoid a flash of the wrong theme, put this one line in the <head> of a
 * page, before the stylesheet:
 *   <script>try{var t=localStorage.getItem('ri3:theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
 */
const STORAGE_KEY = 'ri3:theme';
const listeners = new Set();

const systemDark = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

function chosen() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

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
  const now = getTheme();
  for (const fn of listeners) fn(now);
  return now;
}

/** Switch between light and dark. @returns {'light'|'dark'} */
export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

/**
 * Subscribe to theme changes (the reader's choice, or the system's when the
 * reader has not chosen). Canvas and WebGL scenes need this to repaint.
 * @param {(theme: 'light'|'dark') => void} fn
 * @returns {() => void} call it to unsubscribe
 */
export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

if (typeof window !== 'undefined') {
  const saved = chosen();
  if (saved && !document.documentElement.dataset.theme) document.documentElement.dataset.theme = saved;
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!chosen()) for (const fn of listeners) fn(getTheme());
  });
}
