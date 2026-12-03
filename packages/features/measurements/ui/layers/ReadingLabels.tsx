import { memo, useMemo } from 'react';
import type { Vec2 } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import type { Verdict } from '@pcbk/domain/measure';
import { formatReading } from '@pcbk/domain/measure/reading';
import {
  MONO_ADVANCE_EM,
  SceneText,
  sceneTextMatrix,
  sceneToScreenVector,
  useLabelObstacles,
  useSceneTransform,
} from '@pcbk/ui';
import type { LabelObstacle, LayerSpec, TranslatePreviewData } from '@pcbk/ui';
import { placeReadingLabel } from './reading-placement';
import type { ReadingPlacement } from './reading-placement';

const SCALE_DRAG_OWNER = 'components.scale';

type PadShape = ReturnType<typeof boardPads>[number]['shape'];

interface ReadingLayout {
  key: string;
  componentId: string;
  at: Vec2;
  borderHalf: Vec2;
  cornerRadius: number;
  angleDeg: number;
  shape: PadShape;
  text: string;
  verdict: Verdict;
  placement: ReadingPlacement;
  showText: boolean;
  zoom: number;
}

const PILL_FONT_PX = 11;
const PILL_HEIGHT_PX = 18;
const PILL_PADDING_PX = 8;
const verdictStroke: Record<Verdict, string> = {
  ok: 'var(--ok)',
  low: 'var(--danger)',
  high: 'var(--danger)',
  short: 'var(--warn)',
  none: 'var(--ink-2)',
};

// Find the pad edge along the direction of the leader in board coordinates.
function padRadius(
  direction: Vec2,
  half: Vec2,
  angleDeg: number,
  shape: PadShape,
  cornerRadius: number,
) {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x = Math.abs(cos * direction.x + sin * direction.y);
  const y = Math.abs(-sin * direction.x + cos * direction.y);
  if (shape === 'circle') return 1 / Math.hypot(x / half.x, y / half.y);
  const edge = Math.min(half.x / x, half.y / y);
  const cornerX = half.x - cornerRadius;
  const cornerY = half.y - cornerRadius;
  if (x * edge <= cornerX || y * edge <= cornerY) return edge;
  const projection = cornerX * x + cornerY * y;
  return projection + Math.sqrt(Math.max(0, cornerRadius ** 2 - (cornerX * y - cornerY * x) ** 2));
}

function MeasuredPinBorder({ x, y, layout }: { x: number; y: number; layout: ReadingLayout }) {
  const { borderHalf: half, angleDeg, cornerRadius, shape } = layout;
  const props = {
    'data-measured-pin-border': '',
    fill: 'none',
    stroke: 'var(--ink-2)',
    strokeWidth: 2.5,
    vectorEffect: 'non-scaling-stroke',
  };
  const transform = 'rotate(' + angleDeg + ' ' + x + ' ' + y + ')';
  if (shape === 'circle') {
    return half.x === half.y ? (
      <circle {...props} cx={x} cy={y} r={half.x} />
    ) : (
      <ellipse {...props} cx={x} cy={y} rx={half.x} ry={half.y} transform={transform} />
    );
  }
  return (
    <rect
      {...props}
      x={x - half.x}
      y={y - half.y}
      width={2 * half.x}
      height={2 * half.y}
      rx={cornerRadius}
      transform={transform}
    />
  );
}

const ReadingLabel = memo(function ReadingLabel({
  layout,
  dx,
  dy,
}: {
  layout: ReadingLayout;
  dx: number;
  dy: number;
}) {
  const { at, text, placement, showText, zoom } = layout;
  const transform = useSceneTransform();
  const x = at.x + dx;
  const y = at.y + dy;
  const { offset, textAnchor } = placement;
  const width = 2 * placement.box.half.x;
  const halfHeight = placement.box.half.y;
  const left = x + offset.x - (textAnchor === 'end' ? width : 0);
  return (
    <g>
      <MeasuredPinBorder x={x} y={y} layout={layout} />
      {showText && (
        <>
          {placement.leader && (
            <line
              x1={placement.leader.start.x + dx}
              y1={placement.leader.start.y + dy}
              x2={placement.leader.end.x + dx}
              y2={placement.leader.end.y + dy}
              stroke="var(--ink-2)"
              strokeWidth={1.2}
              vectorEffect="non-scaling-stroke"
            />
          )}
          <g transform={sceneTextMatrix(transform, { x, y })}>
            <rect
              data-reading-pill=""
              data-verdict={layout.verdict}
              x={left}
              y={y + offset.y - halfHeight}
              width={width}
              height={2 * halfHeight}
              rx={halfHeight}
              fill="var(--panel)"
              stroke={verdictStroke[layout.verdict]}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
            <SceneText
              sceneTransform="none"
              x={x}
              y={y}
              dx={offset.x + (textAnchor === 'end' ? -PILL_PADDING_PX : PILL_PADDING_PX) / zoom}
              dy={offset.y}
              textAnchor={textAnchor}
              dominantBaseline="central"
              fontSize={PILL_FONT_PX / zoom}
              fontFamily="var(--f-mono)"
              fill="var(--ink)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {text}
            </SceneText>
          </g>
        </>
      )}
    </g>
  );
});

function ReadingLabels({ snapshot, zoom, preview }: Parameters<LayerSpec['render']>[0]) {
  const transform = useSceneTransform();
  const obstacles = useLabelObstacles();
  const { pxPerMm } = snapshot.doc.scale;
  const textSize = 1.2 * pxPerMm;
  const showText = textSize * zoom >= 8;
  // Committed layout ignores gesture previews: every label retains its chosen pin-relative offset.
  const labels = useMemo<ReadingLayout[]>(() => {
    const placed: LabelObstacle[] = [];
    return snapshot.doc.components.flatMap(({ id, board, pins }) => {
      if (!board) return [];
      const pads = boardPads(
        board,
        pins.map((pin) => pin.id),
        pxPerMm,
      );
      return pins.flatMap(({ id: pinId, uid }) => {
        const reading = snapshot.derived.pinReadings[uid];
        if (!reading) return [];
        const text = formatReading(reading, reading.mode);
        return pads
          .filter((pad) => pad.pinId === pinId)
          .map(({ at, radiusPx, halfPx, angleDeg, shape }, index) => {
            const half = { x: Math.max(halfPx.x, 2.5 / zoom), y: Math.max(halfPx.y, 2.5 / zoom) };
            const shortHalf = Math.min(half.x, half.y);
            const inset = Math.max(0, Math.min(2.5 / zoom, shortHalf - 1.5 / zoom));
            const borderHalf = { x: half.x - inset, y: half.y - inset };
            const cornerRadius = shape === 'oval' ? shortHalf : 0.4 * shortHalf;
            const directionFromBody = sceneToScreenVector(transform, {
              x: at.x - board.center.x,
              y: at.y - board.center.y,
            });
            const boundsRadius = Math.max(radiusPx, 5 / zoom);
            const placement = placeReadingLabel({
              at,
              half: {
                x:
                  ((Array.from(text).length * MONO_ADVANCE_EM * PILL_FONT_PX) / 2 +
                    PILL_PADDING_PX) /
                  zoom,
                y: PILL_HEIGHT_PX / (2 * zoom),
              },
              textSize,
              cornerRadius: PILL_HEIGHT_PX / (2 * zoom),
              radius: {
                bounds: boundsRadius,
                along: (direction) => padRadius(direction, half, angleDeg, shape, cornerRadius),
              },
              labelOffset: boundsRadius + 4 / zoom,
              directionFromBody,
              obstacles,
              placed,
              transform,
            });
            if (showText) placed.push(placement.box);
            return {
              key: `${id}:${pinId}:${index}`,
              componentId: id,
              at,
              borderHalf,
              cornerRadius,
              angleDeg,
              shape,
              text,
              verdict:
                snapshot.derived.measurementVerdicts?.[reading.measurementId]?.verdict ?? 'none',
              placement,
              showText,
              zoom,
            };
          });
      });
    });
  }, [snapshot, zoom, transform, obstacles, pxPerMm, textSize, showText]);
  const stationaryLabels = useMemo(
    () => labels.map((layout) => <ReadingLabel key={layout.key} layout={layout} dx={0} dy={0} />),
    [labels],
  );
  const translation = preview?.owner === 'select' ? (preview.data as TranslatePreviewData) : null;
  // SelectTool puts the hit ID (`componentId:handle`) into the scale preview.
  const scaleHitId =
    preview?.owner === SCALE_DRAG_OWNER ? (preview.data as { id: string }).id : undefined;
  const hiddenId = scaleHitId?.slice(0, scaleHitId.lastIndexOf(':'));
  const translated = new Set(
    translation?.items.filter(({ kind }) => kind === 'component').map(({ id }) => id),
  );

  return (
    <g data-layer="measurements.readings" pointerEvents="none">
      {translation || hiddenId
        ? labels.map((layout, index) => {
            if (layout.componentId === hiddenId) return null;
            return translation && translated.has(layout.componentId) ? (
              <ReadingLabel
                key={layout.key}
                layout={layout}
                dx={translation.dx}
                dy={translation.dy}
              />
            ) : (
              stationaryLabels[index]
            );
          })
        : stationaryLabels}
    </g>
  );
}

export const READING_LABELS_LAYER: LayerSpec = {
  id: 'measurements.readings',
  z: 80,
  previewOwners: ['select', SCALE_DRAG_OWNER],
  render: (props) => <ReadingLabels {...props} />,
};
