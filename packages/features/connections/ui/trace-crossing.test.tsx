// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import type { Vec2 } from '@pcbk/domain';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import {
  mountMeasurements,
  pointer,
  seedRemovablePins,
} from '../../measurements/__tests__/workspace';

const crossingHint = 'Sama kihi rajad ei saa ristuda. Vaheta kiht (L) või lõpeta raja peal (haru).';

function click(svg: SVGSVGElement, { x, y }: Vec2) {
  pointer(svg, 'pointerdown', x, y);
  pointer(svg, 'pointerup', x, y);
}

test('trace_tool_rejects_same_layer_crossing', () => {
  const { engine, svg, clickPin, pinPoint } = mountMeasurements({
    seed(doc) {
      doc.junctions.push(
        { id: 'jun_left', board: { at: { x: 70, y: 200 }, layer: 'top' } },
        { id: 'jun_right', board: { at: { x: 290, y: 200 }, layer: 'top' } },
      );
      doc.connections.push({
        id: 'con_horizontal',
        a: { junction: 'jun_left' },
        b: { junction: 'jun_right' },
        basis: 'visual',
        board: { kind: 'trace', layer: 'top', widthMm: 0.4, waypoints: [] },
      });
    },
  });
  const original = engine.snapshot().doc;
  const beforeCrossing = { x: 160, y: 170 };
  const pastCrossing = { x: 160, y: 230 };
  const cue = () => svg.querySelector('[data-trace-crossing]');
  const hint = () => screen.queryByText((text) => text.endsWith(crossingHint));

  function begin() {
    fireEvent.keyDown(svg, { key: 'Escape' });
    fireEvent.keyDown(svg, { key: 't' });
    clickPin('1');
  }

  function undo() {
    act(() => expect(engine.undo().ok).toBe(true));
    expect(engine.snapshot().doc.connections).toEqual(original.connections);
  }

  begin();
  click(svg, beforeCrossing);
  pointer(svg, 'pointermove', pastCrossing.x, pastCrossing.y);
  expect.soft(cue()?.tagName.toLowerCase()).toBe('circle');
  expect.soft(cue()?.getAttribute('cx')).toBe('160');
  expect.soft(cue()?.getAttribute('cy')).toBe('200');
  expect.soft(cue()?.getAttribute('stroke')).toBe('var(--danger)');
  expect.soft(hint()).not.toBeNull();
  click(svg, pastCrossing);
  pointer(svg, 'pointermove', 170, 230);
  const points = svg.querySelector('[data-trace-preview] polyline')?.getAttribute('points');
  const start = pinPoint('1');
  expect.soft(points?.split(' ')).toEqual([`${start.x},${start.y}`, '160,170', '170,230']);
  expect(engine.snapshot().doc).toBe(original);

  for (const kind of ['trace', 'wire'] as const) {
    begin();
    fireEvent.keyDown(svg, { key: 'l' });
    if (kind === 'wire') fireEvent.keyDown(svg, { key: 'l' });
    click(svg, beforeCrossing);
    pointer(svg, 'pointermove', pastCrossing.x, pastCrossing.y);
    expect(cue()).toBeNull();
    click(svg, pastCrossing);
    clickPin('2');
    expect(engine.snapshot().doc.connections.at(-1)?.board).toMatchObject({
      kind,
      layer: 'bottom',
      waypoints: [beforeCrossing, pastCrossing],
    });
    expect(engine.snapshot().doc.junctions).toEqual(original.junctions);
    undo();
  }

  begin();
  click(svg, { x: 180, y: 200 });
  expect(engine.snapshot().doc.connections).toHaveLength(3);
  expect(engine.snapshot().doc.junctions.at(-1)?.board).toEqual({
    at: { x: 180, y: 200 },
    layer: 'top',
  });
  undo();

  fireEvent.keyDown(svg, { key: 'Escape' });
  fireEvent.keyDown(svg, { key: 't' });
  click(svg, { x: 70, y: 200 });
  pointer(svg, 'pointermove', 320, 200);
  expect.soft(cue()).not.toBeNull();
  expect.soft(hint()).not.toBeNull();
  click(svg, { x: 320, y: 200 });
  pointer(svg, 'pointermove', 335, 200);
  expect
    .soft(svg.querySelector('[data-trace-preview] polyline')?.getAttribute('points'))
    .toBe('70,200 335,200');
  expect(engine.snapshot().doc.connections).toEqual(original.connections);
});

test('trace_finds_pad_in_hit_list_and_rejects_wrong_layer', () => {
  const overlap = { x: 100, y: 100 };
  const start = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      const source = doc.components[0]!;
      source.board!.customPads['1']!.local = { x: -6, y: 0 };
      doc.components.push({
        ...source,
        id: 'cmp_handle',
        ref: 'J2',
        pins: [],
        board: {
          ...source.board!,
          center: { x: 74, y: 100 },
          params: { w: 4, h: 4 },
          customPads: {},
        },
      });
    },
  });
  act(() =>
    useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: 'cmp_handle' }] }),
  );
  fireEvent.keyDown(start.svg, { key: 't' });
  const handle = start.svg.querySelector('[data-scale-handle="e"]');
  // The selected component's 8 px handle ranks above the overlapping pad.
  expect(Number(handle?.getAttribute('x')) + 4).toBe(overlap.x);
  expect(Number(handle?.getAttribute('y')) + 4).toBe(overlap.y);
  expect(start.pinPoint('1')).toEqual(overlap);
  click(start.svg, overlap);
  expect
    .soft(
      start.svg.querySelector('[data-trace-preview] polyline')?.getAttribute('points'),
      'a higher-ranked handle must not block starting on pin 1',
    )
    .toBe('100,100');
  start.clickPin('2');
  expect.soft(start.engine.snapshot().doc.connections[0]).toMatchObject({
    a: { pin: { c: 'cmp_u1', p: '1' } },
    b: { pin: { c: 'cmp_u1', p: '2' } },
  });
  start.unmount();

  const finish = mountMeasurements({
    seed(doc) {
      seedRemovablePins(doc);
      const board = doc.components[0]!.board!;
      board.side = 'bottom';
      board.customPads['2']!.through = false;
    },
  });
  const before = finish.engine.snapshot();
  fireEvent.keyDown(finish.svg, { key: 't' });
  finish.clickPin('1');
  finish.clickPin('2');
  expect
    .soft(screen.queryByText(/Ots ei sobi valitud kihiga/), 'an incompatible pad explains why')
    .not.toBeNull();
  const after = finish.engine.snapshot();
  expect.soft(after.rev, 'an incompatible pad does not commit').toBe(before.rev);
  expect.soft(after.doc.connections).toEqual(before.doc.connections);
  expect.soft(after.doc.junctions).toEqual(before.doc.junctions);
  finish.unmount();

  const allowed = mountMeasurements();
  fireEvent.keyDown(allowed.svg, { key: 't' });
  allowed.clickPin('1');
  allowed.clickPin('2');
  expect.soft(allowed.engine.snapshot().doc.connections.at(-1)?.b).toEqual({
    pin: { c: 'cmp_u1', p: '2' },
  });
  const open = { x: 100, y: 165 };
  allowed.clickPin('3');
  click(allowed.svg, open);
  click(allowed.svg, open);
  const { connections, junctions } = allowed.engine.snapshot().doc;
  expect.soft(junctions).toEqual([{ id: expect.any(String), board: { at: open, layer: 'top' } }]);
  expect.soft(connections.at(-1)?.b).toEqual({ junction: junctions.at(-1)?.id });
});
