import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import {
  canvas,
  center,
  createBoard,
  dropPhoto,
  photo,
  syntheticPhoto,
} from './photo-flow-helpers';

const name = 'Sünteetiline skeem · juhe ja haru';

function component(
  ref: string,
  kind: Component['kind'],
  value: string,
  center: Vec2,
  at: Vec2,
  symbol: NonNullable<Component['schematic']>['symbol'],
  footprint: Pick<NonNullable<Component['board']>, 'footprint' | 'params'>,
  pinCount = 2,
): Component {
  const id = 'cmp_' + ref.toLowerCase();
  return {
    id,
    ref,
    kind,
    value,
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    pins: Array.from({ length: pinCount }, (_, index) => ({
      id: String(index + 1),
      uid: 'pin_' + id + '_' + (index + 1),
      nc: false,
    })),
    board: {
      ...footprint,
      center,
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: { symbol, at, rot: 0, mirror: false },
  };
}

const chip = { footprint: 'chip', params: { size: '0805' } };
const components = [
  component(
    'R1',
    'resistor',
    '1 kΩ',
    { x: 200, y: 190 },
    { x: 142.24, y: 114.3 },
    'resistor',
    chip,
  ),
  component(
    'U1',
    'ic',
    'SOIC-8',
    { x: 570, y: 210 },
    { x: 246.38, y: 114.3 },
    'box',
    { footprint: 'soic', params: { pins: 8, body: 3.9 } },
    8,
  ),
  component(
    'C1',
    'capacitor',
    '100 nF',
    { x: 385, y: 390 },
    { x: 177.8, y: 187.96 },
    'capacitor',
    chip,
  ),
];

async function seedProject(page: Page) {
  await page.evaluate(
    async ({ name, components }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction('projects', 'readwrite');
          const cursor = transaction.objectStore('projects').openCursor();
          let found = false;
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return;
            const project = entry.value as { doc: BoardDoc };
            if (project.doc.name !== name) {
              entry.continue();
              return;
            }
            project.doc.components = components;
            project.doc.scale = { pxPerMm: 20, calibrated: true };
            entry.update(project);
            found = true;
          };
          transaction.oncomplete = () =>
            found ? resolve() : reject(new Error('Synthetic project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, components },
  );
}

const schematicCanvas = (page: Page) => page.locator('.pcbk-schematic-canvas svg[tabindex]');

async function clickScene(page: Page, at: Vec2) {
  const screen = await schematicCanvas(page)
    .locator('[data-scene]')
    .evaluate((scene, point) => {
      const matrix = (scene as SVGGraphicsElement).getScreenCTM();
      if (!matrix) throw new Error('Missing schematic transform');
      const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      return { x, y };
    }, at);
  await page.mouse.click(screen.x, screen.y);
}

async function clickSchematicPin(page: Page, ref: string, pin: string) {
  const line = schematicCanvas(page).locator(
    `[data-component="cmp_${ref.toLowerCase()}"] line[data-pin="${pin}"]`,
  );
  const at = await line.evaluate((element) => {
    const pinLine = element as SVGLineElement;
    return { x: pinLine.x1.baseVal.value, y: pinLine.y1.baseVal.value };
  });
  await clickScene(page, at);
}

test.use({ viewport: { width: 1440, height: 960 }, colorScheme: 'light' });

test('draw_wire_and_branch_on_schematic', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedProject(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();

  const schematic = page.getByRole('button', { name: 'Skeem', exact: true });
  const board = page.getByRole('button', { name: 'Plaat', exact: true });
  const wires = page.locator('[data-layer="connections.schematic"] [data-drawing="wire"]');
  const junction = page.locator('[data-layer="connections.schematic"] [data-junction]');
  const boardAirLines = page.locator('[data-layer="connections.airLines"] line');
  const useWire = async () => {
    await schematicCanvas(page).focus();
    await page.keyboard.press('w');
  };

  await schematic.click();
  await useWire();
  await clickSchematicPin(page, 'R1', '2');
  await clickScene(page, { x: 203.2, y: 139.7 });
  await clickSchematicPin(page, 'U1', '1');
  await expect(wires, 'W draws the R1–U1 schematic wire').toHaveCount(1);
  await expect(wires).toHaveAttribute('stroke-dasharray', '6 4');

  await useWire();
  await clickSchematicPin(page, 'C1', '1');
  await clickScene(page, { x: 177.8, y: 114.3 });
  await expect(wires).toHaveCount(3);
  await expect(junction).toHaveAttribute('data-placed', 'true');

  const anchor = await center(junction);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.wheel(0, -480);
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  await expect.poll(async () => Number.parseInt(await zoom.innerText(), 10)).toBeGreaterThan(140);
  await expect(schematicCanvas(page)).toHaveCSS('transform', 'none');
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('schematic-light.png') });

  await board.click();
  await expect(boardAirLines).toHaveCount(3);
  await expect(page.locator('[data-layer="connections.traces"] polyline')).toHaveCount(0);

  await schematic.click();
  await schematicCanvas(page).focus();
  await page.keyboard.press('Control+z');
  await expect(wires).toHaveCount(1);
  await expect(junction).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(wires).toHaveCount(0);
  await board.click();
  await expect(boardAirLines).toHaveCount(0);
});
