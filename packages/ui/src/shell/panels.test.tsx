// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { EngineProvider } from '@pcbk/client';
import { FakeEngine, FakeProjects, snapshot } from '../../../client/src/__tests__/fakes';
import { AppShell } from './AppShell';
import { UiRegistry } from './UiRegistry';
import { et } from './i18n/et';
import { useSessionStore } from './session-store';
import { useViewStore } from './view-store';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useViewStore.getState().reset();
});

function setup(initial = snapshot(), registry = new UiRegistry()) {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  const engine = new FakeEngine(initial);
  const result = render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell
        registry={registry}
        canvas={<input aria-label="Märkus" />}
        onRetrySave={() => {}}
        onSaveElsewhere={() => {}}
        onCopyAndReload={() => {}}
        onExportDiagnostics={() => {}}
      />
    </EngineProvider>,
  );
  return { ...result, engine };
}
function select(id: string) {
  act(() => useSessionStore.getState().setSelection({ items: [{ kind: 'net', id }] }));
}
const pane = () => screen.queryByRole('complementary', { name: et.shell.navigator });
const selected = () => screen.getByRole('tab', { name: et.shell.selectedTab });
const selectedContent = () => screen.queryByRole('tabpanel', { name: et.shell.selectedTab });
const panelToggle = () =>
  within(screen.getByRole('banner')).getByRole('button', {
    name: /^(Näita navigaatorit|Peida navigaator)$/,
  });

test('old_unplaced_tab_value_opens_first_tab', () => {
  useViewStore
    .getState()
    .restore({ ...useViewStore.getState().getView(), navigatorTab: 'unplaced' });
  const engine = new FakeEngine(snapshot());
  render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell
        onRetrySave={() => {}}
        onSaveElsewhere={() => {}}
        onCopyAndReload={() => {}}
        onExportDiagnostics={() => {}}
        registry={
          new UiRegistry([
            {
              id: 'test',
              title: 'Test',
              navigatorTabs: [
                { id: 'library', title: 'Teek', order: 0, render: () => 'Teegi sisu' },
                { id: 'components', title: 'Komponendid', order: 1, render: () => 'Komponendid' },
              ],
            },
          ])
        }
      />
    </EngineProvider>,
  );
  expect(screen.getByRole('tab', { name: 'Teek' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('tabpanel', { name: 'Teek' }).textContent).toBe('Teegi sisu');
  expect(useViewStore.getState().getView().navigatorTab).toBe('unplaced');
  expect(engine.snapshot().rev).toBe(0);
});

test('navigator_hides_and_returns_with_same_width', () => {
  setup();
  fireEvent.keyDown(screen.getByRole('separator', { name: et.shell.resizeNavigator }), {
    key: 'ArrowRight',
  });
  const toggle = screen.getByRole('button', { name: 'Peida navigaator' });
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(toggle.getAttribute('aria-controls')).toBe('pcbk-navigator');
  expect(toggle.title).toContain('N');
  fireEvent.click(toggle);
  expect(screen.queryByRole('complementary', { name: et.shell.navigator })).toBeNull();
  expect(screen.queryByRole('separator', { name: et.shell.resizeNavigator })).toBeNull();
  expect(
    document.querySelector<HTMLElement>('.pcbk-app')!.style.getPropertyValue('--navigator-width'),
  ).toBe('0px');
  fireEvent.click(screen.getByRole('button', { name: 'Näita navigaatorit' }));
  expect(screen.getByRole('complementary', { name: et.shell.navigator })).toBeTruthy();
  expect(
    screen.getByRole('separator', { name: et.shell.resizeNavigator }).getAttribute('aria-valuenow'),
  ).toBe('310');
  expect(useViewStore.getState().navigatorWidth).toBe(310);
});

test('context_hidden_without_selection_on_wide_window', () => {
  setup();
  expect(screen.queryByRole('complementary', { name: et.shell.context })).toBeNull();
  expect(screen.queryByRole('separator', { name: et.shell.resizeContext })).toBeNull();
  expect(screen.queryByText(et.shell.contextEmpty)).toBeNull();
  expect(selected().getAttribute('aria-selected')).toBe('false');
});

test('zoom_buttons_show_signs_with_names', () => {
  setup();
  const out = screen.getByRole('button', { name: 'Vähenda' });
  const inside = screen.getByRole('button', { name: 'Suurenda' });
  expect(out.textContent).toBe('−');
  expect(out.title).toBe('Vähenda');
  expect(inside.textContent).toBe('+');
  expect(inside.title).toBe('Suurenda');
  fireEvent.click(out);
  expect(useViewStore.getState().zoomRequest).toEqual({ sequence: 1, factor: 0.8 });
  fireEvent.click(inside);
  expect(useViewStore.getState().zoomRequest).toEqual({ sequence: 2, factor: 1.25 });
});

test('selected_tab_reuses_left_panel_without_resizing_canvas', () => {
  setup();
  const canvas = screen.getByRole('main');
  const workspace = canvas.parentElement!;
  const initialColumns = Array.from(workspace.children);
  const width = useViewStore.getState().navigatorWidth;
  select('net_1');
  expect(selected().getAttribute('aria-description')).toBe(et.shell.newSelection);
  expect(selectedContent()).toBeNull();
  fireEvent.click(selected());
  expect(selected().hasAttribute('aria-description')).toBe(false);
  expect(selectedContent()?.closest('aside')).toBe(pane());
  expect(screen.getByRole('main')).toBe(canvas);
  expect(Array.from(workspace.children)).toEqual(initialColumns);
  expect(useViewStore.getState().navigatorWidth).toBe(width);
});

test('hidden_panel_preference_survives_snapshot_and_session_changes', () => {
  const { engine, unmount } = setup();
  fireEvent.click(panelToggle());
  select('net_1');
  expect(pane()).toBeNull();
  act(() => engine.replace(snapshot('session-a', 1)));
  expect(pane()).toBeNull();
  select('net_2');
  expect(pane()).toBeNull();
  act(() => engine.replace(snapshot('session-b')));
  expect(pane()).toBeNull();
  select('net_3');
  expect(pane()).toBeNull();
  unmount();
  expect(useViewStore.getState().navigatorOpen).toBe(false);
});

test('n_toggles_panel_and_o_opens_selected_except_in_a_text_field', () => {
  setup();
  select('net_1');
  fireEvent.keyDown(window, { key: 'n' });
  expect(pane()).toBeNull();
  for (const key of ['n', 'o']) fireEvent.keyDown(screen.getByRole('textbox'), { key });
  expect(useViewStore.getState().navigatorOpen).toBe(false);
  fireEvent.keyDown(window, { key: 'O' });
  expect(pane()).toBeTruthy();
  expect(selectedContent()).toBeTruthy();
  fireEvent.keyDown(window, { key: 'o' });
  expect(selectedContent()).toBeTruthy();
  fireEvent.keyDown(window, { key: 'N' });
  expect(pane()).toBeNull();
  fireEvent.keyDown(window, { key: 'N' });
  expect(pane()).toBeTruthy();
});

test('hidden_panel_stays_hidden_on_new_component_and_pin_selection', () => {
  const initial = snapshot();
  const components = ['cmp_1', 'cmp_2'].map((id) => ({
    id,
    ref: id === 'cmp_1' ? 'R1' : 'R2',
    kind: 'resistor' as const,
    marking: '',
    value: '',
    identified: false,
    dnp: false,
    note: '',
    pins: ['1', '2'].map((pinId) => ({ id: pinId, uid: `${id}_${pinId}`, nc: false })),
  }));
  setup({ ...initial, doc: { ...initial.doc, components } });
  const choose = (kind: string, id: string, componentId?: string) =>
    act(() => useSessionStore.getState().setSelection({ items: [{ kind, id, componentId }] }));
  choose('component', 'cmp_1');
  fireEvent.click(panelToggle());
  choose('component', 'cmp_1');
  expect(pane()).toBeNull();
  expect(useViewStore.getState().navigatorOpen).toBe(false);
  choose('component', 'cmp_2');
  expect(pane()).toBeNull();
  choose('pin', '1', 'cmp_2');
  expect(pane()).toBeNull();
  choose('pin', '1', 'cmp_2');
  expect(pane()).toBeNull();
  choose('pin', '2', 'cmp_2');
  expect(pane()).toBeNull();
  choose('pin', '2', 'cmp_1');
  expect(pane()).toBeNull();
  act(() => useSessionStore.getState().setSelection({ items: [] }));
  choose('pin', '2', 'cmp_1');
  expect(pane()).toBeNull();
  expect(useViewStore.getState().navigatorOpen).toBe(false);
});

test('reordering_the_same_selected_items_keeps_the_list_without_a_new_dot', () => {
  setup();
  const items = [
    { kind: 'net', id: 'net_1' },
    { kind: 'net', id: 'net_2' },
  ];
  act(() => useSessionStore.getState().setSelection({ items }));
  fireEvent.click(selected());
  fireEvent.click(screen.getByRole('tab', { name: et.shell.viewBoard }));
  act(() => useSessionStore.getState().setSelection({ items: [...items].reverse() }));
  expect(selectedContent()).toBeNull();
  expect(selected().hasAttribute('aria-description')).toBe(false);
});

test('panel_toggle_label_follows_visibility', () => {
  setup();
  expect(panelToggle().getAttribute('aria-label')).toBe('Peida navigaator');
  expect(panelToggle().getAttribute('aria-expanded')).toBe('true');
  select('net_1');
  expect(panelToggle().getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(panelToggle());
  expect(panelToggle().getAttribute('aria-label')).toBe('Näita navigaatorit');
  expect(panelToggle().getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(panelToggle());
  expect(panelToggle().getAttribute('aria-expanded')).toBe('true');
  act(() => useSessionStore.getState().setSelection({ items: [] }));
  expect(panelToggle().getAttribute('aria-expanded')).toBe('true');
});

test('selected_tab_opens_even_with_an_empty_selection', () => {
  setup();
  for (const open of [true, false]) {
    act(() => useViewStore.getState().setNavigatorOpen(open));
    fireEvent.keyDown(window, { key: 'o' });
    expect(selectedContent()).toBeTruthy();
    expect(screen.getByText(et.shell.contextEmpty)).toBeTruthy();
  }
  select('net_1');
  expect(screen.queryByText(et.shell.contextEmpty)).toBeNull();
});

test('escape_from_a_selected_field_returns_focus_to_the_canvas', () => {
  const registry = new UiRegistry([
    {
      id: 'net',
      title: 'Võrk',
      contextSections: [
        {
          id: 'edit',
          order: 0,
          appliesTo: ['net'],
          render: () => (
            <>
              <input aria-label="Võrgu nimi" />
              <dialog open aria-label="Testidialoog">
                <input aria-label="Dialoogi väli" />
              </dialog>
            </>
          ),
        },
      ],
    },
  ]);
  const { engine } = setup(snapshot(), registry);
  select('net_1');
  fireEvent.click(selected());
  const modalField = screen.getByRole('textbox', { name: 'Dialoogi väli' });
  modalField.focus();
  fireEvent.keyDown(modalField, { key: 'Escape' });
  expect(document.activeElement).toBe(modalField);
  const field = screen.getByRole('textbox', { name: 'Võrgu nimi' });
  field.focus();
  fireEvent.keyDown(field, { key: 'Escape' });
  expect(document.activeElement).toBe(screen.getByRole('main'));
  expect(selectedContent()).toBeTruthy();
  expect(screen.queryByRole('button', { name: et.shell.hideContext })).toBeNull();
  expect(engine.snapshot().rev).toBe(0);
  const saved = useViewStore.getState().getView();
  act(() => {
    useViewStore.getState().reset();
    useViewStore.getState().restore(saved);
  });
  select('net_2');
  expect(selectedContent()).toBeNull();
  expect(pane()).toBeTruthy();
});
