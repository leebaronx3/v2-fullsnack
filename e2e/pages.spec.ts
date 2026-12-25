import { expect, test } from '@playwright/test';

// The demo as GitHub Pages serves it, from a folder. Addresses here have no slash at the start.
test('a deep link opens, and everything stays inside the folder', async ({ page }) => {
  const missing: string[] = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && res.request().resourceType() !== 'document') missing.push(res.url());
  });
  await page.goto('projects/3');
  await expect(page.getByRole('heading', { level: 1, name: 'Link Shortener' })).toBeVisible();
  await page.getByRole('link', { name: 'Full Snack' }).click();
  await expect(page).toHaveURL(/\/v2-fullsnack\/?$/);
  await page.getByRole('link', { name: 'Browse all projects' }).click();
  await expect(page).toHaveURL(/\/v2-fullsnack\/explore$/);
  expect(missing).toEqual([]);
});

test('the demo account, changes that survive a reload, and starting over', async ({ page }) => {
  await page.goto('login');
  await page.getByRole('button', { name: 'Continue as noacodes' }).click();
  await expect(page.getByRole('button', { name: 'Notifications, 2 new' })).toBeVisible();
  await page.goto('projects/3/builds/noacodes');
  await page.getByLabel('What did you do today?').fill('Added an expiry date.');
  await page.getByRole('button', { name: 'Post update' }).click();
  await expect(page.getByText('Added an expiry date.', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Added an expiry date.', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Added an expiry date.', { exact: true })).toBeHidden();
});
