// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { Measurement } from '@pcbk/domain';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountMeasurements, openBoardList, openSelected, pinRef } from '../__tests__/workspace';
import { useBeepStore } from './beep-store';

const timestamp = '2026-11-21T10:00:00.000Z';

function pinEnd(p: string) {
  return { pin: { c: pinRef(p).c, p } };
}

function selectConnection(id: string) {
  act(() => useSessionStore.getState().setSelection({ items: [{ id, kind: 'connection' }] }));
}

function continuity(id: string, first: string, second: string): Measurement {
  return {
    id,
    mode: 'continuity',
    at: pinRef(first),
    ref: pinRef(second),
    atLabel: `U1.${first}`,
    refLabel: `U1.${second}`,
    beep: true,
    power: 'unknown',
    takenAt: timestamp,
    source: 'manual',
  };
}

test('measure_again_button_opens_beep_with_both_probes', () => {
  const { engine, host, svg } = mountMeasurements({
    seed(doc) {
      doc.connections.push({ id: 'con_probe', a: pinEnd('4'), b: pinEnd('3'), basis: 'visual' });
    },
  });
  openSelected();
  selectConnection('con_probe');
  const start = screen.getByRole('button', { name: 'Mõõda piiksuga' });
  start.focus();
  fireEvent.click(start);

  expect(useSessionStore.getState().toolId).toBe('measurements.beep');
  expect(screen.getByText('MUST · U1.4').closest('svg')).toBe(svg);
  const action = screen.getByRole('button', { name: 'Piiksub ja ühenda' });
  expect(action.closest('[data-canvas-hud]')).toBeTruthy();
  expect(action.textContent).toContain('Enter');

  if (fireEvent.keyDown(action, { key: 'Enter' })) fireEvent.click(action);
  const { doc, derived } = engine.snapshot();
  expect(doc.measurements).toMatchObject([
    { at: pinRef('3'), ref: pinRef('4'), beep: true, source: 'beep_mode' },
  ]);
  expect(doc.connections).toHaveLength(1);
  expect(derived.connectionLevels).toEqual({ con_probe: { level: 'measured' } });
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['beep.record']);
  expect(screen.queryByRole('button', { name: 'Mõõda piiksuga' })).toBeNull();
});

test('measure_again_label_after_stale_or_lost_contact', () => {
  mountMeasurements({
    seed(doc) {
      doc.components.push({
        id: 'cmp_unplaced',
        ref: 'U2',
        kind: 'connector',
        marking: '',
        value: '',
        identified: false,
        dnp: false,
        note: '',
        pins: [{ id: '1', uid: 'pin_unplaced', nc: false }],
      });
      doc.junctions.push({ id: 'jun_test' });
      doc.repairs.push({
        id: 'rep_stale',
        action: 'reflowed',
        text: '',
        at: timestamp,
        affects: { component: 'cmp_u1' },
      });
      doc.connections.push(
        { id: 'con_stale', a: pinEnd('1'), b: pinEnd('2'), basis: 'visual' },
        { id: 'con_historical', a: pinEnd('1'), b: pinEnd('3'), basis: 'visual' },
        { id: 'con_measured', a: pinEnd('1'), b: pinEnd('4'), basis: 'visual' },
        { id: 'con_junction', a: pinEnd('1'), b: { junction: 'jun_test' }, basis: 'assumed' },
        {
          id: 'con_unplaced',
          a: pinEnd('1'),
          b: { pin: { c: 'cmp_unplaced', p: '1' } },
          basis: 'assumed',
        },
      );
      doc.measurements.push(
        { ...continuity('msr_stale', '1', '2'), staleByRepairId: 'rep_stale' },
        { ...continuity('msr_historical', '3', '1'), at: { ...pinRef('3'), uid: 'pin_replaced' } },
        continuity('msr_current', '1', '4'),
      );
    },
  });
  openSelected();

  for (const id of ['con_stale', 'con_historical']) {
    selectConnection(id);
    expect(screen.getByRole('button', { name: 'Mõõda uuesti' })).toBeTruthy();
  }
  for (const id of ['con_junction', 'con_measured', 'con_unplaced']) {
    selectConnection(id);
    expect(screen.queryByRole('button', { name: /^Mõõda (?:uuesti|piiksuga)$/u })).toBeNull();
  }
});

test('measure_again_focuses_beep_buttons', () => {
  const { engine } = mountMeasurements({
    seed(doc) {
      doc.connections.push({ id: 'con_probe', a: pinEnd('4'), b: pinEnd('3'), basis: 'visual' });
    },
  });
  openSelected();
  selectConnection('con_probe');
  const start = screen.getByRole('button', { name: 'Mõõda piiksuga' });
  expect(document.querySelector('#pcbk-navigator')).not.toBeNull();
  start.focus();
  fireEvent.click(start);

  const action = screen.getByRole('button', { name: 'Piiksub ja ühenda' });
  expect.soft(document.activeElement).toBe(action);
  fireEvent.keyDown(document.activeElement!, { key: 'n' });
  const { doc } = engine.snapshot();
  expect.soft(doc.measurements).toHaveLength(1);
  expect.soft(doc.measurements[0]).toMatchObject({
    at: pinRef('3'),
    ref: pinRef('4'),
    beep: false,
  });
  expect.soft(doc.connections).toHaveLength(1);
  expect(document.querySelector('#pcbk-navigator')).not.toBeNull();
});

function mountStaleVoltage() {
  return mountMeasurements({
    seed(doc) {
      doc.repairs.push({
        id: 'rep_stale',
        action: 'reflowed',
        text: '',
        at: timestamp,
        affects: { wholeBoard: true },
      });
      doc.measurements.push({
        id: 'msr_stale',
        mode: 'voltage',
        at: pinRef('1'),
        ref: pinRef('4'),
        atLabel: 'U1.1',
        refLabel: 'U1.4',
        value: 5,
        power: 'on',
        takenAt: timestamp,
        source: 'manual',
        staleByRepairId: 'rep_stale',
      });
      doc.connections.push({ id: 'con_probe', a: pinEnd('2'), b: pinEnd('3'), basis: 'visual' });
    },
  });
}

function openStaleVoltage() {
  openBoardList('Mõõtmised');
  const list = within(screen.getByRole('tabpanel', { name: 'Mõõtmised' }));
  fireEvent.click(list.getByRole('button', { name: 'Mõõda uuesti' }));
  return within(screen.getByRole('region', { name: 'Mõõda' }));
}

function chooseResistance(block: ReturnType<typeof within>) {
  const mode = block.getByRole('option', { name: 'Takistus' }).closest('select')!;
  fireEvent.change(mode, { target: { value: 'resistance' } });
  return block.getByRole('textbox', { name: 'Takistus' });
}

test('measure_again_does_not_save_other_mode_draft', () => {
  const { engine } = mountStaleVoltage();
  const history = engine.snapshot().doc.measurements;
  const resistance = chooseResistance(openStaleVoltage());
  fireEvent.change(resistance, { target: { value: '0,47' } });

  const block = openStaleVoltage();
  const voltage = block.getByRole('textbox', { name: 'Pinge' });
  expect.soft(voltage).toHaveProperty('value', '');
  fireEvent.keyDown(voltage, { key: 'Enter' });
  expect.soft(engine.snapshot().doc.measurements).toEqual(history);
  expect(chooseResistance(block)).toHaveProperty('value', '0,47');
});

test('measure_again_probe_marks_match_saved_pair', () => {
  const { engine, svg } = mountStaleVoltage();
  openSelected();
  selectConnection('con_probe');
  fireEvent.click(screen.getByRole('button', { name: 'Mõõda piiksuga' }));
  expect(screen.getByText('MUST · U1.2').closest('svg')).toBe(svg);
  expect(screen.getByText('PUNANE · U1.3').closest('svg')).toBe(svg);

  const block = openStaleVoltage();
  expect.soft(useSessionStore.getState().toolId).toBe('select');
  expect.soft(useBeepStore.getState()).toMatchObject({ anchor: null, target: null });
  expect.soft(screen.queryByText('MUST · U1.2')).toBeNull();
  expect.soft(screen.queryByText('PUNANE · U1.3')).toBeNull();
  expect.soft(screen.queryByText('MUST · U1.4')?.closest('svg')).toBe(svg);
  expect.soft(screen.queryByText('PUNANE · U1.1')?.closest('svg')).toBe(svg);

  const voltage = block.getByRole('textbox', { name: 'Pinge' });
  fireEvent.change(voltage, { target: { value: '4,75' } });
  fireEvent.keyDown(voltage, { key: 'Enter' });
  expect(engine.snapshot().doc.measurements).toMatchObject([
    { id: 'msr_stale' },
    { at: pinRef('1'), ref: pinRef('4'), mode: 'voltage', value: 4.75 },
  ]);
});
