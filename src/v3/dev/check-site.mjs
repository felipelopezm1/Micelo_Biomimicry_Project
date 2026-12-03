/**
 * v3 · Bosque: the page as a whole. Loads it at phone, tablet and desktop
 * size, in Spanish and English, in forest and reading mode, and checks:
 * no errors; no sideways overflow (also at 360 wide); the whole content is
 * there (counted against the content files); how each mode is chosen and
 * remembered; the fallbacks (no WebGL, reduced motion, hidden tab, a lost
 * context); the renderer after a resize; language switch; the contact form;
 * the demo portal; the keyboard.
 *
 *   node src/v3/dev/check-site.mjs [group ...]   groups: load content modes scene i18n forms keys
 */
import { readFileSync } from 'node:fs';
import { chromium, BASE, open, serve } from './pw.mjs';

const ROOT = new URL('../../../', import.meta.url);
const content = { es: JSON.parse(readFileSync(new URL('src/shared/content/es.json', ROOT))), en: JSON.parse(readFileSync(new URL('src/shared/content/en.json', ROOT))) };
const SIZES = { short: { width: 360, height: 640 }, phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } };
const groups = process.argv.slice(2);
const want = (g) => !groups.length || groups.includes(g);
const FOREST = 'calidad=low';

const browser = await chromium.launch();
let failed = 0;
let passed = 0;
function check(name, ok, detail = '') {
  if (ok) passed += 1;
  else failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? `  -> ${detail}` : detail ? `  (${detail})` : ''}`);
}
const site = (page) => page.evaluate(() => ({ ...window.__site, debug: undefined }));
const overflow = (page) => page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth, wide: [...document.querySelectorAll('main *, header *, nav *, .dock *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1) && !el.closest('.hotspots, .table-wrap, .visually-hidden, [hidden]') && getComputedStyle(el).position !== 'fixed'; }).slice(0, 4).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`) }));

/* ------------------------------------------------------------------ load */
if (want('load')) {
  for (const size of ['short', 'phone', 'tablet', 'desktop']) {
    for (const lang of ['es', 'en']) {
      for (const mode of ['bosque', 'lectura']) {
        const { ctx, page, errors } = await open(browser, `modo=${mode}&lang=${lang}&${FOREST}`, { viewport: SIZES[size], context: { hasTouch: size !== 'desktop' } });
        const s = await site(page);
        const notes = [];
        if (s.mode !== mode) notes.push(`mode is ${s.mode}`);
        if (mode === 'bosque' && s.scene !== 'running') notes.push(`scene is ${s.scene} ${s.sceneError || ''}`);
        if (s.lang !== lang) notes.push(`lang is ${s.lang}`);
        // walk the page: every chapter in turn, looking for overflow and broken pictures on the way
        const ids = await page.evaluate(() => [...document.querySelectorAll('.chapter')].map((c) => c.id));
        let widest = 0;
        const culprits = new Set();
        for (const id of ids) {
          await page.evaluate((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant', block: 'start' }), id);
          await page.waitForTimeout(mode === 'bosque' ? 350 : 120);
          const o = await overflow(page);
          widest = Math.max(widest, o.doc - o.win);
          o.wide.forEach((w) => culprits.add(`${id}:${w}`));
          const at = await page.evaluate(() => window.__site.chapter);
          if (at !== id) notes.push(`at #${id} the page says ${at}`);
        }
        await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await page.waitForLoadState('networkidle').catch(() => {});
        const brokenImgs = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src')).map((i) => i.getAttribute('src')));
        if (widest > 0) notes.push(`page is ${widest}px wider than the window`);
        if (culprits.size) notes.push(`sticking out: ${[...culprits].slice(0, 5).join(', ')}`);
        if (brokenImgs.length) notes.push(`broken images: ${brokenImgs.slice(0, 3).join(', ')}`);
        if (mode === 'bosque') {
          const end = await site(page);
          if (end.scene !== 'running') notes.push(`at the end the scene is ${end.scene}`);
          if (end.chapter !== 'contacto') notes.push(`at the end the chapter is ${end.chapter}`);
        }
        const real = [...new Set(errors)];
        if (real.length) notes.push(...real.slice(0, 4));
        check(`load ${size} ${lang} ${mode}`, notes.length === 0, notes.join(' | '));
        await ctx.close();
      }
    }
  }
}

/* --------------------------------------------------------------- content */
if (want('content')) {
  for (const lang of ['es', 'en']) {
    const c = content[lang];
    for (const mode of ['lectura', 'bosque']) {
      const { ctx, page } = await open(browser, `modo=${mode}&lang=${lang}&${FOREST}&quieto`, { viewport: SIZES.phone });
      const T = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '', sel);
      const N = (sel) => page.evaluate((s) => document.querySelectorAll(s).length, sel);
      const has = async (text, scope = 'main') => (await page.evaluate((s) => document.querySelector(s).textContent.replace(/\s+/g, ' '), scope)).includes(String(text).replace(/\s+/g, ' ').trim());
      const panel = async (hash) => {
        await page.evaluate((h) => { window.location.hash = h; }, hash);
        await page.waitForFunction((h) => window.__site.panel === h.slice(1), hash, { timeout: 4000 });
      };
      const tag = `content ${lang} ${mode}`;
      const insts = c.universities.regions.flatMap((r) => r.countries.flatMap((k) => k.institutions));
      check(`${tag} hero`, (await T('h1')) === c.hero.title && (await has(c.hero.lede)) && (await N('#amanecer .cta-row a')) === c.hero.cta.length);
      check(`${tag} biomimesis`, (await has(c.biomimesis.lede)) && (await N('.principle')) === c.biomimesis.principles.length && (await N('details.case')) === c.biomimesis.cases.length && (await N('#patrones figure')) === c.biomimesis.figures.length && (await has(c.biomimesis.body.at(-1))), `principles ${await N('.principle')}/${c.biomimesis.principles.length} cases ${await N('details.case')}/${c.biomimesis.cases.length}`);
      check(`${tag} network`, (await has(c.network.lede)) && (await N('#cifras .stats li')) === c.network.stats.length && (await N('.timeline > li')) === c.network.origin.timeline.length && (await N('#que-hacemos .does > li')) === c.network.whatWeDo.items.length && (await has(c.network.ceiba.lede)) && (await has(c.network.body.at(-1))));
      check(`${tag} harmony`, (await has(c.harmony.title)) && (await has(c.harmony.body.at(-1))) && (await N('#armonia .links a')) === c.harmony.links.length && (await has(c.harmony.highlight.text)));
      check(`${tag} universities`, (await N('#universidades a.inst')) === insts.length && (await N('#universidades details.region')) === c.universities.regions.length && (await has(insts.at(-1).name)), `${await N('#universidades a.inst')}/${insts.length} institutions`);
      check(`${tag} nuclei list`, (await N('#nucleos a.nucleus')) === c.nuclei.length && c.nuclei.length === 8);
      let ok = true;
      const why = [];
      for (const n of c.nuclei) {
        await panel(`#nucleo-${n.id}`);
        const body = await T('[data-panel-body]');
        const good = (await T('[data-panel-title]')) === n.name && body.includes(n.summary.replace(/\s+/g, ' ').trim()) && n.body.every((p) => body.includes(p.replace(/\s+/g, ' ').trim())) && (await N('[data-panel-body] .gallery img')) === [n.image, ...n.images].filter(Boolean).length && (await N('[data-panel-body] .links a')) === n.videos.length;
        if (!good) { ok = false; why.push(n.id); }
      }
      check(`${tag} nuclei panels (8)`, ok, why.join(','));
      await panel('#panel-fundadores');
      check(`${tag} founders panel`, (await N('[data-panel-body] .person')) === c.network.founders.length, `${await N('[data-panel-body] .person')}/${c.network.founders.length}`);
      await panel('#panel-miembros');
      for (let i = 0; i < 12 && (await page.locator('dialog [data-more]:not([hidden])').count()); i += 1) await page.locator('dialog [data-more]').click();
      check(`${tag} members panel: people`, (await N('[data-panel-body] .person')) === c.members.people.length, `${await N('[data-panel-body] .person')}/${c.members.people.length}`);
      await panel('#panel-instituciones');
      check(`${tag} members panel: institutions`, (await N('[data-panel-body] .inst-card')) === c.members.institutions.length, `${await N('[data-panel-body] .inst-card')}/${c.members.institutions.length}`);
      await panel('#panel-publicaciones');
      const rows = await N('[data-panel-body] .pub');
      const actions = await page.evaluate(() => [...document.querySelectorAll('[data-panel-body] .pub')].filter((li) => li.querySelector('.pub__actions a[href]')).length);
      check(`${tag} publications panel`, rows === c.publications.items.length && actions === rows, `${rows}/${c.publications.items.length} rows, ${actions} with a download or a link`);
      ok = true;
      why.length = 0;
      for (const it of c.publications.items) {
        await panel(`#publicacion-${it.id}`);
        const hrefs = await page.evaluate(() => [...document.querySelectorAll('[data-panel-body] .cta-row a')].map((a) => a.getAttribute('href')));
        const good = (await T('[data-panel-title]')) === it.title.replace(/\s+/g, ' ').trim() && (!it.file || hrefs.includes(it.file)) && (!it.url || hrefs.includes(it.url)) && (await N('[data-panel-body] .articles > li')) === it.articles.length;
        if (!good) { ok = false; why.push(it.id); }
      }
      check(`${tag} publication panels (${c.publications.items.length}), each with its download`, ok, why.slice(0, 6).join(','));
      await panel('#panel-glosario');
      check(`${tag} glossary`, (await N('[data-panel-body] .term')) === c.glossary.length && c.glossary.length === 30 && (await has(c.glossary.at(-1).definition, '[data-panel-body]')), `${await N('[data-panel-body] .term')}/${c.glossary.length}`);
      check(`${tag} events lists`, (await N('#simposios a.row')) === c.events.symposia.length && (await N('#cursos a.row')) === c.events.courses.length + c.events.activities.length);
      ok = true;
      why.length = 0;
      for (const [kind, list] of [['simposio', c.events.symposia], ['curso', c.events.courses], ['actividad', c.events.activities]]) {
        for (const it of list) {
          await panel(`#${kind}-${it.id}`);
          const body = await T('[data-panel-body]');
          const good = (await T('[data-panel-title]')) === (it.name || it.title).replace(/\s+/g, ' ').trim() && body.includes(it.summary.replace(/\s+/g, ' ').trim()) && (it.body || []).every((p) => body.includes(p.replace(/\s+/g, ' ').trim()));
          if (!good) { ok = false; why.push(`${kind}-${it.id}`); }
        }
      }
      check(`${tag} symposium, course and activity panels`, ok, why.join(','));
      const f = c.events.featured[0];
      await panel('#evento-mar-cantabrico');
      const people = new Set(f.programme.flatMap((p) => p.speakers.map((s) => s.name)));
      check(
        `${tag} featured event in full`,
        (await T('[data-panel-title]')) === f.title && (await N('table.programme tbody tr')) === f.programme.length && (await N('.speakers--grid > li')) === people.size && (await N('.streams a')) === f.stream.length && (await N('.days > li')) === f.relatedDays.length && (await N('.event__logos .logo-row li')) === f.organisers.length + f.collaborators.length + f.supporters.length && (await N('.event__actions [data-ics]')) === 1 && (await N(`.event__actions a[href="${f.file}"]`)) === 1 && (await N(`.event__actions a[href="${f.poster}"]`)) === 1 && (await has(f.summary, '[data-panel-body]')) && (await has(f.place.venue, '[data-panel-body]')),
        `programme ${await N('table.programme tbody tr')}/${f.programme.length}, speakers ${await N('.speakers--grid > li')}/${people.size}, streams ${await N('.streams a')}/${f.stream.length}`,
      );
      await page.keyboard.press('Escape');
      check(`${tag} contact`, (await has(c.contact.lede)) && (await N('#formulario [required]')) === 3 && (await N('#cf-topic option')) === c.contact.topics.length && (await N(`#contacto a[href="mailto:${c.contact.email}"]`)) >= 1);
      check(`${tag} portal`, (await has(c.portal.lede)) && (await N('#portal .does > li')) === c.portal.features.length && (await N('[data-portal-form]')) === 1);
      check(`${tag} footer and the way back`, (await N('footer a[href="https://ri3-tres-versiones.vercel.app"]')) === 1 && (await N('footer a[href="/brand/"]')) === 1 && (await N('footer .site-footer__list a[target="_blank"]')) === c.meta.social.length);
      await ctx.close();
    }
  }
}

/* ------------------------------------------------- how a mode is chosen */
if (want('modes')) {
  const noWebGL = () => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/.test(type) ? null : get.call(this, type, ...rest);
    };
  };
  {
    const { ctx, page, errors } = await open(browser, 'lang=es', { viewport: SIZES.phone, context: {} });
    await page.waitForFunction(() => ['running', 'failed'].includes(window.__site.scene), null, { timeout: 60000 });
    const s = await site(page);
    check('modes: with WebGL and no preference the forest is the default', s.mode === 'bosque' && s.scene === 'running', `${s.mode} ${s.scene} ${s.sceneError || ''} ${errors.join(' ')}`);
    // the toggle, one tap away, remembered
    await page.locator('[data-mode-toggle]').click();
    await page.waitForTimeout(300);
    const a = await page.evaluate(() => ({ mode: document.documentElement.dataset.mode, pressed: document.querySelector('[data-mode-toggle]').getAttribute('aria-pressed'), stored: localStorage.getItem('ri3:v3:modo'), canvas: getComputedStyle(document.querySelector('canvas[data-scene]')).display, state: window.__site.debug?.state() }));
    check('modes: the toggle switches to reading mode and stops the scene', a.mode === 'lectura' && a.pressed === 'true' && a.stored === 'lectura' && a.canvas === 'none' && a.state.running === false && a.state.looping === false, JSON.stringify(a));
    await page.reload();
    await page.waitForFunction(() => window.__site?.ready);
    await page.waitForTimeout(500);
    const b = await site(page);
    check('modes: reading mode is remembered after a reload (and no scene is loaded)', b.mode === 'lectura' && b.scene === 'idle', `${b.mode} ${b.scene}`);
    await page.locator('[data-skip]').click();
    await page.waitForFunction(() => window.__site.scene === 'running', null, { timeout: 60000 });
    const c2 = await page.evaluate(() => ({ mode: window.__site.mode, stored: localStorage.getItem('ri3:v3:modo') }));
    check('modes: "enter the forest" brings the scene back and is remembered', c2.mode === 'bosque' && c2.stored === 'bosque');
    await ctx.close();
  }
  {
    const ctx = await serve(await browser.newContext({ viewport: SIZES.phone }));
    await ctx.addInitScript(noWebGL);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${BASE}/v3/?lang=es`);
    await page.waitForFunction(() => window.__site?.ready);
    await page.waitForTimeout(800);
    const s = await page.evaluate(() => ({ mode: window.__site.mode, scene: window.__site.scene, theme: document.documentElement.dataset.theme, status: document.querySelector('[data-scene-status]').textContent, still: getComputedStyle(document.querySelector('[data-still]')).visibility, h1: document.querySelector('h1').textContent.length }));
    check('fallback: without WebGL the page opens in reading mode by itself, with the still and a note', s.mode === 'lectura' && s.scene === 'idle' && s.theme === 'light' && s.status.length > 10 && s.still === 'visible' && s.h1 > 5 && !errors.length, JSON.stringify(s) + errors.join(' '));
    await page.goto(`${BASE}/v3/?lang=es&modo=bosque`);
    await page.waitForFunction(() => window.__site?.ready);
    await page.waitForTimeout(600);
    const t = await site(page);
    check('fallback: without WebGL even ?modo=bosque stays readable (reading mode)', t.mode === 'lectura', t.mode);
    await page.locator('[data-skip]').click();
    await page.waitForTimeout(1500);
    const u = await page.evaluate(() => ({ mode: window.__site.mode, scene: window.__site.scene, status: document.querySelector('[data-scene-status]').textContent, h1: document.querySelector('h1').getBoundingClientRect().height }));
    check('fallback: without WebGL "enter the forest" fails softly back to reading mode', u.mode === 'lectura' && u.status.length > 10 && u.h1 > 0 && !errors.length, JSON.stringify(u) + errors.join(' '));
    await ctx.close();
  }
  {
    const { ctx, page, errors } = await open(browser, 'lang=es', { viewport: SIZES.phone, context: { reducedMotion: 'reduce' } });
    await page.waitForTimeout(600);
    const s = await page.evaluate(() => ({ mode: window.__site.mode, scene: window.__site.scene, status: document.querySelector('[data-scene-status]').textContent, still: getComputedStyle(document.querySelector('[data-still]')).visibility }));
    check('fallback: with reduced motion the page opens in reading mode, with the still and a note', s.mode === 'lectura' && s.scene === 'idle' && s.status.length > 10 && s.still === 'visible' && !errors.length, JSON.stringify(s));
    // the reader may still ask for the forest: it is drawn, and holds still
    await page.locator('[data-skip]').click();
    await page.waitForFunction(() => window.__site.scene === 'running', null, { timeout: 60000 });
    await page.waitForTimeout(700);
    const t0 = await page.evaluate(() => window.__site.debug.state());
    await page.waitForTimeout(700);
    const t1 = await page.evaluate(() => window.__site.debug.state());
    check('fallback: with reduced motion the forest, when asked for, is a still frame (time does not run)', t0.frozen && t0.time === t1.time, JSON.stringify(t1));
    await ctx.close();
  }
}

/* ----------------------------------------------------------- the scene */
if (want('scene')) {
  const { ctx, page, errors } = await open(browser, `modo=bosque&lang=es&${FOREST}`, { viewport: SIZES.phone, context: { deviceScaleFactor: 3, hasTouch: true } });
  const dbg = (fn) => page.evaluate(fn);
  let info = await dbg(() => window.__site.debug.info());
  check('scene: the pixel ratio is capped (a 3x phone draws at 1x on low; 1.5x on medium, 1.75x at most)', info.pixelRatio <= 1.75 && info.pixelRatio < 3 && info.buffer[0] === Math.round(info.size[0] * info.pixelRatio), JSON.stringify(info));
  check('scene: draw calls and triangles stay small', info.calls <= 30 && info.triangles < 80000, `${info.calls} calls, ${info.triangles} triangles`);
  // the picture is not blank: many different colours in a screenshot of the canvas
  const colours = async () => {
    const shot = await page.screenshot({ clip: { x: 0, y: 60, width: 390, height: 240 } });
    const { PNG } = await import(`${process.env.BROWSER_ARM || '/home/felipe-lopez/Micelo_Biomimicry_Project/.hephaestus/arms/browser'}/node_modules/pngjs/lib/png.js`).then((m) => m.default || m);
    const png = PNG.sync.read(shot);
    const seen = new Set();
    let sum = 0;
    for (let i = 0; i < png.data.length; i += 4 * 7) {
      seen.add(`${png.data[i] >> 3},${png.data[i + 1] >> 3},${png.data[i + 2] >> 3}`);
      sum += png.data[i] + png.data[i + 1] + png.data[i + 2];
    }
    return { colours: seen.size, light: Math.round(sum / (png.data.length / 28) / 3) };
  };
  const dawn = await colours();
  check('scene: at the top the forest is drawn, and it is light (dawn)', dawn.colours > 60 && dawn.light > 110, JSON.stringify(dawn));

  // the things in the scene are links: a cluster of fungi opens its nucleus
  await page.evaluate(() => document.getElementById('nucleos').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(1500);
  const spot = await page.evaluate(() => {
    const list = [...document.querySelectorAll('[data-hotspots="nucleos"] a.hotspot:not([hidden])')].map((a) => {
      const r = a.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return { key: a.dataset.key, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, name: a.textContent.trim(), free: Boolean(top && a.contains(top)), inside: r.left >= 0 && r.right <= window.innerWidth };
    });
    return { shown: list.length, pick: list.find((l) => l.free && l.inside) };
  });
  let opened = null;
  if (spot.pick) {
    await page.mouse.click(spot.pick.x, spot.pick.y);
    await page.waitForFunction(() => document.querySelector('dialog[data-panel]').open, null, { timeout: 3000 }).catch(() => {});
    opened = await page.evaluate(() => ({ open: document.querySelector('dialog[data-panel]').open, panel: window.__site.panel }));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  check('scene: the fungi of the seedbed carry links that follow them (44px targets), and one opens its nucleus', spot.shown >= 3 && spot.pick && spot.pick.w >= 44 && spot.pick.h >= 44 && spot.pick.name.length > 2 && opened?.open && opened.panel === spot.pick.key, JSON.stringify({ ...spot, opened }));

  // resize and rotate: the renderer and the camera follow, and the reader stays in the chapter
  await page.evaluate(() => document.getElementById('nucleos').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(500);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(900);
  info = await dbg(() => window.__site.debug.info());
  let s = await site(page);
  check('scene: after a rotation the renderer and the camera have the new shape, and the chapter is the same', info.size[0] >= 820 && info.size[1] === 390 && Math.abs(info.aspect - info.size[0] / 390) < 0.01 && info.buffer[0] === Math.round(info.size[0] * info.pixelRatio) && s.chapter === 'nucleos', `${JSON.stringify(info.size)} aspect ${info.aspect} chapter ${s.chapter}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(900);
  info = await dbg(() => window.__site.debug.info());
  s = await site(page);
  const aligned = await page.evaluate(() => {
    const top = document.getElementById('nucleos').getBoundingClientRect().top;
    return { top: Math.round(top), u: window.__site.u };
  });
  check('scene: after a resize the scroll and the path still agree (in the clearing of the chapter on screen)', info.size[0] >= 1260 && s.chapter === 'nucleos' && Math.abs(aligned.u - 4) <= 0.3, JSON.stringify({ ...aligned, size: info.size }));
  await page.setViewportSize(SIZES.phone);
  await page.waitForTimeout(600);

  // hidden tab
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  let st = await dbg(() => window.__site.debug.state());
  check('scene: it stops when the tab is hidden', st.running === false && st.looping === false, JSON.stringify(st));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  st = await dbg(() => window.__site.debug.state());
  check('scene: and starts again when it is shown', st.running === true && st.looping === true, JSON.stringify(st));
  // a panel over it
  await page.evaluate(() => { window.location.hash = '#panel-glosario'; });
  await page.waitForFunction(() => window.__site.panel === 'panel-glosario');
  st = await dbg(() => window.__site.debug.state());
  check('scene: it stops under an open panel', st.running === false && st.looping === false, JSON.stringify(st));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  st = await dbg(() => window.__site.debug.state());
  check('scene: and goes on when the panel closes', st.running === true, JSON.stringify(st));

  // night at the end, underground in the middle
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.getElementById('contacto').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(1500);
  const night = await colours();
  check('scene: at the end it is night (dark, and still a picture)', night.colours > 12 && night.light < 70, JSON.stringify(night));
  await page.evaluate(() => document.getElementById('bajo-tierra').scrollIntoView({ behavior: 'instant', block: 'start' }));
  await page.waitForTimeout(1500);
  st = await dbg(() => window.__site.debug.state());
  const spots = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-hotspots="bajo-tierra"] a.hotspot:not([hidden])').length, labels: document.querySelectorAll('[data-hotspots="bajo-tierra"] .scene-label:not([hidden])').length }));
  check('scene: at "bajo tierra" the camera is under the ground and the network has its links', st.under === 1 && spots.nodes > 5, JSON.stringify({ under: st.under, ...spots }));

  // a lost context that comes back at once: the walk goes on
  await dbg(() => window.__site.debug.lose());
  await page.waitForTimeout(300);
  st = await dbg(() => window.__site.debug.state());
  const lostOk = st.alive === false && st.looping === false;
  await dbg(() => window.__site.debug.restore());
  await page.waitForTimeout(1200);
  st = await dbg(() => window.__site.debug.state());
  s = await site(page);
  check('scene: a lost WebGL context that comes back is survived (forest mode goes on)', lostOk && st.alive && st.running && s.mode === 'bosque', JSON.stringify({ lostOk, ...st, mode: s.mode }));
  const again = await colours();
  check('scene: and the picture is drawn again after it', again.colours > 12, JSON.stringify(again));
  // a lost context that stays lost: reading mode, with a note; and the forest can be asked for again
  await dbg(() => window.__site.debug.lose());
  await page.waitForTimeout(3200);
  s = await page.evaluate(() => ({ mode: window.__site.mode, status: document.querySelector('[data-scene-status]').textContent, h2: document.querySelector('#bajo-tierra h2').getBoundingClientRect().height, canvas: getComputedStyle(document.querySelector('canvas[data-scene]')).display }));
  check('scene: a lost context that stays lost leaves a working page in reading mode, with a note', s.mode === 'lectura' && s.status.length > 10 && s.h2 > 0 && s.canvas === 'none', JSON.stringify(s));
  await page.locator('[data-skip]').click();
  await page.waitForFunction(() => window.__site.scene === 'running' && window.__site.mode === 'bosque', null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(800);
  s = await page.evaluate(() => ({ mode: window.__site.mode, scene: window.__site.scene, state: window.__site.debug?.state(), err: window.__site.sceneError }));
  check('scene: after that, "enter the forest" makes a new scene on a new canvas', s.mode === 'bosque' && s.scene === 'running' && s.state?.alive && s.state?.running, JSON.stringify(s));
  check('scene: no errors through all of this', errors.filter((e) => !/context|CONTEXT_LOST/i.test(e)).length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
  await ctx.close();
}

/* ------------------------------------------------------------ language */
if (want('i18n')) {
  for (const mode of ['lectura', 'bosque']) {
    const { ctx, page, errors } = await open(browser, `modo=${mode}&${FOREST}&quieto`, { viewport: SIZES.phone, context: { locale: 'es-ES' } });
    const read = () => page.evaluate(() => ({ lang: document.documentElement.lang, h1: document.querySelector('h1').textContent, title: document.title, chapter: window.__site.chapter, toggle: document.querySelector('[data-mode-label]').textContent, es: document.querySelector('[data-lang="es"]').getAttribute('aria-pressed'), stored: localStorage.getItem('ri3:lang'), skip: document.querySelector('.skip-link').textContent, panelTitle: document.querySelector('[data-panel-title]').textContent, desc: document.querySelector('meta[name=description]').content }));
    let s = await read();
    check(`i18n ${mode}: Spanish first`, s.lang === 'es' && s.h1 === content.es.hero.title && s.es === 'true', JSON.stringify(s));
    await page.evaluate(() => document.getElementById('biblioteca').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.waitForTimeout(300);
    await page.locator('[data-lang="en"]').click();
    await page.waitForFunction(() => document.documentElement.lang === 'en' && window.__site.lang === 'en');
    await page.waitForTimeout(300);
    s = await read();
    check(`i18n ${mode}: the switch turns the whole page to English and keeps the place`, s.h1 === content.en.hero.title && s.title !== 'RI³ · Bosque · Red Internacional de Biomímesis' && s.chapter === 'biblioteca' && s.stored === 'en' && s.es === 'false' && s.skip === content.en.ui.skipToContent && s.desc === content.en.meta.description, JSON.stringify(s));
    await page.evaluate(() => { window.location.hash = '#panel-glosario'; });
    await page.waitForFunction(() => window.__site.panel === 'panel-glosario');
    const en = (await read()).panelTitle;
    await page.evaluate(() => document.querySelector('[data-lang="es"]').click());
    await page.waitForFunction(() => window.__site.lang === 'es');
    await page.waitForTimeout(300);
    s = await read();
    const open2 = await page.evaluate(() => document.querySelector('dialog[data-panel]').open);
    check(`i18n ${mode}: an open panel changes language in place`, open2 && s.panelTitle !== en && s.panelTitle.length > 3, `${en} -> ${s.panelTitle}`);
    await page.reload();
    await page.waitForFunction(() => window.__site?.ready);
    s = await read();
    check(`i18n ${mode}: the language is remembered after a reload`, s.lang === 'es');
    check(`i18n ${mode}: no errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
  const { ctx, page } = await open(browser, 'modo=lectura&lang=en', { viewport: SIZES.phone });
  const s = await page.evaluate(() => ({ lang: document.documentElement.lang, h1: document.querySelector('h1').textContent }));
  check('i18n: ?lang=en opens in English', s.lang === 'en' && s.h1 === content.en.hero.title);
  await ctx.close();
}

/* ------------------------------------------------- contact and the portal */
if (want('forms')) {
  for (const mode of ['lectura', 'bosque']) {
    const { ctx, page, errors } = await open(browser, `modo=${mode}&lang=es&${FOREST}&quieto`, { viewport: SIZES.phone });
    // mailto: must not leave the page in the test; note what it was asked to open
    await page.route('mailto:**', (r) => r.abort());
    await page.evaluate(() => document.getElementById('contacto').scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.locator('#formulario button[type=submit]').click();
    await page.waitForTimeout(200);
    let s = await page.evaluate(() => ({ errors: document.querySelectorAll('#formulario .field-error').length, invalid: document.querySelectorAll('#formulario [aria-invalid="true"]').length, focus: document.activeElement.id, status: document.querySelector('[data-contact-status]').textContent, described: Boolean(document.activeElement.getAttribute('aria-describedby')) }));
    check(`forms ${mode}: an empty contact form says what is missing, in words, and focuses the first field`, s.errors === 3 && s.invalid === 3 && s.focus === 'cf-name' && s.status.length > 5 && s.described, JSON.stringify(s));
    await page.fill('#cf-name', 'Ana Prueba');
    await page.fill('#cf-email', 'no-es-un-correo');
    await page.fill('#cf-msg', 'Hola, esto es una prueba.');
    await page.locator('#formulario button[type=submit]').click();
    await page.waitForTimeout(200);
    s = await page.evaluate(() => ({ errors: document.querySelectorAll('#formulario .field-error').length, focus: document.activeElement.id }));
    check(`forms ${mode}: a wrong email address is caught`, s.errors === 1 && s.focus === 'cf-email', JSON.stringify(s));
    await page.fill('#cf-email', 'ana@example.org');
    await page.selectOption('#cf-topic', { index: 1 });
    const asked = [];
    page.on('request', (r) => r.url().startsWith('mailto:') && asked.push(r.url()));
    await page.locator('#formulario button[type=submit]').click();
    await page.waitForTimeout(2200);
    s = await page.evaluate(() => {
      const p = document.querySelector('[data-contact-fallback]');
      return { errors: document.querySelectorAll('#formulario .field-error').length, fallback: p && !p.hidden, address: p?.querySelector('[data-contact-address]')?.textContent, retry: p?.querySelector('[data-contact-retry]')?.getAttribute('href') || '', buttons: p?.querySelectorAll('button').length, width: p?.getBoundingClientRect().width, doc: document.documentElement.scrollWidth, win: window.innerWidth };
    });
    const mail = decodeURIComponent(s.retry);
    check(`forms ${mode}: a complete form composes the mailto (to the coordination, with subject, name, email and message)`, s.errors === 0 && /^mailto:coordinacion@redinternacionalbiomimesis\.org\?subject=/.test(s.retry) && mail.includes('[RI³ web]') && mail.includes('Ana Prueba') && mail.includes('ana@example.org') && mail.includes('Hola, esto es una prueba.'), mail.slice(0, 200));
    check(`forms ${mode}: when no mail program answers, the fallback shows the address and the copy buttons`, s.fallback && s.address === 'coordinacion@redinternacionalbiomimesis.org' && s.buttons === 2 && s.width > 200 && s.doc <= s.win, JSON.stringify({ ...s, retry: undefined }));

    // the demo portal
    await page.evaluate(() => document.getElementById('portal').scrollIntoView({ behavior: 'instant', block: 'start' }));
    s = await page.evaluate(() => ({ badge: document.querySelector('#portal .proto-badge')?.textContent.length, password: document.querySelectorAll('#portal input[type=password]').length, request: document.querySelector('[data-portal-request]').getAttribute('href') }));
    check(`forms ${mode}: the portal says it is a prototype, asks for no password, and "request access" is a mailto`, s.badge > 5 && s.password === 0 && /^mailto:coordinacion@/.test(s.request) && s.request.includes('subject='), JSON.stringify(s));
    await page.fill('#portal-name', 'Ana');
    await page.locator('[data-portal-form] button[type=submit]').click();
    await page.waitForTimeout(300);
    s = await page.evaluate(() => ({ gate: document.querySelector('[data-portal-gate]').hidden, cards: document.querySelectorAll('.dash__card').length, title: document.querySelector('[data-dash-title]')?.textContent, focus: document.activeElement.hasAttribute('data-dash-title'), badge: document.querySelector('.dash .proto-badge')?.textContent.length, notice: document.querySelector('.dash .note')?.textContent.length, portal: window.__site.portal, doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    check(`forms ${mode}: entering the demo shows the dashboard (card, documents, notices, directory), named as a demonstration`, s.gate && s.cards === 4 && /Ana/.test(s.title) && s.focus && s.badge > 5 && s.notice > 10 && s.portal === 'demo' && s.doc <= s.win, JSON.stringify(s));
    await page.reload();
    await page.waitForFunction(() => window.__site?.ready);
    s = await page.evaluate(() => ({ cards: document.querySelectorAll('.dash__card').length }));
    check(`forms ${mode}: the demo lasts for the visit (a reload keeps it)`, s.cards === 4);
    await page.evaluate(() => document.querySelector('[data-portal-leave]').click());
    await page.waitForTimeout(200);
    s = await page.evaluate(() => ({ gate: document.querySelector('[data-portal-gate]').hidden, cards: document.querySelectorAll('.dash__card').length, focus: document.activeElement.id }));
    check(`forms ${mode}: leaving the demo returns to the gate`, !s.gate && s.cards === 0 && s.focus === 'portal-name', JSON.stringify(s));
    check(`forms ${mode}: no errors`, errors.filter((e) => !/mailto/.test(e)).length === 0, errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
}

/* ------------------------------------------------------------- keyboard */
if (want('keys')) {
  for (const [mode, size] of [['lectura', 'desktop'], ['bosque', 'desktop'], ['lectura', 'phone'], ['bosque', 'phone']]) {
    // reduced motion here only so that scrolling to a focused element is instant and can be measured
    const { ctx, page } = await open(browser, `modo=${mode}&lang=es&${FOREST}&quieto`, { viewport: SIZES[size], context: { reducedMotion: 'reduce' } });
    const active = () => page.evaluate(() => {
      const el = document.activeElement;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { tag: el.tagName, cls: String(el.className), id: el.id, text: el.textContent.trim().slice(0, 40), outline: cs.outlineStyle !== 'none' && el.matches(':focus-visible'), shadow: cs.boxShadow !== 'none', visible: r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth };
    });
    await page.keyboard.press('Tab');
    let a = await active();
    check(`keys ${mode} ${size}: the first Tab lands on the skip link, and it shows`, a.cls.includes('skip-link') && a.visible, JSON.stringify(a));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    a = await active();
    const inMain = await page.evaluate(() => document.activeElement.id === 'contenido' || document.querySelector('main').contains(document.activeElement));
    check(`keys ${mode} ${size}: the skip link moves the focus into the content`, inMain, JSON.stringify(a));
    // every stop of the top of the page shows its focus
    await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
    const stops = [];
    let unseen = 0;
    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Tab');
      a = await active();
      const bad = !(a.outline || a.shadow) || !a.visible;
      stops.push(`${bad ? '!!' : ''}${a.tag.toLowerCase()}${a.cls ? `.${a.cls.split(' ')[0]}` : ''}${bad ? `(${a.text}; ring ${a.outline || a.shadow}; visible ${a.visible})` : ''}`);
      if (bad) unseen += 1;
    }
    check(`keys ${mode} ${size}: the first fourteen stops are visible and show a focus ring`, unseen === 0, stops.join(' '));
    const chrome = ['.topbar__logo', '[data-lang="en"]', '[data-mode-toggle]'];
    const order = await page.evaluate((sels) => {
      const all = [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex="0"]')].filter((el) => !el.hidden && el.offsetParent !== null);
      return sels.map((s) => all.indexOf(document.querySelector(s)));
    }, chrome);
    check(`keys ${mode} ${size}: the language switch and the reading-mode toggle come before the content`, order.every((i) => i >= 0 && i < 8), order.join(','));
    // a panel from the keyboard: Enter opens it, Tab stays inside, Escape closes it, the focus returns
    const link = page.locator('main a.js-panel[href="#panel-glosario"]');
    await link.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('dialog[data-panel]').open);
    a = await active();
    const onTitle = a.cls.includes('panel__title');
    let inside = true;
    for (let i = 0; i < 45; i += 1) {
      await page.keyboard.press('Tab');
      if (!(await page.evaluate(() => document.querySelector('dialog[data-panel]').contains(document.activeElement) || document.activeElement === document.body))) inside = false;
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const back = await page.evaluate(() => ({ open: document.querySelector('dialog[data-panel]').open, focus: document.activeElement.getAttribute('href') }));
    check(`keys ${mode} ${size}: a panel opens with Enter, takes the focus and keeps it, closes with Escape, and gives the focus back`, onTitle && inside && !back.open && back.focus === '#panel-glosario', JSON.stringify({ onTitle, inside, ...back }));
    if (size === 'phone') {
      // the chapter list and the toggles are in the top bar (nothing floats over the text at the bottom), on one line, big enough
      const reach = await page.evaluate(() => ['[data-rail-toggle]', '[data-mode-toggle]', '[data-lang="en"]'].map((s) => { const el = document.querySelector(s); const r = el.getBoundingClientRect(); return { s, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), inBar: Boolean(el.closest('.topbar')), inside: r.left >= 0 && r.right <= window.innerWidth }; }));
      const bottomFloats = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().height > 0 && el.getBoundingClientRect().bottom > window.innerHeight - 80 && el.getBoundingClientRect().height < window.innerHeight / 2).map((el) => el.className));
      check(`keys ${mode} phone: chapter navigation and the mode switch sit in the top bar, on one line, 44px tall, inside the screen; nothing floats at the bottom`, reach.every((r) => r.h >= 44 && r.inside && r.inBar && Math.abs(r.top - reach[0].top) <= 2) && !bottomFloats.length, JSON.stringify({ reach, bottomFloats }));
      await page.locator('[data-rail-toggle]').click();
      const list = await page.evaluate(() => { const l = document.querySelector('[data-rail-list]'); const r = l.getBoundingClientRect(); return { shown: l.checkVisibility(), items: l.querySelectorAll('a').length, inside: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0, expanded: document.querySelector('[data-rail-toggle]').getAttribute('aria-expanded') }; });
      await page.locator('[data-rail-list] a[href="#encuentros"]').click();
      await page.waitForTimeout(1500);
      const went = await page.evaluate(() => ({ chapter: window.__site.chapter, closed: !document.querySelector('[data-rail-list]').checkVisibility(), hash: window.location.hash }));
      check(`keys ${mode} phone: the chapter list opens, holds the ten chapters, and takes the reader there`, list.shown && list.items === 10 && list.inside && list.expanded === 'true' && went.chapter === 'encuentros' && went.closed && went.hash === '#encuentros', JSON.stringify({ ...list, ...went }));
    }
    await ctx.close();
  }
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);