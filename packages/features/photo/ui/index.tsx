import { useProjects } from '@pcbk/client';
import type { ProjectService } from '@pcbk/contracts';
import type { UiModule } from '@pcbk/ui';
import { createRef, useImperativeHandle } from 'react';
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

type PhotoDigest = (photoId: string) => Promise<string | null>;

export function createPhotoUi(): UiModule {
  return photoModule();
}

export function createPhotoUiWithOpeners(): {
  module: UiModule;
  openers: PhotoOpeners;
  photoDigest(photoId: string): Promise<string | null>;
} {
  const controls = createRef<PhotoOpeners>();
  const digest = createRef<PhotoDigest>();
  const unavailable = { opened: false, reason: photoEt.controlsUnavailable } as const;
  return {
    module: photoModule(controls, digest),
    openers: {
      openPhoto: (snapshot) => controls.current?.openPhoto(snapshot) ?? unavailable,
      openCalibration: (snapshot) => controls.current?.openCalibration(snapshot) ?? unavailable,
      importPhoto: (snapshot, file) => controls.current?.importPhoto(snapshot, file) ?? unavailable,
    },
    photoDigest: async (photoId) => digest.current?.(photoId) ?? null,
  };
}

async function digestOriginalPhoto(projects: ProjectService, photoId: string) {
  try {
    const url = projects.photoUrl(photoId, 'original');
    if (!url) return null;

    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;

    const bytes = await response.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
      '',
    );
  } catch {
    return null;
  }
}

function PhotoControlsWithDigest({
  openers,
  digest,
}: {
  openers?: Ref<PhotoOpeners>;
  digest?: Ref<PhotoDigest>;
}) {
  const projects = useProjects();
  useImperativeHandle(digest, () => (photoId) => digestOriginalPhoto(projects, photoId), [
    projects,
  ]);
  return <PhotoControls openers={openers} />;
}

function photoModule(openers?: Ref<PhotoOpeners>, digest?: Ref<PhotoDigest>): UiModule {
  return {
    id: 'photo',
    title: photoEt.title,
    bottomBar: [
      {
        id: 'photo.controls',
        render: () => (
          <>
            <PhotoControlsWithDigest openers={openers} digest={digest} />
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
