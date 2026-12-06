import { expect, test } from '@playwright/test';
import { fixture, placeSymbols, positions, schematicCanvas, view } from './full-flow-drawing';
import {
  canvas,
  canvasViewport,
  center,
  createBoard,
  openBoardList,
  openSelected,
} from './photo-flow-helpers';

test('shortcut_help_closes_and_returns_focus', async ({ page }) => {
  const name = 'Kiirklahvide katseplaat';
  await createBoard(page, name);
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('button', { name: 'SOIC', exact: true }).click();
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  const point = await center(canvasViewport(page));
  await page.mouse.click(point.x, point.y);
  await page.keyboard.press('Escape');
  await placeSymbols(page, [['U1', positions.u1]]);
  await page.keyboard.press('Escape');
  await view(page, 'Plaat');
  await openBoardList(page, 'Komponendid');
  await page.getByRole('radio', { name: /^Plaadil \(/ }).click();
  const select = page.getByRole('button', { name: 'Vali U1', exact: true });
  await select.click();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  const { saved } = await fixture(page, name);
  const before = await saved();
  expect(before.components.find(({ ref }) => ref === 'U1')?.schematic).toBeDefined();

  await openSelected(page);
  const help = page.getByRole('dialog', { name: 'Kiirklahvid', exact: true });
  for (const active of ['Plaat', 'Skeem'] as const) {
    await view(page, active);
    const surface = active === 'Plaat' ? canvas(page) : schematicCanvas(page);
    const selected = page.getByText('Omadused · U1', { exact: true });
    await expect(selected).toBeVisible();
    await surface.focus();
    await page.keyboard.press('Shift+?');
    await expect(help).toBeVisible();
    for (const name of ['Kest', 'Plaat', 'Skeem', 'Mõõtmine']) {
      await expect(help.getByRole('heading', { name, exact: true })).toBeVisible();
    }
    const quick = help
      .getByRole('listitem')
      .filter({ has: page.getByText('Kiirühendus', { exact: true }) });
    await expect(quick).toHaveCount(1);
    await expect(quick).toContainText('Plaat ja skeem');
    await expect(
      help
        .getByRole('region', { name: active, exact: true })
        .getByText('Kiirühendus', { exact: true }),
    ).toBeVisible();
    const measure = help.getByRole('region', { name: 'Mõõtmine', exact: true });
    const resistance = measure
      .getByRole('listitem')
      .filter({ has: page.getByText('Takistus', { exact: true }) });
    await expect(resistance).toContainText('Alt+2');
    await expect(measure.getByText('Enter', { exact: true })).toHaveCount(2);
    if (active === 'Plaat') {
      await page.screenshot({ path: 'output/playwright/m3-13/help.png', animations: 'disabled' });
    }
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();
    await expect(surface).toBeFocused();
    await expect(selected).toBeVisible();
  }
  const viewButton = page
    .getByRole('group', { name: 'Vaade', exact: true })
    .getByRole('button', { name: 'Skeem', exact: true });
  await viewButton.focus();
  await page.keyboard.press('?');
  await help.getByRole('button', { name: 'Sulge', exact: true }).click();
  await expect(help).toBeHidden();
  await expect(viewButton).toBeFocused();
  await schematicCanvas(page).focus();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Käsud' }).getByRole('combobox');
  await search.press('?');
  await expect(search).toHaveValue('?');
  await expect(help).toBeHidden();
  await search.press('Escape');
  expect(await saved()).toEqual(before);
});
