import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Component } from '@pcbk/domain';
import {
  clickBoardPin,
  clickSchematicPin,
  fixture,
  press,
  schematicCanvas,
  view,
} from './full-flow-drawing';
import { canvas, createBoard, dropPhoto, photo, syntheticPhoto } from './photo-flow-helpers';

const name = 'Sünteetiline plaat · Piiks kahes vaates';

function chip(id: string, ref: string, x: number, schematicX: number): Component {
  return {
    id,
    ref,
    kind: 'ic',
    value: 'SOIC-8',
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    pins: Array.from({ length: 8 }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: false,
    })),
    board: {
      footprint: 'soic',
      params: { pins: 8, body: 3.9 },
      center: { x, y: 240 },
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: { symbol: 'box', at: { x: schematicX, y: 139.7 }, rot: 0, mirror: false },
  };
}

async function seedChips(page: Page) {
  const components = [chip('cmp_u1', 'U1', 250, 152.4), chip('cmp_u2', 'U2', 490, 254)];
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
          const request = transaction.objectStore('projects').openCursor();
          let seeded = false;
          request.onsuccess = () => {
            const entry = request.result;
            if (!entry) return;
            const project = entry.value as { doc: BoardDoc };
            if (project.doc.name !== name) {
              entry.continue();
              return;
            }
            project.doc.components = components;
            entry.update(project);
            seeded = true;
          };
          transaction.oncomplete = () =>
            seeded ? resolve() : reject(new Error('Synthetic project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, components },
  );
}

const views = {
  Plaat: { canvas, clickPin: clickBoardPin },
  Skeem: { canvas: schematicCanvas, clickPin: clickSchematicPin },
};

test('beep_keeps_anchor_between_board_and_schematic', async ({ page }) => {
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedChips(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  const board = await fixture(page, name);
  const connect = page.getByRole('button', { name: 'Piiksub ja ühenda', exact: true });
  const directions = [
    { from: 'Plaat', to: 'Skeem', pin: '1' },
    { from: 'Skeem', to: 'Plaat', pin: '2' },
  ] as const;
  for (const { from, to, pin } of directions) {
    await test.step(`${from} → ${to} keeps the black probe and saves one undoable pair`, async () => {
      const source = views[from];
      const destination = views[to];
      await expect(source.canvas(page)).toBeVisible();
      await press(page, 'b', source.canvas(page));
      await source.clickPin(page, board.id('U1'), pin);
      const label = `Must sond · U1.${pin}`;
      await expect(source.canvas(page).getByText(label, { exact: true })).toBeVisible();

      // An unanswered target belongs to the old view; the anchor does not.
      await source.clickPin(page, board.id('U2'), '3');
      await expect(connect).toBeVisible();
      const before = await board.saved();
      expect(before.measurements).toEqual([]);
      expect(before.connections).toEqual([]);

      await view(page, to);
      await expect(destination.canvas(page)).toBeVisible();
      await expect(destination.canvas(page).getByText(label, { exact: true })).toBeVisible();
      await expect(connect).toHaveCount(0);
      expect(await board.saved()).toEqual(before);

      await destination.clickPin(page, board.id('U2'), pin);
      await connect.click();
      await expect
        .poll(async () => {
          const doc = await board.saved();
          return { rev: doc.rev, measurements: doc.measurements, connections: doc.connections };
        })
        .toEqual({
          rev: before.rev + 1,
          measurements: [
            expect.objectContaining({
              mode: 'continuity',
              beep: true,
              source: 'beep_mode',
              ref: { c: board.id('U1'), p: pin, uid: board.uid('U1', pin) },
              at: { c: board.id('U2'), p: pin, uid: board.uid('U2', pin) },
            }),
          ],
          connections: [
            expect.objectContaining({ a: board.pin('U1', pin), b: board.pin('U2', pin) }),
          ],
        });

      await press(page, 'Control+z', destination.canvas(page));
      await expect
        .poll(async () => {
          const doc = await board.saved();
          return { measurements: doc.measurements, connections: doc.connections };
        })
        .toEqual({ measurements: before.measurements, connections: before.connections });
      await press(page, 'Escape', destination.canvas(page));
      await expect(destination.canvas(page).getByText(label, { exact: true })).toHaveCount(0);
    });
  }
});
