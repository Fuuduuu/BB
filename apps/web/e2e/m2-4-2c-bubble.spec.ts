import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { BoardDoc, Component } from '@pcbk/domain';
import { bounds, canvas, center, createBoard, dropPhoto, photo } from './photo-flow-helpers';

const name = 'Sünteetiline plaat · komponendi infomull';
const boardCenter = { x: 284, y: 287 };
const component: Component = {
  id: 'cmp_u1',
  ref: 'U1',
  kind: 'ic',
  marking: 'MX08-A',
  value: 'MX-08',
  identified: true,
  dnp: false,
  note: '',
  pins: Array.from({ length: 8 }, (_, index) => ({
    id: String(index + 1),
    uid: 'pin_cmp_u1_' + (index + 1),
    name: ['VCC', 'OUT', 'IN', 'GND', 'EN', 'FB', '', 'SENSE'][index],
    nc: index === 6,
  })),
  board: {
    footprint: 'soic',
    params: { pins: 8, body: 3.9 },
    center: boardCenter,
    rotationDeg: 0,
    side: 'top',
    scaleX: 1,
    scaleY: 1,
    customPads: {},
  },
  schematic: { symbol: 'box', at: { x: 210.82, y: 147.32 }, rot: 0, mirror: false },
};

const seed: Pick<BoardDoc, 'components' | 'measurements' | 'scale'> = {
  components: [component],
  scale: { pxPerMm: 31, calibrated: true },
  measurements: [4.98, 2.41].map((value, index) => {
    const pin = component.pins[index]!;
    return {
      id: 'msr_u1_' + pin.id,
      mode: 'voltage',
      at: { c: component.id, p: pin.id, uid: pin.uid },
      atLabel: component.ref + '.' + pin.id,
      value,
      power: 'on',
      takenAt: '2026-11-28T12:00:00Z',
      source: 'manual',
    };
  }),
};

async function seedProject(page: Page) {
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
          let found = false;
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return;
            const project = entry.value as { doc: BoardDoc };
            if (project.doc.name !== name) {
              entry.continue();
              return;
            }
            found = true;
            Object.assign(project.doc, seed);
            entry.update(project);
          };
          transaction.oncomplete = () =>
            found ? resolve() : reject(new Error('Synthetic component project missing'));
          transaction.onerror = () => reject(transaction.error);
          transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, seed },
  );
}

async function boardPhoto(page: Page) {
  const bytes = await page.evaluate((componentCenter) => {
    const image = document.createElement('canvas');
    image.width = 800;
    image.height = 600;
    const ctx = image.getContext('2d')!;
    ctx.fillStyle = '#204938';
    ctx.fillRect(0, 0, 800, 600);
    ctx.strokeStyle = '#3d6553';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, 748, 548);
    for (const [x, y] of [
      [57, 57],
      [743, 57],
      [57, 543],
      [743, 543],
    ] as const) {
      ctx.fillStyle = '#173429';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.strokeStyle = '#436c53';
    for (const [index, y] of [228, 267, 307, 346].entries()) {
      ctx.beginPath();
      for (const direction of [-1, 1]) {
        ctx.moveTo(componentCenter.x + direction * 98, y);
        ctx.lineTo(componentCenter.x + direction * (143 + index * 12), y);
        ctx.lineTo(
          componentCenter.x + direction * (197 + index * 12),
          y + (y < componentCenter.y ? -44 : 44),
        );
      }
      ctx.stroke();
    }
    return Array.from(
      Uint8Array.from(atob(image.toDataURL('image/png').split(',')[1]!), (char) =>
        char.charCodeAt(0),
      ),
    );
  }, boardCenter);
  return { name: 'synthetic-soic.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
}

async function zoomSchematic(page: Page, symbol: Locator) {
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const readZoom = async () => Number.parseInt(await zoom.innerText(), 10);
  const anchor = await center(symbol);
  await page.mouse.move(anchor.x, anchor.y);
  for (let step = 0; step < 10 && (await readZoom()) < 180; step++) {
    const previous = await readZoom();
    await page.mouse.wheel(0, -240);
    await expect.poll(readZoom).toBeGreaterThan(previous);
  }
  expect(
    await readZoom(),
    'Schematic labels must be readable in the evidence',
  ).toBeGreaterThanOrEqual(180);
}

async function expectSeparated(bubble: Locator, componentShapes: Locator[]) {
  const panel = await bounds(bubble);
  const shapes = await Promise.all(componentShapes.map(bounds));
  const left = Math.min(...shapes.map(({ x }) => x));
  const right = Math.max(...shapes.map(({ x, width }) => x + width));
  const top = Math.min(...shapes.map(({ y }) => y));
  const bottom = Math.max(...shapes.map(({ y, height }) => y + height));
  const overlaps =
    panel.x < right &&
    panel.x + panel.width > left &&
    panel.y < bottom &&
    panel.y + panel.height > top;
  expect(
    overlaps,
    `The infobubble ${JSON.stringify(panel)} must avoid the component screen rectangle ` +
      JSON.stringify({ left, right, top, bottom }),
  ).toBe(false);
}

test.use({ viewport: { width: 1600, height: 1000 } });

async function expectCompactBubble(bubble: Locator) {
  const { width, contentWidth, alpha } = await bubble.evaluate((panel) => {
    const width = panel.getBoundingClientRect().width;
    // Measure the intrinsic widths independently of the space the panel gives each child.
    const widths = Array.from(panel.querySelectorAll('header, dl, table'), (child) => {
      const sample = child.cloneNode(true) as HTMLElement;
      Object.assign(sample.style, {
        position: 'fixed',
        visibility: 'hidden',
        width: 'max-content',
      });
      panel.append(sample);
      const intrinsicWidth = sample.getBoundingClientRect().width;
      sample.remove();
      return intrinsicWidth;
    });
    const pixel = document.createElement('canvas').getContext('2d')!;
    pixel.fillStyle = getComputedStyle(panel).backgroundColor;
    pixel.fillRect(0, 0, 1, 1);
    const alpha = pixel.getImageData(0, 0, 1, 1).data[3]! / 255;
    return { width, contentWidth: Math.max(...widths), alpha };
  });
  expect(width).toBeLessThan(260);
  expect(width - contentWidth).toBeLessThanOrEqual(20);
  expect(alpha).toBeGreaterThanOrEqual(0.8);
  expect(alpha).toBeLessThanOrEqual(0.9);
}

async function seedPhotoBoard(page: Page) {
  await createBoard(page, name);
  await dropPhoto(page, canvas(page), await boardPhoto(page));
  await expect(photo(page)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedProject(page);
}

test('info_bubble_screenshots', async ({ page }, testInfo) => {
  await seedPhotoBoard(page);
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const home = page.getByRole('button', { name: 'Tagasi avalehele', exact: true });
  const views = page.getByRole('group', { name: 'Vaade', exact: true });
  const bubble = page.locator('[data-component-info-bubble]');
  const body = page.locator('[data-layer="components.bodies"] [data-component="cmp_u1"]');
  const pads = page.locator('[data-layer="components.pins"] [data-component="cmp_u1"]');
  const symbol = page.locator('[data-layer="schematic.symbols"] [data-component="cmp_u1"]');

  for (const theme of ['light', 'dark'] as const) {
    await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption(theme);
    await page.getByRole('button', { name: 'Ava ' + name, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    for (const view of ['board', 'schematic'] as const) {
      const viewLabel = view === 'board' ? 'Plaat' : 'Skeem';
      await views.getByRole('button', { name: viewLabel, exact: true }).click();
      await page.getByRole('button', { name: 'Sobita', exact: true }).click();
      if (view === 'schematic') await zoomSchematic(page, symbol);
      await expect
        .poll(() => canvas(page).evaluate((svg: SVGSVGElement) => svg.style.transform))
        .toBe('');
      const target = view === 'board' ? body : symbol;
      await expect(target).toBeVisible();
      const { x, y } = await center(target);
      await page.mouse.move(x, y);
      await expect(bubble, 'Hovering over U1 must show its infobubble').toBeVisible();
      await expect(bubble).toHaveAccessibleName('U1');
      await expect(bubble.getByText('MX08-A', { exact: true })).toBeVisible();
      await expect(bubble.getByText('4,98 V', { exact: true })).toBeVisible();
      await expect(bubble.getByText('2,41 V', { exact: true })).toBeVisible();
      await expect(bubble.getByText('NC', { exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expectCompactBubble(bubble);
      await expectSeparated(bubble, view === 'board' ? [body, pads] : [symbol]);
      await expect(saved).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath('bubble-' + view + '-' + theme + '.png'),
        animations: 'disabled',
      });
    }
    await home.click();
  }
});

test('photo_peek_hides_drawings_and_restores_view', async ({ page }) => {
  await seedPhotoBoard(page);
  await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption('dark');
  await page.getByRole('button', { name: 'Ava ' + name, exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();

  const body = page.locator('[data-layer="components.bodies"] [data-component="cmp_u1"]');
  const pads = page.locator('[data-layer="components.pins"] [data-component="cmp_u1"]');
  const reading = page.locator('[data-layer] text').filter({ hasText: '4,98' });
  const bubble = page.locator('[data-component-info-bubble]');
  const selected = page.getByRole('button', { name: 'Vali U1', exact: true, pressed: true });
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const peek = page.getByRole('button', { name: 'Piilu fotot', exact: true });
  const { x, y } = await center(body);
  await page.mouse.click(x, y);
  await expect(selected).toBeVisible();
  const hover = await center(body);
  await page.mouse.move(hover.x, hover.y);
  await expect(bubble).toBeVisible();
  await expect(bubble).toHaveAccessibleName('U1');
  await expect(pads).toBeVisible();
  await expect(reading).toBeVisible();
  const initialZoom = await zoom.innerText();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  for (const input of ['key', 'button']) {
    if (input === 'key') {
      await page.keyboard.down('s');
    } else {
      await peek.hover();
      await page.mouse.down();
    }
    await expect(photo(page)).toBeVisible();
    await expect(body).toBeHidden();
    await expect(pads).toBeHidden();
    await expect(reading).toBeHidden();
    await expect(bubble).toBeHidden();
    await expect(peek).toHaveAttribute('aria-pressed', 'true');
    if (input === 'key') {
      await page.screenshot({
        path: 'output/playwright/m3-5/photo-peek-dark.png',
        animations: 'disabled',
      });
      await page.keyboard.up('s');
    } else {
      await page.mouse.up();
    }
    await expect(peek).toHaveAttribute('aria-pressed', 'false');
    await expect(body).toBeVisible();
    await expect(pads).toBeVisible();
    await expect(reading).toBeVisible();
    await expect(selected).toBeVisible();
    await expect(zoom).toHaveText(initialZoom);
    await page.mouse.move(hover.x, hover.y);
    await expect(bubble).toBeVisible();
    await expect(bubble).toHaveAccessibleName('U1');
  }
});
