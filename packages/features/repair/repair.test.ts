import { newBoardDoc } from '@pcbk/domain';
import type { Component, MeasuredPin, Measurement, RepairAction } from '@pcbk/domain';
import { createEngine } from '@pcbk/engine';
import { expect, test } from 'vitest';
import { engineFeatures, RESERVED_FIELDS } from '../engine';

const time = '2026-12-03T10:00:00Z';
const own = { c: 'cmp_c1', p: '1', uid: 'pin_own' };
const neighbour = { c: 'cmp_r1', p: '1', uid: 'pin_neighbour' };
const outside = { c: 'cmp_r1', p: '2', uid: 'pin_outside' };
const junction = { junction: 'jun_branch' };
const previous = 'rep_previous';
const current = 'rep_current';

function component(id: string, ref: string, contacts: MeasuredPin[]): Component {
  return {
    id,
    ref,
    kind: id === own.c ? 'capacitor' : 'resistor',
    pins: contacts.map(({ p, uid }) => ({ id: p, uid, nc: false })),
    marking: '',
    value: '',
    identified: false,
    dnp: false,
    note: '',
  };
}

function measurement(id: string, at: MeasuredPin, ref?: MeasuredPin): Measurement {
  return {
    id,
    at,
    atLabel: at.p,
    mode: 'voltage',
    power: 'on',
    value: 3.3,
    source: 'manual',
    takenAt: time,
    ...(ref && { ref, refLabel: ref.p }),
  };
}

function action(affects: RepairAction['affects'], id = current): RepairAction {
  return { id, action: 'replaced', at: time, text: '', affects };
}

function fixture(previousRepairAt = time) {
  const doc = newBoardDoc('Sünteetiline remondiplaat');
  doc.components.push(
    component(own.c, 'C1', [own]),
    component(neighbour.c, 'R1', [neighbour, outside]),
  );
  doc.junctions.push({ id: junction.junction });
  doc.connections.push(
    { id: 'con_c1', a: { pin: { c: own.c, p: own.p } }, b: junction, basis: 'assumed' },
    { id: 'con_r1', a: junction, b: { pin: { c: neighbour.c, p: neighbour.p } }, basis: 'assumed' },
  );
  doc.repairs.push({ ...action({ wholeBoard: true }, previous), at: previousRepairAt });
  doc.measurements.push(
    measurement('msr_own', own),
    measurement('msr_other_component', neighbour),
    measurement('msr_black_probe', outside, neighbour),
    measurement('msr_outside', outside),
    { ...measurement('msr_earlier', own), staleByRepairId: previous },
  );
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => time },
  });
  host.load('repair-test', doc, false);
  return engine;
}

type Engine = ReturnType<typeof fixture>;
function repairState(engine: Engine) {
  const { repairs, measurements } = engine.snapshot().doc;
  return { repairs, measurements };
}

function marked(engine: Engine, repairId: string) {
  return engine
    .snapshot()
    .doc.measurements.filter((m) => m.staleByRepairId === repairId)
    .map((m) => m.id);
}

test('repair_component_marks_component_and_net_measurements_stale', () => {
  const engine = fixture();
  const replacement = action({ component: own.c });
  expect(engine.execute('repair.add', replacement)).toMatchObject({ ok: true });
  expect(engine.snapshot().doc.repairs.at(-1)).toEqual(replacement);
  expect(marked(engine, current)).toEqual(['msr_own', 'msr_other_component', 'msr_black_probe']);
  expect(marked(engine, previous)).toEqual(['msr_earlier']);
});

test('repair_nets_whole_board_and_nothing', () => {
  const scopes: [RepairAction['affects'], string[]][] = [
    [{ nets: [junction] }, ['msr_own', 'msr_other_component', 'msr_black_probe']],
    [{ wholeBoard: true }, ['msr_own', 'msr_other_component', 'msr_black_probe', 'msr_outside']],
    [{ nothing: true }, []],
  ];
  for (const [affects, expected] of scopes) {
    const engine = fixture();
    expect(engine.execute('repair.add', action(affects))).toMatchObject({ ok: true });
    expect(marked(engine, current)).toEqual(expected);
    expect(marked(engine, previous)).toEqual(['msr_earlier']);
  }
});

test('repair_undo_and_remove_restore_measurements', () => {
  const engine = fixture('2026-12-03T09:59:59Z');
  const before = repairState(engine);
  expect(engine.execute('repair.add', action({ wholeBoard: true }))).toMatchObject({ ok: true });
  const repaired = repairState(engine);
  expect(engine.undo()).toMatchObject({ ok: true });
  expect(repairState(engine)).toStrictEqual(before);
  expect(engine.snapshot().history.canUndo).toBe(false);
  expect(engine.redo()).toMatchObject({ ok: true });
  const beforeMissing = engine.snapshot();
  expect(engine.execute('repair.remove', { id: 'rep_missing' })).toEqual({
    ok: false,
    error: { code: 'not_found', id: 'rep_missing' },
  });
  expect(engine.snapshot()).toBe(beforeMissing);
  expect(engine.execute('repair.remove', { id: current })).toMatchObject({ ok: true });
  expect(repairState(engine)).toStrictEqual(before);
  expect(engine.undo()).toMatchObject({ ok: true });
  expect(repairState(engine)).toStrictEqual(repaired);
});

test('repair_remove_keeps_measurement_stale_while_another_repair_affects_it', () => {
  const takenAt = '2026-12-03T10:00:00.0002Z';
  const doc = newBoardDoc('Sünteetiline remondiplaat');
  doc.components.push(component(own.c, 'C1', [own]));
  doc.measurements.push({ ...measurement('msr_own', own), takenAt });
  const { engine, host } = createEngine({
    modules: engineFeatures,
    reserved: RESERVED_FIELDS,
    clock: { now: () => time },
  });
  host.load('repair-test', doc, false);

  const affects = { component: own.c };
  const repairs = [
    { ...action(affects, 'rep_removed'), at: '2026-12-03T10:00:00.0003Z' },
    { ...action(affects, 'rep_later'), at: '2026-12-03T10:00:00.0004Z' },
    { ...action(affects, 'rep_z_equal'), at: takenAt },
    { ...action(affects, 'rep_a_equal'), at: takenAt },
    { ...action(affects, 'rep_earlier'), at: '2026-12-03T10:00:00.0001Z' },
    { ...action({ nothing: true }, 'rep_unrelated'), at: '2026-12-03T10:00:00.0005Z' },
  ];
  for (const repair of repairs) {
    expect(engine.execute('repair.add', repair)).toMatchObject({ ok: true });
  }

  const staleByRepairId = () => engine.snapshot().doc.measurements[0]?.staleByRepairId;
  expect(staleByRepairId()).toBe('rep_removed');
  for (const [id, replacement] of [
    ['rep_removed', 'rep_z_equal'],
    ['rep_z_equal', 'rep_a_equal'],
    ['rep_a_equal', 'rep_later'],
  ] as const) {
    expect(engine.execute('repair.remove', { id })).toMatchObject({ ok: true });
    expect.soft(staleByRepairId(), `replacement after removing ${id}`).toBe(replacement);
  }

  expect(engine.execute('repair.remove', { id: 'rep_later' })).toMatchObject({ ok: true });
  expect.soft(staleByRepairId()).toBeUndefined();
  expect(engine.undo()).toMatchObject({ ok: true });
  expect.soft(staleByRepairId()).toBe('rep_later');
});
