import { expect, test } from 'vitest';
import type { LabelObstacle } from './label-obstacles';
import { placeMarkLabels } from './mark-label-placement';
import type { MarkLabelRequest } from './mark-label-placement';
import { sceneToScreenVector, screenToSceneVector } from './stage';

const view = { left: 0, top: 0, right: 200, bottom: 200, zoom: 1 };
const request: MarkLabelRequest = {
  key: 'black-pin',
  kind: 'black',
  anchor: { center: { x: 100, y: 100 }, half: { x: 10, y: 10 } },
  shape: 'circle',
  sizePx: { x: 12, y: 8 },
  zoom: 1,
};

function obstacle(x: number, y: number, halfX: number, halfY = halfX): LabelObstacle {
  return { owner: 'components.labels', center: { x, y }, half: { x: halfX, y: halfY } };
}

test('marker_label_uses_first_free_slot_then_leader', () => {
  const pair = { ...request, key: 'red-pin', kind: 'red' as const };
  const guide = { ...request, key: 'guide-pin', kind: 'guide' as const };
  const placed = placeMarkLabels([guide, pair, request], view, 'none', []);
  expect([...placed.keys()]).toEqual([request.key, pair.key, guide.key]);
  expect([...placed.values()].map(({ slot }) => slot)).toEqual([
    { direction: 0, gap: 6 },
    { direction: 1, gap: 6 },
    { direction: 2, gap: 6 },
  ]);
  expect([...placed.values()].every(({ leader }) => leader === null)).toBe(true);
  const first = placed.get(request.key)!.at;
  expect(Math.hypot(first.x - 100, first.y + 8 - 100) - 10).toBeCloseTo(6);

  const near = obstacle(100, 100, 18);
  const leader = placeMarkLabels([request], view, 'none', [near]).get(request.key)!;
  expect(leader.slot).toEqual({ direction: 0, gap: 24 });
  const line = leader.leader!;
  expect(Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y)).toBeCloseTo(24);
  expect(line.dash).toBeDefined();

  const diagonal = 34 * Math.SQRT1_2;
  const offsets = [
    { x: diagonal + 6, y: -diagonal - 4 },
    { x: -diagonal - 6, y: -diagonal - 4 },
    { x: diagonal + 6, y: diagonal + 4 },
    { x: -diagonal - 6, y: diagonal + 4 },
    { x: 40, y: 0 },
    { x: -40, y: 0 },
    { x: 0, y: -38 },
    { x: 0, y: 38 },
  ];
  const filled = offsets.map(({ x, y }, direction) =>
    obstacle(100 + x, 100 + y, direction === 3 ? 1 : 7, direction === 3 ? 1 : 5),
  );
  const forced = placeMarkLabels([request], view, 'none', [near, ...filled]).get(request.key)!;
  expect(forced.slot).toEqual({ direction: 3, gap: 24 });
  expect(forced.leader).not.toBeNull();
});

test('marker_label_stays_upright_and_keeps_safe_slot', () => {
  const blockedRight = obstacle(124, 80, 8);
  const before = placeMarkLabels([request], view, 'none', [blockedRight]);
  const moved = { ...request, anchor: { ...request.anchor, center: { x: 101, y: 100 } } };
  const after = placeMarkLabels([moved], view, 'none', [], before);
  expect(before.get(request.key)?.slot).toEqual({ direction: 1, gap: 6 });
  expect(after.get(request.key)?.slot).toEqual(before.get(request.key)?.slot);
  expect(after.get(request.key)!.at.x - before.get(request.key)!.at.x).toBeCloseTo(1);
  expect(moved.anchor.center).toEqual({ x: 101, y: 100 });

  const transform = 'rot90';
  const rotatedCenter = screenToSceneVector(transform, { x: 52, y: 48 });
  const zoomed = {
    ...request,
    zoom: 2,
    shape: 'box' as const,
    anchor: { center: rotatedCenter, half: { x: 5, y: 7 } },
  };
  const zoomedView = { ...view, zoom: 2 };
  const twice = placeMarkLabels([zoomed], zoomedView, transform, []);
  const upright = sceneToScreenVector(transform, twice.get(request.key)!.at);
  expect(upright.x).toBeCloseTo(57 + 3 * Math.SQRT1_2);
  expect(upright.y).toBeCloseTo(37 - 3 * Math.SQRT1_2);
  expect(zoomed.anchor.center).toEqual(rotatedCenter);
  expect(placeMarkLabels([], view, 'none', [], after).size).toBe(0);
  const offscreen = { ...request, anchor: { ...request.anchor, center: { x: 220, y: 100 } } };
  expect(placeMarkLabels([offscreen], view, 'none', [], after).size).toBe(0);
});
