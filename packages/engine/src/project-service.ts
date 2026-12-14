import { BoardDocSchema, CURRENT_FORMAT_VERSION, migrateDoc, newBoardDoc } from '@pcbk/domain';
import type { BoardDoc } from '@pcbk/domain';
import { err, ok, parseViewState } from '@pcbk/contracts';
import type {
  DocumentEngine,
  EngineError,
  IdGen,
  ProjectInfo,
  ProjectService,
  Result,
  StorageReason,
} from '@pcbk/contracts';
import { z } from 'zod';
import { StorageError } from './ports';
import type { OpenedProject, PhotoStore, ProjectRepository } from './ports';
import type { Clock, EngineHost } from './types';
import { createSaveCoordinator, saveTiming, storageFailure } from './save-coordinator';
import type { SaveCoordinator, SaveNotice } from './save-coordinator';
import { validateDocument } from './invariants';
import { notify } from './events';
import { rejectCommandsDuringDiscard } from './engine';

const createSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  device: z.string().optional(),
  problem: z.string().optional(),
  path: z.string().min(1).optional(),
});
const openSchema = z.strictObject({ path: z.string().min(1) });
const copySchema = z.strictObject({
  dest: z.string().min(1),
  identity: z.enum(['same', 'new']),
  exclusive: z.boolean().optional(),
  replaceToken: z.string().min(1).optional(),
});
const restoreSchema = z.strictObject({ backup: z.string().min(1), dest: z.string().min(1) });
type Context = {
  opened: OpenedProject;
  sessionId: string;
  saver: SaveCoordinator;
  discarding?: Promise<void>;
};
type PendingRelease = { opened: OpenedProject; error?: EngineError; dismissed?: boolean };

function failureDetail(error: unknown): string {
  if (error instanceof StorageError) return error.reason;
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    if (!issue) return 'validation';
    // Record keys and Zod's generated messages can contain project data.
    const field = issue.path[0];
    const location =
      typeof field === 'string' && Object.hasOwn(BoardDocSchema.shape, field) ? field : 'document';
    // BoardDoc's custom issues carry fixed schema messages or domain invariant codes.
    return `${location}: ${issue.code === 'custom' ? issue.message : issue.code}`;
  }
  return 'unexpected_error';
}

export function createProjectService(opts: {
  engine: DocumentEngine;
  host: EngineHost;
  repo: ProjectRepository;
  photos: Pick<PhotoStore, 'prune' | 'url' | 'importBytes'>;
  clock: Clock;
  ids: IdGen;
  timing?: { debounceMs: number; maxWaitMs: number };
  warn?: (message: string) => void;
}): ProjectService {
  const timing = saveTiming(opts.timing);
  let active: Context | null = null;
  let captureInitialView: ((view: NonNullable<OpenedProject['view']>) => void) | null = null;
  let latest: SaveNotice | null = null;
  let lastSaveNotice: SaveNotice | null = null;
  const pendingReleases = new Map<string, PendingRelease>();
  let queue = Promise.resolve();
  const listeners = new Set<(status: SaveNotice) => void>();
  function display(status: SaveNotice) {
    lastSaveNotice = status;
    const previousReleases = [...pendingReleases.values()]
      .filter(({ error, dismissed }) => error && !dismissed)
      .map((release) =>
        Object.freeze({
          sessionId: release.opened.session,
          path: release.opened.path,
          reason: (release.error?.code === 'storage'
            ? release.error.reason
            : 'unknown') satisfies StorageReason,
          retry: async () => {
            const result = await serial(() => releaseSession(release));
            return result.ok;
          },
          dismiss: () => {
            release.dismissed = true;
            refreshReleaseNotices();
          },
        }),
      );
    latest = previousReleases.length
      ? Object.freeze({ ...status, previousReleases: Object.freeze(previousReleases) })
      : status;
    notify(listeners, latest);
  }
  function refreshReleaseNotices() {
    if (!active) {
      latest = null;
      lastSaveNotice = null;
    } else if (lastSaveNotice) display(lastSaveNotice);
  }
  async function releaseSession(release: PendingRelease): Promise<Result<void, EngineError>> {
    const { session } = release.opened;
    if (pendingReleases.get(session) !== release) return ok(undefined);
    try {
      await opts.repo.close(session);
      pendingReleases.delete(session);
      return ok(undefined);
    } catch (error) {
      release.error = storageFailure(error);
      return err(release.error);
    } finally {
      refreshReleaseNotices();
    }
  }
  async function releasePending() {
    let result: Result<void, EngineError> = ok(undefined);
    for (const release of [...pendingReleases.values()]) {
      const closed = await releaseSession(release);
      if (!closed.ok) result = closed;
    }
    return result;
  }
  function retire(opened: OpenedProject) {
    const release = { opened };
    pendingReleases.set(opened.session, release);
    return releaseSession(release);
  }
  function serial<T>(
    action: () => Promise<Result<T, EngineError>>,
  ): Promise<Result<T, EngineError>> {
    const work = queue.then(action).catch((error: unknown) => {
      const failure: EngineError =
        error instanceof z.ZodError
          ? { code: 'validation', issues: error.issues }
          : storageFailure(error);
      const reported =
        error instanceof StorageError && error.published
          ? { ...failure, published: error.published }
          : failure;
      return err<EngineError>(reported);
    });
    queue = work.then(() => undefined);
    return work;
  }
  const info = (context: Context): ProjectInfo => ({
    projectId: context.opened.projectId,
    fileId: context.opened.fileId,
    path: context.opened.path,
    sessionId: context.sessionId,
    name: opts.host.current()!.doc.name,
    readOnly: context.opened.readOnly,
    view: context.saver.currentView(),
  });
  function coordinate(
    opened: OpenedProject,
    sessionId: string,
    baseRev: number,
    needsSave: boolean,
    carriedView?: OpenedProject['view'],
    load?: () => void,
  ) {
    const before = active;
    const context = { opened, sessionId } as Context;
    let ready = false;
    let initial: SaveNotice | undefined;
    const publish = (status: SaveNotice) => {
      if (!ready) {
        initial = status;
        return;
      }
      if (active !== context || opts.host.current()?.sessionId !== status.sessionId) return;
      display(status);
    };
    active = context;
    let view = carriedView;
    try {
      // The first synchronous document listeners already see the new repository session.
      captureInitialView = (next) => {
        view = next;
      };
      load?.();
      context.saver = createSaveCoordinator({
        ...opts,
        timing,
        session: opened.session,
        sessionId,
        baseRev,
        savedAt: opened.savedAt,
        backupFailedOnOpen: opened.backupFailed,
        needsSave,
        view: opened.view,
        readOnly: opened.readOnly,
        onStatus: publish,
      });
      if (view) context.saver.saveView(view);
    } catch (error) {
      active = before;
      context.saver?.dispose();
      throw error;
    } finally {
      captureInitialView = null;
    }
    before?.saver.dispose();
    ready = true;
    if (initial) publish(initial);
    return context;
  }
  async function recordRecent(opened: OpenedProject, name: string) {
    try {
      await opts.repo.recordRecent?.(opened, name);
    } catch {
      // The recent-project list cannot invalidate an opened project.
    }
  }
  async function flushContext(context: Context): Promise<Result<void, EngineError>> {
    if (!context.discarding) return context.saver.flush();
    await context.discarding;
    return ok(undefined);
  }
  async function prepare(
    opened: OpenedProject,
  ): Promise<{ doc: BoardDoc; baseRev: number; migrated: boolean }> {
    const version = opened.formatVersion;
    if (!Number.isSafeInteger(version) || version < 0) throw new StorageError('not_project');
    if (version > CURRENT_FORMAT_VERSION) throw new StorageError('too_new');
    const header = z
      .object({ format_version: z.literal(version), rev: z.number().int().nonnegative() })
      .parse(opened.doc);
    const migrated = version < CURRENT_FORMAT_VERSION;
    if (migrated && opened.readOnly) throw new StorageError('read_only');
    if (migrated) await opts.repo.backupFull(opened.session, 'migration');
    const raw = migrateDoc(opened.doc, version);
    const doc = validateDocument(raw);
    opened.view = parseViewState(opened.view);
    return { doc, baseRev: header.rev, migrated };
  }
  async function acquire(
    operation: 'project_open' | 'project_create' | 'project_restore',
    open: () => Promise<OpenedProject>,
  ): Promise<Result<ProjectInfo, EngineError>> {
    const before = active;
    if (before) {
      const saved = await flushContext(before);
      if (!saved.ok) return saved;
    } else await releasePending();
    let opened: OpenedProject | undefined;
    const published = () =>
      operation !== 'project_open' && opened
        ? (opened.published ?? { path: opened.path })
        : undefined;
    let stage = 'repository';
    try {
      opened = await open();
      stage = 'validate';
      const prepared = await prepare(opened);
      if (!opened.readOnly) {
        stage = 'photo_prune';
        await opts.photos.prune(
          opened.session,
          prepared.doc.photos.map((photo) => photo.id),
        );
      }
      stage = 'activate';
      // Input may continue during open/migration: flush the previous project's newest state.
      if (before) {
        do {
          const saved = await flushContext(before);
          if (!saved.ok) {
            await retire(opened);
            const location = published();
            return location ? err({ ...saved.error, published: location }) : saved;
          }
        } while (!before.discarding && !before.saver.isClean());
      }
      const sessionId = opts.ids.newId('session');
      const readOnly = opened.readOnly;
      const context = coordinate(opened, sessionId, prepared.baseRev, prepared.migrated, null, () =>
        opts.host.load(sessionId, prepared.doc, readOnly),
      );
      if (before) await retire(before.opened);
      await recordRecent(opened, prepared.doc.name);
      return ok(info(context));
    } catch (error) {
      if (opened && active?.opened.session !== opened.session) await retire(opened);
      try {
        opts.warn?.(`${operation} ${stage}: ${failureDetail(error)}`);
      } catch {
        // Diagnostics must not replace the original open error.
      }
      const location = published();
      if (location) {
        if (error instanceof StorageError)
          throw new StorageError(error.reason, error.actualRev, error.published ?? location);
        throw new StorageError(
          error instanceof z.ZodError ? 'not_project' : 'unknown',
          undefined,
          location,
        );
      }
      throw error;
    }
  }
  async function unload(context: Context) {
    // Stop new document commands before awaiting asynchronous handle release.
    context.saver.dispose();
    active = null;
    opts.host.unload();
    return retire(context.opened);
  }
  return {
    create(req) {
      return serial(async () => {
        const params = createSchema.parse(req);
        return acquire('project_create', () => {
          const doc = newBoardDoc(params.name);
          if (params.device !== undefined) doc.device = params.device;
          if (params.problem !== undefined) doc.problem = params.problem;
          return opts.repo.create({ ...params, projectId: opts.ids.newId('project'), doc });
        });
      });
    },
    open(req) {
      return serial(async () => {
        const { path } = openSchema.parse(req);
        if (active?.opened.path === path) return ok(info(active));
        const previous = [...pendingReleases.values()].find(
          (release) => release.opened.path === path,
        );
        if (previous && active) {
          const closed = await releaseSession(previous);
          if (!closed.ok) return closed;
        }
        return acquire('project_open', () => opts.repo.open(path));
      });
    },
    flush() {
      return serial(async () => (active ? flushContext(active) : releasePending()));
    },
    close() {
      const context = active;
      return serial(async () => {
        if (active !== context) return err({ code: 'stale_session' });
        if (!context) return releasePending();
        do {
          const saved = await flushContext(context);
          if (!saved.ok) return saved;
        } while (!context.discarding && !context.saver.isClean());
        return unload(context);
      });
    },
    discard() {
      const context = active;
      const resumeCommands =
        context &&
        rejectCommandsDuringDiscard(opts.host, context.sessionId, () => active === context);
      // Stop the timers before this action waits in the project queue. An active write may finish.
      const settling =
        context &&
        (context.discarding ??= Promise.resolve().then(async () => {
          await context.saver.pause();
        }));
      void settling?.catch(() => undefined);
      return serial(async () => {
        if (active !== context) return err({ code: 'stale_session' });
        if (!context) return releasePending();
        await settling;
        return unload(context);
      }).finally(() => {
        resumeCommands?.();
        if (context && active === context && context.discarding === settling) {
          delete context.discarding;
          context.saver.resume();
        }
      });
    },
    saveView(view) {
      const parsed = parseViewState(view);
      if (!parsed) return;
      if (captureInitialView) captureInitialView(parsed);
      else if (!active?.discarding) active?.saver.saveView(parsed);
    },
    importPhoto(file) {
      return serial(async () => {
        if (!active || active.sessionId !== file.session) return err({ code: 'stale_session' });
        return ok(
          await opts.photos.importBytes(
            active.opened.session,
            file.bytes,
            opts.ids.newId('pho'),
            file.name,
          ),
        );
      });
    },
    photoUrl(id, variant) {
      return active ? opts.photos.url(active.opened.session, id, variant) : null;
    },
    status(listener) {
      listeners.add(listener);
      if (latest && opts.host.current()?.sessionId === latest.sessionId)
        notify(new Set([listener]), latest);
      return () => {
        listeners.delete(listener);
      };
    },
    copy(req) {
      const before = active;
      return serial(async () => {
        if (!before || active !== before) return err({ code: 'stale_session' });
        const params = copySchema.parse(req);
        await before.saver.pause(); // A failed source save must not prevent a rescue copy.
        const current = opts.host.current()!;
        const journal = opts.host.drainJournal();
        const copiedView = before.saver.currentView();
        let opened: Awaited<ReturnType<ProjectRepository['copy']>>;
        try {
          opened = await opts.repo.copy({
            ...params,
            session: before.opened.session,
            doc: current.doc,
            rev: current.rev,
            view: copiedView,
            journal,
            projectId:
              params.identity === 'same' ? before.opened.projectId : opts.ids.newId('project'),
            ...(params.identity === 'new' ? { copiedFromProjectId: before.opened.projectId } : {}),
          });
        } catch (error) {
          opts.host.requeueJournal(journal);
          if (!before.discarding) before.saver.resume();
          throw error;
        }
        const latestView = before.saver.currentView();
        const sessionId = before.opened.readOnly ? opts.ids.newId('session') : before.sessionId;
        const load = before.opened.readOnly
          ? () => opts.host.load(sessionId, opts.host.current()!.doc, false)
          : undefined;
        // Keep the live document/history: commands made during copy are still pending.
        const context = coordinate(opened, sessionId, current.rev, false, latestView, load);
        await retire(before.opened);
        await recordRecent(opened, current.doc.name);
        return ok({ ...info(context), fromMemory: opened.fromMemory });
      });
    },
    backups(req) {
      return serial(async () => {
        const projectId = req?.projectId ?? active?.opened.projectId;
        return projectId === undefined
          ? err({ code: 'stale_session' })
          : ok(await opts.repo.backups(projectId));
      });
    },
    restore(req) {
      return serial(async () => {
        const params = restoreSchema.parse(req);
        return acquire('project_restore', () => opts.repo.restore(params));
      });
    },
  };
}
