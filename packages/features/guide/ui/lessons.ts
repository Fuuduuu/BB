import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { pinKey } from '@pcbk/domain/rules';
import type { Selection } from '@pcbk/ui';
import type { LessonEvidence, LessonOpenResult, LessonSpec, LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import { practiceBoard } from './practice';

export interface GuideOpeners {
  openPhoto(snapshot: Snapshot): LessonOpenResult;
  openCalibration(snapshot: Snapshot): LessonOpenResult;
  importPhoto(snapshot: Snapshot, file: File): LessonOpenResult;
  openLibrary(snapshot: Snapshot): boolean;
  openOwnPin(snapshot: Snapshot, componentId: string, pin?: MeasuredPin): boolean;
  openContinuity?(snapshot: Snapshot, ref: MeasuredPin, at: MeasuredPin): boolean;
  openNetRole?(snapshot: Snapshot, pin: MeasuredPin): boolean;
}

export const lessonIds = {
  prepare: 'guide.prepare',
  photo: 'photo.image',
  place: 'components.place',
  pins: 'components.pins',
  ground: 'nets.ground',
  continuity: 'measurements.continuity',
} as const;

export const projectTarget: LessonTarget = { kind: 'project' };

function activePhoto(snapshot: Snapshot) {
  return snapshot.doc.photos.find(({ id }) => id === snapshot.doc.activePhotoId);
}

export function isPracticeBoard(snapshot: Snapshot): boolean {
  return activePhoto(snapshot)?.name === practiceBoard.photoName;
}

export function findTargetPad(snapshot: Snapshot, target: LessonTarget) {
  if (target.kind !== 'pin') return;
  const { c, p, uid } = target.pin;
  const component = snapshot.doc.components.find(({ id }) => id === c);
  if (!component?.board || !component.pins.some((pin) => pin.id === p && pin.uid === uid)) return;
  return boardPads(component.board, [p], snapshot.doc.scale.pxPerMm)[0];
}

export function lessonTargets(
  snapshot: Snapshot,
  selection: Selection,
  groundPin: MeasuredPin | null = null,
): ReadonlyMap<string, LessonTarget> {
  const targets = new Map<string, LessonTarget>();
  const selected = selection.items.find((item) => item.kind === 'component' || item.kind === 'pin');
  const selectedId = selected?.kind === 'pin' ? selected.componentId : selected?.id;
  const practice = isPracticeBoard(snapshot);
  const component = snapshot.doc.components.find((part) =>
    practice ? part.ref === practiceBoard.component : part.id === selectedId,
  );
  const selectedPin =
    selected?.kind === 'pin' ? findPin(snapshot, selected.componentId, selected.id) : undefined;
  if (component) {
    const componentTarget: LessonTarget = { kind: 'component', id: component.id };
    targets.set(lessonIds.place, componentTarget);
    const pin = practice ? findPin(snapshot, component.id, practiceBoard.pin) : selectedPin;
    targets.set(lessonIds.pins, pin ? { kind: 'pin', pin } : componentTarget);
  }

  const ground = practice ? findPin(snapshot, component?.id, '2') : (groundPin ?? selectedPin);
  if (ground) targets.set(lessonIds.ground, { kind: 'pin', pin: ground });
  const ref = practice ? ground : groundPin;
  const diode = practice
    ? snapshot.doc.components.find(({ ref, board }) => ref === 'D1' && board)
    : undefined;
  const cathode = diode?.pins.find(({ name }) => name === 'K');
  const practiceAt = diode && cathode && { c: diode.id, p: cathode.id, uid: cathode.uid };
  const at = practice ? practiceAt : selectedPin;
  if (ref && at && ref.uid !== at.uid && hasPin(snapshot, ref)) {
    targets.set(lessonIds.continuity, { kind: 'pair', ref, at });
  }
  return targets;
}

function findPin(snapshot: Snapshot, componentId: string | undefined, pinId: string) {
  const component = snapshot.doc.components.find(({ id }) => id === componentId);
  const pin = component?.pins.find(({ id }) => id === pinId);
  return component && pin ? { c: component.id, p: pin.id, uid: pin.uid } : undefined;
}

function hasPin(snapshot: Snapshot, pin: MeasuredPin) {
  return findPin(snapshot, pin.c, pin.p)?.uid === pin.uid;
}

export function pinLabel(snapshot: Snapshot, pin: MeasuredPin) {
  const component = snapshot.doc.components.find(({ id }) => id === pin.c);
  return component ? `${component.ref}.${pin.p}` : pin.p;
}

function pinNet(snapshot: Snapshot, pin: MeasuredPin) {
  return snapshot.derived.nets?.netOf[pinKey(pin)];
}

function groundNetworks(snapshot: Snapshot) {
  const groundRoles = new Set(
    snapshot.doc.roles.filter(({ kind }) => kind === 'ground').map(({ id }) => id),
  );
  return new Set(
    snapshot.derived.nets?.list
      .filter(({ roleId, roleConflict }) => !roleConflict && roleId && groundRoles.has(roleId))
      .map(({ key }) => key),
  );
}

export function groundUids(snapshot: Snapshot): ReadonlySet<string> {
  const networks = groundNetworks(snapshot);
  const grounded = new Set<string>();
  for (const component of snapshot.doc.components) {
    for (const pin of component.pins) {
      const key = pinNet(snapshot, { c: component.id, p: pin.id, uid: pin.uid });
      if (key && networks.has(key)) grounded.add(pin.uid);
    }
  }
  return grounded;
}

function groundEvidence(snapshot: Snapshot, target: LessonTarget): LessonEvidence {
  if (target.kind !== 'pin' || !hasPin(snapshot, target.pin))
    return { status: 'pending', missing: text.missingPin };
  const netKey = pinNet(snapshot, target.pin);
  return evidence(
    !!netKey && groundNetworks(snapshot).has(netKey),
    pinLabel(snapshot, target.pin),
    text.missingGround,
  );
}

function validContinuity(snapshot: Snapshot) {
  return snapshot.doc.measurements.filter(
    (measurement) =>
      measurement.mode === 'continuity' &&
      typeof measurement.beep === 'boolean' &&
      !measurement.staleByRepairId &&
      !!measurement.ref &&
      measurement.at.uid !== measurement.ref.uid &&
      hasPin(snapshot, measurement.at) &&
      hasPin(snapshot, measurement.ref),
  );
}

export function latestPairReading(snapshot: Snapshot, target: LessonTarget) {
  if (target.kind !== 'pair') return;
  return validContinuity(snapshot)
    .filter(
      ({ at, ref }) =>
        (at.uid === target.at.uid && ref?.uid === target.ref.uid) ||
        (at.uid === target.ref.uid && ref?.uid === target.at.uid),
    )
    .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    .at(-1);
}

export function measurementHow(snapshot: Snapshot, target: LessonTarget) {
  if (isPracticeBoard(snapshot) || target.kind !== 'pair') return 'full';
  const readings = validContinuity(snapshot);
  if (!readings.length) return 'full';
  const network = (pin: MeasuredPin) => pinNet(snapshot, pin) ?? pinKey(pin);
  const targetNetwork = network(target.at);
  return readings.every(({ at }) => network(at) === targetNetwork) ? 'short' : 'target';
}

function continuityEvidence(snapshot: Snapshot, target: LessonTarget): LessonEvidence {
  const practice = isPracticeBoard(snapshot);
  if (target.kind !== 'pair')
    return { status: 'pending', missing: practice ? text.missingCathode : text.missingPair };
  const recorded = latestPairReading(snapshot, target);
  if (practice && recorded?.beep === false)
    return { status: 'pending', missing: text.unexpectedReading };
  if (!recorded) return { status: 'pending', missing: text.continuity.title };
  const netKey = pinNet(snapshot, target.at);
  return {
    status: 'done',
    evidence: `${pinLabel(snapshot, target.ref)} · ${pinLabel(snapshot, target.at)}`,
    measurementId: recorded.id,
    measuredNetKeys: netKey ? [netKey] : [],
  };
}

function evidence(fulfilled: boolean, value: string, missing: string): LessonEvidence {
  return fulfilled ? { status: 'done', evidence: value } : { status: 'pending', missing };
}

function ownerResult(opened: boolean): LessonOpenResult {
  return opened ? { opened: true } : { opened: false, reason: text.otherTarget };
}

export function createLessons(openers: GuideOpeners): readonly LessonSpec[] {
  return [
    {
      id: lessonIds.prepare,
      level: 1,
      order: 0,
      ...text.prepare,
      question: { text: text.prepare.what, why: text.prepare.why },
      outcomes: { confirmed: { answer: text.confirm, next: text.photo.what } },
      evidence: (_snapshot, _target, { prepared }) => evidence(prepared, text.done, text.safety),
      open: () => ({ opened: true }),
    },
    {
      id: lessonIds.photo,
      level: 1,
      order: 1,
      ...text.photo,
      question: { text: text.photo.what, why: text.photo.why },
      outcomes: { imported: { answer: text.done, next: text.place.what } },
      hints: [{ text: text.photo.scale, open: openers.openCalibration }],
      evidence: (snapshot) => {
        const photo = activePhoto(snapshot);
        return photo
          ? { status: 'done', evidence: photo.name }
          : { status: 'pending', missing: text.photo.what };
      },
      open: openers.openPhoto,
    },
    {
      id: lessonIds.place,
      level: 1,
      order: 2,
      ...text.place,
      question: { text: practiceBoard.question, why: text.place.why },
      outcomes: { placed: { answer: practiceBoard.answer, next: practiceBoard.next } },
      evidence: (snapshot, target) => {
        const component =
          target.kind === 'component'
            ? snapshot.doc.components.find(({ id }) => id === target.id)
            : undefined;
        return evidence(!!component?.board, component?.ref ?? '', text.place.what);
      },
      open: (snapshot) => ownerResult(openers.openLibrary(snapshot)),
    },
    {
      id: lessonIds.pins,
      level: 1,
      order: 3,
      ...text.pins,
      helpSteps: text.pinHelp,
      reflect: text.pinReflection,
      question: { text: text.pins.what, why: text.pins.why },
      outcomes: { found: { answer: text.done, next: text.ground.what } },
      evidence: (snapshot, target) => {
        if (target.kind === 'pin' && findTargetPad(snapshot, target)) {
          const part = snapshot.doc.components.find(({ id }) => id === target.pin.c);
          if (part) return { status: 'done', evidence: `${part.ref}.${target.pin.p}` };
        }
        return { status: 'pending', missing: text.missingPin };
      },
      open(snapshot, target) {
        if (target.kind === 'pin')
          return ownerResult(openers.openOwnPin(snapshot, target.pin.c, target.pin));
        if (target.kind === 'component')
          return ownerResult(openers.openOwnPin(snapshot, target.id));
        return { opened: false, reason: text.missingPin };
      },
    },
    {
      id: lessonIds.ground,
      level: 1,
      order: 4,
      ...text.ground,
      helpSteps: text.ground.help,
      reflect: text.ground.reflect,
      question: { text: text.ground.what, why: text.ground.why },
      outcomes: { found: { answer: text.done, next: text.continuity.title } },
      evidence: groundEvidence,
      open: (snapshot, target) =>
        target.kind === 'pin' && hasPin(snapshot, target.pin)
          ? ownerResult(openers.openNetRole?.(snapshot, target.pin) ?? false)
          : { opened: false, reason: text.missingPin },
    },
    {
      id: lessonIds.continuity,
      level: 1,
      order: 5,
      ...text.continuity,
      helpSteps: text.continuity.help,
      reflect: text.continuity.reflects.beep,
      question: { text: text.continuity.what, why: text.continuity.why },
      outcomes: { recorded: { answer: text.done, next: text.completed } },
      evidence: continuityEvidence,
      open(snapshot, target) {
        if (target.kind !== 'pair')
          return {
            opened: false,
            reason: isPracticeBoard(snapshot) ? text.missingCathode : text.missingPair,
          };
        return ownerResult(
          target.ref.uid !== target.at.uid &&
            hasPin(snapshot, target.ref) &&
            hasPin(snapshot, target.at) &&
            (openers.openContinuity?.(snapshot, target.ref, target.at) ?? false),
        );
      },
    },
  ];
}
