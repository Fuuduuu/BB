import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { clickBoardPin } from './full-flow-drawing';
import { canvas, createBoard, dropPhoto, openBoardList, photo } from './photo-flow-helpers';

const name = 'Sünteetiline plaat · komponendid v2';

function placed(
  ref: string,
  kind: Component['kind'],
  pinCount: number,
  center: Vec2,
  at: Vec2,
  footprint: Pick<NonNullable<Component['board']>, 'footprint' | 'params'>,
): Component {
  const id = `cmp_${ref.toLowerCase()}`;
  return {
    id,
    ref,
    kind,
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: Array.from({ length: pinCount }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: ref === 'U1' && index === 3,
    })),
    board: {
      ...footprint,
      center,
      rotationDeg: 0,
      side: 'top',
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: { symbol: 'box', at, rot: 0, mirror: false },
  };
}

function fixture(): Pick<BoardDoc, 'components' | 'connections' | 'netLabels' | 'scale'> {
  const chip = (size: '0805' | '1206') => ({ footprint: 'chip', params: { size } });
  const u1 = placed(
    'U1',
    'ic',
    8,
    { x: 380, y: 300 },
    { x: 210.82, y: 147.32 },
    {
      footprint: 'soic',
      params: { pins: 8, body: 3.9 },
    },
  );
  u1.value = 'A7';
  const r1 = placed(
    'R1',
    'resistor',
    2,
    { x: 200, y: 240 },
    { x: 182.88, y: 137.16 },
    chip('0805'),
  );
  r1.value = '10 kΩ';
  const r2 = placed(
    'R2',
    'resistor',
    2,
    { x: 240, y: 415 },
    { x: 185.42, y: 160.02 },
    chip('0805'),
  );
  r2.value = '4,7 kΩ';
  r2.board!.side = 'bottom';
  const c1 = placed(
    'C1',
    'capacitor',
    2,
    { x: 590, y: 245 },
    { x: 238.76, y: 137.16 },
    chip('1206'),
  );
  c1.value = '100 nF';
  c1.identified = false;
  const c2 = placed(
    'C2',
    'capacitor',
    2,
    { x: 590, y: 395 },
    { x: 238.76, y: 160.02 },
    chip('1206'),
  );
  c2.value = '10 µF';
  c2.dnp = true;
  const pin = (component: Component, p: string) => ({ pin: { c: component.id, p } });
  return {
    components: [u1, r1, r2, c1, c2],
    scale: { pxPerMm: 30, calibrated: false },
    connections: [
      { id: 'con_gnd', a: pin(u1, '1'), b: pin(r1, '2'), basis: 'assumed' },
      { id: 'con_5v', a: pin(u1, '8'), b: pin(c1, '1'), basis: 'assumed' },
    ],
    netLabels: [
      { id: 'lbl_gnd', anchor: pin(u1, '1'), roleId: 'rol_gnd', name: 'GND', source: 'user' },
      { id: 'lbl_5v', anchor: pin(u1, '8'), roleId: 'rol_5v', name: '5V', source: 'user' },
    ],
  };
}

async function seedBoard(page: Page) {
  await page.evaluate(
    async ({ name, seed }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction('projects', 'readwrite');
          const cursor = transaction.objectStore('projects').openCursor();
          let updated = false;
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return;
            const project = entry.value as { doc: BoardDoc };
            if (project.doc.name !== name) {
              entry.continue();
              return;
            }
            Object.assign(project.doc, seed);
            entry.update(project);
            updated = true;
          };
          transaction.oncomplete = () =>
            updated ? resolve() : reject(new Error('Synthetic v2 project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, seed: fixture() },
  );
}

async function boardPhoto(page: Page) {
  const bytes = await page.evaluate(async () => {
    const image = document.createElement('canvas');
    image.width = 800;
    image.height = 600;
    const ctx = image.getContext('2d')!;
    ctx.fillStyle = '#183f37';
    ctx.fillRect(0, 0, 800, 600);
    ctx.strokeStyle = '#2b5144';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 748, 548);
    ctx.strokeStyle = '#325b48';
    ctx.lineWidth = 5;
    for (const [x, y, endX] of [
      [120, 145, 320],
      [655, 145, 500],
      [145, 495, 325],
      [620, 495, 485],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, y);
      ctx.stroke();
      ctx.fillStyle = '#707751';
      ctx.fillRect(x - 6, y - 6, 12, 12);
    }
    ctx.fillStyle = '#152e2a';
    for (const [x, y] of [
      [54, 54],
      [746, 54],
      [54, 546],
      [746, 546],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    const blob = await new Promise<Blob>((resolve) =>
      image.toBlob((value) => resolve(value!), 'image/png'),
    );
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  return { name: 'synthetic-v2-board.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
}

async function zoomSchematic(page: Page) {
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const readZoom = async () => Number.parseInt(await zoom.innerText(), 10);
  for (let step = 0; step < 10 && (await readZoom()) < 200; step++) {
    const previous = await readZoom();
    await page.getByRole('button', { name: 'Suurenda', exact: true }).click();
    await expect.poll(readZoom).toBeGreaterThan(previous);
  }
  expect(await readZoom()).toBeGreaterThanOrEqual(200);
}

test.use({ viewport: { width: 1600, height: 1000 } });

test('component_design_v2_screenshots', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await dropPhoto(page, canvas(page), await boardPhoto(page));
  await expect(photo(page)).toBeVisible();
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const home = page.getByRole('button', { name: 'Tagasi avalehele', exact: true });
  const views = page.getByRole('group', { name: 'Vaade', exact: true });
  await expect(saved).toBeVisible();
  await home.click();
  await seedBoard(page);

  for (const theme of ['light', 'dark'] as const) {
    await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption(theme);
    await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await views.getByRole('button', { name: 'Skeem', exact: true }).click();
    if (theme === 'light') {
      const sheet = page.locator('.pcbk-schematic-canvas rect[fill="var(--schematic-paper)"]');
      await expect(sheet).toHaveCSS('fill', 'rgb(244, 241, 231)');
    }
    const schematic = page.locator('[data-layer="schematic.symbols"] [data-component="cmp_u1"]');
    await expect(schematic.locator('line[data-pin="4"]')).toHaveCount(1);
    await expect(
      schematic.locator('[data-nc-cross="4"]'),
      'IEC NC cross in schematic view',
    ).toBeVisible();
    await zoomSchematic(page);
    await expect(saved).toBeVisible();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: testInfo.outputPath(`schematic-nc-${theme}.png`),
      animations: 'disabled',
    });

    await views.getByRole('button', { name: 'Plaat', exact: true }).click();
    await expect(photo(page)).toBeVisible();
    await page.getByRole('button', { name: 'Sobita', exact: true }).click();
    const pads = page.locator('[data-layer="components.pins"] [data-component="cmp_u1"]');
    await expect(pads.locator('[data-pin]')).toHaveCount(8);
    const board = page.locator('[data-layer="components.labels"] [data-component="cmp_u1"]');
    await expect(board.locator('[data-nc-cross="4"]'), 'NC cross in board view').toBeVisible();
    for (const [pinId, fillToken] of [
      ['1', '--role-gnd'],
      ['2', '--pad'],
    ] as const) {
      const pin = pads.locator(`[data-pin="${pinId}"]`);
      const pad = pin.locator(`[fill="var(${fillToken})"]`);
      await expect(pad).toBeVisible();
      const fill = await pad.evaluate((element) => getComputedStyle(element).fill);
      await clickBoardPin(page, 'cmp_u1', pinId);
      const outline = pin.locator('[stroke="var(--sel)"]');
      await expect(outline).toHaveCSS(
        'stroke',
        theme === 'light' ? 'rgb(0, 125, 120)' : 'rgb(112, 225, 212)',
      );
      await expect(pad).toHaveCSS('fill', fill);
    }
    await expect(saved).toBeVisible();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: testInfo.outputPath(`board-${theme}.png`),
      animations: 'disabled',
    });
    await home.click();
  }
});

async function expectHeightsAtMost(items: Locator, limit: number) {
  const heights = await items.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect().height),
  );
  expect(heights.length).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBeGreaterThan(0);
  expect(Math.max(...heights)).toBeLessThanOrEqual(limit);
}

test('navigator_is_compact', async ({ page }, testInfo) => {
  await createBoard(page, name);
  await dropPhoto(page, canvas(page), await boardPhoto(page));
  await expect(photo(page)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  const home = page.getByRole('button', { name: 'Tagasi avalehele', exact: true });
  await home.click();
  await seedBoard(page);

  const tabs = page.getByRole('tablist', { name: 'Plaadi loendid', exact: true });
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  for (const theme of ['light', 'dark'] as const) {
    await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption(theme);
    await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await page.getByRole('button', { name: 'Sobita', exact: true }).click();
    await openBoardList(page, 'Komponendid');
    await page.evaluate(() => document.fonts.ready);
    const tabWidth = await tabs.evaluate((element) => element.getBoundingClientRect().width);
    expect(Math.abs(tabWidth - 300)).toBeLessThanOrEqual(1);
    await expectHeightsAtMost(tabs, 34);
    const filters = page.locator('.pcbk-component-filters__option');
    await expect(filters).toHaveCount(2);
    await expectHeightsAtMost(filters, 28);
    const paneLeft = await tabs.evaluate((element) => element.getBoundingClientRect().left);
    const filtersLeft = await page
      .locator('.pcbk-component-filters')
      .evaluate((element) => element.getBoundingClientRect().left);
    expect(filtersLeft - paneLeft).toBe(8);
    const rows = page.locator('.pcbk-component-row');
    await expect(rows).toHaveCount(5);
    await expectHeightsAtMost(rows, 30);
    for (const row of await rows.all()) {
      const texts = row.locator('.pcbk-component-row__ref, .pcbk-component-row__body > span');
      await expect(texts).toHaveCount(3);
      const tops = await texts.evaluateAll((elements) =>
        elements.map((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const lines = range.getClientRects();
          if (lines.length !== 1) throw new Error(`Expected one line for "${element.textContent}"`);
          return lines[0]!.top;
        }),
      );
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(4);
    }
    await expect(saved).toBeVisible();
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: testInfo.outputPath(`navigator-components-${theme}.png`),
      animations: 'disabled',
    });

    await page.getByRole('tab', { name: 'Teek', exact: true }).click();
    const libraryRows = page.locator('.pcbk-library__row');
    await expect(libraryRows.first()).toBeVisible();
    await expectHeightsAtMost(libraryRows, 36);
    await expect(saved).toBeVisible();
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: testInfo.outputPath(`navigator-library-${theme}.png`),
      animations: 'disabled',
    });
    await home.click();
  }
});
