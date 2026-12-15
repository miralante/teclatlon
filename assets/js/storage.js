/* ==========================================================================
   Teclatlon — Progress in localStorage
   Exposes window.App.storage.get(id) / .set(id, data) / .remove(id)
   Internal key: 'teclatlon:<id>'. No personal data leaves the device.
   Always fault-tolerant (private mode can throw exceptions).

   The same three operations exist for sessionStorage
   (.getSession / .setSession / .removeSession). They hold what belongs
   to the running session only: it must survive a reload (the browser's
   back button and forward, or a refresh) and die with the tab.
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  var PREFIX = 'teclatlon:';

  /**
   * Reads saved progress.
   * @param {string} id
   * @returns {object} saved progress, or {} if there is none / on error
   */
  function get(id) {
    try {
      var raw = localStorage.getItem(PREFIX + id);
      var data = raw ? JSON.parse(raw) : null;
      /* Only an object is progress. A stored "null", a number or a string
         would otherwise reach the callers, which read fields off it at
         boot and fail before the app can start. */
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (e) {
      return {};
    }
  }

  /**
   * Saves progress.
   * @param {string} id
   * @param {object} data - JSON-serializable object
   * @returns {boolean} true if it was saved
   */
  function set(id, data) {
    try {
      localStorage.setItem(PREFIX + id, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Deletes saved progress. */
  function remove(id) {
    try {
      localStorage.removeItem(PREFIX + id);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- sessionStorage ----------
     What belongs to the running session: the board of what was done in
     it. It has to survive a reload -- pressing the browser's back button
     and then coming forward reloads the page -- but it must not survive
     the session, or a new visit would start with the marks of the
     previous one. sessionStorage is exactly that: it lives as long as
     the tab and dies with it. Same key prefix and same fault tolerance
     as the permanent storage. */

  /**
   * Reads the session data.
   * @param {string} id
   * @returns {object} the saved data, or {} if there is none / on error
   */
  function getSession(id) {
    try {
      var raw = sessionStorage.getItem(PREFIX + id);
      var data = raw ? JSON.parse(raw) : null;
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (e) {
      return {};
    }
  }

  /**
   * Saves session data.
   * @param {string} id
   * @param {object} data - JSON-serializable object
   * @returns {boolean} true if it was saved
   */
  function setSession(id, data) {
    try {
      sessionStorage.setItem(PREFIX + id, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Deletes the session data. */
  function removeSession(id) {
    try {
      sessionStorage.removeItem(PREFIX + id);
      return true;
    } catch (e) {
      return false;
    }
  }

  window.App.storage = {
    get: get,
    set: set,
    remove: remove,
    getSession: getSession,
    setSession: setSession,
    removeSession: removeSession
  };
})();
