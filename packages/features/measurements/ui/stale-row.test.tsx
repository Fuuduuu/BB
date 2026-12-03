// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountMeasurements, pinRef } from '../__tests__/workspace';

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
