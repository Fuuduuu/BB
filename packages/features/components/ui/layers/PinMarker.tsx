import { memo } from 'react';
import type { Pin, Vec2 } from '@pcbk/domain';
import { SceneText } from '@pcbk/ui';

type PinGeometry = {
  x: number;
  y: number;
  halfPx: Vec2;
  angleDeg: number;
  shape: 'rect' | 'circle' | 'oval';
  zoom: number;
};
type PadOutlineProps = Omit<PinGeometry, 'zoom'> & {
  fill?: string;
  fillOpacity?: number;
  stroke: string;
  strokeOpacity?: number;
  strokeWidth: number;
  rounded?: boolean;
};

export type PadStyle = { fill: string; ink: string; conflict: boolean };

export function PadOutline({
  x,
  y,
  halfPx,
  angleDeg,
  shape,
  fill = 'none',
  fillOpacity,
  stroke,
  strokeOpacity,
  strokeWidth,
  rounded = false,
}: PadOutlineProps) {
  const style = {
    fill,
    fillOpacity,
    stroke,
    strokeOpacity,
    strokeWidth,
    vectorEffect: 'non-scaling-stroke',
  };
  const transform = `rotate(${angleDeg} ${x} ${y})`;
  if (shape === 'circle') {
    return halfPx.x === halfPx.y ? (
      <circle cx={x} cy={y} r={halfPx.x} {...style} />
    ) : (
      <ellipse cx={x} cy={y} rx={halfPx.x} ry={halfPx.y} transform={transform} {...style} />
    );
  }
  const shortHalf = Math.min(halfPx.x, halfPx.y);
  const radius = shape === 'oval' ? shortHalf : rounded ? 0.4 * shortHalf : undefined;
  return (
    <rect
      x={x - halfPx.x}
      y={y - halfPx.y}
      width={2 * halfPx.x}
      height={2 * halfPx.y}
      rx={radius}
      transform={transform}
      {...style}
    />
  );
}

type PinMarkerProps = PinGeometry & {
  pin: Readonly<Pin>;
  selected: boolean;
  padStyle?: PadStyle;
  bottom?: boolean;
};

export const PinMarker = memo(function PinMarker({
  pin,
  x,
  y,
  halfPx,
  angleDeg,
  shape,
  zoom,
  selected,
  padStyle,
  bottom,
}: PinMarkerProps) {
  const outline = { x, y, halfPx, angleDeg, shape, rounded: true };
  const style = pin.nc ? undefined : padStyle;
  const expand = (screenPx: number) => ({
    x: halfPx.x + screenPx / zoom,
    y: halfPx.y + screenPx / zoom,
  });
  return (
    <g data-pin={pin.id} opacity={bottom ? 0.7 : undefined}>
      <PadOutline {...outline} stroke="var(--halo)" strokeWidth={4} />
      <PadOutline
        {...outline}
        fill={style?.fill ?? 'var(--pad)'}
        fillOpacity={pin.nc ? 0.2 : style ? undefined : 0.38}
        stroke="var(--pad-edge)"
        strokeOpacity={pin.nc ? 0.4 : style ? undefined : 0.6}
        strokeWidth={1}
      />
      {style?.conflict && (
        <PadOutline {...outline} halfPx={expand(2)} stroke="var(--danger)" strokeWidth={2} />
      )}
      {selected && (
        <PadOutline {...outline} halfPx={expand(3.5)} stroke="var(--sel)" strokeWidth={2} />
      )}
    </g>
  );
});

function NcCross({ x, y, halfPx, angleDeg, zoom, pinId }: PinGeometry & { pinId: string }) {
  const halfLength = Math.max(0.7 * Math.min(halfPx.x, halfPx.y), 3 / zoom);
  const left = x - halfLength;
  const right = x + halfLength;
  const top = y - halfLength;
  const bottom = y + halfLength;
  const geometry = {
    d: `M${left},${top} L${right},${bottom} M${right},${top} L${left},${bottom}`,
    transform: `rotate(${angleDeg} ${x} ${y})`,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke',
  };
  return (
    <>
      <path {...geometry} stroke="var(--halo)" strokeWidth={4} />
      <path {...geometry} data-nc-cross={pinId} stroke="var(--ink-2)" strokeWidth={2} />
    </>
  );
}

export function pinNumberFontSize(pin: Readonly<Pin>, halfPx: Vec2, zoom: number) {
  const shortHalf = Math.min(halfPx.x, halfPx.y);
  return !pin.nc && shortHalf * zoom >= 7 ? Math.max(1.1 * shortHalf, 8 / zoom) : undefined;
}

export const PinLabels = memo(function PinLabels({
  pin,
  x,
  y,
  halfPx,
  angleDeg,
  shape,
  zoom,
  padStyle,
  bottom,
  powerPoint,
}: PinGeometry & {
  pin: Readonly<Pin>;
  padStyle?: PadStyle;
  bottom?: boolean;
  powerPoint?: boolean;
}) {
  const shortHalf = Math.min(halfPx.x, halfPx.y);
  const nameOffset =
    (shape === 'circle' ? Math.max(halfPx.x, halfPx.y) : Math.hypot(halfPx.x, halfPx.y)) + 2 / zoom;
  const screenHalf = shortHalf * zoom;
  const numberSize = pinNumberFontSize(pin, halfPx, zoom);
  if (numberSize === undefined && !pin.nc) return null;
  const textProps = {
    x,
    y,
    fontFamily: 'var(--f-mono)',
    dominantBaseline: 'central' as const,
    style: { fontVariantNumeric: 'tabular-nums' },
  };
  const labels = (
    <>
      {!powerPoint && numberSize !== undefined && (
        <SceneText
          {...textProps}
          fontSize={numberSize}
          fontWeight={500}
          fill={padStyle?.ink ?? 'var(--pad-ink)'}
          textAnchor="middle"
        >
          {pin.id}
        </SceneText>
      )}
      {screenHalf >= (powerPoint ? 7 : 14) && pin.name && (
        <SceneText
          {...textProps}
          dx={nameOffset}
          fontSize={Math.max(shortHalf, 8 / zoom)}
          fill="var(--ink)"
          stroke="var(--halo)"
          strokeWidth={2}
          paintOrder="stroke"
          vectorEffect="non-scaling-stroke"
        >
          {pin.name}
        </SceneText>
      )}
      {pin.nc && (
        <NcCross
          x={x}
          y={y}
          halfPx={halfPx}
          angleDeg={angleDeg}
          shape={shape}
          zoom={zoom}
          pinId={pin.id}
        />
      )}
    </>
  );
  return bottom ? <g opacity={0.7}>{labels}</g> : labels;
});
