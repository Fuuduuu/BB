import type { Snapshot } from '@pcbk/contracts';
import type { EndRef, Layer, Vec2 } from '@pcbk/domain';
import type { HitMatch } from '@pcbk/ui';
import { create } from 'zustand';
import type { Drawing, DrawingHit, EndpointHit } from './trace-geometry';

export const TRACE_TOOL_ID = 'connections.trace';

export type TraceMode = { kind: Drawing['kind']; layer: Layer };
export type TraceDraft = { start: EndRef; waypoints: Vec2[]; basis: string; existingId?: string };
type TracePreview = {
  points: Vec2[];
  cursor?: Vec2;
  crossing?: Vec2;
  target?: { hit: EndpointHit | DrawingHit; accepted: boolean };
  pxPerMm: number;
  zoom: number;
};

interface TraceState {
  mode: TraceMode;
  draft: TraceDraft | null;
  preview: TracePreview | null;
  error: string | null;
}

const initial: TraceState = {
  mode: { kind: 'trace', layer: 'top' },
  draft: null,
  preview: null,
  error: null,
};

export const useTraceStore = create<TraceState>(() => initial);

export function drawingStartBasis(
  doc: Snapshot['doc'],
  start: EndRef,
  space: 'board' | 'schematic',
): string {
  if ('junction' in start) {
    const junction = doc.junctions.find(({ id }) => id === start.junction);
    return JSON.stringify(junction?.[space] ?? null);
  }
  const component = doc.components.find(({ id }) => id === start.pin.c);
  return JSON.stringify([component?.pins, component?.[space]]);
}

export function hitsDrawingStart(matches: readonly HitMatch[], start: EndRef): boolean {
  return matches.some(({ item, exact }) => {
    if (!exact) return false;
    if ('junction' in start) return item.kind === 'junction' && item.id === start.junction;
    return item.kind === 'pin' && item.componentId === start.pin.c && item.id === start.pin.p;
  });
}

export function resetTraceTool() {
  useTraceStore.setState(initial);
}
