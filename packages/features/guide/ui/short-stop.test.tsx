// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import {
  click,
  connectorBoard,
  docWithConnector,
  lesson,
  minus,
  mountGuide,
  next,
  pin,
  reading,
  skipToShortCheck,
  unmountGuide,
} from './guide-panel-test-helpers';

afterEach(() => {
  unmountGuide();
  localStorage.clear();
});

const shortStop = 'Toiteta õpitee peatub siin. Lühise otsimist see õpitee veel ei õpeta.';

function openShortCheck(doc: Snapshot['doc']) {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const mounted = mountGuide(doc);
  skipToShortCheck();
  return mounted;
}

function appendReading(
  engine: ReturnType<typeof mountGuide>['engine'],
  value: Snapshot['doc']['measurements'][number],
) {
  const snapshot = engine.snapshot();
  act(() =>
    engine.replace({
      ...snapshot,
      rev: snapshot.rev + 1,
      doc: { ...snapshot.doc, measurements: [...snapshot.doc.measurements, value] },
    }),
  );
}

test('guide_short_stop_orders_mixed_precision_timestamps', () => {
  const { engine } = openShortCheck(docWithConnector(newBoardDoc));
  const initial = engine.snapshot();
  let rev = initial.rev;
  for (const newerBeeps of [true, false]) {
    const earlier = {
      ...reading('earlier', pin, minus, !newerBeeps),
      takenAt: '2026-01-01T10:00:00Z',
    };
    const later = {
      ...reading('later', minus, pin, newerBeeps),
      takenAt: '2026-01-01T10:00:00.500Z',
    };
    for (const measurements of [
      [earlier, later],
      [later, earlier],
    ]) {
      act(() => engine.replace({ ...initial, doc: { ...initial.doc, measurements }, rev: ++rev }));
      expect(Boolean(lesson().queryByText(shortStop))).toBe(newerBeeps);
    }
  }
});

test('guide_short_stop_keeps_other_connector_after_reopen', () => {
  const doc = docWithConnector(newBoardDoc);
  const first = doc.components[0]!;
  const connector = (ref: string) => {
    const id = ref.toLowerCase();
    const at = { ...pin, c: id, uid: id + '_plus' };
    const ground = { ...minus, c: id, uid: id + '_minus' };
    return {
      at,
      ref: ground,
      component: {
        ...first,
        id,
        ref,
        pins: first.pins.map((part) => ({ ...part, uid: part.id === '1' ? at.uid : ground.uid })),
      },
    };
  };
  const second = connector('J2');
  const tenth = connector('J10');
  const stoppedOn = (ref: string) => {
    expect(lesson().getByText(shortStop)).toBeDefined();
    expect(
      lesson().getByText(new RegExp(`${ref}[.]1.*${ref}[.]2|${ref}[.]2.*${ref}[.]1`)),
    ).toBeDefined();
  };

  const j2Beep = reading('j2-beep', second.at, second.ref, true);
  const { engine, execute } = openShortCheck({
    ...doc,
    components: [second.component],
    measurements: [j2Beep],
  });
  stoppedOn('J2');
  const initial = engine.snapshot();
  act(() =>
    engine.replace({
      ...initial,
      rev: initial.rev + 1,
      sessionId: 'session-reopened',
      doc: { ...initial.doc, components: [tenth.component, second.component, first] },
    }),
  );
  skipToShortCheck();
  stoppedOn('J2');
  appendReading(engine, reading('j1-quiet', pin, minus, false));
  appendReading(engine, {
    ...reading('j10-beep', tenth.at, tenth.ref, true),
    takenAt: '2026-01-01T10:01:00Z',
  });
  stoppedOn('J2');

  const saved = engine.snapshot();
  act(() =>
    engine.replace({
      ...saved,
      rev: saved.rev + 1,
      doc: { ...saved.doc, components: [tenth.component, first] },
    }),
  );
  stoppedOn('J10');
  act(() => engine.replace({ ...saved, rev: saved.rev + 2 }));
  stoppedOn('J2');

  click(lesson(), 'Ei piiksu');
  expect(execute).toHaveBeenLastCalledWith(
    'measurements.add',
    expect.objectContaining({ at: second.at, ref: second.ref, beep: false }),
  );
  appendReading(engine, {
    ...reading('j2-quiet', second.at, second.ref, false),
    takenAt: '2026-01-01T10:02:00Z',
  });
  stoppedOn('J10');
  appendReading(engine, {
    ...reading('j10-quiet', tenth.at, tenth.ref, false),
    takenAt: '2026-01-01T10:03:00Z',
  });
  expect(lesson().queryByText(shortStop)).toBeNull();

  const cleared = engine.snapshot();
  act(() =>
    engine.replace({
      ...cleared,
      rev: cleared.rev + 1,
      doc: { ...cleared.doc, measurements: [] },
    }),
  );
  click(lesson(), 'Näita vihjet');
  click(lesson(), 'Näita kohta');
  expect(screen.getByText('Otsi siit · J1', { selector: 'text' })).toBeDefined();
  appendReading(engine, { ...j2Beep, id: 'j2-beep-again', takenAt: '2026-01-01T10:04:00Z' });
  stoppedOn('J2');
  expect(screen.getByText('Otsi siit · J2', { selector: 'text' })).toBeDefined();
});

test('guide_short_stop_survives_new_connector_over_power_points', () => {
  const doc = docWithConnector(newBoardDoc);
  const connector = doc.components[0]!;
  doc.components = ['power_plus', 'power_minus'].map((type, index) => ({
    ...connector,
    id: 'w' + (index + 1),
    ref: 'W' + (index + 1),
    kind: 'wire_point',
    pins: [{ id: '1', uid: 'point_' + (index + 1), nc: false }],
    board: { ...connectorBoard, footprint: 'point', params: { type } },
  }));
  const plusPoint = { c: 'w1', p: '1', uid: 'point_1' };
  const minusPoint = { c: 'w2', p: '1', uid: 'point_2' };
  doc.measurements = [reading('point-beep', plusPoint, minusPoint, true)];
  const { engine, execute } = openShortCheck(doc);
  expect(lesson().getByText(shortStop)).toBeDefined();
  const initial = engine.snapshot();
  act(() =>
    engine.replace({
      ...initial,
      rev: initial.rev + 1,
      doc: { ...doc, components: [connector, ...doc.components] },
    }),
  );
  appendReading(engine, reading('j1-quiet', pin, minus, false));
  expect(lesson().getByText(shortStop)).toBeDefined();
  click(lesson(), 'Lühike piiks (kondeka vool)');
  expect(execute).toHaveBeenLastCalledWith(
    'measurements.add',
    expect.objectContaining({ at: plusPoint, ref: minusPoint, beep: false }),
  );
  appendReading(engine, {
    ...reading('point-pulse', plusPoint, minusPoint, false),
    takenAt: '2026-01-01T10:01:00Z',
    note: 'Lühike piiks (kondensaatori laadimine)',
  });
  expect(lesson().queryByText(shortStop)).toBeNull();
});

test('guide_short_stop_keeps_unconfirmed_ground_pending', () => {
  const doc = docWithConnector(newBoardDoc);
  doc.roles.push({ id: 'ground', label: 'Maandus', kind: 'ground', color: '#000000' });
  doc.measurements = [reading('j1-quiet', pin, minus, false)];
  const { engine } = openShortCheck(doc);
  const initial = engine.snapshot();
  act(() =>
    engine.replace({
      ...initial,
      rev: initial.rev + 1,
      derived: {
        ...initial.derived,
        nets: {
          list: [{ key: 'GND', roleId: 'ground', roleConflict: false }],
          netOf: { [pinKey(minus)]: 'GND' },
        },
      },
    } as unknown as Snapshot),
  );
  next();
  expect(lesson().getByRole('button', { name: 'Jah, see' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Õpetaja · 6/10 tehtud' })).toBeDefined();
  appendReading(engine, {
    ...reading('j1-beep', pin, minus, true),
    takenAt: '2026-01-01T10:01:00Z',
  });
  expect(lesson().getByText(shortStop)).toBeDefined();
  expect(screen.getByRole('button', { name: 'Õpetaja · 6/10 tehtud' })).toBeDefined();
  appendReading(engine, {
    ...reading('j1-quiet-again', pin, minus, false),
    takenAt: '2026-01-01T10:02:00Z',
  });
  next();
  expect(lesson().getByRole('button', { name: 'Jah, see' })).toBeDefined();
});
