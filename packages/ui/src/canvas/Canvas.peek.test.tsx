// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { snapshot } from '../../../client/src/__tests__/fakes';
import { useSessionStore } from '../shell/session-store';
import { useViewStore } from '../shell/view-store';
import { Canvas, type CanvasProps } from './Canvas';
import type { CanvasTool, LayerSpec, ToolSpec } from './tools';

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('peek-test');
  useViewStore.getState().reset();
  vi.restoreAllMocks();
});

function mount(space: CanvasProps['space'] = 'board') {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  const tool = {
    id: 'probe',
    cursor: 'crosshair',
    onPointerDown: vi.fn<CanvasTool['onPointerDown']>(),
    onPointerMove: vi.fn<CanvasTool['onPointerMove']>(),
    onPointerUp: vi.fn<CanvasTool['onPointerUp']>(),
    onCancel: vi.fn<NonNullable<CanvasTool['onCancel']>>(),
    overlay: () => <g data-testid="tool-overlay" />,
    hud: () => <span data-testid="tool-hud" />,
  };
  const tools: ToolSpec[] = [
    { id: tool.id, label: 'Sond', icon: '', group: 'measure', create: () => tool },
  ];
  const layers: LayerSpec[] = [
    { id: 'photo', z: 0, peek: true, render: () => <g data-testid="photo" /> },
    { id: 'drawing', z: 1, render: () => <g data-testid="drawing" /> },
  ];
  useSessionStore.getState().setToolId(tool.id);
  const execute = vi.fn();
  const view = useViewStore.getState();
  const result = render(
    <>
      <input aria-label="Nimi" />
      <Canvas
        layers={layers}
        huds={[{ id: 'info', render: () => <span data-testid="module-hud" /> }]}
        tools={tools}
        space={space}
        view={view.boardView}
        onViewChange={view.setBoardView}
        snapshot={snapshot()}
        execute={execute}
        sceneTransform="none"
      />
    </>,
  );
  const svg = result.container.querySelector('svg')!;
  const capture = {
    setPointerCapture: vi.fn(),
    hasPointerCapture: vi.fn(() => false),
    releasePointerCapture: vi.fn(),
  };
  Object.defineProperties(svg, {
    setPointerCapture: { value: capture.setPointerCapture },
    hasPointerCapture: { value: capture.hasPointerCapture },
    releasePointerCapture: { value: capture.releasePointerCapture },
  });
  Object.defineProperty(svg.querySelector('[data-scene]'), 'getScreenCTM', {
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
  return { ...result, svg, tool, execute, capture };
}

test('photo_peek_shows_only_peek_layers_while_key_held', () => {
  const { getByRole, getByTestId, queryByTestId, svg } = mount();
  for (const id of ['photo', 'drawing', 'module-hud', 'tool-hud', 'tool-overlay']) {
    expect(getByTestId(id)).toBeTruthy();
  }
  fireEvent.keyDown(getByRole('textbox'), { key: 's' });
  expect(getByTestId('drawing')).toBeTruthy();
  fireEvent.keyDown(svg, { key: 's', ctrlKey: true });
  expect(getByTestId('drawing')).toBeTruthy();

  expect(fireEvent.keyDown(svg, { key: 's' })).toBe(false);
  expect(fireEvent.keyDown(svg, { key: 's', repeat: true })).toBe(false);
  expect(getByTestId('photo')).toBeTruthy();
  for (const id of ['drawing', 'module-hud', 'tool-hud', 'tool-overlay']) {
    expect(queryByTestId(id)).toBeNull();
  }
  fireEvent.keyUp(svg, { key: 'S' });
  for (const id of ['photo', 'drawing', 'module-hud', 'tool-hud', 'tool-overlay']) {
    expect(getByTestId(id)).toBeTruthy();
  }
});

test('photo_peek_keeps_state_and_pans_on_drag', () => {
  const selection = { items: [{ kind: 'component', id: 'cmp_u1' }] };
  const boardView = { zoom: 2, pan: { x: 10, y: 20 } };
  const photo = { visible: false, opacity: 0.3, contrast: 1.4, gray: true };
  useSessionStore.getState().setSelection(selection);
  useViewStore.getState().setBoardView(boardView);
  useViewStore.getState().setModuleView('photo', photo);
  const { svg, tool, execute } = mount();
  fireEvent.keyDown(svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(true);
  fireEvent.pointerMove(svg, { pointerId: 1, clientX: 9, clientY: 9 });
  for (const button of [0, 1]) {
    fireEvent.pointerDown(svg, { button, pointerId: 1, clientX: 10, clientY: 15 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 40, clientY: 35 });
    fireEvent.pointerUp(svg, { button, pointerId: 1, clientX: 40, clientY: 35 });
  }
  fireEvent.keyUp(svg, { key: 's' });
  expect(useViewStore.getState().boardView).toEqual({ zoom: 2, pan: { x: 70, y: 60 } });
  expect(useSessionStore.getState().selection).toEqual(selection);
  expect(useSessionStore.getState().toolId).toBe(tool.id);
  expect(useViewStore.getState().modules.photo).toEqual(photo);
  expect(useViewStore.getState().getView()).not.toHaveProperty('photoPeek');
  expect(tool.onPointerDown).not.toHaveBeenCalled();
  expect(tool.onPointerMove).not.toHaveBeenCalled();
  expect(tool.onPointerUp).not.toHaveBeenCalled();
  expect(execute).not.toHaveBeenCalled();

  const draft = { owner: tool.id, data: { x: 10, y: 15 } };
  tool.onPointerDown.mockImplementation((_at, api) => api.setPreview(draft));
  tool.onPointerUp.mockImplementation((_at, api) =>
    api.execute('components.rotate', { ids: ['cmp_u1'], deltaDeg: 90 }),
  );
  const start = { button: 0, pointerId: 2, clientX: 10, clientY: 15 };
  const end = { ...start, clientX: 20, clientY: 25 };
  fireEvent.pointerDown(svg, start);
  fireEvent.keyDown(svg, { key: 's' });
  fireEvent.pointerMove(svg, end);
  fireEvent.pointerUp(svg, end);
  fireEvent.keyUp(svg, { key: 's' });
  expect(useViewStore.getState().boardView.pan).toEqual({ x: 80, y: 70 });
  expect(useSessionStore.getState().preview).toBeNull();
  expect(tool.onPointerUp).not.toHaveBeenCalled();
  expect(execute).not.toHaveBeenCalled();

  fireEvent.pointerDown(svg, start);
  fireEvent.keyDown(svg, { key: 's' });
  fireEvent.pointerMove(svg, end);
  fireEvent.keyUp(svg, { key: 's' });
  expect(tool.onPointerMove).not.toHaveBeenCalled();
  expect(tool.onPointerUp).not.toHaveBeenCalled();
  expect(useSessionStore.getState().preview).toBe(draft);
  fireEvent.pointerMove(svg, end);
  fireEvent.pointerUp(svg, end);
  expect(tool.onPointerMove).toHaveBeenCalledTimes(1);
  expect(tool.onPointerUp).toHaveBeenCalledTimes(1);
  expect(execute).toHaveBeenCalledTimes(1);
});

test('photo_peek_ends_on_blur_and_unmount_and_is_board_only', () => {
  const board = mount();
  fireEvent.keyDown(board.svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(true);
  fireEvent.blur(window);
  expect(useViewStore.getState().photoPeek).toBe(false);
  fireEvent.keyDown(board.svg, { key: 's' });
  act(() => useViewStore.getState().restore(null));
  expect(useViewStore.getState().photoPeek).toBe(false);
  fireEvent.keyDown(board.svg, { key: 's' });
  act(() => useViewStore.getState().reset());
  expect(useViewStore.getState().photoPeek).toBe(false);
  fireEvent.keyDown(board.svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(true);
  board.unmount();
  expect(useViewStore.getState().photoPeek).toBe(false);

  const schematic = mount('schematic');
  fireEvent.keyDown(schematic.svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(false);
  expect(schematic.getByTestId('drawing')).toBeTruthy();
});

test('photo_peek_release_clears_the_interrupted_drag', () => {
  const { svg, tool, execute, capture, getByTestId, queryByTestId } = mount();
  const start = { button: 0, pointerId: 7, clientX: 10, clientY: 15 };
  const move = { ...start, clientX: 20, clientY: 25 };
  const later = { ...move, clientX: 35, clientY: 40 };
  let dragging = false;
  let captured = false;
  capture.setPointerCapture.mockImplementation(() => {
    captured = true;
  });
  capture.hasPointerCapture.mockImplementation(() => captured);
  capture.releasePointerCapture.mockImplementation(() => {
    captured = false;
  });
  tool.onPointerDown.mockImplementation(() => {
    dragging = true;
  });
  tool.onPointerMove.mockImplementation((at, api) => {
    if (dragging) api.setPreview({ owner: tool.id, data: at.world });
  });
  tool.onPointerUp.mockImplementation((_at, api) => {
    dragging = false;
    api.setPreview(null);
    api.execute('components.rotate', { ids: ['cmp_u1'], deltaDeg: 90 });
  });
  tool.onCancel.mockImplementation(() => {
    dragging = false;
  });

  function startPeekDuringDrag() {
    fireEvent.pointerDown(svg, start);
    fireEvent.pointerMove(svg, move);
    expect(getByTestId('tool-overlay')).toBeTruthy();
    expect(useSessionStore.getState().preview).toEqual({ owner: tool.id, data: { x: 20, y: 25 } });
    fireEvent.keyDown(svg, { key: 's' });
    expect(queryByTestId('tool-overlay')).toBeNull();
    fireEvent.pointerMove(svg, later);
  }

  startPeekDuringDrag();
  fireEvent.pointerUp(svg, later);
  fireEvent.keyUp(svg, { key: 's' });
  expect(useSessionStore.getState().preview).toBeNull();
  expect(tool.onCancel).toHaveBeenCalledTimes(1);
  expect(tool.onPointerUp).not.toHaveBeenCalled();
  expect(execute).not.toHaveBeenCalled();
  expect(capture.releasePointerCapture).toHaveBeenCalledExactlyOnceWith(start.pointerId);
  fireEvent.pointerMove(svg, later);
  expect(useSessionStore.getState().preview).toBeNull();

  startPeekDuringDrag();
  captured = false;
  fireEvent(
    svg,
    new PointerEvent('lostpointercapture', { bubbles: true, pointerId: start.pointerId }),
  );
  fireEvent.keyUp(svg, { key: 's' });
  expect(tool.onCancel).toHaveBeenCalledTimes(2);
  expect(useSessionStore.getState().preview).toBeNull();
  expect(execute).not.toHaveBeenCalled();

  startPeekDuringDrag();
  fireEvent.keyUp(svg, { key: 's' });
  expect(tool.onCancel).toHaveBeenCalledTimes(2);
  expect(useSessionStore.getState().preview?.owner).toBe(tool.id);
  fireEvent.pointerMove(svg, later);
  expect(useSessionStore.getState().preview?.data).toEqual({ x: 35, y: 40 });
  fireEvent.pointerUp(svg, later);
  expect(execute).toHaveBeenCalledExactlyOnceWith('components.rotate', {
    ids: ['cmp_u1'],
    deltaDeg: 90,
  });
});
