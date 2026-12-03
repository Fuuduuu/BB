// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { mountMeasurements } from '../__tests__/workspace';

test('tolerance_setting_parses_comma_and_rejects_invalid', () => {
  const { engine } = mountMeasurements();
  fireEvent.click(screen.getByRole('tab', { name: 'Mõõtmised' }));
  const panel = within(screen.getByRole('tabpanel', { name: 'Mõõtmised' }));
  const edit = () => fireEvent.click(panel.getByRole('button', { name: 'Muuda' }));
  const field = (name: string) => panel.getByRole('textbox', { name });
  const enter = (name: string, value: string) =>
    fireEvent.change(field(name), { target: { value } });
  const save = () => fireEvent.click(panel.getByRole('button', { name: 'Salvesta' }));
  const settings = () => engine.snapshot().doc.measureSettings;
  expect(panel.getByText('Tolerants: 10 % · vähemalt 0,1 V')).toBeTruthy();

  edit();
  enter('Protsent', '5,5 %');
  enter('Vähemalt', '100 mV');
  save();
  expect(settings()).toEqual({ voltageTolerancePct: 5.5, voltageToleranceMinV: 0.1 });
  expect(panel.getByText('Tolerants: 5,5 % · vähemalt 0,1 V')).toBeTruthy();

  edit();
  enter('Protsent', 'abc');
  enter('Vähemalt', '150');
  save();
  expect(panel.getByText('Sisesta protsent 0–100, nt 10.')).toBeTruthy();
  expect(panel.getByText('Sisesta pinge 0–10 V, nt 0,1.')).toBeTruthy();
  enter('Protsent', '150');
  enter('Vähemalt', 'abc');
  save();
  expect(panel.getByText('Sisesta protsent 0–100, nt 10.')).toBeTruthy();
  expect(panel.getByText('Sisesta pinge 0–10 V, nt 0,1.')).toBeTruthy();
  enter('Protsent', '0');
  fireEvent.keyDown(field('Protsent'), { key: 'Escape' });
  expect(panel.queryByRole('textbox', { name: 'Protsent' })).toBeNull();
  expect(settings()).toEqual({ voltageTolerancePct: 5.5, voltageToleranceMinV: 0.1 });
  edit();
  enter('Vähemalt', '2');
  fireEvent.click(panel.getByRole('button', { name: 'Loobu' }));
  expect(settings().voltageToleranceMinV).toBe(0.1);
});
