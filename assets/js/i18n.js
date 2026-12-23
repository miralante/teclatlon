/* ==========================================================================
   Teclatlon · Internationalization (i18n)
   Exposes window.App.i18n. Load AFTER utils.js and BEFORE tts.js/feedback.js.
   Standard order: utils.js -> i18n.js -> tts.js -> storage.js -> feedback.js
   -> strings.es.js -> strings.en.js -> data.js -> app.js.

   Active language: localStorage 'teclatlon:locale' if supported; otherwise
   detected from navigator.language (first 2-letter prefix in SUPPORTED,
   fallback `en`, the source of truth).

   Each strings.<locale>.js calls App.i18n.register({key: 'text', ...}, 'es'|'en').
   ========================================================================== */

(function () {
  "use strict";

  window.App = window.App || {};

  var STORAGE_KEY = "teclatlon:locale";
  var DEFAULT_LOCALE = "en";
  var TITLE_SUFFIX = " | Teclatlon";

  /* Built-in shell strings. strings.<locale>.js may override any of them:
     register() deep-merges over this table. */
  var DICT = {
    es: {
      core: {
        back: 'Menú de Teclatlon',
        close: 'Cerrar',
        next: 'Siguiente →',
        save: 'Guardar',
        cancel: 'Cancelar',
        understood: 'Entendido',
        listen: '🔊 Escuchar',
        listenInstructions: 'Escuchar las instrucciones',
        listenText: 'Escuchar el texto',
        rest: '¡Llevas un buen rato! Puedes descansar si quieres.',
        restContinue: 'Seguir',
        moreGoal: 'A por más',
        starEarned: '¡Has ganado una estrella!',
        loading: 'Cargando…',
        chrome: { appName: 'Teclatlon' },
        dataProtection: 'Teclatlon no recolecta datos',
        config: 'Configuración',
        aboutApp: 'Sobre la App',
        otraAppLinkHint: 'Se abre en otra aplicación, en una pestaña nueva.',
        apptonomiaName: 'Apptonomia',
        calculiaName: 'Calculia',
        okeymoneyName: 'Okeymoney',
        sinonimiaName: 'Sinonimia'
      },
      feedback: {
        success: '¡Muy bien!',
        encourage: 'Casi. ¡Inténtalo otra vez!'
      }
    },
    en: {
      core: {
        back: 'Teclatlon menu',
        close: 'Close',
        next: 'Next →',
        save: 'Save',
        cancel: 'Cancel',
        understood: 'Got it',
        listen: '🔊 Listen',
        listenInstructions: 'Listen to the instructions',
        listenText: 'Listen to the text',
        rest: 'You have been playing a while! You can rest if you want.',
        restContinue: 'Keep going',
        moreGoal: 'Go for more',
        starEarned: 'You have earned a star!',
        loading: 'Loading…',
        chrome: { appName: 'Teclatlon' },
        dataProtection: 'Teclatlon does not collect data',
        config: 'Settings',
        aboutApp: 'About the App',
        otraAppLinkHint: 'Opens another app, in a new tab.',
        apptonomiaName: 'Apptonomia',
        calculiaName: 'Calculia',
        okeymoneyName: 'Okeymoney',
        sinonimiaName: 'Sinonimia'
      },
      feedback: {
        success: 'Well done!',
        encourage: 'Almost. Try again!'
      }
    }
  };

  /* Declared by the app for the shared engine (suite:i18n-core). */
  var SUPPORTED_LOCALES = ["es", "en"];
  var LOCALE_TAGS = { es: "es-ES", en: "en-US" };
  var NATIVE_NAMES = { es: "Español", en: "English" };
  /* suite:i18n-core:begin */
  /* Shared i18n engine: one definition for every suite app (suite:i18n-core).
     Canonical source: apptonomia/scripts/suite/i18n-core.js. The constants above the block
     (STORAGE_KEY, DEFAULT_LOCALE, TITLE_SUFFIX, DICT, SUPPORTED_LOCALES, LOCALE_TAGS,
     NATIVE_NAMES) belong to each app. */
  /* ---- 1. Resolution: which locale is active. ---- */
  /* The languages are the app's (declared above this block, like DICT): adding one
     means editing the app, never this shared block. */
  var SUPPORTED = SUPPORTED_LOCALES;
  var BCP47 = LOCALE_TAGS;
  /* The browser's languages in its order of preference: the first one we support wins
     (standard §2, decision 5). A reader whose first language is not supported still gets
     a supported one from the next entry. */
  function detect() {
    try {
      var list = (navigator.languages && navigator.languages.length)
        ? navigator.languages : [navigator.language || ""];
      for (var i = 0; i < list.length; i++) {
        var prefix = String(list[i] || "").split(/[-_]/)[0].toLowerCase();
        if (SUPPORTED.indexOf(prefix) !== -1) return prefix;
      }
    } catch (e) { /* ignore */ }
    return DEFAULT_LOCALE;
  }

  /* Optional resolvers, checked before ?lang, storage and the browser. An app
     whose language lives somewhere else (sinonimia: the URL hash) adds one with
     App.i18n.addResolver(fn); fn returns 'es', 'en' or anything else. */
  var RESOLVERS = [];

  function urlLocale() {
    try {
      var fromUrl = new URLSearchParams(window.location.search).get("lang");
      if (fromUrl && SUPPORTED.indexOf(fromUrl) !== -1) return fromUrl;
    } catch (e) { /* old browser: ignore */ }
    return null;
  }

  function locale() {
    for (var r = 0; r < RESOLVERS.length; r++) {
      try {
        var found = RESOLVERS[r]();
        if (SUPPORTED.indexOf(found) !== -1) return found;
      } catch (e) { /* a resolver that throws is skipped */ }
    }
    var fromUrl = urlLocale();
    if (fromUrl) return fromUrl;
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved && SUPPORTED.indexOf(saved) !== -1) return saved;
    } catch (e) { /* storage may be off */ }
    return detect();
  }

  /* ?lang= wins over the saved choice, so a choice made on a page opened from a ?lang= link
     must rewrite that parameter first: otherwise the reload, or the repaint, reads the old
     language again. A URL without ?lang= is left as it is. */
  function syncUrlLocale(loc) {
    try {
      var url = new URL(window.location.href);
      if (!url.searchParams.has("lang")) return;
      url.searchParams.set("lang", loc);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch (e) { /* old browser or odd URL: the parameter stays */ }
  }

  /* A reader who arrives from a ?lang= link and has never chosen a language keeps that
     language on the next pages, whose links carry no ?lang=. A saved choice is never
     overwritten: there the link only decides the page it opens. */
  function keepLinkLocale() {
    var fromUrl = urlLocale();
    if (!fromUrl) return;
    try {
      if (SUPPORTED.indexOf(localStorage.getItem(STORAGE_KEY)) === -1) localStorage.setItem(STORAGE_KEY, fromUrl);
    } catch (e) { /* storage may be off */ }
  }

  /* opts.reload: true always reloads, false never does. Without it, the page reloads
     only when no onChange hook is registered (the static-page behaviour). */
  function setLocale(loc, opts) {
    if (SUPPORTED.indexOf(loc) === -1) return;
    try { localStorage.setItem(STORAGE_KEY, loc); } catch (e) { /* ignore */ }
    syncUrlLocale(loc);
    /* A page that repaints in place registers window.LocalePicker.repaint(fn), which
       installs onChange: it keeps its state, so it must not reload. A page without a
       repaint hook reloads in the new language. */
    var reload = opts && typeof opts.reload === "boolean"
      ? opts.reload
      : !(window.LocalePicker && typeof window.LocalePicker.onChange === 'function');
    if (reload) window.location.reload();
  }

  function addResolver(fn) {
    if (typeof fn === "function") RESOLVERS.push(fn);
  }

  function lang() {
    return BCP47[locale()] || BCP47[DEFAULT_LOCALE];
  }

  /* The language's own name ("Español", "English"), for pickers. */
  function labelOf(loc) {
    return NATIVE_NAMES[loc] || "";
  }

  /* Deep merge, so several files (a page's own strings and the app's shared
     strings) can register keys under the same branch. */
  function merge(into, from) {
    for (var key in from) {
      if (!Object.prototype.hasOwnProperty.call(from, key)) continue;
      var value = from[key];
      if (value && typeof value === "object" && !Array.isArray(value)) {
        if (!into[key] || typeof into[key] !== "object") into[key] = {};
        merge(into[key], value);
      } else {
        into[key] = value;
      }
    }
  }

  /* Two signatures:
       register(table, "es" | "en")     one locale per file (the standard)
       register({ es: {...}, en: {...} })  both locales in one call (legacy) */
  function register(table, loc) {
    if (typeof loc !== "string") {
      if (!table || typeof table !== "object") return;
      SUPPORTED.forEach(function (l) { if (table[l]) merge(DICT[l], table[l]); });
      return;
    }
    if (SUPPORTED.indexOf(loc) === -1 || !table || typeof table !== "object") return;
    merge(DICT[loc], table);
  }

  /* ---- 2. Dictionary: registration, lookup and text (no DOM). ---- */
  function lookup(table, key) {
    var parts = key.split(".");
    var current = table;
    for (var i = 0; i < parts.length; i++) {
      if (current == null) return undefined;
      current = current[parts[i]];
    }
    return current;
  }

  function lookupRaw(key) {
    if (typeof key !== "string") return undefined;
    var loc = locale();
    var value = lookup(DICT[loc], key);
    if (value === undefined && loc !== DEFAULT_LOCALE) value = lookup(DICT[DEFAULT_LOCALE], key);
    return value;
  }

  /* Plural category (one, few, many, other...) of a count in a locale. Intl gives the
     rule of each language; without Intl only 1 is "one". */
  var pluralRules = {};
  function pluralCategory(count, loc) {
    var n = Number(count);
    try {
      if (typeof Intl !== "undefined" && Intl.PluralRules) {
        if (!pluralRules[loc]) pluralRules[loc] = new Intl.PluralRules(BCP47[loc] || loc);
        return pluralRules[loc].select(n);
      }
    } catch (e) { /* unknown tag: use the simple rule */ }
    return n === 1 ? "one" : "other";
  }

  /* True when the key has a value in the active locale or in the default one. */
  function has(key) {
    var value = lookupRaw(key);
    return value !== undefined && value !== null;
  }

  /* A key missing in both locales returns the key itself, so it is never blank. The
     consumers that have a built-in label test for that (suite-chrome, feedback). The
     warning is logged once per key and locale. */
  var warned = {};

  /* params (optional): replaces each {name} with params.name; a placeholder
     without a value is left as it is. A plural entry (an object with one, other...
     forms) is chosen by params.count. */
  function t(key, params) {
    if (typeof key !== "string") return "";
    var loc = locale();
    var value = lookupRaw(key);
    if (value && typeof value === "object" && !Array.isArray(value) && params && params.count !== undefined) {
      var form = pluralCategory(params.count, loc);
      value = value[form] !== undefined ? value[form] : value.other;
    }
    if (value === undefined || value === null || (typeof value === "object" && !Array.isArray(value))) {
      var id = loc + ":" + key;
      if (!warned[id] && window.console && console.warn) {
        warned[id] = true;
        console.warn("[i18n] missing key:", key, "(locale=" + loc + ")");
      }
      return key;
    }
    if (Array.isArray(value)) value = value.join(", ");
    value = String(value);
    if (params) {
      value = value.replace(/\{(\w+)\}/g, function (mark, name) {
        return params[name] !== undefined ? String(params[name]) : mark;
      });
    }
    return value;
  }

  /* A random entry of an array key (e.g. feedback.success). */
  function pick(key) {
    var value = lookupRaw(key);
    if (!Array.isArray(value) || !value.length) return "";
    return value[Math.floor(Math.random() * value.length)];
  }

  /* The noun that follows a star count: "1 estrella", "2 estrellas". */
  function starsWord(count) {
    return t(Number(count) === 1 ? "core.starOne" : "core.starOther");
  }

  /* Structured data trees (escenarios, variantes, pasos...) are returned as
     they are, not flattened: register them with register({data: {...}}, loc)
     and read them with App.i18n.data("data"). */
  function data(key) {
    return lookupRaw(key);
  }

  /* ---- 3. DOM binding: writes translated text into the page. ---- */
  function apply(root) {
    root = root || document;
    var i;
    var nodes = root.querySelectorAll("[data-i18n]");
    for (i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute("data-i18n"));
    var aria = root.querySelectorAll("[data-i18n-aria]");
    for (i = 0; i < aria.length; i++) aria[i].setAttribute("aria-label", t(aria[i].getAttribute("data-i18n-aria")));
    var hints = root.querySelectorAll("[data-i18n-placeholder]");
    for (i = 0; i < hints.length; i++) hints[i].setAttribute("placeholder", t(hints[i].getAttribute("data-i18n-placeholder")));
    var meta = root.querySelectorAll("[data-i18n-meta]");
    for (i = 0; i < meta.length; i++) meta[i].setAttribute("content", t(meta[i].getAttribute("data-i18n-meta")));
    var titleKey = document.documentElement.getAttribute("data-i18n-title");
    if (titleKey) document.title = t(titleKey) + TITLE_SUFFIX;
  }

  /* applyTo("#selector") or applyTo(element): applies the bindings inside one
     part of the page (for example a block rendered after a round). */
  function applyTo(target) {
    apply(typeof target === "string" ? document.querySelector(target) : target);
  }

  function init() {
    keepLinkLocale();
    document.documentElement.lang = locale();
    apply(document);
  }

  window.App.i18n = {
    SUPPORTED: SUPPORTED,
    DEFAULT_LOCALE: DEFAULT_LOCALE,
    STORAGE_KEY: STORAGE_KEY,
    locale: locale,
    setLocale: setLocale,
    lang: lang,
    register: register,
    addResolver: addResolver,
    t: t,
    has: has,
    pick: pick,
    data: data,
    apply: apply,
    applyTo: applyTo,
    starsWord: starsWord,
    labelOf: labelOf
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  /* suite:i18n-core:end */

})();
