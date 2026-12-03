import { newBoardDoc } from '@pcbk/domain';
import { createEngine } from '@pcbk/engine';
import type { CommandSpec } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { z } from 'zod';
import { engineFeatures, RESERVED_FIELDS } from '../../engine';

declare module '@pcbk/contracts' {
  interface CommandMap {
    'test.setTolerancePct': number;
  }
}

test('measurement_verdicts_derive_follows_roles', () => {
  const tolerance: CommandSpec<number> = {
    id: 'test.setTolerancePct',
    title: 'Test tolerance',
    params: z.number(),
    run(doc, pct) {
      doc.measureSettings.voltageTolerancePct = pct;
    },
  };
  const takenAt = '2026-12-03T08:00:00Z';
  const { engine, host } = createEngine({
    modules: [...engineFeatures, { id: 'test', owns: ['measureSettings'], commands: [tolerance] }],
    reserved: RESERVED_FIELDS.filter((key) => key !== 'measureSettings'),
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
  expect(engine.execute('test.setTolerancePct', 15).ok).toBe(true);
  expect(verdicts()).toEqual({ msr_1: { verdict: 'ok' } });
  expect(engine.undo().ok).toBe(true);
  expect(verdicts()).toEqual({ msr_1: { verdict: 'low' } });
});
