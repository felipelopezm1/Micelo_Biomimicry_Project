# Content schema

The site's content lives in two files with exactly the same shape:

- `src/shared/content/es.json` (Spanish, the source of truth)
- `src/shared/content/en.json` (English, a faithful translation)

Every key, array length and value type is the same in both; only the strings differ. Run `node content/check.mjs` from the repository root to verify this, that every local path exists under `public/`, and to print the counts below (`--verbose` also lists the strings that are identical in both languages: proper names and original titles).

## Conventions

- **Paths** starting with `/media/` or `/docs/` are site-absolute and exist under `public/`. Anything starting with `http` is an external link.
- **`null`** means "not known" or "does not apply" (no portrait credit, no city, no local copy of a PDF). There are no empty strings.
- **Names of people, institutions and publications** stay in their original language in both files. English titles of Spanish publications carry a gloss in brackets where useful.
- **Dates** are ISO (`2026-11-09`, `2026-08`, `2024`); a human label sits beside them (`dates`, `dateLabel`).
- **Countries** carry `iso2` (ISO 3166-1 alpha-2) next to the translated name.
- **`lat` / `lng`** are decimal degrees (WGS84): a point in the city for institutions and events, a central point for countries.
- **`id`** values are stable kebab-case slugs; use them for routes and anchors. The same `id` is used for a person's portrait file.
- **Publications**: `file` is a local PDF under `/docs/` when it was copied (26 of 43), else `null`; `url` is always the original address. Show `file` when present, otherwise `url`.
- **Links** are `{ label, url }`; `url` may be local (`/docs/...`, `/media/...`) or external.

## Counts

| What | Count |
| --- | --- |
| Members (`members.people`) | 121: 35 founders, 83 active, 3 honorary |
| ... with a portrait | 121 |
| ... with an institution / a country | 51 / 63 |
| Founders with a biography (`network.founders[].bio`) | 12 |
| Associated institutions (`members.institutions`) | 48: 33 universities, 4 research centres, 9 organisations, 2 companies |
| Countries with an associated institution | 12 |
| Map (`universities`) | 5 regions, 18 countries, 46 institutions (1 country pending: Mozambique) |
| Nuclei | 8 |
| Publications (`publications.items`) | 43: 13 journal issues, 1 thesaurus, 6 books, 5 proceedings, 12 documents, 6 from affiliates |
| ... with a local PDF | 26 (59.4 MB in `public/docs`) |
| Articles listed for issue 13 | 16 |
| Glossary terms | 30 |
| Symposia | 5 |
| Courses | 4 |
| Other activities | 5 |
| Featured events | 1 (16 programme items, 10 supporters) |
| Local images (`public/media`) | 279 files, 23.6 MB |

## Top-level keys

```
lang, meta, hero, biomimesis, network, universities, nuclei, members,
publications, glossary, events, harmony, contact, portal, ui
```

### `lang`
`"es"` or `"en"`.

### `meta`
| Key | Type | Notes |
| --- | --- | --- |
| `name` | string | Full name of the network |
| `shortName` | string | `RI³` |
| `altName` | string | `RI3 Biomimicry Network` |
| `tagline`, `description` | string | |
| `email` | string | `coordinacion@redinternacionalbiomimesis.org` (the contact form's recipient) |
| `url` | string | Current site address |
| `founded` | number | 2015 |
| `issn` | string | ISSN of the journal |
| `logo`, `logoOnWhite`, `symbol` | path | Transparent logo, logo on white, symbol alone |
| `social[]` | `{ id, label, url }` | Facebook; YouTube (symposium videos) |

### `hero`
`kicker`, `title`, `lede` (strings); `cta[]` `{ label, target }` where `target` is a top-level key of this file (`network`, `publications`, `events`); `image` (path).

### `biomimesis`
| Key | Type |
| --- | --- |
| `title`, `lede` | string |
| `body[]` | string (4 paragraphs) |
| `principles[]` | `{ id, title, text }` (3: model, measure, mentor) |
| `figures[]` | `{ image, caption }` (4) |
| `casesTitle`, `casesLede` | string |
| `cases[]` | `{ id, title, text, image \| null, video \| null }` (5) |

### `network`
| Key | Type |
| --- | --- |
| `title`, `lede`, `body[]` | strings |
| `origin` | `{ title, image, body[], timeline[] }`; `timeline[]` is `{ year (number), title, text }` (8 entries, 2015 to 2026) |
| `whatWeDo` | `{ title, image, lede, items[] { title, text }, areasTitle, areas[] (strings), areasImage }` |
| `ceiba` | `{ title, name, lede, body[], place { institution, city, country, iso2, lat, lng }, lead, images[] }` |
| `map` | `{ image, caption }` (the 2019 map of countries from the old site) |
| `founders[]` | `{ id, name, role \| null, focus \| null, institution \| null, country \| null, iso2 \| null, bio \| null, image }` (35) |
| `stats[]` | `{ value (string), label }` (6; every number is counted from this file) |

### `universities`
For the map. `title`, `lede`, `basisLabels` (a label for each `basis` value), and:

```
regions[] { id, name, note | null, countries[] }
  countries[] { name, iso2, lat, lng, pending (boolean), institutions[] }
    institutions[] { id, name, type, city | null, lat | null, lng | null, url | null, logo | null, basis }
```

- `regions[].id`: `europa`, `america-latina`, `asia`, `oceania`, `africa`.
- `type`: `university` or `research`.
- `basis` says why the institution is listed: `associate` (its logo is among the network's associates, 37), `member` (affiliation of a listed member, 7), `committee` (scientific committee of the 5th Symposium, 1), `speaker` (keynote at the 5th Symposium, 1), `owner` (stated by the coordination, none yet).
- `pending: true` marks a country named by the coordination for which no institution is documented yet (Mozambique). Show it on the map without a list.

### `nuclei[]`
`{ id, name, shortName, summary, body[] (0 to 4 paragraphs), image | null, images[], videos[] { title, url } }` (8). Ids: `emprendimiento`, `arte`, `ecoagrocultura`, `derechos`, `salud`, `estudiantil`, `diseno`, `filosofia`. Two nuclei (`salud`, `estudiantil`) have a summary only and `filosofia` has one paragraph: the old site has no text for them.

### `members`
| Key | Type |
| --- | --- |
| `title`, `lede`, `join` | string (`join` explains how an institution applies) |
| `groups[]` | `{ id, name }`: `founder`, `active`, `honorary` |
| `people[]` | `{ id, group, name, role \| null, focus \| null, institution \| null, country \| null, iso2 \| null, image }` (121, in the order of the old site) |
| `institutionTypes` | labels for `university`, `research`, `organisation`, `company` |
| `institutions[]` | `{ id, name, type, city \| null, country \| null, iso2 \| null, lat \| null, lng \| null, url \| null, logo }` (48, in the order of the old site's logo wall) |

Portraits are WebP, at most 480 px, most of them round with a transparent corner. Logos are PNG, at most 480 px, trimmed.

### `publications`
| Key | Type |
| --- | --- |
| `title`, `lede` | string |
| `journal` | `{ title, subtitle, issn, since (number), description, howToPublish (path \| null), howToPublishUrl }` |
| `categories[]` | `{ id, name }`: `revista`, `tesauro`, `libro`, `memoria`, `documento`, `afiliado` |
| `items[]` | see below (43, newest first within each group) |

```
items[] {
  id, category, title, subtitle | null, number | null (journal issue number),
  year | null, date | null, dateLabel | null, authors | null, publisher | null,
  isbn | null, pages | null (number), summary, cover | null (path),
  file | null (local PDF), url | null (original address), articles[]
}
articles[] { title, authors, pages, url }      // only filled for issue 13
```

`afiliado` holds documents from partner bodies (AMASSUNU, United Nations, Universidad del Tolima, AZICATCH, Instituto SINCHI).

### `glossary[]`
`{ term, definition, authors, pages, letter }` (30). One entry per article of the Tesauro de Biomímesis, Volume I; `letter` is the letter it is filed under in the book, `pages` its page range there.

### `events`
`title`, `lede`, then four lists.

```
symposia[] {
  id, edition ("I".."V"), number, city, country, iso2, lat, lng, year,
  dateStart, dateEnd, dates, mode, name, title (the symposium's motto), host,
  summary, body[], images[], links[] { label, url }
}
courses[] {
  id, kind ("course" | "summer-course" | "seminar"), title, date, dates,
  place | null, mode | null, summary, body[], speakers[] (strings), image | null, links[]
}
activities[] {
  id, kind ("talk" | "contest" | "day"), title, subtitle | null, date, time | null,
  timezone | null, dates, dateDoubt (boolean), place, summary,
  speakers[] { name, role }, image | null, links[]
}
featured[] {
  id, title, titleEu, subtitle, format, date, start, end, timezone, dateLabel,
  place { venue, city, country, iso2, lat, lng }, languages[] ("eu", "es"), summary,
  relatedDays[] { date, kind ("fieldTrip" | "talk"), title, titleEu },
  organisers[] { name, logo }, collaborators[] { name, logo }, supporters[] { name, logo },
  headerLogos[] (paths), stream[] { id, label, url },
  programme[] { start, end, kind, title, titleEu, speakers[] { name, role } },
  poster, cover, file
}
```

- `programme[].kind` is one of `opening`, `closing`, `talk`, `keynote`, `panel`, `break` (labels in `ui.eventKinds`).
- `titleEu` is the Basque title printed on the programme; it is the same in both files.
- `activities[].dateDoubt: true` marks a date that is copied as printed but looks wrong (see SOURCES.md).

### `harmony`
`title`, `lede`, `body[]`, `highlight { title, date, text, video }`, `links[] { label, url }`, `relatedEvent` (id of an entry in `events.featured`).

### `contact`
`title`, `lede`, `email`, `join`, `topics[] { id, label }` (6, for a select), and `labels { name, email, institution, topic, message, send, sending, required, optional, success, error, mailto }`.

### `portal`
A demonstration only: there are no accounts.

`title`, `lede`, `features[] { id, title, text }`, `labels { enter, leave, yourName, welcome, demoNotice, documents, announcements, directory }`, and:

```
demo {
  isDemo: true, label,
  member { name, role, institution, nucleus (a nuclei id), since },
  documents[] { title, type, date, file | null },
  announcements[] { title, date, text },
  directory[] { name, institution, country, nucleus }
}
```

Everything under `demo` is invented sample data and says so in its own strings.

### `ui`
Shared strings: `language`, `languages { es, en }`, `menu`, `close`, `back`, `home`, `readMore`, `readLess`, `seeAll`, `download`, `downloadPdf`, `open`, `openOriginal`, `watchVideo`, `watchLive`, `programme`, `filter`, `search`, `searchPlaceholder`, `all`, `none`, `year`, `authors`, `editors`, `pages`, `date`, `place`, `country`, `countries`, `institution`, `institutions`, `members`, `founders`, `speakers`, `organisers`, `collaborators`, `supporters`, `online`, `upcoming`, `past`, `contact`, `skipToContent`, `backToTop`, `external`; and four groups: `nav` (one label per section), `sections`, `memberGroups`, `eventKinds`, `footer`.

## Files beside the content

- `content/docs-manifest.json`: every document found (102), with its title, original URL, size, whether it was copied, the local path, and whether the copy was recompressed.
- `content/SOURCES.md`: where each section came from, what was left out, and what is doubtful.
- `content/check.mjs`: the check described at the top.

## Media folders

```
public/media/brand/          logo (transparent, on white) and symbol
public/media/biomimesis/     figures and success stories
public/media/network/        origin, CEIBA, map, work areas
public/media/founders/       35 portraits (WebP)
public/media/members/        86 portraits (WebP)
public/media/institutions/   48 logos (PNG)
public/media/nuclei/         images of four nuclei
public/media/symposia/       posters, photos and the Barcelona programme pages
public/media/publications/   25 covers (first page of each PDF)
public/media/events/         posters; cantabrico-poster.jpg, cantabrico-cover.jpg
public/media/events/cantabrico/   14 logos cut from the event PDF (PNG, transparent)
public/media/harmony/        one photo
public/docs/                 26 PDFs
```
