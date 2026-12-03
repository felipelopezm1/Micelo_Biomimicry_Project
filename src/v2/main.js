/**
 * RI³ v2 «Micelio» · one page, ten chapters, over a mycelium that grows from
 * the seed of the logo as the reader scrolls.
 *
 * This file is the conductor: it loads the content in the reader's language,
 * writes the chapters, starts the network behind them, and keeps four things
 * in step with the scroll: the network's camera and growth, the chapter rail,
 * the address hash, and `window.__site`.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getLang, setLang, loadContent, onLangChange } from '../shared/i18n.js';
import { prefersReducedMotion, onReducedMotionChange } from '../shared/motion.js';
import { logoSVG } from '../shared/brand/logo.js';
import { strings, CHAPTER_LIST } from './strings.js';
import { esc, icon, link, pad2, debounce } from './util.js';
import { createScene, stillSVG } from './network/scene.js';
import { createPanels, ownerOf } from './panels.js';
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

/** What the chapters may ask of the page. */
const app = {
  paused: () => state.paused,
  reduced: () => prefersReducedMotion(),
  refresh: debounce(() => {
    ScrollTrigger.refresh();
    measure();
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
  rail.setAttribute('aria-label', t.chapters);
  rail.innerHTML = `<ol role="list">${items}</ol><span class="rail__thread" aria-hidden="true"><i></i></span>`;
  const menu = $('[data-menu]');
  menu.setAttribute('aria-label', t.chapters);
  menu.innerHTML = `<ol role="list">${items}</ol>`;
  $('[data-menu-toggle]').setAttribute('aria-label', t.chapters);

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
      <nav class="foot__col" aria-label="${esc(t.footerNav)}">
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
        <p><a class="arrowlink" href="/">${icon('arrow', 16)} ${esc(t.backToChooser)}</a></p>
        <p class="fine">${esc(t.footerNote)}</p>
      </div>
    </div>
    <p class="foot__legal">© ${year} ${esc(ui.footer.rights)}. ${esc(ui.footer.openAccess)} ISSN ${esc(c.meta.issn)}.</p>`;
}

/* ---------------------------------------------------------------- chapters */
function renderChapters() {
  for (const off of state.cleanups.splice(0)) off?.();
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
    { calm: '(prefers-reduced-motion: reduce)', wide: '(min-width: 900px) and (min-height: 560px)' },
    (context) => {
      const { calm, wide } = context.conditions;
      if (calm) return undefined;

      // things arrive: a short rise, once
      const reveals = gsap.utils.toArray('[data-reveal]');
      gsap.set(reveals, { autoAlpha: 0, y: 26 });
      ScrollTrigger.batch(reveals, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.08, overwrite: true }),
      });
      for (const group of gsap.utils.toArray('[data-reveal-group]')) {
        const kids = [...group.children];
        gsap.set(kids, { autoAlpha: 0, y: 30 });
        ScrollTrigger.create({
          trigger: group,
          start: 'top 85%',
          once: true,
          onEnter: () => gsap.to(kids, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07 }),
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

      // the two sideways journeys: pinned, moved by the scroll (wide screens only)
      if (wide) {
        for (const box of gsap.utils.toArray('[data-hscroll]')) {
          const track = $('.hscroll__track', box);
          box.classList.add('is-pinned');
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
            const st = tween.scrollTrigger;
            box.scrollLeft = 0;
            const want = Math.min(1, Math.max(0, (card.offsetLeft - 40) / Math.max(1, distance())));
            window.scrollTo({ top: st.start + want * (st.end - st.start), behavior: 'auto' });
          };
          track.addEventListener('focusin', onFocus);
          context.add(() => () => track.removeEventListener('focusin', onFocus));
        }
      }
      return () => {
        for (const box of document.querySelectorAll('[data-hscroll]')) box.classList.remove('is-pinned');
        gsap.set('[data-reveal], [data-reveal-group] > *', { clearProps: 'all' });
      };
    },
  );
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
  if (label && t) label.innerHTML = `<span class="top__num">${pad2(index + 1)}<span aria-hidden="true"> / ${CHAPTER_LIST.length}</span></span><span class="top__name">${esc(t.chapterNames[ch.id])}</span>`;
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

function goTo(index, smooth = true) {
  const i = Math.min(CHAPTER_LIST.length - 1, Math.max(0, index));
  window.scrollTo({ top: Math.round(state.tops[i]) + 1, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
}

/* ------------------------------------------------------------------- events */
function bind() {
  ScrollTrigger.addEventListener('refresh', measure);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', debounce(() => {
    measure();
    onScroll();
  }, 150));

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open]');
    if (opener) {
      event.preventDefault();
      closeMenu();
      panels.open(opener.dataset.open);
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
    if (anchor) closeMenu();
    else if (!event.target.closest('[data-menu]')) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('[data-menu]').hidden) {
      closeMenu();
      $('[data-menu-toggle]').focus();
    }
  });

  // content that changes height (pictures arriving, "show more") moves the chapters
  let settle = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const before = state.tops.join();
      measure();
      if (before !== state.tops.join()) {
        ScrollTrigger.refresh();
        onScroll();
      }
    }, 250);
  });
  ro.observe(main);
  main.addEventListener('toggle', () => app.refresh(), true);

  onLangChange(async (lang) => {
    // keep the reader's place: the same chapter, the same way through it
    const y = window.scrollY;
    const i = state.tops.findLastIndex((top) => top <= y + 2);
    const span = (state.tops[i + 1] ?? document.documentElement.scrollHeight) - state.tops[i];
    const part = span > 0 ? (y - state.tops[i]) / span : 0;
    state.lang = lang;
    state.c = await loadContent(lang);
    state.t = strings[lang] || strings.es;
    window.__site.lang = lang;
    renderChrome();
    renderChapters();
    ScrollTrigger.refresh();
    measure();
    const span2 = (state.tops[i + 1] ?? document.documentElement.scrollHeight) - state.tops[i];
    window.scrollTo({ top: state.tops[i] + part * span2, behavior: 'auto' });
    root.dataset.chapter = '';
    follow();
    panels.refresh();
  });

  onReducedMotionChange((reduced) => {
    scene?.setReduced(reduced);
    root.classList.toggle('is-calm', reduced);
    app.refresh();
  });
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

async function boot() {
  root.classList.toggle('is-calm', prefersReducedMotion());
  state.t = strings[state.lang] || strings.es;
  try {
    state.paused = sessionStorage.getItem('ri3:v2-paused') === '1';
  } catch {
    /* fine */
  }
  startScene(); // the network does not wait for the words
  state.c = await loadContent(state.lang);
  panels = createPanels({ dialog: document.getElementById('panel'), getCtx: ctx, chapterHash });
  renderChrome();
  renderChapters();
  bind();
  if (state.paused) setPaused(true);
  ScrollTrigger.refresh();
  measure();

  // an address that names a chapter, a block or a panel
  const hash = decodeURIComponent(location.hash.slice(1));
  const owner = hash ? ownerOf(hash, state.c) : null;
  if (owner) {
    const i = CHAPTER_LIST.findIndex((ch) => ch.id === owner);
    window.scrollTo({ top: state.tops[i] + 1, behavior: 'auto' });
    panels.sync();
  } else if (hash && document.getElementById(hash)) {
    document.getElementById(hash).scrollIntoView({ behavior: 'auto', block: 'start' });
  }
  follow();
  window.__site.ready = true;
  root.classList.add('is-ready');
  // fonts and pictures settle the layout a moment later
  document.fonts?.ready.then(() => app.refresh());
  window.addEventListener('load', () => app.refresh());
}

boot();
