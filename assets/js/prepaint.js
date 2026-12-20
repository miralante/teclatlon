/* ==========================================================================
   prepaint.js — the suite's pre-paint locale script.

   Canonical file: apptonomia/scripts/suite/prepaint.js. Every app holds a whole
   copy (scripts/suite/sync-whole-files.js). Never edit a copy.

   Load it as a plain <script src> (no defer, no async) in <head>, before the
   stylesheets and before the engine. It sets <html lang>, and the page title and
   meta description when the app configures them, before the first paint. The
   engine translates the text when it loads.

   Its settings are data attributes on its own <script> tag, so the file is the
   same in every app and the CSP stays script-src 'self' (no inline code):

     data-storage-key="<app>:locale"   the key the picker and the engine write (required)
     data-locales="es,en"              supported locales, in order (required)
     data-default="en"                 fallback locale, one of data-locales (required)
     data-title-<locale>="…"           optional: document title for that locale
     data-description-<locale>="…"     optional: meta description for that locale
     data-hash-locale                  optional: a #/<locale>/… route wins over the rest

   Resolution: the engine's locale when the engine is already loaded; otherwise
   (with data-hash-locale) the #/<locale> route, then ?lang=, the stored choice,
   the browser languages (first supported prefix), then the default. It never
   writes to storage.
   ========================================================================== */
(function () {
  'use strict';

  var script = document.currentScript;
  if (!script) return;

  function attr(name) {
    return (script.getAttribute(name) || '').replace(/^\s+|\s+$/g, '');
  }

  var storageKey = attr('data-storage-key');
  var locales = attr('data-locales').split(',').map(function (code) {
    return code.replace(/^\s+|\s+$/g, '');
  }).filter(Boolean);
  var fallback = attr('data-default');
  var hashRoute = script.hasAttribute('data-hash-locale');

  /* A broken configuration must not break the page: do nothing and let the engine decide. */
  if (!storageKey || !locales.length || locales.indexOf(fallback) === -1) return;

  function supported(code) {
    return locales.indexOf(code) !== -1 ? code : '';
  }

  function fromHash() {
    if (!hashRoute) return '';
    return supported((location.hash || '').replace(/^#\/?/, '').split('/')[0]);
  }

  function fromSearch() {
    try { return supported(new URLSearchParams(location.search).get('lang') || ''); }
    catch (e) { return ''; }
  }

  function fromStorage() {
    try { return supported(localStorage.getItem(storageKey) || ''); }
    catch (e) { return ''; }
  }

  function fromBrowser() {
    var list = navigator.languages && navigator.languages.length
      ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var found = supported(String(list[i] || '').split(/[-_]/)[0].toLowerCase());
      if (found) return found;
    }
    return '';
  }

  var engine = window.App && App.i18n ? App.i18n : null;
  var locale = engine && typeof engine.locale === 'function'
    ? engine.locale()
    : fromHash() || fromSearch() || fromStorage() || fromBrowser() || fallback;

  document.documentElement.lang = locale;

  var title = attr('data-title-' + locale);
  if (title) document.title = title;
  var description = attr('data-description-' + locale);
  var meta = document.querySelector('meta[name="description"]');
  if (description && meta) meta.setAttribute('content', description);

  if (engine && typeof engine.apply === 'function') engine.apply(document);
})();
