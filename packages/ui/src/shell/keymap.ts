import { et } from './i18n/et';
import { useViewStore } from './view-store';

export interface HistoryActions {
  undo(): void;
  redo(): void;
}

interface ShellKey {
  key: string;
  primary?: boolean;
  shift?: boolean | 'any';
  alt?: boolean | 'any';
}

export const SHELL_KEYS = {
  cancel: { key: 'Escape', shift: 'any', alt: 'any', label: et.common.cancel },
  navigator: { key: 'N', label: et.shell.togglePanel },
  context: { key: 'O', label: et.shell.selectedTab },
  view: { key: 'Tab', primary: true, shift: 'any', label: et.commandPalette.switchView },
  shortcutHelp: { key: '?', shift: 'any', label: et.shortcutHelp.title },
  commandPalette: { key: 'K', primary: true, label: et.commandPalette.title },
  undo: { key: 'Z', primary: true, label: et.shell.undo },
  redo: { key: 'Y', primary: true, label: et.shell.redo },
  redoShift: { key: 'Z', primary: true, shift: true, label: et.shell.redo },
  select: { key: 'V', label: et.shell.selectTool },
  pan: { key: 'H', label: et.shell.panTool },
  temporaryPan: { key: ' ', shift: 'any', label: et.shortcutHelp.temporaryPan },
  photoPeek: { key: 'S', label: et.shortcutHelp.photoPeek, view: 'board' },
  contextMenu: { key: 'F10', shift: true, label: et.shell.contextMenu },
  contextMenuKey: { key: 'ContextMenu', label: et.shell.contextMenu },
  nudgeLeft: { key: 'ArrowLeft', shift: 'any', label: et.shortcutHelp.nudgeLeft },
  nudgeRight: { key: 'ArrowRight', shift: 'any', label: et.shortcutHelp.nudgeRight },
  delete: { key: 'Delete', label: et.shortcutHelp.delete },
  nudgeUp: { key: 'ArrowUp', shift: 'any', label: et.shortcutHelp.nudgeUp },
  nudgeDown: { key: 'ArrowDown', shift: 'any', label: et.shortcutHelp.nudgeDown },
} as const satisfies Record<string, ShellKey & { label: string; view?: 'board' | 'schematic' }>;

type KeyEvent = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'> &
  Partial<Pick<KeyboardEvent, 'getModifierState'>>;

export function matchesShellKey(event: KeyEvent, binding: ShellKey): boolean {
  if ((event.ctrlKey && event.altKey) || event.getModifierState?.('AltGraph')) return false;
  return (
    event.key.toLowerCase() === binding.key.toLowerCase() &&
    Boolean(event.ctrlKey || event.metaKey) === (binding.primary ?? false) &&
    (binding.shift === 'any' || event.shiftKey === (binding.shift ?? false)) &&
    (binding.alt === 'any' || event.altKey === (binding.alt ?? false))
  );
}

export function isShellShortcut(key: string, shift = false): boolean {
  const parts = key.split('+');
  const modifiers = parts.slice(0, -1).map((part) => part.toLowerCase());
  const event = {
    key: parts[parts.length - 1]!,
    ctrlKey: modifiers.includes('ctrl'),
    metaKey: modifiers.includes('meta'),
    altKey: modifiers.includes('alt'),
    shiftKey: shift || modifiers.includes('shift'),
  };
  return Object.values(SHELL_KEYS).some((binding) => matchesShellKey(event, binding));
}

export function isEditing(event: KeyboardEvent): boolean {
  for (const node of event.composedPath()) {
    if (!(node instanceof Element)) continue;
    if (node.matches('dialog[open], [role="dialog"][aria-modal="true"]')) return true;
    if (node.matches('input, textarea, select')) return true;
    const editor = node.closest('[contenteditable]');
    if (editor !== null) return editor.getAttribute('contenteditable')?.toLowerCase() !== 'false';
  }
  return false;
}

export function bindHistoryKeys(target: Window, actions: HistoryActions): () => void {
  const listener = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || isEditing(event)) return;
    if (matchesShellKey(event, SHELL_KEYS.undo)) {
      event.preventDefault();
      actions.undo();
    } else if (
      matchesShellKey(event, SHELL_KEYS.redo) ||
      matchesShellKey(event, SHELL_KEYS.redoShift)
    ) {
      event.preventDefault();
      actions.redo();
    }
  };
  target.addEventListener('keydown', listener);
  return () => target.removeEventListener('keydown', listener);
}

export function bindPanelKeys(
  target: Window,
  actions: { navigator(): void; context(): void },
): () => void {
  const listener = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.repeat || isEditing(event)) return;
    if (matchesShellKey(event, SHELL_KEYS.view)) {
      event.preventDefault();
      useViewStore.getState().toggleView();
      return;
    }
    const navigator = matchesShellKey(event, SHELL_KEYS.navigator);
    if (!navigator && !matchesShellKey(event, SHELL_KEYS.context)) return;
    event.preventDefault();
    if (navigator) actions.navigator();
    else actions.context();
  };
  target.addEventListener('keydown', listener);
  return () => target.removeEventListener('keydown', listener);
}
