/**
 * RI³ v2 «Micelio» · one page, ten chapters, over a mycelium that grows from
 * the seed of the logo as the reader scrolls.
 *
 * This file is the conductor: it loads the content in the reader's language,
 * writes the chapters, starts the network behind them, and keeps four things
 * in step with the scroll: the network's camera and growth, the chapter rail,
 * the address hash, and `window.__site`. Scrolling is smoothed by Lenis and the
 * scroll animation is GSAP's; with reduced motion neither runs and the chapters
 * are plain stacked sections.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { getLang, setLang, loadContent, onLangChange } from '../shared/i18n.js';
import { prefersReducedMotion, onReducedMotionChange } from '../shared/motion.js';
import { logoSVG } from '../shared/brand/logo.js';
import { strings, CHAPTER_LIST } from './strings.js';
import { esc, icon, link, pad2, debounce } from './util.js';
import { createScene, stillSVG } from './network/scene.js';
import { createPanels, ownerOf } from './panels.js';
import { initLightbox } from '../shared/lightbox/lightbox.js';
import * as semilla from './chapters/semilla.js';
import * as biomimesis from './chapters/biomimesis.js';
import * as red from './chapters/red.js';
import * as universidades from './chapters/universidades.js';
import * as nucleos from './chapters/nucleos.js';
import * as miembros from './chapters/miembros.js';
import * as publicaciones from './chapters/publicaciones.js';
import * as eventos from './chapters/eventos.js';
import * as portal from './chapters/portal.js';
import * as contacto from './chapters/contacto.js';

gsap.registerPlugin(ScrollTrigger);

const MODULES = { semilla, biomimesis, red, universidades, nucleos, miembros, publicaciones, eventos, portal, contacto };
const root = document.documentElement;
const main = document.getElementById('contenido');
const $ = (selector, scope = document) => scope.querySelector(selector);

const state = {
  lang: getLang(),
  c: null,
  t: null,
  chapter: 0,
  paused: false,
  tops: [],
  cleanups: [],
};
window.__site = { version: 'v2', lang: state.lang, chapter: CHAPTER_LIST[0].id, progress: 0, ready: false };

let scene = null;
let panels = null;
let mm = null;
let mmPins = null;
let lenis = null;

/** What the chapters may ask of the page. */
const app = {
  paused: () => state.paused,
  reduced: () => prefersReducedMotion(),
  refresh: debounce(() => {
    ScrollTrigger.refresh();
    measure();
    realign();
    onScroll();
  }, 180),
};
const ctx = () => ({ c: state.c, t: state.t, ui: state.c.ui, lang: state.lang, app });

/* ------------------------------------------------------------------ chrome */
function renderChrome() {
  const { c, t, lang } = state;
  const ui = c.ui;
  document.title = t.pageTitle;
  $('meta[name="description"]')?.setAttribute('content', t.pageDescription);
  $('.skip-link').textContent = ui.skipToContent;

  $('[data-logo]').innerHTML = `${logoSVG({ layout: 'compact', tone: 'reversed', mark: 'seed', height: 34, title: null })}<span class="top__desc">${esc(lang === 'en' ? 'Biomimicry Network' : 'Red Internacional de Biomímesis')}</span>`;
  $('[data-logo]').setAttribute('aria-label', t.logoHome);

  const langBox = $('[data-lang]');
  langBox.setAttribute('aria-label', ui.language);
  langBox.innerHTML = ['es', 'en']
    .map((code) => `<button type="button" class="lang__btn" data-set-lang="${code}" aria-pressed="${code === lang}" lang="${code}"><span aria-hidden="true">${code.toUpperCase()}</span><span class="visually-hidden">${esc(ui.languages[code])}</span></button>`)
    .join('<span class="lang__sep" aria-hidden="true">/</span>');
  $('[data-contact-link]').textContent = ui.contact;

  const items = CHAPTER_LIST.map(
    (ch, i) => `<li><a href="#${ch.id}" data-chapter-link="${i}"><span class="rail__dot" aria-hidden="true"></span><span class="rail__num" aria-hidden="true">${pad2(i + 1)}</span><span class="rail__name">${esc(t.chapterNames[ch.id])}</span></a></li>`,
  ).join('');
  const rail = $('[data-rail]');
  rail.setAttribute('aria-label', t.railLabel);
  rail.innerHTML = `<ol role="list">${items}</ol><span class="rail__thread" aria-hidden="true"><i></i></span>`;
  const menu = $('[data-menu]');
  menu.setAttribute('aria-label', t.menuLabel);
  menu.innerHTML = `<ol role="list">${items}</ol>`;
  $('[data-menu-toggle]').removeAttribute('aria-label'); // its name is what it shows: "Capítulos: 03 de 10, La Red"

  const dock = $('[data-dock]');
  dock.innerHTML = `
    <button type="button" class="dock__btn dock__btn--pause" data-pause aria-pressed="${state.paused}" title="${esc(state.paused ? t.resumeMotion : t.pauseMotion)}">${icon(state.paused ? 'play' : 'pause', 18)}<span class="dock__label">${esc(state.paused ? t.resumeMotion : t.pauseMotion)}</span></button>
    <span class="dock__nav">
      <button type="button" class="dock__btn" data-step="-1" aria-label="${esc(t.prevChapter)}" title="${esc(t.prevChapter)}">${icon('up', 18)}</button>
      <button type="button" class="dock__btn" data-step="1" aria-label="${esc(t.nextChapter)}" title="${esc(t.nextChapter)}">${icon('down', 18)}</button>
    </span>`;

  const year = new Date().getFullYear();
  $('[data-foot]').innerHTML = `
    <div class="foot__in">
      <div class="foot__brand">
        ${logoSVG({ layout: 'horizontal', lang, tone: 'reversed', height: 52 })}
        <p class="foot__name"><span class="mono-label">${esc(t.legalName)}</span>${esc(c.meta.name)}</p>
        <p class="foot__tag">${esc(c.meta.tagline)}</p>
      </div>
      <nav class="foot__col" aria-label="${esc(t.footerNavLabel)}">
        <h2 class="mono-label">${esc(t.footerNav)}</h2>
        <ul role="list" class="foot__chapters">${CHAPTER_LIST.map((ch) => `<li><a href="#${ch.id}">${esc(t.chapterNames[ch.id])}</a></li>`).join('')}</ul>
      </nav>
      <div class="foot__col">
        <h2 class="mono-label">${esc(ui.contact)}</h2>
        <p><a href="mailto:${esc(c.meta.email)}">${esc(c.meta.email)}</a></p>
        <h2 class="mono-label">${esc(t.footerSocial)}</h2>
        <ul role="list">${c.meta.social.map((s) => `<li>${link(s.url, s.label, { t })}</li>`).join('')}</ul>
      </div>
      <div class="foot__col">
        <h2 class="mono-label">${esc(t.version)}</h2>
        <p>${esc(t.builtAs)}</p>
        <p><a class="arrowlink" href="https://ri3-tres-versiones.vercel.app">${icon('arrow', 16)} ${esc(t.backToChooser)}</a></p>
        <p class="fine">${esc(t.footerNote)}</p>
      </div>
    </div>
    <p class="foot__legal">© ${year} ${esc(ui.footer.rights)}. ${esc(ui.footer.openAccess)} ISSN ${esc(c.meta.issn)}.</p>`;
}

/* ---------------------------------------------------------------- chapters */
function renderChapters() {
  for (const off of state.cleanups.splice(0)) off?.();
  mmPins?.revert();
  mmPins = null;
  mm?.revert();
  const context = ctx();
  CHAPTER_LIST.forEach((ch, i) => {
    const section = document.getElementById(ch.id);
    section.dataset.accent = ch.accent;
    section.dataset.index = String(i);
    section.setAttribute('aria-labelledby', `${ch.id}-titulo`);
    section.innerHTML = MODULES[ch.id].html(context);
  });
  CHAPTER_LIST.forEach((ch) => {
    const mod = MODULES[ch.id];
    if (mod.init) state.cleanups.push(mod.init(document.getElementById(ch.id), context));
  });
  root.classList.add('is-rendered');
  motion();
}

/* --------------------------------------------- scroll-driven motion (GSAP) */
function motion() {
  mm = gsap.matchMedia();
  mm.add(
    { calm: '(prefers-reduced-motion: reduce)', lively: '(prefers-reduced-motion: no-preference)' },
    (context) => {
      if (context.conditions.calm) return undefined;

      // things arrive: a short rise, once
      const reveals = gsap.utils.toArray('[data-reveal]');
      // opacity, not visibility: what has not arrived yet is still there for a screen reader and for find-in-page
      gsap.set(reveals, { opacity: 0, y: 26 });
      ScrollTrigger.batch(reveals, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          // after a jump (a link, the chapter menu) many arrive at once: what is already above the window
          // is simply there, and only what is in view rises, so nothing waits its turn behind a long queue
          const passed = batch.filter((el) => el.getBoundingClientRect().bottom < 0);
          const here = batch.filter((el) => !passed.includes(el));
          if (passed.length) gsap.set(passed, { opacity: 1, y: 0, clearProps: 'transform', overwrite: true });
          if (here.length) gsap.to(here, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.06, overwrite: true, clearProps: 'transform' });
        },
      });
      for (const group of gsap.utils.toArray('[data-reveal-group]')) {
        const kids = [...group.children];
        gsap.set(kids, { opacity: 0, y: 30 });
        ScrollTrigger.create({
          trigger: group,
          start: 'top 85%',
          once: true,
          onEnter: () => {
            if (group.getBoundingClientRect().bottom < 0) gsap.set(kids, { opacity: 1, y: 0, clearProps: 'transform' });
            else gsap.to(kids, { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06, clearProps: 'transform' });
          },
        });
      }

      // the timeline's hypha is drawn as it is read
      for (const tl of gsap.utils.toArray('[data-timeline]')) {
        gsap.fromTo(tl, { '--tl': 0 }, { '--tl': 1, ease: 'none', scrollTrigger: { trigger: tl, start: 'top 75%', end: 'bottom 55%', scrub: 0.4 } });
      }

      // the figures count up, from the real number already on the page
      for (const el of gsap.utils.toArray('[data-count]')) {
        const end = Number(el.dataset.count);
        if (!Number.isFinite(end)) continue;
        const counter = { v: 0 };
        ScrollTrigger.create({
          trigger: el,
          start: 'top 92%',
          once: true,
          onEnter: () =>
            gsap.to(counter, {
              v: end,
              duration: 1.4,
              ease: 'power2.out',
              onUpdate: () => {
                el.textContent = String(Math.round(counter.v));
              },
              onComplete: () => {
                el.textContent = el.dataset.count;
              },
            }),
        });
      }

      return () => {
        gsap.set('[data-reveal], [data-reveal-group] > *', { clearProps: 'all' });
      };
    },
  );
  pins();
}

/**
 * The pinned parts: the sticky opening card of each chapter and the two
 * sideways journeys. They are only pinned where their text fits the window;
 * a chapter taller than the screen is left as an ordinary scrolling block, so
 * nothing is ever trapped or cut. Run again whenever the window changes size.
 */
function pins() {
  mmPins?.revert();
  mmPins = gsap.matchMedia();
  mmPins.add('(min-width: 900px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)', (context) => {
    const vh = window.innerHeight;
    const header = $('.top').offsetHeight;

    // an opening card taller than the room under the header is not held
    for (const el of document.querySelectorAll('.threshold')) {
      const plate = $('.threshold__plate', el);
      el.classList.toggle('is-loose', plate.offsetHeight > vh - header - 48);
    }

    // while a journey crosses the band of the window the chapter rail sits in, the rail's names step aside
    const railBox = $('[data-rail]').getBoundingClientRect();
    const crossing = new Set();
    const journeyWatch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) crossing.add(e.target);
          else crossing.delete(e.target);
        }
        root.classList.toggle('is-journey', crossing.size > 0);
      },
      { rootMargin: railBox.height ? `${-Math.max(0, Math.round(railBox.top))}px 0px ${-Math.max(0, Math.round(vh - railBox.bottom))}px 0px` : '0px' },
    );
    for (const box of gsap.utils.toArray('[data-hscroll]')) {
      const track = $('.hscroll__track', box);
      box.classList.remove('is-compact', 'is-side');
      box.classList.add('is-pinned');
      // does the tallest card fit the row the pinned box gives the track?
      const fits = () => {
        track.style.alignItems = 'flex-start';
        const tallest = Math.max(0, ...[...track.children].map((card) => card.offsetHeight));
        const room = track.clientHeight;
        track.style.alignItems = '';
        return tallest <= room + 1;
      };
      // three ways to show the cards whole, from the roomiest; if none fits this window, no pin at all
      if (!fits()) box.classList.add('is-compact');
      if (!fits()) box.classList.add('is-side');
      if (!fits()) {
        // an ordinary grid of cards, read by scrolling down
        box.classList.remove('is-pinned', 'is-compact', 'is-side');
        continue;
      }
      const distance = () => Math.max(0, track.scrollWidth - box.clientWidth + parseFloat(getComputedStyle(box).paddingLeft) * 2);
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: box,
          pin: true,
          scrub: 0.5,
          start: 'top top',
          end: () => `+=${distance()}`,
          invalidateOnRefresh: true,
          anticipatePin: 1,
        },
      });
      // a card reached with the keyboard is brought into view by scrolling to its place
      const onFocus = (event) => {
        const card = event.target.closest('.hscroll__track > *');
        if (!card || !event.target.matches(':focus-visible')) return;
        // already in sight (the focus handed back as a panel closes, say): the journey stays where it is
        const r = card.getBoundingClientRect();
        if (r.left >= box.getBoundingClientRect().left + parseFloat(getComputedStyle(box).paddingLeft) - 1 && r.right <= window.innerWidth + 1) return;
        const st = tween.scrollTrigger;
        box.scrollLeft = 0;
        const want = Math.min(1, Math.max(0, (card.offsetLeft - 40) / Math.max(1, distance())));
        scrollToY(st.start + want * (st.end - st.start), false);
      };
      track.addEventListener('focusin', onFocus);
      context.add(() => () => track.removeEventListener('focusin', onFocus));
      journeyWatch.observe(box);
    }
    return () => {
      journeyWatch.disconnect();
      root.classList.remove('is-journey');
      for (const box of document.querySelectorAll('[data-hscroll]')) box.classList.remove('is-pinned', 'is-compact', 'is-side');
      for (const el of document.querySelectorAll('.threshold')) el.classList.remove('is-loose');
    };
  });
  // triggers further down the page are measured after the pins above them
  ScrollTrigger.sort();
}

/* ------------------------------------------- where the reader is, and what follows */
function measure() {
  state.tops = CHAPTER_LIST.map((ch) => {
    const el = document.getElementById(ch.id);
    return el.getBoundingClientRect().top + window.scrollY;
  });
}

let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    follow();
  });
}

function follow() {
  const tops = state.tops;
  if (!tops.length) return;
  const y = window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const last = tops.length - 1;

  // the camera of the network: at a chapter's station when its top reaches the top of the window
  let ci = 0;
  while (ci < last && tops[ci + 1] <= y + 1) ci += 1;
  const from = tops[ci];
  const to = ci === last ? max : tops[ci + 1];
  const within = to > from ? Math.min(1, Math.max(0, (y - from) / (to - from))) : 0;
  scene?.setScroll(ci, within);

  // the chapter being read: the one that holds the upper third of the window
  const probe = y + window.innerHeight * 0.38;
  let ri = 0;
  while (ri < last && tops[ri + 1] <= probe) ri += 1;
  const progress = Math.min(1, Math.max(0, y / max));
  window.__site.progress = Number(progress.toFixed(4));
  $('[data-rail]').style.setProperty('--progress', String((ri + Math.min(1, Math.max(0, (probe - tops[ri]) / ((ri === last ? max + window.innerHeight : tops[ri + 1]) - tops[ri])))) / last));
  root.classList.toggle('is-scrolled', y > 24);
  if (ri !== state.chapter || !root.dataset.chapter) arrive(ri);
}

function arrive(index) {
  state.chapter = index;
  const ch = CHAPTER_LIST[index];
  window.__site.chapter = ch.id;
  root.dataset.chapter = ch.id;
  root.dataset.accent = ch.accent;
  for (const a of document.querySelectorAll('[data-chapter-link]')) {
    if (Number(a.dataset.chapterLink) === index) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
  const t = state.t;
  const label = $('[data-chapter-label]');
  if (t) $('[data-menu-toggle]').title = `${t.chapters}: ${pad2(index + 1)} · ${t.chapterNames[ch.id]}`;
  if (label && t) label.innerHTML = `<span class="visually-hidden">${esc(t.chapters)}: </span><span class="top__num">${pad2(index + 1)}<span aria-hidden="true"> / ${CHAPTER_LIST.length}</span><span class="visually-hidden"> ${esc(t.chapterOf)} ${CHAPTER_LIST.length}, </span></span><span class="top__name">${esc(t.chapterNames[ch.id])}</span>`;
  for (const b of document.querySelectorAll('[data-step]')) {
    const step = Number(b.dataset.step);
    b.disabled = (step < 0 && index === 0) || (step > 0 && index === CHAPTER_LIST.length - 1);
  }
  // the address follows the chapter, unless it already points inside it or a panel is open
  if (!window.__site.ready || panels?.current) return;
  const hash = decodeURIComponent(location.hash.slice(1));
  const target = hash ? document.getElementById(hash) : null;
  if (target && target.closest('.chapter')?.id === ch.id) return;
  if (hash === ch.id) return;
  history.replaceState(history.state, '', `#${ch.id}`);
}

const chapterHash = () => `#${CHAPTER_LIST[state.chapter].id}`;

/* ------------------------------------------------------- scrolling (Lenis) */
const lenisRaf = (time) => lenis?.raf(time * 1000);

/** Smooth wheel scrolling. Touch keeps the device's own scrolling; reduced motion gets none of this. */
function startLenis() {
  if (lenis || prefersReducedMotion()) return;
  lenis = new Lenis({
    lerp: 0.12,
    smoothWheel: true,
    syncTouch: false,
    // lists and panels that scroll inside themselves keep their own wheel
    prevent: (node) => Boolean(node.closest?.('dialog, .menu')) || isScrollable(node),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(lenisRaf);
  gsap.ticker.lagSmoothing(0);
  if (panels?.current) lenis.stop();
}
function stopLenis() {
  if (!lenis) return;
  gsap.ticker.remove(lenisRaf);
  lenis.destroy();
  lenis = null;
}
function isScrollable(node) {
  if (!(node instanceof HTMLElement) || node === document.body || node === root) return false;
  if (node.scrollHeight <= node.clientHeight + 1) return false;
  return /(auto|scroll)/.test(getComputedStyle(node).overflowY);
}

/** Take the page to a height. */
function scrollToY(top, smooth = true) {
  const y = Math.max(0, Math.round(top));
  if (lenis && smooth) {
    lenis.resize();
    lenis.scrollTo(y, { duration: 1.1, force: true });
    return;
  }
  // at once: the page itself first (Lenis may not have seen a jump the browser made), then Lenis is told
  window.scrollTo({ top: y, behavior: 'instant' });
  if (lenis) {
    lenis.resize(); // it may still hold the height the page had before a change
    lenis.scrollTo(y, { immediate: true, force: true });
  }
  ScrollTrigger.update(); // what is now in view arrives without waiting for the next scroll
}

/** Take the page to an element, below the header (its own scroll-margin decides how far below). */
function scrollToEl(el, smooth = true) {
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  // a block that has not arrived yet sits a little low (its rise): aim at where it will rest
  const rising = el.closest('[data-reveal], [data-reveal-group] > *');
  const lift = rising ? Number(gsap.getProperty(rising, 'y')) || 0 : 0;
  scrollToY(el.getBoundingClientRect().top - lift + window.scrollY - margin + 1, smooth);
}

/**
 * The page was opened on an address (a chapter, a block, a panel's chapter).
 * While pictures and fonts arrive and the pins are fitted, the page keeps to
 * that place; the reader's first touch, wheel or key lets go of it.
 */
let held = null;
/** `to` is an element to keep at the top, or a function that puts the page in its place */
function hold(to) {
  held = typeof to === 'function' ? to : () => to.isConnected && scrollToEl(to, false);
  const release = () => {
    held = null;
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(type, release, { once: true, passive: true });
  setTimeout(release, 6000);
}
function realign() {
  held?.();
}

/**
 * An address inside the page that is not a panel: a chapter, a block, a
 * glossary term, an activity. Things that are folded away open first.
 */
function reveal(el) {
  for (let node = el; node && node !== main; node = node.parentElement) {
    if (node.tagName === 'DETAILS') node.open = true;
  }
  const inner = el.matches('.term, .ev') ? el.querySelector('details') : null;
  if (inner) inner.open = true;
  // an entry hidden by a filter or behind "see all" comes back
  el.dispatchEvent(new CustomEvent('ri3:reveal', { bubbles: true }));
}

function goTo(index, smooth = true) {
  const i = Math.min(CHAPTER_LIST.length - 1, Math.max(0, index));
  scrollToY(state.tops[i] + 1, smooth);
}

/* ------------------------------------------------------------------- events */
function bind() {
  ScrollTrigger.addEventListener('refresh', measure);
  window.addEventListener('scroll', onScroll, { passive: true });
  // a new window size (a resize, a rotation): the pins are fitted again, then everything is measured again
  let lastSize = [window.innerWidth, window.innerHeight];
  // a phone's address bar sliding away is not a new layout
  const sameLayout = () => lastSize[0] === window.innerWidth && Math.abs(lastSize[1] - window.innerHeight) <= 120;
  // where the reader is, noted each time the scroll comes to rest in a settled layout
  let place = null;
  const notePlace = debounce(() => {
    if (!sameLayout() || !state.tops.length) return;
    place = findPlace();
    // the entry itself remembers it too, so a reload comes back to this place and not to the chapter's top
    if (!window.__site.ready || panels?.current || held) return;
    try {
      history.replaceState({ ...(history.state || {}), place: placeNow() }, '');
    } catch {
      /* too many changes in a short while (Safari): the next rest will note it */
    }
  }, 160);
  window.addEventListener('scroll', notePlace, { passive: true });
  notePlace();
  const onResize = debounce(() => {
    if (!sameLayout()) {
      lastSize = [window.innerWidth, window.innerHeight];
      keepPlace(
        () => {
          pins();
          ScrollTrigger.refresh();
        },
        place || undefined,
      );
      notePlace();
    }
    measure();
    onScroll();
  }, 220);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open]');
    if (opener) {
      event.preventDefault();
      closeMenu();
      panels.open(opener.dataset.open, { opener });
      return;
    }
    const langBtn = event.target.closest('[data-set-lang]');
    if (langBtn) {
      setLang(langBtn.dataset.setLang);
      return;
    }
    const step = event.target.closest('[data-step]');
    if (step) {
      // one chapter exactly: from inside a chapter, "previous" first goes to its start
      const y = window.scrollY;
      const here = state.tops.findLastIndex((top) => top <= y + 2);
      if (Number(step.dataset.step) > 0) goTo(here + 1);
      else goTo(y - state.tops[here] > 40 ? here : here - 1);
      return;
    }
    if (event.target.closest('[data-pause]')) {
      setPaused(!state.paused);
      return;
    }
    if (event.target.closest('[data-menu-toggle]')) {
      const menu = $('[data-menu]');
      const open = menu.hidden;
      menu.hidden = !open;
      $('[data-menu-toggle]').setAttribute('aria-expanded', String(open));
      return;
    }
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
      closeMenu();
      const id = decodeURIComponent(anchor.getAttribute('href').slice(1));
      const target = id ? document.getElementById(id) : null;
      if (target && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        // the same journey as the browser's own, but smoothed, and with the focus taken along
        event.preventDefault();
        if (location.hash !== `#${id}`) {
          // the entry being left remembers where the reader was (a place that survives a rotation)
          history.replaceState({ ...(history.state || {}), place: placeNow() }, '');
          history.pushState(null, '', `#${id}`);
        }
        reveal(target);
        scrollToEl(target);
        if (!target.matches('a, button, input, select, textarea, [tabindex]')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    } else if (!event.target.closest('[data-menu]')) closeMenu();
  });
  // back and forward between addresses inside the page (the panels listen for their own)
  window.addEventListener('popstate', (event) => {
    const id = decodeURIComponent(location.hash.slice(1));
    const isPanel = Boolean(id && ownerOf(id, state.c));
    const target = id && !isPanel ? document.getElementById(id) : null;
    // a glossary term or an activity opened as a step of the history closes when that step is left
    for (const det of main.querySelectorAll(FOLD)) {
      if (det.open && det.dataset.hist && det.parentElement.id !== id) {
        delete det.dataset.hist;
        det.dataset.silent = '1';
        det.open = false;
      }
    }
    if (target) {
      reveal(target);
      const fold = target.matches('.term, .ev') ? target.querySelector(':scope > details') : null;
      if (fold) fold.dataset.hist = '1';
    }
    // the page keeps its own place in the history (history.scrollRestoration is 'manual'):
    // back to where the reader was when they left this entry, or to what the address names
    const place = event.state?.place;
    const y = event.state?.y;
    const restore = () => {
      if (place) restorePlace(place);
      else if (typeof y === 'number') scrollToY(y, false);
      else if (target && !isPanel) scrollToEl(target, false);
    };
    const refocus = foldFocus;
    foldFocus = null;
    const settle = () => {
      restore();
      if (refocus?.isConnected && (!document.activeElement || document.activeElement === document.body)) refocus.focus({ preventScroll: true });
    };
    settle();
    requestAnimationFrame(settle);
    setTimeout(settle, 90); // after anything the browser does on its own once the event is over
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!$('[data-menu]').hidden) {
      closeMenu();
      $('[data-menu-toggle]').focus();
      return;
    }
    // Escape folds the glossary term or the activity the focus is in
    const det = event.target.closest?.(FOLD);
    if (det && det.open && main.contains(det)) {
      event.preventDefault();
      det.open = false;
      det.querySelector(':scope > summary')?.focus();
    }
  });

  // an opened glossary term or activity is a step of the history: its own address, Back folds it again
  main.addEventListener(
    'toggle',
    (event) => {
      const det = event.target;
      if (!(det instanceof HTMLDetailsElement) || !det.matches(FOLD)) return;
      if (det.dataset.silent) {
        delete det.dataset.silent;
        return;
      }
      const id = det.parentElement.id;
      if (!window.__site.ready || !id) return;
      if (det.open) {
        if (decodeURIComponent(location.hash.slice(1)) === id) {
          det.dataset.hist = '1';
          return;
        }
        history.replaceState({ ...(history.state || {}), place: placeNow() }, '');
        history.pushState({ fold: id }, '', `#${id}`);
        det.dataset.hist = '1';
      } else if (history.state?.fold === id) {
        delete det.dataset.hist;
        // the browser lets go of the focus when it goes back to an address: it is given back to the summary after
        if (det.contains(document.activeElement)) foldFocus = det.querySelector(':scope > summary');
        history.back();
      }
    },
    true,
  );

  // content that changes height (pictures arriving, "show more") moves the chapters
  let settle = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const before = state.tops.join();
      measure();
      if (before !== state.tops.join()) {
        ScrollTrigger.refresh();
        realign();
        onScroll();
      }
    }, 250);
  });
  ro.observe(main);
  main.addEventListener('toggle', () => app.refresh(), true);

  onLangChange(async (lang) => {
    const content = await loadContent(lang);
    // what the reader has typed, filtered and chosen is carried into the other language
    const ui = captureUI();
    const place = findPlace();
    keepPlace(() => {
      state.lang = lang;
      state.c = content;
      state.t = strings[lang] || strings.es;
      window.__site.lang = lang;
      renderChrome();
      renderChapters();
      restoreUI(ui);
      ScrollTrigger.refresh();
    }, place);
    // searches apply a moment later (they wait for the typing to stop): the place is found again after them
    if (ui.searching) setTimeout(() => goToPlace(place), 300);
    root.dataset.chapter = '';
    follow();
    panels.refresh();
  });

  onReducedMotionChange((reduced) => {
    scene?.setReduced(reduced);
    root.classList.toggle('is-calm', reduced);
    if (reduced) stopLenis();
    else startLenis();
    keepPlace(() => {
      pins();
      ScrollTrigger.refresh();
    });
    follow();
  });
}

/* ----------------------------------------------- what the reader has set, across a new language */
const selectorOf = (el) =>
  Object.entries(el.dataset)
    .map(([k, v]) => `[data-${k.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}="${CSS.escape(v)}"]`)
    .join('');

/** The values of the fields, the pressed filters and views, and what is unfolded, chapter by chapter. */
function captureUI() {
  const ui = { controls: [], pressed: [], folds: [], searching: false };
  for (const chapter of main.querySelectorAll('.chapter')) {
    chapter.querySelectorAll('input, select, textarea').forEach((el, n) => {
      if (/^(hidden|submit|button|reset|file)$/.test(el.type)) return;
      if (!(el.type === 'checkbox' || el.type === 'radio') && !el.value) return;
      ui.controls.push({ chapter: chapter.id, n, value: el.value, checked: el.checked });
      if (el.type === 'search') ui.searching = true;
    });
    for (const b of chapter.querySelectorAll('button[aria-pressed]')) {
      const sel = selectorOf(b);
      if (sel) ui.pressed.push({ chapter: chapter.id, sel, on: b.getAttribute('aria-pressed') === 'true' });
    }
    chapter.querySelectorAll('details').forEach((d, n) => d.open && ui.folds.push({ chapter: chapter.id, n }));
  }
  return ui;
}

function restoreUI(ui) {
  const hash = location.hash;
  const state0 = history.state;
  for (const f of ui.folds) {
    const d = document.getElementById(f.chapter)?.querySelectorAll('details')[f.n];
    if (d && !d.open) {
      if (d.matches(FOLD)) d.dataset.silent = '1';
      d.open = true;
    }
  }
  // the pressed ones first (a group, a category, a view), then a toggle that was let go
  const press = (want) => {
    for (const p of ui.pressed.filter((x) => x.on === want)) {
      const b = document.getElementById(p.chapter)?.querySelector(p.sel);
      if (!b || (b.getAttribute('aria-pressed') === 'true') === want) continue;
      if (want || b.matches('[data-view-toggle]')) b.click();
    }
  };
  press(true);
  press(false);
  for (const c of ui.controls) {
    const el = document.getElementById(c.chapter)?.querySelectorAll('input, select, textarea')[c.n];
    if (!el) continue;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = c.checked;
    else el.value = c.value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio' ? 'change' : 'input', { bubbles: true }));
  }
  // choosing a view again must not move the address
  if (location.hash !== hash) history.replaceState(state0, '', hash);
}

/* The reader's place: the piece of the page nearest the top of the window, and how far below the top it is. */
const PLACE =
  '.threshold__plate, .block, .hscroll__head, .hscroll__track > *, .tl__item, .mini, .region__name, .country, .inst, .fruit, .person, .logo, .pub, .term, .ev, .principle, .lens, .seedhead, .names > li, .field, .globe, .graph, .form, .gate__door, .dash__card';

function findPlace() {
  const y = window.scrollY;
  const i = Math.max(0, state.tops.findLastIndex((top) => top <= y + 2));
  const span = (state.tops[i + 1] ?? document.documentElement.scrollHeight) - state.tops[i];
  const place = { i, part: span > 0 ? Math.min(1, Math.max(0, (y - state.tops[i]) / span)) : 0, n: -1, offset: 0 };
  const header = $('.top').offsetHeight;
  const vh = window.innerHeight;
  let nearest = vh;
  document
    .getElementById(CHAPTER_LIST[i].id)
    .querySelectorAll(PLACE)
    .forEach((el, n) => {
      if (!el.getClientRects().length || el.closest('.is-pinned')) return;
      const top = el.getBoundingClientRect().top;
      const d = Math.abs(top - header);
      if (top < vh && d < nearest) {
        nearest = d;
        place.n = n;
        place.offset = top;
      }
    });
  return place;
}

function goToPlace(place) {
  measure();
  const el = place.n >= 0 ? document.getElementById(CHAPTER_LIST[place.i].id).querySelectorAll(PLACE)[place.n] : null;
  if (el && el.getClientRects().length && !el.closest('.is-pinned')) {
    scrollToY(el.getBoundingClientRect().top + window.scrollY - place.offset, false);
    return;
  }
  // that piece is gone or folded away: the same share of the way through the chapter
  const span = (state.tops[place.i + 1] ?? document.documentElement.scrollHeight) - state.tops[place.i];
  scrollToY(state.tops[place.i] + place.part * span, false);
}

/** The things that fold open in place and have an address of their own: a glossary term, an activity. */
const FOLD = '.term > details, .ev > details';
let foldFocus = null; // the summary of a fold just closed, to take the focus back after the history steps back

/** The openers of a panel that can be seen now. */
const visibleOpeners = (route) => [...main.querySelectorAll(`[data-open="${CSS.escape(route)}"]`)].filter((el) => el.getClientRects().length);

/**
 * Where the reader is, kept in the history: the height (exact while the window
 * and the language stay the same), the piece of the chapter and its offset
 * (for another window size, after a rotation or a reload) and, when a panel
 * is opened, the control that opened it (to come back to it).
 */
function placeNow(opener) {
  const place = { ...findPlace(), y: Math.round(window.scrollY), w: window.innerWidth, h: window.innerHeight, lang: state.lang };
  if (opener?.dataset?.open && main.contains(opener)) {
    const same = visibleOpeners(opener.dataset.open);
    place.open = opener.dataset.open;
    place.k = Math.max(0, same.indexOf(opener));
    place.openTop = Math.round(opener.getBoundingClientRect().top);
  }
  return place;
}

/** Back to a place kept by placeNow. `reload`: the page was loaded again, so its heights are not to be trusted. */
function restorePlace(place, { reload = false } = {}) {
  measure();
  const same = place.w === window.innerWidth && Math.abs(place.h - window.innerHeight) <= 120 && place.lang === state.lang;
  if (same && !reload && typeof place.y === 'number') {
    scrollToY(place.y, false);
    return;
  }
  if (place.open) {
    const list = visibleOpeners(place.open);
    const el = list[place.k] || list[0];
    if (el && !el.closest('.is-pinned')) {
      // the opener where it was in the window, or as near as this window allows: always in sight
      const header = $('.top').offsetHeight;
      const dock = $('[data-dock]').getBoundingClientRect();
      const bottom = dock.width > window.innerWidth * 0.6 ? dock.top : window.innerHeight; // the phone's bottom bar
      const r = el.getBoundingClientRect();
      const top = Math.max(header + 12, Math.min(place.openTop, bottom - Math.min(r.height, bottom - header - 24) - 12));
      scrollToY(r.top + window.scrollY - top, false);
      return;
    }
  }
  goToPlace(place);
}

/**
 * Do something that changes the height of the page (another language, another
 * window size) and leave the reader where they were: on the same piece of the
 * same chapter. `place` is where they were before the change, when the change
 * has already moved things (a resize).
 */
function keepPlace(change, place = findPlace()) {
  change();
  goToPlace(place);
  ScrollTrigger.update();
}

function closeMenu() {
  const menu = $('[data-menu]');
  if (menu.hidden) return;
  menu.hidden = true;
  $('[data-menu-toggle]').setAttribute('aria-expanded', 'false');
}

function setPaused(value) {
  state.paused = value;
  root.classList.toggle('is-paused', value);
  scene?.setPaused(value);
  try {
    sessionStorage.setItem('ri3:v2-paused', value ? '1' : '');
  } catch {
    /* not remembered */
  }
  const t = state.t;
  const btn = $('[data-pause]');
  btn.setAttribute('aria-pressed', String(value));
  btn.title = value ? t.resumeMotion : t.pauseMotion;
  btn.innerHTML = `${icon(value ? 'play' : 'pause', 18)}<span class="dock__label">${esc(value ? t.resumeMotion : t.pauseMotion)}</span>`;
}

/* -------------------------------------------------------------------- start */
function startScene() {
  const wrap = $('[data-scene]');
  const breathers = () => document.querySelectorAll('[data-breath]');
  let list = breathers();
  let n = 0;
  scene = createScene({
    wrap,
    still: $('.scene__still', wrap),
    live: $('.scene__live', wrap),
    accents: CHAPTER_LIST.map((ch) => ch.accent),
    // one breath for everything that breathes: the canvas takes it directly,
    // the page takes it as --breath on the few elements that ask for it
    onBreath: (value) => {
      if ((n += 1) % 3) return;
      if (n % 90 === 0) list = breathers();
      const v = value.toFixed(3);
      for (const el of list) el.style.setProperty('--breath', v);
    },
  });
  if (!scene) {
    // no canvas: the finished first screen as a still picture
    wrap.innerHTML = stillSVG(window.innerWidth / window.innerHeight < 0.8 ? 'tall' : 'wide');
    wrap.classList.add('scene--still');
  }
}

/** The block that holds the control which opens a panel (a founder's seed, a portrait, a card), in the panel's own chapter. */
function openerBlock(route, owner) {
  const chapter = document.getElementById(owner);
  const all = [...chapter.querySelectorAll(`[data-open="${CSS.escape(route)}"]`)];
  const shown = all.find((el) => el.getClientRects().length);
  let node = (shown || all[0])?.closest('.block, .hscroll, .stop, .fruit, .founders') || null;
  // folded away (a list showing its first dozen, the field on a phone): the nearest piece that is on show
  while (node && node !== chapter && !node.getClientRects().length) node = node.parentElement;
  return node && node !== chapter ? node : chapter;
}

/** The person, nucleus or card that opens a panel, for the focus to return to when it was opened by its address. */
function openerOf(route) {
  const owner = ownerOf(route, state.c);
  const chapter = owner ? document.getElementById(owner) : main;
  return visibleOpeners(route).find((el) => chapter.contains(el)) || visibleOpeners(route)[0] || null;
}

async function boot() {
  // Back and Forward are answered here (see the popstate listener), not by the browser's guess
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  root.classList.toggle('is-calm', prefersReducedMotion());
  state.t = strings[state.lang] || strings.es;
  try {
    state.paused = sessionStorage.getItem('ri3:v2-paused') === '1';
  } catch {
    /* fine */
  }
  startScene(); // the network does not wait for the words
  state.c = await loadContent(state.lang);
  panels = createPanels({
    dialog: document.getElementById('panel'),
    getCtx: ctx,
    chapterHash,
    remember: (opener) => placeNow(opener),
    openerOf,
    // the page behind a panel stands still
    onToggle: (open) => (open ? lenis?.stop() : lenis?.start()),
  });
  startLenis();
  renderChrome();
  renderChapters();
  bind();
  // every picture and video opens in place, over the story and over a panel; the page stands still behind it
  initLightbox({ version: 'v2', auto: true });
  window.addEventListener('ri3:lightbox', (event) => {
    if (event.detail.open) lenis?.stop();
    else if (!panels?.current) lenis?.start();
    scene?.setPaused(event.detail.open || state.paused); // and the network rests while it is out of sight
  });
  if (state.paused) setPaused(true);
  ScrollTrigger.refresh();
  measure();

  // an address that names a chapter, a block or a panel
  const hash = decodeURIComponent(location.hash.slice(1));
  const owner = hash ? ownerOf(hash, state.c) : null;
  const target = !owner && hash ? document.getElementById(hash) : null;
  // a reload: the entry still holds the place the reader had reached, in the chapter the address names
  const kept = history.state?.place;
  const named = owner || target?.closest('.chapter')?.id || (!hash ? CHAPTER_LIST[0].id : null);
  // (the address follows the chapter in the upper third of the window, the place the one at its top: one apart at most)
  const namedAt = CHAPTER_LIST.findIndex((ch) => ch.id === named);
  const keep = kept && Number.isInteger(kept.i) && namedAt >= 0 && (namedAt === kept.i || namedAt === kept.i + 1) ? kept : null;
  if (owner) {
    // behind the panel, the page rests on the block of the control that opens it, not on the chapter's top
    hold(keep ? () => restorePlace(keep, { reload: true }) : openerBlock(hash, owner));
    realign();
    panels.sync();
  } else if (target) {
    reveal(target);
    hold(keep ? () => restorePlace(keep, { reload: true }) : target);
    realign();
  } else if (keep) {
    hold(() => restorePlace(keep, { reload: true }));
    realign();
  }
  follow();
  window.__site.ready = true;
  root.classList.add('is-ready');
  // fonts and pictures settle the layout a moment later
  const settle = () => {
    if (held) {
      pins();
      ScrollTrigger.refresh();
      measure();
      realign();
    } else {
      keepPlace(() => {
        pins();
        ScrollTrigger.refresh();
      });
    }
    onScroll();
  };
  document.fonts?.ready.then(settle);
  window.addEventListener('load', settle);
}

/** Something the page needs did not arrive: say so, in the page's language, with a way to try again. */
function loadFailed(error) {
  console.error(error);
  if (window.__site.ready) return;
  window.__ri3LoadFailed?.();
}

boot().catch(loadFailed);