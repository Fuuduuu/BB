import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { drawingSegmentPoints, wirePath } from '@pcbk/domain/geometry';
import { endKey } from '@pcbk/domain/rules';
import { useSessionStore } from '@pcbk/ui';
import type { LayerSpec, Preview } from '@pcbk/ui';
import type { ReactElement } from 'react';
import { memo, useMemo } from 'react';
import { airLineHitsEnabled, useAirLinesVisible } from './air-lines-view';
import { connectionGeometry, drawingWidth } from './connection-geometry';
import type { AirLine, Trace } from './connection-geometry';
import {
  CONNECTION_PREVIEW_OWNERS,
  connectionMotion,
  JUNCTION_DRAG_OWNER,
  previewConnectionPoints,
  previewEnd,
  previewJunction,
} from './connection-preview';
import { junctionDrag } from './junction-attachment';
import { drawingMidpoint, LevelMark } from './level-mark';
import { activeLayer } from './trace-geometry';
import { TRACE_TOOL_ID } from './trace-store';

type Doc = Snapshot['doc'];
type Incident = { count: number; drawnWidth: number };
export type ConnectionRoleColor = (
  snapshot: Pick<Snapshot, 'doc' | 'derived'>,
  memberKey: string,
) => { color?: string; conflict: boolean };
type RoleStyle = ReturnType<ConnectionRoleColor>;
type RoleLayerProps = {
  snapshot: Snapshot;
  preview: Preview | null;
  roleColor: ConnectionRoleColor;
};

const incidentCache = new WeakMap<Doc, Map<string, Incident>>();

function useSelectedConnections(): ReadonlySet<string> {
  const items = useSessionStore(({ selection }) => selection.items);
  return useMemo(
    () => new Set(items.filter(({ kind }) => kind === 'connection').map(({ id }) => id)),
    [items],
  );
}

// The board trace tool only targets real board geometry.
const provisionalHitEnabled = () => useSessionStore.getState().toolId !== TRACE_TOOL_ID;
const provisionalAirHitEnabled = () => provisionalHitEnabled() && airLineHitsEnabled();
const selectionMarginPx = 2;
const conflictExtraWidthPx = 2;

const AirLineShape = memo(function AirLineShape({
  a,
  b,
  color,
  conflict,
  measured,
  selected,
  zoom,
}: Pick<AirLine, 'a' | 'b'> & RoleStyle & { measured: boolean; selected: boolean; zoom: number }) {
  const stroke = color ?? 'var(--wire)';
  const width = 1.5;
  const outerWidth = width + (conflict ? conflictExtraWidthPx : 0);
  const coordinates = {
    x1: a.x,
    y1: a.y,
    x2: b.x,
    y2: b.y,
    strokeDasharray: measured ? '2 3' : '6 4',
    vectorEffect: 'non-scaling-stroke',
  };
  return (
    <>
      {selected && (
        <path
          d={`M ${a.x},${a.y} ${b.x},${b.y}`}
          fill="none"
          stroke="var(--sel)"
          strokeWidth={outerWidth + 2 * selectionMarginPx}
          strokeDasharray={coordinates.strokeDasharray}
          vectorEffect={coordinates.vectorEffect}
        />
      )}
      {conflict && <line {...coordinates} stroke="var(--danger)" strokeWidth={outerWidth} />}
      <line {...coordinates} stroke={stroke} strokeWidth={width} />
      {measured && (
        <LevelMark at={{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }} color={stroke} zoom={zoom} />
      )}
    </>
  );
});

function AirLines({ snapshot, preview, roleColor, zoom }: RoleLayerProps & { zoom: number }) {
  const visible = useAirLinesVisible();
  const selected = useSelectedConnections();
  const lines = useMemo(
    () =>
      visible
        ? connectionGeometry(snapshot.doc).airLines.map(({ connection, a, b }) => {
            const measured =
              snapshot.derived.connectionLevels?.[connection.id]?.level === 'measured';
            const props = {
              a,
              b,
              measured,
              selected: selected.has(connection.id),
              zoom: measured ? zoom : 1,
              ...roleColor(snapshot, endKey(connection.a)),
            };
            return { connection, props, shape: <AirLineShape key={connection.id} {...props} /> };
          })
        : [],
    [visible, snapshot, roleColor, selected, zoom],
  );
  if (lines.length === 0) return null;
  const motion = connectionMotion(preview, snapshot.doc);
  return (
    <g data-layer="connections.airLines" pointerEvents="none" aria-hidden="true">
      {lines.map(({ connection, props, shape }) => {
        const a = previewEnd(props.a, connection.a, motion);
        const b = previewEnd(props.b, connection.b, motion);
        return a === props.a && b === props.b ? (
          shape
        ) : (
          <AirLineShape key={connection.id} {...props} a={a} b={b} />
        );
      })}
    </g>
  );
}

export function createAirLinesLayer(roleColor: ConnectionRoleColor): LayerSpec {
  return {
    id: 'connections.airLines',
    z: 40,
    previewOwners: CONNECTION_PREVIEW_OWNERS,
    render: ({ snapshot, preview, zoom }) => (
      <AirLines snapshot={snapshot} preview={preview} roleColor={roleColor} zoom={zoom} />
    ),
    hits: ({ doc }) =>
      connectionGeometry(doc).airLines.map(({ connection, a, b, provisional }) => ({
        id: connection.id,
        kind: 'connection',
        shape: { type: 'segment', a, b, width: 6, widthUnit: 'screen' },
        priority: 1,
        enabled: provisional ? provisionalAirHitEnabled : airLineHitsEnabled,
      })),
  };
}

type TraceMarkProps = Pick<Trace, 'points'> & {
  wire: boolean;
  stroke: string;
  opacity: number;
  zoom: number;
};

const TraceMark = memo(function TraceMark({ points, wire, stroke, opacity, zoom }: TraceMarkProps) {
  return (
    <LevelMark
      at={drawingMidpoint(points, wire, zoom)}
      color={stroke}
      zoom={zoom}
      opacity={opacity}
    />
  );
});

const TraceShape = memo(function TraceShape({
  points,
  wire,
  stroke,
  opacity,
  pxPerMm,
  widthMm,
  zoom,
  conflict,
  selected,
}: TraceMarkProps & { pxPerMm: number; widthMm: number; conflict: boolean; selected: boolean }) {
  const Shape = wire ? 'path' : 'polyline';
  const coordinates = wire ? wirePath(points) : points.map(({ x, y }) => `${x},${y}`).join(' ');
  const geometry = wire ? { d: coordinates } : { points: coordinates };
  const style = {
    fill: 'none',
    strokeWidth: drawingWidth(widthMm, pxPerMm, zoom),
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    opacity,
  };
  const outerWidth = style.strokeWidth + (conflict ? conflictExtraWidthPx / zoom : 0);
  return (
    <>
      {selected && (
        <path
          {...style}
          d={wire ? coordinates : `M ${coordinates}`}
          stroke="var(--sel)"
          strokeWidth={outerWidth + (2 * selectionMarginPx) / zoom}
        />
      )}
      {conflict && (
        <Shape {...geometry} {...style} stroke="var(--danger)" strokeWidth={outerWidth} />
      )}
      <Shape {...geometry} {...style} stroke={stroke} />
    </>
  );
});

function TraceDrawings({ snapshot, preview, roleColor, zoom }: RoleLayerProps & { zoom: number }) {
  const selected = useSelectedConnections();
  const items = useMemo(() => {
    const { doc } = snapshot;
    const side = activeLayer(doc);
    return connectionGeometry(doc).traces.map(({ connection, board, points }) => {
      const wire = board.kind === 'wire';
      const { color, conflict } = roleColor(snapshot, endKey(connection.a));
      const markProps = {
        points,
        wire,
        stroke: color ?? (wire ? 'var(--wire)' : `var(--${board.layer})`),
        opacity: wire || side === board.layer ? 1 : 0.3,
        zoom,
      };
      const props = {
        ...markProps,
        conflict,
        selected: selected.has(connection.id),
        widthMm: board.widthMm,
        pxPerMm: doc.scale.pxPerMm,
      };
      const measured = snapshot.derived.connectionLevels?.[connection.id]?.level === 'measured';
      return {
        connection,
        props,
        markProps,
        shape: <TraceShape key={connection.id} {...props} />,
        mark: measured ? <TraceMark key={connection.id} {...markProps} /> : null,
      };
    });
  }, [snapshot, roleColor, selected, zoom]);
  if (items.length === 0) return null;
  const motion = connectionMotion(preview, snapshot.doc);
  const shapes: ReactElement[] = [];
  const marks: ReactElement[] = [];
  for (const { connection, props, markProps, shape, mark } of items) {
    const points = previewConnectionPoints(props.points, connection, motion);
    const moved = points !== props.points;
    shapes.push(moved ? <TraceShape key={connection.id} {...props} points={points} /> : shape);
    if (mark)
      marks.push(moved ? <TraceMark key={connection.id} {...markProps} points={points} /> : mark);
  }
  return (
    <g data-layer="connections.traces" pointerEvents="none" aria-hidden="true">
      {shapes}
      <g>{marks}</g>
    </g>
  );
}

export function createTracesLayer(roleColor: ConnectionRoleColor): LayerSpec {
  return {
    id: 'connections.traces',
    z: 38,
    previewOwners: CONNECTION_PREVIEW_OWNERS,
    render: ({ snapshot, preview, zoom }) => (
      <TraceDrawings snapshot={snapshot} preview={preview} roleColor={roleColor} zoom={zoom} />
    ),
    hits: ({ doc }, zoom) =>
      connectionGeometry(doc).traces.flatMap(({ connection, board, points }) => {
        const width = drawingWidth(board.widthMm, doc.scale.pxPerMm, zoom);
        return points.slice(1).flatMap((b, segment) => {
          const line = drawingSegmentPoints(points[segment]!, b, board.kind, zoom);
          return line.slice(1).map((point, index) => ({
            id: connection.id,
            kind: 'connection',
            shape: { type: 'segment', a: line[index]!, b: point, width },
            priority: 1,
            data: { segment },
          }));
        });
      }),
  };
}

function junctionIncidents(doc: Doc): Map<string, Incident> {
  const cached = incidentCache.get(doc);
  if (cached) return cached;
  const incidents = new Map<string, Incident>();
  for (const { a, b, board } of doc.connections) {
    for (const end of [a, b]) {
      if (!('junction' in end)) continue;
      const info = incidents.get(end.junction) ?? { count: 0, drawnWidth: 0 };
      info.count++;
      info.drawnWidth = Math.max(info.drawnWidth, board?.widthMm ?? 0);
      incidents.set(end.junction, info);
    }
  }
  incidentCache.set(doc, incidents);
  return incidents;
}

function junctionRadius(info: Incident | undefined, pxPerMm: number, zoom: number): number {
  return Math.max(2.5 / zoom, (2.5 * (info?.drawnWidth ?? 0) * pxPerMm) / 2);
}

const JunctionDot = memo(function JunctionDot({
  at,
  radius,
  color,
  open,
  zoom,
}: {
  at: Vec2;
  radius: number;
  color: string;
  open: boolean;
  zoom: number;
}) {
  return (
    <circle
      cx={at.x}
      cy={at.y}
      r={radius}
      fill={open ? 'none' : color}
      stroke={open ? color : undefined}
      strokeWidth={open ? 1.4 / zoom : undefined}
    />
  );
});

export const junctionsLayer: LayerSpec = {
  id: 'connections.junctions',
  z: 45,
  previewOwners: [JUNCTION_DRAG_OWNER],
  render({ snapshot: { doc }, preview, zoom }) {
    const incidents = junctionIncidents(doc);
    const motion = connectionMotion(preview);
    const { junctionPositions } = connectionGeometry(doc);
    return (
      <g data-layer="connections.junctions" pointerEvents="none" aria-hidden="true">
        {doc.junctions.map(({ id, board }) => {
          const at = junctionPositions.get(endKey({ junction: id }));
          if (!at) return null;
          const info = incidents.get(id);
          const color = board ? `var(--${board.layer})` : 'var(--ink)';
          return (
            <JunctionDot
              key={id}
              at={board ? previewJunction(at, id, motion) : at}
              radius={junctionRadius(info, doc.scale.pxPerMm, zoom)}
              color={color}
              open={!board || (info?.count === 1 && info.drawnWidth > 0)}
              zoom={zoom}
            />
          );
        })}
      </g>
    );
  },
  hits({ doc }, zoom) {
    const incidents = junctionIncidents(doc);
    const { junctionPositions } = connectionGeometry(doc);
    return doc.junctions.flatMap(({ id, board }) => {
      const at = junctionPositions.get(endKey({ junction: id }));
      return at
        ? [
            {
              id,
              kind: 'junction',
              shape: {
                type: 'point',
                at,
                r: junctionRadius(incidents.get(id), doc.scale.pxPerMm, zoom),
              },
              priority: board ? 3 : 1.5,
              ...(board ? { drag: junctionDrag(id, zoom) } : { enabled: provisionalHitEnabled }),
            },
          ]
        : [];
    });
  },
};
