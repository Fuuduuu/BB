<!-- Genereeritud: pnpm api. Ära muuda käsitsi. -->

# @pcbk/ui

Sisenemispunkt: `packages/ui/src/canvas/index.ts`

### `Canvas`
```ts
export function Canvas({ layers, huds, tools, keys, paletteActions, contextMenu, moveRefs, itemsInFrame, deleteIds, space: coordinateSpace, sceneTransform, view, onViewChange, snapshot, execute, surface, fitInsets, }: CanvasProps): import("react").JSX.Element;
```

### `CanvasHudAnchor`
```ts
export function CanvasHudAnchor({ at: { x, y }, avoid, pointerEvents, children, }: {
    at: Vec2;
    avoid?: HudAvoid;
    pointerEvents?: 'none';
    children: ReactNode;
}): import("react").JSX.Element;
```

### `CanvasPointer`
```ts
export interface CanvasPointer {
    world: Vec2;
    screen: Vec2;
    hit?: HitItem;
    shift: boolean;
    alt: boolean;
    ctrl: boolean;
}
```

### `CanvasProps`
```ts
export interface CanvasProps {
    layers: readonly LayerSpec[];
    huds?: readonly HudSpec[];
    tools: readonly ToolSpec[];
    keys?: readonly KeySpec[];
    paletteActions?: readonly PaletteActionSpec[];
    contextMenu?: (kind: string) => ContextMenuItemSpec[];
    moveRefs?: UiRegistry['moveRefs'];
    itemsInFrame?: UiRegistry['itemsInFrame'];
    deleteIds?: UiRegistry['deleteIds'];
    space?: 'board' | 'schematic';
    sceneTransform: SceneTransform;
    view: CanvasView;
    onViewChange(view: CanvasView): void;
    snapshot: Snapshot;
    execute: DocumentEngine['execute'];
    surface?: {
        width: number;
        height: number;
    };
    fitInsets?: {
        left?: number;
        right?: number;
        top?: number;
        bottom?: number;
    };
}
```

### `CanvasTool`
```ts
export interface CanvasTool {
    id: string;
    cursor: string;
    onPointerDown(event: CanvasPointer, api: ToolApi): void;
    onPointerMove(event: CanvasPointer, api: ToolApi): void;
    onPointerUp(event: CanvasPointer, api: ToolApi): void;
    onKey?(event: KeyboardEvent, api: ToolApi): boolean;
    overlay?(api: ToolApi): JSX.Element | null;
    hud?(api: ToolApi, snapshot: Snapshot): JSX.Element | null;
    onCancel?(api: ToolApi): void;
}
```

### `createHitIndex`
```ts
export function createHitIndex(items: HitItem[], cellPx?: number, queryHits?: () => readonly HitItem[]): HitIndex;
```

### `HitDrag`
```ts
export type HitDrag = {
    owner: string;
    commit(delta: Vec2, api: ToolApi): void;
};
```

### `HitIndex`
```ts
export interface HitIndex {
    query(world: Vec2, zoom: number): HitItem | undefined;
    queryAll(world: Vec2, zoom: number): HitMatch[];
}
```

### `HitItem`
```ts
export interface HitItem {
    kind: string;
    id: string;
    componentId?: string;
    shape: HitShape;
    priority?: number;
    enabled?(): boolean;
    data?: unknown;
    target?: SelectionItem;
    moves?: SelectionItem;
    drag?: HitDrag;
}
```

### `HitMatch`
```ts
export type HitMatch = {
    item: HitItem;
    distance: number;
    exact: boolean;
};
```

### `HitShape`
```ts
export type HitShape = {
    type: 'point';
    at: Vec2;
    r: number;
} | {
    type: 'rect';
    at: Vec2;
    half: Vec2;
    angleDeg: number;
    corner?: 'round' | 'ellipse';
} | {
    type: 'segment';
    a: Vec2;
    b: Vec2;
    width: number;
    widthUnit?: 'screen';
} | {
    type: 'area';
    polygon: Vec2[];
};
```

### `HudSpec`
```ts
export type HudSpec = {
    id: string;
    render(props: {
        snapshot: Snapshot;
    }): ReactNode;
};
```

### `isToolKeyOrigin`
```ts
export function isToolKeyOrigin(origin: EventTarget | null, hudSelector: string): boolean;
```

### `LabelObstacle`

Screen-aligned bounds, with scene center and half extents along screen axes in scene units.

```ts
export interface LabelObstacle {
    owner: string;
    componentId?: string;
    role?: 'pin-number';
    center: Vec2;
    half: Vec2;
}
```

### `LabelObstaclesContext`
```ts
export const LabelObstaclesContext: import("react").Context<readonly LabelObstacle[]>;
```

### `LayerSpec`
```ts
export type LayerSpec = {
    id: string;
    z: number;
    peek?: boolean;
    previewOwners?: readonly string[];
    render(props: {
        snapshot: Snapshot;
        preview: Preview | null;
        zoom: number;
    }): ReactNode;
    hits?(snapshot: Snapshot, zoom: number, sceneTransform: SceneTransform): HitItem[];
    hitsOnQuery?: boolean;
    obstacles?(snapshot: Snapshot, zoom: number, sceneTransform: SceneTransform): LabelObstacle[];
};
```

### `MarkLabelPlacement`
```ts
export type MarkLabelPlacement = {
    at: Vec2;
    leader: {
        from: Vec2;
        to: Vec2;
        dash?: string;
    } | null;
};
```

### `MarkLabelRequest`
```ts
export type MarkLabelRequest = {
    key: string;
    kind: MarkKind;
    anchor: Pick<LabelObstacle, 'center' | 'half'>;
    shape: 'circle' | 'box';
    sizePx: Vec2;
    zoom: number;
};
```

### `MONO_ADVANCE_EM`

Calibrated against the application's Martian Mono font in Chromium.

```ts
export const MONO_ADVANCE_EM: 0.72;
```

### `MONO_LINE_EM`
```ts
export const MONO_LINE_EM: 1.25;
```

### `monoLabelHalf`

Conservative mono-font bounds including halo and one screen pixel of safety on each side.

```ts
export function monoLabelHalf(text: string, fontSize: number, zoom: number, haloPx?: number): Vec2;
```

### `pickHit`
```ts
export function pickHit(index: HitIndex, world: Vec2, zoom: number, kind: string): HitItem | undefined;
```

### `SceneText`
```ts
export function SceneText({ x, y, sceneTransform, transform, ...props }: SceneTextProps): import("react").JSX.Element;
```

### `sceneTextMatrix`

Keep the text anchor in the scene while cancelling its rotation and reflection.

```ts
export function sceneTextMatrix(transform: SceneTransform, { x, y }: Vec2): string;
```

### `sceneToScreenVector`
```ts
export function sceneToScreenVector(transform: SceneTransform, { x, y }: Vec2): Vec2;
```

### `SceneTransform`
```ts
export type SceneTransform = PhotoRef['transform'];
```

### `screenBoxesOverlap`
```ts
export function screenBoxesOverlap(a: LabelObstacle, b: LabelObstacle, transform: SceneTransform): boolean;
```

### `screenToSceneVector`
```ts
export function screenToSceneVector(transform: SceneTransform, { x, y }: Vec2): Vec2;
```

### `ToolApi`
```ts
export interface ToolApi {
    execute: DocumentEngine['execute'];
    select(selection: Selection): void;
    setPreview(preview: Preview | null): void;
    hitIndex: HitIndex;
    snapshot(): Snapshot;
    sceneTransform(): SceneTransform;
}
```

### `ToolSpec`
```ts
export interface ToolSpec {
    id: string;
    label: string;
    icon: string;
    key?: string;
    group: 'select' | 'draw' | 'measure' | 'mechanical';
    create(): CanvasTool;
}
```

### `TranslatePreviewData`
```ts
export type TranslatePreviewData = {
    items: MoveRef[];
    dx: number;
    dy: number;
};
```

### `useCanvasHover`
```ts
export const useCanvasHover: import("zustand").UseBoundStore<import("zustand").StoreApi<CanvasHover>>;
```

### `useLabelObstacles`
```ts
export function useLabelObstacles({ includePinNumbers }?: {
    includePinNumbers?: boolean | undefined;
}): readonly LabelObstacle[];
```

### `useMarkLabelPlacement`
```ts
export function useMarkLabelPlacement(request: MarkLabelRequest | null): MarkLabelPlacement | null;
```

### `useSceneTransform`
```ts
export function useSceneTransform(): SceneTransform;
```
