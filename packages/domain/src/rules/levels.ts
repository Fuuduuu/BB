import type { BoardDoc } from '../model/board';
import { latestContinuityEvidence } from './continuity-evidence';
import type { ContinuityEvidence } from './continuity-evidence';
import { endKey } from './nets';

export type ConnectionLevel = {
  level: 'measured' | 'visual' | 'assumed';
  noContinuity?: true;
};

type Neighbor = { id: string; to: string; junction: boolean };

function adjacency(doc: BoardDoc): Map<string, Neighbor[]> {
  const neighbors = new Map<string, Neighbor[]>();
  const junctions = new Set(doc.junctions.map(({ id }) => id));

  function add(from: string, neighbor: Neighbor) {
    const edges = neighbors.get(from);
    if (edges) edges.push(neighbor);
    else neighbors.set(from, [neighbor]);
  }

  for (const { id, a, b } of doc.connections) {
    const aKey = endKey(a);
    const bKey = endKey(b);
    add(aKey, { id, to: bKey, junction: 'junction' in b && junctions.has(b.junction) });
    add(bKey, { id, to: aKey, junction: 'junction' in a && junctions.has(a.junction) });
  }
  for (const edges of neighbors.values()) {
    if (edges.length > 1) edges.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
  return neighbors;
}

type Visit = {
  distance: number;
  via?: { id: string; from: string };
  marks: number;
};

function searchPaths(
  neighbors: Map<string, Neighbor[]>,
  root: string,
  pending: Set<string>,
  throughPins: boolean,
): Map<string, Visit> {
  const queue = [root];
  const visits = new Map<string, Visit>([[root, { distance: 0, marks: 0 }]]);
  for (let index = 0; index < queue.length && pending.size > 0; index++) {
    const from = queue[index]!;
    const distance = visits.get(from)!.distance + 1;
    for (const { id, to, junction } of neighbors.get(from) ?? []) {
      if ((!throughPins && !junction && !pending.has(to)) || visits.has(to)) continue;
      visits.set(to, { via: { id, from }, distance, marks: 0 });
      if (throughPins || junction) queue.push(to);
      if (pending.delete(to) && pending.size === 0) break;
    }
  }
  return visits;
}

function groupSearches(evidence: readonly ContinuityEvidence[]) {
  const startCounts = new Map<string, number>();
  const endCounts = new Map<string, number>();
  for (const { start, end } of evidence) {
    startCounts.set(start, (startCounts.get(start) ?? 0) + 1);
    endCounts.set(end, (endCounts.get(end) ?? 0) + 1);
  }

  const byStart = new Map<string, ContinuityEvidence[]>();
  const byEnd = new Map<string, ContinuityEvidence[]>();
  for (const item of evidence) {
    const forward = startCounts.get(item.start)! >= endCounts.get(item.end)!;
    const groups = forward ? byStart : byEnd;
    const root = forward ? item.start : item.end;
    const group = groups.get(root);
    if (group) group.push(item);
    else groups.set(root, [item]);
  }
  return { byStart, byEnd };
}

const measured = 1;
const noContinuity = 2;
type Mark = typeof measured | typeof noContinuity;

function markLevel(level: ConnectionLevel, mark: Mark) {
  if (mark === measured) level.level = 'measured';
  else level.noContinuity = true;
}

function markFromStartTrees(
  levels: Record<string, ConnectionLevel>,
  neighbors: Map<string, Neighbor[]>,
  groups: Map<string, ContinuityEvidence[]>,
  beep: boolean,
) {
  const mark = beep ? measured : noContinuity;
  for (const [start, group] of groups) {
    const visits = searchPaths(neighbors, start, new Set(group.map(({ end }) => end)), beep);
    for (const { end } of group) {
      // A visited node has the same path back to this root for the whole group.
      for (let visit = visits.get(end); visit?.via; visit = visits.get(visit.via.from)) {
        if (visit.marks & mark) break;
        visit.marks |= mark;
        markLevel(levels[visit.via.id]!, mark);
      }
    }
  }
}

function markFromEndDistances(
  levels: Record<string, ConnectionLevel>,
  neighbors: Map<string, Neighbor[]>,
  groups: Map<string, ContinuityEvidence[]>,
  beep: boolean,
) {
  const mark = beep ? measured : noContinuity;
  for (const [end, group] of groups) {
    const visits = searchPaths(neighbors, end, new Set(group.map(({ start }) => start)), beep);
    for (const { start } of group) {
      let from = start;
      for (let visit = visits.get(from); visit?.distance; visit = visits.get(from)) {
        if (visit.marks & mark) break;
        const nextDistance = visit.distance - 1;
        // Distances come from B, but ties are still decided by edge IDs from A.
        const edge = neighbors
          .get(from)
          ?.find(
            ({ to, junction }) =>
              (beep || junction || to === end) && visits.get(to)?.distance === nextDistance,
          );
        if (!edge) break;
        visit.marks |= mark;
        markLevel(levels[edge.id]!, mark);
        from = edge.to;
      }
    }
  }
}

export function connectionLevels(doc: BoardDoc): Record<string, ConnectionLevel> {
  const levels = Object.fromEntries<ConnectionLevel>(
    doc.connections.map(({ id, basis }) => [id, { level: basis }]),
  );
  if (!doc.connections.length || !doc.measurements.some(({ mode }) => mode === 'continuity')) {
    return levels;
  }
  const evidence = latestContinuityEvidence(doc);
  if (!evidence.size) return levels;

  const neighbors = adjacency(doc);
  const readings = [...evidence.values()];
  // Group paths by which nodes their evidence can traverse.
  for (const beep of [true, false]) {
    const { byStart, byEnd } = groupSearches(readings.filter((item) => item.beep === beep));
    markFromStartTrees(levels, neighbors, byStart, beep);
    markFromEndDistances(levels, neighbors, byEnd, beep);
  }
  return levels;
}
