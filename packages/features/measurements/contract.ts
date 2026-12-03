import { IdSchema, MeasuredPinSchema, MeasurementSchema, TimestampSchema } from '@pcbk/domain';
import type { PinReading } from '@pcbk/domain';
import type { Snapshot } from '@pcbk/contracts';
import { formatReading } from '@pcbk/domain/measure';
import type { Evaluation } from '@pcbk/domain/measure';
import { z } from 'zod';

const MeasurementInputSchema = MeasurementSchema.pick({
  id: true,
  at: true,
  ref: true,
  power: true,
  takenAt: true,
  note: true,
});
const twoProbeReading = MeasurementInputSchema.extend({
  mode: z.enum(['resistance', 'diode']),
  ref: MeasuredPinSchema,
});
export const AddMeasurementSchema = z.union([
  MeasurementInputSchema.extend({
    mode: z.literal('voltage'),
    value: z.number(),
  }),
  MeasurementInputSchema.extend({
    mode: z.literal('continuity'),
    ref: MeasurementInputSchema.shape.ref.unwrap(),
    beep: z.boolean(),
  }),
  twoProbeReading.extend({ value: z.number().nonnegative() }),
  twoProbeReading.extend({ overload: z.literal(true) }),
]);
export const RemoveMeasurementSchema = z.strictObject({ id: IdSchema });
export const SetToleranceSchema = z.strictObject({
  voltageTolerancePct: z.number().min(0).max(100),
  voltageToleranceMinV: z.number().min(0).max(10),
});
export const BeepRecordSchema = z.strictObject({
  measurementId: IdSchema,
  connectionId: IdSchema,
  anchor: MeasuredPinSchema,
  pin: MeasuredPinSchema,
  beep: z.boolean(),
  connect: z.boolean(),
  takenAt: TimestampSchema,
});

export type AddMeasurementParams = z.infer<typeof AddMeasurementSchema>;
export type RemoveMeasurementParams = z.infer<typeof RemoveMeasurementSchema>;
export type SetToleranceParams = z.infer<typeof SetToleranceSchema>;
export type BeepRecordParams = z.infer<typeof BeepRecordSchema>;

export function pinReadingText(snapshot: Snapshot, pinUid: string): string | undefined {
  const reading = snapshot.derived.pinReadings?.[pinUid];
  return reading && formatReading(reading, reading.mode);
}

declare module '@pcbk/contracts' {
  interface CommandMap {
    'measurements.add': AddMeasurementParams;
    'measurements.remove': RemoveMeasurementParams;
    'measurements.setTolerance': SetToleranceParams;
    'beep.record': BeepRecordParams;
  }

  interface Derived {
    pinReadings: Record<string, PinReading>;
    measurementVerdicts: Record<string, Evaluation>;
  }
}
