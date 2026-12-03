# Sources

Where each part of `src/shared/content/es.json` and `en.json` came from, what was left out and why, and what is doubtful. Written on 2026-12-03.

## What was read

1. **The WordPress site** https://redinternacionalbiomimesis.org, through its public REST API (47 published pages, 575 media items) and the public pages themselves. Only pages with status `publish` were used. Nothing was read while logged in, and no user account, e-mail of a user, plugin list or credential was copied.
2. **The PDFs the site links to**: the journal issues, books, proceedings and programmes in the media library, and four files on Google Drive linked from the journal and thesaurus pages. Facts such as dates, editors, ISBNs and affiliations were read from the PDFs themselves.
3. **The owner's two files**: the poster `WhatsApp Image 2026-11-05 at 07.54.12.jpeg` and `AMASSUNU_Jornada_Mar_Cantabrico_Portada_y_Programa_EU_ES.pdf`.
4. **The owner's outline** of the new site (presentation letter, universities by region, publications, symposia with glossary, journal, books and affiliates, members, portal, contact form).
5. **The harvest spider's notes** (`research/wordpress/content.md` and `research/attachments/evento-mar-cantabrico.json` in the other worktree), used only to cross-check: the 48 logo identifications, the event programme and the two stream addresses agree with what was read here independently.

The English text is a translation made for this site. The Spanish text is condensed from the sources: repetition and filler were cut, obvious typos fixed, and no fact, name, date, number or quote was added.

## Section by section

| Section | Source |
| --- | --- |
| `meta` | Site title and name; e-mail from the owner's brief (the WordPress pages do not print it); Facebook link from the Xalapa page; YouTube link from the Barcelona page. `issn` from the journal's own PDFs. |
| `hero` | Written from the owner's outline. The regions it names are those of `universities`. |
| `biomimesis` | Pages "Biomímesis" (home), "Qué es" and "Casos de éxito". The three principles (model, measure, mentor) are named in the Tesauro's prologue; their one-line texts are sentences from "Qué es" and "RED". |
| `network` (lede, body) | Page "RED". |
| `network.origin` | Page "Origen"; the second paragraph adds the account in the Xalapa page ("Antecedentes"). The timeline is assembled from the symposium pages, the PDFs and the event files. |
| `network.whatWeDo` | Pages "Qué hacemos" and "Núcleos" (the six areas of work). The old page said "two symposia and a third in progress, two books"; this was updated to what the data shows (five symposia, the journal, the thesaurus). |
| `network.ceiba` | Page "CEIBA". |
| `network.founders`, `members.people` | Page "Miembros RI3" (names, portraits, groups). Biographies: the older page "Miembros" (2019-2021) and the page "Fundadores RI3" (Hernando Bernal). Institutions and countries: see "People" below. |
| `members.institutions` | The logo wall "Asociados RI3" on the page "Miembros RI3": 48 logos, each identified by looking at it. |
| `universities` | Built from `members.institutions` (universities and research centres with a known country) plus eight institutions documented elsewhere; see "Universities" below. |
| `nuclei` | The eight nucleus pages and the page "Núcleos bioinspirados" (Em-InnoBio); the older page "Arte y cultura bioinspirada"; the Tesauro's article about the Network (pp. 343-354) for the facts about RIRES, the agroforestry seminar, the student course and the philosophy nucleus; Revista n.º 12 for the design nucleus. |
| `publications` | Pages "Publicaciones", "Revista de Biomímesis", "Revista Nº 13", "Tesauro de Biomímesis"; each PDF's front matter for dates, editors, ISBN and page counts. Covers are the first page of each PDF. |
| `glossary` | The Tesauro de Biomímesis, Tomo I (April 2022): one term per article (30), each definition condensed from that article's own abstract. The site itself has no glossary. |
| `events.symposia` | Pages "Simposio Leticia", "Simposio Cobija", "Simposio Xalapa", "Simposio Barcelona" and the home page (V Simposio); the Leticia proceedings, the Barcelona programme (eight images), and the V Symposium programme and book of abstracts. |
| `events.courses` | Pages "Primer Curso Internacional", "Curso de Verano ODS", "Eventos educativos"; the course's executive summary and the UPV/EHU programme PDF. |
| `events.activities` | Home page blocks and their posters; page "Día Internacional de la Madre Tierra". |
| `events.featured` | The owner's poster and PDF; see "The Cantabrian Sea event" below. |
| `harmony` | Page "Armonía con la Naturaleza" and "Día Internacional de la Madre Tierra". |
| `contact` | Page "Contáctanos" (form fields) and the "Instituciones adscritas" text (how to join). The topics list is new, for the form's select. |
| `portal` | New. All of `portal.demo` is invented sample data, labelled as such. |
| `ui` | New. |

## The Cantabrian Sea event: how the date was resolved

The poster says "9 NOV, lunes" without a year. The year is **2026**, so the date is **2026-11-09**:

- the PDF's cover prints "2026 · Salida de campo y jornada de conferencias y coloquio";
- both files print "Programa de Bonos Agenda 2030 – Convocatoria 2026";
- 9 November falls on a Monday in 2026 (and 7 November, the field trip, on a Saturday); in 2025 it is a Sunday and in 2027 a Tuesday;
- the poster file is dated 2026-11-05.

The two stream addresses were read from the QR codes on the programme: EHUtb (`hlsplayer.net/embed?...ehutb-strm3-pro.ehu.eus/live/canal1/playlist.m3u8`) and Google Meet (`meet.google.com/izp-dzwh-jjx`, also printed). The event is over, so both links are probably dead now: keep them as a record or hide them.

The 14 logos in `public/media/events/cantabrico/` were taken out of the PDF as separate images with their own transparency, not cropped from the picture. `cantabrico-poster.jpg` and `cantabrico-cover.jpg` are the PDF's two pages rendered at 1800 px, which is sharper than the WhatsApp picture and shows the same programme. The PDF itself is copied unchanged.

The English titles of the talks are translations; the Basque titles (`titleEu`) are copied from the programme.

## People

- The current page lists 35 founders, 85 active members and 3 honorary members. Two entries were merged, leaving **121**: "Echeverría Adriana Inés" and "Adriana Inés Echeverría" (two cards for one person), and "José Luis Porcuna" (active) with "José Luis Porcuna Coto" (honorary; kept as honorary).
- The page gives only names and portraits. **Institution** and **country** were filled only where a source states them (51 and 63 people): the older member pages, the editorial committees printed in the journal and the Tesauro, the committees of the V Symposium, the Barcelona and V Symposium programmes, the 2026 poster, and the portrait file names (for example "…-Universidad-Federal-de-Roraima"). Everyone else has `null`.
- **`focus`** (11 people) is the research line printed on the older page "Miembros RI3 Instituciones". That page's name cards are empty on the live site, so each line was paired with its person following the harvest notes (which read the cards' data) and checked against the degree printed beside it.
- **Carlos Hugo Sierra** is named as a co-initiator in "Origen" and has a biography on the 2019 page, but he is not on the current members page. He is kept in the origin text and not listed as a member.
- **Hernando Bernal Zamudio**: the 2021 biography calls him president of AMASSUNU; the November 2026 programme names Carlos García-Gáfaro as president. The presidency was left out of the biography and given to Carlos García-Gáfaro as his role.
- **Paulette Bynoe**: her portrait file is named "University of Guyana". The owner's note says Guyana and Suriname are not part of the network, so her institution and country are left empty and Guyana appears nowhere. See "Questions".

Spellings changed from the members page, each backed by another source:

| On the page | Used here | Why |
| --- | --- | --- |
| Erika Llanos Rizzo | Ericka Llanos Rizzo | CEIBA page, 2019 page, portrait file |
| Ibone Ametzaga Orue | Ibone Ametzaga Arregi | journal committees, Tesauro, 2026 poster ("Arregui") |
| Nicolas Jiménez Iguaran | Nicolás Jiménez Iguarán | 2019 page |
| Marta Orozco Cardenas | Martha Orozco Cárdenas | Leticia page, 2019 page |
| Vanessa Hansson de Oliveira | Vanessa Hasson de Oliveira | page "Día de la Madre Tierra" |
| Caterina Melé | Caterina Mele | journal and Tesauro |
| Nidia Hasson | Nidia Hansen | Revista n.º 3 and n.º 13, and the "Nidia Hansen Studio" logo |
| Jaehwean Shim | Jaehwan Shim | his article in Revista n.º 10 |
| Siorda Vásquez Xochitl | Xóchitl Siordia Vásquez | Barcelona and V Symposium programmes |
| Andrea Faviana Somoza Norton | Andrea Fabiana Somoza-Norton | her Tesauro article |
| Hitoma Zafiama | Hitoma Safiama | Leticia page |
| Gelson Pedrosi Fillho | Gelson Pedrosi Filho | spelling |
| Josep Antoni Gari, Pere Monrras Vinyes, Fernando Carvalho Dantas, Luisa Cagica Carvalho | Josep Antoni Garí, Pere Monràs Vinyes, Fernando Antônio Carvalho Dantas, Luísa Cagica Carvalho | journal and Tesauro |
| Accents only | Gloria Marlene Díaz Muñoz, Carmen Sanfrancisco Millán, Mercedes Mejía Leudo, Manuela Gálvez Serna, Germán Morales Zúñiga, Jesús Hamilton Ortiz, Lucía Gallego Andrés, Antonio Bolívar | |

"Miren Onaindia Onalde" is kept as the page spells it, though the surname may be "Olalde".

## Universities

- 37 of the 46 institutions on the map are universities and research centres from the logo wall (`basis: "associate"`). Cities, coordinates and web addresses were added from general knowledge; the addresses were checked to resolve, except eight that this computer could not verify over HTTPS (INECOL, Uniandes, UNAD, IPS, UNI, Tolima, ITM, and UNAM/UNAP/Javeriana/UAO/UAP which refuse automated requests).
- Seven come from a listed member's stated affiliation (`basis: "member"`): Universidad de Tarapacá (Chile), Universidade do Estado da Bahia, Universitat Politècnica de Catalunya · ETSAB, Universidad Veracruzana, Université Jean Moulin Lyon 3, University of Leeds, and Hankuk University of Foreign Studies (South Korea).
- **Asia** rests on one documented case: Jaehwan Shim, research professor at the Institute of Latin American Studies of Hankuk University of Foreign Studies (Revista n.º 10). Two other members with Korean names have no stated affiliation.
- **Australia**: La Trobe University, through Freya Mathews's keynote at the V Symposium and her article in Revista n.º 5 (`basis: "speaker"`). The associate "Nidia Hansen Studio" is in Perth but is not a university, so it is in `members.institutions` only.
- **Equatorial Guinea**: Universidad Nacional de Guinea Ecuatorial, on the scientific committee of the V Symposium (`basis: "committee"`).
- **Mozambique**: named in the owner's outline; no institution or person from Mozambique appears in any source read. It is on the map as `pending: true` with an empty list.
- **United States**: five or six members are at US universities (Cal Poly Pomona, Arizona State, Angelo State, UC Riverside, University of San Diego). The owner's outline does not list North America, so these stay in the members list and are not on the map.
- Two associates have no country because none is stated: Plataforma Biomímesis and SUEXPANSION. "Fundación Indígena Nɨmaira" is probably Colombian (the name is Murui) but no source says so.
- The 2019 page "Instituciones adscritas" listed nine universities with a contact person each; all nine are among the 48 logos except the University of California, Riverside.

## Doubts and contradictions in the sources

1. **V Symposium, Resistencia or Corrientes.** The WordPress home page says only "Facultad de Arquitectura y Urbanismo, Universidad Nacional del Nordeste, 12, 13 y 14 de noviembre de 2025", with no city. The programme PDF gives the in-person venue as "Salón de la Reforma, Facultad de Ingeniería, 1.º piso, Universidad Nacional del Nordeste, Las Heras 727 – Resistencia, Chaco", and the book of abstracts and the photo contest call both say "Resistencia (Prov. del Chaco, Argentina)". Corrientes appears in two places only: the caption of a stock-like photo in the media library ("Costanera de Corrientes – Argentina", attached to the home page) and the imprint of the 2026 book ("Corrientes: Ediciones del ITDAHu"). The content says **Resistencia**; the Corrientes photo was not used.
2. **"Control de flujos" talk: 2027 or 2026.** The home page and the poster both print "29 de octubre de 2027". The poster was uploaded on 7 October 2026 and a copy is named "new-event-oct-2026", so 2026 is likely. The date is stored as printed (`2027-10-29`) with `dateDoubt: true`.
3. **ISSN.** Issues 1, 2, 3 and 7 print 2938-0944; issue 13 and its web page print 2038-0944, which fails the ISSN check digit. The content uses **2938-0944**.
4. **Founding year.** "Origen" says the Network was founded in 2015; the Xalapa page says it was created in 2016 in Leticia. Both are kept: proposed and first funded in 2015, constituted at the I Symposium in 2016.
5. **I Symposium year.** The site and the proceedings say 27-29 April 2016; the harvest notes that the IV Symposium concept note says 2017. 2016 is used.
6. **CEIBA.** Its page says it opened "during the II Symposium held in 2018"; the II Symposium was on 1-7 April 2019. The content says it opened during the II Symposium, without the wrong year.
7. **"3.8 millones de años"** on the design nucleus page is a slip for 3,800 million (the other pages say 3,800 and 3,850 million); corrected.
8. **Issue 1 of the journal** exists in two versions: March 2022 (149 pages, in the media library) and April 2022 (156 pages, with ISSN, on Google Drive and linked from the journal page). The April version is the one described.
9. **"Biomímesis. Vol. I: Ciencia y cultura"** prints ISBN 978-84-09-40465-0, which is the Tesauro's ISBN. It was left out (`isbn: null`). The year 2024 for volumes I and II and for "Experiencias de regeneración biomimética" is the year the PDFs were made and published on the site; the books do not print one.
10. **"Fragmentos de un universo gaudiniano"** is the title on the book; the site calls it "Fragmento de un universo gaudiano".
11. **Injected text.** The "Volumen 1" block of the page "Revista de Biomímesis" contains two sentences about a drug ("Neurontin") with a link to an outside site. They have nothing to do with the journal and look like spam inserted into the page; they were left out. Worth removing from WordPress and checking how they got there.
12. **Two archives named `wordpress.zip` and `wordpress-1.zip`** (13 MB and 10 MB, December 2019) are public in the media library. They were not downloaded. If they are site backups they should not be public.

## Left out, and why

- **Theme demo material**: products, "Home Group", jewellery pages, placeholder images, lorem ipsum, the shop.
- **Pages with no content of their own**: "Revista de Biomimesis" (old), "Memorias Simposios", "Otras publicaciones propias", "Recopilación Biomimesis", "Artículos Revista y Libros", "Documentos Biomimesis", "Publicaciones miembros RED", "Cursos de Verano", "Eventos educativos" (only a programme link, used), "Home RI3 Biomimesis" (old home), "Revista de Biomímesis Nov 2022" (same as issue 2).
- **"Miembros RI3 Instituciones"** and **"Fundadores RI3"**: their team widgets come out empty on the live site; only the text that does appear was used.
- **Three nuclei have no text on the site**: Salud y Neurociencias, Plataforma Internacional Estudiantil and Filosofía Biomimética. They carry a one-sentence summary built from other sources and nothing else.
- **Stock pictures** used as decoration on the old site (hands, hikers, tiger, chameleon, a businessman, Barcelona postcards). The Amazon river, Cobija bridge and Xalapa pictures used on the symposium cards were kept; their origin is not stated.
- **Videos** are linked, not copied: the three days of the Barcelona symposium, the UN broadcast of 22 April 2022, and four third-party videos. Two videos embedded on most old pages (YouTube ids `LbiXrCntfDE` and `c0yt0x_GTIE`) could not be looked up on YouTube and were dropped.
- **Access details of past online events** (Zoom links and passcodes) were not copied.
- **Personal e-mail addresses** printed in PDFs and on one page were not copied. Only `coordinacion@redinternacionalbiomimesis.org` appears in the content.
- **Calls and forms of the 2023 symposium** (ten .docx files), a .pptx presentation, a video clip and two archives are listed in the manifest but not used.

## Documents

`content/docs-manifest.json` lists all 102 documents found. 26 are copied into `public/docs` (59.4 MB; the largest is 9.6 MB), chosen newest and most important first within the limits of 60 MB in total and 15 MB per file:

- the owner's AMASSUNU PDF, unchanged;
- journal issues 13 to 6;
- the Tesauro, the V Symposium book, its book of abstracts and programme, and "Fragmentos de un universo gaudiniano";
- twelve short documents (publication guidelines, programmes, the UNESCO initiative, and so on).

Seven of them were **re-saved with Ghostscript** (`/ebook`, images at 150 dpi) to fit: issues 7, 9, 10 and 11, the Tesauro (19.9 MB to 9.6 MB), the IV Symposium concept note and the photo contest call. Page counts were checked to match and pages were looked at; the text stays selectable. They are marked `recompressed: true` and the originals stay at `originalUrl`.

Not copied, so they are reached through their original address: journal issues 1 to 5, "Experiencias de regeneración biomimética" (20 MB), the two volumes of the III Symposium proceedings, "Re-Descubriendo el Mundo Natural", the three 2021 books, the Leticia proceedings, the Spanish programme of the III Symposium, two English documents of the IV Symposium and the APA guide. **These addresses stop working when WordPress is switched off**, so the originals should be archived first. Together they are about 150 MB as they stand, or about 100 MB recompressed.

Two files could not be downloaded: the home page's link to `concurso-fotografia-2025/convocatoria.pdf` (404; the same call is in the media library and is copied) and the 2020 article "3717-Texto del artículo…" behind one flipbook on the publications page (404 on download).

## Images that could not be recovered

None of the images the content needs is missing. Low-resolution originals that could not be improved: the portraits uploaded in November 2023 (150 px), Marta Orozco's portrait (100 px), the agroforestry seminar poster (199 px), and three logos on the event poster (PiE, jrlore, EVE) that are small inside the PDF itself.

## Questions for the owner

1. **Mozambique and Asia**: which universities and people? The sources document one Asian institution (Hankuk University of Foreign Studies, South Korea) and none in Mozambique.
2. **Paulette Bynoe** is listed as a founding member with a portrait named "University of Guyana". Should she stay on the list, and with which institution?
3. **United States**: should the US universities of five or six members appear on the map as a sixth region?
4. **"Control de flujos" talk**: 29 October 2026 or 2027?
5. **Duplicates**: are "Echeverría Adriana Inés" and "Adriana Inés Echeverría" one person, and should José Luis Porcuna appear once, as honorary?
6. **Carlos Hugo Sierra**: is he still a member?
7. **Members' institutions**: 70 of 121 members have none on record. A list from the coordination would complete the directory.
8. **Texts for three nuclei** (Salud y Neurociencias, Plataforma Estudiantil, Filosofía Biomimética) and the themes of journal issues 2 to 11, which the site does not give.
