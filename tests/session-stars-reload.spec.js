'use strict';

const { test, expect } = require('./playwright.js');

// ---------------------------------------------------------------------------
// The stars of the session on the activity cards of the menu
//
// The ⭐ that marks a finished activity belongs to the session: the board
// has to be there when the person comes back to the menu, even if the
// browser reloaded the page on the way (the browser's back button and then
// forward reloads it), and it has to be gone in a new session.
//
// "Coloca los dedos" (placement) is the shortest round that ends with a
// star on a card of the menu, so it is the one used here.
// ---------------------------------------------------------------------------

const BASE = `http://127.0.0.1:${process.env.PORT || 4173}/`;

test.use({ locale: 'es-ES' });

async function openMenu(context) {
  await context.addInitScript(() => {
    if (!localStorage.getItem('teclatlon:keyboard')) {
      localStorage.setItem('teclatlon:keyboard', JSON.stringify({
        name: 'Ana', stars: 0, completed: {},
        options: { keyboard: 'normal', layout: 'es', theme: 'light', textSize: 'normal' },
        goal: { accuracyMin: 0, speedMin: 0 }
      }));
    }
  });
  const page = await context.newPage();
  await page.goto(BASE);
  await expect(page.locator('#screenMenu')).toBeVisible();
  return page;
}

async function press(page, ch) {
  await page.evaluate((c) => {
    document.dispatchEvent(new KeyboardEvent('keydown', {
      key: c,
      code: c === ' ' ? 'Space' : 'Key' + c.toUpperCase(),
      bubbles: true,
      cancelable: true
    }));
  }, ch);
  await page.waitForTimeout(30);
}

/** Types the letter the round is asking for, one at a time, until the
    celebration appears. */
async function typeUntilCelebration(page) {
  const current = page.locator('#targetZone .letter.current');
  for (let i = 0; i < 300; i++) {
    if (await page.locator('#app-celebration').isVisible()) return true;
    if (!(await current.count())) {
      await page.waitForTimeout(100);
      continue;
    }
    const letter = await current.first().textContent();
    await press(page, letter === '␣' ? ' ' : letter);
  }
  return page.locator('#app-celebration').isVisible();
}

test('la estrella de una actividad sigue en su tarjeta tras recargar la página', async ({ context }) => {
  const page = await openMenu(context);

  await page.locator('[data-mode="placement"]').click();
  await expect(page.locator('#screenGame')).toBeVisible();
  /* The mode card keeps the focus after the click, and a focused button
     swallows the space key: the round would wait for it forever. */
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });

  expect(await typeUntilCelebration(page)).toBe(true);

  // "A por más" closes the celebration; the menu is its destination.
  await page.locator('#app-celebration .celebration-more').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  await expect(page.locator('.mode-card[data-mode="placement"] .done')).toHaveText('⭐');

  // The browser's back button and then forward reloads the page: the star
  // must still be on the card.
  await page.reload();
  await expect(page.locator('#screenMenu')).toBeVisible();
  await expect(page.locator('.mode-card[data-mode="placement"] .done')).toHaveText('⭐');
});

test('borrar mi progreso borra también las estrellas de la sesión', async ({ context }) => {
  const page = await openMenu(context);

  await page.evaluate(() => window.Teclatlon.award('placement'));
  expect(await page.evaluate(() => sessionStorage.getItem('teclatlon:session-done')))
    .toContain('placement');

  await page.locator('.locale-settings-trigger').click();
  await page.locator('#btnClearAll').click();
  await page.locator('#btnClearAll').click();

  expect(await page.evaluate(() => sessionStorage.getItem('teclatlon:session-done'))).toBeNull();
});
