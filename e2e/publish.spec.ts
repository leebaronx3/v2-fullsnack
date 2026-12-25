import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openProject, signUp } from './helpers';

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('an idea from the mixer becomes a published project', async ({ page }) => {
  await signUp(page);
  await page.goto('/mix');
  await page.getByRole('button', { name: 'Keep “What”' }).click();
  await page.getByRole('button', { name: 'Spin' }).click();
  await expect(page.getByText('A queue manager', { exact: true })).toBeVisible();
  await expect(page.getByText('for dog walkers', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Write it up as a project' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Queue manager');

  await page.getByRole('button', { name: 'Publish project' }).click();
  await expect(page.getByText('Level is required')).toBeVisible();
  await page.getByLabel('Name').fill('לוח משימות');
  await page.getByLabel('Medium').check();
  await expect(page.getByText('Level is required')).toBeHidden();
  await page.getByLabel('React', { exact: true }).check();
  await page.getByLabel('Step 1', { exact: true }).fill('First');
  await page.getByLabel('Step 1', { exact: true }).press('Enter');
  await page.keyboard.type('Second');
  await page.getByRole('button', { name: 'Move step 2 up' }).click();
  await page
    .locator('input[accept*=png]')
    .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PIXEL });
  await page
    .locator('input[accept*=zip]')
    .setInputFiles({ name: 'kit.zip', mimeType: 'application/zip', buffer: Buffer.from('zip') });
  await page.getByRole('button', { name: 'Publish project' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'לוח משימות' })).toBeVisible();
  await expect(page.locator('.steps li')).toHaveText(['Second', 'First']);
  await expect(page.getByRole('link', { name: 'Download assets' })).toBeVisible();
  const readme = page.waitForEvent('download');
  await page.getByRole('button', { name: 'README to start with' }).click();
  expect(await readFile(await (await readme).path(), 'utf8')).toContain('- [ ] Second\n- [ ] First');

  await page.getByRole('link', { name: 'Edit project' }).click();
  await page.getByLabel('Hours to build').fill('11');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('11 hours')).toBeVisible();
  await page.getByRole('button', { name: 'Remove project' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'My shelf' })).toBeVisible();
});

test('a combo is filled from project pages and put in order', async ({ page }) => {
  await signUp(page);
  await openProject(page, 'Chess Clock');
  await page.getByRole('button', { name: 'Add to a combo' }).click();
  await page.getByLabel('Name of a new combo').fill('Weekend plan');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Weekend plan' })).toBeChecked();
  await openProject(page, 'Plant Diary');
  await page.getByRole('button', { name: 'Add to a combo' }).click();
  await page.getByRole('checkbox', { name: 'Weekend plan' }).click();
  await expect(page.getByRole('checkbox', { name: 'Weekend plan' })).toBeChecked();

  await page.goto('/combos');
  await page.getByRole('link', { name: 'Weekend plan' }).first().click();
  await expect(page.locator('.course h2')).toHaveText(['Chess Clock', 'Plant Diary']);
  await page.getByRole('button', { name: 'Edit combo' }).click();
  await page.getByRole('button', { name: 'Move Plant Diary up' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.course h2')).toHaveText(['Plant Diary', 'Chess Clock']);
  await page.getByRole('button', { name: 'Edit combo' }).click();
  await page.getByRole('button', { name: 'Delete combo' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete combo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Combos' })).toBeVisible();
  await expect(page.getByText('Weekend plan')).toBeHidden();
});

test('profile and password', async ({ page }) => {
  const username = await signUp(page);
  await page.goto('/settings');
  await page.getByLabel('About you').fill('Testing things');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PIXEL });
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Profile saved')).toBeVisible();
  await page.getByLabel('Current password').fill('wrong');
  await page.getByLabel('New password').fill('another123');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('That is not your current password')).toBeVisible();
  await page.goto(`/people/${username}`);
  await expect(page.getByText('Testing things')).toBeVisible();
  await page.getByRole('button', { name: 'Your account' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
});
