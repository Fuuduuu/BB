import type { BoardDoc, PhotoRef } from '@pcbk/domain';
import type {
  BackupInfo,
  CopyReq,
  CreateReq,
  RestoreReq,
  StorageReason,
  ViewState,
} from '@pcbk/contracts';
import type { JournalEntry } from './types';
export type { IdGen } from '@pcbk/contracts';

type PublishedProject = { path?: string; projectId?: string; name?: string };

export class StorageError extends Error {
  override name = 'StorageError';
  constructor(
    readonly reason: StorageReason,
    readonly actualRev?: number,
    readonly published?: PublishedProject,
  ) {
    super(reason);
  }
}
export type OpenedProject = {
  session: string;
  projectId: string;
  fileId: string;
  path: string;
  doc: unknown;
  view: ViewState | null;
  formatVersion: number;
  readOnly: boolean;
  savedAt?: string;
  backupFailed?: true;
  published?: PublishedProject;
};
export type CreateProjectReq = CreateReq & { projectId: string; doc: BoardDoc };
export type SaveReq = {
  session: string;
  baseRev: number;
  rev: number;
  doc: BoardDoc;
  journal: JournalEntry[];
};
export type CopyProjectReq = CopyReq & {
  session: string;
  projectId: string;
  copiedFromProjectId?: string;
  doc: BoardDoc;
  rev: number;
  view: ViewState | null;
  journal: JournalEntry[];
};
export interface ProjectRepository {
  create(req: CreateProjectReq): Promise<OpenedProject>;
  open(path: string): Promise<OpenedProject>;
  recordRecent?(project: OpenedProject, name: string): Promise<void>;
  save(req: SaveReq): Promise<{ backupFailed: boolean } | void>;
  saveView(session: string, view: ViewState): Promise<void>;
  copy(req: CopyProjectReq): Promise<OpenedProject & { fromMemory: boolean }>;
  backupFull(session: string, reason: 'migration'): Promise<void>;
  backups(projectId: string): Promise<BackupInfo[]>;
  restore(req: RestoreReq): Promise<OpenedProject>;
  close(session: string): Promise<void>;
}
export interface PhotoStore {
  importPath(session: string, path: string, id: string): Promise<PhotoRef>;
  importBytes(session: string, bytes: ArrayBuffer, id: string, name: string): Promise<PhotoRef>;
  prune(session: string, keep: string[]): Promise<void>;
  url(session: string, id: string, variant: 'display' | 'original'): string;
}
