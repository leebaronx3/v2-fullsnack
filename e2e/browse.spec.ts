import { expect, test } from '@playwright/test';

const PAGES = [
  '/',
  '/explore',
  '/projects/1',
  '/projects/1/builds/mikadev',
  '/combos',
  '/combos/1',
  '/mix',
  '/people/noacodes',
  '/login',
  '/nowhere',
];

for (const path of PAGES) {
  test(`${path} opens without errors and fits the screen`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (err) => problems.push(err.message));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test('the machine opens a project by its code', async ({ page }) => {
  await page.goto('/');
  const second = page.getByRole('link', { name: /^A2, / });
  const name = (await second.getAttribute('aria-label'))?.replace('A2, ', '') ?? '';
  await page.getByLabel('Code of a project').fill('Z9');
  await page.getByRole('button', { name: 'Get it' }).click();
  await expect(page.getByText('Z9 is empty')).toBeVisible();
  await page.getByLabel('Code of a project').fill('a2');
  await page.getByRole('button', { name: 'Get it' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
});

test('filters live in the address and survive quick changes', async ({ page }) => {
  await page.goto('/explore');
  await page.getByLabel('Search', { exact: true }).fill('clock');
  await expect(page.getByText('1 project', { exact: true })).toBeVisible();
  // Clearing and choosing right away: the search still waiting to run must not undo the choice.
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await page.getByLabel('JavaScript', { exact: true }).click();
  await page.getByLabel('WebSockets', { exact: true }).click();
  await page.waitForTimeout(600);
  await expect(page.getByText('1 project', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\?techs=\d+%2C\d+$/);
  await page.goBack();
  await expect(page.getByText('4 projects', { exact: true })).toBeVisible();
});

test('quick search works from the keyboard', async ({ page }) => {
  await page.goto('/explore');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: /Search projects/ }).fill('kanban');
  await expect(page.getByRole('option', { name: 'Kanban Board' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Kanban Board' })).toBeVisible();
});

test('the lights stay off after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Turn the lights off' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Turn the lights on' })).toBeVisible();
});

test('links from version 1 still work', async ({ page }) => {
  await page.goto('/projectdisplay/3');
  await expect(page).toHaveURL(/\/projects\/3$/);
});
