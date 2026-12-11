import { dirname, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const projectName = 'Õpetaja toiteta õpitee';
const photoLesson = 'Lisa plaadi foto.';
const calibrationLesson = 'Määra foto mõõtkava.';
const pinLesson = 'Leia J1 plussjalg (+).';
const groundLesson = 'Määra esimene maanduspunkt.';
const continuityLesson = 'Kontrolli, et toite + ja − vahel pole lühist.';
const connectionLesson = 'Leia jalg, kuhu J1.2 edasi läheb.';
const traceLesson = 'Joonista fotol nähtav rada.';

const traceWaypoints = [
  [236, 518],
  [960, 518],
  [960, 312],
] as const;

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

async function setPowerRole(page: Page, canvas: Locator) {
  const view = page.getByRole('group', { name: 'Vaade', exact: true });
  await button(view, 'Skeem').click();
  await tab(page, 'Plaat').click();
  await tab(page, 'Komponendid').click();
  const components = page.getByRole('tabpanel', { name: 'Komponendid', exact: true });
  await components.getByRole('radio', { name: /Paigutamata/ }).click();
  const header = components.getByRole('listitem').filter({ has: button(page, 'Vali J1') });
  await button(header, 'Paiguta skeemile').click();
  await canvas.getByRole('img', { name: 'Plaat', exact: true }).click();

  const pin = canvas.locator('g[data-symbol="box"] line[data-pin="1"]');
  const endpoint = await pin.evaluate((element) => {
    const line = element as SVGLineElement;
    const matrix = line.getScreenCTM();
    if (!matrix) throw new Error('Skeemijala asukoht pole teada');
    const { x, y } = new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value).matrixTransform(
      matrix,
    );
    return { x, y };
  });
  await page.mouse.click(endpoint.x, endpoint.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Võrgusilt…', exact: true }).click();
  const label = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
  await label.getByRole('textbox', { name: 'Nimi' }).fill('5 V sisend');
  await label.getByRole('combobox', { name: 'Roll' }).selectOption({ label: '5V' });
  await button(label, 'Salvesta').click();
  await button(view, 'Plaat').click();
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
  const panel = page.getByRole('region', { name: 'Järgmine samm', exact: true });
  const canvas = page.getByRole('main', { name: 'Plaat', exact: true });
  const photo = canvas.locator('image');
  const saved = page.getByRole('status').filter({ hasText: 'Salvestatud' });
  const top = page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ });
  const heading = (name: string) => panel.getByRole('heading', { name, exact: true });
  const titleButton = (name: string) => button(panel, 'Õpetaja · ' + name);
  const nextButton = button(panel, 'Järgmine samm');
  const next = () => nextButton.press('Enter');
  const airLine = canvas.locator('[data-layer="connections.airLines"] line');
  const trace = canvas.locator('[data-layer="connections.traces"] polyline');
  const beep = page.getByRole('group', { name: 'Piiks', exact: true });
  const measurements = page.getByRole('tabpanel', { name: 'Mõõtmised', exact: true });
  const measurementRecords = measurements.getByRole('button', { name: /^Kustuta mõõtmine/ });
  const pairRecord = button(measurements, 'Kustuta mõõtmine piiksub D1.1 → J1.2');
  const shortRecord = button(measurements, 'Kustuta mõõtmine ei piiksu J1.1 → J1.2');
  const nets = page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
  const openCurrentLesson = async () => {
    await canvas.press('Control+k');
    const command = page.getByRole('dialog', { name: 'Käsud' }).getByRole('combobox');
    await command.fill('Mine jooksva tunni juurde');
    await command.press('Enter');
  };
  const returnToLesson = async (name: string) => {
    await openCurrentLesson();
    await expect(heading(name)).toBeVisible();
    await expect(titleButton(name).or(nextButton).and(page.locator(':focus'))).toHaveCount(1);
  };

  await page.goto('/');
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(projectName);
  await button(page, 'Alusta').click();
  await expect(page.getByRole('heading', { name: projectName, exact: true })).toBeVisible();
  await top.press('Enter');
  await button(panel, 'Salvesta tööriistade valik').click();
  await button(panel, 'Kinnitan').click();
  await next();

  await test.step('Foto avamine ja mõõtkava määramine tunnikaardilt', async () => {
    const addPhoto = button(panel, 'Lisa foto');
    const calibrate = button(page, 'Kalibreeri mõõtkava (K)');
    await expect(heading(photoLesson)).toBeVisible();
    await expect(photo).toHaveCount(0);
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
    await expect(saved).toBeVisible();
    await expect(nextButton).toBeFocused();
    await expect(calibrate).toHaveText('Kalibreerimata');

    await next();
    await expect(heading(calibrationLesson)).toBeVisible();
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
    await expect(saved).toBeVisible();
    await returnToLesson(calibrationLesson);
    await button(page, 'Sobita').click();
    await next();
  });

  await test.step('Pistiku paigutamine ja J1.1 valik klaviatuuriga naasmise järel', async () => {
    await expect(canvas.locator('[data-layer="components.pins"] [data-pin]')).toHaveCount(0);
    await button(panel, 'Ava Teek').click();
    await expect(page.getByRole('tabpanel', { name: 'Teek', exact: true })).toBeVisible();
    await place(page, photo, 'Pinnirida 1×N', 235.2, 325.28);
    await place(page, photo, 'LED SMD', 870, 311.6);
    await expect(canvas.locator('[data-layer="components.pins"] [data-pin]')).toHaveCount(4);
    await tab(page, 'Plaat').click();
    await next();
    await expect(heading(pinLesson)).toBeVisible();
    await button(panel, 'Vali teine').click();
    const j11 = await boardPad(canvas, 'J1', '1');
    await expect(j11.locator('[stroke="var(--sel)"]')).toHaveCount(0);
    await expect(button(panel, 'Jah, see')).toHaveCount(0);
    await clickPad(page, j11);
    await expect(j11.locator('[stroke="var(--sel)"]')).toBeVisible();
    await returnToLesson(pinLesson);
    await expect(
      panel.getByText('Leitud: J1.1. Kas see on õige jalg?', { exact: true }),
    ).toBeVisible();
    await tab(page, 'Mõõtmised').click();
    await expect(measurementRecords).toHaveCount(0);
    await expect(airLine).toHaveCount(0);
    await returnToLesson(pinLesson);
    await button(panel, 'Jah, see').click();
    await expect(nextButton).toBeVisible();
    await setPowerRole(page, canvas);
    await tab(page, 'Võrgud').click();
    await expect(button(nets, '5 V sisend · 1 liige · 5V')).toBeVisible();
    await returnToLesson(pinLesson);
    await next();
  });

  await test.step('J1.2 saab maandusrolli', async () => {
    await expect(heading(groundLesson)).toBeVisible();
    await expect(nets.getByRole('button', { name: / · GND$/ })).toHaveCount(0);
    await button(panel, 'Ava võrgusilt').click();
    const label = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
    const role = label.getByRole('combobox', { name: 'Roll' });
    await expect(role).toBeFocused();
    await role.selectOption({ label: 'Maandus (GND)' });
    await button(label, 'Salvesta').click();
    await returnToLesson(groundLesson);
    await expect(panel).toContainText('Leitud: J1.2');
    await expect(nets.getByRole('button', { name: / · 1 liige · GND$/ })).toBeVisible();
    await next();
  });

  const openBeep = async (lesson: 'short-check' | 'connection') => {
    await button(panel, 'Ava Piiks').click();
    const connect = button(beep, 'Piiksub ja ühenda');
    if (lesson === 'short-check') {
      await expect(connect).toHaveCount(0);
      await expect(button(beep, 'Ainult mõõtmine')).toBeFocused();
    } else {
      await expect(connect).toBeFocused();
      await expect(button(beep, 'Ainult mõõtmine')).toBeVisible();
    }
    await expect(button(beep, 'Ei piiksu')).toBeVisible();
    const red = lesson === 'short-check' ? 'J1' : 'D1';
    await expect(canvas.locator('[data-probe-mark="black"]')).toHaveText('MUST · J1.2');
    await expect(canvas.locator('[data-probe-mark="red"]')).toHaveText('PUNANE · ' + red + '.1');
    await clickPad(page, await boardPad(canvas, red, '1'));
    if (lesson === 'short-check') await expect(connect).toHaveCount(0);
  };

  await test.step('Lühisekontrolli vahelejätt, tagasivõtt ja eraldi näit', async () => {
    await tab(page, 'Mõõtmised').click();
    await returnToLesson(continuityLesson);
    await expect(panel).toHaveAttribute('data-lesson', 'measurements.continuity');
    await expect(measurementRecords).toHaveCount(0);
    await expect(titleButton(continuityLesson)).toContainText('Tegemata');
    await button(panel, 'Jäta vahele').click();
    await expect(titleButton(continuityLesson)).toContainText('Vahele jäetud');
    await expect(measurementRecords).toHaveCount(0);
    await expect(saved).toBeVisible();
    const unskip = button(panel, 'Võta vahelejätt tagasi');
    await unskip.focus();
    await expect(unskip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(titleButton(continuityLesson)).toContainText('Tegemata');
    await expect(button(panel, 'Jäta vahele')).toBeFocused();
    await expect(unskip).toHaveCount(0);
    await expect(measurementRecords).toHaveCount(0);

    await openBeep('short-check');
    await page.mouse.move(8, 3);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: 'output/playwright/m4-5g/01-luhisekontroll-piiks.png',
      animations: 'disabled',
    });
    await page.keyboard.press('n');
    await returnToLesson(continuityLesson);
    await expect(panel).toHaveAttribute('data-lesson', 'measurements.continuity');
    await expect(shortRecord).toHaveCount(1);
    await expect(pairRecord).toHaveCount(0);
    await expect(airLine).toHaveCount(0);
    await next();
  });

  await test.step('Kinnitatud ühendus ja nähtava raja tõend', async () => {
    const connection = panel.getByText('Ühendus · J1.2 → D1.1', { exact: true });
    const measure = panel.getByText('Mõõtmine · Piiksus', { exact: true });
    await expect(heading(connectionLesson)).toBeVisible();
    await expect(pairRecord).toHaveCount(0);
    await expect(connection).toHaveCount(0);
    await openBeep('connection');
    await button(beep, 'Ainult mõõtmine').click();
    await returnToLesson(connectionLesson);
    await expect(pairRecord).toHaveCount(1);
    await expect(measure).toBeVisible();
    await expect(connection).toHaveCount(0);
    await expect(airLine).toHaveCount(0);
    await openBeep('connection');
    await button(beep, 'Piiksub ja ühenda').click();
    await returnToLesson(connectionLesson);
    await expect(measure).toBeVisible();
    await expect(connection).toBeVisible();
    await expect(pairRecord).toHaveCount(2);
    await expect(airLine).toHaveCount(1);
    await next();

    await expect(heading(traceLesson)).toBeVisible();
    await expect(trace).toHaveCount(0);
    const from = (await airLine.getAttribute('x1')) + ',' + (await airLine.getAttribute('y1'));
    const to = (await airLine.getAttribute('x2')) + ',' + (await airLine.getAttribute('y2'));
    await button(panel, 'Joonista rada fotol').click();
    await expect(page.getByRole('status').filter({ hasText: 'Rada · pealmine' })).toBeVisible();
    for (const [x, y] of traceWaypoints) await clickPhoto(page, photo, x, y);
    await clickPad(page, await boardPad(canvas, 'D1', '1'));
    await returnToLesson(traceLesson);
    await expect(panel).toContainText('Leitud: Rada on fotole joonistatud.');
    await expect(airLine).toHaveCount(0);
    await expect(trace).toBeVisible();
    const points = (await trace.getAttribute('points'))?.split(' ') ?? [];
    expect([points[0], points.at(-1)]).toEqual([from, to]);
    await next();
  });

  const safety = page.getByRole('region', { name: 'Ohutustõend', exact: true });
  const safetyTable = safety.getByRole('table', { name: 'Ohutustõend', exact: true });
  const rail = safetyTable.locator('tr[data-safety-row="rail"]').filter({ hasText: '5 V sisend' });
  const checklist = safety.getByRole('region', { name: 'Enne pingestamist', exact: true });
  const chooseRailPair = async () => {
    await rail.getByRole('combobox', { name: 'Rööpa jalg' }).selectOption({ label: 'J1.1' });
    await rail.getByRole('combobox', { name: 'Võrdlusmaa' }).selectOption({ label: 'J1.2' });
  };
  const expectSafety = async () => {
    await expect(safetyTable).toBeVisible();
    await expect(rail).toBeVisible();
    await expect(rail.getByText('Mõõtmata', { exact: true })).toBeVisible();
    await expect(checklist).toBeVisible();
    await expect(checklist.getByRole('button')).toHaveCount(0);
    await expect(safety.getByRole('button', { name: /^Pingesta/ })).toHaveCount(0);
    await expect(safety.getByText('Pingestamise otsustab tehnik.', { exact: true })).toBeVisible();
  };

  await test.step('Ohutustabel ja salvestatud tõendid pärast taasavamist', async () => {
    await expectSafety();
    const railBeep = button(measurements, 'Kustuta mõõtmine piiksub J1.1 → J1.2');
    await expect(railBeep).toHaveCount(0);
    await chooseRailPair();
    await button(rail, 'Ava mõõtmine').click();
    const measure = page.getByRole('region', { name: 'Mõõda', exact: true });
    const mode = measure.getByRole('combobox', { name: 'Režiim' });
    await expect(mode.locator('option:checked')).toHaveText('Takistus');
    await expect(measure.getByRole('group', { name: 'Punane sond' })).toContainText('J1.1');
    await expect(measure.getByRole('group', { name: 'Must sond' })).toContainText('J1.2');
    await mode.selectOption({ label: 'Läbivus' });
    await button(measure, 'Piiksub').click();
    await tab(page, 'Plaat').click();
    await tab(page, 'Mõõtmised').click();
    await expect(railBeep).toHaveCount(1);
    await expectSafety();
    await expect(saved).toBeVisible();
    await button(page, 'Tagasi avalehele').click();
    await button(page, 'Ava ' + projectName).click();
    await expect(page.getByRole('heading', { name: projectName, exact: true })).toBeVisible();
    await expect(photo).toBeVisible();
    await expect(trace).toBeVisible();
    await expect(airLine).toHaveCount(0);
    await tab(page, 'Plaat').click();
    await tab(page, 'Võrgud').click();
    await expect(button(nets, '5 V sisend · 1 liige · 5V')).toBeVisible();
    await expect(nets.getByRole('button', { name: / · 2 liiget · GND$/ })).toBeVisible();
    await tab(page, 'Mõõtmised').click();
    await expect(pairRecord).toHaveCount(2);
    await expect(shortRecord).toHaveCount(1);
    await expect(railBeep).toHaveCount(1);

    await openCurrentLesson();
    await button(panel, 'Kinnitan').click();
    await next();
    await expect(heading(photoLesson)).toBeVisible();
    await expect(button(page, 'Kalibreeri mõõtkava (K)')).toHaveText('8,00 px/mm');
    await next();
    await expect(heading(calibrationLesson)).toBeVisible();
    await next();
    await next();
    await expect(heading(pinLesson)).toBeVisible();
    await expect(panel).toContainText('Leitud: J1.1. Kas see on õige jalg?');
    await button(panel, 'Jah, see').click();
    await next();
    await expect(heading(groundLesson)).toBeVisible();
    await expect(panel).toContainText('J1.2');
    await button(panel, 'Jah, see').click();
    for (const name of [groundLesson, continuityLesson, connectionLesson, traceLesson]) {
      await expect(heading(name)).toBeVisible();
      await expect(titleButton(name)).toContainText('Tehtud');
      await expect(panel.getByText('Vahele jäetud', { exact: true })).toHaveCount(0);
      await expect(button(panel, 'Võta vahelejätt tagasi')).toHaveCount(0);
      await next();
    }
    await chooseRailPair();
    await expectSafety();
  });
});
