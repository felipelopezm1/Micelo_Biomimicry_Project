/** RI³ v2 · pieces every chapter shares. */
import { esc, pad2 } from '../util.js';
import { CHAPTER_LIST } from '../strings.js';

/**
 * The opening card of a chapter: number, name, title, lede and one plain
 * sentence saying what the network behind it is doing. The card sits on the
 * side away from the chapter's node, so the node has the other side to itself.
 */
export function threshold(ctx, index, { title, lede, extra = '' }) {
  const { t } = ctx;
  const chapter = CHAPTER_LIST[index];
  const side = index % 2 === 1 ? 'end' : 'start';
  const caption = t.captions[chapter.id];
  return `
  <div class="threshold threshold--${side}">
    <div class="threshold__stick">
      <div class="threshold__plate plate" data-reveal>
        <p class="eyebrow"><span class="eyebrow__num">${pad2(index + 1)}</span><span class="eyebrow__of" aria-hidden="true">/ ${CHAPTER_LIST.length}</span><span class="eyebrow__name">${esc(t.chapterNames[chapter.id])}</span></p>
        <h2 class="threshold__title" id="${chapter.id}-titulo">${esc(title)}</h2>
        <p class="threshold__lede">${esc(lede)}</p>
        ${extra}
        ${caption ? `<p class="caption"><span class="caption__dot" aria-hidden="true"></span>${esc(caption)}</p>` : ''}
      </div>
    </div>
  </div>`;
}

/** A titled block inside a chapter. */
export function block({ id = '', title = '', lede = '', body = '', className = '', level = 3, plate = true }) {
  const h = `h${level}`;
  return `
  <section class="block ${plate ? 'plate' : ''} ${className}"${id ? ` id="${id}"` : ''} data-reveal>
    ${title ? `<${h} class="block__title">${esc(title)}</${h}>` : ''}
    ${lede ? `<p class="block__lede">${esc(lede)}</p>` : ''}
    ${body}
  </section>`;
}
