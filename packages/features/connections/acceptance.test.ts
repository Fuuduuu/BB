import { newBoardDoc } from '@pcbk/domain';
import type { Component, Connection } from '@pcbk/domain';
import { createEngine } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { validateDocument } from '../../engine/src/invariants';
import { engineFeatures, RESERVED_FIELDS } from '../engine';

test('delete_measured_connected_component_and_undo_stays_consistent', () => {
  const doc = newBoardDoc('Ühendatud komponendi proov');
  const position = { x: 100, y: 110 };
  const pin = { c: 'cmp_source', p: '1' };
  const target = { c: 'cmp_target', p: '1' };
  const component = {
    kind: 'connector' as const,
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
  };
  doc.components.push(
    {
      ...component,
      id: pin.c,
      ref: 'J1',
      pins: [{ id: '1', uid: 'pin_source_1', nc: false }],
      board: {
        footprint: 'area',
        params: { w: 4, h: 4 },
        center: position,
        rotationDeg: 0,
        side: 'top',
        scaleX: 1,
        scaleY: 1,
        customPads: {
          '1': { local: { x: 0, y: 0 }, sizeMm: 1, shape: 'circle', through: true },
        },
      },
    },
    {
      ...component,
      id: target.c,
      ref: 'J2',
      pins: [{ id: '1', uid: 'pin_target_1', nc: false }],
    },
  );
  doc.connections.push({
    id: 'con_source',
    a: { pin },
    b: { pin: target },
    basis: 'visual',
    board: { kind: 'wire', layer: 'bottom', widthMm: 1, waypoints: [] },
  });
  doc.netLabels.push({ id: 'lbl_source', anchor: { pin }, name: 'VIN', source: 'user' });
  doc.measurements.push({
    id: 'msr_source',
    mode: 'voltage',
    at: { ...pin, uid: 'pin_source_1' },
    atLabel: 'J1.1',
    value: 5,
    power: 'on',
    takenAt: '2026-11-19T10:00:00.000Z',
    source: 'manual',
  });

  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => '2026-11-19T10:01:00.000Z' },
  });
  host.load('test', doc, false);
  const before = engine.snapshot().doc;
  expect(validateDocument(before)).toEqual(doc);

  const result = engine.execute('items.delete', { ids: [pin.c] });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  const junction = 'jun_cmp_source_1';
  const deleted = {
    ...before,
    rev: before.rev + 1,
    components: [before.components[1]],
    connections: [{ ...before.connections[0], a: { junction } }],
    junctions: [{ id: junction, board: { at: position, layer: 'bottom' } }],
    netLabels: [{ ...before.netLabels[0], anchor: { junction } }],
  };
  const after = engine.snapshot().doc;
  expect(after.connections[0]?.a).toEqual({ junction });
  expect(after).toEqual(deleted);
  expect(validateDocument(after)).toEqual(deleted);
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['items.delete']);

  expect(engine.undo().ok).toBe(true);
  expect(validateDocument(engine.snapshot().doc)).toEqual({ ...before, rev: before.rev + 2 });
  expect(engine.redo().ok).toBe(true);
  expect(validateDocument(engine.snapshot().doc)).toEqual({ ...deleted, rev: before.rev + 3 });
});

test('branch_with_two_drawings_undoes_in_one_step', () => {
  const doc = newBoardDoc('Kahe vaate haru proov');
  doc.components = [
    { id: 'cmp_a', ref: 'TP1', boardAt: { x: 100, y: 120 }, schematicAt: { x: 2.54, y: 0 } },
    {
      id: 'cmp_b',
      ref: 'TP2',
      boardAt: { x: 200, y: 120 },
      schematicAt: { x: 12.7, y: 10.16 },
    },
    {
      id: 'cmp_c',
      ref: 'TP3',
      boardAt: { x: 130, y: 180 },
      schematicAt: { x: 7.62, y: 20.32 },
    },
  ].map<Component>(({ id, ref, boardAt, schematicAt }) => ({
    id,
    ref,
    kind: 'testpoint',
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: [{ id: '1', uid: `pin_${id}_1`, nc: false }],
    board: {
      footprint: 'area',
      params: { w: 4, h: 4 },
      center: boardAt,
      rotationDeg: 0,
      side: 'top',
      scaleX: 1,
      scaleY: 1,
      customPads: {
        '1': { local: { x: 0, y: 0 }, sizeMm: 1, shape: 'circle', through: true },
      },
    },
    schematic: { symbol: 'terminal', at: schematicAt, rot: 0, mirror: false },
  }));

  const board: NonNullable<Connection['board']> = {
    kind: 'trace',
    layer: 'top',
    widthMm: 0.3,
    waypoints: [
      { x: 120, y: 120 },
      { x: 160, y: 120 },
    ],
  };
  const schematicCorner = { x: 10.16, y: 0 };
  const original: Connection = {
    id: 'con_original',
    a: { pin: { c: 'cmp_a', p: '1' } },
    b: { pin: { c: 'cmp_b', p: '1' } },
    basis: 'visual',
    board,
    schematic: { waypoints: [schematicCorner] },
  };
  doc.connections.push(original);

  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => '2026-11-29T10:00:00.000Z' },
  });
  host.load('test', doc, false);
  const before = engine.snapshot().doc;
  const at = { x: 130, y: 120 };
  const joined = { junction: 'jun_branch' };
  const trace = {
    id: 'con_branch',
    a: { pin: { c: 'cmp_c', p: '1' } },
    b: joined,
    board: { ...board, waypoints: [] },
  };
  const result = engine.execute('connections.branch', {
    target: original.id,
    segment: 1,
    at,
    junctionId: joined.junction,
    splitId: 'con_split',
    trace,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));

  // The board branch is 30% along A–B. The L-shaped schematic path snaps to (5.08, 0).
  const connections = [
    {
      ...original,
      b: joined,
      board: { ...board, waypoints: [{ x: 120, y: 120 }] },
      schematic: { waypoints: [] },
    },
    {
      ...original,
      id: 'con_split',
      a: joined,
      board: { ...board, waypoints: [{ x: 160, y: 120 }] },
      schematic: { waypoints: [schematicCorner] },
    },
    { ...trace, basis: 'visual' },
  ];
  const junctions = [
    { id: joined.junction, board: { at, layer: 'top' }, schematic: { at: { x: 5.08, y: 0 } } },
  ];
  const after = engine.snapshot().doc;
  expect.soft(after.connections).toStrictEqual(connections);
  expect.soft(after.junctions).toStrictEqual(junctions);

  expect(engine.undo().ok).toBe(true);
  const undone = engine.snapshot().doc;
  expect(undone.connections).toStrictEqual(before.connections);
  expect(undone.junctions).toStrictEqual(before.junctions);

  expect(engine.redo().ok).toBe(true);
  const redone = engine.snapshot().doc;
  expect.soft(redone.connections).toStrictEqual(connections);
  expect.soft(redone.junctions).toStrictEqual(junctions);
});
