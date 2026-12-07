<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/features-guide-contract

Sisenemispunkt: `packages/features/guide/contract.ts`

### `GuideLessonParams`
```ts
export type GuideLessonParams = {
    id: string;
};
```

### `GuideLessonParamsSchema`
```ts
export const GuideLessonParamsSchema: ZodType<GuideLessonParams>;
```

### `guideProgress`
```ts
export function guideProgress(snapshot: Snapshot, lessons: readonly LessonSpec[], targets: ReadonlyMap<string, LessonTarget>, session: LessonSession): GuideProgress;
```

### `GuideProgress`
```ts
export interface GuideProgress {
    lessons: readonly {
        id: string;
        evidence: LessonEvidence;
        skipped: boolean;
    }[];
    done: number;
    measuredNets: number;
}
```

### `LessonEvidence`
```ts
export type LessonEvidence = {
    status: 'pending';
    missing: string;
} | {
    status: 'done';
    evidence: string;
    measuredNetKeys?: readonly string[];
    measurementId?: string;
};
```

### `LessonOpenResult`
```ts
export type LessonOpenResult = {
    opened: true;
} | {
    opened: false;
    reason: string;
};
```

### `LessonSession`
```ts
export type LessonSession = Readonly<{
    prepared: boolean;
}>;
```

### `LessonSpec`
```ts
export interface LessonSpec {
    id: string;
    level: number;
    order: number;
    title: string;
    what: string;
    why: string;
    how: string;
    question: {
        text: string;
        why: string;
    };
    outcomes: Readonly<Record<string, {
        answer: string;
        next: string;
    }>>;
    hints?: readonly {
        text: string;
        open?: LessonSpec['open'];
    }[];
    helpSteps?: {
        question: string;
        place: string;
        answer: string;
    };
    reflect?: {
        question: string;
        answer: string;
    };
    evidence(snapshot: Snapshot, target: LessonTarget, session: LessonSession): LessonEvidence;
    open(snapshot: Snapshot, target: LessonTarget): LessonOpenResult;
}
```

### `LessonTarget`
```ts
export type LessonTarget = {
    kind: 'project';
} | {
    kind: 'component';
    id: string;
} | {
    kind: 'pin';
    pin: MeasuredPin;
} | {
    kind: 'pair';
    ref: MeasuredPin;
    at: MeasuredPin;
} | {
    kind: 'net';
    key: string;
} | {
    kind: 'rail';
    railKey: string;
    ref: MeasuredPin;
} | {
    kind: 'connection';
    id: string;
};
```

### `orderLessons`
```ts
export function orderLessons(lessons: readonly LessonSpec[]): LessonSpec[];
```
