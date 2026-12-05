import { et } from '../shell/i18n/et';
import { SHELL_KEYS } from '../shell/keymap';
import { useSessionStore } from '../shell/session-store';
import { useViewStore } from '../shell/view-store';
import type { ToolApi, ToolSpec } from './tools';
import type { OpenMenu } from './use-canvas-context-menu';

export interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  shortcut?: string;
  run(): void;
}

export function paletteEntries(
  tools: readonly ToolSpec[],
  context: OpenMenu | null | undefined,
  api: ToolApi,
): PaletteEntry[] {
  const text = et.commandPalette;
  const entries: PaletteEntry[] = tools.map((tool) => ({
    id: 'tool:' + tool.id,
    group: text.tool,
    label: tool.label,
    shortcut: tool.key,
    run: () => useSessionStore.getState().setToolId(tool.id),
  }));
  if (context) {
    const { selection, at, target } = context;
    const snapshot = api.snapshot();
    for (const item of context.items) {
      const shortcut = item.shortcut;
      entries.push({
        id: 'action:' + item.id,
        group: text.action,
        label: item.label(snapshot, selection),
        shortcut:
          shortcut &&
          `${shortcut.primary ? 'Ctrl+' : ''}${shortcut.shift ? 'Shift+' : ''}${shortcut.key}`,
        run: () => item.run(api, selection, at, target),
      });
    }
  }
  entries.push({
    id: 'view:toggle',
    group: text.view,
    label: text.switchView,
    shortcut: 'Ctrl+' + SHELL_KEYS.view.key,
    run: () => useViewStore.getState().toggleView(),
  });
  return entries;
}

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function searchPaletteEntries(
  entries: readonly PaletteEntry[],
  query: string,
): PaletteEntry[] {
  const term = normalize(query).trim().replace(/\s+/gu, ' ');
  if (!term) return entries.slice(0, 12);
  const words = term.split(' ');
  const prefix: PaletteEntry[] = [];
  const rest: PaletteEntry[] = [];
  for (const entry of entries) {
    const name = normalize(entry.label);
    if (name.startsWith(term)) prefix.push(entry);
    else if (words.every((word) => name.includes(word))) rest.push(entry);
  }
  return [...prefix, ...rest].slice(0, 12);
}
