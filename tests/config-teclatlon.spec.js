// tests/config-teclatlon.spec.js — Teclatlon's own configuration, on top of the shared one.
//
// tests/config.spec.js (the suite's common smoke) checks the picker, the gear and the
// leftovers. Teclatlon keeps more configuration in the drawer: its own rows
// (#settingsExtra, moved into the drawer by the component), no shared size/theme/contrast
// rows (standardRows: false), the rest reminder stepper and the personal reset. Those are
// checked here. Mirrors the extra checks of scripts/checks/check-config.js.
'use strict';

const { test, expect } = require('./playwright.js');

async function openDrawer(page) {
  await page.locator('.locale-settings-trigger').click();
  const drawer = page.locator('#accessibility-settings');
  await expect(drawer).toHaveClass(/is-open/);
  return drawer;
}

test.describe('Teclatlon configuration', () => {
  test('the app\'s own rows are inside the drawer', async ({ page }) => {
    await page.goto('./');
    const drawer = await openDrawer(page);
    for (const id of ['btnKeySound', 'btnErrorSound', 'btnHandContrast', 'btnShowTimer', 'btnClearAll', 'restMinutesInput']) {
      await expect(drawer.locator(`#${id}`), `#${id} is not in the drawer`).toHaveCount(1);
    }
  });

  test('the shared size, theme and contrast rows are not in the drawer (standardRows: false)', async ({ page }) => {
    await page.goto('./');
    const drawer = await openDrawer(page);
    await expect(drawer.locator('[data-settings-contrast]')).toHaveCount(0);
    await expect(drawer.locator('[data-settings-size]')).toHaveCount(0);
    await expect(drawer.locator('[data-settings-theme]')).toHaveCount(0);
  });

  test('the rest reminder stepper moves the minutes up and down', async ({ page }) => {
    await page.goto('./');
    await openDrawer(page);
    const input = page.locator('#restMinutesInput');
    const before = Number(await input.inputValue());
    await page.locator('#restMinutesUp').click();
    await expect(input).toHaveValue(String(before + 1));
    await page.locator('#restMinutesDown').click();
    await expect(input).toHaveValue(String(before));
  });

  test('the personal reset clears the name and the visual options, and keeps the stars and the completed lessons', async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        stars: 7, completed: { 'letra-a': true }, name: 'Ana', options: { theme: 'dark' },
      }));
    });
    await page.reload();
    const drawer = await openDrawer(page);
    await drawer.locator('[data-settings-person]').click();
    await drawer.locator('[data-settings-person-yes]').click();
    await page.waitForLoadState('load');

    /* The app normalises its state on boot, so the reset shows as defaults, not as absent keys. */
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('teclatlon:keyboard')));
    expect(saved.name).toBe('');
    expect(saved.options.theme).toBe('light');
    expect(saved.stars).toBe(7);
    expect(saved.completed).toEqual({ 'letra-a': true });
  });
});
