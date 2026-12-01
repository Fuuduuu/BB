import { expect, test } from 'vitest';
import { newBoardDoc } from '../doc';
import type { Component } from '../model/component';
import type { Measurement } from '../model/measurement';
import type { MeasuredPin } from '../model/primitives';
import { describeNets } from './index';

function component(id: string, ref: string, kind: Component['kind'], count: number): Component {
  return {
    id,
    ref,
    kind,
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: Array.from({ length: count }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: false,
    })),
  };
}

const endpoint = (c: string, p: string) => ({ pin: { c, p } });

test('negative_beep_then_connect_flags_contradiction', () => {
  const doc = newBoardDoc('Continuity test');
  doc.components.push(component('cmp_a', 'U1', 'ic', 1), component('cmp_b', 'U2', 'ic', 1));
  const measurement: Measurement = {
    id: 'msr_continuity',
    mode: 'continuity',
    at: { c: 'cmp_a', p: '1', uid: 'pin_cmp_a_1' },
    ref: { c: 'cmp_b', p: '1', uid: 'pin_cmp_b_1' },
    atLabel: 'U1.1',
    refLabel: 'U2.1',
    beep: false,
    power: 'off',
    takenAt: '2026-11-20T09:00:00.000Z',
    source: 'manual',
  };
  doc.measurements.push(measurement);
  expect(describeNets(doc).list).toEqual([]);

  doc.connections.push({
    id: 'con_link',
    a: endpoint('cmp_a', '1'),
    b: endpoint('cmp_b', '1'),
    basis: 'visual',
  });
  expect(describeNets(doc).list).toEqual([
    {
      key: 'cmp_a:1',
      members: ['cmp_a:1', 'cmp_b:1'],
      name: 'N1',
      nameSource: 'auto',
      roleConflict: false,
      conflictingRoles: [],
      beepContradiction: true,
    },
  ]);

  measurement.at.uid = 'pin_replaced';
  expect(describeNets(doc).list[0]?.beepContradiction).toBe(false);
  measurement.at.uid = 'pin_cmp_a_1';
  measurement.ref!.uid = 'pin_replaced';
  expect(describeNets(doc).list[0]?.beepContradiction).toBe(false);
});

test('net_warning_follows_latest_valid_continuity_per_pair', () => {
  const doc = newBoardDoc('Continuity pairs test');
  function addPin(id: string, ref: string): MeasuredPin {
    const part = component(id, ref, 'ic', 1);
    doc.components.push(part);
    return { c: id, p: '1', uid: part.pins[0]!.uid };
  }
  const a = addPin('cmp_a', 'U1');
  const b = addPin('cmp_b', 'U2');
  const c = addPin('cmp_c', 'U3');
  const d = addPin('cmp_d', 'U4');
  doc.connections.push(
    { id: 'con_ab', a: endpoint(a.c, a.p), b: endpoint(b.c, b.p), basis: 'visual' },
    { id: 'con_bc', a: endpoint(b.c, b.p), b: endpoint(c.c, c.p), basis: 'visual' },
  );

  function record(at: MeasuredPin, ref: MeasuredPin, beep: boolean, time: string) {
    const measurement: Measurement = {
      id: `msr_${doc.measurements.length + 1}`,
      mode: 'continuity',
      at,
      ref,
      atLabel: `${at.c}.${at.p}`,
      refLabel: `${ref.c}.${ref.p}`,
      beep,
      power: 'off',
      takenAt: `2026-11-20T09:00:00${time}Z`,
      source: 'manual',
    };
    doc.measurements.push(measurement);
    return measurement;
  }

  const warning = () =>
    describeNets(doc).list.find(({ key }) => key === 'cmp_a:1')?.beepContradiction;
  record(a, b, false, '.0000001');
  expect(warning(), 'the initial negative reading').toBe(true);
  record(b, a, true, '.0000002');
  expect(warning(), 'a newer positive reading in the reverse direction').toBe(false);
  record(a, b, false, '.00000015');
  expect(warning(), 'a later list entry with an older actual timestamp').toBe(false);
  record(a, b, false, '.000000200');
  expect(warning(), 'the last entry at the same instant').toBe(true);
  record(b, a, true, '.00000020');
  expect(warning(), 'the subsequent entry at the same instant').toBe(false);

  record(a, b, false, '.001').staleByRepairId = 'rpr_test';
  record({ ...a, uid: 'pin_a_replaced' }, b, false, '.002');
  record(b, { ...a, uid: 'pin_a_replaced' }, false, '.003');
  expect(warning(), 'stale and historical-contact readings').toBe(false);

  record(b, c, false, '.004');
  record(a, b, true, '.005');
  expect(warning(), 'a negative reading on another pair in the same net').toBe(true);
  record(c, d, false, '.006');
  record(c, b, true, '.007');
  expect(warning(), 'a negative reading spanning separate nets').toBe(false);
});

test('shorted_two_pin_component_is_reported', () => {
  const doc = newBoardDoc('Shorted parts test');
  doc.components.push(
    component('cmp_resistor', 'R1', 'resistor', 2),
    component('cmp_three', 'L1', 'inductor', 3),
    component('cmp_connector', 'J1', 'connector', 2),
    component('cmp_open', 'C1', 'capacitor', 2),
  );
  doc.junctions.push({ id: 'jun_sample' });
  doc.connections.push(
    {
      id: 'con_resistor_a',
      a: endpoint('cmp_resistor', '1'),
      b: { junction: 'jun_sample' },
      basis: 'assumed',
    },
    {
      id: 'con_resistor_b',
      a: { junction: 'jun_sample' },
      b: endpoint('cmp_resistor', '2'),
      basis: 'visual',
    },
    {
      id: 'con_three',
      a: endpoint('cmp_three', '1'),
      b: endpoint('cmp_three', '2'),
      basis: 'visual',
    },
    {
      id: 'con_connector',
      a: endpoint('cmp_connector', '1'),
      b: endpoint('cmp_connector', '2'),
      basis: 'visual',
    },
  );
  expect(describeNets(doc).shortedComponents).toEqual(['cmp_resistor']);
});
