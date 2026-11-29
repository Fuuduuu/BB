import type { BoardDoc } from '../model/board';
import type { EndRef, Vec2 } from '../model/primitives';
import { endKey } from './nets';
import { schematicEndpoints, schematicPath } from './schematic-drawing';

const epsilon = 1e-9;
const near = (a: number, b: number) => Math.abs(a - b) <= epsilon;
const samePoint = (a: Vec2, b: Vec2) => near(a.x, b.x) && near(a.y, b.y);

function between(a: number, middle: number, b: number) {
  return middle >= Math.min(a, b) - epsilon && middle <= Math.max(a, b) + epsilon;
}

function redundant(a: Vec2, middle: Vec2, b: Vec2) {
  return (
    (near(a.x, middle.x) && near(middle.x, b.x) && between(a.y, middle.y, b.y)) ||
    (near(a.y, middle.y) && near(middle.y, b.y) && between(a.x, middle.x, b.x))
  );
}

/** Keep the endpoints while removing adjacent duplicates and intermediate straight-line points. */
export function simplifySchematicPath(points: readonly Vec2[]): Vec2[] {
  const result: Vec2[] = [];
  for (const point of points) {
    const previous = result.at(-1);
    if (previous && samePoint(previous, point)) {
      if (result.length > 1) result[result.length - 1] = point;
      continue;
    }
    while (result.length > 1 && redundant(result.at(-2)!, result.at(-1)!, point)) result.pop();
    result.push(point);
  }
  if (points.length > 1 && result.length === 1) result.push(points.at(-1)!);
  return result;
}

function horizontal(a: Vec2, b: Vec2) {
  return Math.abs(a.x - b.x) >= Math.abs(a.y - b.y) - epsilon;
}

function adjacentPoint(point: Vec2, end: Vec2, alongX: boolean): Vec2 {
  return alongX ? { x: point.x, y: end.y } : { x: end.x, y: point.y };
}

/** Adjust a wire for new endpoint positions and return its full route, including both ends. */
export function followSchematicPath(path: readonly Vec2[], nextA: Vec2, nextB: Vec2): Vec2[] {
  const old = simplifySchematicPath(path);
  if (old.length < 2) return [nextA, nextB];
  const last = old.length - 1;
  const a = old[0]!;
  const b = old[last]!;
  const deltaA = { x: nextA.x - a.x, y: nextA.y - a.y };
  const deltaB = { x: nextB.x - b.x, y: nextB.y - b.y };
  if (samePoint(deltaA, deltaB)) {
    const moved = old.slice(1, -1).map(({ x, y }) => ({ x: x + deltaA.x, y: y + deltaA.y }));
    return simplifySchematicPath([nextA, ...moved, nextB]);
  }

  const moved = [nextA, ...old.slice(1, -1), nextB];
  if (last > 1) {
    if (!samePoint(a, nextA)) {
      moved[1] = adjacentPoint(moved[1]!, nextA, horizontal(a, old[1]!));
    }
    if (!samePoint(b, nextB)) {
      moved[last - 1] = adjacentPoint(moved[last - 1]!, nextB, horizontal(old[last - 1]!, b));
    }
  }

  const route = [nextA];
  for (let i = 1; i < moved.length; i++) {
    const start = moved[i - 1]!;
    const end = moved[i]!;
    const previousStart = old[i - 1]!;
    const previousEnd = old[i]!;
    const changed = !samePoint(start, previousStart) || !samePoint(end, previousEnd);
    if (changed && !near(start.x, end.x) && !near(start.y, end.y)) {
      const alongX = horizontal(previousStart, previousEnd);
      // At the final leg of a multi-segment route preserve the direction at the pin.
      const horizontalFirst = i === last && last > 1 ? !alongX : alongX;
      route.push(adjacentPoint(end, start, horizontalFirst));
    }
    route.push(end);
  }
  return simplifySchematicPath(route);
}

function reconnectSchematicPath(points: readonly Vec2[]): Vec2[] {
  const route = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1]!;
    const end = points[i]!;
    if (!near(start.x, end.x) && !near(start.y, end.y)) {
      const following = points[i + 1];
      const preceding = points[i - 2];
      // Join the retained route across a corner rather than overshooting a hand-set bend.
      const horizontalFirst = following
        ? horizontal(end, following)
        : preceding
          ? !horizontal(preceding, start)
          : horizontal(start, end);
      route.push(adjacentPoint(end, start, horizontalFirst));
    }
    route.push(end);
  }
  return simplifySchematicPath(route);
}

/** Update directly affected sketches in the same transaction as moving their endpoints. */
export function withSchematicWireFollow(
  doc: BoardDoc,
  moves: (end: EndRef) => boolean,
  change: () => void,
): void {
  const drawings = doc.connections.filter(
    ({ a, b, schematic }) => schematic && (moves(a) || moves(b)),
  );
  if (drawings.length === 0) {
    change();
    return;
  }
  const ends = drawings.flatMap(({ a, b }) => [a, b]);
  const before = schematicEndpoints(doc, ends);
  const paths = drawings.map((wire) => schematicPath(wire, before)?.map(({ x, y }) => ({ x, y })));
  change();
  const after = schematicEndpoints(
    doc,
    drawings.flatMap(({ a, b }) => [a, b]),
  );
  for (const [index, wire] of drawings.entries()) {
    const path = paths[index];
    const nextA = after.get(endKey(wire.a));
    const nextB = after.get(endKey(wire.b));
    if (!nextA || !nextB || !wire.schematic) continue;
    if (path && samePoint(path[0]!, nextA) && samePoint(path.at(-1)!, nextB)) continue;
    // A removed placement has no previous endpoint. The saved bends still anchor the route.
    const route = path
      ? followSchematicPath(path, nextA, nextB)
      : reconnectSchematicPath([nextA, ...wire.schematic.waypoints, nextB]);
    wire.schematic.waypoints = route.slice(1, -1);
  }
}
