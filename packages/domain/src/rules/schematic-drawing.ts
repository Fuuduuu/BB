import { projectDrawingSegment } from '../geometry/board';
import type { Component, Pin } from '../model/component';
import type { Connection, Junction } from '../model/connection';
import type { EndRef, Vec2 } from '../model/primitives';
import { schematicSymbol, snapToSchematicGrid, symbolToSchematic } from '../schematic';
import { RuleRejected } from './errors';
import { junctionEnds, resolveJunctionEndpoints } from './junction-positions';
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

export type BranchDocument = DrawingPositions &
  Omit<SchematicPositions, 'connections'> & { readonly connections: readonly BranchTarget[] };

export interface BranchInput {
  view?: 'board' | 'schematic' | undefined;
  target: string;
  segment: number;
  at: Vec2;
  junctionId: string;
  splitId: string;
  trace: Pick<Connection, 'id' | 'a' | 'b' | 'board' | 'schematic'>;
}

export interface BranchPlan {
  targetIndex: number;
  junction: Junction;
  targetEnd: EndRef;
  targetWaypoints: Vec2[] | undefined;
  targetSchematic: Connection['schematic'];
  split: Connection;
  trace: Connection;
}

function schematicPinPositions(component: SchematicComponent) {
  const { schematic } = component;
  if (!schematic) return [];
  return (schematicSymbol(component)?.pins ?? []).map(
    ({ pinId, end }) => [pinId, symbolToSchematic(schematic, end)] as const,
  );
}

/** Resolve all endpoints, or only the requested endpoints and their junction neighbors. */
export function schematicEndpoints(
  doc: SchematicPositions,
  ends?: readonly EndRef[],
): ReadonlyMap<string, Vec2> {
  const positions = new Map<string, Vec2>();
  const pinsByComponent = new Map<string, ReadonlyMap<string, Vec2>>();
  const junctions = ends
    ? undefined
    : new Map(doc.junctions.map(({ id, schematic }) => [id, schematic]));
  if (!ends) {
    for (const component of doc.components) {
      for (const [p, at] of schematicPinPositions(component)) {
        positions.set(endKey({ pin: { c: component.id, p } }), at);
      }
    }
  }
  return resolveJunctionEndpoints(
    doc,
    ends ?? junctionEnds(doc),
    (end) => {
      if ('junction' in end) {
        if (junctions) return junctions.get(end.junction)?.at;
        return doc.junctions.find(({ id }) => id === end.junction)?.schematic?.at;
      }
      if (!ends) return;
      const { c, p } = end.pin;
      let pins = pinsByComponent.get(c);
      if (!pins) {
        const component = doc.components.find(({ id }) => id === c);
        pins = new Map(component && schematicPinPositions(component));
        pinsByComponent.set(c, pins);
      }
      return pins.get(p);
    },
    positions,
  );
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

/** A new drawing needs placed ends. Inferred junctions can move as edges are added. */
export function endsAcceptSchematic(doc: SchematicPositions, ends: readonly EndRef[]): boolean {
  const pins: EndRef[] = [];
  for (const end of ends) {
    if ('pin' in end) pins.push(end);
    else if (!doc.junctions.some(({ id, schematic }) => id === end.junction && schematic))
      return false;
  }
  const positions = schematicEndpoints(doc, pins);
  return pins.every((pin) => positions.has(endKey(pin)));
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

function pathFraction(path: readonly Vec2[], segment: number, projected: Vec2) {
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

function splitAtPoint(path: readonly Vec2[], index: number, at: Vec2) {
  const matches = (point: Vec2) =>
    Math.abs(point.x - at.x) < 1e-9 && Math.abs(point.y - at.y) < 1e-9;
  let before = index + 1;
  let after = index + 1;
  while (before > 1 && matches(path[before - 1]!)) before--;
  while (after < path.length - 1 && matches(path[after]!)) after++;
  return { at, before: path.slice(1, before), after: path.slice(after, -1) };
}

function splitAtFraction(path: readonly Vec2[], fraction: number, snap: boolean) {
  const parts = segments(path);
  let remaining = lengthOf(parts) * fraction;
  let index = 0;
  while (index < parts.length - 1 && remaining > parts[index]!.length) {
    remaining -= parts[index]!.length;
    index++;
  }

  const { start, end, dx, dy, length } = parts[index]!;
  const along = length ? clamp(remaining / length, 0, 1) : 0;
  const point = { x: start.x + dx * along, y: start.y + dy * along };
  if (!snap) return splitAtPoint(path, index, point);
  const snapped = snapToSchematicGrid(point);
  const at =
    dy === 0
      ? { x: clamp(snapped.x, start.x, end.x), y: start.y }
      : dx === 0
        ? { x: start.x, y: clamp(snapped.y, start.y, end.y) }
        : snapped;
  return splitAtPoint(path, index, at);
}

export function splitBoardBranchSchematic(
  doc: BranchDocument,
  target: BranchTarget,
  segment: number,
  projected: Vec2,
) {
  if (!target.schematic || !target.board) return;
  const a = drawingEndpoint(doc, target.a);
  const b = drawingEndpoint(doc, target.b);
  if (!a || !b) return;
  const path = schematicPath(target, schematicEndpoints(doc, [target.a, target.b]));
  if (!path) return;
  return splitAtFraction(
    path,
    pathFraction([a, ...target.board.waypoints, b], segment, projected),
    true,
  );
}

export function branchOnSchematic(
  doc: BranchDocument,
  target: BranchTarget,
  targetIndex: number,
  { at, junctionId, segment, splitId, trace }: BranchInput,
): BranchPlan {
  if (!target.schematic || !trace.schematic) throw new RuleRejected('not_drawn');
  if (!Number.isInteger(segment) || segment < 0 || segment > target.schematic.waypoints.length)
    throw new RuleRejected('invalid_segment');
  if (!('junction' in trace.b) || trace.b.junction !== junctionId)
    throw new RuleRejected('branch_end_mismatch');

  const endpoints = schematicEndpoints(doc, [target.a, target.b]);
  const path = schematicPath(target, endpoints);
  if (!path || !endsAcceptSchematic(doc, [trace.a])) throw new RuleRejected('not_on_schematic');
  const projected = projectDrawingSegment(at, path[segment]!, path[segment + 1]!, 'trace');
  if (!(Math.hypot(at.x - projected.x, at.y - projected.y) <= 0.01)) {
    throw new RuleRejected('branch_point_off_trace');
  }

  const schematic = splitAtPoint(path, segment, at);
  const board = target.board;
  const a = board && drawingEndpoint(doc, target.a);
  const b = board && drawingEndpoint(doc, target.b);
  const boardSplit =
    board &&
    a &&
    b &&
    splitAtFraction([a, ...board.waypoints, b], pathFraction(path, segment, projected), false);
  return {
    targetIndex,
    junction: {
      id: junctionId,
      schematic: { at },
      ...(board && boardSplit && { board: { at: boardSplit.at, layer: board.layer } }),
    },
    targetEnd: { junction: junctionId },
    targetWaypoints: boardSplit?.before,
    targetSchematic: { waypoints: schematic.before },
    split: {
      id: splitId,
      a: { junction: junctionId },
      b: target.b,
      basis: target.basis,
      schematic: { waypoints: schematic.after },
      ...(board &&
        boardSplit && {
          board: {
            kind: board.kind,
            layer: board.layer,
            widthMm: board.widthMm,
            waypoints: boardSplit.after,
          },
        }),
    },
    trace: { id: trace.id, a: trace.a, b: trace.b, schematic: trace.schematic, basis: 'assumed' },
  };
}
