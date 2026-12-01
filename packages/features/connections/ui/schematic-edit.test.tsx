// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { schematicSymbol, snapToSchematicGrid, symbolToSchematic } from '@pcbk/domain/schematic';
import { useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { afterEach, expect, test, vi } from 'vitest';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { pointer } from '../../measurements/__tests__/workspace';
import { uiFeatures } from '../../ui';

async function mountEdit(seed: (doc: BoardDoc) => void) {
  const doc = newBoardDoc('Sünteetiline skeemi redigeerimine');
  seed(doc);
  const { engine, host: engineHost } = setupWithAllFeatures(doc);
  const projects: ProjectService = new FakeProjects();
  vi.spyOn(projects, 'open').mockResolvedValue(
    ok({
      projectId: 'test',
      fileId: 'file',
      sessionId: engine.snapshot().sessionId,
      name: doc.name,
      path: 'test',
      readOnly: false,
      view: { ...DEFAULT_VIEW_STATE, schematicView: { zoom: 1, pan: { x: 0, y: 0 } } },
    }),
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const host = {
    kind: 'web',
    recents: async () => [],
    removeRecent: async () => {},
    onCloseRequested: () => () => {},
    onOpenPath: vi.fn<AppHost['onOpenPath']>(() => () => {}),
    closeNow() {},
    reload() {},
    saveDiagnostics: async () => {},
  } satisfies AppHost;
  const ids = idGenerator();
  const { container } = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={(onHome) => uiFeatures(ids, onHome)} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));
  fireEvent.click(screen.getByRole('button', { name: /^Skeem$/ }));
  const svg = container.querySelector<SVGSVGElement>('svg[tabindex]')!;
  Object.defineProperties(svg, {
    setPointerCapture: { value: () => {} },
    hasPointerCapture: { value: () => false },
  });
  Object.defineProperty(svg.querySelector('[data-scene]')!, 'getScreenCTM', {
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
  function clickAt({ x, y }: Vec2) {
    pointer(svg, 'pointerdown', x, y);
    pointer(svg, 'pointerup', x, y);
  }
  const key = (pressed: string) => fireEvent.keyDown(svg, { key: pressed });
  const undo = () => fireEvent.keyDown(svg, { key: 'z', ctrlKey: true });
  const select = (id: string) =>
    act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'connection', id }] }));
  const beginDrag = (from: Vec2, to: Vec2) => {
    pointer(svg, 'pointerdown', from.x, from.y);
    pointer(svg, 'pointermove', to.x, to.y);
  };
  const release = ({ x, y }: Vec2) => pointer(svg, 'pointerup', x, y);
  return { container, engine, engineHost, svg, clickAt, key, undo, select, beginDrag, release };
}

const joint = (junction: string) => ({ junction });

function draw(doc: BoardDoc, id: string, a: string, b: string, waypoints: Vec2[] = []) {
  doc.connections.push({
    id,
    a: joint(a),
    b: joint(b),
    basis: 'assumed',
    schematic: { waypoints },
  });
}

function grid(x: number, y: number): Vec2 {
  return snapToSchematicGrid({ x: x * 2.54, y: y * 2.54 });
}

const coords = (points: readonly Vec2[]) => points.map(({ x, y }) => `${x},${y}`).join(' ');
const renderedWire = (svg: SVGSVGElement, id: string) =>
  svg.querySelector(`[data-connection="${id}"][data-drawing="wire"]`)?.getAttribute('points');

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});

test('schematic_waypoint_and_segment_drag_stay_orthogonal', async () => {
  const start = grid(10, 10);
  const end = grid(30, 30);
  const original = [grid(20, 10), grid(20, 20), grid(30, 20)];
  const { engine, engineHost, svg, select, key, undo, beginDrag, release } = await mountEdit(
    (doc) => {
      doc.junctions.push(
        { id: 'jun_a', schematic: { at: start } },
        { id: 'jun_b', schematic: { at: end } },
      );
      draw(doc, 'con_edit', 'jun_a', 'jun_b', original);
    },
  );
  const doc = () => engine.snapshot().doc;
  const before = doc();
  select('con_edit');
  expect(svg.querySelector('[data-schematic-waypoint-handle="con_edit:1"]')).not.toBeNull();
  const point = { x: 56, y: 55 };
  const expected = [grid(22, 10), grid(22, 22), grid(30, 22)];
  beginDrag(original[1]!, point);
  expect(renderedWire(svg, 'con_edit')).toBe(coords([start, ...expected, end]));
  expect(doc()).toBe(before);
  release(point);
  expect(doc().connections[0]?.schematic?.waypoints).toEqual(expected);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.updateSchematic',
  ]);
  undo();
  expect(doc()).toEqual({ ...before, rev: before.rev + 2 });
  engineHost.drainJournal();

  expect(svg.querySelector('[data-schematic-segment-handle="con_edit:2"]')).not.toBeNull();
  const beforeCancel = doc();
  beginDrag(grid(25, 20), { x: 70, y: 63 });
  expect(doc()).toBe(beforeCancel);
  key('Escape');
  release({ x: 70, y: 63 });
  expect(doc()).toBe(beforeCancel);
  expect(renderedWire(svg, 'con_edit')).toBe(coords([start, ...original, end]));
  expect(engineHost.drainJournal()).toEqual([]);

  select('con_edit');
  beginDrag(grid(25, 20), { x: 70, y: 63 });
  const segment = [grid(20, 10), grid(20, 25), grid(30, 25)];
  expect(renderedWire(svg, 'con_edit')).toBe(coords([start, ...segment, end]));
  release({ x: 70, y: 63 });
  expect(doc().connections[0]?.schematic?.waypoints).toEqual(segment);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.updateSchematic',
  ]);
  undo();
  expect(doc()).toEqual({ ...before, rev: before.rev + 4 });
  engineHost.drainJournal();

  select('con_edit');
  const endSegment = [grid(10, 15), grid(20, 15), grid(20, 20), grid(30, 20)];
  beginDrag(grid(15, 10), { x: 38, y: 39 });
  expect(renderedWire(svg, 'con_edit')).toBe(coords([start, ...endSegment, end]));
  release({ x: 38, y: 39 });
  expect(doc().connections[0]?.schematic?.waypoints).toEqual(endSegment);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.updateSchematic',
  ]);
  undo();
  expect(doc()).toEqual({ ...before, rev: before.rev + 6 });
});

test('dragging_schematic_junction_places_it', async () => {
  const left = grid(10, 20);
  const right = grid(30, 20);
  const center = grid(20, 20);
  const resistor: Component = {
    id: 'cmp_anchor',
    ref: 'R1',
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((id) => ({ id, uid: `pin_anchor_${id}`, nc: false })),
    schematic: { symbol: 'resistor', at: grid(45, 45), rot: 0, mirror: false },
  };
  const pin = schematicSymbol(resistor)!.pins.find(({ pinId }) => pinId === '2')!;
  const anchor = symbolToSchematic(resistor.schematic!, pin.end);
  const { engine, engineHost, svg, undo, clickAt, beginDrag, release } = await mountEdit((doc) => {
    doc.components.push(resistor);
    doc.junctions.push(
      { id: 'jun_left', schematic: { at: left } },
      { id: 'jun_right', schematic: { at: right } },
      { id: 'jun_move' },
      { id: 'jun_at_pin' },
    );
    draw(doc, 'con_left', 'jun_left', 'jun_move');
    draw(doc, 'con_right', 'jun_move', 'jun_right');
    doc.connections.push({
      id: 'con_at_pin',
      a: { pin: { c: resistor.id, p: '2' } },
      b: joint('jun_at_pin'),
      basis: 'assumed',
      schematic: { waypoints: [] },
    });
  });
  const doc = () => engine.snapshot().doc;
  const before = doc();
  const circle = () => svg.querySelector('[data-junction="jun_move"]');
  expect(circle()?.getAttribute('data-placed')).toBe('false');
  expect(Number(circle()?.getAttribute('cx'))).toBeCloseTo(center.x);
  expect(Number(circle()?.getAttribute('cy'))).toBeCloseTo(center.y);
  const target = { x: 61, y: 66 };
  const snapped = grid(24, 26);
  beginDrag(center, target);
  expect(Number(circle()?.getAttribute('cx'))).toBeCloseTo(snapped.x);
  expect(Number(circle()?.getAttribute('cy'))).toBeCloseTo(snapped.y);
  expect(doc()).toBe(before);
  const previews = ['con_left', 'con_right'].map((id) => renderedWire(svg, id));
  release(target);
  expect(doc().junctions.find(({ id }) => id === 'jun_move')).toEqual({
    id: 'jun_move',
    schematic: { at: snapped },
  });
  expect(circle()?.getAttribute('data-placed')).toBe('true');
  for (const [index, { id, schematic }] of doc().connections.slice(0, 2).entries()) {
    const points =
      index === 0
        ? [left, ...schematic!.waypoints, snapped]
        : [snapped, ...schematic!.waypoints, right];
    expect(points).toHaveLength(3);
    expect(
      points.slice(1).every((end, i) => end.x === points[i]!.x || end.y === points[i]!.y),
    ).toBe(true);
    expect(renderedWire(svg, id)).toBe(previews[index]);
  }
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.moveSchematicJunction',
  ]);
  undo();
  expect(doc()).toEqual({ ...before, rev: before.rev + 2 });
  engineHost.drainJournal();

  clickAt(anchor);
  expect(useSessionStore.getState().selection.items).toEqual([
    { kind: 'pin', id: '2', componentId: resistor.id },
  ]);
  const handle = svg.querySelector('[data-schematic-junction-handle="jun_at_pin"]');
  expect(handle).not.toBeNull();
  const grip = { x: Number(handle?.getAttribute('cx')), y: Number(handle?.getAttribute('cy')) };
  expect(Math.hypot(grip.x - anchor.x, grip.y - anchor.y)).toBeGreaterThan(6);
  const drop = { x: grip.x + 10.16, y: grip.y + 15.24 };
  const placed = snapToSchematicGrid({ x: anchor.x + 10.16, y: anchor.y + 15.24 });
  beginDrag(grip, drop);
  release(drop);
  expect(doc().junctions.at(-1)).toEqual({ id: 'jun_at_pin', schematic: { at: placed } });
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.moveSchematicJunction',
  ]);
  undo();
  expect(doc()).toEqual({ ...before, rev: before.rev + 4 });
});

test('schematic_context_menu_removes_drawing_or_connection', async () => {
  const id = 'con_edit_menu';
  const { container, engine, engineHost, svg, select, key, undo } = await mountEdit((doc) => {
    doc.junctions.push(
      {
        id: 'jun_menu_left',
        board: { at: { x: 30, y: 60 }, layer: 'top' },
        schematic: { at: { x: 25.4, y: 50.8 } },
      },
      {
        id: 'jun_menu_right',
        board: { at: { x: 90, y: 60 }, layer: 'top' },
        schematic: { at: { x: 76.2, y: 50.8 } },
      },
    );
    doc.connections.push({
      id,
      a: { junction: 'jun_menu_left' },
      b: { junction: 'jun_menu_right' },
      basis: 'visual',
      board: { kind: 'trace', layer: 'top', widthMm: 0.3, waypoints: [] },
      schematic: { waypoints: [] },
    });
  });
  const connection = () => engine.snapshot().doc.connections.find((entry) => entry.id === id);
  const drawing = () =>
    container.querySelector(`[data-connection="${id}"]`)?.getAttribute('data-drawing');
  const openMenu = () => fireEvent.contextMenu(svg, { button: 2, clientX: 50.8, clientY: 50.8 });
  const commands = () => engineHost.drainJournal().map(({ commandId }) => commandId);
  const original = connection();

  expect(drawing()).toBe('wire');
  select(id);
  openMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Eemalda skeemijoonistus' }));
  expect(commands()).toEqual(['connections.removeSchematicDrawing']);
  expect(connection()?.schematic).toBeUndefined();
  expect(connection()?.board).toEqual(original?.board);
  expect(connection()?.basis).toBe(original?.basis);
  expect(drawing()).toBe('air');
  undo();
  expect(connection()).toEqual(original);
  expect(drawing()).toBe('wire');
  engineHost.drainJournal();

  select(id);
  openMenu();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Kustuta ühendus' }));
  expect(commands()).toEqual(['connections.remove']);
  expect(connection()).toBeUndefined();
  expect(drawing()).toBeUndefined();
  undo();
  expect(connection()).toEqual(original);
  engineHost.drainJournal();

  select(id);
  key('Delete');
  expect(commands()).toEqual(['items.delete']);
  expect(connection()).toBeUndefined();
  undo();
  expect(connection()).toEqual(original);
});
