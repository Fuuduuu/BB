import type { UiModule } from '@pcbk/ui';
import { createRef } from 'react';
import type { Ref } from 'react';
import { PhotoLayer } from './PhotoLayer';
import { PhotoControls } from './PhotoControls';
import type { PhotoOpeners } from './PhotoControls';
import { photoEt } from './i18n/et';
import { calibrateToolSpec } from './CalibrateTool';
import { CalibrationDialog } from './CalibrationDialog';
import { PHOTO_CALIBRATION_LAYER } from './CalibrationLayer';
import { useCalibrateStore } from './calibrate-store';
import { PhotoDropLayer } from './PhotoDropLayer';
import { resetPhotoImports } from './photo-import-store';
export { addPhoto } from './add-photo';
export type { PhotoOpeners, PhotoOpenResult } from './PhotoControls';

export function createPhotoUi(): UiModule {
  return photoModule();
}

export function createPhotoUiWithOpeners(): { module: UiModule; openers: PhotoOpeners } {
  const controls = createRef<PhotoOpeners>();
  const unavailable = { opened: false, reason: photoEt.controlsUnavailable } as const;
  return {
    module: photoModule(controls),
    openers: {
      openPhoto: (snapshot) => controls.current?.openPhoto(snapshot) ?? unavailable,
      openCalibration: (snapshot) => controls.current?.openCalibration(snapshot) ?? unavailable,
      importPhoto: (snapshot, file) => controls.current?.importPhoto(snapshot, file) ?? unavailable,
    },
  };
}

function photoModule(openers?: Ref<PhotoOpeners>): UiModule {
  return {
    id: 'photo',
    title: photoEt.title,
    bottomBar: [
      {
        id: 'photo.controls',
        render: () => (
          <>
            <PhotoControls openers={openers} />
            <CalibrationDialog />
          </>
        ),
      },
    ],
    tools: [calibrateToolSpec()],
    canvasLayers: [
      { id: 'photo.image', z: 0, peek: true, render: (props) => <PhotoLayer {...props} /> },
      { id: 'photo.drop', z: 1, render: () => <PhotoDropLayer /> },
      PHOTO_CALIBRATION_LAYER,
    ],
    onSessionReset: () => {
      useCalibrateStore.getState().reset();
      resetPhotoImports();
    },
  };
}
