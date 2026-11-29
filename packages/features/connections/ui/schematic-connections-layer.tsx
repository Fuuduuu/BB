import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints, schematicPath } from '@pcbk/domain/rules';
import { useSessionStore } from '@pcbk/ui';
import type { HitItem, LayerSpec } from '@pcbk/ui';
import { airLineHitsEnabled, useAirLinesVisible } from './air-lines-view';
import type { ConnectionRoleColor } from './layers';

type Doc = Snapshot['doc'];
type Connection = Doc['connections'][number];
type Drawing = Pick<Connection, 'id' | 'basis'> & {
  memberKey: string;
} & ({ kind: 'wire'; points: string } | { kind: 'air'; a: Vec2; b: Vec2 });
type SchematicGeometry = {
  drawings: Drawing[];
  junctions: { id: string; at: Vec2; placed: boolean }[];
  hits: HitItem[];
};

const ink = 'var(--ink)';
const junctionRadius = 0.5;
const lineStyle = { strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' };
const geometryCache = new WeakMap<Doc, SchematicGeometry>();

function schematicGeometry(doc: Doc): SchematicGeometry {
  const cached = geometryCache.get(doc);
  if (cached) return cached;
  const endpoints = schematicEndpoints(doc);
  const geometry: SchematicGeometry = { drawings: [], junctions: [], hits: [] };
  for (const { id, schematic } of doc.junctions) {
    const at = endpoints.get(endKey({ junction: id }));
    if (!at) continue;
    geometry.junctions.push({ id, at, placed: schematic !== undefined });
    geometry.hits.push({
      kind: 'junction',
      id,
      shape: { type: 'point', at, r: junctionRadius },
      // An inferred junction can land on a pin. Prefer the pin over the junction there.
      priority: 1.5,
    });
  }
  for (const connection of doc.connections) {
    const memberKey = endKey(connection.a);
    const a = endpoints.get(memberKey);
    const b = endpoints.get(endKey(connection.b));
    if (!a || !b) continue;
    const path = schematicPath(connection, endpoints);
    const { id, basis } = connection;
    geometry.drawings.push(
      path
        ? {
            kind: 'wire',
            id,
            basis,
            memberKey,
            points: path.map(({ x, y }) => `${x},${y}`).join(' '),
          }
        : { kind: 'air', id, basis, memberKey, a, b },
    );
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

function SchematicConnections({
  snapshot,
  zoom,
  roleColor,
}: {
  snapshot: Snapshot;
  zoom: number;
  roleColor: ConnectionRoleColor;
}) {
  const airLinesVisible = useAirLinesVisible();
  const items = useSessionStore(({ selection }) => selection.items);
  const selected = new Set(items.filter(({ kind }) => kind === 'connection').map(({ id }) => id));
  const { drawings, junctions } = schematicGeometry(snapshot.doc);
  return (
    <g data-layer="connections.schematic" pointerEvents="none" aria-hidden="true">
      {drawings.map((drawing) => {
        const { id, kind, basis, memberKey } = drawing;
        const level = snapshot.derived.connectionLevels?.[id]?.level ?? basis;
        if (kind === 'wire') {
          return (
            <polyline
              key={id}
              data-connection={id}
              data-drawing={kind}
              points={drawing.points}
              fill="none"
              stroke={selected.has(id) ? 'var(--accent)' : ink}
              strokeDasharray={level === 'assumed' ? '6 4' : undefined}
              {...lineStyle}
            />
          );
        }
        if (!airLinesVisible) return null;
        const { a, b } = drawing;
        const { color, conflict } = roleColor(snapshot, memberKey);
        const coordinates = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
        const dash = level === 'measured' ? '2 3' : '6 4';
        return (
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
              stroke={selected.has(id) ? 'var(--accent)' : (color ?? 'var(--wire)')}
              strokeDasharray={dash}
            />
          </g>
        );
      })}
      {junctions.map(({ id, at, placed }) => (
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
      ))}
    </g>
  );
}

export function createSchematicConnectionsLayer(roleColor: ConnectionRoleColor): LayerSpec {
  return {
    id: 'connections.schematic',
    z: 8,
    render: ({ snapshot, zoom }) => (
      <SchematicConnections snapshot={snapshot} zoom={zoom} roleColor={roleColor} />
    ),
    hits: ({ doc }) => schematicGeometry(doc).hits,
  };
}
