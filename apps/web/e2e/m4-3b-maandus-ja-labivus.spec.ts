import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

type Theme = 'Hele' | 'Tume';
type PhotoPoint = readonly [x: number, y: number];

test.use({ viewport: { width: 1440, height: 900 }, actionTimeout: 8_000 });

const guidePanel = (page: Page) => page.getByRole('region', { name: 'Järgmine samm' });
const nextLesson = (page: Page) => guidePanel(page).getByRole('button', { name: 'Järgmine samm' });
const board = (page: Page) => page.getByRole('main', { name: 'Plaat' });

async function openBoard(page: Page, theme: Theme, practice: boolean) {
  const name = practice ? 'Harjutusplaat' : 'Sünteetiline mõõteplaat';
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Välimus' }).selectOption({ label: theme });
  await page.getByRole('button', { name: 'Uus plaat' }).click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(name);
  await page.getByRole('button', { name: 'Alusta' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Õpetaja · \d+\// }).click();
  const guide = guidePanel(page);
  const saveTools = guide.getByRole('button', { name: 'Salvesta tööriistade valik' });
  if (await saveTools.isVisible()) await saveTools.click();
  await guide.getByRole('button', { name: 'Kahjustusi ei leidnud', exact: true }).click();
  await nextLesson(page).click();
  await guide.getByRole('button', { name: 'Kinnitan' }).click();
  await nextLesson(page).click();

  if (practice) {
    await guide.getByRole('button', { name: 'Kasuta harjutusplaati' }).click();
  } else {
    await uploadSyntheticPhoto(page);
  }
  await nextLesson(page).click();
  await guide.getByRole('button', { name: 'Jäta vahele', exact: true }).click();
  await nextLesson(page).click();
  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(board(page).locator('image')).toBeVisible();
}

async function uploadSyntheticPhoto(page: Page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Sünteetilise foto joonistamine ebaõnnestus');
    ctx.fillStyle = '#263730';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#255d45';
    ctx.fillRect(18, 18, 864, 484);
    ctx.strokeStyle = '#488b62';
    ctx.lineWidth = 12;
    for (const y of [190, 258, 326]) {
      ctx.beginPath();
      ctx.moveTo(165, y);
      ctx.lineTo(310, y);
      ctx.lineTo(430, y + 45);
      ctx.lineTo(610, y + 45);
      ctx.lineTo(720, y);
      ctx.stroke();
    }
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#d7e5cd';
    ctx.fillText('J1', 220, 150);
    ctx.fillText('D1', 570, 150);
    return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length);
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    guidePanel(page).getByRole('button', { name: 'Lisa foto', exact: true }).click(),
  ]);
  await chooser.setFiles({
    name: 'synteetiline-mootmisplaat.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
}

async function clickPhoto(page: Page, [x, y]: PhotoPoint) {
  const photo = await board(page).locator('image').boundingBox();
  if (!photo) throw new Error('Plaadi foto puudub');
  await page.mouse.click(photo.x + photo.width * x, photo.y + photo.height * y);
}

async function placeFromLibrary(
  page: Page,
  part: 'Pinnirida 1×N' | 'LED SMD',
  position: PhotoPoint,
  rotate = false,
) {
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Otsi korpust' }).fill(part);
  await page.getByRole('button', { name: part, exact: true }).click();
  if (part === 'Pinnirida 1×N') await page.getByRole('textbox', { name: 'Jalgu' }).fill('2');
  await page.getByRole('button', { name: 'Paiguta', exact: true }).click();
  if (rotate) {
    await board(page).getByRole('img', { name: 'Plaat' }).focus();
    await page.keyboard.press('r');
  }
  await clickPhoto(page, position);
  await page.getByRole('button', { name: 'Lõpeta paigutamine', exact: true }).click();
}

async function selectPin(page: Page, ref: string, pin: string, reanchor = false) {
  const canvas = board(page);
  const label = canvas.locator('[data-layer="components.labels"]').getByText(ref, { exact: true });
  const component = await label.evaluate((node) =>
    node.closest('[data-component]')?.getAttribute('data-component'),
  );
  const pad = await canvas
    .locator(`[data-component="${component}"] [data-pin="${pin}"]`)
    .boundingBox();
  if (!pad) throw new Error(`Jala ${ref}.${pin} padjand puudub`);
  // The pads are painted in an SVG layer that leaves hit testing to the canvas.
  if (reanchor) await page.keyboard.down('Shift');
  await page.mouse.click(pad.x + pad.width / 2, pad.y + pad.height / 2);
  if (reanchor) await page.keyboard.up('Shift');
}

async function assignGround(page: Page) {
  await guidePanel(page).getByRole('button', { name: 'Ava võrgusilt' }).click();
  const editor = page.getByRole('dialog', { name: 'Võrgusilt' });
  const role = editor.getByRole('combobox', { name: 'Roll' });
  await expect(role).toBeFocused();
  await role.selectOption({ label: 'Maandus (GND)' });
  await editor.getByRole('button', { name: 'Salvesta', exact: true }).click();
  const boardView = page
    .getByRole('group', { name: 'Vaade' })
    .getByRole('button', { name: 'Plaat' });
  if ((await boardView.getAttribute('aria-pressed')) !== 'true') await boardView.click();
  await nextLesson(page).click();
}

async function recordContinuity(page: Page, result: 'Ainult mõõtmine' | 'Ei piiksu') {
  await page
    .getByRole('group', { name: 'Piiks', exact: true })
    .getByRole('button', { name: result })
    .click();
}

async function capture(page: Page, directory: string, state: 3 | 4 | 7, theme: Theme) {
  const guide = guidePanel(page);
  await expect(
    guide.getByRole('heading', { name: 'Leia punase sondiga kohad, mis piiksuvad maaga.' }),
  ).toBeVisible();
  await expect(guide.getByText('Nii näed, kuhu maandus plaadil jõuab.')).toBeVisible();
  await guide.getByRole('button', { name: 'Ava Piiks' }).click();
  await expect(
    board(page).locator('[data-probe-mark=black]').getByText('MUST · J1.2'),
  ).toBeVisible();
  await expect(board(page).locator('[data-probe-mark=red]')).toHaveCount(0);
  await selectPin(page, 'D1', '1');
  await expect(
    board(page).locator('[data-probe-mark=red]').getByText('PUNANE · D1.1'),
  ).toBeVisible();
  await expect(page.getByRole('banner').getByRole('status')).toHaveText(/^Salvestatud/);
  const themeName = theme === 'Hele' ? 'light' : 'dark';
  await page.screenshot({
    path: resolve(directory, `state-${state}-${themeName}.png`),
    animations: 'disabled',
  });
}

test('guide_shows_measurement_states_in_both_themes', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const directory = resolve(dirname(testInfo.file), '../../../output/playwright/m4-3b');
  await mkdir(directory, { recursive: true });

  for (const theme of ['Hele', 'Tume'] as const) {
    await test.step(`Oma plaadi olekud 3 ja 4, ${theme}`, async () => {
      const own = page;
      await openBoard(own, theme, false);
      await placeFromLibrary(own, 'Pinnirida 1×N', [0.26, 0.39]);
      await placeFromLibrary(own, 'LED SMD', [0.65, 0.39]);
      await own.getByRole('tab', { name: 'Plaat', exact: true }).click();
      await own.getByRole('tab', { name: 'Valitud', exact: true }).click();
      for (const [pin, name] of [
        ['1', '+'],
        ['2', '−'],
      ] as const) {
        await selectPin(own, 'J1', pin);
        const field = own.getByRole('textbox', { name: 'Jala ' + pin + ' nimi', exact: true });
        await field.fill(name);
        await field.press('Enter');
      }
      await nextLesson(own).click();
      await guidePanel(own).getByRole('button', { name: 'Jäta vahele', exact: true }).click();
      await nextLesson(own).click();
      await assignGround(own);
      await selectPin(own, 'D1', '1');

      // Populate the ground anchor's history without creating a connection.
      await own.keyboard.press('b');
      await selectPin(own, 'J1', '2');
      await selectPin(own, 'D1', '1');
      await recordContinuity(own, 'Ainult mõõtmine');
      const how = guidePanel(own).getByRole('list', { name: 'Kuidas' });
      await expect(how.getByRole('listitem')).toHaveText(['Piiksub ja ühenda (Enter).']);
      await capture(own, directory, 3, theme);

      // Add a reading on a different net with the same ground anchor.
      await selectPin(own, 'J1', '2', true);
      await selectPin(own, 'D1', '2');
      await recordContinuity(own, 'Ainult mõõtmine');
      await expect(how).toHaveCount(0);
      await expect(guidePanel(own).getByText('Näita, kuidas', { exact: true })).toBeVisible();
      await capture(own, directory, 4, theme);
      await guidePanel(own).getByText('Näita, kuidas', { exact: true }).click();
      await expect(how.getByRole('listitem')).toHaveCount(3);
    });
    await test.step(`Harjutusplaadi olek 7, ${theme}`, async () => {
      const practice = page;
      await openBoard(practice, theme, true);
      await placeFromLibrary(practice, 'Pinnirida 1×N', [0.196, 0.428], true);
      await placeFromLibrary(practice, 'LED SMD', [0.725, 0.41]);
      await practice.getByRole('tab', { name: 'Plaat', exact: true }).click();
      await nextLesson(practice).click();
      const guide = guidePanel(practice);
      await guide.getByRole('button', { name: 'Jäta vahele', exact: true }).click();
      await nextLesson(practice).click();
      await assignGround(practice);

      await guide.getByRole('button', { name: 'Näita vihjet' }).click();
      await guide.getByRole('button', { name: 'Näita kohta' }).click();
      await expect(guide.getByText('Vaata maanduse rada fotol või skeemil.')).toBeVisible();
      await guide.getByRole('button', { name: 'Ava Piiks' }).click();
      await selectPin(practice, 'D1', '1');
      await recordContinuity(practice, 'Ei piiksu');
      await expect(guide.getByText('Salvestasid „Ei piiksu“. Ootasid piiksu.')).toBeVisible();
      await expect(guide.getByText('Mis sümbol on praegu multimeetri ekraanil?')).toBeVisible();
      await expect(guide.getByRole('button', { name: 'Näita kohta' })).toBeVisible();
      await expect(guide.getByRole('button', { name: 'Ma ei saanud kindlat näitu' })).toBeVisible();
      await expect(guide.getByText('Vaata maanduse rada fotol või skeemil.')).toHaveCount(0);
      await expect(guide.getByRole('list', { name: 'Kuidas' }).getByRole('listitem')).toHaveCount(
        3,
      );
      await capture(practice, directory, 7, theme);
    });
  }
});
