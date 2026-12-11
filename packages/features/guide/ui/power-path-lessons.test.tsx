// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import { openBeepAnchor } from '../../measurements/ui';
import { resetBeepTool, startBeepPair, useBeepStore } from '../../measurements/ui/beep-store';
import {
  addKeyPoint,
  click,
  connection,
  connectorBoard,
  withConnector,
  finishInspection,
  header,
  lesson,
  minus,
  mountGuide,
  next,
  pin,
  reading,
  testPoint,
} from './guide-panel-test-helpers';
import { guideEt } from './i18n/et';
import { createLessons, lessonIds, lessonTargets } from './lessons';

const session = { prepared: true };
const selection = { items: [] };

function begin() {
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  click(lesson(), 'Kinnitan');
}

function docWithConnector() {
  return withConnector(newBoardDoc('Katseplaat'));
}

function skipToShortCheck() {
  begin();
  for (let i = 0; i < 4; i++) next();
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
  resetBeepTool();
  localStorage.clear();
});

test('guide_short_check_records_three_answers', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const { engine, execute } = mountGuide(docWithConnector());
  skipToShortCheck();

  const initial = engine.snapshot();
  const beepState = useBeepStore.getState();
  const cases = [
    {
      label: 'Piiksub',
      beep: true,
      result: '+ ja − vahel kostis pidev piiks. See viitab lühisele. Ära ühenda toidet.',
    },
    {
      label: 'Ei piiksu',
      beep: false,
      result: '+ ja − vahel piiksu ei olnud.',
    },
    {
      label: 'Lühike piiks (kondeka vool)',
      beep: false,
      note: 'Lühike piiks (kondensaatori laadimine)',
      result: 'Lühike piiks viitab kondensaatori laadimisele.',
    },
  ];

  for (const [index, item] of cases.entries()) {
    click(lesson(), item.label);
    expect(execute).toHaveBeenCalledTimes(index + 1);
    expect(execute).toHaveBeenLastCalledWith('measurements.add', {
      id: expect.any(String),
      at: pin,
      ref: minus,
      mode: 'continuity',
      power: 'off',
      takenAt: expect.any(String),
      beep: item.beep,
      ...(item.note ? { note: item.note } : {}),
    });
    const recorded = { ...reading('short-test', pin, minus, item.beep), note: item.note };
    act(() =>
      engine.replace({
        ...initial,
        doc: { ...initial.doc, measurements: [recorded] },
        rev: index * 2 + 1,
      }),
    );
    expect(lesson().getByText(item.result)).toBeDefined();
    expect(engine.snapshot().doc.connections).toEqual(initial.doc.connections);
    expect(useBeepStore.getState()).toBe(beepState);
    act(() => engine.replace({ ...initial, rev: index * 2 + 2 }));
    expect(lesson().queryByText(item.result)).toBeNull();
  }

  cleanup();
  const skipped = docWithConnector();
  skipped.guide.skipped.push(lessonIds.prepare);
  const reopened = mountGuide(skipped);
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  finishInspection();
  for (let i = 0; i < 4; i++) next();
  click(lesson(), 'Ei piiksu');
  expect(reopened.execute).toHaveBeenCalledExactlyOnceWith(
    'measurements.add',
    expect.objectContaining({ power: 'unknown', at: pin, ref: minus, beep: false }),
  );
});

test('guide_ground_targets_connector_minus_pin', () => {
  const doc = docWithConnector();
  const named = doc.components[0]!;
  doc.roles.push({ id: 'ground', label: 'Maandus', kind: 'ground', color: '#000000' });
  named.pins.reverse();
  addKeyPoint(doc);
  const { engine, openers } = mountGuide(doc);
  const ground = createLessons(openers).find(({ id }) => id === lessonIds.ground)!;
  const initial = engine.snapshot();
  const snapshot = {
    ...initial,
    derived: {
      ...initial.derived,
      nets: {
        list: [{ key: 'GND', roleId: 'ground', roleConflict: false }],
        netOf: { [pinKey(minus)]: 'GND' },
      },
    },
  } as unknown as Snapshot;
  const otherSelected = {
    items: [{ kind: 'pin' as const, id: testPoint.p, componentId: testPoint.c }],
  };
  const expected = { kind: 'pin', pin: minus } as const;

  expect(lessonTargets(snapshot, selection).get(ground.id)).toEqual(expected);
  expect(lessonTargets(snapshot, otherSelected).get(ground.id)).toEqual(expected);
  expect(ground.evidence(snapshot, expected, session).status).toBe('done');

  const unnamed = {
    ...named,
    pins: named.pins.map((contact) => ({ ...contact, name: undefined })),
    board: {
      ...connectorBoard,
      footprint: 'area' as const,
      params: { w: 12, h: 4 },
      customPads: {
        '1': { local: { x: 0, y: 0 }, shape: 'circle' as const, sizeMm: 1.6, through: true },
        '2': { local: { x: 4, y: 0 }, shape: 'circle' as const, sizeMm: 1.6, through: true },
      },
    },
  };
  const updated = { ...snapshot, doc: { ...doc, components: [unnamed] } };
  expect(lessonTargets(updated, selection).get(ground.id)).toBeUndefined();

  const currentMinus = { ...minus, uid: 'replacement-uid' };
  const alternate = {
    ...named,
    id: 'j2',
    ref: 'J2',
    pins: named.pins.map((contact) => ({ ...contact, uid: 'j2_' + contact.uid })),
  };
  const sameNamedLater = { ...named, ref: 'J10' };
  const multiple = { ...snapshot, doc: { ...doc, components: [sameNamedLater, alternate] } };
  expect(lessonTargets(multiple, selection).get(ground.id)).toEqual({
    kind: 'pin',
    pin: { c: alternate.id, p: minus.p, uid: 'j2_' + minus.uid },
  });
  expect(lessonTargets(multiple, selection, named.id).get(ground.id)).toEqual(expected);
  const replaced = {
    ...snapshot,
    doc: {
      ...doc,
      components: [
        {
          ...named,
          pins: named.pins.map((contact) =>
            contact.id === minus.p ? { ...contact, uid: currentMinus.uid } : contact,
          ),
        },
      ],
    },
  };
  expect(lessonTargets(replaced, selection).get(ground.id)).toEqual({
    kind: 'pin',
    pin: currentMinus,
  });
  expect(ground.evidence(replaced, expected, session).status).toBe('pending');
});

test('guide_connections_never_use_short_check_pair', () => {
  const links: ReturnType<typeof newBoardDoc>['connections'] = [];
  const doc = { ...docWithConnector(), connections: links };
  addKeyPoint(doc);
  const { engine, openers } = mountGuide(doc);
  const initial = engine.snapshot();
  const snapshot = {
    ...initial,
    derived: {
      ...initial.derived,
      nets: {
        list: [
          { key: 'gnd', roleId: 'ground' },
          { key: 'rail', roleId: 'power' },
        ],
        netOf: { [pinKey(minus)]: 'gnd', [pinKey(pin)]: 'rail' },
      },
    },
  } as unknown as Snapshot;
  doc.roles.push({ id: 'ground', label: 'Maandus', kind: 'ground', color: '#000000' });
  const specs = createLessons({ ...openers, openBeepAnchor });
  const connect = specs.find(({ id }) => id === lessonIds.connect)!;
  const power = specs.find(({ id }) => id === lessonIds.power)!;
  const targets = lessonTargets(snapshot, selection);
  const groundTarget = targets.get(connect.id)!;
  expect(power).toBeDefined();
  const powerTarget = targets.get(power.id)!;

  expect(groundTarget).toEqual({ kind: 'pin', pin: minus });
  expect(powerTarget).toEqual({ kind: 'pin', pin });
  useSessionStore.setState({ sessionId: snapshot.sessionId });
  startBeepPair(pin, testPoint, { x: 1, y: 1 });
  expect(connect.open(snapshot, groundTarget)).toEqual({ opened: true });
  expect(useBeepStore.getState()).toMatchObject({
    anchor: minus,
    target: null,
    targetAt: null,
    focusTarget: false,
  });
  expect(useSessionStore.getState().toolId).toBe('measurements.beep');
  expect(power.open(snapshot, powerTarget)).toEqual({ opened: true });
  expect(useBeepStore.getState()).toMatchObject({ anchor: pin, target: null });
  const beep = useBeepStore.getState();
  expect(openBeepAnchor(snapshot, { ...minus, uid: 'old-uid' })).toBe(false);
  expect(openBeepAnchor({ ...snapshot, sessionId: 'other-session' }, minus)).toBe(false);
  expect(useBeepStore.getState()).toBe(beep);

  doc.measurements.push(reading('short', pin, minus, true));
  links.push(connection('short-connected', pin, minus));
  doc.roles.push({ id: 'power', label: 'Toide', kind: 'power', color: '#ff0000' });
  expect(connect.evidence(snapshot, groundTarget, session).status).toBe('pending');
  expect(power.evidence(snapshot, powerTarget, session).status).toBe('pending');

  doc.measurements.push(reading('ground-linked', testPoint, minus, true));
  links.push(connection('ground-link', testPoint, minus));
  expect(connect.evidence(snapshot, groundTarget, session)).toMatchObject({
    status: 'done',
    measurementId: 'ground-linked',
  });
  doc.measurements.push(reading('power-linked', testPoint, pin, true));
  links.push(connection('power-link', testPoint, pin));
  doc.roles.pop();
  expect(power.evidence(snapshot, powerTarget, session).status).toBe('pending');
  doc.roles.push({ id: 'power', label: 'Toide', kind: 'power', color: '#ff0000' });
  expect(power.evidence(snapshot, powerTarget, session)).toMatchObject({
    status: 'done',
    measurementId: 'power-linked',
  });
});

test('guide_key_points_silence_names_relay', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const doc = docWithConnector();
  addKeyPoint(doc);
  doc.guide.skipped.push(
    'measurements.continuity',
    'nets.ground',
    'measurements.connect',
    'nets.power',
  );
  const { engine } = mountGuide(doc);
  begin();
  for (let i = 0; i < 8; i++) next();

  const initial = engine.snapshot();
  expect(lesson().getByText('Kontrolli, kas + jõuab plaadi põhipunktideni.')).toBeDefined();
  expect(lesson().getByText('Tegemata')).toBeDefined();
  const outside = reading('outside', testPoint, minus, true);
  act(() => engine.replace({ ...initial, doc: { ...doc, measurements: [outside] }, rev: 1 }));
  expect(lesson().getByText('Tegemata')).toBeDefined();
  const quiet = reading('quiet', testPoint, pin, false);
  act(() =>
    engine.replace({ ...initial, doc: { ...doc, measurements: [outside, quiet] }, rev: 2 }),
  );
  expect(lesson().getByText('Tehtud')).toBeDefined();
  expect(
    lesson().getByText(
      'Nende punktide vahel piiksu ei olnud. Vaata fotolt, mis jääb nende vahele: takisti või diood ei lase piiksu läbi.',
    ),
  ).toBeDefined();
  expect(lesson().getByText('Piiks puudub. Kas rada on katki?')).toBeDefined();
  click(lesson(), 'Näita vastust');
  expect(lesson().getByText(/Teel võib olla relee, lüliti või transistor/)).toBeDefined();
  expect(engine.snapshot().doc.connections).toEqual([]);
});

test('guide_short_beep_stops_unpowered_path', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const doc = docWithConnector();
  addKeyPoint(doc);
  const { engine, execute } = mountGuide(doc);
  skipToShortCheck();
  const initial = engine.snapshot();
  let rev = initial.rev;
  const replaceReadings = (measurements: Snapshot['doc']['measurements']) =>
    act(() => engine.replace({ ...initial, doc: { ...doc, measurements }, rev: ++rev }));
  const stopped = 'Toiteta õpitee peatub siin. Lühise otsimist see õpitee veel ei õpeta.';
  const beeping = reading('continuous', pin, minus, true);
  const unrelated = {
    ...reading('elsewhere', testPoint, minus, false),
    takenAt: '2026-01-01T10:01:00.000Z',
  };
  const quiet = {
    ...reading('quiet', minus, pin, false),
    takenAt: '2026-01-01T10:02:00.000Z',
  };
  const oldQuiet = { ...quiet, staleByRepairId: 'old-repair' };

  click(lesson(), 'Piiksub');
  expect(execute).toHaveBeenLastCalledWith(
    'measurements.add',
    expect.objectContaining({ at: pin, ref: minus, beep: true }),
  );
  replaceReadings([beeping]);
  expect(lesson().getByText(stopped)).toBeDefined();
  expect(lesson().getByText(/J1[.]1.*J1[.]2|J1[.]2.*J1[.]1/)).toBeDefined();
  expect(lesson().getByText('Õpitee lõpp: tehtud 6/10, vahele jäetud 0.')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Õpetaja · 6/10 tehtud' })).toBeDefined();
  expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();
  expect(lesson().queryByRole('button', { name: 'Jäta vahele' })).toBeNull();
  expect(lesson().queryByRole('button', { name: 'Ava võrgusilt' })).toBeNull();
  expect(engine.snapshot().doc.guide.skipped).toEqual([]);
  expect(engine.snapshot().doc.connections).toEqual([]);

  replaceReadings([beeping, unrelated, oldQuiet]);
  expect(lesson().getByText(stopped)).toBeDefined();
  click(lesson(), 'Ei piiksu');
  expect(execute).toHaveBeenLastCalledWith(
    'measurements.add',
    expect.objectContaining({ at: pin, ref: minus, beep: false }),
  );
  replaceReadings([beeping, unrelated, quiet]);
  expect(lesson().queryByText(stopped)).toBeNull();
  expect(lesson().getByRole('button', { name: 'Järgmine samm' })).toBeDefined();

  replaceReadings([beeping, unrelated]);
  expect(lesson().getByText(stopped)).toBeDefined();
  replaceReadings([]);
  expect(lesson().queryByText(stopped)).toBeNull();
  expect(lesson().getByRole('button', { name: 'Piiksub' })).toBeDefined();
  expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();

  cleanup();
  const reopened = mountGuide({ ...doc, measurements: [beeping, unrelated] });
  skipToShortCheck();
  expect(lesson().getByText(stopped)).toBeDefined();
  click(lesson(), 'Lühike piiks (kondeka vool)');
  expect(reopened.execute).toHaveBeenLastCalledWith(
    'measurements.add',
    expect.objectContaining({
      at: pin,
      ref: minus,
      beep: false,
      note: 'Lühike piiks (kondensaatori laadimine)',
    }),
  );
  const saved = reopened.engine.snapshot();
  const pulse = { ...quiet, note: 'Lühike piiks (kondensaatori laadimine)' };
  act(() =>
    reopened.engine.replace({
      ...saved,
      rev: saved.rev + 1,
      doc: { ...saved.doc, measurements: [...saved.doc.measurements, pulse] },
    }),
  );
  next();
  expect(lesson().getByText('Märgi J1 − jalg maaks.')).toBeDefined();
});

test('guide_unnamed_connector_needs_plus_minus_names', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const doc = docWithConnector();
  const placed = doc.components[0]!;
  placed.pins = placed.pins.map((pin) => ({ ...pin, name: undefined }));
  const { engine } = mountGuide(doc);
  const initial = engine.snapshot();
  const place = { kind: 'component', id: placed.id };
  expect(lessonTargets(initial, selection).get(lessonIds.place)).toEqual(place);
  expect(lessonTargets(initial, selection).get(lessonIds.continuity)).toBeUndefined();
  expect(lessonTargets(initial, selection).get(lessonIds.ground)).toBeUndefined();
  expect(lessonTargets(initial, selection, null, true).get(lessonIds.continuity)).toEqual({
    kind: 'pair',
    at: pin,
    ref: minus,
  });

  begin();
  for (let i = 0; i < 3; i++) next();
  expect(lesson().getByText('Kui pistikul pole + ja − märke, nimeta jalad + ja −.')).toBeDefined();
  expect(
    lesson().getByText(
      'Polaarsuse leiad piiksuga: pane sondid pistiku jalale ja suure kondensaatori triibuga jalale. Piiksub → see on −.',
    ),
  ).toBeDefined();
  expect(lesson().getByText('Tegemata')).toBeDefined();
  expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();

  const rename = (names: (string | undefined)[], rev: number) => ({
    ...initial,
    doc: {
      ...initial.doc,
      components: [{ ...placed, pins: placed.pins.map((pin, i) => ({ ...pin, name: names[i] })) }],
    },
    rev,
  });
  const partlyNamed = rename([undefined, '+'], 1);
  act(() => engine.replace(partlyNamed));
  expect(lessonTargets(partlyNamed, selection).get(lessonIds.continuity)).toBeUndefined();
  expect(lesson().getByText('Tegemata')).toBeDefined();
  expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();

  const named = rename(['-', '+'], 2);
  act(() => engine.replace(named));
  expect(lessonTargets(named, selection).get(lessonIds.continuity)).toEqual({
    kind: 'pair',
    at: minus,
    ref: pin,
  });
  expect(lessonTargets(named, selection).get(lessonIds.ground)).toEqual({ kind: 'pin', pin });
  expect(lesson().getByText('Tehtud')).toBeDefined();
  expect(lesson().queryByText('Kui pistikul pole + ja − märke, nimeta jalad + ja −.')).toBeNull();
  next();
  expect(lesson().getByRole('button', { name: 'Ei piiksu' })).toBeDefined();
});

test('guide_end_reports_done_and_skipped', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const assertEnd = (done: number, skipped: number) => {
    const end = `Õpitee lõpp: tehtud ${done}/10, vahele jäetud ${skipped}.`;
    expect(lesson().getByText(end, { selector: 'p' })).toBeDefined();
    expect(screen.getByRole('button', { name: `Õpetaja · ${done}/10 tehtud` })).toBeDefined();
    fireEvent.click(header());
    expect(header().textContent).toContain(end);
    cleanup();
  };

  const skipped = newBoardDoc('Vahele jäetud');
  skipped.guide.skipped.push(...Object.values(lessonIds));
  mountGuide(skipped);
  click(screen, 'Õpetaja · 0/10 tehtud');
  for (let i = 0; i < 10; i++) next();
  assertEnd(0, 10);

  const partial = docWithConnector();
  partial.guide.skipped.push(
    lessonIds.photo,
    lessonIds.continuity,
    lessonIds.ground,
    lessonIds.connect,
    lessonIds.power,
    lessonIds.keypoints,
  );
  mountGuide(partial);
  begin();
  for (let i = 0; i < 9; i++) next();
  assertEnd(5, 5);

  const complete = docWithConnector();
  const railPoint = { c: 'u2', p: '1', uid: 'pin_u2_1' };
  addKeyPoint(complete);
  const keyPoint = complete.components[1]!;
  complete.components.push({
    ...keyPoint,
    id: railPoint.c,
    ref: 'U2',
    pins: [{ id: railPoint.p, uid: railPoint.uid, name: 'VCC', nc: false }],
  });
  complete.roles.push(
    { id: 'ground', label: 'Maandus', kind: 'ground', color: '#000000' },
    { id: 'power', label: 'Toide', kind: 'power', color: '#ff0000' },
  );
  complete.measurements.push(
    reading('short', pin, minus, false),
    reading('ground-linked', testPoint, minus, true),
    reading('power-linked', railPoint, pin, true),
    reading('keypoint', testPoint, pin, false),
  );
  complete.connections.push(
    connection('ground-link', testPoint, minus),
    connection('power-link', railPoint, pin),
  );
  const { engine } = mountGuide(complete);
  skipToShortCheck();
  const current = engine.snapshot();
  act(() =>
    engine.replace({
      ...current,
      rev: current.rev + 1,
      derived: {
        ...current.derived,
        nets: {
          list: [
            { key: 'gnd', roleId: 'ground' },
            { key: 'rail', roleId: 'power' },
          ],
          netOf: { [pinKey(minus)]: 'gnd', [pinKey(pin)]: 'rail' },
        },
      },
    } as unknown as Snapshot),
  );
  next();
  click(lesson(), 'Jah, see');
  for (let i = 0; i < 4; i++) next();
  assertEnd(10, 0);
});

test('guide_inspect_lesson_records_answer', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  for (const answer of ['Leidsin kahtlase koha', 'Kahjustusi ei leidnud']) {
    const { engine, execute } = mountGuide(newBoardDoc('Katseplaat'));
    const initial = engine.snapshot();
    click(screen, 'Õpetaja · 0/10 tehtud');
    expect(
      lesson().getByRole('heading', { name: 'Vaata plaat enne mõõtmist silmaga üle.' }),
    ).toBeDefined();
    expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();

    click(lesson(), answer);
    const reflects = answer === 'Kahjustusi ei leidnud';
    expect(Boolean(lesson().queryByText(guideEt.inspect.reflect.question))).toBe(reflects);
    expect(Boolean(lesson().queryByRole('button', { name: guideEt.showAnswer }))).toBe(reflects);
    if (reflects) {
      click(lesson(), guideEt.showAnswer);
      expect(lesson().getByText(guideEt.inspect.reflect.answer)).toBeDefined();
    }
    expect(lesson().getByText('Tehtud')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Õpetaja · 1/10 tehtud' })).toBeDefined();
    expect(engine.snapshot()).toBe(initial);
    expect(execute).not.toHaveBeenCalled();
    next();

    expect(lesson().getByRole('button', { name: 'Kinnitan' })).toBeDefined();
    expect(lesson().getByText('Tegemata')).toBeDefined();
    act(() => engine.replace({ ...initial, sessionId: 'session-reopened' }));
    click(screen, 'Õpetaja · 0/10 tehtud');
    expect(lesson().getByRole('button', { name: answer })).toBeDefined();
    expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();
    cleanup();
  }
});

test('guide_place_lesson_shows_suspect_line_after_found', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const reminder = 'Paiguta ka kahtlane komponent ja kirjuta „Märkused“ lahtrisse, mida nägid.';
  const polarityHelp = 'Kui pistikul pole + ja − märke, nimeta jalad + ja −.';
  for (const answer of ['Leidsin kahtlase koha', 'Kahjustusi ei leidnud', undefined]) {
    const doc = docWithConnector();
    if (!answer) doc.guide.skipped.push('guide.inspect');
    if (answer === 'Leidsin kahtlase koha')
      doc.components[0]!.pins = doc.components[0]!.pins.map((pin) => ({ ...pin, name: undefined }));
    const { engine } = mountGuide(doc);
    click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
    if (answer) click(lesson(), answer);
    next();
    click(lesson(), 'Kinnitan');
    for (let i = 0; i < 3; i++) next();

    expect(
      lesson().getByRole('heading', { name: 'Leia fotolt toitepistik ja paiguta see.' }),
    ).toBeDefined();
    if (answer === 'Leidsin kahtlase koha') {
      expect(lesson().getByText(polarityHelp)).toBeDefined();
      expect(lesson().getByText(reminder)).toBeDefined();
      const current = engine.snapshot();
      act(() => engine.replace({ ...current, doc: docWithConnector(), rev: current.rev + 1 }));
      expect(lesson().getByText('Tehtud')).toBeDefined();
      expect(lesson().queryByText(polarityHelp)).toBeNull();
      expect(lesson().getByText(reminder)).toBeDefined();
    } else {
      expect(lesson().queryByText(reminder)).toBeNull();
    }
    cleanup();
  }
});
