import type { Vec2 } from '@pcbk/domain';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { screenBoxesOverlap, useLabelObstacles } from './label-obstacles';
import type { LabelObstacle } from './label-obstacles';
import { sceneToScreenVector, screenToSceneVector } from './stage';
import type { SceneTransform } from './stage';

type ScreenRect = { left: number; top: number; right: number; bottom: number };
type MarkView = ScreenRect & { zoom: number };
type MarkKind = 'black' | 'red' | 'guide';
type Slot = { direction: number; gap: 6 | 24 };

export type MarkLabelRequest = {
  key: string;
  kind: MarkKind;
  anchor: Pick<LabelObstacle, 'center' | 'half'>;
  shape: 'circle' | 'box';
  sizePx: Vec2;
  zoom: number;
};

export type MarkLabelPlacement = {
  at: Vec2;
  leader: { from: Vec2; to: Vec2; dash?: string } | null;
};

type PlacedMark = MarkLabelPlacement & { slot: Slot };
type Segment = { from: Vec2; to: Vec2 };
const directions = [
  { x: 1, y: -1 },
  { x: -1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 0, y: 1 },
] as const;
const priorities: Record<MarkKind, number> = { black: 0, red: 1, guide: 2 };
const nearSlots = directions.map((_, direction) => ({ direction, gap: 6 as const }));
const farSlots = directions.map((_, direction) => ({ direction, gap: 24 as const }));

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function intersectionArea(a: ScreenRect, b: ScreenRect) {
  return (
    Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  );
}

function fitsIn(box: ScreenRect, view: ScreenRect) {
  return (
    box.left >= view.left &&
    box.right <= view.right &&
    box.top >= view.top &&
    box.bottom <= view.bottom
  );
}

function keepInView(box: ScreenRect, view: ScreenRect): ScreenRect {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const left = clamp(box.left, view.left, view.right - width);
  const top = clamp(box.top, view.top, view.bottom - height);
  return { left, top, right: left + width, bottom: top + height };
}

function candidateRect(
  center: Vec2,
  half: Vec2,
  size: Vec2,
  shape: MarkLabelRequest['shape'],
  { gap, direction }: Slot,
) {
  const offset = directions[direction]!;
  const step = offset.x && offset.y ? Math.SQRT1_2 : 1;
  const edgeX = shape === 'circle' ? half.x * step : half.x;
  const edgeY = shape === 'circle' ? half.y * step : half.y;
  const left = center.x + offset.x * (edgeX + gap * step + size.x / 2) - size.x / 2;
  const top = center.y + offset.y * (edgeY + gap * step + size.y / 2) - size.y / 2;
  return { left, top, right: left + size.x, bottom: top + size.y };
}

function leaderSegment(
  center: Vec2,
  half: Vec2,
  shape: MarkLabelRequest['shape'],
  box: ScreenRect,
) {
  const to = { x: clamp(center.x, box.left, box.right), y: clamp(center.y, box.top, box.bottom) };
  if (shape === 'box') {
    const from = {
      x: clamp(to.x, center.x - half.x, center.x + half.x),
      y: clamp(to.y, center.y - half.y, center.y + half.y),
    };
    return { from, to };
  }
  const dx = to.x - center.x;
  const dy = to.y - center.y;
  if (dx === 0 && dy === 0) return { from: to, to };
  const t = Math.min(1, half.x / Math.hypot(dx, dy));
  return { from: { x: center.x + dx * t, y: center.y + dy * t }, to };
}

function segmentInside({ from, to }: Segment, box: ScreenRect): [number, number] | null {
  let enter = 0;
  let leave = 1;
  for (const [low, high, a, b] of [
    [box.left - 0.5, box.right + 0.5, from.x, to.x],
    [box.top - 0.5, box.bottom + 0.5, from.y, to.y],
  ] as const) {
    if (a === b) {
      if (a < low || a > high) return null;
      continue;
    }
    const first = (low - a) / (b - a);
    const last = (high - a) / (b - a);
    enter = Math.max(enter, Math.min(first, last));
    leave = Math.min(leave, Math.max(first, last));
    if (leave <= enter) return null;
  }
  return [enter, leave];
}

function leaderDash(segment: Segment, boxes: readonly ScreenRect[]) {
  const { from, to } = segment;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const hidden = boxes
    .map((box) => segmentInside(segment, box))
    .filter((interval) => interval !== null)
    .sort(([a], [b]) => a - b);
  if (!hidden.length) return undefined;
  const dash: number[] = [];
  let end = 0;
  for (const [start, stop] of hidden) {
    if (stop <= end) continue;
    if (start <= end && dash.length) {
      dash[dash.length - 1]! += (stop - end) * length;
    } else {
      dash.push((start - end) * length, (stop - start) * length);
    }
    end = stop;
  }
  // An extra gap prevents the pattern repeating at the segment's last pixel.
  dash.push((1 - end) * length, length);
  return dash.join(' ');
}

export function placeMarkLabels(
  requests: readonly MarkLabelRequest[],
  view: MarkView,
  transform: SceneTransform,
  obstacles: readonly LabelObstacle[],
  previous: ReadonlyMap<string, PlacedMark> = new Map(),
): ReadonlyMap<string, PlacedMark> {
  const { zoom } = view;
  const project = (point: Vec2): Vec2 => {
    const axis = sceneToScreenVector(transform, point);
    return { x: axis.x * zoom, y: axis.y * zoom };
  };
  const unproject = ({ x, y }: Vec2) =>
    screenToSceneVector(transform, { x: x / zoom, y: y / zoom });
  const sceneBox = (box: ScreenRect, owner: string): LabelObstacle => ({
    owner,
    center: unproject({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }),
    half: { x: (box.right - box.left) / (2 * zoom), y: (box.bottom - box.top) / (2 * zoom) },
  });
  const occupied = [...obstacles];
  const screenBoxes = occupied.map(({ center, half }) => {
    const at = project(center);
    return {
      left: at.x - half.x * zoom,
      top: at.y - half.y * zoom,
      right: at.x + half.x * zoom,
      bottom: at.y + half.y * zoom,
    };
  });
  const placed: { key: string; slot: Slot; box: ScreenRect; segment: Segment | null }[] = [];
  const ordered = [...requests].sort(
    (a, b) => priorities[a.kind] - priorities[b.kind] || a.key.localeCompare(b.key, 'en'),
  );
  for (const mark of ordered) {
    const center = project(mark.anchor.center);
    const half = { x: mark.anchor.half.x * zoom, y: mark.anchor.half.y * zoom };
    const anchor = {
      left: center.x - half.x,
      top: center.y - half.y,
      right: center.x + half.x,
      bottom: center.y + half.y,
    };
    // Keep the owner's natural clipping when the entire marker is outside the viewport.
    if (intersectionArea(anchor, view) === 0) continue;
    const size = { x: (mark.sizePx.x * zoom) / mark.zoom, y: (mark.sizePx.y * zoom) / mark.zoom };
    const leaderFor = (box: ScreenRect) => leaderSegment(center, half, mark.shape, box);
    const rectFor = (slot: Slot) => candidateRect(center, half, size, mark.shape, slot);
    const safe = (slot: Slot, margin: number) => {
      const box = rectFor(slot);
      if (!fitsIn(box, view)) return false;
      const candidate = sceneBox(box, mark.key);
      candidate.half.x += margin / zoom;
      candidate.half.y += margin / zoom;
      return !occupied.some((other) => screenBoxesOverlap(candidate, other, transform));
    };

    const retained = previous.get(mark.key)?.slot;
    let slot =
      retained && safe(retained, 2)
        ? retained
        : [...nearSlots, ...farSlots].find((candidate) => safe(candidate, 4));
    let box: ScreenRect;
    if (slot) {
      box = rectFor(slot);
    } else {
      const visible = farSlots.filter((candidate) => fitsIn(rectFor(candidate), view));
      let leastArea = Infinity;
      slot = farSlots[0]!;
      box = keepInView(rectFor(slot), view);
      for (const candidate of visible.length ? visible : farSlots) {
        const rect = keepInView(rectFor(candidate), view);
        const area = screenBoxes.reduce(
          (sum, obstacle) => sum + intersectionArea(rect, obstacle),
          0,
        );
        if (area >= leastArea) continue;
        leastArea = area;
        slot = candidate;
        box = rect;
      }
    }

    placed.push({
      key: mark.key,
      slot,
      box,
      segment: slot.gap === 24 ? leaderFor(box) : null,
    });
    screenBoxes.push(box);
    occupied.push(sceneBox(box, mark.key));
  }
  return new Map(
    placed.map(({ key, slot, box, segment }) => [
      key,
      {
        slot,
        at: unproject({ x: box.left, y: box.top }),
        leader: segment && {
          from: unproject(segment.from),
          to: unproject(segment.to),
          dash: leaderDash(
            segment,
            screenBoxes.filter((other) => other !== box),
          ),
        },
      },
    ]),
  );
}

type Registry = {
  put(request: MarkLabelRequest): void;
  drop(key: string): void;
};
const MarkRequests = createContext<Registry | null>(null);
const MarkPlacements = createContext<ReadonlyMap<string, PlacedMark>>(new Map());

export function useMarkLabelPlacement(request: MarkLabelRequest | null): MarkLabelPlacement | null {
  const registry = useContext(MarkRequests);
  const placements = useContext(MarkPlacements);
  const key = request?.key;
  const kind = request?.kind;
  const shape = request?.shape;
  const zoom = request?.zoom;
  const x = request?.anchor.center.x;
  const y = request?.anchor.center.y;
  const halfX = request?.anchor.half.x;
  const halfY = request?.anchor.half.y;
  const width = request?.sizePx.x;
  const height = request?.sizePx.y;
  useLayoutEffect(() => {
    if (!registry || !key) return;
    return () => registry.drop(key);
  }, [registry, key]);
  useLayoutEffect(() => {
    if (
      !registry ||
      !key ||
      !kind ||
      !shape ||
      !zoom ||
      x === undefined ||
      y === undefined ||
      halfX === undefined ||
      halfY === undefined ||
      width === undefined ||
      height === undefined
    )
      return;
    registry.put({
      key,
      kind,
      shape,
      zoom,
      anchor: { center: { x, y }, half: { x: halfX, y: halfY } },
      sizePx: { x: width, y: height },
    });
  }, [registry, key, kind, shape, zoom, x, y, halfX, halfY, width, height]);
  return (key && placements.get(key)) || null;
}

function readView(viewport: HTMLDivElement, scene: SVGGElement): MarkView | null {
  const matrix = scene.getScreenCTM?.();
  if (!matrix) return null;
  const { left, top, right, bottom } = viewport.getBoundingClientRect();
  const zoom = Math.hypot(matrix.a, matrix.b);
  if (!zoom || right <= left || bottom <= top) return null;
  return {
    left: left - matrix.e,
    right: right - matrix.e,
    top: top - matrix.f,
    bottom: bottom - matrix.f,
    zoom,
  };
}

export function MarkLabelProvider({
  children,
  viewport,
  viewGroup,
  scene,
  transform,
  sessionId,
}: {
  children: ReactNode;
  viewport: RefObject<HTMLDivElement | null>;
  viewGroup: RefObject<SVGGElement | null>;
  scene: RefObject<SVGGElement | null>;
  transform: SceneTransform;
  sessionId: string;
}) {
  const obstacles = useLabelObstacles({ includePinNumbers: true });
  const [requests, setRequests] = useState<ReadonlyMap<string, MarkLabelRequest>>(new Map());
  const [view, setView] = useState<MarkView | null>(null);
  const previous = useRef<{ sessionId: string; placed: ReadonlyMap<string, PlacedMark> } | null>(
    null,
  );
  const put = useCallback((request: MarkLabelRequest) => {
    setRequests((current) => new Map(current).set(request.key, request));
  }, []);
  const drop = useCallback((key: string) => {
    setRequests((current) => {
      if (!current.has(key)) return current;
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);
  const registry = useMemo(() => ({ put, drop }), [put, drop]);
  const hasRequests = requests.size > 0;
  useLayoutEffect(() => {
    const container = viewport.current;
    const sceneNode = scene.current;
    const viewNode = viewGroup.current;
    if (!hasRequests || !container || !sceneNode || !viewNode) return;
    const refresh = () => {
      const next = readView(container, sceneNode);
      setView((current) =>
        current &&
        next &&
        current.left === next.left &&
        current.top === next.top &&
        current.right === next.right &&
        current.bottom === next.bottom &&
        current.zoom === next.zoom
          ? current
          : next,
      );
    };
    refresh();
    const transformChanges = new MutationObserver(refresh);
    transformChanges.observe(viewNode, { attributes: true, attributeFilter: ['transform'] });
    transformChanges.observe(sceneNode, { attributes: true, attributeFilter: ['transform'] });
    if (viewNode.ownerSVGElement) {
      transformChanges.observe(viewNode.ownerSVGElement, {
        attributes: true,
        attributeFilter: ['style'],
      });
    }
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    resize?.observe(container);
    return () => {
      transformChanges.disconnect();
      resize?.disconnect();
    };
  }, [hasRequests, viewport, viewGroup, scene, transform]);
  const placed = useMemo(
    () =>
      view
        ? placeMarkLabels(
            [...requests.values()],
            view,
            transform,
            obstacles,
            previous.current?.sessionId === sessionId ? previous.current.placed : undefined,
          )
        : new Map<string, PlacedMark>(),
    [requests, view, transform, obstacles, sessionId],
  );
  useLayoutEffect(() => {
    previous.current = { sessionId, placed };
  }, [sessionId, placed]);

  return (
    <MarkRequests.Provider value={registry}>
      <MarkPlacements.Provider value={placed}>{children}</MarkPlacements.Provider>
    </MarkRequests.Provider>
  );
}
