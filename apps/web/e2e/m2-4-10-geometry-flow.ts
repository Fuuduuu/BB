import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { BoardDoc, Vec2 } from '@pcbk/domain';
import {
  placeSymbols,
  press,
  properties,
  schematicCanvas,
  symbol,
  traces,
  view,
} from './full-flow-drawing';
import { openBoardList, openSelected } from './photo-flow-helpers';

type ReadDoc = () => Promise<BoardDoc>;
const released = (page: Page) => page.getByRole('status').filter({ hasText: 'Salvestatud' });
const point = (x: number, y: number) => ({ x, y });

async function selectPart(page: Page, ref: string) {
  await openBoardList(page, 'Komponendid');
  await page.getByRole('radio', { name: /^(?:Plaadil|Skeemil) \(/u }).click();
  await page.getByRole('button', { name: `Vali ${ref}`, exact: true }).click();
  await openSelected(page);
  await expect(properties(page).getByRole('heading', { name: ref, exact: true })).toBeVisible();
}

async function pinAt(page: Page, id: string, pin: string): Promise<Vec2> {
  return symbol(page, id)
    .locator(`line[data-pin="${pin}"]`)
    .evaluate((element) => {
      const line = element as SVGLineElement;
      return { x: line.x1.baseVal.value, y: line.y1.baseVal.value };
    });
}

function expectPoint(actual: Vec2 | undefined, expected: Vec2, description: string) {
  expect.soft(actual?.x, description + ' x').toBeCloseTo(expected.x, 4);
  expect.soft(actual?.y, description + ' y').toBeCloseTo(expected.y, 4);
}

async function wirePoints(page: Page, id: string): Promise<Vec2[]> {
  return schematicCanvas(page)
    .locator(`polyline[data-connection="${id}"][data-drawing="wire"]`)
    .evaluate((element) =>
      Array.from((element as SVGPolylineElement).points, ({ x, y }) => ({ x, y })),
    );
}

function expectOrthogonal(points: Vec2[], id: string) {
  expect.soft(points.length, id).toBeGreaterThanOrEqual(2);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    expect
      .soft(Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${id} segment ${i}`)
      .toBeCloseTo(0, 6);
  }
}

function geometryState(doc: BoardDoc) {
  return { ...doc, rev: 0 };
}

async function assertGeometry(page: Page, doc: BoardDoc, ends: Vec2[]) {
  for (const [index, id] of ['con_deleted_left', 'con_deleted_right'].entries()) {
    const wire = doc.connections.find((item) => item.id === id);
    expect.soft(wire?.a).toEqual({ junction: expect.any(String) });
    const junctionId = wire?.a && 'junction' in wire.a ? wire.a.junction : undefined;
    const junction = doc.junctions.find((item) => item.id === junctionId);
    expectPoint(junction?.schematic?.at, ends[index]!, id + ' saved junction');
    const drawn = await wirePoints(page, id);
    expectPoint(drawn[0], ends[index]!, id + ' visible junction');
    expectOrthogonal(drawn, id);
  }

  const q1 = doc.components.find(({ id }) => id === 'cmp_q1');
  expect.soft(q1?.kind).toBe('nmos');
  expect.soft(q1?.schematic?.symbol).toBe('nmos');
  expect.soft(q1?.schematic?.pinMap).toBeUndefined();
  expect
    .soft(q1?.pins.map(({ uid }) => uid))
    .toEqual(['pin_cmp_q1_1', 'pin_cmp_q1_2', 'pin_cmp_q1_3']);

  const pinPairs = {
    con_type: { first: ['cmp_q1', '1'], last: ['cmp_c1', '2'] },
    con_replacement: { first: ['cmp_q1', '3'], last: ['cmp_r4', '1'] },
  } as const;
  for (const [id, { first, last }] of Object.entries(pinPairs)) {
    const saved = doc.connections.find((item) => item.id === id);
    expect.soft(saved?.a).toEqual({ pin: { c: first[0], p: first[1] } });
    expect.soft(saved?.b).toEqual({ pin: { c: last[0], p: last[1] } });
    if (id === 'con_replacement') {
      expect.soft(saved?.schematic).toBeUndefined();
      await expect(
        schematicCanvas(page).locator(
          'line[data-connection="con_replacement"][data-drawing="air"]',
        ),
      ).toBeVisible();
      continue;
    }
    const drawn = await wirePoints(page, id);
    expectPoint(drawn[0], await pinAt(page, first[0], first[1]), id + ' start');
    expectPoint(drawn.at(-1), await pinAt(page, last[0], last[1]), id + ' end');
    expectOrthogonal(drawn, id);
  }
}

function assertCopper(doc: BoardDoc) {
  expect.soft(doc.components.find(({ id }) => id === 'cmp_u1')?.board?.footprint).toBe('dip');
  expect.soft(doc.connections.find(({ id }) => id === 'con_copper')).toMatchObject({
    a: { pin: { c: 'cmp_u1', p: '1' } },
    b: { pin: { c: 'cmp_u2', p: '1' } },
    board: { kind: 'trace', layer: 'bottom' },
  });
}

export type GeometryProof = { ends: Vec2[]; saved: BoardDoc };

export async function exerciseGeometry(page: Page, saved: ReadDoc): Promise<GeometryProof> {
  await view(page, 'Skeem');
  const ends = await Promise.all([pinAt(page, 'cmp_r1', '1'), pinAt(page, 'cmp_r1', '2')]);

  await test.step('Deletions use the visible former pin ends', async () => {
    await selectPart(page, 'R1');
    await press(page, 'Delete', schematicCanvas(page));
    await expect
      .poll(async () => (await saved()).components.some(({ ref }) => ref === 'R1'))
      .toBe(false);
    await expect(released(page)).toBeVisible();
  });

  await test.step('Type change retains the original physical pin IDs', async () => {
    await selectPart(page, 'Q1');
    await properties(page).getByLabel('Tüüp', { exact: true }).selectOption('nmos');
    await expect
      .poll(async () => (await saved()).components.find(({ ref }) => ref === 'Q1')?.kind)
      .toBe('nmos');
  });

  await test.step('Re-placement does not restore the old wire and is one Undo step', async () => {
    await selectPart(page, 'R4');
    await press(page, 'Shift+F10', schematicCanvas(page));
    await page.getByRole('menuitem', { name: 'Eemalda skeemilt', exact: true }).click();
    await expect
      .poll(async () => (await saved()).components.find(({ ref }) => ref === 'R4')?.schematic)
      .toBeUndefined();
    const unplaced = await saved();
    await placeSymbols(page, [['R4', point(246.38, 172.72)]]);
    await expect
      .poll(async () =>
        Boolean((await saved()).components.find(({ ref }) => ref === 'R4')?.schematic),
      )
      .toBe(true);
    const placed = await saved();

    await press(page, 'Control+z', schematicCanvas(page));
    await expect.poll(async () => geometryState(await saved())).toEqual(geometryState(unplaced));
    await press(page, 'Control+y', schematicCanvas(page));
    await expect.poll(async () => geometryState(await saved())).toEqual(geometryState(placed));
    await assertGeometry(page, await saved(), ends);
  });

  await test.step('An incompatible SMD footprint leaves bottom copper and the document intact', async () => {
    await view(page, 'Plaat');
    await selectPart(page, 'U1');
    const panel = properties(page);
    await panel.getByText(/Korpus · DIP/u).click();
    await panel.getByRole('button', { name: 'Muuda', exact: true }).click();
    const editor = panel.getByRole('region', { name: 'Korpuse valik', exact: true });
    await editor.getByRole('combobox', { name: 'Vali korpus', exact: true }).selectOption('soic');
    await editor.getByRole('combobox', { name: 'Jalgu', exact: true }).selectOption('8');
    const before = await saved();
    await editor.getByRole('button', { name: 'Vaheta korpus', exact: true }).click();
    await expect
      .soft(
        panel.getByRole('alert').filter({ hasText: 'Vaskraja kiht ei sobi komponendi padjandiga' }),
      )
      .toBeVisible({ timeout: 1500 });
    await expect(released(page)).toBeVisible();
    expect.soft(await saved()).toEqual(before);
    assertCopper(await saved());
    await expect(traces(page).first()).toBeVisible();
  });

  return { ends, saved: await saved() };
}

export async function verifyGeometryAfterReopen(page: Page, saved: ReadDoc, proof: GeometryProof) {
  const reopened = await saved();
  expect(reopened).toEqual(proof.saved);
  assertCopper(reopened);
  await view(page, 'Plaat');
  await expect(traces(page).first()).toBeVisible();
  await view(page, 'Skeem');
  await assertGeometry(page, reopened, proof.ends);
}
