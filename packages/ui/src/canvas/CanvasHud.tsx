import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { visibleCanvasBounds, type CanvasInsets } from './use-canvas-context-menu';

type CanvasHudGeometry = {
  viewport: RefObject<HTMLDivElement>;
  scene: RefObject<SVGGElement>;
  fitInsets?: CanvasInsets;
};

const CanvasHudContext = createContext<CanvasHudGeometry | null>(null);
export const CanvasHud = CanvasHudContext.Provider;

export type HudSpec = { id: string; render(props: { snapshot: Snapshot }): ReactNode };

const gap = 8;
type HudAvoid = { min: Vec2; max: Vec2 };

function positionOutside(
  { min, max }: HudAvoid,
  project: (point: Vec2) => Vec2,
  visible: ReturnType<typeof visibleCanvasBounds>,
  width: number,
  height: number,
) {
  const corners = [min, max, { x: min.x, y: max.y }, { x: max.x, y: min.y }].map(project);
  if (corners.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) return;
  const left = Math.min(...corners.map(({ x }) => x));
  const right = Math.max(...corners.map(({ x }) => x));
  const top = Math.min(...corners.map(({ y }) => y));
  const bottom = Math.max(...corners.map(({ y }) => y));
  const maxX = visible.left + visible.width - width;
  const maxY = visible.top + visible.height - height;
  // Slide only parallel to the side so the gap never shrinks on a fitting candidate.
  const x = Math.max(visible.left, Math.min((left + right - width) / 2, maxX));
  const y = Math.max(visible.top, Math.min((top + bottom - height) / 2, maxY));
  const preferred = { x: right + gap, y };
  return (
    [
      preferred,
      { x: left - gap - width, y },
      { x, y: bottom + gap },
      { x, y: top - gap - height },
    ].find(({ x, y }) => x >= visible.left && x <= maxX && y >= visible.top && y <= maxY) ??
    preferred
  );
}

function placeHud(
  hud: HTMLDivElement,
  viewport: HTMLDivElement,
  scene: SVGGElement,
  at: Vec2,
  fitInsets?: CanvasInsets,
  avoid?: HudAvoid,
) {
  const matrix = scene.getScreenCTM?.();
  if (!matrix) return;
  const { a, b, c, d, e, f } = matrix;
  const project = ({ x, y }: Vec2) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
  const { x, y } = project(at);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;

  const bounds = viewport.getBoundingClientRect();
  const visible = visibleCanvasBounds(bounds, fitInsets);
  hud.style.maxWidth = `${visible.width}px`;
  hud.style.maxHeight = `${visible.height}px`;
  const width = hud.offsetWidth;
  const height = hud.offsetHeight;
  const outside = avoid && positionOutside(avoid, project, visible, width, height);
  const nextLeft =
    outside?.x ?? (x + gap + width <= visible.left + visible.width ? x + gap : x - gap - width);
  const nextTop = outside?.y ?? y + gap;
  const left = Math.max(0, Math.min(nextLeft - visible.left, visible.width - width));
  const top = Math.max(0, Math.min(nextTop - visible.top, visible.height - height));
  hud.style.left = `${visible.left - bounds.left + left}px`;
  hud.style.top = `${visible.top - bounds.top + top}px`;
}

export function CanvasHudAnchor({
  at: { x, y },
  avoid,
  pointerEvents,
  children,
}: {
  at: Vec2;
  avoid?: HudAvoid;
  pointerEvents?: 'none';
  children: ReactNode;
}) {
  const { viewport, scene, fitInsets } = useContext(CanvasHudContext) ?? {};
  const element = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!viewport || !scene) return;
    const mount = () => {
      const hud = element.current;
      const parent = viewport.current;
      const origin = scene.current;
      if (!hud || !parent || !origin) return;
      const position = () => placeHud(hud, parent, origin, { x, y }, fitInsets, avoid);
      position();

      const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(position);
      resize?.observe(parent);
      resize?.observe(hud);
      const transform = new MutationObserver(position);
      transform.observe(origin, { attributeFilter: ['transform'] });
      if (origin.parentElement)
        transform.observe(origin.parentElement, { attributeFilter: ['transform'] });
      if (origin.ownerSVGElement) {
        transform.observe(origin.ownerSVGElement, { attributeFilter: ['style', 'viewBox'] });
      }
      return () => {
        resize?.disconnect();
        transform.disconnect();
      };
    };

    let cleanup = mount();
    if (cleanup) return cleanup;
    // An ancestor's viewport ref can attach after this child's first layout effect.
    const frame = window.requestAnimationFrame(() => {
      cleanup = mount();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      cleanup?.();
    };
  }, [avoid, fitInsets, scene, viewport, x, y]);

  return (
    <div
      data-canvas-hud=""
      ref={element}
      style={{
        position: 'absolute',
        zIndex: 4,
        width: 'max-content',
        overflow: 'auto',
        pointerEvents,
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}
