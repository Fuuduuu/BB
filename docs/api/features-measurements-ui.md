<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-measurements-ui

Sisenemispunkt: `packages/features/measurements/ui/index.tsx`

### `createMeasurementsUi`
```ts
export function createMeasurementsUi(ids: IdGen): UiModule;
```

### `openMeasurement`
```ts
export function openMeasurement(snapshot: Snapshot, { at, ref, mode, connect, }: {
    at: MeasuredPin;
    ref: MeasuredPin;
    mode: 'continuity' | 'resistance' | 'diode';
    connect?: boolean;
}): boolean;
```
