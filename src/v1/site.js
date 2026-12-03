/**
 * v1 · the map of the site: its pages, their addresses, the navigation and
 * the colours the background takes on each page. Pure (no DOM).
 */
export const BASE = '/v1/';

/**
 * `tint` is the five colour spots of the background at the top of the page
 * and `tintEnd` at the bottom: the field shifts from one to the other as the
 * page scrolls. Names are the brand's four accents.
 */
export const PAGES = {
  home: { path: '', tint: ['moss', 'teal', 'pollen', 'spore', 'moss'], tintEnd: ['teal', 'spore', 'moss', 'pollen', 'teal'] },
  biomimesis: { path: 'biomimesis/', tint: ['moss', 'moss', 'pollen', 'teal', 'moss'], tintEnd: ['pollen', 'moss', 'teal', 'moss', 'spore'] },
  red: { path: 'red/', tint: ['teal', 'moss', 'teal', 'pollen', 'moss'], tintEnd: ['moss', 'spore', 'teal', 'teal', 'pollen'] },
  armonia: { path: 'armonia/', tint: ['moss', 'teal', 'spore', 'moss', 'teal'], tintEnd: ['teal', 'moss', 'pollen', 'spore', 'moss'] },
  universidades: { path: 'universidades/', tint: ['teal', 'teal', 'pollen', 'moss', 'teal'], tintEnd: ['pollen', 'teal', 'moss', 'teal', 'spore'] },
  nucleos: { path: 'nucleos/', tint: ['spore', 'moss', 'pollen', 'teal', 'spore'], tintEnd: ['pollen', 'teal', 'spore', 'moss', 'moss'] },
  miembros: { path: 'miembros/', tint: ['pollen', 'moss', 'pollen', 'teal', 'moss'], tintEnd: ['moss', 'pollen', 'spore', 'pollen', 'teal'] },
  publicaciones: { path: 'publicaciones/', tint: ['spore', 'teal', 'spore', 'pollen', 'teal'], tintEnd: ['teal', 'spore', 'moss', 'spore', 'pollen'] },
  glosario: { path: 'glosario/', tint: ['spore', 'pollen', 'moss', 'spore', 'teal'], tintEnd: ['moss', 'spore', 'pollen', 'teal', 'spore'] },
  eventos: { path: 'eventos/', tint: ['pollen', 'teal', 'moss', 'pollen', 'spore'], tintEnd: ['teal', 'pollen', 'spore', 'moss', 'pollen'] },
  evento: { path: 'eventos/mar-cantabrico/', tint: ['teal', 'teal', 'moss', 'teal', 'spore'], tintEnd: ['teal', 'pollen', 'teal', 'moss', 'teal'] },
  portal: { path: 'portal/', tint: ['spore', 'spore', 'teal', 'moss', 'pollen'], tintEnd: ['teal', 'spore', 'spore', 'pollen', 'moss'] },
  contacto: { path: 'contacto/', tint: ['moss', 'pollen', 'teal', 'moss', 'spore'], tintEnd: ['pollen', 'moss', 'moss', 'teal', 'pollen'] },
};

export const href = (page, hash = '') => `${BASE}${PAGES[page]?.path ?? ''}${hash ? `#${hash}` : ''}`;

/** Which top-level item is current for a page. */
export const SECTION_OF = {
  home: null,
  biomimesis: 'biomimesis',
  red: 'red',
  armonia: 'red',
  universidades: 'universidades',
  nucleos: 'nucleos',
  miembros: 'miembros',
  publicaciones: 'publicaciones',
  glosario: 'publicaciones',
  eventos: 'eventos',
  evento: 'eventos',
  portal: null,
  contacto: null,
};

/**
 * The seven items of the main navigation, with what hangs under each.
 * @param {object} c the content (for its `ui.nav` labels)
 * @param {(key: string) => string} t v1's own strings
 */
export function navModel(c, t) {
  const n = c.ui?.nav || {};
  const featured = c.events?.featured?.[0];
  return [
    { id: 'biomimesis', label: n.biomimesis, href: href('biomimesis') },
    {
      id: 'red',
      label: n.network,
      href: href('red'),
      sub: [
        { label: t('nav.red.overview'), href: href('red') },
        { label: c.network?.origin?.title, href: href('red', 'origen') },
        { label: c.network?.whatWeDo?.title, href: href('red', 'que-hacemos') },
        { label: c.network?.ceiba?.title, href: href('red', 'ceiba') },
        { label: n.founders || c.ui?.founders, href: href('red', 'fundadores') },
        { label: n.harmony, href: href('armonia') },
      ],
    },
    { id: 'universidades', label: n.universities, href: href('universidades') },
    { id: 'nucleos', label: t('nav.nuclei'), href: href('nucleos') },
    { id: 'miembros', label: n.members, href: href('miembros') },
    {
      id: 'publicaciones',
      label: n.publications,
      href: href('publicaciones'),
      sub: [
        { label: t('nav.pubs.all'), href: href('publicaciones') },
        { label: c.publications?.journal?.title, href: href('publicaciones', 'revista') },
        { label: n.glossary, href: href('glosario') },
      ],
    },
    {
      id: 'eventos',
      label: t('nav.events'),
      href: href('eventos'),
      sub: [
        { label: c.ui?.sections?.symposia, href: href('eventos', 'simposios') },
        { label: c.ui?.sections?.courses, href: href('eventos', 'cursos') },
        { label: c.ui?.sections?.activities, href: href('eventos', 'actividades') },
        ...(featured ? [{ label: t('nav.events.featured'), href: href('evento') }] : []),
      ],
    },
  ];
}
