# The three versions

One brand (`docs/design/brand.md`), one body of content (`src/shared/content/`),
three ways of telling it. The owner will choose one, or parts of each, from the
chooser at `/`. All three must carry the whole site: what the network is, who
is in it, what it does, its documents, contact, and the demo members portal.

What is the same in all three:

- Spanish first, with an English switch (`src/shared/i18n.js`).
- The brand tokens, the fonts and the logo, taken from `src/shared/brand/`.
- Contact by `mailto:` with a visible fallback (`src/shared/contact.js`); the
  members portal as a demo that never pretends to check a password
  (`src/shared/portal.js`).
- WCAG 2.2 AA: text contrast, visible focus, full keyboard use, a skip link.
- Reduced motion respected, canvases paused offscreen, a capped pixel ratio, and
  a working page without WebGL (`src/shared/motion.js`).
- Nothing loaded from outside the site at run time.

## v1 · Claro

**Classic, paginated, editorial, light.**

- Regular scrolling. Several pages (`v1/<page>/index.html`), a persistent
  navigation bar and a footer, as a university visitor expects.
- Editorial layout: generous type, a clear reading column, pictures with
  captions. The light theme is the home of this version (dark stays available).
- The background is the interactive part: a calm, multi-colour field in the
  nature tones of the palette (moss, water, pollen, spore washes) that answers
  slowly to the pointer and to scroll. It never competes with the text and it
  stands still under reduced motion.
- The version to judge the content by: if a section does not read well here, it
  will not read well anywhere.

Owns `v1/` and `src/v1/`.

## v2 · Micelio

**One long scroll story over a living, growing network. Dark and bioluminescent.**

- A single page. The story is told in pinned chapters: the text holds while the
  scene behind it changes, then releases.
- Behind everything, a mycelium network grows as the reader scrolls: hyphae
  branch, meet and join, and the nodes light up. It is the network itself, drawn.
- A map and a graph of the universities: where they are in the world (d3-geo,
  world-atlas) and how they are linked (d3-force).
- The dark theme is the home of this version (`<html data-theme="dark">`): night
  ground, glowing accents, the `--glow` token.
- Smooth scrolling (lenis) and scroll-driven animation (gsap) are welcome here;
  with reduced motion the chapters become plain stacked sections.

Owns `v2/` and `src/v2/`.

## v3 · Bosque

**A three.js forest travelled by scroll.**

- Scrolling moves a camera through a forest. Each section of the site is a
  clearing where the camera rests and the text appears.
- Under the ground, between the trees, the network glows: roots and hyphae
  linking tree to tree, the image of the network's name.
- Time passes with the scroll: dawn at the top of the page, night at the end.
  The palette's light and dark themes are the two ends of that day.
- A plain reading mode, one click away and remembered: the same content as an
  ordinary page, for anyone who wants to read without the scene, for reduced
  motion, and for devices without WebGL (where it is the default).
- The heaviest version: it must stay under control on a mid-range phone
  (instancing, a capped pixel ratio, paused when the tab is hidden).

Owns `v3/` and `src/v3/`.

## Who owns which folder

| Folder                                             | Owner            |
| -------------------------------------------------- | ---------------- |
| `v1/`, `src/v1/`                                   | builder of v1    |
| `v2/`, `src/v2/`                                   | builder of v2    |
| `v3/`, `src/v3/`                                   | builder of v3    |
| `index.html`, `src/chooser/`                       | brand spider     |
| `brand/`, `src/brand-sheet/`                       | brand spider     |
| `src/shared/brand/`, `src/shared/*.js`             | brand spider     |
| `public/brand/`, `scripts/`                        | brand spider     |
| `package.json`, `vite.config.js`, `vercel.json`    | brand spider     |
| `src/shared/content/`, `public/media/`, `public/docs/`, `content/` | content spider |
| `docs/design/inspiration.md`, `docs/design/refs/`  | research spider  |

A builder writes only in its own two folders. The versions do not import from
each other. If a version needs something in `src/shared/` changed, it asks.

See also `docs/design/inspiration.md` for the references behind these directions.
