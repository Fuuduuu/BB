// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import type { BoardDoc, Vec2 } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { afterEach, expect, test, vi } from 'vitest';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';
import { measurementDoc, pinRef } from '../__tests__/workspace';
import { useMeasureStore } from './measure-store';

const unitView = { zoom: 1, pan: { x: 0, y: 0 } };
const viewportRect = {
  x: 0,
  y: 0,
  left: 0,
  top: 0,
  right: 1200,
  bottom: 800,
  width: 1200,
  height: 800,
};

function schematicMeasureDoc() {
  const doc = measurementDoc();
  doc.components[0]!.schematic = { symbol: 'box', at: { x: 100, y: 80 }, rot: 0, mirror: false };
  return doc;
}

async function mountSchematicMeasure(
  doc: BoardDoc,
  {
    view = 'Skeem',
    contextShown = true,
  }: { view?: 'Skeem' | 'Plaat'; contextShown?: boolean } = {},
) {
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
      view: {
        ...DEFAULT_VIEW_STATE,
        contextOpen: contextShown,
        schematicView: unitView,
        boardView: unitView,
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
  const ids = idGenerator();
  const { container } = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={(onHome) => uiFeatures(ids, onHome)} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));

  function activeTransform() {
    const state = useViewStore.getState();
    return state.activeView === 'schematic' ? (state.schematicView ?? unitView) : state.boardView;
  }

  const prepared = new WeakSet<SVGSVGElement>();
  function getSvg() {
    const svg = container.querySelector<SVGSVGElement>('svg[tabindex]')!;
    if (prepared.has(svg)) return svg;
    Object.defineProperties(svg, {
      setPointerCapture: { value: () => {} },
      hasPointerCapture: { value: () => false },
    });
    Object.defineProperty(svg.parentElement!, 'getBoundingClientRect', {
      value: () => viewportRect,
    });
    Object.defineProperty(svg.querySelector('[data-scene]')!, 'getScreenCTM', {
      value: () => {
        const { zoom, pan } = activeTransform();
        return {
          a: zoom,
          b: 0,
          c: 0,
          d: zoom,
          e: pan.x,
          f: pan.y,
          inverse: () => ({
            a: 1 / zoom,
            b: 0,
            c: 0,
            d: 1 / zoom,
            e: -pan.x / zoom,
            f: -pan.y / zoom,
          }),
        };
      },
    });
    prepared.add(svg);
    return svg;
  }

  function openView(name: 'Skeem' | 'Plaat') {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}$`) }));
    return getSvg();
  }

  function pinAt(pinId: string): Vec2 {
    const { doc: current } = engine.snapshot();
    const contact = pinRef(pinId);
    if (useViewStore.getState().activeView === 'schematic') {
      return schematicEndpoints(current).get(endKey({ pin: contact }))!;
    }
    return boardPads(current.components[0]!.board!, [pinId], current.scale.pxPerMm)[0]!.at;
  }

  function clickAt({ x, y }: Vec2, { shift: shiftKey = false }: { shift?: boolean } = {}) {
    const { zoom, pan } = activeTransform();
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, {
        bubbles: true,
        button: 0,
        clientX: x * zoom + pan.x,
        clientY: y * zoom + pan.y,
        shiftKey,
      });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      fireEvent(getSvg(), event);
    }
  }
  const clickPin = (pinId: string, options?: { shift?: boolean }) => clickAt(pinAt(pinId), options);
  const key = (pressed: string, options?: { ctrlKey?: boolean }) =>
    fireEvent.keyDown(getSvg(), { key: pressed, ...options });

  openView(view);
  return { container, engine, engineHost, getSvg, openView, clickAt, clickPin, key, pinAt };
}

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});

test('quick_connect_works_on_schematic', async () => {
  const { engine, engineHost, clickPin, key, getSvg } =
    await mountSchematicMeasure(schematicMeasureDoc());

  clickPin('1');
  clickPin('2', { shift: true });
  expect(useSessionStore.getState().selection.items).toEqual(
    ['1', '2'].map((id) => ({ kind: 'pin', id, componentId: 'cmp_u1' })),
  );
  key('c');

  expect(engine.snapshot().doc.connections).toEqual([
    {
      id: expect.stringMatching(/^con_/),
      a: { pin: { c: 'cmp_u1', p: '1' } },
      b: { pin: { c: 'cmp_u1', p: '2' } },
      basis: 'assumed',
    },
  ]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['connections.add']);
  expect(
    getSvg().querySelectorAll('[data-layer="connections.schematic"] [data-drawing="air"]'),
  ).toHaveLength(1);
  key('z', { ctrlKey: true });
  expect(engine.snapshot().doc.connections).toEqual([]);
});

test('schematic_pin_marks_and_measured_check', async () => {
  const doc = schematicMeasureDoc();
  const end = (p: string) => ({ pin: { c: 'cmp_u1', p } });
  doc.connections.push(
    { id: 'con_wire', a: end('1'), b: end('2'), basis: 'assumed', schematic: { waypoints: [] } },
    { id: 'con_air', a: end('3'), b: end('4'), basis: 'assumed' },
  );
  const takenAt = '2026-11-29T10:00:00.000Z';
  doc.measurements.push(
    {
      id: 'msr_voltage',
      mode: 'voltage',
      at: pinRef('1'),
      atLabel: 'U1.1',
      value: 3.26,
      source: 'manual',
      power: 'on',
      takenAt,
    },
    ...(['1', '3'] as const).map((p) => {
      const ref = p === '1' ? '2' : '4';
      return {
        id: `msr_continuity_${p}`,
        mode: 'continuity' as const,
        at: pinRef(p),
        ref: pinRef(ref),
        atLabel: `U1.${p}`,
        refLabel: `U1.${ref}`,
        beep: true,
        source: 'manual' as const,
        power: 'unknown' as const,
        takenAt,
      };
    }),
  );
  const { engine, getSvg, pinAt } = await mountSchematicMeasure(doc);
  expect(engine.snapshot().derived.connectionLevels).toMatchObject({
    con_wire: { level: 'measured' },
    con_air: { level: 'measured' },
  });
  act(() => useMeasureStore.getState().setBlackProbe(pinRef('4')));

  const svg = getSvg();
  const layer = svg.querySelector('[data-layer="measurements.schematicMarks"]');
  const measured = layer?.querySelector(`circle[data-measured-pin="${pinRef('1').uid}"]`);
  const anchor = layer?.querySelector(`circle[data-black-probe="${pinRef('4').uid}"]`);
  expect.soft(measured?.getAttribute('stroke')).toBe('var(--ink-2)');
  expect.soft(measured?.getAttribute('stroke-width')).toBe('1.5');
  expect.soft(Number(measured?.getAttribute('cx'))).toBeCloseTo(pinAt('1').x);
  expect.soft(Number(measured?.getAttribute('cy'))).toBeCloseTo(pinAt('1').y);
  expect.soft(anchor?.getAttribute('stroke')).toBe('var(--bottom)');
  expect.soft(Number(anchor?.getAttribute('cx'))).toBeCloseTo(pinAt('4').x);
  expect.soft(Number(anchor?.getAttribute('cy'))).toBeCloseTo(pinAt('4').y);
  expect.soft(layer?.querySelector('text')?.textContent).toBe('Must sond');
  for (const [id, a, b] of [
    ['con_wire', '1', '2'],
    ['con_air', '3', '4'],
  ] as const) {
    const check = svg.querySelector(`[data-measured-connection="${id}"] text`);
    expect.soft(check?.textContent).toBe('✓');
    expect.soft(Number(check?.getAttribute('x'))).toBeCloseTo((pinAt(a).x + pinAt(b).x) / 2);
    expect.soft(Number(check?.getAttribute('y'))).toBeCloseTo((pinAt(a).y + pinAt(b).y) / 2);
  }
});

test('probe_and_beep_work_on_schematic', async () => {
  const doc = schematicMeasureDoc();
  delete doc.components[0]!.board;
  const { engine, engineHost, clickAt, clickPin, key, pinAt, getSvg } =
    await mountSchematicMeasure(doc);

  clickPin('3');
  fireEvent.click(screen.getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('4');
  expect(useMeasureStore.getState().blackProbe).toEqual(pinRef('4'));

  const anchor = pinAt('4');
  const target = pinAt('3');
  key('b');
  clickPin('4');
  // Pick near the terminal so a HUD following the pointer would fail the placement check.
  clickAt({ x: target.x + 0.75, y: target.y });
  const connect = screen.getByRole('button', { name: /^Piiksub ja ühenda/u });
  const hud = connect.closest<HTMLElement>('[data-canvas-hud]')!;
  const anchorMark = screen.getByText('Must sond · U1.4');
  const ring = anchorMark.closest('g')?.querySelector('circle[stroke="var(--bottom)"]');
  function checkPlacement(zoom: number) {
    expect(Number.parseFloat(hud.style.left)).toBeCloseTo(target.x * zoom + 8);
    expect(Number.parseFloat(hud.style.top)).toBeCloseTo(target.y * zoom + 8);
    expect(Number(ring?.getAttribute('cx'))).toBeCloseTo(anchor.x);
    expect(Number(ring?.getAttribute('cy'))).toBeCloseTo(anchor.y);
    expect(Number(anchorMark.getAttribute('font-size')) * zoom).toBeCloseTo(12);
  }
  await waitFor(() => checkPlacement(1));
  act(() => useViewStore.getState().setSchematicView({ ...unitView, zoom: 2 }));
  await waitFor(() => checkPlacement(2));

  fireEvent.click(connect);
  expect(engine.snapshot().doc.measurements).toEqual([
    expect.objectContaining({
      mode: 'continuity',
      at: pinRef('3'),
      ref: pinRef('4'),
      beep: true,
      source: 'beep_mode',
    }),
  ]);
  expect(engine.snapshot().doc.connections).toEqual([
    expect.objectContaining({
      a: { pin: { c: 'cmp_u1', p: '4' } },
      b: { pin: { c: 'cmp_u1', p: '3' } },
    }),
  ]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['beep.record']);
  expect(
    getSvg().querySelector('[data-layer="connections.schematic"] [data-drawing="air"]'),
  ).not.toBeNull();
});

test('measurement_draft_survives_view_switch', async () => {
  const { engine, getSvg, openView, clickPin, key, pinAt } = await mountSchematicMeasure(
    schematicMeasureDoc(),
    { view: 'Plaat' },
  );
  const value = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Pinge' });
  const panel = () => screen.queryByRole('complementary', { name: 'Omadused' });
  const expectProbes = (pinId: string) => {
    expect(useSessionStore.getState().selection.items).toEqual([
      { kind: 'pin', id: pinId, componentId: 'cmp_u1' },
    ]);
    expect(
      within(screen.getByRole('group', { name: 'Punane sond' })).getByText(`U1.${pinId}`),
    ).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Must sond' })).getByText('U1.4')).toBeTruthy();
  };
  const hidePanel = () =>
    fireEvent.click(within(panel()!).getByRole('button', { name: 'Peida omadused' }));

  clickPin('1');
  fireEvent.click(screen.getByRole('button', { name: 'Vali musta sondi jalg' }));
  clickPin('4');
  fireEvent.change(value(), { target: { value: '3,26' } });
  expectProbes('1');

  openView('Skeem');
  expectProbes('1');
  expect(value().value).toBe('3,26');
  openView('Plaat');
  expectProbes('1');
  expect(value().value).toBe('3,26');

  hidePanel();
  openView('Skeem');
  clickPin('2');
  expect(panel()).toBeNull();
  expect(engine.snapshot().doc.measurements).toEqual([]);
  key('m');
  expectProbes('2');
  expect(document.activeElement).toBe(value());
  expect(value().value).toBe('');
  fireEvent.keyDown(value(), { key: 'Enter' });
  expect(engine.snapshot().doc.measurements).toEqual([]);

  hidePanel();
  const origin = pinAt('1');
  fireEvent.contextMenu(getSvg(), { button: 2, clientX: origin.x, clientY: origin.y });
  expect(panel()).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: /Mõõda/ }));
  expectProbes('1');
  expect(document.activeElement).toBe(value());
  expect(value().value).toBe('3,26');
  expect(engine.snapshot().doc.measurements).toEqual([]);
});
