// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { mountMeasurements } from '../../../measurements/__tests__/workspace';
import { PinLabels, PinMarker } from './PinMarker';

test('pad_fill_follows_net_and_role', () => {
  const { svg } = mountMeasurements({
    seed(doc) {
      doc.scale.pxPerMm = 30;
      const component = doc.components[0]!;
      component.pins = Array.from({ length: 8 }, (_, index) => ({
        id: String(index + 1),
        uid: `pin_top_${index + 1}`,
        nc: false,
      }));
      component.board = {
        ...component.board!,
        footprint: 'soic',
        params: { pins: 8 },
      };
      doc.components.push({
        ...component,
        id: 'cmp_bottom',
        ref: 'U2',
        pins: component.pins.map((pin) => ({ ...pin, uid: `pin_bottom_${pin.id}` })),
        board: { ...component.board, center: { x: 300, y: 100 }, side: 'bottom' },
      });
      for (const id of ['2', '3', '4', '5', '6']) {
        doc.junctions.push({ id: `jun_${id}` });
        doc.connections.push({
          id: `con_${id}`,
          a: { pin: { c: component.id, p: id } },
          b: { junction: `jun_${id}` },
          basis: 'assumed',
        });
      }
      for (const [pin, role] of [
        ['3', 'rol_gnd'],
        ['4', 'rol_5v'],
        ['5', 'rol_3v3'],
        ['6', 'rol_5v'],
      ] as const) {
        doc.netLabels.push({
          id: `lbl_${pin}`,
          anchor: { pin: { c: component.id, p: pin } },
          roleId: role,
          source: 'user',
        });
      }
      doc.netLabels.push({
        id: 'lbl_conflict',
        anchor: { junction: 'jun_6' },
        roleId: 'rol_gnd',
        source: 'user',
      });
    },
  });
  const padGroup = (id: string, component = 'cmp_u1') =>
    svg.querySelector(
      `[data-layer="components.pins"] [data-component="${component}"] [data-pin="${id}"]`,
    );
  const pad = (id: string) => padGroup(id)?.children.item(1);
  const text = (id: string) =>
    Array.from(
      svg.querySelectorAll('[data-layer="components.labels"] [data-component="cmp_u1"] text'),
    ).find((node) => node.textContent === id);
  const unconnected = pad('1');
  expect.soft(unconnected?.getAttribute('fill')).toBe('var(--pad)');
  expect.soft(unconnected?.getAttribute('fill-opacity')).toBe('0.38');
  expect.soft(unconnected?.getAttribute('stroke')).toBe('var(--pad-edge)');
  expect.soft(unconnected?.getAttribute('stroke-opacity')).toBe('0.6');
  expect.soft(unconnected?.getAttribute('stroke-width')).toBe('1');
  expect.soft(padGroup('1')?.firstElementChild?.getAttribute('stroke')).toBe('var(--halo)');
  expect.soft(padGroup('1')?.firstElementChild?.getAttribute('stroke-width')).toBe('4');

  for (const [id, fill, ink] of [
    ['2', 'var(--pad)', 'var(--pad-ink)'],
    ['3', 'var(--role-gnd)', 'var(--panel)'],
    ['4', '#d9342b', '#ffffff'],
    ['5', '#e8891c', 'var(--pad-ink)'],
    ['6', 'var(--pad)', 'var(--pad-ink)'],
  ] as const) {
    expect.soft(pad(id)?.getAttribute('fill'), id).toBe(fill);
    expect.soft(text(id)?.getAttribute('fill'), id).toBe(ink);
  }
  expect.soft(pad('3')?.getAttribute('stroke')).toBe('var(--pad-edge)');
  expect.soft(pad('3')?.getAttribute('stroke-width')).toBe('1');

  const conflict = padGroup('6')?.querySelector('[stroke="var(--danger)"]');
  expect.soft(conflict?.getAttribute('stroke-width')).toBe('2');
  expect
    .soft(Number(conflict?.getAttribute('width')))
    .toBeCloseTo(Number(pad('6')?.getAttribute('width')) + 4);
  const shortSide = Math.min(
    Number(unconnected?.getAttribute('width')),
    Number(unconnected?.getAttribute('height')),
  );
  expect.soft(Number(unconnected?.getAttribute('rx'))).toBeCloseTo(0.2 * shortSide);
  expect.soft(padGroup('1', 'cmp_bottom')?.getAttribute('opacity')).toBe('0.7');
  expect(svg.querySelector('[data-layer="nets.pinRoles"]')).toBeNull();
});

test('pin_number_inside_pad_and_nc_is_dimmed_cross', () => {
  const geometry = {
    x: 100,
    y: 80,
    halfPx: { x: 10, y: 15 },
    angleDeg: 0,
    shape: 'rect',
  } as const;
  const pin = { id: '2', uid: 'pin_2', nc: false };
  const fixture = (zoom: number, nc = false) => (
    <svg>
      <PinMarker {...geometry} pin={{ ...pin, nc }} zoom={zoom} selected />
      <PinLabels {...geometry} pin={{ ...pin, nc }} zoom={zoom} />
    </svg>
  );
  const { container, rerender } = render(fixture(0.7));
  const number = container.querySelector('text');
  expect.soft(number?.textContent).toBe('2');
  expect.soft(number?.getAttribute('x')).toBe('100');
  expect.soft(number?.getAttribute('y')).toBe('80');
  expect.soft(number?.getAttribute('fill')).toBe('var(--pad-ink)');
  expect.soft(number?.getAttribute('font-weight')).toBe('500');
  expect.soft(number?.getAttribute('stroke')).toBeNull();
  expect.soft(Number(number?.getAttribute('font-size')) * 0.7).toBeCloseTo(8);
  rerender(fixture(0.69));
  expect.soft(container.querySelector('text')).toBeNull();
  rerender(fixture(1));
  expect.soft(container.querySelector('text')?.getAttribute('font-size')).toBe('11');

  rerender(fixture(1, true));
  expect.soft(container.querySelector('text')).toBeNull();
  const pad = container.querySelector('[data-pin="2"]')?.children.item(1);
  expect.soft(pad?.getAttribute('fill')).toBe('var(--pad)');
  expect.soft(pad?.getAttribute('fill-opacity')).toBe('0.2');
  expect.soft(pad?.getAttribute('stroke-opacity')).toBe('0.4');
  const cross = container.querySelector('path[stroke="var(--ink-2)"]');
  const halo = container.querySelector('path[stroke="var(--halo)"]');
  expect.soft(cross?.getAttribute('d')).toBe('M93,73 L107,87 M107,73 L93,87');
  expect.soft(cross?.getAttribute('stroke-width')).toBe('2');
  expect.soft(halo?.getAttribute('stroke-width')).toBe('4');
  expect.soft(halo?.getAttribute('d')).toBe(cross?.getAttribute('d'));
  const selection = container.querySelector('[stroke="var(--sel)"]');
  expect.soft(selection?.getAttribute('stroke-width')).toBe('2');
  expect(selection?.getAttribute('width')).toBe('27');
});
