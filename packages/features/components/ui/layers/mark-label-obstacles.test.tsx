// @vitest-environment jsdom
import type { PropsWithChildren } from 'react';
import { renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import type { Snapshot } from '@pcbk/contracts';
import { newBoardDoc } from '@pcbk/domain';
import { LabelObstaclesContext, monoLabelHalf, useLabelObstacles } from '@pcbk/ui';
import { componentLabelObstacles } from './hits';

test('board_marker_obstacles_include_visible_pin_numbers', () => {
  const doc = newBoardDoc('Nähtavad jalanumbrid');
  doc.scale = { calibrated: true, pxPerMm: 10 };
  doc.components.push({
    id: 'led',
    ref: 'D1',
    kind: 'led',
    marking: '',
    value: '',
    identified: true,
    dnp: false,
    note: '',
    pins: [
      { id: '101', uid: 'visible-pin', nc: false, name: 'Katood' },
      { id: '102', uid: 'nc-pin', nc: true },
      { id: '103', uid: 'small-pin', nc: false },
    ],
    board: {
      footprint: 'custom',
      params: {},
      center: { x: 100, y: 120 },
      rotationDeg: 90,
      side: 'top',
      scaleX: 1,
      scaleY: 1,
      customPads: {
        '101': { local: { x: 1, y: 0 }, sizeMm: 2, shape: 'circle', through: false },
        '102': { local: { x: 4, y: 0 }, sizeMm: 2, shape: 'circle', through: false },
        '103': { local: { x: 0, y: 4 }, sizeMm: 1, shape: 'circle', through: false },
      },
    },
  });
  const snapshot: Snapshot = {
    sessionId: 'marker-obstacles',
    rev: 0,
    doc,
    derived: {
      unplacedBoard: [],
      unplacedSchematic: [],
      pinReadings: {},
      measurementVerdicts: {},
    },
    history: { canUndo: false, canRedo: false },
  };
  const zoom = 0.8;
  const obstacles = componentLabelObstacles(snapshot, zoom, 'rot90');
  const { result } = renderHook(
    () => ({
      standard: useLabelObstacles(),
      marks: useLabelObstacles({ includePinNumbers: true }),
    }),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <LabelObstaclesContext.Provider value={obstacles}>
          {children}
        </LabelObstaclesContext.Provider>
      ),
    },
  );

  expect(result.current.standard).toEqual([expect.objectContaining({ componentId: 'led' })]);
  expect(result.current.marks).toEqual([
    ...result.current.standard,
    expect.objectContaining({
      componentId: 'led',
      role: 'pin-number',
      center: { x: 100, y: 130 },
      half: monoLabelHalf('101', 11, zoom, 0),
    }),
  ]);
});
