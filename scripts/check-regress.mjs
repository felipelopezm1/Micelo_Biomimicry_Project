/**
 * RI³ · regression guard for the shared code (src/shared/**).
 *
 * The three versions, the chooser and the brand sheet all import the shared
 * brand and helpers, so a change there can move things in five places. This
 * script photographs the layout before a change and compares it after.
 *
 * Run from the repository root with the dev server up (npm run dev):
 *
 *   node scripts/check-regress.mjs baseline     # BEFORE a change: writes <out>/baseline
 *   node scripts/check-regress.mjs compare      # AFTER: writes <out>/after and compares it with baseline
 *   node scripts/check-regress.mjs overflow     # no sideways overflow at 360 and 390, Spanish and English
 *   node scripts/check-regress.mjs fontshift    # how far the page moves when the web fonts swap in
 *
 * A dev server reloads every open page when anyone saves a file in the
 * folder, and a capture caught by a reload fails ("Execution context was
 * destroyed"). When other work goes on in the same folder, compare two builds
 * instead: `npx vite build --outDir /tmp/a` before and `/tmp/b` after, each
 * served with `npx vite preview --bypass-lock --outDir /tmp/a --port 5173`,
 * then `baseline --base http://127.0.0.1:5173` and `compare --base ...:5174`.
 *
 * Options:
 *   --base http://127.0.0.1:5170   the server to read (dev or `npm run preview`)
 *   --out  /tmp/ri3-regress        where captures are kept (outside the repository)
 *   --name after                   compare: the folder of the new capture; baseline: of the baseline
 *   --against baseline             compare: the folder to compare with
 *   --only v1                      only the captures whose id contains this text
 *   --no-pixels                    compare: skip the pixel count (boxes and heights only)
 *   --verbose                      compare: list more of the changed elements per capture
 *
 * What a capture is: every page below at 360 and 1440 wide, in Spanish, light
 * colour scheme, reduced motion emulated (so nothing is mid-animation), after
 * the fonts and the lazy pictures have loaded. It keeps the document's scroll
 * height and width, the box of every element of the page (keyed by its place
 * in the tree) and a screenshot. `compare` lists, per capture: the change in
 * scroll height, how many elements changed size and how many only moved, the
 * innermost elements that changed size (the causes; what moved below them is
 * the consequence) and the share of pixels that differ. It exits 1 when
 * anything differs, so read the list: a difference is either the intended
 * effect of the change or a regression.
 *
 * Playwright is not a dependency of the site: it is borrowed from the forge's
 * browser arm (BROWSER_ARM=/path/to/.hephaestus/arms/browser).
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ARM = process.env.BROWSER_ARM || '/home/felipe-lopez/Micelo_Biomimicry_Project/.hephaestus/arms/browser';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= `${ARM}/browsers`;
const { chromium } = createRequire(`${ARM}/`)('playwright-core');

const args = process.argv.slice(2);
const mode = args[0];
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const flag = (name) => args.includes(`--${name}`);
const BASE = opt('base', 'http://127.0.0.1:5170').replace(/\/$/, '');
const OUT = opt('out', '/tmp/ri3-regress');
const ONLY = opt('only', '');

/* ------------------------------------------------------------------ pages */

const V1 = ['', 'biomimesis/', 'red/', 'armonia/', 'universidades/', 'nucleos/', 'miembros/', 'publicaciones/', 'glosario/', 'eventos/', 'eventos/mar-cantabrico/', 'portal/', 'contacto/'];

/** id, path, query, hash; `walk: false` for an address that opens a panel (the page behind is locked). */
const PAGES = [
  { id: 'chooser', path: '/' },
  { id: 'brand', path: '/brand/' },
  ...V1.map((p) => ({ id: `v1-${p.replace(/\/$/, '').replace(/\//g, '-') || 'home'}`, path: `/v1/${p}`, site: true })),
  { id: 'v2-top', path: '/v2/', site: true },
  { id: 'v2-universidades', path: '/v2/', hash: '#universidades', site: true },
  { id: 'v2-publicaciones', path: '/v2/', hash: '#publicaciones', site: true },
  { id: 'v2-contacto', path: '/v2/', hash: '#contacto', site: true },
  { id: 'v2-panel-nucleo-arte', path: '/v2/', hash: '#nucleo-arte', site: true, walk: false },
  { id: 'v3-lectura', path: '/v3/', query: 'modo=lectura', site: true },
  { id: 'v3-bosque', path: '/v3/', query: 'modo=bosque&calidad=low', site: true, scene: true },
];

const VIEWPORTS = { 360: { width: 360, height: 780 }, 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } };

const address = (p, lang) => `${BASE}${p.path}?${[p.query, `lang=${lang}`].filter(Boolean).join('&')}${p.hash || ''}`;

/* ---------------------------------------------------------------- opening */

async function openPage(browser, p, width, lang, { blockFonts = false, delayFonts = 0 } = {}) {
  const ctx = await browser.newContext({
    viewport: VIEWPORTS[width],
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    locale: lang === 'en' ? 'en-GB' : 'es-ES',
    hasTouch: width < 800,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  if (blockFonts) await page.route(/\.woff2?(\?|$)/, (route) => route.abort());
  else if (delayFonts) await page.route(/\.woff2?(\?|$)/, (route) => setTimeout(() => route.continue().catch(() => {}), delayFonts));
  await page.goto(address(p, lang), { waitUntil: 'load' });
  if (p.site) await page.waitForFunction(() => window.__site?.ready, null, { timeout: 30000 });
  if (p.scene) await page.waitForFunction(() => ['running', 'paused', 'failed'].includes(window.__site.scene), null, { timeout: 60000 });
  return { ctx, page, errors };
}

/** Fonts in, lazy pictures in, reveals done, and the page back where its address puts it. */
async function settle(page, p, { fonts = true } = {}) {
  if (fonts) await page.evaluate(() => document.fonts.ready);
  if (p.walk !== false) {
    await page.evaluate(async () => {
      const step = Math.max(200, window.innerHeight - 100);
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 120));
    });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.evaluate(async () => {
      await Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
    });
    await page.evaluate((hash) => {
      const target = hash && hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    }, p.hash || '');
  } else {
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  }
  if (fonts) await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
}

/* --------------------------------------------------------------- measuring */

/** Scroll size and the box of every element, in document coordinates, keyed by its place in the tree. */
const measure = () => {
  const round = (n) => Math.round(n * 10) / 10;
  const boxes = [];
  const sx = window.scrollX;
  const sy = window.scrollY;
  const walk = (el, key) => {
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'template', 'noscript', 'link', 'meta', 'br', 'wbr'].includes(tag)) return;
    const r = el.getBoundingClientRect();
    const fixed = getComputedStyle(el).position === 'fixed';
    if (r.width || r.height) {
      const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
      boxes.push({
        k: key,
        n: `${tag}${cls}`,
        t: el.children.length === 0 ? (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40) : '',
        x: round(r.left + (fixed ? 0 : sx)),
        y: round(r.top + (fixed ? 0 : sy)),
        w: round(r.width),
        h: round(r.height),
      });
    }
    if (tag === 'svg' || tag === 'canvas' || tag === 'select') return; // the inside of a drawing is not layout
    let i = 0;
    for (const child of el.children) walk(child, `${key}>${child.tagName.toLowerCase()}:${i++}`);
  };
  walk(document.body, 'body');
  const de = document.documentElement;
  return { scrollHeight: de.scrollHeight, scrollWidth: de.scrollWidth, clientWidth: de.clientWidth, innerWidth: window.innerWidth, scrollY: round(sy), boxes };
};

/** Things wider than the window that nothing clips or scrolls. */
const offenders = () => {
  const vw = document.documentElement.clientWidth;
  const clipped = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true;
      if (s.position === 'fixed') return false;
    }
    return false;
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.right <= vw + 1 && r.left >= -1) continue;
    if (el.closest('.visually-hidden, [hidden], .skip-link')) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.position === 'fixed' || clipped(el)) continue;
    // an element pushed off screen on purpose (a closed drawer) still counts only if it widens the page
    out.push(`${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/)[0]}` : ''} [${Math.round(r.left)}..${Math.round(r.right)}] "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`);
  }
  return out;
};

/* ----------------------------------------------------------------- capture */

async function capture(browser, dir) {
  mkdirSync(dir, { recursive: true });
  const index = [];
  for (const p of PAGES) {
    for (const width of [360, 1440]) {
      const id = `${p.id}@${width}`;
      if (ONLY && !id.includes(ONLY)) continue;
      const started = Date.now();
      const { ctx, page, errors } = await openPage(browser, p, width, 'es');
      try {
        await settle(page, p);
        const data = await page.evaluate(measure);
        data.id = id;
        data.url = address(p, 'es');
        data.errors = errors;
        writeFileSync(join(dir, `${id}.json`), JSON.stringify(data));
        const fullPage = p.walk !== false && !p.hash && !p.scene;
        await page.screenshot({ path: join(dir, `${id}.png`), fullPage, animations: 'disabled' });
        index.push(id);
        console.log(`captured ${id}  height ${data.scrollHeight}  width ${data.scrollWidth}/${data.clientWidth}  ${data.boxes.length} boxes  ${Date.now() - started} ms${errors.length ? `  ERRORS: ${errors.join(' | ')}` : ''}`);
      } catch (error) {
        console.log(`FAILED  ${id}: ${error.message.split('\n')[0]}`);
        process.exitCode = 1;
      } finally {
        await ctx.close();
      }
    }
  }
  if (!ONLY) writeFileSync(join(dir, 'index.json'), JSON.stringify(index));
  return index;
}

/* ----------------------------------------------------------------- compare */

async function pixelDiff(page, fileA, fileB) {
  const a = readFileSync(fileA).toString('base64');
  const b = readFileSync(fileB).toString('base64');
  return page.evaluate(
    async ([a64, b64]) => {
      const load = async (data) => createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const [ia, ib] = await Promise.all([load(a64), load(b64)]);
      const w = Math.min(ia.width, ib.width);
      const h = Math.min(ia.height, ib.height);
      let differing = 0;
      const band = 2000; // read tall pages in bands: one canvas would be too large
      const canvas = new OffscreenCanvas(w, Math.min(band, h));
      const g = canvas.getContext('2d', { willReadFrequently: true });
      for (let top = 0; top < h; top += band) {
        const bh = Math.min(band, h - top);
        g.clearRect(0, 0, w, band);
        g.drawImage(ia, 0, top, w, bh, 0, 0, w, bh);
        const da = g.getImageData(0, 0, w, bh).data;
        g.clearRect(0, 0, w, band);
        g.drawImage(ib, 0, top, w, bh, 0, 0, w, bh);
        const db = g.getImageData(0, 0, w, bh).data;
        for (let i = 0; i < da.length; i += 4) {
          if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 24) differing += 1;
        }
      }
      return { differing, total: w * h, sameSize: ia.width === ib.width && ia.height === ib.height, a: [ia.width, ia.height], b: [ib.width, ib.height] };
    },
    [a, b],
  );
}

async function compare(browser, dirA, dirB) {
  const ids = JSON.parse(readFileSync(join(dirA, 'index.json'), 'utf8')).filter((id) => !ONLY || id.includes(ONLY));
  const tool = flag('no-pixels') ? null : await (await browser.newContext()).newPage();
  const list = flag('verbose') ? 40 : 8;
  let different = 0;
  for (const id of ids) {
    if (!existsSync(join(dirB, `${id}.json`))) {
      console.log(`MISSING ${id} in the new capture`);
      different += 1;
      continue;
    }
    const a = JSON.parse(readFileSync(join(dirA, `${id}.json`), 'utf8'));
    const b = JSON.parse(readFileSync(join(dirB, `${id}.json`), 'utf8'));
    const mapB = new Map(b.boxes.map((box) => [box.k, box]));
    const mapA = new Map(a.boxes.map((box) => [box.k, box]));
    const sized = [];
    const moved = [];
    const gone = [];
    const far = (m, n) => Math.abs(m - n) > 0.6;
    for (const box of a.boxes) {
      const other = mapB.get(box.k);
      if (!other) gone.push(box);
      else if (far(box.w, other.w) || far(box.h, other.h)) sized.push([box, other]);
      else if (far(box.x, other.x) || far(box.y, other.y)) moved.push([box, other]);
    }
    const added = b.boxes.filter((box) => !mapA.has(box.k));
    // the causes: elements that changed size and hold no element that changed size
    const sizedKeys = sized.map(([box]) => box.k);
    const causes = sized.filter(([box]) => !sizedKeys.some((k) => k !== box.k && k.startsWith(`${box.k}>`)));
    const dh = b.scrollHeight - a.scrollHeight;
    const dw = b.scrollWidth - a.scrollWidth;
    let pixels = null;
    if (tool && existsSync(join(dirA, `${id}.png`)) && existsSync(join(dirB, `${id}.png`))) pixels = await pixelDiff(tool, join(dirA, `${id}.png`), join(dirB, `${id}.png`));
    const share = pixels ? (100 * pixels.differing) / pixels.total : 0;
    const same = !dh && !dw && !sized.length && !moved.length && !gone.length && !added.length;
    if (!same) different += 1;
    const newErrors = (b.errors || []).filter((e) => !(a.errors || []).includes(e));
    console.log(
      `${same ? 'SAME   ' : 'DIFFERS'} ${id}  height ${a.scrollHeight} -> ${b.scrollHeight} (${dh >= 0 ? '+' : ''}${dh})  width ${a.scrollWidth} -> ${b.scrollWidth}` +
        `  resized ${sized.length}  moved ${moved.length}  gone ${gone.length}  new ${added.length}` +
        (pixels ? `  pixels ${share.toFixed(3)}%${pixels.sameSize ? '' : ' (pictures differ in size)'}` : '') +
        (newErrors.length ? `  NEW ERRORS: ${newErrors.join(' | ')}` : ''),
    );
    for (const [box, other] of causes.slice(0, list)) {
      console.log(`    resized  ${box.n} "${box.t}"  ${box.w}x${box.h} -> ${other.w}x${other.h}  at y ${box.y}   ${box.k.split('>').slice(-4).join('>')}`);
    }
    if (causes.length > list) console.log(`    ... and ${causes.length - list} more innermost resized elements`);
    if (!sized.length && moved.length) {
      for (const [box, other] of moved.slice(0, 4)) console.log(`    moved    ${box.n} "${box.t}"  (${box.x}, ${box.y}) -> (${other.x}, ${other.y})`);
    }
    for (const box of gone.slice(0, 4)) console.log(`    gone     ${box.n} "${box.t}"  ${box.k.split('>').slice(-3).join('>')}`);
    for (const box of added.slice(0, 4)) console.log(`    new      ${box.n} "${box.t}"  ${box.k.split('>').slice(-3).join('>')}`);
  }
  console.log(`\n${ids.length - different} of ${ids.length} captures are the same; ${different} differ.`);
  if (different) process.exitCode = 1;
}

/* ---------------------------------------------------------------- overflow */

async function overflow(browser) {
  let bad = 0;
  let checked = 0;
  for (const p of PAGES) {
    for (const width of [360, 390]) {
      for (const lang of ['es', 'en']) {
        const id = `${p.id}@${width} ${lang}`;
        if (ONLY && !id.includes(ONLY)) continue;
        const { ctx, page } = await openPage(browser, p, width, lang);
        try {
          await settle(page, p);
          // the widest the document gets anywhere down the page, and what sticks out
          const result = await page.evaluate(async (find) => {
            // eslint-disable-next-line no-new-func
            const offenders = new Function(`return (${find})()`);
            const de = document.documentElement;
            const seen = new Set();
            let widest = de.scrollWidth - de.clientWidth;
            const step = Math.max(200, window.innerHeight - 100);
            const dialog = document.querySelector('dialog[open]');
            if (!dialog) {
              for (let y = 0; y < de.scrollHeight; y += step) {
                window.scrollTo({ top: y, behavior: 'instant' });
                await new Promise((r) => setTimeout(r, 30));
                widest = Math.max(widest, de.scrollWidth - de.clientWidth);
              }
            } else {
              widest = Math.max(widest, dialog.scrollWidth - dialog.clientWidth);
            }
            for (const o of offenders()) seen.add(o);
            return { widest, offenders: [...seen].slice(0, 6), lang: de.lang };
          }, offenders.toString());
          checked += 1;
          const ok = result.widest <= 0 && result.offenders.length === 0 && result.lang === lang;
          if (!ok) bad += 1;
          console.log(`${ok ? 'PASS' : 'FAIL'} ${id}${ok ? '' : `  page is ${result.widest}px wider than the window${result.lang !== lang ? `; lang is ${result.lang}` : ''}${result.offenders.length ? `; sticking out: ${result.offenders.join(' ; ')}` : ''}`}`);
        } catch (error) {
          bad += 1;
          console.log(`FAIL ${id}  ${error.message.split('\n')[0]}`);
        } finally {
          await ctx.close();
        }
      }
    }
  }
  console.log(`\n${checked - bad} of ${checked} pass.`);
  if (bad) process.exitCode = 1;
}

/* --------------------------------------------------------------- fontshift */

/**
 * The page laid out with the fallback fonts (web fonts refused) against the
 * page with the web fonts in: how far the bottom of the first heading, the
 * first screen's main block and the end of the page move when the fonts swap.
 * Then the same as the browser scores it: the web fonts arrive 1.2 s late and
 * the layout-shift entries are added up (CLS).
 */
async function fontshift(browser) {
  const targets = [
    { id: 'chooser', path: '/' },
    { id: 'brand', path: '/brand/' },
    { id: 'v1-home', path: '/v1/', site: true },
    { id: 'v1-red', path: '/v1/red/', site: true },
    { id: 'v2-top', path: '/v2/', site: true },
    { id: 'v3-lectura', path: '/v3/', query: 'modo=lectura', site: true },
  ];
  const probe = () => {
    const h1 = document.querySelector('main h1, h1');
    const first = document.querySelector('main > :first-child') || document.querySelector('main');
    const r = (el) => (el ? el.getBoundingClientRect() : { top: 0, bottom: 0, height: 0 });
    const fam = (el) => (el ? getComputedStyle(el).fontFamily.split(',')[0] : '');
    return {
      h1Bottom: Math.round((r(h1).bottom + window.scrollY) * 10) / 10,
      h1Height: Math.round(r(h1).height * 10) / 10,
      firstBottom: Math.round((r(first).bottom + window.scrollY) * 10) / 10,
      page: document.documentElement.scrollHeight,
      display: fam(h1),
      loaded: [...document.fonts].filter((f) => f.status === 'loaded').length,
    };
  };
  console.log('Fallback fonts against web fonts (px the layout moves when the fonts swap in):');
  for (const p of targets) {
    for (const width of [360, 1440]) {
      const id = `${p.id}@${width}`;
      if (ONLY && !id.includes(ONLY)) continue;
      const a = await openPage(browser, p, width, 'es', { blockFonts: true });
      await a.page.waitForTimeout(1200);
      await a.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      const before = await a.page.evaluate(probe);
      await a.ctx.close();
      const b = await openPage(browser, p, width, 'es');
      await b.page.evaluate(() => document.fonts.ready);
      await b.page.waitForTimeout(1200);
      await b.page.evaluate(() => document.fonts.ready);
      await b.page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      const after = await b.page.evaluate(probe);
      await b.ctx.close();
      // CLS with the fonts 1.2 s late
      const c = await browser.newContext({ viewport: VIEWPORTS[width], deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light', locale: 'es-ES' });
      const page = await c.newPage();
      await page.addInitScript(() => {
        window.__cls = 0;
        window.__shifts = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            window.__cls += entry.value;
            window.__shifts.push([Math.round(entry.startTime), Number(entry.value.toFixed(4))]);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.route(/\.woff2?(\?|$)/, (route) => setTimeout(() => route.continue().catch(() => {}), 1200));
      await page.goto(address(p, 'es'), { waitUntil: 'load' });
      if (p.site) await page.waitForFunction(() => window.__site?.ready, null, { timeout: 30000 });
      await page.waitForTimeout(600); // let the page's own start-up settle: what follows is the fonts
      const clsStart = await page.evaluate(() => window.__cls);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const cls = await page.evaluate(() => ({ total: window.__cls, shifts: window.__shifts }));
      await c.close();
      console.log(
        `${id.padEnd(18)} h1 bottom ${before.h1Bottom} -> ${after.h1Bottom} (${(after.h1Bottom - before.h1Bottom).toFixed(1)})` +
          `  h1 height ${before.h1Height} -> ${after.h1Height}` +
          `  first block bottom ${before.firstBottom} -> ${after.firstBottom} (${(after.firstBottom - before.firstBottom).toFixed(1)})` +
          `  page ${before.page} -> ${after.page} (${after.page - before.page})` +
          `  CLS on late fonts ${(cls.total - clsStart).toFixed(4)} (whole load ${cls.total.toFixed(4)})` +
          `  [fonts loaded: ${before.loaded} without, ${after.loaded} with]`,
      );
    }
  }
}

/* --------------------------------------------------------------------- run */

if (!['baseline', 'compare', 'overflow', 'fontshift'].includes(mode)) {
  console.log('usage: node scripts/check-regress.mjs baseline|compare|overflow|fontshift [--base URL] [--out DIR] [--only TEXT]');
  process.exit(2);
}
const browser = await chromium.launch();
try {
  if (mode === 'baseline') await capture(browser, join(OUT, opt('name', 'baseline')));
  if (mode === 'compare') {
    const dir = join(OUT, opt('name', 'after'));
    if (!flag('no-capture')) await capture(browser, dir);
    console.log('');
    await compare(browser, join(OUT, opt('against', 'baseline')), dir);
  }
  if (mode === 'overflow') await overflow(browser);
  if (mode === 'fontshift') await fontshift(browser);
} finally {
  await browser.close();
}
