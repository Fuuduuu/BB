<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/domain/measure/reading

Sisenemispunkt: `packages/domain/src/measure/reading.ts`

### `formatReading`
```ts
export function formatReading(reading: ParsedReading, mode: ReadingMode): string;
```

### `ParsedReading`
```ts
export type ParsedReading = {
    value: number;
} | {
    overload: true;
};
```

### `parseReading`
```ts
export function parseReading(text: string, mode: 'voltage'): {
    value: number;
} | null;
export function parseReading(text: string, mode: ReadingMode): ParsedReading | null;
```

### `ReadingMode`
```ts
export type ReadingMode = 'voltage' | 'resistance' | 'diode';
```
