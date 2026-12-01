// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { newBoardDoc } from '@pcbk/domain';
import type { Component, Connection, EndRef, Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { createHitIndex, UiRegistry } from '@pcbk/ui';
import { afterEach, expect, test } from 'vitest';
import { idGenerator, setupWithAllFeatures } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';

const pin = (c: string) => ({ pin: { c, p: '1' } });
const junction = (id: string) => ({ junction: id });

function placedPart(id: string, ref: string, at?: Vec2): Component {
  return {
    id,
    ref,
    kind: 'resistor',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((p) => ({ id: p, uid: `pin_${id}_${p}`, nc: false })),
    ...(at && { schematic: { symbol: 'resistor', at, rot: 0, mirror: false } }),
  };
}

function connection(id: string, a: EndRef, b: EndRef, drawn = false): Connection {
  return { id, a, b, basis: 'assumed', ...(drawn && { schematic: { waypoints: [] } }) };
}

afterEach(cleanup);

test('role_symbols_follow_drawn_groups_in_each_net', () => {
  const doc = newBoardDoc('Sünteetilised toite- ja maandusrühmad');
  const a = pin('cmp_a');
  const b = pin('cmp_b');
  const c = pin('cmp_c');
  const d = pin('cmp_d');
  const separate = pin('cmp_separate');
  const isolatedJunction = junction('jun_isolated');
  const p1 = pin('cmp_p1');
  const p2 = pin('cmp_p2');
  const p3 = pin('cmp_p3');
  const p4 = pin('cmp_p4');
  const lonePowerPin = pin('cmp_lone');
  const unplaced = pin('cmp_unplaced');
  const midpoint = junction('jun_midpoint');
  const j1 = junction('jun_power_a');
  const j2 = junction('jun_power_z');
  const conflictA = pin('cmp_conflict_a');
  const conflictB = pin('cmp_conflict_b');

  doc.components.push(
    placedPart(a.pin.c, 'R10', { x: 25, y: 25 }),
    placedPart(b.pin.c, 'R2', { x: 60, y: 25 }),
    placedPart(c.pin.c, 'R3', { x: 95, y: 25 }),
    placedPart(d.pin.c, 'R4', { x: 140, y: 25 }),
    placedPart(separate.pin.c, 'R5', { x: 25, y: 130 }),
    placedPart(p1.pin.c, 'R6', { x: 45, y: 75 }),
    placedPart(p2.pin.c, 'R7', { x: 125, y: 75 }),
    placedPart(p3.pin.c, 'R8', { x: 85, y: 50 }),
    placedPart(p4.pin.c, 'R9', { x: 85, y: 100 }),
    placedPart(lonePowerPin.pin.c, 'R11', { x: 145, y: 100 }),
    placedPart(unplaced.pin.c, 'R12'),
    placedPart(conflictA.pin.c, 'R13', { x: 120, y: 130 }),
    placedPart(conflictB.pin.c, 'R14', { x: 145, y: 130 }),
  );
  doc.junctions.push(
    { id: isolatedJunction.junction, schematic: { at: { x: 10, y: 25 } } },
    { id: midpoint.junction, schematic: { at: { x: 60, y: 75 } } },
    { id: j2.junction, schematic: { at: { x: 180, y: 100 } } },
    { id: j1.junction, schematic: { at: { x: 180, y: 75 } } },
  );
  doc.connections.push(
    connection('con_ab', a, b, true),
    connection('con_bc', b, c),
    connection('con_cd', c, d),
    connection('con_isolated', a, isolatedJunction),
    connection('con_p1_j', p1, midpoint, true),
    // The p3–p4 wire crosses this wire without joining it.
    connection('con_j_p2', midpoint, p2, true),
    connection('con_p3_p4', p3, p4, true),
    connection('con_p_air', p2, p3),
    connection('con_p_junction_air', p4, j2),
    connection('con_j_j', j2, j1, true),
    // Both drawings have an unplaced end and cannot join the visible groups.
    connection('con_p_missing', p4, unplaced, true),
    connection('con_missing_lone', unplaced, lonePowerPin, true),
    connection('con_conflict', conflictA, conflictB, true),
  );
  doc.netLabels.push(
    { id: 'lbl_gnd', anchor: a, name: 'AGND', roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_separate', anchor: separate, name: 'AGND', roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_isolated', anchor: isolatedJunction, name: 'Raam', source: 'user' },
    { id: 'lbl_5v', anchor: p2, name: 'VCC', roleId: 'rol_5v', source: 'user' },
    { id: 'lbl_conflict_a', anchor: conflictA, roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_conflict_b', anchor: conflictB, roleId: 'rol_5v', source: 'user' },
  );

  const { engine, host } = setupWithAllFeatures(doc);
  const registry = new UiRegistry(uiFeatures(idGenerator(), () => {}));
  const zoom = 2;
  const before = engine.snapshot();
  const { netOf, list } = before.derived.nets!;
  const draw = () => (
    <svg>
      {registry.schematicLayers().map((layer) => (
        <g key={layer.id}>{layer.render({ snapshot: engine.snapshot(), zoom, preview: null })}</g>
      ))}
    </svg>
  );
  const view = render(draw());
  const marks = (kind: string) =>
    Array.from(view.container.querySelectorAll(`[data-net-symbol="${kind}"]`), (node) =>
      node.getAttribute('data-net-anchor')!,
    ).sort();
  const gnd = (anchors: EndRef[]) =>
    expect
      .soft(marks('ground').filter((key) => netOf[key] === netOf[endKey(a)]))
      .toEqual(anchors.map(endKey).sort());
  const label = (id: string) => view.container.querySelector(`[data-net-label="${id}"]`);

  gnd([b, c, d]);
  expect(marks('ground')).toContain(endKey(separate));
  expect.soft(marks('power')).toEqual([p1, p3, lonePowerPin, j1].map(endKey).sort());
  expect(label('lbl_gnd')?.closest('[data-net-anchor]')?.getAttribute('data-net-anchor')).toBe(
    endKey(a),
  );
  expect(label('lbl_gnd')?.textContent).toBe('AGND');
  expect(label('lbl_gnd')?.closest('[data-net-symbol]')).toBeNull();
  expect(label('lbl_isolated')?.textContent).toBe('Raam');
  expect(label('lbl_isolated')?.closest('[data-net-symbol]')).toBeNull();
  expect(label('lbl_5v')?.textContent).toBe('VCC');
  expect(label('lbl_5v')?.closest('[data-net-anchor]')?.getAttribute('data-net-anchor')).toBe(
    endKey(p2),
  );
  expect(label('lbl_conflict_a')?.textContent).toBe('GND');
  expect(label('lbl_conflict_b')?.textContent).toBe('5V');
  expect(new Set([a, b, c, d].map((end) => netOf[endKey(end)])).size).toBe(1);
  expect(netOf[endKey(a)]).not.toBe(netOf[endKey(separate)]);
  expect(list.filter(({ name }) => name === 'AGND')).toHaveLength(2);

  expect(view.container.querySelector('[data-connection="con_cd"]')).toBeNull();
  const layer = registry.schematicLayers().find(({ id }) => id === 'connections.schematic')!;
  const hits = createHitIndex(layer.hits!(before, zoom, 'none'));
  const endpoints = schematicEndpoints(before.doc);
  const start = endpoints.get(endKey(c))!;
  const end = endpoints.get(endKey(d))!;
  expect(hits.query({ x: (start.x + end.x) / 2, y: start.y }, zoom)).toBeUndefined();
  expect(engine.snapshot()).toBe(before);
  expect(host.drainJournal()).toEqual([]);

  expect(engine.execute('connections.drawOnSchematic', { id: 'con_bc', waypoints: [] }).ok).toBe(
    true,
  );
  view.rerender(draw());
  gnd([b, d]);
  expect(engine.snapshot().derived.nets).toEqual(before.derived.nets);
  expect(host.drainJournal()).toEqual([
    expect.objectContaining({ commandId: 'connections.drawOnSchematic' }),
  ]);

  expect(engine.undo().ok).toBe(true);
  view.rerender(draw());
  gnd([b, c, d]);
  expect(engine.snapshot().doc.connections).toEqual(before.doc.connections);
  expect(host.drainJournal()).toEqual([expect.objectContaining({ kind: 'undo' })]);

  expect(engine.execute('connections.removeSchematicDrawing', { ids: ['con_ab'] }).ok).toBe(true);
  view.rerender(draw());
  gnd([a, b, c, d]);
  expect(engine.snapshot().derived.nets).toEqual(before.derived.nets);
});
