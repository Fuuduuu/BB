import type { Snapshot } from '@pcbk/contracts';
import type { BoardPlacement } from '@pcbk/domain';
import { footprintGeometry } from '@pcbk/domain/footprints';
import { boardPads, bodyOutline, padToBoard } from '@pcbk/domain/geometry';
import { pinKey } from '@pcbk/domain/rules';
import { useSceneTransform, useSessionStore } from '@pcbk/ui';
import type { LayerSpec, TranslatePreviewData } from '@pcbk/ui';
import { PLACE_TOOL_ID } from '../place-store';
import type { PlacePreviewData } from '../place-store';
import { ComponentShape } from './ComponentShape';
import type { ComponentLayerKind } from './ComponentShape';
import { componentLabelPlacements, LABEL_DRAG_OWNER } from './label-placement';
import { PadOutline } from './PinMarker';
import type { PadStyle } from './PinMarker';
import { previewBoardScale, readScaleDrag, SCALE_DRAG_OWNER } from '../../contract';

export type ComponentPadStyle = (
  snapshot: Pick<Snapshot, 'doc' | 'derived'>,
  memberKey: string,
) => PadStyle | undefined;

type ComponentPadStyles = ReadonlyMap<string, ReadonlyMap<string, PadStyle>>;
type ComponentsLayerProps = Parameters<LayerSpec['render']>[0] & {
  kind: ComponentLayerKind;
  padStyles?: ComponentPadStyles;
};
type LabelPreview = { id: string; dx: number; dy: number };

export function createPadStyleLookup(padStyle: ComponentPadStyle) {
  type Nets = NonNullable<Snapshot['derived']['nets']>;
  const cache = new WeakMap<Snapshot['doc'], WeakMap<Nets, ComponentPadStyles>>();
  return (snapshot: Snapshot): ComponentPadStyles | undefined => {
    const {
      doc,
      derived: { nets },
    } = snapshot;
    if (!nets?.list.length) return;
    let byNets = cache.get(doc);
    if (!byNets) {
      byNets = new WeakMap();
      cache.set(doc, byNets);
    }
    const cached = byNets.get(nets);
    if (cached) return cached;

    const styles = new Map<string, ReadonlyMap<string, PadStyle>>();
    for (const { id, pins, board } of doc.components) {
      if (!board) continue;
      const byPin = new Map<string, PadStyle>();
      for (const { id: pinId } of pins) {
        const style = padStyle(snapshot, pinKey({ c: id, p: pinId }));
        if (style) byPin.set(pinId, style);
      }
      if (byPin.size) styles.set(id, byPin);
    }
    byNets.set(nets, styles);
    return styles;
  };
}

function PlacementGhost({
  data,
  pxPerMm,
  zoom,
}: {
  data: PlacePreviewData;
  pxPerMm: number;
  zoom: number;
}) {
  const placement: BoardPlacement = {
    ...data,
    side: 'top',
    scaleX: 1,
    scaleY: 1,
    customPads: {},
  };
  const geometry = footprintGeometry(data.footprint, data.params);
  if (!geometry) return null;
  const outline = bodyOutline(placement, pxPerMm);
  const pads = boardPads(
    placement,
    geometry.pads.map(({ id }) => id),
    pxPerMm,
  );
  const pin1At = geometry.body.pin1 && padToBoard(placement, geometry.body.pin1, pxPerMm);
  return (
    <g data-placement-ghost pointerEvents="none">
      {outline.length > 0 && (
        <polygon
          points={outline.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill="none"
          stroke="var(--sel)"
          strokeWidth={1.4}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {pads.map(({ pinId, at, halfPx, angleDeg, shape }, index) => (
        <g key={`${pinId}:${index}`} data-pad={pinId}>
          <PadOutline
            x={at.x}
            y={at.y}
            halfPx={{ x: Math.max(halfPx.x, 2.5 / zoom), y: Math.max(halfPx.y, 2.5 / zoom) }}
            angleDeg={angleDeg}
            shape={shape}
            stroke="var(--sel)"
            strokeWidth={1.4}
          />
        </g>
      ))}
      {pin1At && (
        <circle
          data-pin1
          cx={pin1At.x}
          cy={pin1At.y}
          r={Math.max(0.25 * pxPerMm, 2 / zoom)}
          fill="var(--sel)"
        />
      )}
    </g>
  );
}

export function ComponentsLayer({
  kind,
  snapshot,
  zoom,
  preview,
  padStyles,
}: ComponentsLayerProps) {
  const selection = useSessionStore((state) => state.selection);
  const sceneTransform = useSceneTransform();
  const selected = new Set<string>();
  const selectedPins = new Map<string, string>();
  for (const item of selection.items) {
    if (item.kind === 'component') selected.add(item.id);
    if (
      item.kind === 'pin' &&
      item.componentId !== undefined &&
      !selectedPins.has(item.componentId)
    ) {
      selectedPins.set(item.componentId, item.id);
    }
  }

  const translation = preview?.owner === 'select' ? (preview.data as TranslatePreviewData) : null;
  const translated = new Set(
    translation?.items.filter((item) => item.kind === 'component').map((item) => item.id),
  );
  const labelPreview =
    kind === 'labels' && preview?.owner === LABEL_DRAG_OWNER
      ? (preview.data as LabelPreview)
      : null;
  const placePreview =
    kind === 'bodies' && preview?.owner === PLACE_TOOL_ID
      ? (preview.data as PlacePreviewData)
      : null;
  const scaleDrag = preview?.owner === SCALE_DRAG_OWNER ? readScaleDrag(preview.data) : null;
  const { pxPerMm } = snapshot.doc.scale;
  const labels =
    kind === 'labels' ? componentLabelPlacements(snapshot.doc, zoom, sceneTransform) : undefined;

  return (
    <g data-layer={`components.${kind}`} pointerEvents="none">
      {snapshot.doc.components.map((component) => {
        if (!component.board) return null;
        const movement = translated.has(component.id) ? translation : null;
        const labelMovement = labelPreview?.id === component.id ? labelPreview : null;
        const board = previewBoardScale(component.board, component.id, scaleDrag, pxPerMm);
        return (
          <ComponentShape
            key={component.id}
            kind={kind}
            component={
              board === component.board
                ? (component as typeof component & { board: typeof board })
                : { ...component, board }
            }
            pxPerMm={pxPerMm}
            zoom={zoom}
            selected={kind === 'bodies' && selected.has(component.id)}
            selectedPinId={kind === 'pins' ? (selectedPins.get(component.id) ?? null) : null}
            dx={movement?.dx ?? 0}
            dy={movement?.dy ?? 0}
            labelDx={labelMovement?.dx ?? 0}
            labelDy={labelMovement?.dy ?? 0}
            label={labels?.get(component.id)}
            padStyles={padStyles?.get(component.id)}
          />
        );
      })}
      {placePreview && (
        <PlacementGhost data={placePreview} pxPerMm={snapshot.doc.scale.pxPerMm} zoom={zoom} />
      )}
    </g>
  );
}
