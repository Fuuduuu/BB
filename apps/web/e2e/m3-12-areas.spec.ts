import { expect, test, type Page } from '@playwright/test';
import { press } from './full-flow-drawing';
import { bounds, canvas, createBoard, dropPhoto, photo } from './photo-flow-helpers';

async function damagedBoardPhoto(page: Page) {
  const png = await page.evaluate(() => {
    const image = document.createElement('canvas');
    image.width = 800;
    image.height = 520;
    const ctx = image.getContext('2d')!;
    ctx.fillStyle = '#224e42';
    ctx.fillRect(0, 0, image.width, image.height);
    for (let row = 0; row < 6; row++) {
      const y = 110 + row * 50;
      ctx.strokeStyle = '#57836b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(100, y);
      ctx.lineTo(220, y);
      ctx.lineTo(260, y + 24);
      ctx.lineTo(685, y + 24);
      ctx.stroke();
      ctx.fillStyle = '#c9bea6';
      ctx.fillRect(95, y - 6, 20, 12);
      ctx.fillRect(682, y + 18, 20, 12);
    }
    const scorch = ctx.createRadialGradient(420, 242, 12, 420, 242, 74);
    scorch.addColorStop(0, '#30231b');
    scorch.addColorStop(0.5, '#533829');
    scorch.addColorStop(1, 'rgba(80, 52, 33, 0)');
    ctx.fillStyle = scorch;
    ctx.fillRect(340, 162, 160, 160);
    ctx.fillStyle = '#bdb8a7';
    ctx.fillRect(384, 232, 72, 20);
    ctx.fillStyle = '#282623';
    ctx.fillRect(394, 229, 52, 26);
    return image.toDataURL('image/png').split(',')[1]!;
  });
  return {
    name: 'sunteetiline-remondiplaat.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  };
}

test('damage_area_and_log_flow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption('dark');
  await createBoard(page, 'Toiteplaadi remondilogi');
  await dropPhoto(page, canvas(page), await damagedBoardPhoto(page));
  await expect(photo(page)).toBeVisible();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(canvas(page)).toHaveCSS('transform', 'none');
  const frame = await bounds(photo(page));
  const at = (x: number, y: number) => ({
    x: frame.x + (x * frame.width) / 800,
    y: frame.y + (y * frame.height) / 520,
  });
  const clear = at(145, 75);
  await page.mouse.click(clear.x, clear.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Märgi remont…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Märgi remont' });
  await dialog.getByRole('combobox', { name: 'Toiming' }).selectOption({ label: 'Puhastatud' });
  await dialog.getByRole('textbox', { name: 'Märkus' }).fill('Eemaldatud tahm');
  await dialog.getByRole('combobox', { name: 'Mõju' }).selectOption({ label: 'Kogu plaat' });
  await dialog.getByRole('button', { name: 'Salvesta' }).click();

  await press(page, 'x');
  const start = at(339, 163);
  const end = at(501, 321);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 6 });
  await page.mouse.up();
  const area = canvas(page).locator('[data-layer="repair.areas"]');
  await expect(area.locator('rect[data-area]')).toBeVisible();
  const properties = page.getByRole('complementary', { name: 'Omadused', exact: true });
  const note = properties.getByRole('textbox', { name: 'Märkus', exact: true });
  await note.fill('põlenud');
  await note.press('Enter');
  await expect(area.getByText('põlenud', { exact: true })).toBeVisible();
  await press(page, 'Escape');
  await page.mouse.click(clear.x, clear.y);
  await expect(note).toHaveCount(0);

  await page.getByRole('tab', { name: 'Logi', exact: true }).click();
  const log = page.getByRole('tabpanel', { name: 'Logi' });
  await expect(page.getByText('1 remonti · 1 ala', { exact: true })).toBeVisible();
  await expect(log.getByText('Puhastatud', { exact: true })).toBeVisible();
  await expect(log.getByText('Eemaldatud tahm', { exact: true })).toBeVisible();
  await expect(log.getByText('Kogu plaat', { exact: true })).toBeVisible();
  await log.getByRole('button', { name: /põlenud/i }).click();
  await expect(note).toHaveValue('põlenud');
  await expect(properties.getByRole('button', { name: 'Eemalda ala' })).toBeVisible();
  await expect(log.getByText('Ristkülik', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.mouse.move(8, 8);
  await page.screenshot({ path: 'output/playwright/m3-12/areas-dark.png', animations: 'disabled' });
});
