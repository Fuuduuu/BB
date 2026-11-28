import { expect, test } from '@playwright/test';
import { bounds, createBoard } from './photo-flow-helpers';

test.use({ viewport: { width: 1440, height: 1900 } });

test('library_icons_screenshots', async ({ page }, testInfo) => {
  const name = 'Sünteetiline plaat · teegi ikoonid';
  await createBoard(page, name);
  const navigator = page.getByRole('complementary', { name: 'Navigaator', exact: true });

  for (const theme of ['light', 'dark'] as const) {
    await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
    await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption(theme);
    await page.getByRole('button', { name: 'Ava ' + name, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await navigator.getByRole('tab', { name: 'Teek', exact: true }).click();
    const library = navigator.getByRole('tabpanel', { name: 'Teek', exact: true });
    const soic = library.getByRole('button', { name: 'SOIC', exact: true });
    await soic.click();
    await expect(soic).toHaveAttribute('aria-expanded', 'true');
    const preview = library.getByRole('img', { name: 'Pealtvaade: SOIC, 8 jalga', exact: true });
    await expect(preview).toBeVisible();
    await expect(soic).toContainText('keha 3,9 · 8 jalga');
    const icon = await bounds(soic.locator('svg[data-silhouette]'));
    expect(icon.width).toBe(44);
    expect(icon.height).toBe(30);
    for (let pin = 1; pin <= 8; pin++) {
      await expect(preview.locator('text').getByText(String(pin), { exact: true })).toBeVisible();
    }
    await page.evaluate(() => document.fonts.ready);
    await library.evaluate((pane) => pane.scrollTo(0, 0));
    await expect(
      library.getByRole('button', { name: 'Takisti SMD', exact: true }),
    ).toBeInViewport();
    await expect(preview).toBeInViewport({ ratio: 1 });
    await navigator.screenshot({ path: testInfo.outputPath('library-' + theme + '.png') });
  }
});
