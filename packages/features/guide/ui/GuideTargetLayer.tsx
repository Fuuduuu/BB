import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { bodyOutline } from '@pcbk/domain/geometry';
import { monoLabelHalf, sceneTextMatrix, useSceneTransform } from '@pcbk/ui';
import type { LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import { findTargetPad } from './lessons';

const amber = 'var(--frame-active)';
const underlay = 'var(--frame)';

function MarkLabel({
  at,
  zoom,
  label,
  confirmation = false,
}: {
  at: Vec2;
  zoom: number;
  label: string;
  confirmation?: boolean;
}) {
  const transform = useSceneTransform();
  const half = monoLabelHalf(label, 11, 1);
  return (
    <g transform={sceneTextMatrix(transform, at)}>
      <g transform={`translate(${at.x} ${at.y}) scale(${1 / zoom})`}>
        <rect
          x={0}
          y={-21}
          width={half.x * 2 + 12}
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
        zoom={zoom}
        label={label}
        confirmation={confirmation}
      />
    </g>
  );
}
