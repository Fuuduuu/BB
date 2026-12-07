<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-photo-ui

Sisenemispunkt: `packages/features/photo/ui/index.tsx`

### `addPhoto`
```ts
export function addPhoto(file: File, context: PhotoContext): Promise<Result<void, EngineError>>;
```

### `createPhotoUi`
```ts
export function createPhotoUi(): UiModule;
```

### `createPhotoUiWithOpeners`
```ts
export function createPhotoUiWithOpeners(): {
    module: UiModule;
    openers: PhotoOpeners;
    photoDigest(photoId: string): Promise<string | null>;
};
```

### `PhotoOpeners`
```ts
export interface PhotoOpeners {
    openPhoto(snapshot: Snapshot): PhotoOpenResult;
    openCalibration(snapshot: Snapshot): PhotoOpenResult;
    importPhoto(snapshot: Snapshot, file: File): PhotoOpenResult;
}
```

### `PhotoOpenResult`
```ts
export type PhotoOpenResult = {
    opened: true;
} | {
    opened: false;
    reason: string;
};
```
