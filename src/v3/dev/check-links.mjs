/**
 * v3 · Bosque: every link and every file the page asks for.
 * Opens the page in both modes and both languages, opens every panel it can
 * reach (following the panels' own links), collects every href, src and
 * poster, and checks each one: files of the site must answer 200 with the
 * right kind of content, anchors must exist or open a panel, mailto: must be
 * well formed, the calendar button must hand over a valid .ics, and outside
 * links are asked once (a refusal from a far server is listed, not failed).
 *
 *   node src/v3/dev/check-links.mjs            # all four runs
 *   node src/v3/dev/check-links.mjs es lectura # one
 */
import { readFileSync } from 'node:fs';
import { chromium, BASE, DIST, distFile, open } from './pw.mjs';

const PANEL = /^#(panel-(fundadores|miembros|instituciones|publicaciones|glosario)(\/[\w-]+)?|(evento|nucleo|simposio|curso|actividad|institucion|publicacion)-[\w-]+)$/;
const langs = process.argv[2] ? [process.argv[2]] : ['es', 'en'];
const modes = process.argv[3] ? [process.argv[3]] : ['lectura', 'bosque'];

const collect = (page) =>
  page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('[href], [src], [poster]')) {
      for (const attr of ['href', 'src', 'poster']) {
        const value = el.getAttribute(attr);
        if (value != null) out.push({ tag: el.tagName.toLowerCase(), attr, value, inPanel: Boolean(el.closest('dialog')) });
      }
    }
    return out;
  });

const browser = await chromium.launch();
const seen = new Map(); // value -> { tag, attr, where: Set }
const broken = [];
const summary = [];

for (const lang of langs) {
  for (const mode of modes) {
    const run = `${lang}/${mode}`;
    const { ctx, page, errors } = await open(browser, `modo=${mode}&lang=${lang}${mode === 'bosque' ? '&calidad=low&quieto' : ''}`, { context: { acceptDownloads: true } });
    const note = (items, where) => {
      for (const it of items) {
        const rec = seen.get(it.value) || { tag: it.tag, attr: it.attr, where: new Set() };
        rec.where.add(`${run} ${where}`);
        seen.set(it.value, rec);
      }
    };
    const first = await collect(page);
    note(first, 'page');
    const ids = new Set(await page.evaluate(() => [...document.querySelectorAll('[id]')].map((e) => e.id)));

    // every panel, breadth first
    const queue = [...new Set(first.map((i) => i.value).filter((v) => PANEL.test(v)))];
    const done = new Set();
    let panels = 0;
    let ics = 'not found';
    while (queue.length) {
      const hash = queue.shift();
      if (done.has(hash)) continue;
      done.add(hash);
      await page.evaluate((h) => {
        window.location.hash = h;
      }, hash);
      const opened = await page
        .waitForFunction((h) => window.__site.panel === h.slice(1) && document.querySelector('dialog[data-panel]').open, hash, { timeout: 4000 })
        .then(() => true)
        .catch(() => false);
      if (!opened) {
        broken.push({ url: hash, why: 'the panel did not open', where: run });
        continue;
      }
      panels += 1;
      // the members' list shows a page at a time: ask for all of it
      for (let i = 0; i < 12; i += 1) {
        const more = page.locator('dialog [data-more]:not([hidden])');
        if (!(await more.count())) break;
        await more.click();
      }
      if (await page.locator('dialog [data-ics]').count()) {
        const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator('dialog [data-ics]').click()]);
        const stream = await download.createReadStream();
        let text = '';
        for await (const chunk of stream) text += chunk;
        const ok = /^BEGIN:VCALENDAR\r\n/.test(text) && /BEGIN:VEVENT/.test(text) && /DTSTART:\d{8}T\d{6}Z/.test(text) && /END:VCALENDAR\r\n$/.test(text);
        ics = ok ? `${download.suggestedFilename()} ok (${text.length} bytes)` : 'INVALID';
        if (!ok) broken.push({ url: '.ics', why: 'the calendar file is not valid', where: run });
      }
      const items = await collect(page);
      note(items.filter((i) => i.inPanel), `panel ${hash}`);
      for (const it of items) if (it.inPanel && PANEL.test(it.value) && !done.has(it.value)) queue.push(it.value);
    }
    // anchors of this run: an element with that id, or a panel that opened
    for (const [value, rec] of seen) {
      if (!value.startsWith('#') || ![...rec.where].some((w) => w.startsWith(run))) continue;
      if (value === '#' || (!ids.has(decodeURIComponent(value.slice(1))) && !done.has(value))) broken.push({ url: value, why: 'no element and no panel has this address', where: run });
    }
    summary.push({ run, onPage: first.length, panels, ics, pageErrors: errors.length });
    if (errors.length) console.log(`  ${run}: page problems\n   - ${[...new Set(errors)].slice(0, 12).join('\n   - ')}`);
    await ctx.close();
  }
}
await browser.close();

/* -------------------------------------------------------- check each address */

const kinds = { anchor: 0, internal: 0, mailto: 0, external: 0, other: 0 };
const externalNotes = [];
const internal = [];
const external = [];
for (const [value, rec] of seen) {
  if (value.startsWith('#')) kinds.anchor += 1;
  else if (/^mailto:/i.test(value)) {
    kinds.mailto += 1;
    if (!/^mailto:[^@\s?]+@[^@\s?]+\.[a-z]{2,}(\?.*)?$/i.test(value)) broken.push({ url: value, why: 'not a well formed mailto', where: [...rec.where][0] });
  } else if (/^https?:\/\//i.test(value) && !value.startsWith(BASE)) {
    kinds.external += 1;
    external.push([value, rec]);
  } else if (value.startsWith('/') || value.startsWith(BASE)) {
    kinds.internal += 1;
    internal.push([value, rec]);
  } else {
    kinds.other += 1;
    broken.push({ url: value, why: 'neither absolute nor an anchor', where: [...rec.where][0] });
  }
}

const EXPECT = [
  [/\.(jpe?g|png|webp|gif|avif)$/i, /^image\//],
  [/\.svg$/i, /^image\/svg/],
  [/\.pdf$/i, /^application\/pdf/],
  [/\.css$/i, /css|javascript/], // the dev server hands styles over as modules
  [/\.m?js$/i, /javascript/],
  [/\/$/, /^text\/html/],
];
async function pool(list, size, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < list.length) {
        const item = list[i];
        i += 1;
        await fn(item);
      }
    }),
  );
}
let bytes = 0;
await pool(internal, 8, async ([value, rec]) => {
  const url = value.startsWith('/') ? `${BASE}${value}` : value;
  try {
    const path = new URL(url).pathname;
    // on a build there is no server: the file itself is looked for in the folder
    const hit = DIST ? distFile(path) : null;
    const res = DIST ? { status: hit ? 200 : 404 } : await fetch(url, { redirect: 'manual' });
    const type = DIST ? hit?.type || '' : res.headers.get('content-type') || '';
    const body = DIST ? (hit ? readFileSync(hit.file) : Buffer.alloc(0)) : await res.arrayBuffer();
    bytes += body.byteLength;
    const want = EXPECT.find(([re]) => re.test(path));
    if (res.status !== 200) broken.push({ url: value, why: `HTTP ${res.status}`, where: [...rec.where][0] });
    else if (!body.byteLength) broken.push({ url: value, why: 'empty file', where: [...rec.where][0] });
    else if (want && !want[1].test(type)) broken.push({ url: value, why: `served as ${type}`, where: [...rec.where][0] });
  } catch (error) {
    broken.push({ url: value, why: String(error.message || error), where: [...rec.where][0] });
  }
});
if (!process.env.NO_EXTERNAL) {
  await pool(external, 6, async ([value]) => {
    const ask = async (method) => {
      const res = await fetch(value, { method, redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (link check; RI3 site)' } });
      return res.status;
    };
    try {
      let status = await ask('HEAD');
      if (status >= 400) status = await ask('GET');
      if (status >= 400) externalNotes.push(`${status} ${value}`);
    } catch (error) {
      externalNotes.push(`unreachable (${error.name}) ${value}`);
    }
  });
}

console.log('\nRuns');
for (const s of summary) console.log(`  ${s.run}: ${s.onPage} href/src on the page, ${s.panels} panels opened, calendar: ${s.ics}, page problems: ${s.pageErrors}`);
console.log(`\nUnique addresses: ${seen.size}  (anchors ${kinds.anchor}, files and pages of the site ${kinds.internal}, mailto ${kinds.mailto}, outside ${kinds.external}, other ${kinds.other})`);
console.log(`Site files fetched: ${internal.length}, ${(bytes / 1048576).toFixed(1)} MB`);
console.log(`Outside links that did not answer 2xx/3xx (${externalNotes.length} of ${external.length}):`);
for (const n of externalNotes) console.log(`  ${n}`);
console.log(`\nBroken: ${broken.length}`);
for (const b of broken) console.log(`  ${b.url}  <- ${b.why}  [${b.where}]`);
process.exit(broken.length ? 1 : 0);
