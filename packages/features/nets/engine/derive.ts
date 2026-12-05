import type { BoardDoc, Component } from '@pcbk/domain';
import { componentTopology, describeSnapshotNets } from '@pcbk/domain/rules';
import type { DeriveSpec } from '@pcbk/engine';
import { NetsDerivedSchema } from '../contract';

export const netsDerivations: DeriveSpec[] = [
  {
    key: 'nets',
    inputs: [
      {
        key: 'components',
        select: (doc) => componentTopology(doc.components as readonly Component[]),
      },
      'connections',
      'junctions',
      'netLabels',
      'roles',
      'measurements',
    ],
    schema: NetsDerivedSchema,
    initial: { list: [], netOf: {}, shortedComponents: [] },
    run: (doc) => describeSnapshotNets(doc as BoardDoc),
  },
];
