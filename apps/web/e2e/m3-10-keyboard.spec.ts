import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { clickBoardPin, fixture, press, view } from './full-flow-drawing';
import { canvasViewport, center, createBoard } from './photo-flow-helpers';

async function prepareMeasurement(page: Page, name: string) {
  await createBoard(page, name);
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('button', { name: 'QFP', exact: true }).click();
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  const at = await center(canvasViewport(page));
  await page.mouse.click(at.x, at.y);
  await page.keyboard.press('Escape');
  const pads = page.locator('[data-layer="components.pins"] [data-component]');
  await expect(pads.locator('[data-pin]')).toHaveCount(44);
  const id = (await pads.getAttribute('data-component'))!;

  await clickBoardPin(page, id, '43');
  await page.keyboard.down('Shift');
  await clickBoardPin(page, id, '44');
  await page.keyboard.up('Shift');
  await page.keyboard.press('c');
  await page.getByRole('tab', { name: 'Võrgud', exact: true }).click();
  const nets = page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
  await nets.getByRole('button', { name: / · 2 liiget$/ }).click();
  const ground = nets.getByRole('button', { name: 'GND', exact: true });
  await ground.click();
  await expect(ground).toHaveAttribute('aria-pressed', 'true');

  await clickBoardPin(page, id, '1');
  await page.keyboard.press('m');
  const block = page.getByRole('region', { name: 'Mõõda', exact: true });
  await block.getByRole('button', { name: 'Vali musta sondi jalg' }).click();
  await clickBoardPin(page, id, '44');
  const red = block.getByRole('group', { name: 'Punane sond', exact: true });
  const black = block.getByRole('group', { name: 'Must sond', exact: true });
  await expect(red).toContainText('U1.1');
  await expect(black).toContainText('U1.44');
  await block.getByRole('combobox', { name: 'Toide' }).selectOption('on');
  const field = block.getByRole('textbox', { name: 'Pinge', exact: true });
  await field.focus();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  const project = await fixture(page, name);
  const pin = (p: string) => ({ c: id, p, uid: project.uid('U1', p) });
  return { red, black, field, pin, saved: project.saved };
}

test('twenty_voltages_keyboard_only', async ({ page }) => {
  const { field, red, pin, saved } = await prepareMeasurement(page, 'Kahekümne jala pinge');
  for (let number = 1; number <= 20; number++) {
    await expect(red.getByText('U1.' + number, { exact: true })).toBeVisible();
    await expect(field).toBeFocused();
    await page.keyboard.type(number + ',25');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Alt+ArrowDown');
  }
  await expect(red.getByText('U1.21', { exact: true })).toBeVisible();
  const expected = Array.from({ length: 20 }, (_, i) => ({
    at: pin(String(i + 1)),
    ref: pin('44'),
    mode: 'voltage',
    value: i + 1.25,
    power: 'on',
  }));
  await expect.poll(async () => (await saved()).measurements).toMatchObject(expected);
});

test('measure_state_survives_tool_tab_and_view_switch', async ({ page }) => {
  const { field, red, black, pin, saved } = await prepareMeasurement(page, 'Sondid ja mustand');
  await page.keyboard.type('1,5');
  await page.keyboard.press('Enter');
  await page.keyboard.type('3,26');
  async function expectDraft() {
    await expect(red.getByText('U1.1', { exact: true })).toBeVisible();
    await expect(black.getByText('U1.44', { exact: true })).toBeVisible();
    await expect(field).toHaveValue('3,26');
  }

  await press(page, 'b');
  await expect(page.getByText('Klõpsa jalal, kus on must sond', { exact: true })).toBeVisible();
  await expectDraft();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
  const measurements = page.getByRole('tabpanel', { name: 'Mõõtmised', exact: true });
  const filter = measurements.getByRole('combobox', { name: 'Hinnang', exact: true });
  await filter.selectOption({ label: 'Kahtlased' });
  await expect(measurements.getByText('Filtrile vastavaid mõõtmisi pole.')).toBeVisible();
  await expectDraft();
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  await expectDraft();
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
  await expect(filter.locator('option:checked')).toHaveText('Kahtlased');
  await view(page, 'Skeem');
  await expectDraft();
  await view(page, 'Plaat');
  await expectDraft();

  await field.focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(red.getByText('U1.2', { exact: true })).toBeVisible();
  await expect(field).toHaveValue('');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await saved()).measurements).toHaveLength(1);
  await page.keyboard.type('2,15');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Alt+ArrowUp');
  await expectDraft();
  await expect
    .poll(async () => (await saved()).measurements)
    .toMatchObject([
      { at: pin('1'), ref: pin('44'), mode: 'voltage', value: 1.5 },
      { at: pin('2'), ref: pin('44'), mode: 'voltage', value: 2.15 },
    ]);
});
