import type { EngineError, Snapshot } from '@pcbk/contracts';
import type { EndRef, MeasuredPin, Measurement, Vec2 } from '@pcbk/domain';
import { formatReading } from '@pcbk/domain/measure/reading';
import { compareTimestamps, endKey, pinKey } from '@pcbk/domain/rules';
import { netsEt } from './i18n/et';

export type Net = NonNullable<Snapshot['derived']['nets']>['list'][number];
export type ConnectionPoints = (
  doc: Snapshot['doc'],
  connection: Snapshot['doc']['connections'][number],
) => readonly Vec2[] | undefined;

export function pinMembers(components: Snapshot['doc']['components']) {
  const pins = new Map<string, MeasuredPin & { label: string }>();
  for (const { id: c, ref, pins: componentPins } of components) {
    for (const { id: p, name, uid } of componentPins) {
      pins.set(pinKey({ c, p }), { c, p, uid, label: `${ref}.${name || p}` });
    }
  }
  return pins;
}

export function netAnchor(
  net: Net,
  pins: ReturnType<typeof pinMembers>,
  junctions: Snapshot['doc']['junctions'],
): EndRef | undefined {
  for (const member of net.members) {
    const pin = pins.get(member);
    if (pin) return { pin: { c: pin.c, p: pin.p } };
  }
  const junction = junctions.find(({ id }) => endKey({ junction: id }) === net.members[0]);
  if (junction) return { junction: junction.id };
}

function currentMember(
  contact: MeasuredPin | undefined,
  members: Set<string>,
  pins: ReturnType<typeof pinMembers>,
) {
  if (!contact) return false;
  const key = pinKey(contact);
  return members.has(key) && pins.get(key)?.uid === contact.uid;
}

function measuredValue({ mode, overload, value, beep }: Measurement) {
  if (overload) return netsEt.overload;
  if (mode !== 'continuity' && value !== undefined) return formatReading({ value }, mode);
  if (mode === 'continuity' && beep !== undefined) {
    return beep ? netsEt.beepResult.yes : netsEt.beepResult.no;
  }
  return netsEt.unavailable;
}

function measurementRow(measurement: Measurement) {
  const { atLabel, id, mode, refLabel } = measurement;
  const pair = `${atLabel}${refLabel ? ` → ${refLabel}` : ''}`;
  const value = measuredValue(measurement);
  const modeName = netsEt.measurementModes[mode];
  const reading = mode === 'continuity' ? `${modeName} · ${value}` : `${value} ${modeName}`;
  return { id, text: `${reading} · ${pair}` };
}

export function netDetails(
  snapshot: Snapshot,
  net: Net,
  pinsByKey: ReturnType<typeof pinMembers>,
  connectionPoints: ConnectionPoints,
) {
  const { doc } = snapshot;
  const members = new Set(net.members);
  const pins = net.members.flatMap((key) => {
    const pin = pinsByKey.get(key);
    return pin ? [{ key, ...pin }] : [];
  });
  const connections = doc.connections.filter(({ a }) => members.has(endKey(a)));
  const { connectionLevels } = snapshot.derived;
  let measuredConnections = 0;
  let length = 0;
  for (const connection of connections) {
    if (connectionLevels?.[connection.id]?.level === 'measured') measuredConnections++;
    if (!connection.board) continue;
    const points = connectionPoints(doc, connection);
    if (!points) continue;
    for (let i = 1; i < points.length; i++) {
      const before = points[i - 1]!;
      const after = points[i]!;
      length += Math.hypot(after.x - before.x, after.y - before.y);
    }
  }
  const measurements = doc.measurements
    .filter(
      ({ at, ref }) =>
        currentMember(at, members, pinsByKey) || currentMember(ref, members, pinsByKey),
    )
    .reverse()
    .sort((a, b) => compareTimestamps(b.takenAt, a.takenAt))
    .map(measurementRow);
  return {
    pins,
    junctions: net.members.length - pins.length,
    connections,
    measuredConnections: connectionLevels === undefined ? undefined : measuredConnections,
    lengthMm: length / doc.scale.pxPerMm,
    measurements,
  };
}

export function netCommandError(error: EngineError) {
  return error.code === 'read_only' ? netsEt.readOnly : netsEt.commandFailed;
}
