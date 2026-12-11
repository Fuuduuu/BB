import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const guide = (page: Page) => page.getByRole('region', { name: 'Järgmine samm' });
const next = (page: Page) =>
  guide(page).getByRole('button', { name: 'Järgmine samm', exact: true });
const photo = (page: Page) => page.getByRole('main', { name: 'Plaat' }).locator('image');
const story = (page: Page) => guide(page).getByText('LED ei põle, uurime miks', { exact: true });

async function openPhotoLesson(page: Page, name: string) {
  await page.getByRole('button', { name: 'Uus plaat', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(name);
  await page.getByRole('button', { name: 'Alusta', exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ }).click();
  const saveTools = guide(page).getByRole('button', { name: 'Salvesta tööriistade valik' });
  if (await saveTools.isVisible()) await saveTools.click();
  await guide(page).getByRole('button', { name: 'Kahjustusi ei leidnud', exact: true }).click();
  await next(page).click();
  await guide(page).getByRole('button', { name: 'Kinnitan', exact: true }).click();
  await next(page).click();
}

async function importPhotoAndAdvance(page: Page, name: string, buffer: Buffer) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    guide(page).getByRole('button', { name: 'Lisa foto', exact: true }).click(),
  ]);
  await chooser.setFiles({ name, mimeType: 'image/png', buffer });
  await expect(photo(page)).toBeVisible();
  await next(page).click();
  await guide(page).getByRole('button', { name: 'Jäta vahele', exact: true }).click();
  await next(page).click();
  // Remove the navigation skip from history before testing photo undo and redo.
  await page.getByRole('button', { name: 'Võta tagasi', exact: true }).click();
  await expect(
    guide(page).getByRole('heading', {
      name: 'Leia fotolt toitepistik ja paiguta see.',
      exact: true,
    }),
  ).toBeVisible();
}

async function createOtherPhoto(page: Page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 760;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Sünteetilise foto joonistamine ebaõnnestus');
    context.fillStyle = '#ab4422';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
  });
  return Buffer.from(encoded, 'base64');
}

type DigestObserver = Window & { recordPracticeTestDigest?(hash: string): Promise<void> };

test('guide_recognizes_practice_photo_by_content_after_rename', async ({ page }, testInfo) => {
  const original = await readFile(
    resolve(dirname(testInfo.file), '../../../packages/features/guide/ui/practice/led-board.png'),
  );
  // Wait for the negative case to be hashed, since the guide is also inactive during lookup.
  const completedDigests = new Set<string>();
  await page.exposeFunction('recordPracticeTestDigest', (hash: string) => {
    completedDigests.add(hash);
  });
  await page.addInitScript(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (algorithm, data) => {
      const result = await digest(algorithm, data);
      const hash = Array.from(new Uint8Array(result), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
      void (window as DigestObserver).recordPracticeTestDigest?.(hash);
      return result;
    };
  });
  await page.goto('/');

  await test.step('Ümbernimetatud harjutusfoto tuntakse ära', async () => {
    await openPhotoLesson(page, 'Ümbernimetatud harjutusfoto');
    await importPhotoAndAdvance(page, 'minu-esimene-plaat.png', original);
    await expect(story(page)).toBeVisible();
  });

  await test.step('Aktiivse foto eemaldamine ja taastamine vahetab õpetaja režiimi', async () => {
    await page.getByRole('button', { name: 'Võta tagasi', exact: true }).click();
    await expect(photo(page)).toHaveCount(0);
    await expect(story(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Tee uuesti', exact: true }).click();
    await expect(photo(page)).toBeVisible();
    await expect(story(page)).toBeVisible();
  });

  await test.step('Teises projektis ei muuda sama failinimi teist fotot harjutusfotoks', async () => {
    await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
    await openPhotoLesson(page, 'Teise sisuga plaat');
    const otherPhoto = await createOtherPhoto(page);
    const otherDigest = createHash('sha256').update(otherPhoto).digest('hex');
    await importPhotoAndAdvance(page, 'led-board.png', otherPhoto);
    await expect.poll(() => completedDigests.has(otherDigest)).toBe(true);
    await expect(story(page)).toHaveCount(0);
  });
});
