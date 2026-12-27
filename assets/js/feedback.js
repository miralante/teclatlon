/* ==========================================================================
   Teclatlon — Positive reinforcement and encouragement messages
   Exposes window.App.feedback.success(zone, detail, pan) / .encourage(zone, forceSound) /
   .celebrate(msg, after) / .successSound(pan, force) / .errorSound(force).
   Mistakes are never punished; feedback stays brief (<= 2 s).
   `celebrate` also carries the rest reminder: every N minutes of
   practice (N = state.options.restMinutes, 20 by default) it appends
   the `core.rest` phrase and starts counting again.
   Messages follow the active language (App.i18n.pick). Requires i18n.js.

   Audio:
   - Built with Web Audio (no audio files). Fails silently.
   - Optional key audio: when state.options.keySound is true,
     each tone is panned (StereoPannerNode) by the column of the key
     that triggered it (-1 = left, +1 = right). Off by default so the
     experience stays calm.
   - Optional error audio: when state.options.errorSound is true,
     a short low-pitch tone plays on a wrong key press.
   (Vibration was removed: navigator.vibrate() only works on touch
   devices, and Teclatlon is computer-only — see product.md §2.)
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  function readOption(key, fallback) {
    try {
      var data = window.App.storage && window.App.storage.get('keyboard');
      if (data && data.options && typeof data.options[key] === 'boolean') {
        return data.options[key];
      }
    } catch (e) { /* ignore */ }
    return fallback;
  }

  function readSharedSound(key) {
    try {
      var saved = JSON.parse(localStorage.getItem('apptonomia:sounds') || 'null');
      if (saved && typeof saved[key] === 'boolean') return saved[key];
    } catch (e) { /* ignore */ }
    return null;
  }

  function soundOption(key, fallback) {
    var shared = readSharedSound(key);
    return shared === null ? readOption(key, fallback) : shared;
  }

  /* Soft sound with Web Audio (no audio files). Fails silently. */
  var audioCtx = null;

  function audioContext() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }

  /* Resume audio context if suspended (browser autoplay policy requires
     user gesture before AudioContext can run). */
  function resumeAudio() {
    var ctx = audioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function tone(frequency, duration, type, pan) {
    var ctx = audioContext();
    if (!ctx) return;
    resumeAudio();
    try {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      var destination = ctx.destination;
      if (typeof pan === 'number' && soundOption('keySound', true)) {
        var panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan));
        osc.connect(gain);
        gain.connect(panner);
        panner.connect(destination);
      } else {
        osc.connect(gain);
        gain.connect(destination);
      }
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) { /* silent */ }
  }

  /* Two-note "ding" used as the success cue. Exposed so callers that
     want the sound without the on-screen "⭐ Well done!" message
     (e.g. the all-keys challenge, which fires one tone per key and
     mustn't spam the live region) can play it directly. */
  function successSound(pan, force) {
    if (!force && !soundOption('keySound', true)) return;
    tone(523.25, 0.15, 'sine', pan);          /* C */
    setTimeout(function () {
      if (force || soundOption('keySound', true)) tone(659.25, 0.2, 'sine', pan);
    }, 120); /* E */
  }

  /* Short low-pitch tone: distinct from the C-E success ding.
     Plays when a key is wrong and error sound is enabled. */
  function errorSound(force) {
    if (!force && !soundOption('errorSound', false)) return;
    tone(180, 0.12, 'triangle', null);
  }

  function cheerSound() {
    /* Mistakes stay silent: audio is reserved for correctly pressed keys. */
  }

  /**
   * Positive reinforcement in a feedback zone (element with aria-live).
   * @param {Element} [zone] - element to write the message into
   * @param {string} [detail] - the explanation of the answer, when the activity gives one
   * @param {number} [pan] - spatial pan (-1..1) for the success tone
   * @returns {string} the message used
   */
  function success(zone, detail, pan) {
    var msg = window.App.i18n ? App.i18n.t('feedback.success') : '';
    if (zone) {
      zone.textContent = '';
      var span = document.createElement('span');
      /* The praise and the explanation of the answer are two different things:
         the praise is the greeting and the explanation is what to take from the
         answer, so they are written on two lines and the explanation is the one
         that stands out. Without an explanation the praise alone keeps the big
         line, so a right answer is never a small line. */
      var explanation = String(detail || '').trim();
      if (explanation) {
        var praise = document.createElement('span');
        praise.className = 'feedback-praise';
        praise.textContent = msg + ' 👍';
        span.appendChild(praise);
        var detailSpan = document.createElement('span');
        detailSpan.className = 'feedback-detail';
        detailSpan.textContent = explanation;
        span.appendChild(detailSpan);
      } else {
        span.className = 'feedback-main';
        span.textContent = msg + ' 👍';
      }
      zone.appendChild(span);
      zone.classList.remove('encourage');
      zone.classList.add('success');
    }
    return msg;
  }

  /* The hint is written without the icon it carries in the strings: the phrase
     and the hint are two different things, and an icon in the middle of the
     message would blur them. */
  var HINT_ICON = '\uD83E\uDD14';
  function withoutHintIcon(texto) {
    var t = String(texto || '');
    if (t.indexOf(HINT_ICON) === 0) t = t.slice(HINT_ICON.length);
    return t.replace(/^\s+/, '');
  }
  /**
   * Encouragement message after a mistake. Never punitive.
   * @param {Element} [zone]
   * @param {string} [hint] - the hint of the activity, written after the phrase
   * @param {boolean} [forceSound] - plays the error sound even if it is off
   * @returns {string} the message used
   */
  function encourage(zone, hint, forceSound) {
    /* One phrase for the whole suite: the same gentle nudge every time. */
    var msg = window.App.i18n ? App.i18n.t('feedback.encourage') : '';
    if (zone) {
      zone.textContent = '';
      var span = document.createElement('span');
      /* The phrase and the hint of the activity are two different things: the
         phrase is the gentle nudge and the hint is what to do next, so they
         are written on two lines and the hint is the one that stands out. */
      var hintText = withoutHintIcon(hint);
      if (hintText) {
        var phrase = document.createElement('span');
        phrase.className = 'feedback-phrase';
        phrase.textContent = msg + ' 👀';
        span.appendChild(phrase);
        var hintSpan = document.createElement('span');
        hintSpan.className = 'feedback-hint';
        hintSpan.textContent = hintText;
        span.appendChild(hintSpan);
      } else {
        /* Without a hint the phrase is the whole message: it takes the big line
           (.feedback-main, the same class as the praise of a right try). */
        span.className = 'feedback-main';
        span.textContent = msg + ' 👀';
      }
      zone.appendChild(span);
      zone.classList.remove('success');
      zone.classList.add('encourage');
    }
    errorSound(forceSound);
    return msg;
  }

  /* ---------- Rest reminder (per session, never persisted) ----------
     A kind nudge to take a break after a while of practice — never
     pressure, never a penalty. Two rules shape it:

     1. It counts *practice* time, not wall-clock time. The counter
        only advances while the page is in front of the person and
        they have typed something in the last IDLE_MS, so a tab left
        open in the background (or a long read of the instructions)
        does not silently "earn" a reminder they never needed.
     2. It lives in a module variable, never in localStorage, so a new
        session always starts the counter at zero. When the configured
        number of minutes is reached, the phrase is appended to the
        next celebration and the counter resets — which is what makes
        it come back every N minutes from then on.

     The chosen interval is a user setting (state.options.restMinutes),
     read straight from localStorage the same way the sound options
     above are read; the default and the allowed range are published on
     App.feedback so app.js has a single source of truth. */
  var DEFAULT_REST_MINUTES = 20;
  /* Any whole number of minutes is valid: the panel is a spin box, not
     a menu, so there is no fixed list to pick from — only a range to
     stay inside (1 minute … 4 hours), which the input's min/max and
     its arrows mirror. */
  var REST_MIN = 1;
  var REST_MAX = 240;
  var IDLE_MS = 60 * 1000;   /* no key and no click for 1 min → not practising */
  var TICK_MS = 15 * 1000;   /* how often the counter adds the elapsed time */

  var restElapsed = 0;       /* practice time since load or last reminder */
  var lastTick = Date.now();
  var lastActive = Date.now();

  /* Any key or click means the person is here. Capture phase on
     `document`, so it sees the event before the game handlers
     (which may stop propagation) get it. */
  function noteActivity() { lastActive = Date.now(); }
  document.addEventListener('keydown', noteActivity, true);
  document.addEventListener('pointerdown', noteActivity, true);

  /**
   * The one rule for a rest interval: a whole number of minutes inside
   * the range. Anything else (an empty field, a half-typed value, a
   * number from an older version, a hand-edited localStorage) becomes
   * the default, and out-of-range numbers are pulled back to the
   * nearest end instead of being thrown away. Shared by the countdown
   * below, by app.js when it normalises the saved setting, and by the
   * panel when it commits what was typed.
   * @param {number|string|null|undefined} value
   * @returns {number} minutes, always usable
   */
  function normaliseRestMinutes(value) {
    if (value === null || value === undefined || value === '') {
      return DEFAULT_REST_MINUTES;
    }
    var minutes = Math.round(Number(value));
    if (!isFinite(minutes)) return DEFAULT_REST_MINUTES;
    if (minutes < REST_MIN) return REST_MIN;
    if (minutes > REST_MAX) return REST_MAX;
    return minutes;
  }

  /** Configured reminder interval in minutes, or the default. */
  function restMinutes() {
    try {
      var data = window.App.storage && window.App.storage.get('keyboard');
      if (data && data.options) return normaliseRestMinutes(data.options.restMinutes);
    } catch (e) { /* ignore */ }
    return DEFAULT_REST_MINUTES;
  }

  /* Adds the time elapsed since the previous call, but only while the
     page is visible and the person typed recently. Called by the
     interval *and* before every check, so a round finished 3 minutes
     after the last tick still sees the right total. */
  function tick() {
    var now = Date.now();
    var delta = now - lastTick;
    lastTick = now;
    if (delta <= 0) return;
    if (document.hidden) return;
    if (now - lastActive > IDLE_MS) return;
    restElapsed += delta;
  }
  /* Rest notice: when the configured practice time is reached, a small box
     suggests a break and offers "Seguir". It does NOT stop the activity:
     no overlay, no focus moved, the keyboard keeps working. "Seguir" only
     removes the box. It is not shown during a celebration; the celebration
     itself still carries the phrase if the time falls due inside it. */
  var restNoticeEl = null;

  function restNoticeText(key, fallback) {
    var i18n = window.App && window.App.i18n;
    var value = i18n && typeof i18n.t === 'function' ? i18n.t(key) : '';
    return value && value !== key ? value : fallback;
  }

  function showRestNotice() {
    if (restNoticeEl) return;
    var box = document.createElement('div');
    box.id = 'rest-notice';
    box.className = 'rest-notice';
    box.setAttribute('role', 'status');
    var text = document.createElement('span');
    text.className = 'rest-notice-text';
    text.textContent = restNoticeText('core.rest', '');
    var more = App.buttons.create('btn btn-secondary btn-compact rest-notice-more');
    more.textContent = restNoticeText('core.restContinue', 'Seguir');
    more.addEventListener('click', hideRestNotice);
    box.appendChild(text);
    box.appendChild(more);
    document.body.appendChild(box);
    restNoticeEl = box;
  }

  function hideRestNotice() {
    if (restNoticeEl) restNoticeEl.parentNode.removeChild(restNoticeEl);
    restNoticeEl = null;
  }

  function checkRestNotice() {
    var layer = document.getElementById('app-celebration');
    if (layer && !layer.classList.contains('hidden')) return;
    if (restElapsed < restMinutes() * 60 * 1000) return;
    restDone();
    showRestNotice();
  }

  /* One step of the rest timer: count the practice time, then check it.
     The interval runs it; the tests call it instead of waiting. */
  function tickRest() {
    tick();
    checkRestNotice();
  }
  setInterval(tickRest, TICK_MS);

  function restDue() {
    tick();
    return restElapsed >= restMinutes() * 60 * 1000;
  }

  /**
   * Practice time so far this session, in whole seconds.
   *
   * The visible clock (the "Ver el temporizador" setting in app.js) reads
   * its number from here rather than counting on its own, so what the
   * person sees and what the reminder waits on can never drift apart: it
   * is the same `restElapsed`, and it goes through the same tick(), with
   * the same rules about a hidden tab and an idle keyboard. It also means
   * the clock follows the reminder for free — both restart at zero
   * together when the reminder shows.
   *
   * Only whole seconds: the caller re-reads this on a timer of its own,
   * so no precision is lost between calls.
   */
  function practiceSeconds() {
    tick();
    return Math.floor(restElapsed / 1000);
  }

  window.App.feedback = {
    success: success,
    encourage: encourage,
    successSound: successSound,
    errorSound: errorSound,
    /* Rest-reminder contract, read by app.js so the settings panel and
       the notice can never disagree on the default, the range or how an
       out-of-range value is treated. */
    DEFAULT_REST_MINUTES: DEFAULT_REST_MINUTES,
    REST_MIN: REST_MIN,
    REST_MAX: REST_MAX,
    normaliseRestMinutes: normaliseRestMinutes,
    practiceSeconds: practiceSeconds,
    tickRest: tickRest
  };
  /* Closing celebration hooks (the celebrate block below calls them). */
  function playCelebrationSound() { successSound(); }
  function restDone() { restElapsed = 0; } /* the next reminder starts counting from here */

  /* suite:answer-round:begin
     Apptonomia answer round. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/answer-round.js. The block between
     the begin/end markers is copied byte-for-byte into assets/js/feedback.js of
     each app by apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     Rules (the same in every app):
       - Right answer: the chosen answer stays, the other answers are hidden, and
         the app says it is correct (markCorrect + the app's own success message).
       - Wrong answer: the answers are hidden while the socratic hint is shown;
         the acknowledgement button ("Entendido") brings the answers back. The wrong
         answer stays disabled.
       - Mistakes are never punished and retries are unlimited. */

  /* The label of the acknowledgement button, in the active language. The fallback is the
     Spanish default, used only when the app has no such string. */
  function understoodLabel() {
    var value = window.App.i18n ? App.i18n.t('core.understood') : '';
    return value && value !== 'core.understood' ? value : 'Entendido';
  }

  /* Keeps the reading pause in a stable place, before the option group.
     Activities wrap their options differently, so find the nearest ancestor
     that shares a parent with the zone and put the zone in front of it. */
  function placeZoneBeforeOptions(buttons, zone) {
    var first = buttons && buttons.length ? buttons[0] : null;
    if (!first || !zone || !zone.parentNode) return;

    var optionGroup = first;
    while (optionGroup.parentNode && optionGroup.parentNode !== zone.parentNode) {
      optionGroup = optionGroup.parentNode;
    }
    if (optionGroup.parentNode === zone.parentNode) {
      zone.parentNode.insertBefore(zone, optionGroup);
    }
  }

  /**
   * Pauses the round after a wrong answer. While the hint shows, the round's
   * answers are hidden. Buttons already disabled from an earlier wrong try in
   * this round stay disabled. Shows or reuses the acknowledgement button inside `zone`
   * and focuses it; tapping it shows the answers again, hides the hint and
   * re-enables the buttons this call locked.
   * @param {Element|Element[]|NodeList} buttons - answers of the current round
   * @param {Element} zone - wrap holding the hint (or explanation) text
   * @param {function} [onConfirm] - called after the person taps the acknowledgement button
   * @param {Element} [response] - the response block (the message of the try). It is
   *   emptied when the acknowledgement button is tapped, before onConfirm runs, so the
   *   message of the try never outlives the pause that closes it.
   */
  function lockUntilAck(buttons, zone, onConfirm, response) {
    /* Without a zone there is no acknowledgement button to bring the answers back, so nothing
       is locked: locking here would leave the round with no answer to press. */
    if (!zone) return;
    /* A pause already waiting in this zone (two wrong answers before the acknowledgement) is
       released first, so its buttons and listeners are not lost; the new pause then
       locks them again. */
    if (typeof zone.__suiteRelease === 'function') zone.__suiteRelease();
    var options = buttons && typeof buttons.length === 'number' ? buttons : (buttons ? [buttons] : []);
    var pending = Array.prototype.filter.call(options, function (b) {
      return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    });
    /* `disabled` is enough for native buttons, but some activities use custom
       interactive elements whose click handlers can still run. Capture the
       events as well so no answer can be picked while the pause waits. */
    function blockEvent(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    pending.forEach(function (b) {
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
      b.classList.add('blocked');
      b.addEventListener('click', blockEvent, true);
      b.addEventListener('keydown', blockEvent, true);
    });
    placeZoneBeforeOptions(options, zone);
    /* The zone holds the hint: it must show, also after an earlier acknowledgement hid it. */
    zone.classList.remove('hidden');
    /* The answers are hidden while the hint shows, not only disabled. */
    var hiddenItems = Array.prototype.filter.call(options, function (b) {
      return b && !b.classList.contains('hidden');
    });
    hiddenItems.forEach(function (b) { b.classList.add('hidden'); });
    var button = zone.querySelector('.btn-got-it');
    if (!button) {
      button = App.buttons.create('btn btn-got-it');
      zone.appendChild(button);
    }
    button.textContent = understoodLabel();
    button.classList.remove('hidden');
    function release() {
      zone.__suiteRelease = null;
      pending.forEach(function (b) {
        b.removeEventListener('click', blockEvent, true);
        b.removeEventListener('keydown', blockEvent, true);
        b.disabled = false;
        b.removeAttribute('aria-disabled');
        b.classList.remove('blocked');
      });
      hiddenItems.forEach(function (b) { b.classList.remove('hidden'); });
    }
    zone.__suiteRelease = release;
    button.onclick = function () {
      release();
      button.classList.add('hidden');
      zone.classList.add('hidden');
      if (response) {
        response.textContent = '';
        response.className = 'feedback';
      }
      if (onConfirm) onConfirm();
    };
    button.focus();
  }

  /**
   * A right answer is final: the chosen answer stays as it is, the other answers
   * are hidden and none of them can be pressed. The caller marks the answer
   * and says it is correct.
   * @param {Element} control - the answer the person chose
   * @param {Element|Element[]|NodeList} buttons - all the answers of the round
   */
  function markCorrect(control, buttons) {
    var options = buttons && typeof buttons.length === 'number' ? buttons : (buttons ? [buttons] : []);
    Array.prototype.forEach.call(options, function (b) {
      if (!b || b === control) return;
      b.classList.add('hidden');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    });
    if (control) {
      control.disabled = true;
      control.setAttribute('aria-disabled', 'true');
    }
  }

  window.App.feedback.lockUntilAck = lockUntilAck;
  window.App.feedback.markCorrect = markCorrect;
  /* suite:answer-round:end */

  /* suite:reward-screen:begin
     Apptonomia closing screen of an activity. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/reward-screen.js. The block between
     the begin/end markers is copied byte for byte into assets/js/feedback.js of each
     app by apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     The reward is the stars won, with a short summary. Nothing else is shown here
     (no money, no points, no ranking). */

  /**
   * Writes the closing reward into `container`, replacing what it held.
   * @param {Element} container - element that holds the summary of the round
   * @param {number} stars - stars the person has
   * @param {string} summary - the summary sentence of the round
   */
  function paintReward(container, stars, summary) {
    if (!container) return;
    container.textContent = '';
    /* The element names cannot be `stars` and `text`: they would shadow the
       parameters of the same name and the stars count would be lost. */
    var starsEl = document.createElement('span');
    starsEl.className = 'reward-stars';
    starsEl.textContent = stars + ' ⭐';
    var summaryEl = document.createElement('span');
    summaryEl.className = 'reward-summary';
    summaryEl.textContent = summary || '';
    container.appendChild(starsEl);
    container.appendChild(summaryEl);
  }

  window.App.feedback.paintReward = paintReward;
  /* suite:reward-screen:end */

  /* suite:celebrate:begin
     Apptonomia achievement screen. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/celebrate.js. The block between the
     begin/end markers is copied byte for byte into assets/js/feedback.js of each app
     (and into the new-app template) by apptonomia/scripts/suite/sync-suite-blocks.js.
     Never edit a copy by hand.

     The achievement is a state of the page, not a layer over it: it takes the place
     of the activity's content inside <main> (the header and the back link stay), and
     it shows a congratulation, the progress line ("Ya tienes X · A por las Y") and
     the button "A por más". There is no timer: it stays until the person presses
     the button. While it shows, <body> carries .is-celebrating and the page's flow row
     and progress bar are hidden: the achievement screen has neither (celebrate.css).

     "A por más" returns the person to the entry point of the activity (the page as
     it starts: navigation.entry()), unless the activity passes its own action. The
     navigation tree is the one of doc/en/navigation-flow.md: home, hub, activity.

     Each app supplies three small hooks OUTSIDE this block, in the same file:
       playCelebrationSound()  plays the app's success sound
       restDue()               true when this celebration carries the rest reminder
                               (counts the rounds, or the minutes, as the app decides)
       restDone()              resets the rest reminder after it was shown
     The app's own strings must carry core.moreGoal ("A por más" / "Go for more") and,
     when the app has stars, core.starEarned ("¡Has ganado una estrella!"). */

  /* The entry point of an activity is the card in its hub that started it (doc/en/
     navigation-flow.md). "A por más" goes back there: to the hub, restored where the card
     was when it was pressed (history back), when the hub is the page the person came from;
     otherwise to the hub's link. */
  /* The path of a URL, with a trailing "index.html" dropped: the shared header writes a
     folder link ("../") as "../index.html", while the referrer of a hub reached by its
     folder is "/hub/". Both name the same page and must compare equal. */
  function urlPath(u) {
    try {
      return u ? new URL(u, window.location.href).pathname.replace(/\/index\.html$/, '/') : null;
    } catch (e) { return null; }
  }

  /* The app's text for `key`, or `fallback` when the app has no such string. An i18n core
     returns '' or the key itself for a missing string; neither must reach the screen. */
  function textOf(key, fallback) {
    var i18n = window.App.i18n;
    /* These keys are optional: has() asks first, because t() warns about a missing one. */
    if (i18n && typeof i18n.has === 'function' && !i18n.has(key)) return fallback;
    var value = i18n && typeof i18n.t === 'function' ? i18n.t(key) : '';
    return value && value !== key ? value : fallback;
  }

  function pageHref(selector) {
    var el = document.querySelector(selector);
    return el && el.getAttribute('href') ? el.href : null;
  }

  var navigation = {
    /** Goes back to the hub card that started the activity. */
    entry: function () {
      var up = pageHref('[data-suite-flow-block] .suite-chrome-menu');
      if (up && urlPath(document.referrer) === urlPath(up) && window.history.length > 1) {
        window.history.back();
        return;
      }
      if (up) { window.location.href = up; return; }
      window.location.reload();
    }
  };

  /* While the achievement shows, "← Volver" must leave the activity, not step back inside
     it (App.backStep of the page is held off). The page's own step returns when it closes. */
  var heldBackStep;
  function holdBackStep() {
    if (window.App.backStep === holdFalse) return;
    heldBackStep = window.App.backStep;
    window.App.backStep = holdFalse;
  }
  function releaseBackStep() {
    if (window.App.backStep === holdFalse) window.App.backStep = heldBackStep;
  }
  function holdFalse() { return false; }

  /* The suite's completion phrases: the ones that only say "the round is over"
     ("¡Has terminado!", "¡Ronda completada!", "Tema completado"...). They are read
     from the app's own table, so the phrase of a tool (endTitle, roundComplete...) is
     found too, and not only the shared one (core.roundComplete). */
  var GENERIC_KEYS = ['core.roundComplete', 'endTitle', 'roundComplete', 'roundCompletadaTitle'];

  function genericPhrases() {
    var out = [];
    for (var i = 0; i < GENERIC_KEYS.length; i++) {
      var value = textOf(GENERIC_KEYS[i], '');
      if (value && out.indexOf(value) === -1) out.push(value);
    }
    return out;
  }

  /**
   * Shows the achievement screen in the page until the person presses "A por más".
   * @param {string} message - the congratulation
   * @param {function} [after] - the action of "A por más", when the activity has its own
   *                             (e.g. the next question). Without it, the activity is
   *                             back at its entry point.
   * @param {string} [goal] - the progress line, e.g. "Ya tienes 8 estrellas · A por las 15 estrellas"
   */
  function celebrate(message, after, goal) {
    /* The congratulation of the screen. In the apps with stars it is the star, with the
       app's own words: "¡Has ganado una estrella!" (core.starEarned). The generic finish
       message ("¡Has terminado!", "¡Ronda completada!") is replaced by it, because the
       star already says the round is done; an app's own message ("¡Muy bien, Ana!") is
       kept after it. The apps without stars keep their own message.
       The stars engine is told about the celebration (takeNewStar), so its record of
       the last celebrated total stays true; the text does not depend on it. */
    if (window.ApptonomiaStars && window.ApptonomiaStars.takeNewStar) {
      window.ApptonomiaStars.takeNewStar();
    }
    var star = textOf('core.starEarned', '');
    if (star && message !== star) {
      if (!message) {
        message = star;
      } else {
        var phrases = genericPhrases();
        var replaced = false;
        for (var i = 0; i < phrases.length; i++) {
          if (message.indexOf(phrases[i]) !== -1) {
            message = message.split(phrases[i]).join(star);
            replaced = true;
          }
        }
        if (!replaced && message.indexOf(star) === -1) message = (star + ' ' + message).trim();
      }
    }
    if (restDue()) {
      var rest = textOf('core.rest', '');
      if (rest) message = (message + ' ' + rest).trim();
      restDone();
    }
    var stage = document.querySelector('main') || document.body;
    var layer = document.getElementById('app-celebration');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'app-celebration';
      layer.className = 'celebration screen-body hidden';
      layer.setAttribute('role', 'region');
      layer.setAttribute('aria-labelledby', 'app-celebration-message');
      layer.innerHTML = '<div class="emoji" aria-hidden="true">⭐</div>' +
        '<div class="message" id="app-celebration-message"></div>' +
        '<div class="goal"></div>' +
        '<button type="button" class="btn celebration-more"></button>';
    }
    if (layer.parentNode !== stage) stage.insertBefore(layer, stage.firstChild);
    layer.querySelector('.message').textContent = message;
    var goalEl = layer.querySelector('.goal');
    goalEl.textContent = goal || '';
    goalEl.classList.toggle('hidden', !goal);
    var button = layer.querySelector('.celebration-more');
    button.textContent = textOf('core.moreGoal', 'A por más');
    button.onclick = function () {
      releaseBackStep();
      if (after) {
        layer.classList.add('hidden');
        stage.classList.remove('is-celebrating');
        document.body.classList.remove('is-celebrating');
        after();
      } else {
        // Leaving the activity: the achievement stays on screen until the page changes,
        // so the last slide never shows before the entry point.
        navigation.entry();
      }
    };
    holdBackStep();
    stage.classList.add('is-celebrating');
    document.body.classList.add('is-celebrating');
    layer.classList.remove('hidden');
    playCelebrationSound();
    button.focus();
  }

  window.App.feedback.celebrate = celebrate;
  window.App.navigation = navigation;
  /* suite:celebrate:end */

  /* suite:buttons:begin
     Suite buttons made by script. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/buttons.js. The block between the begin/end
     markers is copied byte-for-byte into assets/js/feedback.js of each app by
     apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     Rule: a script that needs a button calls App.buttons.create(classes). It never calls
     document.createElement('button') itself, so every button is made the same way: type
     "button", the classes the caller gives, and nothing else.
       - create()                  -> class "btn": an action. Its look is the app's branding
                                      (--accent, --color-on-accent), from its branding stylesheet.
       - create('btn btn-secondary') or create('option-btn') -> the caller's own look (a variant
                                      that is not a branded action, such as a keypad key or an answer option).
     The caller sets the text and the listeners, as it always did. */

  window.App = window.App || {};

  function create(classes) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = classes || 'btn';
    return button;
  }

  window.App.buttons = { create: create };
  /* suite:buttons:end */

})();
