// @vitest-environment jsdom
import type { Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { snapToSchematicGrid } from '@pcbk/domain/schematic';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import {
  mountSchematicMeasure,
  schematicMeasureDoc,
  unitView,
} from '../__tests__/schematic-workspace';
import { openSelected, pinRef } from '../__tests__/workspace';
import { useMeasureStore } from './measure-store';

test('quick_connect_works_on_schematic', async () => {
  const { engine, engineHost, clickPin, key, getSvg } =
    await mountSchematicMeasure(schematicMeasureDoc());

  clickPin('1');
  clickPin('2', { shift: true });
  expect(useSessionStore.getState().selection.items).toEqual(
    ['1', '2'].map((id) => ({ kind: 'pin', id, componentId: 'cmp_u1' })),
  );
  key('c');

  expect(engine.snapshot().doc.connections).toEqual([
    {
      id: expect.stringMatching(/^con_/),
      a: { pin: { c: 'cmp_u1', p: '1' } },
      b: { pin: { c: 'cmp_u1', p: '2' } },
      basis: 'assumed',
    },
  ]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
  expect(
    getSvg().querySelectorAll('[data-layer="connections.schematic"] [data-drawing="air"]'),
  ).toHaveLength(1);
  key('z', { ctrlKey: true });
  expect(engine.snapshot().doc.connections).toEqual([]);
});

test('schematic_pin_marks_and_measured_check', async () => {
  const doc = schematicMeasureDoc();
  const first = doc.components[0]!;
  const firstAt = first.schematic!.at;
  const secondAt = { x: 180.7, y: 89.31 };
  doc.components.push({
    ...first,
    id: 'cmp_u2',
    ref: 'U2',
    board: undefined,
    pins: first.pins.map((pin) => ({ ...pin, uid: `pin_u2_${pin.id}` })),
    schematic: { ...first.schematic!, at: secondAt },
  });
  doc.junctions.push(
    { id: 'jun_still_a', schematic: { at: { x: 120, y: 140 } } },
    { id: 'jun_still_b', schematic: { at: { x: 180, y: 140 } } },
  );
  const end = (p: string) => ({ pin: { c: 'cmp_u1', p } });
  const secondPin = { pin: { c: 'cmp_u2', p: '1' } };
  const endpoints = schematicEndpoints(doc);
  const firstEnd = endpoints.get(endKey(end('2')))!;
  const secondEnd = endpoints.get(endKey(secondPin))!;
  doc.connections.push(
    { id: 'con_wire', a: end('1'), b: end('2'), basis: 'assumed', schematic: { waypoints: [] } },
    { id: 'con_air', a: end('3'), b: end('4'), basis: 'assumed' },
    {
      id: 'con_group',
      a: end('2'),
      b: secondPin,
      basis: 'assumed',
      schematic: { waypoints: [{ x: secondEnd.x, y: firstEnd.y }] },
    },
    {
      id: 'con_still',
      a: { junction: 'jun_still_a' },
      b: { junction: 'jun_still_b' },
      basis: 'assumed',
      schematic: { waypoints: [] },
    },
  );
  const takenAt = '2026-11-29T10:00:00.000Z';
  doc.measurements.push(
    {
      id: 'msr_voltage',
      mode: 'voltage',
      at: pinRef('1'),
      atLabel: 'U1.1',
      value: 3.26,
      source: 'manual',
      power: 'on',
      takenAt,
    },
    ...(['1', '3'] as const).map((p) => {
      const ref = p === '1' ? '2' : '4';
      return {
        id: `msr_continuity_${p}`,
        mode: 'continuity' as const,
        at: pinRef(p),
        ref: pinRef(ref),
        atLabel: `U1.${p}`,
        refLabel: `U1.${ref}`,
        beep: true,
        source: 'manual' as const,
        power: 'unknown' as const,
        takenAt,
      };
    }),
  );
  const { engine, engineHost, getSvg, clickAt, clickPin, key, pinAt, pointer } =
    await mountSchematicMeasure(doc);
  expect(engine.snapshot().derived.connectionLevels).toMatchObject({
    con_wire: { level: 'measured' },
    con_air: { level: 'measured' },
  });
  act(() => useMeasureStore.getState().setBlackProbe(pinRef('4')));

  const svg = getSvg();
  const layer = svg.querySelector('[data-layer="measurements.schematicMarks"]');
  const measured = layer?.querySelector(`circle[data-measured-pin="${pinRef('1').uid}"]`);
  const anchor = layer?.querySelector(`circle[data-black-probe="${pinRef('4').uid}"]`);
  expect.soft(measured?.getAttribute('stroke')).toBe('var(--ink-2)');
  expect.soft(measured?.getAttribute('stroke-width')).toBe('1.5');
  expect.soft(Number(measured?.getAttribute('cx'))).toBeCloseTo(pinAt('1').x);
  expect.soft(Number(measured?.getAttribute('cy'))).toBeCloseTo(pinAt('1').y);
  expect.soft(anchor?.getAttribute('stroke')).toBe('var(--bottom)');
  expect.soft(Number(anchor?.getAttribute('cx'))).toBeCloseTo(pinAt('4').x);
  expect.soft(Number(anchor?.getAttribute('cy'))).toBeCloseTo(pinAt('4').y);
  expect.soft(layer?.querySelector('text')?.textContent).toBe('Must sond');
  for (const [id, a, b] of [
    ['con_wire', '1', '2'],
    ['con_air', '3', '4'],
  ] as const) {
    const check = svg.querySelector(`[data-measured-connection="${id}"] text`);
    expect.soft(check?.textContent).toBe('✓');
    expect.soft(Number(check?.getAttribute('x'))).toBeCloseTo((pinAt(a).x + pinAt(b).x) / 2);
    expect.soft(Number(check?.getAttribute('y'))).toBeCloseTo((pinAt(a).y + pinAt(b).y) / 2);
  }

  const before = engine.snapshot().doc;
  const originalPins = new Map(['1', '2', '3', '4'].map((pin) => [pin, pinAt(pin)]));
  const wire = (id: string) => svg.querySelector(`polyline[data-connection="${id}"]`)!;
  const stationary = wire('con_still').outerHTML;
  const dx = 13.09;
  const dy = 8.91;
  const drop = { x: firstAt.x + dx, y: firstAt.y + dy };
  const offset = (at: Vec2) => {
    const snapped = snapToSchematicGrid({ x: at.x + dx, y: at.y + dy });
    return { x: snapped.x - at.x, y: snapped.y - at.y };
  };
  const unchanged = { x: 0, y: 0 };

  function expectVisuals(firstOffset: Vec2, secondOffset: Vec2) {
    const pin = (id: string) => {
      const { x, y } = originalPins.get(id)!;
      return { x: x + firstOffset.x, y: y + firstOffset.y };
    };

    function point(element: Element | null, xName: string, yName: string, at: Vec2) {
      expect(element).not.toBeNull();
      expect(Number(element!.getAttribute(xName))).toBeCloseTo(at.x, 8);
      expect(Number(element!.getAttribute(yName))).toBeCloseTo(at.y, 8);
    }

    const marks = svg.querySelector('[data-layer="measurements.schematicMarks"]');
    point(marks?.querySelector('circle[data-measured-pin]') ?? null, 'cx', 'cy', pin('1'));
    const blackAt = pin('4');
    point(marks?.querySelector('circle[data-black-probe]') ?? null, 'cx', 'cy', blackAt);
    point(marks?.querySelector('text') ?? null, 'x', 'y', { x: blackAt.x + 9, y: blackAt.y - 5 });
    for (const [id, a, b] of [
      ['con_wire', '1', '2'],
      ['con_air', '3', '4'],
    ] as const) {
      const check = svg.querySelector(`[data-measured-connection="${id}"] text`);
      expect(check?.textContent).toBe('✓');
      const from = pin(a);
      const to = pin(b);
      point(check, 'x', 'y', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
    }

    const points = wire('con_group')
      .getAttribute('points')!
      .split(' ')
      .map((entry) => {
        const [x, y] = entry.split(',');
        return { x: Number(x), y: Number(y) };
      });
    const start = pin('2');
    expect(points[0]).toEqual({ x: expect.closeTo(start.x, 8), y: expect.closeTo(start.y, 8) });
    expect(points.at(-1)).toEqual({
      x: expect.closeTo(secondEnd.x + secondOffset.x, 8),
      y: expect.closeTo(secondEnd.y + secondOffset.y, 8),
    });
    for (const [i, { x, y }] of points.slice(1).entries()) {
      const prior = points[i]!;
      expect(Math.min(Math.abs(x - prior.x), Math.abs(y - prior.y))).toBeLessThan(1e-8);
    }
    expect(wire('con_still').outerHTML).toBe(stationary);
  }

  function beginGroupDrag() {
    clickAt({ x: 20, y: 25 });
    clickAt(firstAt);
    clickAt(secondAt, { shift: true });
    expect(useSessionStore.getState().selection.items).toEqual([
      { kind: 'component', id: 'cmp_u1' },
      { kind: 'component', id: 'cmp_u2' },
    ]);
    pointer('pointerdown', firstAt);
    pointer('pointermove', drop);
    expect(useSessionStore.getState().preview?.owner).toBe('select');
    expect(engine.snapshot().doc).toBe(before);
    expect(engineHost.drainJournal()).toEqual([]);
    expectVisuals(offset(firstAt), offset(secondAt));
  }

  beginGroupDrag();
  key('Escape');
  expectVisuals(unchanged, unchanged);
  pointer('pointerup', drop);
  expect(engine.snapshot().doc).toBe(before);
  expect(engineHost.drainJournal()).toEqual([]);

  beginGroupDrag();
  pointer('pointerup', drop);
  expectVisuals(offset(firstAt), offset(secondAt));
  expect(engine.snapshot().doc.rev).toBe(before.rev + 1);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['items.translate']);
  key('z', { ctrlKey: true });
  expectVisuals(unchanged, unchanged);
  expect(engine.snapshot().doc).toEqual({ ...before, rev: before.rev + 2 });
  expect(engineHost.drainJournal().map(({ kind }) => kind)).toEqual(['undo']);
  clickPin('1');
  expect(useSessionStore.getState().selection.items).toEqual([
    { kind: 'pin', id: '1', componentId: 'cmp_u1' },
  ]);
});

test('probe_and_beep_work_on_schematic', async () => {
  const doc = schematicMeasureDoc();
  delete doc.components[0]!.board;
  const { engine, engineHost, clickAt, clickPin, key, pinAt, getSvg } =
    await mountSchematicMeasure(doc);

  clickPin('3');
  openSelected();
  fireEvent.click(screen.getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('4');
  expect(useMeasureStore.getState().blackProbe).toEqual(pinRef('4'));

  const anchor = pinAt('4');
  const target = pinAt('3');
  key('b');
  clickPin('4');
  // Pick near the terminal so a HUD following the pointer would fail the placement check.
  clickAt({ x: target.x + 0.75, y: target.y });
  const connect = screen.getByRole('button', { name: /^Piiksub ja ühenda/u });
  const hud = connect.closest<HTMLElement>('[data-canvas-hud]')!;
  const anchorMark = screen.getByText('MUST · U1.4');
  const probe = anchorMark.closest('[data-probe-mark="black"]');
  const ring = probe?.querySelector('circle[stroke="#0d0f0e"]');
  expect(probe?.querySelector('circle[stroke="#f4f3ed"]')).toBeTruthy();
  function checkPlacement(zoom: number) {
    expect(Number.parseFloat(hud.style.left)).toBeCloseTo(target.x * zoom + 8);
    expect(Number.parseFloat(hud.style.top)).toBeCloseTo(target.y * zoom + 8);
    expect(Number(ring?.getAttribute('cx'))).toBeCloseTo(anchor.x);
    expect(Number(ring?.getAttribute('cy'))).toBeCloseTo(anchor.y);
    expect(Number(anchorMark.getAttribute('font-size')) * zoom).toBeCloseTo(12);
  }
  await waitFor(() => checkPlacement(1));
  act(() => useViewStore.getState().setSchematicView({ ...unitView, zoom: 2 }));
  await waitFor(() => checkPlacement(2));

  fireEvent.click(connect);
  expect(engine.snapshot().doc.measurements).toEqual([
    expect.objectContaining({
      mode: 'continuity',
      at: pinRef('3'),
      ref: pinRef('4'),
      beep: true,
      source: 'beep_mode',
    }),
  ]);
  expect(engine.snapshot().doc.connections).toEqual([
    expect.objectContaining({
      a: { pin: { c: 'cmp_u1', p: '4' } },
      b: { pin: { c: 'cmp_u1', p: '3' } },
    }),
  ]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['beep.record']);
  expect(
    getSvg().querySelector('[data-layer="connections.schematic"] [data-drawing="air"]'),
  ).not.toBeNull();
});

test('measurement_draft_survives_view_switch', async () => {
  const { engine, getSvg, openView, clickPin, key, pinAt } = await mountSchematicMeasure(
    schematicMeasureDoc(),
    { view: 'Plaat' },
  );
  const value = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Pinge' });
  const panel = () => screen.queryByRole('complementary', { name: 'Navigaator' });
  const expectProbes = (pinId: string) => {
    expect(useSessionStore.getState().selection.items).toEqual([
      { kind: 'pin', id: pinId, componentId: 'cmp_u1' },
    ]);
    expect(
      within(screen.getByRole('group', { name: 'Punane sond' })).getByText(`U1.${pinId}`),
    ).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Must sond' })).getByText('U1.4')).toBeTruthy();
  };
  const hidePanel = () => fireEvent.click(screen.getByRole('button', { name: 'Peida navigaator' }));

  clickPin('1');
  openSelected();
  fireEvent.click(screen.getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('4');
  fireEvent.change(value(), { target: { value: '3,26' } });
  expectProbes('1');

  openView('Skeem');
  expectProbes('1');
  expect(value().value).toBe('3,26');
  openView('Plaat');
  expectProbes('1');
  expect(value().value).toBe('3,26');

  hidePanel();
  openView('Skeem');
  clickPin('2');
  expect(panel()).toBeNull();
  expect(engine.snapshot().doc.measurements).toEqual([]);
  key('m');
  expectProbes('2');
  expect(document.activeElement).toBe(value());
  expect(value().value).toBe('');
  fireEvent.keyDown(value(), { key: 'Enter' });
  expect(engine.snapshot().doc.measurements).toEqual([]);

  hidePanel();
  const origin = pinAt('1');
  fireEvent.contextMenu(getSvg(), { button: 2, clientX: origin.x, clientY: origin.y });
  expect(panel()).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: /Mõõda/ }));
  expectProbes('1');
  expect(document.activeElement).toBe(value());
  expect(value().value).toBe('3,26');
  expect(engine.snapshot().doc.measurements).toEqual([]);
});
