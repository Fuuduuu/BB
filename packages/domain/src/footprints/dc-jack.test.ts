import { expect, test } from 'vitest';
import { footprintGeometry, footprintPinIds } from './index';

const defaultParams = { w: 9, h: 14.4, pitch: 6 };

test('dc_jack_without_params_keeps_current_geometry', () => {
  for (const params of [{}, defaultParams]) {
    const geometry = footprintGeometry('dc_jack', params);
    expect(geometry?.body).toMatchObject({ w: 9, h: 14.4 });
    expect(geometry?.pads).toMatchObject([
      { id: '1', w: 3.2, h: 1.6, shape: 'oval', through: true, name: '+' },
      { id: '2', w: 3.2, h: 1.6, shape: 'oval', through: true, name: '−' },
      { id: '3', w: 1.6, h: 3.2, shape: 'oval', through: true, name: 'SW' },
    ]);
    const [first, second, side] = geometry!.pads;
    expect(first?.x).toBe(0);
    expect(first?.y).toBeCloseTo(-5.2, 6);
    expect(second?.x).toBe(0);
    expect(second?.y).toBeCloseTo(0.8, 6);
    expect(side?.x).toBeCloseTo(4.5, 6);
    expect(side?.y).toBeCloseTo(-2.2, 6);
    expect(footprintPinIds('dc_jack', params)).toEqual(['1', '2', '3']);
  }
});

test('dc_jack_params_resize_body_and_pin_spacing', () => {
  const params = { w: 7, h: 11, pitch: 5 };
  const geometry = footprintGeometry('dc_jack', params);
  expect(geometry?.body).toMatchObject({ w: 7, h: 11 });
  const [first, second, side] = geometry!.pads;
  expect(first?.x).toBe(0);
  expect(first?.y).toBe(-4.181);
  expect(second?.x).toBe(0);
  expect(second?.y).toBe(0.819);
  expect(second!.y - first!.y).toBeCloseTo(5, 6);
  expect(side?.x).toBeCloseTo(3.5, 6);
  expect(side?.y).toBe(-1.681);
  expect(footprintPinIds('dc_jack', params)).toEqual(['1', '2', '3']);
});
