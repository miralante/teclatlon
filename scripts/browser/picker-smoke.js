// Smoke test for the shared locale picker and its gear drawer. Serves one app
// folder, opens its home page in headless Chromium and checks the drawer, the
// Escape key, the theme buttons and the language dropdown. Exits 1 on any failure.
// Usage (from the app root): node scripts/browser/picker-smoke.js [appFolder=.] [page=index.html]
// Canonical copy: apptonomia/scripts/suite/picker-smoke.js, synced to every app by
// scripts/suite/sync-suite-test-kit.js. It needs @playwright/test (a devDependency of each app).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');

const dir = path.resolve(process.argv[2] || '.');
const page0 = process.argv[3] || 'index.html';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.md': 'text/markdown' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dir, p);
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

const results = [];
const check = (name, ok, extra) => { results.push({ name, ok: !!ok, extra }); };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  const notes = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('request', (r) => requests.push(r.url()));
  page.on('requestfailed', (r) => {
    const text = 'requestfailed: ' + r.method() + ' ' + r.url() + ' ' + (r.failure() && r.failure().errorText);
    // A locale probe (HEAD strings.<locale>.js) cancelled by the browser is a note: the picker keeps
    // the locale and the outcome checks below decide. Any other failed request is an error.
    if (r.method() === 'HEAD' && /\/strings\.[a-z]+\.js$/.test(r.url())) notes.push(text);
    else errors.push(text);
  });
  page.on('response', (r) => { if (r.status() >= 400) errors.push('http ' + r.status() + ': ' + r.url()); });
  await page.goto(base + page0, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  try {
  const info = await page.evaluate(() => ({
    hasPicker: !!document.getElementById('locale-picker'),
    pickerBtn: !!document.querySelector('.locale-picker-btn'),
    gear: !!document.querySelector('.locale-settings-trigger'),
    api: typeof (window.LocalePickerSettings && window.LocalePickerSettings.create),
    lang: document.documentElement.lang,
    theme: document.documentElement.getAttribute('data-theme'),
  }));
  check('language button rendered', info.pickerBtn, info);
  check('gear trigger rendered', info.gear, info);
  check('drawer API loaded', info.api === 'function', info);
  check('settings file requested', requests.some((u) => /locale-settings\.js/.test(u)), null);

  if (info.gear) {
    await page.click('.locale-settings-trigger');
    await page.waitForTimeout(400);
    const opened = await page.evaluate(() => {
      const d = document.getElementById('accessibility-settings');
      return { expanded: document.querySelector('.locale-settings-trigger').getAttribute('aria-expanded'), hidden: d ? d.hidden : null, title: d && d.querySelector('[data-settings-title]').textContent };
    });
    check('gear opens the drawer', opened.expanded === 'true' && opened.hidden === false, opened);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const closed = await page.evaluate(() => document.querySelector('.locale-settings-trigger').getAttribute('aria-expanded'));
    check('Escape closes the drawer', closed === 'false', closed);
    await page.click('.locale-settings-trigger');
    await page.waitForTimeout(300);
    // Apps with standardRows:false (teclatlon) have no theme buttons: nothing to test there.
    const hasTheme = await page.locator('[data-settings-theme="dark"]').count();
    if (hasTheme) {
      await page.click('[data-settings-theme="dark"]');
      await page.waitForTimeout(200);
      const dark = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      check('theme button applies data-theme (drawer state wired)', dark === 'dark', dark);
    } else {
      check('no standard theme row (standardRows:false app)', true, null);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }

  if (info.pickerBtn) {
    // With languageInDrawer the dropdown lives inside the drawer: open the drawer first.
    const visible = await page.locator('.locale-picker-btn').isVisible();
    if (!visible && info.gear) {
      await page.click('.locale-settings-trigger');
      await page.waitForTimeout(400);
    }
    const nowVisible = await page.locator('.locale-picker-btn').isVisible();
    check('language button visible (directly or in drawer)', nowVisible, { visibleBefore: visible });
    if (nowVisible) {
      await page.click('.locale-picker-btn');
      await page.waitForTimeout(200);
      const panelOpen = await page.evaluate(() => document.querySelector('.locale-picker-btn').getAttribute('aria-expanded'));
      check('language dropdown opens', panelOpen === 'true', panelOpen);
      // The outcome, not the request: every supported language is listed (a discovery probe the
      // browser cancelled must not hide one), and the list has no duplicates.
      const listed = await page.evaluate(() => Array.from(document.querySelectorAll('.locale-picker-panel li[data-locale]')).map((li) => li.getAttribute('data-locale')));
      check('dropdown lists es and en once each', listed.length === 2 && listed.includes('es') && listed.includes('en'), listed);
      await page.keyboard.press('Escape');
    }
  }

  // A page opened from a ?lang= link (hreflang, a shared link) must follow the reader's next
  // choice: ?lang= wins over the saved choice, so a stale one would undo it. The pages that
  // repaint in place and the ones that reload are different code, so each kind is tried.
  const linked = [page0, 'about/index.html', 'legal/index.html'].filter((p, i, all) => all.indexOf(p) === i && fs.existsSync(path.join(dir, p)));
  for (const p of linked) {
    const context = await browser.newContext({ locale: 'en-US', serviceWorkers: 'block' });
    const tab = await context.newPage();
    const url = base + p.replace(/index\.html$/, '');
    await tab.goto(url + '?lang=es', { waitUntil: 'load' });
    const option = tab.locator('.locale-picker-panel li[data-locale="en"]');
    await option.waitFor({ state: 'attached' });
    const kept = await tab.evaluate(() => document.documentElement.lang);
    check(p + ': ?lang=es opens in Spanish', kept === 'es', kept);
    await tab.goto(url, { waitUntil: 'load' });
    const next = await tab.evaluate(() => document.documentElement.lang);
    check(p + ': the next page keeps the language of the link', next === 'es', next);
    await tab.goto(url + '?lang=es', { waitUntil: 'load' });
    await option.waitFor({ state: 'attached' });
    await option.evaluate((li) => li.click());
    await tab.waitForTimeout(900);
    const after = await tab.evaluate(() => {
      const i18n = window.App && window.App.i18n;
      const texts = i18n ? Array.from(document.querySelectorAll('[data-i18n]')) : [];
      // A key with a {placeholder} is filled by the page, so its text is not compared.
      const stale = texts.filter((el) => {
        const value = i18n.has(el.dataset.i18n) ? i18n.t(el.dataset.i18n) : '';
        return value && !/\{\w+\}/.test(value) && el.textContent.trim() !== value.trim();
      });
      return { lang: document.documentElement.lang, search: location.search, stale: stale.slice(0, 5).map((el) => el.dataset.i18n) };
    });
    check(p + ': choosing English on a ?lang=es page shows English', after.lang === 'en' && after.search === '?lang=en' && !after.stale.length, after);
    await context.close();
  }
  } catch (e) {
    check('script ran to the end', false, String(e && e.message).slice(0, 300));
  }

  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '  ' + JSON.stringify(r.extra)));
  if (notes.length) console.log('NOTES (not failures):\n  ' + notes.join('\n  '));
  if (errors.length) console.log('ERRORS:\n  ' + errors.join('\n  '));
  console.log(failed.length || errors.length ? 'RESULT: FAIL' : 'RESULT: OK');
  process.exit(failed.length || errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
