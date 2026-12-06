import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useEngine, useSaveStatus, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { useShallow } from 'zustand/react/shallow';
import { TopBar } from './TopBar';
import { ShortcutHelp } from '../canvas/ShortcutHelp';
import { WorkspacePanel } from './WorkspacePanel';
import { ViewControls } from './ViewControls';
import { ErrorBar } from './ErrorBar';
import type { SaveRecoveryActions } from './ErrorBar';
import { PanelErrorBoundary, RootErrorBoundary } from './ErrorBoundary';
import type { RootRecoveryActions } from './ErrorBoundary';
import { ResizeHandle } from './ResizeHandle';
import { UiRegistry } from './UiRegistry';
import { bindHistoryKeys, bindPanelKeys } from './keymap';
import { useSessionStore } from './session-store';
import type { Selection } from './session-store';
import { useViewStore } from './view-store';
import { useTheme } from './use-theme';
import { et } from './i18n/et';

const emptyRegistry = new UiRegistry();
const noSelection: Selection = { items: [] };
function useSelection(snapshot: Snapshot, registry: UiRegistry) {
  const { sessionId } = snapshot;
  const selected = useSessionStore((s) => (s.sessionId === sessionId ? s.selection : noSelection));
  const valid = useMemo(
    () => registry.validSelection(snapshot, selected),
    [registry, snapshot, selected],
  );
  useEffect(() => {
    if (valid === selected) return;
    const current = useSessionStore.getState();
    if (current.sessionId === sessionId && current.selection === selected) {
      current.setSelection(valid);
    }
  }, [selected, sessionId, valid]);
  return valid;
}
export interface AppShellProps extends SaveRecoveryActions, RootRecoveryActions {
  registry?: UiRegistry;
  canvas?: ReactNode;
  manageTheme?: boolean;
}
export function AppShell(props: AppShellProps) {
  return (
    <RootErrorBoundary {...props}>
      <Workspace {...props} />
    </RootErrorBoundary>
  );
}
function ExtraSlots({ registry, slot }: { registry: UiRegistry; slot: 'topBar' | 'bottomBar' }) {
  return registry[slot]().map((entry) => <div key={entry.id}>{entry.render()}</div>);
}
function Workspace({ registry = emptyRegistry, canvas, ...props }: AppShellProps) {
  const engine = useEngine();
  const snapshot = useSnapshot((s) => s);
  const {
    sessionId,
    history,
    doc: { name },
  } = snapshot;
  const status = useSaveStatus();
  const view = useViewStore(
    useShallow(({ activeView, navigatorWidth, navigatorOpen, setNavigatorWidth }) => ({
      activeView,
      navigatorWidth,
      navigatorOpen,
      setNavigatorWidth,
    })),
  );
  useTheme(props.manageTheme !== false);
  const selection = useSelection(snapshot, registry);
  const activeSession = useRef<string>();
  useLayoutEffect(() => {
    if (activeSession.current === sessionId) return;
    const view = useViewStore.getState();
    if (activeSession.current !== undefined && view.panelTab === 'selected') {
      view.setPanelTab('board');
    }
    activeSession.current = sessionId;
    useSessionStore.getState().reset(sessionId);
    registry.resetSession();
  }, [registry, sessionId]);
  useEffect(
    () =>
      bindHistoryKeys(window, {
        undo: () => {
          if (history.canUndo) engine.undo();
        },
        redo: () => {
          if (history.canRedo) engine.redo();
        },
      }),
    [engine, history.canUndo, history.canRedo],
  );
  useEffect(() => {
    return bindPanelKeys(window, {
      navigator: () => {
        const view = useViewStore.getState();
        view.setNavigatorOpen(!view.navigatorOpen);
      },
      context: () => useViewStore.getState().openSelected(),
    });
  }, []);
  const style = {
    '--navigator-width': `${view.navigatorOpen ? view.navigatorWidth : 0}px`,
  } as CSSProperties;
  return (
    <div className="pcbk-app" style={style}>
      <ShortcutHelp key={sessionId} registry={registry} activeView={view.activeView} />
      <TopBar
        name={name}
        status={status}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        onUndo={() => engine.undo()}
        onRedo={() => engine.redo()}
      >
        <PanelErrorBoundary>
          <ExtraSlots registry={registry} slot="topBar" />
        </PanelErrorBoundary>
      </TopBar>
      {status.state === 'error' && <ErrorBar reason={status.reason} {...props} />}
      <div className="pcbk-workspace" id="workspace" data-navigator-open={view.navigatorOpen}>
        <WorkspacePanel key={sessionId} registry={registry} selection={selection} />
        {view.navigatorOpen && (
          <ResizeHandle
            label={et.shell.resizeNavigator}
            width={view.navigatorWidth}
            min={240}
            max={420}
            side="left"
            controls="pcbk-navigator"
            onResize={view.setNavigatorWidth}
          />
        )}
        <main className="pcbk-canvas" tabIndex={-1} aria-label={et.shell.canvas}>
          <PanelErrorBoundary key={sessionId}>
            {canvas ?? (
              <div className="pcbk-canvas-empty">
                <span className="pcbk-board-symbol" aria-hidden="true">
                  <svg
                    width="36"
                    height="36"
                    viewBox="0 0 36 36"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <rect x="8" y="8" width="20" height="20" rx="3" />
                    <path d="M13 3v5m10-5v5M13 28v5m10-5v5M3 13h5m-5 10h5m20-10h5m-5 10h5M13 18h5v5h5" />
                    <circle cx="13" cy="18" r="2" />
                    <circle cx="23" cy="23" r="2" />
                  </svg>
                </span>
                <h2>{et.shell.canvasEmpty}</h2>
                <p>{et.shell.canvasHint}</p>
              </div>
            )}
          </PanelErrorBoundary>
        </main>
      </div>
      <footer className="pcbk-bottom-bar" aria-label={et.shell.bottomBar}>
        <PanelErrorBoundary>
          <div className="pcbk-bottom-modules">
            <ExtraSlots registry={registry} slot="bottomBar" />
          </div>
        </PanelErrorBoundary>
        <PanelErrorBoundary>
          <ViewControls />
        </PanelErrorBoundary>
      </footer>
    </div>
  );
}
