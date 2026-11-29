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

const name = 'Sünteetiline plaat · haru skeemil';

function part(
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
const fixture = [
  part('R1', 'resistor', '1 kΩ', { x: 200, y: 190 }, { x: 155, y: 110 }, 'resistor', chip),
  part(
    'U1',
    'ic',
    'SOIC-8',
    { x: 570, y: 210 },
    { x: 260, y: 110 },
    'box',
    { footprint: 'soic', params: { pins: 8, body: 3.9 } },
    8,
  ),
  part('C1', 'capacitor', '100 nF', { x: 385, y: 390 }, { x: 205, y: 178 }, 'capacitor', chip),
];

async function seedComponents(page: Page) {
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
            found = true;
            entry.update(project);
          };
          transaction.oncomplete = () =>
            found ? resolve() : reject(new Error('Synthetic project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, components: fixture },
  );
}

const pin = (page: Page, id: string, pinId: string) =>
  page.locator(`[data-layer="components.pins"] [data-component="${id}"] [data-pin="${pinId}"]`);

async function clickPin(page: Page, id: string, pinId: string) {
  const { x, y } = await center(pin(page, id, pinId));
  await page.mouse.click(x, y);
}

test.use({ viewport: { width: 1440, height: 960 } });

test('board_connection_appears_on_schematic', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedComponents(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();

  const useTraceTool = async () => {
    await canvas(page).focus();
    await page.keyboard.press('t');
  };
  const boardTraces = page.locator('[data-layer="connections.traces"] polyline');
  const schematic = page.getByRole('button', { name: 'Skeem', exact: true });
  const board = page.getByRole('button', { name: 'Plaat', exact: true });
  const schematicCanvas = page.locator('.pcbk-schematic-canvas svg[tabindex]');
  const schematicLayer = page.locator('[data-layer="connections.schematic"]');
  const airLines = schematicLayer.locator('[data-drawing="air"]');
  const uncertainJunction = schematicLayer.locator('[data-junction][data-placed="false"]');

  await useTraceTool();
  await clickPin(page, 'cmp_r1', '2');
  await clickPin(page, 'cmp_u1', '1');
  await expect(boardTraces).toHaveCount(1);
  await schematic.click();
  await expect(
    airLines,
    'Board trace with placed ends is an air line on the schematic',
  ).toHaveCount(1);

  await board.click();
  await useTraceTool();
  await clickPin(page, 'cmp_c1', '1');
  const a = await center(pin(page, 'cmp_r1', '2'));
  const b = await center(pin(page, 'cmp_u1', '1'));
  await page.mouse.click((a.x + b.x) / 2, (a.y + b.y) / 2);
  await expect(boardTraces).toHaveCount(3);
  await schematic.click();
  await expect(airLines).toHaveCount(3);
  await expect(uncertainJunction).toHaveCount(1);
  await expect(uncertainJunction).toHaveAttribute('fill', 'none');

  const anchor = await center(uncertainJunction);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.wheel(0, -480);
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  await expect.poll(async () => Number.parseInt(await zoom.innerText(), 10)).toBeGreaterThan(140);
  await expect(schematicCanvas).toHaveCSS('transform', 'none');
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({ path: testInfo.outputPath(`schematic-${colorScheme}.png`) });
  }

  await schematicCanvas.focus();
  await page.keyboard.press('Control+z');
  await expect(airLines).toHaveCount(1);
  await expect(uncertainJunction).toHaveCount(0);
  await board.click();
  await expect(boardTraces).toHaveCount(1);
});
