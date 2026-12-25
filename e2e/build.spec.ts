import { expect, test } from '@playwright/test';
import { openProject, signUp } from './helpers';

test('signing up from a project leads back to it', async ({ page }) => {
  await openProject(page, 'Plant Diary');
  await page.getByRole('button', { name: 'Like', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Create account' })).toBeVisible();
  await page.getByLabel('Username').fill('a');
  await page.getByRole('main').getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Username needs at least 4 characters')).toBeVisible();
  await page.getByLabel('Username').fill(`p${Date.now().toString(36)}`);
  await page.getByLabel('Email').fill(`p${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByRole('main').getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Plant Diary' })).toBeVisible();
});

test('a build from start to stamp, with a journal and a cheer', { tag: '@server' }, async ({
  page,
  browser,
}) => {
  const username = await signUp(page);
  await openProject(page, 'Recipe Scaler');
  await page.getByRole('button', { name: 'Start building' }).click();
  await page.getByRole('checkbox', { name: 'Parse amounts from text' }).click();
  await expect(page.getByText('1 of 3 steps done')).toBeVisible();

  await page.getByRole('link', { name: 'Open my journal' }).click();
  await expect(page.getByText('Only you can see this page')).toBeVisible();
  const buildUrl = page.url();
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(buildUrl);
  await expect(visitor.getByText('There is no public build here yet')).toBeVisible();

  await page
    .getByLabel('What did you do today?')
    .fill('Parsed "½ cup".\n```\nparse("½")\n```\n<img src=x onerror=alert(1)>');
  await page.getByRole('button', { name: 'Post and make public' }).click();
  await expect(page.getByText('parse("½")')).toBeVisible();
  await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible();

  await signUp(visitor);
  await visitor.goto(buildUrl);
  await visitor.getByRole('button', { name: 'Cheer, 0 cheers' }).click();
  await expect(visitor.getByRole('button', { name: 'You cheered, 1 cheer' })).toBeVisible();

  await openProject(page, 'Recipe Scaler');
  await page.getByRole('button', { name: 'I finished it' }).click();
  await page.getByRole('button', { name: 'Show my build' }).click();
  await expect(page.getByText('Add a link to the code')).toBeVisible();
  await page.getByLabel('Link to the code').fill('https://example.com/scaler');
  await page.getByRole('button', { name: 'Show my build' }).click();
  await expect(page.getByRole('heading', { name: 'You finished this one' })).toBeVisible();

  await page.goto(`/people/${username}`);
  await expect(page.getByRole('heading', { name: 'Stamps, 1 of 9' })).toBeVisible();
  await page.getByRole('button', { name: 'Notifications, 1 new' }).click();
  await expect(page.getByText('cheered for your build')).toBeVisible();
});

test('questions and replies', async ({ page }) => {
  await signUp(page);
  await openProject(page, 'Weather Postcard');
  await page.getByLabel('Ask something').fill('Where do icons come from?');
  await page.getByLabel('Details').fill('I tried drawing them.');
  await page.getByRole('button', { name: 'Post question' }).click();
  await expect(page.getByRole('heading', { name: 'Where do icons come from?' })).toBeVisible();
  await page.locator('summary', { hasText: 'Reply' }).click();
  await page.getByLabel('Reply').fill('אני ציירתי ב-SVG');
  await page.getByRole('button', { name: 'Send reply' }).click();
  await expect(page.locator('summary', { hasText: '1 reply' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete discussion' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete discussion' }).click();
  await expect(page.getByText('No questions yet.')).toBeVisible();
});
