import { expect, type Page } from '@playwright/test';

let count = 0;

/** Creates an account through the site and answers its username. */
export async function signUp(page: Page): Promise<string> {
  const username = `t${Date.now().toString(36).slice(-7)}${process.env.TEST_WORKER_INDEX ?? 0}${count++}`;
  await page.goto('/signup');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(`${username}@example.com`);
  await page.getByLabel('Password').fill('secret123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('button', { name: 'Your account' })).toBeVisible();
  return username;
}

/** Opens a project of the demo data by searching for it. */
export async function openProject(page: Page, name: string): Promise<void> {
  await page.goto(`/explore?search=${encodeURIComponent(name)}`);
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}
