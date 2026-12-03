/**
 * Checks every link and every file address of v1 as the reader gets them.
 *
 * Each page is rendered in a headless Chrome (in Spanish and in English, and
 * every numbered page of the lists that have them), and every href, src,
 * srcset and poster of the rendered document is collected. Then:
 *
 * - an address inside the site must be a file of the project (a page under
 *   v1/, a file under public/) and the server must answer 200 with the right
 *   kind of content;
 * - an address with an #anchor must find that id in the rendered target page;
 * - every /media/, /docs/ and /brand/ address written anywhere in the content
 *   files must exist too, whether or not a page shows it on its first screen;
 * - every term of the glossary must have its anchor on the glossary page (the
 *   popovers on other pages link to it);
 * - with --external, addresses outside the site are asked for as well (slow,
 *   and some sites refuse robots: read those results by hand).
 *
 * Run from the repository root, with the dev server running:
 *
 *   node src/v1/tools/check-links.mjs [--base http://127.0.0.1:5170] [--external]
 *
 * Chrome is looked for in $CHROME, then as google-chrome, chromium and
 * chromium-browser. Exit code 1 when something is dead.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES, BASE as V1 } from '../site.js';
import { slug } from '../ui.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const base = (args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://127.0.0.1:5170').replace(/\/$/, '');
const external = args.includes('--external');
const LANGS = ['es', 'en'];

function findChrome() {
  for (const name of [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean)) {
    const found = spawnSync(name, ['--version'], { encoding: 'utf8' });
    if (found.status === 0) return name;
  }
  throw new Error('No Chrome found: set CHROME to the path of a Chrome or Chromium.');
}
const chrome = findChrome();
const profile = mkdtempSync(join(tmpdir(), 'ri3-links-'));

/** The document after the page's script has rendered it. */
function rendered(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const html = execFileSync(
      chrome,
      ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${profile}`, '--window-size=1280,900', '--virtual-time-budget=9000', '--dump-dom', url],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    if (html.includes('class="is-ready"') || /<html[^>]*\bis-ready\b/.test(html)) return html;
  }
  throw new Error(`The page never finished rendering: ${url}`);
}

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** Every address a document refers to: [{ attr, value }]. */
function addresses(html) {
  const out = [];
  const body = html.replace(/<script\b[\s\S]*?<\/script>/gi, (tag) => tag.match(/^<script\b[^>]*>/i)[0]);
  for (const m of body.matchAll(/\s(href|src|poster|action|data-zoom-src|content)="([^"]*)"/g)) {
    const attr = m[1];
    const value = decode(m[2]).trim();
    if (attr === 'content' && !/^\/(brand|media|docs)\//.test(value)) continue; // only the og:image kind of meta
    if (value) out.push({ attr, value });
  }
  for (const m of body.matchAll(/\ssrcset="([^"]*)"/g)) {
    for (const part of decode(m[1]).split(',')) {
      const value = part.trim().split(/\s+/)[0];
      if (value) out.push({ attr: 'srcset', value });
    }
  }
  return out;
}

const ids = (html) => new Set([...html.matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => decode(m[1])));

/** The file of the project an address inside the site stands for, or null. */
function fileOf(pathname) {
  const path = decodeURIComponent(pathname);
  if (path.includes('..')) return null;
  if (path.startsWith('/src/') || path.startsWith('/node_modules/')) return join(root, path);
  if (path.endsWith('/')) return join(root, path, 'index.html');
  const inPublic = join(root, 'public', path);
  if (existsSync(inPublic)) return inPublic;
  return join(root, path);
}

const KIND = [
  [/\/$/, /^text\/html/],
  [/\.pdf$/i, /^application\/pdf/],
  [/\.(png|jpe?g|webp|gif|avif|svg)$/i, /^image\//],
  [/\.(mp4|webm)$/i, /^video\//],
  [/\.ics$/i, /^text\/calendar/],
];

const seen = new Map(); // address -> problem or ''
async function checkInternal(url) {
  const key = url.origin + url.pathname;
  if (seen.has(key)) return seen.get(key);
  let problem = '';
  const file = fileOf(url.pathname);
  if (!file || !existsSync(file) || !statSync(file).isFile()) problem = 'no such file in the project';
  else {
    const res = await fetch(key, { method: 'GET', redirect: 'manual' });
    const type = res.headers.get('content-type') || '';
    await res.arrayBuffer();
    if (res.status !== 200) problem = `the server answers ${res.status}`;
    else {
      const kind = KIND.find(([ext]) => ext.test(url.pathname));
      if (kind && !kind[1].test(type)) problem = `served as ${type || 'nothing'}`;
    }
  }
  seen.set(key, problem);
  return problem;
}

async function checkExternal(href) {
  if (seen.has(href)) return seen.get(href);
  let problem = '';
  try {
    const res = await fetch(href, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (link check of redinternacionalbiomimesis.org)' } });
    await res.body?.cancel();
    if (res.status >= 400) problem = `answers ${res.status}`;
  } catch (error) {
    problem = `no answer (${error.cause?.code || error.name})`;
  }
  seen.set(href, problem);
  return problem;
}

/* 1 · render every page, in both languages, with every numbered page of its lists */
const docs = new Map(); // `${lang} ${pathname}` -> { html, ids }
const views = []; // { lang, url, html }
for (const lang of LANGS) {
  for (const conf of Object.values(PAGES)) {
    const pathname = `${V1}${conf.path}`;
    const first = rendered(`${base}${pathname}?lang=${lang}`);
    docs.set(`${lang} ${pathname}`, { html: first, ids: ids(first) });
    views.push({ lang, url: `${pathname}?lang=${lang}`, html: first });
    const last = Math.max(1, ...[...first.matchAll(/<button[^>]*class="pager__btn"[^>]*data-page="(\d+)"/g)].map((m) => Number(m[1])));
    for (let p = 2; p <= last; p += 1) {
      const url = `${pathname}?lang=${lang}&p=${p}`;
      views.push({ lang, url, html: rendered(`${base}${url}`) });
    }
    process.stdout.write('.');
  }
}
process.stdout.write('\n');

/* 2 · check what they refer to */
const dead = [];
const outside = new Set();
let checked = 0;
const counted = new Set();
const count = (key) => {
  if (!counted.has(key)) {
    counted.add(key);
    checked += 1;
  }
};

for (const view of views) {
  const pageUrl = new URL(view.url, base);
  for (const { attr, value } of addresses(view.html)) {
    if (/^(mailto:|tel:)/i.test(value)) {
      count(value);
      if (/^mailto:/i.test(value) && !/^mailto:[^@\s?]+@[^@\s?]+\.[^@\s?]+(\?.*)?$/i.test(value)) dead.push({ where: view.url, value, problem: 'not an email address' });
      continue;
    }
    if (/^(data:|blob:|javascript:|about:)/i.test(value)) {
      if (/^javascript:/i.test(value)) dead.push({ where: view.url, value, problem: 'a javascript: address' });
      continue;
    }
    let url;
    try {
      url = new URL(value, pageUrl);
    } catch {
      dead.push({ where: view.url, value, problem: 'not an address' });
      continue;
    }
    if (url.origin !== pageUrl.origin) {
      outside.add(url.href);
      continue;
    }
    if (url.pathname.startsWith('/@')) continue; // the dev server's own client
    count(`${url.pathname}${attr === 'href' ? url.hash : ''}`);
    const problem = await checkInternal(url);
    if (problem) {
      dead.push({ where: view.url, value, problem });
      continue;
    }
    if (attr === 'href' && url.hash.length > 1) {
      const id = decodeURIComponent(url.hash.slice(1));
      // an anchor in the same view is looked for in that view (a numbered page has its own cards)
      const target = url.pathname === pageUrl.pathname ? { ids: ids(view.html) } : docs.get(`${view.lang} ${url.pathname}`);
      if (target && !target.ids.has(id)) dead.push({ where: view.url, value, problem: `no element with id "${id}" on ${url.pathname}` });
    }
  }
}

/* 3 · every file address written in the content, shown on a first screen or not */
for (const lang of LANGS) {
  const walk = async (node, path) => {
    if (typeof node === 'string') {
      if (/^\/(media|docs|brand|v1)\/\S*$/.test(node)) {
        const url = new URL(node, base);
        count(url.pathname);
        const problem = await checkInternal(url);
        if (problem) dead.push({ where: `${lang}.json ${path}`, value: node, problem });
      }
    } else if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) await walk(node[i], `${path}[${i}]`);
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) await walk(value, path ? `${path}.${key}` : key);
    }
  };
  await walk(JSON.parse(readFileSync(join(root, `src/shared/content/${lang}.json`), 'utf8')), '');
}

/* 4 · the glossary's popovers link to a term of the glossary page: every term must have its anchor there */
for (const lang of LANGS) {
  const c = JSON.parse(readFileSync(join(root, `src/shared/content/${lang}.json`), 'utf8'));
  const page = docs.get(`${lang} ${V1}${PAGES.glosario.path}`);
  for (const entry of c.glossary || []) {
    const id = slug(entry.term);
    count(`${V1}${PAGES.glosario.path}#${id} ${lang}`);
    if (!page.ids.has(id)) dead.push({ where: `${lang}.json glossary`, value: `${V1}${PAGES.glosario.path}#${id}`, problem: `the term "${entry.term}" has no anchor on the glossary page` });
  }
}

/* 5 · outside addresses, on request */
const deadOutside = [];
if (external) {
  const list = [...outside];
  for (let i = 0; i < list.length; i += 8) {
    await Promise.all(
      list.slice(i, i + 8).map(async (href) => {
        const problem = await checkExternal(href);
        if (problem) deadOutside.push({ value: href, problem });
      }),
    );
  }
}

rmSync(profile, { recursive: true, force: true });

const uniqueDead = [...new Map(dead.reverse().map((d) => [`${d.value} ${d.problem}`, d])).values()].reverse();
console.log(`${views.length} rendered views of ${Object.keys(PAGES).length} pages in ${LANGS.length} languages`);
console.log(`${checked} addresses inside the site checked (pages, anchors, media, documents, mail): ${uniqueDead.length} dead`);
for (const d of uniqueDead) console.log(`  DEAD ${d.value}\n       ${d.problem}\n       first seen on ${d.where}`);
console.log(`${outside.size} addresses outside the site${external ? ` asked: ${deadOutside.length} did not answer well` : ' (not asked; run with --external)'}`);
for (const d of deadOutside) console.log(`  ${d.problem}: ${d.value}`);
process.exitCode = uniqueDead.length ? 1 : 0;
