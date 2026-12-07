// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { newBoardDoc } from '@pcbk/domain';
import { snapshot } from '../../../client/src/__tests__/fakes';
import type { LessonTarget } from '../contract';
import { GuideTargetLayer } from './GuideTargetLayer';

afterEach(cleanup);

test('guide_marks_distinguish_search_target_and_confirmation', () => {
  const doc = newBoardDoc('Pööratud pistik');
  doc.scale.pxPerMm = 10;
  const pin = { c: 'cmp_plug', p: '2', uid: 'pin_2' };
  const target: LessonTarget = { kind: 'pin', pin };
  doc.components.push({
    id: pin.c,
    ref: 'X3',
    kind: 'connector',
    pins: [{ id: pin.p, uid: pin.uid, nc: false }],
    value: '',
    marking: '',
    note: '',
    identified: true,
    dnp: false,
    board: {
      center: { x: 100, y: 100 },
      scaleX: 1,
      scaleY: 1,
      rotationDeg: 90,
      side: 'top',
      footprint: 'area',
      params: { w: 12, h: 4 },
      customPads: {
        '2': { local: { x: 2, y: 0 }, shape: 'circle', sizeMm: 1.6, through: true },
      },
    },
  });
  const scene = (mark: 'area' | 'target' | 'confirm', currentTarget = target as LessonTarget) => (
    <svg>
      <GuideTargetLayer
        snapshot={{ ...snapshot(), doc }}
        target={currentTarget}
        zoom={2}
        mark={mark}
      />
    </svg>
  );
  const view = render(scene('area'));
  const overlay = () => view.container.querySelector('[data-layer="guide.target"]');
  const box = overlay()?.querySelector('rect[stroke-dasharray]');
  const numeric = (attribute: string) => Number(box?.getAttribute(attribute));
  expect(overlay()?.textContent).toBe('Otsi siit · X3');
  expect(overlay()?.getAttribute('pointer-events')).toBe('none');
  expect(box).toBeTruthy();
  expect(numeric('x') + numeric('width') / 2).toBeCloseTo(100);
  expect(numeric('y') + numeric('height') / 2).toBeCloseTo(100);
  expect(numeric('height') - numeric('width')).toBeCloseTo(80);
  view.rerender(scene('area', { kind: 'component', id: pin.c }));
  expect(overlay()?.textContent).toBe('Otsi siit · X3');

  for (const mark of ['target', 'confirm'] as const) {
    view.rerender(scene(mark));
    const rings = overlay()?.querySelectorAll('circle');
    expect(rings).toHaveLength(2);
    expect(rings?.[0]?.getAttribute('stroke')).toBe('var(--frame)');
    expect(rings?.[1]?.getAttribute('stroke')).toBe('var(--frame-active)');
    expect(rings?.[1]?.getAttribute('cx')).toBe('100');
    expect(rings?.[1]?.getAttribute('cy')).toBe('120');
    expect(rings?.[1]?.hasAttribute('stroke-dasharray')).toBe(mark === 'confirm');
    expect(overlay()?.textContent).toBe(mark === 'target' ? 'Siht · X3.2' : 'Kas see? · X3.2');
    expect(overlay()?.getAttribute('pointer-events')).toBe('none');
    expect(view.container.innerHTML).not.toContain('--danger');
  }
  for (const mark of ['target', 'area', 'confirm'] as const) {
    view.rerender(scene(mark, { kind: 'pin', pin: { ...pin, uid: 'pin_removed' } }));
    expect(overlay()).toBeNull();
  }
});
