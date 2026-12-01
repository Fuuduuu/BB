import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc } from '@pcbk/domain';
import { fixture } from './full-flow-drawing';
import { exerciseGeometry, verifyGeometryAfterReopen } from './m2-4-10-geometry-flow';
import { geometryProject, geometrySeed } from './m2-4-10-geometry-seed';
import {
  canvas,
  createBoard,
  dropPhoto,
  photo,
  reopen,
  syntheticPhoto,
} from './photo-flow-helpers';

async function seedBrowser(page: Page) {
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
            Object.assign(project.doc, seed);
            entry.update(project);
            seeded = true;
          };
          transaction.oncomplete = () =>
            seeded ? resolve() : reject(new Error('Synthetic project missing'));
          transaction.onabort = transaction.onerror = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name: geometryProject, seed: geometrySeed() },
  );
}

test('corrected_connection_geometry_survives_save_and_reopen', async ({ page }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(8_000);
  await createBoard(page, geometryProject);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedBrowser(page);
  await page.getByRole('button', { name: `Ava ${geometryProject}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: geometryProject, exact: true })).toBeVisible();
  await dropPhoto(page, canvas(page), await syntheticPhoto(page));
  await expect(photo(page)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  const { saved } = await fixture(page, geometryProject);
  const expected = await exerciseGeometry(page, saved);
  await reopen(page, geometryProject);
  await verifyGeometryAfterReopen(page, saved, expected);
});
