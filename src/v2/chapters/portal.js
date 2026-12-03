/**
 * 9 · Portal: the members portal as an honest prototype. No password is asked
 * for, checked or stored anywhere: "entering" only sets the demo flag of
 * src/shared/portal.js, and everything inside is sample data that says so.
 */
import { esc, icon, link, niceDate } from '../util.js';
import { threshold } from './common.js';
import { enterDemo, leaveDemo, isDemo, demoSession, onPortalChange } from '../../shared/portal.js';
import { composeMailto } from '../../shared/contact.js';

function dashboard(ctx) {
  const { c, t, lang } = ctx;
  const p = c.portal;
  const d = p.demo;
  const session = demoSession();
  const nucleusName = (id) => c.nuclei.find((n) => n.id === id)?.shortName || id;
  const name = session?.name || d.member.name;
  return `
  <div class="dash" tabindex="-1" data-dash>
    <p class="notice notice--demo">${icon('lock', 16)} <strong>${esc(t.insideDemo)}.</strong> ${esc(p.labels.demoNotice)}</p>
    <div class="dash__head">
      <h3 class="block__title">${esc(p.labels.welcome)}, ${esc(name)}</h3>
      <button type="button" class="btn btn--small" data-portal-leave>${esc(p.labels.leave)}</button>
    </div>
    <div class="dash__grid">
      <section class="dash__card dash__card--member">
        <h4 class="mono-label">${esc(t.memberCard)} · ${esc(d.label)}</h4>
        <p class="dash__name">${esc(d.member.name)}</p>
        <dl class="facts">
          <div><dt>${esc(t.role)}</dt><dd>${esc(d.member.role)}</dd></div>
          <div><dt>${esc(ctx.ui.institution)}</dt><dd>${esc(d.member.institution)}</dd></div>
          <div><dt>${esc(t.nucleus)}</dt><dd>${esc(nucleusName(d.member.nucleus))}</dd></div>
          <div><dt>${esc(t.memberSince)}</dt><dd>${esc(d.member.since)}</dd></div>
        </dl>
      </section>
      <section class="dash__card">
        <h4 class="mono-label">${esc(p.labels.documents)}</h4>
        <ul class="dash__list" role="list">
          ${d.documents
            .map(
              (doc) => `<li>
                <span class="dash__title">${doc.file ? link(doc.file, doc.title, { t }) : esc(doc.title)}</span>
                <span class="fine">${esc(doc.type.toUpperCase())} · <time datetime="${esc(doc.date)}">${esc(niceDate(doc.date, lang))}</time>${doc.file ? '' : ` · ${esc(t.notInDemo)}`}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </section>
      <section class="dash__card">
        <h4 class="mono-label">${esc(p.labels.announcements)}</h4>
        <ul class="dash__list" role="list">
          ${d.announcements
            .map(
              (a) => `<li>
                <span class="dash__title">${esc(a.title)}</span>
                <span class="fine"><time datetime="${esc(a.date)}">${esc(niceDate(a.date, lang))}</time></span>
                <span>${esc(a.text)}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </section>
      <section class="dash__card">
        <h4 class="mono-label">${esc(p.labels.directory)}</h4>
        <ul class="dash__list" role="list">
          ${d.directory
            .map(
              (m) => `<li>
                <span class="dash__title">${esc(m.name)}</span>
                <span class="fine">${esc(m.institution)} · ${esc(m.country)} · ${esc(nucleusName(m.nucleus))}</span>
              </li>`,
            )
            .join('')}
        </ul>
      </section>
    </div>
  </div>`;
}

function gate(ctx) {
  const { c, t } = ctx;
  const p = c.portal;
  const mailto = composeMailto({ to: c.meta.email, subject: t.requestSubject, body: t.requestBody });
  return `
  <div class="gate">
    <div class="gate__what">
      <h3 class="mono-label">${esc(t.whatYouGet)}</h3>
      <ul class="minis minis--3" role="list">
        ${p.features.map((f) => `<li class="mini"><h4 class="mini__title">${esc(f.title)}</h4><p>${esc(f.text)}</p></li>`).join('')}
      </ul>
    </div>
    <div class="gate__door">
      <p class="notice notice--proto">${icon('lock', 16)} <strong>${esc(t.prototype)}.</strong> ${esc(t.prototypeText)}</p>
      <form class="gate__form" data-portal-form novalidate>
        <label class="fieldrow">
          <span class="fieldrow__label">${esc(p.labels.yourName)}</span>
          <input type="text" name="visitor" autocomplete="off" maxlength="80" />
        </label>
        <div class="gate__actions">
          <button type="submit" class="btn btn--primary">${esc(t.enterDemo)} ${icon('arrow', 16)}</button>
          <a class="btn" href="${esc(mailto)}">${icon('mail', 16)} ${esc(t.requestAccess)}</a>
        </div>
        <p class="fine">${esc(t.requestHint)}</p>
      </form>
    </div>
  </div>`;
}

export function html(ctx) {
  const { c } = ctx;
  const p = c.portal;
  return `
  ${threshold(ctx, 8, { title: p.title, lede: p.lede })}
  <div class="chapter__body">
    <section class="block plate portal" id="portal-demo" data-portal data-reveal>${isDemo() ? dashboard(ctx) : gate(ctx)}</section>
  </div>`;
}

export function init(root, ctx) {
  const box = root.querySelector('[data-portal]');
  const paint = (focus) => {
    box.innerHTML = isDemo() ? dashboard(ctx) : gate(ctx);
    box.classList.toggle('is-inside', isDemo());
    if (focus) (box.querySelector('[data-dash]') || box.querySelector('input'))?.focus({ preventScroll: true });
    ctx.app.refresh();
  };
  const onSubmit = (event) => {
    if (!event.target.matches('[data-portal-form]')) return;
    event.preventDefault();
    enterDemo({ name: new FormData(event.target).get('visitor') || '' });
  };
  const onClick = (event) => {
    if (event.target.closest('[data-portal-leave]')) leaveDemo();
  };
  box.addEventListener('submit', onSubmit);
  box.addEventListener('click', onClick);
  box.classList.toggle('is-inside', isDemo());
  const off = onPortalChange(() => paint(true));
  return () => {
    off();
    box.removeEventListener('submit', onSubmit);
    box.removeEventListener('click', onClick);
  };
}
