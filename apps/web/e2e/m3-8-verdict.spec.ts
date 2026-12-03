import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickBoardPin } from './full-flow-drawing';
import { canvas, canvasViewport, center, createBoard } from './photo-flow-helpers';

async function assignPair(page: Page, component: string, a: string, b: string, role: string) {
  await clickBoardPin(page, component, a);
  await page.keyboard.down('Shift');
  await clickBoardPin(page, component, b);
  await page.keyboard.up('Shift');
  await page.keyboard.press('c');
  await page.getByRole('tab', { name: 'Võrgud', exact: true }).click();
  const nets = page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
  await nets.getByRole('button', { name: / · 2 liiget$/ }).click();
  const chip = nets.getByRole('button', { name: role, exact: true });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await nets.getByRole('button', { name: '← Võrgud', exact: true }).click();
}

test('measure_verdict_colours_pill_on_board', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption('dark');
  await createBoard(page, 'Toitepinge kontroll');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('button', { name: 'SOIC', exact: true }).click();
  await library.getByRole('combobox', { name: 'Jalgu', exact: true }).selectOption('8');
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  const at = await center(canvasViewport(page));
  await page.mouse.click(at.x, at.y);
  await page.keyboard.press('Escape');
  const body = page.locator('[data-layer="components.bodies"] [data-component]');
  await expect(body).toHaveCount(1);
  const component = (await body.getAttribute('data-component'))!;
  await page.mouse.wheel(0, -350);
  await expect(canvas(page)).toHaveCSS('transform', 'none');
  await assignPair(page, component, '1', '8', '5V');
  await assignPair(page, component, '4', '5', 'GND');

  await clickBoardPin(page, component, '1');
  await page.keyboard.press('m');
  const measure = page.getByRole('region', { name: 'Mõõda', exact: true });
  await measure.getByRole('button', { name: 'Vali musta sondi jalg' }).click();
  await clickBoardPin(page, component, '4');
  await expect(measure.getByRole('group', { name: 'Must sond' })).toContainText('U1.4');
  await measure.getByRole('combobox', { name: 'Toide' }).selectOption('on');
  const field = measure.getByRole('textbox', { name: 'Pinge', exact: true });
  await field.fill('4,98');
  await field.press('Enter');
  const ok = canvas(page).locator('[data-reading-pill][data-verdict="ok"]');
  await expect(ok).toBeVisible();
  await expect(ok).toHaveAttribute('stroke', 'var(--ok)');

  await clickBoardPin(page, component, '8');
  await field.fill('4,2');
  await field.press('Enter');
  const low = canvas(page).locator('[data-reading-pill][data-verdict="low"]');
  await expect(low).toBeVisible();
  await expect(low).toHaveAttribute('stroke', 'var(--danger)');
  await expect(ok).toBeVisible();
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
  const list = page.getByRole('tabpanel', { name: 'Mõõtmised', exact: true });
  await expect(list.getByRole('listitem').getByText('OK', { exact: true })).toBeVisible();
  await expect(list.getByText('Madal', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.mouse.move(8, 8);
  await page.screenshot({ path: 'output/playwright/m3-8/verdict-dark.png' });
});
