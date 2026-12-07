import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { z } from 'zod';

export const GuideLessonParamsSchema = z.strictObject({ id: z.string() });
export type GuideLessonParams = z.infer<typeof GuideLessonParamsSchema>;

declare module '@pcbk/contracts' {
  interface CommandMap {
    'guide.skip': GuideLessonParams;
    'guide.unskip': GuideLessonParams;
  }
}

export type LessonTarget =
  | { kind: 'project' }
  | { kind: 'component'; id: string }
  | { kind: 'pin'; pin: MeasuredPin }
  | { kind: 'pair'; ref: MeasuredPin; at: MeasuredPin }
  | { kind: 'net'; key: string }
  | { kind: 'rail'; railKey: string; ref: MeasuredPin }
  | { kind: 'connection'; id: string };

export type LessonEvidence =
  | { status: 'pending'; missing: string }
  | {
      status: 'done';
      evidence: string;
      measuredNetKeys?: readonly string[];
      measurementId?: string;
    };

export type LessonOpenResult = { opened: true } | { opened: false; reason: string };
export type LessonSession = Readonly<{ prepared: boolean }>;

export interface LessonSpec {
  /** A persistent, namespaced identifier independent of display text and order. */
  id: string;
  level: number;
  order: number;
  title: string;
  what: string;
  why: string;
  how: string;
  question: { text: string; why: string };
  outcomes: Readonly<Record<string, { answer: string; next: string }>>;
  hints?: readonly { text: string; open?: LessonSpec['open'] }[];
  helpSteps?: { question: string; place: string; answer: string };
  reflect?: { question: string; answer: string };
  evidence(snapshot: Snapshot, target: LessonTarget, session: LessonSession): LessonEvidence;
  open(snapshot: Snapshot, target: LessonTarget): LessonOpenResult;
}

export function orderLessons(lessons: readonly LessonSpec[]): LessonSpec[] {
  const ids = new Set<string>();
  for (const lesson of lessons) {
    if (ids.has(lesson.id)) throw new Error(`Duplicate lesson ID: ${lesson.id}`);
    ids.add(lesson.id);
  }
  return [...lessons].sort((a, b) => {
    const position = a.level - b.level || a.order - b.order;
    if (position !== 0 || a.id === b.id) return position;
    return a.id < b.id ? -1 : 1;
  });
}

export interface GuideProgress {
  lessons: readonly { id: string; evidence: LessonEvidence; skipped: boolean }[];
  done: number;
  measuredNets: number;
}

export function guideProgress(
  snapshot: Snapshot,
  lessons: readonly LessonSpec[],
  targets: ReadonlyMap<string, LessonTarget>,
  session: LessonSession,
): GuideProgress {
  const skipped = new Set(snapshot.doc.guide.skipped);
  const measuredNets = new Set<string>();
  let done = 0;
  const results = orderLessons(lessons).map((lesson) => {
    const target = targets.get(lesson.id) ?? { kind: 'project' };
    const evidence = lesson.evidence(snapshot, target, session);
    if (evidence.status === 'done') {
      done++;
      for (const key of evidence.measuredNetKeys ?? []) measuredNets.add(key);
    }
    return { id: lesson.id, evidence, skipped: skipped.has(lesson.id) };
  });
  return { lessons: results, done, measuredNets: measuredNets.size };
}
