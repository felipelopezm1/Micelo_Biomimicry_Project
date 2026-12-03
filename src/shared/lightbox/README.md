# Lightbox

Every picture and video opens in place; the visitor never leaves the page. Demo: `/src/shared/lightbox/demo.html`.

```js
import { initLightbox } from '/src/shared/lightbox/lightbox.js'; // brings its own CSS
const lb = initLightbox({ root: document, version: 'v1', auto: true });
lb.open(el); lb.close(); lb.destroy();
```

- **Options.** `root` (where clicks are listened for; default `document`), `lang` (a string or a function; default `<html lang>`, so `setLang()` is followed), `manifest` (an object, a promise or a URL; default `src/shared/content/media.json`, a missing file is fine), `version` (`v1`, `v2`, `v3`; default `<html data-version>`, then the path), `auto` (also open every non-decorative `img` and `video`, and links to pictures, videos, YouTube and Vimeo).
- **Mark a trigger.** `data-lightbox` on a link, a button or the media itself; `data-lightbox-group="name"` on it or on a parent makes a gallery; `data-lightbox="off"` opts out. A link's `href` (or `data-src` / `data-full`) is what opens, so a thumbnail can open its full-size file. Use links or buttons as triggers; other elements get `tabindex="0"` and `role="button"` by themselves.
- **Caption.** On the trigger, `data-title-es` / `data-title-en` (then `data-title`), the same for `-context` ("Section · Item") and `-date` (ISO: `2019`, `2019-04`, `2019-04-01`, or `a/b` for a range); else the manifest entry for the media's public path, in the page language; else the alt text. A one-language `data-title` beats the manifest, so leave it off unless you give both languages. Missing parts are hidden.
- **Media.** Pictures (with `srcset`), local video files (native controls), YouTube (youtube-nocookie) and Vimeo links or iframes (built only on open), and other players the manifest marks `kind: "embed"`. PDFs and pages stay links. Auto skips `alt=""`, `aria-hidden`, `role=presentation`, SVGs, `/brand/` files, and anything under 64 px.
- **An iframe already on the page** cannot report clicks: render a link or a thumbnail button with the video's address instead (it also keeps YouTube off the page until asked).
- **Events.** `window` gets `ri3:lightbox` with `detail.open` true or false: pause Lenis, three.js loops and sound there.

## Wiring it in

- **v1 Claro:** `initLightbox({ version: 'v1', auto: true })` once in the shell; replace `bindZoom` and the `a[data-zoom]` panel with `data-lightbox` (keep `href`, move `data-caption` to `data-title`).
- **v2 Micelio:** `initLightbox({ version: 'v2', auto: true })`; on `ri3:lightbox` call `lenis.stop()` / `lenis.start()`; chapters rendered later need nothing more.
- **v3 Bosque:** `initLightbox({ root: panelEl, version: 'v3', auto: true })` (or `document`); it opens above the panel dialog; pause the render loop on `ri3:lightbox`.

Each version marks its galleries with `data-lightbox-group` (one name per symposium, event or chapter) so the arrows and swipes step through them.
