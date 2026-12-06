import { useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import { useEngine, useProjects, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { Button, pickPhotoFile, useSessionStore, useViewStore } from '@pcbk/ui';
import { mirrorHorizontal, rotateClockwise } from '../transform';
import { calibrationPhotoSize, formatPhotoDimensionCm } from './calibration-preview';
import { photoEt as text } from './i18n/et';
import { readPhotoView } from './photo-view';
import type { PhotoView } from './photo-view';
import { PhotoSettingsMenu } from './PhotoSettingsMenu';
import { CALIBRATE_TOOL_ID } from './CalibrateTool';
import { queuePhotoImport, usePhotoImportStore } from './photo-import-store';
import './photo-controls.css';

export type PhotoOpenResult = { opened: true } | { opened: false; reason: string };

export interface PhotoOpeners {
  openPhoto(snapshot: Snapshot): PhotoOpenResult;
  openCalibration(snapshot: Snapshot): PhotoOpenResult;
  importPhoto(snapshot: Snapshot, file: File): PhotoOpenResult;
}

function startCalibration() {
  useSessionStore.getState().setToolId(CALIBRATE_TOOL_ID);
}

export function PhotoControls({ openers }: { openers?: Ref<PhotoOpeners> }) {
  const engine = useEngine();
  const projects = useProjects();
  const { doc, sessionId } = useSnapshot((snapshot) => snapshot);
  const rawView = useViewStore((store) => store.modules.photo);
  const photoPeek = useViewStore((store) => store.photoPeek);
  const setPhotoPeek = useViewStore((store) => store.setPhotoPeek);
  const activeView = useViewStore((store) => store.activeView);
  const view = readPhotoView(rawView);
  const [error, setError] = useState<{ sessionId: string; message: string }>();
  const photo = doc.photos.find(({ id }) => id === doc.activePhotoId);
  const photoMm =
    photo && doc.scale.calibrated !== false
      ? calibrationPhotoSize(photo, doc.scale.pxPerMm)
      : undefined;
  const input = useRef<HTMLInputElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const feedback = usePhotoImportStore();
  const importing = feedback.sessionId === sessionId && feedback.busy;
  const endPeek = () => setPhotoPeek(false);

  function importFiles(files: Iterable<File> | ArrayLike<File>): PhotoOpenResult {
    const file = pickPhotoFile(files);
    queuePhotoImport(file, { engine, projects });
    return file ? { opened: true } : { opened: false, reason: text.dropHint };
  }

  function importProblem(snapshot: Snapshot): string | undefined {
    const current = engine.snapshot();
    if (!snapshot.sessionId || current.sessionId !== snapshot.sessionId) return text.sessionChanged;
    if (current.doc.photos.length) return text.photoLimit;
    const { sessionId: pending, busy } = usePhotoImportStore.getState();
    if (pending === current.sessionId && busy) return text.importBusy;
  }

  useImperativeHandle(openers, () => ({
    openPhoto(snapshot) {
      const problem = importProblem(snapshot);
      if (problem) return { opened: false, reason: problem };
      if (!input.current) return { opened: false, reason: text.controlsUnavailable };
      useViewStore.getState().setActiveView('board');
      input.current.click();
      return { opened: true };
    },
    openCalibration(snapshot) {
      if (!snapshot.sessionId || engine.snapshot().sessionId !== snapshot.sessionId) {
        return { opened: false, reason: text.sessionChanged };
      }
      useViewStore.getState().setActiveView('board');
      startCalibration();
      requestAnimationFrame(() => {
        if (
          engine.snapshot().sessionId !== snapshot.sessionId ||
          useViewStore.getState().activeView !== 'board' ||
          useSessionStore.getState().toolId !== CALIBRATE_TOOL_ID
        ) {
          return;
        }
        const canvas = controls.current?.closest('.pcbk-app')?.querySelector('main');
        (canvas?.querySelector<SVGSVGElement>('svg[tabindex="0"]') ?? canvas)?.focus({
          preventScroll: true,
        });
      });
      return { opened: true };
    },
    importPhoto(snapshot, file) {
      const problem = importProblem(snapshot);
      if (problem) return { opened: false, reason: problem };
      useViewStore.getState().setActiveView('board');
      return importFiles([file]);
    },
  }));

  function changeView(change: Partial<PhotoView>) {
    useViewStore.getState().setModuleView('photo', { ...view, ...change });
  }

  function transform(operation: typeof rotateClockwise) {
    if (!photo) return;
    const result = engine.execute('photo.setTransform', {
      id: photo.id,
      transform: operation(photo.transform),
    });
    setError(
      result.ok
        ? undefined
        : {
            sessionId,
            message: result.error.code === 'read_only' ? text.readOnly : text.transformFailed,
          },
    );
  }

  return (
    <div ref={controls} className="pcbk-photo-controls" role="group" aria-label={text.title}>
      {doc.photos.length === 0 && (
        <>
          <Button variant="ghost" disabled={importing} onClick={() => input.current?.click()}>
            {text.add}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png"
            hidden
            disabled={importing}
            onChange={(event) => {
              if (event.currentTarget.files?.length) {
                importFiles(event.currentTarget.files);
              }
              event.currentTarget.value = '';
            }}
          />
        </>
      )}
      {photo && (
        <>
          <Button
            variant="ghost"
            aria-pressed={!view.visible}
            onClick={() => changeView({ visible: !view.visible })}
          >
            {view.visible ? text.hide : text.show}
          </Button>
          <Button
            variant="ghost"
            title={text.peekHint}
            tabIndex={-1}
            aria-keyshortcuts="S"
            aria-pressed={photoPeek}
            disabled={activeView === 'schematic'}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              setPhotoPeek(true);
            }}
            onPointerUp={endPeek}
            onPointerCancel={endPeek}
            onLostPointerCapture={endPeek}
          >
            {text.peek}
          </Button>
          <PhotoSettingsMenu
            key={`${sessionId}:${photo.id}`}
            view={view}
            onViewChange={changeView}
            onRotate={() => transform(rotateClockwise)}
            onMirror={() => transform(mirrorHorizontal)}
          />
        </>
      )}
      <Button
        variant="ghost"
        className="pcbk-photo-scale"
        aria-label={text.calibration.shortcut}
        title={
          photoMm
            ? text.calibration.photoSize(
                formatPhotoDimensionCm(photoMm.width),
                formatPhotoDimensionCm(photoMm.height),
              )
            : undefined
        }
        onClick={startCalibration}
      >
        {doc.scale.calibrated === false ? text.uncalibrated : text.scale(doc.scale.pxPerMm)}
      </Button>
      {error?.sessionId === sessionId && <span role="alert">{error.message}</span>}
      {feedback.sessionId === sessionId && feedback.error && (
        <span role="alert">{feedback.error}</span>
      )}
    </div>
  );
}
