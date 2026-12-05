// @vitest-environment jsdom
import { act, fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import type { Vec2 } from '@pcbk/domain';
import { uiFeatures } from '@pcbk/features/ui';
import { createHitIndex, et, useSessionStore, type ToolApi } from '@pcbk/ui';
import { createRuntime } from './runtime';
import { fakeHost, mount, openWorkbenchProject, seedProject } from './test-support/workbench';

vi.mock('../../../packages/ui/src/canvas/hit-index', { spy: true });

const first = { id: 'cmp_a', at: { x: 100, y: 80 } };
const second = { id: 'cmp_b', at: { x: 250, y: 80 } };
const selection = () => useSessionStore.getState().selection.items;

function pointer(svg: SVGSVGElement, type: string, { x, y }: Vec2) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  fireEvent(svg, event);
}

function click(svg: SVGSVGElement, at: Vec2) {
  pointer(svg, 'pointerdown', at);
  pointer(svg, 'pointerup', at);
}

function eastHandle(svg: SVGSVGElement): Vec2 {
  const node = svg.querySelector('[data-scale-handle="e"]');
  if (!node) throw new Error('Expected the selected component’s east scale handle');
  return {
    x: Number(node.getAttribute('x')) + Number(node.getAttribute('width')) / 2,
    y: Number(node.getAttribute('y')) + Number(node.getAttribute('height')) / 2,
  };
}

async function openBoard() {
  const runtime = createRuntime();
  const project = await seedProject(runtime, 'Tabamisindeksi proov');
  const { host } = fakeHost();
  const inspect = vi.fn<(api: ToolApi) => boolean>().mockReturnValue(true);
  const app = mount(runtime, host, (home) => [
    ...uiFeatures(runtime.ids, home),
    { id: 'hit-probe', title: 'Proov', keys: [{ id: 'hits', key: 'F8', run: inspect }] },
  ]);
  await openWorkbenchProject(runtime, host, project.path);
  const { engine } = runtime;
  act(() => {
    for (const { id, at } of [first, second]) {
      expect(
        engine.execute('components.add', {
          id,
          kind: 'resistor',
          pins: ['1', '2'].map((p) => ({ id: p, uid: `pin_${id}_${p}` })),
          board: { footprint: 'chip', params: { size: '0805' }, center: at },
        }).ok,
      ).toBe(true);
    }
  });
  const svg = screen.getByRole('main', { name: et.shell.canvas }).querySelector('svg')!;
  const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  Object.defineProperty(svg.querySelector('[data-scene]'), 'getScreenCTM', {
    value: () => ({ ...identity, inverse: () => identity }),
  });
  Object.defineProperties(svg, {
    setPointerCapture: { value: vi.fn() },
    hasPointerCapture: { value: () => true },
    releasePointerCapture: { value: vi.fn() },
  });
  fireEvent.keyDown(svg, { key: 'F8' });
  const api = inspect.mock.lastCall?.[0];
  if (!api) throw new Error('Workbench did not provide the canvas tool API');
  expect(vi.mocked(createHitIndex).mock.calls.some(([items]) => items.length > 0)).toBe(true);
  vi.mocked(createHitIndex).mockClear();
  const close = async () => {
    app.unmount();
    expect((await runtime.projects.close()).ok).toBe(true);
  };
  return { engine, api, svg, close };
}

test('hit_index_ignores_selection_hover_and_bubble', async () => {
  const { engine, svg, close } = await openBoard();
  try {
    const revision = engine.snapshot().rev;
    click(svg, first.at);
    expect(selection()).toEqual([{ kind: 'component', id: first.id }]);
    pointer(svg, 'pointermove', second.at);
    const ref = engine.snapshot().doc.components.find(({ id }) => id === second.id)!.ref;
    expect(await screen.findByRole('tooltip', { name: ref })).toBeTruthy();
    pointer(svg, 'pointermove', { x: 400, y: 200 });
    expect(screen.queryByRole('tooltip')).toBeNull();
    click(svg, second.at);
    expect(selection()).toEqual([{ kind: 'component', id: second.id }]);
    expect(engine.snapshot().rev).toBe(revision);
    expect(createHitIndex).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});

test('hit_index_tracks_geometry_changes', async () => {
  const { engine, api, close } = await openBoard();
  try {
    const target = { kind: 'component', id: first.id } as const;
    expect(api.hitIndex.query(first.at, 1)).toMatchObject(target);
    const moved = { x: first.at.x, y: first.at.y + 100 };
    act(() =>
      expect(engine.execute('items.translate', { items: [target], dx: 0, dy: 100 }).ok).toBe(true),
    );
    expect(createHitIndex).toHaveBeenCalled();
    expect(api.hitIndex.query(first.at, 1)).toBeUndefined();
    expect(api.hitIndex.query(moved, 1)).toMatchObject(target);
    // At 10 px/mm, 0805 pin 1 is 10 px left of the body centre.
    const pad = { x: moved.x - 10, y: moved.y };
    expect(api.hitIndex.query(pad, 1)).toMatchObject({
      kind: 'pin',
      componentId: first.id,
      id: '1',
    });
    act(() => expect(engine.execute('items.delete', { ids: [first.id] }).ok).toBe(true));
    expect(api.hitIndex.query(moved, 1)).toBeUndefined();
    expect(api.hitIndex.queryAll(pad, 1)).toEqual([]);
  } finally {
    await close();
  }
});

test('selected_scale_handle_is_hittable_without_index_rebuild', async () => {
  const { engine, api, svg, close } = await openBoard();
  try {
    click(svg, first.at);
    const oldHandle = eastHandle(svg);
    click(svg, second.at);
    expect(selection()).toEqual([{ kind: 'component', id: second.id }]);
    expect(api.hitIndex.query(second.at, 1)).toMatchObject({ kind: 'component', id: second.id });
    expect(
      api.hitIndex
        .queryAll(oldHandle, 1)
        .some(({ item }) => item.kind === 'component-scale-handle'),
    ).toBe(false);
    const handle = eastHandle(svg);
    const expected = {
      kind: 'component-scale-handle',
      componentId: second.id,
      drag: { owner: 'components.scale' },
    };
    expect(api.hitIndex.query(handle, 1)).toMatchObject(expected);
    expect(api.hitIndex.queryAll(handle, 1)[0]?.item).toMatchObject(expected);
    expect(createHitIndex).not.toHaveBeenCalled();
    const before = engine.snapshot();
    const end = { x: handle.x + 10, y: handle.y };
    pointer(svg, 'pointerdown', handle);
    pointer(svg, 'pointermove', end);
    expect(useSessionStore.getState().preview?.owner).toBe('components.scale');
    pointer(svg, 'pointerup', end);
    const after = engine.snapshot();
    expect(after.rev).toBe(before.rev + 1);
    expect(after.doc.components[0]).toEqual(before.doc.components[0]);
    expect(after.doc.components[1]!.board!.center).toEqual(second.at);
    expect(after.doc.components[1]!.board!.scaleX).toBeGreaterThan(
      before.doc.components[1]!.board!.scaleX,
    );
  } finally {
    await close();
  }
});
