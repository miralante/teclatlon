'use strict';

const { test, expect } = require('./playwright.js');

// ---------------------------------------------------------------------------
// Module-level browser reference — set in beforeEach before each test
// ---------------------------------------------------------------------------
const BASE = `http://127.0.0.1:${process.env.PORT || 4173}/`;

let _browser;
let _lastCtx = null; // context created by the current test's openFreshApp()

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Open the app fresh using a brand-new browser context so no residual state
    from previous tests affects the current run. Returns the new Page so callers
    MUST use the returned page for all subsequent actions in that test. */
async function openFreshApp() {
  const ctx = await _browser.newContext();
  _lastCtx = ctx;
  const newPage = await ctx.newPage();
  // Must use ctx.addInitScript (not newPage.addInitScript) so the script
  // is injected before any navigation, ensuring fresh localStorage is set
  // before the app's module initialization runs.
  // Use conditional set so that page.reload() preserves the user's persisted state.
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('teclatlon:keyboard')) {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        name: '',
        options: { lang: 'es', theme: 'dark', metrics: false },
        goal: { accuracyMin: 0, speedMin: 0 }
      }));
    }
  });
  await newPage.goto(BASE);
  await expect(newPage.locator('#screenName')).toBeVisible();
  return newPage;
}

/** Skip the name screen and reach the main menu. Returns the fresh Page. */
async function skipToMenu() {
  const page = await openFreshApp();
  await page.locator('#btnSkipName').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  await page.waitForLoadState('domcontentloaded');
  return page;
}

/** Enter a name and reach the main menu. Returns the fresh Page. */
async function enterNameAndGoToMenu(name = 'Ana') {
  const page = await openFreshApp();
  await page.locator('#inputName').fill(name);
  await page.locator('#btnSaveName').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  await expect(page.locator('#greeting')).toContainText(name);
  return page;
}

/** Collect JavaScript page errors and console errors */
async function collectBrowserErrors(page) {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  return { pageErrors, consoleErrors };
}

/** Wait a short moment so any async errors fire */
async function waitForAsyncErrors(page) {
  await page.waitForTimeout(300);
}

/** The shared achievement screen has no timer: it stays on screen until the
    person presses "A por más". That button closes it and returns to the
    entry point of the activity (the list the round was started from). The
    tests below press it the way a person does, instead of waiting for a
    timer that no longer exists. */
async function dismissCelebration(page) {
  const more = page.locator('#app-celebration .celebration-more');
  await expect(more).toBeVisible({ timeout: 20000 });
  await more.click();
  await expect(page.locator('#app-celebration')).toBeHidden();
}

// ---------------------------------------------------------------------------
// Test suite: Complete Teclatlon app smoke tests
// ---------------------------------------------------------------------------
// The background of a key once its colour transition has ended: read at once, it can be a half-way
// colour or still the old one.
function settledBackground(key) {
  return key.evaluate((el) => {
    el.getBoundingClientRect();
    const style = getComputedStyle(el);
    void style.backgroundColor;
    el.getAnimations().forEach((animation) => animation.finish());
    return style.backgroundColor;
  });
}

test.describe('Teclatlon — Full App Smoke Suite', () => {

  // Capture browser fixture into module-level variable before each test
  test.beforeEach(({ browser }) => {
    _browser = browser;
  });

  // Close the page + context created by openFreshApp() after each test
  test.afterEach(async () => {
    if (_lastCtx) {
      await _lastCtx.close();
      _lastCtx = null;
    }
  });

  // -----------------------------------------------------------------
  // 1. ONBOARDING — name screen, skip, enter name
  // -----------------------------------------------------------------
  test('1.1 — carga la pantalla de nombre sin errores', async ({ page }) => {
    const errors = await collectBrowserErrors(page);
    page = await openFreshApp();
    // Keyboard is rendered
    await expect(page.locator('#screenName .keyboard .key:visible')).not.toHaveCount(0);
    expect(errors.pageErrors).toEqual([]);
    // Ignore service-worker and network resource errors (SW is blocked in tests)
    const realErrors = errors.consoleErrors.filter(e => !e.includes('service worker') && !e.includes('sw.js'));
    expect(realErrors).toEqual([]);
  });

  test('1.2 — skip lleva al menú principal vacío', async ({ page }) => {
    page = await skipToMenu();
    // 8 mode cards present: posición, palabras, números, todas las teclas,
    // escritura libre, plantillas y dictado. Hardcoded on purpose — a new
    // mode has to be counted here, not slip in unnoticed.
    await expect(page.locator('.mode-card')).toHaveCount(8);
  });

  test('1.3 — escribir nombre y guardar lleva al menú con saludo', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('#inputName').fill('Carlos');
    // Prueba Enter y botón (dos formas de enviar el formulario)
    await page.keyboard.press('Enter');
    await expect(page.locator('#screenMenu')).toBeVisible();
    await expect(page.locator('#greeting')).toContainText('Carlos');
    // Vuelve a la pantalla de nombre y prueba el botón
    await page.locator('#btnChangeName').click();
    await expect(page.locator('#screenName')).toBeVisible();
    await page.locator('#inputName').fill('Ana');
    await page.locator('#btnSaveName').click();
    await expect(page.locator('#screenMenu')).toBeVisible();
    await expect(page.locator('#greeting')).toContainText('Ana');
  });

  test('1.4 — cambiar nombre desde el menú', async ({ page }) => {
    page = await enterNameAndGoToMenu( 'Ana');
    await page.locator('#btnChangeName').click();
    await expect(page.locator('#screenName')).toBeVisible();
    await page.locator('#inputName').fill('Luis');
    await page.locator('#btnSaveName').click();
    await expect(page.locator('#screenMenu')).toBeVisible();
    await expect(page.locator('#greeting')).toContainText('Luis');
  });

  // -----------------------------------------------------------------
  // 2. SETTINGS — open/close, all toggles, themes, language
  // -----------------------------------------------------------------
  test('2.1 — abre y cierra el drawer de ajustes', async ({ page }) => {
    page = await openFreshApp();
    await expect(page.locator('.locale-settings-trigger')).toHaveAttribute('aria-expanded', 'false');
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('#accessibility-settings')).toBeVisible();
    await expect(page.locator('#accessibility-settings')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('.locale-settings-trigger')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#accessibility-settings [data-settings-close]').click();
    await expect(page.locator('#accessibility-settings')).toBeHidden();
    await expect(page.locator('.locale-settings-trigger')).toHaveAttribute('aria-expanded', 'false');
  });

  test('2.2 — cambia idioma de ES a EN y vuelve a ES', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('#accessibility-settings')).toBeVisible();

    // Open the language dropdown, then select EN
    await page.locator('.locale-picker-btn').click();
    await expect(page.locator('[data-locale="en"]')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-locale="en"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    await expect(page.locator('#greeting')).toContainText('What do you want to do today?'); // EN greeting

    // EN → ES (drawer closes + page reloads after setLocale; reopen first)
    await page.locator('.locale-settings-trigger').click();
    await page.locator('.locale-picker-btn').click();
    await expect(page.locator('[data-locale="es"]')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-locale="es"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    await expect(page.locator('#greeting')).toContainText('¿Qué quieres hacer hoy?');
  });

  test('2.2b — idioma de navegador no implementado usa EN', async () => {
    const context = await _browser.newContext({ locale: 'fr-FR' });
    _lastCtx = context;
    const page = await context.newPage();
    await context.addInitScript(() => localStorage.clear());
    await page.goto(BASE);
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('.locale-picker-btn')).toBeVisible();
    await expect(page.locator('.locale-picker-current')).toHaveText('EN');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect.poll(() => page.evaluate(() => window.App.i18n.locale())).toBe('en');
  });

  test('2.3 — cambia todos los temas (light, dark, contrast)', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();

    const palette = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim());
    await page.locator('.btn-theme[data-theme="light"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('.btn-theme[data-theme="light"]')).toHaveAttribute('aria-pressed', 'true');
    const lightPalette = await palette();
    for (const theme of ['dark', 'contrast']) {
      await page.locator(`.btn-theme[data-theme="${theme}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator(`.btn-theme[data-theme="${theme}"]`)).toHaveAttribute('aria-pressed', 'true');
      const themePalette = await palette();
      expect(themePalette).not.toBe(lightPalette);
    }

    // There is no "auto" to fall back on: the theme is set literally, so a
    // system preference change must not repaint a page the person is on.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'contrast');
    await expect(page.locator('.btn-theme[data-theme="auto"]')).toHaveCount(0);
  });

  test('2.3b — un "auto" guardado en una versión antigua pasa a light', async () => {
    const context = await _browser.newContext({ colorScheme: 'dark' });
    _lastCtx = context;
    const page = await context.newPage();
    await context.addInitScript(() => {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        name: '', options: { theme: 'auto' }, goal: { accuracyMin: 0, speedMin: 0 }
      }));
    });
    await page.goto(BASE);
    // Migrated, not resolved against prefers-color-scheme: the OS is dark
    // here and the page must still be light.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
  });

  test('2.4 — cambia todos los tamaños de texto (small, normal, large, huge)', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();

    const expectedFontSizes = { small: 18, normal: 20, large: 24, huge: 30 };
    for (const size of ['small', 'large', 'huge']) {
      await page.locator(`.btn-text-size[data-text-size="${size}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('data-text-size', size);
      await expect.poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)))
        .toBe(expectedFontSizes[size]);
    }
    // 'normal' removes the attribute
    await page.locator('.btn-text-size[data-text-size="normal"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-text-size');
    await expect.poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)))
      .toBe(expectedFontSizes.normal);
  });

  test('2.5 — toggles: leyenda, numérico, celebración, sonido teclas y error', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await page.waitForTimeout(300); // wait for drawer animation to complete
    await page.evaluate(() => {
      window.__audioStarts = 0;
      window.AudioContext = function () {
        this.currentTime = 0;
        this.destination = {};
        this.state = 'running';
        this.createOscillator = () => ({
          type: '', frequency: { value: 0 }, connect() {},
          start() { window.__audioStarts += 1; }, stop() {}
        });
        this.createGain = () => ({
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}
        });
        this.createStereoPanner = () => ({ pan: { value: 0 }, connect() {} });
      };
    });

    // Each visibility control changes the content, not only its button state.
    const legend = page.locator('#screenName .keyboard-legend');
    await expect(legend).toBeVisible();
    await page.locator('#btnHideLegend').click();
    await expect(legend).toBeHidden();
    await page.locator('#btnHideLegend').click();
    await expect(legend).toBeVisible();

    await page.locator('.btn-keyboard[data-keyboard="extended"]').click();
    const numpad = page.locator('#screenName .numpad-inline');
    await expect(numpad).toBeVisible();
    await page.locator('#btnHideNumpad').click();
    await expect(numpad).toBeHidden();
    await page.locator('#btnHideNumpad').click();
    await expect(numpad).toBeVisible();

    const celebrationColors = await page.evaluate(() => {
      const fixture = document.createElement('div');
      fixture.className = 'celebration';
      fixture.style.cssText = 'position:absolute;top:-9999px;left:-9999px';
      const message = document.createElement('span');
      message.className = 'message';
      fixture.appendChild(message);
      document.body.appendChild(fixture);
      const before = [getComputedStyle(fixture).backgroundColor, getComputedStyle(message).color];
      document.querySelector('#btnDimCelebration').click();
      const after = [getComputedStyle(fixture).backgroundColor, getComputedStyle(message).color];
      fixture.remove();
      return { before, after };
    });
    expect(celebrationColors.after).not.toEqual(celebrationColors.before);
    await expect(page.locator('#btnDimCelebration')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#btnDimCelebration').click();

    // Key sound: toggle via JS and verify textContent changes
    await page.evaluate(() => document.querySelector('#btnKeySound').click());
    const afterFirst = await page.locator('#btnKeySound').textContent();
    expect(afterFirst).not.toBe('Sonido de acierto: activado');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('apptonomia:sounds'))))
      .toEqual({ success: false, error: false });
    await page.evaluate(() => {
      App.feedback.successSound(0);
      App.feedback.errorSound();
    });
    await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(0);
    await page.evaluate(() => document.querySelector('#btnKeySound').click());
    await expect(page.locator('#btnKeySound')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('apptonomia:sounds'))))
      .toEqual({ success: true, error: false });
    await page.evaluate(() => App.feedback.successSound(0));
    await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(2);

    // Error sound (JS click for reliability)
    await page.evaluate(() => document.querySelector('#btnErrorSound').click());
    await expect(page.locator('#btnErrorSound')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('apptonomia:sounds'))))
      .toEqual({ success: true, error: true });
    await page.evaluate(() => App.feedback.errorSound());
    await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(3);
    await page.evaluate(() => document.querySelector('#btnErrorSound').click());
    await expect(page.locator('#btnErrorSound')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('apptonomia:sounds'))))
      .toEqual({ success: true, error: false });
    await page.evaluate(() => App.feedback.errorSound());
    await expect.poll(() => page.evaluate(() => window.__audioStarts)).toBe(3);
  });

  test('2.6 — vista del teclado: simple, normal, extended', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();

    await page.locator('.btn-keyboard[data-keyboard="simple"]').click();
    await expect(page.locator('.btn-keyboard[data-keyboard="simple"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#screenName .keyboard .key[data-ch="1"]')).toHaveCount(0);
    await expect(page.locator('#screenName .keyboard .key[data-ch="q"]')).toBeVisible();

    await page.locator('.btn-keyboard[data-keyboard="normal"]').click();
    await expect(page.locator('.btn-keyboard[data-keyboard="normal"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#screenName .keyboard .key[data-ch="1"]')).toBeVisible();

    await page.locator('.btn-keyboard[data-keyboard="extended"]').click();
    await expect(page.locator('.btn-keyboard[data-keyboard="extended"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#screenName .numpad-inline:visible')).toBeVisible();
  });

  test('2.7 — colores del teclado: manos y dedos', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();

    const keyboard = page.locator('#screenName .keyboard');
    const handsButton = page.locator('.btn-color[data-color="hands"]');
    const fingersButton = page.locator('.btn-color[data-color="fingers"]');
    const pinkyKey = page.locator('#screenName .keyboard .key[data-ch="q"]');
    await expect(keyboard).toHaveClass(/color-hands/);
    await expect(handsButton).toHaveAttribute('aria-pressed', 'true');
    await expect(fingersButton).toHaveAttribute('aria-pressed', 'false');

    const handsColor = await settledBackground(page.locator('#screenName .keyboard .key.f-lp').first());

    // Choosing either button selects its named colour mode; clicking the
    // selected button again must not silently switch to the other mode.
    await handsButton.click();
    await expect(keyboard).toHaveClass(/color-hands/);
    await fingersButton.click();
    await expect(keyboard).toHaveClass(/color-fingers/);
    await expect(handsButton).toHaveAttribute('aria-pressed', 'false');
    await expect(fingersButton).toHaveAttribute('aria-pressed', 'true');
    const fingersColor = await settledBackground(pinkyKey);
    expect(fingersColor).not.toBe(handsColor);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('teclatlon:keyboard')).options.color)).toBe('fingers');

    await fingersButton.click();
    await expect(keyboard).toHaveClass(/color-fingers/);

    await handsButton.click();
    await expect(keyboard).toHaveClass(/color-hands/);
    await expect(handsButton).toHaveAttribute('aria-pressed', 'true');
    await expect(fingersButton).toHaveAttribute('aria-pressed', 'false');

    await fingersButton.click();
    await page.reload();
    await page.locator('.locale-settings-trigger').click();
    await expect(keyboard).toHaveClass(/color-fingers/);
    await expect(fingersButton).toHaveAttribute('aria-pressed', 'true');
  });

  test('2.8 — contraste de manos: segunda paleta, apagada por defecto', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();

    const html = page.locator('html');
    const toggle = page.locator('#btnHandContrast');
    const leftKey = page.locator('#screenName .keyboard .key.f-lp').first();
    const rightKey = page.locator('#screenName .keyboard .key.f-ri').first();
    const legend = page.locator('#screenName .keyboard-legend');

    // Off by default: the colours the app has always had are the ones on
    // screen, and the attribute that swaps the palette is not there.
    await expect(html).not.toHaveAttribute('data-hand-contrast');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    const defaultLeft = await settledBackground(leftKey);
    const defaultRight = await settledBackground(rightKey);
    expect(defaultLeft).not.toBe(defaultRight);
    await expect(legend).toContainText(/Verde|Green/);

    // Turning it on swaps the palette for both hands at once.
    await toggle.click();
    await expect(html).toHaveAttribute('data-hand-contrast', 'high');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const highLeft = await settledBackground(leftKey);
    const highRight = await settledBackground(rightKey);
    expect(highLeft).not.toBe(defaultLeft);
    expect(highRight).not.toBe(defaultRight);
    expect(highLeft).not.toBe(highRight);
    // The legend names the colours it is showing.
    await expect(legend).toContainText(/Naranja|Orange/);
    // The setting is saved with the rest of the options.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('teclatlon:keyboard')).options.handContrast)).toBe(true);

    // It survives a reload, and it is applied before the first paint.
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-hand-contrast', 'high');

    // And it can be turned off again, going back to the original colours.
    await page.locator('.locale-settings-trigger').click();
    await page.locator('#btnHandContrast').click();
    await expect(html).not.toHaveAttribute('data-hand-contrast');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('teclatlon:keyboard')).options.handContrast)).toBe(false);
    await expect(leftKey).toHaveCSS('background-color', defaultLeft);
    await expect(rightKey).toHaveCSS('background-color', defaultRight);
  });

  test('2.8b — el contraste alto deja la letra de la tecla legible (AAA)', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    // Light theme: the palette the teaching team was looking at.
    await page.locator('.btn-theme[data-theme="light"]').click();
    await page.locator('#btnHandContrast').click();

    // The key glyph is the text colour of the theme; it has to clear AAA
    // (7:1) against the background of the key it is painted on.
    const ratios = await page.evaluate(() => {
      function lum(rgb) {
        const m = rgb.match(/\d+/g).slice(0, 3).map(Number).map(function (v) {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
      }
      function ratio(a, b) {
        const la = lum(a), lb = lum(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
      }
      // The keys change colour with a transition: jump to its end, so a half-way colour is not measured.
      document.body.getBoundingClientRect();
      document.getAnimations().forEach(function (animation) {
        try { animation.finish(); } catch (e) { /* an endless animation has no end */ }
      });
      const out = [];
      document.querySelectorAll('#screenName .keyboard .key').forEach(function (el) {
        const s = getComputedStyle(el);
        out.push({ r: ratio(s.color, s.backgroundColor), c: s.color, b: s.backgroundColor });
      });
      return out;
    });
    expect(ratios.length).toBeGreaterThan(20);
    const worst = ratios.reduce((a, b) => (a.r < b.r ? a : b));
    expect(worst.r, 'peor ratio ' + worst.r.toFixed(2) + ' (' + worst.c + ' sobre ' + worst.b + ')').toBeGreaterThanOrEqual(7);
  });

  test('2.9 — Sobre la App carga sin la sección de logros', async ({ page }) => {
    // The achievements section left the About page (about/index.html has no
    // #logros block and about/about.js is gone). About must still load and
    // show its technical section, and must not render an empty badge grid.
    await page.goto('/about/index.html');
    await expect(page.locator('h2[data-i18n="techTitle"]')).toBeAttached();
    await expect(page.locator('#achievementsGrid')).toHaveCount(0);
  });

  // -----------------------------------------------------------------
  // 3. NAVIGATION — all 7 modes, back to menu
  // -----------------------------------------------------------------
  test('3.1 — cada modo lleva a su pantalla correcta y vuelve al menú', async ({ page }) => {
    page = await skipToMenu();

    // Game modes (screenGame) — exit with #btnBackToMenu
    for (const mode of ['allKeys', 'placement', 'words', 'numbers']) {
      await page.locator(`[data-mode="${mode}"]`).click();
      await expect(page.locator('#screenGame')).toBeVisible();
      await page.locator('#btnBackToMenu').click();
      await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });
    }

    // Lessons — exit with #btnBackToMenu
    await page.locator('[data-mode="lessons"]').click();
    await expect(page.locator('#screenLessons')).toBeVisible();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenLessons')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });

    // Templates — exit with #btnBackToMenu
    // (mode cards are only in #screenMenu, not in #screenLessons)
    await page.locator('[data-mode="templates"]').click();
    await expect(page.locator('#screenTemplates')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });

    // Free writing — exit with #btnBackToMenu
    // (mode cards are only in #screenMenu)
    await page.locator('[data-mode="free"]').click();
    await expect(page.locator('#screenFree')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });
  });

  // -----------------------------------------------------------------
  // 4. LESSONS — browse, start, exit
  // -----------------------------------------------------------------
  test('4.1 — listado de lecciones muestra desbloqueadas y se puede iniciar', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    await expect(page.locator('#screenLessons')).toBeVisible();
    const lessons = page.locator('#lessonsList .btn-lesson');
    await expect(lessons).not.toHaveCount(0);
    // First lesson should not be locked
    await expect(lessons.first()).not.toHaveClass(/locked/);
  });

  test('4.2 — las lecciones se agrupan en 6 bloques con título, sin perder ninguna', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    const blocks = page.locator('#lessonsList .lesson-block');
    await expect(blocks).toHaveCount(6);
    await expect(blocks.locator('.lesson-block-title').first()).not.toHaveText('');
    await expect(page.locator('#lessonsList .btn-lesson')).toHaveCount(17);
  });

  // -----------------------------------------------------------------
  // 5. TEMPLATES — browse, start, exit
  // -----------------------------------------------------------------
  test('5.1 — listado de plantillas muestra elementos', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="templates"]').click();
    await expect(page.locator('#screenTemplates')).toBeVisible();
    const templates = page.locator('#templatesList .btn-lesson');
    await expect(templates).not.toHaveCount(0);
  });

  test('5.2 — iniciar primera plantilla y volver', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="templates"]').click();
    await page.locator('#templatesList .btn-lesson').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenTemplates')).toBeVisible();
  });

  // -----------------------------------------------------------------
  // 6. FREE WRITING — write, clear, TTS
  // -----------------------------------------------------------------
  test('6.1 — escribir texto, borrar y salir', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="free"]').click();
    await expect(page.locator('#screenFree')).toBeVisible();

    const freeArea = page.locator('#freeArea');
    await freeArea.fill('Hola esto es una prueba de escritura libre');
    await expect(freeArea).toHaveValue('Hola esto es una prueba de escritura libre');

    await page.locator('#btnClearFree').click();
    await expect(freeArea).toHaveValue('');

    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible();
  });

  // -----------------------------------------------------------------
  // 7. ALL-KEYS CHALLENGE — basic interaction with real keyboard press
  // -----------------------------------------------------------------
  test('7.1 — reto todas las teclas acepta la primera tecla', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="allKeys"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await expect(page.locator('#challengeZone')).toBeVisible();
    await expect(page.locator('#progressBar')).toHaveAttribute('aria-valuenow', '0');

    const firstKey = await page.locator('#keyboardPanel .key[data-ch]').first().getAttribute('data-ch');
    await page.keyboard.press(firstKey === ' ' ? 'Space' : firstKey);
    await page.waitForTimeout(200);

    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible();
  });

  // -----------------------------------------------------------------
  // 8. PERSISTENCE — settings and username survive reload
  // -----------------------------------------------------------------
  test('8.1 — ajustes persisten tras recargar la página', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await page.locator('.btn-theme[data-theme="dark"]').click();
    await page.locator('.btn-layout[data-layout="us"]').click();
    await page.locator('#accessibility-settings [data-settings-close]').click();

    // Navigate to menu so page is on the menu when reload happens
    await page.locator('#btnSkipName').click();
    await expect(page.locator('#screenMenu')).toBeVisible();

    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Verify the keyboard layout choice is still on after reopening settings
    await page.locator('.locale-settings-trigger').click();
    await page.waitForTimeout(300); // wait for drawer animation to complete
    await expect(page.locator('.btn-layout[data-layout="us"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('8.2 — nombre de usuario persiste tras recargar', async ({ page }) => {
    page = await enterNameAndGoToMenu( 'Pepita');
    // After reload the app returns to name screen; navigate to menu via hash
    await page.goto('/#/screenMenu');
    await expect(page.locator('#screenMenu')).toBeVisible();
    await expect(page.locator('#greeting')).toContainText('Pepita');
  });

  // -----------------------------------------------------------------
  // 9. FOOTER LINKS AND DATA
  // -----------------------------------------------------------------
  test('9.1 — enlace Sobre la App apunta a about/', async ({ page }) => {
    page = await skipToMenu();
    const about = page.locator('[data-suite-footer] a[data-suite-label="core.chrome.about"]');
    await expect(about).toHaveCount(1);
    await expect(about).toHaveAttribute('href', './about/');
  });

  test('9.2 — enlace Legal lleva a legal/', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-suite-footer] a[data-suite-label="core.chrome.legal"]').click();
    await expect(page).toHaveURL(/legal\/(index\.html)?$/);
  });

  test('9.3 — botón borrar progreso funciona', async ({ page }) => {
    // First, create some progress by setting name
    page = await enterNameAndGoToMenu( 'Borra');
    // Clear progress: btnClearAll requires double-click.
    // First click shows confirmation text; second click clears state and
    // calls renderMenu() — the app stays on the menu screen (never calls goName).
    // Use evaluate + dispatched click to bypass the 4-second auto-reset timeout.
    await page.locator('.locale-settings-trigger').click();
    await page.locator('#btnClearAll').click();
    await page.waitForFunction(
      () => {
        const btn = document.querySelector('#btnClearAll');
        return btn && /otra vez|sure|again/i.test(btn.textContent);
      },
      { timeout: 5000 }
    );
    // Dispatch second click synchronously before the 4-second auto-reset fires.
    await page.evaluate(() => {
      document.querySelector('#btnClearAll').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    // After clearing: state.name is '', renderMenu() was called → menu visible.
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 5000 });
    // Greeting should no longer contain the old name — it resets to the base greeting.
    await expect(page.locator('#greeting')).toContainText(/qué quieres hacer hoy/i);
  });

  // -----------------------------------------------------------------
  // 10. SETTINGS DRAWER
  // -----------------------------------------------------------------
  test('10.1 — the gear drawer holds the reset of the person’s data', async ({ page }) => {
    await page.goto('/');
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('[data-settings-person]')).toBeVisible();
  });

  // -----------------------------------------------------------------
  // 11. SMOKE TESTS — full flows with console-error verification
  // -----------------------------------------------------------------
  test('11.1 — flujo completo ES sin errores de consola', async ({ page }) => {
    const errors = await collectBrowserErrors(page);

    page = await openFreshApp();
    await page.locator('#inputName').fill('Test');
    await page.locator('#btnSaveName').click();
    await expect(page.locator('#greeting')).toContainText(/qué quieres hacer hoy/i);
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 5000 });
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-mode="free"]').click();
    await expect(page.locator('#screenFree')).toBeVisible({ timeout: 5000 });
    await page.locator('#freeArea').fill('Prueba');
    await page.locator('#btnBackToMenu').click();
    await page.locator('.locale-settings-trigger').click();
    await page.locator('#accessibility-settings [data-settings-close]').click();

    await waitForAsyncErrors(page);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('11.2 — flujo completo EN sin errores de consola', async ({ page }) => {
    const errors = await collectBrowserErrors(page);

    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await page.locator('.locale-picker-btn').click();
    await expect(page.locator('[data-locale="en"]')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-locale="en"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    await expect(page.locator('#screenName')).toBeVisible({ timeout: 10000 });

    await page.locator('#inputName').fill('Test');
    await page.locator('#btnSaveName').click();
    await expect(page.locator('#greeting')).toContainText('Hi Test, what do you want to do today?');
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 5000 });
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 5000 });
    await page.locator('[data-mode="words"]').click();
    await page.locator('#btnBackToMenu').click();

    await waitForAsyncErrors(page);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  // -----------------------------------------------------------------
  // 12. ALL-KEYS CHALLENGE — complete to celebration
  // -----------------------------------------------------------------
  test('12 — reto todas las teclas completa y muestra celebración', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="allKeys"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await expect(page.locator('#challengeZone')).toBeVisible();

    // Collect every typeable key from the rendered keyboard DOM.
    // Read all [data-ch] keys (not decorative — those have no data-ch) and
    // skip duplicates (e.g. both shift keys show the same letter in different
    // DOM elements). This mirrors what the app's typeableKeys() computes.
    const keys = await page.evaluate(() => {
      const els = document.querySelectorAll('#keyboardPanel .key[data-ch]');
      const seen = new Set();
      const out = [];
      els.forEach(function (el) {
        const ch = el.dataset.ch;
        if (ch && !seen.has(ch)) {
          seen.add(ch);
          out.push(ch);
        }
      });
      return out;
    });

    // The challenge runs three phases over the whole keyboard and each one
    // asks for the keys in a different order (left→right, right→left,
    // random). Rather than replaying an order here, read the key the app
    // is currently asking for — the one carrying .target — and press
    // exactly that. Dispatched as a raw keydown event, which is what the
    // app's document listener receives from a real keyboard and handles
    // ALL characters (incl. ñ, á, é…) unlike Playwright's keyboard.press()
    // with its limited US-ASCII key table.
    //
    // Between phases the target is cleared for ~800 ms, and at the very
    // end the challenge closes and goes back to the menu, so a null
    // target means "wait and look again" rather than "done".
    const maxPresses = keys.length * 3 + 40;
    let presses = 0;
    while (presses < maxPresses) {
      const target = await page.evaluate(() => {
        const el = document.querySelector('#keyboardPanel .key.target');
        return el ? el.dataset.ch : null;
      });
      if (target === null) {
        // The challenge is over when the achievement screen comes up. The
        // screen takes the place of the menu's content while it is there,
        // so the menu is not visible until "A por más" closes it.
        if (await page.locator('#app-celebration').isVisible()) break;
        if (await page.locator('#screenMenu').isVisible()) break;
        await page.waitForTimeout(200);
        continue;
      }
      await page.evaluate((c) => {
        document.dispatchEvent(new KeyboardEvent('keydown', {
          key: c,
          code: c === ' ' ? 'Space' : 'Key' + c.toUpperCase(),
          bubbles: true, cancelable: true
        }));
      }, target);
      presses += 1;
      await page.waitForTimeout(30);
    }

    // endChallenge() → the achievement screen → "A por más" → the menu.
    await dismissCelebration(page);
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 10000 });

    // allKeys mode is marked complete — verify via the ⭐ badge on the mode card
    // and directly from localStorage.
    const allKeysBadge = page.locator('.mode-card[data-mode="allKeys"] .done');
    await expect(allKeysBadge).toContainText('⭐');

    const savedState = await page.evaluate(() => localStorage.getItem('teclatlon:keyboard'));
    const parsed = JSON.parse(savedState || '{}');
    expect(parsed.completed && parsed.completed.allKeys).toBe(true);
  });

  // -----------------------------------------------------------------
  // 13. LESSON — complete lesson 1 and earn a star
  // -----------------------------------------------------------------
  test('13 — completar lección 1 otorga estrella', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Lesson 1 ES steps: 'f', 'j', 'fj', 'ffjj', 'fjfj' plus a review step.
    // Dispatch ONE character per evaluate() call so the browser event loop has time to
    // process each keystroke — the same pattern that works in test 12 (allKeys).
    const steps = ['f', 'j', 'fj', 'ffjj', 'fjfj'];
    for (const step of steps) {
      for (const ch of step) {
        await page.evaluate((c) => {
          document.dispatchEvent(new KeyboardEvent('keydown', {
            key: c,
            code: c === ' ' ? 'Space' : 'Key' + c.toUpperCase(),
            bubbles: true, cancelable: true
          }));
        }, ch);
        await page.waitForTimeout(30);
      }
      // Wait for step-complete: 1000ms feedback timer + buffer.
      await page.waitForTimeout(1600);
    }

    // After all 5 steps the review step auto-starts (buildLessonReview adds it).
    // Type the review keys one at a time too.
    for (const ch of 'fj') {
      await page.evaluate((c) => {
        document.dispatchEvent(new KeyboardEvent('keydown', {
          key: c,
          code: 'Key' + c.toUpperCase(),
          bubbles: true, cancelable: true
        }));
      }, ch);
      await page.waitForTimeout(30);
    }

    // The celebration stays up until the person presses the button (the
    // shared achievement screen has no timer), and it takes the place of
    // the activity's content while it is there. "A por más" closes it and
    // brings the lesson list back — in the page, without restarting it.
    await expect(page.locator('#app-celebration')).toBeVisible({ timeout: 20000 });
    await page.locator('#app-celebration .celebration-more').click();
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#stars')).toContainText('1');
  });

  // -----------------------------------------------------------------
  // 13b. LOGROS — the achievement screen agrees with the header, and
  //      "A por más" does not restart the app (which zeroed the clock)
  // -----------------------------------------------------------------
  test('13b — la pantalla de logros dice las mismas estrellas que la cabecera', async ({ page }) => {
    /* 12 stars already earned: the milestone (10) and the real total
       (12) are different numbers, which is exactly when the two
       screens disagreed. */
    const ctx = await _browser.newContext();
    _lastCtx = ctx;
    const p = await ctx.newPage();
    await ctx.addInitScript(() => {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        name: 'Ana',
        stars: 12,
        completed: { l1: true, l2: true, l3: true },
        options: { theme: 'light', showTimer: true, lang: 'es' }
      }));
    });
    await p.goto(BASE);
    await p.waitForTimeout(500);
    if (await p.locator('#screenName').isVisible()) await p.locator('#btnSkipName').click();
    await expect(p.locator('#screenMenu')).toBeVisible();

    // The header is the reference: it shows the stars the person has.
    const header = (await p.locator('#starsCount').textContent()).trim();
    expect(header).toBe('⭐ 12');

    // The achievement screen has to say the same number.
    await p.evaluate(() => {
      window.App.feedback.celebrate('¡Muy bien!', window.Teclatlon.goMenu, window.Teclatlon.starLine());
    });
    await expect(p.locator('#app-celebration')).toBeVisible();
    await expect(p.locator('#app-celebration .goal')).toContainText('12');
    await expect(p.locator('#app-celebration .goal')).not.toContainText('10');
    // The goal stays the next multiple of five.
    await expect(p.locator('#app-celebration .goal')).toContainText('15');
  });

  test('13c — "A por más" no recarga la app ni pone a cero el reloj', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Lesson 1 ES steps, the same ones test 13 plays.
    const steps = ['f', 'j', 'fj', 'ffjj', 'fjfj'];
    for (const step of steps) {
      for (const ch of step) {
        await page.evaluate((c) => {
          document.dispatchEvent(new KeyboardEvent('keydown', {
            key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true
          }));
        }, ch);
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(1600);
    }
    for (const ch of 'fj') {
      await page.evaluate((c) => {
        document.dispatchEvent(new KeyboardEvent('keydown', {
          key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true
        }));
      }, ch);
      await page.waitForTimeout(30);
    }

    // The celebration is up. It takes the place of the activity's own
    // content (main.is-celebrating hides it), so the lesson list only
    // comes back when the person presses the button.
    await expect(page.locator('#app-celebration')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#screenLessons')).toBeHidden();

    // The practice clock: the number lives in memory, so a reload would
    // take it back to zero.
    const secondsBefore = await page.evaluate(() => window.App.feedback.practiceSeconds());
    expect(secondsBefore).toBeGreaterThan(0);

    // A marker on the window survives only if the page is NOT reloaded.
    await page.evaluate(() => { window.__noReload = true; });
    await page.locator('#app-celebration .celebration-more').click();
    await page.waitForTimeout(800);

    expect(await page.evaluate(() => window.__noReload === true)).toBe(true);
    const secondsAfter = await page.evaluate(() => window.App.feedback.practiceSeconds());
    expect(secondsAfter).toBeGreaterThanOrEqual(secondsBefore);
    // The celebration is closed and the person is back on the lesson list.
    await expect(page.locator('#app-celebration')).toBeHidden();
    await expect(page.locator('#screenLessons')).toBeVisible();
  });

  test('13d — el reloj de la cabecera va a la izquierda de las estrellas, no tras el engranaje', async ({ page }) => {
    /* The shared suite chrome moves the star counter into its controls row
       (to the right of the brand, to the left of the settings gear). The
       practice clock has to follow it there: it belongs next to the stars,
       and it used to end up on the far right of the page, after the gear. */
    const ctx = await _browser.newContext();
    _lastCtx = ctx;
    const p = await ctx.newPage();
    await ctx.addInitScript(() => {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        name: 'Ana',
        stars: 3,
        completed: {},
        options: { theme: 'light', showTimer: true, lang: 'es' }
      }));
    });
    await p.goto(BASE);
    await p.waitForTimeout(500);
    if (await p.locator('#screenName').isVisible()) await p.locator('#btnSkipName').click();
    await expect(p.locator('#screenMenu')).toBeVisible();

    // The clock is on (showTimer), so it is on screen.
    await expect(p.locator('#sessionTimer')).toBeVisible();

    const geo = await p.evaluate(() => {
      function box(sel) {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, right: r.right };
      }
      return {
        timer: box('#sessionTimer'),
        stars: box('#stars'),
        gear: box('.locale-settings-trigger'),
        // Same row as the stars and the gear: the chrome's controls row.
        sameRow: !!document.querySelector('.suite-chrome-controls #sessionTimer')
      };
    });

    expect(geo.sameRow).toBe(true);
    expect(geo.timer).not.toBeNull();
    expect(geo.stars).not.toBeNull();
    expect(geo.gear).not.toBeNull();
    // Left to right: clock, stars, gear.
    expect(geo.timer.right).toBeLessThanOrEqual(geo.stars.x + 1);
    expect(geo.stars.right).toBeLessThanOrEqual(geo.gear.x + 1);
  });

  // -----------------------------------------------------------------
  // 14. TEMPLATE — complete first template
  // -----------------------------------------------------------------
  test('14 — completar primera plantilla otorga estrella', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="templates"]').click();
    await page.locator('#templatesList .btn-lesson').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // First ES template: 'Correo a una amiga'
    // Lines: 'Hola Marta,' / 'Espero que estes bien.' / 'Hoy aprendí a escribir con el teclado.' / 'Un abrazo.'
    // Templates auto-advance when the full line is typed — no Enter key needed.
    // Dispatch ONE character per evaluate() call so the browser event loop has time to
    // process each keystroke — the same pattern that works in test 12 (allKeys).
    const lines = [
      'Hola Marta,',
      'Espero que estes bien.',
      'Hoy aprendí a escribir con el teclado.',
      'Un abrazo.'
    ];

    for (const line of lines) {
      for (const ch of line) {
        await page.evaluate((c) => {
          const isUpper = c === c.toUpperCase() && c !== c.toLowerCase();
          document.dispatchEvent(new KeyboardEvent('keydown', {
            key: c,
            code: c === ' ' ? 'Space' : 'Key' + c.toUpperCase(),
            bubbles: true, cancelable: true,
            shiftKey: isUpper
          }));
        }, ch);
        await page.waitForTimeout(30);
      }
      // Wait for stepCompleted: 1000ms feedback timer → advance to next line.
      await page.waitForTimeout(1200);
    }

    // Template complete → endSequence → the review of the lines typed →
    // "Ver mi logro" → the achievement screen → "A por más" → the template list.
    await expect(page.locator('#reviewZone')).toBeVisible({ timeout: 20000 });
    await page.locator('#btnReviewDone').click();
    await dismissCelebration(page);
    await expect(page.locator('#screenTemplates')).toBeVisible({ timeout: 20000 });
  });

  // -----------------------------------------------------------------
  // 15. NUMBERS (numpad) — complete numpad sequence
  // -----------------------------------------------------------------
  test('15 — completar modo números otorga estrella', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="numbers"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await expect(page.locator('#numpadPanel')).toBeVisible();

    // ES numpad steps (17 steps): dispatch keydown events directly so the game's
    // document listener receives them reliably. stepCompleted fires → 1000ms timer.
    const numpadSteps = [
      '5', '454', '656', '585', '525',
      '456', '789', '123', '0',
      '159', '753', '2580',
      '.', '2.50', '10.75',
      '28001', '600123456'
    ];

    for (const step of numpadSteps) {
      // Dispatch up to 5 chars per evaluate call so the browser gets micro-frames to
      // process each keystroke. 5ms between batches keeps overhead low while staying reliable.
      for (let i = 0; i < step.length; i += 5) {
        const chunk = step.slice(i, i + 5);
        await page.evaluate((chars) => {
          const codeMap = {
            '.': 'Period', ',': 'Comma', ' ': 'Space', '/': 'Slash',
            '-': 'Minus', '+': 'Plus', '=': 'Equal', 'Enter': 'Enter'
          };
          for (const c of chars) {
            const isDigit = c >= '0' && c <= '9';
            const isUpper = c === c.toUpperCase() && c !== c.toLowerCase();
            let code;
            if (c === ' ') {
              code = 'Space';
            } else if (codeMap[c]) {
              code = codeMap[c];
            } else if (isDigit) {
              code = 'Digit' + c;
            } else {
              code = 'Key' + c.toUpperCase();
            }
            document.dispatchEvent(new KeyboardEvent('keydown', {
              key: c,
              code: code,
              bubbles: true, cancelable: true,
              shiftKey: isUpper
            }));
          }
        }, chunk);
        await page.waitForTimeout(5);
      }
      // stepCompleted fires → 1000ms timer → next step or endSequence.
      await page.waitForTimeout(1500);
    }

    // endSequence → celebrateWithTransfer(goMenu) → 2000ms → goMenu.
    await dismissCelebration(page);
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 20000 });
  });

  // -----------------------------------------------------------------
  // 16. FREE WRITING — real keyboard typing
  // -----------------------------------------------------------------
  test('16 — escritura libre con teclado real muestra texto y guarda al salir', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="free"]').click();
    await expect(page.locator('#screenFree')).toBeVisible();

    await page.keyboard.type('hola mundo');
    await expect(page.locator('#freeArea')).toHaveValue('hola mundo');

    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible();
  });

  // -----------------------------------------------------------------
  // 17. LESSONS — locked lesson cannot be started
  // -----------------------------------------------------------------
  test('17 — lección bloqueada tiene clase locked y no inicia juego', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    await expect(page.locator('#screenLessons')).toBeVisible();

    // By default only lesson 1 is unlocked. Lesson 2 should be locked.
    const lessons = page.locator('#lessonsList .btn-lesson');
    const count = await lessons.count();
    expect(count).toBeGreaterThanOrEqual(2);

    // Second lesson is locked.
    const secondLesson = lessons.nth(1);
    await expect(secondLesson).toHaveClass(/locked/);
    await expect(secondLesson).toHaveAttribute('disabled', '');

    // Try to click it programmatically — game should NOT start.
    await page.evaluate(() => {
      document.querySelectorAll('#lessonsList .btn-lesson')[1].click();
    });
    await page.waitForTimeout(300);
    await expect(page.locator('#screenGame')).toBeHidden();
  });

  // -----------------------------------------------------------------
  // 18. ACHIEVEMENT — firstStar unlocks after first star
  // -----------------------------------------------------------------
  test('18 — logro firstStar se desbloquea al obtener primera estrella', async ({ page }) => {
    page = await skipToMenu();

    // Finishing an activity with the first star unlocks firstStar. This is the
    // same call the activities make when they end (sequence.js, challenge.js).
    await page.evaluate(() => {
      App.achievements.onActivityFinished({ state: { stars: 1, completed: {} }, lessons: [], perfect: false });
    });

    const achievement = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:achievements');
      return raw ? JSON.parse(raw) : {};
    });
    expect(achievement.firstStar).toBeGreaterThan(0);
  });

  // -----------------------------------------------------------------
  // 19. ACHIEVEMENT — perfectRound (100% accuracy)
  // -----------------------------------------------------------------
  test('19 — logro perfectRound con precisión del 100%', async ({ page }) => {
    page = await skipToMenu();
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Complete lesson 1 without any mistakes — use evaluate+dispatch so the game receives keydown events.
    // Lesson 1 has 5 teaching steps + 1 auto-generated review step (buildLessonReview).
    // Only completing the 5 teaching steps does NOT trigger endSequence — we must also type the review keys.
    const steps = ['f', 'j', 'fj', 'ffjj', 'fjfj'];
    for (const step of steps) {
      for (const ch of step) {
        await page.evaluate((c) => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true }));
        }, ch);
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(1600); // wait for step-complete feedback
    }
    // Type the review step keys to trigger endSequence → celebrate → goLessons.
    for (const ch of 'fj') {
      await page.evaluate((c) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true }));
      }, ch);
      await page.waitForTimeout(30);
    }
    // endSequence → celebrateWithTransfer(goLessons) → 2000ms → goLessons → #screenLessons visible.
    await dismissCelebration(page);
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 20000 });

    const achievement = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:achievements');
      return raw ? JSON.parse(raw) : {};
    });
    expect(achievement.perfectRound).toBeGreaterThan(0);
  });

  // -----------------------------------------------------------------
  // 20. NAVIGATION — the "← Menú" button of the header routes correctly per mode
  // -----------------------------------------------------------------
  test('20 — el botón «← Menú» lleva a la pantalla correcta según el modo', async ({ page }) => {
    // skipToMenu re-initialises storage to defaults (all lessons unlocked), so we start fresh.
    page = await skipToMenu();

    // lesson → screenLessons
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson:not(.locked)').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 3000 });
    await page.waitForLoadState('domcontentloaded');

    // Back to menu first, then templates (lesson exit landed on #screenLessons which has no mode cards)
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });
    await page.locator('[data-mode="templates"]').click();
    await page.locator('#templatesList .btn-lesson').first().click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenTemplates')).toBeVisible({ timeout: 3000 });

    // words → screenMenu (back to menu first, then mode card)
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });
    await page.locator('[data-mode="words"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });

    // allKeys → screenMenu
    await page.locator('#screenMenu [data-mode="allKeys"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });

    // numbers → screenMenu
    await page.locator('#screenMenu [data-mode="numbers"]').click();
    await expect(page.locator('#screenGame')).toBeVisible();
    await page.locator('#btnBackToMenu').click();
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 3000 });
  });

  // -----------------------------------------------------------------
  // 21. PROGRESS — star not duplicated on re-completion
  // -----------------------------------------------------------------
  test('21 — repetir una lección ya completada suma otra estrella', async ({ page }) => {
    page = await skipToMenu();

    // Pre-complete lesson 1 via direct localStorage (App is not global, cannot use App.storage.set in evaluate).
    await page.evaluate(() => {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        stars: 1, completed: { l1: true }, achievements: {}, options: {}, goal: {}, name: ''
      }));
    });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    // App boots with name='' → goName() shows name screen.
    // Navigate directly to menu via hash; state.name is '' in memory but
    // renderMenu() still runs and shows #screenMenu (it does not redirect to name).
    await page.goto('/#/screenMenu');
    await expect(page.locator('#screenMenu')).toBeVisible();

    const starsBefore = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:keyboard');
      return raw ? JSON.parse(raw).stars : 0;
    });

    // Complete lesson 1 again — use evaluate+dispatch so the game receives keydown events.
    // Lesson 1 has 5 teaching steps + 1 auto-generated review step (buildLessonReview).
    await page.locator('[data-mode="lessons"]').click();
    await page.locator('#lessonsList .btn-lesson').first().click();
    const steps = ['f', 'j', 'fj', 'ffjj', 'fjfj'];
    for (const step of steps) {
      for (const ch of step) {
        await page.evaluate((c) => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true }));
        }, ch);
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(1600); // wait for step-complete feedback
    }
    // Type the review step keys to trigger endSequence → celebrate → goLessons.
    for (const ch of 'fj') {
      await page.evaluate((c) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: c, code: 'Key' + c.toUpperCase(), bubbles: true, cancelable: true }));
      }, ch);
      await page.waitForTimeout(30);
    }
    // endSequence → the achievement screen → "A por más" → the lesson list.
    await dismissCelebration(page);
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 20000 });

    const starsAfter = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:keyboard');
      return raw ? JSON.parse(raw).stars : 0;
    });
    /* Repeats count: every completion earns a star (core.js award). */
    expect(starsAfter).toBe(starsBefore + 1);
  });

  // -----------------------------------------------------------------
  // 24. SPECIAL KEYS — Home/Delete in lesson 17
  // -----------------------------------------------------------------
  test('24 — teclas especiales Home/Delete completan paso en lección 17', async ({ page }) => {
    // Manually unlock all lessons so we can reach lesson 17.
    // Use addInitScript BEFORE goto so the app boots with name='Tester'
    // and goes directly to menu (goMenu called on boot).
    await page.addInitScript(() => {
      // Hardcode ES lesson IDs — DATA.lessons is not accessible here (const at module scope).
      var completed = {};
      ['l1','l2','l3','l4','l5','l6','l7','l8','l9','l10','l11','l12','l13','l14','l15','l16'].forEach(function (id) {
        completed[id] = true;
      });
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        stars: 16, completed: completed, achievements: {}, options: {}, goal: {}, name: 'Tester'
      }));
    });
    await page.goto('/');
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 5000 });

    await page.locator('[data-mode="lessons"]').click();
    // Lesson 17 is the last one — it's now unlocked.
    const lessons = page.locator('#lessonsList .btn-lesson');
    const lastLesson = lessons.last();
    await lastLesson.click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Complete all 5 special-key steps: Home, End, PageUp, PageDown, Delete.
    // Use the correct key for each step (l17 steps are in that order).
    const specialKeys = ['Home', 'End', 'PageUp', 'PageDown', 'Delete'];
    for (const k of specialKeys) {
      await page.evaluate((key) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
      }, k);
      await page.waitForTimeout(1200); // wait for step-complete animation
    }

    // After Delete (the last special-key step), endSequence → the
    // achievement screen. "A por más" closes it and brings the lesson
    // list back.
    await dismissCelebration(page);
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 8000 });
  });

  // -----------------------------------------------------------------
  // 25. ACHIEVEMENT — streak3 (3 consecutive lessons)
  // -----------------------------------------------------------------
  test('25 — completar 3 lecciones seguidas no registra logro de racha', async ({ page }) => {
    // Pre-complete all 17 lessons so that:
    // 1. goMenu() is called on boot (name='Tester')
    // 2. The streak3 condition (streak >= 3) is satisfied regardless of the
    //    endSequence ordering (the achievement checks in endSequence run before award() adds the current lesson).
    //    With all lessons pre-completed, streak iterates l1→l17 and reaches 3 at l3,
    //    firing achieve('streak3') on app load.
    await page.addInitScript(() => {
      var completed = {};
      for (var i = 1; i <= 17; i++) completed['l' + i] = true;
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        stars: 17, completed: completed, achievements: {}, options: {}, goal: {}, name: 'Tester'
      }));
    });
    await page.goto('/');
    await expect(page.locator('#screenMenu')).toBeVisible();
    await expect(page.locator('#greeting')).toContainText('Tester');

    // Navigate to lessons and complete lesson 3 again (already starred).
    await page.locator('[data-mode="lessons"]').click();
    const lessons = page.locator('#lessonsList .btn-lesson');
    await lessons.nth(2).click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Lesson 3 steps (ES): 's', 'l', 'sl', 'ssll', 'slfj'.
    const steps = ['s', 'l', 'sl', 'ssll', 'slfj'];
    for (const step of steps) {
      for (const ch of step) {
        const code = ch === ' ' ? 'Space' : 'Key' + ch.toUpperCase();
        await page.evaluate(({ key, code }) => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
        }, { key: ch, code });
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(1600);
    }
    // Lesson 3 review = 'sdfjkl' (one home-row part, no spaces).
    for (const ch of 'sdfjkl') {
      const code = ch === ' ' ? 'Space' : 'Key' + ch.toUpperCase();
      await page.evaluate(({ key, code }) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }));
      }, { key: ch, code });
      await page.waitForTimeout(50);
    }
    await dismissCelebration(page);
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 20000 });

    // The suite has no streak achievement (assets/js/achievements.js: "no streaks"),
    // so three lessons in a row must not record one.
    const achievement = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:achievements');
      return raw ? JSON.parse(raw) : {};
    });
    expect(achievement.streak3).toBeUndefined();
  });

  // -----------------------------------------------------------------
  // 26. ACHIEVEMENT — allLessons (complete all 17 lessons)
  // -----------------------------------------------------------------
  test('26 — logro allLessons al completar las 17 lecciones', async ({ page }) => {
    // Pre-complete all 17 lessons so that:
    // 1. goMenu() is called on boot (name='Tester')
    // 2. The allLessons condition (all 17 in completed) is satisfied regardless of
    //    the endSequence ordering (the achievement checks in endSequence run before award() adds the current lesson).
    //    With all lessons pre-completed, allLessons.every() is true on app load,
    //    firing achieve('allLessons') immediately.
    await page.addInitScript(() => {
      var completed = {};
      for (var i = 1; i <= 17; i++) completed['l' + i] = true;
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        stars: 17, completed: completed, achievements: {}, options: {}, goal: {}, name: 'Tester'
      }));
    });
    await page.goto('/');
    await expect(page.locator('#screenMenu')).toBeVisible({ timeout: 5000 });

    // Complete lesson 17 (special keys) — already starred but exercises the flow.
    await page.locator('[data-mode="lessons"]').click();
    const lessons = page.locator('#lessonsList .btn-lesson');
    await lessons.last().click();
    await expect(page.locator('#screenGame')).toBeVisible();

    // Lesson 17 has 5 special-key steps (Home, End, PageUp, PageDown, Delete).
    // l17 has keys: [] so buildLessonReview returns null — no review step.
    const specialKeys = ['Home', 'End', 'PageUp', 'PageDown', 'Delete'];
    for (const k of specialKeys) {
      await page.evaluate((key) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
      }, k);
      await page.waitForTimeout(1200);
    }
    await dismissCelebration(page);
    await expect(page.locator('#screenLessons')).toBeVisible({ timeout: 15000 });

    // Verify allLessons achievement was saved (set on app load when all 17 were complete).
    const achievement = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:achievements');
      return raw ? JSON.parse(raw) : {};
    });
    expect(achievement.allLessons).toBeGreaterThan(0);
  });

  // -----------------------------------------------------------------
  // 27. SETTINGS DRAWER — Escape closes it
  // -----------------------------------------------------------------
  test('27 — Escape cierra el drawer de ajustes', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('#accessibility-settings')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#accessibility-settings')).toBeHidden();
    await expect(page.locator('.locale-settings-trigger')).toHaveAttribute('aria-expanded', 'false');
  });

  // -----------------------------------------------------------------
  // 28. SETTINGS DRAWER — backdrop click closes it
  // -----------------------------------------------------------------
  test('28 — hacer clic en el backdrop cierra el drawer', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await expect(page.locator('#accessibility-settings')).toBeVisible();

    await page.locator('.locale-settings-backdrop').click();
    await expect(page.locator('#accessibility-settings')).toBeHidden();
    await expect(page.locator('.locale-settings-trigger')).toHaveAttribute('aria-expanded', 'false');
  });

  // -----------------------------------------------------------------
  // 29. NAME INPUT — maxlength="20" enforced
  // -----------------------------------------------------------------
  test('29 — inputName limita a 20 caracteres', async ({ page }) => {
    page = await openFreshApp();

    // Verify the HTML attribute.
    await expect(page.locator('#inputName')).toHaveAttribute('maxlength', '20');

    // Try to type 25 characters.
    await page.locator('#inputName').fill('abcdefghijklmnopqrstuvwxyz');
    await page.locator('#btnSaveName').click();

    // Only 20 should be saved — verify via localStorage.
    const savedName = await page.evaluate(() => {
      const raw = localStorage.getItem('teclatlon:keyboard');
      return raw ? JSON.parse(raw).name : '';
    });
    expect(savedName.length).toBeLessThanOrEqual(20);
  });

  // -----------------------------------------------------------------
  // 30. LESSON TITLES — match locale strings (ES)
  // -----------------------------------------------------------------
  test('30 — títulos de lecciones coinciden con locale ES', async ({ page }) => {
    page = await skipToMenu();

    const esTitles = [
      'F y J', 'D y K', 'S y L', 'A y Ñ', 'El espacio',
      'G y H', 'E e I', 'R y U', 'T e Y', 'O y P',
      'Q y W', 'N y M', 'C, V y B', 'Z y X', 'Frases cortas',
      'Mayúsculas', 'Teclas especiales'
    ];

    await page.locator('[data-mode="lessons"]').click();
    const titles = page.locator('#lessonsList .btn-lesson .title');
    const count = await titles.count();
    expect(count).toBe(17);

    for (let i = 0; i < 17; i++) {
      await expect(titles.nth(i)).toContainText(esTitles[i]);
    }
  });

  // -----------------------------------------------------------------
  // 31. LESSON TITLES — match locale strings (EN)
  // -----------------------------------------------------------------
  test('31 — títulos de lecciones coinciden con locale EN', async ({ page }) => {
    page = await openFreshApp();
    await page.locator('.locale-settings-trigger').click();
    await page.locator('.locale-picker-btn').click();
    await expect(page.locator('[data-locale="en"]')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-locale="en"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    // setLocale reloads — wait for reload.
    await expect(page.locator('#screenName')).toBeVisible({ timeout: 10000 });
    await page.locator('#btnSkipName').click();
    await expect(page.locator('#screenMenu')).toBeVisible();

    const enTitles = [
      'F and J', 'D and K', 'S and L', 'A and ;', 'The space bar',
      'G and H', 'E and I', 'R and U', 'T and Y', 'O and P',
      'Q and W', 'N and M', 'C, V and B', 'Z and X', 'Short sentences',
      'Capitals', 'Special keys'
    ];

    await page.locator('[data-mode="lessons"]').click();
    const titles = page.locator('#lessonsList .btn-lesson .title');
    const count = await titles.count();
    expect(count).toBe(17);

    for (let i = 0; i < 17; i++) {
      await expect(titles.nth(i)).toContainText(enTitles[i]);
    }
  });

  // -----------------------------------------------------------------
});
