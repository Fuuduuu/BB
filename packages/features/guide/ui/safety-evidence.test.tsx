// @vitest-environment jsdom
import type { Snapshot } from '@pcbk/contracts';
import { pinKey } from '@pcbk/domain/rules';
import type { SafetyTarget } from '@pcbk/domain/rules';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SafetyEvidence } from './SafetyEvidence';

const rail = { c: 'u1', p: '1', uid: 'uid-rail' } as const;
const second = { c: 'u2', p: '1', uid: 'uid-second' } as const;
const ground = { c: 'j1', p: '2', uid: 'uid-ground' } as const;
const targets = [
  { kind: 'rail', netKey: 'supply-12', at: rail, ref: ground },
  { kind: 'rail', netKey: 'supply-3', at: second, ref: ground },
] as const;

function fixture(historical = false, skipped = false): Snapshot {
  const net = (key: string, name: string, pin: typeof rail | typeof second | typeof ground) => ({
    key,
    name,
    members: [pinKey(pin)],
    nameSource: 'user',
    roleId: key,
    roleConflict: false,
    conflictingRoles: [],
    beepContradiction: false,
  });
  const doc = {
    components: [
      { id: rail.c, ref: 'U1', pins: [{ id: rail.p, uid: rail.uid }] },
      { id: second.c, ref: 'U2', pins: [{ id: second.p, uid: second.uid }] },
      { id: ground.c, ref: 'J1', pins: [{ id: ground.p, uid: ground.uid }] },
    ],
    guide: { skipped: skipped ? ['guide.safety'] : [] },
    roles: [
      { id: 'supply-12', kind: 'power', label: '12 V', color: '#bc2222' },
      { id: 'supply-3', kind: 'power', label: '3,3 V', color: '#bc4422' },
      { id: 'ground', kind: 'ground', label: 'GND', color: '#000000' },
    ],
    measurements: [
      {
        id: 'm1',
        at: rail,
        ref: ground,
        atLabel: 'U1.1',
        refLabel: 'J1.2',
        mode: 'resistance',
        value: historical ? 0.6 : 4700,
        power: historical ? 'unknown' : 'off',
        source: 'manual',
        takenAt: '2026-12-07T10:00:00.0012Z',
        ...(historical ? { staleByRepairId: 'repair-1' } : {}),
      },
      ...(!historical
        ? [
            {
              id: 'm2',
              at: second,
              ref: ground,
              atLabel: 'U2.1',
              refLabel: 'J1.2',
              mode: 'diode',
              overload: true,
              power: 'off',
              source: 'manual',
              takenAt: '2026-12-07T10:00:01.001Z',
            },
          ]
        : []),
    ],
  };
  return {
    sessionId: 'session-safety',
    rev: 1,
    doc,
    derived: {
      nets: {
        list: [
          net('supply-12', '12 V', rail),
          net('supply-3', '3,3 V', second),
          net('ground', 'GND', ground),
        ],
        netOf: {
          [pinKey(rail)]: 'supply-12',
          [pinKey(second)]: 'supply-3',
          [pinKey(ground)]: 'ground',
        },
        shortedComponents: [],
      },
      measurementVerdicts: { m1: { verdict: historical ? 'short' : 'none' } },
    },
  } as unknown as Snapshot;
}

function panel(
  snapshot: Snapshot,
  openMeasurement = vi.fn(() => true),
  formatReading = vi.fn(() => '4,7 kΩ'),
  selectedTargets: readonly SafetyTarget[] = targets,
) {
  return (
    <SafetyEvidence
      snapshot={snapshot}
      targets={selectedTargets}
      onTargetsChange={vi.fn()}
      openMeasurement={openMeasurement}
      formatReading={formatReading}
      expanded
      onToggle={vi.fn()}
      focusRequest={0}
      hintStep={0}
      onHint={vi.fn()}
      reflected={false}
      onReflect={vi.fn()}
    />
  );
}

afterEach(cleanup);

test('safety_panel_shows_measurements_and_missing_evidence_together', () => {
  const snapshot = fixture(true);
  const openMeasurement = vi.fn(() => true);
  const formatReading = vi.fn(() => '0,6 Ω');
  const view = render(panel(snapshot, openMeasurement, formatReading));

  expect(
    screen.getByText('Tabelis 2 toiterööbast. Kaardistamata rööpaid rakendus ei näe.'),
  ).toBeTruthy();
  const table = screen.getByRole('table');
  const [measured, missing] = within(table).getAllByRole('row');
  expect(within(measured!).getByText('PUNANE U1.1 → MUST J1.2')).toBeTruthy();
  expect(within(measured!).getByText('0,6 Ω')).toBeTruthy();
  expect(formatReading).toHaveBeenCalledWith({ value: 0.6 }, 'resistance');
  expect(within(measured!).getByText('Lühisekahtlus')).toBeTruthy();
  expect(within(measured!).getByText('Toiteta mõõtmine kinnitamata')).toBeTruthy();
  expect(within(measured!).getByText('Enne remonti · mõõda uuesti')).toBeTruthy();
  expect(
    within(measured!)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(['Lühisekahtlus', 'Toiteta mõõtmine kinnitamata', 'Enne remonti · mõõda uuesti']);
  expect(within(missing!).getByText('Mõõtmata')).toBeTruthy();
  expect(
    screen.queryByText('Kõigil ridadel on näit. Kas plaat on pingestamiseks valmis?'),
  ).toBeNull();

  fireEvent.click(within(measured!).getByRole('button', { name: 'Ava mõõtmine' }));
  expect(openMeasurement).toHaveBeenCalledExactlyOnceWith(snapshot, {
    at: rail,
    ref: ground,
    mode: 'resistance',
  });

  const roleChanged: Snapshot = {
    ...snapshot,
    doc: {
      ...snapshot.doc,
      roles: snapshot.doc.roles.map((role) =>
        role.id === 'ground' ? { ...role, kind: 'power' } : role,
      ),
    },
  };
  view.rerender(panel(roleChanged, openMeasurement));
  const railRow = within(screen.getByRole('table')).getAllByRole('row')[0]!;
  expect(within(railRow).queryByRole('button', { name: 'Ava mõõtmine' })).toBeNull();

  const oneRail: Snapshot = {
    ...snapshot,
    doc: {
      ...snapshot.doc,
      roles: snapshot.doc.roles.filter(({ id }) => id !== 'supply-3'),
    },
  };
  view.rerender(panel(oneRail, openMeasurement, formatReading, [targets[0]]));
  expect(screen.getByRole('table').querySelector('caption')?.textContent).toBe(
    'Tabelis 1 toiterööbas. Kaardistamata rööpaid rakendus ei näe.',
  );
});

test('safety_checklist_never_offers_power_on', () => {
  const view = render(panel(fixture()));
  expect(
    screen.getByText('Kõigil ridadel on näit. Kas plaat on pingestamiseks valmis?'),
  ).toBeTruthy();
  function expectReadingOnlyChecklist() {
    const checklist = screen.getByRole('region', { name: 'Enne pingestamist' });
    expect(within(checklist).getAllByRole('listitem')).toHaveLength(5);
    expect(within(checklist).queryByRole('button')).toBeNull();
    expect(screen.getByText('Pingestamise otsustab tehnik.')).toBeTruthy();
    expect(screen.getByText('Juhendatud õpe lõpeb siin.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /pingesta|toide sisse/i })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\bkorras\b/i);
  }
  expectReadingOnlyChecklist();
  view.rerender(panel(fixture(false, true)));
  expect(screen.getByText('Vahele jäetud')).toBeTruthy();
  expectReadingOnlyChecklist();
});
