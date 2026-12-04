import { expect, test } from '@playwright/test';
import { fixture, press, schematicCanvas } from './full-flow-drawing';
import { canvas, canvasViewport, center, createBoard } from './photo-flow-helpers';

test('command_palette_finds_and_runs_command', async ({ page }) => {
  const name = 'Käsupaleti katseplaat';
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption('dark');
  await createBoard(page, name);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('button', { name: 'SOIC', exact: true }).click();
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  const at = await center(canvasViewport(page));
  await page.mouse.click(at.x, at.y);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  const selectU1 = page.getByRole('button', { name: 'Vali U1', exact: true });
  await selectU1.click();
  await expect(selectU1).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  const { saved } = await fixture(page, name);
  const rotation = async () =>
    (await saved()).components.find((part) => part.ref === 'U1')?.board?.rotationDeg;
  await expect.poll(rotation).toBe(0);

  const dialog = page.getByRole('dialog', { name: 'Käsud', exact: true });
  await press(page, 'Control+k');
  await expect(dialog).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
  await expect(canvas(page)).toBeFocused();
  await expect(selectU1).toHaveAttribute('aria-pressed', 'true');

  await page.keyboard.press('Control+k');
  const search = dialog.getByPlaceholder('Otsi käsku…');
  await expect(search).toBeFocused();
  await search.fill('poora +90');
  await expect(dialog.getByRole('option', { name: /Pööra \+90°/ })).toBeVisible();
  await page.screenshot({ path: 'output/playwright/m3-9/palette-dark.png' });
  await search.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(canvas(page)).toBeFocused();
  await expect.poll(rotation).toBe(90);

  await page.keyboard.press('Control+k');
  await search.fill('vaheta vaadet');
  await dialog.getByRole('option', { name: /Vaheta vaadet/ }).click();
  await expect(dialog).toBeHidden();
  await expect(schematicCanvas(page)).toBeFocused();
});
