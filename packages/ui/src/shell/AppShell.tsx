import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useEngine, useSaveStatus, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { useShallow } from 'zustand/react/shallow';
import { TopBar } from './TopBar';
import { ShortcutHelp } from '../canvas/ShortcutHelp';
import { Button } from '../kit/Button';
import { ViewControls } from './ViewControls';
import { ErrorBar } from './ErrorBar';
import type { SaveRecoveryActions } from './ErrorBar';
import { PanelErrorBoundary, RootErrorBoundary } from './ErrorBoundary';
import type { RootRecoveryActions } from './ErrorBoundary';
import { ResizeHandle } from './ResizeHandle';
import { UiRegistry, type PinnedSpec } from './UiRegistry';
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
function Navigator({ registry }: { registry: UiRegistry }) {
  const tabs = registry.navigatorTabs();
  const snapshot = useSnapshot((current) => current);
  const tabId = useViewStore((s) => s.navigatorTab);
  const setTab = useViewStore((s) => s.setNavigatorTab);
  const active = tabs.find((tab) => tab.id === tabId) ?? tabs[0];
  if (!active)
    return (
      <>
        <div className="pcbk-pane-heading">{et.shell.navigator}</div>
        <p className="pcbk-empty-pane">{et.shell.navigatorEmpty}</p>
      </>
    );
  const summary = active.summary?.(snapshot);
  return (
    <>
      <div className="pcbk-tabs" role="tablist" aria-label={et.shell.navigator}>
        {tabs.map((tab, index) => {
          return (
            <button
              type="button"
              role="tab"
              id={`pcbk-tab-${tab.id}`}
              key={tab.id}
              tabIndex={active.id === tab.id ? 0 : -1}
              aria-selected={active.id === tab.id}
              aria-controls={`pcbk-tab-panel-${tab.id}`}
              onClick={() => setTab(tab.id)}
              onKeyDown={(event) => {
                let next: number;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault();
                const target = tabs[next]!;
                setTab(target.id);
                document.getElementById(`pcbk-tab-${target.id}`)?.focus();
              }}
            >
              {tab.title}
            </button>
          );
        })}
      </div>
      {summary && <div className="pcbk-pane-summary">{summary}</div>}
      <div
        className="pcbk-pane-content"
        role="tabpanel"
        id={`pcbk-tab-panel-${active.id}`}
        aria-labelledby={`pcbk-tab-${active.id}`}
      >
        {active.render()}
      </div>
    </>
  );
}
function Context({
  registry,
  selection,
  pinned,
}: {
  registry: UiRegistry;
  selection: Selection;
  pinned: PinnedSpec[];
}) {
  const count = selection.items.length;
  const multiple = count > 1;
  const singleLabel = useSnapshot((snapshot) => registry.selectionLabel(snapshot, selection));
  const label = multiple ? et.shell.selectedCount(count) : singleLabel;
  const heading = label === null ? et.shell.context : `${et.shell.context} · ${label}`;
  return (
    <>
      <div className="pcbk-pane-heading">
        <span className="pcbk-context-heading-label" title={label === null ? undefined : heading}>
          {heading}
        </span>
        <Button
          variant="ghost"
          className="pcbk-context-close"
          aria-label={et.shell.hideContext}
          title={`${et.shell.hideContext} · O`}
          onClick={() => {
            useViewStore.getState().setContextOpen(false);
            document.getElementById('pcbk-context-toggle')?.focus();
          }}
        >
          <span aria-hidden="true">×</span>
        </Button>
      </div>
      <div className="pcbk-pane-content">
        {multiple ? (
          <p>{et.shell.multipleSelected}</p>
        ) : (
          <>
            {pinned.map((section) => (
              <section key={section.id}>{section.render()}</section>
            ))}
            {registry.contextSections(selection).map((section) => (
              <section key={section.id}>{section.render({ selection })}</section>
            ))}
          </>
        )}
      </div>
    </>
  );
}
interface ContextPaneProps {
  registry: UiRegistry;
  selection: Selection;
  pinned: PinnedSpec[];
  sessionId: string;
  open: boolean;
  width: number;
  onResize(width: number): void;
  onAvailabilityChange(available: boolean): void;
}
function ContextPane({
  registry,
  selection,
  pinned,
  sessionId,
  open,
  width,
  onResize,
  onAvailabilityChange,
}: ContextPaneProps) {
  const available = selection.items.length > 0 || pinned.length > 0;
  const shown = open && available;
  useLayoutEffect(() => {
    onAvailabilityChange(available);
    useViewStore.getState().setContextShown(shown);
    return () => useViewStore.getState().setContextShown(false);
  }, [available, onAvailabilityChange, sessionId, shown]);
  if (!shown) return null;
  return (
    <>
      <ResizeHandle
        label={et.shell.resizeContext}
        width={width}
        min={280}
        max={460}
        side="right"
        controls="pcbk-context"
        onResize={onResize}
      />
      <aside className="pcbk-context" id="pcbk-context" aria-label={et.shell.context}>
        <PanelErrorBoundary key={sessionId}>
          <Context registry={registry} selection={selection} pinned={pinned} />
        </PanelErrorBoundary>
      </aside>
    </>
  );
}
function createPinnedContextPane(registry: UiRegistry) {
  // Keep each registered hook mounted with a stable component type while the pane is closed.
  return registry.contextPinned().reduceRight((Next, section) => {
    return function PinnedContextPane({ pinned, ...props }: ContextPaneProps) {
      const visible = section.useVisible();
      return <Next {...props} pinned={visible ? [...pinned, section] : pinned} />;
    };
  }, ContextPane);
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
    useShallow(
      ({
        activeView,
        navigatorWidth,
        navigatorOpen,
        contextWidth,
        contextOpen,
        setNavigatorWidth,
        setContextWidth,
      }) => ({
        activeView,
        navigatorWidth,
        navigatorOpen,
        contextWidth,
        contextOpen,
        setNavigatorWidth,
        setContextWidth,
      }),
    ),
  );
  useTheme(props.manageTheme !== false);
  const selection = useSelection(snapshot, registry);
  const [contextAvailable, setContextAvailable] = useState(false);
  const PinnedContextPane = useMemo(() => createPinnedContextPane(registry), [registry]);
  const activeSession = useRef<string>();
  useLayoutEffect(() => {
    if (activeSession.current === sessionId) return;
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
      context: () => {
        if (!contextAvailable) return;
        const view = useViewStore.getState();
        view.setContextOpen(!view.contextShown);
      },
    });
  }, [contextAvailable]);
  const style = {
    '--navigator-width': `${view.navigatorOpen ? view.navigatorWidth : 0}px`,
    '--context-width': `${view.contextWidth}px`,
  } as CSSProperties;
  return (
    <div className="pcbk-app" style={style}>
      <ShortcutHelp key={sessionId} registry={registry} activeView={view.activeView} />
      <TopBar
        name={name}
        status={status}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        contextAvailable={contextAvailable}
        onUndo={() => engine.undo()}
        onRedo={() => engine.redo()}
      >
        <PanelErrorBoundary>
          <ExtraSlots registry={registry} slot="topBar" />
        </PanelErrorBoundary>
      </TopBar>
      {status.state === 'error' && <ErrorBar reason={status.reason} {...props} />}
      <div className="pcbk-workspace" id="workspace" data-navigator-open={view.navigatorOpen}>
        {view.navigatorOpen && (
          <>
            <aside className="pcbk-navigator" id="pcbk-navigator" aria-label={et.shell.navigator}>
              <PanelErrorBoundary key={sessionId}>
                <Navigator registry={registry} />
              </PanelErrorBoundary>
            </aside>
            <ResizeHandle
              label={et.shell.resizeNavigator}
              width={view.navigatorWidth}
              min={240}
              max={420}
              side="left"
              controls="pcbk-navigator"
              onResize={view.setNavigatorWidth}
            />
          </>
        )}
        <main className="pcbk-canvas" aria-label={et.shell.canvas}>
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
        <PinnedContextPane
          registry={registry}
          selection={selection}
          pinned={[]}
          sessionId={sessionId}
          open={view.contextOpen}
          width={view.contextWidth}
          onResize={view.setContextWidth}
          onAvailabilityChange={setContextAvailable}
        />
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
