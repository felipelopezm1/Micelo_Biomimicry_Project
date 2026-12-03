# RI³ · Red Internacional de Biomímesis: the website, in three versions

> **Resumen en español.** Este repositorio contiene el nuevo sitio web de la RI³, la Red Internacional, Interuniversitaria e Interinstitucional de Estudios sobre Biomímesis, en tres versiones que comparten una misma marca y un mismo contenido bilingüe (español primero, inglés después). **v1 Claro** es clásica, editorial y de varias páginas, sobre papel claro. **v2 Micelio** es un solo relato en scroll, de noche, sobre una red de micelio que crece. **v3 Bosque** es un paseo en three.js por un bosque amazónico, del amanecer a la noche, con un modo lectura para quien prefiera leer sin la escena. Cada versión vive en su propia rama (`version/v1-claro`, `version/v2-micelio`, `version/v3-bosque`) y se publica en su propio proyecto de Vercel, con su propia dirección (ver la tabla). Es un sitio estático hecho con Vite, sin framework, sin servidor y sin analítica: todo se sirve desde el propio sitio. Para probarlo en local: `npm ci` y `npm run dev`.

**Contents:** [What RI³ is, and what this site is for](#what-ri³-is-and-what-this-site-is-for) · [The three versions](#the-three-versions) · [v1 · Claro](#v1--claro) · [v2 · Micelio](#v2--micelio) · [v3 · Bosque](#v3--bosque) · [What the three versions share](#what-the-three-versions-share) · [Where the ideas came from](#where-the-ideas-came-from) · [Project layout](#project-layout) · [Run it](#run-it) · [Deploy on Vercel](#deploy-on-vercel) · [Where the content comes from](#where-the-content-comes-from) · [Credits and licences](#credits-and-licences)

## What RI³ is, and what this site is for

RI³ (the three I's: Internacional, Interuniversitaria e Interinstitucional) is an international network of universities, research centres and people who study biomimicry: learning from nature's forms, processes and systems to design, build and live better. It was proposed in 2015 and constituted at its first symposium in Leticia, in the Colombian Amazon, in 2016. Today it gathers 121 people, 48 associated institutions, eight bio-inspired working groups (*núcleos*), a journal (*Revista de Biomímesis*), a thesaurus (*Tesauro de Biomímesis*) and five international symposia.

This site replaces the network's WordPress site (redinternacionalbiomimesis.org). It has to say what the network is and who is in it, keep its publications and events findable, take contact by e-mail, and show what a members' area could be. It is built three ways so the network can choose one, or take parts of each. All three carry the whole site and all three are Spanish first, with an English switch.

> **Status, 3 December 2026.** v1 Claro and v2 Micelio are complete. v3 Bosque is live with its current forest; its forest of real species and its wind (gusts, swaying crowns, jacaranda, guayacán and ocobo petals blown loose, faint wind lines, butterflies, winged seeds and falling leaves) are being added and will be redeployed at the same address. Every picture and video opens in place in the shared lightbox, with its title, date and section; 198 pictures are graded per version (155 of them first upscaled with Real-ESRGAN).

## The three versions

| Version | Branch | Address | Mood | Layout | Best for |
| --- | --- | --- | --- | --- | --- |
| **v1 Claro** | `version/v1-claro` | https://ri3-v1-claro.vercel.app | Light and calm: warm paper, a slow multi-colour field behind the text | Classic: 13 pages, regular scroll, a navigation bar and a footer | Reading and judging the content; university visitors; the safest default on any device |
| **v2 Micelio** | `version/v2-micelio` | https://ri3-v2-micelio.vercel.app | Dark and bioluminescent: night ground, glowing hyphae | One page, ten chapters pinned to the scroll over a mycelium that grows as you read | Telling the network's story in one go; presentations; a memorable first visit |
| **v3 Bosque** | `version/v3-bosque` | https://ri3-v3-bosque.vercel.app | Immersive: a forest walk from dawn to night | One page, ten clearings along a three.js forest path, plus a plain reading mode | The showcase: the most ambitious, for a capable device (the reading mode serves everyone else) |
| All three | `main` (proposed) | https://ri3-tres-versiones.vercel.app | The chooser at `/` (the new logo, the proposal in a sentence, three doors) and the brand sheet at `/brand/` | The three versions side by side at `/v1/`, `/v2/` and `/v3/` | Comparing the three before choosing |

Every address also serves the brand sheet at `/brand/`: the logo and the two candidates not chosen, the palette with its contrast figures, the type and the motion rules.

On each version's own address, `/` goes straight to that version. Language and theme choices are remembered per address, so they do not carry from one version's address to another's.

## v1 · Claro

**Classic, paginated, editorial, light.** Regular scrolling over several pages, a persistent navigation bar and a footer, as a university visitor expects. Generous type, one clear reading column, pictures with captions. Behind the text, a calm multi-colour field in the palette's nature tones that answers slowly to the pointer and to the scroll and never competes with the words. It is the version to judge the content by: if a section does not read well here, it will not read well anywhere.

### Pages

Thirteen pages, each a folder with its own `index.html`. `src/v1/tools/make-pages.mjs` writes them, so every page is a complete, readable first paint (header, title, lede in Spanish, footer) before any script runs; `/src/v1/main.js` then renders the whole page in the reader's language.

| Address | Page |
| --- | --- |
| `/v1/` | Inicio: the letter of presentation and a door to every section |
| `/v1/biomimesis/` | Biomímesis: what it is, its three principles, the figures and five success cases |
| `/v1/red/` | La Red: origin and timeline, what the network does, CEIBA, the founders |
| `/v1/armonia/` | Armonía con la Naturaleza: Nature as a subject of rights |
| `/v1/universidades/` | Universidades: a world map synced both ways with the list by region |
| `/v1/nucleos/` | Núcleos bioinspirados: the eight working groups, each with its own anchor |
| `/v1/miembros/` | Miembros: 121 people with a group filter, a country filter, a name search and numbered pages; the associated institutions as a wall of logos |
| `/v1/publicaciones/` | Publicaciones: the journal's latest issue and the whole catalogue (43 items) with category pills, search, a year sort, list or cards, and numbered pages |
| `/v1/glosario/` | Glosario: the 30 terms of the *Tesauro de Biomímesis*, Tomo I, with an A to Z index and a search |
| `/v1/eventos/` | Simposios y eventos: the five symposia as a timeline, courses and other activities |
| `/v1/eventos/mar-cantabrico/` | The featured event (9 November 2026) remade as a page: programme, speakers, organisers and supporters, stream links, downloads, and "add to calendar" (.ics) |
| `/v1/portal/` | Portal de miembros: an honest demonstration with sample data; no account, no password |
| `/v1/contacto/` | Contacto: a form that writes an e-mail in the visitor's own mail program |

### Interactions and animation

- **The background** (`src/v1/bg.js`): a slow mesh gradient of moss, water, pollen and spore on paper, computed by our own field function on a buffer of about 160 pixels at about 30 frames a second and stretched over the window (2D canvas, no WebGL, no library). It leans toward the pointer, sways with the scroll and blends from each page's first palette to its second; a page starts from the colours the previous one ended on. It was a WebGL shader first; it became a 2D canvas because software WebGL is slow on computers without a graphics card.
- **Restrained motion with GSAP** (`src/v1/fx.js`): headline reveals (SplitText), blocks that rise as they come into view (ScrollTrigger), numbers that count up from zero when seen, the seed head of the logo growing dot by dot, lines that draw. All of it is an enhancement: everything is in the markup first.
- **Timelines you can step through** (`src/v1/timeline.js`): the network's history and the five symposia, as tabs on a line.
- **Filters, search and pages whose state lives in the address**, so a filtered view can be shared; a side panel (native `<dialog>`), glossary popovers on terms in running text, and a chapter rail (`src/v1/ui.js`).
- **The universities map** (`src/v1/pages/universidades.js`): a real world map drawn as SVG with d3-geo over Natural Earth outlines, synced both ways with the list by region; the list is the content and is complete without the map.
- **The header**: language and theme switches, dropdowns and a mobile menu. `src/v1/early.js` makes the menu and the dropdowns work before the page's module arrives, and shows a short message with a reload link if it never does.
- every picture and video opens in place in the shared lightbox, replacing v1's own zoom panel; galleries step with arrows and swipes.

### Accessibility

- **Contrast**: light theme by default (dark when the system or the reader asks); every text colour comes from the brand's text tokens, which meet WCAG 2.2 AA or AAA (the figures are in `docs/design/brand.md` and on `/brand/`).
- **Reduced motion**: the background shows one still frame (also with Save-Data, or when the reader presses "Pausar el movimiento" in the footer); GSAP sets hidden start states only under `prefers-reduced-motion: no-preference`; blocks below the fold are hidden only once the reader starts to scroll and are never taken out of the keyboard's reach, so a page that is printed or read without scrolling has no holes.
- **Plain reading**: v1 is the plain reading version itself; each page is readable before its script runs, and a `<noscript>` line says what needs JavaScript.
- **Keyboard and focus**: a skip link, visible focus, tabs by the ARIA practice (arrow keys, Home, End), native dialogs that trap and return focus.
- the layout holds when the reader enlarges the text to 150 % or 200 % (`src/v1/styles/textsize.css`): rows stack, long words break, the header keeps only the logo and the Menu button.

### Tech stack

| Part | What | Version |
| --- | --- | --- |
| Build | Vite (bundled by Rolldown 1.3.4), multi-page, plain ES modules, HTML and CSS, no framework | 8.4.1 |
| Motion | GSAP with ScrollTrigger and SplitText | 3.15.1 |
| Map | d3-geo, topojson-client, world-atlas (`countries-110m.json`) | 3.1.2, 3.1.0, 2.0.2 |
| Background | Canvas 2D, our own code | |
| Type | @fontsource-variable/bricolage-grotesque, @fontsource-variable/atkinson-hyperlegible-next | 5.3.0, 5.3.0 |
| Checks (not built) | `src/v1/tools/check-links.mjs`, `doc-sizes.mjs`, `make-pages.mjs` (Node) | |

At the source commit (`e0b5391`) the largest v1 chunk is the map page's, 143 kB (54 kB gzipped).

## v2 · Micelio

**One long scroll story over a living, growing network. Dark and bioluminescent.** A single page told in ten chapters: the text holds while the scene behind it changes, then releases. Behind everything a mycelium grows from the seed of the logo as the reader scrolls: hyphae branch, meet and join, and the nodes light up. It is the network itself, drawn. The dark theme is this version's home.

### Chapters

One page, `/v2/`; each chapter has its own anchor, and long content opens in a panel with its own address.

| # | Anchor | Chapter |
| --- | --- | --- |
| 01 | `#semilla` | Semilla: the hero; the seed-head logo is drawn by the network canvas beside it |
| 02 | `#biomimesis` | Biomímesis: what it is, three principles, patterns, five success cases |
| 03 | `#red` | La Red: origin and timeline, what it does, CEIBA, the founders as a seed head, figures, harmony with Nature |
| 04 | `#universidades` | Universidades: a globe and a graph of the institutions, and beside both the same institutions as a plain list by region |
| 05 | `#nucleos` | Núcleos: eight fruiting bodies on the network, each opening its own panel |
| 06 | `#miembros` | Miembros: 121 people as a field of nodes or as a list, and the 48 associated institutions |
| 07 | `#publicaciones` | Publicaciones: the journal, 43 items with filters and search, and the glossary from the *Tesauro* |
| 08 | `#eventos` | Eventos: the featured day, the five symposia as a journey, courses and other activities |
| 09 | `#portal` | Portal: the members' portal as an honest demonstration |
| 10 | `#contacto` | Contacto: the form; the network converges into the seed here |

Panels, each with its own address (Back closes them): `#evento-mar-cantabrico`, `#persona-<id>`, `#nucleo-<id>`, `#simposio-<id>`, `#publicacion-<id>`.

### Interactions and animation

- **The mycelium** (`src/v2/network/grow.js`): a space-colonisation network written for this site from the published method (Runions, Lane and Prusinkiewicz, 2005 and 2007), grown once from a fixed seed, so it is the same network on every visit. The scroll only chooses how much of it is drawn and where the camera rests, so the network advances and retracts with the reader.
- **Two canvas layers** (`src/v2/network/scene.js`): the still layer holds the network and is redrawn only while scrolling; the live layer carries what moves by itself: pulses along the hyphae, spores, the glow at the growing tips and near the pointer.
- **Pinned chapters**: GSAP ScrollTrigger pins each chapter's text on windows at least 900 by 560 pixels; **Lenis** smooths wheel scrolling (touch keeps the device's own scrolling); the figures count up from the real number already on the page.
- **The globe** (`src/v2/globe.js`): an orthographic world on a 2D canvas (d3-geo over Natural Earth outlines from world-atlas), every institution a glowing node joined by an arc to the seed, the network's permanent seat, with beads travelling along the arcs and a filter by region.
- **The graph** (`src/v2/graph.js`): how the network is joined, with d3-force: the seed at the heart, a hypha per region, forking into countries and ending in every institution; computed once to rest, so it costs nothing while it stands.
- **The members' field** (`src/v2/field.js`): portrait nodes clustered by group or by country with d3-force; the nodes are real buttons; a list view beside it.
- **The núcleos** as small fruiting bodies, each drawn from the same golden-angle spiral as the logo.
- **The dock**: a pause button for all motion and previous and next chapter buttons; a chapter rail; a language switch (there is no theme switch: v2 is always dark); an .ics file for the featured event, made in the browser.
- pictures and videos open in the shared lightbox; Lenis stops while it is open.

### Accessibility

- **Contrast**: always dark (`<html data-theme="dark">`); text on night is AAA (moon on night 15.85:1; every glow accent is 7.87:1 or more), figures in `docs/design/brand.md`.
- **Reduced motion**: no Lenis and no pins; the chapters become plain stacked sections and the live layer stops. The dock's pause button stops all motion for anyone.
- **Plain reading**: there is no separate mode; under reduced motion the page is a plain document, and the globe and the graph always have the same institutions beside them as a plain list by region.
- **Keyboard and focus**: a skip link; the members' nodes are real buttons; panels are one native `<dialog>` that traps focus, closes on Escape and hands focus back to what opened it; a `<noscript>` line gives the e-mail address.

### Tech stack

| Part | What | Version |
| --- | --- | --- |
| Build | Vite (bundled by Rolldown 1.3.4), plain ES modules, HTML and CSS, no framework | 8.4.1 |
| Scroll | Lenis (smooth wheel scrolling) | 1.3.30 |
| Motion | GSAP with ScrollTrigger (pins, scrubbing, count-ups) | 3.15.1 |
| Network, field, globe | Canvas 2D, our own code; d3-force; d3-geo, topojson-client, world-atlas (`countries-110m.json`) | 3.0.1; 3.1.2, 3.1.0, 2.0.2 |
| Type | @fontsource-variable/bricolage-grotesque, @fontsource-variable/atkinson-hyperlegible-next | 5.3.0, 5.3.0 |
| Checks (not built) | `src/v2/tools/check-links.py` (Python) | |

At the source commit (`e0b5391`) the v2 script is 257 kB (89 kB gzipped).

## v3 · Bosque

**A three.js forest travelled by scroll.** Scrolling moves a camera along a path through a forest; each section of the site is a clearing where the camera rests and the text appears on a plate. Under the ground, between the trees, the network glows: roots and hyphae linking tree to tree, the image of the network's name. Time passes with the scroll, from dawn at the top of the page to night at its end. A plain **reading mode**, one click away and remembered, shows the same content as an ordinary page.

### Chapters (the clearings)

One page, `/v3/`; each chapter has its own anchor, and long content opens in a panel with its own address.

| Anchor | Place (es / en) | Content | Hour |
| --- | --- | --- | --- |
| `#amanecer` | El mirador / The lookout | Presentación | Dawn |
| `#biomimesis` | El claro de las formas / The glade of forms | Biomímesis | Morning |
| `#la-ceiba` | La ceiba / The ceiba | La Red | Noon |
| `#bajo-tierra` | Bajo tierra / Underground | Universidades (below the soil) | Below the soil |
| `#nucleos` | El semillero / The seedbed | Núcleos bioinspirados | Early afternoon |
| `#miembros` | La arboleda / The grove | Miembros | Golden hour |
| `#biblioteca` | La hojarasca / The leaf litter | Publicaciones y glosario | Sunset |
| `#encuentros` | El claro de encuentros / The gathering clearing | Simposios y eventos | Dusk |
| `#portal` | El umbral / The threshold | Portal de miembros | Blue hour |
| `#contacto` | La noche / Night | Contacto | Night |

Between two clearings a short line keeps the walk going ("Sigue caminando…", "Bajo tus pies, la red.", "Ya es de noche. El bosque brilla."). Panels (members, publications, the glossary, an event's programme, a nucleus, a symposium, an institution) open in one `<dialog>`, each with its own hash address.

### Interactions and animation

- **The walk** (`src/v3/scene/track.js`): the page scrolls natively; the camera follows a winding path through ten clearings (the fourth lies under the third, below the soil), drifting slowly about a clearing while it rests and walking between two.
- **The hours** (`src/v3/scene/hours.js`): one key of light per chapter, dawn to night; the light changes on the walk between two clearings. The plates take the hour's ground (light by day, dark by night).
- **Drawn from code, cheaply** (`src/v3/scene/glsl.js`, `paint.js`, `world.js`): a handful of small custom shaders share one block of uniforms (the hour's light and fog), so the whole world changes colour together without a light loop, a shadow map or a post-processing pass; the far forest is painted cut-outs drawn with Canvas 2D when the scene starts (no texture files); about twenty draw calls in a view.
- **The network underground**, and **spores** that drift with the pointer and settle into it; what a link in the text names lights up in the scene.
- **Quality that adapts**: three tiers (pixel ratio capped at 1.75, 1.5 and 1; antialiasing on the highest), chosen from the device and stepped down when frames run slow (`?calidad=high|medium|low` fixes it). The loop runs only while there is something to see: it stops when the tab is hidden, when the canvas is off screen, when a panel covers it and in reading mode. The scene is loaded after the page, on demand.
- **Being added: the real forest.** `src/v3/scene/**` is being replaced by a forest of real species, modelled in code, one file per species (`src/v3/scene/flora/species/*.js`, 92 files so far), each with a modelling dossier: the north-west Amazonian terra-firme forest around Leticia, where the network was founded, every species checked against GBIF records for Colombia and for the department of Amazonas. Emergents (Brazil nut, tornillo, shihuahuaco, parkia), canopy, pioneers (yarumo, *Jacaranda copaia*), palms (bombona, zancona, asaí, milpesos, chambira, moriche in the wet hollow), the understory, and fungi, some of them glowing at night; and around the ceiba a ring of trees for the member institutions. One flat-shaded vertex-colour material, no textures, a triangle budget per plant.
- **Being added: the wind** (`src/v3/scene/wind/`). One wind field for the whole forest: a prevailing direction that turns slowly, a strength that breathes, gusts that cross the ground as fronts every 6 to 20 seconds, a little turbulence; the same sums move every swaying vertex in the shader and everything that flies. What it carries: petals shed from the flowering crowns in each species' own colours (jacaranda, guayacán, ocobo; more in a gust), floss from the ceiba, leaves over the leaf litter, winged seeds turning down through the light, all settling on the ground and fading. Faint, thin streaks that ride a gust across a clearing at head height for two or three seconds (none at night or underground). Butterflies by day: blue morphos and yellow sulphurs pushed downwind. Three draw calls at most, near the camera only, and none of it with reduced motion.
- pictures and videos open in the shared lightbox above the panel; the render loop pauses while it is open.

### Accessibility

- **Reading mode** ("Modo lectura"): the same DOM without the scene, on paper, one click away from the header and remembered. It is the default under reduced motion, with Save-Data, without WebGL, and when the scene fails; when the scene is still slow at the lowest quality, a line offers it. `?modo=lectura` and `?modo=bosque` choose it in the address.
- **Reduced motion inside the forest** (for a reader who chooses the forest anyway, or `?quieto`): nothing moves by itself; a frame is drawn only when the reader scrolls.
- **Contrast**: text always sits on a plate of the hour's ground, never straight on the scene; the reading mode is the light theme.
- **Keyboard and focus**: "Saltar al contenido" and "Omitir el paseo" ("Skip the walk") skip links; a chapter rail; panels are a native `<dialog>` that traps focus, closes on Escape and returns focus.

### Tech stack

| Part | What | Version |
| --- | --- | --- |
| Build | Vite (bundled by Rolldown 1.3.4), plain ES modules, HTML and CSS, no framework | 8.4.1 |
| 3D | three.js (WebGL), with our own GLSL shaders; no add-ons | 0.187.0 |
| Painted cut-outs | Canvas 2D, our own code, drawn at start | |
| Scroll | the browser's own (no Lenis, no GSAP in v3) | |
| Type | @fontsource-variable/bricolage-grotesque, @fontsource-variable/atkinson-hyperlegible-next | 5.3.0, 5.3.0 |
| Checks (not built) | `src/v3/dev/*.mjs` (Node; Playwright borrowed from the forge's browser arm, not a dependency) | |

At the source commit (`e0b5391`) the scene chunk is 607 kB (157 kB gzipped), loaded after the page; Vite warns that it is over 500 kB. The forest of real species, being added, will change this figure.

## What the three versions share

The versions do not import from each other. What they share lives in `src/shared/`, `public/` and `brand/`:

- **The brand** (`src/shared/brand/`; the decisions in `docs/design/brand.md`, live at `/brand/`): a new code-drawn logo, a seed head of 55 dots on Vogel's spiral whose three coloured arms are the three I's, with a twelve-dot "seed" form for small sizes; the wordmark "RI³"; a palette of two inks, one paper and four accents (moss, water, pollen, spore), each accent in four steps (ink for text on light, base for shapes, glow for text on dark, wash for surfaces) so the site can be colourful without failing contrast; spacing, radius, shadow and motion tokens (`--ease-grow` only for things that grow). One import gives fonts, tokens and base styles: `import '/src/shared/brand/index.css'`. `npm run brand` regenerates `public/brand/` (every logo file, the favicon, the app icons, the sharing image) and `wordmark.js`.
- **The fonts**: Bricolage Grotesque (titles; variable weight and optical size) and Atkinson Hyperlegible Next (text; made by the Braille Institute for low-vision readers), both self-hosted from `@fontsource-variable` packages: no request leaves the site.
- **The content, in two languages** (`src/shared/content/es.json` and `en.json`, one schema, described in `content/SCHEMA.md`): 121 members, 48 associated institutions, 46 institutions on the map, 8 núcleos, 43 publications, 30 glossary terms, 5 symposia, with 279 images and 26 PDFs under `public/media/` and `public/docs/`. Spanish is the source; the English is a translation made for this site.
- **Language** (`src/shared/i18n.js`): `?lang=es|en`, then the reader's earlier choice, then the browser's languages, then Spanish.
- **Theme** (`src/shared/theme.js`): light by default, dark when the system asks or the reader chooses; any section can carry its own `data-theme`.
- **Motion helpers** (`src/shared/motion.js`): reduced-motion detection, a WebGL check, a capped pixel ratio, and loops that pause off screen. Every canvas shows a still frame (never a blank) under reduced motion or without WebGL.
- **Contact** (`src/shared/contact.js`): no backend and no form service; a form composes an e-mail to coordinacion@redinternacionalbiomimesis.org in the visitor's own mail program and, when none answers, shows the address with copy buttons.
- **The members' portal** (`src/shared/portal.js`): a demonstration only. It never asks for, shows or checks a password, and every portal screen says it is a demonstration.
- **the lightbox** (`src/shared/lightbox/`, documented in its `README.md`): every picture and video opens in place, with captions in the page's language, galleries with arrows and swipes, YouTube (no-cookie) and Vimeo built only when opened; it tells the page when it opens so v2 can stop Lenis and v3 its render loop.
- **the media manifest and the graded pictures.** `src/shared/content/media.json` describes every picture (title, context, date, where it is used). `scripts/media-grade.mjs` upscales the soft pictures and illustrations (Real-ESRGAN x4, 155 pictures) into `public/media/hd/` and grades a copy for each version's look into `public/media/v1/` (paper), `v2/` (night, mycelium) and `v3/` (forest light), listed in `src/shared/content/media-variants.json`; logos and good photographs are left as they are, and the originals are never touched.

## Where the ideas came from

`docs/design/directions.md` fixes what each version is; `docs/design/inspiration.md` is the builders' reference sheet (fourteen sites opened and read on 3 December 2026, with what to borrow and what to avoid for each version, and technique pointers with their licences). A later survey of Awwwards winners (`research/inspiration/awwwards.md` on the branch `heph/you-can-also-take-x82`) proposes what each version could take next: for v1, numbered chapters, a counted and filterable publications table, a glossary with term popovers; for v2, a reactive colour field per section and one shared "breath" for everything that moves; for v3, a descent from the canopy into the mycelium and spores that follow the pointer. Only ideas and techniques are taken: no font, image, shader or code from any of those sites is in this repository.

## Project layout

One Vite project, many pages: every `.html` file under `v1/`, `v2/` or `v3/` is a page by itself (`vite.config.js` finds them), and a page is a folder with an `index.html`, so `v1/red/index.html` is `/v1/red/` in development, in preview and on Vercel alike.

```
index.html                  the chooser: the logo, the proposal in a sentence, three doors
brand/index.html            the brand sheet (/brand/)
v1/**/index.html            the 13 pages of v1 Claro (written by src/v1/tools/make-pages.mjs)
v2/index.html               the one page of v2 Micelio
v3/index.html               the one page of v3 Bosque
src/
  chooser/                  the chooser's code (chrome.js and chrome.css are shared with the brand sheet)
  brand-sheet/              the brand sheet's code, and the two logo candidates not chosen
  v1/  v2/  v3/             each version's own code, styles and check scripts
  shared/
    brand/                  tokens.css, base.css, fonts.css, index.css, mark.js, logo.js, wordmark.js
    content/                es.json, en.json, media.json media-variants.json
    lightbox/               the shared lightbox
    i18n.js  theme.js  contact.js  portal.js  motion.js
public/
  brand/                    logo files, favicon, app icons, sharing image (npm run brand)
  media/                    the pictures (hd/: upscaled; v1/, v2/, v3/: graded copies)
  docs/                     the 26 PDFs kept with the site
content/                    SOURCES.md, SCHEMA.md, docs-manifest.json, check.mjs
docs/design/                brand.md, directions.md, inspiration.md, refs/
scripts/                    build-brand.mjs, og.mjs , media-grade.mjs, media-manifest.mjs
vite.config.js              the pages, clean URLs in dev and preview
vercel.json                 how Vercel builds and serves it
brain/  forge/              the Hephaestus forge's own records (not part of the site)
```

On a version branch, only that version's `vN/` and `src/vN/` are there, the chooser's own files are gone, and `index.html` is a one-line redirect page.

## Run it

Node 20.19 or newer (or 22.12 or newer): that is what Vite 8.4.1 asks for; `package.json` says `>=20`.

```bash
npm ci             # once (npm install also works)
npm run dev        # http://localhost:5170
npm run build      # writes dist/
npm run preview    # serves dist/ on http://localhost:5171
npm run brand      # only when the mark, the wordmark or the palette changes: rewrites public/brand and wordmark.js
```

`npm run dev` and `npm run preview` serve clean addresses the way Vercel does (`/brand` goes to `/brand/`). There is no backend, no analytics, no cookie and no CDN at run time: everything is bundled or self-hosted.

## Deploy on Vercel

Each version is its own Vercel project in the **Chagra-Amazon** team, built from its own branch of `felipelopezm1/Micelo_Biomimicry_Project`:

| Project (proposed name) | Production branch | Address |
| --- | --- | --- |
| `ri3-v1-claro` | `version/v1-claro` | https://ri3-v1-claro.vercel.app |
| `ri3-v2-micelio` | `version/v2-micelio` | https://ri3-v2-micelio.vercel.app |
| `ri3-v3-bosque` | `version/v3-bosque` | https://ri3-v3-bosque.vercel.app |
| `ri3` (all three, optional) | `main` | https://ri3-tres-versiones.vercel.app |

For each project:

1. **Add New → Project**, import the repository, team Chagra-Amazon.
2. **Root Directory**: the repository root (leave it empty, `./`). **Framework preset**: Vite.
3. Build settings come from `vercel.json` and need no override: install `npm ci`, build `npm run build`, output `dist`, clean URLs with a trailing slash, long caching for `/assets/`.
4. **Settings → Git → Production Branch**: the version's branch (table above).
5. **Settings → Git → Ignored Build Step** (so a push to one version's branch does not also build the other projects), for example for v1:
   `[ "$VERCEL_GIT_COMMIT_REF" != "version/v1-claro" ]` (Vercel skips the build when the command exits 0).
6. No environment variables are needed.

On a version branch `vercel.json` also redirects `/` to `/vN/` (307, temporary, so it can change later), and `index.html` does the same for any host that does not read `vercel.json`. After the first deploy, `curl -sI https://ri3-v1-claro.vercel.app` should answer `307` with `location: /v1/` (and the same for the other two).

**Cutting the branches.** The three branches are cut from the branch that holds the whole site:

```bash
node publish/cut-branches.mjs                    # dry run: what would be removed, written and kept
node publish/cut-branches.mjs --apply            # make version/v1-claro, version/v2-micelio, version/v3-bosque
node publish/cut-branches.mjs --apply --force    # cut again over existing branches
git push origin version/v1-claro version/v2-micelio version/v3-bosque
```

Each branch keeps the shared code, the brand sheet, `public/`, `content/` and `docs/`, removes the other two versions, sends `/` to its version and gets its own README. The script never pushes. `--versions-url <address>` points the versions' "Back to the three versions" links at the all-three deploy; without it they lead to `/`, that is, back to the same version.

## Where the content comes from

`content/SOURCES.md` says, section by section, where every part of `es.json` and `en.json` came from, what was left out and why, and what is doubtful. In short:

- **The network's WordPress site**, redinternacionalbiomimesis.org, read through its public REST API (47 published pages, 575 media items) and its public pages. Nothing was read while logged in; no account, user e-mail, plugin list or credential was copied.
- **The PDFs the site links to** (journal issues, books, proceedings, programmes), from which dates, editors, ISBNs and affiliations were read; 26 of 102 documents are kept in `public/docs/` (`content/docs-manifest.json` lists all of them and where the others are).
- **The owner's files**: the poster and the AMASSUNU programme of the 9 November 2026 event on the Cantabrian Sea, and the owner's outline of the new site.

The Spanish text is condensed from the sources (no fact, name, date or quote added); the English is a translation. Personal e-mail addresses and the access details of past online events were not copied. The open questions for the network (members without an institution, Mozambique and Asia, two duplicate people, one doubtful date) are at the end of `content/SOURCES.md`.

**Before WordPress is switched off**: the documents not copied here are still reached at their WordPress addresses (about 150 MB); archive them first.

## Credits and licences

- **Fonts**: Bricolage Grotesque and Atkinson Hyperlegible Next, both under the SIL Open Font License 1.1, through `@fontsource-variable` 5.3.0.
- **Libraries** (licences as `package-lock.json` records them): Vite 8.4.1 (MIT), three.js 0.187.0 (MIT), GSAP 3.15.1 (GreenSock's standard "no charge" licence, https://gsap.com/standard-license), Lenis 1.3.30 (MIT), d3-geo 3.1.2 and d3-force 3.0.1 (ISC), topojson-client 3.1.0 (ISC), world-atlas 2.0.2 (ISC; outlines from Natural Earth), fontkit 3.0.0 (MIT, a build tool for `npm run brand`). `animejs` 5.0.0 (MIT) is installed but no version imports it.
- **Map data**: Natural Earth outlines through world-atlas (`countries-110m.json`).
- **Content, pictures, documents and logos** belong to the RI³ network, to their authors and, for the logos on the associates' wall and the event poster, to those institutions. The repository states no licence for them; the origin of each is in `content/SOURCES.md` (a few symposium pictures from the old site have no stated origin).
- **The RI³ logo, palette and site code** were made for the network in this repository. The repository has no licence file yet.
- **Design references** are credited in `docs/design/inspiration.md`; the eight small screenshots in `docs/design/refs/` are other people's sites, kept as reference only.
