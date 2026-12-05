// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { UiRegistry } from '../shell/UiRegistry';
import { CommandPalette } from './CommandPalette';
import { ShortcutHelp } from './ShortcutHelp';

const help = { name: 'Kiirklahvid' };
const question = { key: '?', shiftKey: true };

beforeEach(() => {
  // jsdom does not implement native modal opening and closing.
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
});

test('shortcut_help_lists_registered_keys_by_group', () => {
  const run = vi.fn(() => true);
  const quick = { id: 'test.quick', key: 'C', title: 'Katse kiirühendus', run };
  const local = { helpGroup: 'Mõõtmine', view: 'both' } as const;
  const registry = new UiRegistry([
    {
      id: 'test',
      title: 'Katsemoodul',
      tools: [
        { id: 'trace', label: 'Rada', key: 'T', icon: 'trace', group: 'draw', create: vi.fn() },
      ],
      schematicTools: [
        { id: 'wire', label: 'Juhe', key: 'W', icon: 'wire', group: 'draw', create: vi.fn() },
      ],
      keys: [
        quick,
        { id: 'test.untitled', key: 'U', run },
        { id: 'test.board', key: 'E', title: 'Plaadi toiming', run },
        ...Array.from({ length: 13 }, (_, i) => ({
          id: 'test.extra-' + i,
          key: 'F' + (i + 1),
          title: 'Lisatoiming ' + (i + 1),
          run,
        })),
      ],
      schematicKeys: [quick, { id: 'test.schematic', key: 'E', title: 'Skeemi toiming', run }],
      shortcutHints: [
        {
          id: 'inspect',
          label: 'Kontrolli jalga',
          shortcut: 'J',
          helpGroup: 'Plaat',
          view: 'both',
        },
        { ...local, id: 'mode', label: 'Takistus', shortcut: 'Alt+2', condition: 'Mõõda-plokis' },
        {
          ...local,
          id: 'save',
          label: 'Salvesta',
          shortcut: 'Enter',
          condition: 'Väärtuse väljal',
        },
        { ...local, id: 'beep', label: 'Piiksub', shortcut: 'Enter', condition: 'Piiksub-nupul' },
      ],
    },
  ]);

  for (const activeView of ['board', 'schematic'] as const) {
    const mounted = render(<ShortcutHelp registry={registry} activeView={activeView} />);
    fireEvent.keyDown(document.body, question);
    const dialog = within(screen.getByRole('dialog', help));
    const group = (name: string) => within(dialog.getByRole('region', { name }));
    const row = (name: string, label: string) =>
      group(name).getByText(label, { exact: true }).closest('li');
    const key = (name: string, label: string) =>
      row(name, label)?.querySelector('kbd')?.textContent;

    expect(key('Kest', 'Võta tagasi')).toBe('Ctrl+Z');
    expect(key('Plaat', 'Rada')).toBe('T');
    expect(key('Skeem', 'Juhe')).toBe('W');
    expect(key('Plaat', 'test.untitled')).toBe('U');
    expect(group('Plaat').getAllByText(/^Lisatoiming \d+$/)).toHaveLength(13);
    expect(key('Plaat', 'Plaadi toiming')).toBe('E');
    expect(key('Skeem', 'Skeemi toiming')).toBe('E');
    const activeGroup = activeView === 'board' ? 'Plaat' : 'Skeem';
    expect(row(activeGroup, quick.title)?.textContent).toContain('Plaat ja skeem');
    expect(key(activeGroup, quick.title)).toBe('C');
    expect(dialog.getAllByText(quick.title, { exact: true })).toHaveLength(1);
    expect(row(activeGroup, 'Kontrolli jalga')?.textContent).toContain('Plaat ja skeem');
    expect(key(activeGroup, 'Kontrolli jalga')).toBe('J');
    expect(dialog.getAllByText('Kontrolli jalga', { exact: true })).toHaveLength(1);
    expect(key('Mõõtmine', 'Takistus')).toBe('Alt+2');
    expect(row('Mõõtmine', 'Salvesta')?.textContent).toContain('Väärtuse väljal');
    expect(row('Mõõtmine', 'Piiksub')?.textContent).toContain('Piiksub-nupul');
    expect(group('Mõõtmine').getAllByText('Enter', { exact: true })).toHaveLength(2);
    fireEvent.click(dialog.getByRole('button', { name: 'Sulge' }));
    expect(screen.queryByRole('dialog', help)).toBeNull();
    expect(run).not.toHaveBeenCalled();
    mounted.unmount();
  }
});

test('shortcut_help_ignores_editing_and_dialogs', () => {
  render(
    <>
      <ShortcutHelp registry={new UiRegistry()} activeView="board" />
      <input aria-label="Nimi" />
    </>,
  );
  const field = screen.getByRole('textbox', { name: 'Nimi' });
  field.focus();
  expect(fireEvent.keyDown(field, question)).toBe(true);
  expect(screen.queryByRole('dialog', help)).toBeNull();
  expect(document.activeElement).toBe(field);

  const palette = render(<CommandPalette entries={[]} onClose={vi.fn()} />);
  const search = within(screen.getByRole('dialog', { name: 'Käsud' })).getByRole('combobox');
  fireEvent.keyDown(search, question);
  expect(screen.queryByRole('dialog', help)).toBeNull();
  expect(document.activeElement).toBe(search);
  palette.unmount();

  render(
    <dialog open aria-label="Muu aken">
      <button type="button">Jätka</button>
    </dialog>,
  );
  const button = screen.getByRole('button', { name: 'Jätka' });
  button.focus();
  fireEvent.keyDown(button, question);
  expect(screen.queryByRole('dialog', help)).toBeNull();
  expect(document.activeElement).toBe(button);
});
