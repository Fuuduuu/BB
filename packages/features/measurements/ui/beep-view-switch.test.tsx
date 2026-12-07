// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountSchematicMeasure, schematicMeasureDoc } from '../__tests__/schematic-workspace';
import { pinRef, seedRemovablePins } from '../__tests__/workspace';

const beepTool = 'measurements.beep';
const connect = /^Piiksub ja ühenda/u;
const confirm = /^Ühenda ikkagi/u;

function guardedDoc() {
  const doc = schematicMeasureDoc();
  seedRemovablePins(doc);
  doc.netLabels.push(
    { id: 'lbl_gnd', anchor: { pin: { c: 'cmp_u1', p: '1' } }, roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_5v', anchor: { pin: { c: 'cmp_u1', p: '4' } }, roleId: 'rol_5v', source: 'user' },
  );
  return doc;
}

test('beep_view_switch_clears_target_and_guard_while_preserving_valid_anchor', async () => {
  const { engine, engineHost, getSvg, openView, clickPin, key, pinAt, pointer, openProject } =
    await mountSchematicMeasure(guardedDoc(), { view: 'Plaat' });

  function expectAnchor(pin: string) {
    const label = screen.getByText(`MUST · U1.${pin}`);
    const probe = label.closest('[data-probe-mark="black"]');
    const ring = probe?.querySelector('circle[stroke="#0d0f0e"]');
    expect(probe?.querySelector('circle[stroke="#f4f3ed"]')).toBeTruthy();
    expect(ring?.closest('svg')).toBe(getSvg());
    expect(Number(ring?.getAttribute('cx'))).toBeCloseTo(pinAt(pin).x);
    expect(Number(ring?.getAttribute('cy'))).toBeCloseTo(pinAt(pin).y);
    expect(useSessionStore.getState().toolId).toBe(beepTool);
  }
  function expectClosed() {
    expect(screen.queryByRole('button', { name: connect })).toBeNull();
    expect(screen.queryByRole('button', { name: confirm })).toBeNull();
    expect(getSvg().querySelector('[data-beep-probes] [data-probe-mark="red"]')).toBeNull();
  }

  key('b');
  clickPin('1');
  expectAnchor('1');
  clickPin('2');
  expect(screen.getByRole('button', { name: connect })).toBeTruthy();
  pointer('pointerdown', pinAt('3'));
  const beforeSwitch = engine.snapshot();
  openView('Skeem');
  pointer('pointerup', pinAt('3'));
  expectAnchor('1');
  expectClosed();
  key('Enter');
  expect(engine.snapshot()).toBe(beforeSwitch);
  expect(engineHost.drainJournal()).toEqual([]);

  clickPin('4');
  fireEvent.click(screen.getByRole('button', { name: connect }));
  expect(screen.getByRole('button', { name: confirm })).toBeTruthy();
  expect(engine.snapshot().doc.measurements).toEqual([
    expect.objectContaining({ at: pinRef('4'), ref: pinRef('1'), beep: true }),
  ]);
  expect(engine.snapshot().doc.connections).toEqual([]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['beep.record']);

  const afterGuard = engine.snapshot();
  openView('Plaat');
  expectAnchor('1');
  expectClosed();
  key('Enter');
  expect(engine.snapshot()).toBe(afterGuard);
  expect(engineHost.drainJournal()).toEqual([]);

  clickPin('2');
  expect(screen.getByRole('button', { name: connect })).toBeTruthy();
  key('Escape');
  expectClosed();
  expectAnchor('1');
  key('Escape');
  expect(screen.queryByText('MUST · U1.1')).toBeNull();
  expect(useSessionStore.getState().toolId).toBe('select');

  key('b');
  clickPin('1');
  clickPin('4');
  fireEvent.click(screen.getByRole('button', { name: connect }));
  expect(screen.getByRole('button', { name: confirm })).toBeTruthy();
  const beforeEscape = engine.snapshot();
  key('Escape');
  expectClosed();
  expectAnchor('1');
  expect(engine.snapshot()).toBe(beforeEscape);
  key('Escape');
  expect(screen.queryByText('MUST · U1.1')).toBeNull();
  expect(useSessionStore.getState().toolId).toBe('select');

  key('b');
  clickPin('1');
  key('t');
  expect(useSessionStore.getState().toolId).toBe('connections.trace');
  key('b');
  expect(screen.queryByText('MUST · U1.1')).toBeNull();
  clickPin('3');
  expectAnchor('3');

  const next = guardedDoc();
  next.name = 'Teine sünteetiline projekt';
  openView('Skeem');
  expectAnchor('3');
  await openProject(next);
  expect(engine.snapshot().doc.name).toBe(next.name);
  key('b');
  expect(screen.queryByText('MUST · U1.3')).toBeNull();
  clickPin('1');
  expectAnchor('1');
  openView('Skeem');
  act(() => {
    expect(engine.execute('components.removePin', { id: 'cmp_u1', pinId: '1' }).ok).toBe(true);
  });
  expect(screen.queryByText('MUST · U1.1')).toBeNull();
  openView('Plaat');
  expect(screen.queryByText('MUST · U1.1')).toBeNull();
  clickPin('2');
  expectAnchor('2');
  expectClosed();
  expect(engine.snapshot().doc.measurements).toEqual([]);
  expect(engine.snapshot().doc.connections).toEqual([]);
});
