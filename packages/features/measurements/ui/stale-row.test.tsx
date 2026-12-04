// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountMeasurements, pinRef } from '../__tests__/workspace';
import { pairKey, useMeasureStore } from './measure-store';

test('stale_measurement_row_offers_measure_again', () => {
  const { engine } = mountMeasurements({
    seed(doc) {
      const takenAt = '2026-11-10T10:00:00Z';
      doc.repairs.push({
        id: 'rep_test',
        action: 'replaced',
        at: takenAt,
        text: '',
        affects: { wholeBoard: true },
      });
      const before = {
        staleByRepairId: 'rep_test',
        power: 'off',
        takenAt,
        source: 'manual',
      } as const;
      doc.measurements.push(
        {
          ...before,
          id: 'msr_res',
          at: pinRef('2'),
          atLabel: 'U1.2',
          ref: pinRef('4'),
          refLabel: 'U1.4',
          mode: 'resistance',
          value: 100,
        },
        { ...before, id: 'msr_volt', at: pinRef('1'), atLabel: 'U1.1', mode: 'voltage', value: 3 },
      );
    },
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Mõõtmised' }));
  const list = within(screen.getByRole('tabpanel', { name: 'Mõõtmised' }));
  const block = () => within(screen.getByRole('region', { name: 'Mõõda' }));
  for (const [pin, field, black] of [
    ['2', 'Takistus', 'U1.4'],
    ['1', 'Pinge', 'määramata'],
  ] as const) {
    const row = list.getByText('U1.' + pin).closest('li')!;
    expect(row.querySelector('[data-stale]')?.textContent).toBe('Enne remonti');
    fireEvent.click(within(row).getByRole('button', { name: 'Mõõda uuesti' }));
    expect(useSessionStore.getState().selection.items).toEqual([
      { kind: 'pin', componentId: 'cmp_u1', id: pin },
    ]);
    expect(block().getByText(black)).toBeTruthy();
    expect(document.activeElement).toBe(block().getByRole('textbox', { name: field }));
  }
  expect(engine.snapshot().rev).toBe(0);
});

test('measure_again_restores_recorded_power', () => {
  const at = pinRef('1');
  const ref = pinRef('4');
  const powers = ['on', 'off', 'unknown'] as const;
  const { engine } = mountMeasurements({
    seed(doc) {
      const takenAt = '2026-11-10T10:00:00Z';
      doc.repairs.push({
        id: 'rep_test',
        action: 'replaced',
        at: takenAt,
        text: '',
        affects: { wholeBoard: true },
      });
      for (const power of powers) {
        doc.measurements.push({
          id: 'msr_' + power,
          at,
          atLabel: 'U1.1',
          mode: 'voltage',
          value: 3,
          power,
          ...(power === 'unknown' ? {} : { ref, refLabel: 'U1.4' }),
          takenAt,
          source: 'manual',
          staleByRepairId: 'rep_test',
        });
      }
    },
  });
  const history = engine.snapshot().doc.measurements;
  const otherPair = pairKey(at, pinRef('2'));
  const otherDraft = { text: '1,8', power: 'on' } as const;
  act(() => {
    const store = useMeasureStore.getState();
    store.setLastSaved('msr_off', 'off');
    store.setDraft(pairKey(at, ref), { text: '3,26', power: 'off' });
    store.setDraft(otherPair, otherDraft);
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Mõõtmised' }));
  const list = within(screen.getByRole('tabpanel', { name: 'Mõõtmised' }));
  const openRow = (powerLabel: string) => {
    const row = list.getByText(powerLabel).closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Mõõda uuesti' }));
    return within(screen.getByRole('region', { name: 'Mõõda' }));
  };
  for (const [label, expectedText] of [
    ['Sees', '3,26'],
    ['Väljas', '3,26'],
    ['Teadmata', ''],
  ] as const) {
    const block = openRow(label);
    expect(block.getByRole('option', { name: label, selected: true })).toBeTruthy();
    expect(block.getByRole('textbox', { name: 'Pinge' })).toHaveProperty('value', expectedText);
    expect(useMeasureStore.getState()).toMatchObject({
      drafts: { [otherPair]: otherDraft },
      lastPower: 'off',
      lastSavedId: 'msr_off',
    });
  }
  const block = openRow('Sees');
  expect(engine.snapshot().rev).toBe(0);
  fireEvent.click(block.getByRole('button', { name: 'Salvesta' }));
  expect(engine.snapshot().doc.measurements).toEqual([
    ...history,
    expect.objectContaining({ at, ref, value: 3.26, power: 'on' }),
  ]);
});
