/** 10 · Contacto: the form, bound to the coordination's address. The network converges into the seed here. */
import { esc, icon } from '../util.js';
import { threshold } from './common.js';
import { bindContactForm } from '../../shared/contact.js';

export function html(ctx) {
  const { c, t } = ctx;
  const k = c.contact;
  const L = k.labels;
  const req = `<span class="req" aria-hidden="true">*</span><span class="visually-hidden"> (${esc(L.required)})</span>`;
  const opt = `<span class="opt">${esc(L.optional)}</span>`;
  return `
  ${threshold(ctx, 9, { title: k.title, lede: k.lede })}
  <div class="chapter__body">
    <section class="block plate contact" id="contacto-formulario" data-reveal>
      <div class="contact__side">
        <h3 class="block__title">${esc(t.joinTitle)}</h3>
        <p>${esc(k.join)}</p>
        <p class="contact__mail">
          <span class="mono-label">${esc(t.contactDirect)}</span>
          <a href="mailto:${esc(c.meta.email)}">${icon('mail', 18)} ${esc(c.meta.email)}</a>
        </p>
      </div>
      <div class="contact__form">
        <form class="form" data-contact-form>
          <div class="form__row">
            <label class="fieldrow">
              <span class="fieldrow__label">${esc(L.name)} ${req}</span>
              <input type="text" name="name" autocomplete="name" required data-label="${esc(L.name)}" />
            </label>
            <label class="fieldrow">
              <span class="fieldrow__label">${esc(L.email)} ${req}</span>
              <input type="email" name="email" autocomplete="email" required data-label="${esc(L.email)}" />
            </label>
          </div>
          <div class="form__row">
            <label class="fieldrow">
              <span class="fieldrow__label">${esc(L.institution)} ${opt}</span>
              <input type="text" name="institution" autocomplete="organization" data-label="${esc(L.institution)}" />
            </label>
            <label class="fieldrow">
              <span class="fieldrow__label">${esc(L.topic)} ${opt}</span>
              <select name="subject" data-label="${esc(L.topic)}">
                <option value="">${esc(t.chooseTopic)}</option>
                ${k.topics.map((topic) => `<option value="${esc(topic.id)}">${esc(topic.label)}</option>`).join('')}
              </select>
            </label>
          </div>
          <label class="fieldrow">
            <span class="fieldrow__label">${esc(L.message)} ${req}</span>
            <textarea name="message" rows="5" required data-label="${esc(L.message)}"></textarea>
          </label>
          <div class="form__end">
            <button type="submit" class="btn btn--primary">${esc(L.send)} ${icon('arrow', 16)}</button>
            <p class="contact-status" data-contact-status></p>
          </div>
        </form>
      </div>
    </section>
  </div>`;
}

export function init(root, ctx) {
  const form = root.querySelector('[data-contact-form]');
  const bound = bindContactForm(form, {
    to: ctx.c.meta.email,
    subjectPrefix: ctx.t.subjectPrefix,
    lang: () => ctx.lang,
  });
  return () => bound.destroy();
}
