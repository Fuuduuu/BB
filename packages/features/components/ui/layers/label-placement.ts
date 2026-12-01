import type { Snapshot } from '@pcbk/contracts';
import type { BoardPlacement, Component, Vec2 } from '@pcbk/domain';
import { footprintGeometry } from '@pcbk/domain/footprints';
import { boardPads, bodyOutline } from '@pcbk/domain/geometry';
import { monoLabelHalf, sceneToScreenVector, screenToSceneVector } from '@pcbk/ui';
import type { LabelObstacle, SceneTransform } from '@pcbk/ui';
import { fittedLabel } from './label-inside';
import { ObstacleGrid, type ScreenBox } from './obstacle-grid';

export const LABEL_DRAG_OWNER = 'components.label';

type LabelContent = Pick<Component, 'ref' | 'value'> & {
  pins?: readonly Pick<Component['pins'][number], 'id'>[];
};
type LabelComponent = LabelContent & {
  id: string;
  board: BoardPlacement;
};

export interface ComponentLabelBox {
  at: Vec2;
  offset: Vec2;
  textSize: number;
  valueSize: number;
  inside: boolean;
  valueAt: Vec2;
  valueY: number;
  box: LabelObstacle;
}

function expand(bounds: ScreenBox, other: ScreenBox) {
  bounds.left = Math.min(bounds.left, other.left);
  bounds.right = Math.max(bounds.right, other.right);
  bounds.top = Math.min(bounds.top, other.top);
  bounds.bottom = Math.max(bounds.bottom, other.bottom);
}

export function bodyScreenBounds(outline: readonly Vec2[], transform: SceneTransform): ScreenBox {
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const corner of outline) {
    const { x, y } = sceneToScreenVector(transform, corner);
    expand(bounds, { left: x, right: x, top: y, bottom: y });
  }
  return bounds;
}

type PadShape = ReturnType<typeof boardPads>[number]['shape'];

function padExtent(
  shape: PadShape,
  halfX: number,
  halfY: number,
  axisX: number,
  axisY: number,
): number {
  if (shape === 'circle') {
    return halfX === halfY ? halfX : Math.hypot(axisX * halfX, axisY * halfY);
  }
  if (shape === 'oval') {
    const radius = Math.min(halfX, halfY);
    // A rounded pad is a segment along its long axis with a circular radius.
    return radius + Math.abs(axisX) * (halfX - radius) + Math.abs(axisY) * (halfY - radius);
  }
  return Math.abs(axisX) * halfX + Math.abs(axisY) * halfY;
}

function componentGeometry(
  board: BoardPlacement,
  pxPerMm: number,
  transform: SceneTransform,
  zoom: number,
  displayedPins?: ReadonlySet<string>,
) {
  const center = sceneToScreenVector(transform, board.center);
  const bounds = { left: center.x, right: center.x, top: center.y, bottom: center.y };
  const up = screenToSceneVector(transform, { x: 0, y: -1 });
  const project = ({ x, y }: Vec2) => (x - board.center.x) * up.x + (y - board.center.y) * up.y;
  const outline = bodyOutline(board, pxPerMm);
  const body = outline.length > 0 ? bodyScreenBounds(outline, transform) : undefined;
  let topDistance = body ? Math.max(0, center.y - body.top) : 0;
  const obstacles: ScreenBox[] = [];

  if (body) {
    expand(bounds, body);
    obstacles.push(body);
  }

  // Include nominal pads in the legacy top clearance, including on older documents with missing pins.
  const footprint = footprintGeometry(board.footprint, board.params);
  const pinIds = [
    ...(footprint?.pads.map(({ id }) => board.padMap?.[id] ?? id) ?? []),
    ...Object.keys(board.customPads),
  ];
  const minHalf = 2.5 / zoom;
  for (const { at, halfPx, angleDeg, shape, pinId } of boardPads(board, pinIds, pxPerMm)) {
    const halfX = Math.max(halfPx.x, minHalf);
    const halfY = Math.max(halfPx.y, minHalf);
    const radians = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const upAlongX = up.x * cos + up.y * sin;
    const upAlongY = -up.x * sin + up.y * cos;
    const legacyShape = shape === 'oval' ? 'rect' : shape;
    const legacyHeight = padExtent(legacyShape, halfX, halfY, upAlongX, upAlongY);
    topDistance = Math.max(topDistance, project(at) + legacyHeight);

    if (!displayedPins?.has(pinId)) continue;
    const axisX = sceneToScreenVector(transform, { x: cos, y: sin });
    const axisY = sceneToScreenVector(transform, { x: -sin, y: cos });
    const pad = sceneToScreenVector(transform, at);
    const width = padExtent(shape, halfX, halfY, axisX.x, axisY.x);
    const height = padExtent(shape, halfX, halfY, axisX.y, axisY.y);
    const box = {
      left: pad.x - width,
      right: pad.x + width,
      top: pad.y - height,
      bottom: pad.y + height,
    };
    expand(bounds, box);
    obstacles.push(box);
  }

  return { outline, body, bounds, center, obstacles, topDistance, up };
}

function defaultLabelOffset(
  { topDistance, up }: ReturnType<typeof componentGeometry>,
  textSize: number,
  hasValue: boolean,
  zoom: number,
): Vec2 {
  const valueOffset = hasValue ? valueAdvance * textSize : 0;
  const textHalfHeight = monoLabelHalf('', textSize, zoom).y;
  // Area hits extend by six screen pixels. Leave the body-center drag point outside the label hit.
  const distance = Math.max(
    topDistance + valueOffset + textHalfHeight + 1 / zoom,
    valueOffset + textHalfHeight + 7 / zoom,
  );
  return { x: up.x * distance, y: up.y * distance };
}

const valueScale = 0.85;
const valueAdvance = 1.2;
const labelMm = 1.6;
const outsideLabelMaxPx = 16;

function labelLayout(
  board: BoardPlacement,
  offset: Vec2,
  textSize: number,
  transform: SceneTransform,
  inside: boolean,
) {
  const at = { x: board.center.x + offset.x, y: board.center.y + offset.y };
  const valueOffset = screenToSceneVector(transform, { x: 0, y: valueAdvance * textSize });
  const valueAt = { x: at.x + valueOffset.x, y: at.y + valueOffset.y };
  return {
    at,
    offset,
    textSize,
    valueSize: inside ? valueScale * textSize : textSize,
    inside,
    valueAt,
    valueY: valueAt.y,
  };
}

export function componentLabelLayout(
  board: BoardPlacement,
  pxPerMm: number,
  hasValue = false,
  transform: SceneTransform = 'none',
  zoom = 1,
  content?: LabelContent,
) {
  const insideTextSize = labelMm * pxPerMm;
  const outsideTextSize = Math.min(insideTextSize, outsideLabelMaxPx / zoom);
  if (board.labelOffset)
    return labelLayout(board, board.labelOffset, outsideTextSize, transform, false);
  const pins = content?.pins && new Set(content.pins.map(({ id }) => id));
  const geometry = componentGeometry(board, pxPerMm, transform, zoom, pins);
  const inside =
    content && geometry.body
      ? fittedLabel(geometry, labelExtents(content, insideTextSize, zoom, true), zoom, transform)
      : undefined;
  const textSize = inside ? insideTextSize : outsideTextSize;
  const offset = inside?.offset ?? defaultLabelOffset(geometry, textSize, hasValue, zoom);
  return labelLayout(board, offset, textSize, transform, Boolean(inside));
}

function labelExtents(
  { ref, value }: LabelContent,
  textSize: number,
  zoom: number,
  inside: boolean,
) {
  const halo = inside ? 0 : 2;
  const valueSize = inside ? textSize * valueScale : textSize;
  const refHalf = monoLabelHalf(ref, textSize, zoom, halo);
  const valueHalf = value ? monoLabelHalf(value, valueSize, zoom, halo) : null;
  return {
    halfWidth: Math.max(refHalf.x, valueHalf?.x ?? 0),
    top: -refHalf.y,
    bottom: Math.max(refHalf.y, valueHalf ? valueAdvance * textSize + valueHalf.y : 0),
  };
}

function labelBox(
  id: string,
  layout: ReturnType<typeof labelLayout>,
  { top, bottom, halfWidth }: ReturnType<typeof labelExtents>,
  transform: SceneTransform,
): ComponentLabelBox {
  const { at } = layout;
  const centerOffset = screenToSceneVector(transform, { x: 0, y: (top + bottom) / 2 });
  return {
    ...layout,
    box: {
      owner: LABEL_DRAG_OWNER,
      componentId: id,
      center: { x: at.x + centerOffset.x, y: at.y + centerOffset.y },
      half: { x: halfWidth, y: (bottom - top) / 2 },
    },
  };
}

export function componentLabelBox(
  component: LabelComponent,
  pxPerMm: number,
  zoom: number,
  transform: SceneTransform,
): ComponentLabelBox {
  const layout = componentLabelLayout(
    component.board,
    pxPerMm,
    Boolean(component.value),
    transform,
    zoom,
    component,
  );
  return labelBox(
    component.id,
    layout,
    labelExtents(component, layout.textSize, zoom, layout.inside),
    transform,
  );
}

export function isComponentLabelVisible(textSize: number, zoom: number): boolean {
  return textSize * zoom >= 8;
}

function chooseOffset(
  above: Vec2,
  { bounds, center }: ReturnType<typeof componentGeometry>,
  { top, bottom, halfWidth }: ReturnType<typeof labelExtents>,
  grid: ObstacleGrid,
  zoom: number,
  transform: SceneTransform,
): Vec2 {
  const margin = 1 / zoom;
  const centerGap = 7 / zoom;
  const middle = -(top + bottom) / 2;
  const topOffset = sceneToScreenVector(transform, above);
  const candidates = [
    topOffset,
    { x: 0, y: Math.max(bounds.bottom - center.y + margin, centerGap) - top },
    { x: Math.max(bounds.right - center.x + margin, centerGap) + halfWidth, y: middle },
    { x: -(Math.max(center.x - bounds.left + margin, centerGap) + halfWidth), y: middle },
  ];
  for (const candidate of candidates) {
    const x = center.x + candidate.x;
    const y = center.y + candidate.y;
    if (
      !grid.overlaps({
        left: x - halfWidth,
        right: x + halfWidth,
        top: y + top,
        bottom: y + bottom,
      })
    ) {
      return candidate === topOffset ? above : screenToSceneVector(transform, candidate);
    }
  }
  return above;
}

type SourceComponent = Snapshot['doc']['components'][number];
type PlacementGeometry = { pxPerMm: number; zoom: number; transform: SceneTransform };
type ComponentGeometry = PlacementGeometry & {
  geometry: ReturnType<typeof componentGeometry>;
  label?: ComponentLabelBox;
};
type PlacementResult = PlacementGeometry & {
  placements: ReadonlyMap<string, ComponentLabelBox>;
};

const CACHE_ENTRIES = 8;
const placementCache = new WeakMap<Snapshot['doc']['components'], PlacementResult[]>();
const componentCache = new WeakMap<SourceComponent, ComponentGeometry>();

function sameGeometry(a: PlacementGeometry, b: PlacementGeometry): boolean {
  return a.pxPerMm === b.pxPerMm && a.zoom === b.zoom && a.transform === b.transform;
}

export function componentLabelPlacements(
  { components, scale: { pxPerMm } }: Snapshot['doc'],
  zoom: number,
  transform: SceneTransform,
): ReadonlyMap<string, ComponentLabelBox> {
  const key = { pxPerMm, zoom, transform };
  let cached = placementCache.get(components);
  if (!cached) placementCache.set(components, (cached = []));
  const match = cached.find((entry) => sameGeometry(entry, key));
  if (match) return match.placements;

  const insideTextSize = labelMm * pxPerMm;
  const outsideTextSize = Math.min(insideTextSize, outsideLabelMaxPx / zoom);
  const grid = new ObstacleGrid(64 / zoom);
  const placed = components.flatMap((component) => {
    const { board } = component;
    if (!board) return [];
    let entry = componentCache.get(component);
    if (!entry || !sameGeometry(entry, key)) {
      const pins = new Set(component.pins.map(({ id }) => id));
      entry = { ...key, geometry: componentGeometry(board, pxPerMm, transform, zoom, pins) };
      componentCache.set(component, entry);
    }
    for (const obstacle of entry.geometry.obstacles) grid.add(obstacle);
    return [{ component, board, entry }];
  });
  const placements = new Map<string, ComponentLabelBox>();
  for (const { component, board, entry } of placed) {
    const { geometry } = entry;
    const { id, value } = component;
    const inside =
      board.labelOffset || !geometry.body
        ? undefined
        : fittedLabel(
            geometry,
            labelExtents(component, insideTextSize, zoom, true),
            zoom,
            transform,
          );
    const textSize = inside ? insideTextSize : outsideTextSize;
    const extents = inside?.extents ?? labelExtents(component, textSize, zoom, false);
    const offset =
      board.labelOffset ??
      inside?.offset ??
      chooseOffset(
        defaultLabelOffset(geometry, textSize, Boolean(value), zoom),
        geometry,
        extents,
        grid,
        zoom,
        transform,
      );
    if (
      !entry.label ||
      entry.label.offset.x !== offset.x ||
      entry.label.offset.y !== offset.y ||
      entry.label.inside !== Boolean(inside)
    ) {
      entry.label = labelBox(
        id,
        labelLayout(board, offset, textSize, transform, Boolean(inside)),
        extents,
        transform,
      );
    }
    placements.set(id, entry.label);
  }
  cached.push({ ...key, placements });
  if (cached.length > CACHE_ENTRIES) cached.shift();
  return placements;
}
