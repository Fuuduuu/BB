import { expect, test } from 'vitest';
import { createEngine } from '../../../engine/src';
import { engineFeatures, RESERVED_FIELDS } from '../../../features/engine';
import { newBoardDoc } from '../doc';
import type { Connection } from '../model/connection';
import type { Vec2 } from '../model/primitives';
import { branchConnection } from './connections';

function branchFixture(kind: NonNullable<Connection['board']>['kind']) {
  const doc = newBoardDoc('Raja harupunkti katse');
  for (const { id, ref, center } of [
    { id: 'cmp_target', ref: 'TP1', center: { x: 0, y: 0 } },
    { id: 'cmp_branch', ref: 'TP2', center: { x: 50, y: 100 } },
  ]) {
    doc.components.push({
      id,
      ref,
      kind: 'testpoint',
      marking: '',
      value: '',
      identified: true,
      dnp: false,
      note: '',
      pins: [{ id: '1', uid: `pin_${id}`, nc: false }],
      board: {
        footprint: 'point',
        params: { type: 'tp', shape: 'ümar', size: 1.6, D: 3.2 },
        center,
        rotationDeg: 0,
        side: 'top',
        scaleX: 1,
        scaleY: 1,
        customPads: {},
      },
    });
  }
  doc.junctions.push({ id: 'jun_end', board: { at: { x: 100, y: 0 }, layer: 'top' } });
  const board = { kind, layer: 'top', widthMm: 0.4, waypoints: [] } as const;
  doc.connections.push({
    id: 'con_target',
    a: { pin: { c: 'cmp_target', p: '1' } },
    b: { junction: 'jun_end' },
    basis: 'visual',
    board: { ...board, waypoints: [] },
  });
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => '2026-11-21T10:00:00.000Z' },
  });
  host.load('branch-point', doc, false);
  return {
    engine,
    branch(at: Vec2) {
      return engine.execute('connections.branch', {
        target: 'con_target',
        segment: 0,
        at,
        junctionId: 'jun_branch',
        splitId: 'con_split',
        trace: {
          id: 'con_branch',
          a: { pin: { c: 'cmp_branch', p: '1' } },
          b: { junction: 'jun_branch' },
          board: { ...board, waypoints: [] },
        },
      });
    },
  };
}

test('branch_rejects_point_off_trace', () => {
  const offTrace = branchFixture('trace');
  const before = offTrace.engine.snapshot();
  expect.soft(offTrace.branch({ x: 500, y: 500 })).toEqual({
    ok: false,
    error: {
      code: 'validation',
      issues: [{ code: 'custom', path: [], message: 'branch_point_off_trace' }],
    },
  });
  expect.soft(offTrace.engine.snapshot() === before).toBe(true);

  for (const [kind, at] of [
    ['trace', { x: 50, y: 0 }],
    ['wire', { x: 50, y: 15 }],
  ] as const) {
    const { engine, branch } = branchFixture(kind);
    expect(branch(at).ok).toBe(true);
    expect(engine.snapshot().doc.junctions).toContainEqual({
      id: 'jun_branch',
      board: { at, layer: 'top' },
    });
  }
});

test('board_branch_splits_schematic_at_same_fraction', () => {
  const { engine } = branchFixture('trace');
  const doc = engine.snapshot().doc;
  const target = doc.connections[0]!;
  const turn = { x: 10.16, y: 0 };
  const placed = {
    ...doc,
    components: doc.components.map((part) =>
      part.id === 'cmp_target'
        ? {
            ...part,
            schematic: {
              symbol: 'terminal' as const,
              at: { x: 2.54, y: 0 },
              rot: 0 as const,
              mirror: false,
            },
          }
        : part,
    ),
    junctions: [{ ...doc.junctions[0]!, schematic: { at: { x: 10.16, y: 10.16 } } }],
  };
  const drawn = { ...placed, connections: [{ ...target, schematic: { waypoints: [turn] } }] };
  const input = {
    target: 'con_target',
    segment: 0,
    at: { x: 30, y: 0 },
    junctionId: 'jun_branch',
    splitId: 'con_split',
    trace: {
      id: 'con_branch',
      a: { pin: { c: 'cmp_branch', p: '1' } },
      b: { junction: 'jun_branch' },
      board: { kind: 'trace' as const, layer: 'top' as const, widthMm: 0.4, waypoints: [] },
    },
  };

  // The terminal pin is at (0, 0). Thirty percent of the 20.32 mm path is
  // (6.096, 0), which snaps to (5.08, 0) on the first segment.
  const plan = branchConnection(drawn, input);
  expect.soft(plan.junction.schematic).toEqual({ at: { x: 5.08, y: 0 } });
  expect.soft(plan.targetSchematic).toEqual({ waypoints: [] });
  expect.soft(plan.split.schematic).toEqual({ waypoints: [turn] });
  expect.soft(plan.trace.schematic).toBeUndefined();

  const atTurn = branchConnection(drawn, { ...input, at: { x: 49, y: 0 } });
  expect.soft(atTurn.junction.schematic).toEqual({ at: turn });
  expect.soft(atTurn.targetSchematic).toEqual({ waypoints: [] });
  expect.soft(atTurn.split.schematic).toEqual({ waypoints: [] });

  const absentPlans = [
    branchConnection(placed, input),
    branchConnection({ ...drawn, components: doc.components }, input),
  ];
  for (const absent of absentPlans) {
    expect(absent.junction.schematic).toBeUndefined();
    expect(absent.targetSchematic).toBeUndefined();
    expect(absent.split.schematic).toBeUndefined();
  }
});

function schematicBranchFixture() {
  const { engine } = branchFixture('trace');
  const original = engine.snapshot().doc;
  const turn = { x: 10.16, y: 0 };
  const placement = (at: Vec2) => ({
    symbol: 'terminal' as const,
    at,
    rot: 0 as const,
    mirror: false,
  });
  const target = {
    ...original.connections[0]!,
    schematic: { waypoints: [turn] },
    board: {
      ...original.connections[0]!.board!,
      waypoints: [
        { x: 30, y: 0 },
        { x: 50, y: 0 },
      ],
    },
  };
  const doc = {
    ...original,
    components: original.components.map((part, index) => ({
      ...part,
      schematic: placement({ x: index === 0 ? 2.54 : 10.16, y: index === 0 ? 0 : 20.32 }),
    })),
    junctions: [{ ...original.junctions[0]!, schematic: { at: { x: 10.16, y: 10.16 } } }],
    connections: [target],
  };
  const input = {
    view: 'schematic' as const,
    target: target.id,
    segment: 0,
    at: { x: 7.62, y: 0 },
    junctionId: 'jun_branch',
    splitId: 'con_split',
    trace: {
      id: 'con_branch',
      a: { pin: { c: 'cmp_branch', p: '1' } },
      b: { junction: 'jun_branch' },
      schematic: { waypoints: [{ x: 7.62, y: 20.32 }] },
    },
  };
  return { doc, input, target, turn };
}

test('schematic_branch_splits_board_at_same_fraction', () => {
  const { doc, input, target, turn } = schematicBranchFixture();
  const plan = branchConnection(doc, input);
  // 7.62 / 20.32 of the L-shaped schematic route is 37.5 / 100 on the board.
  expect(plan.junction.schematic).toEqual({ at: input.at });
  expect(plan.junction.board?.at.x).toBeCloseTo(37.5);
  expect(plan.junction.board).toMatchObject({ at: { y: 0 }, layer: 'top' });
  expect(plan.targetWaypoints).toEqual([{ x: 30, y: 0 }]);
  expect(plan.targetSchematic).toEqual({ waypoints: [] });
  expect(plan.split.schematic).toEqual({ waypoints: [turn] });
  expect(plan.split.board).toEqual({ ...target.board, waypoints: [{ x: 50, y: 0 }] });
  expect(plan.trace).toEqual({ ...input.trace, basis: 'assumed' });
  expect(() => branchConnection(doc, { ...input, at: { ...input.at, y: 0.011 } })).toThrow(
    'branch_point_off_trace',
  );

  const onlySchematic = { ...doc, connections: [{ ...target, board: undefined }] };
  const planWithoutBoard = branchConnection(onlySchematic, input);
  expect(planWithoutBoard.junction).toEqual({ id: input.junctionId, schematic: { at: input.at } });
  expect(planWithoutBoard.targetWaypoints).toBeUndefined();
  expect(planWithoutBoard.split.board).toBeUndefined();

  const unplaced = { junction: 'jun_unplaced' };
  const inferredStart = {
    ...doc,
    junctions: [...doc.junctions, { id: unplaced.junction }],
    connections: [
      target,
      { id: 'con_inferred', a: input.trace.a, b: unplaced, basis: 'assumed' as const },
    ],
  };
  expect(() =>
    branchConnection(inferredStart, { ...input, trace: { ...input.trace, a: unplaced } }),
  ).toThrow('not_on_schematic');
});

test('branch_preview_reads_only_target_ends', () => {
  const { doc, input, target } = schematicBranchFixture();
  const unrelated = Array.from({ length: 198 }, (_, index) => ({
    ...doc.components[0]!,
    id: `cmp_unrelated_${index}`,
    get pins(): (typeof doc.components)[number]['pins'] {
      throw new Error('Preview read pins of an unrelated component');
    },
  }));
  const crowded = { ...doc, components: [...unrelated, ...doc.components] };
  const boardInput = {
    ...input,
    view: 'board' as const,
    at: { x: 20, y: 0 },
    trace: { ...input.trace, schematic: undefined, board: target.board },
  };
  expect.soft(() => branchConnection(crowded, boardInput)).not.toThrow();
  expect.soft(() => branchConnection(crowded, input)).not.toThrow();
});
