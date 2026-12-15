import type { EndRef, Vec2 } from '@pcbk/domain';
import { create } from 'zustand';

export const WIRE_TOOL_ID = 'connections.wire';

export type WireDraft = {
  start: EndRef;
  waypoints: Vec2[];
  basis: string;
};

type WirePreview = {
  points: Vec2[];
  target?: Vec2;
  zoom: number;
};

type WireState = {
  draft: WireDraft | null;
  preview: WirePreview | null;
  failed: boolean;
};

const initial: WireState = { draft: null, preview: null, failed: false };

export const useWireStore = create<WireState>(() => initial);

export function resetWireTool() {
  useWireStore.setState(initial);
}
