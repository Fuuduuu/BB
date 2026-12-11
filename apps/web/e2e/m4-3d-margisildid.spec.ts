import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type Theme = 'Hele' | 'Tume';
type Box = { x: number; y: number; width: number; height: number };
type LabeledBox = Box & { text: string };

test.use({ viewport: { width: 1600, height: 900 } });

const canvas = (page: Page) => page.getByRole('main', { name: 'Plaat' });
const guide = (page: Page) => page.getByRole('region', { name: 'Järgmine samm' });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const guideButton = (page: Page, name: string) =>
  guide(page).getByRole('button', { name, exact: true });
const next = (page: Page) => guideButton(page, 'Järgmine samm').click();

async function place(page: Page, part: string, x: number, y: number, quarterTurns: number) {
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Otsi korpust' }).fill(part);
  await button(page, part).click();
  if (part === 'Pinnirida 1×N') await page.getByRole('textbox', { name: 'Jalgu' }).fill('2');
  await button(page, 'Paiguta').click();
  await canvas(page).getByRole('img', { name: 'Plaat' }).focus();
  for (let turn = 0; turn < quarterTurns; turn++) await page.keyboard.press('r');
  const photo = await canvas(page).locator('image').boundingBox();
  if (!photo) throw new Error('Harjutusfoto puudub');
  await page.mouse.click(photo.x + photo.width * x, photo.y + photo.height * y);
  await button(page, 'Lõpeta paigutamine').click();
}

async function openPracticeMeasurement(page: Page, theme: Theme) {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption({ label: theme });
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Harjutusplaat');
  await button(page, 'Alusta').click();
  await page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ }).click();
  const tools = guideButton(page, 'Salvesta tööriistade valik');
  if (await tools.isVisible()) await tools.click();
  await guideButton(page, 'Kahjustusi ei leidnud').click();
  await next(page);
  await guideButton(page, 'Kinnitan').click();
  await next(page);
  await guideButton(page, 'Kasuta harjutusplaati').click();
  await next(page);
  await guideButton(page, 'Jäta vahele').click();
  await next(page);
  await expect(guide(page).getByText('LED ei põle, uurime miks')).toBeVisible();
  await button(page, 'Sobita').click();

  await place(page, 'Pinnirida 1×N', 0.196, 0.428, 1);
  await place(page, 'LED SMD', 0.707, 0.41, 2);
  await page.getByRole('tab', { name: 'Plaat', exact: true }).click();
  await next(page);
  await guideButton(page, 'Ei piiksu').click();
  await next(page);
  await guideButton(page, 'Ava võrgusilt').click();
  const roleEditor = page.getByRole('dialog', { name: 'Võrgusilt' });
  await roleEditor.getByRole('combobox', { name: 'Roll' }).selectOption({ label: 'Maandus (GND)' });
  await roleEditor.getByRole('button', { name: 'Salvesta', exact: true }).click();
  await next(page);

  for (let increment = 0; increment < 2; increment++) await button(page, 'Suurenda').click();
  await guideButton(page, 'Näita vihjet').click();
  await guideButton(page, 'Näita kohta').click();
  await guideButton(page, 'Näita vastust').click();
  await guideButton(page, 'Ava Piiks').click();
  await expect(
    canvas(page).locator('[data-probe-mark=black]').getByText('MUST · J1.2'),
  ).toBeVisible();
  await expect(canvas(page).locator('[data-probe-mark=red]')).toHaveCount(0);
  const target = await padCenter(page, 'D1', '1');
  await page.mouse.click(target.x, target.y);
  await expect(
    canvas(page).locator('[data-probe-mark=red]').getByText('PUNANE · D1.1'),
  ).toBeVisible();
}

async function componentRefBoxes(page: Page) {
  return canvas(page)
    .locator('[data-layer="components.labels"] text')
    .evaluateAll((texts) =>
      texts
        .filter((text) => ['D1', 'J1'].includes(text.textContent ?? ''))
        .map((text) => ({
          text: text.textContent ?? '',
          ...text.getBoundingClientRect().toJSON(),
        })),
    ) as Promise<LabeledBox[]>;
}

async function protectedPinNumbers(page: Page) {
  return canvas(page)
    .locator('[data-layer="components.labels"] text')
    .evaluateAll((texts) => {
      const components = new Map(
        texts
          .filter((text) => ['D1', 'J1'].includes(text.textContent ?? ''))
          .map((text) => [
            text.closest('[data-component]')?.getAttribute('data-component'),
            text.textContent,
          ]),
      );
      return texts.flatMap((text) => {
        const ref = components.get(
          text.closest('[data-component]')?.getAttribute('data-component'),
        );
        const pin = text.textContent;
        if (!ref || (pin !== '1' && pin !== '2')) return [];
        return [{ text: `${ref}.${pin}`, ...text.getBoundingClientRect().toJSON() }];
      });
    }) as Promise<LabeledBox[]>;
}

function overlaps(a: Box, b: Box) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function padCenter(page: Page, reference: string, pin: '1' | '2') {
  const ref = canvas(page)
    .locator('[data-layer="components.labels"]')
    .getByText(reference, { exact: true });
  const component = await ref.evaluate((text) =>
    text.closest('[data-component]')?.getAttribute('data-component'),
  );
  const pad = await canvas(page)
    .locator(`[data-layer="components.pins"] [data-component="${component}"] [data-pin="${pin}"]`)
    .boundingBox();
  if (!pad) throw new Error(`${reference}.${pin} padjand puudub`);
  return { x: pad.x + pad.width / 2, y: pad.y + pad.height / 2 };
}

async function openMeasureMarkers(page: Page) {
  const board = canvas(page).getByRole('img', { name: 'Plaat' });
  await board.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const at = await padCenter(page, 'D1', '1');
  await page.mouse.click(at.x, at.y);
  await page.keyboard.press('m');
  const measure = page.getByRole('region', { name: 'Mõõda', exact: true });
  await measure.getByRole('combobox', { name: 'Režiim' }).selectOption({ label: 'Läbivus' });
  await measure.getByRole('button', { name: /· J1\.2$/u }).click();
  await expect(canvas(page).locator('[data-marker-label=black]')).toBeVisible();
  await expect(canvas(page).locator('[data-marker-label=red]')).toBeVisible();
}

async function expectBadgeSizeToSurviveZoom(page: Page) {
  const badgeSizes = () =>
    canvas(page)
      .locator('[data-marker-label]')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => {
            const { width, height } = node.getBoundingClientRect();
            return {
              label: node.nextElementSibling?.textContent ?? '',
              width: Number(width.toFixed(2)),
              height: Number(height.toFixed(2)),
            };
          })
          .sort((a, b) => a.label.localeCompare(b.label)),
      );
  const photo = canvas(page).locator('image');
  const before = await photo.boundingBox();
  if (!before) throw new Error('Harjutusfoto puudub');
  const sizes = await badgeSizes();
  expect(sizes).toHaveLength(4);
  const photoWidth = async () => (await photo.boundingBox())?.width ?? Number.NaN;

  await button(page, 'Vähenda').click();
  await expect.poll(photoWidth).toBeLessThan(before.width - 100);
  await expect.poll(badgeSizes).toEqual(sizes);
  await button(page, 'Suurenda').click();
  await expect.poll(photoWidth).toBeCloseTo(before.width, 1);
  await expect.poll(badgeSizes).toEqual(sizes);
}

async function panToEdge(page: Page) {
  const view = await canvas(page).boundingBox();
  if (!view) throw new Error('Plaadivaade puudub');
  const at = await padCenter(page, 'D1', '1');
  const top = Math.min(...(await componentRefBoxes(page)).map(({ y }) => y));
  await page.mouse.move(at.x, at.y);
  await page.mouse.down({ button: 'middle' });
  await page.mouse.move(view.x + view.width - 44, at.y + view.y + 3 - top, { steps: 4 });
  await page.mouse.up({ button: 'middle' });
}

async function expectClearLabels(page: Page) {
  const refs = await componentRefBoxes(page);
  const pins = await protectedPinNumbers(page);
  expect(refs.map(({ text }) => text).sort()).toEqual(['D1', 'J1']);
  expect(pins.map(({ text }) => text).sort()).toEqual(['D1.1', 'D1.2', 'J1.1', 'J1.2']);
  const labels = (await canvas(page)
    .locator('[data-marker-label]')
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        text: node.getAttribute('data-marker-label') ?? '',
        ...node.getBoundingClientRect().toJSON(),
      })),
    )) as LabeledBox[];
  expect(labels.map(({ text }) => text).sort()).toEqual(['black', 'guide', 'guide', 'red']);
  const view = await canvas(page).boundingBox();
  if (!view) throw new Error('Plaadivaade puudub');
  for (const box of [...refs, ...pins, ...labels]) {
    expect(box.x >= view.x && box.x + box.width <= view.x + view.width, box.text).toBe(true);
    expect(box.y >= view.y && box.y + box.height <= view.y + view.height, box.text).toBe(true);
    expect(box.width > 0 && box.height > 0, box.text).toBe(true);
  }
  for (const [index, label] of labels.entries()) {
    for (const obstacle of [...refs, ...pins, ...labels.slice(index + 1)]) {
      expect(overlaps(label, obstacle), `${label.text} kattub: ${obstacle.text}`).toBe(false);
    }
  }
  for (const [color, ref, pin] of [
    ['black', 'J1', '2'],
    ['red', 'D1', '1'],
  ] as const) {
    const pad = await padCenter(page, ref, pin);
    const ring = await canvas(page)
      .locator(`[data-probe-mark=${color}] circle`)
      .first()
      .boundingBox();
    if (!ring) throw new Error(`${color} sondirõngas puudub`);
    expect(ring.x + ring.width / 2).toBeCloseTo(pad.x, 1);
    expect(ring.y + ring.height / 2).toBeCloseTo(pad.y, 1);
  }
}

test('marker_labels_clear_practice_refs_and_pin_numbers', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await page.clock.setFixedTime(new Date('2026-12-07T08:30:00Z'));
  const directory = resolve(dirname(testInfo.file), '../../../output/playwright/m4-3d');
  await mkdir(directory, { recursive: true });
  const leaders = canvas(page).locator('[data-marker-leader]');

  for (const theme of ['Hele', 'Tume'] as const) {
    const themeName = theme === 'Hele' ? 'light' : 'dark';
    await test.step(`Tavaline paigutus, ${theme}`, async () => {
      await openPracticeMeasurement(page, theme);
      await expect(leaders).toHaveCount(0);
      await expectClearLabels(page);
      // Mõõda uses the same markers, with no tool menu overlaid on the canvas.
      await openMeasureMarkers(page);
      await expectBadgeSizeToSurviveZoom(page);
      await expect(leaders).toHaveCount(0);
      await expectClearLabels(page);
      await expect(page.getByRole('banner').getByRole('status')).toHaveText(/^Salvestatud/);
      await page.screenshot({
        path: resolve(directory, `ordinary-${themeName}.png`),
        animations: 'disabled',
      });
    });
    await test.step(`Juhtjoonega paigutus, ${theme}`, async () => {
      await panToEdge(page);
      await expect(leaders.first()).toBeAttached();
      const lengths = await leaders.evaluateAll((elements) =>
        elements.map((element) => {
          const line = element as SVGLineElement;
          const matrix = line.getScreenCTM();
          if (!matrix) throw new Error('Juhtjoone ekraaniteisendus puudub');
          const from = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(
            matrix,
          );
          const to = new DOMPoint(line.x2.baseVal.value, line.y2.baseVal.value).matrixTransform(
            matrix,
          );
          return Math.hypot(to.x - from.x, to.y - from.y);
        }),
      );
      for (const length of lengths) {
        expect(length).toBeGreaterThan(0);
        expect(length).toBeLessThanOrEqual(24.1);
      }
      await expectClearLabels(page);
      await expect(page.getByRole('banner').getByRole('status')).toHaveText(/^Salvestatud/);
      await page.screenshot({
        path: resolve(directory, `leader-${themeName}.png`),
        animations: 'disabled',
      });
    });
  }
});
