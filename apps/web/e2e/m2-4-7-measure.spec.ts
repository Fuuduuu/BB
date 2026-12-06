import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component } from '@pcbk/domain';
import {
  canvas,
  center,
  createBoard,
  dropPhoto,
  photo,
  syntheticPhoto,
} from './photo-flow-helpers';

const name = 'Sünteetiline plaat · mõõtmine skeemilt';
const component: Component = {
  id: 'cmp_u1',
  ref: 'U1',
  kind: 'ic',
  value: 'SOIC-8',
  marking: '',
  note: '',
  identified: true,
  dnp: false,
  pins: Array.from({ length: 8 }, (_, index) => ({
    id: String(index + 1),
    uid: `pin_u1_${index + 1}`,
    nc: false,
  })),
  board: {
    footprint: 'soic',
    params: { pins: 8, body: 3.9 },
    center: { x: 360, y: 240 },
    side: 'top',
    rotationDeg: 0,
    scaleX: 1,
    scaleY: 1,
    customPads: {},
  },
  schematic: { symbol: 'box', at: { x: 203.2, y: 139.7 }, rot: 0, mirror: false },
};

async function storedMeasurements(page: Page, seed?: Component) {
  return page.evaluate(
    async ({ name, seed }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise<BoardDoc['measurements']>((resolve, reject) => {
          const transaction = db.transaction('projects', seed ? 'readwrite' : 'readonly');
          const cursor = transaction.objectStore('projects').openCursor();
          let measurements: BoardDoc['measurements'] | undefined;
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return;
            const project = entry.value as { doc: BoardDoc };
            if (project.doc.name !== name) {
              entry.continue();
              return;
            }
            if (seed) {
              project.doc.components = [seed];
              entry.update(project);
            }
            measurements = project.doc.measurements;
          };
          transaction.oncomplete = () =>
            measurements ? resolve(measurements) : reject(new Error('Synthetic project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, seed },
  );
}

const schematicCanvas = (page: Page) => page.locator('.pcbk-schematic-canvas svg[tabindex]');

async function clickSchematicPin(page: Page, pinId: string) {
  const locator = schematicCanvas(page).locator(
    `[data-component="cmp_u1"] line[data-pin="${pinId}"]`,
  );
  const readPoint = () =>
    locator.evaluate(async (element) => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const line = element as SVGLineElement;
      const matrix = line.getScreenCTM();
      if (!matrix) throw new Error('Missing schematic transform');
      const { x, y } = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(
        matrix,
      );
      return { x, y };
    });
  let point = await readPoint();
  await expect
    .poll(async () => {
      const next = await readPoint();
      const stable = point.x === next.x && point.y === next.y;
      point = next;
      return stable;
    })
    .toBe(true);
  await page.mouse.click(point.x, point.y);
}

test.use({ viewport: { width: 1440, height: 960 }, colorScheme: 'light' });

test('measure_from_schematic', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await storedMeasurements(page, component);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();

  const bar = page.getByRole('banner');
  const board = bar.getByRole('button', { name: 'Plaat', exact: true });
  const schematic = bar.getByRole('button', { name: 'Skeem', exact: true });
  const measure = page.getByRole('region', { name: 'Mõõda', exact: true });
  const voltage = measure.getByRole('textbox', { name: 'Pinge', exact: true });
  const pinTitle = (pinId: string) =>
    page
      .getByRole('tabpanel', { name: 'Valitud', exact: true })
      .getByRole('heading', { name: `U1.${pinId}`, exact: true });

  await schematic.click();
  await clickSchematicPin(page, '3');
  await bar.getByRole('button', { name: 'Peida navigaator', exact: true }).click();
  await clickSchematicPin(page, '2');
  await expect(bar.getByRole('button', { name: 'Näita navigaatorit', exact: true })).toBeVisible();
  await schematicCanvas(page).focus();
  await page.keyboard.press('m');
  await expect(measure, 'M opens measurement for the selected schematic pin').toBeVisible();
  await expect(voltage).toBeFocused();
  await expect(pinTitle('2')).toBeVisible();

  await measure.getByRole('button', { name: 'Vali musta sondi jalg', exact: true }).click();
  await clickSchematicPin(page, '1');
  await expect(pinTitle('2')).toBeVisible();
  await expect(measure.getByText('U1.1', { exact: true })).toBeVisible();

  await board.click();
  await voltage.fill('3,26');
  for (const view of [schematic, board]) {
    await view.click();
    await expect(pinTitle('2')).toBeVisible();
    await expect(measure.getByText('U1.1', { exact: true })).toBeVisible();
    await expect(voltage).toHaveValue('3,26');
  }

  await schematic.click();
  await clickSchematicPin(page, '3');
  await expect(pinTitle('3')).toBeVisible();
  await expect(voltage).toHaveValue('');
  expect(await storedMeasurements(page)).toHaveLength(0);
  await clickSchematicPin(page, '2');
  await expect(voltage).toHaveValue('3,26');
  await voltage.press('Enter');
  await expect
    .poll(() => storedMeasurements(page))
    .toEqual([
      expect.objectContaining({
        mode: 'voltage',
        value: 3.26,
        at: { c: 'cmp_u1', p: '2', uid: 'pin_u1_2' },
        ref: { c: 'cmp_u1', p: '1', uid: 'pin_u1_1' },
      }),
    ]);

  const svg = schematicCanvas(page);
  const marks = svg.locator('[data-layer="measurements.schematicMarks"]');
  await expect(marks.locator('circle[data-measured-pin="pin_u1_2"]')).toBeVisible();
  await expect(marks.locator('circle[data-black-probe="pin_u1_1"]')).toBeVisible();
  await expect(marks.getByText('Must sond', { exact: true })).toBeVisible();
  const symbol = svg.locator('[data-symbol][data-component="cmp_u1"]');
  const anchor = await center(symbol);
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const originalZoom = Number.parseInt(await zoom.innerText(), 10);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.wheel(0, Math.round(Math.log(originalZoom / 310) / 0.002));
  await expect(zoom).toHaveText(/^3[01]\d %$/);
  await expect(svg).toHaveCSS('transform', 'none');
  await expect
    .poll(async () =>
      symbol.evaluate((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const frame = element.closest('svg')!.getBoundingClientRect();
        return (
          left >= frame.left && right <= frame.right && top >= frame.top && bottom <= frame.bottom
        );
      }),
    )
    .toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.mouse.move(12, 12);
  await page.screenshot({ path: testInfo.outputPath('measure-light.png') });
});
