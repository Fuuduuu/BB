// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { snapshot } from '../../../client/src/__tests__/fakes';
import { isShellShortcut } from '../shell/keymap';
import { useSessionStore } from '../shell/session-store';
import { useViewStore } from '../shell/view-store';
import { Canvas } from './Canvas';

const component = { kind: 'component', id: 'cmp_u1' };
const selection = { items: [component] };
const dialogName = { name: 'Käsud' };
const chord = { key: 'k', ctrlKey: true };

beforeEach(() => {
  // jsdom does not implement the modal dialog methods.
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

afterEach(() => {
  cleanup();
  delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
});

function mount(space: 'board' | 'schematic') {
  const current = snapshot();
  const rotate = vi.fn(() => true);
  useSessionStore.getState().reset(current.sessionId);
  useSessionStore.getState().setSelection(selection);
  const { container, unmount } = render(
    <>
      <Canvas
        space={space}
        layers={[]}
        tools={[]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        sceneTransform="none"
        onViewChange={() => {}}
        snapshot={current}
        execute={() => ({ ok: true, value: { rev: 1 } })}
        contextMenu={(kind) =>
          kind === 'component'
            ? [
                {
                  id: 'rotate',
                  appliesTo: [kind],
                  order: 0,
                  label: () => 'Pööra +90°',
                  run: rotate,
                },
              ]
            : []
        }
      />
      <input aria-label="Nimi" />
    </>,
  );
  const svg = container.querySelector('svg')!;
  svg.parentElement!.getBoundingClientRect = () => new DOMRect(10, 20, 600, 400);
  const scene = svg.querySelector<SVGGElement>('[data-scene]')!;
  scene.getScreenCTM = () =>
    ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }) as DOMMatrix;
  return { svg, rotate, unmount };
}

test('command_palette_runs_entry_and_closes_cleanly', () => {
  for (const space of ['board', 'schematic'] as const) {
    const { svg, rotate, unmount } = mount(space);
    svg.focus();
    fireEvent.keyDown(svg, chord);
    const dialog = screen.getByRole('dialog', dialogName);
    const input = within(dialog).getByRole('combobox');
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'poora +90' } });
    expect(within(dialog).getByRole('option', { name: /Pööra \+90°/ })).toBeDefined();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(rotate).toHaveBeenCalledTimes(1);
    expect(rotate).toHaveBeenCalledWith(
      expect.anything(),
      selection,
      { x: 310, y: 220 },
      component,
    );
    expect(screen.queryByRole('dialog', dialogName)).toBeNull();
    expect(document.activeElement).toBe(svg);

    fireEvent.keyDown(svg, chord);
    const search = screen.getByRole('combobox');
    fireEvent.change(search, { target: { value: 'olematu käsk' } });
    expect(screen.getByRole('status').textContent).toBe('Käsku ei leitud.');
    fireEvent.change(search, { target: { value: '' } });
    const choices = screen.getAllByRole('option');
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(choices[1]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(search, { key: 'ArrowUp' });
    expect(choices[0]?.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(screen.queryByRole('dialog', dialogName)).toBeNull();
    expect(document.activeElement).toBe(svg);
    expect(useSessionStore.getState().selection).toEqual(selection);
    expect(rotate).toHaveBeenCalledTimes(1);
    unmount();
  }
});

test('command_palette_key_not_in_text_fields_or_peek', () => {
  const { svg } = mount('board');
  expect(isShellShortcut('Ctrl+K')).toBe(true);
  const input = screen.getByRole('textbox', { name: 'Nimi' });
  input.focus();
  fireEvent.keyDown(input, chord);
  expect(screen.queryByRole('dialog', dialogName)).toBeNull();
  expect(document.activeElement).toBe(input);

  const modal = render(
    <dialog open>
      <button type="button">Sulge</button>
    </dialog>,
  );
  const button = screen.getByRole('button', { name: 'Sulge' });
  button.focus();
  fireEvent.keyDown(button, chord);
  expect(screen.queryByRole('dialog', dialogName)).toBeNull();
  expect(document.activeElement).toBe(button);
  modal.unmount();

  svg.focus();
  fireEvent.keyDown(svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(true);
  fireEvent.keyDown(svg, chord);
  expect(screen.queryByRole('dialog', dialogName)).toBeNull();
  fireEvent.keyUp(svg, { key: 's' });
  expect(useViewStore.getState().photoPeek).toBe(false);
  fireEvent.keyDown(svg, chord);
  expect(screen.getByRole('dialog', dialogName)).toBeDefined();
});
