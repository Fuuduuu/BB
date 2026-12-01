import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import type { BoardDoc, Vec2 } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { afterEach, vi } from 'vitest';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';
import { measurementDoc, pinRef } from './workspace';

export const unitView = { zoom: 1, pan: { x: 0, y: 0 } };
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

export function schematicMeasureDoc() {
  const doc = measurementDoc();
  doc.components[0]!.schematic = { symbol: 'box', at: { x: 100, y: 80 }, rot: 0, mirror: false };
  return doc;
}

export async function mountSchematicMeasure(
  doc: BoardDoc,
  {
    view = 'Skeem',
    contextShown = true,
  }: { view?: 'Skeem' | 'Plaat'; contextShown?: boolean } = {},
) {
  const { engine, host: engineHost } = setupWithAllFeatures(doc);
  const projects: ProjectService = new FakeProjects();
  const openedProject = (path: string, name: string) =>
    ok({
      projectId: path,
      fileId: 'file',
      sessionId: engine.snapshot().sessionId,
      name,
      path,
      readOnly: false,
      view: {
        ...DEFAULT_VIEW_STATE,
        contextOpen: contextShown,
        schematicView: unitView,
        boardView: unitView,
      },
    });
  const open = vi.spyOn(projects, 'open').mockResolvedValue(openedProject('test', doc.name));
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

  function pointer(type: string, { x, y }: Vec2, shiftKey = false) {
    const { zoom, pan } = activeTransform();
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
  function clickAt(at: Vec2, { shift = false }: { shift?: boolean } = {}) {
    pointer('pointerdown', at, shift);
    pointer('pointerup', at, shift);
  }
  const clickPin = (pinId: string, options?: { shift?: boolean }) => clickAt(pinAt(pinId), options);
  const key = (pressed: string, options?: { ctrlKey?: boolean }) =>
    fireEvent.keyDown(getSvg(), { key: pressed, ...options });

  async function openProject(next: BoardDoc) {
    const path = 'other-project';
    open.mockImplementationOnce(async () => {
      engineHost.load(path, next, false);
      return openedProject(path, next.name);
    });
    await act(async () => host.onOpenPath.mock.lastCall![0](path));
  }

  openView(view);
  return {
    container,
    engine,
    engineHost,
    getSvg,
    openView,
    clickAt,
    clickPin,
    key,
    pinAt,
    pointer,
    openProject,
  };
}

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});
