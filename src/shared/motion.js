/**
 * RI³ · helpers every animated thing should use, so the site stays kind to
 * people who ask for less motion and to slow or battery-powered devices.
 *
 *   import { prefersReducedMotion, hasWebGL, whenVisible, cappedDPR } from '/src/shared/motion.js';
 *
 * Rules for the builders:
 * - A canvas or WebGL scene checks `prefersReducedMotion()` and then shows one
 *   still frame, never a blank.
 * - Every animation loop is paused offscreen and in background tabs: wrap it
 *   in `whenVisible(canvas, start, stop)`.
 * - Render at `cappedDPR()`, not at window.devicePixelRatio.
 * - No WebGL (`hasWebGL()` false): fall back to 2D canvas, SVG or a picture.
 */

const reduceQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** Does the reader ask for reduced motion? @returns {boolean} */
export function prefersReducedMotion() {
  return Boolean(reduceQuery && reduceQuery.matches);
}

/**
 * Be told when the reduced-motion preference changes while the page is open.
 * @param {(reduced: boolean) => void} fn
 * @returns {() => void} call it to unsubscribe
 */
export function onReducedMotionChange(fn) {
  if (!reduceQuery) return () => {};
  const handler = (event) => fn(event.matches);
  reduceQuery.addEventListener('change', handler);
  return () => reduceQuery.removeEventListener('change', handler);
}

let webgl = null;

/**
 * Can this browser make a WebGL context? Checked once, then remembered.
 * @param {{webgl2?: boolean}} [options] ask for WebGL 2 only
 * @returns {boolean}
 */
export function hasWebGL(options = {}) {
  if (typeof document === 'undefined') return false;
  if (options.webgl2) {
    try {
      return Boolean(document.createElement('canvas').getContext('webgl2'));
    } catch {
      return false;
    }
  }
  if (webgl !== null) return webgl;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    webgl = Boolean(gl);
    // hand the context back at once: browsers cap how many a page may hold
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

/**
 * The device pixel ratio, capped. A phone at 3x paints nine times the pixels
 * of 1x for little visible gain: 2 is plenty, 1.5 for heavy WebGL scenes.
 * @param {number} [max=2]
 * @returns {number}
 */
export function cappedDPR(max = 2) {
  const ratio = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1;
  return Math.max(1, Math.min(max, ratio));
}

/**
 * Run something only while an element is on screen and the tab is in front.
 * `start` is called when the element becomes visible (and the tab is
 * showing), `stop` when it scrolls away or the tab is hidden. Use it to
 * start and cancel a requestAnimationFrame loop.
 *
 * @param {Element} el
 * @param {() => void} start
 * @param {() => void} stop
 * @param {{rootMargin?: string, threshold?: number}} [options] rootMargin
 *   defaults to '120px' so a scene is already running when it scrolls in
 * @returns {() => void} call it to stop watching (it calls `stop` if running)
 */
export function whenVisible(el, start, stop, options = {}) {
  const { rootMargin = '120px', threshold = 0 } = options;
  let onScreen = false;
  let running = false;
  const update = () => {
    const should = onScreen && !document.hidden;
    if (should === running) return;
    running = should;
    if (should) start();
    else stop();
  };
  const onVisibility = () => update();
  document.addEventListener('visibilitychange', onVisibility);
  let observer = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        update();
      },
      { rootMargin, threshold },
    );
    observer.observe(el);
  } else {
    onScreen = true;
    update();
  }
  return () => {
    observer?.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    if (running) {
      running = false;
      stop();
    }
  };
}

/**
 * A requestAnimationFrame loop that is already paused offscreen and in
 * background tabs, and does not run at all under reduced motion (it draws
 * one frame instead).
 *
 * @param {Element} el the canvas or the element the animation lives in
 * @param {(time: number, delta: number) => void} frame time and delta in seconds
 * @param {{rootMargin?: string, still?: boolean}} [options] still: false to
 *   animate even under reduced motion (only for motion that is the content)
 * @returns {() => void} call it to dispose
 */
export function visibleLoop(el, frame, options = {}) {
  const { still = true, ...rest } = options;
  if (still && prefersReducedMotion()) {
    frame(0, 0);
    return () => {};
  }
  let id = 0;
  let last = 0;
  let clock = 0;
  const tick = (now) => {
    const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    clock += delta;
    frame(clock, delta);
    id = requestAnimationFrame(tick);
  };
  return whenVisible(
    el,
    () => {
      last = 0;
      id = requestAnimationFrame(tick);
    },
    () => cancelAnimationFrame(id),
    rest,
  );
}

/** The motion tokens of tokens.css, for JS animation libraries (seconds and cubic-bezier arrays). */
export const motion = Object.freeze({
  duration: Object.freeze({ instant: 0.09, fast: 0.16, base: 0.28, slow: 0.52, slower: 0.9, grow: 1.6 }),
  ease: Object.freeze({
    out: [0.16, 1, 0.3, 1],
    in: [0.7, 0, 0.84, 0],
    inOut: [0.65, 0, 0.35, 1],
    grow: [0.34, 1.4, 0.64, 1],
  }),
});
