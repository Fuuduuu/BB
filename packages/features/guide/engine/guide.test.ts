import { newBoardDoc } from '@pcbk/domain';
import { createEngine, createProjectService } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { createMemoryRepository } from '../../../adapters/src/storage-memory';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { engineFeatures, RESERVED_FIELDS } from '../../engine';
import { guideProgress, orderLessons } from '../contract';
import type { LessonSpec, LessonTarget } from '../contract';

const lessonId = 'photo.image';
const retiredLessonId = 'guide.retired';
const targets: ReadonlyMap<string, LessonTarget> = new Map([[lessonId, { kind: 'project' }]]);
const session = { prepared: false };

function lesson(id: string, overrides: Partial<Omit<LessonSpec, 'id'>> = {}): LessonSpec {
  return {
    id,
    level: 1,
    order: 0,
    title: 'Katsetund',
    what: 'Vaata katseplaati.',
    why: 'Leia tuntav detail.',
    how: 'Vaata plaadi fotot.',
    question: { text: 'Mis detail paistab?', why: 'See aitab plaati ära tunda.' },
    outcomes: { found: { answer: 'Leidsid detaili.', next: 'Vaata jalgu.' } },
    evidence: () => ({ status: 'pending', missing: 'Tõend puudub.' }),
    open: () => ({ opened: true }),
    ...overrides,
  };
}

test('guide_steps_have_unique_ids_and_stable_order', () => {
  const steps = Object.freeze([
    lesson('nets.inspect', { level: 2 }),
    lesson('photo.image', { order: 1 }),
    lesson('guide.prepare'),
    lesson('components.place', { order: 1 }),
  ]);
  const orderedIds = ['guide.prepare', 'components.place', 'photo.image', 'nets.inspect'];
  expect(orderLessons(steps).map(({ id }) => id)).toEqual(orderedIds);
  const reworded = steps.map((step, index) => ({ ...step, title: `Teine sõnastus ${index}` }));
  expect(orderLessons(reworded.reverse()).map(({ id }) => id)).toEqual(orderedIds);
  expect(() => orderLessons([...steps, lesson('photo.image', { level: 3 })])).toThrow(
    'photo.image',
  );
});

test('guide_skip_and_unskip_each_undo_in_one_step', () => {
  const doc = newBoardDoc('Õpetaja katseplaat');
  doc.guide.skipped = [retiredLessonId];
  const { engine } = setupWithAllFeatures(doc);
  const options = { id: lessonId };

  expect(engine.execute('guide.skip', options).ok).toBe(true);
  const skipped = engine.snapshot();
  expect(skipped.doc).toEqual({
    ...doc,
    rev: skipped.rev,
    guide: { skipped: [retiredLessonId, lessonId] },
  });
  expect(engine.execute('guide.skip', options).ok).toBe(true);
  expect(engine.snapshot()).toBe(skipped);
  expect(engine.undo().ok).toBe(true);
  expect(engine.snapshot().doc.guide.skipped).toEqual([retiredLessonId]);
  expect(engine.snapshot().history.canUndo).toBe(false);

  expect(engine.redo().ok).toBe(true);
  expect(engine.execute('guide.unskip', options).ok).toBe(true);
  const unskipped = engine.snapshot();
  expect(unskipped.doc).toEqual({ ...doc, rev: unskipped.rev });
  expect(engine.execute('guide.unskip', options).ok).toBe(true);
  expect(engine.snapshot()).toBe(unskipped);
  expect(engine.undo().ok).toBe(true);
  expect(engine.snapshot().doc.guide.skipped).toEqual([retiredLessonId, lessonId]);
  expect(engine.undo().ok).toBe(true);
  expect(engine.snapshot().doc.guide.skipped).toEqual([retiredLessonId]);
  expect(engine.snapshot().history.canUndo).toBe(false);
});

test('guide_skips_survive_reopen_and_reject_read_only_writes', async () => {
  const repo = createMemoryRepository();
  const clock = { now: () => '2026-12-06T10:00:00.000Z' };
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock,
  });
  const projects = createProjectService({
    engine,
    host,
    repo,
    clock,
    ids: idGenerator(),
    photos: {
      async prune() {},
      url: () => '',
      async importBytes() {
        throw new Error('See katse ei impordi fotosid.');
      },
    },
  });
  const path = 'Õpetaja katse.pcbk';
  const name = 'Õpetaja katseplaat';
  try {
    expect(await projects.create({ name, path })).toMatchObject({ ok: true });
    const firstSession = engine.snapshot().sessionId;
    expect(engine.execute('guide.skip', { id: lessonId }).ok).toBe(true);
    expect(await projects.flush()).toMatchObject({ ok: true });
    const saved = engine.snapshot();
    expect(await projects.close()).toMatchObject({ ok: true });

    expect(await projects.open({ path })).toMatchObject({ ok: true, value: { name, path } });
    const reopened = engine.snapshot();
    expect(reopened.sessionId).not.toBe(firstSession);
    expect(reopened.doc).toEqual(saved.doc);
    expect(reopened.doc.guide.skipped).toEqual([lessonId]);
    expect(reopened.history.canUndo).toBe(false);
    expect(await projects.close()).toMatchObject({ ok: true });

    repo.setReadOnly(path, true);
    expect(await projects.open({ path })).toMatchObject({
      ok: true,
      value: { readOnly: true },
    });
    const before = engine.snapshot();
    expect(before.doc.guide.skipped).toEqual([lessonId]);
    const steps = [
      lesson(lessonId, {
        evidence: (snapshot) => ({ status: 'done', evidence: snapshot.doc.name }),
      }),
    ];
    expect(guideProgress(before, steps, targets, session).lessons).toEqual([
      { id: lessonId, skipped: true, evidence: { status: 'done', evidence: name } },
    ]);
    const writes = repo.documentWrites;
    expect(engine.execute('guide.skip', { id: 'components.place' })).toEqual({
      ok: false,
      error: { code: 'read_only' },
    });
    expect(engine.execute('guide.unskip', { id: lessonId })).toEqual({
      ok: false,
      error: { code: 'read_only' },
    });
    expect(engine.snapshot()).toBe(before);
    expect(engine.snapshot().rev).toBe(saved.rev);
    expect(host.drainJournal()).toEqual([]);
    expect(await projects.close()).toMatchObject({ ok: true });
    expect(repo.documentWrites).toBe(writes);
  } finally {
    await projects.close();
  }
});

test('guide_progress_reads_snapshot_and_skip_keeps_done_counts', () => {
  const { engine } = setupWithAllFeatures(newBoardDoc('Katseplaat'));
  const mappedName = 'Kaardistatud katseplaat';
  const pending = { status: 'pending', missing: 'Plaadi tähis puudub.' } as const;
  const completed = {
    status: 'done',
    evidence: mappedName,
    measuredNetKeys: ['gnd', 'supply'],
  } as const;
  const steps = [
    lesson(lessonId, {
      evidence: (snapshot, at) =>
        at.kind === 'project' && snapshot.doc.name === mappedName ? completed : pending,
      open: () => {
        throw new Error('Tõendi lugemine ei ava tööriista.');
      },
    }),
  ];
  const initial = engine.snapshot();
  expect(guideProgress(initial, steps, targets, session)).toEqual({
    lessons: [{ id: lessonId, skipped: false, evidence: pending }],
    done: 0,
    measuredNets: 0,
  });
  expect(engine.snapshot()).toBe(initial);

  expect(engine.execute('guide.skip', { id: lessonId }).ok).toBe(true);
  const skippedPending = engine.snapshot();
  expect(guideProgress(skippedPending, steps, targets, session)).toEqual({
    lessons: [{ id: lessonId, skipped: true, evidence: pending }],
    done: 0,
    measuredNets: 0,
  });
  expect(engine.snapshot()).toBe(skippedPending);
  expect(engine.execute('guide.unskip', { id: lessonId }).ok).toBe(true);

  expect(engine.execute('project.rename', { name: mappedName }).ok).toBe(true);
  const mapped = engine.snapshot();
  expect(guideProgress(mapped, steps, targets, session)).toEqual({
    lessons: [{ id: lessonId, skipped: false, evidence: completed }],
    done: 1,
    measuredNets: 2,
  });
  expect(engine.snapshot()).toBe(mapped);

  expect(engine.execute('guide.skip', { id: lessonId }).ok).toBe(true);
  const skipped = engine.snapshot();
  expect(guideProgress(skipped, steps, targets, session)).toEqual({
    lessons: [{ id: lessonId, skipped: true, evidence: completed }],
    done: 1,
    measuredNets: 2,
  });
  expect(engine.snapshot()).toBe(skipped);
});
