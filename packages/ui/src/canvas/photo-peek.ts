import { useCallback, useLayoutEffect, useMemo } from 'react';
import type { RefObject, MutableRefObject } from 'react';
import { useSessionStore } from '../shell/session-store';
import { useViewStore } from '../shell/view-store';
import type { CanvasPointer, CanvasTool, LayerSpec, ToolApi } from './tools';

export interface CanvasGesture {
  pointerId: number;
  tool: CanvasTool;
  at: CanvasPointer;
  peekPan?: boolean;
  interruptedTool?: CanvasTool;
}

export function usePhotoPeek(
  space: 'board' | 'schematic',
  layers: readonly LayerSpec[],
  gesture: MutableRefObject<CanvasGesture | null>,
  pan: CanvasTool,
  api: ToolApi,
) {
  const peeking = useViewStore((store) => space === 'board' && store.photoPeek);
  const visibleLayers = useMemo(
    () => (peeking ? layers.filter((layer) => layer.peek) : layers),
    [layers, peeking],
  );
  useLayoutEffect(() => {
    const previous = gesture.current;
    if (!peeking || !previous || previous.tool === pan) return;
    // A held pointer can pan while the active tool's draft stays at its last visible position.
    const temporary = { ...previous, tool: pan, peekPan: true, interruptedTool: previous.tool };
    gesture.current = temporary;
    pan.onPointerDown(previous.at, api);
    return () => {
      if (gesture.current !== temporary) return;
      pan.onPointerUp(temporary.at, api);
      gesture.current = previous;
    };
  }, [api, gesture, pan, peeking]);
  return { peeking, visibleLayers };
}

export function useCanvasGestureCancel(
  gesture: MutableRefObject<CanvasGesture | null>,
  svg: RefObject<SVGSVGElement>,
  api: ToolApi,
) {
  return useCallback(
    (tool: CanvasTool, gestureOnly = false) => {
      const down = gesture.current;
      gesture.current = null;
      const resetTool =
        down?.interruptedTool ?? (!gestureOnly || down?.tool === tool ? tool : undefined);
      try {
        if (down && down.tool !== resetTool) down.tool.onCancel?.(api);
        resetTool?.onCancel?.(api);
      } finally {
        if (resetTool && useSessionStore.getState().preview !== null) api.setPreview(null);
        if (down && svg.current?.hasPointerCapture(down.pointerId))
          svg.current.releasePointerCapture(down.pointerId);
      }
    },
    [api, gesture, svg],
  );
}
