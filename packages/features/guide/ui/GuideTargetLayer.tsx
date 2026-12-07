import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { bodyOutline } from '@pcbk/domain/geometry';
import {
  monoLabelHalf,
  sceneTextMatrix,
  screenToSceneVector,
  useMarkLabelPlacement,
  useSceneTransform,
} from '@pcbk/ui';
import type { MarkLabelRequest } from '@pcbk/ui';
import type { LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import { findTargetPad } from './lessons';

const amber = 'var(--frame-active)';
const underlay = 'var(--frame)';

function MarkLabel({
  at,
  zoom,
  label,
  anchor,
  placementKey,
  shape,
  confirmation = false,
}: {
  at: Vec2;
  zoom: number;
  label: string;
  anchor: MarkLabelRequest['anchor'];
  placementKey: string;
  shape: MarkLabelRequest['shape'];
  confirmation?: boolean;
}) {
  const transform = useSceneTransform();
  const width = monoLabelHalf(label, 11, 1).x * 2 + 12;
  const horizontal = screenToSceneVector(transform, { x: 1, y: 0 });
  const vertical = screenToSceneVector(transform, { x: 0, y: 1 });
  const { half } = anchor;
  const placement = useMarkLabelPlacement({
    key: placementKey,
    kind: 'guide',
    anchor: {
      center: anchor.center,
      half: {
        x: Math.abs(horizontal.x) * half.x + Math.abs(horizontal.y) * half.y,
        y: Math.abs(vertical.x) * half.x + Math.abs(vertical.y) * half.y,
      },
    },
    shape,
    sizePx: { x: width + 1, y: 21 },
    zoom,
  });
  const textOffset = screenToSceneVector(transform, { x: 0.5 / zoom, y: 21.5 / zoom });
  const origin = placement
    ? { x: placement.at.x + textOffset.x, y: placement.at.y + textOffset.y }
    : at;
  return (
    <>
      {placement?.leader && (
        <line
          data-marker-leader="guide"
          x1={placement.leader.from.x}
          y1={placement.leader.from.y}
          x2={placement.leader.to.x}
          y2={placement.leader.to.y}
          stroke={amber}
          strokeWidth={1}
          strokeDasharray={placement.leader.dash}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <g transform={sceneTextMatrix(transform, origin)}>
        <g transform={`translate(${origin.x} ${origin.y}) scale(${1 / zoom})`}>
          <rect
            data-marker-label="guide"
            x={0}
            y={-21}
            width={width}
            height={20}
            rx={4}
            fill={confirmation ? underlay : amber}
            stroke={confirmation ? amber : underlay}
          />
          <text
            x={7}
            y={-11}
            dominantBaseline="central"
            fontFamily="var(--f-mono)"
            fontSize={11}
            fontWeight={600}
            fill={confirmation ? amber : 'var(--frame-active-ink)'}
            style={{ textTransform: 'uppercase' }}
          >
            {label}
          </text>
        </g>
      </g>
    </>
  );
}

export function GuideTargetLayer({
  snapshot,
  target,
  zoom,
  mark = 'target',
}: {
  snapshot: Snapshot;
  target: LessonTarget;
  zoom: number;
  mark?: 'area' | 'target' | 'confirm';
}) {
  if (target.kind === 'pair') {
    const pins =
      mark === 'area' && target.ref.c === target.at.c ? [target.ref] : [target.ref, target.at];
    return pins.map((pin) => (
      <GuideTargetLayer
        key={pin.uid}
        snapshot={snapshot}
        target={{ kind: 'pin', pin }}
        zoom={zoom}
        mark={mark}
      />
    ));
  }
  if (target.kind !== 'pin' && target.kind !== 'component') return null;
  const componentId = target.kind === 'pin' ? target.pin.c : target.id;
  const component = snapshot.doc.components.find(({ id }) => id === componentId);
  if (!component?.board) return null;
  const dashed = `${5 / zoom} ${3 / zoom}`;
  if (mark === 'area') {
    if (
      target.kind === 'pin' &&
      !component.pins.some(({ id, uid }) => id === target.pin.p && uid === target.pin.uid)
    )
      return null;
    const points = bodyOutline(component.board, snapshot.doc.scale.pxPerMm);
    if (!points.length) return null;
    const xs = points.map(({ x }) => x);
    const ys = points.map(({ y }) => y);
    const pad = 5 / zoom;
    const x = Math.min(...xs) - pad;
    const y = Math.min(...ys) - pad;
    const box = {
      x,
      y,
      width: Math.max(...xs) + pad - x,
      height: Math.max(...ys) + pad - y,
      rx: 5 / zoom,
    };
    return (
      <g data-layer="guide.target" data-mark={mark} pointerEvents="none">
        <rect {...box} fill={amber} fillOpacity={0.12} stroke={underlay} strokeWidth={4 / zoom} />
        <rect {...box} fill="none" stroke={amber} strokeWidth={2 / zoom} strokeDasharray={dashed} />
        <MarkLabel
          at={{ x, y: y - 3 / zoom }}
          placementKey={`guide:area:${component.id}`}
          anchor={{
            center: { x: x + box.width / 2, y: y + box.height / 2 },
            half: { x: box.width / 2 + 2 / zoom, y: box.height / 2 + 2 / zoom },
          }}
          shape="box"
          zoom={zoom}
          label={`${text.searchArea} · ${component.ref}`}
        />
      </g>
    );
  }
  if (target.kind !== 'pin') return null;
  const pad = findTargetPad(snapshot, target);
  if (!pad) return null;
  const ring = { cx: pad.at.x, cy: pad.at.y, r: pad.radiusPx + 4 / zoom, fill: 'none' };
  const confirmation = mark === 'confirm';
  const label = `${confirmation ? text.confirmTarget : text.lessonTarget} · ${component.ref}.${target.pin.p}`;
  return (
    <g data-layer="guide.target" data-mark={mark} pointerEvents="none">
      <circle {...ring} stroke={underlay} strokeWidth={6 / zoom} />
      <circle
        {...ring}
        stroke={amber}
        strokeWidth={3 / zoom}
        strokeDasharray={confirmation ? dashed : undefined}
      />
      <MarkLabel
        at={{ x: pad.at.x + ring.r + 4 / zoom, y: pad.at.y - ring.r }}
        placementKey={`guide:${mark}:${target.pin.uid}`}
        anchor={{ center: pad.at, half: { x: ring.r + 3 / zoom, y: ring.r + 3 / zoom } }}
        shape="circle"
        zoom={zoom}
        label={label}
        confirmation={confirmation}
      />
    </g>
  );
}
