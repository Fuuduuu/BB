// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import type { BoardDoc, Vec2 } from '@pcbk/domain';
import { endKey, resolveNets } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore, type HitMatch, type ToolApi } from '@pcbk/ui';
import { expect, test, vi } from 'vitest';
import {
  mountMeasurements,
  pointer,
  seedRemovablePins,
} from '../../measurements/__tests__/workspace';
import { createTraceToolSpec, startExistingTrace, startTraceFrom } from './TraceTool';
import { createWireToolSpec } from './WireTool';
import { useTraceStore } from './trace-store';
import { useWireStore } from './wire-store';

const pin = (p: string) => ({ pin: { c: 'cmp_u1', p } });
const left = { x: 70, y: 200 };
const right = { x: 290, y: 200 };
const drawnTrace = {
  id: 'con_horizontal',
  a: { junction: 'jun_left' },
  b: { junction: 'jun_right' },
  basis: 'visual',
  board: { layer: 'top', kind: 'trace', widthMm: 0.4, waypoints: [] },
} as const;

function seedCrossing(doc: BoardDoc) {
  doc.junctions.push(
    { id: 'jun_left', board: { at: left, layer: 'top' } },
    { id: 'jun_right', board: { at: right, layer: 'top' } },
  );
  doc.connections.push({ ...drawnTrace, board: { ...drawnTrace.board, waypoints: [] } });
}

function click(svg: SVGSVGElement, { x, y }: Vec2) {
  pointer(svg, 'pointerdown', x, y);
  pointer(svg, 'pointerup', x, y);
}

const overlay = (svg: SVGSVGElement) => svg.querySelector('[data-trace-preview]');
const target = (svg: SVGSVGElement) => svg.querySelector('[data-trace-target]');

test('crossing_traces_do_not_connect', () => {
  const { engine, host, svg, clickPin } = mountMeasurements({ seed: seedCrossing });
  const before = engine.snapshot().doc;

  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  fireEvent.keyDown(svg, { key: 'l' });
  click(svg, { x: 160, y: 170 });
  click(svg, { x: 160, y: 230 });
  clickPin('2');

  const { doc } = engine.snapshot();
  expect(doc.connections).toEqual([
    ...before.connections,
    {
      id: expect.any(String),
      a: pin('1'),
      b: pin('2'),
      basis: 'visual',
      board: {
        layer: 'bottom',
        kind: 'trace',
        widthMm: 0.3,
        waypoints: [
          { x: 160, y: 170 },
          { x: 160, y: 230 },
        ],
      },
    },
  ]);
  expect(doc.junctions).toEqual(before.junctions);
  const { netOf } = resolveNets(structuredClone(doc) as BoardDoc);
  expect(netOf.get(endKey(pin('1')))).not.toBe(netOf.get('jun_left'));
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
  expect(useSessionStore.getState().toolId).toBe('connections.trace');
});

test('trace_end_1px_from_trace_does_not_join', () => {
  const { engine, host, svg, clickPin } = mountMeasurements({ seed: seedCrossing });
  const before = engine.snapshot().doc;
  const outside = { x: 180, y: 197 };

  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  // View zoom updates before the rendered layer geometry catches up.
  act(() => useViewStore.getState().setBoardView({ zoom: 0.1, pan: { x: 0, y: 0 } }));
  pointer(svg, 'pointermove', outside.x, outside.y);
  expect(target(svg)).toBeNull();
  click(svg, outside);
  expect(engine.snapshot().doc).toEqual(before);
  click(svg, { x: 181, y: 197 });

  const { doc } = engine.snapshot();
  const open = doc.junctions.at(-1)!;
  expect(doc.junctions).toEqual([
    ...before.junctions,
    { id: open.id, board: { at: outside, layer: 'top' } },
  ]);
  expect(doc.connections).toEqual([
    ...before.connections,
    {
      id: expect.any(String),
      a: pin('1'),
      b: { junction: open.id },
      basis: 'visual',
      board: { layer: 'top', kind: 'trace', widthMm: 0.3, waypoints: [] },
    },
  ]);
  const { netOf } = resolveNets(structuredClone(doc) as BoardDoc);
  expect(netOf.get(open.id)).not.toBe(netOf.get('jun_left'));
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
});

test('trace_tool_escape_leaves_no_trace', () => {
  const { engine, host, svg, clickPin, pinPoint } = mountMeasurements();
  const before = engine.snapshot();
  fireEvent.keyDown(svg, { key: 't' });
  expect(screen.getByText('Rada · pealmine')).toBeTruthy();
  fireEvent.keyDown(svg, { key: 'l' });
  expect(screen.getByText('Rada · alumine')).toBeTruthy();
  fireEvent.keyDown(svg, { key: 'l' });
  expect(screen.getByText('Juhe')).toBeTruthy();
  fireEvent.keyDown(svg, { key: 'l' });
  expect(screen.getByText('Rada · pealmine')).toBeTruthy();
  clickPin('1');
  click(svg, { x: 170, y: 150 });
  click(svg, { x: 210, y: 190 });
  fireEvent.keyDown(svg, { key: 'Backspace' });
  fireEvent(
    svg,
    new MouseEvent('pointermove', {
      bubbles: true,
      clientX: 200,
      clientY: 176,
      shiftKey: true,
    }),
  );
  const points = overlay(svg)?.querySelector('polyline')?.getAttribute('points')?.split(' ');
  const { x, y } = pinPoint('1');
  expect(points?.slice(0, 2)).toEqual([`${x},${y}`, '170,150']);
  expect(points).toHaveLength(3);
  const [endX, endY] = points![2]!.split(',').map(Number);
  expect(endX! - 170).toBeCloseTo(endY! - 150);
  expect(overlay(svg)?.textContent).toContain('3,97 mm');
  click(svg, { x: 180, y: 182 });
  fireEvent.keyDown(svg, { key: 'Escape' });
  expect(overlay(svg)).toBeNull();
  expect(screen.queryByText('Rada · pealmine')).toBeNull();
  expect(engine.snapshot().doc).toEqual(before.doc);
  expect(host.drainJournal()).toEqual([]);
});

const at = { x: 0, y: 0 };
const pointerEvent = { screen: at, world: at, shift: false, alt: false, ctrl: false };
function pinHit(id: string, exact: boolean): HitMatch {
  const shape = { type: 'point', at, r: 1 } as const;
  const item = { kind: 'pin', id, componentId: 'cmp_u1', shape };
  return { exact, distance: exact ? 0 : 1, item };
}
function drawingProbe(snapshot: ToolApi['snapshot'], create = createWireToolSpec) {
  const tool = create({ newId: (prefix) => `${prefix}_probe` }).create();
  const hit = vi.fn<ToolApi['hitIndex']['queryAll']>(() => []);
  const api: ToolApi = {
    snapshot,
    execute: vi.fn<ToolApi['execute']>(() => ({ ok: true, value: { rev: 1 } })),
    select: vi.fn(),
    setPreview: vi.fn(),
    hitIndex: { query: () => undefined, queryAll: hit },
    sceneTransform: () => 'none',
  };
  const click = (...matches: HitMatch[]) => {
    hit.mockReturnValue(matches);
    tool.onPointerDown(pointerEvent, api);
    tool.onPointerUp(pointerEvent, api);
  };
  return { tool, api, click };
}

test('reclicking_start_pin_creates_no_connection_or_branch', () => {
  const { engine, svg, clickPin } = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      seedCrossing(doc);
      const component = doc.components[0]!;
      component.schematic = { symbol: 'ic', at, rot: 0, mirror: false };
      component.board!.center.y = 197;
      const pads = component.board!.customPads;
      Object.assign(pads['1']!, { local: at, sizeMm: 0.2 });
      Object.assign(pads['2']!, { local: { x: 0.25, y: 0 }, sizeMm: 0.2 });
    },
  });
  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  clickPin('1');
  expect.soft(useTraceStore.getState().draft).toMatchObject({ start: pin('1'), waypoints: [] });
  expect.soft(engine.snapshot().rev).toBe(0);
  const wire = drawingProbe(() => engine.snapshot());
  wire.click(pinHit('1', true));
  wire.click(pinHit('1', true), pinHit('2', false));
  expect.soft(wire.api.execute).not.toHaveBeenCalled();
  expect(useWireStore.getState().draft).toMatchObject({ start: pin('1'), waypoints: [] });
  wire.tool.onCancel?.(wire.api);
});

test('trace_connects_on_the_selected_board_layer', () => {
  const { engine, svg, clickPin } = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      const top = doc.components[0]!;
      for (const pad of Object.values(top.board!.customPads)) pad.through = false;
      const customPads = structuredClone(top.board!.customPads);
      for (const pad of Object.values(customPads)) pad.local.x *= -1;
      doc.components.push({
        ...top,
        id: 'cmp_z_bottom',
        ref: 'U2',
        pins: top.pins.slice(0, 2).map((p) => ({ ...p, uid: `pin_bottom_${p.id}` })),
        board: { ...top.board!, side: 'bottom', customPads },
      });
    },
  });
  fireEvent.keyDown(svg, { key: 't' });
  fireEvent.keyDown(svg, { key: 'l' });
  clickPin('1');
  clickPin('2');
  const pair = ['1', '2'].map((p) => ({ pin: { c: 'cmp_z_bottom', p } }));
  const connection = engine.snapshot().doc.connections[0];
  expect([connection?.a, connection?.b, connection?.board?.layer]).toEqual([...pair, 'bottom']);
  clickPin('3');
  expect(useTraceStore.getState().draft?.start).toEqual(pin('3'));
  expect(screen.getByText('Rada · pealmine')).toBeTruthy();
});

test('stale_drawing_closes_before_another_click_connects', () => {
  const { engine, svg, clickPin } = mountMeasurements({
    seed(doc) {
      doc.components[0]!.schematic = { symbol: 'ic', at, rot: 0, mirror: false };
      doc.connections.push({ id: 'con_pending', a: pin('1'), b: pin('2'), basis: 'assumed' });
    },
  });
  let edited: BoardDoc | undefined;
  const snapshot = () => ({ ...engine.snapshot(), ...(edited && { doc: edited }) });
  const trace = drawingProbe(snapshot, createTraceToolSpec);
  const wire = drawingProbe(snapshot);
  fireEvent.keyDown(svg, { key: 't' });
  for (const change of ['move', 'rotate', 'replace-pin', 'delete', 'rotate-wire']) {
    const schematic = change === 'rotate-wire';
    const [current, state] = schematic ? [wire, useWireStore] : [trace, useTraceStore];
    edited = undefined;
    if (change === 'delete') {
      expect(startExistingTrace(trace.api, 'con_pending')).toBe(true);
      act(() => engine.execute('connections.remove', { ids: ['con_pending'] }));
    } else {
      if (schematic) wire.click(pinHit('1', true));
      else expect(startTraceFrom(trace.api, pin('1'))).toBe(true);
      edited = structuredClone(engine.snapshot().doc) as BoardDoc;
      const part = edited.components[0]!;
      if (change === 'move') part.board!.center.x += 15;
      if (change === 'rotate') part.board!.rotationDeg += 90;
      if (change === 'replace-pin') part.pins[0]!.uid = 'pin_replacement';
      if (schematic) part.schematic!.rot = 90;
    }
    current.tool.onPointerMove(pointerEvent, current.api);
    expect.soft(state.getState().preview, change).toBeNull();
    if (change === 'delete') act(() => engine.undo());
    const before = engine.snapshot().doc;
    if (schematic) wire.click(pinHit('2', true));
    else clickPin('2');
    expect.soft(engine.snapshot().doc, change).toBe(before);
    current.tool.onCancel?.(current.api);
  }
  expect.soft(wire.api.execute).not.toHaveBeenCalled();
  edited = structuredClone(engine.snapshot().doc) as BoardDoc;
  expect(startTraceFrom(trace.api, pin('1'))).toBe(true);
  edited.components.push({ ...edited.components[0]!, id: 'cmp_added' });
  trace.tool.onPointerMove(pointerEvent, trace.api);
  expect(useTraceStore.getState().draft?.start).toEqual(pin('1'));
  trace.tool.onCancel?.(trace.api);
});

test('trace_click_targets_visible_pad_and_matching_trace', () => {
  const nearPad = { x: 160, y: 103.5 };
  const crossing = { x: 180, y: 200 };
  const bottomStart = { x: 220, y: 270 };
  const { engine, host, svg, clickPin } = mountMeasurements({
    seed(doc) {
      seedCrossing(doc);
      seedRemovablePins(doc);
      const pad = doc.components[0]!.board!.customPads['2']!;
      pad.local = { x: 0, y: 0 };
      pad.sizeMm = 0.2;
      doc.junctions.push(
        { id: 'jun_pad_left', board: { at: { x: 137, y: nearPad.y }, layer: 'top' } },
        { id: 'jun_pad_right', board: { at: { x: 210, y: nearPad.y }, layer: 'top' } },
        { id: 'jun_bottom_a', board: { at: { x: crossing.x, y: 170 }, layer: 'bottom' } },
        { id: 'jun_bottom_b', board: { at: { x: crossing.x, y: 235 }, layer: 'bottom' } },
        { id: 'jun_bottom_start', board: { at: bottomStart, layer: 'bottom' } },
      );
      doc.connections.push(
        {
          ...drawnTrace,
          id: 'con_near_pad',
          a: { junction: 'jun_pad_left' },
          b: { junction: 'jun_pad_right' },
          board: { ...drawnTrace.board, widthMm: 0.2, waypoints: [] },
        },
        {
          ...drawnTrace,
          id: 'con_bottom',
          a: { junction: 'jun_bottom_a' },
          b: { junction: 'jun_bottom_b' },
          board: { ...drawnTrace.board, layer: 'bottom', waypoints: [] },
        },
        {
          ...drawnTrace,
          id: 'con_bottom_tail',
          a: { junction: 'jun_bottom_b' },
          b: { junction: 'jun_bottom_start' },
          board: { ...drawnTrace.board, layer: 'bottom', waypoints: [] },
        },
      );
    },
  });

  fireEvent.keyDown(svg, { key: 't' });
  clickPin('4');
  clickPin('2');
  expect.soft(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
  expect.soft(engine.snapshot().doc.connections.at(-1)?.b).toEqual(pin('2'));

  clickPin('1');
  click(svg, nearPad);
  let { doc } = engine.snapshot();
  let branch = doc.junctions.find(
    ({ board }) => board?.at.y === nearPad.y && board.at.x === nearPad.x,
  );
  expect
    .soft(host.drainJournal().map(({ commandId }) => commandId))
    .toEqual(['connections.branch']);
  expect
    .soft(doc.connections.find(({ id }) => id === 'con_near_pad')?.b)
    .toEqual({ junction: branch?.id });
  expect
    .soft(doc.connections.find(({ a }) => 'pin' in a && a.pin.p === '1')?.b)
    .toEqual({ junction: branch?.id });

  click(svg, bottomStart);
  click(svg, crossing);
  ({ doc } = engine.snapshot());
  branch = doc.junctions.find(
    ({ board }) => board?.at.y === crossing.y && board.at.x === crossing.x,
  );
  expect
    .soft(host.drainJournal().map(({ commandId }) => commandId))
    .toEqual(['connections.branch']);
  expect.soft(branch?.board?.layer).toBe('bottom');
  expect
    .soft(doc.connections.find(({ id }) => id === 'con_bottom')?.b)
    .toEqual({ junction: branch?.id });
  expect(doc.connections.find(({ id }) => id === 'con_horizontal')).toEqual(drawnTrace);
});

test('keyboard_menu_starts_trace_from_menu_target', () => {
  const { engine, svg, pinPoint, clickPin } = mountMeasurements();
  const selectPins = () =>
    act(() =>
      useSessionStore.getState().setSelection({
        items: ['1', '2'].map((id) => ({ kind: 'pin', id, componentId: 'cmp_u1' })),
      }),
    );
  selectPins();
  const { x, y } = pinPoint('2');

  pointer(svg, 'pointermove', x, y);
  fireEvent.keyDown(svg, { key: 'F10', shiftKey: true });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Alusta rada siit' }));
  clickPin('3');
  expect.soft(engine.snapshot().doc.connections[0]).toMatchObject({ a: pin('1'), b: pin('3') });

  fireEvent.keyDown(svg, { key: 'Escape' });
  selectPins();
  fireEvent.contextMenu(svg, { button: 2, clientX: x, clientY: y });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Alusta rada siit' }));
  fireEvent.keyDown(svg, { key: 'l' });
  fireEvent.keyDown(svg, { key: 'l' });
  clickPin('4');
  expect(engine.snapshot().doc.connections[1]).toMatchObject({ a: pin('2'), b: pin('4') });
});

test('a_trace_snap_projects_the_visible_segment_and_undo_restores_the_target', () => {
  const { engine, host, svg, clickPin } = mountMeasurements({ seed: seedCrossing });
  const before = engine.snapshot().doc;
  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  pointer(svg, 'pointermove', 180, 199);
  expect(target(svg)?.tagName).toBe('line');
  click(svg, { x: 180, y: 199 });

  const { doc } = engine.snapshot();
  expect(doc.junctions.at(-1)?.board).toEqual({ at: { x: 180, y: 200 }, layer: 'top' });
  expect(doc.connections).toHaveLength(3);
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.branch']);
  fireEvent.keyDown(svg, { key: 'z', ctrlKey: true });
  expect(engine.snapshot().doc.connections).toEqual(before.connections);
  expect(engine.snapshot().doc.junctions).toEqual(before.junctions);
});

test('an_incompatible_pad_ends_a_trace_open_but_a_through_pad_accepts_it', () => {
  const { engine, host, svg, clickPin, pinPoint } = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      const board = doc.components[0]!.board!;
      board.side = 'bottom';
      board.customPads['2']!.through = false;
    },
  });
  const before = engine.snapshot();
  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  const pad = pinPoint('2');
  pointer(svg, 'pointermove', pad.x, pad.y);
  expect(target(svg)).toBeNull();
  clickPin('2');
  expect(screen.queryByText(/Ots ei sobi valitud kihiga/)).not.toBeNull();
  expect(engine.snapshot().rev).toBe(before.rev);
  expect(engine.snapshot().doc).toBe(before.doc);

  const open = { x: pad.x, y: pad.y + 20 };
  click(svg, open);
  click(svg, open);
  expect(engine.snapshot().doc.junctions.at(-1)?.board).toEqual({ at: open, layer: 'top' });
  expect(engine.snapshot().doc.connections[0]?.b).toEqual({
    junction: engine.snapshot().doc.junctions[0]?.id,
  });

  clickPin('3');
  const through = pinPoint('4');
  pointer(svg, 'pointermove', through.x, through.y);
  expect(target(svg)).not.toBeNull();
  clickPin('4');
  expect(engine.snapshot().doc.connections[1]?.b).toEqual(pin('4'));
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.add',
    'connections.add',
  ]);
});

test('drawing_from_an_air_line_menu_keeps_the_connection_and_uses_its_far_end', () => {
  const { engine, host, svg } = mountMeasurements({
    seed(doc) {
      doc.connections.push({ id: 'con_assumed', a: pin('1'), b: pin('3'), basis: 'assumed' });
    },
  });
  act(() =>
    useSessionStore.getState().setSelection({
      items: [{ kind: 'connection', id: 'con_assumed' }],
    }),
  );
  fireEvent.keyDown(svg, { key: 'F10', shiftKey: true });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Joonista rada fotol' }));
  const bend = { x: 180, y: 145 };
  click(svg, bend);
  click(svg, bend);

  expect(engine.snapshot().doc.connections).toEqual([
    {
      id: 'con_assumed',
      a: pin('1'),
      b: pin('3'),
      basis: 'visual',
      board: { layer: 'top', kind: 'trace', widthMm: 0.3, waypoints: [bend] },
    },
  ]);
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.drawOnBoard',
  ]);
});

test('drawing_between_reversed_air_line_ends_reuses_the_connection_and_reverses_waypoints', () => {
  const { engine, host, svg, clickPin } = mountMeasurements({
    seed(doc) {
      doc.connections.push({ id: 'con_assumed', a: pin('1'), b: pin('3'), basis: 'assumed' });
    },
  });
  fireEvent.keyDown(svg, { key: 't' });
  clickPin('3');
  const first = { x: 200, y: 155 };
  const second = { x: 160, y: 145 };
  click(svg, first);
  click(svg, second);
  clickPin('1');
  expect(engine.snapshot().doc.connections).toEqual([
    {
      id: 'con_assumed',
      a: pin('1'),
      b: pin('3'),
      basis: 'visual',
      board: { layer: 'top', kind: 'trace', widthMm: 0.3, waypoints: [second, first] },
    },
  ]);
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.drawOnBoard',
  ]);
});

test('trace_hover_outlines_the_actual_scaled_pad_and_labels_only_the_unfinished_segment', () => {
  const { svg, clickPin, pinPoint } = mountMeasurements({
    seed(doc) {
      doc.components[0]!.board!.scaleX = 2;
    },
  });
  fireEvent.keyDown(svg, { key: 't' });
  clickPin('1');
  const pad = pinPoint('2');
  pointer(svg, 'pointermove', pad.x, pad.y);
  expect(target(svg)?.tagName).toBe('ellipse');
  expect(Number(target(svg)?.getAttribute('rx'))).toBeCloseTo(
    2 * Number(target(svg)?.getAttribute('ry')),
  );
  expect(overlay(svg)?.textContent).toContain('mm');
  click(svg, { x: 180, y: 150 });
  expect(overlay(svg)?.textContent).toBe('');
});

test('trace_start_on_junction_takes_its_layer', () => {
  const left = { x: 80, y: 240 };
  const right = { x: 200, y: 240 };
  const junction = { junction: 'jun_bottom_left' };
  const { engine, svg } = mountMeasurements({
    seed(doc) {
      doc.junctions.push(
        { id: junction.junction, board: { at: left, layer: 'bottom' } },
        { id: 'jun_bottom_right', board: { at: right, layer: 'bottom' } },
      );
      doc.connections.push({
        id: 'con_bottom_wire',
        a: junction,
        b: { junction: 'jun_bottom_right' },
        basis: 'visual',
        board: { kind: 'wire', layer: 'bottom', widthMm: 0.5, waypoints: [] },
      });
    },
  });
  const wire = svg.querySelector('[data-layer="connections.traces"] path[stroke="var(--wire)"]');
  expect.soft(wire?.getAttribute('opacity')).toBe('1');

  fireEvent.keyDown(svg, { key: 't' });
  expect(screen.getByText('Rada · pealmine', { exact: true })).toBeTruthy();
  click(svg, left);
  expect.soft(screen.queryByText('Rada · alumine', { exact: true })).not.toBeNull();
  expect.soft(screen.queryByText(/Ots ei sobi valitud kihiga/)).toBeNull();
  const openEnd = { x: 80, y: 300 };
  click(svg, openEnd);
  click(svg, openEnd);
  expect(engine.snapshot().doc.connections[1]).toMatchObject({
    a: junction,
    board: { kind: 'trace', layer: 'bottom' },
  });

  fireEvent.keyDown(svg, { key: 'Escape' });
  fireEvent.keyDown(svg, { key: 't' });
  fireEvent.keyDown(svg, { key: 'l' });
  fireEvent.keyDown(svg, { key: 'l' });
  click(svg, left);
  expect(screen.getByText('Juhe', { exact: true })).toBeTruthy();
});

test('context_menu_starts_trace_from_pin', () => {
  const { engine, host, svg, pinPoint } = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      const board = doc.components[0]!.board!;
      board.side = 'bottom';
      board.customPads['2']!.through = false;
    },
  });
  const start = pinPoint('2');
  const before = engine.snapshot().doc;
  act(() =>
    useSessionStore.getState().setSelection({
      items: ['1', '2'].map((id) => ({ kind: 'pin', id, componentId: 'cmp_u1' })),
    }),
  );
  fireEvent.contextMenu(svg, { button: 2, clientX: start.x, clientY: start.y });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Alusta rada siit' }));

  expect(useSessionStore.getState().toolId).toBe('connections.trace');
  expect(screen.getByText('Rada · alumine', { exact: true })).toBeTruthy();
  const points = () => overlay(svg)?.querySelector('polyline')?.getAttribute('points');
  const startPoint = `${start.x},${start.y}`;
  expect(points()).toBe(startPoint);

  click(svg, { x: 180, y: 160 });
  expect(points()).toBe(`${startPoint} 180,160`);
  expect(engine.snapshot().doc).toBe(before);
  expect(host.drainJournal()).toEqual([]);
});
