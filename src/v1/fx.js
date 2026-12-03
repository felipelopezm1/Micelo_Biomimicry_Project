/**
 * v1 · restrained motion with GSAP: headline reveals, blocks that rise as
 * they come into view, numbers that count up, the seed head growing dot by
 * dot, lines that draw. All of it is an enhancement:
 *
 * - everything is visible in the markup; GSAP sets any hidden start state
 *   itself, and only inside `prefers-reduced-motion: no-preference`;
 * - blocks below the fold are only made transparent once the reader actually
 *   starts to scroll, so a page that is printed, captured whole or read
 *   without scrolling never has holes; and they are never taken out of the
 *   reading order or of the keyboard's reach while they wait;
 * - numbers are printed with their real value and only count up from zero
 *   when they are on screen.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

const NO_PREFERENCE = '(prefers-reduced-motion: no-preference)';
let mm = null;
let disarm = null;

/**
 * Animate what was just rendered inside `root`.
 * @param {Element} root
 * @param {{first?: boolean, lang?: string}} [options] first: the page has just loaded (play the headline)
 */
export function enter(root, { first = true, lang = 'es' } = {}) {
  mm?.revert();
  disarm?.();
  mm = gsap.matchMedia();
  mm.add(NO_PREFERENCE, () => {
    /* 1 · the headline, line by line, then what follows it */
    const headline = first ? root.querySelector('[data-split]') : null;
    const followers = first ? [...root.querySelectorAll('[data-rise]')] : [];
    if (headline) {
      const run = () => {
        const split = SplitText.create(headline, { type: 'lines', mask: 'lines', aria: 'auto', linesClass: 'split-line' });
        gsap.from(split.lines, {
          yPercent: 112,
          duration: 0.95,
          ease: 'expo.out',
          stagger: 0.09,
          onComplete: () => split.revert(),
        });
      };
      // split after the web font is in, or the lines break in the wrong places
      if (document.fonts?.status === 'loaded') run();
      else {
        gsap.set(headline, { autoAlpha: 0 });
        const go = () => {
          gsap.set(headline, { autoAlpha: 1 });
          run();
        };
        Promise.race([document.fonts?.ready, new Promise((resolve) => setTimeout(resolve, 700))]).then(go, go);
      }
    }
    if (followers.length) {
      gsap.from(followers, { opacity: 0, y: 18, duration: 0.7, ease: 'power3.out', stagger: 0.08, delay: 0.25, clearProps: 'all' });
    }

    /* 2 · the seed head grows dot by dot, from the centre out */
    for (const seed of root.querySelectorAll('[data-seed]')) {
      const dots = seed.querySelectorAll('circle');
      if (!dots.length) continue;
      const tween = gsap.from(dots, {
        scale: 0,
        transformOrigin: '50% 50%',
        duration: 0.7,
        ease: 'back.out(1.8)',
        stagger: { each: Number(seed.dataset.seed) || 0.016, from: 'start' },
        paused: true,
      });
      ScrollTrigger.create({ trigger: seed, start: 'top 92%', once: true, onEnter: () => tween.play() });
    }

    /* 3 · numbers count up when they are on screen */
    const format = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'es-ES');
    for (const el of root.querySelectorAll('[data-count]')) {
      const end = Number(el.dataset.count);
      if (!Number.isFinite(end) || end <= 0) continue;
      const real = el.textContent;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 92%',
        once: true,
        onEnter: () => {
          const state = { v: 0 };
          gsap.to(state, {
            v: end,
            duration: 1.1 + Math.min(1, end / 150) * 0.6,
            ease: 'power2.out',
            onUpdate: () => {
              el.textContent = format.format(Math.round(state.v));
            },
            onComplete: () => {
              el.textContent = real;
            },
          });
        },
      });
    }

    /* 4 · lines draw themselves */
    for (const line of root.querySelectorAll('[data-draw]')) {
      const horizontal = line.dataset.draw !== 'y';
      gsap.from(line, {
        scaleX: horizontal ? 0 : 1,
        scaleY: horizontal ? 1 : 0,
        transformOrigin: horizontal ? 'left center' : 'center top',
        duration: 1.4,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: line, start: 'top 88%', once: true },
      });
    }
    for (const group of root.querySelectorAll('[data-pop]')) {
      gsap.from(group.children, {
        scale: 0.4,
        autoAlpha: 0,
        duration: 0.5,
        ease: 'back.out(2)',
        stagger: 0.08,
        delay: 0.2,
        clearProps: 'all',
        scrollTrigger: { trigger: group, start: 'top 88%', once: true },
      });
    }

    /* 5 · blocks rise into view: armed at the reader's first scroll, never before.
       A block waiting to rise is only transparent (never visibility: hidden), so
       it stays in the reading order, can take the keyboard focus and is found by
       the browser's search; an IntersectionObserver shows it when it comes into
       the window by any means (scrolling, an anchor, a list above it getting
       shorter), and it shows at once if the focus goes into it. */
    let armed = false;
    let observer = null;
    const waiting = new Set();
    const show = (list, instant = false) => {
      const batch = list.filter((el) => waiting.delete(el));
      if (!batch.length) return;
      for (const el of batch) observer?.unobserve(el);
      if (instant) gsap.set(batch, { clearProps: 'transform,opacity' });
      else gsap.to(batch, { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.07, overwrite: true, clearProps: 'transform,opacity' });
    };
    const onFocus = (event) => {
      const holder = event.target.closest?.('[data-reveal]');
      if (holder && waiting.has(holder)) show([holder], true);
    };
    const arm = () => {
      if (armed) return;
      armed = true;
      disarm?.();
      if (!('IntersectionObserver' in window)) return;
      const below = [...root.querySelectorAll('[data-reveal]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.98);
      if (!below.length) return;
      for (const el of below) waiting.add(el);
      gsap.set(below, { opacity: 0, y: 22 });
      observer = new IntersectionObserver((entries) => show(entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target)), { rootMargin: '0px 0px -6% 0px' });
      for (const el of below) observer.observe(el);
      root.addEventListener('focusin', onFocus);
    };
    const events = ['wheel', 'touchmove', 'keydown', 'scroll'];
    for (const type of events) window.addEventListener(type, arm, { passive: true, once: true });
    disarm = () => {
      for (const type of events) window.removeEventListener(type, arm);
      disarm = null;
    };

    // leaving (a re-render, or the reader now asks for less motion): nothing stays waiting, unseen
    return () => {
      disarm?.();
      observer?.disconnect();
      root.removeEventListener('focusin', onFocus);
      if (waiting.size) gsap.set([...waiting], { clearProps: 'transform,opacity' });
      waiting.clear();
    };
  });
  ScrollTrigger.refresh();
}

/** Call after the page's height changes (a filter, a page turn). */
export function refresh() {
  ScrollTrigger.refresh();
}

/** A small arrival for content swapped in place (a page of results, a tab). */
export function swapIn(elements) {
  const list = [...elements];
  if (!list.length || !window.matchMedia(NO_PREFERENCE).matches) return;
  gsap.from(list, { autoAlpha: 0, y: 12, duration: 0.4, ease: 'power3.out', stagger: 0.025, clearProps: 'all', overwrite: true });
}

/** Tween an SVG's viewBox (the map zooming to a region). */
export function tweenViewBox(svg, to, onUpdate) {
  const from = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  if (!window.matchMedia(NO_PREFERENCE).matches) {
    svg.setAttribute('viewBox', to.join(' '));
    onUpdate?.(to);
    return;
  }
  const state = { x: from[0], y: from[1], w: from[2], h: from[3] };
  gsap.to(state, {
    x: to[0],
    y: to[1],
    w: to[2],
    h: to[3],
    duration: 0.9,
    ease: 'power3.inOut',
    overwrite: true,
    onUpdate: () => {
      svg.setAttribute('viewBox', `${state.x} ${state.y} ${state.w} ${state.h}`);
      onUpdate?.([state.x, state.y, state.w, state.h]);
    },
  });
}
