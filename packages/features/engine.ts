import type { DocKey } from '@pcbk/domain';
import { componentsEngine } from './components/engine';
import { connectionsEngine } from './connections/engine';
import { measurementsEngine } from './measurements/engine';
import { netsEngine } from './nets/engine';
import { projectEngine } from './project/engine';
import { photoEngine } from './photo/engine';
import { repairEngine } from './repair/engine';
import { schematicEngine } from './schematic/engine';
import { guideEngine } from './guide/engine';

export const engineFeatures = [
  projectEngine,
  componentsEngine,
  measurementsEngine,
  photoEngine,
  connectionsEngine,
  netsEngine,
  schematicEngine,
  repairEngine,
  guideEngine,
];

// Veel ehitamata moodulite väljad.
export const RESERVED_FIELDS: DocKey[] = ['dimensions', 'outline', 'textNotes'];
