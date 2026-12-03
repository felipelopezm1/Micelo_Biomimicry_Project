/**
 * RI³ · the members portal, as a DEMO.
 *
 * There is no authentication here and there must never appear to be: no
 * password is asked for, checked, compared or stored. "Entering" only sets a
 * flag in sessionStorage so the interface can show what a member would see.
 * Every portal screen must say plainly that it is a demonstration, and
 * nothing private may be put behind this flag: anyone can set it.
 *
 *   import { enterDemo, leaveDemo, isDemo, onPortalChange } from '/src/shared/portal.js';
 *
 *   enterButton.addEventListener('click', () => enterDemo({ name: 'Invitada' }));
 *   onPortalChange((inside) => document.body.classList.toggle('is-member', inside));
 */
const STORAGE_KEY = 'ri3:portal-demo';
const listeners = new Set();
let memory = null; // used when sessionStorage is blocked

function read() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return memory;
  }
}

function write(value) {
  memory = value;
  try {
    if (value) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* kept in memory for this page only */
  }
  const inside = Boolean(value);
  for (const fn of listeners) fn(inside, value);
}

/**
 * Enter the demo portal. Takes no credentials on purpose.
 * @param {{name?: string}} [visitor] a display name to greet the visitor with, nothing more
 * @returns {{demo: true, name: string, since: string}}
 */
export function enterDemo(visitor = {}) {
  const session = {
    demo: true,
    name: typeof visitor.name === 'string' ? visitor.name.trim().slice(0, 80) : '',
    since: new Date().toISOString(),
  };
  write(session);
  return session;
}

/** Leave the demo portal. */
export function leaveDemo() {
  write(null);
}

/** Is the visitor inside the demo portal? @returns {boolean} */
export function isDemo() {
  return Boolean(read()?.demo);
}

/** The demo session, or null. @returns {{demo: true, name: string, since: string} | null} */
export function demoSession() {
  return read();
}

/**
 * Subscribe to entering and leaving.
 * @param {(inside: boolean, session: object|null) => void} fn
 * @returns {() => void} call it to unsubscribe
 */
export function onPortalChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
