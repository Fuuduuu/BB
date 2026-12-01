import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { canvas, createBoard, dropPhoto, photo, syntheticPhoto } from './photo-flow-helpers';

const name = 'Sünteetiline skeem · toide ja maandus';

function component(
  ref: string,
  kind: Component['kind'],
  at: Vec2,
  symbol: NonNullable<Component['schematic']>['symbol'],
  count = 2,
): Component {
  const id = `cmp_${ref.toLowerCase()}`;
  return {
    id,
    ref,
    kind,
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: Array.from({ length: count }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: false,
    })),
    schematic: { symbol, at, rot: 0, mirror: false },
  };
}

const components = [
  component('U1', 'ic', { x: 228.6, y: 124.46 }, 'box', 8),
  component('C1', 'capacitor', { x: 167.64, y: 162.56 }, 'capacitor'),
  component('R1', 'resistor', { x: 279.4, y: 99.06 }, 'resistor'),
];

const pin = (c: string, p: string) => ({ pin: { c: `cmp_${c.toLowerCase()}`, p } });
const connections: BoardDoc['connections'] = [
  { id: 'con_ground', a: pin('U1', '4'), b: pin('C1', '1'), basis: 'assumed' },
  { id: 'con_power', a: pin('U1', '8'), b: pin('R1', '2'), basis: 'assumed' },
  {
    id: 'con_signal',
    a: pin('C1', '2'),
    b: pin('R1', '1'),
    basis: 'visual',
    schematic: {
      waypoints: [
        { x: 198.12, y: 162.56 },
        { x: 198.12, y: 99.06 },
      ],
    },
  },
];

const netLabels: BoardDoc['netLabels'] = [
  { id: 'lbl_power', anchor: pin('U1', '8'), roleId: 'rol_5v', source: 'user' },
  { id: 'lbl_input', anchor: pin('U1', '1'), name: 'Sisend', source: 'user' },
  { id: 'lbl_signal', anchor: pin('C1', '2'), name: 'Signaal', source: 'user' },
];

async function seedProject(page: Page) {
  await page.evaluate(
    async ({ name, components, connections, netLabels }) => {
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
            Object.assign(project.doc, { components, connections, netLabels });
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
    { name, components, connections, netLabels },
  );
}

const schematicCanvas = (page: Page) => page.locator('.pcbk-schematic-canvas svg[tabindex]');

async function clickSchematicPin(page: Page, componentId: string, pinId: string) {
  const locator = schematicCanvas(page).locator(
    `[data-component="${componentId}"] line[data-pin="${pinId}"]`,
  );
  const point = await locator.evaluate((element) => {
    const line = element as SVGLineElement;
    const matrix = line.getScreenCTM();
    if (!matrix) throw new Error('Missing schematic transform');
    const { x, y } = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(
      matrix,
    );
    return { x, y };
  });
  await page.mouse.click(point.x, point.y);
}

test.use({ viewport: { width: 1440, height: 960 }, colorScheme: 'light' });

test('schematic_ground_symbol', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedProject(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();

  await page.getByRole('button', { name: 'Skeem', exact: true }).click();
  const svg = schematicCanvas(page);
  const schematicLayers = svg.locator('[data-layer="nets.schematicLabels"]');
  const power = schematicLayers.locator('[data-net-symbol="power"]');
  const ground = schematicLayers.locator('[data-net-symbol="ground"]');
  const airLines = svg.locator('[data-layer="connections.schematic"] [data-drawing="air"]');
  await expect(power, 'Power role shows a symbol at each unwired pin').toHaveCount(2);
  await expect(ground).toHaveCount(0);
  await expect(airLines).toHaveCount(1);

  await svg.focus();
  await page.keyboard.press('l');
  await clickSchematicPin(page, 'cmp_u1', '4');
  const popover = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
  await expect(popover).toBeVisible();
  const netName = popover.getByRole('textbox', { name: 'Nimi', exact: true });
  await netName.fill('GND');
  await popover.getByRole('combobox', { name: 'Roll', exact: true }).selectOption('rol_gnd');
  await netName.press('Enter');
  await expect(popover).toHaveCount(0);
  await expect(ground).toHaveCount(2);
  await expect(power).toHaveCount(2);
  await expect(airLines).toHaveCount(0);
  await expect(svg.locator('polyline[data-connection="con_signal"]')).toHaveCount(1);
  await expect(schematicLayers.getByText('5V', { exact: true })).toHaveCount(2);
  await expect(schematicLayers.getByText('Sisend', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  await expect(svg).toHaveCSS('transform', 'none');
  const frame = await svg.boundingBox();
  if (!frame) throw new Error('Missing schematic viewport');
  await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
  const fittedZoom = Number.parseInt(await zoom.innerText(), 10);
  await page.mouse.wheel(0, Math.round(Math.log(fittedZoom / 170) / 0.002));
  await expect(zoom).toHaveText(/^(?:16[8-9]|17\d) %$/);
  await expect(svg).toHaveCSS('transform', 'none');
  await expect
    .poll(async () =>
      svg.locator('[data-symbol], [data-net-anchor]').evaluateAll((elements) =>
        elements.every((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          const bounds = element.closest('svg')!.getBoundingClientRect();
          return (
            left >= bounds.left &&
            right <= bounds.right &&
            top >= bounds.top &&
            bottom <= bounds.bottom
          );
        }),
      ),
    )
    .toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.mouse.move(12, 12);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({ path: testInfo.outputPath(`labels-${colorScheme}.png`) });
  }

  await svg.focus();
  await page.keyboard.press('Control+z');
  await expect(ground).toHaveCount(0);
  await expect(power).toHaveCount(2);
  await expect(airLines).toHaveCount(1);
});
