import type { Component, Pin } from '../model/component';
import type { Connection, Junction } from '../model/connection';
import type { EndRef, Vec2 } from '../model/primitives';
import { schematicSymbol, snapToSchematicGrid, symbolToSchematic } from '../schematic';
import { drawingEndpoint, type DrawingPositions } from './layers';
import { endKey } from './nets';

type SchematicComponent = Pick<Component, 'id' | 'kind' | 'schematic'> & {
  readonly pins: readonly Readonly<Pin>[];
};

export interface SchematicPositions {
  readonly components: readonly SchematicComponent[];
  readonly junctions: readonly Pick<Junction, 'id' | 'schematic'>[];
  readonly connections: readonly Pick<Connection, 'a' | 'b'>[];
}

export type SchematicConnection = Pick<Connection, 'a' | 'b'> & {
  readonly schematic?: { readonly waypoints: readonly Vec2[] } | undefined;
};

export type BranchTarget = Pick<Connection, 'id' | 'basis'> &
  SchematicConnection & {
    readonly board?:
      | (Omit<NonNullable<Connection['board']>, 'waypoints'> & {
          readonly waypoints: readonly Vec2[];
        })
      | undefined;
  };

export interface BranchPlan {
  targetIndex: number;
  junction: Junction;
  targetEnd: EndRef;
  targetWaypoints: Vec2[];
  targetSchematic: Connection['schematic'];
  split: Connection;
  trace: Connection;
}

export function schematicEndpoints(doc: SchematicPositions): ReadonlyMap<string, Vec2> {
  const positions = new Map<string, Vec2>();
  for (const component of doc.components) {
    if (!component.schematic) continue;
    for (const { pinId, end } of schematicSymbol(component)?.pins ?? []) {
      positions.set(
        endKey({ pin: { c: component.id, p: pinId } }),
        symbolToSchematic(component.schematic, end),
      );
    }
  }

  const junctions = new Map(
    doc.junctions.map(({ id, schematic }) => [endKey({ junction: id }), schematic]),
  );
  const unplaced = new Map<string, string[]>();
  for (const key of [...junctions.keys()].sort()) {
    const schematic = junctions.get(key);
    if (schematic) positions.set(key, schematic.at);
    else unplaced.set(key, []);
  }
  for (const { a, b } of doc.connections) {
    const aKey = endKey(a);
    const bKey = endKey(b);
    unplaced.get(aKey)?.push(bKey);
    unplaced.get(bKey)?.push(aKey);
  }

  let frontier = [...unplaced]
    .filter(([, neighbors]) => neighbors.some((neighbor) => positions.has(neighbor)))
    .map(([key]) => key);
  while (frontier.length) {
    const round = new Map<string, Vec2>();
    for (const key of frontier.sort()) {
      let x = 0;
      let y = 0;
      let count = 0;
      // Sum in key order so rounding cannot depend on connection order.
      for (const neighbor of unplaced.get(key)!.sort()) {
        const at = positions.get(neighbor);
        if (!at) continue;
        x += at.x;
        y += at.y;
        count++;
      }
      round.set(key, { x: x / count, y: y / count });
    }
    // Publish together, then only revisit neighbors reached in this round.
    for (const [key, at] of round) positions.set(key, at);
    const next = new Set<string>();
    for (const key of round.keys()) {
      for (const neighbor of unplaced.get(key)!) {
        if (unplaced.has(neighbor) && !positions.has(neighbor)) next.add(neighbor);
      }
    }
    frontier = [...next];
  }
  return positions;
}

export function schematicPath(
  connection: SchematicConnection,
  endpoints: ReadonlyMap<string, Vec2>,
): Vec2[] | undefined {
  if (!connection.schematic) return;
  const a = endpoints.get(endKey(connection.a));
  const b = endpoints.get(endKey(connection.b));
  if (a && b) return [a, ...connection.schematic.waypoints, b];
}

const clamp = (value: number, a: number, b: number) =>
  Math.max(Math.min(a, b), Math.min(value, Math.max(a, b)));

function segments(path: readonly Vec2[]) {
  return path.slice(1).map((end, i) => {
    const start = path[i]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    return { start, end, dx, dy, length: Math.hypot(dx, dy) };
  });
}

function lengthOf(parts: ReturnType<typeof segments>) {
  return parts.reduce((length, { length: chord }) => length + chord, 0);
}

function boardFraction(path: readonly Vec2[], segment: number, projected: Vec2) {
  const parts = segments(path);
  const chord = parts[segment]!;
  // A board wire bends off its chord; transfer only its longitudinal progress.
  const along = chord.length
    ? ((projected.x - chord.start.x) * chord.dx + (projected.y - chord.start.y) * chord.dy) /
      chord.length
    : 0;
  const prefix = lengthOf(parts.slice(0, segment));
  const total = lengthOf(parts);
  return total ? (prefix + clamp(along, 0, chord.length)) / total : 0;
}

function splitAtFraction(path: readonly Vec2[], fraction: number) {
  const parts = segments(path);
  let remaining = lengthOf(parts) * fraction;
  let index = 0;
  while (index < parts.length - 1 && remaining > parts[index]!.length) {
    remaining -= parts[index]!.length;
    index++;
  }

  const { start, end, dx, dy, length } = parts[index]!;
  const along = length ? clamp(remaining / length, 0, 1) : 0;
  const snapped = snapToSchematicGrid({ x: start.x + dx * along, y: start.y + dy * along });
  const at =
    dy === 0
      ? { x: clamp(snapped.x, start.x, end.x), y: start.y }
      : dx === 0
        ? { x: start.x, y: clamp(snapped.y, start.y, end.y) }
        : snapped;
  const matches = (point: Vec2) =>
    Math.abs(point.x - at.x) < 1e-9 && Math.abs(point.y - at.y) < 1e-9;
  let before = index + 1;
  let after = index + 1;
  while (before > 1 && matches(path[before - 1]!)) before--;
  while (after < path.length - 1 && matches(path[after]!)) after++;
  return { at, before: path.slice(1, before), after: path.slice(after, -1) };
}

export function splitBoardBranchSchematic(
  doc: DrawingPositions & SchematicPositions,
  target: BranchTarget,
  segment: number,
  projected: Vec2,
) {
  if (!target.schematic || !target.board) return;
  const a = drawingEndpoint(doc, target.a);
  const b = drawingEndpoint(doc, target.b);
  if (!a || !b) return;
  const path = schematicPath(target, schematicEndpoints(doc));
  if (!path) return;
  return splitAtFraction(
    path,
    boardFraction([a, ...target.board.waypoints, b], segment, projected),
  );
}
