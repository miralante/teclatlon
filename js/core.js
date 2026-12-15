/* ==========================================================================
   Teclatlon — Core: shared state, progress, layout data and screen switching.
   Part of the classic-script split of app.js (see doc/en/technical.md §2.2).
   Shares state through window.Teclatlon: T.store (S) and module exports (T).
   Cross-module calls go through T.<name> so load order only matters for
   top-level code. Load order is set in index.html.
   ========================================================================== */
(function (T) {
  'use strict';

  // The one shared mutable store. Every module reads and writes these
  // through S, so a reassignment (state = {...}) is seen everywhere.
  var S = T.store = { state: null, game: null, doneThisSession: {}, dictationTimer: null, dictationUnlock: null, lastHand: null, metrics: null, screen: null };
  var $ = App.utils.$;
  var $$ = App.utils.$$;

  var SLUG = 'keyboard';
  /* Key of the session board in sessionStorage (see readDoneThisSession). */
  var SESSION_KEY = 'session-done';
  var SCREENS = ['screenName', 'screenMenu', 'screenLessons', 'screenTemplates', 'screenNotebook', 'screenGame', 'screenFree'];
  /* ---------- State and progress ---------- */
  /* One-time migration from the legacy Spanish-keyed shape (nombre,
     estrellas, completado, opciones.{teclado,tema,texto,foco,espacial,
     metricas}) saved by older versions of this app. Mutates `raw` in
     place so the very next save() persists the English-keyed shape and
     the legacy keys disappear from localStorage for good. */
  function migrateLegacyState(raw) {
    if (typeof raw.nombre === 'string' && raw.name === undefined) raw.name = raw.nombre;
    if (raw.estrellas !== undefined && raw.stars === undefined) raw.stars = raw.estrellas;
    if (raw.completado && !raw.completed) raw.completed = raw.completado;
    if (raw.opciones && !raw.options) {
      var o = raw.opciones;
      raw.options = {
        keyboard: o.teclado, color: o.color, theme: o.tema, textSize: o.texto,
        focusMode: o.foco, keySound: o.espacial
      };
    }
    delete raw.nombre; delete raw.estrellas; delete raw.completado; delete raw.opciones;
    return raw;
  }

  /* The state a brand-new player starts from. "Borrar mi progreso" uses
     it too, so a reset and a first run can never disagree on a default
     (the rest interval, the finger-text switch, the physical layout). */
  function freshState() {
    return {
      name: '', stars: 0, completed: {},
      options: {
        keyboard: 'normal', color: 'hands', theme: 'light', textSize: 'normal',
        layout: (App.i18n && App.i18n.locale && App.i18n.locale() === 'en') ? 'us' : 'es',
        hideLegend: false, hideNumpad: false, dimCelebration: false, keySound: true,
        errorSound: false, metrics: false, showTimer: false, showFingerText: true,
        handContrast: false,
        restMinutes: App.feedback.DEFAULT_REST_MINUTES
      },
      goal: { accuracyMin: 0, speedMin: 0 },
      achievements: {}
    };
  }

  S.state = migrateLegacyState(App.storage.get(SLUG));
  S.state.name = typeof S.state.name === 'string' ? S.state.name : '';
  S.state.stars = S.state.stars || 0;
  S.state.completed = S.state.completed || {};
  /* Stars per activity key (lesson, mode, real text). Every completion adds
     one, repeats included, so this is the number the notebook shows. Older
     saves have no entry: the notebook reads a completed key without a count
     as one star (see menu.js starsFor). */
  S.state.starsBy = S.state.starsBy || {};
  S.state.options = S.state.options || {};
  if (!DATA.layouts[S.state.options.keyboard]) {
    S.state.options.keyboard = 'normal';
  }
  /* Physical keyboard: 'es' (Spanish, with Ñ) or 'us' (English, with ;).
     Until the person picks one in Settings it follows the browser
     language, so an English browser gets the US keyboard. */
  if (!DATA.physical[S.state.options.layout]) {
    S.state.options.layout = (App.i18n && App.i18n.locale && App.i18n.locale() === 'en') ? 'us' : 'es';
  }
  if (S.state.options.color !== 'fingers') S.state.options.color = 'hands';
  if (['light', 'dark', 'contrast'].indexOf(S.state.options.theme) === -1) S.state.options.theme = 'light';
  if (['small', 'normal', 'large', 'huge'].indexOf(S.state.options.textSize) === -1) S.state.options.textSize = 'normal';
  /* Migrate legacy focusMode → 3 separate options. */
  if (S.state.options.focusMode !== undefined) {
    /* Legacy focusMode enabled → enable all three new options. */
    if (S.state.options.focusMode) {
      S.state.options.hideLegend = true;
      S.state.options.hideNumpad = true;
      S.state.options.dimCelebration = true;
    }
    delete S.state.options.focusMode;
  }
  S.state.options.hideLegend = !!S.state.options.hideLegend;
  S.state.options.hideNumpad = !!S.state.options.hideNumpad;
  S.state.options.dimCelebration = !!S.state.options.dimCelebration;
  S.state.options.keySound = S.state.options.keySound === undefined ? true : !!S.state.options.keySound;
  S.state.options.errorSound = !!S.state.options.errorSound;
  S.state.options.showFingerText = S.state.options.showFingerText === undefined ? true : !!S.state.options.showFingerText;
  /* High-contrast hand palette. Off by default: the colours the app has
     always had stay until the person asks for the other ones. See
     assets/css/tokens.css (the palette) and technical.md §2.10. */
  S.state.options.handContrast = !!S.state.options.handContrast;
  /* Rest reminder interval (minutes). The default and the allowed range
     live in feedback.js, the module that owns the notice, so the panel
     and the countdown can't drift apart. Anything unusable (a value from
     an older version, or a hand-edited localStorage) is normalised
     there, and out-of-range numbers are pulled back into the range. */
  S.state.options.restMinutes = App.feedback.normaliseRestMinutes(S.state.options.restMinutes);
  /* Practice clock in the header. Off by default: the clock is an extra
     the person asks for, and until they ask there is nothing on screen. */
  S.state.options.showTimer = !!S.state.options.showTimer;
  /* Round metrics (accuracy and key counts) live in memory only, in S.metrics.
     Older versions kept them in the state, which save() wrote to localStorage;
     drop that leftover so nothing of them stays on disk. */
  delete S.state.metrics;

  /* Activities finished in THIS session. Only the ⭐ badges and the
     "done" counts read it: a new session starts with a clean board so
     nobody thinks an activity is already finished and skips it.

     It is kept in sessionStorage, not only in memory: the board has to
     survive a reload -- pressing the browser's back button and then
     coming forward reloads the page -- so the stars a person has just
     earned are still on the cards when they come back to them.
     sessionStorage dies with the tab, so a new visit still starts
     clean. `state.completed` holds the permanent record: it unlocks
     the next lesson and awards the star. */
  S.doneThisSession = readDoneThisSession();

  /* The session board is a flat map of activity keys, so only the keys
     whose value is true are kept: a half-written or hand-edited value
     can never put a star on a card whose activity was not finished. */
  function readDoneThisSession() {
    var saved = App.storage.getSession(SESSION_KEY);
    var out = {};
    Object.keys(saved).forEach(function (key) {
      if (saved[key]) out[key] = true;
    });
    return out;
  }

  function saveDoneThisSession() {
    App.storage.setSession(SESSION_KEY, S.doneThisSession);
  }

  /* "Borrar mi progreso" clears the board as well: the stars of this
     session go with the rest of the progress. */
  function clearDoneThisSession() {
    S.doneThisSession = {};
    App.storage.removeSession(SESSION_KEY);
  }

  function readSuiteSounds() {
    try {
      var saved = JSON.parse(localStorage.getItem('apptonomia:sounds') || 'null');
      return saved && typeof saved === 'object' ? saved : null;
    } catch (e) { return null; }
  }

  var suiteSounds = readSuiteSounds();
  if (suiteSounds) {
    if (typeof suiteSounds.success === 'boolean') S.state.options.keySound = suiteSounds.success;
    if (typeof suiteSounds.error === 'boolean') S.state.options.errorSound = suiteSounds.error;
  }

  function syncSuiteSounds() {
    try {
      localStorage.setItem('apptonomia:sounds', JSON.stringify({
        success: S.state.options.keySound,
        error: S.state.options.errorSound
      }));
    } catch (e) { /* ignore */ }
  }

  function save() { App.storage.set(SLUG, S.state); syncSuiteSounds(); }

  /* Persist the migrated (English-keyed) shape to localStorage right
     away. feedback.js reads localStorage directly and independently
     of this module's in-memory state, so without this, a legacy
     Spanish-keyed save (e.g. opciones.espacial) would still be on
     disk -- and misread as "off" -- for every action before the next
     save() call this session happens to trigger. */
  save();

  /* In-progress game. null outside screenGame.
     type 'seq': { cfg: { mode, title, steps, starKey, onFinish }, idx, pos, waiting }
     type 'challenge': { set: { ch: true } }
     type 'dictation': { letters, letter, waiting, phase } */
  S.game = null;
  S.dictationTimer = null;
  S.dictationUnlock = null;

  function capitalize(name) {
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
  }

  function finalMessage() {
    return S.state.name
      ? App.i18n.t('wellDoneWithName').replace('{name}', capitalize(S.state.name))
      : App.i18n.t('wellDone');
  }

  function updateStars() {
    $('#starsCount').textContent = '⭐ ' + S.state.stars;
  }

  /* "Ya tienes X estrellas · A por las Y estrellas" (stars-engine.js). It goes
     with the star message when a star is earned, not in the header.

     X is the number of stars the person has NOW, the same number the
     header shows. The shared stars-engine line() prints the last milestone
     reached instead (a multiple of ten), so with 12 stars the header said
     12 and this screen said 10: two different numbers for the same thing,
     on screen at the same time. The suite's other apps (calculia,
     okeymoney) print the real total here, and so does this one.

     Y is still the next goal (the nearest multiple of five above the
     total), and mark() is what tells the celebration that a new star
     appeared — without it the "you earned a star" message never shows. */
  function starLine() {
    var total = S.state.stars;
    if (!window.ApptonomiaStars) return '';
    window.ApptonomiaStars.mark(total);
    var reached = total === 1 ? App.i18n.t('starsReachedOne') : App.i18n.t('starsReached');
    return reached.replace('{n}', total) + ' · ' +
      App.i18n.t('starsGoal').replace('{n}', window.ApptonomiaStars.goalFor(total));
  }

  /* Every completion earns a star, repeats included, so practising is
     always rewarded. `completed` still records the first completion, which
     is what unlocks the next lesson. */
  function award(key) {
    S.doneThisSession[key] = true;
    saveDoneThisSession();
    S.state.completed[key] = true;
    S.state.starsBy[key] = (S.state.starsBy[key] || 0) + 1;
    S.state.stars += 1;
    save();
    updateStars();
    return true;
  }

  /* ---------- Key data ---------- */
  /* The physical keyboard in use ('es' or 'us', see DATA.physical). */
  function physical() {
    return DATA.physical[S.state.options.layout] || DATA.physical.es;
  }

  /* Number row first, then the letter rows, as the finger map reads them. */
  function physicalRows() {
    var p = physical();
    return [p.numberRow].concat(p.rows);
  }

  function visibleRows() {
    var set = DATA.layoutSets[S.state.options.layout] || DATA.layoutSets.es;
    return set[S.state.options.keyboard] || set.simple;
  }

  function isExtended() {
    return S.state.options.keyboard === 'extended';
  }

  function typeableKeys(rows) {
    var out = {};
    rows.forEach(function (f) {
      /* k.special (Home/End/PageUp/PageDown/Delete, DATA.layouts.extended)
         has a real 'ch' so the special-keys lesson can target it, but it's
         not part of the core alphanumeric layout this challenge covers. */
      f.forEach(function (k) { if (k.ch && !k.special) out[k.ch] = true; });
    });
    return out;
  }

  /* Strips accents/diacritics: á/é/í/ó/ú (and any future NFD-decomposable
     mark) collapse to their plain vowel. Used to resolve accented
     Spanish characters to the physical key that produces them -- there's
     no separate 'é' key, just 'e' composed with the dead accent key,
     the same idea as capitals collapsing onto their base letter via
     Shift (see expectedBaseChar()).
     The tilde (U+0303) is kept on purpose: ñ is its own physical key
     on the Spanish keyboard, next to L, not an accented n. Stripping it
     made the guide light the N key and point at the middle finger for
     a Ñ target, so pressing the real N was marked as an error. */
  function stripAccents(s) {
    if (!s || !s.normalize) return s;
    return s.normalize('NFD')
      .replace(/[̀-ͯ]/g, function (mark) { return mark === '̃' ? mark : ''; })
      .normalize('NFC');
  }

  /* ---------- Screens ---------- */
  function showScreen(id) {
    /* A new screen starts at the top. Without this, a screen opened from the
       bottom of a long list (the lessons) shows its lower part first. */
    window.scrollTo(0, 0);
    SCREENS.forEach(function (p) {
      var el = document.getElementById(p);
      if (!el) return;
      el.classList.toggle('hidden', p !== id);
      el.setAttribute('aria-hidden', p !== id ? 'true' : 'false');
    });
    /* The screen that is on: the "← Menú" button of the header goes up one level
       from here, and the header shows the title of the activity that is on. */
    S.screen = id;
    showActivity(id);
    showInstruction(id);
  }

  /* ---------- The instruction in the header ---------- */
  /* Every screen has an instruction: the prompt that says what to do ("Mira la
     tecla F..."). The header's details row (the row the shared chrome draws under
     the brand, where the home page's greeting lives) carries the instruction of the
     screen that is on. It is MOVED there, not copied: there is one text on the
     screen, and the person reads it in the same place on every screen. The
     greeting (the home page's) stays in the row but out of sight while another
     screen is on. */
  var detailsRow = null;
  var instructions = {};
  var instructionOn = null;

  function setupInstructions() {
    if (detailsRow) return;
    detailsRow = document.querySelector('[data-suite-details]');
    if (!detailsRow) return;
    SCREENS.forEach(function (id) {
      var screen = document.getElementById(id);
      /* The game screen has a progress bar: its prompt stays where the shared chrome puts it,
         under the bar (data-suite-instruction in index.html), so it is not moved to the header. */
      if (!screen || id === 'screenGame') return;
      var el = screen.querySelector('.instruction');
      if (!el) return;
      instructions[id] = { el: el, parent: el.parentNode, next: el.nextSibling };
    });
    /* The menu's greeting is not inside its section any more: the shared chrome
       moved the details row (with the greeting) into the header. */
    if (!instructions.screenMenu) {
      var greeting = detailsRow.querySelector('.instruction');
      if (greeting) instructions.screenMenu = { el: greeting, parent: detailsRow, next: null };
    }
  }

  /* Puts an instruction back where its own screen keeps it. */
  function putInstructionBack(id) {
    var rec = instructions[id];
    if (!rec) return;
    var next = rec.next;
    if (next && next.parentNode === rec.parent) rec.parent.insertBefore(rec.el, next);
    else rec.parent.appendChild(rec.el);
  }

  function showInstruction(id) {
    setupInstructions();
    if (!detailsRow) return;
    if (instructionOn && instructionOn !== id) putInstructionBack(instructionOn);
    var rec = instructions[id];
    var greeting = instructions.screenMenu ? instructions.screenMenu.el : null;
    /* The greeting belongs to the home page: while another screen is on, it is
       out of sight and the instruction of that screen takes its place. */
    if (greeting && (!rec || rec.el !== greeting)) greeting.hidden = true;
    if (!rec) { instructionOn = null; return; }
    rec.el.hidden = false;
    detailsRow.appendChild(rec.el);
    instructionOn = id;
  }

  /* ---------- The activity in the header ---------- */
  /* The shared header draws the activity block (the "← Menú" button and the title of
     the activity that is on) in the middle of the header row, the same block every other
     app of the suite uses. This app is a single page with several activities, so the
     title is written when the screen changes: a screen that is not an activity (the menu
     and the name screen) leaves the block empty and it stays hidden. The game screen
     writes its own title (the mode that is being practised), so it is not in the table. */
  var SCREEN_TITLES = {
    screenLessons: 'modeLessonsName',
    screenTemplates: 'modeTemplatesName',
    screenNotebook: 'notebookTitle',
    screenFree: 'modeFreeName'
  };

  function activityBlock() { return document.getElementById('suiteActivity'); }

  /* The mode that is on goes in the TITLE of the header, with the icon of its menu card.
     The lesson or the text picked inside a mode goes in the subtitle, with the same icon. */
  var SCREEN_MODES = { screenLessons: 'lessons', screenTemplates: 'templates', screenFree: 'free' };

  function modeIcon(mode) {
    var card = document.querySelector('.mode-card[data-mode="' + mode + '"] .pictogram');
    return card ? card.textContent.trim() : '📓';
  }

  var activityName = '';
  function setActivityTitle(text, mode, detail) {
    activityName = text || '';
    if (App.suiteChrome) {
      var icon = modeIcon(mode);
      App.suiteChrome.setTitle(activityName, icon);
      App.suiteChrome.setSubtitle(detail || '', detail ? icon : '');
    }
    var block = activityBlock();
    if (block) block.hidden = false;
  }

  function showActivity(id) {
    var block = activityBlock();
    if (!block) return;
    /* The menu and the name screen are not an activity: there is nothing above them,
       so the block (the button and the title) stays hidden. */
    if (id === 'screenMenu' || id === 'screenName') {
      block.hidden = true;
      if (App.suiteChrome) App.suiteChrome.setSubtitle('');
      return;
    }
    block.hidden = false;
    var key = SCREEN_TITLES[id];
    if (key) {
      setActivityTitle(App.i18n.t(key), SCREEN_MODES[id]);
    } else if (id === 'screenGame' && !activityName) {
      /* The game screen writes its own title (the mode that is being practised). If no
         mode has written one yet, the generic name of the screen stands. */
      setActivityTitle(App.i18n.t('gameTitleDefault'));
    }
  }

  function lessons() { return DATA.lessons[App.i18n.locale()] || DATA.lessons.es; }
  function templates() { return DATA.templates[App.i18n.locale()] || DATA.templates.es; }

  T.SLUG = SLUG;
  T.award = award;
  T.capitalize = capitalize;
  T.clearDoneThisSession = clearDoneThisSession;
  T.finalMessage = finalMessage;
  T.freshState = freshState;
  T.isExtended = isExtended;
  T.lessons = lessons;
  T.physical = physical;
  T.physicalRows = physicalRows;
  T.save = save;
  T.setActivityTitle = setActivityTitle;
  T.showScreen = showScreen;
  T.starLine = starLine;
  T.stripAccents = stripAccents;
  T.templates = templates;
  T.typeableKeys = typeableKeys;
  T.updateStars = updateStars;
  T.visibleRows = visibleRows;
})(window.Teclatlon = window.Teclatlon || {});
