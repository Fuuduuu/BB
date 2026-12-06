import { newBoardDoc } from '@pcbk/domain';
import type { Component, Connection } from '@pcbk/domain';
import { expect, test } from 'vitest';
import { setupWithAllFeatures } from '../__tests__/helpers';

const targetId = 'cmp_target';
const otherId = 'cmp_other';
const contact = { c: targetId, p: '1', uid: 'pin_target_1' };

function component(id: string, side: 'top' | 'bottom', placed: boolean): Component {
  const docPart: Component = {
    id,
    kind: 'ic',
    ref: id === targetId ? 'U1' : 'U2',
    marking: '',
    value: '',
    identified: false,
    dnp: false,
    note: '',
    pins: Array.from({ length: 8 }, (_, i) => ({
      id: String(i + 1),
      uid: `pin_${id.slice(4)}_${i + 1}`,
      nc: false,
    })),
  };
  if (placed) {
    docPart.board = {
      footprint: 'dip',
      params: { pins: 8, row: 7.62 },
      center: { x: id === targetId ? 80 : 260, y: 100 },
      rotationDeg: 0,
      side,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    };
  }
  return docPart;
}

const copper = (layer: 'top' | 'bottom'): NonNullable<Connection['board']> => ({
  kind: 'trace',
  layer,
  widthMm: 0.4,
  waypoints: [{ x: 150, y: 130 }],
});

function fixture(
  placement: 'placed' | 'unplaced',
  board?: Connection['board'],
  otherPlaced = true,
) {
  const doc = newBoardDoc('Sünteetiline kihikatse');
  doc.components.push(component(targetId, 'top', placement === 'placed'));
  doc.components.push(component(otherId, 'bottom', otherPlaced));
  doc.connections.push({
    id: 'con_shared',
    a: { pin: { c: targetId, p: '1' } },
    b: { pin: { c: otherId, p: '1' } },
    basis: 'visual',
    ...(board ? { board } : {}),
  });
  doc.measurements.push({
    id: 'msr_retained',
    mode: 'voltage',
    at: contact,
    atLabel: 'U1.1',
    value: 2.5,
    power: 'on',
    takenAt: '2026-11-08T10:00:00.000Z',
    source: 'manual',
  });
  doc.netLabels.push({
    id: 'lbl_retained',
    anchor: { pin: { c: targetId, p: '1' } },
    name: 'Toide',
    source: 'user',
  });
  return setupWithAllFeatures(doc);
}

function changeFootprint(engine: ReturnType<typeof fixture>['engine'], footprint: string) {
  return engine.execute('components.changeFootprint', {
    id: targetId,
    footprint,
    params: footprint === 'area' ? { w: 10, h: 15 } : { pins: 8 },
    newPinUids: {},
  });
}

function placeOnBoard(
  engine: ReturnType<typeof fixture>['engine'],
  footprint: string,
  side: 'top' | 'bottom' = 'top',
) {
  return engine.execute('components.placeOnBoard', {
    id: targetId,
    board: {
      footprint,
      params: footprint === 'area' ? { w: 10, h: 15 } : { pins: 8 },
      center: { x: 110, y: 140 },
      side,
    },
  });
}

test('footprint_or_board_replacement_respects_the_retained_trace_layer', () => {
  const rejected = [
    {
      name: 'DIP to top SOIC must not retain a bottom trace on the new SMD pad',
      project: fixture('placed', copper('bottom')),
      execute: changeFootprint,
    },
    {
      name: 'replacing the component on the opposite side must reject the bottom trace',
      project: fixture('unplaced', copper('bottom')),
      execute: placeOnBoard,
    },
    {
      name: 'the touched pad must be compatible even while the other end is unplaced',
      project: fixture('unplaced', copper('bottom'), false),
      execute: placeOnBoard,
    },
  ];
  for (const {
    name,
    project: { engine, host },
    execute,
  } of rejected) {
    const before = engine.snapshot();
    expect.soft(execute(engine, 'soic'), name).toMatchObject({
      ok: false,
      error: { code: 'validation', issues: [{ message: 'layer_mismatch' }] },
    });
    expect
      .soft(engine.snapshot(), `${name} must leave document, rev, and history unchanged`)
      .toBe(before);
    expect.soft(host.drainJournal(), `${name} must not record a change`).toEqual([]);
  }

  const accepted = [
    { project: fixture('placed', copper('top')), execute: changeFootprint, footprint: 'soic' },
    { project: fixture('unplaced', copper('bottom')), execute: placeOnBoard, footprint: 'dip' },
    {
      project: fixture('unplaced', copper('bottom'), false),
      execute: (engine: ReturnType<typeof fixture>['engine'], footprint: string) =>
        placeOnBoard(engine, footprint, 'bottom'),
      footprint: 'soic',
    },
    {
      project: fixture('placed', { ...copper('bottom'), kind: 'wire' }),
      execute: changeFootprint,
      footprint: 'soic',
    },
    { project: fixture('placed'), execute: changeFootprint, footprint: 'soic' },
    {
      project: fixture('placed', copper('bottom')),
      execute: changeFootprint,
      footprint: 'area',
      dropsBoardDrawing: true,
    },
    { project: fixture('unplaced', copper('bottom')), execute: placeOnBoard, footprint: 'area' },
  ];
  for (const {
    project: { engine, host },
    execute,
    footprint,
    dropsBoardDrawing,
  } of accepted) {
    const before = engine.snapshot();
    expect(execute(engine, footprint)).toMatchObject({ ok: true });
    const after = engine.snapshot();
    expect(after.rev).toBe(before.rev + 1);
    expect(after.doc.components[0]?.board?.footprint).toBe(footprint);
    expect(after.doc.components[0]?.pins).toEqual(before.doc.components[0]?.pins);
    const expectedConnections = dropsBoardDrawing
      ? before.doc.connections.map((connection) => {
          const retained = { ...connection };
          delete retained.board;
          return retained;
        })
      : before.doc.connections;
    expect(after.doc.connections).toEqual(expectedConnections);
    expect(after.doc.measurements).toEqual(before.doc.measurements);
    expect(after.doc.netLabels).toEqual(before.doc.netLabels);
    expect(after.derived.nets).toEqual(before.derived.nets);
    expect(host.drainJournal()).toHaveLength(1);
    expect(engine.undo().ok).toBe(true);
    const undone = engine.snapshot();
    expect(undone.doc).toEqual({ ...before.doc, rev: after.rev + 1 });
    expect(undone.history).toEqual({ canUndo: false, canRedo: true });
  }
});
