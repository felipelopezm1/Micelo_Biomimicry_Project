/**
 * v1 · Portal de miembros: an honest PROTOTYPE. There are no accounts and no
 * password is ever asked for, shown or checked. "Entrar en modo demo" only
 * sets the demo flag of src/shared/portal.js, and the dashboard is filled
 * with the sample data of `portal.demo`. Every screen says so.
 */
import { enterDemo, leaveDemo, isDemo, demoSession, onPortalChange } from '../../shared/portal.js';
import { composeMailto } from '../../shared/contact.js';
import { markSVG } from '../../shared/brand/mark.js';
import { h, raw, icon, fmtDate } from '../lib/html.js';
import { href } from '../site.js';
import { pageHead, sectionHead, more } from '../parts.js';
import { swapIn, refresh } from '../fx.js';

export const title = (ctx) => ctx.c.portal.title;
export const description = (ctx) => ctx.c.portal.lede;

const FEATURE_ICON = { documentos: 'doc', avisos: 'mail', directorio: 'user' };

function accessMail(ctx) {
  const { c, t } = ctx;
  return composeMailto({ to: c.meta.email, subject: `[RI³ web] ${t('portal.request.subject')}`, body: t('portal.request.body') });
}

function gate(ctx) {
  const { c, t } = ctx;
  const p = c.portal;
  return h`
  <section class="sheet sheet--raised portal-gate">
    <div class="split">
      <div>
        ${sectionHead({ title: t('portal.gate.title'), lede: t('portal.gate.lede') })}
        <ul class="features" role="list">
          ${p.features.map((f) => h`<li class="feature-row">${icon(FEATURE_ICON[f.id] || 'doc', 22)}<span><b>${f.title}</b><span>${f.text}</span></span></li>`)}
        </ul>
      </div>
      <div class="portal-card">
        <p class="proto">${icon('lock', 16)}<span>${t('portal.proto')}</span></p>
        <form class="portal-form" data-enter novalidate>
          <label class="field">
            <span class="field__label">${p.labels.yourName}</span>
            <input type="text" name="visitor" autocomplete="off" maxlength="80" />
          </label>
          <button type="submit" class="btn btn--primary btn--block">${icon('arrow', 16)}<span>${t('portal.enter')}</span></button>
        </form>
        <p class="portal-card__note">${p.labels.demoNotice}</p>
        <hr />
        <p class="portal-card__k">${t('portal.request.k')}</p>
        <p><a class="btn btn--quiet btn--block" href="${accessMail(ctx)}">${icon('mail', 16)}<span>${t('portal.request')}</span></a></p>
        <p class="portal-card__note">${t('portal.request.note')} <a href="mailto:${c.meta.email}">${c.meta.email}</a></p>
      </div>
    </div>
  </section>`;
}

function dashboard(ctx) {
  const { c, t, lang } = ctx;
  const p = c.portal;
  const d = p.demo;
  const session = demoSession();
  const nucleus = (id) => c.nuclei.find((n) => n.id === id)?.shortName || id;
  const who = session?.name || d.member.name;
  return h`
  <section class="sheet sheet--raised portal-dash" aria-labelledby="dash-title">
    <header class="dash-head">
      <div>
        <p class="eyebrow eyebrow--spore"><span>${d.label}</span></p>
        <h2 id="dash-title" class="dash-head__title" tabindex="-1">${p.labels.welcome}, ${who}</h2>
      </div>
      <button type="button" class="btn btn--quiet" data-leave>${icon('close', 16)}<span>${t('portal.leave')}</span></button>
    </header>
    <div class="dash">
      <article class="dash__card dash__card--member" data-theme="dark">
        <div class="member-card__mark" aria-hidden="true">${raw(markSVG({ size: null, tone: 'reversed', title: null }))}</div>
        <p class="member-card__k">${t('portal.card')}</p>
        <p class="member-card__name">${who}</p>
        <dl class="member-card__facts">
          <div><dt>${t('portal.role')}</dt><dd>${d.member.role}</dd></div>
          <div><dt>${c.ui.institution}</dt><dd>${d.member.institution}</dd></div>
          <div><dt>${t('portal.nucleus')}</dt><dd>${nucleus(d.member.nucleus)}</dd></div>
          <div><dt>${t('since')}</dt><dd>${d.member.since}</dd></div>
        </dl>
        <p class="member-card__demo">${t('portal.sample')}</p>
      </article>

      <article class="dash__card">
        <h3 class="dash__title">${icon('doc', 18)}${p.labels.documents}</h3>
        <ul class="dash__list" role="list">
          ${d.documents.map(
            (doc) => h`
            <li>
              <span class="dash__main"><b>${doc.title}</b><small>${String(doc.type).toUpperCase()} · ${fmtDate(doc.date, lang, 'short')}</small></span>
              ${doc.file ? h`<a class="btn btn--sm btn--quiet" href="${doc.file}" target="_blank" rel="noopener">${icon('download', 15)}<span>${c.ui.open}</span><span class="visually-hidden">: ${doc.title}</span></a>` : h`<span class="tag">${t('portal.nofile')}</span>`}
            </li>`,
          )}
        </ul>
      </article>

      <article class="dash__card">
        <h3 class="dash__title">${icon('mail', 18)}${p.labels.announcements}</h3>
        <ul class="dash__list dash__list--stack" role="list">
          ${d.announcements.map((a) => h`<li><span class="dash__main"><small><time datetime="${a.date}">${fmtDate(a.date, lang)}</time></small><b>${a.title}</b><span>${a.text}</span></span></li>`)}
        </ul>
      </article>

      <article class="dash__card dash__card--wide">
        <h3 class="dash__title">${icon('user', 18)}${p.labels.directory}</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="${p.labels.directory}">
          <table class="table table--stack" role="table">
            <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">${t('portal.name')}</th><th scope="col" role="columnheader">${c.ui.institution}</th><th scope="col" role="columnheader">${c.ui.country}</th><th scope="col" role="columnheader">${t('portal.nucleus')}</th></tr></thead>
            <tbody role="rowgroup">
              ${d.directory.map((row) => h`<tr role="row"><th scope="row" role="rowheader">${row.name}</th><td role="cell" data-th="${c.ui.institution}">${row.institution}</td><td role="cell" data-th="${c.ui.country}">${row.country}</td><td role="cell" data-th="${t('portal.nucleus')}">${nucleus(row.nucleus)}</td></tr>`)}
            </tbody>
          </table>
        </div>
        <p class="source">${t('portal.directory.note')} ${more(href('miembros'), t('portal.directory.public'), 'textlink')}</p>
      </article>
    </div>
  </section>`;
}

const view = (ctx) => (isDemo() ? dashboard(ctx) : gate(ctx));

export function render(ctx) {
  const { c, t } = ctx;
  return h`
  ${pageHead(ctx, {
    num: '08',
    eyebrow: t('portal.eyebrow'),
    title: c.portal.title,
    lede: c.portal.lede,
    accent: 'spore',
    motif: { n: 55, family: 8, arms: [0, 1, 7] },
    extra: h`<p class="proto proto--big" role="note">${icon('lock', 18)}<span><b>${t('portal.proto')}</b> ${c.portal.labels.demoNotice}</span></p>`,
  })}
  <div data-portal>${view(ctx)}</div>
  <section class="sheet sheet--wash-spore" data-reveal>
    <div class="split">
      ${sectionHead({ title: t('portal.real.title') })}
      <div class="prose"><p>${t('portal.real.text')}</p><p><a class="btn btn--primary" href="${accessMail(ctx)}">${icon('mail', 16)}<span>${t('portal.request')}</span></a></p></div>
    </div>
  </section>`;
}

export function mount(root, ctx) {
  const holder = root.querySelector('[data-portal]');
  const paint = (focus) => {
    holder.innerHTML = String(view(ctx));
    swapIn(holder.querySelectorAll('.dash__card, .portal-card, .features > li'));
    refresh();
    if (focus) holder.querySelector('#dash-title, [name="visitor"]')?.focus({ preventScroll: false });
  };
  holder.addEventListener('submit', (event) => {
    if (!event.target.closest('[data-enter]')) return;
    event.preventDefault();
    enterDemo({ name: event.target.elements.visitor.value });
  });
  holder.addEventListener('click', (event) => {
    if (event.target.closest('[data-leave]')) leaveDemo();
  });
  return onPortalChange(() => paint(true));
}
