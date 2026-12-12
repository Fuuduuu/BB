import type { useEngine } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { compareTimestamps, endKey, pinKey } from '@pcbk/domain/rules';
import type { LessonEvidence, LessonOpenResult, LessonSpec, LessonTarget } from '../contract';
import { guideEt as text } from './i18n/et';
import {
  connectorPair,
  hasKeyPoints,
  hasPin,
  isKeyPoint,
  lessonIds,
  otherPowerPairs,
  pinLabel,
  pinPolarity,
  powerInput,
  powerPointType,
  practiceHintPin,
} from './power-path-targets';
import type { PinPair } from './power-path-targets';
import { activePhoto, practiceBoard } from './practice';

export {
  findTargetPad,
  lessonIds,
  lessonTargets,
  pinLabel,
  projectTarget,
} from './power-path-targets';

type Execute = ReturnType<typeof useEngine>['execute'];
type ShortCheckReading = {
  at: MeasuredPin;
  ref: MeasuredPin;
  beep: boolean;
  note?: string;
  power: 'off' | 'unknown';
};

export interface GuideOpeners {
  openPhoto(snapshot: Snapshot): LessonOpenResult;
  openCalibration(snapshot: Snapshot): LessonOpenResult;
  importPhoto(snapshot: Snapshot, file: File): LessonOpenResult;
  openLibrary(snapshot: Snapshot): boolean;
  openComponentRecognition?(snapshot: Snapshot): boolean;
  openBeepAnchor?(snapshot: Snapshot, ref: MeasuredPin): boolean;
  openNetRole?(snapshot: Snapshot, pin: MeasuredPin): boolean;
  recordShortCheck?(execute: Execute, reading: ShortCheckReading): ReturnType<Execute>;
  photoDigest?(photoId: string): Promise<string | null>;
}

export function pinNet(snapshot: Snapshot, pin: MeasuredPin) {
  return snapshot.derived.nets?.netOf[pinKey(pin)];
}

export function hasRole(snapshot: Snapshot, pin: MeasuredPin, kind: 'ground' | 'power') {
  if (!hasPin(snapshot, pin)) return false;
  const key = pinNet(snapshot, pin);
  const net = snapshot.derived.nets?.list.find((item) => item.key === key);
  return (
    !!net &&
    !net.roleConflict &&
    snapshot.doc.roles.some((role) => role.id === net.roleId && role.kind === kind)
  );
}

export function groundUids(snapshot: Snapshot): ReadonlySet<string> {
  const roleIds = new Set(
    snapshot.doc.roles.filter(({ kind }) => kind === 'ground').map(({ id }) => id),
  );
  const nets = new Set(
    snapshot.derived.nets?.list
      .filter(({ roleId, roleConflict }) => !roleConflict && roleId && roleIds.has(roleId))
      .map(({ key }) => key),
  );
  return new Set(
    snapshot.doc.components.flatMap((part) =>
      part.pins
        .filter(({ id }) => {
          const key = snapshot.derived.nets?.netOf[pinKey({ c: part.id, p: id })];
          return key !== undefined && nets.has(key);
        })
        .map(({ uid }) => uid),
    ),
  );
}

function validContinuity(snapshot: Snapshot) {
  return snapshot.doc.measurements
    .flatMap((measurement) => {
      const { at, ref, beep, mode, staleByRepairId } = measurement;
      return mode === 'continuity' &&
        typeof beep === 'boolean' &&
        !staleByRepairId &&
        ref &&
        at.uid !== ref.uid &&
        hasPin(snapshot, at) &&
        hasPin(snapshot, ref)
        ? [{ ...measurement, ref, beep }]
        : [];
    })
    .sort((a, b) => compareTimestamps(a.takenAt, b.takenAt));
}

function readingsFrom(
  snapshot: Snapshot,
  anchor: MeasuredPin,
  readings = validContinuity(snapshot),
) {
  const recent = new Map<
    string,
    {
      pair: PinPair;
      reading: ReturnType<typeof validContinuity>[number];
    }
  >();
  for (const reading of readings) {
    const other =
      reading.at.uid === anchor.uid
        ? reading.ref
        : reading.ref.uid === anchor.uid
          ? reading.at
          : undefined;
    if (!other) continue;
    // Keep iteration order newest-last even when a pair is measured again.
    recent.delete(other.uid);
    recent.set(other.uid, { pair: { kind: 'pair', ref: anchor, at: other }, reading });
  }
  return recent;
}

export function latestPairReading(
  snapshot: Snapshot,
  target: LessonTarget,
  readings?: ReturnType<typeof validContinuity>,
) {
  if (target.kind !== 'pair' || !hasPin(snapshot, target.at) || !hasPin(snapshot, target.ref))
    return;
  return readingsFrom(snapshot, target.ref, readings).get(target.at.uid)?.reading;
}

export function shortCheckReading(snapshot: Snapshot, primary: PinPair, practice: boolean) {
  const readings = validContinuity(snapshot);
  const reading = latestPairReading(snapshot, primary, readings);
  if (reading?.beep || readings.length === 0) return { pair: primary, reading };
  for (const pair of otherPowerPairs(snapshot, primary, practice)) {
    const candidate = latestPairReading(snapshot, pair, readings);
    if (candidate?.beep) return { pair, reading: candidate };
  }
  return { pair: primary, reading };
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

function trailReadings(snapshot: Snapshot, target: LessonTarget, practice: boolean) {
  return target.kind === 'pin'
    ? [...readingsFrom(snapshot, target.pin).values()].filter(
        ({ pair }) => !sameConnectorPolarityPair(snapshot, pair, practice),
      )
    : [];
}

function sameConnectorPolarityPair(snapshot: Snapshot, pair: PinPair, practice: boolean) {
  if (pair.at.c !== pair.ref.c) {
    const at = snapshot.doc.components.find(({ id }) => id === pair.at.c);
    const ref = snapshot.doc.components.find(({ id }) => id === pair.ref.c);
    if (!at || !ref) return false;
    const atType = powerPointType(at);
    const refType = powerPointType(ref);
    return (
      (atType === 'power_plus' && refType === 'power_minus') ||
      (atType === 'power_minus' && refType === 'power_plus')
    );
  }
  const connector = snapshot.doc.components.find(({ id }) => id === pair.ref.c);
  if (connector?.kind !== 'connector') return false;
  const at = pinPolarity(connector.pins.find(({ id }) => id === pair.at.p)?.name);
  const ref = pinPolarity(connector.pins.find(({ id }) => id === pair.ref.p)?.name);
  if (at && ref && at !== ref) return true;
  const input = practice && connectorPair(connector, snapshot, practice);
  return (
    !!input &&
    ((input.at.uid === pair.at.uid && input.ref.uid === pair.ref.uid) ||
      (input.at.uid === pair.ref.uid && input.ref.uid === pair.at.uid))
  );
}

export function trailStatus(snapshot: Snapshot, target: LessonTarget, practice = false) {
  const readings = trailReadings(snapshot, target, practice);
  return (
    readings.filter(({ pair, reading }) => reading.beep && pairConnection(snapshot, pair)).at(-1) ??
    readings.at(-1)
  );
}

export function measurementHow(snapshot: Snapshot, target: LessonTarget, practice = false) {
  const readings = trailReadings(snapshot, target, practice);
  if (practice || readings.length === 0) return 'full';
  const nets = new Set(readings.map(({ pair }) => pinNet(snapshot, pair.at) ?? pinKey(pair.at)));
  return nets.size > 1 ? 'target' : 'short';
}

function readingEvidence(snapshot: Snapshot, pair: PinPair, measurementId: string): LessonEvidence {
  const net = pinNet(snapshot, pair.at);
  return {
    status: 'done',
    evidence: `${pinLabel(snapshot, pair.ref)} · ${pinLabel(snapshot, pair.at)}`,
    measurementId,
    measuredNetKeys: net ? [net] : [],
  };
}

function continuityEvidence(snapshot: Snapshot, target: LessonTarget): LessonEvidence {
  const reading = latestPairReading(snapshot, target);
  if (target.kind !== 'pair' || !reading)
    return {
      status: 'pending',
      missing: target.kind === 'pair' ? text.continuity.title : text.missingConnector,
    };
  return readingEvidence(snapshot, target, reading.id);
}

function connectEvidence(
  snapshot: Snapshot,
  target: LessonTarget,
  practice: boolean,
  kind: 'ground' | 'power',
): LessonEvidence {
  if (target.kind !== 'pin' || !hasPin(snapshot, target.pin))
    return { status: 'pending', missing: text.missingConnector };
  const hasAnchorRole = hasRole(snapshot, target.pin, kind);
  const display = trailStatus(snapshot, target, practice);
  if (hasAnchorRole && display?.reading.beep && pairConnection(snapshot, display.pair))
    return readingEvidence(snapshot, display.pair, display.reading.id);
  const lessonId = kind === 'ground' ? lessonIds.connect : lessonIds.power;
  if (practice && !practiceHintPin(snapshot, lessonId))
    return {
      status: 'pending',
      missing: text.missingPracticePart(kind === 'ground' ? 'D1' : 'R1'),
    };
  if (!hasAnchorRole)
    return {
      status: 'pending',
      missing: kind === 'ground' ? text.missingGround : text.missingPower,
    };
  if (display?.reading.beep === false && pairConnection(snapshot, display.pair))
    return { status: 'pending', missing: text.connectUnexpected };
  return { status: 'pending', missing: kind === 'ground' ? text.connect.what : text.power.what };
}

export function keyPointReading(snapshot: Snapshot, target: LessonTarget, practice: boolean) {
  if (target.kind !== 'pin') return;
  return trailReadings(snapshot, target, practice)
    .filter(({ pair }) => pair.at.c !== pair.ref.c && isKeyPoint(snapshot, pair.at, practice))
    .at(-1);
}

function keyPointEvidence(
  snapshot: Snapshot,
  target: LessonTarget,
  practice: boolean,
): LessonEvidence {
  if (target.kind !== 'pin') return { status: 'pending', missing: text.missingConnector };
  const measured = keyPointReading(snapshot, target, practice);
  if (measured) return readingEvidence(snapshot, measured.pair, measured.reading.id);
  return {
    status: 'pending',
    missing: hasKeyPoints(snapshot, practice)
      ? text.keypoints.what
      : practice
        ? text.missingPracticePart('D1')
        : text.missingKeyPoints,
  };
}

function evidence(fulfilled: boolean, value: string, missing: string): LessonEvidence {
  return fulfilled ? { status: 'done', evidence: value } : { status: 'pending', missing };
}

function ownerResult(opened: boolean): LessonOpenResult {
  return opened ? { opened: true } : { opened: false, reason: text.otherTarget };
}

export type InspectionAnswer = 'suspect' | 'clear';

export function createLessons(
  openers: GuideOpeners,
  practiceFor: (snapshot: Snapshot) => boolean = () => false,
  inspectionAnswerFor: () => InspectionAnswer | null = () => null,
): readonly LessonSpec[] {
  const openAnchor: LessonSpec['open'] = (snapshot, target) =>
    target.kind === 'pin' && hasPin(snapshot, target.pin)
      ? ownerResult(openers.openBeepAnchor?.(snapshot, target.pin) ?? false)
      : { opened: false, reason: text.missingConnector };

  return [
    {
      id: lessonIds.inspect,
      level: 1,
      order: -1,
      ...text.inspect,
      hints: text.inspect.more.map((hint) => ({ text: hint })),
      question: { text: text.inspect.what, why: text.inspect.why },
      outcomes: { inspected: { answer: text.done, next: text.prepare.what } },
      evidence: () => evidence(inspectionAnswerFor() !== null, text.done, text.inspect.what),
      open: () => ({ opened: true }),
    },
    {
      id: lessonIds.prepare,
      level: 1,
      order: 0,
      ...text.prepare,
      hints: [{ text: text.prepare.more }],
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
      hints: [{ text: text.calibrate.checkPhoto }, { text: text.calibrate.align }],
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
        const input = component && powerInput(snapshot, component.id, practiceFor(snapshot));
        return evidence(
          !!input?.pair && input.placedId === component?.id,
          component?.ref ?? '',
          text.place.what,
        );
      },
      open: (snapshot) => ownerResult(openers.openLibrary(snapshot)),
    },
    {
      id: lessonIds.continuity,
      level: 1,
      order: 4,
      ...text.continuity,
      helpSteps: text.continuity.help,
      question: { text: text.continuity.what, why: text.continuity.why },
      outcomes: { recorded: { answer: text.done, next: text.ground.what } },
      evidence: continuityEvidence,
      open: () => ({ opened: false, reason: text.otherTarget }),
    },
    {
      id: lessonIds.ground,
      level: 1,
      order: 5,
      ...text.ground,
      helpSteps: text.ground.help,
      question: { text: text.ground.what, why: text.ground.why },
      outcomes: { found: { answer: text.done, next: text.connect.what } },
      evidence: (snapshot, target) =>
        target.kind === 'pin'
          ? evidence(
              hasRole(snapshot, target.pin, 'ground'),
              pinLabel(snapshot, target.pin),
              text.missingGround,
            )
          : { status: 'pending', missing: text.missingConnector },
      open: (snapshot, target) =>
        target.kind === 'pin' && hasPin(snapshot, target.pin)
          ? ownerResult(openers.openNetRole?.(snapshot, target.pin) ?? false)
          : { opened: false, reason: text.missingConnector },
    },
    {
      id: lessonIds.connect,
      level: 1,
      order: 6,
      ...text.connect,
      helpSteps: text.connect.help,
      question: { text: text.connect.what, why: text.connect.why },
      outcomes: { connected: { answer: text.done, next: text.power.what } },
      hints: [{ text: text.connect.more }],
      evidence: (snapshot, target) =>
        connectEvidence(snapshot, target, practiceFor(snapshot), 'ground'),
      open: (snapshot, target) =>
        target.kind === 'pin' && !hasRole(snapshot, target.pin, 'ground')
          ? { opened: false, reason: text.missingGround }
          : openAnchor(snapshot, target),
    },
    {
      id: lessonIds.power,
      level: 1,
      order: 7,
      ...text.power,
      helpSteps: text.power.help,
      question: { text: text.power.what, why: text.power.why },
      outcomes: { connected: { answer: text.done, next: text.keypoints.what } },
      evidence: (snapshot, target) =>
        connectEvidence(snapshot, target, practiceFor(snapshot), 'power'),
      open: openAnchor,
    },
    {
      id: lessonIds.keypoints,
      level: 1,
      order: 8,
      ...text.keypoints,
      helpSteps: text.keypoints.help,
      question: { text: text.keypoints.what, why: text.keypoints.why },
      outcomes: { measured: { answer: text.done, next: '' } },
      evidence: (snapshot, target) => keyPointEvidence(snapshot, target, practiceFor(snapshot)),
      open: openAnchor,
    },
  ];
}
