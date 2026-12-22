/* ============================================================
   Teclatlon — language change without a reload.
   The language picker saves the choice, then calls
   window.LocalePicker.onChange. This script is that hook: it sets
   <html lang>, repaints the static text, and runs every repaint a
   page's own script added to window.LocalePicker.repaint. Load it
   before locale-picker.js on every page that has the picker.
   ============================================================ */
(function () {
  'use strict';
  window.LocalePicker = window.LocalePicker || {};
  var repaints = window.LocalePicker.repaint = window.LocalePicker.repaint || [];
  window.LocalePicker.onChange = function (locale) {
    document.documentElement.lang = locale;
    if (window.App && App.i18n) App.i18n.apply();
    repaints.forEach(function (repaint) { repaint(locale); });
    /* A reload used to close the settings drawer. A repaint closes it with the drawer's own
       Escape key, after the picker finishes its updates (a click on the trigger does not close it). */
    setTimeout(function () {
      var trigger = document.querySelector('.locale-settings-trigger');
      if (trigger && trigger.getAttribute('aria-expanded') === 'true') {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
    }, 0);
  };
})();
