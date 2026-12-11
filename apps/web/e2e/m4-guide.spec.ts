import { dirname, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const projectName = 'Õpetaja toiteta õpitee';
type BoardDoc = {
  name: string;
  rev: number;
  components: { id: string; ref: string; pins: { id: string; uid: string }[] }[];
  measurements: unknown[];
  connections: unknown[];
  guide: { skipped: string[] };
};
test.use({ viewport: { width: 1500, height: 930 }, actionTimeout: 8000 });

function button(scope: Page | Locator, name: string) {
  return scope.getByRole('button', { name, exact: true });
}

function tab(page: Page, name: string) {
  return page.getByRole('tab', { name, exact: true });
}

async function clickPhoto(page: Page, photo: Locator, x: number, y: number) {
  const point = await photo.evaluate(
    (image, [x, y]) => {
      const matrix = (image as SVGImageElement).getScreenCTM();
      if (!matrix) throw new Error('Foto asukoht pole teada');
      const { x: screenX, y: screenY } = new DOMPoint(x, y).matrixTransform(matrix);
      return { x: screenX, y: screenY };
    },
    [x, y],
  );
  await page.mouse.click(point.x, point.y);
}

async function boardPad(canvas: Locator, ref: string, pin: string) {
  const component = await canvas
    .locator('[data-layer="components.labels"]')
    .getByText(ref, { exact: true })
    .evaluate((label) => label.closest('[data-component]')?.getAttribute('data-component'));
  return canvas
    .locator('[data-layer="components.pins"]')
    .locator('[data-component="' + component + '"] [data-pin="' + pin + '"]');
}

async function clickPad(page: Page, pad: Locator) {
  const rect = await pad.boundingBox();
  if (!rect) throw new Error('Jala padjand ei ole nähtav');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

async function place(page: Page, photo: Locator, footprint: string, x: number, y: number) {
  await tab(page, 'Teek').click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  const search = library.getByRole('searchbox');
  await expect(search).toBeVisible();
  await search.fill(footprint);
  await button(library, footprint).click();
  if (footprint === 'Pinnirida 1×N') await library.getByLabel('Jalgu', { exact: true }).fill('2');
  await button(library, 'Paiguta').click();
  if (footprint === 'Pinnirida 1×N') {
    await page.getByRole('img', { name: 'Plaat', exact: true }).focus();
    await page.keyboard.press('r');
  }
  await clickPhoto(page, photo, x, y);
  await button(page, 'Lõpeta paigutamine').click();
}

test('components_recognition_bubble_opens_from_library_and_lesson', async ({ page }) => {
  const name = 'Komponendi äratundmine';
  const panel = page.getByRole('region', { name: 'Järgmine samm', exact: true });
  const canvas = page.getByRole('main', { name: 'Plaat', exact: true });
  const photo = canvas.locator('image');
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  const progress = page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const bubble = page.getByRole('dialog', { name: 'Kuidas komponenti ära tunda?', exact: true });
  const next = () => button(panel, 'Järgmine samm').click();
  const savedRevision = () =>
    page.evaluate(async (projectName) => {
      const read = <T>(request: IDBRequest<T>) =>
        new Promise<T>((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const db = await read(indexedDB.open('bb-projects'));
      try {
        const rows: { doc: { name: string; rev: number } }[] = await read(
          db.transaction('projects').objectStore('projects').getAll(),
        );
        return rows.find((row) => row.doc.name === projectName)?.doc.rev;
      } finally {
        db.close();
      }
    }, name);
  const capture = async (state: string) => {
    await page.mouse.move(8, 3);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: 'output/playwright/m4-5e/' + state + '.png',
      animations: 'disabled',
    });
  };

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(name);
  await button(page, 'Alusta').click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await progress.click();
  await button(panel, 'Salvesta tööriistade valik').click();
  await button(panel, 'Kahjustusi ei leidnud').click();
  await next();
  await button(panel, 'Kinnitan').click();
  await next();
  await button(panel, 'Kasuta harjutusplaati').click();
  await expect(photo).toBeVisible();
  await expect(saved).toBeVisible();

  await expect.poll(async () => (await savedRevision()) ?? 0).toBeGreaterThan(0);
  const revisionBeforeLibrary = (await savedRevision()) ?? 0;
  const progressBeforeLibrary = await progress.innerText();
  await tab(page, 'Teek').click();
  await button(library, 'Kuidas ära tunda?').click();
  await expect(bubble).toBeVisible();
  const paragraphs = bubble.getByRole('listitem');
  await expect(paragraphs).toHaveCount(4);
  await expect(paragraphs.locator('strong')).toHaveText([
    'Kuju.',
    'Tähis plaadil.',
    'Märgistus peal.',
    'Suund.',
  ]);
  const content = await paragraphs.allTextContents();
  await bubble.getByRole('heading', { name: 'Kuidas komponenti ära tunda?' }).click();
  await expect(bubble).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bubble).toBeHidden();
  expect(await savedRevision()).toBe(revisionBeforeLibrary);
  await expect(progress).toHaveText(progressBeforeLibrary);

  await next();
  await expect(
    panel.getByText('Harjutusplaadi pikk serv on 10,66 cm.', { exact: true }),
  ).toBeVisible();
  await capture('01-mootkavatund');
  await button(panel, 'Kalibreeri mõõtkava').click();
  await clickPhoto(page, photo, 250, 360);
  await clickPhoto(page, photo, 650, 360);
  const scaleDialog = page.getByRole('dialog', { name: 'Kui pikk see lõik on?', exact: true });
  await scaleDialog.getByRole('textbox', { name: 'Vahe sentimeetrites' }).fill('4');
  await button(scaleDialog, 'Kalibreeri').click();
  await expect(saved).toBeVisible();
  await expect
    .poll(async () => (await savedRevision()) ?? 0)
    .toBeGreaterThan(revisionBeforeLibrary);
  await next();

  const revisionBeforeLesson = await savedRevision();
  expect(typeof revisionBeforeLesson).toBe('number');
  const progressBeforeLesson = await progress.innerText();
  await button(panel, 'Kuidas ära tunda?').click();
  await expect(bubble).toBeVisible();
  await expect(paragraphs).toHaveText(content);
  await bubble.getByRole('heading', { name: 'Kuidas komponenti ära tunda?' }).click();
  await expect(bubble).toBeVisible();
  await capture('03-aratundmise-mull');
  await button(bubble, 'Sulge').click();
  await expect(bubble).toBeHidden();
  expect(await savedRevision()).toBe(revisionBeforeLesson);
  await expect(progress).toHaveText(progressBeforeLesson);

  await button(panel, 'Ava Teek').click();
  await place(page, photo, 'Pinnirida 1×N', 235.2, 325.28);
  await expect(panel.getByText('Vale nurk? Vajuta Esc ja siis R.', { exact: true })).toBeVisible();
  await capture('02-pooramise-rida');
});

test('teacher_unpowered_path_end_to_end', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const panel = page.getByRole('region', { name: 'Järgmine samm', exact: true });
  const canvas = page.getByRole('main', { name: 'Plaat', exact: true });
  const photo = canvas.locator('image');
  const top = page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const nextButton = button(panel, 'Järgmine samm');
  const next = () => nextButton.press('Enter');
  const finished = panel
    .locator('.pcbk-guide__body')
    .getByText('Õpitee lõpp: tehtud 10/10, vahele jäetud 0.', { exact: true });
  const stopped = panel.getByText(
    'Toiteta õpitee peatub siin. Lühise otsimist see õpitee veel ei õpeta.',
    { exact: true },
  );
  const airLines = canvas.locator('[data-layer="connections.airLines"] line');
  const marks = canvas.locator('[data-probe-mark]');
  const beep = page.getByRole('group', { name: 'Piiks', exact: true });
  const nets = page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
  const readDoc = () =>
    page.evaluate(async (name) => {
      const read = <T>(request: IDBRequest<T>) =>
        new Promise<T>((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const db = await read(indexedDB.open('bb-projects'));
      try {
        const rows: { doc: BoardDoc }[] = await read(
          db.transaction('projects').objectStore('projects').getAll(),
        );
        return rows.find(({ doc }) => doc.name === name)?.doc;
      } finally {
        db.close();
      }
    }, projectName);
  const expectLesson = async (id: string, text: string) => {
    await expect(panel).toHaveAttribute('data-lesson', id);
    await expect(panel.getByRole('heading', { name: text, exact: true })).toBeVisible();
  };
  const expectRevision = async (after: number) => {
    await expect.poll(async () => (await readDoc())?.rev ?? 0).toBeGreaterThan(after);
    await expect(saved).toBeVisible();
  };
  const returnToLesson = async () => {
    await canvas.press('Control+k');
    const command = page.getByRole('dialog', { name: 'Käsud' }).getByRole('combobox');
    await command.fill('Mine jooksva tunni juurde');
    await command.press('Enter');
    const headingButton = panel.getByRole('button', { expanded: true });
    await expect(headingButton.or(nextButton).and(page.locator(':focus'))).toHaveCount(1);
  };

  const setRole = async (option: string) => {
    const before = (await readDoc())?.rev ?? 0;
    await button(panel, 'Ava võrgusilt').click();
    const label = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
    const role = label.getByRole('combobox', { name: 'Roll' });
    await expect(role).toBeFocused();
    await role.selectOption({ label: option });
    await button(label, 'Salvesta').click();
    await expectRevision(before);
    const view = button(page.getByRole('group', { name: 'Vaade', exact: true }), 'Plaat');
    if ((await view.getAttribute('aria-pressed')) !== 'true') await view.click();
    await tab(page, 'Plaat').click();
    await tab(page, 'Võrgud').click();
    await returnToLesson();
  };
  const probe = async (anchor: string, part: string, pin: string) => {
    const open = button(panel, 'Ava Piiks');
    await open.press('Enter');
    await expect(open).toBeFocused();
    await expect(marks.filter({ hasText: 'MUST · ' + anchor })).toBeVisible();
    await expect(canvas.locator('[data-probe-mark="red"]')).toHaveCount(0);
    await expect(beep).toHaveCount(0);
    await clickPad(page, await boardPad(canvas, part, pin));
    await expect(canvas.locator('[data-probe-mark="red"]')).toHaveText(
      'PUNANE · ' + part + '.' + pin,
    );
  };
  const expectHint = async (pin: string) => {
    for (const label of ['Näita vihjet', 'Näita kohta', 'Näita vastust'])
      await button(panel, label).click();
    await expect(canvas.locator('[data-layer="guide.target"]')).toContainText(pin);
  };
  const record = async (action: 'Piiksub ja ühenda' | 'Ei piiksu') => {
    const before = (await readDoc())?.rev ?? 0;
    const answer = button(beep, action);
    await answer.focus();
    await expect(answer).toBeFocused();
    await answer.press('Enter');
    await expectRevision(before);
    await returnToLesson();
  };

  await page.goto('/');
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(projectName);
  await button(page, 'Alusta').click();
  await expect(page.getByRole('heading', { name: projectName, exact: true })).toBeVisible();
  await top.press('Enter');
  await button(panel, 'Salvesta tööriistade valik').click();
  await expectLesson('guide.inspect', 'Vaata plaat enne mõõtmist silmaga üle.');
  await button(panel, 'Kahjustusi ei leidnud').click();
  await next();
  await expectLesson('guide.prepare', 'Valmista plaat ette.');
  await expect(panel).toContainText('Ühenda lahti toiteallikad. Veendu, et plaat on pingeta.');
  await button(panel, 'Kinnitan').click();
  await expect(nextButton).toBeFocused();
  await next();

  await test.step('Foto avamine ja mõõtkava määramine tunnikaardilt', async () => {
    const addPhoto = button(panel, 'Lisa foto');
    const calibrate = button(page, 'Kalibreeri mõõtkava (K)');
    await expectLesson('photo.image', 'Lisa plaadi foto.');
    await expect(photo).toHaveCount(0);
    const initialRev = (await readDoc())?.rev ?? 0;
    await addPhoto.focus();
    await expect(addPhoto).toBeFocused();
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.keyboard.press('Enter'),
    ]);
    await chooser.setFiles(
      resolve(dirname(testInfo.file), '../../../packages/features/guide/ui/practice/led-board.png'),
    );
    await expect(photo).toBeVisible();
    await expectRevision(initialRev);
    await expect(nextButton).toBeFocused();
    await expect(calibrate).toHaveText('Kalibreerimata');
    await next();

    await expectLesson('photo.calibrate', 'Määra foto mõõtkava.');
    const beforeCalibration = (await readDoc())?.rev ?? 0;
    await button(panel, 'Kalibreeri mõõtkava').click();
    await clickPhoto(page, photo, 250, 360);
    await clickPhoto(page, photo, 650, 360);
    const dialog = page.getByRole('dialog', { name: 'Kui pikk see lõik on?', exact: true });
    const length = dialog.getByRole('textbox', { name: 'Vahe sentimeetrites' });
    await expect(length).toBeFocused();
    await expect(dialog.getByText('Punktide vahe: 400,0 px', { exact: true })).toBeVisible();
    await length.fill('5');
    await button(dialog, 'Kalibreeri').click();
    await expect(calibrate).toHaveText('8,00 px/mm');
    await expectRevision(beforeCalibration);
    await returnToLesson();
    await button(page, 'Sobita').click();
    await next();
  });

  await test.step('Toitepistiku paigutamine', async () => {
    await expectLesson('components.place', 'Leia fotolt toitepistik ja paiguta see.');
    const pads = canvas.locator('[data-layer="components.pins"] [data-pin]');
    await expect(pads).toHaveCount(0);
    const target = button(panel, 'Ava Teek');
    await target.focus();
    await expect(target).toBeFocused();
    await target.press('Enter');
    await expect(page.getByRole('tabpanel', { name: 'Teek', exact: true })).toBeVisible();

    for (const [part, ref, x, y] of [
      ['Pinnirida 1×N', 'J1', 235.2, 325.28],
      ['Takisti SMD', 'R1', 499.5, 312],
      ['LED SMD', 'D1', 870, 311.6],
    ] as const) {
      const before = (await readDoc())?.rev ?? 0;
      await place(page, photo, part, x, y);
      await expectRevision(before);
      const doc = await readDoc();
      expect(doc?.components.find((part) => part.ref === ref)?.pins).toHaveLength(2);
    }
    await expect(pads).toHaveCount(6);
    await tab(page, 'Plaat').click();
    await returnToLesson();
    await expect(panel).toContainText('Kontrolli, kas J1 + ja − vahel piiksub.');
    await next();
  });

  await test.step('Lühisekontrolli vahelejätt, tagasivõtt ja näit ilma ühenduseta', async () => {
    await expectLesson('measurements.continuity', 'Kontrolli, kas J1 + ja − vahel piiksub.');
    const beforeSkip = (await readDoc())?.rev ?? 0;
    await button(panel, 'Jäta vahele').click();
    await expect(panel.getByText('Vahele jäetud', { exact: true })).toBeVisible();
    await expectRevision(beforeSkip);
    expect((await readDoc())?.guide.skipped).toContain('measurements.continuity');
    const beforeUndo = (await readDoc())?.rev ?? 0;
    const undoSkip = button(panel, 'Võta vahelejätt tagasi');
    await undoSkip.focus();
    await expect(undoSkip).toBeFocused();
    await undoSkip.press('Enter');
    await expect(panel.getByText('Tegemata', { exact: true })).toBeVisible();
    await expect(button(panel, 'Jäta vahele')).toBeFocused();
    await expect(undoSkip).toHaveCount(0);
    await expectRevision(beforeUndo);
    expect((await readDoc())?.guide.skipped).not.toContain('measurements.continuity');
    expect((await readDoc())?.measurements).toHaveLength(0);

    const connector = (await readDoc())!.components.find(({ ref }) => ref === 'J1')!;
    const contacts = connector.pins.map(({ id, uid }) => ({ c: connector.id, p: id, uid }));
    const outcomes = [
      ['Piiksub', true, '+ ja − vahel kostis pidev piiks. See viitab lühisele. Ära ühenda toidet.'],
      ['Ei piiksu', false, '+ ja − vahel piiksu ei olnud.'],
      ['Lühike piiks (kondeka vool)', false, 'Lühike piiks viitab kondensaatori laadimisele.'],
    ] as const;
    for (const [label, result, explanation] of outcomes) {
      const beforeReading = (await readDoc())?.rev ?? 0;
      await button(panel, label).click();
      await expect(panel).toContainText(explanation);
      await expectRevision(beforeReading);
      const doc = (await readDoc())!;
      expect(doc.measurements).toHaveLength(1);
      expect(doc.measurements[0]).toMatchObject({
        mode: 'continuity',
        at: contacts[0],
        ref: contacts[1],
        power: 'off',
        beep: result,
      });
      const { note } = doc.measurements[0] as { note?: string };
      expect(note).toBe(
        label.startsWith('Lühike') ? 'Lühike piiks (kondensaatori laadimine)' : undefined,
      );
      expect(doc.connections).toHaveLength(0);
      await expect(airLines).toHaveCount(0);
      await expect(beep).toHaveCount(0);
      if (result) {
        await expect(stopped).toBeVisible();
        await expect(panel).toContainText('Õpitee lõpp: tehtud 6/10, vahele jäetud 0.');
        await expect(panel).toContainText('J1.1');
        await expect(panel).toContainText('J1.2');
        await expect(nextButton).toBeHidden();
        await expect(button(panel, 'Jäta vahele')).toBeHidden();
        await expect(top).toHaveText('Õpetaja · 6/10 tehtud');
        expect(doc.guide.skipped).toEqual([]);

        await button(panel, 'Lühike piiks (kondeka vool)').click();
        await expect.poll(async () => (await readDoc())?.measurements.length).toBe(2);
        await expect(stopped).toBeHidden();
        await expect(nextButton).toBeVisible();
        await button(page, 'Võta tagasi').click();
        await expect(stopped).toBeVisible();
        await expect(nextButton).toBeHidden();
      } else {
        await expect(stopped).toBeHidden();
        await expect(nextButton).toBeVisible();
      }
      await button(page, 'Võta tagasi').click();
      await expect.poll(async () => (await readDoc())?.measurements.length).toBe(0);
      expect((await readDoc())?.connections).toHaveLength(0);
      await expect(button(panel, label)).toBeVisible();
    }
    await button(panel, 'Lühike piiks (kondeka vool)').click();
    await expect.poll(async () => (await readDoc())?.measurements.length).toBe(1);
    await next();
  });

  await test.step('Maandus ja esimene ühendus', async () => {
    await expectLesson('nets.ground', 'Märgi J1 − jalg maaks.');
    await setRole('Maandus (GND)');
    await expect(nets.getByRole('button', { name: / · 1 liige · GND$/ })).toBeVisible();
    await next();

    await expectLesson('measurements.connect', 'Leia punase sondiga kohad, mis piiksuvad maaga.');
    await page.keyboard.press('Escape');
    await clickPad(page, await boardPad(canvas, 'D1', '1'));
    await tab(page, 'Valitud').click();
    await expect(canvas.locator('[data-probe-mark="red"]')).toHaveText('PUNANE · D1.1');
    await probe('J1.2', 'D1', '1');
    await record('Piiksub ja ühenda');
    await expect(airLines).toHaveCount(1);
    const doc = (await readDoc())!;
    expect(doc.measurements).toHaveLength(2);
    expect(doc.measurements[1]).toMatchObject({ atLabel: 'D1.1', refLabel: 'J1.2', beep: true });
    expect(doc.connections).toHaveLength(1);
    await next();
  });

  await test.step('Toiterada ja põhipunkti vaikus', async () => {
    await expectLesson('nets.power', 'Järgi piiksuga + rada mööda plaati.');
    await setRole('5V');
    await expect(nets.getByRole('button', { name: / · 1 liige · 5V$/ })).toBeVisible();
    await expectHint('R1.1');
    await probe('J1.1', 'R1', '1');
    await record('Piiksub ja ühenda');
    await expect(airLines).toHaveCount(2);
    expect((await readDoc())?.connections).toHaveLength(2);
    expect((await readDoc())?.measurements[2]).toMatchObject({
      atLabel: 'R1.1',
      refLabel: 'J1.1',
      beep: true,
    });
    await next();

    await expectLesson('measurements.keypoints', 'Kontrolli, kas + jõuab plaadi põhipunktideni.');
    await expectHint('D1.2');
    await probe('J1.1', 'D1', '2');
    await record('Ei piiksu');
    await expect(panel).toContainText(
      'Nende punktide vahel piiksu ei olnud. Vaata fotolt, mis jääb nende vahele: takisti või diood ei lase piiksu läbi.',
    );
    await button(panel, 'Näita vastust').click();
    await expect(panel).toContainText('Teel võib olla relee, lüliti või transistor');
    expect((await readDoc())?.measurements[3]).toMatchObject({
      atLabel: 'D1.2',
      refLabel: 'J1.1',
      beep: false,
    });
    expect((await readDoc())?.connections).toHaveLength(2);
    await expect(airLines).toHaveCount(2);
    await next();
    await expect(finished).toBeVisible();
    await expect(top).toHaveText('Õpetaja · 10/10 tehtud');
  });

  await test.step('Tõendid säilivad projekti taasavamisel', async () => {
    const before = (await readDoc())!;
    await button(page, 'Tagasi avalehele').click();
    await button(page, 'Ava ' + projectName).click();
    await expect(page.getByRole('heading', { name: projectName, exact: true })).toBeVisible();
    await expect(photo).toBeVisible();
    await expect(button(page, 'Kalibreeri mõõtkava (K)')).toHaveText('8,00 px/mm');
    await expect(airLines).toHaveCount(2);
    await tab(page, 'Plaat').click();
    await tab(page, 'Võrgud').click();
    await expect(nets.getByRole('button', { name: / · 2 liiget · 5V$/ })).toBeVisible();
    await expect(nets.getByRole('button', { name: / · 2 liiget · GND$/ })).toBeVisible();
    expect((await readDoc())?.measurements).toEqual(before.measurements);
    expect((await readDoc())?.connections).toEqual(before.connections);

    await top.press('Enter');
    for (const id of [
      'guide.inspect',
      'guide.prepare',
      'photo.image',
      'photo.calibrate',
      'components.place',
      'measurements.continuity',
      'nets.ground',
      'measurements.connect',
      'nets.power',
      'measurements.keypoints',
    ]) {
      await expect(panel).toHaveAttribute('data-lesson', id);
      if (id === 'guide.inspect') await button(panel, 'Kahjustusi ei leidnud').click();
      if (id === 'guide.prepare') await button(panel, 'Kinnitan').click();
      if (id === 'nets.ground') await button(panel, 'Jah, see').click();
      if (id === 'measurements.continuity')
        await expect(panel).toContainText('Lühike piiks viitab kondensaatori laadimisele.');
      if (id === 'measurements.keypoints')
        await expect(panel).toContainText(
          'Nende punktide vahel piiksu ei olnud. Vaata fotolt, mis jääb nende vahele: takisti või diood ei lase piiksu läbi.',
        );
      await expect(panel.getByText('Tehtud', { exact: true })).toBeVisible();
      await expect(button(panel, 'Võta vahelejätt tagasi')).toHaveCount(0);
      await next();
    }
    await expect(finished).toBeVisible();
    expect((await readDoc())?.rev).toBe(before.rev);
  });
});
