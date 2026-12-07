import type { Snapshot } from '@pcbk/contracts';
import { createHitIndex, useSessionStore, useViewStore } from '@pcbk/ui';
import type { CanvasPointer, HitItem, ToolApi } from '@pcbk/ui';
import { afterEach, expect, test } from 'vitest';
import { measurementDoc, pinRef } from '../__tests__/workspace';
import { PICK_REF_TOOL_ID, pickRefToolSpec } from './PickRefTool';
import { useMeasureStore } from './measure-store';

afterEach(() => useMeasureStore.getState().reset());

test('black_probe_picks_pin_beneath_higher_priority_hit', () => {
  const snapshot: Snapshot = {
    sessionId: 'probe-hit-test',
    rev: 0,
    doc: measurementDoc(),
    derived: { unplacedBoard: [], unplacedSchematic: [], pinReadings: {}, measurementVerdicts: {} },
    history: { canUndo: false, canRedo: false },
  };

  const at = { x: 30, y: 30 };
  const elsewhere = { x: 100, y: 100 };
  const shape = { type: 'point', at, r: 1 } as const;
  const pin = pinRef('2');
  const pad: HitItem = { kind: 'pin', id: pin.p, componentId: pin.c, shape };
  const viewStore = useViewStore.getState();
  viewStore.setBoardView({ zoom: 2, pan: { x: 0, y: 0 } });
  viewStore.setSchematicView({ zoom: 4, pan: { x: 0, y: 0 } });

  for (const [view, kind, zoom] of [
    ['board', 'component-scale-handle', 2],
    ['schematic', 'component-label', 4],
  ] as const) {
    viewStore.setActiveView(view);
    const overlay: HitItem = { kind, id: 'hit_above_pin', shape, priority: 10 };
    const hitIndex = createHitIndex([overlay, pad]);
    const api: ToolApi = {
      execute: () => {
        throw new Error('Probe picking should not change the document');
      },
      select: () => {},
      setPreview: () => {},
      hitIndex,
      snapshot: () => snapshot,
      sceneTransform: () => 'none',
    };
    const tool = pickRefToolSpec().create();
    const pointer = (world: typeof at): CanvasPointer => ({
      world,
      screen: { x: world.x * zoom, y: world.y * zoom },
      hit: hitIndex.query(world, zoom),
      shift: false,
      alt: false,
      ctrl: false,
    });
    const prior = pinRef('1');
    useMeasureStore.getState().setBlackProbe(prior);
    useSessionStore.getState().setToolId(PICK_REF_TOOL_ID);

    const pinClick = pointer(at);
    expect(pinClick.hit).toBe(overlay);
    tool.onPointerDown(pinClick, api);
    expect(useMeasureStore.getState().blackProbe).toEqual(prior);
    tool.onPointerUp(pinClick, api);
    expect.soft(useMeasureStore.getState().blackProbe, view).toEqual(pin);
    expect.soft(useSessionStore.getState().toolId, view).toBe('select');

    const blankClick = pointer(elsewhere);
    expect(blankClick.hit).toBeUndefined();
    useMeasureStore.getState().setBlackProbe(pin);
    tool.onPointerDown(blankClick, api);
    tool.onPointerUp(blankClick, api);
    expect(useMeasureStore.getState().blackProbe).toEqual(pin);
  }
});
