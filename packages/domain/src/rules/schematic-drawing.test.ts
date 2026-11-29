import { expect, test } from 'vitest';
import { newBoardDoc } from '../doc';
import type { Component } from '../model/component';
import type { EndRef } from '../model/primitives';
import { schematicSymbol, symbolToSchematic } from '../schematic';
import { endKey, schematicEndpoints, schematicPath } from './index';

function resistor(id: string, ref: string, schematic?: Component['schematic']): Component {
  return {
    id,
    ref,
    kind: 'resistor',
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: ['1', '2'].map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    ...(schematic ? { schematic } : {}),
  };
}

test('schematic_endpoints_cover_pins_and_junctions', () => {
  const doc = newBoardDoc('Skeemi otspunktid');
  const parts = [
    resistor('cmp_a', 'R1', {
      symbol: 'resistor',
      at: { x: 25.4, y: 50.8 },
      rot: 0,
      mirror: false,
    }),
    resistor('cmp_b', 'R2', {
      symbol: 'resistor',
      at: { x: 50.8, y: 76.2 },
      rot: 90,
      mirror: false,
    }),
    resistor('cmp_c', 'R3', {
      symbol: 'resistor',
      at: { x: 76.2, y: 101.6 },
      rot: 90,
      mirror: true,
    }),
  ];
  doc.components.push(...parts, resistor('cmp_hidden', 'R4'));
  const planted = { x: 101.6, y: 50.8 };
  doc.junctions.push(
    { id: 'jun_planted', schematic: { at: planted } },
    { id: 'jun_floating' },
    { id: 'jun_orphan' },
  );
  const pins = new Map<string, { x: number; y: number }>();
  for (const part of parts) {
    for (const { pinId, end } of schematicSymbol(part)!.pins) {
      pins.set(endKey({ pin: { c: part.id, p: pinId } }), symbolToSchematic(part.schematic!, end));
    }
  }

  const a: EndRef = { pin: { c: 'cmp_a', p: '2' } };
  const floating: EndRef = { junction: 'jun_floating' };
  const anchor: EndRef = { junction: 'jun_planted' };
  const hidden: EndRef = { pin: { c: 'cmp_hidden', p: '1' } };
  const drawing = { waypoints: [{ x: 50.8, y: 50.8 }] };
  doc.connections.push(
    { id: 'con_a', a, b: floating, basis: 'visual', schematic: drawing },
    { id: 'con_b', a: floating, b: anchor, basis: 'assumed' },
    { id: 'con_c', a: hidden, b: floating, basis: 'assumed' },
  );

  const endpoints = schematicEndpoints(doc);
  for (const [key, position] of pins) expect(endpoints.get(key)).toEqual(position);
  const pin = pins.get(endKey(a))!;
  const middle = { x: (pin.x + planted.x) / 2, y: (pin.y + planted.y) / 2 };
  expect(endpoints.get(endKey(anchor))).toEqual(planted);
  expect(endpoints.get(endKey(floating))).toEqual(middle);
  expect(endpoints.has(endKey({ junction: 'jun_orphan' }))).toBe(false);
  expect(endpoints.has(endKey(hidden))).toBe(false);
  expect(schematicPath(doc.connections[0]!, endpoints)).toEqual([
    pin,
    ...drawing.waypoints,
    middle,
  ]);
  expect(schematicPath(doc.connections[1]!, endpoints)).toBeUndefined();
  expect(schematicPath({ ...doc.connections[2]!, schematic: drawing }, endpoints)).toBeUndefined();

  const b: EndRef = { pin: { c: 'cmp_b', p: '2' } };
  const c: EndRef = { pin: { c: 'cmp_c', p: '2' } };
  const peerB = { junction: 'jun_peer_b' };
  const peerC = { junction: 'jun_peer_c' };
  const center = { junction: 'jun_center' };
  const isolatedA = { junction: 'jun_isolated_a' };
  const isolatedB = { junction: 'jun_isolated_b' };
  doc.junctions.push(
    ...[center, peerB, peerC, isolatedA, isolatedB].map(({ junction }) => ({ id: junction })),
  );
  doc.connections.push(
    { id: 'con_peer_b', a: b, b: peerB, basis: 'assumed' },
    { id: 'con_peer_c', a: c, b: peerC, basis: 'assumed' },
    { id: 'con_peers', a: floating, b: peerB, basis: 'assumed' },
    { id: 'con_center_a', a: center, b: floating, basis: 'assumed' },
    { id: 'con_center_b', a: center, b: peerB, basis: 'assumed' },
    { id: 'con_center_c', a: center, b: peerC, basis: 'assumed' },
    { id: 'con_isolated', a: isolatedA, b: isolatedB, basis: 'assumed' },
    { id: 'con_hidden', a: hidden, b: isolatedB, basis: 'assumed' },
  );

  const chained = schematicEndpoints(doc);
  const pinB = pins.get(endKey(b))!;
  const pinC = pins.get(endKey(c))!;
  expect(chained.get(endKey(floating))).toEqual(middle);
  expect(chained.get(endKey(peerB))).toEqual(pinB);
  expect(chained.get(endKey(peerC))).toEqual(pinC);
  expect(chained.get(endKey(center))).toEqual({
    x: (middle.x + pinB.x + pinC.x) / 3,
    y: (middle.y + pinB.y + pinC.y) / 3,
  });
  expect(chained.has(endKey(isolatedA))).toBe(false);
  expect(chained.has(endKey(isolatedB))).toBe(false);
  expect(
    schematicEndpoints({
      ...doc,
      junctions: [...doc.junctions].reverse(),
      connections: [...doc.connections].reverse(),
    }),
  ).toEqual(chained);
});
