// tests/config.spec.js — the proof that the shared settings drawer works in this app.
//
// The drawer and the language picker are the same files in every app. Their full test runs once,
// in apptonomia (scripts/checks/check-template.js --ui). What can differ from one app to another is
// checked here: its configuration (assets/js/locale-picker-config.js), the way its pages change
// language, and whether its styles follow the theme and the text size. An app adds its own
// configuration tests in another file (tests/config-<app>.spec.js).
//
// Canonical source: apptonomia/scripts/suite/config.spec.js. Copied byte for byte
// to <app>/tests/config.spec.js by apptonomia/scripts/suite/sync-suite-test-kit.js.
// Never edit a copy by hand.
'use strict';

const { test, expect } = require('./playwright.js');

/* What fails on the page: an uncaught exception, a console error, a request without an answer or
   with an error. A HEAD probe for a dictionary that the browser cancels is not one of them. */
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

/* Opens the gear drawer and gives it back. */
async function openDrawer(page) {
  const drawer = page.locator('#accessibility-settings');
  await page.locator('.locale-settings-trigger').click();
  await expect(drawer).toHaveClass(/is-open/);
  return drawer;
}

/* The language of the page, and the texts still in another one. A key with a {placeholder} is filled
   by the page, so its text is not compared. */
function languageState() {
  const i18n = window.App && window.App.i18n;
  const stale = (i18n ? [...document.querySelectorAll('[data-i18n]')] : []).filter((el) => {
    const value = i18n.has(el.dataset.i18n) ? i18n.t(el.dataset.i18n) : '';
    return value && !/\{\w+\}/.test(value) && el.textContent.trim() !== value.trim();
  });
  return { lang: document.documentElement.lang, stale: stale.slice(0, 5).map((el) => el.dataset.i18n) };
}

/* A page opened from a link with ?lang= (a shared link) must still follow the reader's next choice.
   Some pages repaint in place and others reload, so the home and the info pages are all tried. */
test('the language chosen in the drawer changes the page, and is kept', async ({ page }) => {
  const errors = watchErrors(page);
  for (const path of ['./', './about/', './legal/']) {
    await page.goto(`${path}?lang=es`);
    await expect(page.locator('html'), path).toHaveAttribute('lang', 'es');
    const drawer = await openDrawer(page);
    await drawer.locator('.locale-picker-btn').click();
    await drawer.locator('.locale-picker-panel li[data-locale="en"]').click();
    await expect.poll(() => page.evaluate(languageState).catch(() => null), { message: path }).toEqual({ lang: 'en', stale: [] });
    expect(new URL(page.url()).searchParams.get('lang'), path).toBe('en');
  }
  /* Kept under the app's own key, and used by a page opened without ?lang=. */
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const kept = await page.evaluate(() => {
    const { storageKey, storagePrefix } = window.LocalePickerConfig;
    return { ownKey: storageKey.startsWith(storagePrefix), locale: localStorage.getItem(storageKey) };
  });
  expect(kept).toEqual({ ownKey: true, locale: 'en' });
  expect(errors).toEqual([]);
});

test('the theme and the text size chosen in the drawer change the page, and are kept', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  const drawer = await openDrawer(page);
  test.skip(await drawer.locator('[data-settings-theme]').count() === 0, 'the app has its own theme and size controls (standardRows: false)');

  const look = () => page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { theme: document.documentElement.getAttribute('data-theme'), color: style.color, size: parseFloat(style.fontSize) };
  });
  await drawer.locator('[data-settings-theme="light"]').click();
  await drawer.locator('[data-settings-size="normal"]').click();
  await expect.poll(async () => (await look()).theme).toBe('light');
  const before = await look();
  await drawer.locator('[data-settings-theme="dark"]').click();
  await drawer.locator('[data-settings-size="large"]').click();
  await expect.poll(async () => (await look()).theme).toBe('dark');
  await expect.poll(async () => (await look()).color, { message: 'the text keeps the colour of the light theme' }).not.toBe(before.color);
  await expect.poll(async () => (await look()).size, { message: 'the text does not grow' }).toBeGreaterThan(before.size);

  await page.reload();
  await expect.poll(async () => (await look()).theme).toBe('dark');
  await expect.poll(async () => (await look()).size).toBeGreaterThan(before.size);
  expect(errors).toEqual([]);
});

/* The language of a first visit from a browser in a language the app does not have. */
test.describe('a browser in French', () => {
  test.use({ locale: 'fr-FR' });
  test('opens the app in English', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.locale-picker-current')).toHaveText('EN');
  });
});
