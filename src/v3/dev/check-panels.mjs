/**
 * v3 · Bosque: the panels as sub-pages. For one of each kind, at phone and
 * desktop size, in both modes: it opens from a control that is visible, it
 * has its own address and opens again from that address after a reload, it
 * closes with its button, with Escape and with the browser's Back and leaves
 * the reader where they were (its control sits where it sat in the window), and the page behind does not scroll under it.
 * And once more from an address that names a place on the page (#contenido
 * after the skip link, #biblioteca from the chapter list): a far panel closed
 * each of the three ways, as the first close on a fresh page, leaves the page
 * where it was (within 10 px) with its opener focused and on screen.
 *
 *   node src/v3/dev/check-panels.mjs [lectura|bosque] [phone|desktop]
 */
import { chromium, open } from './pw.mjs';

const PANELS = [
  ['#panel-fundadores', 'la-ceiba'],
  ['#panel-miembros', 'miembros'],
  ['#panel-miembros/honorary', 'miembros'],
  ['#panel-instituciones', 'miembros'],
  ['#panel-publicaciones', 'biblioteca'],
  ['#panel-publicaciones/revista', 'biblioteca'],
  ['#publicacion-tesauro-tomo-1', 'biblioteca'],
  ['#panel-glosario', 'biblioteca'],
  ['#evento-mar-cantabrico', 'encuentros', '#destacado a.btn.js-panel'],
  ['#simposio-leticia-2016', 'encuentros'],
  ['#nucleo-arte', 'nucleos'],
  ['#institucion-*', 'bajo-tierra'],
  ['#curso-*', 'encuentros'],
  ['#actividad-*', 'encuentros'],
];
const VIEWPORTS = { phone: { width: 390, height: 844 }, short: { width: 360, height: 640 }, desktop: { width: 1280, height: 800 } };
const modes = process.argv[2] ? [process.argv[2]] : ['lectura', 'bosque'];
const sizes = process.argv[3] ? [process.argv[3]] : ['phone', 'desktop'];

const browser = await chromium.launch();
const rows = [];
let failed = 0;

for (const mode of modes) {
  for (const size of sizes) {
    const query = `modo=${mode}&lang=es${mode === 'bosque' ? '&calidad=low&quieto' : ''}`;
    const { ctx, page, errors } = await open(browser, query, { viewport: VIEWPORTS[size], context: { hasTouch: size !== 'desktop' } });
    let link = null;
    // a plain click at the middle of the control. (locator.click() scrolls on its own when it retries,
    // which, with the site's smooth scrolling, would move the page under the panel it has just opened.)
    const press = async (locator) => {
      const box = await locator.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    const state = async () => {
      const top = link ? await link.evaluate((a) => Math.round(a.getBoundingClientRect().top)) : 0;
      const rest = await base();
      return { ...rest, y: top };
    };
    const base = () =>
      page.evaluate(() => ({
        open: document.querySelector('dialog[data-panel]').open,
        hash: decodeURIComponent(window.location.hash),
        title: document.querySelector('[data-panel-title]').textContent.trim(),
        panel: window.__site.panel,
        chapter: window.__site.chapter,
        focus: document.activeElement?.className || document.activeElement?.tagName,
      }));
    for (const [pattern, home, control] of PANELS) {
      const res = { mode, size, panel: pattern, opens: false, address: false, reload: false, button: false, escape: false, back: false, scrolls: false, locked: false, note: '' };
      try {
        // a visible control that leads to it
        const sel = control ? `main ${control}[href="${pattern}"]` : pattern.endsWith('*') ? `main a.js-panel[href^="${pattern.slice(0, -1)}"]` : `main a.js-panel[href="${pattern}"]`;
        link = page.locator(`${sel}:not(.hotspot)`).first();
        if (!(await link.count())) throw new Error('no control on the page leads to it');
        // closed details (forest mode folds the regions) are opened as a reader would
        await link.evaluate((a) => {
          for (let d = a.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
        });
        await link.scrollIntoViewIfNeeded();
        await page.waitForLoadState('networkidle').catch(() => {});
        await page.waitForTimeout(150);
        if (!(await link.isVisible())) throw new Error('its control is not visible');
        const href = await link.getAttribute('href');
        res.panel = href;
        const before = await state();
        const sy = () => page.evaluate(() => [Math.round(window.scrollY), document.documentElement.scrollHeight]);
        const scroll0 = await sy();
        await press(link);
        await page.waitForFunction(() => document.querySelector('dialog[data-panel]').open, null, { timeout: 3000 });
        let s = await state();
        res.opens = s.open && s.title.length > 0;
        res.address = s.hash === href;

        // it scrolls inside itself, and the page behind stays
        const scroll = page.locator('[data-panel-scroll]');
        const dims = await scroll.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
        await page.mouse.move(VIEWPORTS[size].width / 2, VIEWPORTS[size].height / 2);
        await page.mouse.wheel(0, 600);
        await page.waitForTimeout(250);
        const inner = await scroll.evaluate((el) => el.scrollTop);
        res.scrolls = dims.sh <= dims.ch + 1 ? true : inner > 0;
        // to the end of the panel and beyond, then over its bar: the page must not move
        await scroll.evaluate((el) => (el.scrollTop = el.scrollHeight));
        await page.mouse.wheel(0, 1200);
        await page.mouse.move(VIEWPORTS[size].width / 2, 20);
        await page.mouse.wheel(0, 900);
        await page.waitForTimeout(250);
        s = await state();
        const scroll1 = await sy();
        res.locked = Math.abs(s.y - before.y) < 2 || scroll1[0] === scroll0[0];
        if (!res.locked) res.note += `page moved ${s.y - before.y}px under the panel (scrollY ${scroll0[0]}->${scroll1[0]}, height ${scroll0[1]}->${scroll1[1]}); `;
        else if (Math.abs(s.y - before.y) >= 2) res.note += `layout behind shifted ${s.y - before.y}px (height ${scroll0[1]}->${scroll1[1]}); `;

        // the close button
        await page.locator('[data-panel-close]').click();
        await page.waitForTimeout(200);
        s = await state();
        res.button = !s.open && s.hash === before.hash && Math.abs(s.y - before.y) < 4;
        if (!res.button) res.note += `button: open=${s.open} hash=${s.hash} y ${before.y}->${s.y}; `;

        // Escape
        before.y = (await state()).y;
        await press(link);
        await page.waitForFunction(() => document.querySelector('dialog[data-panel]').open);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        s = await state();
        res.escape = !s.open && s.hash === before.hash && Math.abs(s.y - before.y) < 4;
        if (!res.escape) res.note += `escape: open=${s.open} y ${before.y}->${s.y}; `;

        // the browser's Back
        before.y = (await state()).y;
        await press(link);
        await page.waitForFunction(() => document.querySelector('dialog[data-panel]').open);
        await page.goBack();
        await page.waitForTimeout(300);
        s = await state();
        res.back = !s.open && s.hash === before.hash && Math.abs(s.y - before.y) < 4;
        if (!res.back) res.note += `back: open=${s.open} hash=${s.hash} y ${before.y}->${s.y}; `;

        // its own address, opened cold
        const cold = await ctx.newPage();
        await cold.goto(`${new URL(page.url()).origin}/v3/?${query}${href}`);
        await cold.waitForFunction(() => window.__site?.ready, null, { timeout: 20000 });
        const c = await cold.evaluate(() => ({ open: document.querySelector('dialog[data-panel]').open, chapter: window.__site.chapter, title: document.querySelector('[data-panel-title]').textContent.trim() }));
        res.reload = c.open && c.title.length > 0 && c.chapter === home;
        if (!res.reload) res.note += `cold: open=${c.open} chapter=${c.chapter} (want ${home}); `;
        // closing a panel opened cold leaves the reader at its chapter
        await cold.locator('[data-panel-close]').click();
        await cold.waitForTimeout(200);
        const after = await cold.evaluate(() => ({ open: document.querySelector('dialog[data-panel]').open, hash: window.location.hash, chapter: window.__site.chapter }));
        if (after.open || after.hash !== `#${home}`) {
          res.reload = false;
          res.note += `cold close: open=${after.open} hash=${after.hash}; `;
        }
        await cold.close();
      } catch (error) {
        res.note += String(error.message || error).split('\n')[0];
        await page.keyboard.press('Escape').catch(() => {});
      }
      const ok = res.opens && res.address && res.reload && res.button && res.escape && res.back && res.scrolls && res.locked;
      if (!ok) failed += 1;
      rows.push({ ...res, ok });
      console.log(`${ok ? 'PASS' : 'FAIL'} ${mode}/${size} ${res.panel}${ok ? (res.note ? `  (${res.note})` : '') : `  opens:${res.opens} address:${res.address} cold:${res.reload} button:${res.button} esc:${res.escape} back:${res.back} scrolls:${res.scrolls} locked:${res.locked}  ${res.note}`}`);
    }
    if (errors.length) console.log(`  page problems (${mode}/${size}):\n   - ${[...new Set(errors)].slice(0, 10).join('\n   - ')}`);
    await ctx.close();

    // from an address with a fragment: the browser must not put back that entry's old scroll
    for (const from of ['skip', 'rail']) {
      for (const how of ['escape', 'button', 'back']) {
        const name = `${from === 'skip' ? '#contenido' : '#biblioteca'} then #panel-glosario, closed by ${how}`;
        let ok = false;
        let note = '';
        const f = await open(browser, query, { viewport: VIEWPORTS[size], context: { hasTouch: size !== 'desktop' } });
        try {
          const p = f.page;
          if (from === 'skip') {
            await p.keyboard.press('Tab');
            await p.keyboard.press('Enter');
          } else {
            if (await p.locator('[data-rail-toggle]').isVisible()) await p.locator('[data-rail-toggle]').click();
            await p.locator('[data-rail] a[href="#biblioteca"]').click();
          }
          await p.waitForTimeout(400);
          const hash0 = await p.evaluate(() => window.location.hash);
          if (hash0 !== (from === 'skip' ? '#contenido' : '#biblioteca')) throw new Error(`the address is ${hash0 || 'bare'}`);
          const far = p.locator('main a.js-panel[href="#panel-glosario"]:not(.hotspot)').first();
          await far.scrollIntoViewIfNeeded();
          await p.waitForTimeout(300);
          const y0 = await p.evaluate(() => Math.round(window.scrollY));
          if (y0 < 2000) throw new Error(`the panel's control is not far down (y ${y0})`);
          const box = await far.boundingBox();
          await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          await p.waitForFunction(() => document.querySelector('dialog[data-panel]').open, null, { timeout: 3000 });
          await p.waitForTimeout(200);
          if (how === 'escape') await p.keyboard.press('Escape');
          else if (how === 'button') await p.locator('[data-panel-close]').click();
          else await p.goBack();
          await p.waitForTimeout(700);
          const r = await p.evaluate(() => {
            const a = document.activeElement;
            const b = a.getBoundingClientRect();
            return { open: document.querySelector('dialog[data-panel]').open, y: Math.round(window.scrollY), hash: window.location.hash, focus: a.getAttribute('href') || a.tagName, onscreen: b.bottom > 0 && b.top < window.innerHeight, restoration: window.history.scrollRestoration };
          });
          ok = !r.open && Math.abs(r.y - y0) <= 10 && r.hash === hash0 && r.focus === '#panel-glosario' && r.onscreen && r.restoration === 'auto';
          note = `y ${y0}->${r.y} hash=${r.hash} focus=${r.focus} onscreen=${r.onscreen} restoration=${r.restoration}`;
        } catch (error) {
          note = String(error.message || error).split('\n')[0];
        }
        await f.ctx.close();
        if (!ok) failed += 1;
        rows.push({ mode, size, panel: name, ok });
        console.log(`${ok ? 'PASS' : 'FAIL'} ${mode}/${size} ${name}  (${note})`);
      }
    }
  }
}
await browser.close();
console.log(`\n${rows.length - failed} of ${rows.length} passed`);
process.exit(failed ? 1 : 0);
