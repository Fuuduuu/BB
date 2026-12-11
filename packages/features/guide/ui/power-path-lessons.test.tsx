// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import { snapshot as emptySnapshot } from '../../../client/src/__tests__/fakes';
import { click, componentId, lesson, mountGuide, next } from './guide-panel-test-helpers';
import { createLessons, lessonIds, lessonTargets, projectTarget } from './lessons';

const plus = { c: componentId, p: '1', uid: 'pin_plus' };
const ground = { c: componentId, p: '2', uid: 'pin_ground' };
const cathode = { c: 'cmp_d1', p: '1', uid: 'pin_cathode' };
const memory = { powerConnectorId: componentId, powerPlusPin: plus };
const shortPair = { kind: 'pair', ref: ground, at: plus };
const routePair = { kind: 'pair', ref: ground, at: cathode };
const session = { prepared: true };

function selection(pin: typeof plus) {
  return { items: [{ kind: 'pin' as const, id: pin.p, componentId: pin.c }] };
}

function board(practice = false) {
  const snapshot = emptySnapshot();
  const doc = newBoardDoc('Toiterada');
  const board = {
    footprint: 'area',
    params: { w: 12, h: 4 },
    center: { x: 160, y: 100 },
    side: 'top' as const,
    rotationDeg: 0,
    scaleX: 1,
    scaleY: 1,
    customPads: {
      '1': { local: { x: 0, y: 0 }, shape: 'circle' as const, sizeMm: 1.6, through: true },
      '2': { local: { x: 4, y: 0 }, shape: 'circle' as const, sizeMm: 1.6, through: true },
    },
  };
  doc.photos.push({
    id: 'own-photo',
    name: 'Toiterada.png',
    widthPx: 1200,
    heightPx: 760,
    side: 'top',
    transform: 'none',
  });
  doc.activePhotoId = 'own-photo';
  doc.scale.calibrated = true;
  const connector = {
    id: componentId,
    ref: practice ? 'J1' : 'J2',
    kind: 'connector' as const,
    marking: '',
    value: '',
    note: '',
    dnp: false,
    identified: true,
    pins: [
      { id: '1', uid: plus.uid, nc: false },
      { id: '2', uid: ground.uid, nc: false },
    ],
    board,
  };
  doc.components.push(connector, {
    ...connector,
    id: cathode.c,
    ref: 'D1',
    kind: 'diode',
    pins: [{ id: cathode.p, uid: cathode.uid, name: 'K', nc: false }],
    board: { ...board, center: { x: 200, y: 100 } },
  });
  doc.roles.push({ id: 'role-ground', label: 'Maandus', kind: 'ground', color: '#000000' });
  return {
    ...snapshot,
    doc,
    derived: {
      ...snapshot.derived,
      nets: {
        list: [
          {
            key: 'gnd',
            name: 'Maandus',
            roleId: 'role-ground',
            roleConflict: false,
            conflictingRoles: [],
          },
        ],
        netOf: { [pinKey(ground)]: 'gnd' },
      } as unknown as Snapshot['derived']['nets'],
    },
  };
}

function owners() {
  const opened = () => ({ opened: true as const });
  return {
    openPhoto: opened,
    openCalibration: opened,
    importPhoto: opened,
    openLibrary: () => true,
    openOwnPin: () => true,
    openContinuity: vi.fn(() => true),
    openShortCheck: vi.fn(() => true),
  };
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
  useViewStore.getState().reset();
  localStorage.clear();
});

test('guide_pins_lesson_names_power_plus_pin', () => {
  localStorage.setItem('pcbk.guide.tools', '["multimeter"]');
  const snapshot = board();
  expect(lessonTargets(snapshot, selection(plus)).get(lessonIds.pins)).toBeUndefined();
  const { engine, execute } = mountGuide(snapshot.doc);
  act(() => engine.replace({ ...engine.snapshot(), derived: snapshot.derived }));
  const select = (pin: typeof plus) =>
    act(() => {
      useSessionStore.getState().setSelection(selection(pin));
    });
  select(plus);
  click(screen, /^Õpetaja · \d+\/\d+ tehtud$/);
  click(lesson(), 'Kinnitan');
  next();
  next();
  next();
  next();

  expect(lesson().getByRole('heading', { name: 'Leia J2 plussjalg (+).' })).toBeDefined();
  expect(lesson().queryByRole('button', { name: 'Järgmine samm' })).toBeNull();
  click(lesson(), 'Jah, see');
  next();
  select(ground);
  click(lesson(), 'Jah, see');
  next();
  select(cathode);

  expect(lesson().getByText('Ava Piiks, klõpsa J2.2, siis J2.1.')).toBeDefined();
  expect(execute).not.toHaveBeenCalled();
});

test('guide_short_check_pairs_ground_with_plus_pin', () => {
  const openers = owners();
  const short = createLessons(openers).find(({ id }) => id === lessonIds.continuity)!;
  const own = board();
  const noPlus = lessonTargets(own, selection(cathode), ground).get(short.id) ?? projectTarget;
  expect(short.evidence(own, noPlus, session)).toEqual({
    status: 'pending',
    missing: 'Vali esmalt jalatunnis plussjalg.',
  });
  expect(short.open(own, noPlus)).toMatchObject({ opened: false });
  expect(openers.openShortCheck).not.toHaveBeenCalled();

  for (const practice of [false, true]) {
    const snapshot = board(practice);
    const target = lessonTargets(snapshot, selection(cathode), ground, practice, memory).get(
      short.id,
    );
    expect(target).toEqual(shortPair);
    expect(short.open(snapshot, target!)).toEqual({ opened: true });
    expect(openers.openShortCheck).toHaveBeenLastCalledWith(snapshot, ground, plus);
    for (const beep of [false, true]) {
      const measurementId = beep ? 'beep' : 'silence';
      snapshot.doc.measurements.push({
        id: measurementId,
        mode: 'continuity',
        at: plus,
        ref: ground,
        atLabel: '1',
        refLabel: '2',
        takenAt: beep ? '2026-12-11T08:01:00Z' : '2026-12-11T08:00:00Z',
        power: 'off',
        source: 'beep_mode',
        beep,
      });
      expect(short.evidence(snapshot, target!, session)).toMatchObject({
        status: 'done',
        measurementId,
      });
      expect(snapshot.doc.connections).toEqual([]);
    }
  }

  expect(openers.openContinuity).not.toHaveBeenCalled();
  const { openShortCheck, ...withoutShortCheck } = openers;
  expect(openShortCheck).toHaveBeenCalledTimes(2);
  const unavailable = createLessons(withoutShortCheck).find(({ id }) => id === short.id)!;
  expect(unavailable.open(own, { kind: 'pair', ref: ground, at: plus })).toMatchObject({
    opened: false,
  });
  expect(openers.openContinuity).not.toHaveBeenCalled();
});

test('guide_connect_lesson_never_pairs_plus_with_ground', () => {
  const openers = owners();
  const connect = createLessons(openers).find(({ id }) => id === lessonIds.connect)!;
  const own = board();
  const same = lessonTargets(own, selection(plus), ground, false, memory);
  expect(same.get(lessonIds.connect)).toBeUndefined();
  expect(same.get(lessonIds.trace)).toBeUndefined();
  expect(connect.open(own, projectTarget)).toEqual({
    opened: false,
    reason: 'Vali jalg, kuhu rada viib.',
  });
  expect(openers.openContinuity).not.toHaveBeenCalled();
  const valid = lessonTargets(own, selection(cathode), ground, false, memory);
  expect(valid.get(lessonIds.connect)).toEqual(routePair);
  expect(valid.get(lessonIds.trace)).toEqual(routePair);
  const practice = lessonTargets(board(true), selection(plus), ground, true);
  expect(practice.get(lessonIds.connect)).toEqual(routePair);
  expect(practice.get(lessonIds.trace)).toEqual(routePair);
  own.doc.components[0]!.pins[0]!.uid = 'new_plus_uid';
  const afterReplacement = lessonTargets(own, selection(cathode), ground, false, memory);
  for (const id of [lessonIds.continuity, lessonIds.connect, lessonIds.trace]) {
    expect(afterReplacement.get(id)).toBeUndefined();
  }
});
