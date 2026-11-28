import { memo } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { BoardPlacement } from '@pcbk/domain';
import { footprintGeometry } from '@pcbk/domain/footprints';
import { boardPads, bodyMarks, bodyOutline, padToBoard } from '@pcbk/domain/geometry';
import { SceneText, screenToSceneVector, useSceneTransform } from '@pcbk/ui';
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

function Body({
  board,
  pxPerMm,
  zoom,
  selected,
  identified,
  dnp,
}: {
  board: BoardPlacement;
  pxPerMm: number;
  zoom: number;
  selected: boolean;
  identified: boolean;
  dnp: boolean;
}) {
  const sceneTransform = useSceneTransform();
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
      ? screenToSceneVector(sceneTransform, {
          x: bounds.right - Math.min(badgeRadius, (bounds.right - bounds.left) / 2),
          y: bounds.top + Math.min(badgeRadius, (bounds.bottom - bounds.top) / 2),
        })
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
  return (
    <g data-component={component.id} transform={transform}>
      {pads.map(({ pinId, at, halfPx, angleDeg, shape }, index) => {
        const pin = pins.get(pinId)!;
        const props = {
          pin,
          x: at.x,
          y: at.y,
          halfPx: { x: Math.max(halfPx.x, 2.5 / zoom), y: Math.max(halfPx.y, 2.5 / zoom) },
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
          <PinLabels key={key} {...props} />
        );
      })}
      {kind === 'labels' && label && (
        <Labels component={component} label={label} zoom={zoom} dx={labelDx} dy={labelDy} />
      )}
    </g>
  );
});
