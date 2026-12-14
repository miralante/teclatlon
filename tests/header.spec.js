// @ts-check
// The header of the app: the activity that is on (its title, the one "← Menú"
// button and its instruction) and the greeting of the home page, which belongs
// to the menu and to nothing else.
//
// This app is a single page with several activities, so the suite's page-level
// checks cannot see its screens: they read one HTML page, and the activity of
// this app lives in the screens of that page. This spec is the guard for them.
const { test, expect } = require('./playwright.js');

async function openAt(page, hash) {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('teclatlon:keyboard', JSON.stringify({
      name: 'Test', stars: 0, completed: {}, starsBy: {}, achievements: {}, options: {}, goal: {},
    }));
  });
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
  await page.goto('/#' + hash);
  await page.waitForTimeout(300);
}

test('the menu shows the greeting of the home page and no activity', async ({ page }) => {
  await openAt(page, 'screenMenu');
  await expect(page.locator('#screenMenu')).toBeVisible();
  await expect(page.locator('#suiteActivity')).toBeHidden();
  await expect(page.locator('#greeting')).toBeVisible();
  /* The greeting is personalised with the name, so only the fixed part is asserted. */
  await expect(page.locator('#greeting')).toContainText(/¿qué quieres hacer hoy\?/i);
});

test('an activity shows its title, its instruction and the one menu button', async ({ page }) => {
  await openAt(page, 'screenLessons');
  await expect(page.locator('#screenLessons')).toBeVisible();
  await expect(page.locator('#suiteActivity')).toBeVisible();
  await expect(page.locator('#activityTitle')).toHaveText('Paso a paso');
  /* The one "← Menú" button of the app: the flow block, the row above the footer. */
  await expect(page.locator('[data-suite-flow-block] #btnBackToMenu')).toBeVisible();
  /* The instruction of the screen is in the header's details row... */
  await expect(page.locator('.suite-chrome-details')).toContainText('Termina una lección');
  /* ...and the greeting of the menu is not on the screen. */
  await expect(page.locator('#greeting')).toBeHidden();
});

test('every activity shows its own title', async ({ page }) => {
  await openAt(page, 'screenNotebook');
  await expect(page.locator('#screenNotebook')).toBeVisible();
  await expect(page.locator('#activityTitle')).toHaveText('Mi cuaderno de estrellas');
  await expect(page.locator('.suite-chrome-details')).toContainText('Esto es lo que llevas hecho hasta ahora.');

  await page.locator('#btnBackToMenu').click();
  await page.locator('[data-mode="templates"]').click();
  await expect(page.locator('#screenTemplates')).toBeVisible();
  await expect(page.locator('#activityTitle')).toHaveText('Textos reales');
  await expect(page.locator('.suite-chrome-details')).toContainText('Elige un texto para practicar.');

  await page.locator('#btnBackToMenu').click();
  await page.locator('[data-mode="free"]').click();
  await expect(page.locator('#screenFree')).toBeVisible();
  await expect(page.locator('#activityTitle')).toHaveText('Escribe libre');
  await expect(page.locator('.suite-chrome-details')).toContainText('Escribe lo que quieras');
});

test('a game shows the mode that is being practised', async ({ page }) => {
  await openAt(page, 'screenMenu');
  await page.locator('[data-mode="placement"]').click();
  await expect(page.locator('#screenGame')).toBeVisible();
  await expect(page.locator('#activityTitle')).toHaveText('Coloca los dedos');
  await expect(page.locator('[data-suite-flow-block] #btnBackToMenu')).toBeVisible();
});

test('the instruction goes back to its screen when the screen comes back', async ({ page }) => {
  await openAt(page, 'screenLessons');
  await expect(page.locator('.suite-chrome-details')).toContainText('Termina una lección');
  await page.locator('#btnBackToMenu').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
  /* The menu shows its greeting again... */
  await expect(page.locator('#greeting')).toBeVisible();
  /* ...and the lessons screen keeps its instruction for the next time. */
  await page.locator('[data-mode="lessons"]').click();
  await expect(page.locator('.suite-chrome-details')).toContainText('Termina una lección');
});

test('the progress bar of a game sits under the header, and the prompt under the bar', async ({ page }) => {
  await openAt(page, 'screenMenu');
  await page.locator('[data-mode="words"]').click();
  await expect(page.locator('#screenGame')).toBeVisible();
  await page.keyboard.press('a');
  await expect(page.locator('#progressBar')).toBeVisible();
  /* The shared chrome moves it into its own row, right under the header. */
  await expect(page.locator('.suite-chrome-progress > #progressBar')).toHaveCount(1);
  /* The order on screen, top to bottom: header, bar, prompt. The prompt is not in the header. */
  await expect(page.locator('.suite-chrome-header #gameInstruction')).toHaveCount(0);
  const header = await page.locator('.suite-chrome-header').boundingBox();
  const bar = await page.locator('#progressBar').boundingBox();
  const prompt = await page.locator('#gameInstruction').boundingBox();
  expect(bar.y, 'the bar starts where the header ends').toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(bar.y, 'the bar is above the prompt').toBeLessThan(prompt.y);
  expect(prompt.y, 'the prompt starts under the bar').toBeGreaterThanOrEqual(bar.y + bar.height - 1);
});
