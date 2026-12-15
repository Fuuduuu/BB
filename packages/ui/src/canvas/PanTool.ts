import type { Vec2 } from '@pcbk/domain';
import { SHELL_KEYS } from '../shell/keymap';
import { et } from '../shell/i18n/et';
import type { CanvasTool, ToolSpec } from './tools';

const PAN_ID = 'pan';
const KEYBOARD_PAN_STEP = 40;
const keyboardPan = new Map<string, Vec2>([
  ['ArrowLeft', { x: -KEYBOARD_PAN_STEP, y: 0 }],
  ['ArrowRight', { x: KEYBOARD_PAN_STEP, y: 0 }],
  ['ArrowUp', { x: 0, y: -KEYBOARD_PAN_STEP }],
  ['ArrowDown', { x: 0, y: KEYBOARD_PAN_STEP }],
]);

function createPanTool(
  panByScreen: (delta: Vec2) => void,
  getCanvas?: () => SVGSVGElement | null,
): CanvasTool {
  let previous: Vec2 | undefined;

  function moveTo(screen: Vec2): void {
    if (!previous) return;
    const x = screen.x - previous.x;
    const y = screen.y - previous.y;
    previous = screen;
    if (x !== 0 || y !== 0) panByScreen({ x, y });
  }

  return {
    id: PAN_ID,
    cursor: 'grab',
    onPointerDown(event) {
      previous = event.screen;
    },
    onPointerMove(event) {
      moveTo(event.screen);
    },
    onPointerUp(event) {
      moveTo(event.screen);
      previous = undefined;
    },
    onKey(event) {
      const delta = keyboardPan.get(event.key);
      if (!delta || event.altKey || event.shiftKey) return false;
      const canvas = getCanvas?.();
      if (!canvas || event.target !== canvas || canvas.ownerDocument.activeElement !== canvas)
        return false;
      panByScreen(delta);
      return true;
    },
    onCancel() {
      previous = undefined;
    },
  };
}

export function createPanToolSpec(
  panByScreen: (delta: Vec2) => void,
  getCanvas?: () => SVGSVGElement | null,
): ToolSpec {
  return {
    id: PAN_ID,
    label: et.shell.panTool,
    icon: PAN_ID,
    key: SHELL_KEYS.pan.key,
    group: 'select',
    create: () => createPanTool(panByScreen, getCanvas),
  };
}
