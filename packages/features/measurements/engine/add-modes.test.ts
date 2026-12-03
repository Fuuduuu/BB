import { expect, test } from 'vitest';
import { AddMeasurementSchema } from '../contract';

test('add_measurement_accepts_resistance_and_diode', () => {
  const at = { c: 'cmp_red', p: '1', uid: 'pin_red' };
  const ref = { c: 'cmp_black', p: '1', uid: 'pin_black' };
  for (const mode of ['resistance', 'diode'] as const) {
    const pair = { id: 'msr_1', mode, at, ref, power: 'off', takenAt: '2026-12-03T08:00:00Z' };
    for (const reading of [{ value: 0 }, { value: 0.62 }, { overload: true }]) {
      expect(AddMeasurementSchema.parse({ ...pair, ...reading })).toEqual({ ...pair, ...reading });
    }
    for (const invalid of [
      {},
      { value: -1 },
      { overload: false },
      { value: 1, overload: true },
      { value: 1, ref: undefined },
      { overload: true, ref: undefined },
    ]) {
      expect(AddMeasurementSchema.safeParse({ ...pair, ...invalid }).success).toBe(false);
    }
  }
});
