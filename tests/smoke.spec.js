// tests/smoke.spec.js — the shared smoke of every app of the suite.
//
// It checks the page structure that the shared components promise, and nothing
// that belongs to a single app. Every page declares its kind on <body>
// (data-suite-kind): the home, an info page (about/, legal/), a hub (a menu of
// activities), an activity, the 404 (error), or the celebration page (celebration/, the
// achievement screen as a page; it has neither a flow block nor a progress bar). The checks follow the kind, so each page
// is held to the expectations of its own kind: every page has the three components of the
// page (header, body, footer) and the main parts of the header and the footer; an activity also
// has the instruction and the progress bars, unless its flow is single or celebration (no
// sequence, so no bar); a hub has the instruction and no progress
// bar. The pages that every app has (home, about/, legal/, celebration/ and the 404) get one short
// proof each: their parts are shared, and page-parts.spec.js tests them in full on the template
// (doc/en/technical.md §6.2.1). The activities the home lists are all checked, and the test names the
// ones that fail. This is the standard starting point for every app.
// App-specific regression specs are added only when an app is mature enough to
// maintain them; the suite currently does that for Memofun, Sinonimia and Teclatlon.
//
// Canonical source: apptonomia/scripts/suite/smoke.spec.js. Copied byte for
// byte to <app>/tests/smoke.spec.js by
// apptonomia/scripts/suite/sync-suite-test-kit.js. Never edit a copy by hand.
'use strict';

const { test, expect } = require('./playwright.js');
const { headerProblems } = require('./header-problems.js');

/* Every page of one kind that the links of the home lead to, in the order of the links.
   `links` is a CSS selector of the links to try. Only the first 60 are tried. The kind (and the flow
   of an activity) is an attribute that the page file declares on its <body>, so the file is read and
   no page is opened: only the pages that a test checks are opened, once. */
async function pagesOfKind(page, kind, links, flow) {
  await page.goto('./');
  const home = page.url().split('#')[0];
  const origin = new URL(home).origin;
  const hrefs = await page.locator(links).evaluateAll((as) => as.map((a) => a.href));
  const candidates = [...new Set(hrefs.map((href) => href.split('#')[0]))]
    .filter((href) => href.startsWith(origin + '/') && href !== home)
    .slice(0, 60);
  const found = [];
  for (const href of candidates) {
    const response = await page.request.get(href);
    if (!response.ok()) continue;
    const [body = ''] = (await response.text()).replace(/<!--[\s\S]*?-->/g, '').match(/<body\b[^>]*>/i) || [];
    const declares = (name, value) => body.includes(`${name}="${value}"`);
    if (declares('data-suite-kind', kind) && (!flow || declares('data-suite-flow', flow))) found.push(href);
  }
  return found;
}

/* What a page lacks of the parts that every page has (empty when it conforms): the header, the body
   and the footer, visible and in that order; the brand and the name of the app; the gear; and the
   links to about/ and legal/, with the contact when the footer declares one. This is the proof that
   the shared parts work in this app. Their full test is page-parts.spec.js, on the template. */
async function partProblems(page, kind) {
  await page.waitForLoadState('load');
  return page.evaluate((expected) => {
    const missing = [];
    const shown = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    const need = (el, name) => { if (!shown(el)) missing.push(name); return el; };
    const found = document.body.getAttribute('data-suite-kind');
    if (found !== expected) missing.push(`the kind ${expected} (it is ${found})`);
    const header = need(document.querySelector('.suite-chrome-header'), 'header');
    const body = need(document.querySelector('main.suite-main'), 'main.suite-main');
    const footer = need(document.querySelector('.suite-chrome-footer'), 'footer');
    if (!header || !body || !footer) return missing;
    const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (!follows(header, body) || !follows(body, footer)) missing.push('the order header, body, footer');
    const picture = need(header.querySelector('.suite-chrome-brand img.suite-chrome-logo, .suite-chrome-brand .suite-chrome-mark'), 'brand');
    if (picture && picture.tagName === 'IMG' && !(picture.complete && picture.naturalWidth)) missing.push('the image of the logo');
    const name = need(header.querySelector('.suite-chrome-appname'), 'name of the app');
    if (name && !name.textContent.trim()) missing.push('text in the name of the app');
    need(header.querySelector('.suite-chrome-controls .locale-settings-trigger'), 'settings gear');
    const contact = footer.getAttribute('data-suite-contact');
    for (const link of ['a[href$="about/"]', 'a[href$="legal/"]', ...(contact ? [`a[href="mailto:${contact}"]`] : [])]) {
      need(footer.querySelector(`.suite-chrome-links ${link}`), `${link} in the footer`);
    }
    return missing;
  }, kind);
}

/* 4. The activity components, read from the DOM of the page: the three components of
   the page (header, body as <main class="suite-main">, footer), the instruction
   (.instruction) and the progress bar. The shared chrome moves the bar and the page's
   instruction out of the body, between the header and the body, so the bar of the page
   must be placed there, and there must be at least one. Presence is checked, not visibility:
   a screen that is not shown hides its bar with it. A page has ONE bar, and it is the
   suite's bar, #progressBar: two bars in a page show two bars under the header, one on
   top of the other. Returns the list of what is missing (empty when the page
   conforms). */
async function activityProblems(page) {
  await page.waitForLoadState('load');
  return page.evaluate(() => {
    const missing = [];
    if (!document.querySelector('.suite-chrome-header')) missing.push('header');
    if (!document.querySelector('.suite-chrome-footer')) missing.push('footer');
    if (!document.querySelector('main.suite-main')) missing.push('main.suite-main');
    const instructions = [...document.querySelectorAll('.suite-chrome-instructions .suite-chrome-instruction, main.suite-main .suite-chrome-instruction')];
    if (!instructions.some((el) => el.textContent.trim())) missing.push('instruction');
    if (document.querySelector('main > .suite-chrome-instruction, main [data-suite-instruction]')) missing.push('instruction inside the body');
    const all = document.querySelectorAll('[data-suite-progress]');
    const placed = [...document.querySelectorAll('.suite-chrome-progress > .progress-bar[data-suite-progress]')]
      .filter((bar) => !bar.closest('main'));
    // A single-screen activity (data-suite-flow="single") is one task on one screen, and a
    // celebration activity (data-suite-flow="celebration") is the achievement screen: neither
    // is a sequence for a bar to count, so they need no bar, and any bar they have must still be placed.
    const flow = document.body.getAttribute('data-suite-flow');
    const noBar = flow === 'single' || flow === 'celebration';
    if (all.length > 1) missing.push(`${all.length} progress bars (a page has one)`);
    if (placed.length === 0) { if (!noBar) missing.push('progress bar'); }
    else if (placed.length !== all.length) missing.push('progress bar not between the header and the body');
    else if (placed[0].id !== 'progressBar') missing.push(`the progress bar is #${placed[0].id || '(no id)'}, not #progressBar`);
    // The row of buttons shares the side edges of the body: a page or an app that changes the width
    // or the gutters of one and not of the other shows it here.
    const inner = (el) => {
      if (!el || el.getBoundingClientRect().width === 0) return null;
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return [box.left + parseFloat(style.paddingLeft), box.right - parseFloat(style.paddingRight)];
    };
    const body = inner(document.querySelector('main.suite-main'));
    const flowRow = inner(document.querySelector('.suite-chrome-actions'));
    if (body && flowRow && body.some((edge, i) => Math.abs(edge - flowRow[i]) > 1)) missing.push('flow block not aligned with the body');
    return missing;
  });
}

/* 5. The hub components: the three components of the page (header, body, footer), and the
   instruction (.instruction) before the body, the prompt that tells the reader what to choose.
   A hub is a menu of activities, not a sequence, so it has no progress bar at all. Returns
   the list of what is missing (empty when the page conforms). */
async function hubProblems(page) {
  await page.waitForLoadState('load');
  return page.evaluate(() => {
    const missing = [];
    if (!document.querySelector('.suite-chrome-header')) missing.push('header');
    if (!document.querySelector('.suite-chrome-footer')) missing.push('footer');
    if (!document.querySelector('main.suite-main')) missing.push('main.suite-main');
    const instructions = [...document.querySelectorAll('.suite-chrome-instructions .suite-chrome-instruction, main.suite-main .suite-chrome-instruction')];
    if (!instructions.some((el) => el.textContent.trim())) missing.push('instruction');
    if (document.querySelector('main > .suite-chrome-instruction, main [data-suite-instruction]')) missing.push('instruction inside the body');
    if (document.querySelector('[data-suite-progress]')) missing.push('progress bar (a hub has none)');
    return missing;
  });
}

/* 6. The header of what is on screen: defined in header-problems.js (the shared rule). */

/* 7. No text of a page is a raw key. The i18n engine shows the key itself when no dictionary has
   it, and says so once per page in the console: that message is what is read here. The first visit
   asks for English with ?lang=en, and the engine keeps it for the next pages. */

test('every page the home leads to names its activity in the header, with icons, and shows no raw key', async ({ page }) => {
  test.setTimeout(240000);
  const errors = [];
  const rawKeys = new Set();
  page.on('console', (msg) => {
    if (msg.text().startsWith('[i18n] missing key')) rawKeys.add(`${page.url()}: ${msg.text()}`);
  });
  const home = (await page.goto('./?lang=en')).url().split(/[?#]/)[0];
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const hrefs = await page.locator('main a[href], .suite-chrome-footer a[href]').evaluateAll((as) => as.map((a) => a.href));
  const origin = new URL(home).origin;
  const urls = [...new Set([home, ...hrefs.map((href) => href.split('#')[0])])].filter((href) => href.startsWith(origin + '/'));
  /* The modes of a page that stays on its own URL: the buttons of its menu. */
  const modes = 'main button.btn-activity, main button.mode-card';
  for (const url of urls) {
    const response = await page.goto(url);
    if (!response || !response.ok()) continue;
    const first = await headerProblems(page);
    if (first.length) errors.push(`${url}: ${first.join(', ')}`);
    const count = await page.locator(modes).count();
    for (let i = 0; i < count; i += 1) {
      await page.goto(url);
      const button = page.locator(modes).nth(i);
      if (!(await button.isVisible())) continue;
      await button.click();
      const problems = await headerProblems(page);
      if (problems.length) errors.push(`${url} (mode ${i + 1}): ${problems.join(', ')}`);
    }
  }
  expect(errors, `${errors.length} headers do not conform`).toEqual([]);
  expect([...rawKeys], 'texts that no dictionary has').toEqual([]);
});

/* The pages that every app has. The 404 is reached the way a reader reaches it: a path that does
   not exist, which the server answers with the 404 page and the 404 status. The 404 and the
   celebration page have no dictionary, so they are the ones whose own text is read here. */
const COMMON_PAGES = [
  { url: './', kind: 'home', status: 200 },
  { url: './about/', kind: 'info', status: 200 },
  { url: './legal/', kind: 'info', status: 200 },
  { url: './celebration/?lang=en', kind: 'celebration', status: 200, text: 'main #app-celebration .message', reads: 'Round complete!' },
  { url: '/esta-pagina-no-existe/?lang=en', kind: 'error', status: 404, text: 'main h1', reads: 'Page not found' },
];

for (const { url, kind, status, text, reads } of COMMON_PAGES) {
  test(`${url} has the parts of a page of its kind (${kind}), with no errors`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.request().isNavigationRequest()) errors.push(`${r.status()} ${r.url()}`); });
    const response = await page.goto(url);
    expect(response.status()).toBe(status);
    expect(await partProblems(page, kind), 'missing parts').toEqual([]);
    if (text) await expect(page.locator(text)).toHaveText(reads, { useInnerText: true });
    /* The skip link may be written by the page itself: it must be one, lead to the page and be seen on focus. */
    const link = page.locator('.skip-link, .suite-chrome-skip');
    await expect(link).toHaveCount(1);
    expect(await link.evaluate((a) => Boolean(document.getElementById(a.hash.slice(1)))), 'the skip link leads to the page').toBe(true);
    await link.focus();
    await expect(link).toBeInViewport();
    /* The browser reports the 404 of the page itself as an error: that one is expected. */
    expect(errors.filter((line) => status !== 404 || !/Failed to load resource.*404/.test(line))).toEqual([]);
  });
}

/* 3b. The shell of the home, read from the rendered page: the portal link sits in the byline
   of the header (when the header declares a byline), the details row (the greeting) is visible
   when the home has one, and the stars counter, when the home has one, sits in the controls
   row beside the gear, not in the body. */
test('the home shows the portal link in the byline, the details row and the stars in the controls row', async ({ page }) => {
  await page.goto('./');
  const header = page.locator('.suite-chrome-header');
  const portal = await header.getAttribute('data-suite-portal');
  if ((await header.getAttribute('data-suite-byline')) !== null) {
    await expect(header.locator(`.suite-chrome-byline a[href="${portal || 'https://apptonomia.uk/'}"]`)).toHaveCount(1);
  }
  if ((await page.locator('[data-suite-details]').count()) > 0) {
    await expect(page.locator('.suite-chrome-tagline')).toBeVisible();
  }
  if ((await page.locator('[data-suite-stars]').count()) > 0) {
    await expect(page.locator('.suite-chrome-controls [data-suite-stars]')).toHaveCount(1);
  }
});

test('every activity the home lists has the instruction and the progress bar components', async ({ page }) => {
  const urls = await pagesOfKind(page, 'activity', 'main a[href]');
  test.skip(urls.length === 0, 'the home lists no activity page');
  const failing = [];
  for (const url of urls) {
    await page.goto(url);
    const missing = await activityProblems(page);
    if (missing.length) failing.push(`${url}: ${missing.join(', ')}`);
  }
  expect(failing, `${failing.length} of ${urls.length} activities lack a component`).toEqual([]);
});

/* A celebration activity (data-suite-flow="celebration") is an activity whose page is the
   achievement screen: each one the home lists must show it, with neither a flow block nor a progress
   bar (no row above the footer, none under the header). Apps with none skip this test. */
test('every celebration activity the home lists shows the achievement screen', async ({ page }) => {
  const celebrations = await pagesOfKind(page, 'activity', 'main a[href]', 'celebration');
  test.skip(celebrations.length === 0, 'the home lists no celebration activity');
  const failing = [];
  for (const url of celebrations) {
    await page.goto(url);
    if ((await page.locator('main.suite-main #app-celebration').count()) === 0) failing.push(url);
    if ((await page.locator('[data-suite-flow-block], .suite-chrome-actions, .suite-chrome-progress').count()) > 0) failing.push(`${url} (flow block or progress bar)`);
  }
  expect(failing, `${failing.length} celebration activities do not show the achievement screen alone`).toEqual([]);
});

test('every hub the home lists has the instruction and no progress bar', async ({ page }) => {
  const urls = await pagesOfKind(page, 'hub', 'main a[href]');
  test.skip(urls.length === 0, 'the home lists no hub page');
  const failing = [];
  for (const url of urls) {
    await page.goto(url);
    const missing = await hubProblems(page);
    if (missing.length) failing.push(`${url}: ${missing.join(', ')}`);
  }
  expect(failing, `${failing.length} of ${urls.length} hubs do not conform`).toEqual([]);
});

test('no horizontal scroll at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

/* 10. The menu and the flow block. Every page that is not the home has ONE flow block, the row
   above the footer: its first button is "← Menú", and the screen's own buttons (data-suite-flow-button)
   are moved into it. The header draws no menu button. The order is main, flow block, footer. */
test('a page that is not the home draws its menu in the flow block above the footer, not in the header', async ({ page }) => {
  const urls = [
    ...(await pagesOfKind(page, 'info', '.suite-chrome-footer a[href]')),
    ...(await pagesOfKind(page, 'activity', 'main a[href]')),
  ].slice(0, 12);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    await page.goto(url);
    const flow = page.locator('[data-suite-flow-block]');
    await expect(flow).toHaveCount(1);
    await expect(flow.locator(':scope > .suite-chrome-menu')).toHaveCount(1);
    await expect(page.locator('.suite-chrome-header .suite-chrome-menu')).toHaveCount(0);
    await expect(page.locator('main [data-suite-flow-button]')).toHaveCount(0);
    const order = await page.evaluate(() => {
      const body = document.querySelector('main');
      const flowNode = document.querySelector('[data-suite-flow-block]');
      const footer = document.querySelector('.suite-chrome-footer');
      const follows = (a, b) => Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
      return { flowAfterBody: follows(body, flowNode), footerAfterFlow: follows(flowNode, footer) };
    });
    expect(order, url).toEqual({ flowAfterBody: true, footerAfterFlow: true });
    /* The menu is the app's own .btn: its fill is the app's brand colour (--accent), as drawn by the
       page's stylesheets. A probe with background var(--accent) gives the colour the page resolves. */
    const fill = await page.evaluate(() => {
      const menu = document.querySelector('[data-suite-flow-block] .btn');
      const probe = document.createElement('span');
      probe.style.background = 'var(--accent)';
      document.body.appendChild(probe);
      const brand = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { menu: menu ? getComputedStyle(menu).backgroundColor : null, brand };
    });
    expect(fill.menu, url).toBe(fill.brand);
    /* The size of the row's buttons: every one is as wide as the row's content box, and as high as the
       screen's sample (its first marked element, else its last visible control), when there is one. */
    const size = await page.evaluate(() => {
      const visible = (el) => el.getBoundingClientRect().width > 0;
      const row = document.querySelector('[data-suite-flow-block]');
      const cs = getComputedStyle(row);
      const content = row.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const main = document.querySelector('main');
      const marked = [...main.querySelectorAll('[data-suite-sample]')].find(visible);
      const controls = [...main.querySelectorAll('.btn, button, .key')].filter((el) => !row.contains(el) && visible(el));
      const sample = marked || controls[controls.length - 1] || null;
      const buttons = [...row.querySelectorAll(':scope > .btn')].filter((b) => visible(b) && !b.classList.contains('suite-chrome-actions-away'));
      return {
        content: Math.round(content),
        widths: buttons.map((b) => Math.round(b.getBoundingClientRect().width)),
        heights: buttons.map((b) => Math.round(b.getBoundingClientRect().height)),
        sample: sample ? Math.round(sample.getBoundingClientRect().height) : null,
      };
    });
    expect(size.widths.length, url).toBeGreaterThan(0);
    for (const width of size.widths) expect(Math.abs(width - size.content), url).toBeLessThanOrEqual(1);
    if (size.sample !== null) {
      for (const height of size.heights) expect(Math.abs(height - size.sample), url).toBeLessThanOrEqual(1);
    }
  }
});
