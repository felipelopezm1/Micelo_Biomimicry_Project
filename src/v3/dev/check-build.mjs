/**
 * v3 · Bosque: the production build, without a server. Build somewhere else
 * first (never into dist/ while others work there):
 *   npx vite build --outDir /tmp/ri3-v3-dist --emptyOutDir
 *   node src/v3/dev/check-build.mjs /tmp/ri3-v3-dist
 * The built files are handed to the browser straight from the folder.
 */
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { chromium } from './pw.mjs';

const DIST = process.argv[2] || '/tmp/ri3-v3-dist';
const ORIGIN = 'http://ri3.test';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.ico': 'image/x-icon' };

const browser = await chromium.launch();
let failed = 0;
for (const [name, query, hash] of [
  ['forest, es', 'modo=bosque&lang=es&calidad=low', ''],
  ['forest, en, straight to a panel', 'modo=bosque&lang=en&calidad=low', '#evento-mar-cantabrico'],
  ['reading, es', 'modo=lectura&lang=es', '#biblioteca'],
  ['reading, en, straight to a panel', 'modo=lectura&lang=en', '#panel-glosario'],
]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.route(`${ORIGIN}/**`, (route) => {
    let path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = join(DIST, path);
    if (!existsSync(file) || !statSync(file).isFile()) {
      problems.push(`missing: ${path}`);
      return route.fulfill({ status: 404, body: 'not found' });
    }
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/v3/?${query}${hash}`);
  await page.waitForFunction(() => window.__site?.ready, null, { timeout: 20000 });
  if (query.includes('bosque')) await page.waitForFunction(() => ['running', 'paused', 'failed'].includes(window.__site.scene), null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => ({ mode: window.__site.mode, scene: window.__site.scene, err: window.__site.sceneError, panel: window.__site.panel, chapter: window.__site.chapter, h1: document.querySelector('h1')?.textContent.length, calls: window.__site.drawCalls }));
  const ok = !problems.length && s.h1 > 5 && (query.includes('bosque') ? ['running', 'paused'].includes(s.scene) && s.calls > 5 : s.mode === 'lectura') && (!hash.startsWith('#panel') && !hash.startsWith('#evento') ? true : s.panel === hash.slice(1));
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} build: ${name}  ${JSON.stringify(s)} ${problems.slice(0, 4).join(' | ')}`);
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
