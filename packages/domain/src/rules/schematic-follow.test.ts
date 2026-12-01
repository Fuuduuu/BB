import { expect, test } from 'vitest';
import { createEngine } from '../../../engine/src';
import { engineFeatures, RESERVED_FIELDS } from '../../../features/engine';
import { newBoardDoc } from '../doc';
import type { Component } from '../model/component';
import type { Vec2 } from '../model/primitives';
import { SCHEMATIC_GRID_MM as grid } from '../schematic';
import { schematicEndpoints, schematicPath } from './schematic-drawing';

const point = (x: number, y: number): Vec2 => ({ x: x * grid, y: y * grid });

function resistor(id: string, ref: string, at: Vec2): Component {
  return {
    id,
    ref,
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    schematic: { symbol: 'resistor', at, rot: 0, mirror: false },
    board: {
      center: at,
      footprint: 'chip',
      params: { size: '0805' },
      rotationDeg: 0,
      side: 'top',
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
  };
}

function setup(waypoints: Vec2[], endY = 18) {
  const doc = newBoardDoc('Sünteetiline juhtme järgimise katse');
  doc.components.push(
    resistor('cmp_a', 'R1', point(10, 10)),
    resistor('cmp_b', 'R2', point(30, endY)),
  );
  doc.connections.push({
    id: 'con_r1_r2',
    basis: 'visual',
    a: { pin: { c: 'cmp_a', p: '2' } },
    b: { pin: { c: 'cmp_b', p: '1' } },
    board: { kind: 'trace', layer: 'top', widthMm: 0.35, waypoints: [] },
    schematic: { waypoints },
  });
  const { host, engine } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => '2026-11-29T10:00:00Z' },
  });
  host.load('schematic-follow', doc, false);
  return engine;
}

type Engine = ReturnType<typeof setup>;

function translate(engine: Engine, ids: string[], dx: number, dy: number) {
  return engine.execute('items.translate', {
    items: ids.map((id) => ({ kind: 'component', id })),
    dx: dx * grid,
    dy: dy * grid,
    view: 'schematic',
  });
}

function expectEditedWire(engine: Engine, expected: Vec2[]) {
  const { doc } = engine.snapshot();
  const connection = doc.connections[0]!;
  const path = schematicPath(connection, schematicEndpoints(doc))!;
  expect
    .soft(connection.schematic?.waypoints)
    .toEqual(expected.map(({ x, y }) => ({ x: expect.closeTo(x, 8), y: expect.closeTo(y, 8) })));
  expect.soft(path).toBeDefined();
  for (let i = 1; i < path.length; i++) {
    const previous = path[i - 1]!;
    const next = path[i]!;
    expect
      .soft(Math.min(Math.abs(next.x - previous.x), Math.abs(next.y - previous.y)))
      .toBeCloseTo(0, 8);
  }
}

test('wires_follow_moved_and_rotated_symbols', () => {
  const turns = [point(20, 10), point(20, 18)];
  const checks = [
    {
      engine: setup(turns),
      edit: (engine: Engine) => translate(engine, ['cmp_a'], 0, 4),
      waypoints: [point(20, 14), point(20, 18)],
    },
    {
      engine: setup(turns),
      edit: (engine: Engine) => translate(engine, ['cmp_a', 'cmp_b'], 3, 4),
      waypoints: [point(23, 14), point(23, 22)],
    },
    {
      engine: setup([], 10),
      edit: (engine: Engine) => translate(engine, ['cmp_b'], 0, 4),
      waypoints: [point(28, 10)],
    },
    {
      engine: setup(turns),
      // R and F both save through schematic.place.
      edit: (engine: Engine) =>
        engine.execute('schematic.place', {
          items: [{ id: 'cmp_a', at: point(10, 10), rot: 90, mirror: false }],
        }),
      waypoints: [point(20, 12), point(20, 18)],
    },
    {
      engine: setup(turns),
      edit: (engine: Engine) =>
        engine.execute('schematic.place', {
          items: [{ id: 'cmp_a', at: point(10, 10), rot: 90, mirror: true }],
        }),
      waypoints: [point(20, 8), point(20, 18)],
    },
  ];
  for (const { engine, edit, waypoints } of checks) {
    const before = engine.snapshot().doc;
    const result = edit(engine);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    expectEditedWire(engine, waypoints);
    expect(engine.snapshot().doc.connections[0]!.board).toEqual(before.connections[0]!.board);
    expect(engine.undo().ok).toBe(true);
    expect(engine.snapshot().doc.components).toEqual(before.components);
    expect(engine.snapshot().doc.connections).toEqual(before.connections);
    expect(engine.snapshot().history.canUndo).toBe(false);
  }
});
