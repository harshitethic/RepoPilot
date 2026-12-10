import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

async function openSearch(page) {
  const buffer = execFileSync(process.env.REPOPILOT_PYTHON || 'python3', ['-c',
    'import io,sys,zipfile; b=io.BytesIO(); z=zipfile.ZipFile(b,"w"); z.writestr("src/example.py","def searchable_marker():\\n    return 1\\n"); z.close(); sys.stdout.buffer.write(b.getvalue())',
  ]);
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'search.zip', mimeType: 'application/zip', buffer });
  await expect(page.getByText('indexed files', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Code Search' }).click();
  return page.getByPlaceholder('Search functions, variables, routes, imports...');
}

test('real search distinguishes no matches from idle and clears results when edited', async ({ page }) => {
  const input = await openSearch(page);
  await input.fill('missing_marker');
  await input.press('Enter');
  await expect(page.getByRole('status')).toHaveText('No matches found for "missing_marker".');
  await input.fill('searchable_marker');
  await input.press('Enter');
  await expect(page.locator('.result').first()).toContainText('src/example.py');
  await input.fill('');
  await expect(page.locator('.result')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('Search the indexed source code.');
});

for (const outcome of ['success', 'error']) {
  test(`editing the query ignores a delayed ${outcome} and permits a new search`, async ({ page }) => {
    const input = await openSearch(page);
    let release;
    const held = new Promise(resolve => { release = resolve; });
    let captured;
    const started = new Promise(resolve => { captured = resolve; });
    await page.route('**/api/search', async route => {
      if (route.request().postDataJSON().query !== 'old_query') return route.continue();
      captured();
      await held;
      await route.fulfill({
        status: outcome === 'success' ? 200 : 503,
        contentType: 'application/json',
        body: JSON.stringify(outcome === 'success'
          ? { results: [{ path: 'old.py', line: 1, text: 'stale old_query result' }] }
          : { detail: 'Stale search error' }),
      });
    });
    await input.fill('old_query');
    await input.press('Enter');
    await started;
    const response = page.waitForResponse(r => r.url().endsWith('/api/search'));
    await input.fill('searchable_marker');
    release();
    await (await response).finished();
    // Let fetch handlers and React rendering settle after delivering the reply.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.locator('.result')).toHaveCount(0);
    await expect(page.locator('.error')).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveText('Search the indexed source code.');
    await input.press('Enter');
    await expect(page.locator('.result').first()).toContainText('searchable_marker');
  });
}

test('pending search is announced and a current error can be retried', async ({ page }) => {
  const input = await openSearch(page);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/search', async route => {
    await held;
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Search temporarily unavailable' }) });
  });
  await input.fill('searchable_marker');
  await input.press('Enter');
  try {
    await expect(page.getByRole('status')).toHaveText('Searching source code…');
  } finally {
    release();
  }
  await expect(page.locator('.error')).toContainText('Search temporarily unavailable');
  await expect(page.getByRole('status')).toHaveText('Search failed. Try again.');
  await page.unroute('**/api/search');
  await input.press('Enter');
  await expect(page.locator('.result').first()).toContainText('searchable_marker');
  await expect(page.locator('.error')).toHaveCount(0);
});
