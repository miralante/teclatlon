/* ============================================================
   Teclatlon — Service Worker
   Network-first, cache-fallback strategy for the app shell
   (works offline). When adding new files: add them to FILES
   and bump VERSION so the activate step purges the old cache.
   See CI-CD.md §"Cache contract" for the full contract.
   ============================================================ */
var VERSION = 'teclatlon-v315';

var FILES = [
  './',
  './celebration/',
  './404.html',
  './manifest.json',
  './app.js',
  './assets/js/core.js',
  './assets/js/keyboard-view.js',
  './assets/js/settings.js',
  './assets/js/sequence.js',
  './assets/js/practice-sets.js',
  './assets/js/modes.js',
  './assets/js/dictation.js',
  './assets/js/challenge.js',
  './assets/js/keyboard-input.js',
  './assets/js/menu.js',
  './data.js',
  './strings.es.js',
  './strings.en.js',
  './styles.css',
  /* legal/ and about/ are standalone PWA pages. Each one is
     a real HTML route (not a SPA fragment); they share the app
     tokens / base / components CSS and the i18n + utils helpers,
     and each ships its own strings pair. The page-specific rules
     for these two live next to them, in legal/styles.css and
     about/styles.css (see the comment at the top of those files
     for how they used to be merged into a single
     assets/css/subpages.css under the SPA model). */
  './legal/',
  './legal/styles.css',
  './legal/strings.es.js',
  './legal/strings.en.js',
  './about/',
  './about/styles.css',
  './about/strings.es.js',
  './about/strings.en.js',
  './assets/css/suite-base.css',
  './assets/css/brand.css',
  './assets/css/tokens.css',
  './assets/css/base.css',
  './assets/css/components.css',
  './assets/css/locale-picker.css',
  './assets/js/locale-picker.js',
  './assets/js/locale-settings.js',
  './assets/fonts/atkinson-hyperlegible-400.woff2',
  './assets/fonts/atkinson-hyperlegible-700.woff2',
  './assets/fonts/nunito-variable.woff2',
  './assets/js/prepaint.js',
  './assets/js/gate.js',
  './assets/js/utils.js',
  './assets/js/i18n.js',
  './assets/js/suite-chrome.js',
  './assets/js/tts.js',
  './assets/js/storage.js',
  './assets/js/feedback.js',
  './assets/js/stars-engine.js',
  './assets/js/achievements-engine.js',
  './assets/js/achievements.js',
  /* External scripts that used to be inline <script> blocks. The CSP is
     `script-src 'self'`, so they must stay external: locale-picker-config
     (settings: false keeps the accessibility gear out of the app's own
     settings drawer) and register-sw (the PWA). */
  './assets/js/locale-picker-config.js',
  './assets/js/register-sw.js',
  './assets/img/logo.svg'
];

/* Cloudflare answers every EXISTING "/x.html" URL with a 307 to its extensionless
   form (checked on the live Worker: /index.html -> /, /404.html -> /404; a missing
   /nope.html is a plain 404). fetch()
   follows that redirect before we ever see it, so the response arrives with
   status 200 AND redirected === true. The Cache API PRESERVES that flag across
   a store/load round trip, so the entry is stored poisoned, and Chrome refuses
   to hand such a response to a top-level navigation ("Response served by
   service worker has redirections").

   Rebuilding the response produces a brand-new object whose flag is false while
   keeping body, status and headers. */
function deRedirect(res) {
  if (!res || !res.redirected) return res;
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      /* One file at a time, never cache.addAll -- addAll aborts the
         whole batch on the first failure, which leaves the cache empty
         and bricks the app (the catch-all fetch below would then
         serve 0-byte responses for every asset). Put each file
         individually so a single missing/failing asset doesn't take
         the rest down. cache:'reload' skips the HTTP cache so the SW
         always sees the latest server version during install. The
         response is de-redirected: an entry stored from a followed 307
         would be unusable as a navigation response. */
      var failures = [];
      return Promise.all(FILES.map(function (a) {
        return fetch(new Request(a, { cache: 'reload' })).then(function (r) {
          if (r && r.ok) return cache.put(a, deRedirect(r));
          failures.push(a + ' -> ' + (r ? r.status : 'no-response'));
          return null;
        }).catch(function (err) {
          failures.push(a + ' -> ' + err);
          return null;
        });
      })).then(function () {
        if (failures.length) {
          /* Don't crash the install: log and move on. The fetch
             handler below falls back to the network for anything
             missing in the cache. */
          console.warn('[sw] install: ' + failures.length + ' files failed to cache', failures);
        }
        return self.skipWaiting();
      });
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (c) { return c !== VERSION; })
          .map(function (c) { return caches.delete(c); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  /* Network-first, cache fallback. Earlier this SW used pure
     cache-first, which pinned already-installed clients to the first
     version of every asset and made deploys invisible until the user
     cleared site data. Network-first keeps the latest server version
     authoritative whenever the device is online; the cache only kicks
     in when the network is unreachable (offline / CDN outage). */
  event.respondWith(
    fetch(event.request).then(function (r) {
      /* Cache successful same-origin GET responses whose final body
         is 200. Note that fetch() has already followed any redirect by
         the time we see it, so `status === 200` alone does NOT mean the
         response is clean -- it can still carry redirected === true,
         which the cache would then preserve and Chrome would refuse to
         serve to a navigation. deRedirect() rebuilds it so the stored
         copy is usable. For navigations to "/" specifically, also cache
         under "/index.html" so the next offline open of the root URL
         finds a copy: Cloudflare issues a 307 for
         `/index.html -> /`, so we never get a clean 200 to cache under
         that exact key otherwise. That alias is deliberate and stores a
         response fetched from "/", which is already redirect-free. */
      if (r && r.status === 200 && event.request.url.startsWith(self.location.origin)) {
        var key = event.request;
        if (event.request.mode === 'navigate') {
          var u = new URL(event.request.url);
          if (u.pathname === '/') key = new Request(self.location.origin + '/index.html');
        }
        caches.open(VERSION).then(function (cache) {
          cache.put(key, deRedirect(r.clone()));
        });
      }
      return deRedirect(r);
    }).catch(function () {
      /* Offline / network failure: try the cache (under both the
         original key and, for navigations, the index.html alias),
         otherwise reply with a tiny inline HTML that stays at the
         current URL. Cached entries may predate deRedirect, so
         sanitise whatever comes back. */
      return caches.match(event.request).then(function (fromCache) {
        if (fromCache) return deRedirect(fromCache);
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html').then(function (alias) {
            if (alias) return deRedirect(alias);
            return offlineResponse();
          });
        }
        return offlineResponse();
      });
    })
  );
});

function offlineResponse() {
  /* The page follows the browser languages, the same rule as the app: the first one of
     the list that has a text wins, and English is the default. */
  var nav = (typeof self !== 'undefined' && self.navigator) || {};
  var list = nav.languages && nav.languages.length ? nav.languages : [nav.language];
  var lang = 'en';
  for (var i = 0; i < list.length; i++) {
    var prefix = String(list[i] || '').slice(0, 2).toLowerCase();
    if (prefix === 'es' || prefix === 'en') { lang = prefix; break; }
  }
  var copy = lang === 'es'
    ? { title: 'Sin conexión', text: 'No hemos podido cargar esta página. Comprueba tu conexión a Internet y vuelve a intentarlo.', back: 'Volver a Teclatlon' }
    : { title: 'No connection', text: 'We could not load this page. Check your Internet connection and try again.', back: 'Back to Teclatlon' };
  return new Response(
    '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + copy.title + '</title><style>body{font-family:system-ui,sans-serif;' +
    'margin:2rem auto;max-width:32rem;padding:0 1rem;line-height:1.5}' +
    'a{color:#1d4ed8}</style></head><body>' +
    '<h1>' + copy.title + '</h1>' +
    '<p>' + copy.text + '</p>' +
    '<p><a href="./">' + copy.back + '</a></p>' +
    '</body></html>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
