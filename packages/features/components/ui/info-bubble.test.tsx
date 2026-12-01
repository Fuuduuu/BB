// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';

const componentId = 'cmp_u1';
const boardAt = { x: 160, y: 100 };
const schematicAt = { x: 70, y: 70 };
const schematicZoom = 4;
const view = { zoom: 1, pan: { x: 0, y: 0 } };

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function mountBubble(withNeighbour = false) {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const doc = newBoardDoc('Infomulli sünteetiline plaat');
  doc.scale.pxPerMm = 10;
  doc.components.push({
    id: componentId,
    ref: 'U1',
    kind: 'ic',
    marking: 'LM324A',
    value: 'Võimendi',
    identified: true,
    dnp: false,
    note: '',
    pins: Array.from({ length: 20 }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_u1_${index + 1}`,
      nc: index === 1,
      ...(index === 0 && { name: 'VIN' }),
    })),
    board: {
      footprint: 'soic',
      params: { pins: 20, body: 7.5 },
      center: boardAt,
      rotationDeg: 0,
      side: 'top',
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: { symbol: 'box', at: schematicAt, rot: 180, mirror: false },
  });
  if (withNeighbour) {
    const u1 = doc.components[0]!;
    doc.components.push({
      ...u1,
      id: 'cmp_u2',
      ref: 'U2',
      pins: u1.pins.map((pin) => ({ ...pin, uid: `pin_u2_${pin.id}` })),
      board: { ...u1.board!, center: { x: 420, y: 100 } },
      schematic: { ...u1.schematic!, at: { x: 150, y: 70 } },
    });
  }
  doc.measurements.push({
    id: 'msr_u1_1',
    at: { c: componentId, p: '1', uid: 'pin_u1_1' },
    atLabel: 'U1.1',
    mode: 'voltage',
    value: 4.98,
    power: 'on',
    takenAt: '2026-11-10T10:00:00Z',
    source: 'manual',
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
        boardView: view,
        schematicView: { ...view, zoom: schematicZoom },
      },
    }),
  );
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
  const modules = (onHome: () => void) => uiFeatures(idGenerator(), onHome);
  const { container } = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={modules} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));
  const canvas = (zoom = 1) => {
    const svg = container.querySelector<SVGSVGElement>('svg[tabindex]')!;
    let capturedPointer: number | undefined;
    Object.defineProperties(svg, {
      setPointerCapture: {
        configurable: true,
        value: (id: number) => {
          capturedPointer = id;
        },
      },
      hasPointerCapture: { configurable: true, value: (id: number) => capturedPointer === id },
      releasePointerCapture: {
        configurable: true,
        value: () => {
          capturedPointer = undefined;
        },
      },
    });
    const viewport = svg.parentElement!;
    Object.defineProperty(viewport, 'getBoundingClientRect', {
      configurable: true,
      value: () => new DOMRect(0, 0, 1000, 600),
    });
    const matrix = { a: zoom, b: 0, c: 0, d: zoom, e: 0, f: 0 };
    const scene = svg.querySelector('[data-scene]')!;
    Object.defineProperty(scene, 'getScreenCTM', {
      configurable: true,
      value: () => ({ ...matrix, inverse: () => ({ ...matrix, a: 1 / zoom, d: 1 / zoom }) }),
    });
    return svg;
  };
  const bubble = () => container.querySelector<HTMLElement>('[data-component-info-bubble]');
  return { bubble, canvas };
}

function move(
  svg: SVGSVGElement,
  type: 'pointermove' | 'pointerdown' | 'pointerup',
  x: number,
  y: number,
) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  fireEvent(svg, event);
}

function expectBubbleContent(panel: HTMLElement | null) {
  expect(panel, 'Kursori all oleva U1 infomull').not.toBeNull();
  const info = within(panel!);
  for (const text of ['U1', 'Võimendi', 'Märgistus', 'LM324A', 'Korpus', 'SOIC']) {
    expect(info.getByText(text, { exact: true })).toBeTruthy();
  }
  const pins = within(info.getByRole('table'));
  for (const title of ['Jalg', 'Nimi', 'Näit']) {
    expect(pins.getByRole('columnheader', { name: title })).toBeTruthy();
  }
  expect(pins.getByRole('row', { name: '1 VIN 4,98 V' })).toBeTruthy();
  expect(pins.getByRole('row', { name: '2 NC' })).toBeTruthy();
  expect(pins.getByText('+ veel 8 jalga')).toBeTruthy();
  // Twelve pin rows plus the column header and the overflow row.
  expect(pins.getAllByRole('row')).toHaveLength(14);
}

test('info_bubble_shows_hovered_component_in_both_views', async () => {
  const { bubble, canvas } = await mountBubble();
  const board = canvas();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  move(board, 'pointermove', boardAt.x, boardAt.y);
  act(() => vi.advanceTimersByTime(500));
  expectBubbleContent(bubble());

  fireEvent.click(screen.getByRole('button', { name: /^Skeem$/ }));
  const schematic = canvas(schematicZoom);
  move(schematic, 'pointermove', schematicAt.x * schematicZoom, schematicAt.y * schematicZoom);
  act(() => vi.advanceTimersByTime(500));
  expectBubbleContent(bubble());
  const symbol = schematic.querySelector('[data-symbol][data-component="cmp_u1"]')!;
  const polygon = symbol.querySelector('polygon')!;
  const bodyRight = Math.max(
    ...polygon
      .getAttribute('points')!
      .split(' ')
      .map((point) => Number(point.split(',')[0])),
  );
  const pinsRight = Math.max(
    ...Array.from(symbol.querySelectorAll('line[data-pin]'), (line) =>
      Number(line.getAttribute('x1')),
    ),
  );
  const ncPath = symbol.querySelector('[data-nc-cross="2"]')!.getAttribute('d')!;
  const ncRight = Math.max(...Array.from(ncPath.matchAll(/[ML]([^,]+),/g), ([, x]) => Number(x)));
  // Check against the drawn cross instead of deriving the expected box with popup geometry.
  expect(ncRight).toBeGreaterThan(pinsRight);
  expect(pinsRight).toBeGreaterThan(bodyRight);
  const anchor = bubble()!.closest<HTMLElement>('[data-canvas-hud]')!;
  await act(
    async () => await new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  );
  const bubbleLeft = Number.parseFloat(anchor.style.left);
  expect(bubbleLeft, 'Infomull ei kata NC-risti').toBeGreaterThanOrEqual(ncRight * schematicZoom);
  expect(bubbleLeft).toBeCloseTo(Math.max(bodyRight, pinsRight, ncRight) * schematicZoom + 8);

  act(() =>
    useSessionStore.getState().setSelection({ items: [{ kind: 'pin', id: '1', componentId }] }),
  );
  const row = within(bubble()!).getByRole<HTMLTableRowElement>('row', { name: '1 VIN 4,98 V' });
  expect(row.style.backgroundColor).toBe('var(--sel-fill)');
  act(() =>
    useSessionStore.getState().setSelection({ items: [{ kind: 'pin', id: '20', componentId }] }),
  );
  const selectedLast = within(bubble()!).getByRole<HTMLTableRowElement>('row', { name: '20' });
  expect(selectedLast.style.backgroundColor).toBe('var(--sel-fill)');
  expectBubbleContent(bubble());
  act(() => useSessionStore.getState().setSelection({ items: [] }));
  expectBubbleContent(bubble());
});

test('info_bubble_opens_on_hover_after_delay', async () => {
  const { bubble, canvas } = await mountBubble();
  const svg = canvas();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  move(svg, 'pointermove', boardAt.x, boardAt.y);
  act(() => vi.advanceTimersByTime(499));
  expect(bubble()).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expectBubbleContent(bubble());
  expect(getComputedStyle(bubble()!).pointerEvents).toBe('none');

  move(svg, 'pointerdown', 700, 400);
  expect(bubble()).toBeNull();
  move(svg, 'pointerup', 700, 400);
  move(svg, 'pointermove', boardAt.x, boardAt.y);
  act(() => vi.advanceTimersByTime(500));
  expect(bubble()).not.toBeNull();
  act(() =>
    useSessionStore.getState().setPreview({ owner: 'select', data: { items: [], dx: 2, dy: 0 } }),
  );
  expect(bubble()).toBeNull();
});

test('selection_alone_does_not_open_info_bubble', async () => {
  const { bubble, canvas } = await mountBubble(true);
  const board = canvas();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  act(() =>
    useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: componentId }] }),
  );
  act(() => vi.advanceTimersByTime(1000));
  expect(bubble()).toBeNull();

  move(board, 'pointermove', boardAt.x, boardAt.y);
  act(() => vi.advanceTimersByTime(499));
  expect(bubble()).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expectBubbleContent(bubble());
  move(board, 'pointermove', 700, 400);
  expect(bubble()).toBeNull();

  act(() =>
    useSessionStore.getState().setSelection({
      items: [{ kind: 'pin', id: '1', componentId: 'cmp_u2' }],
    }),
  );
  move(board, 'pointermove', boardAt.x, boardAt.y);
  act(() => vi.advanceTimersByTime(500));
  expectBubbleContent(bubble());
  const row = within(bubble()!).getByRole<HTMLTableRowElement>('row', { name: '1 VIN 4,98 V' });
  expect(row.style.backgroundColor).toBe('');
});
