import { test, expect } from '@playwright/test';

for (const source of ['GitHub', 'ZIP']) {
  test(`${source} import prevents overlapping submissions and allows retry after failure`, async ({ page }) => {
    const requests = [];
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const archive = {
      name: 'fixture.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from('intercepted upload fixture'),
    };
    // Hold the HTTP response to exercise pending UI state without cloning
    // external repositories or extracting the synthetic upload contents.
    await page.route(/\/api\/(analyze|upload)$/, async route => {
      requests.push(route.request().url());
      await held;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Import fixture unavailable; try again.' }),
      });
    });
    await page.goto('/');
    const url = page.getByPlaceholder('https://github.com/owner/repository');
    const upload = page.locator('input[type=file]');
    await url.fill('https://github.com/example/repository');
    if (source === 'GitHub') {
      await url.press('Enter');
    } else {
      await upload.setInputFiles(archive);
    }
    await expect.poll(() => requests.length).toBe(1);
    try {
      // The keyboard path used to bypass the disabled Analyze button.
      await url.press('Enter');
      await url.press('Enter');
      expect(requests).toHaveLength(1);
      await expect(upload).toBeDisabled();
      await expect(page.getByRole('button', { name: /Analyze repository|Cloning & indexing/ })).toBeDisabled();
      expect(requests).toHaveLength(1);
    } finally {
      release();
    }
    await expect(page.locator('.error')).toContainText('Import fixture unavailable');
    await expect(upload).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Analyze repository' })).toBeEnabled();
    // Retry either import method after the failure; the guard must be released.
    if (source === 'GitHub') {
      await url.press('Enter');
    } else {
      await upload.setInputFiles(archive);
    }
    await expect.poll(() => requests.length).toBe(2);
    await expect(page.locator('.error')).toContainText('Import fixture unavailable');
  });
}
