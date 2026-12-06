import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import {
  bounds,
  canvas,
  center,
  createBoard,
  dropPhoto,
  photo,
  syntheticPhoto,
} from './photo-flow-helpers';

const name = 'Sünteetiline skeem · juhtme muutmine';
const first = { x: 121.92, y: 106.68 };
const last = { x: 274.32, y: 142.24 };

function resistor(id: string, ref: string, at: Vec2): Component {
  return {
    id,
    ref,
    kind: 'resistor',
    value: '1 kΩ',
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    schematic: { symbol: 'resistor', at, rot: 0, mirror: false },
  };
}

const components = [resistor('cmp_r1', 'R1', first), resistor('cmp_r2', 'R2', last)];
const connections: BoardDoc['connections'] = [
  {
    id: 'con_edit',
    a: { pin: { c: 'cmp_r1', p: '2' } },
    b: { pin: { c: 'cmp_r2', p: '1' } },
    basis: 'assumed',
    schematic: {
      waypoints: [
        { x: 160.02, y: first.y },
        { x: 160.02, y: 124.46 },
        { x: 223.52, y: 124.46 },
        { x: 223.52, y: last.y },
      ],
    },
  },
];

async function seedProject(page: Page) {
  await page.evaluate(
    async ({ name, components, connections }) => {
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
            project.doc.connections = connections;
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
    { name, components, connections },
  );
}

const schematicCanvas = (page: Page) => page.locator('.pcbk-schematic-canvas svg[tabindex]');

function screenPoint(page: Page, at: Vec2) {
  return schematicCanvas(page)
    .locator('[data-scene]')
    .evaluate((scene, point) => {
      const matrix = (scene as SVGGraphicsElement).getScreenCTM();
      if (!matrix) throw new Error('Missing schematic transform');
      const { x, y } = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      return { x, y };
    }, at);
}

async function clickScene(page: Page, at: Vec2) {
  const { x, y } = await screenPoint(page, at);
  await page.mouse.click(x, y);
}

async function dragScene(page: Page, from: Vec2, to: Vec2) {
  const start = await screenPoint(page, from);
  const finish = await screenPoint(page, to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(finish.x, finish.y, { steps: 6 });
  await page.mouse.up();
}

function wirePoints(wire: Locator): Promise<Vec2[]> {
  return wire.evaluate((element) => {
    const { points } = element as SVGPolylineElement;
    return Array.from({ length: points.numberOfItems }, (_, index) => {
      const point = points.getItem(index);
      return { x: Number(point.x.toFixed(2)), y: Number(point.y.toFixed(2)) };
    });
  });
}

function expectOrthogonal(points: Vec2[]) {
  for (const [index, point] of points.slice(1).entries()) {
    const previous = points[index]!;
    expect(point.x === previous.x || point.y === previous.y).toBe(true);
  }
}

test.use({ viewport: { width: 1440, height: 960 }, colorScheme: 'light' });

test('edit_schematic_wire', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedProject(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();
  await page.getByRole('button', { name: 'Skeem', exact: true }).click();

  const wire = page.locator('polyline[data-drawing="wire"][data-connection="con_edit"]');
  await expect(wire).toBeVisible();
  const initial = await wirePoints(wire);
  expectOrthogonal(initial);
  const middle = { x: 190.5, y: 124.46 };
  const shifted = { ...middle, y: 134.62 };
  await clickScene(page, middle);
  await dragScene(page, middle, shifted);
  await expect
    .poll(async () => (await wirePoints(wire)).slice(2, 4).map(({ y }) => y), {
      message: 'Dragging the selected middle segment shifts the segment perpendicular to itself',
    })
    .toEqual([shifted.y, shifted.y]);
  const afterSegment = await wirePoints(wire);
  expect(afterSegment[0]).toEqual(initial[0]);
  expect(afterSegment.at(-1)).toEqual(initial.at(-1));
  expectOrthogonal(afterSegment);

  const movedFirst = { ...first, y: 91.44 };
  await dragScene(page, first, movedFirst);
  await expect
    .poll(async () => (await wirePoints(wire)).slice(0, 2).map(({ y }) => y))
    .toEqual([movedFirst.y, movedFirst.y]);
  const afterSymbol = await wirePoints(wire);
  expect(afterSymbol.slice(2)).toEqual(afterSegment.slice(2));
  expectOrthogonal(afterSymbol);

  await clickScene(page, shifted);
  const handle = page.locator('[data-schematic-segment-handle="con_edit:2"]');
  await expect(handle).toBeVisible();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const { width } = await bounds(schematicCanvas(page).locator('..'));
  // Fit uses 90% of the visible width, about 1136 px with the left panel and no right inset.
  // At 96 dpi the 420 mm sheet is 100% at 420 × 96 / 25.4 px, so fit is about 64%.
  const fitLimit = Math.ceil(((0.9 * width) / (420 * (96 / 25.4))) * 100);
  const zoomPercent = async () => Number.parseInt(await zoom.innerText(), 10);
  await expect.poll(zoomPercent).toBeLessThanOrEqual(fitLimit);
  await expect(schematicCanvas(page)).toHaveCSS('transform', 'none');
  const anchor = await center(handle);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.wheel(0, Math.round(Math.log((await zoomPercent()) / 100) / 0.002));
  await expect(zoom).toHaveText(/^(?:9\d|10\d|11\d) %$/);
  await expect(schematicCanvas(page)).toHaveCSS('transform', 'none');
  const symbols = page.locator('[data-layer="schematic.symbols"] [data-symbol]');
  await expect
    .poll(async () => {
      const frame = await schematicCanvas(page).boundingBox();
      const bounds = await symbols.evaluateAll((elements) =>
        elements.map((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      );
      return (
        frame &&
        bounds.length === 2 &&
        bounds.every(
          ({ left, right, top, bottom }) =>
            left >= frame.x &&
            right <= frame.x + frame.width &&
            top >= frame.y &&
            bottom <= frame.y + frame.height,
        )
      );
    })
    .toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.mouse.move(12, 12);
  await page.screenshot({ path: testInfo.outputPath('schematic-light.png') });

  await schematicCanvas(page).focus();
  await page.keyboard.press('Control+z');
  await expect.poll(() => wirePoints(wire)).toEqual(afterSegment);
  await page.keyboard.press('Control+z');
  await expect.poll(() => wirePoints(wire)).toEqual(initial);
});
