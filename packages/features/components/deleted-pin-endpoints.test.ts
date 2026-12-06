import type { Snapshot } from '@pcbk/contracts';
import { boardPads, newBoardDoc } from '@pcbk/domain';
import type { BoardDoc, Component, Connection, EndRef, Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints, schematicPath } from '@pcbk/domain/rules';
import { expect, test } from 'vitest';
import { setupWithAllFeatures } from '../__tests__/helpers';

const id = 'cmp_source';
const pin = (p: string): EndRef => ({ pin: { c: id, p } });
const stub = (suffix: string): EndRef => ({ junction: `jun_keep_${suffix}` });

function component(kind: Component['kind'], count: number): Component {
  return {
    id,
    kind,
    ref: kind === 'resistor' ? 'R1' : 'U1',
    marking: '',
    value: '',
    identified: false,
    dnp: false,
    note: '',
    pins: Array.from({ length: count }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_original_${index + 1}`,
      nc: false,
    })),
  };
}

function drawToStub(doc: BoardDoc, p: string, offset: number) {
  const a = pin(p);
  const b = stub(p);
  const at = schematicEndpoints(doc, [a]).get(endKey(a));
  doc.junctions.push({
    id: endKey(b),
    ...(at && { schematic: { at: { x: at.x + offset, y: at.y } } }),
    board: { at: { x: 76, y: 92 }, layer: 'bottom' },
  });
  doc.connections.push({
    id: `con_${p}`,
    a,
    b,
    basis: 'visual',
    ...(at && { schematic: { waypoints: [] } }),
    board: { kind: 'trace', layer: 'bottom', widthMm: 0.4, waypoints: [] },
  });
}

function addHistory(doc: BoardDoc, p: string) {
  doc.netLabels.push({ id: 'lbl_old', anchor: pin(p), name: 'Vana jalg', source: 'user' });
  doc.netLabels.push({ id: 'lbl_keep', anchor: stub(p), name: 'Teine ots', source: 'user' });
  doc.measurements.push({
    id: 'msr_old',
    mode: 'voltage',
    power: 'on',
    value: 3.3,
    at: { c: id, p, uid: `pin_original_${p}` },
    atLabel: `U1.${p}`,
    takenAt: '2026-11-19T10:00:00.000Z',
    source: 'manual',
  });
}

function assertReplacement(before: BoardDoc, after: Snapshot['doc'], p: string) {
  const old = before.components[0]!;
  const at = schematicEndpoints(before, [pin(p)]).get(endKey(pin(p)));
  const pad = old.board && boardPads(old.board, [p], before.scale.pxPerMm)[0]?.at;
  const replacement = `jun_${id}_${p}`;
  expect.soft(after.junctions.find(({ id: candidate }) => candidate === replacement)).toEqual({
    id: replacement,
    ...(pad && { board: { at: pad, layer: 'bottom' } }),
    ...(at && { schematic: { at } }),
  });
  const original = before.connections.find((wire) => wire.id === `con_${p}`)!;
  expect.soft(after.connections.find((wire) => wire.id === original.id)).toEqual({
    ...original,
    a: { junction: replacement },
  });
}

function assertOrthogonal(path: readonly Vec2[] | undefined) {
  expect.soft(path).toBeDefined();
  expect
    .soft(
      path?.slice(1).every((end, i) => {
        const start = path[i]!;
        return Math.abs(start.x - end.x) < 1e-8 || Math.abs(start.y - end.y) < 1e-8;
      }),
    )
    .toBe(true);
}

function assertUndo(engine: ReturnType<typeof setupWithAllFeatures>['engine'], before: Snapshot) {
  expect.soft(engine.snapshot().rev).toBe(before.rev + 1);
  expect(engine.undo().ok).toBe(true);
  const undone = engine.snapshot();
  expect.soft(undone.doc).toEqual({ ...before.doc, rev: undone.rev });
  expect.soft(undone.history).toEqual({ canUndo: false, canRedo: true });
}

test('detached_pin_keeps_net_label_on_retained_trace', () => {
  for (const action of ['component', 'pin'] as const) {
    for (const drawing of ['trace', 'schematic', 'logical', 'isolated'] as const) {
      const caseName = `${action}/${drawing}`;
      const doc = newBoardDoc(`Sildi teisaldamine: ${caseName}`);
      const part = component('resistor', 2);
      part.board = {
        footprint: 'area',
        params: { w: 12, h: 8 },
        center: { x: 120, y: 180 },
        rotationDeg: 0,
        side: 'bottom',
        scaleX: 1,
        scaleY: 1,
        customPads: { '1': { local: { x: 2, y: 0 }, sizeMm: 1, shape: 'circle', through: false } },
      };
      part.schematic = { symbol: 'resistor', at: { x: 0, y: 0 }, rot: 0, mirror: false };
      doc.components.push(part);
      const label = {
        id: 'lbl_gnd',
        anchor: pin('1'),
        name: 'GND',
        roleId: 'rol_gnd',
        source: 'user',
      } as const;
      doc.netLabels.push(label);
      if (drawing !== 'isolated') {
        drawToStub(doc, '1', 20);
        const trace = doc.connections[0]!;
        if (drawing !== 'trace') delete trace.board;
        if (drawing !== 'schematic') delete trace.schematic;
      }

      const { engine } = setupWithAllFeatures(doc);
      const before = engine.snapshot();
      const reports: unknown[] = [];
      engine.events(({ type, payload }) => {
        if (type === 'rules.report') reports.push(payload);
      });
      const result =
        action === 'component'
          ? engine.execute('items.delete', { ids: [id] })
          : engine.execute('components.removePin', { id, pinId: '1' });
      expect.soft(result.ok, caseName).toBe(true);
      const after = engine.snapshot().doc;
      if (drawing === 'isolated') {
        expect.soft(after.netLabels, caseName).toEqual([]);
        expect.soft(reports, caseName).toEqual([{ removedLabels: [label] }]);
      } else {
        const anchor = { junction: `jun_${id}_1` };
        expect.soft(after.connections, caseName).toEqual([{ ...doc.connections[0], a: anchor }]);
        expect.soft(after.netLabels, caseName).toEqual([{ ...label, anchor }]);
        expect.soft(reports, caseName).toEqual([]);
      }
      assertUndo(engine, before);
    }
  }
});

test('flip_side_places_junction_at_schematic_pin', () => {
  for (const variant of ['schematic', 'no schematic', 'through'] as const) {
    const doc = newBoardDoc(`Poolevahetus: ${variant}`);
    const part = component('resistor', 2);
    part.board = {
      footprint: 'area',
      params: { w: 12, h: 8 },
      center: { x: 120, y: 180 },
      rotationDeg: 35,
      side: 'bottom',
      scaleX: 1,
      scaleY: 1,
      customPads: {
        '1': { local: { x: 2, y: 0 }, sizeMm: 1, shape: 'circle', through: variant === 'through' },
      },
    };
    if (variant !== 'no schematic') {
      part.schematic = { symbol: 'resistor', at: { x: 38.1, y: 50.8 }, rot: 90, mirror: true };
    }
    doc.components.push(part);
    drawToStub(doc, '1', 20);
    const at = schematicEndpoints(doc, [pin('1')]).get(endKey(pin('1')));
    if (part.schematic) expect(at).not.toEqual(part.schematic.at);

    const { engine } = setupWithAllFeatures(doc);
    const before = engine.snapshot();
    expect.soft(engine.execute('components.flipSide', { ids: [id] }).ok, variant).toBe(true);
    const after = engine.snapshot().doc;
    expect.soft(after.components[0]?.board?.side, variant).toBe('top');
    if (variant === 'through') {
      expect.soft(after.connections, variant).toEqual(doc.connections);
      expect.soft(after.junctions, variant).toEqual(doc.junctions);
    } else {
      assertReplacement(doc, after, '1');
      if (at) assertOrthogonal(schematicPath(after.connections[0]!, schematicEndpoints(after)));
    }
    assertUndo(engine, before);
  }
});

test('deleted_pins_keep_their_original_endpoints_in_both_views', () => {
  for (const view of ['both', 'board', 'schematic'] as const) {
    const doc = newBoardDoc(`Kustutamine: ${view}`);
    const part = component('resistor', 2);
    if (view !== 'schematic') {
      part.board = {
        footprint: 'chip',
        params: { size: '0603' },
        center: { x: 120, y: 180 },
        rotationDeg: 35,
        side: 'bottom',
        scaleX: 1.5,
        scaleY: 0.75,
        customPads: {},
      };
    }
    if (view !== 'board') {
      part.schematic = {
        symbol: 'resistor',
        at: { x: 0, y: 0 },
        rot: view === 'both' ? 0 : 90,
        mirror: view === 'schematic',
      };
    }
    doc.components.push(part);
    drawToStub(doc, '1', -20);
    drawToStub(doc, '2', 20);
    addHistory(doc, '1');
    const original = schematicEndpoints(doc, [pin('1'), pin('2')]);
    if (view === 'both') {
      expect(original.get(endKey(pin('1')))).toEqual({ x: -5.08, y: 0 });
      expect(original.get(endKey(pin('2')))).toEqual({ x: 5.08, y: 0 });
    }
    if (view === 'schematic') {
      expect(original.get(endKey(pin('1')))).toEqual({ x: 0, y: 5.08 });
      expect(original.get(endKey(pin('2')))).toEqual({ x: 0, y: -5.08 });
    }
    const { engine } = setupWithAllFeatures(doc);
    const before = engine.snapshot();
    expect(engine.execute('items.delete', { ids: [id] }).ok).toBe(true);
    const after = engine.snapshot().doc;
    assertReplacement(doc, after, '1');
    assertReplacement(doc, after, '2');
    expect
      .soft(after.netLabels)
      .toEqual([{ ...doc.netLabels[0], anchor: { junction: `jun_${id}_1` } }, doc.netLabels[1]]);
    expect.soft(after.measurements).toEqual(doc.measurements);
    assertUndo(engine, before);
  }

  for (const action of ['own pin', 'footprint'] as const) {
    const doc = newBoardDoc(`Jala muutus: ${action}`);
    const count = action === 'own pin' ? 8 : 14;
    const deleted = action === 'own pin' ? '9' : '14';
    const retained = action === 'own pin' ? '5' : '8';
    const part = component('ic', action === 'own pin' ? count + 1 : count);
    part.board = {
      footprint: 'soic',
      params: { pins: count },
      center: { x: 88, y: 60 },
      rotationDeg: 0,
      side: 'bottom',
      scaleX: 1,
      scaleY: 1,
      customPads:
        action === 'own pin'
          ? { [deleted]: { local: { x: 3, y: 4 }, sizeMm: 1, shape: 'circle', through: false } }
          : {},
    };
    part.schematic = { symbol: 'box', at: { x: 12.7, y: 25.4 }, rot: 90, mirror: true };
    doc.components.push(part);
    drawToStub(doc, deleted, -20);
    drawToStub(doc, retained, 20);
    addHistory(doc, deleted);
    const oldPositions = schematicEndpoints(doc, [pin(retained), pin(deleted)]);
    const oldRetained = oldPositions.get(endKey(pin(retained)))!;
    const oldDeleted = oldPositions.get(endKey(pin(deleted)))!;
    const link: Connection = {
      id: 'con_between',
      a: pin(retained),
      b: pin(deleted),
      basis: 'assumed',
      schematic: { waypoints: [{ x: oldRetained.x, y: oldDeleted.y }] },
    };
    doc.connections.push(link);
    const { engine } = setupWithAllFeatures(doc);
    const before = engine.snapshot();
    const result =
      action === 'own pin'
        ? engine.execute('components.removePin', { id, pinId: deleted })
        : engine.execute('components.changeFootprint', {
            id,
            footprint: 'soic',
            params: { pins: 8 },
            newPinUids: {},
          });
    expect(result.ok).toBe(true);
    const after = engine.snapshot().doc;
    expect
      .soft(after.netLabels)
      .toEqual([
        { ...doc.netLabels[0], anchor: { junction: `jun_${id}_${deleted}` } },
        doc.netLabels[1],
      ]);
    expect.soft(after.measurements).toEqual(doc.measurements);
    assertReplacement(doc, after, deleted);
    const survivingWire = after.connections.find((wire) => wire.id === `con_${retained}`)!;
    const nextPositions = schematicEndpoints(after);
    expect.soft(nextPositions.get(endKey(pin(retained)))).not.toEqual(oldRetained);
    expect.soft(survivingWire.a).toEqual(pin(retained));
    expect.soft(survivingWire.board).toEqual(doc.connections[1]!.board);
    assertOrthogonal(schematicPath(survivingWire, nextPositions));
    const remainingLink = after.connections.find((wire) => wire.id === link.id)!;
    expect.soft(remainingLink.a).toEqual(pin(retained));
    expect.soft(remainingLink.b).toEqual({ junction: `jun_${id}_${deleted}` });
    assertOrthogonal(schematicPath(remainingLink, nextPositions));
    assertUndo(engine, before);
  }
});
