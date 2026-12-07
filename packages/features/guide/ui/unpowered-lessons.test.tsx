import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { expect, test, vi } from 'vitest';
import type { LessonTarget } from '../contract';
import { createLessons, groundUids, lessonIds, lessonTargets, measurementHow } from './lessons';
import { practiceBoard } from './practice';

const ground = { c: 'j1', p: '2', uid: 'ground' } as const;
const cathode = { c: 'd1', p: '1', uid: 'cathode' } as const;
const other = { c: 'd1', p: '2', uid: 'other' } as const;
const pair = { kind: 'pair', ref: ground, at: cathode } as const;
const session = { prepared: true };

function board(practice = false) {
  const measurements: Snapshot['doc']['measurements'][number][] = [];
  const snapshot = {
    doc: {
      activePhotoId: 'photo',
      photos: [{ id: 'photo', name: practice ? practiceBoard.photoName : 'Oma plaat.png' }],
      components: [
        { id: 'j1', ref: 'J1', pins: [{ id: '2', uid: ground.uid }] },
        {
          id: 'd1',
          ref: 'D1',
          board: {},
          pins: [
            { id: '1', name: 'K', uid: cathode.uid },
            { id: '2', name: 'A', uid: other.uid },
          ],
        },
      ],
      measurements,
      roles: [{ id: 'role-ground', label: 'Maandus', kind: 'ground', color: '#000000' }],
      connections: [],
    },
    derived: {
      nets: {
        list: [
          { key: 'gnd', roleId: 'role-ground', roleConflict: false },
          { key: 'signal', roleConflict: false },
          { key: 'other', roleConflict: false },
        ],
        netOf: { [pinKey(ground)]: 'gnd', [pinKey(cathode)]: 'signal', [pinKey(other)]: 'other' },
      },
    },
  } as unknown as Snapshot;
  return { snapshot, measurements };
}

function measure(id: string, at: MeasuredPin, ref: MeasuredPin, beep: boolean, second = 0) {
  return {
    id,
    mode: 'continuity' as const,
    at,
    ref,
    atLabel: at.uid,
    refLabel: ref.uid,
    takenAt: `2026-01-01T10:00:0${second}.000Z`,
    power: 'off' as const,
    source: 'beep_mode' as const,
    beep,
  };
}

function lessons() {
  const openContinuity = vi.fn(() => true);
  const openNetRole = vi.fn(() => true);
  return {
    openContinuity,
    openNetRole,
    specs: createLessons({
      openPhoto: () => ({ opened: true }),
      openCalibration: () => ({ opened: true }),
      importPhoto: () => ({ opened: true }),
      openLibrary: () => true,
      openOwnPin: () => true,
      openContinuity,
      openNetRole,
    }),
  };
}

test('guide_requires_ground_role_and_continuity_for_the_exact_pair', () => {
  const { snapshot, measurements } = board();
  const { specs, openContinuity, openNetRole } = lessons();
  const continuity = specs.find(({ id }) => id === lessonIds.continuity)!;
  const groundLesson = specs.find(({ id }) => id === lessonIds.ground)!;
  const selected = { items: [{ kind: 'pin' as const, id: cathode.p, componentId: cathode.c }] };
  const chosen = lessonTargets(snapshot, selected, ground).get(lessonIds.continuity)!;
  expect(chosen).toEqual(pair);
  expect(continuity.open(snapshot, chosen)).toEqual({ opened: true });
  expect(openContinuity).toHaveBeenCalledExactlyOnceWith(snapshot, ground, cathode);
  expect(continuity.open(snapshot, { ...pair, at: { ...cathode, uid: 'old-uid' } }).opened).toBe(
    false,
  );
  expect(openContinuity).toHaveBeenCalledTimes(1);
  expect(groundLesson.open(snapshot, { kind: 'pin', pin: ground })).toEqual({ opened: true });
  expect(openNetRole).toHaveBeenCalledExactlyOnceWith(snapshot, ground);
  expect(snapshot.doc.measurements).toEqual([]);
  const groundTarget: LessonTarget = { kind: 'pin', pin: ground };
  expect(groundUids(snapshot)).toEqual(new Set([ground.uid]));
  expect(lessonTargets(snapshot, selected, ground).get(lessonIds.ground)).toEqual(groundTarget);
  expect(groundLesson.evidence(snapshot, groundTarget, session).status).toBe('done');
  expect(groundLesson.evidence(snapshot, { kind: 'pin', pin: other }, session).status).toBe(
    'pending',
  );
  expect(measurementHow(snapshot, pair)).toBe('full');

  measurements.push(measure('unrelated', other, ground, true));
  expect(continuity.evidence(snapshot, pair, session).status).toBe('pending');
  expect(measurementHow(snapshot, pair)).toBe('target');

  measurements.splice(0, 1, measure('matched', cathode, ground, true, 1));
  expect(continuity.evidence(snapshot, pair, session)).toMatchObject({
    status: 'done',
    measurementId: 'matched',
  });
  expect(measurementHow(snapshot, pair)).toBe('short');
  measurements.push(measure('reversed', ground, cathode, false, 2));
  expect(continuity.evidence(snapshot, pair, session)).toMatchObject({
    status: 'done',
    measurementId: 'reversed',
  });
  measurements[1] = { ...measurements[1]!, staleByRepairId: 'repair' };
  expect(continuity.evidence(snapshot, pair, session)).toMatchObject({ measurementId: 'matched' });
  expect(snapshot.doc.connections).toEqual([]);

  const practice = board(true);
  expect(lessonTargets(practice.snapshot, { items: [] }).get(lessonIds.continuity)).toEqual(pair);
  practice.measurements.push(measure('silence', cathode, ground, false, 2));
  expect(measurementHow(practice.snapshot, pair)).toBe('full');
  expect(continuity.evidence(practice.snapshot, pair, session)).toEqual({
    status: 'pending',
    missing: 'Salvestasid „Ei piiksu“. Ootasid piiksu.',
  });
  practice.measurements.push(measure('beep', cathode, ground, true, 3));
  expect(continuity.evidence(practice.snapshot, pair, session)).toMatchObject({
    measurementId: 'beep',
  });
});
