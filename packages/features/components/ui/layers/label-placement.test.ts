import { expect, test } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { newBoardDoc } from '@pcbk/domain';
import type { BoardPlacement, Component, Vec2 } from '@pcbk/domain';
import { footprintPinIds } from '@pcbk/domain/footprints';
import { boardPads } from '@pcbk/domain/geometry';
import { createHitIndex, monoLabelHalf, sceneToScreenVector, screenToSceneVector } from '@pcbk/ui';
import type { SceneTransform } from '@pcbk/ui';
import { setup } from '../../../__tests__/helpers';
import { ComponentShape } from './ComponentShape';
import {
  componentBodyHits,
  componentLabelHits,
  componentLabelObstacles,
  componentPinHits,
} from './hits';
import { componentLabelPlacements } from './label-placement';

function component(id: string, center: Vec2, board: Partial<BoardPlacement> = {}): Component {
  return {
    id,
    ref: id,
    kind: 'ic',
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: [],
    board: {
      footprint: 'area',
      params: { w: 2, h: 2 },
      center,
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
      ...board,
    },
  };
}

function point(id: string, center: Vec2, sizeMm: number, board: Partial<BoardPlacement> = {}) {
  const placed = component(id, center, {
    footprint: 'point',
    params: { type: 'tp', size: 0.2 },
    customPads: {
      own: { local: { x: 0, y: 0 }, sizeMm, shape: 'circle', through: false },
    },
    ...board,
  });
  placed.pins.push({ id: 'own', uid: `pin_${id}`, nc: false });
  return placed;
}

function document(...components: Component[]) {
  const doc = newBoardDoc('Siltide paigutus');
  doc.scale.pxPerMm = 10;
  doc.components = components;
  return doc;
}

function labelOffset(transform: SceneTransform, ...components: Component[]) {
  const label = componentLabelPlacements(document(...components), 1, transform).get('U1')!;
  return sceneToScreenVector(transform, label.offset);
}

test.each(['none', 'mirror_rot90'] as const)(
  'automatic labels prefer right and then left in screen axes (%s)',
  (transform) => {
    const at = (x: number, y: number) => screenToSceneVector(transform, { x, y });
    const target = component('U1', at(100, 100));
    const top = component('R1', at(100, 75));
    const bottom = component('R2', at(100, 125));
    const right = component('R3', at(125, 100));
    const left = component('R4', at(75, 100));

    expect(labelOffset(transform, target, top, bottom)).toEqual({
      x: expect.closeTo(24.52),
      y: expect.closeTo(0),
    });
    expect(labelOffset(transform, target, top, bottom, right)).toEqual({
      x: expect.closeTo(-24.52),
      y: expect.closeTo(0),
    });
    expect(labelOffset(transform, target, top, bottom, right, left)).toEqual({
      x: expect.closeTo(0),
      y: expect.closeTo(-23),
    });
    const manual = component('U1', at(100, 100), { labelOffset: { x: 7, y: -12 } });
    const placement = componentLabelPlacements(
      document(manual, top, bottom, right, left),
      1,
      transform,
    );
    expect(placement.get('U1')?.offset).toEqual({ x: 7, y: -12 });
  },
);

test('pad obstacles use the screen minimum and the rotated ellipse bounds', () => {
  const target = component('U1', { x: 100, y: 100 });
  const tinyPad = point('TP1', { x: 113, y: 90.5 }, 0.01);
  expect(labelOffset('none', target, tinyPad)).toEqual({ x: 0, y: 23 });

  const rotatedPad = point('TP2', { x: 139, y: 77 }, 2, { scaleX: 3, rotationDeg: 45 });
  expect(labelOffset('none', target, rotatedPad)).toEqual({
    x: expect.closeTo(0),
    y: expect.closeTo(-23),
  });
});

test('the grid also finds the near edge of a pad much larger than a grid cell', () => {
  const target = component('U1', { x: 100, y: 100 });
  const largePad = point('TP1', { x: -499_999_895, y: 77 }, 100_000_000);
  expect(labelOffset('none', target, largePad)).toEqual({
    x: expect.closeTo(24.52),
    y: expect.closeTo(0),
  });
});

test('label placements are shared by the document geometry consumers', () => {
  const doc = document(component('U1', { x: 100, y: 100 }));
  const result = componentLabelPlacements(doc, 1, 'none');
  expect(componentLabelPlacements(doc, 2, 'none')).not.toBe(result);
  expect(componentLabelPlacements(doc, 1, 'rot90')).not.toBe(result);
  expect(componentLabelPlacements(structuredClone(doc), 1, 'none')).not.toBe(result);
  expect(componentLabelPlacements(doc, 1, 'none')).toBe(result);
});

test('component_label_sits_inside_body_when_it_fits', () => {
  const center = { x: 160, y: 120 };
  const qfpData = component('cmp_qfp', center, { footprint: 'qfp', params: { pins: 44 } });
  const qfp = {
    ...qfpData,
    board: qfpData.board!,
    ref: 'U1',
    value: 'MCU',
    identified: false,
    dnp: true,
  };
  const resistor = component(
    'R1',
    { x: 280, y: 120 },
    {
      footprint: 'chip',
      params: { size: '0603' },
    },
  );
  resistor.id = 'cmp_0603';
  resistor.value = '10 kΩ';

  const snapshot = setup(document(qfp, resistor)).engine.snapshot();
  const labels = componentLabelPlacements(snapshot.doc, 1, 'none');
  const label = labels.get(qfp.id)!;
  expect.soft(label.box.center).toEqual(center);

  const labelHits = componentLabelHits(snapshot, 1, 'none');
  const hits = createHitIndex([
    ...componentBodyHits(snapshot),
    ...componentPinHits(snapshot),
    ...labelHits,
  ]);
  expect.soft(labelHits.some(({ id }) => id === qfp.id)).toBe(false);
  expect.soft(hits.query(center, 1)).toMatchObject({ kind: 'component', id: qfp.id });
  expect.soft(hits.query(labels.get(resistor.id)!.at, 1)).toMatchObject({
    kind: 'component-label',
    id: resistor.id,
  });
  expect.soft(componentLabelObstacles(snapshot, 1, 'none')).toContainEqual(label.box);
  // Without a halo the reference half-height is 11, the 85% value's is 9.5
  // and its baseline is 19.2 below the reference. The midpoint is 8.85.
  const refHalf = monoLabelHalf(qfp.ref, 16, 1, 0);
  const valueHalf = monoLabelHalf(qfp.value, 0.85 * 16, 1, 0);
  expect.soft(label.box.center.y - label.at.y).toBeCloseTo((19.2 + valueHalf.y - refHalf.y) / 2);
  expect.soft(label.box.half.x).toBeLessThanOrEqual(48);
  expect.soft(label.box.half.y).toBeLessThanOrEqual(48);
  expect.soft(label.at.y).toBeLessThan(center.y);
  expect.soft(label.valueAt.y).toBeGreaterThan(center.y);
  expect.soft(labels.get(resistor.id)?.at.y).toBeLessThan(resistor.board!.center.y);
  const manual = { ...qfp, board: { ...qfp.board, labelOffset: { x: 7, y: -12 } } };
  expect.soft(componentLabelPlacements(document(manual), 1, 'none').get(manual.id)?.at).toEqual({
    x: 167,
    y: 108,
  });

  const props = {
    component: qfp,
    pxPerMm: 10,
    zoom: 1,
    selected: false,
    selectedPinId: null,
    dx: 0,
    dy: 0,
    labelDx: 0,
    labelDy: 0,
    label,
  };
  const svg = renderToStaticMarkup(
    createElement(
      'svg',
      null,
      createElement(ComponentShape, { ...props, kind: 'bodies' }),
      createElement(ComponentShape, { ...props, kind: 'labels' }),
    ),
  );

  const ref = svg.match(/<text\b[^>]*>[^<]*(?:<tspan[^>]*>)?U1/)?.[0] ?? '';
  const value = svg.match(/<text\b[^>]*>MCU<\/text>/)?.[0] ?? '';
  expect.soft(ref).toContain('font-weight="600"');
  expect.soft(ref).not.toContain('stroke="var(--halo)"');
  expect.soft(ref).toContain('fill="var(--ink)"');
  expect.soft(value).toContain('font-size="13.6"');
  expect.soft(value).toContain('fill="var(--ink-2)"');
  expect.soft(svg).toContain('text-decoration="line-through">U1</tspan></text>');
  expect.soft(svg).toMatch(/<circle\b[^>]+r="8"[^>]+fill="var\(--warn\)"/);
  expect.soft(svg).toMatch(/<text\b[^>]+fill="var\(--panel\)"[^>]*>\?<\/text>/);
  expect.soft(svg).toContain('d="M110,70 L210,170 M210,70 L110,170"');
  expect.soft(svg).toMatch(/<path\b[^>]+stroke="var\(--ink-2\)"[^>]+stroke-width="1.2"/);

  const header = component(
    'J29',
    { x: 500, y: 500 },
    {
      footprint: 'header1',
      params: { pins: 15 },
      rotationDeg: 35,
      side: 'bottom',
    },
  );
  header.value = 'LONG CONNECTOR VALUE';
  header.pins = footprintPinIds('header1', { pins: 15 })!.map((id) => ({
    id,
    uid: `pin_j29_${id}`,
    nc: false,
  }));
  const zoom = 4;
  const transform = 'mirror_rot90';
  const headerLabel = componentLabelPlacements(document(header), zoom, transform).get(header.id)!;
  expect.soft(headerLabel.inside).toBe(false);
  const labelCenter = sceneToScreenVector(transform, headerLabel.box.center);
  const { half } = headerLabel.box;
  const overlapsLabel = (at: Vec2, otherHalf: Vec2) =>
    Math.abs(at.x - labelCenter.x) < half.x + otherHalf.x &&
    Math.abs(at.y - labelCenter.y) < half.y + otherHalf.y;
  const pads = boardPads(
    header.board!,
    header.pins.map(({ id }) => id),
    10,
  );
  expect(pads).toHaveLength(15);
  for (const { at, pinId, halfPx, angleDeg, shape } of pads) {
    const padCenter = sceneToScreenVector(transform, at);
    const angle = (angleDeg * Math.PI) / 180;
    const width = Math.max(halfPx.x, 2.5 / zoom);
    const height = Math.max(halfPx.y, 2.5 / zoom);
    const axisX = sceneToScreenVector(transform, { x: Math.cos(angle), y: Math.sin(angle) });
    const axisY = sceneToScreenVector(transform, { x: -Math.sin(angle), y: Math.cos(angle) });
    const padHalf =
      shape === 'circle'
        ? { x: width, y: width }
        : {
            x: Math.abs(axisX.x) * width + Math.abs(axisY.x) * height,
            y: Math.abs(axisX.y) * width + Math.abs(axisY.y) * height,
          };
    expect.soft(overlapsLabel(padCenter, padHalf), `J29 pad ${pinId}`).toBe(false);
    const shortHalf = Math.min(width, height);
    if (shortHalf * zoom >= 7) {
      const numberHalf = monoLabelHalf(pinId, Math.max(1.1 * shortHalf, 8 / zoom), zoom, 0);
      expect.soft(overlapsLabel(padCenter, numberHalf), `J29 number ${pinId}`).toBe(false);
    }
  }
});

test('outside_label_caps_at_16_px', () => {
  const resistor = component(
    'R1',
    { x: 100, y: 80 },
    {
      footprint: 'chip',
      params: { size: '0603' },
    },
  );
  resistor.value = '4,7 kΩ';
  const qfp = component('U1', { x: 240, y: 80 }, { footprint: 'qfp', params: { pins: 44 } });
  qfp.value = 'MCU';
  const doc = document(resistor, qfp);
  const zoom = 2.5;
  const near = componentLabelPlacements(doc, zoom, 'none');
  const outside = near.get(resistor.id)!;
  const cappedTextSize = 16 / zoom;
  const half = monoLabelHalf(resistor.value, cappedTextSize, zoom);

  expect.soft(outside.inside).toBe(false);
  expect.soft(outside.textSize * zoom).toBeCloseTo(16);
  expect.soft(outside.valueSize * zoom).toBeCloseTo(16);
  expect.soft(outside.box.half).toEqual({
    x: expect.closeTo(half.x),
    y: expect.closeTo(half.y + 0.6 * cappedTextSize),
  });

  const far = componentLabelPlacements(doc, 0.75, 'none').get(resistor.id)!;
  expect.soft(far.textSize * 0.75).toBeCloseTo(12);
  expect.soft(far.valueSize * 0.75).toBeCloseTo(12);
  const inside = near.get(qfp.id)!;
  expect.soft(inside.inside).toBe(true);
  expect.soft(inside.textSize * zoom).toBeCloseTo(40);
  expect.soft(inside.valueSize * zoom).toBeCloseTo(34);
});
