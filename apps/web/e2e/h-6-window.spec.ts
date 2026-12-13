import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1093, height: 614 }, deviceScaleFactor: 1.25 });

test('workbench_fits_minimum_window_at_125_percent', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Uus plaat' }).click();
  await page.getByRole('textbox', { name: 'Nimi', exact: true }).fill('Väike töölaud');
  await page.getByRole('button', { name: 'Alusta' }).click();
  await expect(page.getByRole('heading', { name: 'Väike töölaud' })).toBeVisible();

  const pageSize = await page.evaluate(() => {
    const { scrollHeight, scrollWidth, clientHeight, clientWidth } = document.documentElement;
    return { scrollHeight, scrollWidth, clientHeight, clientWidth };
  });
  expect.soft(pageSize.scrollHeight).toBeLessThanOrEqual(pageSize.clientHeight);
  expect.soft(pageSize.scrollWidth).toBeLessThanOrEqual(pageSize.clientWidth);

  await expect(page.locator('.pcbk-topbar')).toBeInViewport({ ratio: 1 });
  const selectedTab = page.getByRole('tab', { name: 'Valitud' });
  await expect(selectedTab).toBeInViewport({ ratio: 1 });
  await selectedTab.click();
  await expect(selectedTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.pcbk-canvas')).toBeInViewport({ ratio: 1 });

  const desktop = JSON.parse(
    await readFile(new URL('../../desktop/src-tauri/tauri.conf.json', import.meta.url), 'utf8'),
  );
  expect(desktop.app.windows).toContainEqual(
    expect.objectContaining({ label: 'main', minWidth: 1024, minHeight: 600 }),
  );
});
