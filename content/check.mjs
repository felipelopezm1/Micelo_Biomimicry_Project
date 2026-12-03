// Content check for the RI³ site. Run from the repository root: node content/check.mjs
// 1. parses src/shared/content/es.json and en.json   2. compares their key structure
// 3. verifies every /media/... and /docs/... path exists under public/   4. prints counts and sizes
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (lang) => JSON.parse(readFileSync(join(root, 'src/shared/content', `${lang}.json`), 'utf8'));
const es = load('es');
const en = load('en');
let problems = 0;
const fail = (msg) => { problems += 1; console.log('  PROBLEM  ' + msg); };

// --- structure: same keys, same array lengths, same value types everywhere
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
function compare(a, b, path) {
  const ta = typeOf(a); const tb = typeOf(b);
  if (ta !== tb) return fail(`type differs at ${path}: es=${ta} en=${tb}`);
  if (ta === 'array') {
    if (a.length !== b.length) return fail(`array length differs at ${path}: es=${a.length} en=${b.length}`);
    a.forEach((v, i) => compare(v, b[i], `${path}[${i}]`));
  } else if (ta === 'object') {
    const ka = Object.keys(a); const kb = Object.keys(b);
    for (const k of ka) if (!(k in b)) fail(`key missing in en: ${path}.${k}`);
    for (const k of kb) if (!(k in a)) fail(`key missing in es: ${path}.${k}`);
    for (const k of ka) if (k in b) compare(a[k], b[k], `${path}.${k}`);
  } else if (ta === 'string') {
    if (!a.trim() || !b.trim()) fail(`empty string at ${path}`);
  }
}
compare(es, en, '$');

// --- local paths
const paths = new Set();
const walk = (v, lang) => {
  if (typeof v === 'string') { if (/^\/(media|docs)\//.test(v)) paths.add(v); }
  else if (Array.isArray(v)) v.forEach((x) => walk(x, lang));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, lang));
};
walk(es); walk(en);
let missing = 0;
for (const p of [...paths].sort()) {
  const f = join(root, 'public', decodeURIComponent(p));
  if (!existsSync(f) || statSync(f).size === 0) { missing += 1; fail(`missing file: ${p}`); }
}

// --- untranslated strings (same text in both languages) are listed for a human to glance at
function same(a, b, path, out) {
  if (typeof a === 'string') { if (a === b && /[a-záéíóúñ]{4,} [a-záéíóúñ]{4,} [a-záéíóúñ]{3,}/i.test(a) && !/^(\/|https?:)/.test(a)) out.push(path); }
  else if (Array.isArray(a)) a.forEach((v, i) => same(v, b[i], `${path}[${i}]`, out));
  else if (a && typeof a === 'object') for (const k of Object.keys(a)) if (b && k in b) same(a[k], b[k], `${path}.${k}`, out);
}
const identical = []; same(es, en, '$', identical);

// --- sizes
function dirSize(dir) {
  let bytes = 0; let files = 0;
  if (!existsSync(dir)) return { bytes, files };
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { const s = dirSize(p); bytes += s.bytes; files += s.files; } else { bytes += statSync(p).size; files += 1; }
  }
  return { bytes, files };
}
const media = dirSize(join(root, 'public/media'));
const docs = dirSize(join(root, 'public/docs'));
const mb = (b) => (b / 1e6).toFixed(2) + ' MB';
let biggestDoc = 0;
if (existsSync(join(root, 'public/docs'))) for (const f of readdirSync(join(root, 'public/docs'))) biggestDoc = Math.max(biggestDoc, statSync(join(root, 'public/docs', f)).size);
if (docs.bytes > 60e6) fail(`public/docs is over 60 MB: ${mb(docs.bytes)}`);
if (biggestDoc > 15e6) fail(`a document is over 15 MB: ${mb(biggestDoc)}`);

// --- orphans: files under public/media or public/docs that the content does not use
const used = new Set([...paths].map((p) => decodeURIComponent(p)));
const orphans = [];
(function scan(dir, rel) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const r = `${rel}/${e.name}`;
    if (e.isDirectory()) scan(join(dir, e.name), r); else if (!used.has(r)) orphans.push(r);
  }
})(join(root, 'public/media'), '/media');
(function scan(dir, rel) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) { const r = `${rel}/${e.name}`; if (!used.has(r)) orphans.push(r); }
})(join(root, 'public/docs'), '/docs');

const c = es;
const people = c.members.people;
const count = (arr, fn) => arr.filter(fn).length;
const mapCountries = c.universities.regions.flatMap((r) => r.countries);
console.log('RI³ content check');
console.log('  top-level keys      ', Object.keys(c).join(', '));
console.log('  members             ', people.length, `(founders ${count(people, (p) => p.group === 'founder')}, active ${count(people, (p) => p.group === 'active')}, honorary ${count(people, (p) => p.group === 'honorary')})`);
console.log('  with institution    ', count(people, (p) => p.institution), '· with country', count(people, (p) => p.iso2), '· with portrait', count(people, (p) => p.image));
console.log('  founders (network)  ', c.network.founders.length, '· with bio', count(c.network.founders, (p) => p.bio));
console.log('  institutions        ', c.members.institutions.length, '· countries', new Set(c.members.institutions.map((i) => i.iso2).filter(Boolean)).size);
console.log('  map                 ', c.universities.regions.length, 'regions ·', mapCountries.length, 'countries ·', mapCountries.reduce((n, k) => n + k.institutions.length, 0), 'institutions ·', count(mapCountries, (k) => k.pending), 'pending');
console.log('  nuclei              ', c.nuclei.length);
const byCat = {}; for (const i of c.publications.items) byCat[i.category] = (byCat[i.category] || 0) + 1;
console.log('  publications        ', c.publications.items.length, JSON.stringify(byCat), '· with local file', count(c.publications.items, (i) => i.file));
console.log('  glossary terms      ', c.glossary.length);
console.log('  symposia            ', c.events.symposia.length, '· courses', c.events.courses.length, '· activities', c.events.activities.length, '· featured', c.events.featured.length, `(programme items ${c.events.featured[0].programme.length})`);
console.log('  local paths checked ', paths.size, '· missing', missing);
console.log('  public/media        ', media.files, 'files,', mb(media.bytes));
console.log('  public/docs         ', docs.files, 'files,', mb(docs.bytes), '· largest', mb(biggestDoc));
console.log('  files not referenced', orphans.length, orphans.length ? orphans.join(', ') : '');
console.log('  same text in es & en', identical.length, 'strings (proper names and titles are expected here)');
if (process.argv.includes('--verbose')) identical.forEach((p) => console.log('     ', p));
console.log(problems ? `FAILED with ${problems} problem(s)` : 'OK: both files parse, same structure, every local path exists');
process.exit(problems ? 1 : 0);
