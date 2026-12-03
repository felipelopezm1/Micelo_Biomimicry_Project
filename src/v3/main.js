/**
 * v3 · Bosque: the page. Real DOM over a fixed canvas: a header, a chapter
 * rail, ten chapters of text plates and the panels. The page scrolls
 * natively; the scene (loaded afterwards, on demand) follows the scroll.
 * "Modo lectura" is the same DOM without the scene.
 */
import { getLang, setLang, loadContent, onLangChange } from '../shared/i18n.js';
import { bindContactForm, composeMailto } from '../shared/contact.js';
import { enterDemo, leaveDemo, isDemo, demoSession, onPortalChange } from '../shared/portal.js';
import { prefersReducedMotion, hasWebGL, onReducedMotionChange } from '../shared/motion.js';
import { logoSVG, descriptor } from '../shared/brand/logo.js';
import { CHAPTERS, S } from './strings.js';
import { renderChapters, footerHTML, portalDashHTML, REGION_TONE } from './chapters.js';
import { parseHash, buildPanel } from './panels.js';
import { esc, clamp, flatInstitutions } from './util.js';

const MODE_KEY = 'ri3:v3:modo';
const root = document.documentElement;
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const params = new URLSearchParams(window.location.search);
const state = {
  lang: getLang(),
  content: null,
  s: null,
  mode: root.dataset.mode === 'lectura' ? 'lectura' : 'bosque',
  modeReason: '',
  chapter: 0,
  u: 0,
  scene: null,
  sceneLoading: false,
  stops: [],
  contact: null,
  panel: null,
};

/** What a test or the owner can read from the console. */
const site = (window.__site = {
  version: 'v3',
  lang: state.lang,
  chapter: CHAPTERS[0].id,
  chapterIndex: 0,
  progress: 0,
  u: 0,
  mode: state.mode,
  quality: 'none',
  fps: 0,
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  scene: 'idle',
  panel: null,
  ready: false,
});

/* ------------------------------------------------------------------- mode */

function initialMode() {
  const asked = params.get('modo');
  if (asked === 'lectura') return ['lectura', 'query'];
  if (!hasWebGL()) return ['lectura', 'nowebgl'];
  if (asked === 'bosque') return ['bosque', 'query'];
  let saved = null;
  try {
    saved = window.localStorage.getItem(MODE_KEY);
  } catch {
    /* no storage: carry on */
  }
  if (saved === 'lectura' || saved === 'bosque') return [saved, 'saved'];
  if (prefersReducedMotion()) return ['lectura', 'reduced'];
  if (navigator.connection && navigator.connection.saveData) return ['lectura', 'savedata'];
  return ['bosque', 'default'];
}

/** Where the reader is, so a change of layout does not lose the place. */
function place() {
  const sections = $$('.chapter');
  const sec = sections[state.chapter];
  if (!sec) return null;
  const r = sec.getBoundingClientRect();
  return { index: state.chapter, frac: clamp((window.innerHeight * 0.4 - r.top) / Math.max(1, r.height)) };
}
function restore(p) {
  if (!p) return;
  const sec = $$('.chapter')[p.index];
  if (!sec) return;
  const top = sec.getBoundingClientRect().top + window.scrollY + p.frac * sec.offsetHeight - window.innerHeight * 0.4;
  window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
}

function applyMode(asked, { remember = false, announce = false, reason = '' } = {}) {
  // the forest cannot be entered without WebGL: stay readable, and say why
  const noWebgl = asked === 'bosque' && !hasWebGL();
  const mode = noWebgl ? 'lectura' : asked;
  if (noWebgl) {
    reason = 'nowebgl';
    remember = false;
  }
  const before = state.content ? place() : null;
  state.mode = mode;
  state.modeReason = reason || state.modeReason;
  root.dataset.mode = mode;
  root.dataset.theme = mode === 'lectura' ? 'light' : 'dark';
  if (remember) {
    try {
      window.localStorage.setItem(MODE_KEY, mode);
    } catch {
      /* not remembered */
    }
    if (params.has('modo')) {
      const url = new URL(window.location.href);
      url.searchParams.set('modo', mode);
      window.history.replaceState(window.history.state, '', url);
    }
  }
  dressChapters();
  syncChrome();
  if (mode === 'bosque') {
    if (state.scene && !state.scene.alive()) dropScene();
    startScene();
  } else {
    state.scene?.setPaused(true);
    site.scene = state.scene ? 'paused' : site.scene;
  }
  if (state.scene && mode === 'bosque') {
    state.scene.setPaused(Boolean(state.panel));
    site.scene = 'running';
  }
  site.mode = mode;
  if (before) {
    buildStops();
    restore(before);
  }
  if (noWebgl) status(state.s.sceneNoWebgl, 9000);
  else if (announce && mode === 'lectura') status(state.s.readingModeOn, 4000);
  else if (announce && state.scene) status(state.s.sceneReady, 4000);
}

/** Plates wear the hour's ground in the forest and plain paper in reading mode. */
function dressChapters() {
  const forest = state.mode === 'bosque';
  for (const sec of $$('.chapter')) {
    const theme = sec.dataset.plateTheme || 'light';
    for (const p of $$('.plate', sec)) {
      if (forest) p.dataset.theme = theme;
      else delete p.dataset.theme;
    }
  }
  for (const d of $$('main details.more, main details.region')) {
    if (!forest) d.open = true;
    else if (!d.dataset.touched) d.open = d.matches('.region') && d === d.parentElement.firstElementChild;
  }
  const panel = $('[data-panel]');
  panel.dataset.theme = forest ? 'dark' : 'light';
}

/* ----------------------------------------------------------------- chrome */

let statusTimer = 0;
function status(text, hold = 0) {
  const el = $('[data-scene-status]');
  if (!el) return;
  window.clearTimeout(statusTimer);
  el.textContent = text || '';
  el.classList.toggle('is-on', Boolean(text));
  if (text && hold) statusTimer = window.setTimeout(() => status(''), hold);
}

function syncChrome() {
  const { s, lang, content } = state;
  if (!s) return;
  const forest = state.mode === 'bosque';
  const ch = CHAPTERS[state.chapter];
  const names = s.chapters[ch.id];
  const topbar = $('[data-topbar]');
  const theme = forest ? ch.theme : 'light';
  topbar.dataset.theme = theme;
  $('[data-rail]').dataset.theme = theme;
  $('[data-dock]').dataset.theme = theme;
  const logo = $('[data-logo]');
  const tone = theme === 'dark' ? 'reversed' : 'color';
  if (logo.dataset.tone !== tone + lang) {
    logo.dataset.tone = tone + lang;
    logo.setAttribute('aria-label', `RI³ · ${descriptor[lang]}`);
    logo.innerHTML = logoSVG({ layout: 'compact', mark: 'seed', lang, tone, height: 34, title: null });
  }
  $('[data-chapter-num]').textContent = String(state.chapter + 1).padStart(2, '0');
  $('[data-chapter-name]').textContent = names.name;
  $('[data-rail-count]').textContent = `${String(state.chapter + 1).padStart(2, '0')} / ${CHAPTERS.length}`;
  $('[data-rail-current]').textContent = names.name;
  const toggle = $('[data-mode-toggle]');
  toggle.setAttribute('aria-pressed', String(!forest));
  $('[data-mode-label]').textContent = s.readingMode;
  toggle.title = forest ? s.skipWalkHint : s.enterForest;
  const skip = $('[data-skip]');
  skip.textContent = forest ? s.skipWalk : s.enterForest;
  skip.title = forest ? s.skipWalkHint : '';
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  $('[data-lang-group]').setAttribute('aria-label', content.ui.language);
  $('[data-contact-link]').textContent = content.ui.contact;
  $('.skip-link').textContent = content.ui.skipToContent;
  $('[data-rail]').setAttribute('aria-label', s.chaptersNav);
  $('[data-rail-hint]').textContent = `${s.openChapters}: `;
  $$('[data-rail-list] a').forEach((a, i) => {
    if (i === state.chapter) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
  $('[data-panel-close-label]').textContent = content.ui.close;
  $('[data-panel-close]').setAttribute('aria-label', s.panelClose);
}

function renderRail() {
  const { s } = state;
  $('[data-rail-list]').innerHTML = CHAPTERS.map((ch, i) => {
    const t = s.chapters[ch.id];
    return `<li><a href="#${ch.id}"><span class="rail__dot" aria-hidden="true"></span><span class="rail__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="rail__name">${esc(
      t.name,
    )} <small>${esc(t.label)}</small></span></a></li>`;
  }).join('');
}

/* ------------------------------------------------------------- the content */

function render() {
  const { content: c, s, lang } = state;
  const main = $('[data-main]');
  const keep = state.contact;
  keep?.destroy();
  main.innerHTML = renderChapters(c, s, lang) + footerHTML(c, s);
  document.title = s.pageTitle;
  root.lang = lang;
  $('meta[name="description"]')?.setAttribute('content', c.meta.description);
  renderRail();
  buildHotspots();
  dressChapters();
  bindPortal();
  const form = $('#formulario');
  state.contact = bindContactForm(form, { to: c.meta.email, subjectPrefix: '[RI³ web]', lang: () => getLang() });
  for (const d of $$('main details')) d.addEventListener('toggle', () => (d.dataset.touched = '1'), { once: true });
  syncChrome();
  buildStops();
  site.lang = lang;
}

function bindPortal() {
  const { content: c, s, lang } = state;
  const gate = $('[data-portal-gate]');
  const dash = $('[data-portal-dash]');
  const request = $('[data-portal-request]');
  request.href = composeMailto({ to: c.meta.email, subject: s.portalRequestSubject, body: s.portalRequestBody });
  const draw = (focus = false) => {
    const inside = isDemo();
    gate.hidden = inside;
    dash.innerHTML = inside ? portalDashHTML(c, s, demoSession(), lang) : '';
    dash.querySelector('[data-portal-leave]')?.addEventListener('click', () => {
      leaveDemo();
      $('#portal-name')?.focus();
    });
    if (inside && focus) dash.querySelector('[data-dash-title]')?.focus();
    site.portal = inside ? 'demo' : 'out';
    buildStops();
  };
  $('[data-portal-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    enterDemo({ name: $('#portal-name').value });
  });
  state.offPortal?.();
  state.offPortal = onPortalChange(() => draw(true));
  draw();
}

/* ---------------------------------------------------- scroll, chapter, path */

/**
 * Scroll position to path position, from where the sections really are, so
 * it survives any change of copy length. While a chapter's plates pass, the
 * camera drifts around its clearing (u from i - 0.25 to i + 0.25); while the
 * walk between two chapters passes, it travels (i + 0.25 to i + 0.75).
 */
function buildStops() {
  const sections = $$('.chapter');
  if (!sections.length) return;
  const half = window.innerHeight * 0.5;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const stops = [];
  sections.forEach((sec, i) => {
    const top = sec.offsetTop;
    const walk = $('.walk', sec);
    stops.push({ y: i === 0 ? 0 : top - half, u: i === 0 ? 0 : i - 0.25 });
    if (walk && walk.offsetHeight) stops.push({ y: top + walk.offsetTop - half, u: i + 0.25 });
    else if (i === sections.length - 1) stops.push({ y: Math.max(max, top - half + 1), u: i });
    else stops.push({ y: top + sec.offsetHeight - half, u: i + 0.5 });
  });
  state.stops = stops;
  state.max = max;
  state.sections = sections;
  state.tops = sections.map((sec) => sec.offsetTop);
  onScroll();
}

function pathAt(y) {
  const stops = state.stops;
  if (!stops.length) return 0;
  if (y <= stops[0].y) return stops[0].u;
  for (let i = 1; i < stops.length; i += 1) {
    if (y <= stops[i].y) {
      const a = stops[i - 1];
      const b = stops[i];
      return a.u + ((b.u - a.u) * (y - a.y)) / Math.max(1, b.y - a.y);
    }
  }
  return stops[stops.length - 1].u;
}

/**
 * Where the reader is, as a share of the chapter on screen: kept at every
 * scroll, so that a rotation or a resized window (which moves every chapter)
 * can put them back in the same clearing.
 */
let lastPlace = null;
let lastWidth = window.innerWidth;
function notePlace() {
  const sec = state.sections && state.sections[state.chapter];
  if (sec) lastPlace = { sec, frac: (window.scrollY - sec.offsetTop) / Math.max(1, sec.offsetHeight) };
}
function onResize() {
  const width = window.innerWidth;
  const moved = width !== lastWidth;
  lastWidth = width;
  const p = lastPlace;
  buildStops();
  // only a change of width reflows the chapters (their gaps are in vh of the large viewport,
  // so a phone's address bar coming and going changes nothing and must not move the page)
  if (moved && p && document.contains(p.sec)) {
    window.scrollTo({ top: Math.max(0, p.sec.offsetTop + p.frac * p.sec.offsetHeight), behavior: 'instant' });
    if (state.panel) returnY = window.scrollY; // an open panel closes onto the new place
  }
}

let scrollQueued = false;
function onScroll() {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    scrollQueued = false;
    const y = window.scrollY;
    const mark = y + window.innerHeight * 0.45;
    let index = 0;
    (state.tops || []).forEach((top, i) => {
      if (top <= mark) index = i;
    });
    state.u = pathAt(y);
    site.u = Math.round(state.u * 1000) / 1000;
    site.progress = Math.round(clamp(y / (state.max || 1)) * 1000) / 1000;
    site.scrollMax = state.max;
    root.style.setProperty('--progress', String(site.progress));
    if (index !== state.chapter || site.chapter !== CHAPTERS[index].id) {
      state.chapter = index;
      site.chapter = CHAPTERS[index].id;
      site.chapterIndex = index;
      root.dataset.chapter = CHAPTERS[index].id;
      if (state.s) syncChrome();
    }
    notePlace();
  });
}

/* --------------------------------------------------------------- hotspots */

/**
 * The DOM twins of the scene's objects: real links, in the tab order of
 * their chapter, moved each frame to where their object is on screen.
 */
function buildHotspots() {
  const { content: c, s } = state;
  const add = (chapter, key, href, label, { sub = '', cls = '', show = false, panel = true } = {}) => {
    const list = $(`[data-hotspots="${chapter}"]`);
    if (!list) return;
    const li = document.createElement('li');
    li.innerHTML = `<a class="hotspot${cls ? ` ${cls}` : ''}${show ? ' hotspot--named' : ''}${panel ? ' js-panel' : ''}" href="#${esc(href)}" data-key="${esc(key)}" hidden>
      <span class="hotspot__ring" aria-hidden="true"></span>
      <span class="hotspot__label"><strong>${esc(label)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</span></a>`;
    list.append(li);
  };
  const note = (chapter, key, label, cls) => {
    const list = $(`[data-hotspots="${chapter}"]`);
    if (!list) return;
    const li = document.createElement('li');
    li.setAttribute('aria-hidden', 'true');
    li.innerHTML = `<span class="scene-label ${cls}" data-key="${esc(key)}" hidden>${esc(label)}</span>`;
    list.append(li);
  };
  add('amanecer', 'seed', 'carta', s.hotspot.seed, { panel: false });
  add('la-ceiba', 'ceiba', 'ceiba-centro', s.hotspot.ceiba, { panel: false, show: true });
  for (const region of c.universities.regions) {
    const tone = REGION_TONE[region.id] || 'moss';
    note('bajo-tierra', `region-${region.id}`, region.name, `scene-label--region scene-label--${tone}`);
    for (const country of region.countries) {
      note(
        'bajo-tierra',
        `pais-${country.iso2}`,
        country.pending ? `${country.name} · ${s.uniPending.toLowerCase()}` : country.name,
        `scene-label--country scene-label--${tone}${country.pending ? ' scene-label--pending' : ''}`,
      );
      for (const inst of country.institutions) {
        add('bajo-tierra', `institucion-${inst.id}`, `institucion-${inst.id}`, inst.name, { sub: country.name, cls: `hotspot--node hotspot--${tone}` });
      }
    }
  }
  c.nuclei.forEach((n) => add('nucleos', `nucleo-${n.id}`, `nucleo-${n.id}`, n.shortName, { sub: n.name, show: true }));
  add('miembros', 'cloud', 'panel-miembros', s.hotspot.cloud, { show: true });
  add('biblioteca', 'stump', 'panel-publicaciones/revista', s.hotspot.stump, { show: true });
  c.events.symposia.forEach((sy) => add('encuentros', `simposio-${sy.id}`, `simposio-${sy.id}`, `${sy.edition} · ${sy.city}`, { sub: String(sy.year), show: true }));
  add('encuentros', 'fire', 'evento-mar-cantabrico', s.hotspot.fire, { show: true });
  add('portal', 'door', 'portal', s.hotspot.door, { panel: false, show: true });
  for (const list of $$('[data-hotspots]')) list.hidden = !list.children.length;
  state.scene?.setHotspots($$('[data-hotspots] [data-key]'));
}

function sceneData() {
  const c = state.content;
  return {
    regions: c.universities.regions.map((r) => ({
      id: r.id,
      countries: r.countries.map((k) => ({ iso2: k.iso2, pending: k.pending, institutions: k.institutions.map((i) => i.id) })),
    })),
    nuclei: c.nuclei.map((n) => n.id),
    symposia: c.events.symposia.map((x) => x.id),
    members: c.members.people.length,
    publications: c.publications.items.map((p) => p.category),
    issues: c.publications.items.filter((p) => p.category === 'revista').length,
  };
}

/** Hovering or focusing a link that has a twin in the scene lights the twin, and the other way round. */
function bindHighlights() {
  const keyOf = (el) => {
    const t = el.closest?.('[data-key], [data-hot], [data-node]');
    if (!t) return null;
    return t.dataset.key || t.dataset.hot || (t.dataset.node ? `institucion-${t.dataset.node}` : null);
  };
  const set = (event, on) => {
    const key = keyOf(event.target);
    if (!key) return;
    state.scene?.highlight(key, on);
    if (key.startsWith('institucion-')) {
      const id = key.slice(12);
      $$(`[data-node="${CSS.escape(id)}"]`).forEach((a) => a.classList.toggle('is-lit', on));
    }
  };
  document.addEventListener('pointerover', (e) => set(e, true));
  document.addEventListener('pointerout', (e) => set(e, false));
  document.addEventListener('focusin', (e) => set(e, true));
  document.addEventListener('focusout', (e) => set(e, false));
}

/* ------------------------------------------------------------------ scene */

/** Let go of a scene whose WebGL context is gone, and give the next one a new canvas. */
function dropScene() {
  try {
    state.scene?.dispose();
  } catch {
    /* already gone */
  }
  state.scene = null;
  site.debug = null;
  delete root.dataset.scene;
  const old = $('canvas[data-scene]');
  old.replaceWith(old.cloneNode(false));
}

async function startScene() {
  if (state.scene || state.sceneLoading || state.mode !== 'bosque') return;
  if (!hasWebGL()) return; // applyMode has already said so
  state.sceneLoading = true;
  site.scene = 'loading';
  status(state.s.sceneLoading);
  try {
    const { createScene } = await import('./scene/index.js');
    if (state.mode !== 'bosque') {
      state.sceneLoading = false;
      return;
    }
    state.scene = await createScene({
      canvas: $('canvas[data-scene]'),
      data: sceneData(),
      getU: () => state.u,
      quality: params.get('calidad'),
      still: params.has('quieto'),
      reducedMotion: prefersReducedMotion(),
      onStats(stats) {
        Object.assign(site, stats);
      },
      onQuality(q, auto) {
        site.quality = q;
        if (auto) status(state.s.quality[q] || '', 2600);
      },
      onSlow() {
        slowHint();
      },
      onLost() {
        applyMode('lectura', { reason: 'failed' });
        status(state.s.sceneFailed, 9000);
      },
    });
    state.scene.setHotspots($$('[data-hotspots] [data-key]'));
    state.scene.setHidden(document.hidden);
    state.scene.setPaused(state.mode !== 'bosque' || Boolean(state.panel));
    site.debug = state.scene.debug;
    root.dataset.scene = 'ready';
    site.scene = state.mode === 'bosque' ? 'running' : 'paused';
    status(state.s.sceneReady, 2200);
  } catch (error) {
    console.warn('[v3] the scene could not start:', error);
    site.scene = 'failed';
    site.sceneError = String(error && error.message ? error.message : error);
    dropScene();
    applyMode('lectura', { reason: 'failed' });
    status(state.s.sceneFailed, 9000);
  }
  state.sceneLoading = false;
}

let hinted = false;
function slowHint() {
  if (hinted || state.mode !== 'bosque') return;
  hinted = true;
  const el = $('[data-scene-status]');
  window.clearTimeout(statusTimer);
  el.innerHTML = `${esc(state.s.sceneSlow)} <button type="button" class="linkbtn" data-slow>${esc(state.s.sceneSlowAction)}</button>`;
  el.classList.add('is-on');
  $('[data-slow]', el).addEventListener('click', () => applyMode('lectura', { remember: true, announce: true }));
  statusTimer = window.setTimeout(() => status(''), 12000);
}

/* ----------------------------------------------------------------- panels */

const panelEl = $('[data-panel]');
let opener = null;
let returnTo = null;
let returnY = 0;
let settle = null;

function openPanel(route, { fromLoad = false } = {}) {
  const { content: c, s, lang } = state;
  const built = buildPanel(route, c, s, lang);
  if (!built) return false;
  const already = panelEl.open;
  if (!already) {
    opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    returnTo = fromLoad ? built.home : CHAPTERS[state.chapter].id;
    if (fromLoad) document.getElementById(built.home)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    // the page behind keeps its place: nothing scrolls under a panel
    returnY = window.scrollY;
    root.classList.add('has-panel');
  }
  state.panel = { route, home: built.home };
  site.panel = window.location.hash.slice(1);
  panelEl.className = `panel${built.cls ? ` ${built.cls}` : ''}${built.narrow ? ' panel--narrow' : ''}`;
  $('[data-panel-kicker]').textContent = built.kicker || '';
  $('[data-panel-title]').textContent = built.title;
  const body = $('[data-panel-body]');
  body.innerHTML = built.html;
  built.wire?.(body);
  const home = s.chapters[built.home];
  $('[data-panel-back]').textContent = s.backTo(home ? home.name : '');
  if (!already) panelEl.showModal();
  $('[data-panel-scroll]').scrollTop = 0;
  $('[data-panel-title]').focus({ preventScroll: true });
  state.scene?.setPaused(true);
  return true;
}

/** Close the panel; `keepHash` when the address already changed (back button, another link). */
function closePanel({ keepHash = false } = {}) {
  if (!state.panel) return;
  state.panel = null;
  site.panel = null;
  if (panelEl.open) panelEl.close();
  root.classList.remove('has-panel');
  if (Math.abs(window.scrollY - returnY) > 1) window.scrollTo({ top: returnY, behavior: 'instant' });
  if (!keepHash) {
    // Closing is going back: the panels opened from the page were pushed onto the
    // history, so stepping back over them restores the address the reader had and
    // the browser keeps their place. A panel opened from its own address has
    // nothing behind it: its chapter takes its place in the address.
    const h = window.history.state || {};
    if (h.v3panel > 0 && !h.v3cold) {
      // the address the reader comes back to may name a place (#contenido after the skip link):
      // the browser would then move the focus there, so it is put back once the step is done
      settle = { el: opener && document.contains(opener) ? opener : null, y: returnY };
      window.history.go(-h.v3panel);
    } else window.history.replaceState({}, '', `#${returnTo || CHAPTERS[state.chapter].id}`);
  }
  state.scene?.setPaused(state.mode !== 'bosque');
  const back = opener && document.contains(opener) ? opener : $('[data-main]');
  opener = null;
  back?.focus?.({ preventScroll: true });
}

function route({ fromLoad = false } = {}) {
  const r = parseHash(window.location.hash);
  if (r && openPanel(r, { fromLoad })) return;
  if (state.panel) closePanel({ keepHash: true });
}

/* ------------------------------------------------------------------ start */

function bindOnce() {
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);
  if ('ResizeObserver' in window) new ResizeObserver(() => buildStops()).observe($('[data-main]'));
  window.addEventListener('hashchange', () => route());
  window.addEventListener('popstate', () => {
    const s = settle;
    settle = null;
    if (!s || state.panel) return;
    requestAnimationFrame(() => {
      if (state.panel) return;
      if (Math.abs(window.scrollY - s.y) > 1) window.scrollTo({ top: s.y, behavior: 'instant' });
      if (s.el && document.contains(s.el) && document.activeElement !== s.el) s.el.focus({ preventScroll: true });
    });
  });

  for (const b of $$('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
  onLangChange(async (lang) => {
    const before = place();
    state.lang = lang;
    state.content = await loadContent(lang);
    state.s = S(lang);
    render();
    restore(before);
    if (state.panel) {
      returnY = window.scrollY; // the page behind is another length now
      openPanel(state.panel.route);
    }
  });

  const flip = () => applyMode(state.mode === 'bosque' ? 'lectura' : 'bosque', { remember: true, announce: true });
  $('[data-mode-toggle]').addEventListener('click', flip);
  $('[data-skip]').addEventListener('click', flip);

  const rail = $('[data-rail]');
  const railToggle = $('[data-rail-toggle]');
  const closeRail = () => {
    rail.classList.remove('is-open');
    railToggle.setAttribute('aria-expanded', 'false');
  };
  railToggle.addEventListener('click', () => {
    const open = !rail.classList.contains('is-open');
    rail.classList.toggle('is-open', open);
    railToggle.setAttribute('aria-expanded', String(open));
  });
  rail.addEventListener('click', (e) => e.target.closest('a') && closeRail());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && rail.classList.contains('is-open')) {
      closeRail();
      railToggle.focus();
    }
  });
  document.addEventListener('click', (e) => !e.target.closest('[data-rail]') && closeRail());

  // the panel: its close button, the backdrop, Escape, and its "back to the chapter" button
  $('[data-panel-close]').addEventListener('click', () => closePanel());
  $('[data-panel-back]').addEventListener('click', () => closePanel());
  panelEl.addEventListener('cancel', (e) => {
    e.preventDefault();
    closePanel();
  });
  panelEl.addEventListener('click', (e) => {
    if (e.target === panelEl) closePanel();
  });
  // a link to a panel pushes the panel's address (so Back closes it) and opens it
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a.js-panel');
    const href = a?.getAttribute('href');
    if (!href || !parseHash(href)) return;
    e.preventDefault();
    if (href !== window.location.hash) {
      const h = window.history.state || {};
      window.history.pushState({ v3panel: (h.v3panel || 0) + 1, v3cold: Boolean(h.v3cold) }, '', href);
    }
    route();
  });

  bindHighlights();
  onReducedMotionChange((reduced) => state.scene?.setReducedMotion(reduced));
  document.addEventListener('visibilitychange', () => state.scene?.setHidden(document.hidden));
}

async function start() {
  const [mode, reason] = initialMode();
  state.content = await loadContent(state.lang);
  state.s = S(state.lang);
  state.mode = mode;
  state.modeReason = reason;
  root.dataset.mode = mode;
  root.dataset.theme = mode === 'lectura' ? 'light' : 'dark';
  site.mode = mode;
  render();
  bindOnce();
  site.ready = true;
  root.dataset.ready = 'true';
  const hadPanel = Boolean(parseHash(window.location.hash));
  if (hadPanel) window.history.replaceState({ v3panel: 0, v3cold: true }, '');
  route({ fromLoad: true });
  if (!hadPanel && window.location.hash.length > 1) {
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  if (mode === 'lectura') {
    if (reason === 'nowebgl') status(state.s.sceneNoWebgl, 9000);
    else if (reason === 'reduced') status(state.s.sceneReduced, 9000);
  } else {
    // the page is readable now; the scene comes afterwards
    const go = () => startScene();
    if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 600 });
    else window.setTimeout(go, 60);
  }
}

start();
