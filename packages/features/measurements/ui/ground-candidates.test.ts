import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc, type BoardDoc, type MeasuredPin } from '@pcbk/domain';
import { pinKey } from '@pcbk/domain/rules';
import { expect, test } from 'vitest';
import { groundCandidates } from './ground-candidates';

type Component = BoardDoc['components'][number];
type Nets = NonNullable<Snapshot['derived']['nets']>;
type Net = Nets['list'][number];

function contact(c: string, p: string): MeasuredPin {
  return { c, p, uid: `pin_${c}_${p}` };
}

function part(ref: string, totalPins: number, boardPins = totalPins): Component {
  return {
    id: ref,
    ref,
    kind: 'connector',
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: Array.from({ length: totalPins }, (_, index) => {
      const id = String(index + 1);
      return { id, uid: contact(ref, id).uid, nc: false };
    }),
    ...(boardPins > 0 && {
      board: {
        footprint: 'header1',
        params: { pins: boardPins, pitch: 2.54 },
        center: { x: 100, y: 100 },
        rotationDeg: 0,
        scaleX: 1,
        scaleY: 1,
        customPads: {},
        side: 'top',
      },
    }),
  };
}

function net(
  key: string,
  name: string,
  nameSource: Net['nameSource'],
  members: MeasuredPin[],
  roleId?: string,
  conflictingRoles: string[] = [],
): Net {
  return {
    key,
    name,
    nameSource,
    members: members.map((pin) => pinKey(pin)),
    roleId,
    roleConflict: conflictingRoles.length > 0,
    conflictingRoles,
    beepContradiction: false,
  };
}

function snapshot(
  components: Component[] = [],
  nets?: Nets,
  roles: BoardDoc['roles'] = [],
): Snapshot {
  return {
    sessionId: 'ground-candidates',
    rev: 0,
    doc: {
      ...newBoardDoc('Maanduse proov'),
      components,
      roles,
      scale: { pxPerMm: 10, calibrated: true },
    },
    derived: {
      nets,
      unplacedBoard: [],
      unplacedSchematic: [],
      pinReadings: {},
      measurementVerdicts: {},
    },
    history: { canUndo: false, canRedo: false },
  };
}

test('ground_candidates_keep_separate_grounds_and_require_a_role', () => {
  const roles: BoardDoc['roles'] = [
    { id: 'ground-1', label: 'Maandus', kind: 'ground', color: '#347359' },
    { id: 'ground-2', label: 'Analoogmaa', kind: 'ground', color: '#347359' },
  ];
  const list = [
    net(
      'common',
      'GND',
      'user',
      [
        contact('J1', '10'),
        contact('J1', '2'),
        contact('U1', '4'),
        contact('J0', '1'),
        contact('J5', '2'),
      ],
      'ground-1',
    ),
    net('analog', 'N$2', 'auto', [contact('J2', '1')], 'ground-2'),
    net('labelOnly', 'GND', 'user', [contact('J3', '1')]),
    net('conflicting', 'Maa?', 'import', [contact('J4', '1')], 'ground-1', [
      'ground-1',
      'ground-2',
    ]),
    net('unplaced', 'N$5', 'auto', [contact('J0', '2')], 'ground-1'),
  ];
  const nets: Nets = {
    list,
    netOf: Object.fromEntries(list.flatMap(({ key, members }) => members.map((pin) => [pin, key]))),
    shortedComponents: [],
  };
  const components = [
    part('J0', 2, 0),
    part('J4', 1),
    part('J3', 1),
    part('J2', 1),
    part('J5', 2, 1),
    part('U1', 4),
    part('J1', 10),
  ];

  expect(groundCandidates(snapshot())).toEqual([]);
  expect(groundCandidates(snapshot(components, undefined, roles))).toEqual([]);
  expect(groundCandidates(snapshot(components, nets, roles))).toEqual([
    {
      key: 'common',
      label: 'GND',
      recommended: { pin: contact('J1', '2'), label: 'J1.2' },
      alternatives: [
        { pin: contact('J1', '10'), label: 'J1.10' },
        { pin: contact('U1', '4'), label: 'U1.4' },
      ],
    },
    {
      key: 'analog',
      label: 'Maandus',
      recommended: { pin: contact('J2', '1'), label: 'J2.1' },
      alternatives: [],
    },
  ]);
});
