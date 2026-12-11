import type { Snapshot } from '@pcbk/contracts';
import type { EndRef, MeasuredPin } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { endKey, pinKey, safetyRows } from '@pcbk/domain/rules';
import type { SafetyTarget } from '@pcbk/domain/rules';
import type { Selection } from '@pcbk/ui';
import type { LessonEvidence, LessonOpenResult, LessonSpec, LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import { activePhoto, practiceBoard } from './practice';

type TraceFrom = { end: EndRef } | { connectionId: string };
type Connection = Snapshot['doc']['connections'][number];

export interface GuideOpeners {
  openPhoto(snapshot: Snapshot): LessonOpenResult;
  openCalibration(snapshot: Snapshot): LessonOpenResult;
  importPhoto(snapshot: Snapshot, file: File): LessonOpenResult;
  openLibrary(snapshot: Snapshot): boolean;
  openComponentRecognition?(snapshot: Snapshot): boolean;
  openOwnPin(snapshot: Snapshot, componentId: string, pin?: MeasuredPin): boolean;
  openContinuity?(snapshot: Snapshot, ref: MeasuredPin, at: MeasuredPin): boolean;
  openSafetyMeasurement?(
    snapshot: Snapshot,
    pair: { at: MeasuredPin; ref: MeasuredPin; mode: 'resistance' | 'diode' },
  ): boolean;
  formatSafetyReading?(
    reading: { value: number } | { overload: true },
    mode: 'resistance' | 'diode',
  ): string;
  openNetRole?(snapshot: Snapshot, pin: MeasuredPin): boolean;
  openTrace?(snapshot: Snapshot, from: TraceFrom): boolean;
  photoDigest?(photoId: string): Promise<string | null>;
}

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

export const projectTarget: LessonTarget = { kind: 'project' };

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
  practice = false,
): ReadonlyMap<string, LessonTarget> {
  const targets = new Map<string, LessonTarget>();
  const selected = selection.items.find((item) => item.kind === 'component' || item.kind === 'pin');
  const selectedId = selected?.kind === 'pin' ? selected.componentId : selected?.id;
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
    const pair = { kind: 'pair', ref, at } as const;
    targets.set(lessonIds.continuity, pair);
    targets.set(lessonIds.connect, pair);
    targets.set(lessonIds.trace, pair);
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

export function pinLabel(snapshot: Snapshot, pin: Pick<MeasuredPin, 'c' | 'p'>) {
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

export function measurementHow(snapshot: Snapshot, target: LessonTarget, practice = false) {
  if (practice || target.kind !== 'pair') return 'full';
  const readings = validContinuity(snapshot);
  if (!readings.length) return 'full';
  const network = (pin: MeasuredPin) => pinNet(snapshot, pin) ?? pinKey(pin);
  const targetNetwork = network(target.at);
  return readings.every(({ at }) => network(at) === targetNetwork) ? 'short' : 'target';
}

function continuityEvidence(
  snapshot: Snapshot,
  target: LessonTarget,
  practice: boolean,
): LessonEvidence {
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

export function pairConnection(snapshot: Snapshot, target: LessonTarget) {
  if (target.kind !== 'pair' || !hasPin(snapshot, target.at) || !hasPin(snapshot, target.ref))
    return;
  const at = pinKey(target.at);
  const ref = pinKey(target.ref);
  return snapshot.doc.connections.find(({ a, b }) => {
    const start = endKey(a);
    const end = endKey(b);
    return (start === at && end === ref) || (start === ref && end === at);
  });
}

function connectEvidence(
  snapshot: Snapshot,
  target: LessonTarget,
  practice: boolean,
): LessonEvidence {
  const reading = latestPairReading(snapshot, target);
  const connection = pairConnection(snapshot, target);
  if (connection && reading?.beep === false)
    return { status: 'pending', missing: text.connectUnexpected };
  if (!connection || reading?.beep !== true)
    return { status: 'pending', missing: text.connect.what };
  return continuityEvidence(snapshot, target, practice);
}

function connectionNet(snapshot: Snapshot, connection: Connection) {
  return (
    snapshot.derived.nets?.netOf[endKey(connection.a)] ??
    snapshot.derived.nets?.netOf[endKey(connection.b)]
  );
}

function endPin(snapshot: Snapshot, end: EndRef) {
  return 'pin' in end ? findPin(snapshot, end.pin.c, end.pin.p) : undefined;
}

function isPlacedEnd(snapshot: Snapshot, end: EndRef) {
  if ('junction' in end)
    return !!snapshot.doc.junctions.find(({ id }) => id === end.junction)?.board;
  const pin = endPin(snapshot, end);
  return !!pin && !!findTargetPad(snapshot, { kind: 'pin', pin });
}

function undrawnConnection(snapshot: Snapshot, pin: MeasuredPin) {
  const net = pinNet(snapshot, pin);
  if (net === undefined) return;
  return snapshot.doc.connections.find(
    (connection) =>
      !connection.board &&
      connectionNet(snapshot, connection) === net &&
      isPlacedEnd(snapshot, connection.a) &&
      isPlacedEnd(snapshot, connection.b),
  );
}

export function traceStartLabel(snapshot: Snapshot, target: LessonTarget) {
  if (target.kind !== 'pair') return '';
  const connection = undrawnConnection(snapshot, target.at);
  if (!connection) return pinLabel(snapshot, target.at);
  return 'pin' in connection.a ? pinLabel(snapshot, connection.a.pin) : text.traceJunction;
}

export function traceHintTarget(snapshot: Snapshot, target: LessonTarget): LessonTarget {
  if (target.kind !== 'pair') return target;
  const connection = undrawnConnection(snapshot, target.at);
  const start = connection ? endPin(snapshot, connection.a) : target.at;
  return start ? { kind: 'pin', pin: start } : target;
}

export function traceHow(snapshot: Snapshot, target: LessonTarget, practice = false) {
  if (practice || target.kind !== 'pair') return 'full';
  const drawn = snapshot.doc.connections.filter(({ board }) => board?.kind === 'trace');
  if (!drawn.length) return 'full';
  const net = pinNet(snapshot, target.at);
  return net !== undefined &&
    drawn.every((connection) => connectionNet(snapshot, connection) === net)
    ? 'short'
    : 'target';
}

function traceEvidence(snapshot: Snapshot, target: LessonTarget): LessonEvidence {
  const net =
    target.kind === 'pair' && hasPin(snapshot, target.at) ? pinNet(snapshot, target.at) : undefined;
  const drawn =
    net !== undefined &&
    snapshot.doc.connections.find(
      (connection) =>
        connection.board?.kind === 'trace' && connectionNet(snapshot, connection) === net,
    );
  return evidence(!!drawn, text.traceRecorded, text.trace.what);
}

function evidence(fulfilled: boolean, value: string, missing: string): LessonEvidence {
  return fulfilled ? { status: 'done', evidence: value } : { status: 'pending', missing };
}

function ownerResult(opened: boolean): LessonOpenResult {
  return opened ? { opened: true } : { opened: false, reason: text.otherTarget };
}

export function createLessons(
  openers: GuideOpeners,
  practiceFor: (snapshot: Snapshot) => boolean = () => false,
  safetyTargets: () => readonly SafetyTarget[] = () => [],
): readonly LessonSpec[] {
  function openPair(snapshot: Snapshot, target: LessonTarget): LessonOpenResult {
    if (target.kind !== 'pair')
      return {
        opened: false,
        reason: practiceFor(snapshot) ? text.missingCathode : text.missingPair,
      };
    return ownerResult(
      target.ref.uid !== target.at.uid &&
        hasPin(snapshot, target.ref) &&
        hasPin(snapshot, target.at) &&
        (openers.openContinuity?.(snapshot, target.ref, target.at) ?? false),
    );
  }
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
      outcomes: { imported: { answer: text.done, next: text.calibrate.what } },
      evidence: (snapshot) => {
        const photo = activePhoto(snapshot);
        return photo
          ? { status: 'done', evidence: photo.name }
          : { status: 'pending', missing: text.photo.what };
      },
      open: openers.openPhoto,
    },
    {
      id: lessonIds.calibrate,
      level: 1,
      order: 2,
      ...text.calibrate,
      question: { text: text.calibrate.what, why: text.calibrate.why },
      outcomes: { calibrated: { answer: text.done, next: text.place.what } },
      hints: [{ text: text.calibrate.align }],
      evidence: (snapshot) =>
        evidence(
          !!activePhoto(snapshot) && snapshot.doc.scale.calibrated !== false,
          `${snapshot.doc.scale.pxPerMm.toLocaleString('et')} px/mm`,
          text.calibrate.what,
        ),
      open: openers.openCalibration,
    },
    {
      id: lessonIds.place,
      level: 1,
      order: 3,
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
      order: 4,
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
      order: 5,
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
      order: 6,
      ...text.continuity,
      helpSteps: text.continuity.help,
      reflect: text.continuity.reflects.beep,
      question: { text: text.continuity.what, why: text.continuity.why },
      outcomes: { recorded: { answer: text.done, next: text.connect.what } },
      evidence: (snapshot, target) => continuityEvidence(snapshot, target, practiceFor(snapshot)),
      open: openPair,
    },
    {
      id: lessonIds.connect,
      level: 1,
      order: 7,
      ...text.connect,
      helpSteps: text.connect.help,
      question: { text: text.connect.what, why: text.connect.why },
      outcomes: { connected: { answer: text.done, next: text.trace.what } },
      hints: [{ text: text.connect.more }],
      evidence: (snapshot, target) => connectEvidence(snapshot, target, practiceFor(snapshot)),
      open: openPair,
    },
    {
      id: lessonIds.trace,
      level: 1,
      order: 8,
      ...text.trace,
      helpSteps: text.trace.help,
      question: { text: text.trace.what, why: text.trace.why },
      outcomes: { traced: { answer: text.done, next: text.safetyEvidence.what } },
      hints: [{ text: text.trace.more }],
      evidence: traceEvidence,
      open(snapshot, target) {
        if (target.kind !== 'pair' || !hasPin(snapshot, target.at))
          return { opened: false, reason: text.missingPin };
        const connection = undrawnConnection(snapshot, target.at);
        const from = connection
          ? { connectionId: connection.id }
          : { end: { pin: { c: target.at.c, p: target.at.p } } };
        return ownerResult(openers.openTrace?.(snapshot, from) ?? false);
      },
    },
    {
      id: lessonIds.safety,
      level: 3,
      order: 9,
      title: text.safetyEvidence.title,
      what: text.safetyEvidence.what,
      why: text.safetyEvidence.why,
      how: text.safetyEvidence.how.join('\n'),
      helpSteps: text.safetyEvidence.help,
      reflect: text.safetyEvidence.reflect,
      question: { text: text.safetyEvidence.what, why: text.safetyEvidence.why },
      outcomes: {
        reviewed: { answer: text.safetyEvidence.decision, next: text.safetyEvidence.stop },
      },
      evidence(snapshot) {
        const rails = safetyRows(snapshot, safetyTargets()).filter((row) => row.powerRail);
        return evidence(
          rails.length > 0 && rails.every((row) => row.evidence),
          text.safetyEvidence.scope(rails.length),
          text.safetyEvidence.what,
        );
      },
      open(snapshot, target) {
        if (target.kind !== 'pair') return { opened: false, reason: text.missingPair };
        return ownerResult(
          openers.openSafetyMeasurement?.(snapshot, {
            at: target.at,
            ref: target.ref,
            mode: 'resistance',
          }) ?? false,
        );
      },
    },
  ];
}
