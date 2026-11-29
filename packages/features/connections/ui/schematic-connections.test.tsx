// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import type { Component, Vec2 } from '@pcbk/domain';
import { schematicSymbol, symbolToSchematic } from '@pcbk/domain/schematic';
import { createHitIndex, UiRegistry, useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { afterEach, expect, test, vi } from 'vitest';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';
import { createAirLinesLayer, createTracesLayer } from './layers';

function resistor(ref: string, boardAt: Vec2, schematicAt?: Vec2): Component {
  const id = `cmp_${ref.toLowerCase()}`;
  return {
    id,
    ref,
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((pinId) => ({ id: pinId, uid: `pin_${id}_${pinId}`, nc: false })),
    board: {
      footprint: 'chip',
      params: { size: '0805' },
      center: boardAt,
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: schematicAt && { symbol: 'resistor', at: schematicAt, rot: 0, mirror: false },
  };
}

const pinEnd = (component: Component, p: string) => ({ pin: { c: component.id, p } });

function drawnEnd(component: Component, pinId: string): Vec2 {
  const end = schematicSymbol(component)!.pins.find((pin) => pin.pinId === pinId)!.end;
  return symbolToSchematic(component.schematic!, end);
}

const pointText = ({ x, y }: Vec2) => `${x},${y}`;

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});

test('schematic_layer_draws_wires_air_lines_and_junctions', () => {
  const doc = newBoardDoc('Sünteetilised skeemiühendused');
  const r1 = resistor('R1', { x: 30, y: 20 }, { x: 25.4, y: 25.4 });
  const r2 = resistor('R2', { x: 90, y: 20 }, { x: 76.2, y: 25.4 });
  const r3 = resistor('R3', { x: 30, y: 60 }, { x: 25.4, y: 76.2 });
  const r4 = resistor('R4', { x: 90, y: 60 }, { x: 76.2, y: 76.2 });
  const unplaced = resistor('R5', { x: 90, y: 100 });
  const waypoints = [
    { x: 12.7, y: 15.24 },
    { x: 50.8, y: 15.24 },
  ];
  const fixedAt = { x: 101.6, y: 101.6 };
  doc.components.push(r1, r2, r3, r4, unplaced);
  doc.junctions.push({ id: 'jun_fixed', schematic: { at: fixedAt } }, { id: 'jun_free' });
  doc.connections.push(
    {
      id: 'con_assumed',
      a: pinEnd(r1, '1'),
      b: pinEnd(r2, '1'),
      basis: 'assumed',
      schematic: { waypoints },
    },
    {
      id: 'con_visual',
      a: pinEnd(r1, '2'),
      b: pinEnd(r2, '2'),
      basis: 'visual',
      schematic: { waypoints: [{ x: 50.8, y: 40.64 }] },
    },
    {
      id: 'con_measured',
      a: pinEnd(r3, '1'),
      b: pinEnd(r4, '1'),
      basis: 'assumed',
      schematic: {
        waypoints: [
          { x: 25.4, y: 95 },
          { x: 76.2, y: 95 },
        ],
      },
    },
    {
      id: 'con_air_left',
      a: pinEnd(r3, '2'),
      b: { junction: 'jun_free' },
      basis: 'assumed',
    },
    {
      id: 'con_air_right',
      a: { junction: 'jun_free' },
      b: pinEnd(r4, '2'),
      basis: 'assumed',
    },
    { id: 'con_fixed', a: pinEnd(r4, '2'), b: { junction: 'jun_fixed' }, basis: 'assumed' },
    { id: 'con_missing', a: pinEnd(r4, '2'), b: pinEnd(unplaced, '1'), basis: 'assumed' },
  );
  doc.measurements.push({
    id: 'msr_measured',
    mode: 'continuity',
    at: { ...pinEnd(r3, '1').pin, uid: r3.pins[0]!.uid },
    ref: { ...pinEnd(r4, '1').pin, uid: r4.pins[0]!.uid },
    atLabel: 'R3.1',
    refLabel: 'R4.1',
    beep: true,
    source: 'manual',
    power: 'unknown',
    takenAt: '2026-11-29T00:00:00.000Z',
  });
  const { engine } = setupWithAllFeatures(doc);
  const snapshot = engine.snapshot();
  expect(snapshot.derived.connectionLevels?.con_measured?.level).toBe('measured');
  const registry = new UiRegistry(uiFeatures(idGenerator(), () => {}));
  const layer = registry.schematicLayers().find(({ id }) => id === 'connections.schematic');
  expect(layer?.z, 'Ühenduste kiht on skeemil sümbolite all').toBe(8);
  const zoom = 2;
  const { container } = render(<svg>{layer!.render({ snapshot, zoom, preview: null })}</svg>);
  const connection = (id: string) => container.querySelector(`[data-connection="${id}"]`);
  const junction = (id: string) => container.querySelector(`circle[data-junction="${id}"]`);
  const assumed = connection('con_assumed');
  expect(assumed?.tagName).toBe('polyline');
  expect(assumed?.getAttribute('points')).toBe(
    [drawnEnd(r1, '1'), ...waypoints, drawnEnd(r2, '1')].map(pointText).join(' '),
  );
  expect(assumed?.getAttribute('stroke')).toBe('var(--ink)');
  expect(assumed?.getAttribute('stroke-width')).toBe('1.5');
  expect(assumed?.getAttribute('stroke-dasharray')).toBe('6 4');
  expect(assumed?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  expect(connection('con_visual')?.getAttribute('stroke-dasharray')).toBeNull();
  expect(connection('con_measured')?.getAttribute('stroke-dasharray')).toBeNull();
  expect(connection('con_missing')).toBeNull();

  const air = connection('con_air_left');
  expect(air?.tagName).toBe('line');
  expect(air?.getAttribute('stroke')).toBe('var(--wire)');
  expect(air?.getAttribute('stroke-dasharray')).toBe('6 4');
  expect(junction('jun_fixed')?.getAttribute('fill')).toBe('var(--ink)');
  expect(junction('jun_fixed')?.getAttribute('r')).toBe('1.25');
  const left = drawnEnd(r3, '2');
  const right = drawnEnd(r4, '2');
  const middle = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
  expect(junction('jun_free')?.getAttribute('fill')).toBe('none');
  expect(junction('jun_free')?.getAttribute('stroke')).toBe('var(--ink)');
  expect(Number(junction('jun_free')?.getAttribute('cx'))).toBeCloseTo(middle.x);
  expect(Number(junction('jun_free')?.getAttribute('cy'))).toBeCloseTo(middle.y);
  const hits = layer!.hits!(snapshot, zoom, 'none');
  expect(hits.find(({ id }) => id === 'con_air_left')?.shape).toEqual({
    type: 'segment',
    a: left,
    b: middle,
    width: 6,
    widthUnit: 'screen',
  });
  const index = createHitIndex(hits);
  const airAt = { x: (left.x + middle.x) / 2, y: (left.y + middle.y) / 2 };
  expect(index.query(airAt, zoom)).toMatchObject({ kind: 'connection', id: 'con_air_left' });
  expect(index.query(middle, zoom)).toMatchObject({ kind: 'junction', id: 'jun_free' });
  act(() => useViewStore.getState().setModuleView('connections', { airLines: false }));
  expect(connection('con_air_left')).toBeNull();
  expect(connection('con_air_right')).toBeNull();
  expect(index.query(airAt, zoom)).toBeUndefined();
  expect(connection('con_assumed')).not.toBeNull();
});

test('schematic_wire_click_selects_connection_in_both_views', async () => {
  const doc = newBoardDoc('Sünteetiline ühenduse valik');
  const r1 = resistor('R1', { x: 30, y: 20 }, { x: 25.4, y: 25.4 });
  const r2 = resistor('R2', { x: 90, y: 20 }, { x: 76.2, y: 25.4 });
  doc.components.push(r1, r2);
  doc.connections.push({
    id: 'con_selected',
    a: pinEnd(r1, '2'),
    b: pinEnd(r2, '1'),
    basis: 'visual',
    board: { kind: 'trace', layer: 'top', widthMm: 0.4, waypoints: [{ x: 55, y: 40 }] },
    schematic: {
      waypoints: [
        { x: 38, y: 46 },
        { x: 64, y: 46 },
      ],
    },
  });
  const { engine } = setupWithAllFeatures(doc);
  const projects: ProjectService = new FakeProjects();
  vi.spyOn(projects, 'open').mockResolvedValue(
    ok({
      projectId: 'test',
      fileId: 'file',
      sessionId: engine.snapshot().sessionId,
      name: doc.name,
      path: 'test',
      readOnly: false,
      view: {
        ...DEFAULT_VIEW_STATE,
        schematicView: { zoom: 1, pan: { x: 0, y: 0 } },
      },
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
  const { container } = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={(onHome) => uiFeatures(idGenerator(), onHome)} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));
  const schematicButton = screen.getByRole('button', { name: /^Skeem$/ });
  fireEvent.click(schematicButton);
  const svg = container.querySelector<SVGSVGElement>('svg[tabindex]')!;
  Object.defineProperties(svg, {
    setPointerCapture: { value: () => {} },
    hasPointerCapture: { value: () => false },
  });
  Object.defineProperty(svg.querySelector('[data-scene]')!, 'getScreenCTM', {
    value: () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
  });
  for (const type of ['pointerdown', 'pointerup']) {
    const event = new MouseEvent(type, { bubbles: true, clientX: 50, clientY: 46, button: 0 });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    fireEvent(svg, event);
  }
  const selection = { items: [{ kind: 'connection', id: 'con_selected' }] };
  expect(useSessionStore.getState().selection).toEqual(selection);
  const wire = () => container.querySelector('[data-connection="con_selected"]');
  expect(wire()?.getAttribute('stroke')).toBe('var(--accent)');

  fireEvent.click(screen.getByRole('button', { name: /^Plaat$/ }));
  expect(useSessionStore.getState().selection).toEqual(selection);
  expect(container.querySelector('[data-layer="connections.traces"] polyline')).not.toBeNull();
  expect(container.querySelector('[data-waypoint-handle="con_selected:0"]')).not.toBeNull();

  fireEvent.click(schematicButton);
  expect(wire()?.getAttribute('stroke')).toBe('var(--accent)');
});

test('selected_connection_is_highlighted_in_both_views', () => {
  const doc = newBoardDoc('Sünteetiline ühenduse esiletõst');
  const r1 = resistor('R1', { x: 30, y: 20 }, { x: 25.4, y: 25.4 });
  const r2 = resistor('R2', { x: 90, y: 20 }, { x: 76.2, y: 25.4 });
  doc.scale.pxPerMm = 10;
  doc.components.push(r1, r2);
  doc.connections.push(
    {
      id: 'con_drawn',
      a: pinEnd(r1, '1'),
      b: pinEnd(r2, '1'),
      basis: 'visual',
      board: { kind: 'trace', layer: 'top', widthMm: 0.4, waypoints: [] },
      schematic: { waypoints: [] },
    },
    { id: 'con_air', a: pinEnd(r1, '2'), b: pinEnd(r2, '2'), basis: 'assumed' },
  );
  const { engine } = setupWithAllFeatures(doc);
  const registry = new UiRegistry(uiFeatures(idGenerator(), () => {}));
  const layerIds = ['connections.traces', 'connections.airLines', 'connections.schematic'];
  const layers = [...registry.canvasLayers(), ...registry.schematicLayers()].filter(({ id }) =>
    layerIds.includes(id),
  );
  expect(layers).toHaveLength(3);
  const snapshot = engine.snapshot();
  const zoom = 2;
  const { container, rerender } = render(
    <>
      {layers.map((layer) => (
        <svg key={layer.id}>{layer.render({ snapshot, zoom, preview: null })}</svg>
      ))}
    </>,
  );
  const select = (id: string) =>
    act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'connection', id }] }));
  const trace = container.querySelector('[data-layer="connections.traces"] polyline');
  const traceUnderlay = () =>
    container.querySelector('[data-layer="connections.traces"] path[stroke="var(--sel)"]');
  const airUnderlay = () =>
    container.querySelector('[data-layer="connections.airLines"] path[stroke="var(--sel)"]');
  const schematicStroke = (id: string) =>
    container
      .querySelector(`[data-layer="connections.schematic"] [data-connection="${id}"]`)
      ?.getAttribute('stroke');

  expect(trace?.getAttribute('stroke-width')).toBe('4');
  select('con_drawn');
  expect.soft(traceUnderlay()?.getAttribute('d')).toBe(`M ${trace?.getAttribute('points')}`);
  // The 4-unit trace is 8 px on screen at zoom 2. A 2 px margin on either side adds 2 units.
  expect.soft(traceUnderlay()?.getAttribute('stroke-width')).toBe('6');
  expect.soft(airUnderlay()).toBeNull();
  expect(schematicStroke('con_drawn')).toBe('var(--accent)');

  select('con_air');
  expect.soft(traceUnderlay()).toBeNull();
  // The air line's stroke does not scale, so 1.5 px + 2 px on each side is 5.5 px.
  expect.soft(airUnderlay()?.getAttribute('stroke-width')).toBe('5.5');
  expect.soft(airUnderlay()?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  expect(schematicStroke('con_air')).toBe('var(--accent)');

  const conflictingRole = () => ({ conflict: true });
  rerender(
    <>
      {[createTracesLayer(conflictingRole), createAirLinesLayer(conflictingRole)].map((layer) => (
        <svg key={layer.id}>{layer.render({ snapshot, zoom, preview: null })}</svg>
      ))}
    </>,
  );
  // The conflict stroke is 3.5 px on the air line and 5 units (10 px) on the trace.
  expect.soft(airUnderlay()?.getAttribute('stroke-width')).toBe('7.5');
  select('con_drawn');
  expect.soft(traceUnderlay()?.getAttribute('stroke-width')).toBe('7');
});
