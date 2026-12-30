/* ==========================================================================
   Apptonomia achievements engine. ONE definition for every suite app that
   gives achievements.

   Canonical source: apptonomia/scripts/suite/achievements-engine.js
   Copies: the TARGETS list of apptonomia/scripts/suite/sync-achievements-engine.js.
   Keep every copy byte-identical: run `node apptonomia/scripts/suite/sync-achievements-engine.js --apply`
   after editing this file. Never edit a copy by hand.

   Policy: apptonomia/doc/en/spec.md §2.6 (same in every app).
     - Achievements are milestones computed from saved progress.
     - No streaks, no timers, no deadlines, no losses, no rankings.
     - A new achievement is announced once, neutrally, when the activity that
       earns it is finished. Pages that describe the app do not list them.
     - Unlock dates live only on this device; the first date is kept.

   Each app keeps its own catalogue (rules and text keys) and passes it in.
   The engine never contains app-specific rules or words.

   API (window.ApptonomiaAchievements):
     create(options) -> board
       options.storageKey  localStorage key for { id: timestamp }
       options.catalog     [{ id, icon, nameKey, descKey, test(progress) -> boolean }]
       options.t           function(key, params) -> string: App.i18n.t itself
       options.newKey      text key of the announcement (default 'achievementNew'),
                           with {name} replaced by the achievement's name
     board.list                  the catalogue
     board.unlocked()            { id: timestamp } of achievements already earned
     board.evaluate(progress)    checks every not-yet-earned rule against `progress`,
                                 saves the new ones, returns their ids (may be [])
     board.notify(el, ids)       writes one neutral line into `el` (aria-live) for
                                 the ids given, using the 'achievementNew' text with
                                 {name} replaced. Does nothing when ids is empty.
       board.announce(ids)       the same line in the suite's notice, #achievement-notice,
                                 added to the page by create(). Several calls before the
                                 next press or screen change add up in that line; it is
                                 never removed on a timer. Its look is in suite-base.css.
   ========================================================================== */
(function (root) {
  'use strict';

  function readStore(key) {
    try {
      var parsed = JSON.parse(localStorage.getItem(key) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* Storage can be unavailable (private mode). The achievement is then
         simply not kept; nothing else breaks. */
    }
  }

  function create(options) {
    var catalog = options.catalog || [];
    var key = options.storageKey;
    var t = options.t || function (k) { return k; };
    var newKey = options.newKey || 'achievementNew';

    function unlocked() {
      return readStore(key);
    }

    function evaluate(progress) {
      var done = unlocked();
      var fresh = [];
      catalog.forEach(function (item) {
        if (done[item.id]) return;
        var earned = false;
        try { earned = !!item.test(progress); } catch (e) { earned = false; }
        if (earned) {
          done[item.id] = Date.now();
          fresh.push(item.id);
        }
      });
      if (fresh.length) writeStore(key, done);
      return fresh;
    }

    function nameOf(id) {
      for (var i = 0; i < catalog.length; i++) {
        if (catalog[i].id === id) return t(catalog[i].nameKey);
      }
      return id;
    }

    function notify(el, ids) {
      if (!el || !ids || !ids.length) return;
      el.textContent = ids.map(function (id) {
        return t(newKey, { name: nameOf(id) });
      }).join(' ');
    }

    function clearNotice() {
      var el = document.getElementById('achievement-notice');
      if (el) el.textContent = '';
    }

    /* The live region exists before its first text, so screen readers read it. */
    function noticeElement() {
      var el = document.getElementById('achievement-notice');
      if (!el) {
        el = document.createElement('p');
        el.id = 'achievement-notice';
        el.className = 'achievement-notice';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
        /* Capture: it runs before the handler that may announce the next one. */
        document.addEventListener('click', clearNotice, true);
        root.addEventListener('hashchange', clearNotice);
      }
      return el;
    }

    function announce(ids) {
      if (!ids || !ids.length) return;
      var el = noticeElement();
      var earlier = el.textContent;
      notify(el, ids);
      if (earlier) el.textContent = earlier + ' ' + el.textContent;
    }

    if (typeof document !== 'undefined' && document.body) noticeElement();

    return {
      list: catalog,
      announce: announce,
      unlocked: unlocked,
      evaluate: evaluate,
      notify: notify
    };
  }

  var api = { create: create };
  root.ApptonomiaAchievements = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
