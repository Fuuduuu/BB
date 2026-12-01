import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc, type BoardDoc, type Component, type Vec2 } from '@pcbk/domain';
import { pinKey, schematicEndpoints, schematicPath } from '@pcbk/domain/rules';
import {
  SCHEMATIC_GRID_MM as grid,
  schematicSymbol,
  symbolToSchematic,
} from '@pcbk/domain/schematic';
import { createEngine } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { engineFeatures, RESERVED_FIELDS } from '../../engine';

const fixedTime = '2026-11-29T10:00:00.000Z';
const point = (x: number, y: number): Vec2 => ({ x: x * grid, y: y * grid });
const pinMap = { B: '1', C: '2', E: '3' };
const remapped = { B: '3', C: '1', E: '2' };

function part(
  id: string,
  ref: string,
  kind: Component['kind'],
  names: (string | undefined)[],
): Component {
  return {
    id,
    ref,
    kind,
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: names.map((name, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: false,
      ...(name ? { name } : {}),
    })),
  };
}

function transistor(names: (string | undefined)[] = ['G', 'D', 'S']): Component {
  return {
    ...part('cmp_changed', 'Q1', 'npn', names),
    schematic: {
      symbol: 'npn',
      at: point(8, 8),
      rot: 90,
      mirror: true,
      labelOffset: point(1, 2),
      pinMap,
    },
  };
}

function physicalEnd(component: Snapshot['doc']['components'][number], id: string): Vec2 {
  return symbolToSchematic(
    component.schematic!,
    schematicSymbol(component)!.pins.find(({ pinId }) => pinId === id)!.end,
  );
}

function load(doc: BoardDoc) {
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => fixedTime },
  });
  host.load('geometry-card', doc, false);
  return { engine, host };
}

function connected(moving: Component, bent: boolean) {
  const doc = newBoardDoc('Sünteetiline skeemijuhtme geomeetria');
  const start = physicalEnd(moving, '1');
  const fixed: Component = {
    ...part('cmp_fixed', 'R2', 'resistor', [undefined, undefined]),
    schematic: {
      symbol: 'resistor',
      at: { x: 40 * grid, y: start.y + (bent ? 9 * grid : 0) },
      rot: 0,
      mirror: false,
    },
  };
  const end = physicalEnd(fixed, '1');
  const a = { c: moving.id, p: '1' };
  const b = { c: fixed.id, p: '1' };
  const corners = bent
    ? [
        { x: start.x + 8 * grid, y: start.y },
        { x: start.x + 8 * grid, y: start.y + 4 * grid },
        { x: end.x - 6 * grid, y: start.y + 4 * grid },
        { x: end.x - 6 * grid, y: end.y },
      ]
    : [];
  doc.components.push(moving, fixed);
  doc.junctions.push(
    { id: 'jun_left', schematic: { at: point(25, 35) } },
    { id: 'jun_right', schematic: { at: point(28, 35) } },
  );
  doc.connections.push(
    {
      id: 'con_on_pin',
      basis: 'visual',
      a: { pin: a },
      b: { pin: b },
      board: { kind: 'trace', layer: 'top', widthMm: 0.35, waypoints: [point(6, 5)] },
      schematic: { waypoints: corners },
    },
    {
      id: 'con_other',
      basis: 'assumed',
      a: { junction: 'jun_left' },
      b: { junction: 'jun_right' },
      schematic: { waypoints: [] },
    },
  );
  doc.netLabels.push({ id: 'lbl_pin', anchor: { pin: a }, name: 'KATSE', source: 'user' });
  doc.measurements.push({
    id: 'msr_pin',
    mode: 'continuity',
    at: { ...a, uid: moving.pins[0]!.uid },
    ref: { ...b, uid: fixed.pins[0]!.uid },
    atLabel: `${moving.ref}.1`,
    refLabel: 'R2.1',
    beep: true,
    power: 'off',
    takenAt: fixedTime,
    source: 'manual',
  });
  return load(doc);
}

function expectWire(before: Snapshot['doc'], after: Snapshot['doc'], label: string) {
  const wire = after.connections[0]!;
  const endpoints = schematicEndpoints(after);
  const path = schematicPath(wire, endpoints)!;
  expect.soft(wire.a, label).toEqual(before.connections[0]!.a);
  expect.soft(wire.b, label).toEqual(before.connections[0]!.b);
  expect.soft(wire.board, label).toEqual(before.connections[0]!.board);
  expect.soft(after.connections[1], label).toEqual(before.connections[1]);
  expect.soft(after.netLabels, label).toEqual(before.netLabels);
  expect.soft(after.measurements, label).toEqual(before.measurements);
  expect.soft(after.components[0]?.pins, label).toEqual(before.components[0]?.pins);
  expect.soft(path[0], label).toEqual(physicalEnd(after.components[0]!, '1'));
  expect.soft(path.at(-1), label).toEqual(endpoints.get(pinKey({ c: 'cmp_fixed', p: '1' })));
  for (let index = 1; index < path.length; index++) {
    const a = path[index - 1]!;
    const b = path[index]!;
    expect
      .soft(Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${label} segment ${index}`)
      .toBeCloseTo(0, 8);
  }
}

type Loaded = ReturnType<typeof load>;

function expectOneUndo({ engine, host }: Loaded, before: Snapshot['doc'], commandId: string) {
  expect(host.drainJournal()).toMatchObject([{ commandId }]);
  const rev = engine.snapshot().doc.rev;
  expect(engine.undo().ok).toBe(true);
  expect(engine.snapshot().doc.rev).toBeGreaterThan(rev);
  expect(engine.snapshot().doc).toEqual({ ...before, rev: engine.snapshot().doc.rev });
}

test('changing_kind_or_pin_map_keeps_wires_on_the_same_pins', () => {
  for (const { kind, expectedSymbol, retained, names } of [
    { kind: 'pnp', expectedSymbol: 'pnp', retained: true, names: ['G', 'D', 'S'] },
    { kind: 'nmos', expectedSymbol: 'nmos', retained: false, names: ['G', 'D', 'S'] },
    {
      kind: 'nmos',
      expectedSymbol: 'box',
      retained: false,
      names: [undefined, undefined, undefined],
    },
  ] as const) {
    const loaded = connected(transistor([...names]), true);
    const { engine } = loaded;
    const before = engine.snapshot().doc;
    const result = engine.execute('components.update', { id: 'cmp_changed', kind });
    expect(result.ok, kind).toBe(true);
    const after = engine.snapshot().doc;
    const previousPlacement = before.components[0]!.schematic!;
    const actual = after.components[0]!;
    const { pinMap: actualMap, ...actualPlacement } = actual.schematic!;
    expect.soft(actual.kind, kind).toBe(kind);
    expect.soft(actualPlacement, kind).toEqual({
      symbol: kind,
      at: previousPlacement.at,
      rot: previousPlacement.rot,
      mirror: previousPlacement.mirror,
      labelOffset: previousPlacement.labelOffset,
    });
    expect.soft(actualMap, kind).toEqual(retained ? pinMap : undefined);
    expect
      .soft(schematicSymbol(actual)?.id, `${kind} with ${names.join(',')}`)
      .toBe(expectedSymbol);
    expectWire(before, after, `${kind} with ${names.join(',')}`);
    expectOneUndo(loaded, before, 'components.update');
  }

  for (const nextMap of [remapped, null]) {
    const loaded = connected(transistor(['C', 'B', 'E']), true);
    const { engine } = loaded;
    const before = engine.snapshot().doc;
    expect(engine.execute('schematic.setSymbol', { id: 'cmp_changed', pinMap: nextMap }).ok).toBe(
      true,
    );
    const after = engine.snapshot().doc;
    const label = nextMap ? 'set custom map' : 'reset to named contacts';
    expect.soft(after.components[0]?.schematic?.pinMap, label).toEqual(nextMap ?? undefined);
    expect.soft(schematicSymbol(after.components[0]!)?.id, label).toBe('npn');
    expectWire(before, after, label);
    expectOneUndo(loaded, before, 'schematic.setSymbol');
  }

  const doc = newBoardDoc('Sünteetiline diood');
  const diode: Component = {
    ...part('cmp_diode', 'D1', 'diode', ['A', 'K']),
    schematic: { symbol: 'diode', at: point(8, 8), rot: 90, mirror: true },
  };
  doc.components.push(diode);
  const placed = load(doc);
  const before = placed.engine.snapshot();
  expect
    .soft(placed.engine.execute('components.update', { id: diode.id, kind: 'via', ref: 'V9' }))
    .toMatchObject({
      ok: false,
      error: { issues: [{ message: 'no_symbol' }] },
    });
  expect.soft(placed.engine.snapshot()).toBe(before);
  expect.soft(placed.host.drainJournal()).toEqual([]);

  const unplaced = load({ ...doc, components: [part(diode.id, 'D1', 'diode', ['A', 'K'])] });
  const previous = unplaced.engine.snapshot().doc;
  expect(unplaced.engine.execute('components.update', { id: diode.id, kind: 'via' }).ok).toBe(true);
  expect(unplaced.engine.snapshot().doc.components[0]).toMatchObject({
    kind: 'via',
    pins: diode.pins,
  });
  expect(unplaced.engine.snapshot().doc.components[0]?.schematic).toBeUndefined();
  expectOneUndo(unplaced, previous, 'components.update');
});

test('replacing_a_schematic_symbol_preserves_orthogonal_wire_drawings', () => {
  for (const bent of [false, true]) {
    const moving: Component = {
      ...part('cmp_changed', 'R1', 'resistor', [undefined, undefined]),
      schematic: { symbol: 'resistor', at: point(9, 8), rot: 0, mirror: false },
    };
    const loaded = connected(moving, bent);
    const { engine, host } = loaded;
    const placed = engine.snapshot().doc;
    expect(engine.execute('schematic.remove', { ids: [moving.id] }).ok).toBe(true);
    const unplaced = engine.snapshot().doc;
    expect(unplaced.connections).toEqual(placed.connections);
    expect(unplaced.components[0]?.schematic).toBeUndefined();
    expect(host.drainJournal()).toMatchObject([{ commandId: 'schematic.remove' }]);
    expect(
      engine.execute('schematic.place', {
        items: [{ id: moving.id, at: point(10, 18), rot: 270, mirror: true }],
      }).ok,
    ).toBe(true);
    const replaced = engine.snapshot().doc;
    expectWire(
      placed,
      replaced,
      bent ? 'return with hand-set bends' : 'return with no original bends',
    );
    if (bent) {
      expect
        .soft(replaced.connections[0]?.schematic?.waypoints)
        .toEqual(expect.arrayContaining(placed.connections[0]!.schematic!.waypoints.slice(1, 3)));
    }
    expectOneUndo(loaded, unplaced, 'schematic.place');
    expect(engine.snapshot().history.canUndo).toBe(true);
  }
});
