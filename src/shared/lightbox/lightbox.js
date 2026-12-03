/**
 * RI³ · one lightbox for every picture and video on the site. See README.md.
 *   const lb = initLightbox({ root, lang, manifest, version, auto });  lb.open(el); lb.close(); lb.destroy();
 */
import './lightbox.css';

const IMG = /\.(jpe?g|png|webp|avif|gif)$/i;
const VID = /\.(mp4|webm|ogv|mov|m4v)$/i;
const L = {
  es: { close: 'Cerrar', prev: 'Anterior', next: 'Siguiente', of: 'de', image: 'Imagen', video: 'Vídeo', error: 'No se pudo cargar.' },
  en: { close: 'Close', prev: 'Previous', next: 'Next', of: 'of', image: 'Image', video: 'Video', error: 'Could not be loaded.' },
};
// the media manifest, once the content spider has written it; a missing file is normal
const files = import.meta.glob('../content/media.json', { import: 'default' });
let count = 0;

const str = (v) => (v == null ? '' : String(v).trim());
const tr = (v, lang) => str(v && typeof v === 'object' ? (v[lang] ?? v.es ?? v.en) : v);
const dec = (p) => { try { return decodeURI(p); } catch { return p; } };
const abs = (u) => { try { return new URL(u, location.href); } catch { return null; } };
const pct = (e, el) => { const r = el.getBoundingClientRect(); return `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; };

/** YouTube or Vimeo address -> the embed address (youtube-nocookie), else null. */
export function embedFor(url) {
  const u = abs(url);
  if (!u || !/^https?:/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^(www|m)\./, '');
  const yt = host === 'youtu.be' ? u.pathname.slice(1)
    : /^youtube(-nocookie)?\.com$/.test(host) && (u.searchParams.get('v') || (u.pathname.match(/\/(?:embed|shorts|live)\/([\w-]+)/) || [])[1]);
  const t = parseInt(u.searchParams.get('t') || u.searchParams.get('start'), 10);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1${t ? `&start=${t}` : ''}`;
  const vm = host.endsWith('vimeo.com') && u.pathname.match(/(\d{5,})/);
  return vm ? `https://player.vimeo.com/video/${vm[1]}?autoplay=1&dnt=1` : null;
}

/** An ISO date (2019, 2019-04, 2019-04-01, or a range a/b) in the page language; free text as written. */
export function formatDate(value, lang = 'es') {
  const v = str(value);
  if (!v || v === 'null' || v === 'undefined') return '';
  const parse = (s) => {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(s.trim());
    return m && { d: new Date(Date.UTC(+m[1], (+m[2] || 1) - 1, +m[3] || 1)), o: { year: 'numeric', month: m[2] && 'long', day: m[3] && 'numeric', timeZone: 'UTC' } };
  };
  const [a, b] = v.split('/').map(parse);
  if (!a) return v;
  const f = new Intl.DateTimeFormat(lang, a.o);
  return b ? f.formatRange(a.d, b.d) : f.format(a.d);
}

/** options: root, lang (string or function; default <html lang>), manifest, version, auto. */
export function initLightbox({ root = document, lang, manifest, version, auto = false } = {}) {
  const html = document.documentElement;
  const scope = root.querySelectorAll ? root : document;
  const ver = version || html.dataset.version || (location.pathname.match(/\/(v[123])\//) || [])[1] || 'v1';
  const lg = () => (str(typeof lang === 'function' ? lang() : lang) || html.lang).startsWith('en') ? 'en' : 'es';
  let meta = null, items = [], index = 0, trigger = null, zoom = false, timer = 0, sx = 0, sy = 0;
  const load = typeof manifest === 'string' ? fetch(manifest).then((r) => r.ok && r.json()) : manifest || files['../content/media.json']?.();
  Promise.resolve(load).then((m) => { meta = m && (m.items || m.media || m); if (dialog.open) caption(); }, () => {});

  const id = `ri3-lb-title-${++count}`;
  const btn = (k, act, d) => `<button type="button" class="ri3-lb__btn ri3-lb__${k}" data-act="${act}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const dialog = document.createElement('dialog');
  dialog.className = 'ri3-lb';
  dialog.dataset.version = ver;
  if (ver !== 'v1') dialog.dataset.theme = 'dark'; // v2 and v3 are night pieces
  dialog.setAttribute('aria-labelledby', id);
  dialog.setAttribute('data-lenis-prevent', '');
  dialog.innerHTML = `<div class="ri3-lb__frame"><div class="ri3-lb__top"><p class="ri3-lb__count"></p>${btn('close', 'close', 'M6 6l12 12M18 6L6 18')}</div>${btn('prev', -1, 'M15 5l-7 7 7 7')}<div class="ri3-lb__stage"></div>${btn('next', 1, 'M9 5l7 7-7 7')}<div class="ri3-lb__cap"><h2 class="ri3-lb__title" id="${id}"></h2><p class="ri3-lb__meta"><time></time><span class="ri3-lb__ctx"></span></p></div></div>`;
  document.body.append(dialog);
  const $ = (s) => dialog.querySelector(s);
  const stage = $('.ri3-lb__stage');

  /** What an element shows ({ type, src, ... }), or null when it is not lightbox material. */
  function resolve(el) {
    if (!el || el.closest('.ri3-lb')) return null;
    const q = (tag) => (el.tagName === tag ? el : el.querySelector(tag));
    const img = q('IMG'), vid = q('VIDEO'), frame = q('IFRAME');
    const href = el.dataset.src || el.dataset.full || (el.tagName === 'A' && el.getAttribute('href')) || '';
    const path = abs(href)?.pathname || '';
    const vsrc = vid && (vid.getAttribute('src') || vid.querySelector('source')?.getAttribute('src') || vid.currentSrc);
    const isrc = img && (img.getAttribute('src') || img.currentSrc);
    const orig = el.dataset.original || img?.dataset.original; // a graded copy (/media/vN/...) is captioned by its original's entry
    const it = href
      ? embedFor(href) ? { type: 'embed', src: embedFor(href) } : IMG.test(path) ? { type: 'image' } : VID.test(path) ? { type: 'video' }
        : meta?.[href]?.kind === 'embed' ? { type: 'embed' } : null // other players the manifest calls embeds (Kaltura, a live stream)
      : frame && embedFor(frame.src) ? { type: 'embed', src: embedFor(frame.src), key: frame.src }
      : vsrc ? { type: 'video', src: vsrc }
      : isrc ? { type: 'image', src: isrc, srcset: img.srcset } : null;
    if (!it) return null; // a link to a page, a PDF or a document stays a link
    const alt = str(img?.alt) || str(el.getAttribute('aria-label')) || str(el.title) || (el.tagName === 'A' ? str(el.textContent) : '');
    return Object.assign(it, { el, d: el.dataset, alt, src: it.src || href, key: it.key || orig || href || it.src, poster: vid?.poster, thumb: img?.currentSrc, w: img?.naturalWidth || vid?.videoWidth, h: img?.naturalHeight || vid?.videoHeight });
  }

  /** The element a click on `target` should open, or null. */
  function triggerFor(target) {
    if (!(target instanceof Element) || target.closest('.ri3-lb')) return null;
    const marked = target.closest('[data-lightbox]');
    if (marked) return marked.dataset.lightbox === 'off' ? null : marked;
    if (!auto || target.closest('[aria-hidden="true"],[role="presentation"],[role="none"]')) return null;
    const a = target.closest('a[href]');
    if (a) return resolve(a) ? a : null; // a link to a page wins over its picture
    const el = target.closest('img,video');
    if (!el || el.closest('button,[role="button"],label') || el.getAttribute('alt') === '') return null;
    const r = el.getBoundingClientRect();
    return r.width < 64 || r.height < 64 || /\/brand\/|\.svg(\?|$)/i.test(el.currentSrc || el.src) ? null : el;
  }

  function group(el) {
    const name = el.closest('[data-lightbox-group]')?.dataset.lightboxGroup;
    const els = name
      ? [...scope.querySelectorAll(`[data-lightbox-group="${CSS.escape(name)}"]`)].flatMap((g) =>
          g.matches('[data-lightbox]') ? [g] : [...g.querySelectorAll(auto ? '[data-lightbox],img,video,a[href]' : '[data-lightbox]')])
      : [el];
    return els.filter((c, i) => els.indexOf(c) === i && triggerFor(c) === c).map(resolve).filter(Boolean);
  }

  function caption() {
    const it = items[index], l = lg(), t = L[l], n = items.length;
    const u = abs(it.key || it.src);
    const keys = !u ? [] : u.origin === location.origin ? [dec(u.pathname), u.pathname] : [u.href, it.key];
    const m = (meta && keys.map((k) => meta[k]).find(Boolean)) || {};
    // data-title-es / data-title-en (and context, date) first, then data-title, then the manifest, then the alt
    const dv = (k) => str(it.d[k + (l === 'en' ? 'En' : 'Es')]) || str(it.d[k]);
    const title = dv('title') || tr(m.title, l) || it.alt;
    const raw = dv('date') || str(m.date);
    const date = formatDate(raw, l), ctx = dv('context') || tr(m.context, l);
    const h = $('h2'), time = $('time'), count = $('.ri3-lb__count');
    h.textContent = title || (it.type === 'image' ? t.image : t.video);
    h.classList.toggle('visually-hidden', !title);
    Object.assign(time, { textContent: date, dateTime: date ? raw : '', hidden: !date });
    Object.assign($('.ri3-lb__ctx'), { textContent: ctx, hidden: !ctx });
    $('.ri3-lb__meta').hidden = !date && !ctx;
    count.textContent = n > 1 ? `${index + 1} / ${n}` : '';
    count.ariaLabel = n > 1 ? `${index + 1} ${t.of} ${n}` : '';
    for (const k of ['close', 'prev', 'next']) $(`.ri3-lb__${k}`).ariaLabel = t[k];
    dialog.classList.toggle('is-single', n < 2);
    const f = stage.querySelector('iframe');
    if (f) f.title = title || t.video;
    return { m, title };
  }

  function stop() {
    for (const v of stage.querySelectorAll('video')) { v.pause(); v.removeAttribute('src'); v.load(); }
    stage.replaceChildren();
    setZoom(false);
  }

  function show(i) {
    stop();
    index = (i + items.length) % items.length;
    const it = items[index], { m, title } = caption(), w = m.width || it.w, h = m.height || it.h;
    const box = document.createElement('div');
    box.className = `ri3-lb__media ri3-lb__media--${it.type}`;
    if (w && h) box.style.setProperty('--ar', w / h);
    const el = document.createElement({ image: 'img', video: 'video', embed: 'iframe' }[it.type]);
    if (it.type === 'image') {
      // the thumbnail, softened, stands in until the full picture arrives
      box.classList.add('is-loading');
      if (it.thumb) box.style.setProperty('--thumb', `url("${it.thumb.replace(/"/g, '%22')}")`);
      Object.assign(el, { alt: title || it.alt, draggable: false, srcset: it.srcset || '', sizes: '100vw' });
      el.onload = () => { box.classList.remove('is-loading'); box.style.setProperty('--ar', el.naturalWidth / el.naturalHeight); };
      el.onerror = () => { box.classList.replace('is-loading', 'is-error'); box.dataset.error = L[lg()].error; };
    } else if (it.type === 'video') {
      Object.assign(el, { controls: true, playsInline: true, preload: 'metadata', poster: it.poster || '' });
      const page = it.el.tagName === 'VIDEO' ? it.el : it.el.querySelector('video');
      if (page) { page.pause(); el.currentTime = page.currentTime || 0; }
    } else {
      Object.assign(el, { title: title || L[lg()].video, allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen' });
    }
    el.src = it.src;
    if (it.type === 'video') el.play().catch(() => {});
    box.append(el);
    stage.append(box);
  }

  function setZoom(on, origin = '50% 50%') {
    const img = stage.querySelector('img');
    zoom = on && !!img;
    dialog.classList.toggle('is-zoomed', zoom);
    if (img) img.style.transformOrigin = origin;
  }

  /** Open an element (its group comes along), or a list of elements from `start`. */
  function open(el, start = 0) {
    const list = Array.isArray(el);
    const first = list ? el[start] : el;
    items = list ? el.map(resolve).filter(Boolean) : group(el);
    if (!items.length) return false;
    trigger = first;
    clearTimeout(timer);
    dialog.classList.remove('is-closing');
    show(Math.max(0, items.findIndex((it) => it.el === first)));
    if (!dialog.open) {
      html.style.setProperty('--ri3-lb-gutter', `${innerWidth - html.clientWidth}px`);
      html.classList.add('ri3-lb-locked');
      dialog.showModal();
      $('.ri3-lb__close').focus({ preventScroll: true });
      dispatchEvent(new CustomEvent('ri3:lightbox', { detail: { open: true } }));
    }
    return true;
  }

  function close() {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    const done = () => {
      stop();
      dialog.classList.remove('is-closing');
      dialog.close();
      html.classList.remove('ri3-lb-locked');
      // back to the trigger; a picture that cannot take focus is given tabindex -1 first
      for (let i = 0; trigger?.isConnected && document.activeElement !== trigger && i < 2; i++) {
        if (i) trigger.tabIndex = -1;
        trigger.focus({ preventScroll: true });
      }
      dispatchEvent(new CustomEvent('ri3:lightbox', { detail: { open: false } }));
    };
    stage.querySelectorAll('video').forEach((v) => v.pause());
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    dialog.classList.add('is-closing');
    timer = setTimeout(done, 200);
  }

  const onClick = (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const el = triggerFor(e.target);
    if (el && resolve(el)) { e.preventDefault(); open(el); }
  };
  const onKey = (e) => {
    const el = (e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-lightbox]:not(a,button)') && triggerFor(e.target);
    if (el && open(el)) e.preventDefault();
  };
  const onOver = ({ target: t }) => auto && t.matches?.('img,video') && triggerFor(t) === t && (t.dataset.lightboxAuto = '');
  // explicit triggers that are neither links nor buttons get a tab stop and a role
  const tabbable = () => scope.querySelectorAll('[data-lightbox]:not([data-lightbox="off"],a,button,[tabindex])').forEach((el) => { el.tabIndex = 0; el.role = 'button'; });
  const mo = new MutationObserver(tabbable);
  tabbable();
  mo.observe(scope === document ? document.body : scope, { childList: true, subtree: true });
  const on = [['click', onClick], ['keydown', onKey], ['pointerover', onOver]];
  on.forEach(([t, f]) => root.addEventListener(t, f));

  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') close();
    else if (act) show(index + +act);
    else if (e.target.matches('.ri3-lb,.ri3-lb__frame,.ri3-lb__stage,.ri3-lb__top')) close();
  });
  dialog.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step && items.length > 1 && !e.target.closest('video')) { e.preventDefault(); show(index + step); }
  });
  stage.addEventListener('dblclick', (e) => { if (e.target.tagName === 'IMG') setZoom(!zoom, pct(e, e.target)); });
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointermove', (e) => zoom && e.target.tagName === 'IMG' && (e.target.style.transformOrigin = pct(e, e.target)));
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx;
    if (!zoom && items.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  });

  return {
    open,
    close,
    destroy() {
      on.forEach(([t, f]) => root.removeEventListener(t, f));
      mo.disconnect();
      stop();
      if (dialog.open) dialog.close();
      html.classList.remove('ri3-lb-locked');
      dialog.remove();
    },
  };
}
