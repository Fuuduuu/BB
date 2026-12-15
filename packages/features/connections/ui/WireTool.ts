import { useSnapshot } from '@pcbk/client';
import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { EndRef, Vec2 } from '@pcbk/domain';
import { projectDrawingSegment } from '@pcbk/domain/geometry';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { snapToSchematicGrid } from '@pcbk/domain/schematic';
import { useViewStore } from '@pcbk/ui';
import type { CanvasPointer, CanvasTool, HitMatch, ToolApi, ToolSpec } from '@pcbk/ui';
import { createElement, useLayoutEffect } from 'react';
import { connectionsEt } from './i18n/et';
import { distance } from './trace-geometry';
import { drawingStartBasis, hitsDrawingStart } from './trace-store';
import { resetWireTool, useWireStore, WIRE_TOOL_ID } from './wire-store';
import type { WireDraft } from './wire-store';
import { WireOverlay } from './WireOverlay';

type Doc = Snapshot['doc'];
type EndTarget = { kind: 'end'; end: EndRef; at: Vec2 };
type BranchTarget = { kind: 'branch'; id: string; segment: number; at: Vec2 };
type Target = EndTarget | BranchTarget;

const getWire = useWireStore.getState;
const updateWire = useWireStore.setState;
const zoomNow = () => useViewStore.getState().schematicView?.zoom ?? 1;
const clickRadius = 3;
const pointTolerance = 1e-9;

function junctionPoint(doc: Doc, id: string): Vec2 | undefined {
  // An inferred location can move when a new connection changes its neighbors.
  return doc.junctions.find((junction) => junction.id === id)?.schematic?.at;
}

function endTarget(doc: Doc, { item }: HitMatch): EndTarget | undefined {
  if (item.shape.type !== 'point') return;
  if (item.kind === 'pin' && item.componentId) {
    return {
      kind: 'end',
      end: { pin: { c: item.componentId, p: item.id } },
      at: item.shape.at,
    };
  }
  if (item.kind === 'junction') {
    const at = junctionPoint(doc, item.id);
    if (at) return { kind: 'end', end: { junction: item.id }, at };
  }
}

function branchTarget({ item }: HitMatch, at: Vec2): BranchTarget | undefined {
  if (item.kind !== 'connection' || item.shape.type !== 'segment') return;
  const data = item.data;
  if (!data || typeof data !== 'object' || !('segment' in data) || typeof data.segment !== 'number')
    return;
  const { a, b } = item.shape;
  return {
    kind: 'branch',
    id: item.id,
    segment: data.segment,
    at: projectDrawingSegment(at, a, b, 'trace'),
  };
}

function findTarget(doc: Doc, matches: HitMatch[], at: Vec2, start?: EndRef): Target | undefined {
  const startKey = start && endKey(start);
  let nearEnd: EndTarget | undefined;
  for (const match of matches) {
    const target = endTarget(doc, match);
    if (!target || endKey(target.end) === startKey) continue;
    if (match.exact) return target;
    nearEnd ??= target;
  }
  if (!start) return nearEnd;
  for (const match of matches) {
    const target = branchTarget(match, at);
    if (target) return target;
  }
  return nearEnd;
}

function extension(from: Vec2, to: Vec2): Vec2[] {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  if (dx <= pointTolerance && dy <= pointTolerance) return [];
  if (dx <= pointTolerance || dy <= pointTolerance) return [to];
  const bend = dx >= dy - pointTolerance ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  return [bend, to];
}

function draftPoints(doc: Doc, draft: WireDraft): Vec2[] | undefined {
  const { start, waypoints } = draft;
  if (drawingStartBasis(doc, start, 'schematic') !== draft.basis) return;
  const at =
    'junction' in start
      ? junctionPoint(doc, start.junction)
      : schematicEndpoints(doc, [start]).get(endKey(start));
  return at ? [at, ...waypoints] : undefined;
}

function WireActivation({ resetGesture }: { resetGesture: () => void }) {
  const doc = useSnapshot((snapshot) => snapshot.doc);
  useLayoutEffect(() => {
    const { draft } = getWire();
    if (draft && !draftPoints(doc, draft)) {
      resetWireTool();
      resetGesture();
    }
  }, [doc, resetGesture]);
  return createElement(WireOverlay);
}

function preview(api: ToolApi, event: CanvasPointer) {
  const { draft } = getWire();
  if (!draft) return;
  const { doc } = api.snapshot();
  const points = draftPoints(doc, draft);
  if (!points) {
    resetWireTool();
    return;
  }
  const zoom = zoomNow();
  const snapped = snapToSchematicGrid(event.world);
  const matches = api.hitIndex.queryAll(event.world, zoom);
  if (hitsDrawingStart(matches, draft.start)) {
    updateWire({ preview: { points, zoom } });
    return;
  }
  const target = findTarget(doc, matches, snapped, draft.start);
  const next = extension(points.at(-1)!, target?.at ?? snapped);
  updateWire({
    preview: { points: [...points, ...next], zoom, ...(target && { target: target.at }) },
  });
}

function finish(result: ReturnType<ToolApi['execute']>) {
  if (result.ok) resetWireTool();
  else updateWire({ failed: true });
}

function finishAtEnd(
  api: ToolApi,
  ids: IdGen,
  doc: Doc,
  start: EndRef,
  end: EndRef,
  waypoints: Vec2[],
) {
  const a = endKey(start);
  const b = endKey(end);
  const existing = doc.connections.find((connection) => {
    if (connection.schematic) return false;
    const first = endKey(connection.a);
    const second = endKey(connection.b);
    return (first === a && second === b) || (first === b && second === a);
  });
  if (existing) {
    finish(
      api.execute('connections.drawOnSchematic', {
        id: existing.id,
        waypoints: endKey(existing.a) === a ? waypoints : [...waypoints].reverse(),
      }),
    );
    return;
  }
  const item = { id: ids.newId('con'), a: start, b: end, schematic: { waypoints } };
  finish(api.execute('connections.add', { items: [item], basis: 'assumed', skipJoined: false }));
}

function finishAtBranch(
  api: ToolApi,
  ids: IdGen,
  start: EndRef,
  target: BranchTarget,
  waypoints: Vec2[],
) {
  const junctionId = ids.newId('jun');
  finish(
    api.execute('connections.branch', {
      view: 'schematic',
      target: target.id,
      segment: target.segment,
      at: target.at,
      junctionId,
      splitId: ids.newId('con'),
      trace: {
        id: ids.newId('con'),
        a: start,
        b: { junction: junctionId },
        schematic: { waypoints },
      },
    }),
  );
}

function finishOpen(api: ToolApi, ids: IdGen, draft: WireDraft, at: Vec2) {
  const id = ids.newId('jun');
  const item = {
    id: ids.newId('con'),
    a: draft.start,
    b: { junction: id },
    schematic: { waypoints: draft.waypoints.slice(0, -1) },
  };
  finish(
    api.execute('connections.add', {
      items: [item],
      basis: 'assumed',
      skipJoined: false,
      junctions: [{ id, schematic: { at } }],
    }),
  );
}

function advance(api: ToolApi, ids: IdGen, event: CanvasPointer) {
  const { draft } = getWire();
  const { doc } = api.snapshot();
  const zoom = zoomNow();
  const snapped = snapToSchematicGrid(event.world);
  const matches = api.hitIndex.queryAll(event.world, zoom);
  const target = findTarget(doc, matches, snapped, draft?.start);
  if (!draft) {
    if (target?.kind === 'end') {
      updateWire({
        draft: {
          start: target.end,
          waypoints: [],
          basis: drawingStartBasis(doc, target.end, 'schematic'),
        },
        preview: { points: [target.at], zoom },
        failed: false,
      });
    }
    return;
  }
  const points = draftPoints(doc, draft);
  if (!points) {
    resetWireTool();
    return;
  }
  if (hitsDrawingStart(matches, draft.start)) return;
  const last = points.at(-1)!;
  const next = extension(last, target?.at ?? snapped);
  if (target) {
    const waypoints = [...draft.waypoints, ...next.slice(0, -1)];
    if (target.kind === 'end') finishAtEnd(api, ids, doc, draft.start, target.end, waypoints);
    else finishAtBranch(api, ids, draft.start, target, waypoints);
    return;
  }
  if (!next.length) {
    if (draft.waypoints.length) finishOpen(api, ids, draft, last);
    return;
  }
  updateWire({
    draft: { ...draft, waypoints: [...draft.waypoints, ...next] },
    preview: { points: [...points, ...next], zoom },
    failed: false,
  });
}

function createWireTool(ids: IdGen): CanvasTool {
  let down: Vec2 | undefined;
  let dragged = false;
  function resetGesture() {
    down = undefined;
    dragged = false;
  }
  return {
    id: WIRE_TOOL_ID,
    cursor: 'crosshair',
    onPointerDown(event) {
      down = event.screen;
      dragged = false;
    },
    onPointerMove(event, api) {
      if (down && distance(down, event.screen) > clickRadius) dragged = true;
      preview(api, event);
    },
    onPointerUp(event, api) {
      const click = down && !dragged && distance(down, event.screen) <= clickRadius;
      down = undefined;
      if (click) advance(api, ids, event);
    },
    onKey(event, api) {
      const { draft } = getWire();
      if (event.altKey || event.key !== 'Backspace' || !draft) return false;
      const shortened = { ...draft, waypoints: draft.waypoints.slice(0, -1) };
      const points = draft.waypoints.length && draftPoints(api.snapshot().doc, shortened);
      if (points) {
        updateWire({ draft: shortened, preview: { points, zoom: zoomNow() }, failed: false });
      } else {
        resetWireTool();
      }
      return true;
    },
    overlay: () => createElement(WireActivation, { resetGesture }),
    onCancel() {
      resetGesture();
      resetWireTool();
    },
  };
}

export function createWireToolSpec(ids: IdGen): ToolSpec {
  return {
    id: WIRE_TOOL_ID,
    label: connectionsEt.wireTool,
    icon: 'trace',
    key: 'W',
    group: 'draw',
    create: () => createWireTool(ids),
  };
}
