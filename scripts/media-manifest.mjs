/**
 * RI³ · the media manifest.
 *
 * Writes src/shared/content/media.json: one entry for every picture and every
 * video the site shows, keyed by the address a page uses for it (the public
 * path /media/... for a file, the URL for a video or an embed), with:
 *
 *   kind          image | video | embed
 *   width, height, bytes, format         (null for videos and embeds)
 *   lowRes, lowResWhy                    see LOW_RES below
 *   illustration, illustrationWhy        see isIllustration() below
 *   role          what the file is: photo, portrait, logo, poster, cover, figure, diagram, map, video, stream
 *   title.es/en   the caption or title of the thing that holds the file (never invented;
 *                 titleFallback: true when it had to come from the file name)
 *   caption.es/en a second line from the content (a role, a motto, a link label), or null
 *   date          ISO date from the content (event, publication), or null; dateFrom names the field
 *   context.es/en "Section · Item": where the file is contained
 *   contexts      every place in the content that holds the file (a file can sit in several)
 *   usedIn        [{ page, file }]: the pages that show it and the code that puts it there
 *
 * and at the top a stats block. Run from the repository root:
 *
 *   node scripts/media-manifest.mjs            # writes the manifest and checks it
 *   node scripts/media-manifest.mjs --check    # only checks the manifest on disk against the code
 *
 * No dependency: picture headers are read here, and the pixel statistics used
 * to tell illustrations from photos come from ffmpeg (decoded to a 160 px
 * nearest-neighbour sample). Without ffmpeg the illustration call falls back to
 * the folder, the format and the role, and says so in illustrationWhy.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'src/shared/content/media.json');
const CHECK_ONLY = process.argv.includes('--check');
const L = {
  es: JSON.parse(readFileSync(join(root, 'src/shared/content/es.json'), 'utf8')),
  en: JSON.parse(readFileSync(join(root, 'src/shared/content/en.json'), 'utf8')),
};
const LANGS = ['es', 'en'];

/* ------------------------------------------------------------------------ */
/* Rules, stated once (the report and the manifest repeat them).             */
/* ------------------------------------------------------------------------ */

const LOW_RES_LONG_SIDE = 1200;
const RULES = {
  lowRes:
    `long side under ${LOW_RES_LONG_SIDE} px; or, for a photograph, a JPEG whose quantisation tables put it under ` +
    'quality 60 (estimated against the IJG tables) or that spends under 0.6 bits per pixel: each looks soft when ' +
    'opened full size in the lightbox (flat graphics are left out of the bits-per-pixel test: they compress small by nature)',
  illustration:
    'true for logos (role logo, or the institutions, brand and partner-logo folders), posters, printed covers, ' +
    'diagrams and maps (role from the content field, then from the file name: logo, poster|programa|programme|agenda|' +
    'invitation|banner, diagram|timeline|trajectory|map); portraits are photos unless their 160 px sample has under ' +
    '450 colours; any other picture from a 160 px nearest-neighbour sample: under 2200 distinct colours, the 24 ' +
    'commonest colours covering over 45% of the opaque pixels, over 38% of neighbouring samples identical; a JPEG ' +
    'needs two of the three, a PNG or WebP one. Pictures looked at by eye are listed in REVIEWED in the script and ' +
    'their call wins (illustrationWhy starts with "looked at")',
  title: 'the title, name or caption the content gives the thing that holds the file; the file name only as a last resort (titleFallback: true)',
  date: 'an ISO date the content gives that thing (event dates, publication dates or years, a year in brackets closing a caption); otherwise null',
  context: '"Section · Item": the section is ui.nav of the content, the item is the event, the publication category, the member group, the nucleus or the sub-section that holds the file',
  usedIn:
    'from the table USES in scripts/media-manifest.mjs (which code reads which content field and on which page), ' +
    'checked against the code at every run: a use whose code no longer reads the field is dropped and reported; ' +
    'plus any literal /media/ address or video URL written in the code itself',
};

/* ------------------------------------------------------------------------ */
/* Where each content field shows up in the three versions.                  */
/* ------------------------------------------------------------------------ */

const V1_PAGES = {
  home: '/v1/', biomimesis: '/v1/biomimesis/', red: '/v1/red/', armonia: '/v1/armonia/',
  universidades: '/v1/universidades/', nucleos: '/v1/nucleos/', miembros: '/v1/miembros/',
  publicaciones: '/v1/publicaciones/', glosario: '/v1/glosario/', eventos: '/v1/eventos/',
  evento: '/v1/eventos/mar-cantabrico/', portal: '/v1/portal/', contacto: '/v1/contacto/',
};
function pageOf(file) {
  const m = file.match(/^src\/v1\/pages\/([a-z]+)\.js$/);
  if (m) return V1_PAGES[m[1]] || '/v1/';
  if (file.startsWith('src/v1/') || file.startsWith('v1/')) {
    const h = file.match(/^v1\/(.*)index\.html$/);
    return h ? `/v1/${h[1]}` : '/v1/ (every page)';
  }
  if (file.startsWith('src/v2/') || file.startsWith('v2/')) return '/v2/';
  if (file.startsWith('src/v3/') || file.startsWith('v3/')) return '/v3/';
  if (file === 'index.html' || file.startsWith('src/chooser/')) return '/';
  if (file.startsWith('brand/') || file.startsWith('src/brand-sheet/')) return '/brand/';
  return null;
}

const latestJournal = (c) => c.publications.items.find((i) => i.category === 'revista');
/**
 * [field pattern, code file, regex the file must contain, optional filter(content, occurrence) for code that shows
 * only some items]. The field pattern is the content path with array indices written [].
 */
const USES = [
  // biomimesis
  ['biomimesis.figures[].image', 'src/v1/pages/biomimesis.js', /\.figures\.map/],
  ['biomimesis.figures[].image', 'src/v2/chapters/biomimesis.js', /figures/],
  ['biomimesis.figures[].image', 'src/v3/chapters.js', /figures/],
  ['biomimesis.cases[].image', 'src/v1/pages/biomimesis.js', /k\.image/],
  ['biomimesis.cases[].image', 'src/v2/chapters/biomimesis.js', /k\.image/],
  ['biomimesis.cases[].image', 'src/v3/chapters.js', /k\.image/],
  ['biomimesis.cases[].video', 'src/v1/pages/biomimesis.js', /k\.video/],
  ['biomimesis.cases[].video', 'src/v2/chapters/biomimesis.js', /k\.video/],
  ['biomimesis.cases[].video', 'src/v3/chapters.js', /k\.video/],
  // network
  ['network.origin.image', 'src/v1/pages/red.js', /origin\.image/],
  ['network.origin.image', 'src/v2/chapters/red.js', /origin\.image/],
  ['network.origin.image', 'src/v3/chapters.js', /origin\.image/],
  ['network.whatWeDo.image', 'src/v1/pages/red.js', /whatWeDo\.image/],
  ['network.whatWeDo.areasImage', 'src/v1/pages/red.js', /areasImage/],
  ['network.ceiba.images[]', 'src/v1/pages/red.js', /ceiba\.images/],
  ['network.ceiba.images[]', 'src/v2/chapters/red.js', /ceiba\.images/],
  ['network.ceiba.images[]', 'src/v3/chapters.js', /ceiba\.images/],
  ['network.map.image', 'src/v1/pages/red.js', /map\.image/],
  ['network.map.image', 'src/v2/chapters/red.js', /map\.image/],
  ['network.map.image', 'src/v3/chapters.js', /map\.image/],
  ['network.founders[].image', 'src/v1/pages/red.js', /portrait\(f\)/],
  ['network.founders[].image', 'src/v2/chapters/red.js', /img\(f\.image/],
  ['network.founders[].image', 'src/v2/panels.js', /founders/],
  ['network.founders[].image', 'src/v3/chapters.js', /founders/],
  ['network.founders[].image', 'src/v3/panels.js', /founders/],
  // universities
  ['universities.regions[].countries[].institutions[].logo', 'src/v1/pages/universidades.js', /inst\.logo/],
  ['universities.regions[].countries[].institutions[].logo', 'src/v3/panels.js', /inst\.logo/],
  // nuclei
  ['nuclei[].image', 'src/v1/pages/nucleos.js', /n\.image/],
  ['nuclei[].image', 'src/v2/panels.js', /n\.image/],
  ['nuclei[].image', 'src/v3/panels.js', /n\.image/],
  ['nuclei[].images[]', 'src/v1/pages/nucleos.js', /n\.images/],
  ['nuclei[].images[]', 'src/v2/panels.js', /n\.images/],
  ['nuclei[].images[]', 'src/v3/panels.js', /n\.images/],
  ['nuclei[].videos[].url', 'src/v1/pages/nucleos.js', /n\.videos/],
  ['nuclei[].videos[].url', 'src/v2/panels.js', /n\.videos/],
  ['nuclei[].videos[].url', 'src/v3/panels.js', /n\.videos/],
  // members
  ['members.people[].image', 'src/v1/pages/miembros.js', /portrait\(p\)/],
  ['members.people[].image', 'src/v2/chapters/miembros.js', /p\.image/],
  ['members.people[].image', 'src/v2/panels.js', /p\.image/],
  ['members.people[].image', 'src/v3/panels.js', /p\.image/],
  ['members.people[].image', 'src/v3/chapters.js', /m\.people\[i\]/, (c, o) => [0, 36, 40, 3, 52, 7, 60, 11, 75, 15, 90, 20].includes(o.index)],
  ['members.institutions[].logo', 'src/v1/pages/miembros.js', /i\.logo/],
  ['members.institutions[].logo', 'src/v1/pages/home.js', /c\.members\.institutions/],
  ['members.institutions[].logo', 'src/v2/chapters/miembros.js', /i\.logo/],
  ['members.institutions[].logo', 'src/v3/panels.js', /members\.institutions/],
  ['members.institutions[].logo', 'src/v3/chapters.js', /institutions\s*\.slice\(2, 14\)/, (c, o) => o.index >= 2 && o.index < 14],
  // publications
  ['publications.items[].cover', 'src/v1/pages/publicaciones.js', /item\.cover/],
  ['publications.items[].cover', 'src/v1/pages/home.js', /latest\.cover/, (c, o) => latestJournal(c) === o.item],
  ['publications.items[].cover', 'src/v2/chapters/publicaciones.js', /p\.cover/],
  ['publications.items[].cover', 'src/v2/panels.js', /p\.cover/],
  ['publications.items[].cover', 'src/v3/chapters.js', /it\.cover/],
  ['publications.items[].cover', 'src/v3/panels.js', /it\.cover/],
  // events
  ['events.symposia[].images[]', 'src/v1/pages/eventos.js', /s\.images/],
  ['events.symposia[].images[]', 'src/v2/chapters/eventos.js', /s\.images\[0\]/, (c, o) => o.index === 0],
  ['events.symposia[].images[]', 'src/v2/panels.js', /s\.images/],
  ['events.symposia[].images[]', 'src/v3/panels.js', /sy\.images/],
  ['events.symposia[].links[].url', 'src/v1/pages/eventos.js', /links/],
  ['events.symposia[].links[].url', 'src/v2/panels.js', /\.links/],
  ['events.symposia[].links[].url', 'src/v3/panels.js', /\.links/],
  ['events.courses[].image', 'src/v1/pages/eventos.js', /e\.courses/],
  ['events.courses[].image', 'src/v2/chapters/eventos.js', /e\.image/],
  ['events.courses[].image', 'src/v3/panels.js', /k\.image/],
  ['events.courses[].links[].url', 'src/v1/pages/eventos.js', /e\.courses/],
  ['events.courses[].links[].url', 'src/v2/chapters/eventos.js', /\.links/],
  ['events.courses[].links[].url', 'src/v3/panels.js', /\.links/],
  ['events.activities[].image', 'src/v1/pages/eventos.js', /a\.image/],
  ['events.activities[].image', 'src/v2/chapters/eventos.js', /e\.image/],
  ['events.activities[].image', 'src/v3/panels.js', /k\.image/],
  ['events.activities[].links[].url', 'src/v1/pages/eventos.js', /e\.activities/],
  ['events.activities[].links[].url', 'src/v2/chapters/eventos.js', /\.links/],
  ['events.activities[].links[].url', 'src/v3/panels.js', /\.links/],
  ['events.featured[].organisers[].logo', 'src/v1/pages/evento.js', /e\.organisers/],
  ['events.featured[].organisers[].logo', 'src/v2/panels.js', /organisers/],
  ['events.featured[].organisers[].logo', 'src/v3/panels.js', /organisers/],
  ['events.featured[].collaborators[].logo', 'src/v1/pages/evento.js', /e\.collaborators/],
  ['events.featured[].collaborators[].logo', 'src/v2/panels.js', /collaborators/],
  ['events.featured[].collaborators[].logo', 'src/v3/panels.js', /collaborators/],
  ['events.featured[].supporters[].logo', 'src/v1/pages/evento.js', /e\.supporters/],
  ['events.featured[].supporters[].logo', 'src/v2/panels.js', /supporters/],
  ['events.featured[].supporters[].logo', 'src/v3/panels.js', /supporters/],
  ['events.featured[].poster', 'src/v1/pages/evento.js', /e\.poster/],
  ['events.featured[].poster', 'src/v2/panels.js', /e\.poster/],
  ['events.featured[].poster', 'src/v3/panels.js', /f\.poster/],
  ['events.featured[].cover', 'src/v1/pages/evento.js', /e\.cover/],
  ['events.featured[].cover', 'src/v1/pages/eventos.js', /event\.cover/],
  ['events.featured[].cover', 'src/v1/pages/home.js', /event\.cover/],
  ['events.featured[].cover', 'src/v2/chapters/eventos.js', /f\.cover/],
  ['events.featured[].cover', 'src/v2/panels.js', /e\.cover/],
  ['events.featured[].stream[].url', 'src/v1/pages/evento.js', /e\.stream/],
  ['events.featured[].stream[].url', 'src/v2/panels.js', /\.stream/],
  ['events.featured[].stream[].url', 'src/v3/panels.js', /f\.stream/],
  // harmony and the footer
  ['harmony.highlight.video', 'src/v1/pages/armonia.js', /highlight\.video/],
  ['harmony.highlight.video', 'src/v2/chapters/red.js', /highlight\.video/],
  ['harmony.highlight.video', 'src/v3/chapters.js', /highlight\.video/],
  ['meta.social[].url', 'src/v1/shell-html.js', /meta\.social/],
  ['meta.social[].url', 'src/v1/pages/contacto.js', /meta\.social/],
  ['meta.social[].url', 'src/v2/main.js', /social/],
  ['meta.social[].url', 'src/v3/chapters.js', /social/],
];

/* ------------------------------------------------------------------------ */
/* Files of the versions                                                    */
/* ------------------------------------------------------------------------ */

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    if (name.name === 'node_modules' || name.name.startsWith('.')) continue;
    const p = join(dir, name.name);
    if (name.isDirectory()) walkFiles(p, out);
    else if (/\.(js|mjs|css|html|json|py)$/.test(name.name)) out.push(p);
  }
  return out;
}
const SITE_DIRS = ['src/v1', 'src/v2', 'src/v3', 'v1', 'v2', 'v3', 'src/chooser', 'src/brand-sheet', 'brand'];
// tools and dev checks read content too, but nothing in them reaches a reader
const isTool = (rel) => /\/(tools|dev)\//.test(rel);
const siteFiles = [
  ...SITE_DIRS.flatMap((d) => walkFiles(join(root, d))),
  ...(existsSync(join(root, 'index.html')) ? [join(root, 'index.html')] : []),
]
  .map((p) => relative(root, p))
  .filter((rel) => !isTool(rel));
const fileText = new Map(siteFiles.map((rel) => [rel, readFileSync(join(root, rel), 'utf8')]));

/* ------------------------------------------------------------------------ */
/* The content: every place that holds a /media/ file or a video URL         */
/* ------------------------------------------------------------------------ */

const VIDEO_RE = /youtube\.com\/watch|youtu\.be\/|youtube(-nocookie)?\.com\/embed|vimeo\.com|kaltura\.com|\.m3u8\b|\.(mp4|webm|mov|m4v)(\?|$)/i;
const at = (obj, path) => path.reduce((o, k) => (o == null ? o : o[k]), obj);
const patternOf = (path) => path.map((k) => (typeof k === 'number' ? '[]' : `.${k}`)).join('').replace(/^\./, '').replace(/\.\[\]/g, '[]');

const occurrences = [];
(function walk(v, path) {
  if (typeof v === 'string') {
    if (v.startsWith('/media/') || VIDEO_RE.test(v)) occurrences.push({ path, value: v, pattern: patternOf(path) });
    return;
  }
  if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...path, i]));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], [...path, k]);
})(L.es, []);

for (const o of occurrences) {
  const enValue = at(L.en, o.path);
  if (enValue !== o.value) o.mismatch = enValue;
}

/* ------------------------------------------------------------------------ */
/* What holds each occurrence: title, caption, date, context, role          */
/* ------------------------------------------------------------------------ */

const both = (f) => Object.fromEntries(LANGS.map((l) => [l, f(L[l], l)]));
const sec = (key) => (c) => c.ui.nav[key];
const ctx = (section, item) => both((c, l) => {
  const s = section(c, l);
  const i = item ? item(c, l) : null;
  return i && i !== s ? `${s} · ${i}` : s;
});
const join2 = (...parts) => parts.filter((p) => p != null && p !== '').join(' · ') || null;
const yearOfCaption = (text) => {
  const m = typeof text === 'string' && text.match(/\((\d{4})\)\.?\s*$/);
  return m ? m[1] : null;
};

function describe(o) {
  const p = o.path;
  const g = (c) => at(c, p.slice(0, -1)); // the object holding the field
  const item = (n) => (c) => at(c, p.slice(0, n)); // the object at depth n
  const pat = o.pattern;
  const d = { role: 'photo', caption: null, date: null, dateFrom: null };

  switch (true) {
    case /^meta\.(logo|logoOnWhite|symbol)$/.test(pat):
      return { ...d, role: 'logo', title: both((c) => c.meta.altName), context: both((c) => c.meta.name) };
    case pat === 'meta.social[].url':
      return {
        ...d, role: 'video', title: both((c) => g(c).label),
        context: both((c) => `${c.meta.shortName} · ${c.ui.contact}`),
      };
    case pat === 'hero.image':
      return { ...d, title: both((c) => c.hero.title), context: both((c) => c.hero.kicker) };
    case pat === 'biomimesis.figures[].image':
      return { ...d, role: 'figure', title: both((c) => g(c).caption), context: ctx(sec('biomimesis'), (c) => c.biomimesis.title) };
    case pat === 'biomimesis.cases[].image':
    case pat === 'biomimesis.cases[].video':
      return {
        ...d, role: pat.endsWith('video') ? 'video' : 'photo', title: both((c) => g(c).title),
        context: ctx(sec('biomimesis'), (c) => c.biomimesis.casesTitle),
      };
    case pat === 'network.origin.image':
      return { ...d, title: both((c) => c.network.origin.title), context: ctx(sec('network'), (c) => c.network.origin.title) };
    case pat === 'network.whatWeDo.image':
      return { ...d, title: both((c) => c.network.whatWeDo.title), context: ctx(sec('network'), (c) => c.network.whatWeDo.title) };
    case pat === 'network.whatWeDo.areasImage':
      return {
        ...d, role: 'diagram', title: both((c) => c.network.whatWeDo.areasTitle),
        context: ctx(sec('network'), (c) => c.network.whatWeDo.title),
      };
    case pat === 'network.ceiba.images[]':
      return {
        ...d, title: both((c) => `${c.network.ceiba.title}: ${c.network.ceiba.name}`),
        caption: both((c) => join2(c.network.ceiba.place?.institution, c.network.ceiba.place?.city, c.network.ceiba.place?.country)),
        context: ctx(sec('network'), (c) => c.network.ceiba.title),
      };
    case pat === 'network.map.image': {
      const y = yearOfCaption(L.es.network.map.caption);
      return {
        ...d, role: 'map', title: both((c) => c.network.map.caption), date: y, dateFrom: y ? 'network.map.caption' : null,
        context: ctx(sec('network'), null),
      };
    }
    case pat === 'network.founders[].image':
      return {
        ...d, role: 'portrait', title: both((c) => g(c).name),
        caption: both((c) => join2(g(c).role || g(c).focus, g(c).institution, g(c).country)),
        context: ctx(sec('network'), (c) => c.ui.founders),
      };
    case pat === 'universities.regions[].countries[].institutions[].logo':
      return {
        ...d, role: 'logo', title: both((c) => g(c).name),
        caption: both((c) => join2(g(c).city, item(4)(c).name)),
        context: ctx(sec('universities'), (c) => item(4)(c).name),
      };
    case pat === 'nuclei[].image':
    case pat === 'nuclei[].images[]':
      return { ...d, title: both((c) => item(2)(c).name), context: ctx(sec('nuclei'), (c) => item(2)(c).shortName) };
    case pat === 'nuclei[].videos[].url':
      return { ...d, role: 'video', title: both((c) => g(c).title), context: ctx(sec('nuclei'), (c) => item(2)(c).name) };
    case pat === 'members.people[].image':
      return {
        ...d, role: 'portrait', title: both((c) => g(c).name),
        caption: both((c) => join2(g(c).role || g(c).focus, g(c).institution, g(c).country)),
        context: ctx(sec('members'), (c) => c.members.groups.find((x) => x.id === g(c).group)?.name),
      };
    case pat === 'members.institutions[].logo':
      return {
        ...d, role: 'logo', title: both((c) => g(c).name),
        caption: both((c) => join2(c.members.institutionTypes[g(c).type], g(c).city, g(c).country)),
        context: ctx(sec('members'), (c) => c.ui.institutions),
      };
    case pat === 'publications.items[].cover': {
      const it = g(L.es);
      const date = it.date || (it.year != null ? String(it.year) : null);
      return {
        ...d, role: 'cover', title: both((c) => g(c).title),
        caption: both((c) => join2(g(c).subtitle, g(c).number != null ? `Nº ${g(c).number}` : null, g(c).dateLabel)),
        date, dateFrom: it.date ? 'publications.items[].date' : date ? 'publications.items[].year' : null,
        context: ctx(sec('publications'), (c) => c.publications.categories.find((x) => x.id === g(c).category)?.name),
      };
    }
    case pat === 'events.symposia[].images[]':
    case pat === 'events.symposia[].links[].url': {
      const s = item(3)(L.es);
      const isLink = pat.endsWith('url');
      // "Vídeo del día 2" of a symposium held over several days: that day, counted from dateStart, when it falls inside
      let date = s.dateStart || (s.year != null ? String(s.year) : null);
      let dateFrom = s.dateStart ? 'events.symposia[].dateStart' : 'events.symposia[].year';
      const day = isLink ? Number(g(L.es).label.match(/\bd[ií]a (\d+)\b/i)?.[1]) : NaN;
      if (day > 1 && s.dateStart && s.dateEnd) {
        const t = new Date(`${s.dateStart}T12:00:00Z`);
        t.setUTCDate(t.getUTCDate() + day - 1);
        const iso = t.toISOString().slice(0, 10);
        if (iso <= s.dateEnd) { date = iso; dateFrom = `events.symposia[].dateStart + day ${day} of the link label`; }
      }
      return {
        ...d, role: isLink ? 'video' : 'photo',
        title: both((c) => (isLink ? `${item(3)(c).name} · ${g(c).label}` : item(3)(c).name)),
        caption: both((c) => join2(item(3)(c).title, item(3)(c).dates)),
        date, dateFrom,
        context: ctx(sec('events'), (c) => `${item(3)(c).name}, ${item(3)(c).city} ${item(3)(c).year}`),
      };
    }
    case /^events\.(courses|activities)\[\]\.(image|links\[\]\.url)$/.test(pat): {
      const ev = item(3)(L.es);
      const isLink = pat.endsWith('url');
      const out = {
        ...d, role: isLink && VIDEO_RE.test(o.value) ? 'video' : 'poster',
        title: both((c) => item(3)(c).title),
        caption: both((c) => (isLink ? g(c).label : join2(item(3)(c).subtitle, item(3)(c).dates))),
        date: ev.date || null, dateFrom: ev.date ? `events.${p[1]}[].date` : null,
        context: ctx(sec('events'), (c) => item(3)(c).title),
      };
      if (ev.dateDoubt) out.dateDoubt = true;
      return out;
    }
    case /^events\.featured\[\]\.(organisers|collaborators|supporters)\[\]\.logo$/.test(pat): {
      const label = { organisers: 'organisers', collaborators: 'collaborators', supporters: 'supporters' }[p[3]];
      return {
        ...d, role: 'logo', title: both((c) => g(c).name), caption: both((c) => c.ui[label]),
        date: L.es.events.featured[p[2]].date, dateFrom: 'events.featured[].date',
        context: ctx(sec('events'), (c) => item(3)(c).title),
      };
    }
    case pat === 'events.featured[].headerLogos[]':
      return {
        ...d, role: 'logo', title: null, // named below from the other lists, else from the file name
        date: L.es.events.featured[p[2]].date, dateFrom: 'events.featured[].date',
        context: ctx(sec('events'), (c) => item(3)(c).title),
      };
    case pat === 'events.featured[].poster':
    case pat === 'events.featured[].cover':
      return {
        ...d, role: pat.endsWith('poster') ? 'poster' : 'cover', title: both((c) => g(c).title),
        caption: both((c) => join2(g(c).subtitle, g(c).dateLabel)),
        date: L.es.events.featured[p[2]].date, dateFrom: 'events.featured[].date',
        context: ctx(sec('events'), (c) => g(c).title),
      };
    case pat === 'events.featured[].stream[].url':
      return {
        ...d, role: 'stream', title: both((c) => `${c.ui.watchLive}: ${g(c).label}`), caption: both((c) => item(3)(c).title),
        date: L.es.events.featured[p[2]].date, dateFrom: 'events.featured[].date',
        context: ctx(sec('events'), (c) => item(3)(c).title),
      };
    case pat === 'harmony.highlight.video':
      return {
        ...d, role: 'video', title: both((c) => c.harmony.highlight.title),
        date: L.es.harmony.highlight.date, dateFrom: 'harmony.highlight.date',
        context: ctx(sec('harmony'), (c) => c.harmony.highlight.title),
      };
    default:
      return { ...d, title: null, context: both(() => pat), unknownField: true };
  }
}

/** The priority of a place when a file sits in several: named and dated places first. */
const PRIORITY = [
  /^events\.featured\[\]\.(poster|cover)$/, /^events\.featured\[\]\.(organisers|collaborators|supporters)/,
  /^publications\./, /^harmony\./, /^events\./, /^biomimesis\./, /^nuclei\./, /^network\.(origin|whatWeDo|map|ceiba)/,
  /^network\.founders/, /^members\.people/, /^members\.institutions/, /^universities\./, /^harmony\./,
  /^hero\./, /^meta\./, /^events\.featured\[\]\.headerLogos/,
];
const rank = (pat) => {
  const i = PRIORITY.findIndex((re) => re.test(pat));
  // headerLogos only names a file when nothing else does
  if (/headerLogos/.test(pat)) return 999;
  return i < 0 ? 500 : i;
};

/* ------------------------------------------------------------------------ */
/* Picture headers                                                           */
/* ------------------------------------------------------------------------ */

// IJG standard luminance table, in zigzag order as DQT stores it
const STD_LUMA_ZZ = [
  16, 11, 12, 14, 12, 10, 16, 14, 13, 14, 18, 17, 16, 19, 24, 40, 26, 24, 22, 22, 24, 49, 35, 37, 29, 40, 58, 51, 61, 60,
  57, 51, 56, 55, 64, 72, 92, 78, 64, 68, 87, 69, 55, 56, 80, 109, 81, 87, 95, 98, 103, 104, 103, 62, 77, 113, 121, 112,
  100, 120, 92, 101, 103, 99,
];

function readHeader(buf, ext) {
  const out = { width: null, height: null, format: null, alpha: false, quality: null, progressive: false };
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') {
    out.format = 'png';
    out.width = buf.readUInt32BE(16);
    out.height = buf.readUInt32BE(20);
    const colorType = buf[25];
    out.alpha = colorType === 4 || colorType === 6 || buf.includes(Buffer.from('tRNS'));
    out.palette = colorType === 3;
    return out;
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    out.format = 'jpeg';
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) { i += 1; continue; }
      const marker = buf[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      if (marker === 0xff) { i += 1; continue; }
      const len = buf.readUInt16BE(i + 2);
      if (marker === 0xdb && out.quality == null) {
        // first luminance table (id 0)
        let j = i + 4;
        while (j < i + 2 + len) {
          const pq = buf[j] >> 4; const tq = buf[j] & 15;
          const n = pq ? 128 : 64;
          if (tq === 0) {
            let sum = 0;
            for (let k = 0; k < 64; k += 1) {
              const q = pq ? buf.readUInt16BE(j + 1 + 2 * k) : buf[j + 1 + k];
              sum += (q * 100) / STD_LUMA_ZZ[k];
            }
            const scale = sum / 64;
            const q = scale <= 100 ? (200 - scale) / 2 : 5000 / scale;
            out.quality = Math.max(1, Math.min(100, Math.round(q)));
          }
          j += 1 + n;
        }
      }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        out.height = buf.readUInt16BE(i + 5);
        out.width = buf.readUInt16BE(i + 7);
        out.progressive = marker === 0xc2;
        break;
      }
      i += 2 + len;
    }
    return out;
  }
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    out.format = 'webp';
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      out.alpha = Boolean(buf[20] & 0x10);
      out.width = 1 + buf.readUIntLE(24, 3);
      out.height = 1 + buf.readUIntLE(27, 3);
      out.lossless = buf.includes(Buffer.from('VP8L'));
    } else if (chunk === 'VP8 ') {
      out.width = buf.readUInt16LE(26) & 0x3fff;
      out.height = buf.readUInt16LE(28) & 0x3fff;
    } else if (chunk === 'VP8L') {
      const b = buf.readUInt32LE(21);
      out.width = 1 + (b & 0x3fff);
      out.height = 1 + ((b >> 14) & 0x3fff);
      out.alpha = Boolean((b >> 28) & 1);
      out.lossless = true;
    }
    return out;
  }
  out.format = ext.replace('.', '') || null;
  return out;
}

/* ------------------------------------------------------------------------ */
/* Pixel statistics (ffmpeg), for illustrations                              */
/* ------------------------------------------------------------------------ */

const HAS_FFMPEG = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
const SAMPLE = 160;

function pixelStats(file, w, h) {
  if (!HAS_FFMPEG || !w || !h) return null;
  const s = SAMPLE / Math.max(w, h);
  const sw = Math.max(2, Math.round(w * Math.min(1, s)));
  const sh = Math.max(2, Math.round(h * Math.min(1, s)));
  let raw;
  try {
    raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-vf', `scale=${sw}:${sh}:flags=neighbor`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], {
      maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
  if (raw.length < sw * sh * 4) return null;
  const counts = new Map();
  let opaque = 0; let transparent = 0; let satSum = 0;
  const px = (x, y) => (y * sw + x) * 4;
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const i = px(x, y);
      if (raw[i + 3] < 200) { transparent += 1; continue; }
      opaque += 1;
      const r = raw[i]; const g = raw[i + 1]; const b = raw[i + 2];
      const key = (r << 16) | (g << 8) | b;
      counts.set(key, (counts.get(key) || 0) + 1);
      const mx = Math.max(r, g, b); const mn = Math.min(r, g, b);
      satSum += mx ? (mx - mn) / mx : 0;
    }
  }
  let same = 0; let pairs = 0; let edges = 0;
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw - 1; x += 1) {
      const a = px(x, y); const b = px(x + 1, y);
      if (raw[a + 3] < 200 || raw[b + 3] < 200) continue;
      pairs += 1;
      const dmax = Math.max(Math.abs(raw[a] - raw[b]), Math.abs(raw[a + 1] - raw[b + 1]), Math.abs(raw[a + 2] - raw[b + 2]));
      if (dmax <= 3) same += 1;
      if (dmax > 80) edges += 1;
    }
  }
  // the background: the commonest colour, give or take a little; a studio photo on white is still a photo
  const coarse = new Map();
  for (const [key, n] of counts) {
    const q = ((key >> 20) << 8) | (((key >> 12) & 15) << 4) | ((key >> 4) & 15);
    coarse.set(q, (coarse.get(q) || 0) + n);
  }
  const bgQ = [...coarse].sort((a, b) => b[1] - a[1])[0]?.[0];
  const isBg = (i) => (((raw[i] >> 4) << 8) | ((raw[i + 1] >> 4) << 4) | (raw[i + 2] >> 4)) === bgQ;
  let fgSame = 0; let fgPairs = 0; let bgCount = 0;
  const fgCounts = new Map();
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const a = px(x, y);
      if (raw[a + 3] < 200) continue;
      if (isBg(a)) { bgCount += 1; continue; }
      const key = (raw[a] << 16) | (raw[a + 1] << 8) | raw[a + 2];
      fgCounts.set(key, (fgCounts.get(key) || 0) + 1);
      if (x === sw - 1) continue;
      const b = px(x + 1, y);
      if (raw[b + 3] < 200 || isBg(b)) continue;
      fgPairs += 1;
      const dmax = Math.max(Math.abs(raw[a] - raw[b]), Math.abs(raw[a + 1] - raw[b + 1]), Math.abs(raw[a + 2] - raw[b + 2]));
      if (dmax <= 3) fgSame += 1;
    }
  }
  const fgN = opaque - bgCount;
  const fgTop24 = [...fgCounts.values()].sort((a, b) => b - a).slice(0, 24).reduce((a, b) => a + b, 0);
  const sorted = [...counts.values()].sort((a, b) => b - a);
  const top24 = sorted.slice(0, 24).reduce((a, b) => a + b, 0);
  return {
    sample: `${sw}x${sh}`,
    colors: counts.size,
    top24: opaque ? +(top24 / opaque).toFixed(3) : 0,
    flat: pairs ? +(same / pairs).toFixed(3) : 0,
    edges: pairs ? +(edges / pairs).toFixed(3) : 0,
    saturation: opaque ? +(satSum / opaque).toFixed(3) : 0,
    transparent: +(transparent / (sw * sh)).toFixed(3),
    background: opaque ? +(bgCount / opaque).toFixed(3) : 0,
    fgFlat: fgPairs > 50 ? +(fgSame / fgPairs).toFixed(3) : null,
    fgTop24: fgN > 50 ? +(fgTop24 / fgN).toFixed(3) : null,
    fgColorShare: fgN > 50 ? +(fgCounts.size / fgN).toFixed(3) : null,
  };
}

/** A file name says more than the field when the field is a plain list of pictures. */
function refineRole(role, key) {
  const name = key.split('/').pop();
  if (!['photo', 'figure'].includes(role)) return role;
  if (/logo/.test(name)) return 'logo';
  if (/poster|programa|programme|agenda|invitation|banner|cartel|flyer/.test(name)) return 'poster';
  if (/diagram|timeline|trajectory|map/.test(name)) return 'diagram';
  return role;
}

/**
 * Pictures looked at by eye while the rule was set (December 2026): where the
 * cheap signals were uncertain or wrong. Each says what the picture is.
 */
const REVIEWED = {
  '/media/biomimesis/gecko.jpg': ['photo', false, 'a studio photograph on white (the white ground fools the colour count)'],
  '/media/biomimesis/shark.jpg': ['photo', false, 'a photograph with a product inset'],
  '/media/biomimesis/woodpecker.jpg': ['photo', false, 'a photograph with a caption band'],
  '/media/biomimesis/spiral.jpg': ['diagram', true, 'a drawn spiral with coloured points'],
  '/media/biomimesis/mutualism.jpg': ['photo', false, 'a photograph of two people'],
  '/media/network/ceiba-2.jpg': ['poster', true, 'the poster of an architecture workshop'],
  '/media/network/what-we-do.jpg': ['photo', false, 'a 360° panorama of the 2019 symposium hall'],
  '/media/nuclei/emprendimiento.jpg': ['poster', true, 'a collage with type ("Biomimesis, la naturaleza te ayuda a innovar")'],
  '/media/nuclei/arte-3d.jpg': ['figure', true, 'a line render of a 3D form on white'],
  '/media/nuclei/diseno.jpg': ['photo', false, 'a photograph of a gecko with two small insets'],
  '/media/harmony/hernando-bernal-onu.jpg': ['photo', false, 'a still from the UN broadcast'],
  '/media/events/curso-verano-ods-2022.jpg': ['poster', true, 'a promotional banner: the SDG icons over a forest photograph'],
  '/media/events/dia-emprendimiento-2022.jpg': ['poster', true, 'an event poster with type and partner logos'],
  '/media/events/dia-emprendimiento-2022-2.jpg': ['poster', true, 'a text card with partner logos'],
  '/media/symposia/cobija-2019-speakers.jpg': ['poster', true, 'the poster of the 25 speakers'],
  '/media/symposia/cobija-2019-bridge.jpg': ['photo', false, 'a photograph of the bridge at Cobija'],
};

function isIllustration(entry, folder, stats) {
  const role = entry.role;
  const seen = REVIEWED[entry.key];
  if (seen) return [seen[1], `looked at: ${seen[2]}`];
  if (role === 'logo' || ['institutions', 'brand'].includes(folder) || /\/events\/cantabrico\//.test(entry.key)) {
    return [true, 'a logo'];
  }
  if (['poster', 'cover', 'diagram', 'map'].includes(role)) return [true, `a ${role}: type, drawing or layout over any picture`];
  if (!stats) {
    if (role === 'diagram' || role === 'map') return [true, `role ${role} (no pixel statistics: ffmpeg missing)`];
    if (role === 'poster') return [true, 'a poster (no pixel statistics: ffmpeg missing)'];
    return [entry.format === 'png', `${entry.format} (no pixel statistics: ffmpeg missing)`];
  }
  const signals = [];
  if (stats.colors < 2200) signals.push(`${stats.colors} colours`);
  if (stats.top24 > 0.45) signals.push(`24 colours cover ${Math.round(stats.top24 * 100)}%`);
  if (stats.flat > 0.38) signals.push(`${Math.round(stats.flat * 100)}% flat neighbours`);
  const sig = signals.join(', ') || `${stats.colors} colours, ${Math.round(stats.flat * 100)}% flat: photographic`;
  if (role === 'portrait') return stats.colors < 450 ? [true, `portrait, nearly flat (${sig})`] : [false, `a portrait photo (${sig})`];
  const need = entry.format === 'jpeg' ? 2 : 1;
  return [signals.length >= need, sig];
}

/* ------------------------------------------------------------------------ */
/* Video addresses                                                           */
/* ------------------------------------------------------------------------ */

function videoInfo(url) {
  let m = url.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube(?:-nocookie)?\.com\/embed\/)([\w-]{11})/);
  if (m) {
    return { kind: 'video', provider: 'youtube', id: m[1], embedUrl: `https://www.youtube-nocookie.com/embed/${m[1]}`, thumbnail: `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` };
  }
  m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return { kind: 'video', provider: 'vimeo', id: m[1], embedUrl: `https://player.vimeo.com/video/${m[1]}`, thumbnail: null };
  if (/kaltura\.com/.test(url)) {
    const id = url.match(/entry_id=([\w-]+)/)?.[1] || null;
    return { kind: 'embed', provider: 'kaltura', id, embedUrl: url, thumbnail: null };
  }
  if (/\.m3u8\b/.test(url)) {
    const src = url.match(/src=(https?:\/\/[^&]+\.m3u8)/)?.[1] || url;
    return { kind: 'embed', provider: 'hls', id: null, embedUrl: url, stream: src, live: true, thumbnail: null };
  }
  if (/^\/media\/.*\.(mp4|webm|mov|m4v)$/i.test(url) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
    return { kind: 'video', provider: 'file', id: null, embedUrl: url, thumbnail: null };
  }
  return null;
}

/* ------------------------------------------------------------------------ */
/* Build                                                                     */
/* ------------------------------------------------------------------------ */

const report = { droppedUses: [], unknownFields: [], missingFiles: [], enMismatch: [], codeRefs: [], fallbackTitles: [] };

// check each use against the code
const liveUses = USES.filter(([pattern, file, re]) => {
  const text = fileText.get(file);
  const ok = text != null && re.test(text);
  if (!ok) report.droppedUses.push(`${pattern} → ${file} (${text == null ? 'file missing' : `no longer matches ${re}`})`);
  return ok;
});

function usesFor(o) {
  const out = [];
  for (const [pattern, file, , only] of liveUses) {
    if (pattern !== o.pattern) continue;
    if (only) {
      const occ = { index: o.path.filter((k) => typeof k === 'number').at(-1), item: at(L.es, o.path.slice(0, -1)) };
      if (!only(L.es, occ)) continue;
    }
    out.push({ page: pageOf(file), file });
  }
  return out;
}

const entries = new Map();
for (const o of occurrences) {
  const key = o.value;
  const desc = describe(o);
  if (desc.unknownField) report.unknownFields.push(o.pattern);
  if (o.mismatch !== undefined) report.enMismatch.push(`${o.pattern}: es ${o.value} / en ${o.mismatch}`);
  const place = { field: o.pattern, path: o.path.join('.'), ...desc, usedIn: usesFor(o) };
  if (!entries.has(key)) entries.set(key, { key, places: [] });
  entries.get(key).places.push(place);
}

// literal addresses written in the code itself
const LITERAL_MEDIA = /["'`(\s]((?:\/media\/)[\w./%-]+\.(?:jpe?g|png|webp|gif|svg|avif|mp4|webm|mov))/gi;
const LITERAL_VIDEO = /https?:\/\/[^\s"'`<>)]*(?:youtube\.com\/watch\?v=[\w-]{11}|youtu\.be\/[\w-]{11}|youtube(?:-nocookie)?\.com\/embed\/[\w-]{11}|vimeo\.com\/\d+|kaltura\.com\/[^\s"'`<>)]+)/gi;
for (const [file, text] of fileText) {
  // the prerendered pages of v1 hold the content's own addresses; count them only when they are not already in it
  for (const re of [LITERAL_MEDIA, LITERAL_VIDEO]) {
    for (const m of text.matchAll(re)) {
      const url = (m[1] || m[0]).replace(/&amp;/g, '&');
      report.codeRefs.push(`${file}: ${url}`);
      if (!entries.has(url)) entries.set(url, { key: url, places: [] });
      const e = entries.get(url);
      e.code = e.code || [];
      if (!e.code.some((u) => u.file === file)) e.code.push({ page: pageOf(file), file });
    }
  }
}

const manifest = {};
const sameFile = {};
for (const [key, e] of [...entries].sort((a, b) => a[0].localeCompare(b[0]))) {
  const places = [...e.places].sort((a, b) => rank(a.field) - rank(b.field));
  const named = places.find((p) => p.title) || places[0];
  const primary = named || {};
  const dated = places.find((p) => p.date) || null;
  const usedIn = [];
  for (const u of [...places.flatMap((p) => p.usedIn), ...(e.code || [])]) {
    if (!usedIn.some((x) => x.file === u.file && x.page === u.page)) usedIn.push(u);
  }
  usedIn.sort((a, b) => (a.page || '').localeCompare(b.page || '') || a.file.localeCompare(b.file));

  const isMedia = key.startsWith('/media/');
  const video = videoInfo(key);
  const entry = { kind: null };
  let title = primary.title || null;
  let titleFallback = false;
  if (!title) {
    const base = key.split('/').pop().replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
    title = { es: base, en: base };
    titleFallback = true;
    report.fallbackTitles.push(key);
  }

  if (isMedia && !video) {
    const file = join(root, 'public', decodeURI(key));
    const folder = key.split('/')[2];
    if (!existsSync(file)) {
      report.missingFiles.push(key);
      Object.assign(entry, { kind: 'image', missing: true, width: null, height: null, bytes: null, format: extname(key).slice(1) });
    } else {
      const buf = readFileSync(file);
      const hd = readHeader(buf, extname(key).toLowerCase());
      const bytes = statSync(file).size;
      const long = Math.max(hd.width || 0, hd.height || 0);
      const bpp = hd.width && hd.height ? +((bytes * 8) / (hd.width * hd.height)).toFixed(2) : null;
      Object.assign(entry, {
        kind: 'image', format: hd.format, width: hd.width, height: hd.height, bytes,
        bitsPerPixel: bpp, jpegQuality: hd.quality, alpha: hd.alpha, lowRes: null, lowResWhy: null,
      });
      entry.role = REVIEWED[key]?.[0] || refineRole(primary.role || 'photo', key);
      const stats = pixelStats(file, hd.width, hd.height);
      const [ill, illWhy] = isIllustration({ ...entry, key }, folder, stats);
      entry.illustration = ill;
      entry.illustrationWhy = illWhy;
      const why = [];
      if (long < LOW_RES_LONG_SIDE) why.push(`long side ${long} px`);
      if (!ill && hd.format === 'jpeg' && hd.quality != null && hd.quality < 60) why.push(`JPEG quality ≈${hd.quality}`);
      if (!ill && hd.format === 'jpeg' && bpp != null && bpp < 0.6) why.push(`${bpp} bits per pixel`);
      entry.lowRes = why.length > 0;
      entry.lowResWhy = why.join('; ') || null;
      if (stats) entry.pixels = stats;
      const hash = createHash('md5').update(buf).digest('hex');
      entry.md5 = hash;
      (sameFile[hash] = sameFile[hash] || []).push(key);
    }
  } else {
    Object.assign(entry, video || { kind: 'embed', provider: null, embedUrl: key });
    Object.assign(entry, { url: key, width: null, height: null, bytes: null, format: null, lowRes: false, illustration: false });
    entry.role = primary.role || (entry.kind === 'video' ? 'video' : 'stream');
  }

  entry.title = title;
  if (titleFallback) entry.titleFallback = true;
  entry.caption = primary.caption || null;
  entry.date = dated ? dated.date : null;
  entry.dateFrom = dated ? dated.dateFrom : null;
  if (dated?.dateDoubt) entry.dateDoubt = true;
  entry.context = primary.context || null;
  entry.contexts = places.map((p) => ({ field: p.path, context: p.context }));
  entry.usedIn = usedIn;
  if (!places.length) entry.onlyInCode = true;
  manifest[key] = entry;
}

// byte-identical files under two names
for (const keys of Object.values(sameFile)) {
  if (keys.length < 2) continue;
  for (const k of keys) manifest[k].sameFileAs = keys.filter((x) => x !== k);
  report.duplicateFiles = report.duplicateFiles || [];
  report.duplicateFiles.push(keys.join(' = '));
}
for (const e of Object.values(manifest)) delete e.md5;

/* ------------------------------------------------------------------------ */
/* Stats and the check                                                       */
/* ------------------------------------------------------------------------ */

const all = Object.values(manifest);
const count = (f) => all.filter(f).length;
const byRole = {};
for (const e of all) byRole[e.role] = (byRole[e.role] || 0) + 1;
const lowResByRole = {};
for (const e of all.filter((x) => x.lowRes)) lowResByRole[e.role] = (lowResByRole[e.role] || 0) + 1;
const stats = {
  total: all.length,
  byKind: { image: count((e) => e.kind === 'image'), video: count((e) => e.kind === 'video'), embed: count((e) => e.kind === 'embed') },
  byRole,
  lowRes: count((e) => e.lowRes),
  lowResByRole,
  lowResPhotos: count((e) => e.lowRes && !e.illustration && e.kind === 'image'),
  illustrations: count((e) => e.illustration),
  noDate: count((e) => !e.date),
  fallbackTitle: count((e) => e.titleFallback),
  noDateAndFallbackTitle: count((e) => !e.date && e.titleFallback),
  notShownByAnyVersion: count((e) => !e.usedIn.length),
  bytes: all.reduce((a, e) => a + (e.bytes || 0), 0),
};

/** Every /media/ address and video URL the versions can reach, from the content and the code. */
function referencedAddresses() {
  const refs = new Set(occurrences.map((o) => o.value));
  for (const [, text] of fileText) {
    for (const m of text.matchAll(LITERAL_MEDIA)) refs.add(m[1]);
    for (const m of text.matchAll(LITERAL_VIDEO)) refs.add(m[0].replace(/&amp;/g, '&'));
  }
  return refs;
}

function check(man) {
  const refs = referencedAddresses();
  const missing = [...refs].filter((r) => !man.items[r]);
  const onDisk = readdirRecursive(join(root, 'public/media')).map((p) => `/${relative(join(root, 'public'), p)}`);
  const unlisted = [...new Set(onDisk)].filter((p) => !man.items[p]);
  return { refs: refs.size, missing, unlisted };
}
function readdirRecursive(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, d.name);
    if (d.isDirectory()) readdirRecursive(p, out);
    else out.push(p);
  }
  return out;
}

if (CHECK_ONLY) {
  const man = JSON.parse(readFileSync(OUT, 'utf8'));
  const r = check(man);
  console.log(`${r.refs} addresses referenced, ${r.missing.length} without an entry, ${r.unlisted.length} files under public/media not referenced`);
  for (const m of r.missing) console.log(`  no entry: ${m}`);
  process.exit(r.missing.length ? 1 : 0);
}

const out = {
  about: 'Every picture and video the RI³ site shows, keyed by the address a page uses for it. Written by scripts/media-manifest.mjs: do not edit by hand.',
  rules: RULES,
  stats,
  items: manifest,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);

const r = check(out);
console.log(`wrote ${relative(root, OUT)}: ${stats.total} entries (${stats.byKind.image} images, ${stats.byKind.video} videos, ${stats.byKind.embed} embeds)`);
console.log(`  lowRes ${stats.lowRes} (photos ${stats.lowResPhotos}), illustrations ${stats.illustrations}, no date ${stats.noDate}, fallback titles ${stats.fallbackTitle}, not shown by any version ${stats.notShownByAnyVersion}`);
console.log(`  check: ${r.refs} addresses referenced by the content and the code, ${r.missing.length} without an entry; ${r.unlisted.length} files under public/media referenced by nothing`);
if (!HAS_FFMPEG) console.log('  ffmpeg not found: illustration calls fell back to folder, format and role');
for (const [label, list] of Object.entries(report)) {
  if (label === 'codeRefs') { if (list.length) console.log(`  ${list.length} literal addresses in the code`); continue; }
  if (list.length) console.log(`  ${label}:\n    ${[...new Set(list)].join('\n    ')}`);
}
for (const m of r.missing) console.log(`  no entry: ${m}`);
for (const u of r.unlisted) console.log(`  unreferenced file: ${u}`);
if (r.missing.length || report.unknownFields.length) process.exitCode = 1;
