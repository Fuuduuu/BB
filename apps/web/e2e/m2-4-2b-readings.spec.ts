import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { canvas, createBoard, dropPhoto, photo } from './photo-flow-helpers';

const projectName = 'Sünteetiline plaat · kuus pingenäitu';

function placed(
  ref: string,
  kind: Component['kind'],
  value: string,
  center: Vec2,
  footprint: Pick<NonNullable<Component['board']>, 'footprint' | 'params'>,
  pinCount = 2,
): Component {
  const id = 'cmp_' + ref.toLowerCase();
  return {
    id,
    ref,
    kind,
    marking: '',
    value,
    identified: true,
    dnp: false,
    note: '',
    pins: Array.from({ length: pinCount }, (_, index) => ({
      id: String(index + 1),
      uid: 'pin_' + id + '_' + (index + 1),
      nc: false,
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
  };
}

function fixture(): Pick<BoardDoc, 'components' | 'measurements' | 'scale'> {
  const chip = { footprint: 'chip', params: { size: '0805' } };
  const u1 = placed(
    'U1',
    'ic',
    'SOIC-8',
    { x: 470, y: 300 },
    { footprint: 'soic', params: { pins: 8, body: 3.9 } },
    8,
  );
  const r1 = placed('R1', 'resistor', '10 kΩ', { x: 265, y: 225 }, chip);
  const r2 = placed('R2', 'resistor', '220 Ω', { x: 330, y: 425 }, chip);
  const c1 = placed('C1', 'capacitor', '100 nF', { x: 655, y: 225 }, chip);
  const c2 = placed('C2', 'capacitor', '10 µF', { x: 690, y: 400 }, chip);
  c1.identified = false;

  const samples = [
    [u1, 1, 4.98],
    [u1, 2, 2.41],
    [u1, 7, 3.31],
    [u1, 8, 5.01],
    [r1, 2, 0.12],
    [c2, 1, -0.03],
  ] as const;
  return {
    components: [u1, r1, r2, c1, c2],
    scale: { pxPerMm: 26, calibrated: true },
    measurements: samples.map(([component, number, value], index) => {
      const pin = component.pins[number - 1]!;
      return {
        id: 'msr_pill_' + index,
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
            updated ? resolve() : reject(new Error('Synthetic readings project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name: projectName, seed: fixture() },
  );
}

async function boardPhoto(page: Page) {
  const bytes = await page.evaluate(async () => {
    const image = document.createElement('canvas');
    image.width = 940;
    image.height = 610;
    const ctx = image.getContext('2d')!;
    ctx.fillStyle = '#214b3e';
    ctx.fillRect(0, 0, image.width, image.height);
    ctx.strokeStyle = '#457b62';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 892, 562);
    ctx.strokeStyle = '#3d7259';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';

    const routes = [
      [
        [110, 200],
        [190, 200],
        [215, 225],
        [242, 225],
      ],
      [
        [288, 225],
        [350, 225],
        [390, 265],
        [420, 265],
      ],
      [
        [420, 320],
        [360, 320],
        [320, 360],
        [250, 360],
      ],
      [
        [525, 275],
        [583, 275],
        [633, 225],
      ],
      [
        [525, 323],
        [590, 323],
        [665, 400],
      ],
      [
        [354, 425],
        [410, 425],
        [460, 475],
        [550, 475],
      ],
      [
        [712, 400],
        [770, 400],
        [805, 435],
        [846, 435],
      ],
    ] as const;
    for (const [first, ...rest] of routes) {
      ctx.beginPath();
      ctx.moveTo(first[0], first[1]);
      for (const [x, y] of rest) ctx.lineTo(x, y);
      ctx.stroke();
      for (const [x, y] of [first, rest.at(-1)!]) {
        ctx.fillStyle = '#8d905e';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const [x, y] of [
      [55, 55],
      [885, 55],
      [55, 555],
      [885, 555],
    ]) {
      ctx.fillStyle = '#2b5948';
      ctx.beginPath();
      ctx.arc(x!, y!, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#182f29';
      ctx.beginPath();
      ctx.arc(x!, y!, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    const blob = await new Promise<Blob>((resolve) =>
      image.toBlob((value) => resolve(value!), 'image/png'),
    );
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  return { name: 'synthetic-readings.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
}

test.use({ viewport: { width: 1600, height: 1000 } });

test('reading_pills_screenshots', async ({ page }, testInfo) => {
  await createBoard(page, projectName);
  await dropPhoto(page, canvas(page), await boardPhoto(page));
  await expect(photo(page)).toBeVisible();
  const home = page.getByRole('button', { name: 'Tagasi avalehele', exact: true });
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const readings = page.locator('[data-layer="measurements.readings"]');
  const pills = readings.locator('rect[data-reading-pill]');
  await expect(saved).toBeVisible();
  await home.click();
  await seedBoard(page);

  for (const theme of ['light', 'dark'] as const) {
    await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption(theme);
    await page.getByRole('button', { name: 'Ava ' + projectName, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(photo(page)).toBeVisible();
    await page.getByRole('button', { name: 'Sobita', exact: true }).click();
    const zoomReadout = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
    const farZoom = Number.parseInt(await zoomReadout.innerText(), 10);

    for (const distance of ['far', 'near'] as const) {
      if (distance === 'near') {
        const zoomIn = page.getByRole('button', { name: 'Suurenda', exact: true });
        await zoomIn.click();
        await zoomIn.click();
        await expect
          .poll(async () => Number.parseInt(await zoomReadout.innerText(), 10))
          .toBeGreaterThan(farZoom);
      }

      await expect(readings.locator('text')).toHaveCount(6);
      await expect(readings.getByText('4,98 V', { exact: true })).toBeVisible();
      await expect(pills, 'Six stored voltage readings must render as pills').toHaveCount(6);
      // Canvas temporarily scales its previous SVG during a compositor zoom preview.
      await expect
        .poll(() => canvas(page).evaluate((svg: SVGSVGElement) => svg.style.transform))
        .toBe('');
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const boxes = await pills.evaluateAll((elements) =>
        elements.map((element) => {
          const { left, top, right, bottom, height } = element.getBoundingClientRect();
          return { left, top, right, bottom, height };
        }),
      );
      for (const [index, box] of boxes.entries()) {
        expect(box.height, 'Pill height in screen pixels').toBeCloseTo(18, 1);
        for (const other of boxes.slice(index + 1)) {
          const horizontal = Math.min(box.right, other.right) - Math.max(box.left, other.left);
          const vertical = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
          expect(horizontal > 0 && vertical > 0, 'Pill rectangles must not overlap').toBe(false);
        }
      }

      await expect(saved).toBeVisible();
      await page.mouse.move(0, 0);
      await page.screenshot({
        path: testInfo.outputPath('readings-' + theme + '-' + distance + '.png'),
        animations: 'disabled',
      });
    }

    await home.click();
  }
});
