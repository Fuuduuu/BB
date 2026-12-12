// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { EngineProvider } from '@pcbk/client';
import { DEFAULT_VIEW_STATE, ok } from '@pcbk/contracts';
import type { AppHost, ProjectService } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import type { BoardDoc, Component, Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { createHitIndex, UiRegistry, useSessionStore, useViewStore, Workbench } from '@pcbk/ui';
import { afterEach, expect, test, vi } from 'vitest';
import { FakeProjects } from '../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { measurementDoc, pointer } from '../../measurements/__tests__/workspace';
import { uiFeatures } from '../../ui';

async function mountLabels(doc: BoardDoc) {
  const { engine, host: engineHost } = setupWithAllFeatures(doc);
  const execute = vi.spyOn(engine, 'execute');
  const projects: ProjectService = new FakeProjects();
  vi.spyOn(projects, 'open').mockResolvedValue(
    ok({
      projectId: 'test',
      fileId: 'file',
      sessionId: engine.snapshot().sessionId,
      name: doc.name,
      path: 'test',
      readOnly: false,
      view: { ...DEFAULT_VIEW_STATE, schematicView: { zoom: 1, pan: { x: 0, y: 0 } } },
    }),
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  const host = {
    kind: 'web',
    recents: async () => [],
    removeRecent: async () => {},
    onCloseRequested: () => () => {},
    onOpenPath: vi.fn<AppHost['onOpenPath']>(() => () => {}),
    closeNow() {},
    reload() {},
    saveDiagnostics: async () => {},
  } satisfies AppHost;
  const ids = idGenerator();
  const { container } = render(
    <EngineProvider engine={engine} projects={projects}>
      <Workbench host={host} uiModules={(onHome) => uiFeatures(ids, onHome)} />
    </EngineProvider>,
  );
  await act(async () => host.onOpenPath.mock.lastCall![0]('test'));

  function openView(name: 'Skeem' | 'Plaat') {
    fireEvent.click(screen.getByRole('button', { name }));
    const svg = container.querySelector<SVGSVGElement>('svg[tabindex]')!;
    Object.defineProperties(svg, {
      setPointerCapture: { value: () => {} },
      hasPointerCapture: { value: () => false },
    });
    const matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    Object.defineProperty(svg.querySelector('[data-scene]')!, 'getScreenCTM', {
      value: () => ({ ...matrix, inverse: () => matrix }),
    });
    return svg;
  }

  const svg = openView('Skeem');
  function clickAt({ x, y }: Vec2) {
    pointer(svg, 'pointerdown', x, y);
    pointer(svg, 'pointerup', x, y);
  }
  const key = (pressed: string) => fireEvent.keyDown(svg, { key: pressed });
  const undo = () => fireEvent.keyDown(svg, { key: 'z', ctrlKey: true });
  return { container, engine, engineHost, execute, svg, openView, clickAt, key, undo };
}

afterEach(() => {
  cleanup();
  useViewStore.getState().reset();
  useSessionStore.getState().reset('');
  vi.unstubAllGlobals();
});

test('net_label_popover_assigns_name_and_role_in_one_step', async () => {
  const doc = newBoardDoc('Sünteetiline võrgusilt');
  const part = measurementDoc().components[0]!;
  doc.components.push({
    ...part,
    schematic: { symbol: 'box', at: { x: 90, y: 100 }, rot: 0, mirror: false },
  });
  const anchor = { pin: { c: part.id, p: '4' } };
  const junction = { junction: 'jun_label' };
  const junctionAt = { x: 180, y: 100 };
  const loneJunction = { junction: 'jun_lone' };
  const lonePin = { pin: { c: part.id, p: '2' } };
  doc.junctions.push(
    { id: junction.junction, schematic: { at: junctionAt } },
    { id: loneJunction.junction, schematic: { at: { x: 180, y: 140 } } },
  );
  const conflictPin = { pin: { c: part.id, p: '1' } };
  doc.connections.push(
    { id: 'con_conflict', a: conflictPin, b: junction, basis: 'assumed' },
    {
      id: 'con_lone_junction',
      a: { pin: { c: part.id, p: '3' } },
      b: loneJunction,
      basis: 'assumed',
    },
  );
  doc.netLabels.push(
    { id: 'lbl_old', anchor, name: 'Vana', roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_left', anchor: conflictPin, roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_right', anchor: junction, roleId: 'rol_5v', source: 'user' },
  );
  const at = schematicEndpoints(doc).get(endKey(anchor))!;
  const { engine, engineHost, clickAt, key, undo, svg } = await mountLabels(doc);
  function fields() {
    const editor = within(screen.getByRole('dialog', { name: 'Võrgusilt' }));
    return {
      name: editor.getByRole<HTMLInputElement>('textbox', { name: 'Nimi' }),
      role: editor.getByRole<HTMLSelectElement>('combobox', { name: 'Roll' }),
    };
  }
  function open() {
    key('l');
    clickAt(at);
    return fields();
  }

  let { name, role } = open();
  expect(name.value).toBe('Vana');
  expect(role.value).toBe('rol_gnd');
  expect(role.options[0]?.text).toBe('—');
  expect(document.activeElement).toBe(name);
  fireEvent.change(name, { target: { value: 'VBUS' } });
  fireEvent.change(role, { target: { value: 'rol_5v' } });
  fireEvent.keyDown(role, { key: 'Enter' });
  expect(screen.queryByRole('dialog', { name: 'Võrgusilt' })).toBeNull();
  expect(engine.snapshot().doc.netLabels).toContainEqual(
    expect.objectContaining({ anchor, name: 'VBUS', roleId: 'rol_5v' }),
  );
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['nets.assign']);
  undo();
  expect(engine.snapshot().doc.netLabels).toEqual(doc.netLabels);
  expect(engineHost.drainJournal().map(({ kind }) => kind)).toEqual(['undo']);

  ({ name, role } = open());
  fireEvent.change(name, { target: { value: 'Katkestatud' } });
  fireEvent.change(role, { target: { value: '' } });
  fireEvent.keyDown(name, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Võrgusilt' })).toBeNull();
  expect(engine.snapshot().doc.netLabels).toEqual(doc.netLabels);
  expect(engineHost.drainJournal()).toEqual([]);

  // A name-only edit from the junction menu keeps the unresolved roles.
  fireEvent.contextMenu(svg, { button: 2, clientX: junctionAt.x, clientY: junctionAt.y });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Võrgusilt…' }));
  ({ name, role } = fields());
  expect(name.value).toBe('');
  expect(role.selectedOptions[0]?.text).toBe('Rollikonflikt');
  fireEvent.change(name, { target: { value: 'Sõlm' } });
  fireEvent.keyDown(name, { key: 'Enter' });
  expect(engine.snapshot().doc.netLabels).toEqual([
    doc.netLabels[0],
    doc.netLabels[1],
    { ...doc.netLabels[2], name: 'Sõlm' },
  ]);
  expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['nets.assign']);

  for (const freshAnchor of [lonePin, loneJunction]) {
    const point = schematicEndpoints(engine.snapshot().doc).get(endKey(freshAnchor))!;
    const before = engine.snapshot().doc.netLabels;
    if ('pin' in freshAnchor) {
      key('l');
      clickAt(point);
    } else {
      fireEvent.contextMenu(svg, { button: 2, clientX: point.x, clientY: point.y });
      fireEvent.click(screen.getByRole('menuitem', { name: 'Võrgusilt…' }));
    }
    ({ name, role } = fields());
    expect(name.value).toBe('');
    expect(role.value).toBe('');
    fireEvent.change(name, { target: { value: 'Uus võrk' } });
    fireEvent.change(role, { target: { value: 'rol_5v' } });
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(engine.snapshot().doc.netLabels).toContainEqual(
      expect.objectContaining({ anchor: freshAnchor, name: 'Uus võrk', roleId: 'rol_5v' }),
    );
    expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual(['nets.assign']);
    undo();
    expect(engine.snapshot().doc.netLabels).toEqual(before);
    expect(engineHost.drainJournal().map(({ kind }) => kind)).toEqual(['undo']);
  }
});

// Layer tests
function wirePart(id: string, ref: string, at: Vec2, pins = ['1', '2']): Component {
  return {
    id,
    ref,
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: pins.map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    board: {
      footprint: 'chip',
      params: { size: '0805' },
      center: { x: at.x * 2, y: at.y * 2 },
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
    schematic: { symbol: 'resistor', at, rot: 0, mirror: false },
  };
}

const wirePin = (c: string, p = '1') => ({ pin: { c, p } });

function groundLabel(id: string, anchor: BoardDoc['netLabels'][number]['anchor'], name?: string) {
  return { id, anchor, roleId: 'rol_gnd', source: 'user' as const, ...(name && { name }) };
}

function connection(id: string, a: ReturnType<typeof wirePin>, b: ReturnType<typeof wirePin>) {
  return { id, a, b, basis: 'assumed' as const };
}

function netLayerFixture(doc: BoardDoc) {
  const { engine } = setupWithAllFeatures(doc);
  const registry = new UiRegistry(uiFeatures(idGenerator(), () => {}));
  const zoom = 2;
  const drawSchematic = () => (
    <svg>
      {registry.schematicLayers().map((layer) => (
        <g key={layer.id}>{layer.render({ snapshot: engine.snapshot(), zoom, preview: null })}</g>
      ))}
    </svg>
  );
  return { engine, registry, zoom, drawSchematic };
}

test('power_and_ground_symbols_cover_unwired_pins', () => {
  const doc = newBoardDoc('Sünteetilised toitesümbolid');
  doc.components.push(
    wirePart('cmp_a', 'R10', { x: 70, y: 25 }),
    wirePart('cmp_z', 'R2', { x: 25, y: 25 }, ['10', '2']),
    wirePart('cmp_p', 'R3', { x: 25, y: 55 }),
    wirePart('cmp_c', 'R4', { x: 70, y: 55 }),
  );
  const named = wirePin('cmp_a');
  const naturalFirst = wirePin('cmp_z', '2');
  const junction = { junction: 'jun_ground' };
  doc.junctions.push({ id: junction.junction, schematic: { at: { x: 100, y: 40 } } });
  doc.connections.push(
    connection('con_ground_a', named, wirePin('cmp_z', '10')),
    connection('con_ground_b', wirePin('cmp_z', '10'), naturalFirst),
    { id: 'con_ground_j', a: named, b: junction, basis: 'assumed' },
    connection('con_conflict', wirePin('cmp_c'), wirePin('cmp_c', '2')),
  );
  doc.netLabels.push(
    groundLabel('lbl_named_ground', named, 'AGND'),
    groundLabel('lbl_ground_j', junction),
    { id: 'lbl_power', anchor: wirePin('cmp_p'), roleId: 'rol_5v', source: 'user' },
    { id: 'lbl_missing', anchor: wirePin('cmp_p', '2'), roleId: 'rol_removed', source: 'user' },
    groundLabel('lbl_conflict_ground', wirePin('cmp_c')),
    { id: 'lbl_conflict_power', anchor: wirePin('cmp_c', '2'), roleId: 'rol_5v', source: 'user' },
  );
  const { engine, drawSchematic } = netLayerFixture(doc);
  const view = render(drawSchematic());
  const symbols = (kind: string) =>
    Array.from(view.container.querySelectorAll(`[data-net-symbol="${kind}"]`));
  const symbolPins = (kind: string) =>
    symbols(kind).map((node) => node.getAttribute('data-net-anchor'));
  const label = (id: string) => view.container.querySelector(`[data-net-label="${id}"]`);

  expect(symbolPins('ground').sort()).toEqual(
    [named, wirePin('cmp_z', '10'), naturalFirst].map(endKey).sort(),
  );
  expect(symbolPins('power')).toEqual([endKey(wirePin('cmp_p'))]);
  expect(symbols('power')[0]?.textContent).toContain('5V');
  expect(label('lbl_named_ground')?.textContent).toBe('AGND');
  expect(label('lbl_named_ground')?.closest('[data-net-symbol]')).not.toBeNull();
  expect(label('lbl_ground_j')?.textContent).toBe('GND');
  expect(label('lbl_missing')?.textContent).toBe('rol_removed (puudub)');

  for (const id of ['con_ground_a', 'con_ground_b']) {
    expect(engine.execute('connections.drawOnSchematic', { id, waypoints: [] }).ok).toBe(true);
  }
  view.rerender(drawSchematic());
  expect(symbolPins('ground')).toEqual([endKey(naturalFirst)]);
  expect(label('lbl_named_ground')?.textContent).toBe('AGND');
  expect(label('lbl_named_ground')?.closest('[data-net-symbol]')).toBeNull();
  const wiredAt = schematicEndpoints(engine.snapshot().doc).get(endKey(named))!;
  expect(Number(label('lbl_named_ground')?.closest('text')?.getAttribute('y'))).toBeLessThan(
    wiredAt.y,
  );
});

test('role_net_air_lines_hide_on_schematic', () => {
  const doc = newBoardDoc('Sünteetilised õhujooned');
  doc.components.push(
    wirePart('cmp_a', 'R1', { x: 25, y: 25 }),
    wirePart('cmp_b', 'R2', { x: 70, y: 25 }),
    wirePart('cmp_c', 'R3', { x: 25, y: 55 }),
    wirePart('cmp_d', 'R4', { x: 70, y: 55 }),
  );
  const ground = connection('con_ground', wirePin('cmp_a'), wirePin('cmp_b'));
  const plain = connection('con_plain', wirePin('cmp_c'), wirePin('cmp_d'));
  const conflict = connection('con_conflict', wirePin('cmp_c', '2'), wirePin('cmp_d', '2'));
  doc.connections.push(ground, plain, conflict);
  doc.netLabels.push(groundLabel('lbl_ground', ground.a), groundLabel('lbl_conflict', conflict.a), {
    id: 'lbl_conflict_power',
    anchor: conflict.b,
    roleId: 'rol_5v',
    source: 'user',
  });
  const { engine, registry, drawSchematic, zoom } = netLayerFixture(doc);
  const snapshot = engine.snapshot();
  const layer = registry.schematicLayers().find(({ id }) => id === 'connections.schematic')!;
  const hits = createHitIndex(layer.hits!(snapshot, zoom, 'none'));
  const positions = schematicEndpoints(snapshot.doc);
  const at = (wire: typeof ground) => {
    const a = positions.get(endKey(wire.a))!;
    const b = positions.get(endKey(wire.b))!;
    return { x: (a.x + b.x) / 2 - 12, y: (a.y + b.y) / 2 };
  };

  const boardLayer = registry.canvasLayers().find(({ id }) => id === 'connections.airLines')!;
  const { container } = render(
    <>
      {drawSchematic()}
      <svg>{boardLayer.render({ snapshot, zoom, preview: null })}</svg>
    </>,
  );
  expect.soft(container.querySelector('[data-connection="con_ground"]')).toBeNull();
  expect.soft(hits.query(at(ground), zoom)).toBeUndefined();
  expect(container.querySelector('[data-connection="con_plain"]')).not.toBeNull();
  expect(hits.queryAll(at(plain), zoom).map(({ item }) => item.id)).toContain('con_plain');
  expect(container.querySelector('[data-connection="con_conflict"]')).not.toBeNull();
  expect(hits.queryAll(at(conflict), zoom).map(({ item }) => item.id)).toContain('con_conflict');
  expect(
    boardLayer.hits!(snapshot, zoom, 'none')
      .map(({ id }) => id)
      .sort(),
  ).toEqual(['con_conflict', 'con_ground', 'con_plain']);
  expect(
    container.querySelectorAll('[data-layer="connections.airLines"] line').length,
  ).toBeGreaterThanOrEqual(3);
});

test('net_label_unchanged_save_preserves_joined_labels', async () => {
  const doc = newBoardDoc('Liidetud võrgusildid');
  const first = wirePart('cmp_vcc', 'R1', { x: 90, y: 100 });
  const second = wirePart('cmp_vbus', 'R2', { x: 250, y: 100 });
  const vcc = wirePin(first.id, '2');
  const vbus = wirePin(second.id);
  const bridge = connection('con_bridge', vcc, vbus);
  doc.components.push(first, second);
  doc.connections.push(bridge);
  doc.netLabels.push(
    { id: 'lbl_vcc', anchor: vcc, name: 'VCC', roleId: 'rol_5v', source: 'user' },
    { id: 'lbl_vbus', anchor: vbus, name: 'VBUS', roleId: 'rol_5v', source: 'user' },
  );
  const points = schematicEndpoints(doc);
  const start = points.get(endKey(vcc))!;
  const end = points.get(endKey(vbus))!;
  const { engine, engineHost, execute, clickAt, key, undo } = await mountLabels(doc);
  act(() => {
    expect(engine.execute('connections.drawOnSchematic', { id: bridge.id, waypoints: [] }).ok).toBe(
      true,
    );
  });
  const before = engine.snapshot().doc.netLabels;
  engineHost.drainJournal();
  execute.mockClear();

  function openLabel() {
    key('l');
    clickAt(start);
    return within(screen.getByRole('dialog', { name: 'Võrgusilt' }));
  }
  function saveLabel(editor: ReturnType<typeof openLabel>) {
    fireEvent.click(editor.getByRole('button', { name: 'Salvesta' }));
    expect(screen.queryByRole('dialog', { name: 'Võrgusilt' })).toBeNull();
  }

  saveLabel(openLabel());
  expect(engine.snapshot().doc.netLabels).toEqual(before);
  expect(execute).not.toHaveBeenCalled();
  expect(engineHost.drainJournal()).toEqual([]);

  const editor = openLabel();
  fireEvent.change(editor.getByRole('combobox', { name: 'Roll' }), { target: { value: '' } });
  saveLabel(editor);
  expect(execute).toHaveBeenLastCalledWith('nets.assign', {
    anchor: vcc,
    labelId: expect.any(String),
    roleId: null,
  });
  expect(
    engine
      .snapshot()
      .doc.netLabels.map(({ name }) => name)
      .sort(),
  ).toEqual(['VBUS', 'VCC']);

  undo();
  clickAt({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });
  key('Delete');
  expect(engine.snapshot().doc.connections).toEqual([]);
  expect(engine.snapshot().doc.netLabels).toEqual(before);
});

test('same_name_labels_keep_nets_separate', () => {
  const doc = newBoardDoc('Sünteetilised samanimelised võrgud');
  doc.components.push(
    wirePart('cmp_a', 'R1', { x: 25, y: 25 }),
    wirePart('cmp_b', 'R2', { x: 70, y: 25 }),
    wirePart('cmp_c', 'R3', { x: 25, y: 55 }),
    wirePart('cmp_d', 'R4', { x: 70, y: 55 }),
  );
  const roots = [wirePin('cmp_a'), wirePin('cmp_c')];
  doc.connections.push(
    connection('con_first', roots[0]!, wirePin('cmp_b')),
    connection('con_second', roots[1]!, wirePin('cmp_d')),
  );
  const { engine, drawSchematic } = netLayerFixture(doc);
  for (const [index, anchor] of roots.entries()) {
    expect(
      engine.execute('nets.assign', { anchor, labelId: `lbl_vbus_${index}`, name: 'VBUS' }).ok,
    ).toBe(true);
  }
  const { doc: after, derived } = engine.snapshot();
  expect(after.connections).toHaveLength(2);
  expect(derived.nets?.list.filter(({ name }) => name === 'VBUS')).toHaveLength(2);
  expect(new Set(roots.map((anchor) => derived.nets?.netOf[endKey(anchor)])).size).toBe(2);
  const view = render(drawSchematic());
  expect(
    Array.from(view.container.querySelectorAll('[data-net-label]'), (node) => node.textContent),
  ).toEqual(['VBUS', 'VBUS']);
  expect(
    Array.from(view.container.querySelectorAll('[data-net-label]'), (node) =>
      node.closest('[data-net-anchor]')?.getAttribute('data-net-anchor'),
    ),
  ).toEqual(roots.map(endKey));
});
