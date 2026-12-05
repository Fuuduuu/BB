import { newBoardDoc } from '@pcbk/domain';
import { createEngine } from '@pcbk/engine';
import { expect, test, vi } from 'vitest';
import * as netRules from '../../../domain/src/rules/nets';
import { engineFeatures, RESERVED_FIELDS } from '../../engine';

test('measurement_verdicts_derive_follows_roles', () => {
  const takenAt = '2026-12-03T08:00:00Z';
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => takenAt },
  });
  host.load('verdict-test', newBoardDoc('Katseplaat'), false);
  const at = { c: 'cmp_red', p: '1', uid: 'pin_red' };
  const ref = { c: 'cmp_black', p: '1', uid: 'pin_black' };
  for (const pin of [at, ref]) {
    expect(
      engine.execute('components.add', {
        id: pin.c,
        kind: 'testpoint',
        pins: [{ id: pin.p, uid: pin.uid }],
      }).ok,
    ).toBe(true);
  }
  expect(
    engine.execute('measurements.add', {
      id: 'msr_1',
      mode: 'voltage',
      at,
      ref,
      value: 4.4,
      power: 'on',
      takenAt,
    }).ok,
  ).toBe(true);
  const verdicts = () => engine.snapshot().derived.measurementVerdicts;
  expect(verdicts()).toEqual({ msr_1: { verdict: 'none' } });

  for (const [pin, roleId] of [
    [at, 'rol_5v'],
    [ref, 'rol_gnd'],
  ] as const) {
    expect(
      engine.execute('nets.assign', {
        anchor: { pin: { c: pin.c, p: pin.p } },
        labelId: `lbl_${pin.uid}`,
        roleId,
      }).ok,
    ).toBe(true);
  }
  expect(verdicts()).toEqual({ msr_1: { verdict: 'low' } });
  expect(
    engine.execute('measurements.setTolerance', {
      ...engine.snapshot().doc.measureSettings,
      voltageTolerancePct: 15,
    }).ok,
  ).toBe(true);
  expect(verdicts()).toEqual({ msr_1: { verdict: 'ok' } });
  expect(engine.undo().ok).toBe(true);
  expect(verdicts()).toEqual({ msr_1: { verdict: 'low' } });
});

test('measurement_add_describes_nets_once', () => {
  const takenAt = '2026-12-03T08:00:00Z';
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => takenAt },
  });
  const at = { c: 'cmp_probe', p: '1', uid: 'pin_red' };
  const ref = { c: 'cmp_probe', p: '2', uid: 'pin_black' };
  host.load('first', newBoardDoc('Katseplaat'), false);
  expect(
    engine.execute('components.add', {
      id: at.c,
      kind: 'connector',
      pins: [at, ref].map(({ p: id, uid }) => ({ id, uid })),
    }).ok,
  ).toBe(true);
  for (const [contact, roleId] of [
    [at, 'rol_5v'],
    [ref, 'rol_gnd'],
  ] as const) {
    expect(
      engine.execute('nets.assign', {
        anchor: { pin: { c: contact.c, p: contact.p } },
        labelId: `lbl_${contact.uid}`,
        roleId,
      }).ok,
    ).toBe(true);
  }

  // Every full network description resolves its connectivity, including calls from evaluationContext.
  const computation = vi.spyOn(netRules, 'resolveNets');
  try {
    for (const [id, value, verdict] of [
      ['msr_low', 4, 'low'],
      ['msr_ok', 5, 'ok'],
    ] as const) {
      computation.mockClear();
      expect(
        engine.execute('measurements.add', {
          id,
          mode: 'voltage',
          at,
          ref,
          value,
          power: 'on',
          takenAt,
        }).ok,
      ).toBe(true);
      expect(computation).toHaveBeenCalledTimes(1);
      const { derived } = engine.snapshot();
      expect(derived.nets?.list.map(({ key, roleId }) => [key, roleId])).toEqual([
        ['cmp_probe:1', 'rol_5v'],
        ['cmp_probe:2', 'rol_gnd'],
      ]);
      expect(derived.measurementVerdicts[id]).toEqual({ verdict });
    }

    const second = newBoardDoc('Teine plaat');
    second.rev = engine.snapshot().rev;
    computation.mockClear();
    host.load('second', second, false);
    expect(computation).toHaveBeenCalledTimes(1);
    expect(engine.snapshot().derived.nets?.list).toEqual([]);
    expect(engine.snapshot().derived.measurementVerdicts).toEqual({});
  } finally {
    computation.mockRestore();
  }
});
