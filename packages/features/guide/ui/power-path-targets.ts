import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import type { Selection } from '@pcbk/ui';
import type { LessonTarget } from '../contract';
import { practiceBoard } from './practice';

export const lessonIds = {
  prepare: 'guide.prepare',
  photo: 'photo.image',
  calibrate: 'photo.calibrate',
  place: 'components.place',
  pins: 'components.pins',
  ground: 'nets.ground',
  continuity: 'measurements.continuity',
  connect: 'measurements.connect',
  trace: 'connections.trace',
  safety: 'guide.safety',
} as const;

type PowerPathMemory = Readonly<{
  powerConnectorId?: string | null;
  powerPlusPin?: MeasuredPin | null;
}>;

export function findPin(snapshot: Snapshot, componentId: string | undefined, pinId: string) {
  const component = snapshot.doc.components.find(({ id }) => id === componentId);
  const pin = component?.pins.find(({ id }) => id === pinId);
  return component && pin ? { c: component.id, p: pin.id, uid: pin.uid } : undefined;
}

export function hasPin(snapshot: Snapshot, pin: MeasuredPin) {
  return findPin(snapshot, pin.c, pin.p)?.uid === pin.uid;
}

export function lessonTargets(
  snapshot: Snapshot,
  selection: Selection,
  groundPin: MeasuredPin | null = null,
  practice = false,
  { powerConnectorId, powerPlusPin }: PowerPathMemory = {},
): ReadonlyMap<string, LessonTarget> {
  const targets = new Map<string, LessonTarget>();
  const selected = selection.items.find((item) => item.kind === 'component' || item.kind === 'pin');
  const selectedId = selected?.kind === 'pin' ? selected.componentId : selected?.id;
  const selectedPin =
    selected?.kind === 'pin' ? findPin(snapshot, selected.componentId, selected.id) : undefined;
  const connector = snapshot.doc.components.find((part) =>
    practice ? part.ref === practiceBoard.component : part.id === (powerConnectorId ?? selectedId),
  );
  const plus = practice
    ? findPin(snapshot, connector?.id, practiceBoard.pin)
    : connector?.board && powerPlusPin?.c === connector.id && hasPin(snapshot, powerPlusPin)
      ? powerPlusPin
      : undefined;
  if (connector) {
    const component: LessonTarget = { kind: 'component', id: connector.id };
    targets.set(lessonIds.place, component);
    if (practice || powerConnectorId) {
      const pin =
        plus ??
        (!practice && !powerPlusPin && selectedPin?.c === connector.id ? selectedPin : undefined);
      targets.set(lessonIds.pins, pin ? { kind: 'pin', pin } : component);
    }
  }

  const ground = practice ? findPin(snapshot, connector?.id, '2') : (groundPin ?? selectedPin);
  if (ground) targets.set(lessonIds.ground, { kind: 'pin', pin: ground });
  if (!plus) return targets;

  const ref = practice ? ground : groundPin;
  if (!ref || ref.uid === plus.uid || !hasPin(snapshot, ref)) {
    targets.set(lessonIds.continuity, { kind: 'pin', pin: plus });
    return targets;
  }
  targets.set(lessonIds.continuity, { kind: 'pair', ref, at: plus });

  const diode = practice
    ? snapshot.doc.components.find(({ ref, board }) => ref === 'D1' && board)
    : undefined;
  const cathode = diode?.pins.find(({ name }) => name === 'K');
  const at = practice
    ? diode && cathode && { c: diode.id, p: cathode.id, uid: cathode.uid }
    : selectedPin;
  if (at && at.uid !== ref.uid && at.uid !== plus.uid) {
    const pair = { kind: 'pair', ref, at } as const;
    targets.set(lessonIds.connect, pair);
    targets.set(lessonIds.trace, pair);
  }
  return targets;
}
