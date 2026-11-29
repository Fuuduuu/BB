import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Vec2 } from '@pcbk/domain';
import {
  airLines,
  boardPin,
  clickBoardPin,
  clickScene,
  clickSchematicPin,
  fixture,
  jumpers,
  placeSymbols,
  positions,
  press,
  properties,
  row,
  schematicCanvas,
  symbol,
  traces,
  view,
  wires,
} from './full-flow-drawing';
import type { Fixture } from './full-flow-drawing';
import { center } from './photo-flow-helpers';

type Drawing = BoardDoc['connections'][number];

async function drawTraceAndBranch(page: Page, f: Fixture, clickPhoto: (at: Vec2) => Promise<void>) {
  await press(page, 't');
  await clickBoardPin(page, f.id('J1'), 'A4B9');
  await clickPhoto({ x: 390, y: 200 });
  await clickPhoto({ x: 225, y: 200 });
  await clickBoardPin(page, f.id('C1'), '1');
  await expect(traces(page)).toHaveCount(1);
  await expect.poll(async () => (await f.saved()).connections[0]?.board?.waypoints.length).toBe(2);
  const first = (await f.saved()).connections[0]!;
  expect([first.a, first.b]).toEqual([f.pin('J1', 'A4B9'), f.pin('C1', '1')]);
  await clickBoardPin(page, f.id('U2'), '3');
  await clickPhoto({ x: 310, y: 200 });
  await expect(traces(page)).toHaveCount(3);
  await expect.poll(async () => (await f.saved()).junctions.length).toBe(1);
  const branch = await f.saved();
  const incident = branch.connections.map(({ a, b }) => ('junction' in a ? b : a));
  expect(incident).toHaveLength(3);
  expect(incident).toEqual(
    expect.arrayContaining([f.pin('J1', 'A4B9'), f.pin('C1', '1'), f.pin('U2', '3')]),
  );
  for (const { a, b } of branch.connections) {
    expect([a, b]).toContainEqual({ junction: branch.junctions[0]!.id });
  }

  // The wire layer can cross a copper trace without creating electrical contact.
  await page.keyboard.press('l');
  await page.keyboard.press('l');
  await clickBoardPin(page, f.id('C2'), '2');
  await clickPhoto({ x: 181, y: 173 });
  await clickBoardPin(page, f.id('U1'), '7');
  await expect(jumpers(page)).toHaveCount(1);
  await expect.poll(async () => (await f.saved()).connections.length).toBe(4);
  const crossed = await f.saved();
  expect(crossed.junctions).toEqual(branch.junctions);
  expect(crossed.connections.slice(0, 3)).toEqual(branch.connections);
  expect(crossed.connections[3]).toMatchObject({
    a: f.pin('C2', '2'),
    b: f.pin('U1', '7'),
    board: { kind: 'wire' },
  });
  const intersects = await jumpers(page).evaluate((element) => {
    const wire = element as SVGPathElement;
    const copper = Array.from(
      document.querySelectorAll<SVGPolylineElement>('[data-layer="connections.traces"] polyline'),
    );
    const length = wire.getTotalLength();
    return Array.from({ length: 301 }, (_, i) => wire.getPointAtLength((length * i) / 300)).some(
      (point) => copper.some((trace) => trace.isPointInStroke(point)),
    );
  });
  expect(intersects).toBe(true);
  await page.keyboard.press('Escape');
}

async function addResistor(page: Page, f: Fixture, clickPhoto: (at: Vec2) => Promise<void>) {
  await placeSymbols(page, [
    ['U1', positions.u1],
    ['C1', positions.c1],
    ['J2', positions.j2],
  ]);
  await page.getByRole('tab', { name: 'Teek', exact: true }).click();
  const library = page.getByRole('tabpanel', { name: 'Teek', exact: true });
  await library.getByRole('button', { name: 'Takisti SMD', exact: true }).click();
  await library.getByRole('button', { name: 'Paiguta', exact: true }).click();
  await clickScene(page, positions.r5);
  await page.keyboard.press('Escape');
  const readResistor = async () =>
    (await f.saved()).components.find(({ ref }) => ref.startsWith('R'));
  await expect.poll(async () => Boolean((await readResistor())?.schematic)).toBe(true);
  const resistor = (await readResistor())!;
  expect(resistor.board).toBeUndefined();
  await clickScene(page, resistor.schematic!.at);
  const reference = properties(page).getByRole('textbox', { name: 'Tähis', exact: true });
  await reference.fill('R5');
  await reference.press('Enter');

  await press(page, 'w', schematicCanvas(page));
  await clickSchematicPin(page, f.id('U1'), '2');
  await clickSchematicPin(page, resistor.id, '1');
  await expect(wires(page)).toHaveCount(1);
  await clickSchematicPin(page, resistor.id, '2');
  await clickSchematicPin(page, f.id('C1'), '1');
  await expect(wires(page)).toHaveCount(2);
  await expect
    .poll(async () => (await f.saved()).connections.filter(({ schematic }) => schematic).length)
    .toBe(2);
  const written = (await f.saved()).connections.filter(({ schematic }) => schematic);
  expect(written.map(({ a, b }) => [a, b])).toEqual([
    [f.pin('U1', '2'), { pin: { c: resistor.id, p: '1' } }],
    [{ pin: { c: resistor.id, p: '2' } }, f.pin('C1', '1')],
  ]);
  await page.keyboard.press('Escape');
  await view(page, 'Plaat');
  await expect(airLines(page)).toHaveCount(0);
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  await page.getByRole('radio', { name: 'Paigutamata (1)', exact: true }).click();
  const item = row(page, 'R5');
  await item.getByRole('button', { name: 'Paiguta plaadile', exact: true }).click();
  await item.getByRole('button', { name: 'Takisti SMD', exact: true }).click();
  await clickPhoto({ x: 350, y: 325 });
  await page.keyboard.press('Escape');
  await expect(airLines(page)).toHaveCount(2);
  await expect.poll(async () => Boolean((await readResistor())?.board)).toBe(true);
  const placed = (await readResistor())!;
  expect(placed).toMatchObject({ id: resistor.id, ref: 'R5', schematic: resistor.schematic! });
  expect((await f.saved()).connections.filter(({ schematic }) => schematic)).toEqual(written);
  return placed;
}

async function beepOnBoard(page: Page, f: Fixture, resistor: BoardDoc['components'][number]) {
  const baseline = await f.saved();
  await press(page, 'b');
  await clickBoardPin(page, f.id('C1'), '2');
  await expect(page.getByText('Must sond · C1.2', { exact: true })).toBeVisible();
  const hud = page.locator('[data-beep-hud]');
  for (const [index, target] of [
    {
      id: f.id('U1'),
      p: '4',
      uid: f.uid('U1', '4'),
      label: 'Piiksub ja ühenda',
      beep: true,
      added: 1,
    },
    {
      id: f.id('J2'),
      p: '4',
      uid: f.uid('J2', '4'),
      label: 'Piiksub ja ühenda',
      beep: true,
      added: 2,
    },
    {
      id: resistor.id,
      p: '1',
      uid: resistor.pins[0]!.uid,
      label: 'Ainult mõõtmine',
      beep: true,
      added: 2,
    },
    { id: f.id('U1'), p: '8', uid: f.uid('U1', '8'), label: 'Ei piiksu', beep: false, added: 2 },
  ].entries()) {
    await clickBoardPin(page, target.id, target.p);
    await hud.getByRole('button', { name: target.label, exact: true }).click();
    await expect
      .poll(async () => {
        const doc = await f.saved();
        const last = doc.measurements.at(-1);
        return [
          doc.measurements.length,
          doc.connections.length,
          last?.mode,
          last?.at.uid,
          last?.ref?.uid,
          last?.beep,
        ];
      })
      .toEqual([
        baseline.measurements.length + index + 1,
        baseline.connections.length + target.added,
        'continuity',
        target.uid,
        f.uid('C1', '2'),
        target.beep,
      ]);
  }
  const beforeEscape = await f.saved();
  await clickBoardPin(page, f.id('C2'), '1');
  await expect(hud.getByRole('button', { name: 'Piiksub ja ühenda', exact: true })).toBeVisible();
  await press(page, 'Escape');
  await expect(hud).toHaveCount(0);
  await expect.poll(f.saved).toEqual(beforeEscape);
  await press(page, 'Escape');
}

async function assignRole(page: Page, f: Fixture, pin: string, name: string, role: string) {
  await press(page, 'l', schematicCanvas(page));
  await clickSchematicPin(page, f.id('C1'), pin);
  const dialog = page.getByRole('dialog', { name: 'Võrgusilt', exact: true });
  const field = dialog.getByRole('textbox', { name: 'Nimi', exact: true });
  await field.fill(name);
  await dialog.getByRole('combobox', { name: 'Roll', exact: true }).selectOption(role);
  await field.press('Enter');
  await expect(dialog).toHaveCount(0);
}

async function joinAndUndo(page: Page, f: Fixture) {
  await view(page, 'Skeem');
  await assignRole(page, f, '2', 'GND', 'rol_gnd');
  await assignRole(page, f, '1', 'VBUS', 'rol_5v');
  await expect
    .poll(async () => (await f.saved()).netLabels)
    .toEqual(
      expect.arrayContaining([
        expect.objectContaining({ anchor: f.pin('C1', '2'), roleId: 'rol_gnd' }),
        expect.objectContaining({ anchor: f.pin('C1', '1'), roleId: 'rol_5v' }),
      ]),
    );
  const baseline = await f.saved();
  await clickSchematicPin(page, f.id('C1'), '1');
  await page.keyboard.down('Shift');
  await clickSchematicPin(page, f.id('C1'), '2');
  await page.keyboard.up('Shift');
  await press(page, 'c', schematicCanvas(page));
  await expect
    .poll(async () => (await f.saved()).connections.length)
    .toBe(baseline.connections.length + 1);
  await page.getByRole('tab', { name: 'Võrgud', exact: true }).click();
  const nets = page.getByRole('tabpanel', { name: 'Võrgud', exact: true });
  await nets.getByRole('button', { name: /^(?:VBUS|GND) ·/ }).click();
  const alert = nets.getByRole('alert').filter({ hasText: 'Võimalik lühis või vale ühendus' });
  await expect(alert).toHaveText(/(?:5V \+ GND|GND \+ 5V)$/);
  await press(page, 'Control+z', schematicCanvas(page));
  await expect(alert).toHaveCount(0);
  await expect.poll(async () => (await f.saved()).connections).toEqual(baseline.connections);
  await expect(page.locator('[data-net-symbol="ground"]').first()).toBeVisible();
  await view(page, 'Plaat');
  await page.getByRole('tab', { name: 'Komponendid', exact: true }).click();
  await page.getByRole('radio', { name: /^Plaadil \(/ }).click();
  await row(page, 'U1').getByRole('button', { name: 'Vali U1', exact: true }).click();
  await expect(properties(page).getByRole('heading', { name: 'U1', exact: true })).toBeVisible();
  await view(page, 'Skeem');
  await expect(symbol(page, f.id('U1'))).toHaveAttribute('data-selected', 'true');
  await expect(properties(page).getByRole('heading', { name: 'U1', exact: true })).toBeVisible();
}

export async function completeElectricalFlow(
  page: Page,
  name: string,
  clickPhoto: (at: Vec2) => Promise<void>,
) {
  const f = await fixture(page, name);
  await test.step('6: VBUS rada, haru ja elektriliselt eraldi ristumine', () =>
    drawTraceAndBranch(page, f, clickPhoto));
  const resistor = await test.step('7: R5 skeemil, W-ühendused ja paigutamine fotole', () =>
    addResistor(page, f, clickPhoto));
  await test.step('8: Piiks katab mõlemad salvestusviisid, eituse ja katkestuse', () =>
    beepOnBoard(page, f, resistor));
  await test.step('9 ja 13: rollikonflikt, Undo, maandus ja jagatud U1 valik', () =>
    joinAndUndo(page, f));
}

export async function bothViewsShareConnections(page: Page, name: string) {
  const f = await fixture(page, name);
  await placeSymbols(page, [
    ['U1', positions.u1],
    ['C1', positions.c1],
    ['U2', positions.u2],
  ]);
  await view(page, 'Plaat');
  await press(page, 't');
  await clickBoardPin(page, f.id('C1'), '1');
  await clickBoardPin(page, f.id('U2'), '3');
  await expect(traces(page)).toBeVisible();
  await expect.poll(async () => (await f.saved()).connections.length).toBe(1);
  const boardDrawing: Drawing = (await f.saved()).connections[0]!;
  expect(boardDrawing).toMatchObject({
    a: f.pin('C1', '1'),
    b: f.pin('U2', '3'),
    board: { layer: 'top' },
  });
  await page.keyboard.press('Escape');
  await view(page, 'Skeem');
  const boardOnly = page.locator(`[data-connection="${boardDrawing.id}"][data-drawing="air"]`);
  await expect(boardOnly).toBeVisible();
  await press(page, 'w', schematicCanvas(page));
  await clickSchematicPin(page, f.id('U1'), '2');
  await clickSchematicPin(page, f.id('C1'), '2');
  await expect(wires(page)).toBeVisible();
  await expect.poll(async () => (await f.saved()).connections.length).toBe(2);
  const paired = (await f.saved()).connections;
  expect(paired[1]).toMatchObject({
    a: f.pin('U1', '2'),
    b: f.pin('C1', '2'),
    schematic: { waypoints: expect.any(Array) },
  });
  expect(paired[1]!.board).toBeUndefined();
  await expect(wires(page)).toHaveAttribute('data-connection', paired[1]!.id);
  await page.keyboard.press('Escape');
  await view(page, 'Plaat');
  await expect(traces(page)).toBeVisible();
  const air = airLines(page);
  await expect(air).toBeVisible();
  const ends = await air.evaluate((element) => {
    const line = element as SVGLineElement;
    const matrix = line.getScreenCTM()!;
    return [
      new DOMPoint(line.x1.baseVal.value, line.y1.baseVal.value),
      new DOMPoint(line.x2.baseVal.value, line.y2.baseVal.value),
    ].map((point) => {
      const { x, y } = point.matrixTransform(matrix);
      return { x, y };
    });
  });
  const [first, second] = await Promise.all([
    center(boardPin(page, f.id('U1'), '2')),
    center(boardPin(page, f.id('C1'), '2')),
  ]);
  // Compare the centre line, since the SVG bounds also include half the stroke.
  for (const { x, y } of [first, second]) {
    expect(Math.min(...ends.map((end) => Math.hypot(x - end.x, y - end.y)))).toBeLessThan(0.5);
  }
  expect(await f.saved()).toMatchObject({ connections: paired });
}
