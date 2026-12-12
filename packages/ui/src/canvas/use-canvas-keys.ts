import { useLayoutEffect } from 'react';
import type { MutableRefObject } from 'react';
import { isEditing, matchesShellKey, SHELL_KEYS } from '../shell/keymap';
import { useSessionStore } from '../shell/session-store';
import { useViewStore } from '../shell/view-store';
import type { KeySpec } from '../shell/UiRegistry';
import type { CanvasTool, ToolApi, ToolSpec } from './tools';

interface CanvasKeys {
  board: boolean;
  active: CanvasTool;
  api: ToolApi;
  cancel(tool: CanvasTool): void;
  cancelGesture(): void;
  keys?: readonly KeySpec[];
  openCommandPalette(): void;
  openContextMenu(): void;
  space: MutableRefObject<boolean>;
  specs: readonly ToolSpec[];
}

const getSession = useSessionStore.getState;
const controlSelector =
  'button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"]';

function isOutsideCanvasControl(target: EventTarget | null): boolean {
  // The scene SVG and its tool HUD share the same viewport.
  return (
    target instanceof Element &&
    target.closest(controlSelector) !== null &&
    target.closest(':has(> svg > [data-view])') === null
  );
}

export function useCanvasKeys({
  board,
  active,
  api,
  cancel,
  cancelGesture,
  keys,
  openCommandPalette,
  openContextMenu,
  space,
  specs,
}: CanvasKeys) {
  useLayoutEffect(() => {
    if (board) return () => useViewStore.getState().setPhotoPeek(false);
  }, [board]);
  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || isEditing(event)) return;
      if (board && matchesShellKey(event, SHELL_KEYS.photoPeek)) {
        event.preventDefault();
        if (!event.repeat) useViewStore.getState().setPhotoPeek(true);
        return;
      }
      if (board && useViewStore.getState().photoPeek) return;
      if (event.ctrlKey || event.metaKey) {
        if (matchesShellKey(event, SHELL_KEYS.commandPalette)) {
          event.preventDefault();
          if (!event.repeat) openCommandPalette();
          return;
        }
        const binding = keys?.find((spec) => spec.primary && matchesShellKey(event, spec));
        if (binding) {
          event.preventDefault();
          if (!event.repeat || binding.repeat === true) binding.run(api, getSession().selection);
        }
        return;
      }
      if (matchesShellKey(event, SHELL_KEYS.cancel)) {
        if (active.onKey?.(event, api)) {
          event.preventDefault();
          return;
        }
        space.current = false;
        // Switching tools cancels the outgoing tool in the layout cleanup.
        if (getSession().toolId === 'select') cancel(active);
        else getSession().setToolId('select');
        api.select({ items: [] });
        event.preventDefault();
        return;
      }
      if (isOutsideCanvasControl(event.target)) return;
      if (
        matchesShellKey(event, SHELL_KEYS.contextMenu) ||
        matchesShellKey(event, SHELL_KEYS.contextMenuKey)
      ) {
        if (!event.repeat) openContextMenu();
        event.preventDefault();
        return;
      }
      if (matchesShellKey(event, SHELL_KEYS.temporaryPan)) {
        if (event.target instanceof Element && event.target.closest('button, a[href]')) return;
        space.current = true;
        event.preventDefault();
        return;
      }
      if (active.onKey?.(event, api)) {
        event.preventDefault();
        return;
      }
      if (event.altKey) return;
      const key = event.key.toLowerCase();
      const binding = keys?.find((spec) => !spec.primary && matchesShellKey(event, spec));
      if (binding && event.repeat && binding.repeat !== true) {
        event.preventDefault();
        return;
      }
      if (binding?.run(api, getSession().selection)) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey) return;
      const tool = specs.find((spec) => spec.key?.toLowerCase() === key);
      if (tool) {
        getSession().setToolId(tool.id);
        event.preventDefault();
      }
    }
    function onKeyUp(event: KeyboardEvent) {
      if (board && event.key.toUpperCase() === SHELL_KEYS.photoPeek.key)
        useViewStore.getState().setPhotoPeek(false);
      if (event.key === SHELL_KEYS.temporaryPan.key) space.current = false;
    }
    function onBlur() {
      if (board) useViewStore.getState().setPhotoPeek(false);
      space.current = false;
      cancelGesture();
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    active,
    api,
    board,
    cancel,
    cancelGesture,
    keys,
    openCommandPalette,
    openContextMenu,
    space,
    specs,
  ]);
}
