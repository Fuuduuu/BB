import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import type { Selection } from '@pcbk/ui';
import type { LessonTarget } from '../contract';
import { practiceBoard } from './practice';

type Component = Snapshot['doc']['components'][number];
export type PinPair = Extract<LessonTarget, { kind: 'pair' }>;

export const lessonIds = {
  inspect: 'guide.inspect',
  prepare: 'guide.prepare',
  photo: 'photo.image',
  calibrate: 'photo.calibrate',
  place: 'components.place',
  continuity: 'measurements.continuity',
  ground: 'nets.ground',
  connect: 'measurements.connect',
  power: 'nets.power',
  keypoints: 'measurements.keypoints',
} as const;

export const projectTarget: LessonTarget = { kind: 'project' };

const refOrder = new Intl.Collator('et', { numeric: true });

function contact(part: Component, pinId: string): MeasuredPin | undefined {
  const pin = part.pins.find(({ id }) => id === pinId);
  return pin && { c: part.id, p: pin.id, uid: pin.uid };
}

export function hasPin(snapshot: Snapshot, pin: MeasuredPin) {
  const part = snapshot.doc.components.find(({ id }) => id === pin.c);
  return !!part && contact(part, pin.p)?.uid === pin.uid;
}

export function findTargetPad(snapshot: Snapshot, target: LessonTarget) {
  if (target.kind !== 'pin' || !hasPin(snapshot, target.pin)) return;
  const { c, p } = target.pin;
  const component = snapshot.doc.components.find(({ id }) => id === c);
  if (!component?.board) return;
  return boardPads(component.board, [p], snapshot.doc.scale.pxPerMm)[0];
}

export function pinLabel(snapshot: Snapshot, pin: Pick<MeasuredPin, 'c' | 'p'>) {
  const component = snapshot.doc.components.find(({ id }) => id === pin.c);
  return component ? `${component.ref}.${pin.p}` : pin.p;
}

export function pinPolarity(name?: string) {
  switch (name) {
    case '+':
    case 'VBUS':
      return 'plus';
    case '−':
    case '-':
    case 'GND':
      return 'minus';
  }
}

export function connectorPair(
  part: Component,
  snapshot: Snapshot,
  practice: boolean,
): PinPair | undefined {
  if (!part.board || part.kind !== 'connector') return;
  const pads = boardPads(
    part.board,
    part.pins.map(({ id }) => id),
    snapshot.doc.scale.pxPerMm,
  );
  const localPins = pads.map(({ pinId }) => part.pins.find(({ id }) => id === pinId));
  const plus = localPins.find((pin) => pinPolarity(pin?.name) === 'plus');
  const minus = localPins.find((pin) => pinPolarity(pin?.name) === 'minus');
  const practiceUnnamed =
    practice &&
    part.ref === practiceBoard.component &&
    part.pins.length === 2 &&
    part.pins.every(({ name }) => !name);
  const at = contact(part, plus?.id ?? (practiceUnnamed ? '1' : ''));
  const ref = contact(part, minus?.id ?? (practiceUnnamed ? '2' : ''));
  if (!at || !ref || at.uid === ref.uid) return;
  if (!pads.some(({ pinId }) => pinId === at.p) || !pads.some(({ pinId }) => pinId === ref.p))
    return;
  return { kind: 'pair', at, ref };
}

export function powerPointType(part: Component) {
  if (part.kind !== 'wire_point' || part.board?.footprint !== 'point') return;
  const type = part.board.params.type;
  if (type === 'power_plus' || type === 'power_minus' || type === 'power_other') return type;
}

function firstConnectorPair(parts: readonly Component[], snapshot: Snapshot, practice: boolean) {
  for (const part of parts) {
    const pair = connectorPair(part, snapshot, practice);
    if (pair) return pair;
  }
}

function componentsByRef(snapshot: Snapshot) {
  return [...snapshot.doc.components].sort((a, b) => refOrder.compare(a.ref, b.ref));
}

function powerPointPair(components: readonly Component[]): PinPair | undefined {
  const plus = components.find((part) => powerPointType(part) === 'power_plus');
  const minus = components.find((part) => powerPointType(part) === 'power_minus');
  const at = plus && contact(plus, '1');
  const ref = minus && contact(minus, '1');
  return at && ref ? { kind: 'pair', at, ref } : undefined;
}

export function otherPowerPairs(snapshot: Snapshot, primary: PinPair, practice: boolean) {
  const components = componentsByRef(snapshot);
  const pairs: PinPair[] = [];
  for (const part of components) {
    if (part.id === primary.at.c) continue;
    const pair = connectorPair(part, snapshot, practice);
    if (pair) pairs.push(pair);
  }
  const points = powerPointPair(components);
  if (points && points.at.uid !== primary.at.uid) pairs.push(points);
  return pairs;
}

export function powerInput(snapshot: Snapshot, powerConnectorId: string | null, practice: boolean) {
  const components = componentsByRef(snapshot);
  const connectors = components.filter(({ kind, board }) => kind === 'connector' && board);
  const preferred = connectors.find(({ id, ref }) =>
    practice ? ref === practiceBoard.component : id === powerConnectorId,
  );
  const connector =
    (preferred && connectorPair(preferred, snapshot, practice)) ??
    firstConnectorPair(connectors, snapshot, practice);

  const points = connector ? [] : components.filter((part) => powerPointType(part) !== undefined);
  const pair = connector ?? powerPointPair(points);
  const placedId = pair?.at.c ?? preferred?.id ?? connectors[0]?.id ?? points[0]?.id;
  return { pair, placedId };
}

export function lessonTargets(
  snapshot: Snapshot,
  _selection: Selection,
  powerConnectorId: string | null = null,
  practice = false,
): ReadonlyMap<string, LessonTarget> {
  const targets = new Map<string, LessonTarget>();
  const { pair, placedId } = powerInput(snapshot, powerConnectorId, practice);

  if (placedId) targets.set(lessonIds.place, { kind: 'component', id: placedId });
  if (pair) {
    const ground = { kind: 'pin', pin: pair.ref } as const;
    const supply = { kind: 'pin', pin: pair.at } as const;
    targets.set(lessonIds.continuity, pair);
    targets.set(lessonIds.ground, ground);
    targets.set(lessonIds.connect, ground);
    targets.set(lessonIds.power, supply);
    targets.set(lessonIds.keypoints, supply);
  }
  return targets;
}

function padNearest(snapshot: Snapshot, part: Component, photo: { x: number; y: number }) {
  if (!part.board) return;
  const pads = boardPads(
    part.board,
    part.pins.map(({ id }) => id),
    snapshot.doc.scale.pxPerMm,
  );
  const distance = ({ at }: (typeof pads)[number]) => (at.x - photo.x) ** 2 + (at.y - photo.y) ** 2;
  const pad = pads.sort((a, b) => distance(a) - distance(b))[0];
  return pad && contact(part, pad.pinId);
}

export function practiceHintPin(snapshot: Snapshot, lessonId: string) {
  const hint = practiceBoard.measurementHints.find((entry) => entry.lessonId === lessonId);
  if (!hint) return;
  const part = snapshot.doc.components.find(({ ref, board }) => ref === hint.ref && board);
  if (!part) return;
  if ('near' in hint) return padNearest(snapshot, part, hint.near);
  const pin = part.pins.find(({ name }) => name === hint.name);
  return pin && contact(part, pin.id);
}

export function hasKeyPoints(snapshot: Snapshot, practice: boolean) {
  return practice
    ? !!practiceHintPin(snapshot, lessonIds.keypoints)
    : snapshot.doc.components.some(
        ({ board, kind, pins }) => board && (kind === 'ic' || kind === 'regulator') && pins.length,
      );
}

export function isKeyPoint(snapshot: Snapshot, pin: MeasuredPin, practice: boolean) {
  if (practice) return pin.uid === practiceHintPin(snapshot, lessonIds.keypoints)?.uid;
  const part = snapshot.doc.components.find(({ id }) => id === pin.c);
  return !!part?.board && (part.kind === 'ic' || part.kind === 'regulator');
}
