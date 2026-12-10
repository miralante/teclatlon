'use strict';

/* Browser test for the header of every activity page, suite-wide. Canonical source: copied into each
   app's scripts/browser/header-test.js by sync-suite-test-kit.js; never edit a copy by hand.

   The rule: the landing card of an activity (or of a hub) names it. For each card of the landing:
   - the page's title (h1) is the card's name;
   - the logo the header draws is the card's picto. The header draws the picto of the title's
     slot, or the emoji the h1 text starts with, or data-suite-icon, in that order.
   A page under a group hub (its h1 carries data-hub-subtitle) takes its title from its hub, not from
   its own card: it is skipped here, and the app checks its subtitle with its own test.

   The test reads the names and pictos from the rendered landing, not from the strings, so it works
   for any app. Letters and digits only, in lower case, for the names; the variation selector is
   ignored in the logos.

   Run from an app:   node scripts/browser/header-test.js
   Run from the suite: APP_ROOT=../calculia node scripts/suite/suite-header-test.js
   It serves the app's files itself, with no preview server (like the other browser tests). */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..'));
const LANG = 'es-ES';
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

/* Letters and digits only, lower case: an emoji, a symbol or the case do not change a name. */
function letters(text) {
  return (text || '').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '').toLocaleLowerCase('es');
}

/* A logo without its variation selector: ⚖ and ⚖️ are the same logo. */
function logo(text) {
  return (text || '').replace(/️/g, '').trim();
}

function startServer() {
  const server = http.createServer((request, response) => {
    const urlPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = path.join(ROOT, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/* The key the app stores its language under (its locale-picker-config.js), or null. The test sets it
   to Spanish, so a page opens in the language the cards are read in. */
function localeStorageKey() {
  for (const rel of ['assets/js/locale-picker-config.js', 'js/locale-picker-config.js']) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) continue;
    const m = fs.readFileSync(file, 'utf8').match(/storageKey:\s*['"]([^'"]+)['"]/);
    if (m) return m[1];
  }
  return null;
}

/* The cards of the landing as they are drawn: { href, name, picto } for each card with a name.
   An app whose landing does not draw its cards that way has none here. */
async function landingCards(page, base) {
  await page.goto(base + '/');
  try {
    await page.waitForSelector('a[href] .name', { state: 'attached', timeout: 10000 });
  } catch (error) {
    return [];
  }
  return page.evaluate(() => {
    const cards = [];
    for (const a of document.querySelectorAll('a[href]')) {
      const name = a.querySelector('.name');
      if (!name) continue;
      const picto = a.querySelector('.picto');
      const pictoText = picto && !picto.querySelector('img, svg') ? picto.textContent.trim() : '';
      cards.push({ href: a.getAttribute('href'), name: name.textContent.trim(), picto: pictoText });
    }
    return cards;
  });
}

/* What the header of one page draws: its title, and its logo. null when the page has no activity header. */
async function renderedHeader(page, base, href) {
  await page.goto(new URL(href, base + '/').href);
  try {
    await page.waitForSelector('[data-suite-activity] h1', { state: 'attached', timeout: 10000 });
  } catch (error) {
    return null;
  }
  await page.waitForTimeout(150);
  return page.evaluate(() => {
    const activity = document.querySelector('[data-suite-activity]');
    const h1 = activity.querySelector('h1');
    const slot = activity.querySelector('.suite-chrome-title-icon');
    const leading = (h1.textContent.match(/^\s*(\p{Extended_Pictographic}[️⃣‍\p{Extended_Pictographic}]*)/u) || [])[1];
    return {
      title: h1.textContent,
      logo: slot ? slot.textContent : (leading || activity.getAttribute('data-suite-icon') || ''),
      hubChild: h1.hasAttribute('data-hub-subtitle'),
    };
  });
}

(async () => {
  const server = await startServer();
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const failures = [];
  let checked = 0;
  let skipped = 0;
  try {
    const context = await browser.newContext({ locale: LANG });
    const storageKey = localeStorageKey();
    if (storageKey) {
      await context.addInitScript((key) => {
        try { localStorage.setItem(key, 'es'); } catch (e) { /* private window */ }
      }, storageKey);
    }
    const page = await context.newPage();
    const landing = await landingCards(page, base);
    if (landing.length === 0) {
      console.log('skip ' + ROOT + ': the landing does not draw its cards as .card > .name / .picto, nothing to compare');
      return;
    }
    const cards = landing.filter(card => !/^(https?:|mailto:|#)/.test(card.href));
    const seen = new Set();
    for (const card of cards) {
      if (seen.has(card.href)) continue;
      seen.add(card.href);
      const shown = await renderedHeader(page, base, card.href);
      if (!shown) { skipped += 1; continue; }
      if (shown.hubChild) { skipped += 1; continue; }
      checked += 1;
      const problems = [];
      if (letters(shown.title) !== letters(card.name)) {
        problems.push(`title "${shown.title.trim()}" should be the card's name "${card.name}"`);
      }
      if (card.picto && logo(shown.logo) !== logo(card.picto)) {
        problems.push(`logo "${logo(shown.logo)}" should be the card's picto "${card.picto}"`);
      }
      if (problems.length) failures.push(`${card.href}: ${problems.join('; ')}`);
    }
    await context.close();
    if (failures.length) {
      failures.forEach(line => console.error('FAIL ' + line));
      console.error(`\n${checked - failures.length} of ${checked} headers are right; ${failures.length} are not`);
      process.exitCode = 1;
    } else {
      console.log(`ok   ${checked} landing cards: title and logo are the card's (${skipped} skipped: no activity header or a hub child)`);
      console.log(`\n${checked} of ${checked} passed`);
    }
  } catch (error) {
    console.error('FAIL ' + error.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();
