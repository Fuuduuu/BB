import { newBoardDoc } from '../../../domain/src/doc';
import { expect, test, vi } from 'vitest';
import { et } from '../shell/i18n/et';
import type { ContextMenuItemSpec } from '../shell/UiRegistry';
import { paletteEntries, searchPaletteEntries, type PaletteEntry } from './command-palette';
import { createHitIndex } from './hit-index';
import { createPanToolSpec } from './PanTool';
import type { ToolApi } from './tools';
import { keyboardMenuContext } from './use-canvas-context-menu';

test('command_palette_search_ignores_case_and_diacritics', () => {
  const entries = [
    'Valikut pööra +90°',
    'Pööra +90°',
    'Pööra −90°',
    'Ühenda võrguga…',
    'Näita šablooni',
  ].map((label): PaletteEntry => ({ id: label, label, group: 'Toiming', run: vi.fn() }));
  const labels = (query: string) =>
    searchPaletteEntries(entries, query).map((entry) => entry.label);
  expect(labels('poora')).toEqual(['Pööra +90°', 'Pööra −90°', 'Valikut pööra +90°']);
  expect(labels('UHENDA')).toEqual(['Ühenda võrguga…']);
  expect(labels(' +90   pooRA ')).toEqual(['Valikut pööra +90°', 'Pööra +90°']);
  expect(labels('naita sablooni')).toEqual(['Näita šablooni']);
  expect(labels('poora jalg')).toEqual([]);
  const many = Array.from({ length: 14 }, (_, i) => ({ ...entries[0]!, id: String(i) }));
  expect(searchPaletteEntries(many, '')).toEqual(many.slice(0, 12));
});

test('command_palette_lists_tools_actions_and_view_in_context', () => {
  const api: ToolApi = {
    execute: vi.fn(),
    select: vi.fn(),
    setPreview: vi.fn(),
    hitIndex: createHitIndex([]),
    sceneTransform: () => 'none',
    snapshot: () => ({
      doc: newBoardDoc('Plaat'),
      rev: 0,
      sessionId: 'test',
      derived: {
        unplacedBoard: [],
        unplacedSchematic: [],
        pinReadings: {},
        measurementVerdicts: {},
      },
      history: { canUndo: false, canRedo: false },
    }),
  };
  const component = { kind: 'component', id: 'cmp_u1' };
  const selected = { items: [component] };
  const run = vi.fn(() => true);
  const rotate: ContextMenuItemSpec = {
    id: 'rotate',
    order: 0,
    appliesTo: ['component'],
    label: () => 'Pööra',
    shortcut: { key: 'R' },
    run,
  };
  const contextMenu = (kind: string) =>
    kind === 'component' ? [rotate, { ...rotate, id: 'unavailable', available: () => false }] : [];
  const at = { x: 5, y: 7 };
  const position = () => ({ at, screen: { x: 50, y: 70 } });
  const tool = createPanToolSpec(vi.fn());
  const entries = (toolId: string, selection: typeof selected) =>
    paletteEntries(
      [tool],
      keyboardMenuContext({ toolId, selection }, contextMenu, api.snapshot(), position),
      api,
    );
  const groups = et.commandPalette;
  const available = entries('select', selected);
  expect(available.map(({ group, label, shortcut }) => [group, label, shortcut])).toEqual([
    [groups.tool, tool.label, tool.key],
    [groups.action, 'Pööra', 'R'],
    [groups.view, groups.switchView, 'Ctrl+Tab'],
  ]);
  available[1]!.run();
  expect(run).toHaveBeenCalledWith(api, selected, at, component);
  expect(entries('select', { items: [] }).map(({ group }) => group)).toEqual([
    groups.tool,
    groups.view,
  ]);
  expect(entries('pan', selected).map(({ group }) => group)).toEqual([groups.tool, groups.view]);
});
