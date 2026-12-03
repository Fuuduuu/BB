// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { BoardDoc, Measurement } from '@pcbk/domain';
import { expect, test } from 'vitest';
import { mountMeasurements, pinRef } from '../__tests__/workspace';
import { useMeasureStore } from './measure-store';

const ground = { c: 'cmp_tp1', p: '1', uid: 'pin_tp1_1' };

function reading(id: string, changes: Partial<Measurement> = {}): Measurement {
  return {
    id,
    at: pinRef('1'),
    atLabel: 'U1.1',
    ref: ground,
    refLabel: 'TP1.1',
    takenAt: '2026-12-03T08:00:00Z',
    source: 'manual',
    power: 'on',
    mode: 'voltage',
    value: 5,
    ...changes,
  };
}

function seed(doc: BoardDoc) {
  doc.components.push({
    id: ground.c,
    ref: 'TP1',
    kind: 'testpoint',
    value: '',
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    pins: [{ id: ground.p, uid: ground.uid, nc: false }],
  });
  for (const [pin, roleId] of [
    [pinRef('1'), 'rol_5v'],
    [ground, 'rol_gnd'],
  ] as const) {
    doc.netLabels.push({
      id: 'lbl_' + pin.uid,
      source: 'user',
      anchor: { pin: { c: pin.c, p: pin.p } },
      roleId,
    });
  }
  doc.measurements.push(
    reading('msr_low', { value: 4 }),
    reading('msr_high', { value: 6 }),
    reading('msr_ok'),
    reading('msr_none', { mode: 'resistance', value: 1200, ref: pinRef('2'), refLabel: 'U1.2' }),
  );
}

function openList() {
  fireEvent.click(screen.getByRole('tab', { name: 'Mõõtmised' }));
  return within(screen.getByRole('tabpanel', { name: 'Mõõtmised' }));
}

test('measurement_filters_by_mode_verdict_and_component', () => {
  mountMeasurements({ seed });
  const list = openList();
  const choose = (label: string, option: string) => {
    const select = list.getByRole('combobox', { name: label });
    const value = within(select).getByRole<HTMLOptionElement>('option', { name: option }).value;
    fireEvent.change(select, { target: { value } });
  };
  const count = (shown: number) => {
    expect(list.queryAllByRole('listitem')).toHaveLength(shown);
    expect(list.getByText(`${shown} / 4 mõõtmist`)).toBeTruthy();
  };
  choose('Režiim', 'Takistus');
  count(1);
  expect(list.getByText('1,2 kΩ')).toBeTruthy();
  choose('Režiim', 'Kõik');
  choose('Hinnang', 'OK');
  count(1);
  expect(list.getByText('5 V')).toBeTruthy();
  choose('Hinnang', 'Hinnanguta');
  count(1);
  expect(list.getByText('1,2 kΩ')).toBeTruthy();
  choose('Hinnang', 'Kõik');
  choose('Komponent', 'TP1');
  count(3); // TP1 appears only as the black probe.
  choose('Hinnang', 'Kahtlased');
  choose('Režiim', 'Pinge');
  count(2);
  expect(list.getByText('4 V')).toBeTruthy();
  expect(list.getByText('6 V')).toBeTruthy();
  choose('Režiim', 'Diood');
  count(0);
  expect(list.getByText('Filtrile vastavaid mõõtmisi pole.')).toBeTruthy();
  act(() => useMeasureStore.getState().reset());
  expect(list.getAllByRole('listitem')).toHaveLength(4);
  expect(list.queryByText(/\/ 4 mõõtmist/)).toBeNull();
});

test('measurement_list_suspects_view_summary_and_colour', () => {
  const { engine } = mountMeasurements({ seed });
  const list = openList();
  expect(screen.getByText('4 mõõtmist · 2 kahtlast')).toBeTruthy();
  const style = document.createElement('style');
  style.textContent = readFileSync(
    'packages/features/measurements/ui/measurement-list.css',
    'utf8',
  );
  document.head.appendChild(style);
  try {
    const badge = (value: string, verdict: string, label: string, colour: string) => {
      const row = list.getByText(value).closest('li')!;
      const element = within(row).getByText(label);
      expect(element.getAttribute('data-verdict')).toBe(verdict);
      const rules = Array.from(style.sheet!.cssRules) as CSSStyleRule[];
      expect(
        rules.some((rule) => element.matches(rule.selectorText) && rule.style.color === colour),
      ).toBe(true);
    };
    badge('5 V', 'ok', 'OK', 'var(--ok)');
    act(() => {
      expect(
        engine.execute('measurements.add', {
          id: 'msr_short',
          at: pinRef('1'),
          ref: ground,
          takenAt: '2026-12-03T08:01:00Z',
          mode: 'resistance',
          value: 0.6,
          power: 'off',
        }).ok,
      ).toBe(true);
    });
    expect(screen.getByText('5 mõõtmist · 3 kahtlast')).toBeTruthy();
    const select = list.getByRole('combobox', { name: 'Hinnang' });
    const suspects = within(select).getByRole<HTMLOptionElement>('option', { name: 'Kahtlased' });
    fireEvent.change(select, { target: { value: suspects.value } });
    expect(list.getAllByRole('listitem')).toHaveLength(3);
    badge('4 V', 'low', 'Madal', 'var(--danger)');
    badge('6 V', 'high', 'Kõrge', 'var(--danger)');
    badge('0,6 Ω', 'short', 'Lühise kahtlus', 'var(--warn)');
  } finally {
    style.remove();
  }
});
