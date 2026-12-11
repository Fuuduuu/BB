import { EngineProvider } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { useSessionStore, useViewStore } from '@pcbk/ui';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import {
  FakeEngine,
  FakeProjects,
  snapshot as emptySnapshot,
} from '../../../client/src/__tests__/fakes';
import { openTrace as openOwnedTrace } from '../../connections/ui';
import { guideProgress } from '../contract';
import { GuidePanel } from './GuidePanel';
import {
  createLessons,
  groundUids,
  latestPairReading,
  lessonIds,
  lessonTargets,
  measurementHow,
  pairConnection,
} from './lessons';
import { isPracticeBoard, PRACTICE_PHOTO_SHA256, practiceBoard, practicePhotoId } from './practice';

const plus = { c: 'j1', p: '1', uid: 'plus' } as const;
const ground = { c: 'j1', p: '2', uid: 'ground' } as const;
const cathode = { c: 'd1', p: '1', uid: 'cathode' } as const;
const other = { c: 'd1', p: '2', uid: 'other' } as const;
const shortPair = { kind: 'pair', ref: ground, at: plus } as const;
const groundTarget = { kind: 'pin', pin: ground } as const;
const pair = { kind: 'pair', ref: ground, at: cathode } as const;
const session = { prepared: true };

function board(practice = false) {
  const measurements: Snapshot['doc']['measurements'][number][] = [];
  const connections: Snapshot['doc']['connections'][number][] = [];
  const photoId = practice ? 'practice-photo' : 'photo';
  const snapshot = {
    doc: {
      activePhotoId: photoId,
      scale: { pxPerMm: 10 },
      photos: [
        {
          id: photoId,
          name: practice ? practiceBoard.photoName : 'Oma plaat.png',
          widthPx: 1200,
          heightPx: 760,
        },
      ],
      components: [
        {
          id: 'j1',
          ref: 'J1',
          kind: 'connector',
          board: {
            footprint: 'dc_jack',
            params: {},
            center: { x: 120, y: 120 },
            side: 'top',
            rotationDeg: 0,
            scaleX: 1,
            scaleY: 1,
            customPads: {},
          },
          pins: [
            { id: '1', name: '+', uid: plus.uid },
            { id: '2', name: '−', uid: ground.uid },
          ],
        },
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
      connections,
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
  return { snapshot, measurements, connections };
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
  const openBeepAnchor = vi.fn(() => true);
  const openNetRole = vi.fn(() => true);
  const photoDigest = vi.fn(async (id: string) =>
    id === 'practice-photo' ? PRACTICE_PHOTO_SHA256 : null,
  );
  const digests = new Map<string, string | null>();
  const openers = {
    openPhoto: () => ({ opened: true as const }),
    openCalibration: () => ({ opened: true as const }),
    importPhoto: () => ({ opened: true as const }),
    openLibrary: () => true,
    openBeepAnchor,
    openNetRole,
    photoDigest,
  };
  return {
    openers,
    openBeepAnchor,
    openNetRole,
    async classifyPractice(snapshot: Snapshot) {
      const id = practicePhotoId(snapshot);
      if (id) digests.set(id, await photoDigest(id));
      return isPracticeBoard(snapshot, digests);
    },
    specs: createLessons(openers, (snapshot) => isPracticeBoard(snapshot, digests)),
  };
}

test('guide_requires_ground_role_and_continuity_for_the_exact_pair', async () => {
  const { snapshot, measurements } = board();
  const { specs, openBeepAnchor, openNetRole, classifyPractice } = lessons();
  const continuity = specs.find(({ id }) => id === lessonIds.continuity)!;
  const groundLesson = specs.find(({ id }) => id === lessonIds.ground)!;
  const selected = { items: [{ kind: 'pin' as const, id: cathode.p, componentId: cathode.c }] };
  const targets = lessonTargets(snapshot, selected);
  const chosen = targets.get(lessonIds.continuity)!;
  expect(chosen).toEqual(shortPair);
  continuity.open(snapshot, chosen);
  expect(openBeepAnchor).not.toHaveBeenCalled();
  expect(groundLesson.open(snapshot, groundTarget)).toEqual({ opened: true });
  expect(openNetRole).toHaveBeenCalledExactlyOnceWith(snapshot, ground);
  expect(snapshot.doc.measurements).toEqual([]);
  expect(groundUids(snapshot)).toEqual(new Set([ground.uid]));
  expect(targets.get(lessonIds.ground)).toEqual(groundTarget);
  expect(groundLesson.evidence(snapshot, groundTarget, session).status).toBe('done');
  expect(groundLesson.evidence(snapshot, { kind: 'pin', pin: other }, session).status).toBe(
    'pending',
  );
  expect(measurementHow(snapshot, groundTarget, false)).toBe('full');

  measurements.push(measure('unrelated', other, ground, true));
  expect(continuity.evidence(snapshot, shortPair, session).status).toBe('pending');
  expect(measurementHow(snapshot, groundTarget, false)).toBe('short');
  measurements.push(measure('other-net', cathode, ground, true, 1));
  expect(measurementHow(snapshot, groundTarget, false)).toBe('target');

  measurements.splice(0, measurements.length, measure('matched', plus, ground, true, 2));
  expect(continuity.evidence(snapshot, shortPair, session)).toMatchObject({
    status: 'done',
    measurementId: 'matched',
  });
  expect(measurementHow(snapshot, groundTarget, false)).toBe('full');
  expect(
    continuity.evidence(snapshot, { ...shortPair, at: { ...plus, uid: 'old-uid' } }, session)
      .status,
  ).toBe('pending');
  measurements.push(measure('reversed', ground, plus, false, 3));
  expect(continuity.evidence(snapshot, shortPair, session)).toMatchObject({
    status: 'done',
    measurementId: 'reversed',
  });
  measurements[1] = { ...measurements[1]!, staleByRepairId: 'repair' };
  expect(continuity.evidence(snapshot, shortPair, session)).toMatchObject({
    measurementId: 'matched',
  });
  expect(snapshot.doc.connections).toEqual([]);

  const practice = board(true);
  const recognized = await classifyPractice(practice.snapshot);
  expect(
    lessonTargets(practice.snapshot, { items: [] }, null, recognized).get(lessonIds.continuity),
  ).toEqual(shortPair);
  practice.measurements.push(measure('silence', plus, ground, false, 2));
  expect(measurementHow(practice.snapshot, groundTarget, recognized)).toBe('full');
  expect(continuity.evidence(practice.snapshot, shortPair, session)).toMatchObject({
    status: 'done',
    measurementId: 'silence',
  });
  practice.measurements.push(measure('beep', plus, ground, true, 3));
  expect(continuity.evidence(practice.snapshot, shortPair, session)).toMatchObject({
    measurementId: 'beep',
  });
});

function link(id: string, a: MeasuredPin, b: MeasuredPin) {
  return {
    id,
    a: { pin: { c: a.c, p: a.p } },
    b: { pin: { c: b.c, p: b.p } },
  } as Snapshot['doc']['connections'][number];
}

test('guide_teaches_measure_only_before_connect', () => {
  const { snapshot, measurements, connections } = board();
  const { specs, openers, openBeepAnchor } = lessons();
  const connect = specs.find(({ id }) => id === lessonIds.connect)!;
  const fixture = emptySnapshot();
  const engine = new FakeEngine({
    ...fixture,
    ...snapshot,
    doc: { ...snapshot.doc, guide: fixture.doc.guide },
  });
  const projects = new FakeProjects();
  const targets = new Map([[connect.id, groundTarget]]);
  const noop = () => {};
  const panel = () => (
    <EngineProvider engine={engine} projects={projects}>
      <GuidePanel
        lesson={connect}
        target={groundTarget}
        readingTarget={pair}
        connected={!!pairConnection(snapshot, pair)}
        readingBeep={latestPairReading(snapshot, pair)?.beep}
        progress={guideProgress(engine.snapshot(), [connect], targets, session)}
        focusRequest={0}
        savedTools={{ tools: ['multimeter'], saved: true }}
        meterHelp={false}
        openers={openers}
        expanded
        onToggle={noop}
        hintStep={0}
        onHint={noop}
        confirmationLabel={null}
        onConfirm={noop}
        reflected={false}
        onReflect={noop}
        onSaveTools={noop}
        onMeterHelp={noop}
        onPrepared={noop}
        onNext={noop}
      />
    </EngineProvider>
  );
  expect(connect.open(snapshot, groundTarget)).toEqual({ opened: true });
  expect(openBeepAnchor).toHaveBeenCalledExactlyOnceWith(snapshot, ground);
  expect(connections).toHaveLength(0);
  measurements.push(measure('measure-only', cathode, ground, true));
  expect(connect.evidence(snapshot, groundTarget, session).status).toBe('pending');
  expect(connections).toHaveLength(0);
  const measured = renderToStaticMarkup(panel());
  expect(measured).toContain('<p>Mõõtmine · Piiksus</p>');
  expect(measured).not.toContain('<p>Ühendus ·');

  connections.push(link('wrong', ground, other), link('indirect', other, cathode));
  expect(connect.evidence(snapshot, groundTarget, session).status).toBe('pending');
  connections.push(link('pair', ground, cathode));
  expect(connect.evidence(snapshot, groundTarget, session)).toMatchObject({
    status: 'done',
    measurementId: 'measure-only',
  });
  expect(connections).toHaveLength(3);
  const connected = renderToStaticMarkup(panel());
  expect(connected).toContain('<p>Mõõtmine · Piiksus</p>');
  expect(connected).toContain('<p>Ühendus · J1.2 → D1.1</p>');
  measurements.push(measure('silence', ground, cathode, false, 1));
  expect(connect.evidence(snapshot, groundTarget, session)).toEqual({
    status: 'pending',
    missing: 'Ühendus on olemas, kuid viimane näit ei piiksunud. Mõõda uuesti.',
  });
});

test('guide_tracks_connections_and_visible_traces_per_net', () => {
  const { snapshot, connections } = board();
  const netOf = {
    [pinKey(ground)]: 'signal',
    [pinKey(cathode)]: 'signal',
    [pinKey(other)]: 'other',
  };
  const networked = {
    ...snapshot,
    derived: { ...snapshot.derived, nets: { ...snapshot.derived.nets!, netOf } },
    doc: {
      ...snapshot.doc,
      junctions: [],
      components: snapshot.doc.components.map((component, index) => ({
        ...component,
        board: {
          footprint: 'header1',
          params: { pins: 2, pitch: 2.54 },
          center: { x: 120 + index * 100, y: 100 },
          rotationDeg: 0,
          side: 'top',
          scaleX: 1,
          scaleY: 1,
          customPads: {},
        },
      })),
      scale: { pxPerMm: 10 },
    },
  } as unknown as Snapshot;
  connections.push(link('existing', ground, cathode));

  const placed = { ...networked, sessionId: 'session-trace' };
  const { sessionId, toolId } = useSessionStore.getState();
  const { activeView } = useViewStore.getState();
  try {
    useSessionStore.setState({ sessionId: placed.sessionId, toolId: 'select' });
    useViewStore.setState({ activeView: 'schematic' });
    expect(openOwnedTrace(placed, { connectionId: 'missing' })).toBe(false);
    expect(openOwnedTrace(placed, { end: { pin: { c: 'unknown', p: '1' } } })).toBe(false);
    expect(useSessionStore.getState().toolId).toBe('select');
    expect(useViewStore.getState().activeView).toBe('schematic');
    expect(openOwnedTrace(placed, { connectionId: 'existing' })).toBe(true);
    expect(useSessionStore.getState().toolId).toBe('connections.trace');
    expect(useViewStore.getState().activeView).toBe('board');
    expect(openOwnedTrace(placed, { end: { pin: { c: cathode.c, p: cathode.p } } })).toBe(true);
  } finally {
    useSessionStore.setState({ sessionId, toolId });
    useViewStore.setState({ activeView });
  }
});
