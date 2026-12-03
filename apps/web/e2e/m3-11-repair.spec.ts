import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component } from '@pcbk/domain';
import { boardPin, fixture, press } from './full-flow-drawing';
import { canvas, center, createBoard } from './photo-flow-helpers';

const name = 'Remont · C1 ja VBUS';

function part(ref: string, value: string, x: number, y: number): Component {
  const id = 'cmp_' + ref.toLowerCase();
  return {
    id,
    ref,
    value,
    kind: ref.startsWith('C') ? 'capacitor' : 'resistor',
    identified: true,
    marking: '',
    note: '',
    dnp: false,
    pins: ['1', '2'].map((p) => ({ id: p, uid: `pin_${ref}_${p}`, nc: false })),
    board: {
      footprint: 'chip',
      params: { size: '1206' },
      center: { x, y },
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
  };
}

function repairBoard(): Pick<
  BoardDoc,
  'components' | 'scale' | 'connections' | 'netLabels' | 'measurements'
> {
  const c1 = part('C1', '100 nF', 245, 220);
  const c2 = part('C2', '1 µF', 560, 220);
  const r1 = part('R1', '1 kΩ', 245, 410);
  const r2 = part('R2', '10 kΩ', 560, 410);
  const pin = (part: Component, p: string) => ({ pin: { c: part.id, p } });
  const ground = { ...pin(r2, '2').pin, uid: r2.pins[1]!.uid };
  const samples = [
    [c1, '1', 3.28],
    [c2, '1', 3.26],
    [r1, '2', 4.93, ground],
    [r2, '1', 4.95, ground],
    [r1, '1', 1.81],
  ] as const;
  return {
    components: [c1, c2, r1, r2],
    scale: { pxPerMm: 20, calibrated: true },
    connections: [
      [c1, c2],
      [r1, r2],
    ].map(([left, right], i) => ({
      id: i === 0 ? 'con_cap' : 'con_vbus',
      a: pin(left!, '2'),
      b: pin(right!, '1'),
      basis: 'visual',
      board: { kind: 'trace', layer: 'top', widthMm: 0.4, waypoints: [] },
    })),
    netLabels: [
      { id: 'lbl_vbus', anchor: pin(r1, '2'), name: 'VBUS', source: 'user', roleId: 'rol_5v' },
      { id: 'lbl_gnd', anchor: pin(r2, '2'), name: 'GND', source: 'user', roleId: 'rol_gnd' },
    ],
    measurements: samples.map(([part, p, value, ref], i) => ({
      id: 'msr_' + i,
      at: { ...pin(part, p).pin, uid: part.pins.find((item) => item.id === p)!.uid },
      atLabel: part.ref + '.' + p,
      ...(ref && { ref, refLabel: 'R2.2' }),
      mode: 'voltage',
      value,
      source: 'manual',
      power: 'on',
      takenAt: '2026-12-03T09:00:00Z',
    })),
  };
}

async function openRepairBoard(page: Page) {
  await createBoard(page, name);
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();
  await page.getByRole('button', { name: 'Tagasi avalehele' }).click();
  await page.evaluate(
    async ({ name, seed }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('bb-projects', 2);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('projects', 'readwrite');
          const cursor = tx.objectStore('projects').openCursor();
          cursor.onsuccess = () => {
            const entry = cursor.result;
            if (!entry) return tx.abort();
            if (entry.value.doc.name !== name) return entry.continue();
            Object.assign(entry.value.doc, seed);
            entry.update(entry.value);
          };
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Synthetic board missing'));
        });
      } finally {
        db.close();
      }
    },
    { name, seed: repairBoard() },
  );
  await page.getByRole('combobox', { name: 'Välimus', exact: true }).selectOption('dark');
  await page.getByRole('button', { name: 'Ava ' + name, exact: true }).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(canvas(page)).toHaveCSS('transform', 'none');
  await page.getByRole('tab', { name: 'Mõõtmised', exact: true }).click();
}

test.use({ viewport: { width: 1440, height: 960 } });

test('repair_marks_measurements_before_repair', async ({ page }) => {
  await openRepairBoard(page);
  const list = page.getByRole('tabpanel', { name: 'Mõõtmised', exact: true });
  const badges = list.locator('[data-stale]');
  const verdicts = list.locator('[data-verdict="ok"]');
  const staleAt = (pin: string) =>
    list
      .getByRole('listitem')
      .filter({ has: page.getByText(pin, { exact: true }) })
      .locator('[data-stale]');
  const pills = canvas(page).locator('[data-reading-pill]');
  const { saved } = await fixture(page, name);
  const before = await saved();
  await expect(pills).toHaveCount(5);
  await expect(verdicts).toHaveCount(2);
  const cap = await center(
    canvas(page).locator('[data-layer="components.bodies"] [data-component="cmp_c1"]'),
  );
  await page.mouse.click(cap.x, cap.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Märgi remont…', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Märgi remont' });
  const action = dialog.getByRole('combobox', { name: 'Toiming', exact: true });
  await expect(action.locator('option:checked')).toHaveText('Vahetatud');
  await expect(dialog.getByText('Märgib 2 mõõtmist „enne remonti“.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Salvesta' }).click();
  await expect(badges).toHaveCount(2);
  await expect(staleAt('C1.1')).toHaveText('Enne remonti');
  await expect(staleAt('C2.1')).toHaveText('Enne remonti');
  await expect(pills).toHaveCount(3);
  await expect(verdicts).toHaveCount(2);
  await expect
    .poll(async () => (await saved()).repairs)
    .toMatchObject([{ action: 'replaced', affects: { component: 'cmp_c1' } }]);
  const afterCap = await saved();

  const left = await center(boardPin(page, 'cmp_r1', '2'));
  const right = await center(boardPin(page, 'cmp_r2', '1'));
  await page.mouse.click(left.x + (right.x - left.x) / 3, (left.y + right.y) / 2, {
    button: 'right',
  });
  await page.getByRole('menuitem', { name: 'Märgi raja parandus…', exact: true }).click();
  await expect(action.locator('option:checked')).toHaveText('Rada parandatud');
  await expect(dialog.getByText('Märgib 2 mõõtmist „enne remonti“.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Salvesta' }).click();
  await expect(badges).toHaveCount(4);
  await expect(staleAt('R1.2')).toBeVisible();
  await expect(staleAt('R2.1')).toBeVisible();
  await expect(staleAt('R1.1')).toHaveCount(0);
  await expect(pills).toHaveCount(1);
  await expect(verdicts).toHaveCount(0);
  await expect
    .poll(async () => (await saved()).repairs)
    .toMatchObject([
      { action: 'replaced' },
      { action: 'trace_fixed', affects: { nets: [before.connections[1]!.a] } },
    ]);
  await page.mouse.move(8, 8);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({
    path: 'output/playwright/m3-11/repair-dark.png',
    animations: 'disabled',
  });

  await press(page, 'Control+z');
  await expect(badges).toHaveCount(2);
  await expect(pills).toHaveCount(3);
  await expect(verdicts).toHaveCount(2);
  await expect.poll(async () => (await saved()).measurements).toEqual(afterCap.measurements);
  expect((await saved()).repairs).toEqual(afterCap.repairs);
  await press(page, 'Control+z');
  await expect(badges).toHaveCount(0);
  await expect(pills).toHaveCount(5);
  await expect.poll(async () => (await saved()).measurements).toEqual(before.measurements);
  expect((await saved()).repairs).toEqual(before.repairs);
});
