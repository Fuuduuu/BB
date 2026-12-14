<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/adapters

Sisenemispunkt: `packages/adapters/src/index.ts`

### `createMemoryRepository`
```ts
export function createMemoryRepository(store?: MemoryStore): {
    replaceToken(path: string): string | null;
    failNext(reason: StorageReason): void;
    setReadOnly(path: string, readOnly: boolean): void;
    documentWrites: number;
    viewWrites: number;
    create(req: import("@pcbk/engine").CreateProjectReq): Promise<import("@pcbk/engine").OpenedProject>;
    open(path: string): Promise<import("@pcbk/engine").OpenedProject>;
    recordRecent?(project: import("@pcbk/engine").OpenedProject, name: string): Promise<void>;
    save(req: import("@pcbk/engine").SaveReq): Promise<{
        backupFailed: boolean;
    } | void>;
    saveView(session: string, view: ViewState): Promise<void>;
    copy(req: import("@pcbk/engine").CopyProjectReq): Promise<import("@pcbk/engine").OpenedProject & {
        fromMemory: boolean;
    }>;
    backupFull(session: string, reason: "migration"): Promise<void>;
    backups(projectId: string): Promise<BackupInfo[]>;
    restore(req: import("@pcbk/contracts").RestoreReq): Promise<import("@pcbk/engine").OpenedProject>;
    close(session: string): Promise<void>;
};
```

### `createMemoryStore`
```ts
export function createMemoryStore(): MemoryStore;
```

### `createTauriPhotoStore`
```ts
export function createTauriPhotoStore({ invoke, platform, }: {
    invoke: PhotoInvoke;
    platform?: string;
}): PhotoStore;
```

### `createTauriRepository`
```ts
export function createTauriRepository({ invoke, warn, }: {
    invoke: TauriInvoke;
    warn?: (message: string) => void;
}): ProjectRepository;
```

### `createWebPhotoStore`
```ts
export function createWebPhotoStore(options?: {
    store?: UseStore;
}): {
    photos: PhotoStore;
    prepare(session: string, projectId: string): Promise<void>;
    release(session: string): void;
};
```

### `createWebRepository`
```ts
export function createWebRepository(options?: {
    store?: UseStore;
    recentStorage?: Storage;
    now?: () => string;
    photoLifecycle?: {
        prepare(session: string, projectId: string): Promise<void>;
        release(session: string): void;
    };
}): ProjectRepository & {
    recents(): RecentProject[];
    removeRecent(path: string): void;
    listProjects(): Promise<RecentProject[]>;
};
```

### `MemoryProject`
```ts
export type MemoryProject = {
    projectId: string;
    fileId?: string;
    copiedFromProjectId?: string;
    doc: unknown;
    rev: number;
    formatVersion: number;
    view: ViewState | null;
    journal: JournalEntry[];
    readOnly: boolean;
    savedAt?: string;
};
```

### `MemoryStore`
```ts
export type MemoryStore = {
    files: Map<string, MemoryProject>;
    locks: Map<string, string>;
    backups: Map<string, {
        info: BackupInfo;
        file: MemoryProject;
    }>;
    sequence: number;
};
```

### `RecentDto`
```ts
export type RecentDto = {
    path: string;
    name: string;
    project_id: string;
    file_id?: string;
    opened_at: string;
    exists: boolean;
};
```

### `TauriInvoke`
```ts
export type TauriInvoke = <T>(command: string, args?: Record<string, unknown>) => Promise<T>;
```
