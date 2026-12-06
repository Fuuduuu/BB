// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { mountMeasurements, openSelected, pinRef } from '../__tests__/workspace';

function block() {
  return within(screen.getByRole('region', { name: 'Mõõda' }));
}

function selectMode(key: string) {
  fireEvent.keyDown(block().getByRole('combobox', { name: 'Režiim' }), { key, altKey: true });
}

function enterValue(label: string, value: string) {
  const field = block().getByRole('textbox', { name: label });
  fireEvent.change(field, { target: { value } });
  fireEvent.keyDown(field, { key: 'Enter' });
}

test('measure_block_saves_resistance_and_diode_with_overload', () => {
  const { clickPin, engine } = mountMeasurements();
  openSelected();
  clickPin('4');
  fireEvent.click(block().getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('3');

  selectMode('2');
  expect(document.activeElement).toBe(block().getByRole('textbox', { name: 'Takistus' }));
  enterValue('Takistus', '4k7');
  selectMode('3');
  expect(document.activeElement).toBe(block().getByRole('textbox', { name: 'Diood' }));
  enterValue('Diood', 'OL');

  const readings = engine.snapshot().doc.measurements;
  expect(readings).toMatchObject([
    { mode: 'resistance', value: 4700, at: pinRef('4'), ref: pinRef('3') },
    { mode: 'diode', overload: true, at: pinRef('4'), ref: pinRef('3') },
  ]);
  expect(readings[0]).not.toHaveProperty('overload');
  expect(readings[1]).not.toHaveProperty('value');
});

test('measure_block_resistance_and_diode_errors', () => {
  const { clickPin, engine } = mountMeasurements();
  openSelected();
  clickPin('4');
  for (const [key, label] of [
    ['2', 'Takistus'],
    ['3', 'Diood'],
  ] as const) {
    selectMode(key);
    expect(block().getByRole<HTMLButtonElement>('button', { name: 'Salvesta' }).disabled).toBe(
      true,
    );
    enterValue(label, 'OL');
    expect(engine.snapshot().doc.measurements).toHaveLength(0);
  }

  fireEvent.click(block().getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('3');
  for (const [key, label, empty, invalid] of [
    [
      '2',
      'Takistus',
      'Sisesta takistus, nt 4k7.',
      'Ei saa aru. Sisesta takistus oomides, nt 4k7 või OL.',
    ],
    [
      '3',
      'Diood',
      'Sisesta dioodi pinge, nt 0,62.',
      'Ei saa aru. Sisesta dioodi pinge voltides, nt 0,62 või OL.',
    ],
  ] as const) {
    selectMode(key);
    enterValue(label, '');
    expect(block().getByText(empty)).toBeTruthy();
    enterValue(label, 'abc');
    expect(block().getByText(invalid)).toBeTruthy();
    expect(engine.snapshot().doc.measurements).toHaveLength(0);
  }
});
