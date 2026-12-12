import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { EngineProvider, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin, newBoardDoc } from '@pcbk/domain';
import { AppShell, Canvas, UiRegistry, useSessionStore, useViewStore } from '@pcbk/ui';
import { FakeEngine, FakeProjects, snapshot } from '../../../client/src/__tests__/fakes';
import { guideEt as text } from './i18n/et';
import { createGuideUi } from './index';
import type { GuideOpeners } from './lessons';
import { PRACTICE_PHOTO_SHA256, practiceBoard } from './practice';

export const componentId = 'cmp_j1';
export const pin = { c: componentId, p: '1', uid: 'pin_j1_1' };
const view = { zoom: 1, pan: { x: 0, y: 0 } };

export function mountGuide(doc: Snapshot['doc']) {
  const engine = new FakeEngine({ ...snapshot(), doc });
  const execute = vi.spyOn(engine, 'execute');
  const opened = () => ({ opened: true }) as const;
  const recordShortCheck: NonNullable<GuideOpeners['recordShortCheck']> = (dispatch, values) =>
    dispatch('measurements.add', {
      ...values,
      mode: 'continuity',
      id: 'm_short',
      takenAt: '2026-01-01T10:00:00.000Z',
    });
  const openers = {
    recordShortCheck,
    openPhoto: vi.fn(opened),
    openCalibration: vi.fn(opened),
    importPhoto: vi.fn(opened),
    openLibrary: vi.fn(() => true),
    photoDigest: vi.fn(async (id: string) => (id === 'photo_led' ? PRACTICE_PHOTO_SHA256 : null)),
  };
  const registry = new UiRegistry([
    {
      id: 'fixture',
      title: 'Katse',
      navigatorTabs: [
        {
          id: 'library',
          title: 'Teek',
          render: () => (
            <input
              aria-label="Otsing"
              onKeyDown={(event) => {
                if (event.key !== 'Escape' || !event.currentTarget.value) return;
                event.currentTarget.value = '';
                event.preventDefault();
              }}
            />
          ),
        },
        { id: 'components', title: 'Komponendid', render: () => <p>Katse loend</p> },
      ],
      contextPinned: [
        {
          id: 'fixture.measure',
          order: 0,
          useVisible: () =>
            useSessionStore((state) => state.selection.items.some((item) => item.kind === 'pin')),
          render: () => <h2>Katse Mõõda</h2>,
        },
      ],
      contextSections: [
        {
          id: 'fixture.properties',
          order: 0,
          appliesTo: ['component', 'pin'],
          render: () => <p>Katse omadused</p>,
        },
      ],
      selectionKinds: ['component', 'pin'].map((kind) => ({
        kind,
        label: () => 'J1',
        exists: (current: Snapshot) => current.doc.components.some(({ id }) => id === componentId),
      })),
    },
    createGuideUi(openers),
  ]);
  const layers = registry.canvasLayers();
  const paletteActions = registry.paletteActions();
  function Board() {
    const current = useSnapshot((value) => value);
    return (
      <Canvas
        layers={layers}
        paletteActions={paletteActions}
        tools={[]}
        view={view}
        sceneTransform="none"
        onViewChange={() => {}}
        snapshot={current}
        execute={execute}
      />
    );
  }
  const { container } = render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell
        registry={registry}
        canvas={<Board />}
        onRetrySave={() => {}}
        onSaveElsewhere={() => {}}
        onCopyAndReload={() => {}}
        onExportDiagnostics={() => {}}
      />
    </EngineProvider>,
  );
  const svg = container.querySelector('main svg[tabindex="0"]')!;
  return { engine, openers, execute, svg, layers };
}

export function lesson() {
  return within(screen.getByRole('region', { name: text.nextLesson }));
}
export function click(panel: ReturnType<typeof within>, name: string | RegExp) {
  fireEvent.click(panel.getByRole('button', { name }));
}
export function header() {
  return lesson().getByRole('button', { name: /^Õpetaja · / });
}
export function finishInspection() {
  click(lesson(), 'Kahjustusi ei leidnud');
  next();
}
export function beginGuide() {
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), 'Kinnitan');
}

export function skipToShortCheck() {
  beginGuide();
  for (let i = 0; i < 4; i++) next();
}

export function unmountGuide() {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
}

export async function enterGroundLesson() {
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), text.confirm);
  next();
  next();
  next();
  await lesson().findByText(practiceBoard.story);
  next();
  next();
}
export function selectPin(id = pin.p) {
  act(() =>
    useSessionStore.getState().setSelection({
      items: [{ kind: 'pin', id, componentId }],
    }),
  );
}
export function next() {
  click(lesson(), text.nextLesson);
}

export const minus = { c: componentId, p: '2', uid: 'pin_j1_2' };
export const testPoint = { c: 'u1', p: '1', uid: 'pin_u1_1' };
export const connectorBoard = {
  footprint: 'dc_jack' as const,
  params: {},
  center: { x: 200, y: 120 },
  side: 'top' as const,
  rotationDeg: 0,
  scaleX: 1,
  scaleY: 1,
  customPads: {},
};

export function withConnector(doc: ReturnType<typeof newBoardDoc>) {
  doc.photos.push({
    id: 'photo',
    name: 'Oma plaat.png',
    widthPx: 1200,
    heightPx: 760,
    side: 'top',
    transform: 'none',
  });
  doc.activePhotoId = 'photo';
  doc.scale.calibrated = true;
  doc.components.push({
    id: componentId,
    ref: 'J1',
    kind: 'connector',
    marking: '',
    value: '',
    note: '',
    dnp: false,
    identified: true,
    pins: [
      { id: pin.p, uid: pin.uid, name: '+', nc: false },
      { id: minus.p, uid: minus.uid, name: '−', nc: false },
    ],
    board: connectorBoard,
  });
  return doc;
}

export function docWithConnector(createDoc: typeof newBoardDoc) {
  return withConnector(createDoc('Katseplaat'));
}

export function addKeyPoint(doc: ReturnType<typeof newBoardDoc>) {
  doc.components.push({
    ...doc.components[0]!,
    id: testPoint.c,
    ref: 'U1',
    kind: 'ic',
    pins: [{ id: testPoint.p, uid: testPoint.uid, name: 'VIN', nc: false }],
    board: { ...connectorBoard, center: { x: 400, y: 120 } },
  });
}

export function reading(id: string, at: MeasuredPin, ref: MeasuredPin, beep: boolean) {
  return {
    id,
    at,
    ref,
    mode: 'continuity' as const,
    source: 'beep_mode' as const,
    power: 'off' as const,
    atLabel: at.uid,
    refLabel: ref.uid,
    takenAt: '2026-01-01T10:00:00.000Z',
    beep,
  };
}

export function connection(id: string, at: MeasuredPin, ref: MeasuredPin) {
  return {
    id,
    a: { pin: { c: at.c, p: at.p } },
    b: { pin: { c: ref.c, p: ref.p } },
    basis: 'visual' as const,
  };
}
