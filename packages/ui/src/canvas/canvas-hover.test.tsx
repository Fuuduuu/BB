// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { snapshot } from '../../../client/src/__tests__/fakes';
import { useSessionStore } from '../shell/session-store';
import { Canvas } from './Canvas';
import * as canvas from './index';
import type { LayerSpec } from './tools';

const component = { kind: 'component', id: 'cmp_u1' };
const firstPin = { kind: 'pin', id: '1', componentId: component.id };
const secondPin = { ...firstPin, componentId: 'cmp_u2' };
const layer: LayerSpec = {
  id: 'test',
  z: 0,
  render: () => null,
  hits: () => [
    {
      ...component,
      shape: { type: 'rect', at: { x: 25, y: 25 }, half: { x: 15, y: 15 }, angleDeg: 0 },
    },
    { ...firstPin, shape: { type: 'point', at: { x: 70, y: 25 }, r: 5 } },
    { ...secondPin, shape: { type: 'point', at: { x: 120, y: 25 }, r: 5 } },
  ],
};

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  if (Object.hasOwn(canvas, 'useCanvasHover')) {
    canvas.useCanvasHover.setState({ space: null, item: null });
  }
});

function pointer(svg: SVGSVGElement, type: string, x: number) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 25 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  fireEvent(svg, event);
}

test('canvas_hover_tracks_hit_without_gesture', () => {
  const { container, unmount } = render(
    <Canvas
      layers={[layer]}
      tools={[]}
      space="schematic"
      sceneTransform="none"
      view={{ zoom: 1, pan: { x: 0, y: 0 } }}
      snapshot={snapshot()}
      execute={() => ({ ok: true, value: { rev: 0 } })}
      onViewChange={() => {}}
    />,
  );
  const svg = container.querySelector('svg')!;
  const scene = svg.querySelector('[data-scene]')!;
  Object.defineProperty(scene, 'getScreenCTM', {
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
  Object.defineProperties(svg, {
    setPointerCapture: { value() {} },
    hasPointerCapture: { value: () => false },
  });

  const hover = Object.hasOwn(canvas, 'useCanvasHover') ? canvas.useCanvasHover : undefined;
  pointer(svg, 'pointermove', 25);
  expect(hover?.getState()).toEqual({ space: 'schematic', item: component });

  const changed = vi.fn();
  const unsubscribe = hover!.subscribe(changed);
  try {
    pointer(svg, 'pointermove', 26);
    expect(changed).not.toHaveBeenCalled();

    pointer(svg, 'pointerdown', 26);
    expect(hover!.getState()).toEqual({ space: null, item: null });
    expect(changed).toHaveBeenCalledTimes(1);

    pointer(svg, 'pointermove', 28);
    expect(changed).toHaveBeenCalledTimes(1);
    pointer(svg, 'pointerup', 28);

    pointer(svg, 'pointermove', 25);
    expect(hover!.getState()).toEqual({ space: 'schematic', item: component });
    fireEvent.pointerLeave(svg.parentElement!);
    expect(hover!.getState()).toEqual({ space: null, item: null });

    pointer(svg, 'pointermove', 70);
    expect(hover!.getState().item).toEqual(firstPin);
    pointer(svg, 'pointermove', 120);
    expect(hover!.getState().item).toEqual(secondPin);

    pointer(svg, 'pointermove', 25);
    expect(hover!.getState().item).toEqual(component);
    unmount();
    expect(hover!.getState()).toEqual({ space: null, item: null });
  } finally {
    unsubscribe();
  }
});
