import type { Vec2 } from '@pcbk/domain';
import { useSessionStore } from '@pcbk/ui';
import type { HitItem, LayerSpec } from '@pcbk/ui';
import { selectedConnectionId } from './connection-editing-layer';
import { schematicGeometry } from './schematic-connections-layer';
import {
  moveSchematicSegment,
  moveSchematicWaypoint,
  previewSchematicJunction,
  previewSchematicPath,
  SCHEMATIC_EDIT_OWNERS,
  SCHEMATIC_SEGMENT_OWNER,
  SCHEMATIC_WAYPOINT_OWNER,
  schematicEditMotion,
  schematicHandleId,
  segmentMidpoint,
} from './schematic-edit-geometry';

const HANDLE_SIZE = 6;
const JUNCTION_GRIP_OFFSET_PX = 12;
type HandleKind = 'waypoint' | 'segment';
type Handle = { kind: HandleKind; index: number; at: Vec2 };

function handles(path: readonly Vec2[]): Handle[] {
  const result: Handle[] = path.slice(1, -1).map((at, index) => ({ kind: 'waypoint', index, at }));
  path.slice(1).forEach((b, index) => {
    const a = path[index]!;
    if (a.x === b.x && a.y === b.y) return;
    result.push({ kind: 'segment', index, at: segmentMidpoint(a, b) });
  });
  return result;
}

function junctionGrip(at: Vec2, rank: number, zoom: number): Vec2 {
  // Separate junctions that share an anchor without changing the actual junction point.
  const distance = Math.max(JUNCTION_GRIP_OFFSET_PX / zoom, 2) * (1 + Math.floor(rank / 8));
  const angle = ((rank % 8) - 1) * (Math.PI / 4);
  return { x: at.x + distance * Math.cos(angle), y: at.y + distance * Math.sin(angle) };
}

function SchematicHandles({ snapshot, preview, zoom }: Parameters<LayerSpec['render']>[0]) {
  const selecting = useSessionStore(({ toolId }) => toolId === 'select');
  const id = useSessionStore(({ selection }) => selectedConnectionId(selection));
  if (!selecting) return null;
  const geometry = schematicGeometry(snapshot.doc);
  const wire = id ? geometry.wires.get(id) : undefined;
  if (!wire && geometry.junctionsAtPins.length === 0) return null;
  const motion = schematicEditMotion(preview, geometry.origins);
  const path = wire && previewSchematicPath(wire.path, wire, motion);
  const size = HANDLE_SIZE / zoom;
  const style = { fill: 'var(--panel)', stroke: 'var(--sel)', vectorEffect: 'non-scaling-stroke' };
  return (
    <g data-layer="connections.schematicEditing" pointerEvents="none" aria-hidden="true">
      {id &&
        path &&
        handles(path).map(({ kind, index, at }) => {
          const handle = schematicHandleId(id, index);
          return kind === 'waypoint' ? (
            <rect
              key={`${kind}:${handle}`}
              data-schematic-waypoint-handle={handle}
              x={at.x - size / 2}
              y={at.y - size / 2}
              width={size}
              height={size}
              strokeWidth={1.5}
              {...style}
            />
          ) : (
            <circle
              key={`${kind}:${handle}`}
              data-schematic-segment-handle={handle}
              cx={at.x}
              cy={at.y}
              r={size / 3}
              {...style}
            />
          );
        })}
      {geometry.junctionsAtPins.map(({ hit, rank }) => {
        const at = previewSchematicJunction(hit.id, hit.shape.at, motion);
        const grip = junctionGrip(at, rank, zoom);
        return (
          <g key={`junction:${hit.id}`}>
            <line x1={at.x} y1={at.y} x2={grip.x} y2={grip.y} {...style} />
            <circle
              data-schematic-junction-handle={hit.id}
              cx={grip.x}
              cy={grip.y}
              r={size / 2}
              {...style}
            />
          </g>
        );
      })}
    </g>
  );
}

function handleHit(id: string, { kind, index, at }: Handle, zoom: number): HitItem {
  const half = HANDLE_SIZE / (2 * zoom);
  const waypoint = kind === 'waypoint';
  return {
    kind,
    id: schematicHandleId(id, index),
    // Segment handles leave nearby pins and junctions accessible at low zoom.
    priority: waypoint ? 4 : 1.25,
    shape: { type: 'rect', at, half: { x: half, y: half }, angleDeg: 0 },
    target: { kind: 'connection', id },
    enabled() {
      const { selection, toolId } = useSessionStore.getState();
      return toolId === 'select' && selectedConnectionId(selection) === id;
    },
    drag: {
      owner: waypoint ? SCHEMATIC_WAYPOINT_OWNER : SCHEMATIC_SEGMENT_OWNER,
      commit(delta, api) {
        const current = schematicGeometry(api.snapshot().doc).wires.get(id)?.path;
        if (!current) return;
        const moved = waypoint
          ? moveSchematicWaypoint(current, index, delta)
          : moveSchematicSegment(current, index, delta);
        if (current === moved) return;
        api.execute('connections.updateSchematic', { id, waypoints: moved.slice(1, -1) });
      },
    },
  };
}

export const schematicEditingLayer: LayerSpec = {
  id: 'connections.schematicEditing',
  z: 55,
  previewOwners: SCHEMATIC_EDIT_OWNERS,
  render: (props) => <SchematicHandles {...props} />,
  hits: ({ doc }, zoom) => {
    const { wires, junctionsAtPins } = schematicGeometry(doc);
    const result = [...wires.values()].flatMap(({ id, path }) =>
      handles(path).map((handle) => handleHit(id, handle, zoom)),
    );
    const half = HANDLE_SIZE / (2 * zoom);
    for (const { hit, rank } of junctionsAtPins) {
      result.push({
        kind: 'junctionGrip',
        id: hit.id,
        priority: 1.75,
        shape: {
          type: 'rect',
          at: junctionGrip(hit.shape.at, rank, zoom),
          half: { x: half, y: half },
          angleDeg: 0,
        },
        target: { kind: 'junction', id: hit.id },
        enabled: () => useSessionStore.getState().toolId === 'select',
        drag: hit.drag,
      });
    }
    return result;
  },
};
