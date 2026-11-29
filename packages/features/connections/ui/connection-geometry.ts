import type { Snapshot } from '@pcbk/contracts';
import type { EndRef, Vec2 } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { endKey, inferredBoardEndpoints } from '@pcbk/domain/rules';

type Doc = Snapshot['doc'];
type Connection = Doc['connections'][number];
type Drawing = NonNullable<Connection['board']>;
export type AirLine = { connection: Connection; a: Vec2; b: Vec2; provisional: boolean };
export type Trace = { connection: Connection; board: Drawing; points: Vec2[] };
type Geometry = Pick<Doc, 'components' | 'junctions'> & {
  pxPerMm: number;
  airLines: AirLine[];
  traces: Trace[];
  junctionPositions: ReadonlyMap<string, Vec2>;
};

const endpointCache = new WeakMap<Doc, (end: EndRef) => Vec2 | undefined>();
const geometryCache = new WeakMap<Doc['connections'], Geometry>();

function endpointLookup(doc: Doc) {
  const components = new Map(doc.components.map((component) => [component.id, component]));
  const junctions = new Map(doc.junctions.map((junction) => [junction.id, junction.board?.at]));
  const pads = new Map<string, Map<string, Vec2>>();
  return (end: EndRef): Vec2 | undefined => {
    if ('junction' in end) return junctions.get(end.junction);
    const { c, p } = end.pin;
    let positions = pads.get(c);
    if (!positions) {
      positions = new Map();
      const component = components.get(c);
      if (component?.board) {
        for (const { pinId, at } of boardPads(
          component.board,
          component.pins.map(({ id }) => id),
          doc.scale.pxPerMm,
        )) {
          if (!positions.has(pinId)) positions.set(pinId, at);
        }
      }
      pads.set(c, positions);
    }
    return positions.get(p);
  };
}

export function connectionEndpoint(doc: Doc, end: EndRef): Vec2 | undefined {
  let lookup = endpointCache.get(doc);
  if (!lookup) {
    lookup = endpointLookup(doc);
    endpointCache.set(doc, lookup);
  }
  return lookup(end);
}

export function connectionPoints(
  doc: Doc,
  { a, b, board }: Pick<Connection, 'a' | 'b' | 'board'>,
): Vec2[] | undefined {
  const start = connectionEndpoint(doc, a);
  const end = connectionEndpoint(doc, b);
  return start && end ? [start, ...(board?.waypoints ?? []), end] : undefined;
}

export function connectionGeometry(doc: Doc): Geometry {
  const { components, connections, junctions } = doc;
  const { pxPerMm } = doc.scale;
  const cached = geometryCache.get(connections);
  // A measurement changes the snapshot without changing these geometry inputs.
  if (
    cached?.components === components &&
    cached.junctions === junctions &&
    cached.pxPerMm === pxPerMm
  ) {
    return cached;
  }
  const lookup = (end: EndRef) => connectionEndpoint(doc, end);
  const junctionPositions = inferredBoardEndpoints(doc, lookup);
  const geometry: Geometry = {
    components,
    junctions,
    pxPerMm,
    airLines: [],
    traces: [],
    junctionPositions,
  };
  for (const connection of connections) {
    const { board } = connection;
    if (board) {
      const points = connectionPoints(doc, connection);
      if (points) geometry.traces.push({ connection, board, points });
    } else {
      const placedA = lookup(connection.a);
      const placedB = lookup(connection.b);
      const a = placedA ?? junctionPositions.get(endKey(connection.a));
      const b = placedB ?? junctionPositions.get(endKey(connection.b));
      if (a && b) geometry.airLines.push({ connection, a, b, provisional: !placedA || !placedB });
    }
  }
  geometryCache.set(connections, geometry);
  return geometry;
}

export function drawingWidth(widthMm: number, pxPerMm: number, zoom: number): number {
  return Math.max(widthMm * pxPerMm, 1.4 / zoom);
}
