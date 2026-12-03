/**
 * v1 · a timeline you can step through: stops on a line (tabs by the ARIA
 * practice: arrow keys, Home, End) and one panel per stop. Used for the
 * network's history and for the five symposia.
 */
import { h, raw, icon, pad2 } from './lib/html.js';
import { bindTabs } from './ui.js';
import { swapIn } from './fx.js';

/**
 * @param {object} o
 * @param {string} o.id unique on the page
 * @param {string} o.label accessible name of the list of stops
 * @param {{year: string|number, name?: string, panel: any}[]} o.items
 * @param {number} [o.selected] index shown first
 * @param {(key: string) => string} o.t
 */
export function timeline({ id, label, items, selected = 0, t }) {
  return h`
  <div class="tl" data-tabs style="--tl-n:${items.length}">
    <div class="tl__scroll">
      <div class="tl__rail">
        <span class="tl__line" data-draw aria-hidden="true"></span>
        <span class="tl__fill" aria-hidden="true"></span>
        <div class="tl__stops" role="tablist" aria-label="${label}">
          ${items.map(
            (item, i) => h`
            <button type="button" class="tl__stop" role="tab" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" aria-selected="${String(i === selected)}" tabindex="${i === selected ? 0 : -1}">
              <span class="tl__dot" aria-hidden="true"></span>
              <span class="tl__year">${item.year}</span>
              ${item.name ? h`<span class="tl__name">${item.name}</span>` : ''}
            </button>`,
          )}
        </div>
      </div>
    </div>
    <div class="tl__panels">
      ${items.map((item, i) => h`<div class="tl__panel" role="tabpanel" id="${id}-panel-${i}" aria-labelledby="${id}-tab-${i}" tabindex="0" ${raw(i === selected ? '' : 'hidden')}>${item.panel}</div>`)}
    </div>
    <p class="tl__steps">
      <button type="button" class="iconbtn" data-tab-step="-1">${icon('arrow', 18)}<span class="visually-hidden">${t('tl.prev')}</span></button>
      <span class="tl__count" aria-hidden="true"><span data-tl-now>${pad2(selected + 1)}</span> / ${pad2(items.length)}</span>
      <button type="button" class="iconbtn" data-tab-step="1">${icon('arrow', 18)}<span class="visually-hidden">${t('tl.next')}</span></button>
    </p>
  </div>`;
}

/** Wire every timeline inside `root`. */
export function bindTimelines(root) {
  for (const tl of root.querySelectorAll('.tl[data-tabs]')) {
    const scroller = tl.querySelector('.tl__scroll');
    let started = false;
    bindTabs(tl, {
      onChange: (tab, i) => {
        const now = tl.querySelector('[data-tl-now]');
        if (now) now.textContent = pad2(i + 1);
        // keep the chosen stop in view inside its own strip, never moving the page
        const left = tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2;
        scroller.scrollTo({ left, behavior: started ? 'smooth' : 'instant' });
        const steps = tl.querySelectorAll('[data-tab-step]');
        const count = tl.querySelectorAll('[role="tab"]').length;
        if (steps[0]) steps[0].disabled = i === 0;
        if (steps[1]) steps[1].disabled = i === count - 1;
        if (started) swapIn(tl.querySelectorAll('.tl__panel:not([hidden]) > *'));
        started = true;
      },
    });
  }
}
