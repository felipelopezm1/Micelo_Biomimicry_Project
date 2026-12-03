/**
 * Writes the HTML file of every page of v1 (v1/<page>/index.html).
 *
 * Each file is a complete, readable first paint before any script runs: the
 * header with the navigation, the page's title and lede in Spanish, and the
 * footer, built with the same functions the browser uses afterwards
 * (shell-html.js). The script /src/v1/main.js then renders the whole page in
 * the reader's language.
 *
 * Run from the repository root after changing the header, the footer or the
 * list of pages:   node src/v1/tools/make-pages.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headerHTML, footerHTML } from '../shell-html.js';
import { PAGES } from '../site.js';
import { makeT } from '../strings.js';
import { esc } from '../lib/html.js';
import { early } from '../early.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const c = JSON.parse(readFileSync(join(root, 'src/shared/content/es.json'), 'utf8'));
const t = makeT('es');
const lang = 'es';
const event = c.events.featured[0];

/* the message a page shows when its content cannot be loaded (early.js) */
const FAIL_WORDS = {
  es: { fail: 'No se pudo cargar el contenido de esta página. Revisa la conexión e inténtalo de nuevo.', reload: 'Volver a cargar la página' },
  en: { fail: 'The content of this page could not be loaded. Check the connection and try again.', reload: 'Reload the page' },
};
const EARLY = `(${early.toString()})(${JSON.stringify(FAIL_WORDS)});`;

/* what each page says before the script arrives: [eyebrow, title, lede] */
const HEADS = {
  home: [c.hero.kicker, c.hero.title, c.hero.lede],
  biomimesis: [t('bio.eyebrow'), c.biomimesis.title, c.biomimesis.lede],
  red: [t('red.eyebrow'), c.network.title, c.network.lede],
  armonia: [c.ui.nav.network, c.harmony.title, c.harmony.lede],
  universidades: [t('uni.eyebrow'), c.universities.title, c.universities.lede],
  nucleos: [t('nuclei.eyebrow'), c.ui.nav.nuclei, t('nuclei.lede')],
  miembros: [t('members.eyebrow'), c.members.title, c.members.lede],
  publicaciones: [t('pubs.eyebrow'), c.publications.title, c.publications.lede],
  glosario: [c.ui.nav.publications, t('gloss.title'), c.ui.sections.glossaryLede],
  eventos: [t('events.eyebrow'), c.events.title, c.events.lede],
  evento: [`${event.dateLabel} · ${event.place.city}`, event.title, event.subtitle],
  portal: [t('portal.eyebrow'), c.portal.title, `${t('portal.proto')} ${c.portal.lede}`],
  contacto: [t('contact.eyebrow'), c.contact.title, c.contact.lede],
};

function page(id) {
  const [eyebrow, title, lede] = HEADS[id];
  const ctx = { c, t, lang, page: id };
  const docTitle = `${id === 'home' ? c.ui.home : title} · ${c.meta.shortName} ${t('site.suffix')}`;
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(docTitle)}</title>
    <meta name="description" content="${esc(lede)}" />
    <meta name="theme-color" content="#F7F2E8" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0D1512" media="(prefers-color-scheme: dark)" />
    <link rel="icon" href="/brand/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(docTitle)}" />
    <meta property="og:description" content="${esc(lede)}" />
    <meta property="og:image" content="/brand/og.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <script>
      try {
        var t = localStorage.getItem('ri3:theme');
        if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
      } catch (e) {}
    </script>
    <script>
      ${EARLY.split('\n').map((line) => (line ? `      ${line}` : '')).join('\n').trimStart()}
    </script>
    <link rel="stylesheet" href="/src/v1/v1.css" />
    <script type="module" src="/src/v1/main.js"></script>
  </head>
  <body data-page="${id}">
    <a class="skip-link" href="#contenido">${esc(c.ui.skipToContent)}</a>
    <div class="bg" aria-hidden="true"><canvas></canvas></div>
    <header class="site-header" data-header>${headerHTML(ctx)}</header>
    <main id="contenido" tabindex="-1" data-main>
      <div class="page page--${id}">
        <header class="page-head">
          <div class="sheet page-head__sheet">
            <p class="eyebrow"><span>${esc(eyebrow)}</span></p>
            <h1 class="page-head__title">${esc(title)}</h1>
            <p class="lede">${esc(lede)}</p>
          </div>
        </header>
      </div>
    </main>
    <footer class="site-footer" data-footer>${footerHTML(ctx)}</footer>
    <noscript><p class="noscript">Este sitio necesita JavaScript para mostrar su contenido completo. · This site needs JavaScript to show its full content.</p></noscript>
  </body>
</html>
`;
}

for (const [id, conf] of Object.entries(PAGES)) {
  const file = join(root, 'v1', conf.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page(id));
  console.log(`v1/${conf.path}index.html`);
}
