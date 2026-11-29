import type { EndRef, Vec2 } from '@pcbk/domain';
import { followSchematicPath, simplifySchematicPath } from '@pcbk/domain/rules';
import { snapToSchematicGrid } from '@pcbk/domain/schematic';
import type { Preview, TranslatePreviewData } from '@pcbk/ui';

export const SCHEMATIC_WAYPOINT_OWNER = 'connections.schematicWaypoint';
export const SCHEMATIC_SEGMENT_OWNER = 'connections.schematicSegment';
export const SCHEMATIC_JUNCTION_OWNER = 'connections.schematicJunction';
export const SCHEMATIC_EDIT_OWNERS = [
  SCHEMATIC_WAYPOINT_OWNER,
  SCHEMATIC_SEGMENT_OWNER,
  SCHEMATIC_JUNCTION_OWNER,
  'select',
];

export const schematicHandleId = (id: string, index: number) => `${id}:${index}`;
export const segmentMidpoint = (a: Vec2, b: Vec2): Vec2 => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const horizontal = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
const samePoint = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;
const snappedOffset = (at: Vec2, { x, y }: Vec2) =>
  snapToSchematicGrid({ x: at.x + x, y: at.y + y });

type Drag = { id: string; dx: number; dy: number };
type Motion =
  | { kind: 'translate'; offsets: Map<string, Vec2> }
  | { kind: 'junction' | 'waypoint' | 'segment'; id: string; delta: Vec2 };

export function schematicEditMotion(
  preview: Preview | null,
  origins: ReadonlyMap<string, Vec2>,
): Motion | undefined {
  if (preview?.owner === 'select') {
    const { items, dx, dy } = preview.data as TranslatePreviewData;
    const offsets = new Map<string, Vec2>();
    for (const { kind, id } of items) {
      const origin = kind === 'component' && origins.get(id);
      if (!origin) continue;
      const next = snappedOffset(origin, { x: dx, y: dy });
      if (!samePoint(next, origin)) offsets.set(id, { x: next.x - origin.x, y: next.y - origin.y });
    }
    return { kind: 'translate', offsets };
  }
  const kind =
    preview?.owner === SCHEMATIC_WAYPOINT_OWNER
      ? 'waypoint'
      : preview?.owner === SCHEMATIC_SEGMENT_OWNER
        ? 'segment'
        : preview?.owner === SCHEMATIC_JUNCTION_OWNER
          ? 'junction'
          : undefined;
  if (!kind || !preview) return;
  const { id, dx, dy } = preview.data as Drag;
  return { kind, id, delta: { x: dx, y: dy } };
}

export function previewSchematicJunction(id: string, at: Vec2, motion?: Motion): Vec2 {
  return motion?.kind === 'junction' && id === motion.id ? snappedOffset(at, motion.delta) : at;
}

export function previewSchematicEnd(end: EndRef, at: Vec2, motion?: Motion): Vec2 {
  if ('junction' in end) return previewSchematicJunction(end.junction, at, motion);
  const offset = motion?.kind === 'translate' && motion.offsets.get(end.pin.c);
  return offset ? { x: at.x + offset.x, y: at.y + offset.y } : at;
}

function elbow(a: Vec2, b: Vec2, horizontalFirst: boolean): Vec2[] {
  if (a.x === b.x || a.y === b.y) return [];
  return [horizontalFirst ? { x: b.x, y: a.y } : { x: a.x, y: b.y }];
}

function align(at: Vec2, target: Vec2, alongHorizontal: boolean): Vec2 {
  return alongHorizontal ? { x: at.x, y: target.y } : { x: target.x, y: at.y };
}

export function moveSchematicWaypoint(
  path: readonly Vec2[],
  waypoint: number,
  delta: Vec2,
): readonly Vec2[] {
  const index = waypoint + 1;
  const before = path[index - 1];
  const at = path[index];
  const after = path[index + 1];
  if (!before || !at || !after) return path;
  const moved = snappedOffset(at, delta);
  if (samePoint(at, moved)) return path;
  const incomingHorizontal = horizontal(before, at);
  const outgoingHorizontal = horizontal(at, after);
  const first = index === 1 ? before : align(before, moved, incomingHorizontal);
  const last = index === path.length - 2 ? after : align(after, moved, outgoingHorizontal);
  const prior = path[index - 2];
  const next = path[index + 2];
  return simplifySchematicPath([
    ...path.slice(0, index - 1),
    ...(prior ? elbow(prior, first, horizontal(prior, before)) : []),
    first,
    ...elbow(first, moved, !incomingHorizontal),
    moved,
    ...elbow(moved, last, outgoingHorizontal),
    last,
    ...(next ? elbow(last, next, !horizontal(after, next)) : []),
    ...path.slice(index + 2),
  ]);
}

export function moveSchematicSegment(
  path: readonly Vec2[],
  index: number,
  delta: Vec2,
): readonly Vec2[] {
  const a = path[index];
  const b = path[index + 1];
  if (!a || !b) return path;
  const alongHorizontal = horizontal(a, b);
  const perpendicular = alongHorizontal ? 'y' : 'x';
  if (delta[perpendicular] === 0) return path;
  const moved = snappedOffset(a, delta);
  const first = align(a, moved, alongHorizontal);
  const last = align(b, moved, alongHorizontal);
  if (samePoint(first, a) && samePoint(last, b)) return path;
  const prior = path[index - 1];
  const next = path[index + 2];
  return simplifySchematicPath([
    ...(prior ? path.slice(0, index) : [a]),
    ...(prior ? elbow(prior, first, horizontal(prior, a)) : []),
    first,
    last,
    ...(next ? elbow(last, next, !horizontal(b, next)) : []),
    ...(next ? path.slice(index + 2) : [b]),
  ]);
}

export function previewSchematicPath(
  path: readonly Vec2[],
  { id, a, b }: { id: string; a: EndRef; b: EndRef },
  motion?: Motion,
): readonly Vec2[] {
  if (!motion) return path;
  if (motion.kind === 'waypoint' || motion.kind === 'segment') {
    const separator = motion.id.lastIndexOf(':');
    if (motion.id.slice(0, separator) !== id) return path;
    const index = Number(motion.id.slice(separator + 1));
    return motion.kind === 'waypoint'
      ? moveSchematicWaypoint(path, index, motion.delta)
      : moveSchematicSegment(path, index, motion.delta);
  }
  const start = previewSchematicEnd(a, path[0]!, motion);
  const end = previewSchematicEnd(b, path.at(-1)!, motion);
  return start === path[0] && end === path.at(-1) ? path : followSchematicPath(path, start, end);
}
