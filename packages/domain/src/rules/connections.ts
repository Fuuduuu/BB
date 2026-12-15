import { boardPads, projectDrawingSegment } from '../geometry/board';
import type { BoardDoc } from '../model/board';
import type { Component } from '../model/component';
import type { Connection, Junction } from '../model/connection';
import type { NetLabel } from '../model/net';
import type { EndRef, Layer, PinRef } from '../model/primitives';
import { RuleRejected, RuleTargetNotFound } from './errors';
import { drawingEndpoint, endAcceptsDrawing } from './layers';
import type { DrawingPositions } from './layers';
import { endKey, endRefsByKey, pinKey, resolveNets } from './nets';
import type { NetMembership } from './nets';
import {
  branchOnSchematic,
  schematicEndpoints,
  splitBoardBranchSchematic,
} from './schematic-drawing';
import type { BranchDocument, BranchInput, BranchPlan } from './schematic-drawing';
import { withSchematicWireFollow } from './schematic-follow';

export interface RuleReport {
  removedLabels: NetLabel[];
  removedConnections?: number;
}

export function isEmptyReport(report: RuleReport): boolean {
  return report.removedLabels.length === 0 && (report.removedConnections ?? 0) === 0;
}

type PinRemoval = { component: Component; pinIds: ReadonlySet<string> };

function newId(base: string, used: Set<string>): string {
  let id = base;
  for (let suffix = 2; used.has(id); suffix++) id = `${base}_${suffix}`;
  used.add(id);
  return id;
}

export function newJunction(
  { c, p }: PinRef,
  used: Set<string>,
  { board, schematic }: Omit<Junction, 'id'>,
): Junction {
  const result: Junction = { id: newId(`jun_${c}_${p}`, used) };
  if (board) result.board = { at: { ...board.at }, layer: board.layer };
  if (schematic) result.schematic = { at: { ...schematic.at } };
  return result;
}

export const otherLayer = (layer: Layer): Layer => (layer === 'top' ? 'bottom' : 'top');

type RemovedContact = {
  component: Component;
  pinId: string;
  traces: Set<Layer>;
  wires: Set<Layer>;
};
type ContactJunctions = { primary: string; secondary?: { layer: Layer; id: string } };
type RemovedConnectionItems = {
  connectionIds: ReadonlySet<string>;
  junctionIds: ReadonlySet<string>;
};

export function detachPins(
  doc: BoardDoc,
  removals: ReadonlyMap<string, PinRemoval>,
  removedItems?: RemovedConnectionItems,
): RuleReport {
  const retained = removedItems
    ? doc.connections.filter((connection) => !connectionIsRemoved(connection, removedItems))
    : doc.connections;
  const target = ({ c, p }: PinRef) => {
    const removal = removals.get(c);
    return removal?.pinIds.has(p) ? removal.component : undefined;
  };
  const contacts = new Map<string, RemovedContact>();
  function record(end: EndRef, drawing: Connection['board']) {
    if (!('pin' in end)) return;
    const component = target(end.pin);
    if (!component) return;
    const key = pinKey(end.pin);
    const contact = contacts.get(key) ?? {
      component,
      pinId: end.pin.p,
      traces: new Set<Layer>(),
      wires: new Set<Layer>(),
    };
    if (drawing) {
      const layers = drawing.kind === 'trace' ? contact.traces : contact.wires;
      layers.add(drawing.layer);
    }
    contacts.set(key, contact);
  }
  for (const { a, b, board } of retained) {
    record(a, board);
    record(b, board);
  }
  const schematicPositions = schematicEndpoints(
    doc,
    [...contacts.values()].map(({ component, pinId }) => ({ pin: { c: component.id, p: pinId } })),
  );

  const usedJunctions = new Set(doc.junctions.map(({ id }) => id));
  const usedConnections = new Set(doc.connections.map(({ id }) => id));
  const replacements = new Map<string, ContactJunctions>();
  const bridges: Connection[] = [];
  // Stable allocation also covers distinct contacts with the same junction base ID.
  for (const key of [...contacts.keys()].sort()) {
    const { component, pinId, traces, wires } = contacts.get(key)!;
    const { board } = component;
    const pad = board && boardPads(board, [pinId], doc.scale.pxPerMm)[0];
    const layer =
      traces.size === 1
        ? traces.values().next().value
        : traces.size === 0 && wires.size === 1
          ? wires.values().next().value
          : board?.side;
    const pin = { c: component.id, p: pinId };
    const at = schematicPositions.get(key);
    const schematic = at && { at };
    const primary = newJunction(pin, usedJunctions, {
      board: pad && layer ? { at: pad.at, layer } : undefined,
      schematic,
    });
    doc.junctions.push(primary);
    const replacement: ContactJunctions = { primary: primary.id };
    if (board && pad?.through && traces.size === 2) {
      const layer = otherLayer(board.side);
      const secondary = newJunction(pin, usedJunctions, {
        board: { at: pad.at, layer },
        schematic,
      });
      doc.junctions.push(secondary);
      replacement.secondary = { layer, id: secondary.id };
      bridges.push({
        id: newId(`con_via_${component.id}_${pinId}`, usedConnections),
        a: { junction: primary.id },
        b: { junction: secondary.id },
        basis: 'assumed',
      });
    }
    replacements.set(key, replacement);
  }

  function replace(end: EndRef, drawing: Connection['board']): EndRef {
    if (!('pin' in end)) return end;
    const replacement = replacements.get(pinKey(end.pin));
    if (!replacement) return end;
    const { primary, secondary } = replacement;
    const id =
      secondary && drawing?.kind === 'trace' && drawing.layer === secondary.layer
        ? secondary.id
        : primary;
    return { junction: id };
  }
  for (const connection of retained) {
    const { a, b, board } = connection;
    const updatedA = replace(a, board);
    const updatedB = replace(b, board);
    if (updatedA !== a) connection.a = updatedA;
    if (updatedB !== b) connection.b = updatedB;
  }
  doc.connections.push(...bridges);

  const removedLabels: NetLabel[] = [];
  const labels = doc.netLabels.filter((label) => {
    if (!('pin' in label.anchor) || !target(label.anchor.pin)) return true;
    const replacement = replacements.get(pinKey(label.anchor.pin));
    if (replacement) {
      label.anchor = { junction: replacement.primary };
      return true;
    }
    removedLabels.push(label);
    return false;
  });
  if (removedLabels.length) doc.netLabels = labels;
  return { removedLabels };
}

function junctionId(end: EndRef): string | undefined {
  return 'junction' in end ? end.junction : undefined;
}

function connectionIsRemoved(
  { id, a, b }: Connection,
  { connectionIds, junctionIds }: RemovedConnectionItems,
): boolean {
  const aId = junctionId(a);
  const bId = junctionId(b);
  return (
    connectionIds.has(id) ||
    (aId !== undefined && junctionIds.has(aId)) ||
    (bId !== undefined && junctionIds.has(bId))
  );
}

export function connectedJunctionIds(connections: readonly Connection[]): Set<string> {
  const ids = new Set<string>();
  for (const { a, b } of connections) {
    if ('junction' in a) ids.add(a.junction);
    if ('junction' in b) ids.add(b.junction);
  }
  return ids;
}

/** Find a surviving member of the original net, preferring the first pin. */
function repairJunctionLabels(
  doc: BoardDoc,
  removedJunctions: ReadonlySet<string>,
  before: NetMembership,
): RuleReport {
  const available = endRefsByKey(doc);
  const chosen = new Map<string, EndRef | undefined>();
  function anchorFor(junction: string): EndRef | undefined {
    const net = before.netOf.get(endKey({ junction }));
    if (net === undefined) return undefined;
    if (!chosen.has(net)) {
      let fallback: EndRef | undefined;
      for (const key of before.members.get(net) ?? []) {
        const end = available.get(key);
        if (!end) continue;
        if ('pin' in end) {
          fallback = end;
          break;
        }
        fallback ??= end;
      }
      chosen.set(net, fallback);
    }
    return chosen.get(net);
  }

  const removedLabels: NetLabel[] = [];
  const labels = doc.netLabels.flatMap((label) => {
    const id = junctionId(label.anchor);
    if (id === undefined || !removedJunctions.has(id)) return [label];
    const destination = anchorFor(id);
    if (destination) {
      const anchor = 'pin' in destination ? { pin: { ...destination.pin } } : { ...destination };
      return [{ ...label, anchor }];
    }
    removedLabels.push(label);
    return [];
  });
  doc.netLabels = labels;
  return { removedLabels };
}

export function removeConnectionItems(
  doc: BoardDoc,
  connectionIds: ReadonlySet<string>,
  junctionIds: ReadonlySet<string>,
  before?: NetMembership,
): RuleReport {
  const selected = { connectionIds, junctionIds };
  let removedConnections = 0;
  const connections = doc.connections.filter((connection) => {
    if (!connectionIsRemoved(connection, selected)) return true;
    if (!connectionIds.has(connection.id)) removedConnections++;
    return false;
  });
  const lostConnections = connections.length !== doc.connections.length;
  if (!lostConnections && !doc.junctions.some(({ id }) => junctionIds.has(id))) {
    return { removedLabels: [] };
  }
  const inUse = connectedJunctionIds(connections);
  const removed = new Set<string>();
  const junctions = doc.junctions.filter(({ id }) => {
    if (inUse.has(id) && !junctionIds.has(id)) return true;
    removed.add(id);
    return false;
  });
  const hasAffectedLabels = doc.netLabels.some(
    ({ anchor }) => 'junction' in anchor && removed.has(anchor.junction),
  );
  const previous = hasAffectedLabels ? (before ?? resolveNets(doc)) : undefined;
  if (lostConnections) doc.connections = connections;
  if (removed.size) doc.junctions = junctions;
  const report: RuleReport = previous
    ? repairJunctionLabels(doc, removed, previous)
    : { removedLabels: [] };
  if (removedConnections > 0) report.removedConnections = removedConnections;
  return report;
}

export function removeConnections(doc: BoardDoc, ids: readonly string[]): RuleReport {
  return removeConnectionItems(doc, new Set(ids), new Set());
}

export function removeJunctions(doc: BoardDoc, ids: readonly string[]): RuleReport {
  return removeConnectionItems(doc, new Set(), new Set(ids));
}

export function removeBoardDrawing(doc: BoardDoc, ids: readonly string[]): void {
  const selected = new Set(ids);
  for (const connection of doc.connections) {
    if (selected.has(connection.id)) delete connection.board;
  }
}

type Drawing = NonNullable<Connection['board']>;

type AttachmentConnection = Pick<Connection, 'a' | 'b'> & {
  readonly board?: Pick<Drawing, 'kind' | 'layer'> | undefined;
};

export function validateJunctionAttachment(
  doc: DrawingPositions & { readonly connections: readonly AttachmentConnection[] },
  id: string,
  pin: PinRef,
): void {
  if (!doc.junctions.some((junction) => junction.id === id)) throw new RuleTargetNotFound(id);
  const component = doc.components.find(({ id }) => id === pin.c);
  if (!component?.pins.some(({ id }) => id === pin.p)) throw new RuleTargetNotFound(pinKey(pin));
  for (const { a, b, board } of doc.connections) {
    if (!board || (junctionId(a) !== id && junctionId(b) !== id)) continue;
    if (!endAcceptsDrawing(doc, { pin }, board.kind, board.layer)) {
      throw new RuleRejected('layer_mismatch');
    }
  }
}

export function attachJunctionToPin(doc: BoardDoc, id: string, pin: PinRef): RuleReport {
  validateJunctionAttachment(doc, id, pin);
  const affected = (end: EndRef) => junctionId(end) === id;
  const replace = (end: EndRef): EndRef => (affected(end) ? { pin: { ...pin } } : end);

  withSchematicWireFollow(doc, affected, () => {
    doc.connections = doc.connections.filter((connection) => {
      const a = replace(connection.a);
      const b = replace(connection.b);
      if (a === connection.a && b === connection.b) return true;
      if (endKey(a) === endKey(b)) return false;
      connection.a = a;
      connection.b = b;
      return true;
    });
  });
  for (const label of doc.netLabels) {
    const anchor = replace(label.anchor);
    if (anchor !== label.anchor) label.anchor = anchor;
  }
  doc.junctions = doc.junctions.filter((junction) => junction.id !== id);
  return { removedLabels: [] };
}

/** Prepare all edits together so the preview and the command validate the same branch. */
export function branchConnection(doc: BranchDocument, input: BranchInput): BranchPlan {
  const { at, junctionId, segment, splitId, trace } = input;
  const targetIndex = doc.connections.findIndex(({ id }) => id === input.target);
  const target = doc.connections[targetIndex];
  if (!target) throw new RuleTargetNotFound(input.target);
  if (input.view === 'schematic') return branchOnSchematic(doc, target, targetIndex, input);

  const board = target.board;
  if (!board) throw new RuleRejected('not_drawn');
  if (!Number.isInteger(segment) || segment < 0 || segment > board.waypoints.length)
    throw new RuleRejected('invalid_segment');
  if (!('junction' in trace.b) || trace.b.junction !== junctionId)
    throw new RuleRejected('branch_end_mismatch');
  const newDrawing = trace.board;
  if (!newDrawing) throw new RuleRejected('not_drawn');
  if (
    (newDrawing.kind === 'trace' && newDrawing.layer !== board.layer) ||
    !endAcceptsDrawing(doc, trace.a, newDrawing.kind, newDrawing.layer)
  ) {
    throw new RuleRejected('layer_mismatch');
  }

  const a = segment === 0 ? drawingEndpoint(doc, target.a) : board.waypoints[segment - 1];
  const b =
    segment === board.waypoints.length ? drawingEndpoint(doc, target.b) : board.waypoints[segment];
  const projected = a && b ? projectDrawingSegment(at, a, b, board.kind) : undefined;
  const distance = projected ? Math.hypot(at.x - projected.x, at.y - projected.y) : Infinity;
  if (!Number.isFinite(distance) || distance > (board.widthMm * doc.scale.pxPerMm) / 2 + 0.5) {
    throw new RuleRejected('branch_point_off_trace');
  }

  const schematic = projected && splitBoardBranchSchematic(doc, target, segment, projected);
  return {
    targetIndex,
    junction: {
      id: junctionId,
      board: { at, layer: board.layer },
      ...(schematic && { schematic: { at: schematic.at } }),
    },
    targetEnd: { junction: junctionId },
    targetWaypoints: board.waypoints.slice(0, segment),
    targetSchematic: schematic && { waypoints: schematic.before },
    split: {
      id: splitId,
      a: { junction: junctionId },
      b: target.b,
      basis: target.basis,
      ...(schematic && { schematic: { waypoints: schematic.after } }),
      board: {
        kind: board.kind,
        layer: board.layer,
        widthMm: board.widthMm,
        waypoints: board.waypoints.slice(segment),
      },
    },
    trace: { id: trace.id, a: trace.a, b: trace.b, board: newDrawing, basis: 'visual' },
  };
}
