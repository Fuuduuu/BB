<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-measurements-ui

Sisenemispunkt: `packages/features/measurements/ui/index.tsx`

### `createMeasurementsUi`
```ts
export function createMeasurementsUi(ids: IdGen): UiModule;
```

### `openBeepAnchor`
```ts
export function openBeepAnchor(snapshot: Snapshot, ref: MeasuredPin): boolean;
```

### `openMeasurement`
```ts
export function openMeasurement(snapshot: Snapshot, { at, ref, mode, }: {
    at: MeasuredPin;
    ref: MeasuredPin;
    mode: 'continuity' | 'resistance' | 'diode';
}): boolean;
```
