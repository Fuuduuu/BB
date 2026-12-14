import { MIGRATIONS, newBoardDoc } from '@pcbk/domain';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { blockFirstSave, deferred, projectSetup, seed } from './__tests__/project-helpers';
import * as storage from '../../adapters/src/storage-memory';
import { StorageError } from './ports';
import { createProjectService } from './project-service';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

test('create, close and reopen preserve content but start a fresh history and session', async () => {
  const { engine, host, projects, path } = await projectSetup();
  const firstSession = host.current()!.sessionId;
  engine.execute('demo.rename', { name: 'Renamed' });
  await projects.close();
  const reopened = await projects.open({ path });
  expect(reopened).toMatchObject({ ok: true, value: { name: 'Renamed', path, readOnly: false } });
  expect(host.current()!.sessionId).not.toBe(firstSession);
  expect(engine.snapshot().doc.name).toBe('Renamed');
  expect(engine.undo()).toEqual({ ok: false, error: { code: 'not_found', id: 'undo' } });
});
test('create validates a trimmed name before creating a file', async () => {
  const { projects, host, store } = await projectSetup({ create: false });
  expect(await projects.create({ name: '   ' })).toMatchObject({
    ok: false,
    error: { code: 'validation' },
  });
  expect(store.files.size).toBe(0);
  expect(host.current()).toBeNull();
  expect((await projects.create({ name: ' Board ' })).ok).toBe(true);
  expect(host.current()!.doc.name).toBe('Board');
});
test('opening the active path keeps its history and engine session', async () => {
  const { engine, host, projects, path } = await projectSetup();
  engine.execute('demo.rename', { name: 'Changed' });
  const session = host.current()!.sessionId;
  expect((await projects.open({ path })).ok).toBe(true);
  expect(host.current()!.sessionId).toBe(session);
  expect(engine.undo().ok).toBe(true);
});
test('a failed new open keeps the previous project loaded', async () => {
  const { engine, host, projects } = await projectSetup();
  engine.execute('demo.rename', { name: 'Kept' });
  const session = host.current()!.sessionId;
  expect(await projects.open({ path: 'missing.pcbk' })).toEqual({
    ok: false,
    error: { code: 'storage', reason: 'missing' },
  });
  expect(host.current()!.sessionId).toBe(session);
  expect(engine.snapshot().doc.name).toBe('Kept');
  expect(engine.undo().ok).toBe(true);
});
test('backups with projectId lists without an open project', async () => {
  const { projects, repo, path, host } = await projectSetup();
  expect((await projects.close()).ok).toBe(true);
  const opened = await repo.open(path);
  await repo.backupFull(opened.session, 'migration');
  await repo.close(opened.session);
  const backups = await repo.backups(opened.projectId);
  expect(backups).toHaveLength(1);

  expect(await projects.backups({ projectId: opened.projectId })).toEqual({
    ok: true,
    value: backups,
  });
  expect(host.current()).toBeNull();
});
test('backups without request still needs an open project', async () => {
  const { projects } = await projectSetup({ create: false });
  expect(await projects.backups()).toEqual({ ok: false, error: { code: 'stale_session' } });
});
test('newer format returns too_new, leaves engine unloaded and releases the failed open lock', async () => {
  const { projects, host, store, path } = await projectSetup({ create: false });
  seed(store, path, { ...newBoardDoc('Future'), format_version: 2 }, 2);
  expect(await projects.open({ path })).toEqual({
    ok: false,
    error: { code: 'storage', reason: 'too_new' },
  });
  expect(host.current()).toBeNull();
  const other = storage.createMemoryRepository(store);
  await expect(other.open(path)).resolves.toMatchObject({ formatVersion: 2 });
});
test('invalid_current_document_returns_validation_and_does_not_load', async () => {
  const { projects, host, store, path } = await projectSetup({ create: false });
  seed(store, path, { format_version: 1, rev: 0, name: 'Broken' });
  expect(await projects.open({ path })).toMatchObject({
    ok: false,
    error: { code: 'validation' },
  });
  expect(host.current()).toBeNull();
  expect(store.locks.size).toBe(0);
});
test('invalid_bb_document_is_distinct_from_foreign_file', async () => {
  const { projects, engine, store, memory, path } = await projectSetup();
  const previous = engine.snapshot();
  seed(store, 'broken.pcbk', { ...newBoardDoc('Vigane'), components: null });
  expect(await projects.open({ path: 'broken.pcbk' })).toMatchObject({
    ok: false,
    error: { code: 'validation', issues: [{ path: ['components'], code: 'invalid_type' }] },
  });
  expect(engine.snapshot()).toBe(previous);
  expect([...store.locks.keys()]).toEqual([path]);
  memory.failNext('not_project');
  expect(await projects.open({ path: 'foreign.pcbk' })).toEqual({
    ok: false,
    error: { code: 'storage', reason: 'not_project' },
  });
  expect(engine.snapshot()).toBe(previous);
  expect([...store.locks.keys()]).toEqual([path]);
  await projects.close();
});
test('older format is backed up before the real migration and persisted by flush', async () => {
  const calls: string[] = [];
  const { projects, host, store, path } = await projectSetup({
    create: false,
    wrap: (repo) => ({
      ...repo,
      async open(path) {
        calls.push('open');
        return repo.open(path);
      },
      async backupFull(session, reason) {
        calls.push(`backupFull:${reason}`);
        await repo.backupFull(session, reason);
      },
    }),
  });
  seed(store, path, { ...newBoardDoc('Legacy'), format_version: 0 }, 0);
  const previous = [...MIGRATIONS];
  MIGRATIONS.push({
    from: 0,
    up(raw) {
      calls.push('migrate');
      return { ...(raw as object), format_version: 1 };
    },
  });
  try {
    expect((await projects.open({ path })).ok).toBe(true);
    expect(calls).toEqual(['open', 'backupFull:migration', 'migrate']);
    expect(host.current()!.doc.format_version).toBe(1);
    expect(store.files.get(path)!.formatVersion).toBe(0);
    expect((await projects.backups()).ok).toBe(true);
    expect(store.backups.size).toBe(1);
    expect((await projects.flush()).ok).toBe(true);
    expect(store.files.get(path)!.formatVersion).toBe(1);
  } finally {
    MIGRATIONS.splice(0, MIGRATIONS.length, ...previous);
  }
});
test('read-only old format is never migrated or backed up as a writable open', async () => {
  const { projects, host, store, path } = await projectSetup({ create: false });
  seed(store, path, { ...newBoardDoc('Legacy'), format_version: 0 }, 0, true);
  expect(await projects.open({ path })).toEqual({
    ok: false,
    error: { code: 'storage', reason: 'read_only' },
  });
  expect(host.current()).toBeNull();
  expect(store.backups.size).toBe(0);
});
test('second open of the same file is locked until the first project closes', async () => {
  const { projects, store, path } = await projectSetup();
  const other = storage.createMemoryRepository(store);
  await expect(other.open(path)).rejects.toMatchObject({ reason: 'locked' });
  await projects.close();
  await expect(other.open(path)).resolves.toMatchObject({ path });
});
test('open shows last save time, not open time', async () => {
  vi.setSystemTime(new Date('2026-11-08T09:00:00Z'));
  const { engine, projects, path, statuses } = await projectSetup({
    wrap: (repo) => ({
      ...repo,
      async open(path) {
        return { ...(await repo.open(path)), backupFailed: true };
      },
    }),
  });
  const savedAt = '2026-11-08T10:00:00.000Z';
  vi.setSystemTime(new Date(savedAt));
  engine.execute('demo.rename', { name: 'Saved' });
  expect((await projects.flush()).ok).toBe(true);
  expect((await projects.close()).ok).toBe(true);

  vi.setSystemTime(new Date('2026-11-08T13:00:00Z'));
  const opened = await projects.open({ path });
  expect(opened).toMatchObject({ ok: true, value: { name: 'Saved' } });
  expect(statuses.at(-1)).toMatchObject({
    state: 'saved',
    rev: 1,
    at: savedAt,
    backupFailed: true,
    backupFailedOnOpen: true,
  });
});
test('discard releases the repository session without saving', async () => {
  const { engine, host, projects, memory, store, path } = await projectSetup();
  engine.execute('demo.rename', { name: 'Discarded' });
  projects.saveView({
    navigatorWidth: 340,
    navigatorOpen: true,
    navigatorTab: 'log',
    contextWidth: 340,
    contextOpen: true,
  });
  expect((await projects.discard()).ok).toBe(true);
  expect(host.current()).toBeNull();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(memory.documentWrites).toBe(0);
  expect(memory.viewWrites).toBe(0);

  const other = storage.createMemoryRepository(store);
  const reopened = await other.open(path);
  expect(reopened).toMatchObject({ doc: { name: 'Board', rev: 0 }, view: null });
  await other.close(reopened.session);
});
test('discard waits for an in-flight write and skips queued changes', async () => {
  let saving!: ReturnType<typeof blockFirstSave>;
  const { engine, host, projects, store, path } = await projectSetup({
    timing: { debounceMs: 10, maxWaitMs: 100 },
    wrap(repo) {
      saving = blockFirstSave(repo);
      return saving.repo;
    },
  });
  engine.execute('demo.rename', { name: 'Writing' });
  await vi.advanceTimersByTimeAsync(10);
  await saving.started;
  engine.execute('demo.rename', { name: 'Discarded' });
  const discarding = projects.discard();
  await vi.advanceTimersByTimeAsync(0);

  const other = storage.createMemoryRepository(store);
  await expect(other.open(path)).rejects.toMatchObject({ reason: 'locked' });
  saving.release();
  expect((await discarding).ok).toBe(true);
  expect(host.current()).toBeNull();
  await vi.advanceTimersByTimeAsync(100);
  expect(saving.requests).toHaveLength(1);
  const reopened = await other.open(path);
  expect(reopened.doc).toMatchObject({ name: 'Writing', rev: 1 });
  await other.close(reopened.session);
});
test('old timers and statuses do not affect a reopened session', async () => {
  const { engine, projects, host, store, path, statuses } = await projectSetup();
  engine.execute('demo.rename', { name: 'Pending old' });
  const oldSession = host.current()!.sessionId;
  seed(store, 'Other.pcbk', newBoardDoc('Other'));
  expect((await projects.open({ path: 'Other.pcbk' })).ok).toBe(true);
  const afterOpen = statuses.length;
  await vi.advanceTimersByTimeAsync(20000);
  expect(statuses.slice(afterOpen).some((status) => status.sessionId === oldSession)).toBe(false);
  expect(store.files.get(path)!.doc).toMatchObject({ name: 'Pending old' });
  expect(engine.snapshot().doc.name).toBe('Other');
});
test('copy rescues unsaved data after a storage failure without changing the original file', async () => {
  const { engine, projects, memory, store, path } = await projectSetup();
  engine.execute('demo.rename', { name: 'Rescued' });
  projects.saveView({
    navigatorWidth: 340,
    navigatorOpen: true,
    navigatorTab: 'log',
    contextWidth: 340,
    contextOpen: true,
  });
  memory.failNext('disk_full');
  expect((await projects.flush()).ok).toBe(false);
  const originalId = store.files.get(path)!.projectId;
  expect(await projects.copy({ dest: 'Rescue.pcbk', identity: 'same' })).toMatchObject({
    ok: true,
    value: { path: 'Rescue.pcbk', projectId: originalId },
  });
  expect(store.files.get('Rescue.pcbk')!.doc).toEqual(engine.snapshot().doc);
  expect(store.files.get('Rescue.pcbk')!.view).toEqual({
    navigatorWidth: 340,
    navigatorOpen: true,
    navigatorTab: 'log',
    contextWidth: 340,
    contextOpen: true,
    boardView: { zoom: 1, pan: { x: 0, y: 0 } },
    modules: {},
  });
  expect(store.files.get('Rescue.pcbk')!.journal).toHaveLength(1);
  expect(store.files.get(path)!.doc).toMatchObject({ name: 'Board', rev: 0 });
  expect(engine.undo().ok).toBe(true);
  expect((await projects.flush()).ok).toBe(true);
  expect(store.files.get('Rescue.pcbk')!.doc).toMatchObject({ name: 'Board', rev: 2 });
});
test('commands during copy are retained and saved into the new file', async () => {
  const started = deferred();
  const release = deferred();
  const { engine, projects, store, path } = await projectSetup({
    wrap: (repo) => ({
      ...repo,
      async copy(req) {
        started.resolve();
        await release.promise;
        return repo.copy(req);
      },
    }),
  });
  engine.execute('demo.rename', { name: 'Copied' });
  const copying = projects.copy({ dest: 'New.pcbk', identity: 'new' });
  await started.promise;
  engine.execute('demo.rename', { name: 'Later' });
  projects.saveView({
    navigatorWidth: 380,
    navigatorOpen: true,
    navigatorTab: 'components',
    contextWidth: 340,
    contextOpen: true,
  });
  release.resolve();
  expect((await copying).ok).toBe(true);
  expect(engine.snapshot().doc.name).toBe('Later');
  expect((await projects.flush()).ok).toBe(true);
  expect(store.files.get('New.pcbk')!.doc).toEqual(engine.snapshot().doc);
  expect(store.files.get('New.pcbk')!.view).toEqual({
    navigatorWidth: 380,
    navigatorOpen: true,
    navigatorTab: 'components',
    contextWidth: 340,
    contextOpen: true,
    boardView: { zoom: 1, pan: { x: 0, y: 0 } },
    modules: {},
  });
  expect(store.files.get('New.pcbk')!.journal).toHaveLength(2);
  expect(store.files.get('New.pcbk')!.projectId).not.toBe(store.files.get(path)!.projectId);
});

test('queued_project_actions_keep_call_time_session', async () => {
  for (const action of ['close', 'discard', 'copy'] as const) {
    const started = deferred();
    const release = deferred();
    const { projects, host, store } = await projectSetup({
      wrap: (repo) => ({
        ...repo,
        async open(path) {
          started.resolve();
          await release.promise;
          return repo.open(path);
        },
      }),
    });
    seed(store, 'B.pcbk', newBoardDoc('B'));
    const opening = projects.open({ path: 'B.pcbk' });
    await started.promise;
    const queued =
      action === 'copy'
        ? projects.copy({ dest: 'copy.pcbk', identity: 'new' })
        : projects[action]();
    release.resolve();
    const opened = await opening;
    expect(opened).toMatchObject({ ok: true, value: { path: 'B.pcbk' } });
    expect.soft(await queued, action).toEqual({ ok: false, error: { code: 'stale_session' } });
    expect.soft(host.current()?.doc.name, action).toBe('B');
    expect.soft(store.locks.has('B.pcbk'), action).toBe(true);
    expect.soft(store.files.has('copy.pcbk'), action).toBe(false);
  }
});

test('discard_rejects_commands_while_waiting_for_write', async () => {
  let saving!: ReturnType<typeof blockFirstSave>;
  const { engine, host, projects, store, path } = await projectSetup({
    timing: { debounceMs: 10, maxWaitMs: 100 },
    wrap(repo) {
      saving = blockFirstSave(repo);
      return saving.repo;
    },
  });
  expect(engine.execute('demo.rename', { name: 'Salvestamisel' }).ok).toBe(true);
  await vi.advanceTimersByTimeAsync(10);
  await saving.started;
  const before = engine.snapshot();
  const discard = projects.discard();
  expect.soft(engine.execute('demo.rename', { name: 'Hiline' })).toEqual({
    ok: false,
    error: { code: 'stale_session' },
  });
  await vi.advanceTimersByTimeAsync(0);
  expect.soft(engine.execute('demo.rename', { name: 'Hiline pärast ootamist' })).toEqual({
    ok: false,
    error: { code: 'stale_session' },
  });
  expect.soft(engine.undo()).toMatchObject({ ok: false });
  expect.soft(engine.snapshot().rev).toBe(before.rev);
  saving.release();
  expect(await discard).toEqual({ ok: true, value: undefined });
  await vi.advanceTimersByTimeAsync(100);
  expect(saving.requests).toHaveLength(1);
  expect(store.files.get(path)!.doc).toMatchObject({ name: 'Salvestamisel', rev: 1 });
  expect(host.current()).toBeNull();

  const started = deferred();
  const release = deferred();
  const blocked = await projectSetup({
    timing: { debounceMs: 10, maxWaitMs: 100 },
    wrap: (repo) => ({
      ...repo,
      async backups(projectId) {
        started.resolve();
        await release.promise;
        return repo.backups(projectId);
      },
    }),
  });
  const listing = blocked.projects.backups();
  await started.promise;
  expect(blocked.engine.execute('demo.rename', { name: 'Loobutud' }).ok).toBe(true);
  const queuedDiscard = blocked.projects.discard();
  await vi.advanceTimersByTimeAsync(100);
  expect.soft(blocked.memory.documentWrites).toBe(0);
  release.resolve();
  await listing;
  expect((await queuedDiscard).ok).toBe(true);
  expect.soft(blocked.store.files.get(blocked.path)!.doc).toMatchObject({ name: 'Board', rev: 0 });
});

test('previous_close_error_does_not_mask_active_save', async () => {
  const closeAttempts: string[] = [];
  let priorSession = '';
  let allowClose = false;
  const { engine, projects, store, statuses } = await projectSetup({
    wrap: (repo) => ({
      ...repo,
      async create(req) {
        const opened = await repo.create(req);
        priorSession = opened.session;
        return opened;
      },
      async close(session) {
        closeAttempts.push(session);
        if (session === priorSession && !allowClose) throw new StorageError('locked');
        await repo.close(session);
      },
      async save() {
        throw new StorageError('disk_full');
      },
    }),
  });
  seed(store, 'B.pcbk', newBoardDoc('B'));
  const opened = await projects.open({ path: 'B.pcbk' });
  expect(opened.ok).toBe(true);
  const targetSession = engine.snapshot().sessionId;
  expect.soft(statuses.at(-1)).toMatchObject({
    sessionId: targetSession,
    state: 'saved',
    previousReleases: [{ sessionId: priorSession, reason: 'locked' }],
  });
  expect(engine.execute('demo.rename', { name: 'Salvesta B' }).ok).toBe(true);
  expect.soft(await projects.flush()).toEqual({
    ok: false,
    error: { code: 'storage', reason: 'disk_full' },
  });
  expect.soft(statuses.at(-1)).toMatchObject({
    sessionId: targetSession,
    state: 'error',
    reason: 'disk_full',
    previousReleases: [{ sessionId: priorSession, reason: 'locked' }],
  });
  allowClose = true;
  const notice = statuses.at(-1) as unknown as {
    previousReleases?: { retry: () => Promise<boolean> }[];
  };
  if (notice.previousReleases) {
    expect(await notice.previousReleases[0]!.retry()).toBe(true);
    expect(closeAttempts.at(-1)).toBe(priorSession);
    expect(engine.snapshot().sessionId).toBe(targetSession);
    expect(statuses.at(-1)).toMatchObject({ state: 'error', reason: 'disk_full' });
  }
});

test('first_project_notice_uses_new_photo_repository', async () => {
  const { engine, host, repo, store, path } = await projectSetup({ create: false });
  seed(store, path, newBoardDoc('A'));
  seed(store, 'B.pcbk', newBoardDoc('B'));
  const clock = { now: () => new Date().toISOString() };
  let nextId = 0;
  let sessionB = '';
  const projects = createProjectService({
    engine,
    host,
    repo: {
      ...repo,
      async open(path) {
        const opened = await repo.open(path);
        if (path === 'B.pcbk') sessionB = opened.session;
        return opened;
      },
    },
    photos: {
      url: (session, id, variant) => '/' + session + '/' + variant + '/' + id,
      prune: async () => {},
      importBytes: async () => {
        throw new Error('No photo import expected');
      },
    },
    clock,
    ids: { newId: () => 'id_' + ++nextId },
  });
  const photoId = 'photo_1';
  const view = {
    navigatorWidth: 387,
    navigatorOpen: true,
    navigatorTab: 'log',
    contextWidth: 340,
    contextOpen: true,
  };
  expect((await projects.open({ path })).ok).toBe(true);
  const urlA = projects.photoUrl(photoId, 'original');
  const urls: (string | null)[] = [];
  const stop = engine.subscribe((snapshot) => {
    if (snapshot.doc.name !== 'B') return;
    urls.push(projects.photoUrl(photoId, 'original'));
    projects.saveView(view);
  });
  try {
    expect((await projects.open({ path: 'B.pcbk' })).ok).toBe(true);
    const urlB = '/' + sessionB + '/original/' + photoId;
    expect(urlA).not.toBe(urlB);
    expect(projects.photoUrl(photoId, 'original')).toBe(urlB);
    expect.soft(urls).toEqual([urlB]);
    expect((await projects.flush()).ok).toBe(true);
    expect.soft(store.files.get('B.pcbk')!.view).toMatchObject(view);
    expect(store.files.get(path)!.view).toBeNull();
  } finally {
    stop();
  }
});

test('create_restore_reports_already_published_destination', async () => {
  for (const action of ['create', 'restore'] as const) {
    const { projects, repo, store, path } = await projectSetup({
      wrap: (repo) => ({
        ...repo,
        async create(req) {
          const opened = await repo.create(req);
          return req.path === 'B.pcbk' ? { ...opened, doc: null } : opened;
        },
        async restore(req) {
          const opened = await repo.restore(req);
          return { ...opened, doc: null };
        },
      }),
    });
    const target = 'B.pcbk';
    expect((await projects.close()).ok).toBe(true);
    const source = await repo.open(path);
    await repo.backupFull(source.session, 'migration');
    const [backup] = await repo.backups(source.projectId);
    await repo.close(source.session);
    const failed =
      action === 'create'
        ? await projects.create({ name: 'B', path: target })
        : await projects.restore({ backup: backup!.file, dest: target });
    expect.soft(failed, action).toMatchObject({
      ok: false,
      error: { published: { path: target } },
    });
    expect.soft(store.files.has(target), action).toBe(true);
    expect.soft(store.locks.has(target), action).toBe(false);
    expect.soft(await projects.open({ path: target }), action).toMatchObject({
      ok: true,
      value: { path: target },
    });
    expect(await projects.restore({ backup: 'missing.pcbk', dest: 'never.pcbk' })).toEqual({
      ok: false,
      error: { code: 'storage', reason: 'missing' },
    });
  }
});
