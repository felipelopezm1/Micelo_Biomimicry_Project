/** 5 · Núcleos: eight fruiting bodies on the network; each opens its own panel. */
import { esc, icon, hash01 } from '../util.js';
import { threshold } from './common.js';
import { phyllotaxisPoints } from '../../shared/brand/mark.js';

const TONES = ['pollen', 'moss', 'teal', 'spore'];

/** A small fruiting body, drawn from the same spiral as the logo; each nucleus gets its own. */
export function fruitGlyph(id, index) {
  const n = [8, 13, 21, 13, 8, 21, 13, 8][index % 8];
  const turn = hash01(id) * Math.PI * 2;
  const pts = phyllotaxisPoints(n, { radius: 30, cx: 50, cy: 42, rotation: turn, armStart: 99, dot: [0.09, 0.2] });
  const cap = pts
    .map((p, i) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.r.toFixed(1)}" opacity="${(0.55 + 0.45 * (i / n)).toFixed(2)}"/>`)
    .join('');
  const lean = (hash01(id, 7) - 0.5) * 16;
  return `<svg class="fruit__glyph" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path d="M50 100 C ${50 + lean} 84, ${50 - lean} 70, 50 46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    <g fill="currentColor">${cap}</g>
  </svg>`;
}

export function html(ctx) {
  const { c, t, ui } = ctx;
  const cards = c.nuclei
    .map(
      (n, i) => `
      <li class="fruit" data-tone="${TONES[i % 4]}" style="--i:${i}">
        <a class="fruit__link" href="#nucleo-${esc(n.id)}" data-open="nucleo-${esc(n.id)}">
          ${fruitGlyph(n.id, i)}
          <span class="mono-label">${esc(t.nucleus)} ${i + 1}</span>
          <h3 class="fruit__short">${esc(n.shortName)}</h3>
          <p class="fruit__name">${esc(n.name)}</p>
          <p class="fruit__summary">${esc(n.summary)}</p>
          <span class="fruit__more">${esc(ui.readMore)} ${icon('arrow', 16)}</span>
        </a>
      </li>`,
    )
    .join('');
  return `
  ${threshold(ctx, 4, { title: ui.nav.nuclei, lede: t.nucleiLede })}
  <div class="chapter__body">
    <ol class="fruits" role="list" data-reveal-group>${cards}</ol>
  </div>`;
}
