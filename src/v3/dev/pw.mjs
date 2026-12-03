/**
 * v3 · Bosque: for the checks in this folder only. Playwright is not a
 * dependency of the site: it is borrowed from the forge's browser arm.
 *   BROWSER_ARM=/path/to/.hephaestus/arms/browser  BASE=http://127.0.0.1:5170  node src/v3/dev/check-links.mjs
 *
 * Against the dev server (BASE) the checks see the source as it is; but a dev
 * server shared with other people reloads every open page whenever one of
 * them saves a file, and a check caught in the middle fails for that alone.
 * So the checks can also run on a build, with no server at all:
 *   npx vite build --outDir /tmp/ri3-v3-dist --emptyOutDir
 *   DIST=/tmp/ri3-v3-dist node src/v3/dev/check-site.mjs
 */
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ARM = process.env.BROWSER_ARM || '/home/felipe-lopez/Micelo_Biomimicry_Project/.hephaestus/arms/browser';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= `${ARM}/browsers`;
const require = createRequire(`${ARM}/`);

export const { chromium } = require('playwright-core');
export const DIST = process.env.DIST || '';
export const BASE = DIST ? 'http://ri3.test' : process.env.BASE || 'http://127.0.0.1:5170';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.txt': 'text/plain' };

/** The file of the build that an address of the site names (with a trailing slash: its index.html), or null. */
export function distFile(pathname) {
  let path = decodeURIComponent(pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(DIST, path);
  return existsSync(file) && statSync(file).isFile() ? { file, type: TYPES[extname(file).toLowerCase()] || 'application/octet-stream' } : null;
}

/** With DIST set: hand the built files to every page of this context straight from the folder. */
export async function serve(ctx) {
  if (!DIST) return ctx;
  await ctx.route(`${BASE}/**`, (route) => {
    const hit = distFile(new URL(route.request().url()).pathname);
    if (!hit) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' });
    return route.fulfill({ status: 200, contentType: hit.type, body: readFileSync(hit.file) });
  });
  return ctx;
}

/** Open /v3/ and wait until the page (and, in forest mode, the scene) is up. */
export async function open(browser, query, { viewport = { width: 1280, height: 800 }, hash = '', context = {} } = {}) {
  const ctx = await serve(await browser.newContext({ viewport, ...context }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => {
    if (!/^(mailto|blob|data):/.test(r.url())) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText || ''}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  await page.goto(`${BASE}/v3/?${query}${hash}`);
  await page.waitForFunction(() => window.__site?.ready, null, { timeout: 20000 });
  if (/modo=bosque/.test(query)) {
    await page.waitForFunction(() => ['running', 'paused', 'failed'].includes(window.__site.scene), null, { timeout: 60000 });
  }
  // a shared dev server reloads every open page when someone changes a shared file: say so,
  // because a check that was in the middle of something will fail for that reason alone
  page.on('load', () => console.log(`  note: the page was loaded again (${new URL(page.url()).search})`));
  return { ctx, page, errors };
}
