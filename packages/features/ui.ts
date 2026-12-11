import type { AppHost, IdGen } from '@pcbk/contracts';
import {
  createComponentsUi,
  openComponentLibrary,
  openComponentRecognition,
} from './components/ui';
import { connectionPoints, createConnectionsUi } from './connections/ui';
import { createGuideUi } from './guide/ui';
import { pinReadingText } from './measurements/contract';
import { createMeasurementsUi, openBeepAnchor } from './measurements/ui';
import { netInfo, netPadStyle, netRoleColor } from './nets/contract';
import { createNetsUi, hideSchematicAirLine, openNetRole } from './nets/ui';
import { createProjectUi } from './project/ui';
import { createPhotoUiWithOpeners } from './photo/ui';
import { affectedMeasurementIds } from './repair/engine/stale';
import { createRepairUi } from './repair/ui';
import { createSchematicUi } from './schematic/ui';

export const uiFeatures = (
  ids: IdGen,
  onHome: () => void,
  { saveTextFile }: Pick<AppHost, 'saveTextFile'> = {},
) => {
  const photo = createPhotoUiWithOpeners();
  return [
    createProjectUi({ onHome }),
    photo.module,
    createComponentsUi(ids, { padStyle: netPadStyle, pinReading: pinReadingText }),
    createConnectionsUi(ids, { roleColor: netRoleColor, netInfo, hideSchematicAirLine }),
    createNetsUi(ids, connectionPoints, saveTextFile),
    createMeasurementsUi(ids),
    createSchematicUi(),
    createRepairUi(ids, affectedMeasurementIds),
    createGuideUi({
      ...photo.openers,
      openLibrary: openComponentLibrary,
      openComponentRecognition,
      openBeepAnchor,
      recordShortCheck: (execute, reading) =>
        execute('measurements.add', {
          ...reading,
          id: ids.newId('msr'),
          mode: 'continuity',
          takenAt: new Date().toISOString(),
        }),
      openNetRole,
      photoDigest: photo.photoDigest,
    }),
  ];
};
