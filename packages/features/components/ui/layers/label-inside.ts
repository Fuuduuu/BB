import type { Vec2 } from '@pcbk/domain';
import { screenToSceneVector } from '@pcbk/ui';
import type { SceneTransform } from '@pcbk/ui';
import type { ScreenBox } from './obstacle-grid';

interface InsideGeometry {
  body: ScreenBox | undefined;
  center: Vec2;
  obstacles: readonly ScreenBox[];
  outline: readonly Vec2[];
}

interface LabelExtents {
  halfWidth: number;
  top: number;
  bottom: number;
}

function bodyContains(outline: readonly Vec2[], point: Vec2): boolean {
  // Footprint body outlines are convex. A point must be on the same side of every edge.
  let previous = outline[outline.length - 1]!;
  let direction = 0;
  for (const next of outline) {
    const cross =
      (next.x - previous.x) * (point.y - previous.y) -
      (next.y - previous.y) * (point.x - previous.x);
    if (cross !== 0) {
      const side = Math.sign(cross);
      if (direction && direction !== side) return false;
      direction = side;
    }
    previous = next;
  }
  return direction !== 0;
}

export function fittedLabel(
  { body, center, obstacles, outline }: InsideGeometry,
  extents: LabelExtents,
  zoom: number,
  transform: SceneTransform,
) {
  if (!body) return;
  const margin = 2 / zoom;
  if (
    2 * (extents.halfWidth + margin) > body.right - body.left ||
    extents.bottom - extents.top + 2 * margin > body.bottom - body.top
  )
    return;

  const x = (body.left + body.right) / 2;
  const y = (body.top + body.bottom) / 2;
  const halfWidth = extents.halfWidth + margin;
  const halfHeight = (extents.bottom - extents.top) / 2 + margin;
  const left = x - halfWidth;
  const right = x + halfWidth;
  const top = y - halfHeight;
  const bottom = y + halfHeight;
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  if (!corners.every((corner) => bodyContains(outline, screenToSceneVector(transform, corner))))
    return;
  if (
    obstacles.some(
      (pad) =>
        pad !== body &&
        pad.left < right &&
        pad.right > left &&
        pad.top < bottom &&
        pad.bottom > top,
    )
  )
    return;

  const offset = screenToSceneVector(transform, {
    x: x - center.x,
    y: y - (extents.top + extents.bottom) / 2 - center.y,
  });
  return { offset, extents };
}
