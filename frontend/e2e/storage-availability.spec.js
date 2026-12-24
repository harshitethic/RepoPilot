import { test, expect } from '@playwright/test';

for (const failure of ['access', 'read', 'write']) {
  test(`repository form stays usable when browser storage ${failure} fails`, async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.addInitScript(kind => {
      if (kind === 'access') {
        Object.defineProperty(window, 'localStorage', {
          get() { throw new DOMException('Storage blocked by browser policy', 'SecurityError'); },
        });
      } else {
        Object.defineProperty(Storage.prototype, kind === 'read' ? 'getItem' : 'setItem', {
          value() { throw new DOMException('Storage unavailable', kind === 'read' ? 'SecurityError' : 'QuotaExceededError'); },
        });
      }
    }, failure);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Analyze repository' })).toBeVisible();
    await page.getByPlaceholder('https://github.com/owner/repository').fill('short');
    await page.getByRole('button', { name: 'Analyze repository' }).click();
    await expect(page.locator('.error')).toContainText('String should have at least 10 characters');
    // Changing the optional preference must not tear down the application.
    await page.locator('header button.icon').click();
    await expect(page.locator('.app')).toHaveClass('app dark');
    await page.locator('header button.icon').click();
    await expect(page.locator('.app')).toHaveClass('app');
    await expect(page.getByRole('button', { name: 'Analyze repository' })).toBeEnabled();
    expect(pageErrors).toEqual([]);
  });
}

test('stored preference is restored and subsequent changes persist when storage works', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rp-dark', '1'));
  await page.reload();
  await expect(page.locator('.app')).toHaveClass('app dark');
  await page.locator('header button.icon').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('rp-dark'))).toBe('0');
  await page.reload();
  await expect(page.locator('.app')).toHaveClass('app');
});
