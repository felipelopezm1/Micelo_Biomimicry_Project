# RI³ Biomimicry Network: design reference sheet for v1 Claro, v2 Micelio, v3 Bosque

Step 2 of 5 (gather references). Visits made on 3 December 2026 with a headless Chromium at 1440 x 900.
This is the builders' single sheet. Patterns and ideas only: no site's code, fonts or images are in the project, except the eight small reference screenshots in `refs/`.

**How to read "Opened".** Every row of the table in section 1 was opened in the browser during this step and its screenshot looked at. Where a 3D scene did not finish drawing in the headless browser (software WebGL), the row says so and says what was read instead.

**The earlier survey.** Another quest surveyed comparable sites the same day. Its file is read-only and is cited here as **INSPIRATION.md**:
`/home/felipe-lopez/Micelo_Biomimicry_Project/.hephaestus/irons/based-all-attachments-we-3s4/research/inspiration/INSPIRATION.md` (45 screenshots in `screens/` beside it).
It covers in depth: SPUN and its Underground Atlas, Biomimetic Sciences Institute, Una Europa, Santa Fe Institute, Distill, Quanta, Emergence, earth.nullschool, the physarum model, the current Vercel draft (section 2) and the WordPress look (section 3), plus shared recommendations on accessibility, ES/EN, performance budgets, the feed, the portal and the contact form (section 5). This sheet does not repeat that; it points to it. Note that INSPIRATION.md proposes three directions of its own ("Cuaderno de campo", "Micelio vivo", "Subsuelo"). **Ours are fixed and different: v1 Claro, v2 Micelio, v3 Bosque (a forest travelled by scroll, not a descent to a globe).** Take its patterns, palettes and contrast figures, not its direction names.

Contents

1. References opened in this step (14), with what to borrow and what to avoid
2. Borrowings and guard rails per version: v1 Claro, v2 Micelio, v3 Bosque
3. Patterns for the hard parts all three share
4. Technique pointers, with links and licences
5. What was verified and what was not

---

## 1. References opened in this step

| # | Reference | What it is | Opened | Borrow | Avoid |
|---|-----------|------------|--------|--------|-------|
| 1 | **Dappled Studios** https://dappled.com.au | A studio site that is one walk down a forest creek, three.js, the forest drawn as about 420,000 points sampled from watercolour plates (author's forum post, see section 4) | Yes: hero, "What we do" and the contact section, each scrolled to and screenshotted. Screens: [text over forest](refs/dappled-text-over-forest.jpg), [dusk and form](refs/dappled-dusk-contact-form.jpg) | (a) Native page scroll with the camera easing toward the scroll position each frame, no scroll-jacking. (b) Text on dark translucent plates with a hairline border, serif italic heading, mono eyebrow, so it reads over moving foliage. (c) Short wayfinding lines between sections ("Keep walking…", "Deeper in now…", "Out of the forest…", "Almost there…"). (d) Day to dusk keyed to the DOM position of two sections, not to fixed scroll numbers. (e) The contact form as the last clearing, with option chips for the motive | Body copy laid straight on the scene with only a text shadow (the paragraph over the mountains in the dusk screenshot is hard to read). Placeholders used as labels in the form. No pause control was seen |
| 2 | **ecologie.fr** https://ecologie.fr | A French library of books on ecology whose home opens on a scroll-driven valley of flat green silhouettes in plain three.js | Yes: hero and the first content section. Screen: [valley hero](refs/ecologie-fr-valley-hero.jpg) | (a) Flat silhouette layers fading into haze: the cheapest forest that still reads as depth. (b) The giant wordmark sits between layers, so trees pass in front of it. (c) A floating pill header (logo, search field, one button) that stays put over the scene. (d) After the scene the page becomes a plain, pale, fast catalogue: big two-tone heading, a search field, cards. (e) The forest ambience can be switched off (author's forum post), and the footer credits the sound library | The scene and the catalogue are two separate worlds: once you leave the hero the forest is gone. In this session its sound module failed to load (404) and the page still worked, which is the right failure, but test it |
| 3 | **Robert Riopel** https://robertriopel.ca | A designer's portfolio that is a night walk through a forest of painted cutouts (three.js r187, one `InstancedMesh` per texture, per his forum post) | Yes. The HTML content was read in full and two screenshots taken; the 3D scene never got past its loader under software WebGL, so the forest itself was **not seen** here. Screen: [readable while loading](refs/riopel-readable-while-loading.jpg) | (a) Sections named as places with a plain label after the dot: "The Lookout · About", "The Grove · Selected work", "The Sapling · 2026", "The Trails · Skills", "The Campfire" (contact). (b) "Each tree represents a project": scene objects stand for content items. (c) A fixed "Skip the walk" button, and a small status line ("Lighting the lanterns") while the scene loads. (d) The whole page is readable before and without the scene; the author states it is complete without JavaScript. (e) Language links as plain words in the footer | A collectible counter ("Field notes 0/6") is a game mechanic an academic site does not need. Wide display type at this size would break long Spanish titles |
| 4 | **A Hidden Infrastructure** (SPUN) https://a-hidden-infrastructure.spun.earth | A step-through data story about mycorrhizal networks around a globe, with a separate map view | Yes: the landing (the terrain did draw), the chapter "Underground networks" and the map page (its legend and controls drew, the globe stayed blank in headless). Screens: [two doors](refs/spun-hidden-infrastructure-two-doors.jpg), [chapter](refs/spun-story-chapter.jpg). Background on its making is in INSPIRATION.md, 1.1 no. 3 | (a) Two doors on the first screen: "Step through the Story" and "Jump to the Map". (b) **Every chapter has its own URL** (`/story/underground-networks`, `/story/why-it-matters` …) and the menu lists every step by name (18 story steps in three groups, then the map and an about page). (c) Chapter layout: a narrow text column on the left over a dark living image, condensed uppercase title, keywords in bold, previous and next arrows bottom right, an info button bottom left. (d) Map view: a legend plate top left (title, unit, colour ramp), pill buttons bottom left (Info, Reset, My location), the way back to the story bottom right. (e) A skip link | Step-only navigation: scrolling does nothing on the landing, which surprises. Outlined display type over a busy image is weak for anything longer than three words |
| 5 | **SPUN** https://www.spun.earth | Science organisation for underground fungal networks | Yes: home, "Core scientists", "Peer reviewed papers". Fuller notes in INSPIRATION.md, 1.1 no. 1 and 2 | (a) Black, white and one acid accent; mono uppercase for dates and labels. (b) Papers page: mono date, title, a plain-language summary of each paper, "Read more". (c) People grid: square portrait, name, role, on one deep colour band. (d) Language as a small "EN" dropdown with `/es` and `/fr` paths. (e) Footer as a full site map | Nine top-level menus. Paper summaries printed in full in the list (thousands of words per page): show three lines and link |
| 6 | **Universitas 21** https://universitas21.com/members/ | Global university network | Yes, cookie panel declined, scrolled to the list. Screen: [map and region filter](refs/u21-members-map-region-filter.jpg) | (a) Flat grey world map with dots above the list. (b) **Region checkboxes with counts** ("Europe (11)", "Asia (7)", "Latin America (2)", "Africa (1)") and a result count ("31 results"). (c) Each member: name as a link, a short paragraph, the crest at the right. (d) "Login" in a small upper row | The cookie panel takes the right third of the first screen. The map is cut by the header and is not linked to the list. Long paragraphs per member make the list endless |
| 7 | **Una Europa** https://www.una-europa.eu and `/knowledge-hub` | Alliance of 11 European universities | Yes: home and Knowledge hub. Fuller notes in INSPIRATION.md, 1.1 no. 7 | (a) A black utility bar: "Una.Connect [Intranet]" left, "Log in" right: the members' area is visible and out of the way. (b) Knowledge hub: title left and a two-line purpose right, a search field, three category cards, then "All resources" with two rows of filter pills (Category, Type), items with a format prefix ("PDF —"), two-line summary, "Published 26 Nov, 2026", "Download (347 KB)", and "Load more". (c) The statement hero in a large serif. (d) "EN" as a pill dropdown | Big flat circles drifting under the headline cross the text (a grey disc sits behind "an alliance" in the first screen). Boxed nav cells feel heavy on small screens |
| 8 | **Stripe** https://stripe.com | Payments company; the best-known animated multi-colour gradient on the web | Yes: first screen. Screen: [gradient beside text](refs/stripe-gradient-beside-text.jpg) | (a) The gradient lives beside and above the text, as one diagonal ribbon; the reading column stays on white. (b) Where headline and colour meet, the colour is at its palest, and the headline itself is two inks (dark first sentence, softer second). (c) Thin vertical guide lines frame the column | Saturated orange, pink and violet: wrong mood for us; ours is moss, lichen, clay, water. Its gradient code is Stripe's own: do not copy it, write ours |
| 9 | **Paper Shaders** https://shaders.paper.design and `/mesh-gradient` | A library of small canvas shaders with live parameter pages | Yes: index and the mesh gradient page (parameters and props read) | (a) The mesh-gradient recipe: up to 10 colour spots on slow trajectories, organic `distortion`, a little `swirl`, optional grain. (b) `speed = 0` plus a fixed `frame` gives a still: exactly the reduced-motion fallback. (c) `maxPixelCount` and `minPixelRatio` as the performance dials. (d) The index also has "god rays", "dot grid", "grain gradient" and "paper texture" to look at for v3 light shafts and v1 paper | The default preset colours (blue, pink, violet). No pointer input out of the box: add our own uniform |
| 10 | **Climate TRACE** https://climatetrace.org | Open coalition tracking emissions, dark data site | Yes: home | (a) Counter lines with a tiny mono lead-in and a big figure: "WE'RE TRACKING… 901M assets", "ACROSS… 67 sectors". (b) One accent colour (orange) on near-black; the headline's last line in the accent. (c) Every chart has a one-sentence plain caption under it. (d) Item meta as "TYPE – Mon YYYY – N min" | An "Ask" chatbot button in the header. A very long home page that mixes nine sectors |
| 11 | **The Biomimicry Institute** https://biomimicry.org | The sector's reference organisation | Yes: home. More in INSPIRATION.md, 1.1 no. 5 | (a) Two-tier menu: information in small mono caps above, actions in bold below. (b) Event cards that start with "DEC 9, 2026 / 9:00 AM – 10:30 AM", then title, then three lines, with "View all Events". (c) A calm teal gradient hero with the text on its darkest part | Autoplaying background videos with "Pause video" buttons. The site answered 429 to many of its own assets here |
| 12 | **beyond tellerrand** `https://beyondtellerrand.com/events/dusseldorf-2026/schedule` | Conference site with a clean programme page | Yes: schedule page | (a) A date plate (dates, year, city) on the event image. (b) Event sub-navigation: Speakers, Schedule, Partners, Side Events, Locations. (c) The programme as day headings and rows of **time, talk title, speaker**, with breaks as plain lighter rows and approximate times marked "~19:45" | Tall condensed display type everywhere. A single-track layout only: we also need parallel sessions (see section 3) |
| 13 | **Space colonization experiments** (Jason Webb) https://jasonwebb.github.io/2d-space-colonization-experiments/ and **Hyphae** (inconvergent) https://inconvergent.net/generative/hyphae/ | Two live demonstrations of growth algorithms that draw vein and hypha networks | Yes: both pages, both with a canvas growing in front of us | (a) Webb: attractors pull branch tips; the variants "Bounds", "Obstacles", "Marginal growth" and "Images" show how to make a network grow inside a shape, around text blocks and toward targets. (b) inconvergent: append non-overlapping circles along a wobbling direction, thinner at each step; branches start much thinner than their parent, and thick branches run straighter than thin ones | Copying Webb's code: its licence is non-commercial share-alike (section 4). Take the method from the papers |
| 14 | **Rewilding Europe** https://rewildingeurope.com and `/landscapes/` | Nature recovery organisation | Yes: home and Landscapes | (a) Landscape tiles: a line icon, the name, the country in small caps, one "Explore" button: a model for the núcleos and for the symposium venues. (b) News and Blog as two tabs over one feed | A six-slide auto-rotating hero. A cookie dialog in the middle of the first screen. Text centred over photos |

### Opened but not kept

| Site | Why not |
|------|---------|
| https://fantasticfungi.com | Now a supplement shop (Shopify): carousels, reviews, discounts. Nothing to take |
| https://biomimicry.net (Biomimicry 3.8) | Slider with serif text over a fisheye photo; hard to read. INSPIRATION.md 1.2 agrees |
| https://www.earthrise.studio | Rendered as a black screen with three words ("Play", "View", "View"): the site is video-first and shows nothing without it. A warning for us |
| https://www.coimbra-group.eu | Dated photo hero; only its "Intranet" link with a lock icon is of use (section 3) |
| https://emergencemagazine.org | Text read (stories grouped as Read, Listen, Watch), but both screenshots came out blank: content waits on scripts. INSPIRATION.md 1.1 no. 11 has a good capture |
| https://elifesciences.org/subjects/ecology | Clean but corporate; one idea kept: a subject page that opens with one illustrated banner and a two-line scope note |
| https://smashingconf.com/freiburg-2026/schedule | Day tabs ("Mon, 7th – Workshops", "Tues, 8th – Conference") are useful (section 3); the rest is promotional |
| The two current sites | https://redinternacionalbiomimesis.org was opened **once** (it rate-limits) and https://ri3-biomimicry-network.vercel.app once. Their full reading is in INSPIRATION.md sections 2 and 3 |

### Could not be opened, so not used as references

- https://asknature.org : bot check (HTTP 403) in the browser and in the plain fetch.
- Codrops (tympanus.net): bot check. Two articles found by search look relevant but were **not read**: "Crafting Nature Beyond Technology: A Project from Roots to Leaves" (4 Dec 2025) and "How to Build Cinematic 3D Scroll Experiences with GSAP" (19 Nov 2025). Builders with a normal browser can read them.
- CodePen full-page demos (403) and https://pmmathias.github.io/birdybird/ (timed out): their forum threads were read instead (section 4).
- Awwwards lists "On the Panthers Trail" under webgl, forest, scroll; the live site was not found.

---

## 2. Borrowings and guard rails per version

Each borrowing names its source. "(INSPIRATION.md)" means the source was studied by the other survey, not opened again here.

### v1 "Claro": regular scroll, multi-page, editorial, a calm reactive background

**Borrow**

1. **Gradient beside the text, never under it, like Stripe** ([screen](refs/stripe-gradient-beside-text.jpg)). One fixed full-viewport canvas behind everything; every reading block sits on an opaque paper panel (`#FAF7F0`) or a panel at 94 percent or more. The colour shows in the hero's margin, in the gutters and between sections, where it is free to move.
2. **A mesh-gradient shader built like Paper Shaders' "mesh gradient"**: five colour spots drifting on slow paths, `distortion` about 0.6, `swirl` about 0.1, grain 0.05. The pointer drags the nearest spot with heavy easing (move 4 percent of the remaining distance per frame); the scroll position blends the palette from one section's set to the next. Nature-toned stops, all tested for our ink: salvia `#DDE7D6`, liquen `#E8E4C9`, arcilla `#F0DCCB`, agua `#D5E6E8`, niebla `#E9EEF0`. Ink `#17231C` is 12.2:1 or better on each; forest green `#1E5A41` is 6.1:1 or better (computed for this sheet). Do not go darker than "musgo claro" `#CFDDBF`, where the small moss label colour `#4F6644` falls to 4.4:1.
3. **The statement hero in a large serif, like Una Europa**: one sentence that says what RI³ is and how many universities and countries, with a dashed underline on "biomímesis" linking to its definition.
4. **Section anatomy of the Biomimetic Sciences Institute** (INSPIRATION.md 1.1 no. 4): thin rule, uppercase eyebrow, serif title, a paragraph of three or four lines, one underlined link. Use it for every home section and every page head.
5. **A Publicaciones page shaped like Una Europa's Knowledge hub**: title left, purpose right; a search field; three category cards (Revista, Libros y memorias, Tesauro); then all items under two rows of filter pills (Tipo, Año or Núcleo). Each item: format prefix ("PDF —"), title, two lines, "Publicado 26 nov 2026", "Descargar (347 KB)". Rows follow Distill's three columns (INSPIRATION.md 1.1 no. 9).
6. **Paper entries with a plain-language summary, like SPUN's "Peer reviewed papers"**: mono date, title, three lines "en palabras llanas", then "Leer más". This is what makes the Revista usable by students and the curious public.
7. **Universities page like Universitas 21** ([screen](refs/u21-members-map-region-filter.jpg)): flat map on top, region checkboxes with counts at the left ("Europa (n)", "América Latina (n)", "Asia (n)", "Oceanía (n)", "África (n)"), a result count, then the list. Improve on it: link dot and row both ways, and keep each row to name, city, country and one line.
8. **Symposium programme like beyond tellerrand's schedule**: a date plate, an in-event sub-menu (Programa, Ponentes, Sede, Memorias), day headings, rows of time, title, speaker.
9. **Two-tier header like the Biomimicry Institute, with Una Europa's utility bar**: a thin top bar with "Portal de miembros · Acceder" and "ES / EN"; below it the main items.
10. **Núcleo tiles like Rewilding Europe's landscapes**: a line icon, the name, one line, one button; eight tiles on a ruled grid, no photos needed.

**Motion (GSAP)**: reveals only. Each block rises 20 px and fades in over 0.5 s, once, batched with `ScrollTrigger.batch`. No pinning, no smooth-scroll library, no parallax on text.

**Guard rails**

- Content is visible in the HTML and CSS before any script runs; GSAP sets the hidden start state itself, inside `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`. The Vercel draft failed exactly here: whole sections stay blank until scrolled (INSPIRATION.md section 2).
- Text never sits on the moving canvas. If a design calls for text over colour, put the panel under it.
- Reduced motion: the canvas draws one still frame and stops; no reveals; the pointer does nothing. A "Pausar fondo" button in the footer does the same for everyone (WCAG 2.2.2 applies to anything that moves for more than five seconds).
- The canvas is `aria-hidden`, has `pointer-events: none`, and a CSS gradient of the same colours sits behind it for no-WebGL and for the first paint.
- Performance: render the shader at half resolution (it is blurry by nature), cap the device pixel ratio at 1.5, pause the loop when the tab is hidden, and drop to the still frame on `Save-Data`. Target: no frame over 16 ms on a mid-range phone, Largest Contentful Paint under 2 s (budget in INSPIRATION.md section 5).
- Reading: body 18 px, line height 1.6, measure 60 to 75 characters, left aligned. Contrast 4.5:1 minimum for all text, checked against the darkest colour the panel can ever show through.
- Keyboard: skip link, visible focus ring, filters are real checkboxes and selects, the filtered state lives in the URL.
- Mobile: the map collapses to the region list first; the header becomes a menu button opening a full-screen list; no sideways scroll at 360 px (the draft has it).

### v2 "Micelio": one long scroll story over a growing network, dark and bioluminescent

**Borrow**

1. **Two doors on the first screen, like A Hidden Infrastructure** ([screen](refs/spun-hidden-infrastructure-two-doors.jpg)): bottom right, a small "Ir al mapa" and a large round accent button "Recorrer la historia". The title sits centred over the living network.
2. **Named chapters with their own addresses, like A Hidden Infrastructure's `/story/<chapter>`**: in our scroll version each pinned chapter is a `<section id>`; as it pins, `history.replaceState` writes `#red`, `#simposios`, `#nucleos`…, so any chapter can be shared and the back button is not polluted. A chapter menu lists them all by name in groups (La red, Lo que hacemos, Participa).
3. **A sticky chapter rail**: the same list as a thin vertical rail at the left edge with a marker that follows the scroll; the rail's items are links. Previous and next arrow buttons sit bottom right, as in the SPUN chapter view ([screen](refs/spun-story-chapter.jpg)), and move exactly one chapter.
4. **Chapter layout from the SPUN story**: a text column about 28 em wide on the left, on a solid near-black plate; condensed uppercase title; three short paragraphs with the key terms in bold; the network has the right two thirds to itself.
5. **The map of universities as its own view, with A Hidden Infrastructure's map furniture**: a legend plate top left (title, what a dot and a line mean, the counts), pill buttons bottom left ("Info", "Restablecer", "Ver como lista"), "Volver a la historia" bottom right. The panel-and-list arrangement of the Underground Atlas is described in INSPIRATION.md 1.1 no. 2.
6. **SPUN's discipline of colour and type**: near-black, warm white, one bioluminescent accent, a second accent for events only; mono uppercase for dates, places and coordinates. Tested values are in INSPIRATION.md, Direction 2 palette: loam `#15110E`, spore text `#F3ECDD` (16.0:1), lumen `#C8F25C` (14.6:1), lichen links `#62D2B5` (10.2:1), amber `#F0A04B` (8.8:1); re-computed here, they hold.
7. **Growth that follows the scroll, using the methods shown by Jason Webb and inconvergent**: compute the whole network once at load from a fixed seed (space colonization with the attractors bunched around each university, so the hyphae find them), store the segments in the order they were born, and draw the first N where N is scroll progress times the total. Scrolling back retracts it, every visitor sees the same network, and reduced motion simply draws all of it. Thick trunks run straight, tips wobble, a branch starts at about half its parent's width (inconvergent's rule).
8. **Counter lines like Climate TRACE**: "CONECTAMOS… n universidades", "EN… n países", "DESDE… 2017", each a small mono lead-in over a large figure, one per pinned step.
9. **People and members like SPUN's scientists grid**: square portrait, name, role, on one deep colour band; initials on a hypha-coloured disc where there is no photo.
10. **A plain caption under every moving picture, like Climate TRACE's charts**: one sentence saying what the network on screen is showing at that step.

**Motion (GSAP ScrollTrigger)**: each chapter pins for about one and a half viewport heights with `scrub`; the network's draw count and the camera pan are driven by the same timeline. Lenis is optional here and only for the wheel feel.

**Guard rails**

- The story is real HTML in document order. Without JavaScript the page is a normal long article with the chapter list as a table of contents; pinning is an enhancement.
- No scroll-jacking: native scroll, never `preventDefault` on wheel or touch, no snap that fights the reader. `Page Down`, `Space` and the arrow buttons must all work.
- Text always on a solid plate (`#15110E` or `#251E19`), never straight over lines that move. Lines passing behind a plate are fine.
- Pinned sections on phones: pin only if the chapter's text fits in the viewport height; otherwise let it scroll normally and keep the canvas fixed behind. Use `gsap.matchMedia` for the breakpoint.
- Reduced motion: no pinning, no pulses, the network fully drawn, the rail still works as a table of contents.
- Glow is cheap fake glow: draw the lines twice (wide and faint, then thin and bright) with additive blending, not a full-screen blur pass. Cap line segments at about 20,000 and the pixel ratio at 2; stop the loop when the canvas is off screen or the tab is hidden.
- The graph of universities always has a "Ver como lista" twin that is the default for keyboard and screen-reader users; nodes are real links laid over the canvas, so focus, hover and names come for free (INSPIRATION.md, Direction 2, interaction 3).
- Accent green on black is for labels, lines and buttons. Body text stays warm white. Never accent text on a paper panel.
- A "Pausar movimiento" control is visible from the first screen.

### v3 "Bosque": a three.js forest travelled by scroll, sections as clearings, day to night

**Borrow**

1. **Scroll moves the camera the way Dappled does**: the page scrolls natively; each frame the camera's position on its path eases toward the scroll progress (about 8 percent of the gap per frame). No wheel capture, so touch, keyboard and scrollbars all work.
2. **A stylised forest, not a realistic one**, choosing one of three proven looks: flat silhouette layers in haze (ecologie.fr, [screen](refs/ecologie-fr-valley-hero.jpg)), painted cutouts on planes in near, mid and far bands with one `InstancedMesh` per texture (Robert Riopel), or point-cloud foliage (Dappled). All three are light. The realistic route is not: the author of the Grassworks forest demo reports 11.7 MB of assets and 30 to 35 frames per second on an M1 Mac for about 500 instanced trees (forum post, section 4).
3. **Clearings named as places with a plain label, like Riopel's "The Grove · Selected work"**: "El mirador · Presentación", "La arboleda · Red de universidades", "El semillero · Núcleos", "El claro · Simposios", "La hojarasca · Publicaciones", "La hoguera · Contacto". The second half of each label is the ordinary menu word.
4. **Each tree stands for something, like Riopel's "each tree represents a project"**: in "La arboleda" every marked tree is a member university, grouped by region; choosing a name in the HTML list lights its tree and, at night, the hyphae that leave its roots.
5. **Text on plates like Dappled's "What we do" cards** ([screen](refs/dappled-text-over-forest.jpg)): a dark plate at 88 percent or more with a hairline border; warm white text; mono eyebrow, serif heading. With plate `#0C1812` at 0.88, text `#F4F1EA` keeps 11.5:1 even over pure white behind (computed here); at 0.82 it is 9.2:1. Do not go below 0.82 and do not rely on text shadow alone.
6. **Wayfinding lines between clearings, like Dappled's "Keep walking…"**: "Sigue caminando…", "Más adentro…", "Cae la tarde…", "Bajo tus pies…". They tell the visitor that scrolling is walking and that more is coming.
7. **Day to night tied to the sections, like Dappled**: the night window is computed from the DOM positions of two sections, so it survives any change of copy length. At dusk the light shafts fade, warm glints turn silver, motes start to pulse as fireflies. Our addition: at night the ground becomes translucent and the mycelium between the trees glows.
8. **"Saltar el paseo" and an honest loader, like Riopel's "Skip the walk" and "Lighting the lanterns"** ([screen](refs/riopel-readable-while-loading.jpg)): a fixed button bottom right that switches to the reading layout (v1's), and one line of status while the scene loads. The text is readable the whole time.
9. **The hero wordmark inside the scene, like ecologie.fr**: "RI³" or "Biomímesis" as a huge word between two tree layers, with a floating pill header (logo, search, "ES / EN", "Acceder") over it.
10. **The last clearing is the contact form, like Dappled's dusk scene** ([screen](refs/dappled-dusk-contact-form.jpg)), but with the form on a solid plate, visible labels, and chips for the motive.

**Guard rails**

- Section content is DOM text above the canvas; nothing readable is drawn inside WebGL. The canvas is `aria-hidden` and decorative. Focus order is the document's.
- A first-class reading mode: chosen automatically for `prefers-reduced-motion`, no WebGL, `Save-Data` or a failed frame-rate check (average frame over 28 ms in the first two seconds), offered to everyone through "Saltar el paseo", and remembered. In this session two of the three forest sites did not finish drawing under software rendering; the ones whose text did not depend on the scene were still usable.
- First paint is static HTML with a still image of the forest; `three` is loaded with `import()` afterwards. One `InstancedMesh` per tree type, a tree count around 300 to 600, exponential fog to hide the far edge (so no far geometry is needed), pixel ratio capped at 1.5 on phones and 2 on desktop, no real-time shadows, no full-screen post-processing on phones.
- Split instanced trees into a few clusters rather than one mesh for the whole world: one `InstancedMesh` has one bounding sphere, so a world-sized one is never culled (lesson reported in the instanced-forest forum thread, section 4).
- Fireflies and motes are one `THREE.Points` object, animated in the vertex shader; at most a few hundred. No flashing: brightness changes are slow (a pulse of two seconds or more).
- Day and night both need tested text colours. Simplest rule: plates are always dark, so the same warm white works in both.
- No sound by default; if any is added, a visible switch and a credit for the recordings (ecologie.fr lets visitors turn its ambience off and credits its sound library).
- Phones: a shorter path, fewer trees, a fixed field of view that suits portrait, and a camera that never rolls or bobs (motion sickness). Keep the walk under about eight screen heights in total.
- Keyboard: `Tab` reaches every link in order, and focusing a link scrolls the walk to its clearing; `Page Down` and `Space` advance as on any page; a "clearings" menu lists the six places as anchors.

---

## 3. Patterns for the hard parts all three share

### 3.1 Universities by region: a map or list that reads well

- **Baseline (all versions): the list is the content, the map illustrates it.** Universitas 21 shows the minimum: a flat map with dots, region checkboxes with counts, a result count, a list ([screen](refs/u21-members-map-region-filter.jpg)).
- **Order**: regions as headings in the order Europa, América Latina, Asia, Oceanía, África; inside each, by country then name. Each row: name (link to the university), city and country, role in the network (coordinadora, miembro, sede de simposio), the núcleos it takes part in.
- **Link both ways**: hovering or focusing a row highlights its dot; choosing a dot scrolls to and highlights its row. Dots are `<a>` elements with the university's name.
- **A panel beside the map**, as in the Underground Atlas (INSPIRATION.md 1.1 no. 2): one sentence, one big number, the filters, then the list.
- **Fallback without a map**: Una Europa's typographic member list with rows that open (INSPIRATION.md 1.1 no. 7), built with `<details>`.
- **Per version**: v1 a flat Equal Earth map as an SVG made at build time with `d3-geo`; v2 the same data as a node-and-hypha graph with a "Ver como lista" switch; v3 marked trees in "La arboleda" with the same HTML list beside them.
- **Avoid**: dots with no names; a map that needs dragging to find Oceania; one paragraph per member in the list; colour as the only sign of region.

### 3.2 Publications and events archive with filters

- **Publications**: Una Europa's Knowledge hub for the page (search, category cards, filter pills, "Load more"), Distill's row for each item (INSPIRATION.md 1.1 no. 9), SPUN's plain-language summary for papers. Filters: Tipo (Revista, Libro, Memorias, Tesauro, Artículo), Año, Núcleo, Idioma. Show the count ("24 resultados") and keep the filter state in the URL.
- **Events**: Santa Fe Institute's tabs Próximos, En curso, Pasados with type checkboxes (INSPIRATION.md 1.1 no. 6), and the Biomimicry Institute's card that starts with date and time. Meta line in Climate TRACE's form: "SIMPOSIO – nov 2025 – Resistencia, Argentina".
- **Rules**: filters are real form controls; the list is server-rendered and filtered in place; an empty result says so and offers "Quitar filtros"; every item has its own page and address; PDFs show format and size before the click.
- **Avoid**: posters as the only source of an event's facts (the WordPress site does this; INSPIRATION.md section 3, point 5); infinite scroll; carousels of covers.

### 3.3 An event page with a programme timetable

- **Head**: a date plate as on beyond tellerrand (dates, year, city, venue), the theme as the title, and four facts as text: when (with time zone), where or the online link, language, how to register.
- **Sub-menu inside the event**: Programa, Ponentes, Sede, Memorias y fotos.
- **Timetable**: day tabs when there are several days (SmashingConf labels them "Mon, 7th – Workshops"), then rows of time, title, speaker and affiliation, room. Breaks as lighter rows. For parallel sessions use a real `<table>` with the rooms as column headers on desktop, and on phones stack by time with the room as a label. Times in the venue's zone with the visitor's local time beside it, from `Intl.DateTimeFormat`.
- **Extras**: "Añadir al calendario (.ics)", the programme PDF as a download with its size, the poster as an image with a full text alternative.
- **Avoid**: a timetable as an image or only as a PDF; times with no zone for online sessions (the current site lists "15:00 h (Madrid)", which is right: keep doing that).

### 3.4 A small members' portal entry

- **Where**: a thin utility bar above the header, as Una Europa does ("Una.Connect [Intranet] … Log in"): for us "Portal de miembros" at the left or right end and "Acceder". Universitas 21 puts "Login" in a small upper row; the Coimbra Group uses "Intranet" with a lock icon.
- **What it opens**: one plain sign-in page that says who it is for and how to get access ("¿Eres miembro y no tienes acceso? Escribe a coordinación"). No sign-up form in the public site.
- **Rule**: visible on every page, never louder than the main menu, and labelled in words, not only a lock icon.
- How to build the protected part on a static site: INSPIRATION.md section 5, "A light members' portal".

### 3.5 A contact form

- **Fields**: nombre, correo, institución, país, motivo as chips or radio buttons (Unirme a la red, Proponer publicación o evento, Prensa, Otro), mensaje, consent. Dappled's form shows the chip idea and the "optional" mark on the phone field ([screen](refs/dappled-dusk-contact-form.jpg)).
- **Rules**: visible labels above the fields (not placeholders), one column, errors in text beside the field, a confirmation in a live region, the address also printed as text for people who prefer their own mail program. The form sits on a solid surface in all three versions.
- Delivery, spam protection and DNS notes: INSPIRATION.md section 5, "Contact form".

### 3.6 A language switch (ES / EN)

- **Form**: the words "ES / EN" in the header, current one marked with `aria-current="true"`; no flags. Seen: SPUN and Una Europa use an "EN" dropdown (fine for five languages, one click too many for two); Riopel and ecologie.fr put language names in the footer (too hidden for us); the Vercel draft shows "ES EN PT IT" inline (right place, but IT is marked beta and EN is only partly translated; INSPIRATION.md section 2).
- **Behaviour**: language in the path (`/es/…`, `/en/…`, as SPUN's `/es` and `/fr`), the switch keeps you on the same page, `hreflang` alternates in the head, no redirect by location. Missing translations show the Spanish with a note rather than disappearing.
- Full rules: INSPIRATION.md section 5, "Bilingual ES / EN".

---

## 4. Technique pointers

Everything here is free to use. Licences were read from the repository's licence file or GitHub's licence field on 3 December 2026 unless marked otherwise.

### Scroll: pinning, scrubbing, smooth scroll

| What | Link | Licence and notes |
|------|------|-------------------|
| GSAP ScrollTrigger (pin, scrub, batch, snap) | https://gsap.com/docs/v3/Plugins/ScrollTrigger/ | GSAP "standard no-charge licence": free, including commercial sites and every plugin, but **not open source** (Webflow owns it; it may not be used inside no-code animation builders). https://gsap.com/community/standard-license/ |
| `gsap.matchMedia()` for reduced motion and breakpoints | https://gsap.com/docs/v3/GSAP/gsap.matchMedia%28%29/ | Wrap every animation in `(prefers-reduced-motion: no-preference)` |
| Lenis smooth scroll | https://github.com/darkroomengineering/lenis | MIT. Keeps native scroll, so `position: sticky` and ScrollTrigger keep working. `respectReducedMotion` is on by default (leave it). Set `anchors: true` or anchor links stop working. CSS scroll-snap is not supported with it. With GSAP: `lenis.on('scroll', ScrollTrigger.update)`, drive `lenis.raf(time * 1000)` from `gsap.ticker`, and `gsap.ticker.lagSmoothing(0)` |
| Scrollama (step triggers with IntersectionObserver) | https://github.com/russellsamora/scrollama | MIT. A lighter choice than GSAP if v2 only needs "chapter entered" events |
| CSS scroll-driven animations | https://developer.mozilla.org/en-US/docs/Web/CSS/animation-timeline | Native; use for the chapter rail marker with an IntersectionObserver fallback |
| View Transitions between pages (v1) | https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API | Native; does nothing where unsupported |

Opinion: v1 uses ScrollTrigger for reveals only and no Lenis. v2 uses ScrollTrigger pinning with scrub; Lenis optional. v3 needs neither Lenis nor pinning: read `scrollY`, ease a progress value in the render loop, place the camera.

### three.js forest (v3)

| What | Link | Licence and notes |
|------|------|-------------------|
| three.js | https://github.com/mrdoob/three.js | MIT |
| `InstancedMesh` | https://threejs.org/docs/#api/en/objects/InstancedMesh and examples https://threejs.org/examples/webgl_instancing_scatter.html , https://threejs.org/examples/webgl_instancing_performance.html | One draw call per tree type. Split into clusters so culling works |
| Fog | https://threejs.org/docs/#api/en/scenes/FogExp2 and the manual page https://threejs.org/manual/#en/fog | Exponential fog in the sky colour hides the far edge and gives depth for free; change its colour and density between day and night |
| Camera path | https://threejs.org/docs/#api/en/extras/curves/CatmullRomCurve3 and https://threejs.org/examples/webgl_geometry_spline_editor.html | `curve.getPointAt(progress)` for position, a second curve or a point slightly ahead for `lookAt` |
| Fireflies and motes | https://threejs.org/docs/#api/en/objects/Points , https://threejs.org/examples/webgl_points_sprites.html , https://threejs.org/examples/webgl_points_billboards.html | One `Points` object, per-point phase attribute, pulse in the vertex shader, additive blending, `depthWrite: false` |
| Mycelium lines underground | https://threejs.org/examples/webgl_buffergeometry_drawrange.html and https://threejs.org/examples/webgl_lines_fat.html | `LineSegments` with `geometry.setDrawRange(0, n)` to grow by scroll; fat lines only for the few main trunks |
| Sky and bloom (desktop only) | https://threejs.org/examples/webgl_shaders_sky.html , https://threejs.org/examples/webgl_postprocessing_unreal_bloom.html | Bloom is a full-screen pass: skip it on phones and fake the glow with a second, wider, fainter line |
| Level of detail | https://threejs.org/docs/#api/en/objects/LOD , https://threejs.org/examples/webgl_lod.html | Or do it in the vertex shader, as the thread below does |
| EZ-Tree, a procedural tree generator | https://github.com/dgreenheck/ez-tree | MIT (GitHub's field; the code was not run here). Generate four to six tree shapes at build time, export, instance them |
| Dappled: how it was made | https://discourse.threejs.org/t/dappled-take-a-stroll-through-my-3d-australian-forest-concept-website/93977 | A post, not code. Forest as a 42 m treadmill loop; everything drawn as points; custom shaders per subsystem; night timed from two DOM sections; the author reports 8 ms frames |
| ecologie.fr: how it was made | https://discourse.threejs.org/t/ecologie-fr-a-scroll-driven-valley-of-silhouettes-in-plain-three-js/96218 | A post, not code. Plain three.js, camera pulls back from one fir then crosses the valley |
| A portfolio you walk through (Riopel) | https://discourse.threejs.org/t/a-portfolio-you-walk-through/96904 | A post, not code. Every cutout painted with Canvas 2D at load (no texture files); four greyscale layers packed in one RGBA texture (silhouette, warm emissive, bioluminescence, bark); one `InstancedMesh` per texture in near, mid, far bands; one sky shader |
| Procedural instanced forest | https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610 | The author states the CodePen code is MIT (the pens themselves could not be opened here). Two draw calls (bark, leaves); distant leaves culled in the vertex shader; per-tree CPU culling took an old iPhone from about 15 to 60 frames per second. A port, https://github.com/pmmathias/birdybird (MIT, licence file read), draws 2,800 trees in 8 draw calls |
| Forest environment with WebGPU (Grassworks) | https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126 | A post; use it as the cost of realism: about 500 instanced trees, fake light shafts as one instanced mesh, 11.7 MB, 30 to 35 frames per second on a base M1. The light-shaft trick is worth taking; the rest is too heavy for us |

### Growing networks (v2, and v3 underground)

| What | Link | Licence and notes |
|------|------|-------------------|
| Space colonization, the original papers | https://algorithmicbotany.org/papers/colonization.egwnp2007.html (trees) and https://algorithmicbotany.org/papers/venation.sig2005.html (leaf venation) | Published method; implement it yourself: scatter attractors, each tip steps toward the mean direction of the attractors near it, attractors that are reached are removed. About 150 lines |
| Space colonization experiments in JavaScript | https://jasonwebb.github.io/2d-space-colonization-experiments/ and https://github.com/jasonwebb/2d-space-colonization-experiments | **CC BY-NC-SA 4.0** (licence file read): non-commercial and share-alike. Study it, do not copy it into the project. Its README lists further references |
| Hyphae | https://inconvergent.net/generative/hyphae/ and https://github.com/inconvergent/hyphae | MIT (GitHub's field); the code is Python, the page explains the rule in four paragraphs |
| Physarum (slime mould) transport networks | https://cargocollective.com/sagejenson/physarum | An explanation of the agent model, described in INSPIRATION.md 1.1 no. 12. Heavier than space colonization; use only if a version wants the network to keep rewiring itself |
| Force layout for the university graph | https://d3js.org/d3-force , https://github.com/d3/d3-force | ISC. Run it once at build time and freeze the positions |

Recipe shared by v2 and v3: seed the random generator; grow at load; keep segments in birth order with a width; draw the first `progress × total`; never grow per frame after that.

### Shader gradient backgrounds (v1)

| What | Link | Licence and notes |
|------|------|-------------------|
| Paper Shaders | https://shaders.paper.design/mesh-gradient , https://github.com/paper-design/shaders | Apache-2.0 (GitHub's field). The page shows the React package `@paper-design/shaders-react`; the repository describes itself as zero-dependency canvas shaders, so a plain-JS use should exist: check the README. Keep the licence notice if used |
| mesh-gradient | https://github.com/mikhailmogilnikov/mesh-gradient | MIT. Small, pauses off screen |
| gradient-gl | https://github.com/metaory/gradient-gl | MIT. Seed-driven, deterministic |
| Writing our own (recommended: about 60 lines of GLSL) | The Book of Shaders, fractal noise: https://thebookofshaders.com/13/ ; Inigo Quilez on domain warping: https://iquilezles.org/articles/warp/ and on cosine palettes: https://iquilezles.org/articles/palettes/ | Articles to learn from; write the shader ourselves. One full-screen triangle, uniforms `uTime`, `uPointer`, `uScroll`, five `vec3` colours; warp the coordinates with two octaves of noise; mix the colours by distance to five moving points |
| OGL, a minimal WebGL helper | https://github.com/oframe/ogl | Licence **not confirmed** here (no licence field on GitHub, no file at the path tried): check before use. Plain WebGL is enough for one full-screen shader |
| ShaderGradient | https://github.com/ruucm/shadergradient | Licence **not confirmed** here (search results say MIT; no licence file found at the path tried). React and three.js based: heavier than we need |

### Maps

| What | Link | Licence and notes |
|------|------|-------------------|
| d3-geo | https://d3js.org/d3-geo , projections https://d3js.org/d3-geo/projection and https://d3js.org/d3-geo/azimuthal | ISC (licence file read). `geoEqualEarth` for a flat map, `geoOrthographic` for a globe. Render to SVG at build time for v1 |
| World outlines | https://github.com/topojson/world-atlas with https://github.com/topojson/topojson-client | world-atlas ISC; the data is Natural Earth, public domain (https://www.naturalearthdata.com/about/terms-of-use/). The 110 m files are small (on the order of 100 KB; check the one chosen) |
| MapLibre GL JS with a PMTiles basemap | https://github.com/maplibre/maplibre-gl-js , https://github.com/protomaps/PMTiles | Both BSD-3-Clause (licence files read). What A Hidden Infrastructure uses (INSPIRATION.md 1.1 no. 3). Only worth it if a version wants a zoomable street-level map; for dots on a world map it is overkill |
| three-globe | https://github.com/vasturiano/three-globe | MIT (GitHub's field; not tried here). Arcs and points on a three.js globe, if v2 or v3 wants one |

### Accessibility and motion

- Reduced motion: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion and https://web.dev/articles/prefers-reduced-motion
- Pause, stop, hide (anything moving for more than five seconds needs a control): https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
- Animation from interactions: https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- Contrast minimum: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- Tabs pattern (for Próximos / Pasados and day tabs): https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
- IntersectionObserver (pause loops off screen, scroll-spy): https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
- Popover API (glossary definitions): https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
- Localised versions and `hreflang`: https://developers.google.com/search/docs/specialty/international/localized-versions
- Self-hosted open fonts: https://fontsource.org (font choices with Latin Extended coverage are proposed in INSPIRATION.md section 4)

---

## 5. Verified and not verified

**Verified in this step (3 December 2026)**

- All 14 references in section 1 were opened in a headless Chromium and at least one screenshot of each was looked at. Eight of those screenshots are kept in `refs/` (JPEG, 1400 px wide, 66 to 278 KB).
- A Hidden Infrastructure: the landing, one chapter and the map page were opened; the chapter addresses were read from the page's own links.
- Licences marked "licence file read": Jason Webb's experiments (CC BY-NC-SA 4.0), d3-geo (ISC), birdybird (MIT), PMTiles and MapLibre (BSD-3-Clause). Licences marked "GitHub's field" come from GitHub's public repository data: Lenis, three.js, mesh-gradient, gradient-gl, d3-force, world-atlas, EZ-Tree, Scrollama, hyphae, three-globe, Paper Shaders. GSAP's terms were read on its licence page.
- Every link in section 4 answered HTTP 200 on the day, except where a note says it could not be opened.
- Contrast figures in section 2 were computed with the WCAG formula for this sheet.

**Read, not seen**

- The forest scene of robertriopel.ca and the globe of A Hidden Infrastructure's map did not draw in the headless browser. Their descriptions come from the page's HTML and, for Riopel, from the author's forum post.
- The techniques and performance numbers for Dappled, ecologie.fr, Riopel, the instanced forest and the Grassworks demo are the authors' own statements in their three.js forum posts. Neither the Grassworks demo nor the CodePen forests were run here.
- Everything attributed to INSPIRATION.md was studied by the other quest, not re-opened here, except where a site also has a row in section 1.

**Not verified**

- The three.js manual page for fog (a hash route; the site answered, the page itself was not read).
- Whether Paper Shaders ships a plain-JS package, and the licences of OGL and ShaderGradient.
- Frame rates of any of this on real phones: only prototypes will tell.
- No award-level site with a growing mycelium as its scroll story was found beyond A Hidden Infrastructure; searches of Awwwards and Codrops for one came back empty or blocked. v2 is therefore built mostly from that one story plus the growth algorithms.

**Open questions for the owner** (those in INSPIRATION.md section 6 still stand)

1. The list of member universities with city and country, and which hosted a symposium: all three versions need it for the map, the graph and the grove.
2. For v3, which of the three forest looks (silhouettes, painted cutouts, points) fits the network's taste; this decides the art work.
3. Whether any sound is wanted in v3.
