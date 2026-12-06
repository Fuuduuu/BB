// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { EngineProvider, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { endKey, schematicEndpoints, schematicPath } from '@pcbk/domain/rules';
import { AppShell, Canvas, UiRegistry, useSessionStore, useViewStore } from '@pcbk/ui';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import type { AddComponentParams } from '../contract';
import { idGenerator, setup, setupWithAllFeatures } from '../../__tests__/helpers';
import { ChangeFootprint } from './ChangeFootprint';
import { createComponentsUi } from './index';

const view = { zoom: 1, pan: { x: 0, y: 0 } };
const board = { footprint: 'chip', center: { x: 100, y: 100 } };

function component(id: string, ref: string, placed = true): AddComponentParams {
  return {
    id,
    ref,
    kind: 'resistor',
    pins: [
      { id: '1', uid: `pin_${id}_1` },
      { id: '2', uid: `pin_${id}_2` },
    ],
    board: placed ? board : undefined,
  };
}

function mount(components: AddComponentParams[] = [component('cmp_a', 'R1')]) {
  const { engine, host } = setup();
  for (const params of components) expect(engine.execute('components.add', params).ok).toBe(true);
  host.drainJournal();
  const registry = new UiRegistry([createComponentsUi(idGenerator())]);
  const layers = registry.canvasLayers();
  const tools = registry.tools();
  const keys = registry.keys();
  const noop = () => {};
  function Board() {
    const snapshot = useSnapshot((value) => value);
    return (
      <Canvas
        layers={layers}
        tools={tools}
        keys={keys}
        sceneTransform="none"
        view={view}
        onViewChange={noop}
        snapshot={snapshot}
        execute={engine.execute}
      />
    );
  }
  const mounted = render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <AppShell
        registry={registry}
        canvas={<Board />}
        onRetrySave={noop}
        onSaveElsewhere={noop}
        onCopyAndReload={noop}
        onExportDiagnostics={noop}
      />
    </EngineProvider>,
  );
  return { engine, host, canvas: mounted.container.querySelector('[data-view]')!.closest('svg')! };
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
});

function select(ref: string) {
  fireEvent.click(screen.getByRole('button', { name: `Vali ${ref}` }));
  fireEvent.click(screen.getByRole('tab', { name: 'Valitud' }));
}

test('navigator_tab_components_opens_placed_filter', () => {
  useViewStore.getState().setNavigatorTab('components');
  mount([component('cmp_a', 'R10'), component('cmp_b', 'R2'), component('cmp_c', 'R3', false)]);
  expect(screen.getByRole('tab', { name: 'Komponendid', selected: true }).id).toBe(
    'pcbk-tab-components',
  );
  const pane = screen.getByRole('tabpanel', { name: 'Komponendid' });
  expect(within(pane).getByRole('radio', { name: 'Plaadil (2)', checked: true })).toBeTruthy();
  expect(
    within(pane)
      .getAllByRole('button', { name: /^Vali / })
      .map((button) => button.getAttribute('aria-label')),
  ).toEqual(['Vali R2', 'Vali R10']);
  expect(within(pane).getByRole('radio', { name: 'Paigutamata (1)' })).toBeTruthy();
});

test('rotate_and_flip_keys_dispatch_commands', () => {
  const { canvas, engine, host } = mount();
  select('R1');
  fireEvent.keyDown(canvas, { key: 'r' });
  expect(engine.snapshot().doc.components[0]?.board?.rotationDeg).toBe(90);
  fireEvent.keyDown(canvas, { key: 'R', shiftKey: true });
  expect(engine.snapshot().doc.components[0]?.board?.rotationDeg).toBe(0);
  fireEvent.keyDown(canvas, { key: 'f' });
  expect(engine.snapshot().doc.components[0]?.board?.side).toBe('bottom');
  expect(host.drainJournal().map((row) => row.commandId)).toEqual([
    'components.rotate',
    'components.rotate',
    'components.flipSide',
  ]);
});

test('held_rotate_key_rotates_once', () => {
  const { canvas, engine, host } = mount();
  select('R1');
  expect(fireEvent.keyDown(canvas, { key: 'r' })).toBe(false);
  expect(fireEvent.keyDown(canvas, { key: 'r', repeat: true })).toBe(false);
  expect(fireEvent.keyDown(canvas, { key: 'r', repeat: true })).toBe(false);
  fireEvent.keyUp(canvas, { key: 'r' });
  expect(engine.snapshot().doc.components[0]?.board?.rotationDeg).toBe(90);
  expect(host.drainJournal().map((row) => row.commandId)).toEqual(['components.rotate']);
});

test('placement_section_buttons_dispatch_commands', () => {
  const { engine, host } = mount();
  select('R1');
  expect(screen.getByRole('heading', { name: 'Korpus ja asend' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pööra +90°' }));
  expect(engine.snapshot().doc.components[0]?.board?.rotationDeg).toBe(90);
  fireEvent.click(screen.getByRole('button', { name: 'Pööra −90°' }));
  expect(engine.snapshot().doc.components[0]?.board?.rotationDeg).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Teisele poolele' }));
  expect(engine.snapshot().doc.components[0]?.board?.side).toBe('bottom');
  expect(host.drainJournal().map((row) => row.commandId)).toEqual([
    'components.rotate',
    'components.rotate',
    'components.flipSide',
  ]);
});

test('scale_fields_accept_decimal_comma', () => {
  const { engine, host } = mount();
  select('R1');
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Mõõtkava X' });
  field.focus();
  fireEvent.change(field, { target: { value: '1,25' } });
  expect(engine.snapshot().doc.components[0]?.board?.scaleX).toBe(1);
  fireEvent.keyDown(field, { key: 'Enter' });

  expect(engine.snapshot().doc.components[0]?.board).toMatchObject({ scaleX: 1.25, scaleY: 1 });
  expect(host.drainJournal().map((row) => row.commandId)).toEqual(['components.setScale']);
  expect(field.value).toBe('1,25');
});

test('scale_field_commits_on_focus_exit', () => {
  const { engine, host } = mount();
  select('R1');
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Mõõtkava Y' });
  fireEvent.change(field, { target: { value: '2.5' } });
  fireEvent.blur(field);

  expect(engine.snapshot().doc.components[0]?.board).toMatchObject({ scaleX: 1, scaleY: 2.5 });
  expect(host.drainJournal().map((row) => row.commandId)).toEqual(['components.setScale']);
  expect(field.value).toBe('2,5');
});

test.each(['', '1,2,3'])('scale_field_restores_previous_value_for_invalid_input (%j)', (value) => {
  const { engine, host } = mount();
  select('R1');
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Mõõtkava X' });
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);

  expect(engine.snapshot().doc.components[0]?.board?.scaleX).toBe(1);
  expect(host.drainJournal()).toEqual([]);
  expect(field.value).toBe('1');
});

test.each([
  ['-1', 0.2, '0,2'],
  ['0,01', 0.2, '0,2'],
  ['6', 5, '5'],
])('scale_clamped_to_schema_limits (field %s)', (value, scaleX, displayed) => {
  const { engine, host } = mount();
  select('R1');
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Mõõtkava X' });
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);

  expect(engine.snapshot().doc.components[0]?.board).toMatchObject({ scaleX, scaleY: 1 });
  expect(host.drainJournal().map((row) => row.commandId)).toEqual(['components.setScale']);
  expect(field.value).toBe(displayed);
});

test('remove_from_board_moves_component_to_unplaced', () => {
  const { engine, host } = mount();
  const original = engine.snapshot().doc.components[0]!;
  select('R1');
  fireEvent.click(screen.getByRole('button', { name: 'Eemalda paigutus plaadilt' }));
  expect(engine.snapshot().doc.components[0]?.board).toBeUndefined();
  expect(engine.snapshot().doc.components[0]?.pins).toEqual(original.pins);
  expect(useSessionStore.getState().selection.items).toEqual([{ kind: 'component', id: 'cmp_a' }]);
  expect(screen.queryByRole('heading', { name: 'Korpus ja asend' })).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: 'Plaat' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Paigutamata (1)' }));
  expect(screen.getByRole('button', { name: 'Vali R1' })).toBeTruthy();
  expect(host.drainJournal().map((row) => row.commandId)).toEqual(['components.removeFromBoard']);
});

function drawnConnections(footprint: 'chip' | 'area' = 'chip') {
  const doc = newBoardDoc('Paigutuse ja joonise katse');
  for (const [id, ref, x, y] of [
    ['cmp_a', 'U1', 18, 19],
    ['cmp_b', 'U2', 54, 32],
  ] as const) {
    doc.components.push({
      id,
      ref,
      kind: 'ic',
      marking: '',
      value: '',
      note: '',
      identified: true,
      dnp: false,
      pins: [
        { id: '1', uid: `pin_${id}_1`, nc: false },
        { id: '2', uid: `pin_${id}_2`, nc: false },
      ],
      board: {
        footprint,
        params: footprint === 'chip' ? { size: '0805' } : { w: 12, h: 8 },
        center: { x: 10 * x, y: 10 * y },
        side: 'top',
        rotationDeg: 0,
        scaleX: 1,
        scaleY: 1,
        customPads: {},
      },
      schematic: { symbol: 'box', at: { x, y }, rot: 0, mirror: false },
    });
  }
  const a = { pin: { c: 'cmp_a', p: '2' } };
  const b = { pin: { c: 'cmp_b', p: '1' } };
  const positions = schematicEndpoints(doc);
  const start = positions.get(endKey(a))!;
  const end = positions.get(endKey(b))!;
  const y = start.y + 6;
  const waypoints = [
    { x: start.x, y },
    { x: end.x, y },
  ];
  const boardDrawing = { kind: 'trace', layer: 'top', widthMm: 0.4, waypoints: [] } as const;
  doc.connections.push({
    id: 'con_both_views',
    a,
    b,
    basis: 'visual',
    ...(footprint === 'chip' && { board: { ...boardDrawing, waypoints: [{ x: 280, y: 220 }] } }),
    schematic: { waypoints },
  });
  return setupWithAllFeatures(doc);
}

function expectDrawingUndo(
  { engine, host }: ReturnType<typeof drawnConnections>,
  before: Snapshot,
  command: string,
) {
  const journal = host.drainJournal().map(({ commandId }) => commandId);
  expect.soft(journal, command).toEqual([command]);
  expect.soft(engine.undo().ok, command).toBe(true);
  const undone = engine.snapshot();
  expect.soft(undone.doc, command).toEqual({ ...before.doc, rev: undone.rev });
  expect.soft(undone.history.canUndo, command).toBe(false);
}

test('placement_and_pin_edits_keep_drawings_consistent', () => {
  for (const [command, removedView, retainedView] of [
    ['components.removeFromBoard', 'board', 'schematic'],
    ['schematic.remove', 'schematic', 'board'],
  ] as const) {
    const project = drawnConnections();
    const before = project.engine.snapshot();
    const connection = before.doc.connections[0]!;
    expect(project.engine.execute(command, { ids: ['cmp_a'] }).ok, command).toBe(true);
    const after = project.engine.snapshot();
    expect.soft(after.doc.components[0]?.[removedView], command).toBeUndefined();
    const remaining = { ...connection };
    delete remaining[removedView];
    expect.soft(after.doc.connections, command).toEqual([remaining]);
    expect
      .soft(after.doc.components[0]?.[retainedView], command)
      .toEqual(before.doc.components[0]?.[retainedView]);
    expectDrawingUndo(project, before, command);
  }

  const project = drawnConnections();
  const before = project.engine.snapshot();
  const dialog = HTMLDialogElement.prototype;
  const methods = ['showModal', 'close'] as const;
  const originals = Object.getOwnPropertyDescriptors(dialog);
  for (const name of methods) {
    Object.defineProperty(dialog, name, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = name === 'showModal';
      },
    });
  }
  try {
    render(
      <EngineProvider engine={project.engine} projects={new FakeProjects()}>
        <ChangeFootprint id="cmp_a" ids={idGenerator()} onClose={() => {}} />
      </EngineProvider>,
    );
    const editor = within(screen.getByRole('region', { name: 'Korpuse valik' }));
    fireEvent.change(editor.getByRole('combobox', { name: 'Vali korpus' }), {
      target: { value: 'unknown' },
    });
    const swap = () => fireEvent.click(editor.getByRole('button', { name: 'Vaheta korpus' }));
    swap();
    const warning = screen.queryByRole('dialog', { name: 'Korpuse vahetus' });
    expect.soft(warning, 'area warns about the drawn trace').not.toBeNull();
    expect.soft(project.engine.snapshot(), 'area must await confirmation').toBe(before);
    expect.soft(project.host.drainJournal(), 'area warning cannot record a command').toEqual([]);
    if (warning) {
      const notice =
        'Uuel korpusel pole padjandeid. Kaob 1 raja joonis. Jalad ja ühendused jäävad alles.';
      expect.soft(warning.textContent).toContain(notice);
      fireEvent.click(within(warning).getByRole('button', { name: 'Loobu' }));
      expect.soft(project.engine.snapshot(), 'area cancellation').toBe(before);
      expect
        .soft(project.host.drainJournal(), 'area cancellation cannot record a command')
        .toEqual([]);
      swap();
      const confirmation = within(screen.getByRole('dialog', { name: 'Korpuse vahetus' }));
      fireEvent.click(confirmation.getByRole('button', { name: 'Vaheta korpus' }));
    }
    const after = project.engine.snapshot();
    const expected = { ...before.doc.connections[0]! };
    delete expected.board;
    expect.soft(after.doc.components[0]?.pins).toEqual(before.doc.components[0]?.pins);
    expect.soft(after.doc.components[0]?.board?.footprint).toBe('area');
    expect
      .soft(after.doc.connections, 'area clears the unavailable trace drawing')
      .toEqual([expected]);
    if (warning) act(() => expectDrawingUndo(project, before, 'components.changeFootprint'));
  } finally {
    cleanup();
    for (const name of methods) {
      const original = originals[name];
      if (original) Object.defineProperty(dialog, name, original);
      else Reflect.deleteProperty(dialog, name);
    }
  }

  for (const command of [
    'components.addPin',
    'components.addOwnPin',
    'components.renamePin',
  ] as const) {
    const project = drawnConnections('area');
    const { engine } = project;
    const before = engine.snapshot();
    const connection = before.doc.connections[0]!;
    const start = schematicEndpoints(before.doc).get(endKey(connection.a));
    const pin = { id: '3', uid: 'pin_cmp_a_3' };
    const result =
      command === 'components.addPin'
        ? engine.execute(command, { id: 'cmp_a', pin })
        : command === 'components.addOwnPin'
          ? engine.execute(command, { id: 'cmp_a', pin, local: { x: 2, y: 1 }, sizeMm: 1 })
          : engine.execute(command, {
              id: 'cmp_a',
              pinId: '2',
              name: 'Sünteetiline eriti pikk klemmisildi nimi',
            });
    expect(result.ok, command).toBe(true);
    const after = engine.snapshot();
    const drawing = after.doc.connections[0]!;
    const endPositions = schematicEndpoints(after.doc);
    const path = schematicPath(drawing, endPositions)!;
    expect.soft(endPositions.get(endKey(drawing.a)), command).not.toEqual(start);
    expect.soft(drawing.a, command).toEqual(connection.a);
    expect.soft(drawing.b, command).toEqual(connection.b);
    expect
      .soft(after.doc.components[0]?.pins.find(({ id }) => id === '2')?.uid, command)
      .toBe('pin_cmp_a_2');
    expect(path, command).toBeDefined();
    for (let index = 1; index < path.length; index++) {
      const a = path[index - 1]!;
      const b = path[index]!;
      expect
        .soft(Math.min(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${command} segment ${index}`)
        .toBeCloseTo(0, 8);
    }
    expectDrawingUndo(project, before, command);
  }
});
