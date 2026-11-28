import { create } from 'zustand';
import type { SelectionItem } from '../shell/session-store';

type CanvasSpace = 'board' | 'schematic';
interface CanvasHover {
  space: CanvasSpace | null;
  item: SelectionItem | null;
}

const empty: CanvasHover = { space: null, item: null };

export const useCanvasHover = create<CanvasHover>(() => empty);

export function clearCanvasHover(space: CanvasSpace) {
  if (useCanvasHover.getState().space === space) useCanvasHover.setState(empty);
}

export function trackCanvasHover(space: CanvasSpace, hit?: SelectionItem) {
  if (!hit) {
    clearCanvasHover(space);
    return;
  }
  const current = useCanvasHover.getState();
  const { kind, id, componentId } = hit;
  if (
    current.space === space &&
    current.item?.kind === kind &&
    current.item.id === id &&
    current.item.componentId === componentId
  )
    return;
  useCanvasHover.setState({
    space,
    item: componentId === undefined ? { kind, id } : { kind, id, componentId },
  });
}
