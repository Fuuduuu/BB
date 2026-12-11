import { expect, test, type Page } from '@playwright/test';
import { bounds, canvas, createBoard, photo } from './photo-flow-helpers';

const question = 'Milline tähis plaadil viitab maale (GND)?';
const place = 'Vaata märgitud komponenti.';
const answer = 'J1.2 on toitepistiku − jalg. Ava selle võrgusilt ja vali „Maandus“.';
const reflection = 'Miks peab multimeetri must sond olema maandusklemmil?';
const teacher = (page: Page) => page.getByRole('region', { name: 'Järgmine samm', exact: true });
const header = (page: Page) => teacher(page).getByRole('button', { expanded: true });
const next = (page: Page) =>
  teacher(page).getByRole('button', { name: 'Järgmine samm', exact: true }).click();

async function capturePair(page: Page, state: string) {
  await page.mouse.move(8, 3);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await expect(photo(page)).toBeInViewport();
  await expect(teacher(page)).toBeInViewport();
  const tabs = page.getByRole('tab', { name: 'Plaat', exact: true });
  const panel = await bounds(teacher(page));
  expect(panel.y + panel.height).toBeLessThanOrEqual((await bounds(tabs)).y + 1);
  // A single UI session retains identical lesson, photo geometry and selection in each pair.
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
      .toBe(theme);
    await page.screenshot({
      path: 'output/playwright/m4-3a/' + state + '-' + theme + '.png',
      animations: 'disabled',
    });
  }
}

async function placeHeader(page: Page) {
  const panel = teacher(page);
  await panel.getByRole('button', { name: 'Ava Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('searchbox').fill('Pinnirida');
  await library.getByRole('button', { name: 'Pinnirida 1×N', exact: true }).click();
  await library.getByLabel('Jalgu', { exact: true }).fill('2');
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  // Centre between the two drilled pads of J1 on the bundled 1200 × 760 photo.
  const at = await photo(page).evaluate((node) => {
    const at = new DOMPoint(236, 325).matrixTransform((node as SVGImageElement).getScreenCTM()!);
    return { x: at.x, y: at.y };
  });
  await canvas(page).focus();
  await page.mouse.move(at.x, at.y);
  await page.keyboard.press('r');
  await page.mouse.click(at.x, at.y);
  await expect(canvas(page).locator('[data-layer="components.pins"] [data-pin]')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Plaat', exact: true }).click();
}

test.use({ viewport: { width: 1500, height: 930 }, colorScheme: 'light' });

test('guide_card_visual_states_in_both_themes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T08:30:00Z'));
  await createBoard(page, 'LED ei põle');
  const panel = teacher(page);
  const progress = page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  await progress.click();
  await panel.getByRole('button', { name: 'Salvesta tööriistade valik' }).click();
  await panel.getByRole('button', { name: 'Kahjustusi ei leidnud', exact: true }).click();
  await next(page);
  await panel.getByRole('button', { name: 'Kinnitan', exact: true }).click();
  await next(page);
  await panel.getByRole('button', { name: 'Kasuta harjutusplaati' }).click();
  await expect(photo(page)).toBeVisible();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await next(page);
  await panel.getByRole('button', { name: 'Jäta vahele', exact: true }).click();
  await next(page);

  await placeHeader(page);
  await next(page);
  await panel.getByRole('button', { name: 'Ei piiksu', exact: true }).click();
  await next(page);
  await panel.getByRole('button', { name: 'Ava võrgusilt', exact: true }).click();
  const roleEditor = page.getByRole('dialog', { name: 'Võrgusilt' });
  await roleEditor.getByRole('combobox', { name: 'Roll' }).selectOption({ label: 'Maandus (GND)' });
  await roleEditor.getByRole('button', { name: 'Salvesta', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await page.getByRole('button', { name: 'Ava LED ei põle', exact: true }).click();
  await progress.click();
  await panel.getByRole('button', { name: 'Kahjustusi ei leidnud', exact: true }).click();
  await next(page);
  await panel.getByRole('button', { name: 'Kinnitan', exact: true }).click();
  for (let step = 0; step < 5; step++) await next(page);
  await expect(panel).toHaveAttribute('data-lesson', 'nets.ground');

  const mark = canvas(page).locator('[data-layer="guide.target"]');
  await expect(mark).toHaveAttribute('data-mark', 'confirm');
  await expect(panel.getByRole('button', { name: 'Jah, see' })).toBeVisible();
  await expect(progress).toHaveText('Õpetaja · 5/10 tehtud');
  await capturePair(page, '06-leitud-enne-tundi');

  await header(page).click();
  const collapsed = panel.getByRole('button', { expanded: false });
  await expect(collapsed).toContainText('Märgi J1 − jalg maaks.');
  await expect(panel.getByRole('list', { name: 'Kuidas' })).toBeHidden();
  await capturePair(page, '01-kitsas');
  await collapsed.press('Enter');

  await expect(panel.getByRole('list', { name: 'Kuidas' })).toBeVisible();
  await capturePair(page, '02-kuidas-tais');
  await panel.getByRole('button', { name: 'Näita vihjet', exact: true }).click();
  await expect(panel.getByText(question, { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Näita kohta', exact: true }).click();
  await expect(mark).toHaveAttribute('data-mark', 'area');
  await panel.getByRole('button', { name: 'Näita vastust', exact: true }).click();
  await expect(mark).toHaveAttribute('data-mark', 'target');
  for (const hint of [question, place, answer])
    await expect(panel.getByText(hint, { exact: true })).toBeVisible();
  await expect(progress).toHaveText('Õpetaja · 5/10 tehtud');
  await capturePair(page, '05-vihjeredel-lopuni');

  await panel.getByRole('button', { name: 'Jah, see' }).click();
  await expect(progress).toHaveText('Õpetaja · 6/10 tehtud');
  await expect(panel.getByText(reflection, { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Näita vastust', exact: true }).click();
  await expect(
    panel.getByText(
      'Tekitame skeemile maanduse rajad kasutades piiksu režiimi. Punase sondiga puuduta plaadil erinevaid ühendusi ning piiksu korral märgi need maanduseks.',
      { exact: true },
    ),
  ).toBeVisible();
  await capturePair(page, '08-tehtud-ja-motle');
});
