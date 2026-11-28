import type { Vec2 } from '@pcbk/domain';
import { screenBoxesOverlap, screenToSceneVector } from '@pcbk/ui';
import type { LabelObstacle, SceneTransform } from '@pcbk/ui';

interface ReadingPlacementInput {
  at: Vec2;
  half: Vec2;
  cornerRadius?: number;
  textSize: number;
  radius: number | { bounds: number; along: (direction: Vec2) => number };
  labelOffset: number;
  directionFromBody: Vec2;
  obstacles: readonly LabelObstacle[];
  placed: readonly LabelObstacle[];
  transform: SceneTransform;
}

export interface ReadingPlacement {
  box: LabelObstacle;
  offset: Vec2;
  textAnchor: 'start' | 'end';
  leader?: { start: Vec2; end: Vec2 };
}

/** Choose screen-aligned candidates in a fixed order; never move a component label. */
export function placeReadingLabel({
  at,
  half,
  cornerRadius = 0,
  textSize,
  radius,
  labelOffset,
  directionFromBody,
  obstacles,
  placed,
  transform,
}: ReadingPlacementInput): ReadingPlacement {
  const { x, y } = directionFromBody;
  const isLeft = x < 0;
  const onSide = Math.abs(x) >= Math.abs(y);
  const outward = (onSide ? x : y) < 0 ? -1 : 1;
  const directions = [
    [onSide ? outward : 0, onSide ? 0 : outward],
    [onSide ? -outward : 0, onSide ? 0 : -outward],
    [isLeft ? -1 : 1, -1],
    [isLeft ? 1 : -1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  // Retain the diagonal distances. On the pin axis, measure the same gap from the actual pad edge.
  const axis = screenToSceneVector(transform, { x: onSide ? 1 : 0, y: onSide ? 0 : 1 });
  const alignedOffset =
    typeof radius === 'number' ? labelOffset : labelOffset - radius.bounds + radius.along(axis);
  let fallback: ReadingPlacement | undefined;
  for (let ring = 0; ring <= 3; ring++) {
    for (const [side, vertical] of directions) {
      const aligned = side === 0 || vertical === 0;
      const distance = (aligned ? alignedOffset : labelOffset) + ring * textSize;
      const offset = {
        x: side === 0 ? -half.x : side * distance,
        y: vertical * (distance + (side === 0 ? half.y : 0)),
      };
      const center = { x: side * (distance + half.x), y: offset.y };
      const delta = screenToSceneVector(transform, center);
      const candidate: ReadingPlacement = {
        box: {
          owner: 'measurements.reading',
          center: { x: at.x + delta.x, y: at.y + delta.y },
          half,
        },
        offset,
        textAnchor: side < 0 ? 'end' : 'start',
      };
      fallback ??= candidate;
      if (
        [...obstacles, ...placed].some((box) => screenBoxesOverlap(candidate.box, box, transform))
      )
        continue;
      if (ring > 0 || !aligned) {
        // A rounded rectangle expands its inset core by the corner radius in every direction.
        const core = {
          x: Math.max(
            center.x - half.x + cornerRadius,
            Math.min(0, center.x + half.x - cornerRadius),
          ),
          y: Math.max(
            center.y - half.y + cornerRadius,
            Math.min(0, center.y + half.y - cornerRadius),
          ),
        };
        const length = Math.hypot(core.x, core.y);
        const direction = screenToSceneVector(transform, {
          x: core.x / length,
          y: core.y / length,
        });
        const distanceToPad = typeof radius === 'number' ? radius : radius.along(direction);
        const distanceToLabel = length - cornerRadius;
        candidate.leader = {
          start: { x: at.x + direction.x * distanceToPad, y: at.y + direction.y * distanceToPad },
          end: { x: at.x + direction.x * distanceToLabel, y: at.y + direction.y * distanceToLabel },
        };
      }
      return candidate;
    }
  }
  return fallback!;
}
