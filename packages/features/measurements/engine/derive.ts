import type { BoardDoc, Component } from '@pcbk/domain';
import { evaluate, evaluationContext, pinReadings, PinReadingsSchema } from '@pcbk/domain/measure';
import { componentTopology, describeSnapshotNets } from '@pcbk/domain/rules';
import type { DeriveInput, DeriveSpec } from '@pcbk/engine';
import { z } from 'zod';

const topology: DeriveInput = {
  key: 'components',
  select: (doc) => componentTopology(doc.components as readonly Component[]),
};

export const pinReadingsDerive: DeriveSpec<'pinReadings'> = {
  key: 'pinReadings',
  inputs: [topology, 'measurements'],
  schema: PinReadingsSchema,
  initial: {},
  run: pinReadings,
};

export const measurementVerdictsDerive: DeriveSpec<'measurementVerdicts'> = {
  key: 'measurementVerdicts',
  inputs: [
    topology,
    'connections',
    'junctions',
    'netLabels',
    'roles',
    'measurements',
    'measureSettings',
  ],
  schema: z.record(
    z.string(),
    z.strictObject({
      verdict: z.enum(['ok', 'low', 'high', 'short', 'none']),
      hint: z.enum(['probes_swapped', 'ground_drop']).optional(),
    }),
  ),
  initial: {},
  run(doc) {
    if (doc.measurements.length === 0) return {};
    const snapshotDoc = doc as BoardDoc;
    const context = evaluationContext(snapshotDoc, describeSnapshotNets(snapshotDoc));
    return Object.fromEntries(
      doc.measurements.map((m) => [m.id, evaluate(m, context, doc.measureSettings)]),
    );
  },
};
