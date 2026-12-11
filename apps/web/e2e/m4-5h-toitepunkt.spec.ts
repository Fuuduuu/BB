import { expect, test, type Locator, type Page } from '@playwright/test';

type PowerType = 'power_plus' | 'power_minus' | 'power_other';
type Pin = { id: string; uid: string; name?: string };
type BoardDoc = {
  name: string;
  components: {
    id: string;
    ref: string;
    pins: Pin[];
    board?: { footprint: string; params: { type?: string } };
  }[];
  measurements: { at: { uid: string }; ref: { uid: string }; beep: boolean }[];
  connections: { a: { pin: { c: string; p: string } }; b: { pin: { c: string; p: string } } }[];
  roles: { kind: string }[];
};

test.use({ viewport: { width: 1500, height: 930 }, actionTimeout: 8000 });

function button(scope: Page | Locator, name: string) {
  return scope.getByRole('button', { name, exact: true });
}

function guide(page: Page) {
  return page.getByRole('region', { name: 'Järgmine samm', exact: true });
}

function board(page: Page) {
  return page.getByRole('main', { name: 'Plaat', exact: true });
}

function pad(page: Page, component: string, pin = '1') {
  return board(page)
    .locator('[data-layer="components.pins"]')
    .locator('[data-component="' + component + '"] [data-pin="' + pin + '"]');
}

function savedDoc(page: Page, name: string) {
  return page.evaluate(async (name) => {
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
  }, name);
}

async function startProject(page: Page, name: string) {
  await page.goto('/');
  await button(page, 'Uus plaat').click();
  await page.getByRole('textbox', { name: 'Nimi' }).fill(name);
  await button(page, 'Alusta').click();
  await page.getByRole('button', { name: /^Õpetaja · \d+\/\d+ tehtud$/ }).click();
  const panel = guide(page);
  await button(panel, 'Salvesta tööriistade valik').click();
  await button(panel, 'Kahjustusi ei leidnud').click();
  await button(panel, 'Järgmine samm').click();
  await button(panel, 'Kinnitan').click();
  await button(panel, 'Järgmine samm').click();

  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 760;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Foto loomiseks puudub lõuend');
    context.fillStyle = '#406753';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(panel, 'Lisa foto').click(),
  ]);
  await chooser.setFiles({
    name: 'toitepunktid.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await expect(board(page).locator('image')).toBeVisible();
  await button(panel, 'Järgmine samm').click();
  await button(panel, 'Kalibreeri mõõtkava').click();
  await clickPhoto(page, 250, 150);
  await clickPhoto(page, 650, 150);
  const scale = page.getByRole('dialog', { name: 'Kui pikk see lõik on?', exact: true });
  await scale.getByRole('textbox', { name: 'Vahe sentimeetrites' }).fill('4');
  await button(scale, 'Kalibreeri').click();
  await button(panel, 'Järgmine samm').click();
}

async function clickPhoto(page: Page, x: number, y: number) {
  const point = await board(page)
    .locator('image')
    .evaluate(
      (image, [x, y]) => {
        const matrix = (image as SVGImageElement).getScreenCTM();
        if (!matrix) throw new Error('Foto asukoht pole teada');
        const screen = new DOMPoint(x, y).matrixTransform(matrix);
        return { x: screen.x, y: screen.y };
      },
      [x, y],
    );
  await page.mouse.click(point.x, point.y);
}

async function chooseEntry(page: Page, name: string) {
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('searchbox').fill(name);
  const entry = button(library, name);
  if ((await entry.getAttribute('aria-expanded')) !== 'true') await entry.click();
  return library;
}

async function commitPlacement(page: Page, library: Locator, x: number, y: number) {
  await button(library, 'Paiguta').click();
  await clickPhoto(page, x, y);
  await button(page, 'Lõpeta paigutamine').click();
}

async function placePoint(page: Page, x: number, y: number, type?: PowerType) {
  const library = await chooseEntry(page, 'Toitepunkt');
  const mark = library.getByRole('combobox', { name: 'Märk', exact: true });
  await expect(mark.locator('option')).toHaveText(['+', '−', 'muu']);
  if (type) await mark.selectOption(type);
  else await expect(mark).toHaveValue('power_plus');
  const previewPad = library.locator('.pcbk-library__preview circle[data-pad="1"]');
  await expect(previewPad).toHaveAttribute('r', '1');
  await expect(previewPad).toHaveAttribute('cx', '0');
  await expect(previewPad).toHaveAttribute('cy', '0');
  await commitPlacement(page, library, x, y);
}

async function setRole(page: Page, label: string) {
  await button(guide(page), 'Ava võrgusilt').click();
  const popup = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
  await popup.getByRole('combobox', { name: 'Roll' }).selectOption({ label });
  await button(popup, 'Salvesta').click();
}

async function showNets(page: Page) {
  await page.getByRole('tab', { name: 'Plaat', exact: true }).click();
  await page.getByRole('tab', { name: 'Võrgud', exact: true }).click();
  return page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
}

async function clickPad(page: Page, component: string, pin = '1') {
  const rect = await pad(page, component, pin).boundingBox();
  if (!rect) throw new Error('Padjand ei ole nähtav');
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
}

test('power_point_keeps_plus_minus_or_other_mark', async ({ page }) => {
  const name = 'Toitepunktide salvestus';
  await startProject(page, name);
  await placePoint(page, 300, 330);
  await placePoint(page, 500, 330, 'power_minus');
  await placePoint(page, 700, 330, 'power_other');

  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(3);
  const before = (await savedDoc(page, name))!.components;
  expect(before.map(({ board }) => board?.params.type)).toEqual([
    'power_plus',
    'power_minus',
    'power_other',
  ]);
  expect(new Set(before.map(({ ref }) => ref)).size).toBe(3);
  expect(new Set(before.map(({ pins }) => pins[0]?.uid)).size).toBe(3);

  await button(page, 'Tagasi avalehele').click();
  await button(page, 'Ava ' + name).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  const boardStatus = page.getByRole('contentinfo', { name: 'Plaadi olek', exact: true });
  await expect(boardStatus.getByText('100 %', { exact: true })).toBeVisible();
  const pointPins = board(page).locator('[data-layer="components.pins"] [data-pin]');
  await expect(pointPins).toHaveCount(3);
  for (const [index, mark] of ['+', '−', 'muu'].entries()) {
    const point = before[index]!;
    expect(point.board?.footprint).toBe('point');
    expect(point.pins).toMatchObject([{ id: '1', uid: expect.any(String) }]);
    await expect(pad(page, point.id)).toBeVisible();
    await expect(pad(page, point.id).locator('circle[fill="var(--pad)"]')).toHaveAttribute(
      'r',
      '10',
    );
    const labels = board(page)
      .locator('[data-layer="components.labels"]')
      .locator('[data-component="' + point.id + '"]');
    await expect(labels.getByText(mark, { exact: true })).toBeVisible();
    await expect(labels.getByText('1', { exact: true })).toHaveCount(0);
  }
  await placePoint(page, 900, 330, 'power_other');
  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(4);
  expect((await savedDoc(page, name))?.components.slice(0, 3)).toEqual(before);
});

test('guide_place_lesson_accepts_power_point', async ({ page }) => {
  test.setTimeout(60_000);
  const name = 'Õpetaja eraldi toitepunktidega';
  await startProject(page, name);
  const panel = guide(page);
  const next = button(panel, 'Järgmine samm');
  await expect(panel).toHaveAttribute('data-lesson', 'components.place');
  await expect(panel).toContainText('Vali Teegist pistik või toitepunktid (+ ja −).');
  await expect(next).toBeHidden();
  await placePoint(page, 300, 330, 'power_other');
  await expect(panel).toHaveAttribute('data-lesson', 'components.place');
  await expect(next).toBeHidden();
  await placePoint(page, 500, 330, 'power_plus');
  await expect(next).toBeHidden();
  await placePoint(page, 700, 330, 'power_minus');
  await expect(next).toBeVisible();
  await next.click();
  await expect(panel).toHaveAttribute('data-lesson', 'measurements.continuity');

  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(3);
  const [, plus, minus] = (await savedDoc(page, name))!.components;
  if (!plus || !minus) throw new Error('Toitepaari punktid puuduvad');
  const shortCheckText = 'Kontrolli, kas ' + plus.ref + ' + ja − vahel piiksub.';
  await expect(panel).toContainText(shortCheckText);

  await placePoint(page, 350, 530, 'power_plus');
  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(4);
  await expect(panel).toContainText(shortCheckText);
  const connectorLibrary = await chooseEntry(page, 'Pinnirida 1×N');
  await connectorLibrary.getByLabel('Jalgu', { exact: true }).fill('2');
  await commitPlacement(page, connectorLibrary, 650, 530);
  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(5);
  const connector = (await savedDoc(page, name))!.components[4]!;
  await expect(panel).toContainText(shortCheckText);
  const connectorLabels = board(page)
    .locator('[data-layer="components.labels"]')
    .locator('[data-component="' + connector.id + '"]');
  await expect(connectorLabels.getByText('1', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Plaat', exact: true }).click();
  await page.getByRole('tab', { name: 'Valitud', exact: true }).click();
  for (const [pin, polarity] of [
    ['2', '+'],
    ['1', '-'],
  ] as const) {
    await clickPad(page, connector.id, pin);
    const field = page.getByRole('textbox', { name: 'Jala ' + pin + ' nimi', exact: true });
    await field.fill(polarity);
    await field.press('Enter');
    await expect
      .poll(
        async () =>
          (await savedDoc(page, name))?.components[4]?.pins.find(({ id }) => id === pin)?.name,
      )
      .toBe(polarity);
    if (pin === '2') await expect(panel).toContainText(shortCheckText);
  }
  await expect(panel).toContainText('Kontrolli, kas ' + connector.ref + ' + ja − vahel piiksub.');
  const undo = button(page, 'Võta tagasi');
  await undo.click();
  await expect(panel).toContainText(shortCheckText);
  await undo.click();
  await undo.click();
  await expect.poll(async () => (await savedDoc(page, name))?.components.length).toBe(4);
  await expect(panel).toContainText(shortCheckText);

  await button(panel, 'Ei piiksu').click();
  await expect
    .poll(async () => (await savedDoc(page, name))?.measurements)
    .toMatchObject([
      { at: { uid: plus.pins[0]!.uid }, ref: { uid: minus.pins[0]!.uid }, beep: false },
    ]);
  await next.click();

  await expect(panel).toHaveAttribute('data-lesson', 'nets.ground');
  await expect(panel).toContainText('Märgi ' + minus.ref + ' − jalg maaks.');
  await expect(board(page).locator('[data-layer="guide.target"]')).toContainText(minus.ref + '.1');
  await setRole(page, 'Maandus (GND)');
  await next.click();

  await expect(panel).toHaveAttribute('data-lesson', 'measurements.connect');
  await button(panel, 'Ava Piiks').click();
  await expect(board(page).locator('[data-probe-mark="black"]')).toHaveText(
    'MUST · ' + minus.ref + '.1',
  );
  await clickPad(page, plus.id);
  const beep = page.getByRole('group', { name: 'Piiks', exact: true });
  await button(beep, 'Piiksub ja ühenda').click();
  await expect.poll(async () => (await savedDoc(page, name))?.measurements.length).toBe(2);
  const connected = (await savedDoc(page, name))!;
  expect(connected.measurements[1]).toMatchObject({
    at: { uid: plus.pins[0]!.uid },
    ref: { uid: minus.pins[0]!.uid },
    beep: true,
  });
  expect(connected.connections).toMatchObject([
    { a: { pin: { c: minus.id, p: '1' } }, b: { pin: { c: plus.id, p: '1' } } },
  ]);
  const nets = await showNets(page);
  await expect(nets.getByRole('button', { name: / · 2 liiget · GND$/ })).toBeVisible();

  await expect(panel).toHaveAttribute('data-lesson', 'measurements.continuity');
  await expect(panel).toContainText(
    'Toiteta õpitee peatub siin. Lühise otsimist see õpitee veel ei õpeta.',
  );
  await expect(next).toBeHidden();
  await button(panel, 'Ei piiksu').click();
  await next.click();
  await expect(panel).toHaveAttribute('data-lesson', 'nets.ground');
  await button(panel, 'Jah, see').click();
  await next.click();

  await expect(panel).toHaveAttribute('data-lesson', 'measurements.connect');
  await expect(next).toBeHidden();
  await button(panel, 'Jäta vahele').click();
  await next.click();

  await expect(panel).toHaveAttribute('data-lesson', 'nets.power');
  await setRole(page, '5V');
  await expect
    .poll(async () => (await savedDoc(page, name))?.roles.map(({ kind }) => kind))
    .toContain('power');
  expect((await savedDoc(page, name))?.connections).toEqual(connected.connections);
  await showNets(page);
  await expect(nets.getByRole('button', { name: / · 2 liiget · 5V$/ })).toBeVisible();
  await expect(next).toBeHidden();
});
