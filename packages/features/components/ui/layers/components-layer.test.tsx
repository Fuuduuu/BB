// @vitest-environment jsdom
import { Fragment } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { DocumentEngine } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import * as geometry from '@pcbk/domain/geometry';
import { Canvas, useSessionStore } from '@pcbk/ui';
import type { Preview } from '@pcbk/ui';
import { idGenerator, setup } from '../../../__tests__/helpers';
import type { AddComponentParams } from '../../contract';
import { createComponentsUi } from '../index';

const layers = createComponentsUi(idGenerator()).canvasLayers ?? [];
const chip = { footprint: 'chip', center: { x: 100, y: 80 } };

function add(engine: DocumentEngine, overrides: Partial<AddComponentParams> = {}) {
  const id = overrides.id ?? 'cmp_a';
  expect(
    engine.execute('components.add', {
      id,
      kind: 'resistor',
      pins: [
        { id: '1', uid: `pin_${id}_1` },
        { id: '2', uid: `pin_${id}_2` },
      ],
      board: chip,
      ...overrides,
    }).ok,
  ).toBe(true);
}

function circularPadsBoard() {
  const doc = newBoardDoc('Plaat');
  doc.components.push({
    id: 'cmp_a',
    ref: 'J1',
    kind: 'connector',
    identified: true,
    dnp: false,
    marking: '',
    value: '',
    note: '',
    pins: [
      { id: 'GND', uid: 'pin_a', nc: false, name: 'Ground' },
      { id: '2', uid: 'pin_b', nc: false },
    ],
    board: {
      ...chip,
      footprint: 'area',
      params: {},
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {
        GND: { local: { x: -2, y: 0 }, sizeMm: 2, shape: 'circle', through: true },
        '2': { local: { x: 2, y: 0 }, sizeMm: 2, shape: 'circle', through: true },
      },
    },
  });
  return setup(doc).engine;
}

function mount(engine: DocumentEngine, zoom = 1) {
  function scene(nextZoom: number, preview: Preview | null) {
    const snapshot = engine.snapshot();
    return (
      <svg>
        {layers.map((layer) => (
          <Fragment key={layer.id}>{layer.render({ snapshot, zoom: nextZoom, preview })}</Fragment>
        ))}
      </svg>
    );
  }
  const result = render(scene(zoom, null));
  return {
    update: (nextZoom = zoom, preview: Preview | null = null) =>
      result.rerender(scene(nextZoom, preview)),
    group: (layer: string, id = 'cmp_a') =>
      result.container.querySelector(`[data-layer="components.${layer}"] [data-component="${id}"]`),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useSessionStore.getState().reset('');
});

test('custom_circle_pad_stays_circle_even_when_it_is_the_first_pin', () => {
  const pins = mount(circularPadsBoard()).group('pins');
  expect(pins?.querySelector('[data-pin="GND"] rect')).toBeNull();
  expect(pins?.querySelector('[data-pin="GND"] circle')).toBeTruthy();
  expect(pins?.querySelector('[data-pin="2"] circle')).toBeTruthy();
});

test('pin_number_hidden_below_7px_short_half_side_and_name_below_14px', () => {
  const { update } = mount(circularPadsBoard(), 0.69);
  expect(screen.queryByText('GND')).toBeNull();
  expect(screen.queryByText('Ground')).toBeNull();

  update(0.7);
  expect(screen.getByText('GND')).toBeTruthy();
  update(1.39);
  expect(screen.queryByText('Ground')).toBeNull();

  update(1.4);
  expect(screen.getByText('GND')).toBeTruthy();
  expect(screen.getByText('Ground')).toBeTruthy();
});

test('pad_min_side_5px_at_low_zoom', () => {
  const { engine } = setup();
  add(engine);
  const zoom = 0.25;
  const pins = mount(engine, zoom).group('pins');
  for (const pinId of ['1', '2']) {
    const rect = pins?.querySelector(`[data-pin="${pinId}"] rect`);
    expect(rect?.getAttribute('width')).toBe('20');
    expect(rect?.getAttribute('height')).toBe('20');
  }
});

test('bottom_side_component_is_dashed_and_mirrored', () => {
  const doc = newBoardDoc('Plaat');
  doc.scale.pxPerMm = 12;
  const { engine } = setup(doc);
  add(engine, { board: { ...chip, side: 'bottom' } });
  const { group, update } = mount(engine);
  const body = group('bodies')?.querySelector('[stroke="var(--body)"]');
  const pin1 = group('pins')?.querySelector('[data-pin="1"] rect');
  expect(body?.getAttribute('points')).toBe('112,72.5 88,72.5 88,87.5 112,87.5');
  expect(body?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  const dashes = body?.getAttribute('stroke-dasharray');
  expect(dashes).toBeTruthy();
  update(2);
  expect(body?.getAttribute('stroke-dasharray')).toBe(dashes);
  const centerX = Number(pin1?.getAttribute('x')) + Number(pin1?.getAttribute('width')) / 2;
  expect(centerX).toBeCloseTo(112);
});

test('unplaced_component_not_drawn', () => {
  const { engine } = setup();
  add(engine);
  add(engine, { id: 'cmp_b', ref: 'R2', board: undefined });
  const { group } = mount(engine);
  expect(layers.map(({ id, z }) => [id, z])).toEqual([
    ['components.bodies', 30],
    ['components.pins', 50],
    ['components.labels', 60],
    ['components.handles', 90],
    ['components.hover', 90],
    ['components.align', 100],
  ]);
  for (const layer of ['bodies', 'pins', 'labels']) {
    expect(group(layer)).toBeTruthy();
    expect(group(layer, 'cmp_b')).toBeNull();
  }
  expect(screen.queryByText('R2')).toBeNull();
});

test('component_rerenders_only_on_own_change', () => {
  const { engine } = setup();
  add(engine, { ref: 'R1' });
  add(engine, { id: 'cmp_b', ref: 'R2', board: { ...chip, center: { x: 200, y: 80 } } });
  const renderPads = vi.spyOn(geometry, 'boardPads');
  const { update } = mount(engine);
  expect(renderPads).toHaveBeenCalled();
  renderPads.mockClear();

  expect(engine.execute('components.update', { id: 'cmp_b', ref: 'R20' }).ok).toBe(true);
  update();
  expect(screen.getByText('R20')).toBeTruthy();
  expect(new Set(renderPads.mock.calls.map(([board]) => board.center.x))).toEqual(new Set([200]));
  renderPads.mockClear();

  expect(engine.execute('project.rename', { name: 'Uus nimi' }).ok).toBe(true);
  update();
  expect(renderPads).not.toHaveBeenCalled();

  expect(engine.execute('components.update', { id: 'cmp_a', ref: 'R10' }).ok).toBe(true);
  update();
  expect(screen.getByText('R10')).toBeTruthy();
  expect(new Set(renderPads.mock.calls.map(([board]) => board.center.x))).toEqual(new Set([100]));
});

test('nc_cross_replaces_pin_number', () => {
  const engine = circularPadsBoard();
  expect(engine.execute('components.setNc', { id: 'cmp_a', pinId: '2', nc: true }).ok).toBe(true);
  const { group, update } = mount(engine);
  const pins = group('pins');
  const nc = pins?.querySelector('[data-pin="2"]');
  const ordinary = pins?.querySelector('[data-pin="GND"]');
  const halo = group('labels')?.querySelector('path[stroke="var(--halo)"]');
  const cross = group('labels')?.querySelector('path[stroke="var(--ink-2)"]');
  expect(cross).toBeTruthy();
  expect(screen.queryByText('2')).toBeNull();
  expect(halo!.compareDocumentPosition(cross!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // Center (120, 80), shorter half 10, so the arms are ±max(0.7 × 10, 3) = ±7.
  expect(cross?.getAttribute('d')).toBe('M113,73 L127,87 M127,73 L113,87');
  expect(halo?.getAttribute('d')).toBe(cross?.getAttribute('d'));
  expect(halo?.getAttribute('stroke-width')).toBe('4');
  expect(cross?.getAttribute('stroke-width')).toBe('2');
  expect(halo?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  expect(cross?.getAttribute('vector-effect')).toBe('non-scaling-stroke');
  expect(group('labels')?.querySelectorAll('path')).toHaveLength(2);
  expect(pins?.querySelector('path')).toBeNull();
  expect(nc?.querySelector('[stroke="var(--pad-edge)"]')?.getAttribute('stroke-width')).toBe('1');
  expect(ordinary?.querySelector('[stroke="var(--pad-edge)"]')?.getAttribute('stroke-width')).toBe(
    '1',
  );

  update(0.25);
  expect(screen.queryByText('2')).toBeNull();
  // At 25% zoom, the 3 px minimum becomes 12 scene pixels for each arm.
  expect(group('labels')?.querySelector('path[stroke="var(--ink-2)"]')?.getAttribute('d')).toBe(
    'M108,68 L132,92 M132,68 L108,92',
  );
});

test('dnp_and_unidentified_component_markers', () => {
  const { engine } = setup();
  add(engine, { ref: 'R1', value: '10 kΩ' });
  expect(
    engine.execute('components.update', { id: 'cmp_a', dnp: true, identified: false }).ok,
  ).toBe(true);
  const { group } = mount(engine);
  expect(group('bodies')?.getAttribute('opacity')).toBe('0.4');
  const ref = screen.getByText('R1');
  expect(ref.getAttribute('text-decoration')).toBe('line-through');
  const marker = screen.getByText('?');
  expect(group('bodies')?.contains(marker)).toBe(true);
  expect(marker.getAttribute('fill')).toBe('var(--panel)');
  expect(group('bodies')?.querySelector('circle[fill="var(--warn)"]')?.getAttribute('r')).toBe('8');
  expect(
    group('bodies')?.querySelector('path[stroke="var(--ink-2)"]')?.getAttribute('stroke-width'),
  ).toBe('1.2');
  expect(Number(marker.getAttribute('font-size'))).toBeLessThan(16);
  expect(screen.getByText('10 kΩ').getAttribute('text-decoration')).toBeNull();
});

test('drag_preview_moves_only_dragged_components', () => {
  const { engine } = setup();
  add(engine);
  add(engine, { id: 'cmp_b' });
  const { group, update } = mount(engine);
  const before = engine.snapshot();
  update(1, {
    owner: 'select',
    data: { items: [{ kind: 'component', id: 'cmp_a' }], dx: 4, dy: -3 },
  });
  for (const layer of ['bodies', 'pins', 'labels']) {
    expect(group(layer)?.getAttribute('transform')).toBe('translate(4 -3)');
    expect(group(layer, 'cmp_b')?.getAttribute('transform')).toBeNull();
  }
  update(1, { owner: 'components.label', data: { id: 'cmp_a', dx: 4, dy: -3 } });
  expect(group('bodies')?.getAttribute('transform')).toBeNull();
  expect(group('pins')?.getAttribute('transform')).toBeNull();
  const label = screen.getByText('R1');
  expect(label.closest('[transform="translate(4 -3)"]')).toBeTruthy();
  expect(screen.getByText('R2').closest('[transform="translate(4 -3)"]')).toBeNull();
  expect(engine.snapshot()).toBe(before);
});

test('scale_preview_rerenders_only_scaled_component', () => {
  const { engine } = setup();
  add(engine);
  add(engine, { id: 'cmp_b', board: { ...chip, center: { x: 200, y: 80 } } });
  const { group, update } = mount(engine);
  const snapshot = engine.snapshot();
  const points = (id: string) =>
    group('bodies', id)?.querySelector('polygon')?.getAttribute('points');
  const before = points('cmp_a');
  const stationary = points('cmp_b');
  const renderBody = vi.spyOn(geometry, 'bodyOutline');
  const renderPads = vi.spyOn(geometry, 'boardPads');
  for (let dx = 2; dx <= 10; dx += 2) {
    update(1, { owner: 'components.scale', data: { id: 'cmp_a:e', dx, dy: 0 } });
  }
  expect(points('cmp_a')).not.toBe(before);
  expect(points('cmp_b')).toBe(stationary);
  for (const render of [renderBody, renderPads]) {
    expect(render).toHaveBeenCalled();
    expect(new Set(render.mock.calls.map(([board]) => board.center.x))).toEqual(new Set([100]));
  }
  expect(engine.snapshot()).toBe(snapshot);
});

test('drag_preview_rerenders_only_dragged_group', () => {
  const { engine } = setup();
  const draggedId = 'cmp_0';
  for (let index = 0; index < 20; index++) {
    add(engine, { id: `cmp_${index}`, board: { ...chip, center: { x: 100 + 40 * index, y: 80 } } });
  }
  // An explicit label offset keeps the geometry counters specific to the shape render paths.
  expect(
    engine.execute('components.setLabelOffset', { id: draggedId, offset: { x: 0, y: -24 } }).ok,
  ).toBe(true);
  const snapshot = engine.snapshot();
  const renderBody = vi.spyOn(geometry, 'bodyOutline');
  const renderPads = vi.spyOn(geometry, 'boardPads');
  const { container } = render(
    <Canvas
      layers={layers}
      tools={[]}
      snapshot={snapshot}
      execute={engine.execute}
      sceneTransform="none"
      view={{ zoom: 1, pan: { x: 0, y: 0 } }}
      onViewChange={() => {}}
    />,
  );
  renderBody.mockClear();
  renderPads.mockClear();

  for (let frame = 1; frame <= 10; frame++) {
    act(() =>
      useSessionStore.getState().setPreview({
        owner: 'select',
        data: { items: [{ kind: 'component', id: draggedId }], dx: frame, dy: -frame },
      }),
    );
  }

  for (const layer of ['bodies', 'pins', 'labels']) {
    const groups = container.querySelectorAll(
      `[data-layer="components.${layer}"] [data-component]`,
    );
    expect(groups).toHaveLength(20);
    for (const group of groups) {
      expect(group.getAttribute('transform')).toBe(
        group.getAttribute('data-component') === draggedId ? 'translate(10 -10)' : null,
      );
    }
  }
  expect(renderBody.mock.calls.map(([board]) => board.center.x)).toEqual(Array(10).fill(100));
  expect(renderPads.mock.calls.map(([board]) => board.center.x)).toEqual(Array(20).fill(100));
  expect(engine.snapshot()).toBe(snapshot);
});

test('component_labels_use_scene_text', () => {
  const { engine } = setup();
  add(engine, { ref: 'R1', value: '10 kΩ' });
  expect(
    engine.execute('components.setLabelOffset', { id: 'cmp_a', offset: { x: 3, y: -20 } }).ok,
  ).toBe(true);
  render(
    <Canvas
      layers={layers}
      tools={[]}
      snapshot={engine.snapshot()}
      execute={engine.execute}
      sceneTransform="mirror"
      view={{ zoom: 2, pan: { x: 0, y: 0 } }}
      onViewChange={() => {}}
    />,
  );
  const ref = screen.getByText('R1');
  const value = screen.getByText('10 kΩ');
  expect(ref.getAttribute('transform')).toBe('matrix(-1 0 0 1 206 0)');
  expect(value.getAttribute('transform')).toBe('matrix(-1 0 0 1 206 0)');
  expect(ref.getAttribute('y')).toBe('60');
  // At 2× the 16 px screen cap gives an 8-unit font and a 1.2 × 8 value line offset.
  expect(Number(value.getAttribute('y'))).toBeCloseTo(69.6);
  expect(ref.getAttribute('font-size')).toBe('8');
  expect(ref.getAttribute('font-family')).toBe('var(--f-mono)');
  expect(ref.style.fontVariantNumeric).toBe('tabular-nums');
});

test('selection_highlights_only_the_selected_pin_or_body', () => {
  const { engine } = setup();
  add(engine);
  const { group } = mount(engine);
  const select = (kind: string, id: string, componentId?: string) =>
    act(() => useSessionStore.getState().setSelection({ items: [{ kind, id, componentId }] }));

  select('pin', '2', 'cmp_a');
  expect(group('pins')?.querySelector('[data-pin="2"] [stroke="var(--sel)"]')).toBeTruthy();
  expect(group('pins')?.querySelector('[data-pin="1"] [stroke="var(--sel)"]')).toBeNull();
  expect(group('bodies')?.querySelector('[stroke="var(--sel)"]')).toBeNull();

  select('component', 'cmp_a');
  expect(group('pins')?.querySelector('[stroke="var(--sel)"]')).toBeNull();
  expect(group('bodies')?.querySelector('[stroke="var(--sel)"]')).toBeTruthy();
});

test('unidentified_badge_sits_outside_body_corner', () => {
  for (const rotationDeg of [0, 45]) {
    const { engine } = setup();
    add(engine, {
      kind: 'capacitor',
      ref: 'C1',
      board: { ...chip, params: { size: '0805' }, rotationDeg },
    });
    expect(engine.execute('components.update', { id: 'cmp_a', identified: false }).ok).toBe(true);

    const zoom = 2;
    const { group } = mount(engine, zoom);
    const body = group('bodies')!;
    const outline = body
      .querySelector('polygon')!
      .getAttribute('points')!
      .split(' ')
      .map((point) => point.split(',').map(Number));
    const badge = body.querySelector('circle[fill="var(--warn)"]')!;
    const x = Number(badge.getAttribute('cx'));
    const y = Number(badge.getAttribute('cy'));
    const radius = Number(badge.getAttribute('r'));
    const angle = (rotationDeg * Math.PI) / 180;
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const padRects = group('pins')!.querySelectorAll('rect[stroke="var(--pad-edge)"]');
    const pads = Array.from(padRects, (rect) => {
      const halfWidth = Number(rect.getAttribute('width')) / 2;
      const halfHeight = Number(rect.getAttribute('height')) / 2;
      const corner = Number(rect.getAttribute('rx'));
      return {
        x: Number(rect.getAttribute('x')) + halfWidth,
        y: Number(rect.getAttribute('y')) + halfHeight,
        halfWidth: cos * (halfWidth - corner) + sin * (halfHeight - corner) + corner,
        halfHeight: sin * (halfWidth - corner) + cos * (halfHeight - corner) + corner,
        corner,
      };
    });

    expect(pads).toHaveLength(2);
    const right = Math.max(
      ...outline.map(([x]) => x!),
      ...pads.map((pad) => pad.x + pad.halfWidth),
    );
    const top = Math.min(
      ...outline.map(([, y]) => y!),
      ...pads.map((pad) => pad.y - pad.halfHeight),
    );
    expect.soft((x - right) * zoom).toBeCloseTo(5.6);
    expect.soft((y - top) * zoom).toBeCloseTo(-5.6);
    expect.soft(radius * zoom).toBeCloseTo(8);
    for (const pad of pads) {
      // At 0° the 5.6 px diagonal reaches the nominal box corner by 0.08 px,
      // but the actual rounded pad is clear. For the rotated pads test the whole box.
      const corner = rotationDeg === 0 ? pad.corner : 0;
      const dx = Math.max(0, Math.abs(x - pad.x) - pad.halfWidth + corner);
      const dy = Math.max(0, Math.abs(y - pad.y) - pad.halfHeight + corner);
      expect.soft(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(radius + corner);
    }
    cleanup();
  }
});
