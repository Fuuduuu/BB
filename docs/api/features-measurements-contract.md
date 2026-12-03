<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-measurements-contract

Sisenemispunkt: `packages/features/measurements/contract.ts`

### `AddMeasurementParams`
```ts
export type AddMeasurementParams = { id: string; power: "unknown" | "on" | "off"; at: { c: string; p: string; uid: string; }; takenAt: string; mode: "voltage"; value: number; note?: string | undefined; ref?: { c: string; p: string; uid: string; } | undefined; } | { id: string; power: "unknown" | "on" | "off"; at: { c: string; p: string; uid: string; }; takenAt: string; mode: "continuity"; ref: { c: string; p: string; uid: string; }; beep: boolean; note?: string | undefined; } | { id: string; power: "unknown" | "on" | "off"; at: { c: string; p: string; uid: string; }; takenAt: string; mode: "diode" | "resistance"; ref: { c: string; p: string; uid: string; }; value: number; note?: string | undefined; } | { id: string; power: "unknown" | "on" | "off"; at: { c: string; p: string; uid: string; }; takenAt: string; mode: "diode" | "resistance"; ref: { c: string; p: string; uid: string; }; overload: true; note?: string | undefined; };
```

### `AddMeasurementSchema`
```ts
export const AddMeasurementSchema: ZodType<AddMeasurementParams>;
```

### `BeepRecordParams`
```ts
export type BeepRecordParams = {
    measurementId: string;
    connectionId: string;
    anchor: { c: string; p: string; uid: string; };
    pin: { c: string; p: string; uid: string; };
    beep: boolean;
    connect: boolean;
    takenAt: string;
};
```

### `BeepRecordSchema`
```ts
export const BeepRecordSchema: ZodType<BeepRecordParams>;
```

### `pinReadingText`
```ts
export function pinReadingText(snapshot: Snapshot, pinUid: string): string | undefined;
```

### `RemoveMeasurementParams`
```ts
export type RemoveMeasurementParams = {
    id: string;
};
```

### `RemoveMeasurementSchema`
```ts
export const RemoveMeasurementSchema: ZodType<RemoveMeasurementParams>;
```

### `SetToleranceParams`
```ts
export type SetToleranceParams = {
    voltageTolerancePct: number;
    voltageToleranceMinV: number;
};
```

### `SetToleranceSchema`
```ts
export const SetToleranceSchema: ZodType<SetToleranceParams>;
```
