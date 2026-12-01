import { useMemo, type ReactElement } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints, schematicPath } from '@pcbk/domain/rules';
import { useSessionStore } from '@pcbk/ui';
import type { HitItem, LayerSpec, Preview } from '@pcbk/ui';
import { airLineHitsEnabled, useAirLinesVisible } from './air-lines-view';
import type { ConnectionRoleColor } from './layers';
import { drawingMidpoint, LevelMark } from './level-mark';
import {
  previewSchematicEnd,
  previewSchematicJunction,
  previewSchematicPath,
  SCHEMATIC_EDIT_OWNERS,
  SCHEMATIC_JUNCTION_OWNER,
  schematicEditMotion,
  segmentMidpoint,
} from './schematic-edit-geometry';

type Doc = Snapshot['doc'];
type Connection = Doc['connections'][number];
export type HideSchematicAirLine = (snapshot: Snapshot, memberKey: string) => boolean;
type DrawingBase = Pick<Connection, 'id' | 'basis' | 'a' | 'b'> & {
  memberKey: string;
};
type Wire = DrawingBase & { kind: 'wire'; path: Vec2[]; points: string };
type Drawing = Wire | (DrawingBase & { kind: 'air'; start: Vec2; end: Vec2 });
type JunctionHit = HitItem & {
  shape: { type: 'point'; at: Vec2; r: number };
  drag: NonNullable<HitItem['drag']>;
};
type SchematicGeometry = {
  drawings: Drawing[];
  junctions: { id: string; at: Vec2; placed: boolean }[];
  junctionPositions: Map<string, Vec2>;
  origins: Map<string, Vec2>;
  wires: Map<string, Wire>;
  airLineMembers: Map<string, string>;
  hits: HitItem[];
  junctionsAtPins: { hit: JunctionHit; rank: number }[];
};

const ink = 'var(--ink)';
const junctionRadius = 0.5;
const lineStyle = { strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' };
const geometryCache = new WeakMap<Doc, SchematicGeometry>();
const pointKey = ({ x, y }: Vec2) => `${x},${y}`;
const pointList = (path: readonly Vec2[]) => path.map(({ x, y }) => `${x},${y}`).join(' ');

export function schematicGeometry(doc: Doc): SchematicGeometry {
  const cached = geometryCache.get(doc);
  if (cached) return cached;
  const endpoints = schematicEndpoints(doc);
  const geometry: SchematicGeometry = {
    drawings: [],
    junctions: [],
    junctionPositions: new Map(),
    origins: new Map(),
    wires: new Map(),
    airLineMembers: new Map(),
    hits: [],
    junctionsAtPins: [],
  };
  for (const { id, schematic } of doc.components) {
    if (schematic) geometry.origins.set(id, schematic.at);
  }
  const junctionKeys = new Set(doc.junctions.map(({ id }) => endKey({ junction: id })));
  const pins = new Set<string>();
  for (const [key, at] of endpoints) {
    if (!junctionKeys.has(key)) pins.add(pointKey(at));
  }
  const junctionCountAtPin = new Map<string, number>();
  for (const { id, schematic } of doc.junctions) {
    const at = endpoints.get(endKey({ junction: id }));
    if (!at) continue;
    geometry.junctions.push({ id, at, placed: schematic !== undefined });
    geometry.junctionPositions.set(id, at);
    const hit: JunctionHit = {
      kind: 'junction',
      id,
      shape: { type: 'point', at, r: junctionRadius },
      // An inferred junction can land on a pin. Prefer the pin over the junction there.
      priority: 1.5,
      drag: {
        owner: SCHEMATIC_JUNCTION_OWNER,
        commit(delta, api) {
          const current = schematicGeometry(api.snapshot().doc).junctionPositions.get(id);
          if (!current) return;
          const at = previewSchematicJunction(id, current, { kind: 'junction', id, delta });
          api.execute('connections.moveSchematicJunction', { id, at });
        },
      },
    };
    geometry.hits.push(hit);
    const key = pointKey(at);
    if (pins.has(key)) {
      const rank = junctionCountAtPin.get(key) ?? 0;
      geometry.junctionsAtPins.push({ hit, rank });
      junctionCountAtPin.set(key, rank + 1);
    }
  }
  for (const connection of doc.connections) {
    const memberKey = endKey(connection.a);
    const a = endpoints.get(memberKey);
    const b = endpoints.get(endKey(connection.b));
    if (!a || !b) continue;
    const path = schematicPath(connection, endpoints);
    const { id, basis } = connection;
    const drawing = { id, basis, memberKey, a: connection.a, b: connection.b };
    if (path) {
      const wire: Wire = { ...drawing, kind: 'wire', path, points: pointList(path) };
      geometry.wires.set(id, wire);
      geometry.drawings.push(wire);
    } else {
      geometry.drawings.push({ ...drawing, kind: 'air', start: a, end: b });
      geometry.airLineMembers.set(id, memberKey);
    }
    const points = path ?? [a, b];
    for (let segment = 1; segment < points.length; segment += 1) {
      geometry.hits.push({
        kind: 'connection',
        id,
        shape: {
          type: 'segment',
          a: points[segment - 1]!,
          b: points[segment]!,
          width: 6,
          widthUnit: 'screen',
        },
        // The layer is below symbols, whose bodies and pins keep their hits.
        priority: -1,
        ...(path ? { data: { segment: segment - 1 } } : { enabled: airLineHitsEnabled }),
      });
    }
  }
  geometryCache.set(doc, geometry);
  return geometry;
}

type DrawingStyle = {
  level: Connection['basis'] | 'measured';
  stroke: string;
  conflict: boolean;
};
type DrawingMotion = ReturnType<typeof schematicEditMotion>;
type DrawingElements = { shape: ReactElement; mark: ReactElement | null };

function drawingElements(
  drawing: Drawing,
  { level, stroke, conflict }: DrawingStyle,
  zoom: number,
  motion?: DrawingMotion,
  stationary?: DrawingElements,
): DrawingElements {
  const { id, kind } = drawing;
  const markAt = (at: Vec2) => (
    <g key={id} data-measured-connection={id}>
      <LevelMark at={at} color={stroke} zoom={zoom} />
    </g>
  );
  if (kind === 'wire') {
    const path = previewSchematicPath(drawing.path, drawing, motion);
    if (stationary && path === drawing.path) return stationary;
    return {
      shape: (
        <polyline
          key={id}
          data-connection={id}
          data-drawing={kind}
          points={path === drawing.path ? drawing.points : pointList(path)}
          fill="none"
          stroke={stroke}
          strokeDasharray={level === 'assumed' ? '6 4' : undefined}
          {...lineStyle}
        />
      ),
      mark: level === 'measured' ? markAt(drawingMidpoint(path, false, zoom)) : null,
    };
  }
  const a = previewSchematicEnd(drawing.a, drawing.start, motion);
  const b = previewSchematicEnd(drawing.b, drawing.end, motion);
  if (stationary && a === drawing.start && b === drawing.end) return stationary;
  const coordinates = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  const dash = level === 'measured' ? '2 3' : '6 4';
  return {
    shape: (
      <g key={id}>
        {conflict && (
          <line
            {...coordinates}
            {...lineStyle}
            stroke="var(--danger)"
            strokeDasharray={dash}
            strokeWidth={3.5}
          />
        )}
        <line
          {...coordinates}
          {...lineStyle}
          data-connection={id}
          data-drawing={kind}
          stroke={stroke}
          strokeDasharray={dash}
        />
      </g>
    ),
    mark: level === 'measured' ? markAt(segmentMidpoint(a, b)) : null,
  };
}

function junctionElement(
  { id, placed }: SchematicGeometry['junctions'][number],
  at: Vec2,
  zoom: number,
) {
  return (
    <circle
      key={id}
      data-junction={id}
      data-placed={placed}
      cx={at.x}
      cy={at.y}
      r={Math.max(junctionRadius, 2.5 / zoom)}
      fill={placed ? ink : 'none'}
      stroke={placed ? undefined : ink}
      strokeWidth={1.5}
      vectorEffect="non-scaling-stroke"
    />
  );
}

function SchematicConnections({
  snapshot,
  zoom,
  roleColor,
  hideSchematicAirLine,
  preview,
}: {
  snapshot: Snapshot;
  zoom: number;
  roleColor: ConnectionRoleColor;
  hideSchematicAirLine: HideSchematicAirLine | undefined;
  preview: Preview | null;
}) {
  const airLinesVisible = useAirLinesVisible();
  const items = useSessionStore(({ selection }) => selection.items);
  const { drawings, junctions, origins } = schematicGeometry(snapshot.doc);
  const stationary = useMemo(() => {
    const selected = new Set(items.filter(({ kind }) => kind === 'connection').map(({ id }) => id));
    return drawings.flatMap((drawing) => {
      const { id, kind, basis, memberKey } = drawing;
      if (kind === 'air' && (!airLinesVisible || hideSchematicAirLine?.(snapshot, memberKey))) {
        return [];
      }
      const level = snapshot.derived.connectionLevels?.[id]?.level ?? basis;
      const { color, conflict } = kind === 'air' ? roleColor(snapshot, memberKey) : {};
      const style = {
        level,
        stroke: selected.has(id)
          ? 'var(--accent)'
          : (color ?? (kind === 'wire' ? ink : 'var(--wire)')),
        conflict: Boolean(conflict),
      };
      return [{ drawing, style, elements: drawingElements(drawing, style, zoom) }];
    });
  }, [airLinesVisible, drawings, hideSchematicAirLine, items, roleColor, snapshot, zoom]);
  const stationaryJunctions = useMemo(
    () => junctions.map((junction) => junctionElement(junction, junction.at, zoom)),
    [junctions, zoom],
  );

  const motion = schematicEditMotion(preview, origins);
  const elements = stationary.map(({ drawing, style, elements }) =>
    motion ? drawingElements(drawing, style, zoom, motion, elements) : elements,
  );
  const junctionElements =
    motion?.kind === 'junction'
      ? junctions.map((junction, index) => {
          const at = previewSchematicJunction(junction.id, junction.at, motion);
          return at === junction.at
            ? stationaryJunctions[index]
            : junctionElement(junction, at, zoom);
        })
      : stationaryJunctions;
  return (
    <g data-layer="connections.schematic" pointerEvents="none" aria-hidden="true">
      {elements.map(({ shape }) => shape)}
      {junctionElements}
      {elements.map(({ mark }) => mark)}
    </g>
  );
}

export function createSchematicConnectionsLayer(
  roleColor: ConnectionRoleColor,
  hideSchematicAirLine?: HideSchematicAirLine,
): LayerSpec {
  return {
    id: 'connections.schematic',
    z: 8,
    previewOwners: SCHEMATIC_EDIT_OWNERS,
    render: ({ snapshot, zoom, preview }) => (
      <SchematicConnections
        snapshot={snapshot}
        zoom={zoom}
        roleColor={roleColor}
        hideSchematicAirLine={hideSchematicAirLine}
        preview={preview}
      />
    ),
    hits: (snapshot) => {
      const { hits, airLineMembers } = schematicGeometry(snapshot.doc);
      if (!hideSchematicAirLine) return hits;
      return hits.filter(({ id, kind }) => {
        const memberKey = kind === 'connection' ? airLineMembers.get(id) : undefined;
        return memberKey === undefined || !hideSchematicAirLine(snapshot, memberKey);
      });
    },
  };
}
