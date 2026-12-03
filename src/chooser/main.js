/** The chooser page (/). */
import { initChrome } from './chrome.js';
import { initSeedhead } from './seedhead.js';
import { claroArt, micelioArt, bosqueArt } from './art.js';
import { markSVG, palette } from '../shared/brand/mark.js';
import { getTheme } from '../shared/theme.js';

const strings = {
  es: {
    title: 'RI³ · Red Internacional de Biomímesis · Tres versiones del sitio',
    skip: 'Saltar a las versiones',
    'hero.eyebrow': 'Propuesta de marca y sitio web',
    'hero.title': 'Tres maneras de recorrer una misma red.',
    'hero.lead':
      'Una identidad nueva para la RI³, dibujada con la geometría de las semillas, y tres versiones de su sitio web: el mismo contenido, tres experiencias para elegir.',
    'hero.cta': 'Ver las tres versiones',
    'hero.brand': 'La hoja de marca',
    'hero.canvas': 'El logo de la RI³: una cabeza de semillas de 55 puntos de la que salen tres brazos en espiral.',
    'hero.caption':
      'El logo es una cabeza de semillas: cada punto gira 137,5° respecto al anterior. De ella salen tres brazos, las tres I de la red.',
    'versions.title': 'Elige una versión',
    'versions.lead': 'Las tres comparten marca, textos y documentos. Cambia la manera de contarlos.',
    'v1.kind': 'Clásica y paginada',
    'v1.text':
      'Editorial y luminosa. Páginas separadas, desplazamiento normal y un fondo de tonos naturales que responde con calma al cursor.',
    'v1.t1': 'Varias páginas',
    'v1.t2': 'Tema claro',
    'v1.t3': 'Lectura primero',
    'v2.kind': 'Un relato sobre una red viva',
    'v2.text':
      'Un solo recorrido largo: capítulos fijados sobre un micelio que crece, con el mapa y el grafo de las universidades. Oscura y bioluminiscente.',
    'v2.t1': 'Una sola página',
    'v2.t2': 'Tema oscuro',
    'v2.t3': 'Mapa y grafo',
    'v3.kind': 'Un bosque en 3D',
    'v3.text':
      'El desplazamiento atraviesa un bosque del amanecer a la noche: cada sección es un claro y la red brilla bajo tierra, entre los árboles. Con modo de lectura simple.',
    'v3.t1': 'Escena 3D',
    'v3.t2': 'Del alba a la noche',
    'v3.t3': 'Modo de lectura',
    open: 'Abrir',
    'brand.title': 'La marca, por dentro',
    'brand.text':
      'Los tres logos candidatos y el elegido, la paleta con sus cifras de contraste, la tipografía y el logo creciendo punto a punto.',
    'brand.cta': 'Ver la hoja de marca',
    'foot.note': 'Propuesta para la RI³: las tres versiones están construidas y se pueden recorrer enteras.',
  },
  en: {
    title: 'RI³ · Biomimicry Network · Three versions of the site',
    skip: 'Skip to the versions',
    'hero.eyebrow': 'Brand and website proposal',
    'hero.title': 'Three ways to travel one network.',
    'hero.lead':
      'A new identity for RI³, drawn with the geometry of seeds, and three versions of its website: the same content, three experiences to choose from.',
    'hero.cta': 'See the three versions',
    'hero.brand': 'The brand sheet',
    'hero.canvas': 'The RI³ logo: a seed head of 55 dots with three spiral arms growing out of it.',
    'hero.caption':
      "The logo is a seed head: each dot is turned 137.5° from the one before. Three arms grow out of it, the three I's of the network.",
    'versions.title': 'Choose a version',
    'versions.lead': 'All three share the brand, the texts and the documents. What changes is how they are told.',
    'v1.kind': 'Classic and paginated',
    'v1.text':
      'Editorial and light. Separate pages, ordinary scrolling and a background of nature tones that answers calmly to the pointer.',
    'v1.t1': 'Several pages',
    'v1.t2': 'Light theme',
    'v1.t3': 'Reading first',
    'v2.kind': 'A story over a living network',
    'v2.text':
      'One long scroll: pinned chapters over a growing mycelium, with the map and the graph of the universities. Dark and bioluminescent.',
    'v2.t1': 'A single page',
    'v2.t2': 'Dark theme',
    'v2.t3': 'Map and graph',
    'v3.kind': 'A forest in 3D',
    'v3.text':
      'Scrolling travels through a forest from dawn to night: each section is a clearing and the network glows underground, between the trees. With a plain reading mode.',
    'v3.t1': '3D scene',
    'v3.t2': 'Dawn to night',
    'v3.t3': 'Reading mode',
    open: 'Open',
    'brand.title': 'The brand, inside',
    'brand.text':
      'The three logo candidates and the chosen one, the palette with its contrast figures, the type and the mark growing dot by dot.',
    'brand.cta': 'See the brand sheet',
    'foot.note': 'A proposal for RI³: the three versions are built and can be explored in full.',
  },
};

// the pictures on the cards
const art = { claro: claroArt, micelio: micelioArt, bosque: bosqueArt };
for (const slot of document.querySelectorAll('[data-art]')) {
  slot.innerHTML = art[slot.dataset.art]?.() ?? '';
}

// the brand band: the mark reversed, and the palette as seven dots
const marks = document.querySelector('[data-brand-marks]');
if (marks) {
  const swatches = [palette.paper, palette.moss.glow, palette.teal.glow, palette.pollen.glow, palette.spore.glow]
    .map((c) => `<span style="background:${c}"></span>`)
    .join('');
  marks.innerHTML = `${markSVG({ size: null, tone: 'reversed', title: null })}<div class="brandband__swatches">${swatches}</div>`;
}

const canvas = document.querySelector('[data-seedhead]');
const seedhead = canvas ? initSeedhead(canvas, { theme: getTheme() }) : null;

initChrome(strings, {
  onChange: ({ theme }) => seedhead?.setTheme(theme),
});
