import { cloneElement, useMemo } from 'react';
import type { ComponentProps, ReactElement } from 'react';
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
type ShapeProps = ComponentProps<typeof ComponentShape>;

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
  const {
    components,
    scale: { pxPerMm },
  } = snapshot.doc;
  const labels =
    kind === 'labels' ? componentLabelPlacements(snapshot.doc, zoom, sceneTransform) : undefined;
  const { shapes, indexById } = useMemo(() => {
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
    const shapes: ReactElement<ShapeProps>[] = [];
    const indexById = new Map<string, number>();
    for (const component of components) {
      if (!component.board) continue;
      indexById.set(component.id, shapes.length);
      shapes.push(
        <ComponentShape
          key={component.id}
          kind={kind}
          component={component as ShapeProps['component']}
          pxPerMm={pxPerMm}
          zoom={zoom}
          selected={kind === 'bodies' && selected.has(component.id)}
          selectedPinId={kind === 'pins' ? (selectedPins.get(component.id) ?? null) : null}
          dx={0}
          dy={0}
          labelDx={0}
          labelDy={0}
          label={labels?.get(component.id)}
          padStyles={padStyles?.get(component.id)}
        />,
      );
    }
    return { shapes, indexById };
  }, [components, kind, labels, padStyles, pxPerMm, selection, zoom]);

  // Keep the same elements and drawing order for components untouched by the preview.
  let previewShapes = shapes;
  function replaceShape(index: number, props: Partial<ShapeProps>) {
    if (previewShapes === shapes) previewShapes = shapes.slice();
    previewShapes[index] = cloneElement(shapes[index]!, props);
  }
  const translation = preview?.owner === 'select' ? (preview.data as TranslatePreviewData) : null;
  if (translation && (translation.dx || translation.dy)) {
    const { dx, dy, items } = translation;
    for (const item of items) {
      const index = item.kind === 'component' ? indexById.get(item.id) : undefined;
      if (index !== undefined) replaceShape(index, { dx, dy });
    }
  }
  const labelPreview =
    kind === 'labels' && preview?.owner === LABEL_DRAG_OWNER
      ? (preview.data as LabelPreview)
      : null;
  if (labelPreview) {
    const index = indexById.get(labelPreview.id);
    if (index !== undefined)
      replaceShape(index, { labelDx: labelPreview.dx, labelDy: labelPreview.dy });
  }
  const scaleDrag = preview?.owner === SCALE_DRAG_OWNER ? readScaleDrag(preview.data) : null;
  if (scaleDrag) {
    const index = indexById.get(scaleDrag.componentId);
    if (index !== undefined) {
      const { component } = shapes[index]!.props;
      const board = previewBoardScale(component.board, component.id, scaleDrag, pxPerMm);
      if (board !== component.board) replaceShape(index, { component: { ...component, board } });
    }
  }
  const placePreview =
    kind === 'bodies' && preview?.owner === PLACE_TOOL_ID
      ? (preview.data as PlacePreviewData)
      : null;

  return (
    <g data-layer={`components.${kind}`} pointerEvents="none">
      {previewShapes}
      {placePreview && <PlacementGhost data={placePreview} pxPerMm={pxPerMm} zoom={zoom} />}
    </g>
  );
}
