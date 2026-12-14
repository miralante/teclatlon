// @ts-check
// The star notebook (notebook): opened from the icon beside the star counter.
// It only reads progress that is saved: state.completed (done or not) and
// state.starsBy (stars per activity). Saves from before the counter count a
// completed activity as one star.
const { test, expect } = require('./playwright.js');

async function openWith(page, state) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.setItem('teclatlon:keyboard', JSON.stringify(s));
  }, state);
  await page.reload();
  await page.waitForLoadState('domcontentloaded');
  await page.goto('/#/screenMenu');
  await expect(page.locator('#screenMenu')).toBeVisible();
}

test('the notebook icon sits beside the star counter and opens the notebook', async ({ page }) => {
  await openWith(page, { stars: 2, completed: { l1: true }, starsBy: { l1: 2 }, achievements: {}, options: {}, goal: {}, name: '' });
  await expect(page.locator('#stars #starsCount')).toHaveText('⭐ 2');
  await page.locator('#btnNotebook').click();
  await expect(page.locator('#screenNotebook')).toBeVisible();
  await expect(page.locator('#screenMenu')).toBeHidden();
  const summary = page.locator('#notebookSummary');
  await expect(summary.locator('.notebook-card-stars .notebook-card-value')).toHaveText('2');
  await expect(summary.locator('.notebook-card-stars')).toContainText('Estrellas ganadas');
  await expect(summary.locator('.notebook-card-done')).toContainText(/^1 de \d+/);
  await expect(summary.locator('.notebook-card-done progress')).toHaveAttribute('value', '1');
});

test('each lesson shows done or pending, and the stars it has', async ({ page }) => {
  await openWith(page, { stars: 3, completed: { l1: true, l2: true }, starsBy: { l1: 3, l2: 0 }, achievements: {}, options: {}, goal: {}, name: '' });
  await page.locator('#btnNotebook').click();
  const first = page.locator('.notebook-item', { hasText: 'F y J' });
  await expect(first.locator('.notebook-status')).toHaveText('Hecha');
  await expect(first.locator('.notebook-stars')).toHaveText('⭐ 3');
  const second = page.locator('.notebook-item', { hasText: 'D y K' });
  await expect(second.locator('.notebook-status')).toHaveText('Hecha');
  await expect(second.locator('.notebook-stars')).toHaveText('⭐ 1');
  const pending = page.locator('.notebook-item', { hasText: 'S y L' });
  await expect(pending.locator('.notebook-status')).toHaveText('Pendiente');
  await expect(pending.locator('.notebook-stars')).toHaveText('⭐ 0');
});

test('an old save with no star counter counts each completed activity as one star', async ({ page }) => {
  await openWith(page, { stars: 1, completed: { l1: true }, achievements: {}, options: {}, goal: {}, name: '' });
  await page.locator('#btnNotebook').click();
  const first = page.locator('.notebook-item', { hasText: 'F y J' });
  await expect(first.locator('.notebook-stars')).toHaveText('⭐ 1');
});

test('the groups follow the menu cards, and the stars of a mode sit under its card', async ({ page }) => {
  await openWith(page, { stars: 2, completed: { placement: true, l1: true }, starsBy: { placement: 2, l1: 1 }, achievements: {}, options: {}, goal: {}, name: '' });
  /* Free writing has no star, so it has no group; every other card does. */
  const menuNames = await page.locator('#gameMenu .mode-card:not([data-mode="free"]) .name').allTextContents();
  await page.locator('#btnNotebook').click();
  await expect(page.locator('#notebookList .notebook-section-title')).toHaveText(menuNames);
  const placement = page.locator('#notebookList .notebook-section').first();
  await expect(placement.locator('.notebook-section-title')).toHaveText(menuNames[0]);
  await expect(placement.locator('.notebook-status')).toHaveText('Hecha');
  await expect(placement.locator('.notebook-stars')).toHaveText('⭐ 2');
});

test('the back button returns to the menu', async ({ page }) => {
  await openWith(page, { stars: 0, completed: {}, starsBy: {}, achievements: {}, options: {}, goal: {}, name: '' });
  await page.locator('#btnNotebook').click();
  await expect(page.locator('#screenNotebook')).toBeVisible();
  await page.locator('#btnBackToMenu').click();
  await expect(page.locator('#screenMenu')).toBeVisible();
});
