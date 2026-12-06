// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import { FakeEngine, FakeProjects, snapshot } from '../../../client/src/__tests__/fakes';
import { Workbench } from './Workbench';
import { useViewStore } from '../shell/view-store';
import { useSessionStore } from '../shell/session-store';

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  vi.unstubAllGlobals();
});

test('board_and_schematic_fit_use_full_width_beside_single_panel', async () => {
  const engine = new FakeEngine(snapshot());
  const projects: ProjectService = new FakeProjects();
  vi.spyOn(projects, 'open').mockResolvedValue(
    ok({
      projectId: 'test',
      fileId: 'file',
      sessionId: 'session-a',
      name: 'Board',
      path: 'test',
      readOnly: false,
      view: { ...DEFAULT_VIEW_STATE, contextWidth: 340, contextOpen: true },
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
  const app = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={() => []} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));
  act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'net', id: 'net_fit' }] }));
  for (const space of ['board', 'schematic'] as const) {
    act(() => useViewStore.getState().setActiveView(space));
    const svg = app.container.querySelector('svg[tabindex]')!;
    const viewport = svg.parentElement!;
    const width = () => {
      const { navigatorOpen, navigatorWidth } = useViewStore.getState();
      return 1100 - (navigatorOpen ? navigatorWidth + 4 : 0);
    };
    Object.defineProperties(viewport, {
      getBoundingClientRect: {
        value: () => ({
          left: 1100 - width(),
          right: 1100,
          top: 60,
          bottom: 660,
          width: width(),
          height: 600,
        }),
      },
      clientWidth: { get: () => width() / 2 },
      clientHeight: { value: 300 },
    });
    function expectFit() {
      fireEvent(window, new Event('resize'));
      fireEvent.click(screen.getByRole('button', { name: 'Sobita' }));
      const state = useViewStore.getState();
      const view = space === 'board' ? state.boardView : state.schematicView!;
      const surface =
        space === 'board' ? { width: 2000, height: 1400 } : { width: 420, height: 297 };
      const zoom =
        0.9 *
        Math.min(viewport.clientWidth / surface.width, viewport.clientHeight / surface.height);
      expect(view.zoom).toBeCloseTo(zoom, 8);
      expect(view.pan.x + (surface.width * zoom) / 2).toBeCloseTo(viewport.clientWidth / 2, 8);
      expect(view.pan.y + (surface.height * zoom) / 2).toBeCloseTo(viewport.clientHeight / 2, 8);
    }
    act(() => {
      useViewStore.getState().setNavigatorOpen(true);
      useViewStore.getState().setNavigatorWidth(300);
    });
    expectFit();
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'End' });
    expect(useViewStore.getState().navigatorWidth).toBe(420);
    expectFit();
    fireEvent.keyDown(svg, { key: 'n' });
    expect(useViewStore.getState().navigatorOpen).toBe(false);
    expectFit();
  }
  expect(engine.snapshot().rev).toBe(0);
});
