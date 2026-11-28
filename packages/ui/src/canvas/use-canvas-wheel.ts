import { useLayoutEffect } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import type { BoardView } from '@pcbk/contracts';
import { zoomAt } from './stage';
import type { useCanvasControls } from './use-canvas-controls';

interface CanvasWheel {
  viewport: RefObject<HTMLDivElement>;
  geometry: ReturnType<typeof useCanvasControls>;
  viewRef: MutableRefObject<BoardView>;
  changeView(view: BoardView): void;
  isGesturing(): boolean;
}

export function useCanvasWheel({
  viewport,
  geometry,
  viewRef,
  changeView,
  isGesturing,
}: CanvasWheel) {
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      if (isGesturing() || !Number.isFinite(event.deltaY)) return;
      const before = viewRef.current;
      const bounds = geometry.current;
      if (!bounds) return;
      const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.height : 1;
      const zoom = Math.max(
        Math.min(0.05, before.zoom),
        Math.min(Math.max(32, before.zoom), before.zoom * Math.exp(-event.deltaY * step * 0.002)),
      );
      const at = {
        x: (event.clientX - bounds.left) * bounds.scaleX,
        y: (event.clientY - bounds.top) * bounds.scaleY,
      };
      changeView(zoomAt(before, at, zoom));
    }
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [changeView, geometry, isGesturing, viewRef, viewport]);
}
