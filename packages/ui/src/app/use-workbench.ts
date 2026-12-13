import { useCallback, useEffect, useRef, useState } from 'react';
import { useEngine, useProjects } from '@pcbk/client';
import { sameViewState } from '@pcbk/contracts';
import type {
  AppHost,
  BackupsReq,
  CreateReq,
  EngineError,
  ProjectInfo,
  RecentProject,
  Result,
  StorageReason,
} from '@pcbk/contracts';
import { et } from '../shell/i18n/et';
import { photoBoardName } from '../shell/board-name';
import { pickPhotoFile } from './pick-photo-file';
import { useViewStore } from '../shell/view-store';
import { useProjectLists } from './use-project-lists';
import { sameProjectPath, useWorkbenchAction, useWorkbenchHost } from './use-workbench-host';

type CloseIntent = 'home' | 'host' | 'reload' | { open: string };
type CopyIntent = 'stay' | 'reload' | 'reload-picker' | 'close';
type PreviousRelease = { reason: StorageReason; dismiss: () => void };
type PublishedLocation = { path?: string; name?: string };

function errorText(error: EngineError) {
  if (error.code === 'storage') return et.reason[error.reason];
  if (error.code === 'read_only') return et.reason.read_only;
  if (error.code === 'stale_rev') return et.reason.stale_rev;
  return et.common.actionFailed;
}

function publishedErrorText(error: EngineError, operation: 'create' | 'restore') {
  const { published } = error as typeof error & { published?: PublishedLocation };
  if (operation === 'restore') {
    return published?.path ? et.project.restorePublished(published.path) : null;
  }
  if (published?.path) return et.project.createPublished(published.path);
  return published?.name ? et.project.createPublishedWeb(published.name) : null;
}

function closeReason(error: EngineError): StorageReason {
  if (error.code === 'storage') return error.reason;
  if (error.code === 'stale_rev') return 'stale_rev';
  return error.code === 'read_only' ? 'read_only' : 'unknown';
}

export function useWorkbench(
  host: AppHost,
  addPhoto?: (file: File) => Promise<Result<void, EngineError>>,
) {
  const engine = useEngine();
  const projects = useProjects();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [info, setInfo] = useState<ProjectInfo | null>(null);
  useEffect(() => {
    if (!photoError || !info) return;
    const clearAddedPhotoError = () => {
      const snapshot = engine.snapshot();
      if (snapshot.sessionId === info.sessionId && snapshot.doc.photos.length > 0)
        setPhotoError(null);
    };
    clearAddedPhotoError();
    return engine.subscribe(clearAddedPhotoError);
  }, [engine, info, photoError]);
  const [missing, setMissing] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [restoreSource, setRestoreSource] = useState<RecentProject | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [rescueNotice, setRescueNotice] = useState<string | null>(null);
  const [previousRelease, setPreviousRelease] = useState<PreviousRelease | null>(null);
  useEffect(
    () =>
      projects.status((status) => {
        const { previousReleases } = status as typeof status & {
          previousReleases?: readonly PreviousRelease[];
        };
        setPreviousRelease(previousReleases?.[0] ?? null);
      }),
    [projects],
  );
  const { recent, available, refreshRecent } = useProjectLists(host, info === null, setLaunchError);
  const [closeError, setCloseError] = useState<{
    reason: StorageReason;
    intent: CloseIntent;
    copyError?: StorageReason;
  } | null>(null);
  const { busy, run, runClose, finishHostAction } = useWorkbenchAction(setLaunchError);
  const activePath = useRef<string | null>(null);
  const discarding = useRef(false);
  const rescueExit = useRef<'host' | 'reload' | null>(null);

  const activate = useCallback(
    (next: ProjectInfo) => {
      useViewStore.getState().restore(next.view);
      activePath.current = next.path;
      setInfo(next);
      setPhotoError(null);
      setCloseError(null);
      setCreateOpen(false);
      setRestoreSource(null);
      setLaunchError(null);
      setCreateError(null);
      void refreshRecent().catch(() => setLaunchError(et.error.root));
    },
    [refreshRecent],
  );

  const deactivate = useCallback(() => {
    activePath.current = null;
    setInfo(null);
    setPhotoError(null);
    setCloseError(null);
    setPreviousRelease(null);
    void refreshRecent().catch(() => setLaunchError(et.error.root));
  }, [refreshRecent]);

  const finishClose = useCallback(
    async (intent: CloseIntent) => {
      const result = await projects.close();
      if (!result.ok) {
        setCloseError({ reason: closeReason(result.error), intent });
        return false;
      }
      deactivate();
      return true;
    },
    [projects, deactivate],
  );

  const leaveWorkbench = (intent: CloseIntent) => {
    if (intent === 'home') return;
    discarding.current = true;
    finishHostAction(() => {
      if (intent === 'reload') host.reload();
      else host.closeNow();
    });
  };

  const goHome = useCallback(() => {
    void run(() => finishClose('home'));
  }, [run, finishClose]);

  const openProject = useCallback(
    async (path: string) => {
      if (activePath.current && sameProjectPath(activePath.current, path)) return;
      setLaunchError(null);
      if (activePath.current) {
        const saved = await projects.flush();
        if (!saved.ok) {
          setCloseError({ reason: closeReason(saved.error), intent: { open: path } });
          return;
        }
      }
      setCloseError(null);
      const result = await projects.open({ path });
      if (result.ok) activate(result.value);
      else {
        const { error } = result;
        setLaunchError(error.code === 'validation' ? et.project.invalidData : errorText(error));
        if (error.code === 'storage' && error.reason === 'missing') {
          setMissing((paths) => [...paths, path]);
        }
      }
    },
    [projects, activate],
  );

  const openFromHost = useCallback(
    (path: string) => {
      void run(() => openProject(path), true);
    },
    [run, openProject],
  );

  const open = useCallback(
    (path: string) => {
      void run(() => openProject(path));
    },
    [run, openProject],
  );

  useEffect(() => {
    if (!info) return;
    let previousView = useViewStore.getState().getView();
    return useViewStore.subscribe((next) => {
      if (engine.snapshot().sessionId !== info.sessionId) return;
      const view = next.getView();
      if (!sameViewState(view, previousView)) {
        previousView = view;
        projects.saveView(view);
      }
    });
  }, [engine, projects, info]);

  const requestClose = useCallback(
    () => runClose(async () => !rescueExit.current && (await finishClose('host'))),
    [runClose, finishClose],
  );
  const diagnose = useWorkbenchHost(host, openFromHost, requestClose, discarding, setLaunchError);

  const create = (request: CreateReq) => {
    void run(async () => {
      setCreateError(null);
      const result = await projects.create(request);
      if (result.ok) activate(result.value);
      else {
        const published = publishedErrorText(result.error, 'create');
        setCreateError(published ?? errorText(result.error));
        if (published) void refreshRecent().catch(() => undefined);
      }
    });
  };

  const createFromPhoto = useCallback(
    (files: Iterable<File> | ArrayLike<File>) => {
      if (!addPhoto) return;
      const file = pickPhotoFile(files);
      if (!file) {
        setLaunchError(et.project.invalidPhotoDrop);
        return;
      }
      void run(async () => {
        if (!mounted.current) return;
        const created = await projects.create({ name: photoBoardName(file) });
        if (!mounted.current) return;
        if (!created.ok) {
          const published = publishedErrorText(created.error, 'create');
          setLaunchError(published ?? errorText(created.error));
          if (published) void refreshRecent().catch(() => undefined);
          return;
        }
        activate(created.value);
        const sessionId = created.value.sessionId;
        if (engine.snapshot().sessionId !== sessionId) return;
        try {
          const imported = await addPhoto(file);
          if (!mounted.current || engine.snapshot().sessionId !== sessionId) return;
          if (imported.ok) {
            const view = useViewStore.getState();
            view.setNavigatorTab('library');
            view.setNavigatorOpen(true);
          } else setPhotoError(et.project.photoFailed(errorText(imported.error)));
        } catch {
          if (mounted.current && engine.snapshot().sessionId === sessionId)
            setPhotoError(et.project.photoFailed(et.reason.unknown));
        }
      }, true);
    },
    [addPhoto, run, projects, activate, engine, refreshRecent],
  );

  const pickProjectFile = () => {
    void run(async () => {
      const path = await host.pickProjectFile?.();
      if (path) await openProject(path);
    });
  };

  const loadBackups = useCallback((req: BackupsReq) => projects.backups(req), [projects]);

  const restore = async (backup: string): Promise<boolean | 'exists' | { message: string }> => {
    let destinationExists = false;
    let message: string | null = null;
    const restored = await run(async () => {
      if (!restoreSource) return false;
      try {
        const target = await host.pickSavePath?.(et.project.restoreName(restoreSource.name));
        if (!target?.path) return true;
        const result = await projects.restore({ backup, dest: target.path });
        if (!result.ok) {
          message =
            result.error.code === 'storage' && result.error.reason === 'backup_missing_photo'
              ? et.reason.backup_missing_photo
              : publishedErrorText(result.error, 'restore');
          destinationExists = result.error.code === 'storage' && result.error.reason === 'exists';
          return false;
        }
        activate(result.value);
        return true;
      } catch {
        return false;
      }
    });
    if (message !== null) return { message };
    return destinationExists ? 'exists' : restored;
  };

  const removeRecent = (path: string) => {
    void run(async () => {
      await host.removeRecent(path);
      await refreshRecent();
    });
  };

  const copy = (intent: CopyIntent) => {
    void run(async () => {
      if (rescueExit.current) return;
      const reload = intent === 'reload' || intent === 'reload-picker';
      const exclusive = intent === 'reload' && Boolean(host.recoveryCopyPath);
      if (!info || (!host.pickSavePath && !exclusive)) {
        setLaunchError(et.project.copyUnavailable);
        return;
      }

      const reportCopyError = (error: EngineError) => {
        if (intent === 'close') {
          setCloseError((previous) => previous && { ...previous, copyError: closeReason(error) });
        } else setLaunchError(errorText(error));
      };
      const source = info;
      async function copyToDestination() {
        const attempted: string[] = [];
        for (let attempt = 0; attempt < (exclusive ? 3 : 1); attempt++) {
          const target = exclusive
            ? { path: await host.recoveryCopyPath?.(source.path), replaceToken: null }
            : await host.pickSavePath?.(source.name);
          if (!target?.path) return null;
          const { path: dest, replaceToken } = target;
          if (attempted.some((path) => sameProjectPath(path, dest))) continue;
          attempted.push(dest);
          const result = await projects.copy({
            dest,
            identity: 'same',
            ...(exclusive && { exclusive }),
            ...(replaceToken !== null && { replaceToken }),
          });
          if (result.ok || !exclusive || closeReason(result.error) !== 'exists') return result;
        }
        return { ok: false, error: { code: 'storage', reason: 'exists' } } as const;
      }
      const result = await copyToDestination().catch(() => {
        reportCopyError({ code: 'storage', reason: 'unknown' });
        return null;
      });
      if (!result) return;
      if (!result.ok) {
        reportCopyError(result.error);
        return;
      }
      const closeIntent = closeError?.intent ?? 'home';
      activate(result.value);
      if (result.value.fromMemory) {
        setRescueNotice(et.project.rescueCopy);
        const exit = reload ? 'reload' : intent === 'close' ? closeIntent : null;
        if (exit === 'host' || exit === 'reload') {
          rescueExit.current = exit;
          return;
        }
      }
      if (reload) {
        if (await finishClose('reload')) leaveWorkbench('reload');
      }
      if (intent === 'close') {
        if (typeof closeIntent === 'object') await openProject(closeIntent.open);
        else if (await finishClose(closeIntent)) leaveWorkbench(closeIntent);
      }
    });
  };

  const withMissing = (item: RecentProject) => ({
    ...item,
    missing: Boolean(item.missing || missing.includes(item.path)),
  });
  return {
    info,
    photoError,
    createFromPhoto,
    recent: recent.map(withMissing),
    available: available.map(withMissing),
    createOpen,
    createError,
    restoreSource,
    launchError,
    rescueNotice:
      rescueNotice ??
      (previousRelease && et.project.previousCloseFailed(et.reason[previousRelease.reason])),
    closeError,
    busy,
    goHome,
    create,
    open,
    pickProjectFile,
    loadBackups,
    restore,
    removeRecent,
    copy,
    diagnose,
    openCreate: () => {
      setCreateError(null);
      setCreateOpen(true);
    },
    closeCreate: () => setCreateOpen(false),
    openRestore: setRestoreSource,
    closeRestore: () => setRestoreSource(null),
    dismissError: () => {
      if (launchError) setLaunchError(null);
      else if (!rescueNotice && previousRelease) {
        setPreviousRelease(null);
        previousRelease.dismiss();
      } else {
        void run(async () => {
          const intent = rescueExit.current;
          rescueExit.current = null;
          setRescueNotice(null);
          if (intent && (await finishClose(intent))) leaveWorkbench(intent);
        });
      }
    },
    cancelClose: () => setCloseError(null),
    retrySave: () => {
      void projects.flush();
    },
    retryClose: () => {
      const intent = closeError?.intent ?? 'home';
      void run(async () => {
        if (typeof intent === 'object') await openProject(intent.open);
        else if (await finishClose(intent)) leaveWorkbench(intent);
      });
    },
    discard: () => {
      const intent = closeError?.intent ?? 'home';
      void run(async () => {
        const result = await projects.discard();
        if (!result.ok) {
          setCloseError({ reason: closeReason(result.error), intent });
          return;
        }
        deactivate();
        if (typeof intent === 'object') await openProject(intent.open);
        else leaveWorkbench(intent);
      });
    },
  };
}
