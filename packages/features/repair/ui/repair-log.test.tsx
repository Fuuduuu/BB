// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/react';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountMeasurements, pinRef } from '../../measurements/__tests__/workspace';

test('repair_log_orders_and_selects', () => {
  const { engine, host } = mountMeasurements({
    seed(doc) {
      doc.junctions.push({ id: 'jun_trace', board: { at: { x: 30, y: 30 }, layer: 'top' } });
      doc.connections.push({
        id: 'con_trace',
        a: { pin: { c: 'cmp_u1', p: '2' } },
        b: { junction: 'jun_trace' },
        basis: 'visual',
      });
      doc.repairs.push(
        {
          id: 'rep_c',
          action: 'replaced',
          text: 'Esimene',
          at: '2026-12-01T10:00:00.0001Z',
          affects: { component: 'cmp_u1' },
        },
        {
          id: 'rep_j',
          action: 'trace_fixed',
          text: 'Haru',
          at: '2026-12-01T10:00:00.00031Z',
          affects: { nets: [{ junction: 'jun_trace' }] },
        },
        {
          id: 'rep_p',
          action: 'trace_fixed',
          text: 'Rada',
          at: '2026-12-01T10:00:00.0002Z',
          affects: { nets: [{ pin: { c: 'cmp_u1', p: '2' } }, { junction: 'jun_trace' }] },
        },
        {
          id: 'rep_board',
          action: 'cleaned',
          text: 'Puhastus',
          at: '2026-12-01T09:00:00Z',
          affects: { wholeBoard: true },
        },
        {
          id: 'rep_no',
          action: 'other',
          text: 'Vaatlus',
          at: '2026-12-01T09:00:00.000Z',
          affects: { nothing: true },
        },
      );
      doc.areas.push(
        { id: 'are_1', text: 'põlenud', shape: 'ellipse', x: 10, y: 10, w: 18, h: 13 },
        { id: 'are_2', text: 'kriim', shape: 'rect', x: 40, y: 15, w: 15, h: 26 },
      );
      doc.measurements.push({
        id: 'msr_1',
        mode: 'voltage',
        at: pinRef('2'),
        atLabel: 'U1.2',
        power: 'on',
        value: 3,
        source: 'manual',
        takenAt: '2026-11-30T10:00:00.00031Z',
        staleByRepairId: 'rep_p',
      });
    },
  });
  fireEvent.click(screen.getByRole('tab', { name: 'Logi' }));
  const log = within(screen.getByRole('tabpanel', { name: 'Logi' }));
  expect(screen.getByText('5 remonti · 2 ala')).toBeTruthy();
  const repairs = within(log.getByRole('region', { name: 'Remondid' })).getAllByRole('listitem');
  expect(repairs.map((row) => row.querySelector('time')?.dateTime)).toEqual([
    '2026-12-01T10:00:00.00031Z',
    '2026-12-01T10:00:00.0002Z',
    '2026-12-01T10:00:00.0001Z',
    '2026-12-01T09:00:00Z',
    '2026-12-01T09:00:00.000Z',
  ]);
  const areas = within(log.getByRole('region', { name: 'Kahjustatud alad' })).getAllByRole(
    'listitem',
  );
  expect(areas.map((row) => row.textContent)).toEqual(['põlenudEllips', 'kriimRistkülik']);

  const selection = () => useSessionStore.getState().selection.items;
  fireEvent.click(within(repairs[0]!).getByRole('button', { name: /Haru/ }));
  expect(selection()).toEqual([{ kind: 'junction', id: 'jun_trace' }]);
  fireEvent.click(within(repairs[1]!).getByRole('button', { name: /Raja võrk: U1\.2/ }));
  expect(selection()).toEqual([{ kind: 'pin', componentId: 'cmp_u1', id: '2' }]);
  fireEvent.click(within(repairs[2]!).getByRole('button', { name: /U1 ja selle võrgud/ }));
  expect(selection()).toEqual([{ kind: 'component', id: 'cmp_u1' }]);
  fireEvent.click(within(areas[0]!).getByRole('button', { name: /põlenud/ }));
  expect(selection()).toEqual([{ kind: 'area', id: 'are_1' }]);
  fireEvent.click(within(repairs[3]!).getByText('Kogu plaat'));
  fireEvent.click(within(repairs[4]!).getByText('Mõju pole'));
  expect(selection()).toEqual([{ kind: 'area', id: 'are_1' }]);
  fireEvent.click(within(repairs[1]!).getByRole('button', { name: 'Eemalda' }));
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['repair.remove']);
  expect(log.queryByText('Rada')).toBeNull();
  expect(engine.snapshot().doc.measurements[0]?.staleByRepairId).toBe('rep_board');
  expect(screen.getByText('4 remonti · 2 ala')).toBeTruthy();
});
