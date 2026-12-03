/**
 * v1 · what every page can do before its module arrives. make-pages.mjs
 * writes this function into each page's <head> as a small classic script
 * (`(early)(strings)`), so it runs as soon as the HTML is parsed, on a slow
 * network as on a fast one, and even when the module never loads:
 *
 * - the Menu button opens the menu, and the menu closes (its Close button,
 *   its backdrop, a link in it); a dropdown of the main navigation opens and
 *   closes. The header's markup is already in the page (shell-html.js), and
 *   these listeners sit on the document, so they keep serving the header the
 *   module renders again in the reader's language.
 * - when the module or one of its pieces cannot load, or the page cannot be
 *   rendered (main.js calls window.__v1fail), a short message in the
 *   reader's language says so, with a link that loads the page again.
 *
 * It must stay self-contained (no imports, no closures over this module):
 * only its source text travels.
 *
 * @param {{ es: { fail: string, reload: string }, en: { fail: string, reload: string } }} words
 */
export function early(words) {
  var doc = document;
  var root = doc.documentElement;

  function lang() {
    var pick = function (value) {
      value = String(value || '').toLowerCase();
      return value.indexOf('en') === 0 ? 'en' : value.indexOf('es') === 0 ? 'es' : '';
    };
    try {
      var fromUrl = pick(new URLSearchParams(location.search).get('lang'));
      if (fromUrl) return fromUrl;
      var stored = pick(localStorage.getItem('ri3:lang'));
      if (stored) return stored;
    } catch (e) {
      /* no storage: the browser's languages decide */
    }
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < prefs.length; i++) {
      var found = pick(prefs[i]);
      if (found) return found;
    }
    return 'es';
  }

  function closeSubs(except) {
    var open = doc.querySelectorAll('.nav__more[aria-expanded="true"]');
    for (var i = 0; i < open.length; i++) if (open[i] !== except) open[i].setAttribute('aria-expanded', 'false');
  }

  doc.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var more = target.closest('.nav__more');
    if (more) {
      var expanded = more.getAttribute('aria-expanded') === 'true';
      closeSubs(more);
      more.setAttribute('aria-expanded', String(!expanded));
      return;
    }
    if (!target.closest('.sub')) closeSubs(null);
    if (target.closest('[data-menu-open]')) {
      var dialog = doc.getElementById('mobile-menu');
      if (dialog && !dialog.open) dialog.showModal();
      return;
    }
    var menu = target.closest('#mobile-menu');
    if (menu && (target.closest('[data-menu-close]') || target === menu || target.closest('a'))) menu.close();
  });

  window.__v1fail = function () {
    if (root.classList.contains('is-failed')) return;
    root.classList.add('is-failed');
    var show = function () {
      var page = doc.querySelector('[data-main] .page') || doc.querySelector('[data-main]');
      if (!page) return;
      var l = lang();
      var w = words[l] || words.es;
      var box = doc.createElement('section');
      box.className = 'sheet load-fail';
      box.lang = l; // the page around it may still be in Spanish
      box.setAttribute('role', 'alert');
      var text = doc.createElement('p');
      text.textContent = w.fail;
      var again = doc.createElement('a');
      again.className = 'btn btn--primary btn--sm';
      again.href = location.pathname + location.search + location.hash;
      again.textContent = w.reload;
      again.addEventListener('click', function (e) {
        e.preventDefault();
        location.reload();
      });
      box.appendChild(text);
      box.appendChild(again);
      page.appendChild(box);
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', show);
    else show();
  };

  // a module script that cannot load (itself or any piece it imports), or an
  // error thrown before the page has rendered, leaves the page with its head
  // only: say so
  window.addEventListener(
    'error',
    function (event) {
      var el = event.target;
      if (el && el.tagName === 'SCRIPT' && el.type === 'module') window.__v1fail();
      else if (event instanceof ErrorEvent && !(window.__site && window.__site.ready)) window.__v1fail();
    },
    true,
  );
}
