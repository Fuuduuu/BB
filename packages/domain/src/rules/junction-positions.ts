import type { Connection, Junction } from '../model/connection';
import type { EndRef, Vec2 } from '../model/primitives';
import { drawingEndpoint } from './layers';
import type { DrawingPositions } from './layers';
import { endKey } from './nets';

interface JunctionGraph {
  readonly junctions: readonly Pick<Junction, 'id'>[];
  readonly connections: readonly Pick<Connection, 'a' | 'b'>[];
}

type EndpointLookup = (end: EndRef) => Vec2 | undefined;

export function junctionEnds(doc: JunctionGraph): EndRef[] {
  return doc.junctions
    .map(({ id }) => id)
    .sort()
    .map((junction) => ({ junction }));
}

function junctionNeighbors(doc: JunctionGraph) {
  const neighbors = new Map(doc.junctions.map(({ id }) => [id, [] as EndRef[]]));
  for (const { a, b } of doc.connections) {
    if ('junction' in a) neighbors.get(a.junction)?.push(b);
    if ('junction' in b) neighbors.get(b.junction)?.push(a);
  }
  return neighbors;
}

function inferInRounds(positions: Map<string, Vec2>, unplaced: ReadonlyMap<string, string[]>) {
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
}

export function resolveJunctionEndpoints(
  doc: JunctionGraph,
  ends: readonly EndRef[],
  lookup: EndpointLookup,
  positions = new Map<string, Vec2>(),
): ReadonlyMap<string, Vec2> {
  const unplaced = new Map<string, string[]>();
  const queried = new Set<string>();
  const pending = [...ends];
  let adjacency: ReturnType<typeof junctionNeighbors> | undefined;
  for (let i = 0; i < pending.length; i++) {
    const end = pending[i]!;
    const key = endKey(end);
    if (queried.has(key) || positions.has(key)) continue;
    queried.add(key);
    const at = lookup(end);
    if (at) {
      positions.set(key, at);
    } else if ('junction' in end) {
      adjacency ??= junctionNeighbors(doc);
      const neighbors = adjacency.get(end.junction);
      if (!neighbors) continue;
      unplaced.set(key, neighbors.map(endKey));
      for (const neighbor of neighbors) pending.push(neighbor);
    }
  }
  inferInRounds(positions, unplaced);
  return positions;
}

/** Board junction positions for rendering, including inferred endpoints for air lines. */
export function inferredBoardEndpoints(
  doc: DrawingPositions & JunctionGraph,
  lookup: EndpointLookup = (end) => drawingEndpoint(doc, end),
): ReadonlyMap<string, Vec2> {
  return resolveJunctionEndpoints(doc, junctionEnds(doc), lookup);
}
