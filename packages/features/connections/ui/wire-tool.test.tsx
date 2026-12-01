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

function resistor(number: number, x: number, y: number): Component {
  const id = `cmp_r${number}`;
  return {
    id,
    ref: `R${number}`,
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    schematic: { symbol: 'resistor', at: snapToSchematicGrid({ x, y }), rot: 0, mirror: false },
  };
}

const pin = (component: Component, p: string) => ({ pin: { c: component.id, p } });

function pinAt(component: Component, id: string): Vec2 {
  const { end } = schematicSymbol(component)!.pins.find(({ pinId }) => pinId === id)!;
  return symbolToSchematic(component.schematic!, end);
}

function pointText({ x, y }: Vec2) {
  return `${x},${y}`;
}

async function mount(doc: BoardDoc) {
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
  const key = (pressed: string) => fireEvent.keyDown(svg, { key: pressed });
  function click({ x, y }: Vec2) {
    pointer(svg, 'pointerdown', x, y);
    pointer(svg, 'pointerup', x, y);
  }
  return { engine, engineHost, svg, key, click };
}

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});

test('wire_tool_draws_orthogonal_wire_between_pins', async () => {
  const doc = newBoardDoc('Sünteetiline skeemijuhe');
  const r1 = resistor(1, 25.4, 25.4);
  const r2 = resistor(2, 76.2, 50.8);
  const r3 = resistor(3, 114.3, 76.2);
  doc.components.push(r1, r2, r3);
  const existing = {
    id: 'con_existing',
    a: pin(r3, '1'),
    b: pin(r2, '2'),
    basis: 'visual',
  } as const;
  doc.connections.push(existing);
  const { engine, engineHost, svg, key, click } = await mount(doc);
  const current = () => engine.snapshot().doc;
  const start = pinAt(r1, '2');
  const draftAt = { x: 45, y: 35 };
  const snapped = snapToSchematicGrid(draftAt);
  const bend = { x: snapped.x, y: start.y };
  const preview = () => svg.querySelector('[data-wire-preview] polyline')?.getAttribute('points');
  const before = current();

  key('w');
  click(start);
  pointer(svg, 'pointermove', draftAt.x, draftAt.y);
  expect(preview()).toBe([start, bend, snapped].map(pointText).join(' '));
  click(draftAt);
  expect(current()).toEqual(before);
  key('Backspace');
  expect(preview()).toBe([start, bend].map(pointText).join(' '));
  click(draftAt);
  click(pinAt(r2, '1'));

  const inserted = current().connections.at(-1);
  expect(inserted).toMatchObject({
    a: pin(r1, '2'),
    b: pin(r2, '1'),
    basis: 'assumed',
    schematic: { waypoints: [bend, snapped, { x: pinAt(r2, '1').x, y: snapped.y }] },
  });
  expect(inserted?.board).toBeUndefined();
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);

  click(pinAt(r2, '2'));
  click(pinAt(r3, '1'));
  expect(current().connections).toHaveLength(2);
  expect(current().connections[0]).toEqual({
    ...existing,
    schematic: { waypoints: [{ x: pinAt(r3, '1').x, y: pinAt(r2, '2').y }] },
  });
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.drawOnSchematic',
  ]);

  const beforeCancel = current();
  click(start);
  click({ x: 31, y: 13 });
  key('Escape');
  expect(preview()).toBeUndefined();
  expect(current()).toEqual(beforeCancel);
  expect(engineHost.drainJournal()).toEqual([]);
});

test('wire_tool_branches_and_leaves_open_end', async () => {
  const doc = newBoardDoc('Sünteetiline juhtmeharu');
  const r1 = resistor(1, 25.4, 25.4);
  const r2 = resistor(2, 76.2, 25.4);
  const r3 = resistor(3, 38.1, 76.2);
  const r4 = resistor(4, 25.4, 101.6);
  const r5 = resistor(5, 76.2, 101.6);
  doc.components.push(r1, r2, r3, r4, r5);
  const provisional = { junction: 'jun_provisional' };
  doc.junctions.push({ id: provisional.junction });
  doc.connections.push(
    {
      id: 'con_wire',
      a: pin(r1, '2'),
      b: pin(r2, '1'),
      basis: 'assumed',
      schematic: { waypoints: [] },
    },
    { id: 'con_air_left', a: pin(r4, '2'), b: provisional, basis: 'assumed' },
    { id: 'con_air_right', a: provisional, b: pin(r5, '1'), basis: 'assumed' },
  );
  const { engine, engineHost, svg, key, click } = await mount(doc);
  const current = () => engine.snapshot().doc;
  const before = current();
  const start = pinAt(r3, '2');
  const airAt = { x: 40.64, y: 101.6 };
  const provisionalAt = { x: 50.8, y: 101.6 };
  const branchAt = { x: 50.8, y: 25.4 };
  const openAt = { x: 50.8, y: 50.8 };

  key('w');
  click(provisionalAt);
  expect(svg.querySelector('[data-wire-preview]')).toBeNull();
  click(start);
  expect(svg.querySelector('[data-wire-preview]')).not.toBeNull();
  click(airAt);
  click(provisionalAt);
  expect(current()).toEqual(before);
  expect(engineHost.drainJournal()).toEqual([]);
  key('Escape');

  key('w');
  click(start);
  click(branchAt);
  expect(current().junctions).toHaveLength(before.junctions.length + 1);
  const junction = current().junctions.at(-1)!;
  expect(junction.schematic).toEqual({ at: branchAt });
  expect(junction.board).toBeUndefined();
  expect(current().connections).toHaveLength(before.connections.length + 2);
  expect(current().connections.at(-1)).toMatchObject({
    a: pin(r3, '2'),
    b: { junction: junction.id },
    basis: 'assumed',
    schematic: { waypoints: [{ x: start.x, y: branchAt.y }] },
  });
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([
    'connections.branch',
  ]);

  click(branchAt);
  click(openAt);
  expect(current().junctions).toHaveLength(before.junctions.length + 1);
  click(openAt);
  const open = current().junctions.at(-1)!;
  expect(open).toEqual({ id: open.id, schematic: { at: openAt } });
  expect(current().connections.at(-1)).toMatchObject({
    a: { junction: junction.id },
    b: { junction: open.id },
    basis: 'assumed',
    schematic: { waypoints: [] },
  });
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
});
