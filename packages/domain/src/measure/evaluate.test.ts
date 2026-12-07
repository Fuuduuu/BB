import { expect, test } from 'vitest';
import { newBoardDoc } from '../doc';
import type { BoardDoc } from '../model/board';
import type { Measurement } from '../model/measurement';
import type { MeasuredPin } from '../model/primitives';
import { evaluate, evaluationContext, latestVerdicts } from './index';

function probe(component: string): MeasuredPin {
  return { c: component, p: '1', uid: `pin_${component}` };
}

function end({ c, p }: MeasuredPin) {
  return { pin: { c, p } };
}

const five = probe('TP1');
const ground = probe('TP2');
const twelve = probe('TP3');
const three = probe('TP4');
const signal = probe('TP5');
const otherGround = probe('TP6');
const unlabeled = probe('TP7');
const firstTime = '2026-01-15T12:00:00Z';
const secondTime = '2026-01-15T12:00:01Z';
const thirdTime = '2026-01-15T12:00:02Z';

function board(): BoardDoc {
  const doc = newBoardDoc('Mõõtmiste katseplaat');
  for (const [pin, roleId] of [
    [five, 'rol_5v'],
    [ground, 'rol_gnd'],
    [twelve, 'rol_12v'],
    [three, 'rol_3v3'],
    [signal, 'rol_sig'],
    [otherGround, 'rol_gnd'],
    [unlabeled, undefined],
  ] as const) {
    doc.components.push({
      id: pin.c,
      ref: pin.c,
      kind: 'testpoint',
      marking: '',
      value: '',
      identified: true,
      dnp: false,
      note: '',
      pins: [{ id: pin.p, uid: pin.uid, nc: false }],
    });
    if (roleId) {
      doc.netLabels.push({
        id: `lbl_${pin.c}`,
        anchor: end(pin),
        roleId,
        source: 'user',
      });
    }
  }
  return doc;
}

function measure(changes: Partial<Measurement> = {}): Measurement {
  return {
    id: 'm_1',
    mode: 'voltage',
    at: five,
    atLabel: five.c,
    ref: ground,
    refLabel: ground.c,
    value: changes.mode === 'continuity' ? undefined : 5,
    power: 'on',
    takenAt: firstTime,
    source: 'manual',
    ...changes,
  };
}

function evaluator(doc = board()) {
  const ctx = evaluationContext(doc);
  return (changes: Partial<Measurement>) => evaluate(measure(changes), ctx, doc.measureSettings);
}

test('evaluate_voltage_black_probe_on_ground', () => {
  const read = evaluator();
  expect(read({ value: 4.55 })).toEqual({ verdict: 'ok' });
  expect(read({ value: 4.49 })).toEqual({ verdict: 'low' });
  expect(read({ value: 5.51 })).toEqual({ verdict: 'high' });
  expect(read({ value: -5 })).toEqual({ verdict: 'high', hint: 'probes_swapped' });
  expect(read({ at: three, value: 2.9 })).toEqual({ verdict: 'low' });
  expect(read({ at: three, value: 3.63 })).toEqual({ verdict: 'ok' });
  expect(read({ at: three, value: 3.631 })).toEqual({ verdict: 'high' });
  expect(read({ value: 4.5 })).toEqual({ verdict: 'ok' });

  const doc = board();
  doc.measureSettings.voltageTolerancePct = 2;
  expect(evaluator(doc)({ value: 4.55 })).toEqual({ verdict: 'low' });
});

test('evaluate_voltage_ground_to_ground_hint', () => {
  const read = evaluator();
  expect(read({ at: otherGround, value: 0.05 })).toEqual({ verdict: 'ok' });
  expect(read({ at: otherGround, value: 0.07 })).toEqual({ verdict: 'ok', hint: 'ground_drop' });
  expect(read({ at: otherGround, value: -0.07 })).toEqual({ verdict: 'ok', hint: 'ground_drop' });
  expect(read({ at: otherGround, value: 0.2 })).toEqual({ verdict: 'high' });
});

test('evaluate_voltage_black_probe_elsewhere', () => {
  const read = evaluator();
  expect(read({ ref: twelve, value: -7 })).toEqual({ verdict: 'ok' });
  expect(read({ ref: twelve, value: -5 })).toEqual({ verdict: 'low' });
  expect(read({ ref: twelve, value: 7 })).toEqual({ verdict: 'high', hint: 'probes_swapped' });
  expect(read({ at: twelve, ref: five, value: 7 })).toEqual({ verdict: 'ok' });
  expect(read({ at: five, ref: three, value: 1.53 })).toEqual({ verdict: 'ok' });
  expect(read({ at: five, ref: three, value: 1.529 })).toEqual({ verdict: 'low' });
});

test('evaluate_voltage_without_verdict', () => {
  const doc = board();
  const read = evaluator(doc);
  expect(read({ ref: undefined })).toEqual({ verdict: 'none' });
  expect(read({ ref: signal })).toEqual({ verdict: 'none' });
  expect(read({ ref: unlabeled })).toEqual({ verdict: 'none' });
  expect(read({ power: 'off' })).toEqual({ verdict: 'none' });
  expect(read({ power: 'unknown' })).toEqual({ verdict: 'none' });
  expect(read({ overload: true })).toEqual({ verdict: 'none' });
  expect(read({ value: undefined })).toEqual({ verdict: 'none' });
  expect(read({ value: Infinity })).toEqual({ verdict: 'none' });

  const supply = doc.roles.find((role) => role.id === 'rol_5v')!;
  delete supply.nominalV;
  expect(evaluator(doc)({})).toEqual({ verdict: 'none' });
  const conflict = board();
  conflict.connections.push({ id: 'con_1', a: end(five), b: end(twelve), basis: 'visual' });
  expect(evaluator(conflict)({})).toEqual({ verdict: 'none' });
});

test('evaluate_resistance_and_diode_short_suspicion', () => {
  const read = evaluator();
  expect(read({ mode: 'resistance', value: 0.6 })).toEqual({ verdict: 'short' });
  expect(read({ mode: 'resistance', value: 1 })).toEqual({ verdict: 'none' });
  expect(read({ mode: 'resistance', overload: true, value: undefined })).toEqual({
    verdict: 'none',
  });
  expect(read({ mode: 'resistance', at: ground, ref: five, value: 0.6 })).toEqual({
    verdict: 'short',
  });
  expect(read({ mode: 'resistance', at: signal, value: 0.6 })).toEqual({ verdict: 'none' });
  expect(read({ mode: 'diode', value: 0.02 })).toEqual({ verdict: 'short' });
  expect(read({ mode: 'diode', value: 0.05 })).toEqual({ verdict: 'none' });
  expect(read({ mode: 'diode', value: 0.45 })).toEqual({ verdict: 'none' });
  expect(read({ mode: 'diode', overload: true, value: undefined })).toEqual({ verdict: 'none' });
  expect(read({ mode: 'diode', at: ground, ref: five, value: 0.02 })).toEqual({ verdict: 'short' });
});

test('evaluate_passive_short_between_distinct_power_roles', () => {
  const doc = board();
  doc.netLabels.push({
    id: 'lbl_same_supply',
    anchor: end(unlabeled),
    roleId: 'rol_12v',
    source: 'user',
  });
  const groundRole = doc.roles.find(({ id }) => id === 'rol_gnd')!;
  doc.roles.push({ ...groundRole, id: 'rol_analog_ground', label: 'Analoogmaa' });
  doc.netLabels.find(({ id }) => id === `lbl_${otherGround.c}`)!.roleId = 'rol_analog_ground';
  const read = evaluator(doc);

  for (const [mode, below, threshold] of [
    ['resistance', 0.6, 1],
    ['diode', 0.02, 0.05],
  ] as const) {
    const pair = { mode, at: twelve, ref: three, power: 'off' } as const;
    expect.soft(read({ ...pair, value: below })).toEqual({ verdict: 'short' });
    expect.soft(read({ ...pair, at: three, ref: twelve, value: below })).toEqual({
      verdict: 'short',
    });
    expect.soft(read({ ...pair, ref: unlabeled, value: below })).toEqual({ verdict: 'none' });
    expect.soft(read({ ...pair, at: ground, ref: otherGround, value: below })).toEqual({
      verdict: 'none',
    });
    expect.soft(read({ ...pair, value: threshold })).toEqual({ verdict: 'none' });
    expect.soft(read({ ...pair, value: undefined, overload: true })).toEqual({ verdict: 'none' });
  }
});

test('evaluate_continuity_between_roles', () => {
  const read = evaluator();
  expect(read({ mode: 'continuity', at: twelve, ref: five, beep: true })).toEqual({
    verdict: 'short',
  });
  expect(read({ mode: 'continuity', at: signal, ref: five, beep: true })).toEqual({
    verdict: 'none',
  });
  expect(read({ mode: 'continuity', at: twelve, ref: five, beep: false })).toEqual({
    verdict: 'none',
  });
  expect(read({ mode: 'continuity', at: otherGround, ref: ground, beep: true })).toEqual({
    verdict: 'none',
  });
});

test('evaluate_stale_or_deleted_contact_is_none', () => {
  const doc = board();
  expect(evaluator(doc)({ staleByRepairId: 'rep_1' })).toEqual({ verdict: 'none' });
  expect(evaluator(doc)({ at: { ...five, uid: 'old_uid' } })).toEqual({ verdict: 'none' });
  expect(evaluator(doc)({ ref: { ...ground, uid: 'old_uid' } })).toEqual({ verdict: 'none' });
  doc.components = doc.components.filter((c) => c.id !== ground.c);
  expect(evaluator(doc)({})).toEqual({ verdict: 'none' });
});

test('latest_verdicts_uses_latest_valid_measurement_per_pin', () => {
  const doc = board();
  doc.measurements.push(measure());
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'ok' });

  doc.measurements.push(
    measure({ id: 'm_2', takenAt: secondTime, power: 'off' }),
    measure({ id: 'm_3', takenAt: thirdTime, staleByRepairId: 'rep_1' }),
    measure({ id: 'm_4', takenAt: thirdTime, ref: { ...ground, uid: 'old_uid' } }),
    measure({ id: 'm_5', takenAt: 'invalid' }),
    measure({ id: 'm_6', takenAt: firstTime }),
  );
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'none' });

  doc.measurements.push(
    measure({ id: 'm_7', mode: 'resistance', value: 0.6, takenAt: secondTime }),
  );
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'short', [ground.uid]: 'short' });
  doc.measurements.push(measure({ id: 'm_8', mode: 'diode', value: 0.45, takenAt: thirdTime }));
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'none', [ground.uid]: 'none' });
  doc.measurements.push(measure({ id: 'm_9', mode: 'continuity', beep: true, takenAt: thirdTime }));
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'short', [ground.uid]: 'short' });

  doc.measurements.push(
    measure({ id: 'm_10', takenAt: '2026-01-15T12:00:02.0009Z', value: 5 }),
    measure({ id: 'm_11', takenAt: '2026-01-15T12:00:02.0001Z', value: 7 }),
  );
  expect(latestVerdicts(doc)).toEqual({ [five.uid]: 'ok', [ground.uid]: 'short' });
});

test('evaluation_context_reads_net_roles', () => {
  const doc = board();
  const link = { id: 'con_1', a: end(five), b: end(unlabeled), basis: 'visual' } as const;
  expect(evaluationContext(doc).roleOf(unlabeled)).toBeUndefined();
  doc.connections.push(link);
  const connected = evaluationContext(doc);
  const fiveRole = doc.roles.find((role) => role.id === 'rol_5v');
  expect(fiveRole?.id).toBe('rol_5v');
  expect(connected.roleOf(five)).toEqual(fiveRole);
  expect(connected.roleOf(unlabeled)).toEqual(fiveRole);
  expect(connected.isActive(unlabeled)).toBe(true);
  expect(connected.isActive({ ...unlabeled, uid: 'old_uid' })).toBe(false);
  doc.connections.push({ id: 'con_2', a: end(unlabeled), b: end(ground), basis: 'visual' });
  expect(evaluationContext(doc).roleOf(five)).toBeUndefined();
  doc.netLabels.push({
    id: 'lbl_unknown',
    anchor: end(unlabeled),
    roleId: 'missing',
    source: 'user',
  });
  doc.connections = [];
  expect(evaluationContext(doc).roleOf(unlabeled)).toBeUndefined();
});
