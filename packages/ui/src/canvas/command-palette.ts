import { et } from '../shell/i18n/et';
import { SHELL_KEYS } from '../shell/keymap';
import { useSessionStore } from '../shell/session-store';
import type { PaletteActionSpec, ShortcutHint, UiRegistry } from '../shell/UiRegistry';
import { useViewStore } from '../shell/view-store';
import type { ToolApi, ToolSpec } from './tools';
import type { OpenMenu } from './use-canvas-context-menu';

type CanvasView = Exclude<ShortcutHint['view'], 'both'>;

export interface PaletteEntry {
  id: string;
  group: string;
  label: string;
  shortcut?: string;
  helpGroup?: ShortcutHint['helpGroup'];
  view?: ShortcutHint['view'];
  run?(): void;
}

export type RunnablePaletteEntry = PaletteEntry &
  Required<Pick<PaletteEntry, 'run' | 'helpGroup' | 'view'>>;

function viewGroup(view: CanvasView) {
  return view === 'board' ? et.shell.viewBoard : et.shell.viewSchematic;
}

function shortcutText(binding: { key: string; primary?: boolean; shift?: boolean | 'any' }) {
  return (binding.primary ? 'Ctrl+' : '') + (binding.shift === true ? 'Shift+' : '') + binding.key;
}

function toolEntry(tool: ToolSpec, view: CanvasView) {
  const shell = tool.id === 'select' || tool.id === 'pan' ? shellEntry(tool.id) : undefined;
  return {
    id: 'tool:' + tool.id,
    label: tool.label,
    shortcut: tool.key,
    group: et.commandPalette.tool,
    view: shell?.view ?? view,
    helpGroup: shell?.helpGroup ?? viewGroup(view),
  };
}

function actionEntry(
  id: string,
  label: string,
  view: CanvasView,
  binding?: { key: string; primary?: boolean; shift?: boolean },
) {
  return {
    id: 'action:' + id,
    label,
    group: et.commandPalette.action,
    view,
    helpGroup: viewGroup(view),
    shortcut: binding && shortcutText(binding),
  };
}

function shellEntry(id: keyof typeof SHELL_KEYS): ShortcutHint {
  const binding = SHELL_KEYS[id];
  return {
    id: shellEntryId(id),
    label: binding.label,
    shortcut: shortcutText(binding),
    helpGroup: 'Kest',
    view: 'view' in binding ? binding.view : 'both',
  };
}

function shellEntryId(id: keyof typeof SHELL_KEYS) {
  if (id === 'view') return 'view:toggle';
  if (id === 'select' || id === 'pan') return 'tool:' + id;
  return 'shell:' + id;
}

export function paletteEntries(
  tools: readonly ToolSpec[],
  context: OpenMenu | null | undefined,
  api: ToolApi,
  view: CanvasView = 'board',
  actions: readonly PaletteActionSpec[] = [],
): RunnablePaletteEntry[] {
  const entries: RunnablePaletteEntry[] = tools.map((tool) => ({
    ...toolEntry(tool, view),
    run: () => useSessionStore.getState().setToolId(tool.id),
  }));
  const snapshot = api.snapshot();
  for (const action of actions) {
    entries.push({
      ...actionEntry(action.id, action.label(snapshot), view),
      id: 'palette-action:' + action.id,
      view: 'both',
      run: () => action.run(api),
    });
  }
  if (context) {
    const { selection, at, target } = context;
    for (const item of context.items) {
      entries.push({
        ...actionEntry(item.id, item.label(snapshot, selection), view, item.shortcut),
        run: () => item.run(api, selection, at, target),
      });
    }
  }
  entries.push({
    ...shellEntry('view'),
    group: et.commandPalette.view,
    run: () => useViewStore.getState().toggleView(),
  });
  return entries;
}

export function shortcutHelpEntries(registry: UiRegistry, activeView: CanvasView): ShortcutHint[] {
  const entries = new Map<string, ShortcutHint>();
  function add(entry: Omit<ShortcutHint, 'shortcut'> & { shortcut?: string }) {
    if (!entry.shortcut) return;
    const key = JSON.stringify([entry.id, entry.shortcut, entry.condition]);
    const prior = entries.get(key);
    const view = prior && prior.view !== entry.view ? 'both' : entry.view;
    const perView =
      entry.helpGroup === et.shell.viewBoard || entry.helpGroup === et.shell.viewSchematic;
    const helpGroup = view === 'both' && perView ? viewGroup(activeView) : entry.helpGroup;
    entries.set(key, { ...entry, shortcut: entry.shortcut, view, helpGroup });
  }
  for (const id of Object.keys(SHELL_KEYS) as (keyof typeof SHELL_KEYS)[]) add(shellEntry(id));
  function addView(view: CanvasView, tools: ToolSpec[], keys: ReturnType<UiRegistry['keys']>) {
    for (const tool of tools) add(toolEntry(tool, view));
    for (const key of keys) add(actionEntry(key.id, key.title?.trim() || key.id, view, key));
  }
  addView('board', registry.tools(), registry.keys());
  addView('schematic', registry.schematicTools(), registry.schematicKeys());
  for (const hint of registry.shortcutHints()) add(hint);
  return [...entries.values()];
}

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

export function searchPaletteEntries<T extends PaletteEntry>(
  entries: readonly T[],
  query: string,
): T[] {
  const term = normalize(query).trim().replace(/\s+/gu, ' ');
  if (!term) return entries.slice(0, 12);
  const words = term.split(' ');
  const prefix: T[] = [];
  const rest: T[] = [];
  for (const entry of entries) {
    const name = normalize(entry.label);
    if (name.startsWith(term)) prefix.push(entry);
    else if (words.every((word) => name.includes(word))) rest.push(entry);
  }
  return [...prefix, ...rest].slice(0, 12);
}
