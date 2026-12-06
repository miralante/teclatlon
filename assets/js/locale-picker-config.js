/* Teclatlon · locale picker config.

   Teclatlon uses the suite's shared gear and drawer. The language is the first
   row of that drawer; the app's own rows (text size, theme, sounds, keyboard,
   rest reminder...) live in #settingsExtra and are moved into the drawer by the
   component. standardRows:false keeps the shared size, theme and contrast rows
   out, because Teclatlon has its own (four text sizes, theme buttons).

   Must load BEFORE assets/js/locale-picker.js. Teclatlon stores its strings at the
   site root, so path is absolute: a relative 'strings' resolves against the page
   and 404s on nested pages such as /celebration/. storageKey matches assets/js/i18n.js. */
window.LocalePickerConfig = {
  storageKey: 'teclatlon:locale',
  storagePrefix: 'teclatlon:',
  path: '/strings',
  defaultLocale: 'en',
  languageInDrawer: true,
  standardRows: false,
  extraRowsId: 'settingsExtra',
  soundSettings: false,
  /* The person's data: the name and the visual options. Stars and completed lessons are kept. */
  personalReset: function () {
    try {
      var raw = localStorage.getItem('teclatlon:keyboard');
      var data = raw ? JSON.parse(raw) : {};
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({ stars: data.stars || 0, completed: data.completed || {} }));
    } catch (e) { /* storage unavailable */ }
    return true;
  }
};
