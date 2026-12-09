<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/domain/rules

Sisenemispunkt: `packages/domain/src/rules/index.ts`

### `attachJunctionToPin`
```ts
export function attachJunctionToPin(doc: BoardDoc, id: string, pin: PinRef): RuleReport;
```

### `BeepOutcome`
```ts
export type BeepOutcome = {
    kind: 'connected';
} | {
    kind: 'same_net';
} | {
    kind: 'guarded';
    reason: 'same_component' | 'shorts_component' | 'role_conflict';
    components: string[];
    roles: string[];
};
```

### `branchConnection`

Prepare all edits together so the preview and the command validate the same branch.

```ts
export function branchConnection(doc: BranchDocument, input: BranchInput): BranchPlan;
```

### `compareTimestamps`
```ts
export function compareTimestamps(a: string, b: string): number;
```

### `componentTopology`
```ts
export function componentTopology(components: readonly Component[]): readonly unknown[];
```

### `connectBeepPins`
```ts
export function connectBeepPins(doc: BoardDoc, { anchor, pin, connectionId }: {
    anchor: PinRef;
    pin: PinRef;
    connectionId: string;
}): BeepOutcome;
```

### `ConnectionLevel`
```ts
export type ConnectionLevel = {
    level: 'measured' | 'visual' | 'assumed';
    noContinuity?: true;
};
```

### `connectionLevels`
```ts
export function connectionLevels(doc: BoardDoc): Record<string, ConnectionLevel>;
```

### `createNetConnectivity`
```ts
export function createNetConnectivity(doc: BoardDoc, endpoints?: ReadonlyMap<string, {
    pin: {
        c: string;
        p: string;
    };
} | {
    junction: string;
}>): {
    keys: readonly string[];
    find: (key: string) => string | undefined;
    union: (left: string, right: string) => void;
};
```

### `deleteItems`
```ts
export function deleteItems(doc: BoardDoc, ids: readonly string[]): RuleReport;
```

### `describeNets`
```ts
export function describeNets(doc: BoardDoc): NetsDerived;
```

### `describeSnapshotNets`

Reuse the network description across derivations of the same immutable document.

```ts
export function describeSnapshotNets(doc: BoardDoc): NetsDerived;
```

### `DrawingKind`
```ts
export type DrawingKind = NonNullable<Connection['board']>['kind'];
```

### `endAcceptsDrawing`
```ts
export function endAcceptsDrawing(doc: DrawingPositions, end: EndRef, kind: DrawingKind, layer: Layer): boolean;
```

### `endKey`
```ts
export const endKey: (end: EndRef) => string;
```

### `endRefsByKey`
```ts
export function endRefsByKey(doc: BoardDoc): ReadonlyMap<string, EndRef>;
```

### `endsAcceptSchematic`

A new drawing needs placed ends.

```ts
export function endsAcceptSchematic(doc: SchematicPositions, ends: readonly EndRef[]): boolean;
```

### `flipComponentSides`
```ts
export function flipComponentSides(doc: BoardDoc, ids: readonly string[]): void;
```

### `followSchematicPath`

Adjust a wire for new endpoint positions and return its full route, including both ends.

```ts
export function followSchematicPath(path: readonly Vec2[], nextA: Vec2, nextB: Vec2): Vec2[];
```

### `inferredBoardEndpoints`

Board junction positions for rendering, including inferred endpoints for air lines.

```ts
export function inferredBoardEndpoints(doc: DrawingPositions & JunctionGraph, lookup?: EndpointLookup): ReadonlyMap<string, Vec2>;
```

### `Invariant`
```ts
export interface Invariant {
    id: string;
    inputs: readonly DocKey[];
    check(doc: BoardDoc): Issue[];
}
```

### `INVARIANTS`
```ts
export const INVARIANTS: readonly Invariant[];
```

### `isEmptyReport`
```ts
export function isEmptyReport(report: RuleReport): boolean;
```

### `Issue`
```ts
export interface Issue {
    path: (string | number)[];
    code: string;
}
```

### `ITEM_FIELDS`
```ts
export const ITEM_FIELDS: readonly [
    "components",
    "connections",
    "junctions",
    "netLabels"
];
```

### `ItemRef`
```ts
export type ItemRef = {
    kind: "component";
    id: string;
};
```

### `ItemRefSchema`
```ts
export const ItemRefSchema: ZodType<ItemRef>;
```

### `NetInfo`
```ts
export interface NetInfo {
    key: string;
    members: readonly string[];
    name: string;
    nameSource: 'user' | 'import' | 'auto';
    roleId?: string;
    roleConflict: boolean;
    conflictingRoles: readonly string[];
    beepContradiction: boolean;
}
```

### `NetMembership`
```ts
export interface NetMembership {
    netOf: ReadonlyMap<string, string>;
    members: ReadonlyMap<string, readonly string[]>;
}
```

### `NetsDerived`
```ts
export interface NetsDerived {
    list: NetInfo[];
    netOf: Record<string, string>;
    shortedComponents: string[];
}
```

### `PhysicalPin`
```ts
export type PhysicalPin = {
    id: string;
    padIndex: number;
};
```

### `pinKey`
```ts
export const pinKey: (ref: PinRef) => string;
```

### `pinSpacingMm`
```ts
export function pinSpacingMm(board: BoardPlacement, pinA: PhysicalPin, pinB: PhysicalPin): number | undefined;
```

### `removeBoardDrawing`
```ts
export function removeBoardDrawing(doc: BoardDoc, ids: readonly string[]): void;
```

### `removeConnections`
```ts
export function removeConnections(doc: BoardDoc, ids: readonly string[]): RuleReport;
```

### `removeJunctions`
```ts
export function removeJunctions(doc: BoardDoc, ids: readonly string[]): RuleReport;
```

### `removePins`
```ts
export function removePins(doc: BoardDoc, componentId: string, pinIds: readonly string[]): RuleReport;
```

### `resolveNets`
```ts
export function resolveNets(doc: BoardDoc): NetMembership;
```

### `RuleRejected`
```ts
export class RuleRejected extends Error {
    readonly reason: string;
    name: string;
    constructor(reason: string);
}
```

### `RuleReport`
```ts
export interface RuleReport {
    removedLabels: NetLabel[];
    removedConnections?: number;
}
```

### `RuleTargetNotFound`
```ts
export class RuleTargetNotFound extends Error {
    readonly id: string;
    name: string;
    constructor(id: string);
}
```

### `SafetyGap`
```ts
export type SafetyGap = (typeof gapOrder)[number];
```

### `SafetyNet`
```ts
export interface SafetyNet {
    key: string;
    name: string;
    kind?: NetRole['kind'];
}
```

### `SafetyReading`
```ts
export interface SafetyReading {
    id: string;
    mode: Exclude<Measurement['mode'], 'voltage'>;
    at: MeasuredPin;
    ref: MeasuredPin;
    atLabel: string;
    refLabel: string;
    takenAt: string;
    power: Measurement['power'];
    value?: number;
    overload?: boolean;
    beep?: boolean;
    verdict?: Verdict;
    evidence: boolean;
    missing: readonly SafetyGap[];
    conflictRoles: readonly string[];
}
```

### `SafetyReadSnapshot`
```ts
export interface SafetyReadSnapshot {
    doc: {
        components: readonly {
            id: string;
            ref: string;
            pins: readonly {
                id: string;
                uid: string;
            }[];
        }[];
        roles: readonly Readonly<Pick<NetRole, 'id' | 'label' | 'kind'>>[];
        measurements: readonly Readonly<Measurement>[];
        guide: {
            skipped: readonly string[];
        };
    };
    derived: {
        nets?: {
            list: readonly NetInfo[];
            netOf: Readonly<Record<string, string>>;
        };
        measurementVerdicts?: Readonly<Record<string, {
            verdict: Verdict;
        }>>;
    };
}
```

### `SafetyRow`
```ts
export interface SafetyRow {
    key: string;
    kind: 'rail' | 'pair' | 'between-rails' | 'empty';
    powerRail: boolean;
    rail?: SafetyNet;
    reference?: SafetyNet;
    at?: MeasuredPin;
    ref?: MeasuredPin;
    suggestedGround?: SafetyNet;
    readings: readonly SafetyReading[];
    evidence: boolean;
    missing: readonly SafetyGap[];
    conflictRoles: readonly string[];
    skipped: boolean;
}
```

### `safetyRows`
```ts
export function safetyRows({ doc, derived }: SafetyReadSnapshot, targets: readonly SafetyTarget[]): readonly SafetyRow[];
```

### `SafetyTarget`
```ts
export type SafetyTarget = {
    kind: 'rail';
    netKey: string;
    at?: MeasuredPin;
    ref?: MeasuredPin;
} | {
    kind: 'pair';
    at: MeasuredPin;
    ref: MeasuredPin;
};
```

### `scaleFromPins`
```ts
export function scaleFromPins(doc: BoardDoc, { componentId, pinA, pinB, targetA, targetB, mm, }: {
    componentId: string;
    pinA: PhysicalPin;
    pinB: PhysicalPin;
    targetA: Vec2;
    targetB: Vec2;
    mm: number;
}): void;
```

### `schematicEndpoints`

Resolve all endpoints, or only the requested endpoints and their junction neighbors.

```ts
export function schematicEndpoints(doc: SchematicPositions, ends?: readonly EndRef[]): ReadonlyMap<string, Vec2>;
```

### `schematicPath`
```ts
export function schematicPath(connection: SchematicConnection, endpoints: ReadonlyMap<string, Vec2>): Vec2[] | undefined;
```

### `simplifySchematicPath`

Keep the endpoints while removing adjacent duplicates and intermediate straight-line points.

```ts
export function simplifySchematicPath(points: readonly Vec2[]): Vec2[];
```

### `translateItems`
```ts
export function translateItems(doc: BoardDoc, items: readonly ItemRef[], delta: Vec2, view?: 'board' | 'schematic'): void;
```

### `validateBoardPlacementLayers`
```ts
export function validateBoardPlacementLayers(doc: BoardDoc, componentId: string): void;
```

### `validateJunctionAttachment`
```ts
export function validateJunctionAttachment(doc: DrawingPositions & {
    readonly connections: readonly AttachmentConnection[];
}, id: string, pin: PinRef): void;
```

### `withSchematicWireFollow`

Update directly affected sketches in the same transaction as moving their endpoints.

```ts
export function withSchematicWireFollow(doc: BoardDoc, moves: (end: EndRef) => boolean, change: () => void): void;
```
