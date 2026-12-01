import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import {
  clickScene,
  clickSchematicPin,
  fixture,
  press,
  schematicCanvas,
  view,
} from './full-flow-drawing';
import { createBoard } from './photo-flow-helpers';

const name = 'Sünteetiline skeem · maanduse rühmad';
const a = { x: 111.76, y: 127 };
const b = { x: 182.88, y: 127 };
const c = { x: 223.52, y: 127 };
const d = { x: 294.64, y: 127 };
const junction = { x: 147.32, y: 127 };
const anchorId = (id: number) => `cmp_tp${id}:1`;
const pin = (id: number) => ({ pin: { c: `cmp_tp${id}`, p: '1' } });
const branch = { junction: 'jun_ground' };

function terminal(index: number, at: Vec2, rot: 0 | 180): Component {
  const id = `cmp_tp${index}`;
  return {
    id,
    ref: `TP${index}`,
    kind: 'testpoint',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: [{ id: '1', uid: `pin_tp${index}`, nc: false }],
    schematic: { at, symbol: 'terminal', rot, mirror: false },
  };
}

const seed: Pick<BoardDoc, 'components' | 'connections' | 'junctions' | 'netLabels'> = {
  components: [
    terminal(1, a, 180),
    terminal(2, b, 0),
    terminal(3, c, 180),
    terminal(4, d, 0),
    terminal(5, { x: 160.02, y: 175.26 }, 180),
    terminal(6, { x: 246.38, y: 175.26 }, 0),
  ],
  junctions: [{ id: branch.junction, schematic: { at: junction } }],
  connections: [
    { id: 'con_left_a', a: pin(1), b: branch, basis: 'assumed' },
    { id: 'con_left_b', a: branch, b: pin(2), basis: 'assumed' },
    { id: 'con_gap', a: pin(2), b: pin(3), basis: 'assumed' },
    { id: 'con_right', a: pin(3), b: pin(4), basis: 'assumed' },
    {
      id: 'con_power',
      a: pin(5),
      b: pin(6),
      basis: 'assumed',
      schematic: { waypoints: [] },
    },
  ],
  netLabels: [
    { id: 'lbl_ground', anchor: pin(1), roleId: 'rol_gnd', name: 'AGND', source: 'user' },
    { id: 'lbl_branch', anchor: branch, name: 'Maa haru', source: 'user' },
    { id: 'lbl_power', anchor: pin(5), roleId: 'rol_5v', source: 'user' },
  ],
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
            Object.assign(project.doc, seed);
            found = true;
            entry.update(project);
          };
          transaction.oncomplete = () =>
            found ? resolve() : reject(new Error('Synthetic project missing'));
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
    },
    { name, seed },
  );
}

async function screenPoint(page: Page, at: Vec2) {
  return schematicCanvas(page)
    .locator('[data-scene]')
    .evaluate((scene, at) => {
      const matrix = (scene as SVGGraphicsElement).getScreenCTM();
      if (!matrix) throw new Error('Missing schematic transform');
      const { x, y } = new DOMPoint(at.x, at.y).matrixTransform(matrix);
      return { x, y };
    }, at);
}

async function svgAnchor(locator: Locator, kind: 'pin' | 'junction' | 'symbol' | 'label') {
  return locator.evaluate((element, kind) => {
    const svg = element as SVGGraphicsElement;
    const point = (() => {
      switch (kind) {
        case 'pin': {
          const { x1, y1 } = svg as SVGLineElement;
          return new DOMPoint(x1.baseVal.value, y1.baseVal.value);
        }
        case 'junction': {
          const { cx, cy } = svg as SVGCircleElement;
          return new DOMPoint(cx.baseVal.value, cy.baseVal.value);
        }
        case 'label': {
          const { x, y } = svg as SVGTextElement;
          return new DOMPoint(x.baseVal.getItem(0).value, y.baseVal.getItem(0).value);
        }
        case 'symbol':
          return new DOMPoint(0, 0);
      }
    })();
    const matrix = svg.getScreenCTM();
    if (!matrix) throw new Error('Missing anchor transform');
    const { x, y } = point.matrixTransform(matrix);
    return { x, y };
  }, kind);
}

const delta = (before: Vec2, after: Vec2) => ({ x: after.x - before.x, y: after.y - before.y });
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

async function beginDrag(page: Page, start: Vec2, end: Vec2) {
  const startScreen = await screenPoint(page, start);
  const endScreen = await screenPoint(page, end);
  await page.mouse.move(startScreen.x, startScreen.y);
  await page.mouse.down();
  await page.mouse.move(endScreen.x, endScreen.y, { steps: 6 });
}

test.use({ viewport: { width: 1440, height: 960 }, colorScheme: 'light' });

test('each_drawn_power_group_stays_identifiable_on_the_schematic', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(8_000);
  await createBoard(page, name);
  await page.getByRole('button', { name: 'Tagasi avalehele', exact: true }).click();
  await seedProject(page);
  await page.getByRole('button', { name: `Ava ${name}`, exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  const { saved } = await fixture(page, name);
  await view(page, 'Skeem');

  const svg = schematicCanvas(page);
  const roleMarkers = svg.locator('[data-net-symbol="ground"]');
  const marker = (id: number) =>
    svg.locator(`[data-net-anchor="${anchorId(id)}"][data-net-symbol="ground"] path`);
  const label = (id: string) => svg.locator(`text:has([data-net-label="${id}"])`);
  const pinLine = (id: number) => svg.locator(`[data-component="cmp_tp${id}"] line[data-pin="1"]`);
  const junctionDot = svg.locator('[data-junction="jun_ground"]');
  const expectedMarkers = async (ids: number[], message: string) => {
    await expect(roleMarkers, message).toHaveCount(ids.length);
    for (const id of ids) await expect(marker(id)).toBeVisible();
  };

  async function draw(id: string, start: number | Vec2, end: number | Vec2) {
    await press(page, 'w', svg);
    for (const at of [start, end]) {
      if (typeof at === 'number') await clickSchematicPin(page, `cmp_tp${at}`, '1');
      else await clickScene(page, at);
    }
    await expect(svg.locator(`[data-connection="${id}"][data-drawing="wire"]`)).toHaveCount(1);
    await press(page, 'Escape', svg);
  }

  await expectedMarkers([1, 2, 3, 4], 'Four visible unwired pins have four ground marks');
  await draw('con_left_a', 1, junction);
  await draw('con_left_b', junction, 2);
  await expectedMarkers([1, 3, 4], 'Drawn A–B gets one mark, and isolated C and D each get one');

  await draw('con_gap', 2, 3);
  await expectedMarkers([1, 4], 'Drawing B–C adds C to A–B and leaves D marked on its own');
  await press(page, 'Control+z', svg);
  await expectedMarkers([1, 3, 4], 'One Undo restores all three original marks');

  await draw('con_right', 3, 4);
  await expectedMarkers([1, 3], 'Both drawn groups of the same ground net keep a mark');
  await expect(svg.locator('[data-net-symbol="power"]')).toContainText('5V');
  await expect(svg.locator('[data-drawing="air"]')).toHaveCount(0);

  const empty = await screenPoint(page, { x: (b.x + c.x) / 2, y: b.y });
  await page.mouse.click(empty.x, empty.y, { button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Kustuta ühendus', exact: true })).toHaveCount(0);
  await press(page, 'Escape', svg);

  await draw('con_gap', 2, 3);
  await expectedMarkers([1], 'Drawing across the gap creates one marked group');
  await press(page, 'Control+z', svg);
  await expect(svg.locator('[data-connection="con_gap"]')).toHaveCount(0);
  await expectedMarkers([1, 3], 'One Undo restores both marks at their previous anchors');
  await expect(page.getByRole('status').filter({ hasText: 'Salvestatud' })).toBeVisible();

  await test.step('The component marker and label follow the pin before release', async () => {
    const beforePin = await svgAnchor(pinLine(1), 'pin');
    const beforeMarker = await svgAnchor(marker(1), 'symbol');
    const beforeLabel = await svgAnchor(label('lbl_ground'), 'label');
    const stillMarker = await svgAnchor(marker(3), 'symbol');
    const before = await saved();
    const moved = { ...a, y: 101.6 };

    await beginDrag(page, a, moved);
    await expect
      .poll(async () => distance(beforePin, await svgAnchor(pinLine(1), 'pin')))
      .toBeGreaterThan(12);
    const previewPin = await svgAnchor(pinLine(1), 'pin');
    await expect
      .poll(async () =>
        distance(
          delta(beforeMarker, await svgAnchor(marker(1), 'symbol')),
          delta(beforePin, previewPin),
        ),
      )
      .toBeLessThan(0.02);
    await expect
      .poll(async () =>
        distance(
          delta(beforeLabel, await svgAnchor(label('lbl_ground'), 'label')),
          delta(beforePin, previewPin),
        ),
      )
      .toBeLessThan(0.02);
    const previewMarker = await svgAnchor(marker(1), 'symbol');
    expect(distance(await svgAnchor(marker(3), 'symbol'), stillMarker)).toBeLessThan(0.02);
    expect(await saved()).toEqual(before);
    await page.mouse.up();
    await expect.poll(async () => (await saved()).components[0]?.schematic?.at).toEqual(moved);
    expect(distance(await svgAnchor(marker(1), 'symbol'), previewMarker)).toBeLessThan(0.02);
    await press(page, 'Control+z', svg);
    await expect.poll(async () => (await saved()).components[0]?.schematic?.at).toEqual(a);
    expect(distance(await svgAnchor(marker(1), 'symbol'), beforeMarker)).toBeLessThan(0.02);
  });

  await test.step('Esc cancels the junction and label preview without a save', async () => {
    const beforeDot = await svgAnchor(junctionDot, 'junction');
    const beforeLabel = await svgAnchor(label('lbl_branch'), 'label');
    const stillMarker = await svgAnchor(marker(3), 'symbol');
    const before = await saved();
    await beginDrag(page, junction, { ...junction, y: 152.4 });
    await expect
      .poll(async () => distance(beforeDot, await svgAnchor(junctionDot, 'junction')))
      .toBeGreaterThan(12);
    const previewDot = await svgAnchor(junctionDot, 'junction');
    await expect
      .poll(async () =>
        distance(
          delta(beforeLabel, await svgAnchor(label('lbl_branch'), 'label')),
          delta(beforeDot, previewDot),
        ),
      )
      .toBeLessThan(0.02);
    expect(distance(await svgAnchor(marker(3), 'symbol'), stillMarker)).toBeLessThan(0.02);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect
      .poll(async () => distance(await svgAnchor(junctionDot, 'junction'), beforeDot))
      .toBeLessThan(0.02);
    expect(distance(await svgAnchor(label('lbl_branch'), 'label'), beforeLabel)).toBeLessThan(0.02);
    expect(await saved()).toEqual(before);
  });

  await page.getByRole('button', { name: 'Sobita', exact: true }).click();
  await expect(svg).toHaveCSS('transform', 'none');
  const zoom = page.locator('.pcbk-view-controls').getByText(/^\d+ %$/);
  const center = await screenPoint(page, { x: (a.x + d.x) / 2, y: (a.y + 175.26) / 2 });
  await page.mouse.move(center.x, center.y);
  const fitted = Number.parseInt(await zoom.innerText(), 10);
  await page.mouse.wheel(0, Math.round(Math.log(fitted / 130) / 0.002));
  await expect(zoom).toHaveText(/^(?:12[7-9]|13[0-3]) %$/);
  await expect(svg).toHaveCSS('transform', 'none');
  for (const path of await svg.locator('[data-net-symbol] path').all()) {
    await expect(path).toBeInViewport({ ratio: 1 });
  }
  await page.mouse.move(12, 12);
  const background = () =>
    page.locator('html').evaluate((root) => getComputedStyle(root).getPropertyValue('--bg').trim());
  const lightBackground = await background();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    if (colorScheme === 'dark') await expect.poll(background).not.toBe(lightBackground);
    await page.screenshot({ path: testInfo.outputPath(`role-groups-${colorScheme}.png`) });
  }
});
