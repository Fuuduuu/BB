import { Fragment, useMemo } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin, Vec2 } from '@pcbk/domain';
import type { PinReading } from '@pcbk/domain/measure';
import { schematicSymbol, snapToSchematicGrid, symbolToSchematic } from '@pcbk/domain/schematic';
import { SceneText, useSessionStore } from '@pcbk/ui';
import type { LayerSpec, TranslatePreviewData } from '@pcbk/ui';
import { measureEt } from './i18n/et';
import { useMeasureStore } from './measure-store';

type Components = Snapshot['doc']['components'];

function pinMarks(
  components: Components,
  readings: Readonly<Record<string, PinReading>>,
  probe: MeasuredPin | null,
) {
  return components.flatMap((component) => {
    const { id, pins, schematic } = component;
    if (!schematic) return [];
    const relevantPins = new Map(
      pins.flatMap(({ id: pinId, uid }) => {
        const black = probe?.c === id && probe.p === pinId && probe.uid === uid;
        const measured = Boolean(readings[uid]);
        return measured || black ? [[pinId, { uid, measured, black }]] : [];
      }),
    );
    if (relevantPins.size === 0) return [];
    return (schematicSymbol(component)?.pins ?? []).flatMap(({ pinId, end }) => {
      const mark = relevantPins.get(pinId);
      return mark
        ? [
            {
              ...mark,
              componentId: id,
              origin: schematic.at,
              at: symbolToSchematic(schematic, end),
            },
          ]
        : [];
    });
  });
}

function previewOffset(origin: Vec2, translation: TranslatePreviewData): Vec2 {
  const moved = snapToSchematicGrid({ x: origin.x + translation.dx, y: origin.y + translation.dy });
  return { x: moved.x - origin.x, y: moved.y - origin.y };
}

function SchematicMeasurementMarks({
  snapshot,
  zoom,
  preview,
}: Parameters<LayerSpec['render']>[0]) {
  const blackProbe = useMeasureStore((state) => state.blackProbe);
  // Piiks has its own active probe anchor.
  const beepActive = useSessionStore((state) => state.toolId === 'measurements.beep');
  const probe = beepActive ? null : blackProbe;
  const { components } = snapshot.doc;
  const { pinReadings } = snapshot.derived;
  const marks = useMemo(
    () => pinMarks(components, pinReadings, probe),
    [components, pinReadings, probe],
  );
  if (marks.length === 0) return null;

  const translation = preview?.owner === 'select' ? (preview.data as TranslatePreviewData) : null;
  const moved = new Set(
    translation?.items.filter(({ kind }) => kind === 'component').map(({ id }) => id),
  );
  return (
    <g data-layer="measurements.schematicMarks" pointerEvents="none" aria-hidden="true">
      {marks.map(({ uid, measured, black, componentId, origin, at }) => {
        const offset =
          translation && moved.has(componentId) ? previewOffset(origin, translation) : undefined;
        const x = at.x + (offset?.x ?? 0);
        const y = at.y + (offset?.y ?? 0);
        return (
          <Fragment key={uid}>
            {measured && (
              <circle
                data-measured-pin={uid}
                cx={x}
                cy={y}
                r={4 / zoom}
                fill="none"
                stroke="var(--ink-2)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {black && (
              <>
                <circle
                  data-black-probe={uid}
                  cx={x}
                  cy={y}
                  r={6 / zoom}
                  fill="none"
                  stroke="var(--bottom)"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
                <SceneText
                  x={x + 9 / zoom}
                  y={y - 5 / zoom}
                  fontSize={12 / zoom}
                  fill="var(--ink)"
                  stroke="var(--halo)"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                  paintOrder="stroke"
                >
                  {measureEt.blackProbe}
                </SceneText>
              </>
            )}
          </Fragment>
        );
      })}
    </g>
  );
}

export const SCHEMATIC_MEASUREMENT_MARKS_LAYER: LayerSpec = {
  id: 'measurements.schematicMarks',
  z: 12,
  previewOwners: ['select'],
  render: (props) => <SchematicMeasurementMarks {...props} />,
};
