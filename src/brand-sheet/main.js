/** The brand sheet (/brand/). */
import { initChrome } from '../chooser/chrome.js';
import { markSVG, palette } from '../shared/brand/mark.js';
import { logoSVG } from '../shared/brand/logo.js';
import { copyText } from '../shared/contact.js';
import { myceliumSVG, leafSVG } from './candidates.js';
import { strings } from './strings.js';

const $ = (selector) => document.querySelector(selector);

/* ------------------------------------------------------------------ contrast */

function luminance(hex) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const level = (r, t) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? t('level.large') : t('level.fail'));
const levelClass = (r) => (r >= 4.5 ? 'ok' : r >= 3 ? 'large' : 'fail');
const num = (value, lang) => value.toLocaleString(lang === 'en' ? 'en' : 'es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ------------------------------------------------------------- the sections */

function renderGrow({ theme }) {
  const slot = $('[data-grow]');
  if (!slot) return;
  slot.innerHTML = markSVG({
    size: null,
    tone: theme === 'dark' ? 'reversed' : 'color',
    animate: true,
    title: 'RI³',
  });
}

function renderCandidates({ theme, t }) {
  const tone = theme === 'dark' ? 'reversed' : 'color';
  const list = [
    {
      key: 'a',
      chosen: true,
      big: markSVG({ size: null, tone, title: null }),
      mono: markSVG({ size: 72, tone: 'mono', title: null }),
      small: (px) => markSVG({ size: px, variant: 'seed', tone, title: null }),
    },
    {
      key: 'b',
      big: myceliumSVG({ size: null, tone, title: null }),
      mono: myceliumSVG({ size: 72, tone: 'mono', title: null }),
      small: (px) => myceliumSVG({ size: px, tone, title: null }),
    },
    {
      key: 'c',
      big: leafSVG({ size: null, tone, title: null }),
      mono: leafSVG({ size: 72, tone: 'mono', title: null }),
      small: (px) => leafSVG({ size: px, tone, title: null }),
    },
  ];
  $('[data-candidates]').innerHTML = list
    .map(
      (c) => `
      <article class="candidate${c.chosen ? ' candidate--chosen' : ''}">
        <div class="candidate__big" role="img" aria-label="${t(`cand.${c.key}.name`)}">${c.big}</div>
        <div class="candidate__row" aria-hidden="true">
          <span class="candidate__mono">${c.mono}</span>
          <span class="candidate__small">${c.small(32)}${c.small(24)}${c.small(16)}</span>
        </div>
        <p class="candidate__label"><span class="candidate__letter">${c.key.toUpperCase()}</span>${c.chosen ? `<span class="candidate__badge">${t('cand.chosen')}</span>` : ''}</p>
        <h3>${t(`cand.${c.key}.name`)}</h3>
        <p>${t(`cand.${c.key}.text`)}</p>
      </article>`,
    )
    .join('');
}

function renderLockups({ lang, t }) {
  const l = lang === 'en' ? '-en' : '';
  const tiles = [
    { cls: 'paper wide', svg: logoSVG({ layout: 'horizontal', lang, height: null }), name: t('lock.h'), file: `logo-horizontal${l}.svg` },
    { cls: 'night wide', svg: logoSVG({ layout: 'horizontal', lang, tone: 'reversed', height: null }), name: t('lock.hr'), file: `logo-horizontal${l}-reversed.svg` },
    { cls: 'bright tall', svg: logoSVG({ layout: 'stacked', lang, height: null }), name: t('lock.s'), file: `logo-stacked${l}.svg` },
    { cls: 'forest tall', svg: logoSVG({ layout: 'stacked', lang, tone: 'reversed', height: null }), name: t('lock.sr'), file: `logo-stacked${l}-reversed.svg` },
    { cls: 'shade', svg: logoSVG({ layout: 'compact', height: null }), name: t('lock.c'), file: 'logo-compact.svg' },
    { cls: 'nightc', svg: logoSVG({ layout: 'compact', tone: 'reversed', height: null }), name: t('lock.cr'), file: 'logo-compact-reversed.svg' },
    { cls: 'pollen', svg: logoSVG({ layout: 'horizontal', lang, tone: 'mono', color: palette.soil, height: null }), name: t('lock.m'), file: `logo-horizontal${l}-mono.svg` },
    { cls: 'spore', svg: logoSVG({ layout: 'horizontal', lang, tone: 'mono', color: palette.paperBright, height: null }), name: t('lock.mw'), file: `logo-horizontal${l}-mono-white.svg` },
  ];
  $('[data-lockups]').innerHTML = tiles
    .map(
      (tile) => `
      <figure class="lockup lockup--${tile.cls.split(' ').join(' lockup--')}">
        <div class="lockup__stage">${tile.svg}</div>
        <figcaption><span>${tile.name}</span> <a href="/brand/${tile.file}" download>SVG<span class="visually-hidden">: ${tile.name}</span></a></figcaption>
      </figure>`,
    )
    .join('');
}

function renderSizes({ theme, lang, t }) {
  const tone = theme === 'dark' ? 'reversed' : 'color';
  const seed = [16, 24, 32].map((px) => ({ px, svg: markSVG({ size: px, variant: 'seed', tone, title: null }), kind: t('size.seed') }));
  const full = [48, 64, 96].map((px) => ({ px, svg: markSVG({ size: px, tone, title: null }), kind: t('size.full') }));
  const mono = [
    { px: 24, svg: markSVG({ size: 24, variant: 'seed', tone: 'mono', title: null }), kind: t('size.mono') },
    { px: 64, svg: markSVG({ size: 64, tone: 'mono', title: null }), kind: t('size.mono') },
  ];
  const cell = (s) => `<li><span class="sizes__mark">${s.svg}</span><span class="sizes__px">${s.px} px</span><span class="sizes__kind">${s.kind}</span></li>`;
  $('[data-sizes]').innerHTML =
    `<ul class="sizes__row" role="list">${[...seed, ...full, ...mono].map(cell).join('')}</ul>` +
    `<div class="sizes__tab" aria-label="${t('size.tab')}" role="img">` +
    `<span class="sizes__favicon">${markSVG({ size: 16, variant: 'seed', title: null })}</span>` +
    `<span class="sizes__tabtitle">RI³ · ${lang === 'en' ? 'Biomimicry Network' : 'Red Internacional de Biomímesis'}</span><span class="sizes__tabclose">×</span></div>`;

  $('[data-clearspace]').innerHTML =
    `<div class="clearspace__logo">${logoSVG({ layout: 'horizontal', lang, tone, height: null, title: null })}</div>` +
    '<span class="clearspace__x clearspace__x--top" aria-hidden="true">x</span><span class="clearspace__x clearspace__x--left" aria-hidden="true">x</span>';
}

const neutrals = [
  ['soil', 'soil', '--soil'],
  ['soilSoft', 'soilSoft', '--soil-soft'],
  ['forest', 'forest', '--forest'],
  ['forestDeep', 'forestDeep', '--forest-deep'],
  ['paper', 'paper', '--paper'],
  ['paperBright', 'paperBright', '--paper-bright'],
  ['paperShade', 'paperShade', '--paper-shade'],
  ['night', 'night', '--night'],
  ['nightRaised', 'nightRaised', '--night-raised'],
  ['moon', 'moon', '--moon'],
  ['moonSoft', 'moonSoft', '--moon-soft'],
];
const accents = ['moss', 'teal', 'pollen', 'spore'];
const steps = [
  ['ink', '-ink'],
  ['base', ''],
  ['glow', '-glow'],
  ['wash', '-wash'],
];

function renderSwatches({ lang, t }) {
  const swatch = (hex, name, token) => {
    const onPaper = ratio(hex, palette.paper);
    const onNight = ratio(hex, palette.night);
    return `
      <button type="button" class="swatch" data-copy="${hex}" style="--c:${hex}">
        <span class="swatch__chip"><span class="swatch__hex">${hex}</span></span>
        <span class="swatch__name">${name}</span>
        <code class="swatch__token">${token}</code>
        <span class="swatch__ratios"><span title="${t('pal.onPaper')}"><i style="background:${palette.paper}"></i>${num(onPaper, lang)}</span><span title="${t('pal.onNight')}"><i style="background:${palette.night}"></i>${num(onNight, lang)}</span></span>
        <span class="visually-hidden">${t('pal.copy')}</span>
      </button>`;
  };
  let html = `<div class="swatches__group swatches__group--neutral"><h3>${t('pal.neutral')}</h3><p class="swatches__legend"><span><i style="background:${palette.paper}"></i>${t('pal.onPaper')}</span><span><i style="background:${palette.night}"></i>${t('pal.onNight')}</span></p><div class="swatches__grid">`;
  html += neutrals.map(([key, nameKey, token]) => swatch(palette[key], t(`col.${nameKey}`), token)).join('');
  html += '</div></div>';
  for (const accent of accents) {
    html += `<div class="swatches__group"><h3>${t(`col.${accent}`)} <small>${t(`col.${accent}.from`)}</small></h3><div class="swatches__grid swatches__grid--four">`;
    html += steps.map(([step, suffix]) => swatch(palette[accent][step], t(`step.${step}`), `--${accent}${suffix}`)).join('');
    html += '</div></div>';
  }
  $('[data-swatches]').innerHTML = html;
}

function renderPairs({ lang, t }) {
  const table = (themeName) => {
    const th = palette[themeName];
    const grounds = [
      [t('pair.bg'), th.bg],
      [t('pair.raised'), th.bgRaised],
      [t('pair.sunk'), th.bgSunk],
    ];
    const rows = [
      [t('pair.text'), th.text, '--text'],
      [t('pair.muted'), th.textMuted, '--text-muted'],
      [t('pair.heading'), th.heading, '--heading'],
      [t('pair.link'), th.link, '--link'],
      [`${t('step.ink')} · ${t('col.moss')}`, th.ink.moss, '--ink-moss'],
      [`${t('step.ink')} · ${t('col.teal')}`, th.ink.teal, '--ink-teal'],
      [`${t('step.ink')} · ${t('col.pollen')}`, th.ink.pollen, '--ink-pollen'],
      [`${t('step.ink')} · ${t('col.spore')}`, th.ink.spore, '--ink-spore'],
      [t('pair.border'), th.lineStrong, '--line-strong', true],
      [t('pair.focus'), th.focus, '--focus', true],
    ];
    const cell = (fg, bg, ui) => {
      const r = ratio(fg, bg);
      const ok = ui ? r >= 3 : r >= 4.5;
      const label = ui ? (r >= 3 ? t('level.ui') : t('level.fail')) : level(r, t);
      return `<td><span class="pair" style="background:${bg};color:${fg}">${ui ? '<i></i>' : 'Aa'}</span><span class="pair__ratio">${num(r, lang)}</span><span class="pair__level pair__level--${ui ? (ok ? 'ok' : 'fail') : levelClass(r)}">${label}</span></td>`;
    };
    const extra = [
      [t('pair.onBrand'), th.onBrand, th.brand],
      [`${t('pair.text')} / ${t('step.wash')} ${t('col.moss')}`, th.text, th.wash.moss],
      [`${t('pair.text')} / ${t('step.wash')} ${t('col.teal')}`, th.text, th.wash.teal],
      [`${t('pair.text')} / ${t('step.wash')} ${t('col.pollen')}`, th.text, th.wash.pollen],
      [`${t('pair.text')} / ${t('step.wash')} ${t('col.spore')}`, th.text, th.wash.spore],
    ];
    return `
      <div class="pairs__theme">
        <h4>${t(themeName === 'light' ? 'pair.light' : 'pair.dark')}</h4>
        <div class="pairs__scroll" tabindex="0" role="region" aria-label="${t(themeName === 'light' ? 'pair.light' : 'pair.dark')}">
          <table>
            <thead><tr><th scope="col">${t('pair.colour')}</th>${grounds.map(([name, hex]) => `<th scope="col">${name}<br><code>${hex}</code></th>`).join('')}</tr></thead>
            <tbody>
              ${rows.map(([name, hex, token, ui]) => `<tr><th scope="row">${name}<br><code>${token} ${hex}</code></th>${grounds.map(([, bg]) => cell(hex, bg, ui)).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </div>
        <ul class="pairs__extra" role="list">
          ${extra
            .map(([name, fg, bg]) => {
              const r = ratio(fg, bg);
              return `<li><span class="pair" style="background:${bg};color:${fg}">Aa</span><span>${name}</span><span class="pair__ratio">${num(r, lang)}</span><span class="pair__level pair__level--${levelClass(r)}">${level(r, t)}</span></li>`;
            })
            .join('')}
        </ul>
      </div>`;
  };
  $('[data-pairs]').innerHTML = table('light') + table('dark');
}

const scale = [
  ['--text-5xl', 'display', 'Biomímesis'],
  ['--text-4xl', 'display', 'Red internacional'],
  ['--text-3xl', 'display', 'Universidades en red'],
  ['--text-2xl', 'display', 'Aprender de lo vivo para vivir mejor'],
  ['--text-xl', 'display', 'Investigación, docencia y divulgación'],
  ['--text-lg', 'text', 'Una red académica que difunde la ciencia de la biomímesis.'],
  ['--text-body', 'text', 'La naturaleza como modelo, como medida y como mentora.'],
  ['--text-sm', 'text', 'Coordinación: coordinacion@redinternacionalbiomimesis.org'],
  ['--text-xs', 'text', 'Fotografía: archivo de la red · Licencia CC BY-SA'],
];

function renderScale({ t }) {
  $('[data-scale]').innerHTML = scale
    .map(
      ([token, face, sample]) => `
      <div class="scale__row">
        <p class="scale__meta"><code>${token}</code><span data-px="${token}"></span><span>${t(face === 'display' ? 'type.display.role' : 'type.text.role')}</span></p>
        <p class="scale__sample scale__sample--${face}" style="font-size:var(${token})" lang="es">${sample}</p>
      </div>`,
    )
    .join('');
  measureScale();
}
function measureScale() {
  for (const el of document.querySelectorAll('[data-px]')) {
    const sample = el.closest('.scale__row').querySelector('.scale__sample');
    el.textContent = `${Math.round(parseFloat(getComputedStyle(sample).fontSize) * 10) / 10} px`;
  }
}

const eases = [
  ['--ease-out', 'ease.out'],
  ['--ease-in-out', 'ease.inOut'],
  ['--ease-grow', 'ease.grow'],
  ['--ease-in', 'ease.in'],
];
function renderEases({ t }) {
  const el = $('[data-eases]');
  const ran = el.classList.contains('is-run');
  el.innerHTML = eases
    .map(
      ([token, key], i) => `
      <div class="ease">
        <p class="ease__name"><code>${token}</code> ${t(key)}</p>
        <div class="ease__track"><span class="ease__dot ease__dot--${i}" style="transition-timing-function:var(${token})"></span></div>
      </div>`,
    )
    .join('');
  el.classList.toggle('is-run', ran);
}

function renderFiles({ lang, t }) {
  const l = lang === 'en' ? '-en' : '';
  const files = [
    [`logo-horizontal${l}.svg`, t('file.h')],
    [`logo-stacked${l}.svg`, t('file.s')],
    ['logo-compact.svg', t('file.c')],
    ['mark.svg', t('file.mark')],
    ['seed.svg', t('file.seed')],
    ['favicon.svg', t('file.favicon')],
    ['og.png', t('file.og')],
    ['candidate-b-micelio.svg', t('file.b')],
    ['candidate-c-hoja.svg', t('file.c2')],
  ];
  const code = [
    ['src/shared/brand/mark.js', t('code.mark')],
    ['src/shared/brand/logo.js', t('code.logo')],
    ['src/shared/brand/tokens.css', t('code.tokens')],
    ['docs/design/brand.md', t('code.doc')],
  ];
  $('[data-files]').innerHTML =
    files.map(([file, what]) => `<li><a href="/brand/${file}" download>${file}</a><span>${what}</span></li>`).join('') +
    code.map(([path, what]) => `<li><code>${path}</code><span>${what}</span></li>`).join('');
}

/* ------------------------------------------------------------------ wiring */

initChrome(strings, {
  onChange(state) {
    renderGrow(state);
    renderCandidates(state);
    renderLockups(state);
    renderSizes(state);
    renderSwatches(state);
    renderPairs(state);
    renderScale(state);
    renderEases(state);
    renderFiles(state);
  },
});

// grow again
$('[data-replay]')?.addEventListener('click', () => {
  const slot = $('[data-grow]');
  const svg = slot.innerHTML;
  slot.innerHTML = '';
  void slot.offsetWidth; // restart the CSS animation
  slot.innerHTML = svg;
});

// copy a colour
const copied = $('[data-copied]');
document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  const ok = await copyText(button.dataset.copy);
  const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
  if (!ok) {
    // no clipboard here (an old phone, a page not served over https): say so, with the code to type
    copied.textContent = `${strings[lang]['pal.copyFail']} ${button.dataset.copy}`;
    return;
  }
  button.classList.add('is-copied');
  copied.textContent = `${strings[lang]['pal.copied']} ${button.dataset.copy}`;
  window.setTimeout(() => button.classList.remove('is-copied'), 1400);
});

// run the easing curves
$('[data-run-eases]')?.addEventListener('click', () => {
  $('[data-eases]').classList.toggle('is-run');
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(measureScale, 150);
});
document.fonts?.ready.then(measureScale);
