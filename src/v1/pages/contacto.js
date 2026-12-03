/**
 * v1 · Contacto: a form that writes an email to the coordination in the
 * visitor's own mail program (src/shared/contact.js), with a visible
 * fallback when no mail program answers.
 */
import { bindContactForm } from '../../shared/contact.js';
import { h, raw, icon, link } from '../lib/html.js';
import { pageHead } from '../parts.js';
import { readQuery } from '../ui.js';

export const title = (ctx) => ctx.c.contact.title;
export const description = (ctx) => ctx.c.contact.lede;

export function render(ctx) {
  const { c, t } = ctx;
  const k = c.contact;
  const L = k.labels;
  const topic = readQuery().topic || '';
  const req = h`<span class="field__req">${L.required}</span>`;
  const opt = h`<span class="field__opt">${L.optional}</span>`;
  return h`
  ${pageHead(ctx, { num: '09', eyebrow: t('contact.eyebrow'), title: k.title, lede: k.lede, accent: 'moss', motif: { n: 144, family: 8, arms: [0, 1, 7] } })}

  <div class="contact">
    <section class="sheet sheet--raised contact__form" aria-labelledby="form-title">
      <h2 class="section-head__title" id="form-title">${t('contact.form.title')}</h2>
      <p class="contact__how">${t('contact.form.how')}</p>
      <form class="form" id="contacto-form" data-contact>
        <div class="form__grid">
          ${/* data-label: the name each answer gets in the email, without the "required" note that sits inside the <label> */ ''}
          <label class="field">
            <span class="field__label">${L.name} ${req}</span>
            <input type="text" name="name" autocomplete="name" data-label="${L.name}" required />
          </label>
          <label class="field">
            <span class="field__label">${L.email} ${req}</span>
            <input type="email" name="email" autocomplete="email" data-label="${L.email}" required />
          </label>
          <label class="field">
            <span class="field__label">${L.institution} ${opt}</span>
            <input type="text" name="institution" autocomplete="organization" data-label="${L.institution}" />
          </label>
          <label class="field">
            <span class="field__label">${L.topic} ${req}</span>
            <select name="subject" required>
              <option value="">${t('contact.topic.choose')}</option>
              ${k.topics.map((tp) => h`<option value="${tp.id}" ${raw(topic === tp.id ? 'selected' : '')}>${tp.label}</option>`)}
            </select>
          </label>
        </div>
        <label class="field">
          <span class="field__label">${L.message} ${req}</span>
          <textarea name="message" rows="7" data-label="${L.message}" required></textarea>
        </label>
        <div class="form__end">
          <button type="submit" class="btn btn--primary">${icon('mail', 16)}<span>${L.send}</span></button>
          <p class="contact-status" data-contact-status></p>
        </div>
      </form>
    </section>

    <aside class="contact__side">
      <div class="sheet sheet--wash-moss">
        <h2 class="minor-title">${L.mailto}</h2>
        <p class="contact__mail"><a href="mailto:${k.email}">${k.email}</a></p>
        <p class="contact__small">${t('contact.reply')}</p>
      </div>
      <div class="sheet">
        <h2 class="minor-title">${t('contact.join.title')}</h2>
        <p class="contact__small">${k.join}</p>
      </div>
      <div class="sheet">
        <h2 class="minor-title">${t('contact.follow')}</h2>
        <ul class="links" role="list">
          ${c.meta.social.map((s) => h`<li>${link(s.url, h`${icon(s.id === 'youtube' ? 'play' : 'globe', 16)}<span>${s.label}</span>`, { cls: 'links__a', externalLabel: c.ui.external })}</li>`)}
        </ul>
      </div>
    </aside>
  </div>`;
}

export function mount(root, ctx) {
  const form = root.querySelector('[data-contact]');
  const bound = bindContactForm(form, { to: ctx.c.meta.email, subjectPrefix: '[RI³ web]', lang: () => ctx.lang });
  return () => bound.destroy();
}
