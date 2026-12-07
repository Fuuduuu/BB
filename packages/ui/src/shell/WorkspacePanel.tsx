import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSnapshot } from '@pcbk/client';
import type { KeyboardEvent } from 'react';
import { et } from './i18n/et';
import { PanelErrorBoundary } from './ErrorBoundary';
import type { Selection, SelectionItem } from './session-store';
import type { PinnedSpec, UiRegistry } from './UiRegistry';
import { useViewStore } from './view-store';

const groups = [
  { id: 'library', title: et.shell.libraryTab },
  { id: 'board', title: et.shell.viewBoard },
  { id: 'selected', title: et.shell.selectedTab },
] as const;

interface Tab<T extends string> {
  id: T;
  title: string;
}

function Tabs<T extends string>({
  tabs,
  active,
  label,
  onSelect,
  unread = false,
}: {
  tabs: readonly Tab<T>[];
  active: T;
  label: string;
  onSelect(id: T): void;
  unread?: boolean;
}) {
  function activate(id: T) {
    // Let the new content finish mounting before placing focus back on the tab.
    flushSync(() => onSelect(id));
    document.getElementById(`pcbk-tab-${id}`)?.focus();
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    activate(tabs[next]!.id);
  }
  return (
    <div className="pcbk-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => {
        const notified = unread && tab.id === 'selected';
        return (
          <button
            type="button"
            role="tab"
            id={`pcbk-tab-${tab.id}`}
            key={tab.id}
            tabIndex={active === tab.id ? 0 : -1}
            aria-selected={active === tab.id}
            aria-controls={`pcbk-tab-panel-${tab.id}`}
            aria-description={notified ? et.shell.newSelection : undefined}
            onClick={() => activate(tab.id)}
            onKeyDown={(event) => navigate(event, index)}
          >
            {tab.title}
            {notified && <span aria-hidden="true" className="pcbk-selection-dot" />}
          </button>
        );
      })}
    </div>
  );
}

interface PanelProps {
  registry: UiRegistry;
  selection: Selection;
  pinned: PinnedSpec[];
}

function SelectedContent({ registry, selection, pinned }: PanelProps) {
  const count = selection.items.length;
  const label = useSnapshot((snapshot) => registry.selectionLabel(snapshot, selection));
  const detail = count > 1 ? et.shell.selectedCount(count) : label;
  const heading = detail ? `${et.shell.context} · ${detail}` : et.shell.context;
  return (
    <>
      <div className="pcbk-pane-heading">
        <span className="pcbk-context-heading-label" title={detail ? heading : undefined}>
          {heading}
        </span>
      </div>
      <div className="pcbk-pane-content">
        {pinned.map((section) => (
          <section key={section.id}>{section.render()}</section>
        ))}
        {count > 1 ? (
          <p>{et.shell.multipleSelected}</p>
        ) : (
          registry
            .contextSections(selection)
            .map((section) => <section key={section.id}>{section.render({ selection })}</section>)
        )}
        {count === 0 && pinned.length === 0 && (
          <p className="pcbk-empty-pane">{et.shell.contextEmpty}</p>
        )}
      </div>
    </>
  );
}

function sameItem(a: SelectionItem, b: SelectionItem) {
  return a.kind === b.kind && a.componentId === b.componentId && a.id === b.id;
}

function useUnreadSelection(selection: Selection, reading: boolean) {
  const previous = useRef(selection.items);
  const [unread, setUnread] = useState(false);
  useLayoutEffect(() => {
    const before = previous.current;
    const after = selection.items;
    previous.current = after;
    if (reading || after.length === 0) setUnread(false);
    else if (!unread && before !== after) {
      const changed =
        before.length !== after.length ||
        after.some(
          (item, index) =>
            !sameItem(before[index]!, item) && !before.some((old) => sameItem(old, item)),
        );
      setUnread(changed);
    }
  }, [selection, reading, unread]);
  return unread;
}

function returnToCanvas(event: KeyboardEvent<HTMLElement>) {
  if (
    event.key !== 'Escape' ||
    event.defaultPrevented ||
    event.nativeEvent.isComposing ||
    !(event.target instanceof Element) ||
    !event.currentTarget.contains(event.target) ||
    event.target.closest('dialog, [aria-modal="true"]')
  )
    return;
  const main = event.currentTarget.closest('.pcbk-workspace')?.querySelector('main');
  if (!main) return;
  event.preventDefault();
  event.stopPropagation();
  (main.querySelector<SVGSVGElement>('svg[tabindex="0"]') ?? main).focus({ preventScroll: true });
}

function Panel({ registry, selection, pinned }: PanelProps) {
  const snapshot = useSnapshot((current) => current);
  const open = useViewStore((s) => s.navigatorOpen);
  const tab = useViewStore((s) => s.panelTab);
  const boardId = useViewStore((s) => s.boardTab);
  const tabs = registry.navigatorTabs();
  const library = tabs.find((entry) => entry.id === 'library');
  const boardTabs = tabs.filter((entry) => entry.id !== 'library');
  const board = boardTabs.find((entry) => entry.id === boardId);
  const active = tab === 'board' && !board && tabs[0]?.id === 'library' ? 'library' : tab;
  const unread = useUnreadSelection(selection, open && active === 'selected');
  if (!open) return null;
  const content =
    active === 'library' ? library : active === 'board' ? (board ?? boardTabs[0]) : undefined;
  const summary = active !== 'selected' && content?.summary?.(snapshot);
  const body = (
    <>
      {summary && <div className="pcbk-pane-summary">{summary}</div>}
      <div className="pcbk-pane-content">
        {content ? content.render() : <p className="pcbk-empty-pane">{et.shell.navigatorEmpty}</p>}
      </div>
    </>
  );
  return (
    <aside
      className="pcbk-navigator"
      id="pcbk-navigator"
      aria-label={et.shell.navigator}
      onKeyDown={returnToCanvas}
    >
      {pinned
        .filter((section) => section.placement === 'aboveTabs')
        .map((section) => (
          <Fragment key={section.id}>{section.render()}</Fragment>
        ))}
      <Tabs
        tabs={groups}
        active={active}
        label={et.shell.navigator}
        unread={unread}
        onSelect={(id) => {
          const state = useViewStore.getState();
          if (id === 'board' && !board && boardTabs[0]) state.setNavigatorTab(boardTabs[0].id);
          else state.setPanelTab(id);
        }}
      />
      <div
        className="pcbk-tabpanel"
        role="tabpanel"
        id={`pcbk-tab-panel-${active}`}
        aria-labelledby={`pcbk-tab-${active}`}
      >
        {active === 'selected' ? (
          <SelectedContent
            registry={registry}
            selection={selection}
            pinned={pinned.filter((section) => section.placement !== 'aboveTabs')}
          />
        ) : active === 'board' && content ? (
          <>
            <Tabs
              tabs={boardTabs}
              active={content.id}
              label={et.shell.boardLists}
              onSelect={(id) => useViewStore.getState().setNavigatorTab(id)}
            />
            <div
              className="pcbk-tabpanel"
              role="tabpanel"
              id={`pcbk-tab-panel-${content.id}`}
              aria-labelledby={`pcbk-tab-${content.id}`}
            >
              {body}
            </div>
          </>
        ) : (
          body
        )}
      </div>
    </aside>
  );
}

function BoundedPanel(props: PanelProps) {
  return (
    <PanelErrorBoundary>
      <Panel {...props} />
    </PanelErrorBoundary>
  );
}

export function WorkspacePanel(props: Omit<PanelProps, 'pinned'>) {
  // A registered visibility hook stays mounted while its tab or the whole panel is hidden.
  const WithPinned = useMemo(
    () =>
      props.registry.contextPinned().reduceRight((Next, section) => {
        return function WithVisibility({ pinned, ...rest }: PanelProps) {
          const visible = section.useVisible();
          return <Next {...rest} pinned={visible ? [...pinned, section] : pinned} />;
        };
      }, BoundedPanel),
    [props.registry],
  );
  return <WithPinned {...props} pinned={[]} />;
}
