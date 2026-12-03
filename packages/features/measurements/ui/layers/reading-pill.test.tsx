// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { BoardDoc } from '@pcbk/domain';
import type { Evaluation } from '@pcbk/domain/measure';
import { EngineProvider } from '@pcbk/client';
import { Canvas, MONO_ADVANCE_EM, sceneToScreenVector, UiRegistry } from '@pcbk/ui';
import type { SceneTransform } from '@pcbk/ui';
import { FakeProjects } from '../../../../client/src/__tests__/fakes';
import { idGenerator, setupWithAllFeatures } from '../../../__tests__/helpers';
import { uiFeatures } from '../../../ui';
import { measurementDoc, pinRef } from '../../__tests__/workspace';

function measuredBoard(padSizes: readonly [number, number]): BoardDoc {
  const doc = measurementDoc();
  const component = doc.components[0]!;
  component.board = {
    ...component.board!,
    footprint: 'area',
    params: { w: 8, h: 4 },
    customPads: Object.fromEntries(
      padSizes.map((sizeMm, index) => [
        String(index + 1),
        { local: { x: -2, y: index }, sizeMm, shape: 'rect' as const, through: false },
      ]),
    ),
  };
  for (const [id, value] of [
    ['1', 4.98],
    ['2', 3.3],
  ] as const) {
    doc.measurements.push({
      id: 'msr_' + id,
      at: pinRef(id),
      atLabel: 'U1.' + id,
      mode: 'voltage',
      value,
      power: 'on',
      takenAt: '2026-11-10T10:00:00Z',
      source: 'manual',
    });
  }
  return doc;
}

function mount(
  doc: BoardDoc,
  zoom: number,
  sceneTransform: SceneTransform = 'none',
  verdicts?: Record<string, Evaluation>,
) {
  const { engine } = setupWithAllFeatures(doc);
  const actual = engine.snapshot();
  const snapshot = verdicts
    ? { ...actual, derived: { ...actual.derived, measurementVerdicts: verdicts } }
    : actual;
  const layers = new UiRegistry(uiFeatures(idGenerator(), () => {})).canvasLayers();
  const view = render(
    <EngineProvider engine={engine} projects={new FakeProjects()}>
      <Canvas
        layers={layers}
        tools={[]}
        sceneTransform={sceneTransform}
        view={{ zoom, pan: { x: 0, y: 0 } }}
        onViewChange={() => {}}
        snapshot={snapshot}
        execute={engine.execute}
      />
    </EngineProvider>,
  );
  return {
    ...view,
    obstacles: layers.flatMap((layer) => layer.obstacles?.(snapshot, zoom, sceneTransform) ?? []),
  };
}

const layerSelector = '[data-layer="measurements.readings"]';

test('reading_pill_stroke_follows_verdict', () => {
  const doc = measuredBoard([0.7, 0.7]);
  for (const [verdict, stroke] of [
    ['ok', 'var(--ok)'],
    ['low', 'var(--danger)'],
    ['high', 'var(--danger)'],
    ['short', 'var(--warn)'],
    ['none', 'var(--ink-2)'],
  ] as const) {
    const { container, unmount } = mount(doc, 1, 'none', { msr_1: { verdict } });
    const [pill, unrated] = container.querySelectorAll(layerSelector + ' [data-reading-pill]');
    expect(pill?.getAttribute('data-verdict')).toBe(verdict);
    expect(pill?.getAttribute('stroke')).toBe(stroke);
    expect(unrated?.getAttribute('data-verdict')).toBe('none');
    expect(unrated?.getAttribute('stroke')).toBe('var(--ink-2)');
    unmount();
  }
});

function numberAttribute(element: Element, attribute: string) {
  return Number(element.getAttribute(attribute));
}

function pillBox(rect: SVGRectElement, scene: SceneTransform) {
  const half = {
    x: numberAttribute(rect, 'width') / 2,
    y: numberAttribute(rect, 'height') / 2,
  };
  const center = {
    x: numberAttribute(rect, 'x') + half.x,
    y: numberAttribute(rect, 'y') + half.y,
  };
  const matrix = (rect.parentElement?.getAttribute('transform') ?? '').match(/^matrix\(([^)]+)\)$/);
  expect(matrix).not.toBeNull();
  const [a, b, c, d, e, f] = matrix![1]!.split(/\s+/).map(Number);
  const horizontal = sceneToScreenVector(scene, { x: a!, y: b! });
  const vertical = sceneToScreenVector(scene, { x: c!, y: d! });
  expect(horizontal.x).toBeCloseTo(1);
  expect(horizontal.y).toBeCloseTo(0);
  expect(vertical.x).toBeCloseTo(0);
  expect(vertical.y).toBeCloseTo(1);
  return {
    center: sceneToScreenVector(scene, {
      x: a! * center.x + c! * center.y + e!,
      y: b! * center.x + d! * center.y + f!,
    }),
    half,
  };
}

function overlaps(a: ReturnType<typeof pillBox>, b: ReturnType<typeof pillBox>) {
  return (
    Math.abs(a.center.x - b.center.x) < a.half.x + b.half.x &&
    Math.abs(a.center.y - b.center.y) < a.half.y + b.half.y
  );
}

test('reading_pill_keeps_screen_size_and_stays_upright', () => {
  const doc = measuredBoard([0.7, 0.7]);
  for (const { zoom, scene } of [
    { zoom: 1, scene: 'none' },
    { zoom: 3, scene: 'rot90' },
    { zoom: 3, scene: 'mirror_rot90' },
  ] as const) {
    const { container, obstacles, unmount } = mount(doc, zoom, scene);
    const pills = Array.from(
      container.querySelectorAll<SVGRectElement>(layerSelector + ' rect[data-reading-pill]'),
    );
    expect(pills).toHaveLength(2);
    const first = pills[0]!;
    const text = first.parentElement!.querySelector('text')!;
    expect(text.textContent).toBe('4,98 V');
    expect(text.getAttribute('font-family')).toBe('var(--f-mono)');
    expect(numberAttribute(text, 'font-size') * zoom).toBeCloseTo(11);
    expect(text.getAttribute('stroke')).toBeNull();
    expect(numberAttribute(first, 'height') * zoom).toBeCloseTo(18);
    expect(numberAttribute(first, 'rx') * zoom).toBeCloseTo(9);
    expect(numberAttribute(first, 'width') * zoom).toBeCloseTo(6 * 11 * MONO_ADVANCE_EM + 16);
    expect(first.getAttribute('fill')).toBe('var(--panel)');
    expect(first.getAttribute('stroke')).toBe('var(--ink-2)');
    expect(first.getAttribute('stroke-width')).toBe('1.5');
    expect(first.getAttribute('vector-effect')).toBe('non-scaling-stroke');

    const boxes = pills.map((pill) => pillBox(pill, scene));
    expect(overlaps(boxes[0]!, boxes[1]!)).toBe(false);
    expect(obstacles.length).toBeGreaterThan(0);
    for (const box of boxes) {
      for (const obstacle of obstacles) {
        expect(
          overlaps(box, { ...obstacle, center: sceneToScreenVector(scene, obstacle.center) }),
        ).toBe(false);
      }
    }
    unmount();
  }

  const blocked = measuredBoard([0.7, 0.7]);
  const component = blocked.components[0]!;
  component.ref = 'VERY_LONG_REFERENCE';
  component.value = 'long value';
  component.board!.labelOffset = { x: -20, y: 0 };
  const withLeader = mount(blocked, 1);
  const leader = withLeader.container.querySelector(layerSelector + ' line')!;
  expect(leader).not.toBeNull();
  const pill = leader.parentElement!.querySelector('rect[data-reading-pill]')!;
  const radius = numberAttribute(pill, 'rx');
  const endX = numberAttribute(leader, 'x2');
  const endY = numberAttribute(leader, 'y2');
  const pillX = numberAttribute(pill, 'x');
  const nearAxisX = Math.max(
    pillX + radius,
    Math.min(endX, pillX + numberAttribute(pill, 'width') - radius),
  );
  expect(Math.hypot(endX - nearAxisX, endY - numberAttribute(pill, 'y') - radius)).toBeCloseTo(
    radius,
  );
  withLeader.unmount();

  const { container } = mount(doc, 0.65);
  expect(container.querySelector(layerSelector + ' rect[data-reading-pill]')).toBeNull();
  expect(container.querySelector(layerSelector + ' text')).toBeNull();
});

test('measured_pin_has_inner_border', () => {
  const { container } = mount(measuredBoard([2, 0.2]), 1);
  const layer = container.querySelector(layerSelector)!;
  const borders = Array.from(layer.querySelectorAll('rect[data-measured-pin-border]'));
  expect(borders).toHaveLength(2);
  expect(layer.querySelector('circle')).toBeNull();

  for (const [index, inset] of [2.5, 1].entries()) {
    const pin = container.querySelector(
      '[data-layer="components.pins"] [data-pin="' + (index + 1) + '"]',
    )!;
    const pad = pin.querySelector('rect[stroke="var(--pad-edge)"]')!;
    const border = borders[index]!;
    expect(numberAttribute(border, 'x')).toBeCloseTo(numberAttribute(pad, 'x') + inset);
    expect(numberAttribute(border, 'y')).toBeCloseTo(numberAttribute(pad, 'y') + inset);
    expect(numberAttribute(border, 'width')).toBeCloseTo(numberAttribute(pad, 'width') - 2 * inset);
    expect(numberAttribute(border, 'height')).toBeCloseTo(
      numberAttribute(pad, 'height') - 2 * inset,
    );
    expect(numberAttribute(border, 'rx')).toBe(numberAttribute(pad, 'rx'));
    expect(border.getAttribute('fill')).toBe('none');
    expect(border.getAttribute('stroke')).toBe('var(--ink-2)');
    expect(border.getAttribute('stroke-width')).toBe('2.5');
    expect(border.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  }
});

function measuredPackage(
  footprint: 'soic' | 'qfp',
  readings: readonly (readonly [pinId: string, voltage: number])[],
) {
  const doc = measurementDoc();
  const component = doc.components[0]!;
  component.kind = 'ic';
  const pinCount = footprint === 'soic' ? 8 : 44;
  component.pins = Array.from({ length: pinCount }, (_, index) => {
    const id = String(index + 1);
    return { id, uid: pinRef(id).uid, nc: false };
  });
  component.board = {
    ...component.board!,
    footprint,
    params: footprint === 'soic' ? { pins: pinCount, body: 3.9 } : { pins: pinCount },
  };
  doc.measurements = readings.map(([id, voltage]) => ({
    id: 'msr_' + id,
    at: pinRef(id),
    atLabel: 'U1.' + id,
    mode: 'voltage',
    value: voltage,
    power: 'on',
    takenAt: '2026-11-10T10:00:00Z',
    source: 'manual',
  }));
  return doc;
}

function renderedReading(container: HTMLElement, text: string, scene: SceneTransform) {
  const readings = Array.from(container.querySelectorAll(layerSelector + ' text'));
  const group = readings.find((element) => element.textContent === text)?.parentElement;
  const pill = group?.querySelector<SVGRectElement>('rect[data-reading-pill]');
  const pad = group?.parentElement?.querySelector('rect[data-measured-pin-border]');
  if (!group || !pill || !pad) throw new Error('Missing reading or pad for ' + text);
  const center = sceneToScreenVector(scene, {
    x: numberAttribute(pad, 'x') + numberAttribute(pad, 'width') / 2,
    y: numberAttribute(pad, 'y') + numberAttribute(pad, 'height') / 2,
  });
  const box = pillBox(pill, scene);
  return {
    box,
    delta: { x: box.center.x - center.x, y: box.center.y - center.y },
    leader: group.parentElement?.querySelector('line'),
  };
}

test('reading_pill_sits_on_pin_row_or_has_leader', () => {
  const soic = measuredPackage('soic', [['2', 2.41]]);
  const qfp = measuredPackage('qfp', [['39', 4.98]]);
  // The first SOIC pill shares the second pin's row candidates at this pad pitch.
  const denseSoic = measuredPackage('soic', [
    ['1', 4.98],
    ['2', 2.41],
  ]);

  for (const { scene, soicAxis, qfpAxis, qfpSign } of [
    { scene: 'none', soicAxis: 'x', qfpAxis: 'y', qfpSign: -1 },
    { scene: 'rot90', soicAxis: 'y', qfpAxis: 'x', qfpSign: 1 },
  ] as const) {
    const soicView = mount(soic, 1, scene);
    const left = renderedReading(soicView.container, '2,41 V', scene);
    expect.soft(left.delta[soicAxis], scene + ' SOIC pin 2 outward').toBeLessThan(0);
    expect
      .soft(Math.abs(left.delta[qfpAxis]), scene + ' SOIC pin 2 alignment')
      .toBeLessThanOrEqual(0.5);
    expect.soft(left.leader).toBeNull();
    soicView.unmount();

    const qfpView = mount(qfp, 1, scene);
    const upper = renderedReading(qfpView.container, '4,98 V', scene);
    expect.soft(upper.delta[qfpAxis] * qfpSign, scene + ' QFP outward').toBeGreaterThan(0);
    expect.soft(Math.abs(upper.delta[soicAxis]), scene + ' QFP alignment').toBeLessThanOrEqual(0.5);
    expect.soft(upper.leader).toBeNull();
    qfpView.unmount();

    const denseView = mount(denseSoic, 1, scene);
    const neighbour = renderedReading(denseView.container, '4,98 V', scene);
    const blocked = renderedReading(denseView.container, '2,41 V', scene);
    expect.soft(overlaps(neighbour.box, left.box), scene + ' neighbour blocks the row').toBe(true);
    expect
      .soft(Math.abs(blocked.delta[soicAxis]), scene + ' diagonal distance')
      .toBeGreaterThan(0.5);
    expect.soft(Math.abs(blocked.delta[qfpAxis]), scene + ' diagonal offset').toBeGreaterThan(0.5);
    expect.soft(blocked.leader, scene + ' diagonal leader').not.toBeNull();
    expect.soft(overlaps(neighbour.box, blocked.box)).toBe(false);
    denseView.unmount();
  }
});
