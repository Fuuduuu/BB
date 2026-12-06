import { useCallback, useState } from 'react';
import type { RefObject } from 'react';
import type { PaletteActionSpec } from '../shell/UiRegistry';
import { useViewStore } from '../shell/view-store';
import { paletteEntries, type RunnablePaletteEntry } from './command-palette';
import type { ToolApi, ToolSpec } from './tools';
import type { useCanvasContextMenu } from './use-canvas-context-menu';

export function useCommandPalette(
  specs: readonly ToolSpec[],
  { close: closeMenu, keyboardContext }: ReturnType<typeof useCanvasContextMenu>,
  api: ToolApi,
  svg: RefObject<SVGSVGElement>,
  sessionId: string,
  actions?: readonly PaletteActionSpec[],
) {
  const [palette, setPalette] = useState<{
    sessionId: string;
    entries: RunnablePaletteEntry[];
  } | null>(null);
  const open = useCallback(() => {
    closeMenu();
    const view = useViewStore.getState().activeView;
    setPalette({
      sessionId,
      entries: paletteEntries(specs, keyboardContext(), api, view, actions),
    });
  }, [actions, api, closeMenu, keyboardContext, sessionId, specs]);

  const close = useCallback(() => {
    setPalette(null);
    const canvas = svg.current;
    const workspace = canvas?.closest('main');
    canvas?.focus({ preventScroll: true });
    // Switching views replaces the focused SVG with the other canvas.
    queueMicrotask(() => {
      if (canvas && !canvas.isConnected && document.activeElement === document.body) {
        workspace
          ?.querySelector<SVGSVGElement>('svg[tabindex="0"]')
          ?.focus({ preventScroll: true });
      }
    });
  }, [svg]);
  return { entries: palette?.sessionId === sessionId ? palette.entries : null, open, close };
}
