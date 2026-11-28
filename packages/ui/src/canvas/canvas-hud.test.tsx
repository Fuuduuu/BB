// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Vec2 } from '@pcbk/domain';
import { CanvasHud, CanvasHudAnchor } from './CanvasHud';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const viewportRect = {
  x: 20,
  y: 30,
  left: 20,
  top: 30,
  right: 220,
  bottom: 190,
  width: 200,
  height: 160,
  toJSON() {},
};
const matrix = { a: 1, b: 0, c: 0, d: 1, e: 20, f: 30 };
const hudWidth = 50;
const hudHeight = 30;

function placement(avoid?: { min: Vec2; max: Vec2 }, ctm = matrix) {
  const viewport = { current: null as HTMLDivElement | null };
  const scene = { current: null as SVGGElement | null };
  const result = render(
    <>
      <div
        ref={(node) => {
          viewport.current = node;
          if (node) node.getBoundingClientRect = () => viewportRect;
        }}
      />
      <svg>
        <g
          ref={(node) => {
            scene.current = node;
            if (node) Object.defineProperty(node, 'getScreenCTM', { value: () => ctm });
          }}
        />
      </svg>
      <CanvasHud value={{ viewport, scene }}>
        <CanvasHudAnchor at={{ x: 100, y: 80 }} avoid={avoid}>
          Test
        </CanvasHudAnchor>
      </CanvasHud>
    </>,
  );
  const { left, top } = result.container.querySelector<HTMLDivElement>('[data-canvas-hud]')!.style;
  result.unmount();
  return { left: Number.parseFloat(left), top: Number.parseFloat(top) };
}

test('hud_anchor_avoids_rect', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(hudWidth);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(hudHeight);

  const right = placement({ min: { x: 40, y: 50 }, max: { x: 80, y: 90 } });
  expect.soft(right.left).toBe(80 + 8);
  const left = placement({ min: { x: 150, y: 50 }, max: { x: 180, y: 90 } });
  expect.soft(left.left + hudWidth).toBe(150 - 8);
  const below = placement({ min: { x: 40, y: 20 }, max: { x: 160, y: 60 } });
  expect.soft(below.top).toBe(60 + 8);
  const above = placement({ min: { x: 40, y: 95 }, max: { x: 160, y: 150 } });
  expect.soft(above.top + hudHeight).toBe(95 - 8);

  const fallback = placement({ min: { x: 20, y: 10 }, max: { x: 185, y: 150 } });
  expect.soft(fallback.left).toBe(viewportRect.width - hudWidth);
  expect.soft(fallback.top).toBeGreaterThanOrEqual(0);
  expect.soft(fallback.top + hudHeight).toBeLessThanOrEqual(viewportRect.height);

  const rotated = placement(
    { min: { x: 10, y: 20 }, max: { x: 30, y: 45 } },
    { a: 0, b: 2, c: -2, d: 0, e: 180, f: 50 },
  );
  expect.soft(rotated.left).toBe(120 + 8);
  expect(placement()).toEqual({ left: 108, top: 88 });
});
