/* Apptonomia — locale picker (dropdown de siglas).
   Componente reutilizable para las 8 apps de la suite. Cada app lo
   incluye con UN solo cambio en su HTML:

     <div id="locale-picker"></div>
     <script src="assets/js/locale-picker.js" defer></script>

   El script se autobusca los archivos `assets/js/strings.*.js` o
   `assets/js/strings.*.js` del directorio actual (cualquier ruta
   relativa donde estén las traducciones), descubre los idiomas
   disponibles y construye el dropdown dinámicamente.

   Funciona con CUALQUIER app de la suite:
   - Si la app expone `App.i18n.locale()` / `App.i18n.register(table, locale)`,
     el componente re-aplica las traducciones al cambiar (igual que el
     switcher de 2 botones que tenía cada app).
   - Para repintar en la misma pagina, la app registra `window.LocalePicker.repaint(fn)`; sin registro, el idioma recarga la pagina.
   - (Antiguo) window.LocalePicker.onChange(locale,
     nativeName, prev)`. Se llama SIEMPRE, tenga o no `App.i18n`:
     hay páginas cuyo contenido no son tablas sino pares de bloques
     `[data-lang-block]` que se muestran u ocultan moviendo un
     atributo en <html> (about/ y legal/, por ejemplo en Sinonimia).

   Accesibilidad:
   - Botón con `aria-haspopup="listbox"`, `aria-expanded`, `aria-label`
     dinámico ("Idioma: Español").
   - Panel con `role="listbox"`, opciones con `role="option"` y
     `aria-selected`.
   - Cierre con Escape, click-fuera, o selección.
   - Foco se mantiene en el botón al cerrar.

   Visualmente:
   - Sigla en mayúsculas del locale activo + chevron pequeño.
   - Panel flotante debajo del botón, fondo claro, borde sutil.
   - Animación de entrada de 120 ms.

   Multi-idioma nativo: cada opción muestra el nombre del idioma en
   SU PROPIO idioma ("Español" para es, "English" para en, etc.) —
   no se traduce a la locale activa, porque entonces perdería
   identidad visual al cambiar.

   Cabecera: el ⚙️ es el único control fijo. Abre el cajón de ajustes:
   idioma, tema, tamaño de letra, alto contraste y, si la app tiene sonido,
   sus interruptores. El idioma vive dentro del cajón, como primera fila, en
   las ocho apps que usan este componente, así que hay un solo sitio donde
   cambiar preferencias. Es el modelo de la suite y lo activa
   `languageInDrawer: true`.

   Teclatlon conserva sus propios controles de accesibilidad (`standardRows:
   false`) y el componente mueve esos controles al cajón compartido.

   El cajón NO lleva enlace "Más ajustes": cada proyecto tiene su propia
   ruta de ajustes en su navegación, y un segundo acceso al mismo sitio
   dentro de otro control era una configuración repetida. Por eso
   `settingsHref` ya no existe. */
(function () {
  'use strict';

  /* ============================================================
     Configuración inyectable.
     Cada app puede sobreescribir ANTES de cargar este script:
       <script>window.LocalePickerConfig = { storageKey: 'miapp:locale', path: 'assets/js/strings' };</script>
     `path: null` (o `path: ''`) desactiva el descubrimiento por HEAD
     (modo "skip discovery") — útil para apps con strings inline.
     ============================================================ */
  /* Punto de enganche público. Una página sin `App.i18n` registra aquí
     su manejador y el componente se lo llama en cada cambio de idioma
     (ver apply(), paso 2b). Antes este objeto no lo creaba nadie y el
     hook solo existía en el comentario de arriba. */
  window.LocalePicker = window.LocalePicker || {};
  var cfg = window.LocalePickerConfig || {};
  var STORAGE_KEY = cfg.storageKey || 'apptonomia:locale';
  var STRINGS_PATH = cfg.path !== undefined ? cfg.path : 'assets/js/strings';
  var LOCALE_LABELS = cfg.localeLabels || null; // override opcional
  var ON_CHANGE = cfg.onChange || null; // callback custom si no usa App.i18n
  var DEFAULT_LOCALE = cfg.defaultLocale || 'en';
  var ENABLE_SETTINGS = cfg.settings !== false;
  /* standardRows: false leaves the drawer to the app for its own accessibility
     controls (text size, theme, contrast). It is only for apps that also set
     soundSettings: false. extraRowsId: id of a container in the app markup whose
     rows are moved into the drawer after the standard ones, keeping their ids
     and listeners. Neither option changes the drawer for apps that omit them. */
  var STANDARD_ROWS = cfg.standardRows !== false;
  var EXTRA_ROWS_ID = cfg.extraRowsId || null;
  /* `languageInDrawer: true` deja el desplegable DENTRO del cajón
     compartido, como su primera fila, y el ⚙️ solo en la cabecera. Por
     defecto (false) el idioma se queda en #locale-picker, junto al ⚙️,
     y llegar a él cuesta un clic en lugar de dos. */
  var LANGUAGE_IN_DRAWER = cfg.languageInDrawer === true;
  var SETTINGS_KEY = cfg.settingsStorageKey || (STORAGE_KEY + ':accessibility');
  var SOUND_SETTINGS_KEY = cfg.soundStorageKey || 'apptonomia:sounds';
  var SOUND_SETTINGS_ENABLED = cfg.soundSettings !== false;
  /* Prefijo de las claves que guarda la app (p. ej. 'calculia:'). Si existe, el
     cajón muestra «Borrar todo y empezar de cero»; si no, la fila no aparece. */
  var RESET_PREFIX = cfg.storagePrefix || null;
  /* Apps whose body copy is sized in px through --text-base (Apptonomia's
     landing) do not resize when only the root font-size moves, so they
     opt in and this component scales that token as well. */
  var TEXT_BASE_TOKEN = cfg.textBaseToken === true;
  var _discoveredLocales = null;  /* populado por discoverLocales */
  var _activeLocale = null;        /* populado por discoverLocales */

  /* El cajón del ⚙️ vive en locale-settings.js. Se carga junto a este script
     (misma carpeta) y solo en las páginas que muestran ajustes. */
  var SELF_SRC = (document.currentScript && document.currentScript.src) || '';
  var SETTINGS_SRC = cfg.settingsSrc ||
    (SELF_SRC ? SELF_SRC.replace(/locale-picker\.js([?#].*)?$/, 'locale-settings.js') : 'locale-settings.js');
  var settingsApi = null;

  function settingsEnv() {
    return {
      cfg: cfg, DEFAULT_LOCALE: DEFAULT_LOCALE, STANDARD_ROWS: STANDARD_ROWS,
      EXTRA_ROWS_ID: EXTRA_ROWS_ID, LANGUAGE_IN_DRAWER: LANGUAGE_IN_DRAWER,
      SETTINGS_KEY: SETTINGS_KEY, SOUND_SETTINGS_KEY: SOUND_SETTINGS_KEY,
      SOUND_SETTINGS_ENABLED: SOUND_SETTINGS_ENABLED, RESET_PREFIX: RESET_PREFIX,
      TEXT_BASE_TOKEN: TEXT_BASE_TOKEN
    };
  }

  function loadSettingsModule(done) {
    if (window.LocalePickerSettings) { done(); return; }
    var script = document.createElement('script');
    script.src = SETTINGS_SRC;
    script.onload = done;
    script.onerror = done; /* sin el cajón, el idioma sigue funcionando */
    document.head.appendChild(script);
  }

  /* Repintado en la misma pagina (estandar i18n, seccion de repintado). La pagina
     registra sus funciones con window.LocalePicker.repaint(fn). La primera registrada
     instala window.LocalePicker.onChange, asi que el motor ya no recarga. Al cambiar
     de idioma: <html lang>, ?lang de la URL si la hay, App.i18n.apply() si existe,
     cada funcion registrada, y el cierre del cajon de ajustes (la recarga de antes
     lo cerraba). Registrar dentro de DOMContentLoaded: los scripts diferidos se
     ejecutan antes de ese evento, en cualquier orden. */
  var repaints = [];
  function repaintInPlace(locale) {
    document.documentElement.lang = locale;
    /* La URL va antes que el texto: ?lang= gana a la eleccion guardada, asi que apply()
       leeria el idioma anterior. El motor ya la actualiza en setLocale(); aqui se cubre
       la pagina que no lo carga. */
    try {
      var url = new URL(window.location.href);
      if (url.searchParams.has('lang')) {
        url.searchParams.set('lang', locale);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch (e) { /* una URL rara conserva su parametro */ }
    if (window.App && App.i18n && typeof App.i18n.apply === 'function') App.i18n.apply();
    for (var i = 0; i < repaints.length; i++) repaints[i](locale);
    if (settingsApi && typeof settingsApi.close === 'function') settingsApi.close();
  }
  window.LocalePicker = window.LocalePicker || {};
  window.LocalePicker.repaint = function (fn) {
    repaints.push(fn);
    window.LocalePicker.onChange = repaintInPlace;
  };

  function buildSettingsDrawer() {
    if (!window.LocalePickerSettings) return;
    settingsApi = window.LocalePickerSettings.create(settingsEnv());
    settingsApi.build();
  }

  /* Mapa de etiquetas nativas (cómo se llama cada idioma en sí
     mismo). Si la app pasa su propio `localeLabels`, se usa ese;
     si no, usamos este fallback para los idiomas soportados. */
  /* Name shown for a locale: the app's override, else the engine's (App.i18n.labelOf),
     else the code in capitals. */
  function nativeLabel(loc) {
    if (LOCALE_LABELS && LOCALE_LABELS[loc]) return LOCALE_LABELS[loc];
    var api = window.App && window.App.i18n;
    var fromEngine = api && typeof api.labelOf === 'function' ? api.labelOf(loc) : '';
    return fromEngine || loc.toUpperCase();
  }

  /* ============================================================
     Descubrimiento de locales disponibles.
     Estrategia: comprobar en HEAD el archivo `strings.<idioma>.js` de STRINGS_PATH
     para cada idioma que declara el motor (SUPPORTED_LOCALES).
     Si STRINGS_PATH es null/falsy (modo "skip discovery"), usamos
     directamente NATIVE_LABELS sin hacer ningún fetch. Esto es lo que
     usan apps como sinonimia que guardan sus strings inline en
     assets/js/i18n.js en vez de un archivo por locale.
     ============================================================ */
  /* The engine's list (App.i18n.SUPPORTED) is the source; this is only the
     fallback for a page that has no engine. */
  var SUPPORTED_LOCALES = (window.App && window.App.i18n && window.App.i18n.SUPPORTED) || ['es', 'en'];

  function filterSupportedLocales(locales) {
    return SUPPORTED_LOCALES.filter(function (loc) { return locales.indexOf(loc) !== -1; });
  }

  function discoverLocales(cb) {
    if (!STRINGS_PATH) {
      /* Modo "skip discovery": usamos la lista de locales que la app
         pasó explícitamente (requiredLocales), o caemos al
         fallback de NATIVE_LABELS. */
      cb(filterSupportedLocales(cfg.requiredLocales || SUPPORTED_LOCALES));
      return;
    }
    var found = [];
    var pending = SUPPORTED_LOCALES.length;
    SUPPORTED_LOCALES.forEach(function (loc) {
      var url = STRINGS_PATH + '.' + loc + '.js';
      fetch(url, { method: 'HEAD' }).then(function (r) {
        if (r.ok) found.push(loc);
        if (--pending === 0) cb(found.sort());
      }).catch(function () {
        /* A failed probe is not a missing file: on a first visit the service worker can take
           the page while this HEAD is in flight, and the browser cancels it. The engine supports
           the locale and its strings come from their own script tag, so keep it. */
        if (SUPPORTED_LOCALES.indexOf(loc) !== -1) found.push(loc);
        if (--pending === 0) cb(found.sort());
      });
    });
  }

  /* ============================================================
     Render del dropdown.
     ============================================================ */
  /* Render del dropdown de idioma. Por defecto en la cabecera, dentro
     de #locale-picker: el idioma es un control de primer nivel, no un
     subapartado del cajón de ajustes. Con `languageInDrawer` ese mismo
     #locale-picker ya vive dentro del cajón y se construye ahí. */
  function buildUI(locales, activeLocale) {
    locales = filterSupportedLocales(locales);
    var root = document.getElementById('locale-picker');
    if (!root || !locales.length) return;

    var active = locales.indexOf(activeLocale) !== -1 ? activeLocale
      : (locales.indexOf(DEFAULT_LOCALE) !== -1 ? DEFAULT_LOCALE : locales[0]);
    var activeLabel = nativeLabel(active);

    /* Botón trigger */
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'locale-picker-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Idioma: ' + activeLabel);
    btn.innerHTML = '<span class="locale-picker-current">' + active.toUpperCase() + '</span>' +
                     '<svg class="locale-picker-chevron" width="10" height="6" viewBox="0 0 10 6" aria-hidden="true">' +
                     '<path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
                     '</svg>';

    /* Panel */
    var panel = document.createElement('ul');
    panel.className = 'locale-picker-panel';
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-label', 'Idiomas disponibles');

    locales.forEach(function (loc) {
      var label = nativeLabel(loc);
      var li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('data-locale', loc);
      if (loc === active) li.setAttribute('aria-selected', 'true');
      li.innerHTML = '<span class="locale-picker-code">' + loc.toUpperCase() + '</span>' +
                     '<span class="locale-picker-name">' + label + '</span>';
      panel.appendChild(li);
    });

    root.innerHTML = '';
    root.appendChild(btn);
    root.appendChild(panel);

    /* Eventos */
    btn.addEventListener('click', function () { toggle(panel, btn); });
    panel.addEventListener('click', function (e) {
      var li = e.target.closest('li[data-locale]');
      if (!li) return;
      var chosen = li.getAttribute('data-locale');
      close(panel, btn);
      apply(chosen, active);
    });
    document.addEventListener('click', function (e) {
      if (!root.contains(e.target)) close(panel, btn);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close(panel, btn);
    });
  }

  function open(panel, btn) {
    panel.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
  }
  function close(panel, btn) {
    panel.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
  }
  function toggle(panel, btn) {
    if (panel.classList.contains('is-open')) close(panel, btn);
    else open(panel, btn);
  }

  /* ============================================================
     Aplicar el locale elegido.
     Detecta automáticamente si la app tiene App.i18n (patrón
     apptonomia/memofun/teclatlon) o si necesita callback custom.
     ============================================================ */
  function apply(chosen, prev) {
    try { localStorage.setItem(STORAGE_KEY, chosen); } catch (e) {}

    /* 1) Si la app expone App.i18n.locale(), úsalo para re-aplicar
          las traducciones en caliente. */
    if (window.App && window.App.i18n && typeof window.App.i18n.locale === 'function') {
      /* Every suite app exposes App.i18n.setLocale (the engine). It recarga la página
         o repinta, según tenga o no un repintado registrado. */
      var api = window.App.i18n;
      if (typeof api.setLocale === 'function') api.setLocale(chosen);
    }

    /* 2) Callback custom (para apps que no usan App.i18n). */
    if (typeof ON_CHANGE === 'function') {
      ON_CHANGE(chosen, nativeLabel(chosen));
    }

    /* 2b) Hook público `window.LocalePicker.onChange`. Va DESPUÉS del
       camino de App.i18n a propósito: en las apps con tablas las
       traducciones ya están aplicadas y este aviso solo les llega a las
       que se hayan registrado. Sin él, una página sin App.i18n recibe
       el cambio de idioma en el localStorage y en nada más: el
       desplegable parece funcionar y la página no se entera. */
    if (typeof window.LocalePicker.onChange === 'function') {
      window.LocalePicker.onChange(
        chosen,
        nativeLabel(chosen),
        prev
      );
    } else if (typeof ON_CHANGE !== 'function' && !(window.App && window.App.i18n)) {
      /* 2c) A page with no engine and no listener (404.html): nothing else would show the
         choice, so it reloads, as the engine does. ?lang= beats the saved choice, so it moves too. */
      var next = new URL(window.location.href);
      if (next.searchParams.has('lang')) next.searchParams.set('lang', chosen);
      if (next.href === window.location.href) window.location.reload();
      else window.location.replace(next.href);
      return;
    }

    /* 3) Reflejar el cambio en la UI del propio picker. */
    var btn = document.querySelector('.locale-picker-btn');
    if (btn) {
      btn.querySelector('.locale-picker-current').textContent = chosen.toUpperCase();
      btn.setAttribute('aria-label', 'Idioma: ' + (nativeLabel(chosen)));
    }
    if (settingsApi) settingsApi.refresh();
    document.querySelectorAll('.locale-picker-panel li[data-locale]').forEach(function (li) {
      var sel = li.getAttribute('data-locale') === chosen;
      li.setAttribute('aria-selected', sel ? 'true' : 'false');
    });
  }

  /* ============================================================
     Bootstrap: detectar locale actual y construir UI.
     Orden de detección (el mismo que el motor compartido, assets/js/i18n.js,
     salvo ?lang=, que el motor resuelve antes de llegar aquí):
       1) elección guardada en localStorage
       2) idiomas del navegador (navigator.languages), en orden
       3) DEFAULT_LOCALE
     ============================================================ */
  function detectLocale() {
    /* With the engine loaded, ask it: it already applies ?lang, the saved choice and
       the browser languages in the same order. */
    var engine = window.App && window.App.i18n;
    if (engine && typeof engine.locale === 'function') return engine.locale();
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (SUPPORTED_LOCALES.indexOf(saved) !== -1) return saved;
    } catch (e) {}
    /* Same rule as the engine (standard §2, decision 5): the first browser language
       we support, scanning the whole list in the reader's order of preference. */
    var list = (navigator.languages && navigator.languages.length)
      ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var prefix = String(list[i] || '').split(/[-_]/)[0].toLowerCase();
      if (SUPPORTED_LOCALES.indexOf(prefix) !== -1) return prefix;
    }
    return DEFAULT_LOCALE;
  }

  function init() {
    var current = detectLocale();
    discoverLocales(function (locales) {
      if (locales.length === 0) {
        /* Fallback: si el fetch HEAD falla (file:// sin servidor), usar
           SOLO los locales hardcodeados que la app pasó en cfg o el
           fallback de idiomas soportados. Esto permite que el componente
           funcione también en previews locales. */
        locales = filterSupportedLocales(cfg.requiredLocales || SUPPORTED_LOCALES);
      }
      _discoveredLocales = locales;
      _activeLocale = current;

      /* El ⚙️ se inserta antes que nada porque es hermano del
         #locale-picker —o, con `languageInDrawer`, el único control de
         esa fila—, no hijo: el orden de los dos controles en la
         cabecera no depende de cuál se construya primero. */

      /* El idioma va a la cabecera —o al cajón, con `languageInDrawer`—,
         tenga la app o no el ⚙️. buildSettingsDrawer() corre antes y, cuando la
         fila de idioma va dentro del cajón, ya ha movido #locale-picker
         allí: buildUI() lo rellena donde esté. */
      var showLanguage = function () { buildUI(locales, current); };
      if (ENABLE_SETTINGS) loadSettingsModule(function () { buildSettingsDrawer(); showLanguage(); });
      else showLanguage();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
