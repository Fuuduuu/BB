import type { Snapshot } from '@pcbk/contracts';
import { boardPads } from '@pcbk/domain/geometry';

type Component = Snapshot['doc']['components'][number];
type EndRef = Snapshot['doc']['connections'][number]['a'];
type ImpactData = Pick<Snapshot['doc'], 'measurements' | 'connections' | 'netLabels' | 'scale'>;

function areaTraceLosses(component: Component, doc: ImpactData) {
  const board = component.board;
  if (!board || board.footprint === 'area') return [];
  const pinIds = component.pins.map(({ id }) => id);
  const lost = new Set(
    boardPads(board, pinIds, doc.scale.pxPerMm)
      .filter(({ pinId }) => !Object.hasOwn(board.customPads, pinId))
      .map(({ pinId }) => pinId),
  );
  const isLostPad = (end: EndRef) =>
    'pin' in end && end.pin.c === component.id && lost.has(end.pin.p);
  return doc.connections.filter(
    ({ a, b, board }) => board?.kind === 'trace' && (isLostPad(a) || isLostPad(b)),
  );
}

export function footprintImpact(
  component: Component,
  doc: ImpactData,
  targetIds: readonly string[],
  toArea: boolean,
) {
  const { measurements, connections, netLabels } = doc;
  const retained = new Set(targetIds);
  const removed = component.pins.filter(({ id }) => !retained.has(id));
  const lostIds = new Set(removed.map(({ id }) => id));
  const lostUids = new Set(removed.map(({ uid }) => uid));
  const affectedMeasurements = measurements.filter(
    ({ at, ref }) => lostUids.has(at.uid) || (ref !== undefined && lostUids.has(ref.uid)),
  );
  const isLostEnd = (end: EndRef) =>
    'pin' in end && end.pin.c === component.id && lostIds.has(end.pin.p);
  const affectedConnections = connections.filter(({ a, b }) => isLostEnd(a) || isLostEnd(b));
  const affectedLabels = netLabels.filter(({ anchor }) => isLostEnd(anchor));
  const connectedPins = new Set(
    affectedConnections.flatMap(({ a, b }) =>
      [a, b].flatMap((end) => ('pin' in end && end.pin.c === component.id ? [end.pin.p] : [])),
    ),
  );
  const unconnectedLabels = affectedLabels.filter(
    ({ anchor }) => 'pin' in anchor && !connectedPins.has(anchor.pin.p),
  );
  const lostTraces = toArea ? areaTraceLosses(component, doc) : [];
  const keepsOwnPads = component.pins.some(({ id }) =>
    Object.hasOwn(component.board?.customPads ?? {}, id),
  );
  const names = removed.filter(({ name }) => name?.trim()).length;
  const nc = removed.filter((pin) => pin.nc).length;
  return {
    pinIds: removed.map(({ id }) => id),
    measurements: affectedMeasurements.length,
    connections: affectedConnections.length,
    netLabels: affectedLabels.length,
    unconnectedLabels: unconnectedLabels.length,
    traceDrawings: lostTraces.length,
    keepsOwnPads,
    names,
    nc,
    hasImpact:
      affectedMeasurements.length +
        affectedConnections.length +
        affectedLabels.length +
        lostTraces.length +
        names +
        nc >
      0,
    // A changed identity, name or contact must be reviewed even if the totals stay equal.
    key: JSON.stringify({
      pins: removed,
      measurements: affectedMeasurements,
      connections: affectedConnections,
      netLabels: affectedLabels,
      lostTraces,
      keepsOwnPads,
    }),
  };
}

export function pinRanges(ids: readonly string[]): string {
  const numeric = ids.filter((id) => /^(0|[1-9]\d*)$/.test(id) && Number.isSafeInteger(Number(id)));
  const numericSet = new Set(numeric);
  const sorted = numeric.map(Number).sort((a, b) => a - b);
  const ranges: string[] = [];
  for (let index = 0; index < sorted.length; index++) {
    const start = sorted[index]!;
    let end = start;
    while (sorted[index + 1] === end + 1) end = sorted[++index]!;
    ranges.push(start === end ? String(start) : `${start}–${end}`);
  }
  return [...ranges, ...ids.filter((id) => !numericSet.has(id))].join(', ');
}
