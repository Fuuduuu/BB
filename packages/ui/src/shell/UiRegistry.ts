import type { ParamsOf, Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import type { ReactNode } from 'react';
import type { HudSpec } from '../canvas/CanvasHud';
import type { LayerSpec, ToolApi, ToolSpec } from '../canvas/tools';
import type { Selection, SelectionItem } from './session-store';
import { isShellShortcut } from './keymap';

export interface SlotSpec {
  id: string;
  order?: number;
  render(): ReactNode;
}

export interface PanelSpec extends SlotSpec {
  title: string;
  summary?(snapshot: Snapshot): string | null;
}

export interface KeySpec {
  id: string;
  title?: string;
  key: string;
  shift?: boolean;
  primary?: boolean;
  repeat?: boolean;
  run(api: ToolApi, selection: Selection): boolean;
}

export interface ContextMenuItemSpec {
  id: string;
  appliesTo: string[];
  order: number;
  label(snapshot: Snapshot, selection: Selection): string;
  available?(snapshot: Snapshot, selection: Selection, at?: Vec2): boolean;
  shortcut?: { key: string; shift?: boolean; primary?: boolean };
  run(api: ToolApi, selection: Selection, at: Vec2, target?: SelectionItem): boolean;
}

export interface PaletteActionSpec {
  id: string;
  label(snapshot: Snapshot): string;
  run(api: ToolApi): void;
}

export interface ContextSectionSpec {
  id: string;
  order: number;
  appliesTo: string[];
  render(props: { selection: Selection }): ReactNode;
}

export interface PinnedSpec {
  id: string;
  order: number;
  placement?: 'aboveTabs' | 'selected';
  useVisible(): boolean;
  render(): ReactNode;
}

export type MoveRef = ParamsOf<'items.translate'>['items'][number];

export type SelectionFrame = { min: Vec2; max: Vec2 };

export interface SelectionKindSpec {
  kind: SelectionItem['kind'];
  label(snapshot: Snapshot, item: SelectionItem): string | null;
  exists(snapshot: Snapshot, item: SelectionItem): boolean;
  /** Viide, mida `items.translate` liigutab. `null` tähistab liikumatut objekti. */
  moveRef?(snapshot: Snapshot, item: SelectionItem): MoveRef | null;
  inFrame?(snapshot: Snapshot, frame: SelectionFrame): SelectionItem[];
  schematicMoveRef?(snapshot: Snapshot, item: SelectionItem): MoveRef | null;
  schematicInFrame?(snapshot: Snapshot, frame: SelectionFrame): SelectionItem[];
  deleteId?(snapshot: Snapshot, item: SelectionItem): string | null;
}

export interface ShortcutHint {
  id: string;
  label: string;
  shortcut: string;
  helpGroup: 'Kest' | 'Plaat' | 'Skeem' | 'Mõõtmine';
  view: 'board' | 'schematic' | 'both';
  condition?: string;
}

export interface UiModule {
  id: string;
  title: string;
  navigatorTabs?: PanelSpec[];
  contextSections?: ContextSectionSpec[];
  contextPinned?: PinnedSpec[];
  selectionKinds?: SelectionKindSpec[];
  topBar?: SlotSpec[];
  bottomBar?: SlotSpec[];
  canvasLayers?: LayerSpec[];
  schematicLayers?: LayerSpec[];
  canvasHuds?: HudSpec[];
  schematicHuds?: HudSpec[];
  tools?: ToolSpec[];
  keys?: KeySpec[];
  shortcutHints?: ShortcutHint[];
  paletteActions?: PaletteActionSpec[];
  contextMenu?: ContextMenuItemSpec[];
  schematicTools?: ToolSpec[];
  schematicKeys?: KeySpec[];
  schematicContextMenu?: ContextMenuItemSpec[];
  onSessionReset?(): void;
}

function copyModule(module: UiModule): UiModule {
  return {
    ...module,
    navigatorTabs: module.navigatorTabs?.map((item) => ({ ...item })),
    contextSections: module.contextSections?.map((item) => ({
      ...item,
      appliesTo: [...item.appliesTo],
    })),
    contextPinned: module.contextPinned?.map((item) => ({ ...item })),
    selectionKinds: module.selectionKinds?.map((item) => ({ ...item })),
    topBar: module.topBar?.map((item) => ({ ...item })),
    bottomBar: module.bottomBar?.map((item) => ({ ...item })),
    canvasLayers: module.canvasLayers?.map((item) => ({ ...item })),
    schematicLayers: module.schematicLayers?.map((item) => ({ ...item })),
    canvasHuds: module.canvasHuds?.map((item) => ({ ...item })),
    schematicHuds: module.schematicHuds?.map((item) => ({ ...item })),
    tools: module.tools?.map((item) => ({ ...item })),
    keys: module.keys?.map((item) => ({ ...item })),
    shortcutHints: module.shortcutHints?.map((item) => ({ ...item })),
    paletteActions: module.paletteActions?.map((item) => ({ ...item })),
    contextMenu: copyMenu(module.contextMenu),
    schematicTools: module.schematicTools?.map((item) => ({ ...item })),
    schematicKeys: module.schematicKeys?.map((item) => ({ ...item })),
    schematicContextMenu: copyMenu(module.schematicContextMenu),
  };
}

function copyMenu(menu: ContextMenuItemSpec[] | undefined): ContextMenuItemSpec[] | undefined {
  return menu?.map((item) => ({
    ...item,
    appliesTo: [...item.appliesTo],
    shortcut: item.shortcut && { ...item.shortcut },
  }));
}

function ordered<T extends { order?: number }>(items: T[]): T[] {
  return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function uniqueIds(items: { id: string }[], kind: string): void {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (!id.trim()) throw new Error(`Empty ${kind} id`);
    if (seen.has(id)) throw new Error(`Duplicate ${kind} id: ${id}`);
    seen.add(id);
  }
}

function validateBindings(
  modules: UiModule[],
  toolSlot: 'tools' | 'schematicTools',
  keySlot: 'keys' | 'schematicKeys',
): void {
  const moduleTools = modules.flatMap((module) => module[toolSlot] ?? []);
  const keys = modules.flatMap((module) => module[keySlot] ?? []);
  const tools = [{ id: 'select', key: undefined }, { id: 'pan', key: undefined }, ...moduleTools];
  uniqueIds(tools, toolSlot);
  uniqueIds(keys, keySlot);
  for (const shortcut of modules.flatMap((module) => [
    ...(module[toolSlot] ?? []),
    ...(module[keySlot] ?? []),
  ])) {
    if (
      shortcut.key !== undefined &&
      isShellShortcut(
        'primary' in shortcut && shortcut.primary ? 'Ctrl+' + shortcut.key : shortcut.key,
        'shift' in shortcut && shortcut.shift === true,
      )
    ) {
      throw new Error(`Reserved shell keyboard shortcut: ${shortcut.key}`);
    }
  }
  uniqueIds(
    [
      ...tools.flatMap(({ key }) => (key === undefined ? [] : [{ id: key.toLowerCase() }])),
      ...keys.map(({ key, primary, shift }) => ({
        id: `${primary ? 'Ctrl+' : ''}${shift ? 'Shift+' : ''}${key.toLowerCase()}`,
      })),
    ],
    'keyboard shortcut',
  );
}

export class UiRegistry {
  private readonly registered: UiModule[] = [];
  private readonly selectionKinds = new Map<SelectionItem['kind'], SelectionKindSpec>();

  constructor(modules: UiModule[] = []) {
    for (const module of modules) this.register(module);
  }

  register(module: UiModule): void {
    const added = copyModule(module);
    const candidate = [...this.registered, added];
    uniqueIds(candidate, 'module');
    for (const slot of [
      'navigatorTabs',
      'contextSections',
      'contextPinned',
      'topBar',
      'bottomBar',
      'canvasLayers',
      'schematicLayers',
      'canvasHuds',
      'schematicHuds',
      'paletteActions',
      'contextMenu',
      'schematicContextMenu',
    ] as const) {
      uniqueIds(
        candidate.flatMap<{ id: string }>((item) => item[slot] ?? []),
        slot,
      );
    }
    uniqueIds(
      candidate.flatMap(({ selectionKinds }) =>
        (selectionKinds ?? []).map(({ kind }) => ({ id: kind })),
      ),
      'selectionKinds',
    );
    validateBindings(candidate, 'tools', 'keys');
    validateBindings(candidate, 'schematicTools', 'schematicKeys');
    this.registered.push(added);
    for (const kind of added.selectionKinds ?? []) this.selectionKinds.set(kind.kind, kind);
  }

  modules(): UiModule[] {
    return this.registered.map(copyModule);
  }
  navigatorTabs(): PanelSpec[] {
    return ordered(this.modules().flatMap((module) => module.navigatorTabs ?? []));
  }
  contextSections(selection: Selection): ContextSectionSpec[] {
    if (selection.items.length === 0) return [];
    return ordered(
      this.modules()
        .flatMap((module) => module.contextSections ?? [])
        .filter((section) => selection.items.every(({ kind }) => section.appliesTo.includes(kind))),
    );
  }
  contextPinned(): PinnedSpec[] {
    return ordered(this.modules().flatMap((module) => module.contextPinned ?? []));
  }
  contextMenu(kind: string): ContextMenuItemSpec[] {
    return this.menuItems(kind, 'contextMenu');
  }
  schematicContextMenu(kind: string): ContextMenuItemSpec[] {
    return this.menuItems(kind, 'schematicContextMenu');
  }
  private menuItems(
    kind: string,
    slot: 'contextMenu' | 'schematicContextMenu',
  ): ContextMenuItemSpec[] {
    return ordered(
      this.modules()
        .flatMap((module) => module[slot] ?? [])
        .filter((item) => item.appliesTo.includes(kind)),
    );
  }
  selectionLabel(snapshot: Snapshot, selection: Selection): string | null {
    const [item] = selection.items;
    if (selection.items.length !== 1 || !item) return null;
    return this.selectionKinds.get(item.kind)?.label(snapshot, item) ?? null;
  }
  validSelection(snapshot: Snapshot, selection: Selection): Selection {
    const items = selection.items.filter(
      (item) => this.selectionKinds.get(item.kind)?.exists(snapshot, item) !== false,
    );
    return items.length === selection.items.length ? selection : { items };
  }
  moveRefs(snapshot: Snapshot, items: readonly SelectionItem[]): MoveRef[] {
    return this.collectMoveRefs(snapshot, items, 'moveRef');
  }
  schematicMoveRefs(snapshot: Snapshot, items: readonly SelectionItem[]): MoveRef[] {
    return this.collectMoveRefs(snapshot, items, 'schematicMoveRef');
  }
  private collectMoveRefs(
    snapshot: Snapshot,
    items: readonly SelectionItem[],
    method: 'moveRef' | 'schematicMoveRef',
  ): MoveRef[] {
    const seen = new Set<string>();
    const refs: MoveRef[] = [];
    for (const item of items) {
      const ref = this.selectionKinds.get(item.kind)?.[method]?.(snapshot, item);
      if (!ref) continue;
      const key = `${ref.kind}:${ref.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      refs.push(ref);
    }
    return refs;
  }
  itemsInFrame(snapshot: Snapshot, frame: SelectionFrame): SelectionItem[] {
    return this.collectItemsInFrame(snapshot, frame, 'inFrame');
  }
  schematicItemsInFrame(snapshot: Snapshot, frame: SelectionFrame): SelectionItem[] {
    return this.collectItemsInFrame(snapshot, frame, 'schematicInFrame');
  }
  private collectItemsInFrame(
    snapshot: Snapshot,
    frame: SelectionFrame,
    method: 'inFrame' | 'schematicInFrame',
  ): SelectionItem[] {
    const seen = new Set<string>();
    const items: SelectionItem[] = [];
    for (const kind of this.selectionKinds.values()) {
      for (const item of kind[method]?.(snapshot, frame) ?? []) {
        const key = JSON.stringify([item.kind, item.id, item.componentId]);
        if (seen.has(key)) continue;
        seen.add(key);
        items.push(item);
      }
    }
    return items;
  }
  deleteIds(snapshot: Snapshot, items: readonly SelectionItem[]): string[] {
    const ids = new Set<string>();
    for (const item of items) {
      const id = this.selectionKinds.get(item.kind)?.deleteId?.(snapshot, item);
      if (id != null) ids.add(id);
    }
    return [...ids];
  }
  topBar(): SlotSpec[] {
    return ordered(this.modules().flatMap((module) => module.topBar ?? []));
  }
  bottomBar(): SlotSpec[] {
    return ordered(this.modules().flatMap((module) => module.bottomBar ?? []));
  }
  canvasLayers(): LayerSpec[] {
    return this.modules()
      .flatMap((module) => module.canvasLayers ?? [])
      .sort((a, b) => a.z - b.z);
  }
  schematicLayers(): LayerSpec[] {
    return this.modules()
      .flatMap((module) => module.schematicLayers ?? [])
      .sort((a, b) => a.z - b.z);
  }
  canvasHuds(): HudSpec[] {
    return this.modules().flatMap((module) => module.canvasHuds ?? []);
  }
  schematicHuds(): HudSpec[] {
    return this.modules().flatMap((module) => module.schematicHuds ?? []);
  }
  tools(): ToolSpec[] {
    return this.modules().flatMap((module) => module.tools ?? []);
  }
  keys(): KeySpec[] {
    return this.modules().flatMap((module) => module.keys ?? []);
  }
  schematicTools(): ToolSpec[] {
    return this.modules().flatMap((module) => module.schematicTools ?? []);
  }
  schematicKeys(): KeySpec[] {
    return this.modules().flatMap((module) => module.schematicKeys ?? []);
  }
  shortcutHints(): ShortcutHint[] {
    return this.modules().flatMap((module) => module.shortcutHints ?? []);
  }
  paletteActions(): PaletteActionSpec[] {
    return this.modules().flatMap((module) => module.paletteActions ?? []);
  }
  resetSession(): void {
    for (const module of this.registered) module.onSessionReset?.();
  }
}
