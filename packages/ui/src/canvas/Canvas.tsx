import { Fragment, memo, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import type { PointerEvent } from 'react';
import type { DocumentEngine, Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { et } from '../shell/i18n/et';
import { useSessionStore } from '../shell/session-store';
import type { Preview } from '../shell/session-store';
import type {
  ContextMenuItemSpec,
  KeySpec,
  PaletteActionSpec,
  UiRegistry,
} from '../shell/UiRegistry';
import { clearCanvasHover, trackCanvasHover } from './canvas-hover-store';
import { CanvasHud } from './CanvasHud';
import type { HudSpec } from './CanvasHud';
import { ContextMenu } from './ContextMenu';
import { CommandPalette } from './CommandPalette';
import { createHitIndex } from './hit-index';
import { LabelObstaclesContext } from './label-obstacles';
import { MarkLabelProvider } from './mark-label-placement';
import { useCanvasContextMenu } from './use-canvas-context-menu';
import { useCanvasControls } from './use-canvas-controls';
import { useCanvasHitIndex } from './use-canvas-hit-index';
import { useCanvasKeys } from './use-canvas-keys';
import { useCommandPalette } from './use-command-palette';
import { GESTURE_OVERSCAN, useCanvasView } from './use-canvas-view';
import { useCanvasWheel } from './use-canvas-wheel';
import { createPanToolSpec } from './PanTool';
import { usePhotoPeek, useCanvasGestureCancel, type CanvasGesture } from './photo-peek';
import { createSelectToolSpec } from './SelectTool';
import { SelectionFrameLayer } from './SelectionFrameLayer';
import { SceneTransformContext } from './scene-text';
import { pointerWorld, sceneMatrix, screenToScenePoint } from './stage';
import type { SceneTransform } from './stage';
import type { CanvasPointer, LayerSpec, ToolApi, ToolSpec } from './tools';
type CanvasView = { zoom: number; pan: Vec2 };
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
  surface?: { width: number; height: number };
  fitInsets?: { left?: number; right?: number; top?: number; bottom?: number };
}

const LayerView = memo(
  ({ layer, snapshot, preview, zoom }: Parameters<LayerSpec['render']>[0] & { layer: LayerSpec }) =>
    layer.render({ snapshot, preview, zoom }),
);

const Layers = memo(
  ({
    layers,
    snapshot,
    preview,
    lodZoom,
  }: {
    layers: readonly LayerSpec[];
    snapshot: Snapshot;
    preview: Preview | null;
    lodZoom: number;
  }) =>
    layers.map((layer) => (
      <LayerView
        key={layer.id}
        layer={layer}
        snapshot={snapshot}
        preview={preview && layer.previewOwners?.includes(preview.owner) ? preview : null}
        zoom={lodZoom}
      />
    )),
);

const getSession = useSessionStore.getState;
const emptyMoveRefs: UiRegistry['moveRefs'] = () => [];
export function Canvas({
  layers,
  huds,
  tools,
  keys,
  paletteActions,
  contextMenu,
  moveRefs = emptyMoveRefs,
  itemsInFrame,
  deleteIds,
  space: coordinateSpace = 'board',
  sceneTransform,
  view,
  onViewChange,
  snapshot,
  execute,
  surface,
  fitInsets,
}: CanvasProps) {
  const { sessionId } = snapshot;
  const viewport = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const viewGroup = useRef<SVGGElement>(null);
  const scene = useRef<SVGGElement>(null);
  const gesture = useRef<CanvasGesture | null>(null);
  const isGesturing = useCallback(() => gesture.current !== null, []);
  const { viewRef, lodZoom, applyView, configureBuffer, pauseLod } = useCanvasView(
    view,
    svg,
    viewGroup,
    isGesturing,
  );
  const current = useRef({ snapshot, execute, onViewChange });
  const layerData = useCanvasHitIndex(layers, snapshot, lodZoom, sceneTransform);
  const cache = useRef(layerData);
  const space = useRef(false);
  const preview = useSessionStore((store) => store.preview);
  const toolId = useSessionStore((store) => store.toolId);
  const changeView = useCallback(
    (next: CanvasView) => {
      const before = viewRef.current;
      if (!Number.isFinite(next.pan.x) || !Number.isFinite(next.pan.y)) return;
      if (before.zoom === next.zoom && before.pan.x === next.pan.x && before.pan.y === next.pan.y)
        return;
      applyView(next);
      current.current.onViewChange(next);
    },
    [applyView],
  );
  const geometry = useCanvasControls({
    viewport,
    svg,
    scene,
    viewRef,
    changeView,
    surface,
    fitInsets,
    sceneTransform,
    space: coordinateSpace,
    sessionId: snapshot.sessionId,
    isGesturing,
    onResize: configureBuffer,
  });
  const panByScreen = useCallback(
    (delta: Vec2) => {
      const bounds = geometry.current;
      if (!bounds) return;
      const { zoom, pan } = viewRef.current;
      changeView({
        zoom,
        pan: { x: pan.x + delta.x * bounds.scaleX, y: pan.y + delta.y * bounds.scaleY },
      });
    },
    [changeView, geometry, viewRef],
  );
  const toolset = useMemo(() => {
    const select = createSelectToolSpec(
      () => getSession().selection,
      moveRefs,
      itemsInFrame,
      deleteIds,
      coordinateSpace,
    );
    const pan = createPanToolSpec(panByScreen, () => svg.current);
    return {
      select: select.create(),
      pan: pan.create(),
      custom: new Map(tools.map((spec) => [spec.id, spec.create()])),
      specs: [select, pan, ...tools],
    };
  }, [coordinateSpace, deleteIds, itemsInFrame, moveRefs, panByScreen, tools]);
  const active = toolId === 'pan' ? toolset.pan : (toolset.custom.get(toolId) ?? toolset.select);
  const emptyHits = useMemo(() => createHitIndex([]), []);
  const api = useMemo<ToolApi>(
    () => ({
      execute: (...args) => current.current.execute(...args),
      select: (selection) => getSession().setSelection(selection),
      setPreview: (next) => getSession().setPreview(next),
      get hitIndex() {
        return cache.current?.index ?? emptyHits;
      },
      snapshot: () => current.current.snapshot,
      sceneTransform: () => sceneTransform,
    }),
    [emptyHits, sceneTransform],
  );

  const { peeking, visibleLayers } = usePhotoPeek(
    coordinateSpace,
    layers,
    gesture,
    toolset.pan,
    api,
  );
  const cancel = useCanvasGestureCancel(gesture, svg, api);
  const cancelGesture = useCallback(() => {
    if (isGesturing()) cancel(active, true);
  }, [active, cancel, isGesturing]);

  useLayoutEffect(() => {
    const previousSnapshot = current.current.snapshot;
    current.current = { snapshot, execute, onViewChange };
    if (gesture.current && previousSnapshot.rev !== snapshot.rev) cancel(active);
    cache.current = layerData;
  }, [active, cancel, snapshot, execute, onViewChange, layerData]);
  useLayoutEffect(() => applyView(view), [applyView, view]);
  useLayoutEffect(() => {
    if (active === toolset.select && toolId !== 'select') getSession().setToolId('select');
    return () => {
      space.current = false;
      cancel(active);
    };
  }, [active, cancel, snapshot.sessionId, toolId, toolset.select]);

  useLayoutEffect(
    () => () => clearCanvasHover(coordinateSpace),
    [coordinateSpace, snapshot.sessionId],
  );
  useCanvasWheel({ viewport, geometry, viewRef, changeView, isGesturing });

  const menu = useCanvasContextMenu({
    api,
    contextMenu,
    fitInsets,
    isGesturing,
    viewRef,
    scene,
    sessionId: snapshot.sessionId,
    svg,
    toolId,
    viewport,
  });
  const palette = useCommandPalette(toolset.specs, menu, api, svg, sessionId, paletteActions);
  useCanvasKeys({
    board: coordinateSpace === 'board',
    active,
    api,
    cancel,
    cancelGesture,
    keys,
    openCommandPalette: palette.open,
    openContextMenu: menu.openFromKeyboard,
    space,
    specs: toolset.specs,
  });

  function pointer(event: PointerEvent<HTMLDivElement>, panning: boolean): CanvasPointer | null {
    const screen = { x: event.clientX, y: event.clientY };
    const bounds = geometry.current;
    const view = viewRef.current;
    const world = panning
      ? screenToScenePoint(
          sceneTransform,
          {
            x: ((screen.x - (bounds?.left ?? 0)) * (bounds?.scaleX ?? 1) - view.pan.x) / view.zoom,
            y: ((screen.y - (bounds?.top ?? 0)) * (bounds?.scaleY ?? 1) - view.pan.y) / view.zoom,
          },
          surface,
        )
      : pointerWorld(scene.current, screen);
    if (!world) return null;
    return {
      screen,
      world,
      hit: panning ? undefined : api.hitIndex.query(world, view.zoom),
      shift: event.shiftKey,
      alt: event.altKey,
      ctrl: event.ctrlKey,
    };
  }

  return (
    <div
      ref={viewport}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none',
        cursor: active.cursor,
      }}
      onContextMenu={peeking ? (event) => event.preventDefault() : menu.onContextMenu}
      onPointerDown={(event) => {
        clearCanvasHover(coordinateSpace);
        if (gesture.current || (event.button !== 0 && event.button !== 1)) return;
        const tool = event.button === 1 || space.current || peeking ? toolset.pan : active;
        const at = pointer(event, tool === toolset.pan);
        if (!at) return;
        event.preventDefault();
        svg.current?.focus({ preventScroll: true });
        svg.current?.setPointerCapture(event.pointerId);
        gesture.current = { pointerId: event.pointerId, tool, at, peekPan: peeking };
        pauseLod();
        tool.onPointerDown(at, api);
      }}
      onPointerMove={(event) => {
        menu.trackPointer(event);
        const down = gesture.current;
        if (down && down.pointerId !== event.pointerId) return;
        if (peeking && down?.tool !== toolset.pan) return;
        const tool = down?.tool ?? active;
        const at = pointer(event, tool === toolset.pan);
        if (!at) {
          clearCanvasHover(coordinateSpace);
          return;
        }
        if (down) down.at = at;
        if (!down) trackCanvasHover(coordinateSpace, at.hit);
        tool.onPointerMove(at, api);
      }}
      onPointerLeave={() => clearCanvasHover(coordinateSpace)}
      onPointerUp={(event) => {
        const down = gesture.current;
        if (!down || down.pointerId !== event.pointerId) return;
        const at = pointer(event, down.tool === toolset.pan);
        if (down.interruptedTool || !at) {
          cancel(active, true);
          return;
        }
        gesture.current = null;
        try {
          down.tool.onPointerUp(at, api);
        } finally {
          if (svg.current?.hasPointerCapture(event.pointerId)) {
            svg.current.releasePointerCapture(event.pointerId);
          }
        }
      }}
      onPointerCancel={(event) => {
        if (gesture.current?.pointerId === event.pointerId) cancel(active, gesture.current.peekPan);
      }}
      onLostPointerCapture={(event) => {
        if (gesture.current?.pointerId === event.pointerId) cancel(active, gesture.current.peekPan);
      }}
    >
      <svg
        ref={svg}
        tabIndex={0}
        aria-label={et.shell.canvas}
        style={{
          display: 'block',
          position: 'absolute',
          left: `${-GESTURE_OVERSCAN * 100}%`,
          top: `${-GESTURE_OVERSCAN * 100}%`,
          width: `${(1 + 2 * GESTURE_OVERSCAN) * 100}%`,
          height: `${(1 + 2 * GESTURE_OVERSCAN) * 100}%`,
          transformOrigin: '0 0',
          overflow: 'hidden',
        }}
      >
        <g ref={viewGroup} data-view="">
          <g ref={scene} data-scene="" transform={sceneMatrix(sceneTransform, surface)}>
            {surface && (
              <rect
                width={surface.width}
                height={surface.height}
                fill="var(--panel)"
                stroke="var(--line)"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
            <SceneTransformContext.Provider value={sceneTransform}>
              <LabelObstaclesContext.Provider value={layerData.obstacles}>
                <MarkLabelProvider
                  viewport={viewport}
                  viewGroup={viewGroup}
                  scene={scene}
                  transform={sceneTransform}
                  sessionId={sessionId}
                >
                  <Layers
                    layers={visibleLayers}
                    snapshot={snapshot}
                    preview={preview}
                    lodZoom={lodZoom}
                  />
                  {!peeking && <SelectionFrameLayer preview={preview} />}
                  {!peeking && active.overlay?.(api)}
                </MarkLabelProvider>
              </LabelObstaclesContext.Provider>
            </SceneTransformContext.Provider>
          </g>
        </g>
      </svg>
      {!peeking && (
        <CanvasHud value={{ viewport, scene, fitInsets }}>
          {huds?.map((hud) => (
            <Fragment key={hud.id}>{hud.render({ snapshot })}</Fragment>
          ))}
          {active.hud?.(api, snapshot)}
        </CanvasHud>
      )}
      {!peeking && menu.open && (
        <ContextMenu
          menuRef={menu.menuRef}
          viewport={viewport}
          fitInsets={fitInsets}
          screen={menu.open.screen}
          items={menu.open.items}
          selection={menu.open.selection}
          snapshot={snapshot}
          close={menu.close}
          activate={menu.activate}
        />
      )}
      {palette.entries && <CommandPalette entries={palette.entries} onClose={palette.close} />}
    </div>
  );
}
