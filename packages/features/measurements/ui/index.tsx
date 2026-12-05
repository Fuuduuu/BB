import { useEffect } from 'react';
import { useEngine } from '@pcbk/client';
import type { IdGen } from '@pcbk/contracts';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import type { ContextMenuItemSpec, KeySpec, UiModule } from '@pcbk/ui';
import { BeepHint, createBeepToolSpec } from './BeepTool';
import { resetBeepTool } from './beep-store';
import { contactFromSelection } from './contacts';
import { measureEt } from './i18n/et';
import { READING_LABELS_LAYER } from './layers/ReadingLabels';
import { MeasureAgain } from './MeasureAgain';
import { MeasureBlock } from './MeasureBlock';
import { measureShortcutHints } from './measure-shortcuts';
import { MeasurementList } from './MeasurementList';
import { isSuspect } from './measurement-filters';
import { useMeasureStore } from './measure-store';
import { pickRefToolSpec } from './PickRefTool';
import { PinMeasurements } from './PinMeasurements';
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
  useViewStore.getState().setContextOpen(true);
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
    canvasLayers: [READING_LABELS_LAYER],
    schematicLayers: [SCHEMATIC_MEASUREMENT_MARKS_LAYER],
    onSessionReset() {
      useMeasureStore.getState().reset();
      resetBeepTool();
    },
  };
}
