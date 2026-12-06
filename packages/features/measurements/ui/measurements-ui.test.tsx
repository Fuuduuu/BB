// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { et, useSessionStore, useViewStore } from '@pcbk/ui';
import { measurementDoc, mountMeasurements } from '../__tests__/workspace';
import { commandError } from './i18n/et';

test('ui_shows_internal_error_text', () => {
  expect(commandError({ code: 'internal', message: 'private implementation detail' })).toBe(
    'Sisemine viga, muudatust ei tehtud. Salvesta diagnostika ja anna veast teada.',
  );
});

const value = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Pinge' });
const block = () => within(screen.getByRole('region', { name: 'Mõõda' }));
const pickRef = () =>
  fireEvent.click(block().getByRole('button', { name: 'Vali musta sondi jalg' }));

const selectedTab = () => screen.getByRole('tab', { name: 'Valitud' });
const openSelected = () => fireEvent.click(selectedTab());
const hiddenMeasure = () => expect(screen.queryByRole('region', { name: 'Mõõda' })).toBeNull();

test('blank_click_and_tab_change_keep_location_and_draft', () => {
  const { clickPin, clickBlank } = mountMeasurements();
  clickPin('1');
  openSelected();
  fireEvent.change(value(), { target: { value: '4,98' } });
  clickBlank();
  fireEvent.click(screen.getByRole('tab', { name: 'Plaat' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Mõõtmised' }));
  hiddenMeasure();
  openSelected();
  expect(block().getByText('U1.1')).toBeTruthy();
  expect(value().value).toBe('4,98');
});

test('measure_block_stays_visible_after_selection_cleared', () => {
  const { clickPin, clickBlank } = mountMeasurements();
  clickPin('1');
  openSelected();
  clickBlank();
  expect(useSessionStore.getState().selection.items).toEqual([]);
  expect(screen.getByRole('heading', { name: 'Mõõda' })).toBeTruthy();
  expect(screen.queryByText('Vali komponent, et näha selle omadusi.')).toBeNull();
});

test('pick_ref_tool_sets_black_probe_and_esc_cancels', () => {
  const { clickPin, svg, engine } = mountMeasurements();
  clickPin('1');
  openSelected();
  pickRef();
  expect(useSessionStore.getState().toolId).toBe('measurements.pickRef');
  clickPin('4');
  expect(useSessionStore.getState().toolId).toBe('select');
  expect(block().getByText('U1.1')).toBeTruthy();
  expect(block().getByText('U1.4')).toBeTruthy();
  pickRef();
  fireEvent.keyDown(svg, { key: 'Escape' });
  expect(useSessionStore.getState().toolId).toBe('select');
  expect(block().getByText('U1.4')).toBeTruthy();
  expect(engine.snapshot().doc.measurements).toEqual([]);
});

test('m_key_focuses_value_field', () => {
  const { clickPin, clickBlank, pinPoint, svg } = mountMeasurements();
  clickPin('2');
  openSelected();
  clickBlank();
  expect(document.activeElement).not.toBe(value());
  fireEvent.click(screen.getByRole('button', { name: et.shell.hideNavigator }));
  expect(screen.queryByRole('complementary', { name: et.shell.navigator })).toBeNull();
  fireEvent.keyDown(svg, { key: 'm' });
  expect(selectedTab().getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('complementary', { name: et.shell.navigator }).contains(value())).toBe(
    true,
  );
  expect(document.activeElement).toBe(value());
  expect(fireEvent.keyDown(value(), { key: 'm' })).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: et.shell.hideNavigator }));
  const at = pinPoint('3');
  fireEvent.contextMenu(svg, { button: 2, clientX: at.x, clientY: at.y });
  fireEvent.click(screen.getByRole('menuitem', { name: /Mõõda/ }));
  expect(selectedTab().getAttribute('aria-selected')).toBe('true');
  expect(block().getByText('U1.3')).toBeTruthy();
  expect(document.activeElement).toBe(value());
});

test('o_key_topbar_and_m_on_pin_open_context', () => {
  const { clickPin, svg, engine } = mountMeasurements();
  act(() => useViewStore.getState().setNavigatorOpen(false));
  clickPin('2');
  hiddenMeasure();
  fireEvent.keyDown(svg, { key: 'o' });
  expect(screen.getByRole('heading', { name: 'Mõõda' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: et.shell.hideNavigator }));
  hiddenMeasure();
  fireEvent.click(screen.getByRole('button', { name: et.shell.showNavigator }));
  expect(screen.getByRole('complementary', { name: et.shell.navigator })).toBeTruthy();
  fireEvent.keyDown(svg, { key: 'o' });
  expect(selectedTab().getAttribute('aria-selected')).toBe('true');
  fireEvent.keyDown(svg, { key: 'm' });
  expect(selectedTab().getAttribute('aria-selected')).toBe('true');
  expect(document.activeElement).toBe(value());
  expect(engine.snapshot().rev).toBe(0);
});

test('pinned_measure_section_does_not_reopen_hidden_context', () => {
  const { clickPin, clickBlank, svg } = mountMeasurements();
  act(() => useViewStore.getState().setNavigatorOpen(false));
  clickPin('1');
  hiddenMeasure();
  clickBlank();
  expect(useSessionStore.getState().selection.items).toEqual([]);
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: et.shell.showNavigator }).disabled,
  ).toBe(false);
  fireEvent.keyDown(svg, { key: 'o' });
  expect(block().getByText('U1.1')).toBeTruthy();
  fireEvent.change(value(), { target: { value: '4,98' } });
  fireEvent.keyDown(svg, { key: 'n' });
  clickPin('2');
  hiddenMeasure();
  fireEvent.keyDown(svg, { key: 'm' });
  expect(block().getByText('U1.2')).toBeTruthy();
  expect(document.activeElement).toBe(value());
});

test('session_reset_clears_measure_store', () => {
  const { clickPin, host } = mountMeasurements();
  clickPin('1');
  openSelected();
  pickRef();
  clickPin('4');
  fireEvent.change(value(), { target: { value: '4,98' } });
  act(() => host.load('next-project', measurementDoc(), false));
  expect(screen.queryByRole('heading', { name: 'Mõõda' })).toBeNull();
  clickPin('1');
  openSelected();
  expect(value().value).toBe('');
  expect(screen.getByText('määramata')).toBeTruthy();
  pickRef();
  clickPin('4');
  expect(value().value).toBe('');
});
