import type { AppHost, IdGen } from '@pcbk/contracts';
import { createComponentsUi } from './components/ui';
import { connectionPoints, createConnectionsUi } from './connections/ui';
import { createGuideUi } from './guide/ui';
import { pinReadingText } from './measurements/contract';
import { createMeasurementsUi } from './measurements/ui';
import { netInfo, netPadStyle, netRoleColor } from './nets/contract';
import { createNetsUi, hideSchematicAirLine } from './nets/ui';
import { createProjectUi } from './project/ui';
import { createPhotoUi } from './photo/ui';
import { affectedMeasurementIds } from './repair/engine/stale';
import { createRepairUi } from './repair/ui';
import { createSchematicUi } from './schematic/ui';

export const uiFeatures = (
  ids: IdGen,
  onHome: () => void,
  { saveTextFile }: Pick<AppHost, 'saveTextFile'> = {},
) => [
  createProjectUi({ onHome }),
  createPhotoUi(),
  createComponentsUi(ids, { padStyle: netPadStyle, pinReading: pinReadingText }),
  createConnectionsUi(ids, { roleColor: netRoleColor, netInfo, hideSchematicAirLine }),
  createNetsUi(ids, connectionPoints, saveTextFile),
  createMeasurementsUi(ids),
  createSchematicUi(),
  createRepairUi(ids, affectedMeasurementIds),
  createGuideUi(),
];
