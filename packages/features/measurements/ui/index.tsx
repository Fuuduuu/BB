import { useEffect } from 'react';
import { useEngine } from '@pcbk/client';
import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { ContextMenuItemSpec, KeySpec, UiModule } from '@pcbk/ui';
import { BEEP_TOOL_ID, BeepHint, createBeepToolSpec } from './BeepTool';
import { probePosition, type ProbeView } from './beep-probe-position';
import { resetBeepTool, startBeepAnchor, startBeepPair, useBeepStore } from './beep-store';
import { contactFromSelection, resolveContact } from './contacts';
import { measureEt } from './i18n/et';
import { READING_LABELS_LAYER } from './layers/ReadingLabels';
import { MeasureAgain } from './MeasureAgain';
import { MeasureBlock } from './MeasureBlock';
import { measureShortcutHints } from './measure-shortcuts';
import { MeasurementList } from './MeasurementList';
import { isSuspect } from './measurement-filters';
import { useMeasureStore } from './measure-store';
import { PICK_REF_TOOL_ID, pickRefToolSpec } from './PickRefTool';
import { PinMeasurements } from './PinMeasurements';
import { ProbeMarks } from './ProbeRows';
import { SCHEMATIC_MEASUREMENT_MARKS_LAYER } from './schematic-measurement-marks-layer';

function useMeasureVisible(): boolean {
  const engine = useEngine();
  useEffect(
    () =>
      useSessionStore.subscribe((current, previous) => {
        if (current.selection === previous.selection) return;
        const snapshot = engine.snapshot();
        if (current.sessionId !== snapshot.sessionId) return;
        const at = contactFromSelection(snapshot, current.selection);
        if (at) useMeasureStore.getState().setMeasureAt(at);
      }),
    [engine],
  );
  return useMeasureStore((state) => state.measureAt !== null);
}

const focusMeasurement: KeySpec['run'] = (api, selection) => {
  const store = useMeasureStore.getState();
  const at = contactFromSelection(api.snapshot(), selection);
  if (at) store.setMeasureAt(at);
  else if (!store.measureAt) return false;
  useViewStore.getState().openSelected();
  store.requestFocus();
  return true;
};

const measureKey: KeySpec = {
  id: 'measurements.focus',
  key: 'M',
  title: measureEt.title,
  run: focusMeasurement,
};

const measureMenuItem: ContextMenuItemSpec = {
  id: measureKey.id,
  appliesTo: ['pin'],
  order: 10,
  label: () => measureEt.title,
  shortcut: { key: measureKey.key },
  run: focusMeasurement,
};

export function openBeepAnchor(snapshot: Snapshot, ref: MeasuredPin): boolean {
  const session = useSessionStore.getState();
  if (session.sessionId !== snapshot.sessionId || !resolveContact(snapshot, ref)) return false;

  session.setToolId(BEEP_TOOL_ID);
  startBeepAnchor(ref);
  return true;
}

export function openMeasurement(
  snapshot: Snapshot,
  {
    at,
    ref,
    mode,
  }: { at: MeasuredPin; ref: MeasuredPin; mode: 'continuity' | 'resistance' | 'diode' },
): boolean {
  const session = useSessionStore.getState();
  if (
    (mode !== 'continuity' && mode !== 'resistance' && mode !== 'diode') ||
    session.sessionId !== snapshot.sessionId ||
    at.uid === ref.uid ||
    !resolveContact(snapshot, at) ||
    !resolveContact(snapshot, ref)
  ) {
    return false;
  }

  if (mode !== 'continuity') {
    if (session.toolId === BEEP_TOOL_ID || session.toolId === PICK_REF_TOOL_ID) {
      session.setToolId('select');
    }
    useMeasureStore.setState(({ focusTick }) => ({
      measureAt: at,
      blackProbe: ref,
      mode,
      focusTick: focusTick + 1,
    }));
    useViewStore.getState().openSelected();
    return true;
  }

  const view = useViewStore.getState().activeView;
  const targetAt = probePosition(snapshot, at, null, view)?.at ??
    probePosition(snapshot, ref, null, view)?.at ?? { x: 0, y: 0 };
  session.setToolId(BEEP_TOOL_ID);
  startBeepPair(ref, at, targetAt);
  return true;
}

function MeasureProbeLayer({
  snapshot,
  view,
  zoom,
}: {
  snapshot: Snapshot;
  view: ProbeView;
  zoom: number;
}) {
  const open = useViewStore((state) => state.navigatorOpen && state.panelTab === 'selected');
  const at = useMeasureStore((state) => state.measureAt);
  const ref = useMeasureStore((state) => state.blackProbe);
  const beepActive = useSessionStore((state) => state.toolId === BEEP_TOOL_ID);
  const beepOwnsTarget = useBeepStore(
    (state) => state.hideMeasureTarget || Boolean(state.guard?.pin ?? state.target),
  );
  const beepRef = useBeepStore((state) => state.anchor !== null);
  if (!open || !at) return null;
  return (
    <ProbeMarks
      snapshot={snapshot}
      at={beepActive && beepOwnsTarget ? null : at}
      reference={beepActive && beepRef ? null : ref}
      view={view}
      zoom={zoom}
    />
  );
}

type ProbeLayerSpec = NonNullable<UiModule['canvasLayers']>[number];

function measureProbeLayer(view: ProbeView): ProbeLayerSpec {
  return {
    id: 'measurements.probes',
    z: 90,
    render: ({ snapshot, zoom }) => (
      <MeasureProbeLayer snapshot={snapshot} view={view} zoom={zoom} />
    ),
  };
}

export function createMeasurementsUi(ids: IdGen): UiModule {
  return {
    id: 'measurements',
    title: measureEt.list.title,
    navigatorTabs: [
      {
        id: 'measurements',
        title: measureEt.list.title,
        order: 3,
        summary: ({ doc, derived }) =>
          measureEt.summary(
            doc.measurements.length,
            Object.values(derived.measurementVerdicts ?? {}).filter(({ verdict }) =>
              isSuspect(verdict),
            ).length,
          ),
        render: () => <MeasurementList />,
      },
    ],
    contextPinned: [
      {
        id: 'measure',
        order: 0,
        useVisible: useMeasureVisible,
        render: () => <MeasureBlock ids={ids} suggestions={[]} />,
      },
    ],
    contextSections: [
      {
        id: 'pin-measurements',
        appliesTo: ['pin'],
        order: 10,
        render: ({ selection }) => <PinMeasurements selection={selection} />,
      },
      {
        id: 'measurements.measureAgain',
        appliesTo: ['connection'],
        order: 10,
        render: ({ selection }) => <MeasureAgain selection={selection} />,
      },
    ],
    tools: [pickRefToolSpec(), createBeepToolSpec(ids, 'board')],
    schematicTools: [pickRefToolSpec(), createBeepToolSpec(ids, 'schematic')],
    bottomBar: [{ id: 'measurements.beep', render: () => <BeepHint /> }],
    keys: [measureKey],
    shortcutHints: measureShortcutHints,
    schematicKeys: [measureKey],
    contextMenu: [measureMenuItem],
    schematicContextMenu: [measureMenuItem],
    canvasLayers: [READING_LABELS_LAYER, measureProbeLayer('board')],
    schematicLayers: [SCHEMATIC_MEASUREMENT_MARKS_LAYER, measureProbeLayer('schematic')],
    onSessionReset() {
      useMeasureStore.getState().reset();
      resetBeepTool();
    },
  };
}
