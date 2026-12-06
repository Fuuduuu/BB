import type { Snapshot } from '@pcbk/contracts';
import { SceneText } from '@pcbk/ui';
import type { LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import { findTargetPad, isPracticeBoard } from './lessons';

export function GuideTargetLayer({
  snapshot,
  target,
  zoom,
}: {
  snapshot: Snapshot;
  target: LessonTarget;
  zoom: number;
}) {
  const pad = findTargetPad(snapshot, target);
  if (!pad) return null;
  const radius = pad.radiusPx + 4 / zoom;
  return (
    <g data-layer="guide.target" pointerEvents="none">
      <circle
        cx={pad.at.x}
        cy={pad.at.y}
        r={radius}
        fill="none"
        stroke="var(--halo)"
        strokeWidth={4 / zoom}
      />
      <circle
        cx={pad.at.x}
        cy={pad.at.y}
        r={radius}
        fill="none"
        stroke="var(--danger)"
        strokeWidth={2 / zoom}
      />
      <SceneText
        x={pad.at.x}
        y={pad.at.y}
        dx={radius + 4 / zoom}
        dy={-4 / zoom}
        fontSize={12 / zoom}
        fill="var(--ink)"
        stroke="var(--halo)"
        strokeWidth={3 / zoom}
        paintOrder="stroke"
      >
        {isPracticeBoard(snapshot) ? text.practicePin : text.targetPin}
      </SceneText>
    </g>
  );
}
