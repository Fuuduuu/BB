import { memo, useMemo } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { BoardPlacement, Vec2 } from '@pcbk/domain';
import { footprintGeometry } from '@pcbk/domain/footprints';
import { boardPads, bodyMarks, bodyOutline, padToBoard } from '@pcbk/domain/geometry';
import { SceneText, sceneToScreenVector, screenToSceneVector, useSceneTransform } from '@pcbk/ui';
import type { SceneTransform } from '@pcbk/ui';
import { markPath } from '../mark-path';
import {
  bodyScreenBounds,
  isComponentLabelVisible,
  type ComponentLabelBox,
} from './label-placement';
import { PinLabels, PinMarker, type PadStyle } from './PinMarker';

export type ComponentLayerKind = 'bodies' | 'pins' | 'labels';
type PlacedComponent = Snapshot['doc']['components'][number] & { readonly board: BoardPlacement };

type ComponentShapeProps = {
  kind: ComponentLayerKind;
  component: PlacedComponent;
  pxPerMm: number;
  zoom: number;
  selected: boolean;
  selectedPinId: string | null;
  dx: number;
  dy: number;
  labelDx: number;
  labelDy: number;
  label?: ComponentLabelBox;
  padStyles?: ReadonlyMap<string, PadStyle>;
};

function translation(dx: number, dy: number): string | undefined {
  return dx || dy ? `translate(${dx} ${dy})` : undefined;
}

type PlacedPad = ReturnType<typeof boardPads>[number];

function visiblePadHalf({ x, y }: Vec2, zoom: number): Vec2 {
  const minimum = 2.5 / zoom;
  return { x: Math.max(x, minimum), y: Math.max(y, minimum) };
}

function padExtent(shape: PlacedPad['shape'], half: Vec2, axisX: number, axisY: number): number {
  if (shape === 'circle') return Math.hypot(axisX * half.x, axisY * half.y);
  // PadOutline draws an oval or a rounded rectangle with these same corner radii.
  const corner = Math.min(half.x, half.y) * (shape === 'oval' ? 1 : 0.4);
  return Math.abs(axisX) * (half.x - corner) + Math.abs(axisY) * (half.y - corner) + corner;
}

function badgePosition(
  bounds: { right: number; top: number },
  pads: readonly PlacedPad[],
  zoom: number,
  radius: number,
  transform: SceneTransform,
): Vec2 {
  let { right, top } = bounds;
  for (const { at, halfPx, angleDeg, shape } of pads) {
    const angle = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const axisX = sceneToScreenVector(transform, { x: cos, y: sin });
    const axisY = sceneToScreenVector(transform, { x: -sin, y: cos });
    const center = sceneToScreenVector(transform, at);
    const half = visiblePadHalf(halfPx, zoom);
    right = Math.max(right, center.x + padExtent(shape, half, axisX.x, axisY.x));
    top = Math.min(top, center.y - padExtent(shape, half, axisX.y, axisY.y));
  }
  const offset = 0.7 * radius;
  return screenToSceneVector(transform, { x: right + offset, y: top - offset });
}

function Body({
  board,
  pins,
  pxPerMm,
  zoom,
  selected,
  identified,
  dnp,
}: {
  board: BoardPlacement;
  pins: PlacedComponent['pins'];
  pxPerMm: number;
  zoom: number;
  selected: boolean;
  identified: boolean;
  dnp: boolean;
}) {
  const sceneTransform = useSceneTransform();
  const badgePads = useMemo(
    () =>
      identified
        ? []
        : boardPads(
            board,
            pins.map(({ id }) => id),
            pxPerMm,
          ),
    [board, identified, pins, pxPerMm],
  );
  const outline = bodyOutline(board, pxPerMm);
  if (outline.length === 0) return null;
  const pin1 = footprintGeometry(board.footprint, board.params)?.body.pin1;
  const pin1At = pin1 && padToBoard(board, pin1, pxPerMm);
  const color = selected ? 'var(--sel)' : 'var(--body)';
  const geometry = {
    points: outline.map(({ x, y }) => `${x},${y}`).join(' '),
    strokeDasharray: board.side === 'bottom' ? '4 3' : undefined,
    vectorEffect: 'non-scaling-stroke',
  };
  const marks = bodyMarks(board, pxPerMm).map((mark, index) => ({
    key: `${mark.kind}:${index}`,
    kind: mark.kind,
    filled: mark.filled,
    d: markPath(mark),
  }));
  const bounds = !identified || dnp ? bodyScreenBounds(outline, sceneTransform) : undefined;
  const badgeRadius = 8 / zoom;
  const badge =
    !identified && bounds
      ? badgePosition(bounds, badgePads, zoom, badgeRadius, sceneTransform)
      : undefined;
  const cross =
    dnp && bounds
      ? [
          { x: bounds.left, y: bounds.top },
          { x: bounds.right, y: bounds.bottom },
          { x: bounds.right, y: bounds.top },
          { x: bounds.left, y: bounds.bottom },
        ].map((point) => screenToSceneVector(sceneTransform, point))
      : undefined;
  return (
    <>
      <polygon
        {...geometry}
        fill="var(--panel)"
        fillOpacity={0.62}
        stroke="var(--halo)"
        strokeWidth={4}
      />
      {marks
        .filter(({ kind }) => kind === 'plus' || kind === 'band')
        .map(({ key, kind, d }) => (
          <path
            key={key}
            data-mark-halo={kind}
            d={d}
            vectorEffect={geometry.vectorEffect}
            strokeDasharray={geometry.strokeDasharray}
            fill="none"
            stroke="var(--halo)"
            strokeWidth={3.6}
            strokeLinecap="round"
          />
        ))}
      <polygon {...geometry} fill="none" stroke={color} strokeWidth={1.4} />
      {marks.map(({ key, kind, d, filled }) => (
        <path
          key={key}
          data-mark={kind}
          d={d}
          vectorEffect={geometry.vectorEffect}
          stroke={color}
          strokeDasharray={geometry.strokeDasharray}
          fill={filled ? color : 'none'}
          fillOpacity={filled ? 0.35 : undefined}
          strokeWidth={filled ? 1 : 1.4}
          strokeLinecap={filled ? undefined : 'round'}
        />
      ))}
      {pin1At && (
        <circle
          cx={pin1At.x}
          cy={pin1At.y}
          r={Math.max(0.25 * pxPerMm, 2 / zoom)}
          fill="var(--body)"
          stroke="var(--halo)"
          strokeWidth={3.6}
          paintOrder="stroke"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {cross && (
        <path
          d={cross.map(({ x, y }, index) => `${index % 2 === 0 ? 'M' : 'L'}${x},${y}`).join(' ')}
          fill="none"
          stroke="var(--ink-2)"
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {badge && (
        <>
          <circle cx={badge.x} cy={badge.y} r={badgeRadius} fill="var(--warn)" />
          <SceneText
            x={badge.x}
            y={badge.y}
            fontFamily="var(--f-mono)"
            fontSize={11 / zoom}
            fontWeight={600}
            textAnchor="middle"
            dominantBaseline="central"
            fill="var(--panel)"
          >
            ?
          </SceneText>
        </>
      )}
    </>
  );
}

function Labels({
  component,
  label,
  zoom,
  dx,
  dy,
}: {
  component: PlacedComponent;
  label: ComponentLabelBox;
  zoom: number;
  dx: number;
  dy: number;
}) {
  const { at, textSize, valueAt, valueSize, inside } = label;
  if (!isComponentLabelVisible(textSize, zoom)) return null;
  const textProps = {
    x: at.x,
    fontSize: textSize,
    fontFamily: 'var(--f-mono)',
    textAnchor: 'middle' as const,
    dominantBaseline: 'central' as const,
    fill: 'var(--ink)',
    ...(!inside && {
      stroke: 'var(--halo)',
      strokeWidth: 2,
      paintOrder: 'stroke',
      vectorEffect: 'non-scaling-stroke',
    }),
    style: { fontVariantNumeric: 'tabular-nums' },
  };
  return (
    <g transform={translation(dx, dy)}>
      <SceneText {...textProps} y={at.y} fontWeight={inside ? 600 : undefined}>
        {component.dnp ? (
          <tspan textDecoration="line-through">{component.ref}</tspan>
        ) : (
          component.ref
        )}
      </SceneText>
      {component.value && (
        <SceneText
          {...textProps}
          x={valueAt.x}
          y={valueAt.y}
          fontSize={valueSize}
          fill={inside ? 'var(--ink-2)' : 'var(--ink)'}
        >
          {component.value}
        </SceneText>
      )}
    </g>
  );
}

export const ComponentShape = memo(function ComponentShape({
  kind,
  component,
  pxPerMm,
  zoom,
  selected,
  selectedPinId,
  dx,
  dy,
  labelDx,
  labelDy,
  label,
  padStyles,
}: ComponentShapeProps) {
  const transform = translation(dx, dy);
  if (kind === 'bodies') {
    return (
      <g
        data-component={component.id}
        transform={transform}
        opacity={component.dnp ? 0.4 : undefined}
      >
        <Body
          board={component.board}
          pins={component.pins}
          pxPerMm={pxPerMm}
          zoom={zoom}
          selected={selected}
          identified={component.identified}
          dnp={component.dnp}
        />
      </g>
    );
  }

  const pins = new Map(component.pins.map((pin) => [pin.id, pin]));
  const pads = boardPads(component.board, [...pins.keys()], pxPerMm);
  const pointType = component.board.params.type;
  const powerPoint =
    component.kind === 'wire_point' &&
    (pointType === 'power_plus' || pointType === 'power_minus' || pointType === 'power_other');
  return (
    <g data-component={component.id} transform={transform}>
      {pads.map(({ pinId, at, halfPx, angleDeg, shape }, index) => {
        const pin = pins.get(pinId)!;
        const props = {
          pin,
          x: at.x,
          y: at.y,
          halfPx: visiblePadHalf(halfPx, zoom),
          angleDeg,
          shape,
          zoom,
          padStyle: padStyles?.get(pinId),
          bottom: component.board.side === 'bottom',
        };
        const key = `${pin.uid}:${index}`;
        return kind === 'pins' ? (
          <PinMarker key={key} {...props} selected={pinId === selectedPinId} />
        ) : (
          <PinLabels key={key} {...props} powerPoint={powerPoint} />
        );
      })}
      {kind === 'labels' && label && (
        <Labels component={component} label={label} zoom={zoom} dx={labelDx} dy={labelDy} />
      )}
    </g>
  );
});
