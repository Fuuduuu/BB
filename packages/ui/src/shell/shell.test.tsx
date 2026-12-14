// @vitest-environment jsdom
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import { EngineProvider, useSnapshot } from '@pcbk/client';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import * as projectLists from '../app/use-project-lists';
import { useWorkbench } from '../app/use-workbench';
import { RestoreDialog } from './RestoreDialog';
import { FakeEngine, FakeProjects, snapshot } from '../../../client/src/__tests__/fakes';
import { AppShell } from './AppShell';
import { PanelErrorBoundary, RootErrorBoundary } from './ErrorBoundary';
import { SaveStatus } from './SaveStatus';
import { ErrorBar } from './ErrorBar';
import { et } from './i18n/et';
import { useViewStore } from './view-store';
import { useSessionStore } from './session-store';
import { UiRegistry } from './UiRegistry';
import type { Selection } from './session-store';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useViewStore.getState().reset();
});
const actions = () => ({
  onRetrySave: vi.fn(),
  onSaveElsewhere: vi.fn(),
  onCopyAndReload: vi.fn(),
  onExportDiagnostics: vi.fn(),
});
function snapshotWithComponent(id: string): ReturnType<typeof snapshot> {
  const initial = snapshot();
  return {
    ...initial,
    doc: {
      ...initial.doc,
      components: [
        {
          id,
          ref: 'R1',
          kind: 'resistor',
          marking: '',
          value: '',
          identified: false,
          dnp: false,
          note: '',
          pins: [],
        },
      ],
    },
  };
}
function setup(canvas?: React.ReactNode) {
  const engine = new FakeEngine(snapshot('session-a', 0, 'Minu plaat'));
  const projects = new FakeProjects();
  const callbacks = actions();
  render(
    <EngineProvider engine={engine} projects={projects}>
      <AppShell {...callbacks} canvas={canvas} />
    </EngineProvider>,
  );
  return { engine, projects, ...callbacks };
}
function Broken(): never {
  throw new Error('private crash detail');
}
function silenceExpectedCrash() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const handler = (event: ErrorEvent) => event.preventDefault();
  window.addEventListener('error', handler);
  return () => window.removeEventListener('error', handler);
}
test('panel boundary shows fallback and keeps shell alive', () => {
  const restore = silenceExpectedCrash();
  try {
    setup(<Broken />);
    expect(screen.getByText(et.error.panel)).toBeTruthy();
    expect(screen.getByText('Minu plaat')).toBeTruthy();
    expect(screen.getByRole('complementary', { name: et.shell.navigator })).toBeTruthy();
    expect(screen.queryByText('private crash detail')).toBeNull();
  } finally {
    restore();
  }
});
test('panel retry remounts the failed panel', () => {
  const restore = silenceExpectedCrash();
  let broken = true;
  function Sometimes() {
    if (broken) return <Broken />;
    return <p>Taastatud</p>;
  }
  try {
    render(
      <PanelErrorBoundary>
        <Sometimes />
      </PanelErrorBoundary>,
    );
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: et.common.retry }));
    expect(screen.getByText('Taastatud')).toBeTruthy();
  } finally {
    restore();
  }
});
test('root boundary offers both recovery actions without exposing the exception', () => {
  const restore = silenceExpectedCrash();
  const onCopyAndReload = vi.fn(),
    onExportDiagnostics = vi.fn();
  try {
    render(
      <RootErrorBoundary
        onCopyAndReload={onCopyAndReload}
        onExportDiagnostics={onExportDiagnostics}
      >
        <Broken />
      </RootErrorBoundary>,
    );
    expect(screen.getByText(et.error.root)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: et.error.copyReload }));
    fireEvent.click(screen.getByRole('button', { name: et.error.diagnostics }));
    expect(onCopyAndReload).toHaveBeenCalledOnce();
    expect(onExportDiagnostics).toHaveBeenCalledOnce();
    expect(screen.queryByText('private crash detail')).toBeNull();
  } finally {
    restore();
  }
});
test('save status shows time as HH:MM in the local timezone', () => {
  const at = new Date(2026, 10, 8, 14, 32).toISOString();
  const { rerender } = render(<SaveStatus status={{ state: 'saved', rev: 1, at }} />);
  expect(screen.getByRole('status').textContent).toBe('Salvestatud · 14:32');
  rerender(<SaveStatus status={{ state: 'saved', rev: 1, at, backupFailed: true }} />);
  expect(screen.getByRole('status').textContent).toBe(
    'Salvestatud, aga varukoopiat ei saanud teha.',
  );
  rerender(
    <SaveStatus
      status={{ state: 'saved', rev: 1, at, backupFailed: true, backupFailedOnOpen: true }}
    />,
  );
  expect(screen.getByRole('status').textContent).toBe('Avatud, aga varukoopiat ei saanud teha.');
  rerender(<SaveStatus status={{ state: 'error', reason: 'disk_full', backupFailed: true }} />);
  expect(screen.queryByRole('status')).toBeNull();
});
test.each(['pending', 'saving'] as const)('%s shows saving without success toasts', (state) => {
  render(<SaveStatus status={{ state }} />);
  expect(screen.getByRole('status').textContent).toBe(et.save.saving);
});
test('every StorageReason has an Estonian text', () => {
  const expected = {
    disk_full: 'ketas täis',
    read_only: 'fail on kirjutuskaitstud',
    missing: 'faili ei leitud',
    locked: 'fail on avatud mujal',
    exists: 'See failinimi on juba kasutusel. Vali uus failinimi.',
    not_project: 'see fail ei ole PCB Kaardistaja projekt',
    too_new: 'fail on tehtud uuema äpiga',
    backup_missing_photo:
      'Selles varukoopias puudub projekti foto. Faili ei taastatud. Vali teine varukoopia.',
    unsupported_image:
      'Seda pildivormingut ei saa avada. Salvesta pilt tavalise JPEG- või PNG-failina.',
    image_too_large: 'Pilt on liiga suur (üle 100 MP või 200 MB).',
    corrupt_image: 'Pildifail on vigane või poolik.',
    stale_rev:
      'Projekti muudeti teises aknas. Sinu muudatused on alles ainult selles aknas; salvesta need mujale.',
    unknown: 'tundmatu viga',
  };
  expect(et.reason).toEqual(expected);
});
test('a host without copy support disables the rescue action with an explanation', () => {
  render(
    <ErrorBar
      reason="disk_full"
      copyAvailable={false}
      onRetrySave={vi.fn()}
      onSaveElsewhere={vi.fn()}
    />,
  );
  const copy = screen.getByRole('button', { name: et.common.saveElsewhere }) as HTMLButtonElement;
  expect(copy.disabled).toBe(true);
  expect(copy.title).toBe(et.project.copyUnavailable);
});
test('save errors keep retry and rescue actions visible', () => {
  const app = setup();
  act(() => app.projects.emit({ sessionId: 'session-a', state: 'error', reason: 'disk_full' }));
  expect(screen.getByRole('alert').textContent).toContain('Salvestamine ebaõnnestus: ketas täis.');
  fireEvent.click(screen.getByRole('button', { name: et.common.retry }));
  fireEvent.click(screen.getByRole('button', { name: et.common.saveElsewhere }));
  expect(app.onRetrySave).toHaveBeenCalledOnce();
  expect(app.onSaveElsewhere).toHaveBeenCalledOnce();
});

test('stale_rev_status_shows_changed_elsewhere_without_retry', () => {
  const app = setup();
  act(() => app.projects.emit({ sessionId: 'session-a', state: 'error', reason: 'stale_rev' }));
  expect(screen.getByRole('alert').textContent).toContain(
    'Projekti muudeti teises aknas. Sinu muudatused on alles ainult selles aknas; salvesta need mujale.',
  );
  expect(screen.queryByRole('button', { name: et.common.retry })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: et.common.saveElsewhere }));
  expect(app.onSaveElsewhere).toHaveBeenCalledOnce();
});
test('Ctrl+Z inside a text field does not trigger engine undo', () => {
  const app = setup(<input aria-label="Märkus" />);
  act(() =>
    app.engine.replace({ ...snapshot('session-a', 1), history: { canUndo: true, canRedo: true } }),
  );
  const undo = vi.spyOn(app.engine, 'undo');
  const redo = vi.spyOn(app.engine, 'redo');
  const input = screen.getByRole('textbox');
  fireEvent.keyDown(input, { key: 'z', ctrlKey: true });
  expect(undo).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
  fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
  expect(undo).toHaveBeenCalledOnce();
  expect(redo).toHaveBeenCalledTimes(2);
});
test('history buttons follow the engine snapshot rather than a second UI history', () => {
  const engine = new FakeEngine({ ...snapshot(), history: { canUndo: true, canRedo: false } });
  render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell {...actions()} />
    </EngineProvider>,
  );
  expect((screen.getByRole('button', { name: et.shell.undo }) as HTMLButtonElement).disabled).toBe(
    false,
  );
  expect((screen.getByRole('button', { name: et.shell.redo }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  act(() =>
    engine.replace({ ...snapshot('session-a', 1), history: { canUndo: false, canRedo: true } }),
  );
  expect((screen.getByRole('button', { name: et.shell.undo }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect((screen.getByRole('button', { name: et.shell.redo }) as HTMLButtonElement).disabled).toBe(
    false,
  );
});
test('a restored panel preference survives selection in a narrow window', () => {
  const previous = window.matchMedia;
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  try {
    useViewStore.getState().restore({
      ...useViewStore.getState().getView(),
      navigatorWidth: 300,
      navigatorOpen: false,
      navigatorTab: 'components',
    });
    setup();
    const pane = () => screen.queryByRole('complementary', { name: et.shell.navigator });
    expect(pane()).toBeNull();
    act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'net', id: 'net_1' }] }));
    expect(pane()).toBeNull();
    expect(useViewStore.getState().navigatorOpen).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: et.shell.showNavigator }));
    const selected = screen.getByRole('tab', { name: et.shell.selectedTab });
    expect(selected.getAttribute('aria-selected')).toBe('false');
    expect(selected.getAttribute('aria-description')).toBe(et.shell.newSelection);
    expect(selected.querySelector('.pcbk-selection-dot')).toBeTruthy();
  } finally {
    window.matchMedia = previous;
  }
});
test('pane resizing is keyboard accessible and retains the chosen width', () => {
  useViewStore.getState().setNavigatorWidth(350);
  setup();
  act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'net', id: 'net_1' }] }));
  const handle = () => screen.getByRole('separator', { name: et.shell.resizeNavigator });
  expect(screen.getAllByRole('separator')).toHaveLength(1);
  expect(handle().getAttribute('aria-valuenow')).toBe('350');
  fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
  expect(useViewStore.getState().navigatorWidth).toBe(340);
  fireEvent.keyDown(handle(), { key: 'ArrowRight' });
  expect(useViewStore.getState().navigatorWidth).toBe(350);
  fireEvent.click(screen.getByRole('button', { name: et.shell.hideNavigator }));
  fireEvent.click(screen.getByRole('button', { name: et.shell.showNavigator }));
  expect(handle().getAttribute('aria-valuenow')).toBe('350');
});
test('switching projects never renders the previous selection in the new project', () => {
  const restore = silenceExpectedCrash();
  function Selected({ selection }: { selection: Selection }) {
    const sid = useSnapshot((s) => s.sessionId);
    if (sid === 'session-b' && selection.items.length) throw new Error('stale selection');
    return <p>Valitud</p>;
  }
  const registry = new UiRegistry([
    {
      id: 'components',
      title: 'Komponendid',
      navigatorTabs: [
        { id: 'components', title: 'Komponendid', render: () => <p>Komponentide loend</p> },
        { id: 'log', title: 'Logi', render: () => <p>Tegevuste loend</p> },
      ],
      contextSections: [
        {
          id: 'selection',
          order: 0,
          appliesTo: ['component'],
          render: ({ selection }) => <Selected selection={selection} />,
        },
      ],
    },
  ]);
  const engine = new FakeEngine(snapshotWithComponent('cmp_old'));
  try {
    useViewStore.getState().setNavigatorTab('log');
    render(
      <EngineProvider engine={engine} projects={new FakeProjects()}>
        <AppShell {...actions()} registry={registry} />
      </EngineProvider>,
    );
    act(() =>
      useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: 'cmp_old' }] }),
    );
    fireEvent.click(screen.getByRole('tab', { name: et.shell.selectedTab }));
    const selected = within(screen.getByRole('tabpanel', { name: et.shell.selectedTab }));
    expect(selected.getByText('Valitud')).toBeTruthy();
    act(() => engine.replace(snapshot('session-b', 0, 'Teine plaat')));
    expect(screen.queryByText(et.error.panel)).toBeNull();
    expect(screen.queryByText(et.shell.contextEmpty)).toBeNull();
    expect(screen.queryByRole('tabpanel', { name: et.shell.selectedTab })).toBeNull();
    const board = within(screen.getByRole('tabpanel', { name: et.shell.viewBoard }));
    expect(board.getByRole('tab', { name: 'Logi', selected: true })).toBeTruthy();
    expect(board.getByText('Tegevuste loend')).toBeTruthy();
  } finally {
    restore();
  }
});
test('navigator tabs support arrows without changing the selected component', () => {
  const registry = new UiRegistry([
    {
      id: 'test',
      title: 'Test',
      navigatorTabs: [
        { id: 'components', title: 'Komponendid', render: () => <p>Komponentide loend</p> },
        { id: 'log', title: 'Logi', render: () => <p>Tegevuste loend</p> },
      ],
    },
  ]);
  render(
    <EngineProvider
      engine={new FakeEngine(snapshotWithComponent('cmp_kept'))}
      projects={new FakeProjects()}
    >
      <AppShell {...actions()} registry={registry} />
    </EngineProvider>,
  );
  act(() =>
    useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: 'cmp_kept' }] }),
  );
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Komponendid' }), { key: 'ArrowRight' });
  const log = screen.getByRole('tab', { name: 'Logi' });
  expect(log.getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(log);
  expect(useSessionStore.getState().selection).toEqual({
    items: [{ kind: 'component', id: 'cmp_kept' }],
  });
});

test('navigator_tab_titles_have_no_counts_and_summary_shows_count', () => {
  const registry = new UiRegistry([
    {
      id: 'test',
      title: 'Test',
      navigatorTabs: [
        {
          id: 'components',
          title: 'Komponendid',
          summary: (current) =>
            current.doc.components.length ? `${current.doc.components.length} plaadil` : null,
          render: () => null,
        },
      ],
    },
  ]);
  const engine = new FakeEngine(snapshotWithComponent('cmp_1'));
  render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell {...actions()} registry={registry} />
    </EngineProvider>,
  );
  const boardLists = within(screen.getByRole('tablist', { name: et.shell.boardLists }));
  expect(boardLists.getByRole('tab').textContent).toBe('Komponendid');
  expect(screen.getByText('1 plaadil').className).toBe('pcbk-pane-summary');
  act(() => engine.replace(snapshot('session-a', 1)));
  expect(boardLists.getByRole('tab').textContent).toBe('Komponendid');
  expect(screen.queryByText('1 plaadil')).toBeNull();
});

test('session_reset_hook_called_on_project_switch', () => {
  const sessionChanges: string[] = [];
  const registry = new UiRegistry([
    {
      id: 'test',
      title: 'Test',
      onSessionReset: () => sessionChanges.push(useSessionStore.getState().sessionId),
    },
  ]);
  const engine = new FakeEngine(snapshot('session-a', 0));
  render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell {...actions()} registry={registry} />
    </EngineProvider>,
  );
  expect(sessionChanges).toEqual(['session-a']);
  act(() => engine.replace(snapshot('session-a', 1)));
  expect(sessionChanges).toEqual(['session-a']);
  act(() => engine.replace(snapshot('session-b', 0)));
  expect(sessionChanges).toEqual(['session-a', 'session-b']);
});

function setupWorkbench() {
  const engine = new FakeEngine(snapshot('session-b'));
  const fakeProjects = new FakeProjects();
  const projects: ProjectService = fakeProjects;
  const host = {
    onOpenPath: () => () => undefined,
    onCloseRequested: () => () => undefined,
    pickSavePath: async () => ({ path: 'C:\\boards\\saved.pcbk', replaceToken: null }),
    reload: vi.fn(),
  } as unknown as AppHost;
  vi.spyOn(projectLists, 'useProjectLists').mockReturnValue({
    recent: [],
    available: [],
    refreshRecent: vi.fn(async () => undefined),
  });
  const workbench = renderHook(() => useWorkbench(host), {
    wrapper: ({ children }) => (
      <EngineProvider engine={engine} projects={projects}>
        {children}
      </EngineProvider>
    ),
  });
  return {
    workbench,
    projects,
    host,
    emit: (status: Parameters<typeof fakeProjects.emit>[0]) => fakeProjects.emit(status),
  };
}

test('previous_close_error_is_a_separately_dismissible_workbench_notice', () => {
  const { workbench, projects, emit } = setupWorkbench();
  const dismiss = vi.fn();
  const previous = {
    sessionId: 'session-a',
    reason: 'locked',
    retry: vi.fn(async () => true),
    dismiss,
  } as const;
  const flush = vi.spyOn(projects, 'flush');
  act(() => {
    emit({
      sessionId: 'session-b',
      state: 'error',
      reason: 'disk_full',
      ...{ previousReleases: [previous] },
    });
  });
  expect(workbench.result.current.rescueNotice).toBe(
    'Eelmist projekti ei õnnestunud sulgeda: fail on avatud mujal.',
  );
  act(() => workbench.result.current.retrySave());
  expect(flush).toHaveBeenCalledOnce();
  act(() => workbench.result.current.dismissError());
  expect(dismiss).toHaveBeenCalledOnce();
  expect(flush).toHaveBeenCalledOnce();
});

test('create_restore_published_destination_text_is_shown_by_the_shell', async () => {
  const { workbench, projects } = setupWorkbench();
  const path = 'C:\\boards\\saved.pcbk';
  const publishedFailure = {
    ok: false,
    error: { code: 'storage', reason: 'locked', published: { path } },
  } as const;
  const create = vi.spyOn(projects, 'create').mockResolvedValue(publishedFailure);

  await act(async () => workbench.result.current.create({ name: 'Uus plaat' }));
  expect
    .soft(workbench.result.current.createError)
    .toBe(
      'Projekt loodi faili C:\\boards\\saved.pcbk, aga selle avamine ebaõnnestus. Ava see uuesti käsuga „Ava fail…“.',
    );

  create.mockResolvedValue({
    ok: false,
    error: {
      code: 'storage',
      reason: 'unknown',
      ...{ published: { projectId: 'browser-board', name: 'Uus plaat' } },
    },
  });
  await act(async () => workbench.result.current.create({ name: 'Uus plaat' }));
  expect
    .soft(workbench.result.current.createError)
    .toBe('Projekt „Uus plaat“ loodi, aga selle avamine ebaõnnestus. Ava see uuesti avalehelt.');

  create.mockResolvedValue({ ok: false, error: { code: 'storage', reason: 'disk_full' } });
  await act(async () => workbench.result.current.create({ name: 'Uus plaat' }));
  expect(workbench.result.current.createError).toBe(et.reason.disk_full);

  const project = { path, name: 'Algne plaat', projectId: 'original', updatedAt: '' };
  const restore = vi.spyOn(projects, 'restore').mockResolvedValue(publishedFailure);
  act(() => workbench.result.current.openRestore(project));
  const dialogPrototype = HTMLDialogElement.prototype;
  for (const [name, value] of Object.entries({
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  })) {
    if (name in dialogPrototype) continue;
    Object.defineProperty(dialogPrototype, name, { value, configurable: true });
    onTestFinished(() => {
      Reflect.deleteProperty(dialogPrototype, name);
    });
  }
  render(
    <RestoreDialog
      project={project}
      loadBackups={async () => ({
        ok: true,
        value: [{ at: '2026-12-13T10:00:00Z', file: 'saved-backup.pcbk', kind: 'full' }],
      })}
      onRestore={workbench.result.current.restore}
      onClose={vi.fn()}
    />,
  );
  await screen.findByText(et.project.restoreFull);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: et.project.restoreConfirm }));
  });
  expect(restore).toHaveBeenCalledWith({ backup: 'saved-backup.pcbk', dest: path });
  expect(screen.getByRole('alert').textContent).toBe(
    'Varukoopia taastati faili C:\\boards\\saved.pcbk, aga selle avamine ebaõnnestus. Ava see uuesti käsuga „Ava fail…“.',
  );

  restore.mockResolvedValue({
    ok: false,
    error: { code: 'storage', reason: 'backup_missing_photo' },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: et.project.restoreConfirm }));
  });
  expect(screen.getByRole('alert').textContent).toBe(
    'Selles varukoopias puudub projekti foto. Faili ei taastatud. Vali teine varukoopia.',
  );
});

test('taaslae_invokes_host_reload_after_a_rescue_copy', async () => {
  const { workbench, projects, host } = setupWorkbench();
  const original = {
    projectId: 'original',
    fileId: 'original-file',
    path: 'C:\\boards\\original.pcbk',
    name: 'Algne plaat',
    sessionId: 'session-b',
    view: null,
    readOnly: false,
  } as const;
  vi.spyOn(projects, 'open').mockResolvedValue({ ok: true, value: original });
  vi.spyOn(projects, 'copy').mockResolvedValue({
    ok: true,
    value: { ...original, path: 'C:\\boards\\saved.pcbk', fromMemory: true },
  });
  await act(async () => workbench.result.current.open(original.path));
  await act(async () => workbench.result.current.copy('reload'));
  expect(host.reload).not.toHaveBeenCalled();
  await act(async () => workbench.result.current.dismissError());
  expect(host.reload).toHaveBeenCalledOnce();
});
