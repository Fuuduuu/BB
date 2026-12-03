import { newBoardDoc } from '@pcbk/domain';
import { createEngine } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { engineFeatures, RESERVED_FIELDS } from '../../engine';

test('set_tolerance_updates_settings_and_history', () => {
  const takenAt = '2026-12-03T08:00:00Z';
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => takenAt },
  });
  host.load('tolerance-test', newBoardDoc('Tolerantsi katseplaat'), false);
  const at = { c: 'cmp_red', p: '1', uid: 'pin_red' };
  const ref = { c: 'cmp_black', p: '1', uid: 'pin_black' };
  for (const [pin, roleId] of [
    [at, 'rol_5v'],
    [ref, 'rol_gnd'],
  ] as const) {
    expect(
      engine.execute('components.add', {
        id: pin.c,
        kind: 'testpoint',
        pins: [{ id: pin.p, uid: pin.uid }],
      }).ok,
    ).toBe(true);
    expect(
      engine.execute('nets.assign', {
        anchor: { pin: { c: pin.c, p: pin.p } },
        roleId,
        labelId: `lbl_${pin.uid}`,
      }).ok,
    ).toBe(true);
  }
  expect(
    engine.execute('measurements.add', {
      id: 'msr_1',
      at,
      ref,
      mode: 'voltage',
      power: 'on',
      value: 4.4,
      takenAt,
    }).ok,
  ).toBe(true);
  const before = engine.snapshot();
  expect(before.derived.measurementVerdicts.msr_1).toEqual({ verdict: 'low' });

  const settings = { voltageTolerancePct: 15, voltageToleranceMinV: 0.2 };
  expect(engine.execute('measurements.setTolerance', settings).ok).toBe(true);
  const changed = engine.snapshot();
  expect(changed.doc.measureSettings).toEqual(settings);
  expect(changed.derived.measurementVerdicts.msr_1).toEqual({ verdict: 'ok' });

  for (const invalid of [
    { ...settings, voltageTolerancePct: 101 },
    { ...settings, voltageToleranceMinV: -0.1 },
  ]) {
    expect(engine.execute('measurements.setTolerance', invalid)).toMatchObject({
      ok: false,
      error: { code: 'validation' },
    });
    expect(engine.snapshot()).toBe(changed);
  }
  expect(engine.undo().ok).toBe(true);
  expect(engine.snapshot().doc.measureSettings).toEqual(before.doc.measureSettings);
  expect(engine.snapshot().derived.measurementVerdicts.msr_1).toEqual({ verdict: 'low' });
});
