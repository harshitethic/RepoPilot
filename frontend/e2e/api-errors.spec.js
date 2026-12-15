import { test, expect } from '@playwright/test';

test('real FastAPI URL validation shows an actionable message and permits retry', async ({ page }) => {
  await page.goto('/');
  const url = page.getByPlaceholder('https://github.com/owner/repository');
  await url.fill('short');
  const response = page.waitForResponse(r => r.url().endsWith('/api/analyze'));
  await page.getByRole('button', { name: 'Analyze repository' }).click();
  expect((await response).status()).toBe(422);
  await expect(page.locator('.error')).toContainText('String should have at least 10 characters');
  await expect(page.locator('.error')).not.toContainText('[object Object]');
  await expect(page.getByRole('button', { name: 'Analyze repository' })).toBeEnabled();
  // A second invalid input reaches the real validator without a network clone.
  await url.fill('x'.repeat(501));
  await url.press('Enter');
  await expect(page.locator('.error')).toContainText('String should have at most 500 characters');
});

test('ZIP validation reports messages without rendering echoed input or metadata', async ({ page }) => {
  await page.route('**/api/upload', route => route.fulfill({
    status: 422,
    contentType: 'application/json',
    body: JSON.stringify({ detail: [
      { loc: ['body', 'file'], msg: 'A ZIP archive is required', input: 'private-fixture-content', ctx: { internal: 'fixture-metadata' } },
      { msg: 'Choose a different file' },
    ] }),
  }));
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({
    name: 'fixture.zip', mimeType: 'application/zip', buffer: Buffer.from('intercepted fixture'),
  });
  await expect(page.locator('.error')).toContainText('A ZIP archive is required');
  await expect(page.locator('.error')).toContainText('Choose a different file');
  await expect(page.locator('.error')).not.toContainText('private-fixture-content');
  await expect(page.locator('.error')).not.toContainText('fixture-metadata');
  await expect(page.locator('input[type=file]')).toBeEnabled();
});
