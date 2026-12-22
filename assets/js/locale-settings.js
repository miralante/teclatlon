/* ============================================================
   Suite locale-settings: the ⚙️ drawer (theme, text size, contrast, sounds and
   the reset rows). locale-picker.js loads this file next to itself, and only on
   pages that show the gear. Do not load it on its own: create() needs the
   configuration that locale-picker.js passes in (env).
   Canonical source: apptonomia/doc/templates/js/locale-settings.js. Copies in each
   app must stay byte-identical.
   ============================================================ */
(function () {
  function create(env) {
    var cfg = env.cfg;
    var DEFAULT_LOCALE = env.DEFAULT_LOCALE;
    var STANDARD_ROWS = env.STANDARD_ROWS;
    var EXTRA_ROWS_ID = env.EXTRA_ROWS_ID;
    var LANGUAGE_IN_DRAWER = env.LANGUAGE_IN_DRAWER;
    var SETTINGS_KEY = env.SETTINGS_KEY;
    var SOUND_SETTINGS_KEY = env.SOUND_SETTINGS_KEY;
    var SOUND_SETTINGS_ENABLED = env.SOUND_SETTINGS_ENABLED;
    var RESET_PREFIX = env.RESET_PREFIX;
    var TEXT_BASE_TOKEN = env.TEXT_BASE_TOKEN;
    var settingsState = null;
    var soundState = null;
    var baseRootFontSize = null;
    var baseTextBaseSize = null;
    var textSizeIsExplicit = false;
  /* ============================================================
     Shared accessibility settings.
     The gear sits next to the language picker on the top right of
     the header, on every suite app. Its drawer holds ONLY the
     controls it is the only entry point for: theme, text size, high
     contrast and — where the app has sounds — their switches.
     The language is not repeated in here, and there is no "more
     settings" link: each project already exposes its own settings
     route from its own navigation, so a second way in was a
     duplicated control. Teclatlon keeps its own accessibility rows in the
     shared drawer (`standardRows: false`). With `languageInDrawer` the drawer
     DOES take the language as its
     first row, and the header keeps the gear alone.
     ============================================================ */
  var SETTINGS_COPY = {
    es: {
      title: 'Ajustes', close: 'Cerrar ajustes', textSize: 'Tamaño de letra',
      small: 'Pequeño', normal: 'Normal', large: 'Grande',
      theme: 'Tema', themeLight: 'Claro', themeDark: 'Oscuro',
      language: '🌐 Idioma',
      contrast: 'Alto contraste', successSound: 'Sonido de acierto', errorSound: 'Sonido de error', help: 'Se guarda en este dispositivo.',
      resetLabel: 'Borra el progreso, las estrellas y los ajustes de este dispositivo. La app vuelve a empezar de cero.',
      resetButton: 'Borrar todo y empezar de cero', resetWarn: '¿Seguro? Se borrará todo lo guardado en este dispositivo. No se puede deshacer.',
      resetYes: 'Sí, borrar todo', resetNo: 'No, cancelar',
      personalLabel: 'Borra el nombre y los datos personales guardados en este dispositivo. El progreso se conserva.',
      personalButton: 'Borrar los datos de la persona', personalWarn: '¿Seguro? Se borrarán los datos personales de este dispositivo. El progreso se conserva.',
      personalYes: 'Sí, borrar', personalNo: 'No, cancelar', personalDone: 'Hecho. Se han borrado los datos personales.'
    },
    en: {
      title: 'Settings', close: 'Close settings', textSize: 'Text size',
      small: 'Small', normal: 'Normal', large: 'Large',
      theme: 'Theme', themeLight: 'Light', themeDark: 'Dark',
      language: '🌐 Language',
      contrast: 'High contrast', successSound: 'Correct answer sound', errorSound: 'Error sound', help: 'Saved on this device.',
      resetLabel: 'Deletes the progress, stars and settings saved on this device. The app starts again from zero.',
      resetButton: 'Delete everything and start from zero', resetWarn: 'Are you sure? Everything saved on this device will be deleted. This cannot be undone.',
      resetYes: 'Yes, delete everything', resetNo: 'No, cancel',
      personalLabel: 'Deletes the name and personal data saved on this device. The progress is kept.',
      personalButton: 'Erase the person’s data', personalWarn: 'Are you sure? The personal data saved on this device will be deleted. The progress is kept.',
      personalYes: 'Yes, erase', personalNo: 'No, cancel', personalDone: 'Done. The personal data has been erased.'
    }
  };

  /* Temas que la suite soporta: claro y oscuro. Antes estaba tambien
     "auto", que no fijaba atributo y dejaba que el navegador aplicase
     prefers-color-scheme; en un equipo en oscuro el sitio salia
     oscuro sin que nadie lo hubiera pedido, y eso no es elegir un
     tema. Los dos valores se aplican con data-theme, que es lo que
     escuchan las paletas de cada tokens.css. Un "auto" ya guardado se
     migra a "light" al leer, por no estar en la lista. */
  var THEMES = ['light', 'dark'];

  function settingsLocale() {
    var loc = '';
    if (window.App && window.App.i18n && typeof window.App.i18n.locale === 'function') {
      loc = window.App.i18n.locale();
    }
    if (!loc) loc = document.documentElement.lang || DEFAULT_LOCALE;
    return String(loc).slice(0, 2).toLowerCase() === 'en' ? 'en' : 'es';
  }

  function loadSettings() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); } catch (e) {}
    saved = saved && typeof saved === 'object' ? saved : {};
    textSizeIsExplicit = saved.textSizeSet === true || saved.textSize === 'small' || saved.textSize === 'large';
    return {
      textSize: ['small', 'normal', 'large'].indexOf(saved.textSize) !== -1 ? saved.textSize : 'normal',
      textSizeSet: textSizeIsExplicit,
      theme: THEMES.indexOf(saved.theme) !== -1 ? saved.theme : 'light',
      contrast: saved.contrast === true
    };
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settingsState)); } catch (e) {}
  }

  function loadSoundSettings() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(SOUND_SETTINGS_KEY) || 'null'); } catch (e) {}
    saved = saved && typeof saved === 'object' ? saved : {};
    return { success: saved.success !== false, error: saved.error === true };
  }

  function saveSoundSettings() {
    if (!SOUND_SETTINGS_ENABLED) return;
    try { localStorage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(soundState)); } catch (e) {}
  }

  /* El conmutador de alto contraste y el de tema son la misma palanca
     para quien tiene baja visión: el contraste es el extremo de la
     misma serie. Cuando el contraste está activo manda sobre el tema,
     y por eso se aplica y se revierte data-theme en ambos sentidos. */
  function applyTheme() {
    var html = document.documentElement;
    if (settingsState.contrast) {
      html.setAttribute('data-theme', 'contrast');
    } else {
      /* Siempre se fija el atributo. Antes el tema "auto" lo quitaba y
         dejaba `:root:not([data-theme])` de las hojas de tokens decidir
         por prefers-color-scheme; sin "auto" ese bloque ya no decide
         nada, porque data-theme siempre esta. */
      html.setAttribute('data-theme', settingsState.theme);
    }
  }

  function applySettings() {
    if (!STANDARD_ROWS) return;
    var html = document.documentElement;
    if (baseRootFontSize === null) baseRootFontSize = parseFloat(window.getComputedStyle(html).fontSize) || 16;
    html.setAttribute('data-a11y-text', settingsState.textSize);
    html.setAttribute('data-a11y-contrast', settingsState.contrast ? 'high' : 'normal');
    html.style.fontSize = settingsState.textSize === 'normal'
      ? ''
      : (baseRootFontSize * (settingsState.textSize === 'large' ? 1.15 : 0.9)) + 'px';
    if (textSizeIsExplicit) {
      var scale = settingsState.textSize === 'large' ? 1.15 : (settingsState.textSize === 'small' ? 0.9 : 1);
      if (TEXT_BASE_TOKEN) {
        if (baseTextBaseSize === null) {
          baseTextBaseSize = parseFloat(window.getComputedStyle(html).getPropertyValue('--text-base')) || 18;
        }
        html.style.setProperty('--text-base', (baseTextBaseSize * scale) + 'px');
      }
      html.style.setProperty('--text-scale', scale);
    } else if (TEXT_BASE_TOKEN) {
      /* Sin elección explícita los tokens vuelven a la hoja: si se
         quedaron fijados en <html> el "Normal" ya no significaría lo
         mismo que el tamaño de la hoja de estilos. */
      html.style.removeProperty('--text-base');
      html.style.removeProperty('--text-scale');
    }
    applyTheme();
  }

  /* Borra solo las claves de esta app (por prefijo), nunca todo el almacenamiento,
     porque el navegador puede compartir origen con otras apps de la suite. */
  function clearAppStorage(prefix) {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf(prefix) === 0) keys.push(key);
      }
    } catch (e) { /* storage may be off */ }
    keys.forEach(function (key) {
      try { localStorage.removeItem(key); } catch (e) { /* tolerated */ }
    });
  }

  function renderSettings(drawer) {
    var copy = SETTINGS_COPY[settingsLocale()];
    drawer.querySelector('[data-settings-title]').textContent = copy.title;
    drawer.querySelector('[data-settings-close]').setAttribute('aria-label', copy.close);
    /* Solo existe con `languageInDrawer`: sin esa opción el cajón no
       tiene fila de idioma y no hay nada que traducir. */
    var languageLabel = drawer.querySelector('[data-settings-language-label]');
    if (languageLabel) languageLabel.textContent = copy.language;
    /* App-specific rows (help, reset, person data) are filled before the
       standard-rows early return below, so a drawer with standardRows:false
       still gets their text. */
    var help = drawer.querySelector('[data-settings-help]');
    if (help) help.textContent = copy.help;
    if (RESET_PREFIX) {
      drawer.querySelector('[data-settings-reset-label]').textContent = copy.resetLabel;
      drawer.querySelector('[data-settings-reset]').textContent = copy.resetButton;
      drawer.querySelector('[data-settings-reset-warn]').textContent = copy.resetWarn;
      drawer.querySelector('[data-settings-reset-yes]').textContent = copy.resetYes;
      drawer.querySelector('[data-settings-reset-no]').textContent = copy.resetNo;
    }
    if (typeof cfg.personalReset === 'function') {
      drawer.querySelector('[data-settings-person-label]').textContent = copy.personalLabel;
      drawer.querySelector('[data-settings-person]').textContent = copy.personalButton;
      drawer.querySelector('[data-settings-person-warn]').textContent = copy.personalWarn;
      drawer.querySelector('[data-settings-person-yes]').textContent = copy.personalYes;
      drawer.querySelector('[data-settings-person-no]').textContent = copy.personalNo;
    }
    if (!STANDARD_ROWS) return;
    drawer.querySelector('[data-settings-size-label]').textContent = copy.textSize;
    drawer.querySelector('[data-settings-theme-label]').textContent = copy.theme;
    drawer.querySelector('[data-settings-theme-light]').textContent = copy.themeLight;
    drawer.querySelector('[data-settings-theme-dark]').textContent = copy.themeDark;
    drawer.querySelector('[data-settings-size-small]').textContent = copy.small;
    drawer.querySelector('[data-settings-size-normal]').textContent = copy.normal;
    drawer.querySelector('[data-settings-size-large]').textContent = copy.large;
    drawer.querySelector('[data-settings-contrast-label]').textContent = copy.contrast;
    if (SOUND_SETTINGS_ENABLED) {
      drawer.querySelector('[data-settings-success-label]').textContent = copy.successSound;
      drawer.querySelector('[data-settings-error-label]').textContent = copy.errorSound;
    } else {
      var soundRows = drawer.querySelectorAll('[data-settings-success], [data-settings-error]');
      Array.prototype.forEach.call(soundRows, function (input) {
        var row = input.closest('label');
        if (row) row.remove();
      });
    }
    drawer.querySelectorAll('[data-settings-size]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-settings-size') === settingsState.textSize));
    });
    drawer.querySelectorAll('[data-settings-theme]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-settings-theme') === settingsState.theme));
    });
    var contrast = drawer.querySelector('[data-settings-contrast]');
    contrast.checked = settingsState.contrast;
    if (SOUND_SETTINGS_ENABLED) {
      drawer.querySelector('[data-settings-success]').checked = soundState.success;
      drawer.querySelector('[data-settings-error]').checked = soundState.error;
    }
  }

  var drawerRefs = null;

  function closeSettings(trigger, backdrop, drawer) {
    backdrop.classList.remove('is-open');
    drawer.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    /* El foco vuelve SOLO cuando el cajon ya esta oculto. El elemento que lo
       tenia (el boton de cerrar) vive dentro del cajon, y ocultar un subarbol
       que contiene el elemento con el foco lo manda a <body>: hacerlo aqui,
       160 ms antes de que el cajon desapareciera, pasaba cualquier comprobacion
       que solo mirase aria-expanded y dejaba sin foco a quien navega con
       teclado. */
    window.setTimeout(function () {
      backdrop.hidden = true;
      drawer.hidden = true;
      trigger.focus();
    }, 160);
  }

  function buildSettings() {
    settingsState = loadSettings();
    soundState = loadSoundSettings();
    saveSoundSettings();
    applySettings();

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'locale-settings-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'accessibility-settings');
    trigger.setAttribute('aria-label', (SETTINGS_COPY[settingsLocale()] || SETTINGS_COPY.en).title);
    trigger.textContent = '⚙️';
    /* La fila de cabecera se captura ANTES de mover nada: con
       `languageInDrawer` el contenedor del desplegable se va al cajón y
       su parentNode deja de ser la cabecera. */
    var headerLocalePicker = document.getElementById('locale-picker');
    var headerRow = headerLocalePicker ? headerLocalePicker.parentNode : null;
    if (headerRow) {
      if (LANGUAGE_IN_DRAWER) {
        /* En esa fila se queda solo el ⚙️, y .suite-controls está
           alineada al final: sigue cayendo arriba a la derecha. */
        headerRow.appendChild(trigger);
      } else {
        /* Inmediatamente después del desplegable de idioma y dentro de su
           misma fila (que es el extremo derecho de la cabecera), el ⚙️ cae
           arriba a la derecha. No se toca #locale-picker: su panel se
           ancla a ese contenedor y un hijo más lo desplazaría. */
        headerRow.insertBefore(trigger, headerLocalePicker.nextSibling);
      }
    }

    var backdrop = document.createElement('div');
    backdrop.className = 'locale-settings-backdrop';
    backdrop.hidden = true;
    var drawer = document.createElement('aside');
    drawer.id = 'accessibility-settings';
    drawer.className = 'locale-settings-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'accessibility-settings-title');
    drawer.hidden = true;

    /* Con `languageInDrawer` el idioma es la PRIMERA fila del cajón: es
       el ajuste que más se usa, y puesta arriba su panel cae sobre las
       filas siguientes en vez de desbordar el borde inferior. */
    var languageRow = LANGUAGE_IN_DRAWER
      ? '<div class="locale-settings-row locale-settings-language" data-settings-language-row>' +
          '<span data-settings-language-label></span></div>'
      : '';
    drawer.innerHTML =
      '<div class="locale-settings-drawer-header">' +
        '<h2 id="accessibility-settings-title" data-settings-title></h2>' +
        '<button type="button" class="locale-settings-close" data-settings-close>✕</button>' +
      '</div>' +
      '<div class="locale-settings-drawer-body">' +
        languageRow +
        '<div class="locale-settings-row"><span data-settings-theme-label></span>' +
          '<div class="locale-settings-options" role="group">' +
            '<button type="button" data-settings-theme="light" data-settings-theme-light></button>' +
            '<button type="button" data-settings-theme="dark" data-settings-theme-dark></button>' +
          '</div>' +
        '</div>' +
        '<div class="locale-settings-row"><span data-settings-size-label></span>' +
          '<div class="locale-settings-options" role="group">' +
            '<button type="button" data-settings-size="small" data-settings-size-small></button>' +
            '<button type="button" data-settings-size="normal" data-settings-size-normal></button>' +
            '<button type="button" data-settings-size="large" data-settings-size-large></button>' +
          '</div>' +
        '</div>' +
        '<label class="locale-settings-row locale-settings-check"><span data-settings-contrast-label></span>' +
          '<input type="checkbox" data-settings-contrast></label>' +
        '<label class="locale-settings-row locale-settings-check"><span data-settings-success-label></span>' +
          '<input type="checkbox" data-settings-success></label>' +
        '<label class="locale-settings-row locale-settings-check"><span data-settings-error-label></span>' +
          '<input type="checkbox" data-settings-error></label>' +
        '<div class="locale-settings-row locale-settings-reset" data-settings-person-row>' +
          '<p data-settings-person-label></p>' +
          '<button type="button" data-settings-person></button>' +
          '<div class="locale-settings-reset-confirm" data-settings-person-confirm hidden>' +
            '<p data-settings-person-warn></p>' +
            '<div class="locale-settings-options" role="group">' +
              '<button type="button" data-settings-person-no></button>' +
              '<button type="button" data-settings-person-yes></button>' +
            '</div>' +
          '</div>' +
          '<p class="locale-settings-person-done" data-settings-person-done aria-live="polite"></p>' +
        '</div>' +
        '<div class="locale-settings-row locale-settings-reset" data-settings-reset-row>' +
          '<p data-settings-reset-label></p>' +
          '<button type="button" data-settings-reset></button>' +
          '<div class="locale-settings-reset-confirm" data-settings-reset-confirm hidden>' +
            '<p data-settings-reset-warn></p>' +
            '<div class="locale-settings-options" role="group">' +
              '<button type="button" data-settings-reset-no></button>' +
              '<button type="button" data-settings-reset-yes></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<p class="locale-settings-help" data-settings-help></p>' +
      '</div>';

    /* Without the standard rows, drop their markup from the drawer. */
    if (!STANDARD_ROWS) {
      ['[data-settings-theme-label]', '[data-settings-size-label]', '[data-settings-contrast-label]', '[data-settings-help]']
        .forEach(function (sel) {
          var el = drawer.querySelector(sel);
          if (el) (el.closest('.locale-settings-row') || el).remove();
        });
    }
    /* Move the app's own rows into the drawer body (ids and listeners survive a move). */
    if (EXTRA_ROWS_ID) {
      var extraRows = document.getElementById(EXTRA_ROWS_ID);
      var drawerBody = drawer.querySelector('.locale-settings-drawer-body');
      if (extraRows && drawerBody) {
        while (extraRows.firstChild) drawerBody.appendChild(extraRows.firstChild);
        extraRows.remove();
      }
    }
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
    if (LANGUAGE_IN_DRAWER && headerLocalePicker) {
      /* Se MUEVE el contenedor que trae la app, no se reconstruye: así
         conserva el id que busca el resto del componente, el ancla del
         panel y sus escuchas. buildUI() lo rellena después, ya dentro
         del cajón. */
      drawer.querySelector('[data-settings-language-row]').appendChild(headerLocalePicker);
    }
    renderSettings(drawer);

    /* Reset de datos: dos pasos. El botón primero muestra el aviso; «No» es la
       opción por defecto y tiene el foco. «Sí» borra solo lo de esta app y recarga. */
    if (!RESET_PREFIX) {
      var resetRow = drawer.querySelector('[data-settings-reset-row]');
      if (resetRow) resetRow.remove();
    } else {
      var resetButton = drawer.querySelector('[data-settings-reset]');
      var resetConfirm = drawer.querySelector('[data-settings-reset-confirm]');
      resetButton.addEventListener('click', function () {
        resetButton.hidden = true;
        resetConfirm.hidden = false;
        drawer.querySelector('[data-settings-reset-no]').focus();
      });
      drawer.querySelector('[data-settings-reset-no]').addEventListener('click', function () {
        resetConfirm.hidden = true;
        resetButton.hidden = false;
        resetButton.focus();
      });
      drawer.querySelector('[data-settings-reset-yes]').addEventListener('click', function () {
        clearAppStorage(RESET_PREFIX);
        window.location.reload();
      });
    }

    /* Datos de la persona: dos pasos, como el borrado de arriba, pero no recarga
       la app: solo borra lo que la app declara en cfg.personalReset. */
    var personRow = drawer.querySelector('[data-settings-person-row]');
    if (typeof cfg.personalReset !== 'function') {
      if (personRow) personRow.remove();
    } else {
      var personButton = drawer.querySelector('[data-settings-person]');
      var personConfirm = drawer.querySelector('[data-settings-person-confirm]');
      var personDone = drawer.querySelector('[data-settings-person-done]');
      personButton.addEventListener('click', function () {
        personButton.hidden = true;
        personConfirm.hidden = false;
        drawer.querySelector('[data-settings-person-no]').focus();
      });
      drawer.querySelector('[data-settings-person-no]').addEventListener('click', function () {
        personConfirm.hidden = true;
        personButton.hidden = false;
        personButton.focus();
      });
      drawer.querySelector('[data-settings-person-yes]').addEventListener('click', function () {
        if (cfg.personalReset() === true) { window.location.reload(); return; }
        personConfirm.hidden = true;
        personButton.hidden = false;
        renderSettings(drawer);
        personDone.textContent = SETTINGS_COPY[settingsLocale()].personalDone;
      });
    }

    function open() {
      renderSettings(drawer);
      backdrop.hidden = false;
      drawer.hidden = false;
      window.requestAnimationFrame(function () {
        backdrop.classList.add('is-open');
        drawer.classList.add('is-open');
      });
      trigger.setAttribute('aria-expanded', 'true');
      drawer.querySelector('[data-settings-close]').focus();
    }
    trigger.addEventListener('click', open);
    drawer.querySelector('[data-settings-close]').addEventListener('click', function () {
      closeSettings(trigger, backdrop, drawer);
    });
    backdrop.addEventListener('click', function () { closeSettings(trigger, backdrop, drawer); });
    drawer.querySelectorAll('[data-settings-size]').forEach(function (button) {
      button.addEventListener('click', function () {
        settingsState.textSize = button.getAttribute('data-settings-size');
        settingsState.textSizeSet = true;
        textSizeIsExplicit = true;
        saveSettings(); applySettings(); renderSettings(drawer);
      });
    });
    drawer.querySelectorAll('[data-settings-theme]').forEach(function (button) {
      button.addEventListener('click', function () {
        var chosen = button.getAttribute('data-settings-theme');
        if (THEMES.indexOf(chosen) === -1) return;
        settingsState.theme = chosen;
        /* Elegir un tema apaga el alto contraste: si no, el contraste
           se comería la eleccion y los botones aparecerian pulsados
           sin efecto visible. */
        settingsState.contrast = false;
        saveSettings(); applySettings(); renderSettings(drawer);
      });
    });
    var contrastBox = drawer.querySelector('[data-settings-contrast]');
    if (contrastBox) contrastBox.addEventListener('change', function (event) {
      settingsState.contrast = event.target.checked;
      saveSettings(); applySettings(); renderSettings(drawer);
    });
    if (SOUND_SETTINGS_ENABLED) {
      drawer.querySelector('[data-settings-success]').addEventListener('change', function (event) {
        soundState.success = event.target.checked;
        saveSoundSettings(); renderSettings(drawer);
      });
      drawer.querySelector('[data-settings-error]').addEventListener('change', function (event) {
        soundState.error = event.target.checked;
        saveSoundSettings(); renderSettings(drawer);
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || drawer.hidden) return;
      /* Con el desplegable dentro del cajón hay dos capas abiertas: la
         primera Escape cierra el desplegable y deja el cajón, como en
         cualquier desplegable. Este escuchador se registró antes que el
         del propio componente, así que cerrar el panel aquí evita que el
         cajón se cierre en la misma pulsación. */
      var openPanel = drawer.querySelector('.locale-picker-panel.is-open');
      if (openPanel) {
        var languageBtn = openPanel.previousElementSibling;
        openPanel.classList.remove('is-open');
        if (languageBtn) {
          languageBtn.setAttribute('aria-expanded', 'false');
          languageBtn.focus();
        }
        return;
      }
      closeSettings(trigger, backdrop, drawer);
    });
    drawerRefs = { trigger: trigger, backdrop: backdrop, drawer: drawer };
    settingsState._refresh = function () { renderSettings(drawer); };
  }
    return {
      build: buildSettings,
      close: function () { if (drawerRefs) closeSettings(drawerRefs.trigger, drawerRefs.backdrop, drawerRefs.drawer); },
      refresh: function () {
        if (settingsState && typeof settingsState._refresh === 'function') settingsState._refresh();
      }
    };
  }
  window.LocalePickerSettings = { create: create };
})();
