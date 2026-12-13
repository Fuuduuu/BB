import { parseViewState, type StorageReason, type ViewState } from '@pcbk/contracts';
import {
  StorageError,
  type JournalEntry,
  type OpenedProject,
  type ProjectRepository,
} from '@pcbk/engine';
import type { BackupInfoDto } from './bindings/BackupInfoDto';
import type { CopyResultDto } from './bindings/CopyResultDto';
import type { JournalDto } from './bindings/JournalDto';
import type { OpenedProjectDto } from './bindings/OpenedProjectDto';
import type { SaveProjectResultDto } from './bindings/SaveProjectResultDto';
import type { StorageErrorDto } from './bindings/StorageErrorDto';

export type TauriInvoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;

const reasons: ReadonlySet<unknown> = new Set<StorageReason>([
  'disk_full',
  'read_only',
  'missing',
  'locked',
  'exists',
  'not_project',
  'too_new',
  'backup_missing_photo',
  'unsupported_image',
  'image_too_large',
  'corrupt_image',
  'unknown',
]);

export function storageError(error: unknown): StorageError {
  if (error instanceof StorageError) return error;
  if (typeof error !== 'object' || error === null || !('reason' in error))
    return new StorageError('unknown');
  const dto = error as Partial<StorageErrorDto>;
  const actual = dto.actual_rev;
  const actualRev =
    typeof actual === 'number' && Number.isSafeInteger(actual) && actual >= 0 ? actual : undefined;
  const published =
    typeof dto.published_path === 'string' && dto.published_path
      ? { path: dto.published_path }
      : undefined;
  if (dto.reason === 'stale_rev')
    return new StorageError(
      actualRev === undefined ? 'stale_rev' : 'unknown',
      actualRev,
      published,
    );
  if (dto.reason === 'path_taken') return new StorageError('exists', actualRev, published);
  if (reasons.has(dto.reason))
    return new StorageError(dto.reason as StorageReason, actualRev, published);
  return new StorageError('unknown', undefined, published);
}

function journalDto(entry: JournalEntry): JournalDto {
  return {
    at: entry.at,
    kind: entry.kind,
    command_id: entry.commandId,
    request_id: entry.requestId ?? null,
    source: entry.source,
    summary: entry.summary,
  };
}

function viewState(json: string | null): ViewState | null {
  if (json === null) return null;
  try {
    return parseViewState(JSON.parse(json));
  } catch {
    return null;
  }
}

export function createTauriRepository({
  invoke,
  warn = console.warn,
}: {
  invoke: TauriInvoke;
  warn?: (message: string) => void;
}): ProjectRepository {
  async function call<T>(command: string, args: Record<string, unknown>): Promise<T> {
    try {
      return await invoke<T>(command, args);
    } catch (error) {
      throw storageError(error);
    }
  }

  function report(message: string) {
    try {
      warn(message);
    } catch {
      // Diagnostics are independent of a successful repository operation.
    }
  }

  async function opened(dto: OpenedProjectDto, publishedPath?: string): Promise<OpenedProject> {
    let doc: unknown;
    try {
      doc = JSON.parse(dto.doc_json);
    } catch {
      await call<void>('project_close', { session: dto.session }).catch(() =>
        report('Vigase dokumendi seansi sulgemine ebaõnnestus.'),
      );
      throw new StorageError(
        'not_project',
        undefined,
        publishedPath === undefined ? undefined : { path: publishedPath },
      );
    }

    return {
      session: dto.session,
      projectId: dto.project_id,
      fileId: dto.file_id,
      path: dto.path,
      doc,
      view: viewState(dto.view_json),
      formatVersion: dto.format_version,
      readOnly: dto.read_only,
      savedAt: dto.saved_at,
      ...(dto.backup_failed ? { backupFailed: true } : {}),
    };
  }

  return {
    async create(req) {
      const exclusive = req.path === undefined;
      for (let attempt = 1; ; attempt++) {
        const path =
          req.path ?? (await call<string>('default_project_path', { name: req.doc.name }));
        let dto: OpenedProjectDto;
        try {
          dto = await invoke<OpenedProjectDto>('project_create', {
            path,
            project_id: req.projectId,
            doc_json: JSON.stringify(req.doc),
            exclusive,
          });
        } catch (error) {
          const failure = storageError(error);
          if (
            exclusive &&
            !failure.published &&
            attempt < 3 &&
            typeof error === 'object' &&
            error !== null &&
            'reason' in error &&
            error.reason === 'path_taken'
          )
            continue;
          throw failure;
        }
        return opened(dto, dto.path);
      }
    },
    async open(path) {
      return opened(await call<OpenedProjectDto>('project_open', { path }));
    },
    async recordRecent(project, name) {
      await call<void>('recent_add', {
        path: project.path,
        project_id: project.projectId,
        file_id: project.fileId,
        name,
      }).catch(() => report('Viimaste projektide loendi uuendamine ebaõnnestus.'));
    },
    async save(req) {
      const result = await call<SaveProjectResultDto>('project_save', {
        session: req.session,
        base_rev: req.baseRev,
        rev: req.rev,
        doc_json: JSON.stringify(req.doc),
        journal: req.journal.map(journalDto),
      });
      return { backupFailed: result.backup_failed };
    },
    saveView(session, view) {
      return call('project_save_view', { session, view_json: JSON.stringify(view) });
    },
    async copy(req) {
      const result = await call<CopyResultDto>('project_copy', {
        session: req.session,
        dest: req.dest,
        project_id: req.projectId,
        copied_from_project_id: req.copiedFromProjectId ?? null,
        exclusive: req.exclusive ?? false,
        ...(req.replaceToken === undefined ? {} : { replace_token: req.replaceToken }),
        doc_json: JSON.stringify(req.doc),
        rev: req.rev,
        view_json: req.view === null ? null : JSON.stringify(req.view),
        journal: req.journal.map(journalDto),
      });
      if (result.from_memory) report('Projektikoopia loodi mälus olevatest andmetest.');
      return { ...(await opened(result.opened)), fromMemory: result.from_memory };
    },
    backupFull(session, reason) {
      return call('project_backup_full', { session, reason });
    },
    async backups(projectId) {
      const items = await call<BackupInfoDto[]>('project_backups', { project_id: projectId });
      return items.map(({ file, file_id, kind, at, base }) => ({
        file,
        ...(file_id === null ? {} : { fileId: file_id }),
        kind,
        at,
        ...(base === null ? {} : { base }),
      }));
    },
    async restore({ backup, dest }) {
      const dto = await call<OpenedProjectDto>('project_restore', { backup, dest });
      return opened(dto, dto.path);
    },
    close(session) {
      return call('project_close', { session });
    },
  };
}
