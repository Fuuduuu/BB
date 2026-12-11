<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-components-ui

Sisenemispunkt: `packages/features/components/ui/index.tsx`

### `ComponentPadStyle`
```ts
export type ComponentPadStyle = (snapshot: Pick<Snapshot, 'doc' | 'derived'>, memberKey: string) => PadStyle | undefined;
```

### `createComponentsUi`
```ts
export function createComponentsUi(ids: IdGen, { padStyle, pinReading }?: {
    padStyle?: ComponentPadStyle;
    pinReading?: ComponentPinReading;
}): UiModule;
```

### `openComponentLibrary`
```ts
export function openComponentLibrary(snapshot: Snapshot): boolean;
```

### `openComponentOwnPin`
```ts
export function openComponentOwnPin(snapshot: Snapshot, componentId: string, pin?: Pick<MeasuredPin, 'p' | 'uid'>): boolean;
```

### `openComponentRecognition`
```ts
export function openComponentRecognition(snapshot: Snapshot): boolean;
```
