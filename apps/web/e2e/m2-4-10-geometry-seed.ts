import type { BoardDoc, BoardPlacement, Component, Vec2 } from '@pcbk/domain';

export const geometryProject = 'M2-4-10 · Sünteetiline ühenduste plaat';

function component(id: string, ref: string, kind: Component['kind'], count: number): Component {
  return {
    id,
    ref,
    kind,
    value: '',
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    pins: Array.from({ length: count }, (_, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      nc: false,
    })),
  };
}

function board(footprint: BoardPlacement['footprint'], center: Vec2, pins = 8): BoardPlacement {
  return {
    footprint,
    center,
    params: footprint === 'dip' ? { pins, row: 7.62 } : { size: '0805' },
    side: 'top',
    rotationDeg: 0,
    scaleX: 1,
    scaleY: 1,
    customPads: {},
  };
}

function twoPin(ref: string, kind: 'resistor' | 'capacitor', x: number, y: number): Component {
  return {
    ...component(`cmp_${ref.toLowerCase()}`, ref, kind, 2),
    schematic: { symbol: kind, at: { x, y }, rot: 0, mirror: false },
  };
}

export function geometrySeed(): Pick<BoardDoc, 'components' | 'connections'> {
  const removed = twoPin('R1', 'resistor', 134.62, 101.6);
  removed.board = board('chip', { x: 141, y: 135 });
  const left = twoPin('R2', 'resistor', 91.44, 101.6);
  const right = twoPin('R3', 'resistor', 170.18, 101.6);
  const moved = twoPin('R4', 'resistor', 238.76, 147.32);
  const capacitor = twoPin('C1', 'capacitor', 172.72, 116.84);
  const transistor = component('cmp_q1', 'Q1', 'npn', 3);
  transistor.pins = transistor.pins.map((pin, i) => ({ ...pin, name: ['G', 'D', 'S'][i] }));
  transistor.schematic = {
    symbol: 'npn',
    at: { x: 195.58, y: 142.24 },
    rot: 0,
    mirror: false,
    pinMap: { B: '2', C: '1', E: '3' },
  };
  const u1 = component('cmp_u1', 'U1', 'ic', 8);
  u1.board = board('dip', { x: 330, y: 330 });
  const u2 = component('cmp_u2', 'U2', 'ic', 8);
  u2.board = board('dip', { x: 560, y: 360 });
  const end = (part: Component, p: string) => ({ pin: { c: part.id, p } });
  return {
    components: [removed, left, right, moved, capacitor, transistor, u1, u2],
    connections: [
      {
        id: 'con_deleted_left',
        a: end(removed, '1'),
        b: end(left, '2'),
        basis: 'assumed',
        schematic: { waypoints: [] },
      },
      {
        id: 'con_deleted_right',
        a: end(removed, '2'),
        b: end(right, '1'),
        basis: 'assumed',
        schematic: { waypoints: [] },
      },
      {
        id: 'con_type',
        a: end(transistor, '1'),
        b: end(capacitor, '2'),
        basis: 'assumed',
        schematic: { waypoints: [{ x: 198.12, y: 116.84 }] },
      },
      {
        id: 'con_replacement',
        a: end(transistor, '3'),
        b: end(moved, '1'),
        basis: 'assumed',
        schematic: { waypoints: [] },
      },
      {
        id: 'con_copper',
        a: end(u1, '1'),
        b: end(u2, '1'),
        basis: 'visual',
        board: { kind: 'trace', layer: 'bottom', widthMm: 0.25, waypoints: [] },
      },
    ],
  };
}
