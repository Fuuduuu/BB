// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { newBoardDoc } from '@pcbk/domain';
import type { Component, SymbolPlacement } from '@pcbk/domain';
import { schematicSymbol, symbolToSchematic } from '@pcbk/domain/schematic';
import { UiRegistry, useSessionStore } from '@pcbk/ui';
import { afterEach, expect, test } from 'vitest';
import { idGenerator, setup } from '../../__tests__/helpers';
import { uiFeatures } from '../../ui';

const placement: SymbolPlacement = {
  symbol: 'saved-symbol-is-ignored',
  at: { x: 50.8, y: 25.4 },
  rot: 90,
  mirror: true,
};

function part(
  id: string,
  ref: string,
  kind: Component['kind'],
  names: (string | undefined)[],
  schematic?: SymbolPlacement,
): Component {
  return {
    id,
    ref,
    kind,
    pins: names.map((name, index) => ({
      id: String(index + 1),
      uid: `pin_${id}_${index + 1}`,
      name,
      nc: false,
    })),
    marking: '',
    value: '',
    identified: false,
    dnp: false,
    note: '',
    schematic,
  };
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().reset('');
});

test('symbol_layer_draws_and_hits_from_one_geometry', () => {
  const q1 = part('cmp_q1', 'Q1', 'npn', ['B', 'C', 'E'], placement);
  const doc = newBoardDoc('Sünteetiline skeem');
  doc.components.push(
    q1,
    part('cmp_r1', 'R1', 'resistor', [undefined, undefined], {
      ...placement,
      at: { x: 25.4, y: 25.4 },
    }),
    part(
      'cmp_u1',
      'U1',
      'ic',
      Array.from({ length: 8 }, (_, index) => `P${index + 1}`),
      {
        ...placement,
        at: { x: 25.4, y: 50.8 },
      },
    ),
    part('cmp_via', 'TP1', 'via', [undefined], { ...placement, at: { x: 76.2, y: 25.4 } }),
    part('cmp_r2', 'R2', 'resistor', [undefined, undefined]),
  );

  const { engine } = setup(doc);
  const snapshot = engine.snapshot();
  useSessionStore.getState().setSelection({ items: [{ kind: 'component', id: q1.id }] });
  const registry = new UiRegistry(uiFeatures(idGenerator(), () => {}));
  const layer = registry.schematicLayers().find(({ id }) => id === 'schematic.symbols');
  expect(layer).toBeDefined();

  const { container } = render(<svg>{layer!.render({ snapshot, zoom: 6, preview: null })}</svg>);
  expect(
    Array.from(container.querySelectorAll('[data-symbol]'), (symbol) =>
      symbol.getAttribute('data-symbol'),
    ),
  ).toEqual(['npn', 'resistor', 'box']);
  expect(container.querySelector('[data-component="cmp_via"]')).toBeNull();
  expect(container.querySelector('[data-component="cmp_r2"]')).toBeNull();
  const selected = container.querySelector('[data-component="cmp_q1"]');
  expect(selected?.getAttribute('data-selected')).toBe('true');

  const base = schematicSymbol(q1)?.pins.find(({ contact }) => contact === 'B');
  expect(base).toBeDefined();
  const endpoint = symbolToSchematic(placement, base!.end);
  const drawnPin = selected?.querySelector(`line[data-pin="${base!.pinId}"]`);
  expect(drawnPin).not.toBeNull();
  expect({
    x: Number(drawnPin?.getAttribute('x1')),
    y: Number(drawnPin?.getAttribute('y1')),
  }).toEqual(endpoint);
  const hit = layer!
    .hits?.(snapshot, 6, 'none')
    .find(
      ({ kind, id, componentId }) => kind === 'pin' && id === base!.pinId && componentId === q1.id,
    );
  expect(hit?.shape).toEqual({ type: 'point', at: endpoint, r: 1 });
});

test('schematic_marks_unidentified_and_dnp', () => {
  const doc = newBoardDoc('Sünteetilised tähised');
  const r1 = part('cmp_r1', 'R1', 'resistor', [undefined, undefined], placement);
  const r2 = {
    ...part('cmp_r2', 'R2', 'resistor', [undefined, undefined], {
      ...placement,
      at: { x: 25.4, y: 25.4 },
    }),
    identified: true,
    dnp: true,
  };
  doc.components.push(r1, r2);
  const { engine } = setup(doc);
  const snapshot = engine.snapshot();
  const layer = new UiRegistry(uiFeatures(idGenerator(), () => {}))
    .schematicLayers()
    .find(({ id }) => id === 'schematic.symbols')!;
  const { container } = render(<svg>{layer.render({ snapshot, zoom: 6, preview: null })}</svg>);
  const unknownLabel = container.querySelector('[data-component="cmp_r1"] text')!;
  const dnpSymbol = container.querySelector('[data-component="cmp_r2"]')!;
  expect.soft(unknownLabel.textContent).toBe('R1 ?');
  expect
    .soft(Number(unknownLabel.querySelector('tspan')?.getAttribute('font-size')))
    .toBeCloseTo(0.75 * Number(unknownLabel.getAttribute('font-size')));
  expect.soft(dnpSymbol.querySelector('[text-decoration="line-through"]')?.textContent).toBe('R2');
  expect.soft(dnpSymbol.getAttribute('opacity')).toBe('0.4');

  const identified = {
    ...snapshot,
    doc: {
      ...snapshot.doc,
      components: snapshot.doc.components.map((part) =>
        part.id === r1.id ? { ...part, identified: true } : part,
      ),
    },
  };
  function labelHalfWidth(current: typeof snapshot) {
    const hit = layer
      .hits?.(current, 6, 'none')
      .find(({ id, shape }) => id === r1.id && shape.type === 'rect');
    if (hit?.shape.type !== 'rect') throw new Error('Expected a reference label hit');
    return hit.shape.half.x;
  }
  expect.soft(labelHalfWidth(snapshot)).toBeGreaterThan(labelHalfWidth(identified));
});

test('schematic_nc_pin_shows_iec_cross', () => {
  const doc = newBoardDoc('Sünteetiline NC-jalg');
  const r1 = part('cmp_nc', 'R1', 'resistor', [undefined, undefined], placement);
  r1.pins[0]!.nc = true;
  doc.components.push(r1);

  const { engine } = setup(doc);
  const snapshot = engine.snapshot();
  const layer = new UiRegistry(uiFeatures(idGenerator(), () => {}))
    .schematicLayers()
    .find(({ id }) => id === 'schematic.symbols')!;
  const { container } = render(<svg>{layer.render({ snapshot, zoom: 6, preview: null })}</svg>);
  const ncPin = schematicSymbol(r1)!.pins.find(({ pinId }) => pinId === '1')!;
  const { x, y } = symbolToSchematic(placement, ncPin.end);
  const drawnPin = container.querySelector('line[data-pin="1"]')!;
  const cross = container.querySelector('path[data-nc-cross="1"]');

  expect(drawnPin).not.toBeNull();
  expect(cross, 'NC pin must be marked at its schematic endpoint').not.toBeNull();
  expect(container.querySelectorAll('[data-nc-cross]')).toHaveLength(1);
  const coordinates = cross!
    .getAttribute('d')!
    .match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!
    .map(Number);
  const half = 0.635;
  const expected = [x - half, y - half, x + half, y + half, x + half, y - half, x - half, y + half];
  expect(coordinates).toHaveLength(expected.length);
  for (const [index, coordinate] of expected.entries()) {
    expect(coordinates[index]).toBeCloseTo(coordinate, 8);
  }
  for (const attribute of ['stroke', 'stroke-width', 'vector-effect']) {
    expect(cross!.getAttribute(attribute)).toBe(drawnPin.getAttribute(attribute));
  }
});
