// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { newBoardDoc } from '@pcbk/domain';
import type { BoardPlacement, Component } from '@pcbk/domain';
import { footprintPinIds } from '@pcbk/domain/footprints';
import { boardPads, bodyOutline } from '@pcbk/domain/geometry';
import { monoLabelHalf } from '@pcbk/ui';
import { setup } from '../../../__tests__/helpers';
import { ComponentsLayer } from './ComponentsLayer';

afterEach(cleanup);

test('qfp_reference_and_value_are_rendered_inside_body', () => {
  const component: Component & { board: BoardPlacement } = {
    id: 'cmp_u1',
    ref: 'U1',
    kind: 'ic',
    marking: '',
    value: 'MCU',
    identified: true,
    dnp: false,
    note: '',
    pins: footprintPinIds('qfp', {})!.map((id) => ({ id, uid: `pin_${id}`, nc: false })),
    board: {
      footprint: 'qfp',
      params: {},
      center: { x: 484, y: 250 },
      side: 'top',
      rotationDeg: 0,
      scaleX: 1,
      scaleY: 1,
      customPads: {},
    },
  };
  const doc = newBoardDoc('Plaat');
  doc.scale.pxPerMm = 10;
  doc.components.push(component);
  const snapshot = setup(doc).engine.snapshot();
  render(
    <svg>
      <ComponentsLayer kind="labels" snapshot={snapshot} zoom={1} preview={null} />
    </svg>,
  );
  const refY = Number(screen.getByText('U1').getAttribute('y'));
  const valueY = Number(screen.getByText('MCU').getAttribute('y'));
  const fontSize = 1.6 * doc.scale.pxPerMm;
  const refHalf = monoLabelHalf('U1', fontSize, 1, 0);
  const valueHalf = monoLabelHalf('MCU', 0.85 * fontSize, 1, 0);
  const valueAdvance = 1.2 * fontSize;
  const { x, y } = component.board.center;
  // Center the combined box using the 85% value font and no halo, with the existing line advance.
  expect(refY).toBeCloseTo(y - (valueAdvance + valueHalf.y - refHalf.y) / 2);
  expect(valueY).toBeCloseTo(refY + valueAdvance);
  const halfWidth = Math.max(refHalf.x, valueHalf.x);
  const label = {
    left: x - halfWidth,
    right: x + halfWidth,
    top: refY - refHalf.y,
    bottom: valueY + valueHalf.y,
  };
  const outline = bodyOutline(component.board, doc.scale.pxPerMm);
  expect(label.left).toBeGreaterThanOrEqual(Math.min(...outline.map(({ x }) => x)) + 2);
  expect(label.right).toBeLessThanOrEqual(Math.max(...outline.map(({ x }) => x)) - 2);
  expect(label.top).toBeGreaterThanOrEqual(Math.min(...outline.map(({ y }) => y)) + 2);
  expect(label.bottom).toBeLessThanOrEqual(Math.max(...outline.map(({ y }) => y)) - 2);
  for (const { at, halfPx } of boardPads(
    component.board,
    component.pins.map(({ id }) => id),
    doc.scale.pxPerMm,
  )) {
    const halfX = Math.max(halfPx.x, 2.5);
    const halfY = Math.max(halfPx.y, 2.5);
    expect(
      label.right < at.x - halfX ||
        label.left > at.x + halfX ||
        label.bottom < at.y - halfY ||
        label.top > at.y + halfY,
    ).toBe(true);
  }
});
