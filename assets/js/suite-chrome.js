/* suite-chrome.js — the shared header and footer of every suite app.
   ONE definition for the whole suite. Canonical source:
   apptonomia/scripts/suite/suite-chrome.js. Copied byte for byte to
   assets/js/suite-chrome.js (or assets/js/suite-chrome.js in the scaffold) by
   apptonomia/scripts/suite/sync-suite-chrome.js. Never edit a copy by hand.

   USAGE (in the page, inside <body>):

     <div data-suite-header data-suite-logo="assets/img/logo.svg" data-suite-byline></div>
     <div class="progress-bar" data-suite-progress>             (optional: moved under the header)
       <div class="progress-fill" id="..."></div>
     </div>
     <div class="suite-chrome-title" data-suite-activity data-suite-icon="⚖️">   (subpages;
                                       the icon of the activity, the same as its menu card)
       (no back link in the header: the page names its level above on its flow block,
        <div data-suite-flow-block data-suite-up="../"></div>, and the menu goes there,
        never through the browser history)
       <h1>Activity title</h1>
     </div>
     <span class="stars" data-suite-stars id="stars">0 ⭐</span> (optional)
     <div data-suite-details>                                  (optional, home pages: the
       <p class="greeting" data-i18n="...">Hola</p>               greeting or tagline row under the brand)
     </div>
     <p class="suite-chrome-subtitle" data-suite-subtitle hidden></p>   (optional, subactivities:
                                       the subactivity's name under the title row. Hidden while empty;
                                       the app fills it and unhides it. Pages with no subactivity omit it.)
     <main> ... </main>
     <div data-suite-flow-block></div>                         (every page but a home page and the
                                       achievement screen: the flow block, the row above the footer.
                                       Empty in the markup.)
     <footer data-suite-footer
             data-suite-base="./"
             data-suite-contact="hello@apptonomia.uk"></footer>

   Both mounts are optional. A header mount that already has content of its own is
   skipped, so a page can keep its own markup while it migrates.

   The activity block ([data-suite-activity]) sits OUTSIDE the mount. The
   header moves it into the centre of the header row, between the brand and
   the controls. The stars counter ([data-suite-stars]) is moved into the
   controls row, left of the settings gear. Both are moved, not copied: the
   app keeps its references and ids.

   ATTRIBUTES
     header:
       data-suite-mark     short non-translatable glyph in the brand tile (optional)
       data-suite-logo     image URL for the brand tile (optional; wins over the glyph)
       data-suite-byline   present: show "An app by Apptonomia." under the name
       data-suite-portal   link target of the byline (default "https://apptonomia.uk/")
       data-suite-brand    "off": draw only the controls row (the page draws its own brand)
       data-suite-heading  present on a home page: the app's name is its h1
       data-suite-name     the app's name when the page has no locale strings to
                           translate core.chrome.appName (optional)

     MENU BUTTON: the "← Menu" button is not in the header. It is the first button of the
     FLOW BLOCK, the row above the footer (see renderFlow below), on every page that is not a
     home page. A home page is the menu itself: it has no flow block and no button.
     It links up one level: the flow block's data-suite-up (the page names its level above),
     or the footer's data-suite-base (default "./") for a single-page app.

     FLOW BLOCK: <div data-suite-flow-block></div> between <main> and the footer. The buttons
     of a screen that the page marks with data-suite-flow-button (inside <main>) are MOVED into
     the row after the menu button: the app keeps their ids, listeners and updates.
     footer:
       data-suite-base     relative path from the page to the app root (default "./")
       data-suite-contact  e-mail address shown as a mailto: link (optional)

   STRINGS
     core.chrome.appName   the app's name, shown in the header: each app
                           defines it in its own locale files (es and en)
     core.chrome.about     link to <base>about/
     core.chrome.legal     link to <base>legal/
     core.chrome.byline    the words before "Apptonomia" in the byline
   The labels above have built-in es and en defaults below, so an app needs
   no strings for them. An app may still define its own wording for any of
   them in its locale files; an app's value wins over the default.

   LOCALE
     The labels carry data-suite-label, so the app's own translation pass
     does not touch them. They are redrawn when <html lang> or data-lang changes,
     which every app does when the reader picks a language. The header name keeps
     data-i18n, so the app's locale switch re-applies it as before.

   Node-free, dependency-free, ES5 like the rest of the suite. Depends only
   on App.i18n.t (optional: falls back to showing the key) and on the
   #locale-picker mount, which the app's locale-picker.js fills. */

(function () {
  'use strict';

  window.App = window.App || {};

  /* Built-in labels, used when the app has no string for a key. */
  var DEFAULTS = {
    es: {
      'core.chrome.about': 'Sobre la app',
      'core.chrome.legal': 'Protección de datos',
      'core.chrome.byline': 'Una app de',
      'core.chrome.menu': 'Salir',
      'core.chrome.menuAria': 'Salir',
      'core.chrome.skip': 'Ir al contenido'
    },
    en: {
      'core.chrome.about': 'About the app',
      'core.chrome.legal': 'Data protection',
      'core.chrome.byline': 'An app by',
      'core.chrome.menu': 'Exit',
      'core.chrome.menuAria': 'Exit',
      'core.chrome.skip': 'Skip to content'
    }
  };

  var PORTAL = 'https://apptonomia.uk/';

  function defaultLabel(key) {
    var lang = document.documentElement.getAttribute('data-lang') || document.documentElement.getAttribute('lang') || 'es';
    var table = DEFAULTS[lang.slice(0, 2) === 'en' ? 'en' : 'es'];
    return table[key] || key;
  }

  function translate(key) {
    var i18n = window.App && window.App.i18n;
    /* These keys are optional: has() asks first, because t() warns about a missing one. */
    var known = i18n && typeof i18n.t === 'function' && (typeof i18n.has !== 'function' || i18n.has(key));
    var value = known ? i18n.t(key) : key;
    return value && value !== key ? value : defaultLabel(key);
  }

  /* Redraws the labels. They carry data-suite-label, not data-i18n, so the
     app's own translation pass never touches them: the labels are drawn here, in
     the language of the page, and redrawn whenever <html lang> or data-lang changes. */
  function refreshLabels() {
    var labels = document.querySelectorAll('[data-suite-label]');
    for (var i = 0; i < labels.length; i++) {
      labels[i].textContent = translate(labels[i].getAttribute('data-suite-label'));
    }
    /* A control that shows a picture and needs its name in words (the menu's exit sign)
       carries data-suite-aria-label: its accessible name is redrawn, its content is not. */
    var named = document.querySelectorAll('[data-suite-aria-label]');
    for (var n = 0; n < named.length; n++) {
      named[n].setAttribute('aria-label', translate(named[n].getAttribute('data-suite-aria-label')));
    }
  }

  /* Creates an element with optional class, attributes and translatable text. */
  function make(tag, className, attrs, i18nKey) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (attrs) {
      for (var name in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, name)) node.setAttribute(name, attrs[name]);
      }
    }
    if (i18nKey) {
      /* Without the attribute when the page has no such text: the engine would write the raw
         key over the fallback name. */
      var i18n = window.App && window.App.i18n;
      if (!i18n || typeof i18n.has !== 'function' || i18n.has(i18nKey)) node.setAttribute('data-i18n', i18nKey);
      node.textContent = translate(i18nKey);
    }
    return node;
  }

  /* "Una app de Apptonomia." — the label is redrawn with the language, the
     portal name is not translated. */
  function byline(portal) {
    var p = make('p', 'suite-chrome-byline');
    p.appendChild(make('span', null, { 'data-suite-label': 'core.chrome.byline' })).textContent = translate('core.chrome.byline');
    p.appendChild(document.createTextNode(' '));
    var link = make('a', null, { href: portal });
    link.textContent = 'Apptonomia';
    p.appendChild(link);
    p.appendChild(document.createTextNode('.'));
    return p;
  }

  /* A header mount draws the brand (unless data-suite-brand="off"), the activity
     block of a subpage (if the page has one), and the controls row: the stars
     counter and the locale picker. */
  function renderHeader(mount) {
    if (mount.getAttribute('data-suite-brand') !== 'off') {
      var brand = make('div', 'suite-chrome-brand');
      var logo = mount.getAttribute('data-suite-logo');
      var glyph = mount.getAttribute('data-suite-mark');
      if (logo) {
        brand.appendChild(make('img', 'suite-chrome-logo', { src: logo, alt: '', width: '44', height: '44' }));
      } else if (glyph) {
        brand.appendChild(make('span', 'suite-chrome-mark', { 'aria-hidden': 'true' })).textContent = glyph;
      }
      /* On a home page the app's name is the page's main heading (h1); elsewhere it is a
         plain paragraph, since the page's own title is the heading. */
      var name = make(mount.hasAttribute('data-suite-heading') ? 'h1' : 'p', 'suite-chrome-appname', null, 'core.chrome.appName');
      /* A page with no locale strings (an about/ or legal/ page that loads no
         i18n core) has no core.chrome.appName to show, so it names the app itself. */
      var fallbackName = mount.getAttribute('data-suite-name');
      if (fallbackName && translate('core.chrome.appName') === 'core.chrome.appName') name.textContent = fallbackName;
      brand.appendChild(name);
      if (mount.hasAttribute('data-suite-byline')) {
        brand.appendChild(byline(mount.getAttribute('data-suite-portal') || PORTAL));
      }
      mount.appendChild(brand);
    }

    /* The page's details row (data-suite-details: the greeting or tagline of a home
       page) sits under the brand, on its own row. The app writes the text; the
       layout and the size are the block's. Moved, not copied. */
    var details = document.querySelector('[data-suite-details]');
    if (details) {
      details.classList.add('suite-chrome-tagline');
      mount.appendChild(details);
    }

    /* The page's navigation row (data-suite-nav: the links to the app's main sections)
       sits in the header after the brand. The links are the app's; the row is the block's. */
    var nav = document.querySelector('[data-suite-nav]');
    if (nav) {
      nav.classList.add('suite-chrome-nav');
      mount.appendChild(nav);
    }

    /* The activity block (back link, icon, title of a subpage) goes in the middle
       of the row. The page keeps the node: it is moved, not copied. */
    var activity = document.querySelector('[data-suite-activity]');
    if (activity) mount.appendChild(activity);

    var controls = make('div', 'suite-chrome-controls');
    /* The "← Menú" button is not drawn here: it sits in the flow block (see renderFlow). */
    /* An app's star counter (data-suite-stars, wherever the app puts it) moves
       into this row, before the settings gear, so the counter and the gear share
       one line on every page. The node is moved, not copied: the app keeps its
       reference and its id, so its own script keeps updating the same element. */
    var stars = document.querySelector('[data-suite-stars]');
    if (stars) controls.appendChild(stars);
    controls.appendChild(make('div', null, { id: 'locale-picker' }));
    mount.appendChild(controls);

    watchTitle();
    applySubtitle();
  }

  /* TITLE AND SUBTITLE OF THE HEADER. One template for both: an icon, then the name.
     Both always carry an icon, and the icon lives in its own node, outside the text, so a
     translation that rewrites the name cannot remove it.

     Title: the activity block (data-suite-activity) holds the heading (h1 or h2) and declares
     the icon in data-suite-icon. A single-page app writes both with
     App.suiteChrome.setTitle(name, icon). A heading that already draws its own icon keeps it,
     and the block adds no second one.

     Subtitle: the name of the SUBACTIVITY on screen (such as "Factorial" inside a tool), under
     the title row, on one line: icon and name side by side. It is hidden while it is empty.
     The app sets it with App.suiteChrome.setSubtitle(name, icon), or with '' at the top level.
     A name that starts with an emoji gives that emoji as its icon.

     An icon is a short text (an emoji or a symbol) or the app's own trusted markup, which
     starts with "<" (a tile or an SVG drawn by the app's code). A name is always text. */
  var LEADING_ICON = /^\s*((?:\p{Extended_Pictographic}|[0-9#*]\uFE0F?\u20E3)(?:\uFE0F|\u20E3|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic}|\p{Extended_Pictographic})*)\s*/u;

  function fillIcon(node, icon) {
    var value = String(icon || '');
    if (value.charAt(0) === '<') node.innerHTML = value;
    else node.textContent = value;
  }

  function hasOwnIcon(heading) {
    return !!heading.querySelector('img, svg, .activity-icon') || LEADING_ICON.test(heading.textContent || '');
  }

  var titleIcon;
  function applyTitleIcon() {
    var activity = document.querySelector('[data-suite-activity]');
    var heading = activity && activity.querySelector('h1, h2');
    if (!heading) return;
    var icon = titleIcon !== undefined ? titleIcon : activity.getAttribute('data-suite-icon');
    var slot = activity.querySelector('.suite-chrome-title-icon');
    if (!icon || hasOwnIcon(heading) || !(heading.textContent || '').trim()) {
      if (slot) slot.parentNode.removeChild(slot);
      return;
    }
    if (!slot) {
      slot = make('span', 'suite-chrome-title-icon', { 'aria-hidden': 'true' });
      heading.parentNode.insertBefore(slot, heading);
    }
    if (slot.getAttribute('data-icon') !== icon) {
      slot.setAttribute('data-icon', icon);
      fillIcon(slot, icon);
    }
  }

  /* The app and the translations write the heading after the header is drawn. */
  function watchTitle() {
    var heading = document.querySelector('[data-suite-activity] h1, [data-suite-activity] h2');
    if (heading && window.MutationObserver) {
      new MutationObserver(applyTitleIcon).observe(heading, { childList: true, characterData: true, subtree: true });
    }
    applyTitleIcon();
  }

  var subtitleName;
  var subtitleIcon = '';

  function applySubtitle() {
    if (subtitleName === undefined) return;
    var mount = document.querySelector('[data-suite-header]');
    if (!mount || mount.childNodes.length === 0) return;
    var node = document.querySelector('[data-suite-subtitle]');
    if (!node) {
      node = make('p', 'suite-chrome-subtitle', { 'data-suite-subtitle': '' });
      mount.appendChild(node);
    }
    node.textContent = '';
    if (subtitleName) {
      if (subtitleIcon) {
        var icon = make('span', 'suite-chrome-icon', { 'aria-hidden': 'true' });
        fillIcon(icon, subtitleIcon);
        node.appendChild(icon);
      }
      var text = make('span', 'suite-chrome-subtitle-text');
      text.textContent = subtitleName;
      node.appendChild(text);
    }
    node.hidden = !subtitleName;
  }

  window.App.suiteChrome = window.App.suiteChrome || {};
  window.App.suiteChrome.setTitle = function (name, icon) {
    var activity = document.querySelector('[data-suite-activity]');
    var heading = activity && activity.querySelector('h1, h2');
    if (!heading) return;
    titleIcon = icon || undefined;
    heading.textContent = name ? String(name) : '';
    applyTitleIcon();
  };
  window.App.suiteChrome.setSubtitle = function (name, icon) {
    var text = name ? String(name) : '';
    var mark = icon ? String(icon) : '';
    var lead = text.match(LEADING_ICON);
    if (lead) {
      if (!mark) mark = lead[1];
      text = text.slice(lead[0].length);
    }
    subtitleName = text;
    subtitleIcon = mark;
    applySubtitle();
  };

  /* One footer link: a plain link whose label the block draws (data-suite-label), so a change
     of language redraws it. */
  function linkItem(href, labelKey) {
    var item = make('li');
    var link = make('a', null, { href: href, 'data-suite-label': labelKey });
    link.textContent = translate(labelKey);
    item.appendChild(link);
    return item;
  }

  function renderFooter(mount) {
    var base = mount.getAttribute('data-suite-base') || './';
    var contact = mount.getAttribute('data-suite-contact');

    var list = make('ul', 'suite-chrome-links');
    list.appendChild(linkItem(base + 'about/', 'core.chrome.about'));
    list.appendChild(linkItem(base + 'legal/', 'core.chrome.legal'));
    if (contact) {
      var mail = make('li');
      var address = make('a', null, { href: 'mailto:' + contact });
      address.textContent = contact;
      mail.appendChild(address);
      list.appendChild(mail);
    }
    mount.appendChild(list);
  }

  /* A page's progress bar is a component of its own, and there is only ONE per page:
     the suite's bar, #progressBar. It is moved OUT of the body (<main>), between the
     header and the body, with the body's width and gutters. A page with no <main> gets
     it right after the header. The node is moved, not copied, so the app keeps its ids
     and its own updates.

     The row of the bar follows the screen that is on: the visible screen that says
     it has a bar (data-suite-bar). A page with one screen needs no mark: the row
     follows the screen the bar sat in (the nearest <section>), hidden with it and
     shown with it. An activity with several screens that need a bar marks them, and
     the bar is shown with the one that is on. */
  function screenOf(node) {
    var screen = node.parentNode;
    while (screen && screen.nodeName !== 'SECTION') screen = screen.parentNode;
    return screen;
  }

  /* True while neither the node nor anything around it is hidden. */
  function isShown(node) {
    for (var up = node; up && up !== document.body; up = up.parentNode) {
      if (up.hidden || (up.classList && up.classList.contains('hidden'))) return false;
    }
    return true;
  }

  /* The screen that is on and has a bar: the visible screen that carries the mark. */
  function activeScreen() {
    var screens = document.querySelectorAll('section[data-suite-bar]');
    for (var i = 0; i < screens.length; i++) {
      if (!screens[i].classList.contains('hidden')) return screens[i];
    }
    return null;
  }

  /* The rows follow the screen that is on: the marked one, or (when the page marks
     none) the screen the bar sat in. When the marked screen has a bar of its own, only
     that bar shows: the other bars belong to hidden screens, and two bars on screen at
     once would lie one on top of the other. A marked screen with no bar of its own (the
     test that paints the learning screen's bar) shows the rows as before. The class of a
     row is only written when it changes, so the observer that calls this does not call
     itself again. */
  /* A page whose bar sits in no <section> and that marks no screen has no screen to follow: the
     row then follows the bar itself and the place it came from, like a moved instruction. */
  function syncRows() {
    var marked = activeScreen();
    var marks = document.querySelector('section[data-suite-bar]') !== null;
    var rows = document.querySelectorAll('.suite-chrome-progress');
    var owned = false;
    for (var k = 0; marked && k < rows.length; k++) {
      if (rows[k]._suiteScreen === marked) owned = true;
    }
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var show;
      if (owned) {
        show = row._suiteScreen === marked;
      } else {
        var screen = marked || row._suiteScreen;
        if (screen) show = !screen.classList.contains('hidden');
        else show = !marks && !row.firstElementChild.classList.contains('hidden') && isShown(row._suiteOrigin);
      }
      if (row.classList.contains('hidden') === !show) continue;
      row.classList.toggle('hidden', !show);
    }
  }

  function placeProgress() {
    var header = document.querySelector('[data-suite-header]');
    if (!header || !header.parentNode) return;
    var bars = document.querySelectorAll('[data-suite-progress]');
    for (var i = 0; i < bars.length; i++) {
      var bar = bars[i];
      if (bar.getAttribute('data-suite-placed') !== null) continue;
      var screen = screenOf(bar);
      var origin = bar.parentNode;
      var body = origin;
      while (body && body.nodeName !== 'MAIN') body = body.parentNode;
      bar.setAttribute('data-suite-placed', '');
      /* The bar goes into its own row, the progress component: the row sits before the
         body (and before the instruction) and takes the body's width and gutters. */
      var row = document.createElement('div');
      row.className = 'suite-chrome-progress';
      row.appendChild(bar);
      var before = document.querySelector('.suite-chrome-instructions') || body;
      if (before) before.parentNode.insertBefore(row, before);
      else header.parentNode.insertBefore(row, header.nextSibling);
      row._suiteScreen = screen || null;
      row._suiteOrigin = origin;
    }
    syncRows();
  }
  /* The instruction also sits outside the body, after the progress bar: the body holds
     the activity alone. Moved out are the .instruction written as a direct child of
     <main> (the page's) and every element marked data-suite-instruction (a screen's).
     Any other .instruction in the body is content and stays where it is.

     A moved instruction follows the place it came from: it is hidden while that place or
     anything around it is hidden, and it goes when the app removes that place. The node
     is moved, not copied, so the app keeps its ids and its own updates. */
  function placeInstruction() {
    var body = document.querySelector('main');
    if (!body || !document.querySelector('[data-suite-header]')) return;
    var nodes = [];
    for (var el = body.firstElementChild; el; el = el.nextElementSibling) {
      if (el.classList.contains('suite-chrome-instruction') && !el.hasAttribute('data-suite-instruction')) nodes.push(el);
    }
    var marked = document.querySelectorAll('main [data-suite-instruction]');
    for (var m = 0; m < marked.length; m++) nodes.push(marked[m]);
    if (!nodes.length) return;
    var row = document.querySelector('.suite-chrome-instructions');
    if (!row) {
      row = document.createElement('div');
      row.className = 'suite-chrome-instructions';
      body.parentNode.insertBefore(row, body);
    }
    var old = Array.prototype.slice.call(row.childNodes);
    for (var n = 0; n < nodes.length; n++) {
      var origin = nodes[n].parentNode;
      /* An app that draws a screen again writes a new instruction in the same place:
         the one moved from there before is the old drawing. */
      for (var o = 0; o < old.length; o++) {
        if (origin !== body && old[o]._suiteOrigin === origin && old[o].parentNode === row) row.removeChild(old[o]);
      }
      var item = document.createElement('div');
      item.className = 'suite-chrome-instruction-slot';
      item._suiteOrigin = origin;
      item.appendChild(nodes[n]);
      row.appendChild(item);
    }
    syncInstructions();
  }

  /* Written only on a change, so the observer that calls this does not call itself again. */
  function syncInstructions() {
    var items = document.querySelectorAll('.suite-chrome-instruction-slot');
    for (var i = 0; i < items.length; i++) {
      var origin = items[i]._suiteOrigin;
      if (!document.body.contains(origin)) {
        items[i].parentNode.removeChild(items[i]);
        continue;
      }
      var shown = isShown(origin);
      if (items[i].classList.contains('hidden') === shown) items[i].classList.toggle('hidden', !shown);
      /* A wrapper left with nothing in it takes no room. */
      if (origin.nodeName === 'DIV') {
        var empty = !origin.firstElementChild && !origin.textContent.trim();
        if (origin.classList.contains('suite-chrome-empty') !== empty) origin.classList.toggle('suite-chrome-empty', empty);
      }
    }
  }

  /* The one menu button of the suite, drawn here for every app: a door and an arrow (the exit
     sign), with its name in words for screen readers (core.chrome.menuAria, redrawn on a locale
     change). With an href it is a link (a page's way up to the level above). Without one it is a
     button: the app attaches its own handler to its id (a screen's step inside a single-page app).
     Its target is the template's; its look is the app's own .btn (the caller adds the class), so
     the menu takes the app's branding like every other button of the suite. */
  /* The standard exit sign: a door bracket on the right and an arrow leaving it to the left,
     drawn in the button's own colour (stroke="currentColor"), so it takes the app's branding and
     needs no emoji font. The label "Salir" (core.chrome.menu) sits after it. */
  var MENU_ICON = '<svg class="suite-chrome-menu-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 12H4"/><path d="M8 8l-4 4 4 4"/><path d="M10 5h10v14H10"/></svg>';
  function menuButton(id, href) {
    var attrs = { 'data-suite-aria-label': 'core.chrome.menuAria' };
    if (id) attrs.id = id;
    var node;
    if (href) {
      attrs.href = href;
      node = make('a', 'suite-chrome-menu', attrs);
      /* The page's in-app steps keep their own "level above" (App.backStep): the link asks
         it first, as the back link used to. */
      node.addEventListener('click', function (e) {
        if (window.App && typeof window.App.backStep === 'function' && window.App.backStep()) e.preventDefault();
      });
    } else {
      attrs.type = 'button';
      node = make('button', 'suite-chrome-menu', attrs);
    }
    node.innerHTML = MENU_ICON;
    /* The visible name, redrawn on a locale change like the other labels (data-suite-label). */
    var label = make('span', 'suite-chrome-menu-text', { 'data-suite-label': 'core.chrome.menu' });
    label.textContent = translate('core.chrome.menu');
    node.appendChild(label);
    node.setAttribute('aria-label', translate('core.chrome.menuAria'));
    return node;
  }

  /* THE FLOW BLOCK: the row above the footer, on every page that is not a home page. It holds
     the buttons of the screen that the page marks with data-suite-flow-button in <main> and, always
     last, the exit ("Salir", one level up). The marked buttons are MOVED here, not copied: the app keeps
     their ids, listeners and updates. A moved button follows the place it came from: it is hidden
     while that place (or anything around it) is hidden, and it goes when the app removes that place. */
  function renderFlow(mount) {
    var footer = document.querySelector('[data-suite-footer]');
    var root = (footer && footer.getAttribute('data-suite-base')) || './';
    mount.classList.add('suite-chrome-actions');
    /* The page names the level above it on its flow block (data-suite-up). A page that names
       none is a single-page app: its screens are the page's own, so its menu goes to the root
       and App.backStep decides the step first (see the menu's click handler). */
    var up = mount.getAttribute('data-suite-up');
    var href = up === null ? root : (/\/$/.test(up) ? up + 'index.html' : up);
    /* An app can name the menu's id (data-suite-menu-id on the block), for the code and the tests
       that already use it. */
    var menu = menuButton(mount.getAttribute('data-suite-menu-id'), href);
    menu.classList.add('btn');
    /* A single-page app's activity block is shown or hidden by the app's own screens. The menu
       then follows that block, so it shows only where the block shows (an activity). */
    var activity = document.querySelector('[data-suite-activity]');
    if (up === null && activity) menu._suiteOrigin = activity;
    mount.appendChild(menu);
  }

  function placeFlowButtons() {
    var mount = document.querySelector('[data-suite-flow-block]');
    var body = document.querySelector('main');
    if (!mount || !body || !mount.classList.contains('suite-chrome-actions')) return;
    var marked = Array.prototype.slice.call(body.querySelectorAll('[data-suite-flow-button]'));
    if (!marked.length) return;
    var origins = [];
    for (var m = 0; m < marked.length; m++) origins.push(marked[m].parentNode);
    /* An app that draws a screen again writes its buttons in the same place: the ones moved
       from there before are the old drawing, and they go. A button written straight in <main>
       has <main> as its place, which other buttons share, so it is never taken as an old drawing. */
    for (var c = mount.childNodes.length - 1; c >= 0; c--) {
      var old = mount.childNodes[c];
      if (old.nodeType !== 1 || !old._suiteOrigin) continue;
      if (old._suiteOrigin !== body && origins.indexOf(old._suiteOrigin) !== -1) mount.removeChild(old);
    }
    /* The exit («Salir», the menu) is always the LAST button of the row: the screen's buttons go
       before it, in their order. */
    var exit = mount.querySelector(':scope > .suite-chrome-menu');
    for (var n = 0; n < marked.length; n++) {
      marked[n]._suiteOrigin = marked[n].parentNode;
      if (exit) mount.insertBefore(marked[n], exit);
      else mount.appendChild(marked[n]);
    }
    syncFlowButtons();
  }

  /* Written only on a change, so the observer that calls this does not call itself again. */
  function syncFlowButtons() {
    var mount = document.querySelector('[data-suite-flow-block]');
    if (!mount) return;
    for (var i = mount.childNodes.length - 1; i >= 0; i--) {
      var node = mount.childNodes[i];
      if (node.nodeType !== 1 || !node._suiteOrigin) continue;
      var origin = node._suiteOrigin;
      if (!document.body.contains(origin)) {
        mount.removeChild(node);
        continue;
      }
      var shown = isShown(origin);
      if (node.classList.contains('suite-chrome-actions-away') === shown) node.classList.toggle('suite-chrome-actions-away', !shown);
    }
    sizeFlowButtons();
  }

  /* The row's buttons are set on the row as --button-width and --button-height (the CSS reads
     them). The sample is read again when <main> changes size, when it finishes a transition,
     and on resize. The row's own style is the only thing written, so the observer cannot loop. */
  var sizeWatched = null;
  var sizeObserver = null;
  function watchFlowSample(el) {
    if (!window.ResizeObserver) return;
    if (!sizeObserver) sizeObserver = new ResizeObserver(sizeFlowButtons);
    if (sizeWatched) sizeObserver.unobserve(sizeWatched);
    sizeWatched = el;
    if (el) sizeObserver.observe(el);
  }

  /* The sample, in order: the first visible element a screen marks with data-suite-sample (a
     card, a tile or a chat bubble that is not a button); else the last visible control of the
     screen (a suite button, a button, or a key of an on-screen keyboard). */
  function visibleSample(body, mount) {
    var marked = body.querySelectorAll('[data-suite-sample]');
    for (var m = 0; m < marked.length; m++) {
      if (!mount.contains(marked[m]) && marked[m].getBoundingClientRect().width > 0) return marked[m];
    }
    var list = body.querySelectorAll('.btn, button, .key');
    for (var i = list.length - 1; i >= 0; i--) {
      if (!mount.contains(list[i]) && list[i].getBoundingClientRect().width > 0) return list[i];
    }
    return null;
  }

  /* The width of a box's content: its client width less its own horizontal padding. */
  function contentWidth(box) {
    var cs = window.getComputedStyle(box);
    return box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  }

  /* Width: every button of the row takes the width of the row's own content box, the block the
     buttons sit in, in every app. Height: the sample's height when the screen has one, else the
     CSS default. */
  function sizeFlowButtons() {
    var mount = document.querySelector('[data-suite-flow-block]');
    if (!mount || !mount.classList.contains('suite-chrome-actions')) return;
    var body = document.querySelector('main');
    var sample = body ? visibleSample(body, mount) : null;
    watchFlowSample(sample || body);
    var width = contentWidth(mount);
    if (width > 0) mount.style.setProperty('--button-width', Math.round(width) + 'px');
    else mount.style.removeProperty('--button-width');
    if (sample) mount.style.setProperty('--button-height', Math.round(sample.getBoundingClientRect().height) + 'px');
    else mount.style.removeProperty('--button-height');
    mount.classList.toggle('suite-chrome-actions-sized', Boolean(sample));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sizeFlowButtons);
  window.addEventListener('resize', sizeFlowButtons);
  document.addEventListener('transitionend', sizeFlowButtons);

  /* The skip link: the first stop of the Tab key, hidden until it has the focus, that jumps
     over the header to the page's <main>. A page that writes its own (.skip-link) keeps it,
     and a page with no <main> gets none. It moves the focus and leaves the URL alone, since
     some apps route on the hash. */
  function placeSkipLink() {
    var main = document.querySelector('main');
    if (!main || !document.querySelector('[data-suite-header]')) return;
    if (document.querySelector('.skip-link, .suite-chrome-skip')) return;
    if (!main.id) main.id = 'suite-content';
    var link = make('a', 'suite-chrome-skip', { href: '#' + main.id, 'data-suite-label': 'core.chrome.skip' });
    link.textContent = translate('core.chrome.skip');
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var mains = document.querySelectorAll('main');
      var target = main;
      for (var i = 0; i < mains.length; i++) {
        if (mains[i].getClientRects().length) { target = mains[i]; break; }
      }
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
        target.addEventListener('blur', function () { target.removeAttribute('tabindex'); }, { once: true });
      }
      target.focus();
    });
    document.body.insertBefore(link, document.body.firstChild);
  }

  /* Fills every empty [data-suite-header] and [data-suite-footer] mount. */
  function render() {
    var headers = document.querySelectorAll('[data-suite-header]');
    for (var h = 0; h < headers.length; h++) {
      if (headers[h].childNodes.length !== 0) continue;
      if (headers[h].getAttribute('data-suite-brand') !== 'off') headers[h].classList.add('suite-chrome-header');
      renderHeader(headers[h]);
    }
    var footers = document.querySelectorAll('[data-suite-footer]');
    for (var f = 0; f < footers.length; f++) {
      if (footers[f].childNodes.length !== 0) continue;
      footers[f].classList.add('suite-chrome-footer');
      renderFooter(footers[f]);
    }
    /* A page that is not a home page and does not declare the flow block still gets its menu
       button: the block is made above the footer (or after <main>, on a page with no footer).
       The checks require the mount in the markup. The achievement screen (a celebration page,
       or a celebration activity) has no flow block at all: it is the end of the way. */
    var head = document.querySelector('[data-suite-header]');
    var foot = document.querySelector('[data-suite-footer]');
    var body = document.querySelector('main');
    var achievement = document.body.getAttribute('data-suite-kind') === 'celebration' ||
      document.body.getAttribute('data-suite-flow') === 'celebration';
    if (head && !achievement && !head.hasAttribute('data-suite-heading') && !document.querySelector('[data-suite-flow-block]')) {
      var made = document.createElement('div');
      made.setAttribute('data-suite-flow-block', '');
      if (foot) foot.parentNode.insertBefore(made, foot);
      else if (body) body.parentNode.insertBefore(made, body.nextSibling);
    }
    var flows = document.querySelectorAll('[data-suite-flow-block]');
    for (var fb = 0; fb < flows.length; fb++) {
      if (flows[fb].childNodes.length !== 0) continue;
      renderFlow(flows[fb]);
    }
    placeProgress();
    placeInstruction();
    placeFlowButtons();
    placeSkipLink();
  }

  /* Draws a star counter in the one format of the suite: the number, then the star
     ("12 ⭐"), each in its own span so an app can style the star apart from the number.
     An app passes its count and, when its counter is nested in another element, the
     element to write into. By default it is the header's counter (data-suite-stars).
     Every app draws its counter through here, so the format lives in one place. */
  function paintStars(count, el) {
    var target = el || document.querySelector('[data-suite-stars]');
    if (!target) return;
    target.textContent = '';
    var number = document.createElement('span');
    number.className = 'stars-count';
    number.textContent = String(count);
    var star = document.createElement('span');
    star.className = 'stars-star';
    star.textContent = '⭐';
    target.appendChild(number);
    target.appendChild(document.createTextNode(' '));
    target.appendChild(star);
  }

  window.App.chrome = { render: render, paintStars: paintStars, menuButton: menuButton };

  /* The script sits at the end of <body>, so the mounts above it already exist and
     the picker is drawn before the deferred locale-picker.js runs. DOMContentLoaded
     covers a script placed in <head>; render() skips mounts that are already filled. */
  render();
  document.addEventListener('DOMContentLoaded', render);
  window.addEventListener('load', refreshLabels);

  /* Language changes: every app sets <html lang> or data-lang when the reader picks
     another language, so the footer labels follow without any code in the app. */
  if (window.MutationObserver) {
    new MutationObserver(refreshLabels).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang', 'data-lang']
    });
  }

  /* A progress bar that an app's own script adds after boot (an activity screen built at
     run time) is placed too, the same way as the ones of the page. placeProgress marks
     each bar it moves, so the observer finds nothing new after its own moves and does
     not loop. The rows follow the screen that is on, so they are synced with every
     change of the page. */
  if (window.MutationObserver) {
    new MutationObserver(function () {
      if (document.querySelector('[data-suite-progress]:not([data-suite-placed])')) placeProgress();
      if (document.querySelector('main [data-suite-instruction]')) placeInstruction();
      if (document.querySelector('main [data-suite-flow-button]')) placeFlowButtons();
      syncRows();
      syncInstructions();
      syncFlowButtons();
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  }
})();
