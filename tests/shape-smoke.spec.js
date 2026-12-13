// tests/shape-smoke.spec.js — the browser contract of an app's shape (app.config.json "shape").
//
// The shared smoke follows only the links of the home, so it checks the pages a catalogue app lists
// there. A deck-driven app (memofun) lists courses on the home, and its decks sit three levels down
// (course, subject, topic, deck). This contract walks those levels the way a person does and checks
// the header of a deck on every topic: the header rule is the one in header-problems.js.
//
// The contract is per shape. Only "deck-driven" has one for now; the other shapes are checked by the
// shared smoke and by scripts/checks/check-shape.js.
//
// Canonical source: apptonomia/scripts/suite/shape-smoke.spec.js. Copied byte for byte to
// <app>/tests/shape-smoke.spec.js by apptonomia/scripts/suite/sync-suite-test-kit.js. Never edit a copy by hand.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('./playwright.js');
const { headerProblems } = require('./header-problems.js');

/* The app's shape, read from its own config. A portal with no app.config.json has none. */
function shapeOfApp() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.config.json'), 'utf8')).shape;
  } catch (error) {
    return undefined;
  }
}

const SHAPE = shapeOfApp();
/* Home (0), course (1), subject (2), topic (3), deck (4). */
const MAX_DEPTH = 4;

/* The same-origin links inside the main column of the page, without the fragment, once each. */
async function linksOf(page, origin) {
  const hrefs = await page.locator('main a[href]').evaluateAll((as) => as.map((a) => a.href));
  return [...new Set(hrefs.map((href) => href.split('#')[0]))].filter((href) => href.startsWith(origin + '/'));
}

/* Visits one page. An activity (a deck) is checked and reported as 'activity'; any other page is
   walked further, one level down, until MAX_DEPTH. On a page whose links lead to activities, only the
   first activity is checked: one deck per topic is enough to test the header rule of that topic. */
async function walk(page, url, depth, origin, state) {
  if (state.visited.has(url)) return 'seen';
  state.visited.add(url);
  const response = await page.goto(url);
  if (!response || !response.ok()) return 'failed';
  const kind = await page.evaluate(() => document.body.getAttribute('data-suite-kind'));
  if (kind === 'activity') {
    state.checked += 1;
    const problems = await headerProblems(page);
    if (problems.length) state.errors.push(`${url}: ${problems.join(', ')}`);
    return 'activity';
  }
  if (depth >= MAX_DEPTH) return 'other';
  let activities = 0;
  for (const link of await linksOf(page, origin)) {
    if (activities >= 1) break;
    const outcome = await walk(page, link, depth + 1, origin, state);
    if (outcome === 'activity') activities += 1;
  }
  return 'other';
}

test.describe('deck-driven contract', () => {
  test.skip(SHAPE !== 'deck-driven', 'the deck-driven contract applies to a deck-driven app only');

  test('every topic the home leads to names its deck in the header, with the pictograms', async ({ page }) => {
    test.setTimeout(480000);
    const home = (await page.goto('./')).url().split('#')[0];
    const origin = new URL(home).origin;
    const state = { visited: new Set([home]), checked: 0, errors: [] };
    for (const link of await linksOf(page, origin)) {
      await walk(page, link, 1, origin, state);
    }
    expect(state.checked, 'the home leads to at least one deck, reached through its levels').toBeGreaterThan(0);
    expect(state.errors, `${state.errors.length} deck headers do not conform`).toEqual([]);
  });
});
