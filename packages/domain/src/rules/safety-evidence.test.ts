import { expect, test } from 'vitest';
import type { Measurement } from '../model/measurement';
import type { MeasuredPin } from '../model/primitives';
import { pinKey } from './nets';
import { safetyRows } from './index';
import type { SafetyReadSnapshot, SafetyTarget } from './index';

const rail = { c: 'U1', p: '1', uid: 'rail' };
const otherRail = { c: 'U2', p: '2', uid: 'other-rail' };
const ground = { c: 'J1', p: '2', uid: 'ground' };
const otherGround = { c: 'J2', p: '2', uid: 'other-ground' };
const replacedGround = { ...ground, uid: 'retired-ground' };
const missingGround = { c: 'J3', p: '2', uid: 'missing-ground' };
const roleless = { c: 'J4', p: '2', uid: 'named-only' };
const conflict = { c: 'J5', p: '2', uid: 'role-conflict' };
const retiredConflict = { ...conflict, uid: 'retired-conflict-pin' };
const otherRoleless = { c: 'J6', p: '2', uid: 'other-roleless' };
const signal = { c: 'J7', p: '1', uid: 'signal' };
const otherSignal = { c: 'J8', p: '1', uid: 'other-signal' };
const thirdRail = { c: 'U3', p: '1', uid: 'unmeasured-rail' };

function measurement(id: string, changes: Partial<Measurement> = {}): Measurement {
  return {
    id,
    at: rail,
    ref: ground,
    atLabel: 'U1.1',
    refLabel: 'J1.2',
    mode: 'resistance',
    value: 2,
    power: 'off',
    source: 'manual',
    takenAt: '2026-01-15T12:00:00Z',
    ...changes,
  };
}

function network(pin: MeasuredPin, key: string, roleId?: string, conflictingRoles?: string[]) {
  return {
    key,
    name: key,
    members: [pinKey(pin)],
    nameSource: 'user' as const,
    roleId,
    roleConflict: conflictingRoles !== undefined,
    conflictingRoles: conflictingRoles ?? [],
    beepContradiction: false,
  };
}

function snapshot(measurements: readonly Measurement[] = []): SafetyReadSnapshot {
  const list = [
    network(rail, '12 V', '12v'),
    network(otherRail, '3,3 V', '3v3'),
    network(ground, 'Maa A', 'gnd'),
    network(otherGround, 'Maa B', 'gnd'),
    network(roleless, 'GND'),
    network(conflict, 'Vastuolu', undefined, ['12v', 'gnd']),
    network(otherRoleless, 'Tähistamata'),
    network(signal, 'Signaal A', 'signal'),
    network(otherSignal, 'Signaal B', 'signal'),
    network(thirdRail, '5 V', '5v'),
  ];
  return {
    doc: {
      components: [
        rail,
        otherRail,
        ground,
        otherGround,
        roleless,
        conflict,
        otherRoleless,
        signal,
        otherSignal,
        thirdRail,
      ].map(({ c, p, uid }) => ({ id: c, ref: c, pins: [{ id: p, uid }] })),
      roles: [
        { id: '12v', label: '12 V', kind: 'power' },
        { id: '3v3', label: '3,3 V', kind: 'power' },
        { id: '5v', label: '5 V', kind: 'power' },
        { id: 'gnd', label: 'Maandus', kind: 'ground' },
        { id: 'signal', label: 'Signaal', kind: 'signal' },
      ],
      measurements,
      guide: { skipped: ['guide.safety'] },
    },
    derived: {
      nets: { list, netOf: Object.fromEntries(list.map((net) => [net.members[0], net.key])) },
      measurementVerdicts: {
        ol: { verdict: 'none' },
        beep: { verdict: 'short' },
        bad: { verdict: 'short' },
      },
    },
  };
}

test('safety_evidence_rule_table', () => {
  const empty = { ...snapshot(), derived: {} };
  expect(safetyRows(empty, [])).toMatchObject([
    { kind: 'empty', missing: ['unmeasured'], skipped: true },
  ]);

  const single = snapshot([measurement('available')]);
  const oneGround = {
    ...single,
    derived: {
      ...single.derived,
      nets: {
        ...single.derived.nets!,
        list: single.derived.nets!.list.filter((net) => net.key !== 'Maa B'),
      },
    },
  };
  expect(safetyRows(oneGround, []).find((row) => row.rail?.key === '12 V')).toMatchObject({
    kind: 'rail',
    suggestedGround: { key: 'Maa A' },
    ref: undefined,
    evidence: false,
    missing: ['ground_unselected', 'unmeasured'],
  });
  expect(
    safetyRows(single, []).find((row) => row.rail?.key === '12 V')?.suggestedGround,
  ).toBeUndefined();
  expect(safetyRows(single, [{ kind: 'rail', netKey: '12 V', ref: ground }])[0]).toMatchObject({
    kind: 'rail',
    ref: ground,
    evidence: false,
    missing: ['unmeasured'],
  });

  const beepReading = {
    mode: 'continuity',
    value: undefined,
    power: 'unknown',
    beep: true,
  } as const;
  const measurements = [
    measurement('numeric', { takenAt: '2026-01-15T12:00:00.0010Z' }),
    measurement('ol', {
      at: ground,
      ref: rail,
      overload: true,
      value: undefined,
      takenAt: '2026-01-15T12:00:00.0019Z',
    }),
    measurement('lower-fraction', { takenAt: '2026-01-15T12:00:00.0015Z' }),
    measurement('diode-first', { mode: 'diode', value: 0.34 }),
    measurement('diode-tie-last', { mode: 'diode', value: 0.35 }),
    measurement('diode-reverse', { mode: 'diode', at: ground, ref: rail, value: 0.55 }),
    measurement('other-ground', {
      ref: otherGround,
      power: 'unknown',
      takenAt: '2026-01-15T12:01:00Z',
    }),
    measurement('other-ground-older', { ref: otherGround }),
    measurement('newer-voltage', { mode: 'voltage', power: 'on', takenAt: '2026-01-15T12:02:00Z' }),
    measurement('replacement', { ref: replacedGround, refLabel: 'J1.2 · vana' }),
    measurement('deleted', { ref: missingGround, refLabel: 'J3.2' }),
    measurement('beep', {
      at: otherRail,
      mode: 'continuity',
      value: undefined,
      power: 'unknown',
      beep: true,
    }),
    measurement('between', { ref: otherRail, value: 0.6 }),
    measurement('named-only', { at: roleless, ref: rail, value: 2 }),
    measurement('rail-roleless-beep', { ...beepReading, at: otherRoleless, ref: rail }),
    measurement('roleless-beep', { ...beepReading, at: roleless, ref: otherRoleless }),
    measurement('signal-beep', { ...beepReading, at: signal, ref: otherSignal }),
    measurement('retired-rail-beep', {
      ...beepReading,
      at: { ...rail, uid: 'retired-rail' },
      ref: roleless,
    }),
    measurement('bad', {
      at: retiredConflict,
      ref: roleless,
      power: 'on',
      overload: true,
      value: undefined,
      staleByRepairId: 'rep_1',
    }),
  ];
  const targets: SafetyTarget[] = [
    { kind: 'rail', netKey: '12 V', at: rail, ref: ground },
    { kind: 'rail', netKey: '3,3 V', at: otherRail, ref: ground },
    { kind: 'pair', at: retiredConflict, ref: roleless },
  ];
  const rows = safetyRows(snapshot(measurements), targets);
  const rowWith = (id: string) =>
    rows.find((row) => row.readings.some((reading) => reading.id === id));

  expect(rowWith('ol')).toMatchObject({
    kind: 'rail',
    rail: { key: '12 V' },
    reference: { key: 'Maa A' },
    evidence: true,
    skipped: true,
    missing: [],
  });
  const confirmed = rowWith('ol')!.readings;
  expect(confirmed.map(({ id }) => id).sort()).toEqual(['diode-reverse', 'diode-tie-last', 'ol']);
  expect(confirmed.find(({ id }) => id === 'ol')).toMatchObject({
    at: ground,
    ref: rail,
    atLabel: 'J1.2',
    refLabel: 'U1.1',
    mode: 'resistance',
    overload: true,
    takenAt: '2026-01-15T12:00:00.0019Z',
    power: 'off',
    verdict: 'none',
    evidence: true,
  });
  expect(confirmed.find(({ id }) => id === 'diode-reverse')).toMatchObject({
    at: ground,
    ref: rail,
    value: 0.55,
  });
  expect(rowWith('other-ground')).toMatchObject({
    reference: { key: 'Maa B' },
    evidence: false,
    missing: ['power_unconfirmed', 'ground_unselected'],
  });
  expect(rowWith('other-ground-older')).toBeUndefined();
  expect(rowWith('replacement')).toMatchObject({
    evidence: false,
    missing: expect.arrayContaining(['contact_deleted']),
  });
  expect(rowWith('replacement')?.readings[0]).toMatchObject({
    ref: replacedGround,
    refLabel: 'J1.2 · vana',
  });
  expect(rowWith('deleted')).toMatchObject({
    evidence: false,
    missing: expect.arrayContaining(['contact_deleted']),
  });
  expect(rowWith('beep')).toMatchObject({
    kind: 'rail',
    evidence: false,
    missing: ['short', 'power_unconfirmed', 'unmeasured'],
  });
  expect(rowWith('beep')?.readings[0]).toMatchObject({
    mode: 'continuity',
    beep: true,
    verdict: 'short',
  });
  expect(rowWith('between')).toMatchObject({
    kind: 'between-rails',
    evidence: false,
    reference: { key: '3,3 V' },
    missing: [],
  });
  expect(rowWith('named-only')).toMatchObject({
    kind: 'pair',
    at: rail,
    ref: roleless,
    evidence: false,
    missing: ['missing_role'],
  });
  expect(rowWith('rail-roleless-beep')).toMatchObject({
    kind: 'pair',
    at: rail,
    ref: otherRoleless,
    evidence: false,
    readings: [{ mode: 'continuity', beep: true }],
    missing: ['power_unconfirmed', 'missing_role', 'unmeasured'],
  });
  expect(rowWith('roleless-beep')).toBeUndefined();
  expect(rowWith('signal-beep')).toBeUndefined();
  expect(rowWith('retired-rail-beep')).toBeUndefined();
  expect(rowWith('bad')).toMatchObject({
    evidence: false,
    conflictRoles: ['12 V', 'Maandus'],
    missing: [
      'short',
      'role_conflict',
      'power_unconfirmed',
      'before_repair',
      'contact_deleted',
      'missing_role',
    ],
  });
  expect(rowWith('bad')?.readings[0]).toMatchObject({ overload: true, verdict: 'short' });
  expect(rows.find((row) => row.rail?.key === '5 V')).toMatchObject({
    evidence: false,
    missing: ['ground_unselected', 'unmeasured'],
  });

  const changed = safetyRows(
    snapshot([
      measurement('before'),
      measurement('after', {
        power: 'on',
        staleByRepairId: 'rep_1',
        takenAt: '2026-01-15T12:00:01Z',
      }),
    ]),
    targets,
  );
  expect(changed.find((row) => row.kind === 'rail' && row.rail?.key === '12 V')).toMatchObject({
    readings: [{ id: 'after', evidence: false }],
    evidence: false,
    missing: ['power_unconfirmed', 'before_repair'],
  });

  const afterRoleChange = snapshot([measurement('formerly-ground')]);
  const changedNets = afterRoleChange.derived.nets!;
  afterRoleChange.derived.nets = {
    ...changedNets,
    list: changedNets.list.map((net) => (net.key === 'Maa A' ? { ...net, roleId: '5v' } : net)),
  };
  const rerouted = safetyRows(afterRoleChange, targets);
  expect(rerouted.find(({ kind, rail }) => kind === 'rail' && rail?.key === '12 V')).toMatchObject({
    evidence: false,
    missing: ['missing_role', 'unmeasured'],
  });
  expect(rerouted.find(({ kind }) => kind === 'between-rails')).toMatchObject({
    readings: [{ id: 'formerly-ground' }],
    evidence: false,
  });
});

test('safety_rows_power_role_conflict_net_gets_rail_row', () => {
  const board = snapshot([measurement('five-volt-off', { at: thirdRail, atLabel: 'U3.1' })]);
  const nets = board.derived.nets!;
  const list = [
    ...nets.list.filter(({ key }) => ['Vastuolu', '5 V', 'Maa A', 'Maa B'].includes(key)),
    network(otherSignal, 'Signaali rollikonflikt', undefined, ['gnd', 'signal']),
  ];
  board.derived.nets = {
    list,
    netOf: Object.fromEntries(list.map((net) => [net.members[0], net.key])),
  };
  const rows = safetyRows(board, [
    { kind: 'rail', netKey: '5 V', at: thirdRail, ref: ground },
    { kind: 'pair', at: thirdRail, ref: otherGround },
  ]);
  const rails = rows.filter(({ kind }) => kind === 'rail');
  const conflictRow = rails.find(({ rail }) => rail?.key === 'Vastuolu');
  const healthyRow = rails.find(({ rail }) => rail?.key === '5 V');

  expect.soft(rails.map(({ rail }) => rail?.key).sort()).toEqual(['5 V', 'Vastuolu']);
  expect.soft(conflictRow).toMatchObject({
    rail: { key: 'Vastuolu', kind: undefined },
    powerRail: true,
    evidence: false,
    missing: expect.arrayContaining(['role_conflict']),
    conflictRoles: ['12 V', 'Maandus'],
  });
  expect.soft(healthyRow).toMatchObject({ evidence: true });
  expect.soft(healthyRow).toMatchObject({ powerRail: true });
  expect.soft(rails.find(({ rail }) => rail?.key === 'Signaali rollikonflikt')).toBeUndefined();
  expect(rows.find(({ kind }) => kind === 'pair')).toMatchObject({ powerRail: false });
});
