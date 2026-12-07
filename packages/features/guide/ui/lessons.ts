import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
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
}

export const lessonIds = {
  prepare: 'guide.prepare',
  photo: 'photo.image',
  place: 'components.place',
  pins: 'components.pins',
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
): ReadonlyMap<string, LessonTarget> {
  const targets = new Map<string, LessonTarget>();
  const selected = selection.items.find((item) => item.kind === 'component' || item.kind === 'pin');
  const selectedId = selected?.kind === 'pin' ? selected.componentId : selected?.id;
  const practice = isPracticeBoard(snapshot);
  const component = snapshot.doc.components.find((part) =>
    practice ? part.ref === practiceBoard.component : part.id === selectedId,
  );
  if (!component) return targets;

  const componentTarget: LessonTarget = { kind: 'component', id: component.id };
  targets.set(lessonIds.place, componentTarget);
  targets.set(lessonIds.pins, componentTarget);
  const pinId = practice ? practiceBoard.pin : selected?.kind === 'pin' ? selected.id : undefined;
  const pin = component.pins.find(({ id }) => id === pinId);
  if (pin)
    targets.set(lessonIds.pins, { kind: 'pin', pin: { c: component.id, p: pin.id, uid: pin.uid } });
  return targets;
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
      outcomes: { found: { answer: text.done, next: text.completed } },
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
  ];
}
