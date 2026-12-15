// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { snapshot } from '../../../client/src/__tests__/fakes';
import { bindHistoryKeys } from '../shell/keymap';
import { useSessionStore } from '../shell/session-store';
import { Canvas, type CanvasProps } from './Canvas';
import { UiRegistry } from '../shell/UiRegistry';

const getSession = useSessionStore.getState;
const component = { kind: 'component', id: 'cmp_selected' };

afterEach(() => {
  cleanup();
  getSession().reset('');
});

function setup(props: Partial<CanvasProps> = {}) {
  const current = snapshot();
  getSession().reset(current.sessionId);
  getSession().setSelection({ items: [component] });
  return render(
    <>
      <Canvas
        layers={[]}
        tools={[]}
        sceneTransform="none"
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
        snapshot={current}
        execute={() => ({ ok: true, value: { rev: 1 } })}
        {...props}
      />
      <input aria-label="Input" />
      <textarea aria-label="Textarea" />
      <select aria-label="Select" />
      <div contentEditable suppressContentEditableWarning>
        <span data-testid="editor-child" />
      </div>
      <dialog open>
        <button type="button">Dialog button</button>
      </dialog>
    </>,
  ).container.querySelector('svg')!;
}

test('shell_keys_are_rejected_for_modules_and_free_key_runs', () => {
  const registry = new UiRegistry();
  for (const key of [
    'Escape',
    'N',
    'O',
    'V',
    'H',
    ' ',
    'Ctrl+Z',
    'Ctrl+Y',
    'Ctrl+Shift+Z',
    'Meta+Z',
    'Meta+Y',
    'Meta+Shift+Z',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
  ]) {
    expect(
      () =>
        registry.register({
          id: `conflict-${key}`,
          title: 'Conflict',
          keys: [{ id: 'conflict', key, run: () => true }],
        }),
      key,
    ).toThrow(/keyboard shortcut/);
    expect(registry.modules()).toEqual([]);
    expect(
      () =>
        registry.register({
          id: `tool-conflict-${key}`,
          title: 'Conflict',
          tools: [
            {
              id: 'custom',
              label: 'Custom',
              icon: '',
              group: 'draw',
              key,
              create: () => {
                throw new Error('Conflicting tool must never be created');
              },
            },
          ],
        }),
      key,
    ).toThrow(/keyboard shortcut/);
    expect(registry.modules()).toEqual([]);
  }
  for (const key of ['Escape', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    expect(
      () =>
        registry.register({
          id: `shift-conflict-${key}`,
          title: 'Conflict',
          keys: [{ id: 'conflict', key, shift: true, run: () => true }],
        }),
      `Shift+${key}`,
    ).toThrow(/keyboard shortcut/);
  }
  let calls = 0;
  registry.register({
    id: 'free',
    title: 'Free',
    keys: [
      {
        id: 'free-key',
        key: 'K',
        run: () => {
          calls++;
          return true;
        },
      },
    ],
  });
  const svg = setup({ keys: registry.keys() });
  expect(fireEvent.keyDown(svg, { key: 'k' })).toBe(false);
  expect(calls).toBe(1);
});

test('canvas_keys_do_not_fire_inside_input', () => {
  const svg = setup({
    keys: [
      {
        id: 'clear',
        key: 'R',
        run(api, selection) {
          if (!selection.items.length) return false;
          api.select({ items: [] });
          return true;
        },
      },
    ],
  });
  const targets = [
    screen.getByLabelText('Input'),
    screen.getByLabelText('Textarea'),
    screen.getByLabelText('Select'),
    screen.getByTestId('editor-child'),
    screen.getByRole('button', { name: 'Dialog button' }),
  ];
  for (const target of targets) {
    expect(fireEvent.keyDown(target, { key: 'r' })).toBe(true);
    expect(getSession().selection.items).toEqual([component]);
  }
  expect(fireEvent.keyDown(svg, { key: 'r', ctrlKey: true })).toBe(true);
  expect(fireEvent.keyDown(svg, { key: 'r', metaKey: true })).toBe(true);
  expect(fireEvent.keyDown(svg, { key: 'r', altKey: true })).toBe(true);
  expect(fireEvent.keyDown(svg, { key: 'r', isComposing: true })).toBe(true);
  expect(getSession().selection.items).toEqual([component]);

  expect(fireEvent.keyDown(svg, { key: 'r' })).toBe(false);
  expect(getSession().selection.items).toEqual([]);
  expect(fireEvent.keyDown(svg, { key: 'r' })).toBe(true);
});

test('altgr_keeps_text_and_does_not_run_primary_shortcuts', () => {
  const duplicate = vi.fn(() => true);
  const registry = new UiRegistry();
  registry.register({
    id: 'example',
    title: 'Näide',
    keys: [{ id: 'duplicate', key: 'D', primary: true, run: duplicate }],
  });
  const canvas = setup({ keys: registry.keys() });
  const input = screen.getByLabelText('Input');
  const undo = vi.fn();
  const redo = vi.fn();
  const unbind = bindHistoryKeys(window, { undo, redo });
  try {
    for (const modifiers of [
      { ctrlKey: true, altKey: true },
      { ctrlKey: true, modifierAltGraph: true },
    ]) {
      for (const key of ['@', '€']) {
        expect(fireEvent.keyDown(input, { key, ...modifiers })).toBe(true);
      }
      for (const key of ['z', 'y', 'd']) {
        expect(fireEvent.keyDown(canvas, { key, ...modifiers })).toBe(true);
      }
    }
    expect(undo).not.toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
    expect(duplicate).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(canvas, { key: 'z', ctrlKey: true })).toBe(false);
    expect(fireEvent.keyDown(canvas, { key: 'y', metaKey: true })).toBe(false);
    expect(fireEvent.keyDown(canvas, { key: 'd', ctrlKey: true })).toBe(false);
    expect(undo).toHaveBeenCalledOnce();
    expect(redo).toHaveBeenCalledOnce();
    expect(duplicate).toHaveBeenCalledOnce();
  } finally {
    unbind();
  }
});

test('canvas module keys match Shift and yield to the active tool', () => {
  const pickedByTool = { kind: 'component', id: 'cmp_tool' };
  const svg = setup({
    keys: [
      {
        id: 'clear',
        key: 'R',
        shift: true,
        run(api) {
          api.select({ items: [] });
          return true;
        },
      },
    ],
    tools: [
      {
        id: 'custom',
        key: 'T',
        label: 'Custom',
        icon: '',
        group: 'draw',
        create: () => ({
          id: 'custom',
          cursor: 'crosshair',
          onPointerDown() {},
          onPointerMove() {},
          onPointerUp() {},
          onKey(event, api) {
            if (event.key !== 'R') return false;
            api.select({ items: [pickedByTool] });
            return true;
          },
        }),
      },
    ],
  });
  expect(fireEvent.keyDown(svg, { key: 'r' })).toBe(true);
  expect(getSession().selection.items).toEqual([component]);
  expect(fireEvent.keyDown(svg, { key: 'R', shiftKey: true })).toBe(false);
  expect(getSession().selection.items).toEqual([]);
  fireEvent.keyDown(svg, { key: 't' });
  expect(fireEvent.keyDown(svg, { key: 'R', shiftKey: true })).toBe(false);
  expect(getSession().selection.items).toEqual([pickedByTool]);
});

test('a matching module key consumes repeats even when the action would decline', () => {
  const svg = setup({ keys: [{ id: 'decline', key: 'R', run: () => false }] });
  expect(fireEvent.keyDown(svg, { key: 'r' })).toBe(true);
  expect(fireEvent.keyDown(svg, { key: 'r', repeat: true })).toBe(false);
  expect(fireEvent.keyDown(svg, { key: 'x', repeat: true })).toBe(true);
});

test('a module key with repeat enabled handles repeated keydowns', () => {
  const svg = setup({
    keys: [
      {
        id: 'clear',
        key: 'R',
        repeat: true,
        run(api) {
          api.select({ items: [] });
          return true;
        },
      },
    ],
  });
  expect(fireEvent.keyDown(svg, { key: 'r', repeat: true })).toBe(false);
  expect(getSession().selection.items).toEqual([]);
});

test('escape cancels the outgoing tool once', () => {
  let cancellations = 0;
  const svg = setup({
    tools: [
      {
        id: 'custom',
        key: 'T',
        label: 'Custom',
        icon: '',
        group: 'draw',
        create: () => ({
          id: 'custom',
          cursor: 'crosshair',
          onPointerDown() {},
          onPointerMove() {},
          onPointerUp() {},
          onCancel() {
            cancellations++;
          },
        }),
      },
    ],
  });
  fireEvent.keyDown(svg, { key: 't' });
  fireEvent.keyDown(svg, { key: 'Escape' });
  expect(getSession()).toMatchObject({ toolId: 'select', selection: { items: [] } });
  expect(cancellations).toBe(1);
});

test('context_menu_uses_the_board_area_visible_beside_overlay_panels', () => {
  const run = vi.fn(() => true);
  const svg = setup({
    fitInsets: { left: 20, right: 240, top: 10, bottom: 30 },
    contextMenu: () => [
      { id: 'test', appliesTo: ['component', 'empty'], order: 10, label: () => 'Toiming', run },
    ],
  });
  const viewport = svg.parentElement!;
  viewport.getBoundingClientRect = () => new DOMRect(10, 20, 600, 400);
  const scene = svg.querySelector<SVGGElement>('[data-scene]')!;
  scene.getScreenCTM = () =>
    ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }) as DOMMatrix;

  const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(180);
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(80);
  try {
    fireEvent.keyDown(svg, { key: 'F10', shiftKey: true });
    fireEvent.click(screen.getByRole('menuitem'));
    expect(run).toHaveBeenCalledWith(
      expect.anything(),
      { items: [component] },
      { x: 200, y: 210 },
      component,
    );

    fireEvent.pointerDown(svg, { button: 2 });
    fireEvent.contextMenu(svg, { button: 2, clientX: 360, clientY: 380 });
    const menu = screen.getByRole('menu');
    expect(menu.style.left).toBe('180px');
    expect(menu.style.top).toBe('290px');
  } finally {
    width.mockRestore();
    height.mockRestore();
  }
});

test('canvas_pin_menu_targets_right_clicked_pin', () => {
  const first = { kind: 'pin', componentId: 'R1', id: '1' };
  const clicked = { kind: 'pin', componentId: 'R1', id: '2' };
  const at = { x: 60, y: 42 };
  const available = vi.fn(() => true);
  const run = vi.fn(() => true);
  const svg = setup({
    layers: [
      {
        id: 'pins',
        z: 0,
        render: () => null,
        hits: () => [{ ...clicked, shape: { type: 'point', at, r: 4 } }],
      },
    ],
    contextMenu: () => [
      {
        id: 'pin-action',
        appliesTo: ['pin'],
        order: 10,
        label: () => 'Märgi NC-ks',
        available,
        run,
      },
    ],
  });
  svg.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 600, 400);
  const scene = svg.querySelector<SVGGElement>('[data-scene]')!;
  scene.getScreenCTM = () =>
    ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }) as DOMMatrix;
  act(() => getSession().setSelection({ items: [first, clicked] }));

  fireEvent.contextMenu(svg, { button: 2, clientX: at.x, clientY: at.y });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Märgi NC-ks' }));

  expect(run).toHaveBeenCalledWith(expect.anything(), { items: [clicked] }, at, clicked);
  expect(available).toHaveBeenCalledWith(expect.anything(), { items: [clicked] }, at);
  expect(getSession().selection.items).toEqual([first, clicked]);
});

test('canvas_tool_keys_respect_focused_panel_controls', () => {
  const remove = vi.fn(() => true);
  const onKey = vi.fn((event: KeyboardEvent) => event.key === 'ArrowDown');
  const svg = setup({
    keys: [{ id: 'remove', key: 'Delete', run: remove }],
    huds: [{ id: 'tool-hud', render: () => <button type="button">Tool action</button> }],
    tools: [
      {
        id: 'custom',
        key: 'T',
        label: 'Custom',
        icon: '',
        group: 'draw',
        create: () => ({
          id: 'custom',
          cursor: 'crosshair',
          onPointerDown() {},
          onPointerMove() {},
          onPointerUp() {},
          onKey,
        }),
      },
    ],
  });
  render(
    <>
      <button type="button">Kustuta mõõtmine</button>
      <button type="button" role="tab">
        Valitud
      </button>
    </>,
  );
  svg.focus();
  fireEvent.keyDown(svg, { key: 't' });
  onKey.mockClear();

  const button = screen.getByRole('button', { name: 'Kustuta mõõtmine' });
  button.focus();
  const panelDelete = fireEvent.keyDown(button, { key: 'Delete' });
  const tab = screen.getByRole('tab', { name: 'Valitud' });
  tab.focus();
  const panelArrow = fireEvent.keyDown(tab, { key: 'ArrowDown' });

  expect(remove).not.toHaveBeenCalled();
  expect(onKey).not.toHaveBeenCalled();
  expect(panelDelete).toBe(true);
  expect(panelArrow).toBe(true);

  svg.focus();
  expect(fireEvent.keyDown(svg, { key: 'Delete' })).toBe(false);
  expect(remove).toHaveBeenCalledOnce();

  const toolButton = screen.getByRole('button', { name: 'Tool action' });
  toolButton.focus();
  expect(fireEvent.keyDown(toolButton, { key: 'ArrowDown' })).toBe(false);
  expect(onKey).toHaveBeenLastCalledWith(
    expect.objectContaining({ key: 'ArrowDown' }),
    expect.anything(),
  );
});

test('pan_tool_arrow_keys_shift_the_focused_canvas', () => {
  const bounds = vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, 600, 400));
  const width = vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(600);
  const height = vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
  try {
    for (const { sceneTransform, zoom } of [
      { sceneTransform: 'none', zoom: 1 },
      { sceneTransform: 'rot90', zoom: 2 },
    ] as const) {
      const onViewChange = vi.fn<CanvasProps['onViewChange']>();
      const execute = vi.fn<CanvasProps['execute']>();
      const current = snapshot();
      const svg = setup({
        sceneTransform,
        view: { zoom, pan: { x: 10, y: 20 } },
        snapshot: current,
        onViewChange,
        execute,
      });
      render(<button type="button">Panel action</button>);
      svg.focus();
      fireEvent.keyDown(svg, { key: 'h' });
      const steps = [
        { key: 'ArrowRight', pan: { x: 50, y: 20 } },
        { key: 'ArrowDown', pan: { x: 50, y: 60 } },
        { key: 'ArrowLeft', pan: { x: 10, y: 60 } },
        { key: 'ArrowUp', pan: { x: 10, y: 20 } },
        { key: 'ArrowUp', repeat: true, pan: { x: 10, y: -20 } },
      ];
      for (const { key, repeat, pan } of steps) {
        expect(fireEvent.keyDown(svg, { key, repeat })).toBe(false);
        expect(onViewChange).toHaveBeenLastCalledWith({ zoom, pan });
      }
      expect(onViewChange).toHaveBeenCalledTimes(steps.length);
      for (const target of [
        screen.getByRole('button', { name: 'Panel action' }),
        screen.getByRole('button', { name: 'Dialog button' }),
        screen.getByLabelText('Input'),
      ]) {
        target.focus();
        expect(fireEvent.keyDown(target, { key: 'ArrowDown' })).toBe(true);
      }
      svg.focus();
      fireEvent.keyDown(svg, { key: 'v' });
      fireEvent.keyDown(svg, { key: 'ArrowRight' });
      expect(onViewChange).toHaveBeenCalledTimes(steps.length);
      expect(execute).not.toHaveBeenCalled();
      cleanup();
    }
  } finally {
    height.mockRestore();
    width.mockRestore();
    bounds.mockRestore();
  }
});
