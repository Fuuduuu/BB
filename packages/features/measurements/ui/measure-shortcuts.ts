import type { ShortcutHint } from '@pcbk/ui';
import { measureEt as text } from './i18n/et';

type Scope = keyof typeof text.shortcutScope;

const keyNames: Record<string, string> = { ArrowDown: '↓', ArrowUp: '↑', Escape: 'Esc' };

function binding<Action extends string>(
  action: Action,
  scope: Scope,
  key: string,
  label: string,
  alt = false,
) {
  const shortcut = (alt ? 'Alt+' : '') + (keyNames[key] ?? key);
  return { action, scope, key, label, alt, shortcut };
}

const modes = [
  binding('voltage', 'block', '1', text.modes.voltage, true),
  binding('resistance', 'block', '2', text.modes.resistance, true),
  binding('diode', 'block', '3', text.modes.diode, true),
  binding('continuity', 'block', '4', text.modes.continuity, true),
];
const nextPin = binding('nextPin', 'value', 'ArrowDown', text.nextPin, true);
const previousPin = binding('previousPin', 'value', 'ArrowUp', text.previousPin, true);
const beep = binding('beep', 'beepButton', 'Enter', text.beeps);
const noBeep = binding('noBeep', 'continuity', 'N', text.noBeep, true);
const bindings = [
  ...modes,
  nextPin,
  previousPin,
  binding('switchPower', 'value', 'P', text.switchPower, true),
  binding('save', 'value', 'Enter', text.save),
  binding('clear', 'value', 'Escape', text.clearDraft),
  beep,
  noBeep,
];

export const measureShortcutHints: ShortcutHint[] = bindings.map((entry) => ({
  id: `measurements.block.${entry.action}`,
  label: entry.label,
  shortcut: entry.shortcut,
  helpGroup: 'Mõõtmine',
  view: 'both',
  condition: text.shortcutScope[entry.scope],
}));

export const measureKeyText = {
  modeAria: modes.map((entry) => entry.shortcut).join(' '),
  modeHint: modes.map((entry) => `${entry.shortcut} ${entry.label.toLowerCase()}`).join(' · '),
  pinHint: text.pinKeys(nextPin.shortcut, previousPin.shortcut),
  beepKey: beep.shortcut,
  noBeepKey: noBeep.shortcut,
  beepHint: text.beepKeys(beep.shortcut, noBeep.shortcut),
};

export function measureShortcutAction(
  event: Pick<KeyboardEvent, 'key' | 'altKey'>,
  scopes: Record<Scope, boolean>,
) {
  return bindings.find(
    (entry) =>
      scopes[entry.scope] &&
      entry.alt === event.altKey &&
      entry.key.toLowerCase() === event.key.toLowerCase(),
  )?.action;
}
