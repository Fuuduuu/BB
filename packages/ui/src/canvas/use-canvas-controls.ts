import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject, MutableRefObject } from 'react';
import type { BoardView } from '@pcbk/contracts';
import { useViewStore } from '../shell/view-store';
import { useCursorStore } from './cursor-store';
import { screenToScenePoint, sceneToScreenVector, zoomAt } from './stage';
import type { SceneTransform } from './stage';

interface Controls {
  viewport: RefObject<HTMLDivElement>;
  svg: RefObject<SVGSVGElement>;
  scene: RefObject<SVGGElement>;
  viewRef: MutableRefObject<BoardView>;
  changeView(view: BoardView): void;
  surface?: { width: number; height: number };
  fitInsets?: { left?: number; right?: number; top?: number; bottom?: number };
  sceneTransform: SceneTransform;
  space: 'board' | 'schematic';
  sessionId: string;
  isGesturing(): boolean;
  onResize(size: { width: number; height: number }): void;
}
interface ViewportGeometry {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
}
function controlArea(bounds: ViewportGeometry, fitInsets?: Controls['fitInsets']) {
  const available = {
    left: bounds.left + (fitInsets?.left ?? 0),
    right: bounds.right - (fitInsets?.right ?? 0),
    top: bounds.top + (fitInsets?.top ?? 0),
    bottom: bounds.bottom - (fitInsets?.bottom ?? 0),
  };
  // Insets and the 200px fallback are CSS pixels, before root CTM conversion.
  const area = available.right - available.left >= 200 ? available : bounds;
  const start = {
    x: (area.left - bounds.left) * bounds.scaleX,
    y: (area.top - bounds.top) * bounds.scaleY,
  };
  const end = {
    x: (area.right - bounds.left) * bounds.scaleX,
    y: (area.bottom - bounds.top) * bounds.scaleY,
  };
  return {
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
    center: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
  };
}

function fitSurface(
  area: ReturnType<typeof controlArea>,
  surface: Controls['surface'],
  transform: SceneTransform,
) {
  if (!surface || surface.width <= 0 || surface.height <= 0) return;
  const extent = sceneToScreenVector(transform, { x: surface.width, y: surface.height });
  const width = Math.abs(extent.x);
  const height = Math.abs(extent.y);
  const fill = 0.9;
  const zoom = Math.min((area.width * fill) / width, (area.height * fill) / height);
  return { width, height, zoom };
}

export function useCanvasControls(props: Controls) {
  const current = useRef(props);
  const geometry = useRef<ViewportGeometry | null>(null);
  const applyReveal = useCallback(() => {
    const { revealRequest, schematicView } = useViewStore.getState();
    const { space, surface, sceneTransform, fitInsets, viewRef, changeView } = current.current;
    const bounds = geometry.current;
    if (!bounds || !revealRequest || revealRequest.view !== space) return;
    const area = controlArea(bounds, fitInsets);
    const { center } = area;
    const firstFit =
      space === 'schematic' && schematicView === null
        ? fitSurface(area, surface, sceneTransform)
        : undefined;
    const zoom = firstFit?.zoom ?? viewRef.current.zoom;
    const { at } = revealRequest;
    // Use the translated scene origin as well as the linear rotation or reflection.
    const origin = screenToScenePoint(sceneTransform, { x: 0, y: 0 }, surface);
    const point = sceneToScreenVector(sceneTransform, {
      x: at.x - origin.x,
      y: at.y - origin.y,
    });
    useViewStore.setState({ revealRequest: null });
    changeView({ zoom, pan: { x: center.x - point.x * zoom, y: center.y - point.y * zoom } });
  }, []);
  useLayoutEffect(() => {
    current.current = props;
    applyReveal();
  });
  useLayoutEffect(
    () =>
      useViewStore.subscribe((next, previous) => {
        if (next.revealRequest && next.revealRequest !== previous.revealRequest) applyReveal();
        const { surface, fitInsets, sceneTransform, viewRef, changeView, isGesturing } =
          current.current;
        const fit = next.fitRequest !== previous.fitRequest && next.fitRequest > 0;
        const zoom =
          next.zoomRequest.sequence !== previous.zoomRequest.sequence &&
          next.zoomRequest.sequence > 0;
        const bounds = geometry.current;
        if (!bounds || (!fit && !zoom) || isGesturing()) return;
        const area = controlArea(bounds, fit ? fitInsets : undefined);
        const { center } = area;
        if (fit) {
          const fitted = fitSurface(area, surface, sceneTransform);
          if (!fitted) return;
          const { width, height, zoom } = fitted;
          changeView({
            zoom,
            pan: { x: center.x - (width * zoom) / 2, y: center.y - (height * zoom) / 2 },
          });
        } else {
          const before = viewRef.current;
          const scale = Math.max(
            Math.min(0.05, before.zoom),
            Math.min(Math.max(32, before.zoom), before.zoom * next.zoomRequest.factor),
          );
          changeView(zoomAt(before, center, scale));
        }
      }),
    [applyReveal],
  );
  useLayoutEffect(() => {
    const element = props.viewport.current;
    const svg = props.svg.current;
    let frame: number | undefined;
    let lastScreen: { x: number; y: number } | null = null;
    function clear() {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      lastScreen = null;
      if (useCursorStore.getState().world !== null) useCursorStore.setState({ world: null });
    }
    function outside(point: { x: number; y: number }) {
      const bounds = geometry.current;
      if (!bounds) return true;
      return (
        point.x < bounds.left ||
        point.x > bounds.right ||
        point.y < bounds.top ||
        point.y > bounds.bottom
      );
    }
    function refresh() {
      if (!lastScreen || frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        if (!lastScreen) return;
        if (outside(lastScreen)) {
          clear();
          return;
        }
        const bounds = geometry.current!;
        const { viewRef, sceneTransform, surface } = current.current;
        const view = viewRef.current;
        const world = screenToScenePoint(
          sceneTransform,
          {
            x: ((lastScreen.x - bounds.left) * bounds.scaleX - view.pan.x) / view.zoom,
            y: ((lastScreen.y - bounds.top) * bounds.scaleY - view.pan.y) / view.zoom,
          },
          surface,
        );
        const previous = useCursorStore.getState().world;
        if (previous?.x !== world.x || previous.y !== world.y) useCursorStore.setState({ world });
      });
    }
    function move(event: globalThis.PointerEvent) {
      const point = { x: event.clientX, y: event.clientY };
      if (event.pointerType === 'touch' || outside(point)) {
        clear();
        return;
      }
      lastScreen = point;
      refresh();
    }
    function measure() {
      if (!element) return;
      const bounds = element.getBoundingClientRect();
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (bounds.width <= 0 || bounds.height <= 0 || width <= 0 || height <= 0) {
        geometry.current = null;
        clear();
        return;
      }
      geometry.current = {
        left: bounds.left,
        top: bounds.top,
        right: bounds.right,
        bottom: bounds.bottom,
        width,
        height,
        scaleX: width / bounds.width,
        scaleY: height / bounds.height,
      };
      current.current.onResize({ width, height });
      applyReveal();
      refresh();
    }
    // Observe only the groups/root inputs that affect the pointer's screen CTM.
    // The queued frame reads the committed DOM, after any batched React changes.
    const transforms = new MutationObserver(refresh);
    const scene = props.scene.current;
    if (scene) transforms.observe(scene, { attributes: true, attributeFilter: ['transform'] });
    if (scene?.parentElement)
      transforms.observe(scene.parentElement, { attributes: true, attributeFilter: ['transform'] });
    if (svg)
      transforms.observe(svg, {
        attributes: true,
        attributeFilter: [
          'viewBox',
          'preserveAspectRatio',
          'transform',
          'width',
          'height',
          'style',
        ],
      });
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (element) resize?.observe(element);
    window.addEventListener('resize', measure);
    clear();
    measure();
    element?.addEventListener('pointermove', move);
    element?.addEventListener('pointerleave', clear);
    element?.addEventListener('pointercancel', clear);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      transforms.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', measure);
      element?.removeEventListener('pointermove', move);
      element?.removeEventListener('pointerleave', clear);
      element?.removeEventListener('pointercancel', clear);
      window.removeEventListener('blur', clear);
    };
  }, [applyReveal, props.viewport, props.svg, props.sessionId]);
  return geometry;
}
