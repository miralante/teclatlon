// tests/config.spec.js — the shared configuration smoke of every app of the suite.
//
// It drives the configuration that the shared components read at run time: the
// locale-picker config (window.LocalePickerConfig), the one language control, the
// gear drawer and the leftovers that must be gone. It checks the behaviour, where
// scripts/checks/check-config.js checks the files. An app adds its own
// configuration tests in another file (tests/config-<app>.spec.js); this one is the
// same in every app and in the template.
//
// Canonical source: apptonomia/scripts/suite/config.spec.js. Copied byte for byte
// to <app>/tests/config.spec.js by apptonomia/scripts/suite/sync-suite-test-kit.js.
// Never edit a copy by hand.
'use strict';

const { test, expect } = require('./playwright.js');

/* Fails the test on any console error or uncaught exception of the page. */
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  return errors;
}

/* Tells when the page has no request in flight and none started or ended in the last half
   second. The test counts the requests itself because Playwright's 'networkidle' sometimes
   never arrives, although every request has ended, and the test then waited until its timeout.
   Call it before page.goto. */
function watchNetwork(page) {
  const open = new Set();
  let last = Date.now();
  const ended = (request) => { open.delete(request); last = Date.now(); };
  page.on('request', (request) => { open.add(request); last = Date.now(); });
  page.on('requestfinished', ended);
  page.on('requestfailed', ended);
  return () => (Date.now() - last < 500 ? ['settling'] : [...open].map((request) => request.url()));
}

/* The shared configuration as the page sees it. */
async function pickerConfig(page) {
  return page.evaluate(() => {
    const cfg = window.LocalePickerConfig;
    return cfg ? {
      storageKey: cfg.storageKey,
      storagePrefix: cfg.storagePrefix,
      defaultLocale: cfg.defaultLocale,
      languageInDrawer: cfg.languageInDrawer,
    } : null;
  });
}

/* Opens the gear drawer. Returns the drawer locator. */
async function openDrawer(page) {
  await page.locator('.locale-settings-trigger').click();
  const drawer = page.locator('#accessibility-settings');
  await expect(drawer).toHaveClass(/is-open/);
  return drawer;
}

/* The language control: opened from the header, or from the drawer when the app
   keeps the language there (languageInDrawer). Returns the picker button. */
async function openLanguagePanel(page, cfg) {
  const button = page.locator('.locale-picker-btn');
  if (!(await button.isVisible())) await openDrawer(page);
  await button.click();
  await expect(page.locator('.locale-picker-panel.is-open')).toBeVisible();
  return button;
}

test.describe('shared configuration', () => {
  test('the picker config is loaded, and its storage key lives under its prefix', async ({ page }) => {
    await page.goto('./');
    const cfg = await pickerConfig(page);
    expect(cfg, 'window.LocalePickerConfig is not set').not.toBeNull();
    expect(typeof cfg.storageKey).toBe('string');
    expect(cfg.storageKey.startsWith(cfg.storagePrefix)).toBe(true);
    expect(typeof cfg.defaultLocale).toBe('string');
  });

  test('there is exactly one language control on the page', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('.locale-picker-btn')).toHaveCount(1);
  });

  test('the language control lists the configured default locale', async ({ page }) => {
    await page.goto('./');
    const cfg = await pickerConfig(page);
    await openLanguagePanel(page, cfg);
    const options = await page.locator('.locale-picker-panel li[data-locale]').evaluateAll((items) =>
      items.map((li) => li.getAttribute('data-locale')));
    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(options).toContain(cfg.defaultLocale);
  });

  test('choosing a language stores it under the storage key and survives a reload', async ({ page }) => {
    await page.goto('./');
    const cfg = await pickerConfig(page);
    await openLanguagePanel(page, cfg);
    const current = await page.evaluate(() => document.documentElement.lang);
    const target = await page.locator('.locale-picker-panel li[data-locale]').evaluateAll(
      (items, current) => {
        const other = items.map((li) => li.getAttribute('data-locale')).find((loc) => loc !== current);
        return other || null;
      }, current);
    test.skip(!target, 'the app offers only one language');

    await page.locator(`.locale-picker-panel li[data-locale="${target}"]`).click();
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), cfg.storageKey)).toBe(target);

    await page.reload();
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe(target);
  });

  test('the gear opens the settings drawer and its close button shuts it', async ({ page }) => {
    await page.goto('./');
    const drawer = await openDrawer(page);
    await drawer.locator('[data-settings-close]').click();
    await expect(drawer).not.toHaveClass(/is-open/);
  });

  test('the drawer has no leftover "more settings" entry', async ({ page }) => {
    await page.goto('./');
    await openDrawer(page);
    for (const leftover of ['[data-settings-more]', '[data-settings-href]', '.locale-picker-drawer']) {
      await expect(page.locator(leftover), `${leftover} survived the drawer change`).toHaveCount(0);
    }
  });

  test('the home page loads without console errors', async ({ page }) => {
    const errors = watchErrors(page);
    const pendingRequests = watchNetwork(page);
    await page.goto('./');
    await expect.poll(pendingRequests, { message: 'the home page still has requests in flight', timeout: 30000 }).toEqual([]);
    expect(errors).toEqual([]);
  });
});
