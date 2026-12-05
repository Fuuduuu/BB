import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../kit/Button';
import { CloseIcon } from '../kit/CloseIcon';
import { et } from '../shell/i18n/et';
import { isEditing, matchesShellKey, SHELL_KEYS } from '../shell/keymap';
import type { ShortcutHint, UiRegistry } from '../shell/UiRegistry';
import { shortcutHelpEntries } from './command-palette';

interface ShortcutHelpProps {
  registry: UiRegistry;
  activeView: 'board' | 'schematic';
}

const keyNames: Record<string, string> = {
  ' ': et.shortcutHelp.space,
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Escape: 'Esc',
};

function HelpRow({ hint }: { hint: ShortcutHint }) {
  const viewGroup =
    hint.helpGroup === et.shell.viewBoard || hint.helpGroup === et.shell.viewSchematic;
  let scope = hint.condition;
  if (hint.view === 'both' && viewGroup)
    scope = [et.shortcutHelp.bothViews, scope].filter(Boolean).join(' · ');
  else if (!viewGroup && hint.view !== 'both') {
    const view = hint.view === 'board' ? et.shell.viewBoard : et.shell.viewSchematic;
    scope = [view, scope].filter(Boolean).join(' · ');
  }
  return (
    <li
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 8,
        padding: '4px 0',
      }}
    >
      <span>
        <span>{hint.label}</span>
        {scope && <small style={{ display: 'block', color: 'var(--ink-2)' }}>{scope}</small>}
      </span>
      <kbd
        style={{
          whiteSpace: 'nowrap',
          fontFamily: 'var(--f-mono)',
          background: 'var(--well)',
          border: '1px solid var(--line-2)',
          borderRadius: 4,
          padding: '1px 5px',
        }}
      >
        {keyNames[hint.shortcut] ?? hint.shortcut}
      </kbd>
    </li>
  );
}

export function ShortcutHelp({ registry, activeView }: ShortcutHelpProps) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<HTMLElement | SVGElement | null>(null);
  const id = useId();
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        !matchesShellKey(event, SHELL_KEYS.shortcutHelp) ||
        isEditing(event) ||
        document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')
      )
        return;
      const focused = document.activeElement;
      origin.current =
        focused instanceof HTMLElement || focused instanceof SVGElement ? focused : null;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useLayoutEffect(() => {
    if (!open || !dialog.current) return;
    const modal = dialog.current;
    const opener = origin.current;
    modal.showModal();
    return () => {
      modal.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  const hints = shortcutHelpEntries(registry, activeView);
  return (
    <dialog
      ref={dialog}
      className="bb-dialog"
      aria-modal="true"
      aria-labelledby={id}
      style={{ width: 'min(1160px, calc(100vw - 32px))' }}
      onCancel={(event) => {
        event.preventDefault();
        setOpen(false);
      }}
    >
      <header className="bb-dialog__header">
        <h2 id={id}>{et.shortcutHelp.title}</h2>
        <Button variant="ghost" aria-label={et.common.close} onClick={() => setOpen(false)}>
          <CloseIcon />
        </Button>
      </header>
      <div
        className="bb-dialog__body"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
          gap: '12px 24px',
          overflowY: 'auto',
          maxHeight: 'calc(100dvh - 132px)',
        }}
      >
        {et.shortcutHelp.groups.map((group) => (
          <section key={group} aria-labelledby={id + group}>
            <h3
              id={id + group}
              style={{
                margin: '0 0 8px',
                paddingBottom: 6,
                borderBottom: '1px solid var(--line-2)',
              }}
            >
              {group}
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {hints
                .filter((hint) => hint.helpGroup === group)
                .map((hint) => (
                  <HelpRow
                    key={JSON.stringify([hint.id, hint.shortcut, hint.condition])}
                    hint={hint}
                  />
                ))}
            </ul>
          </section>
        ))}
      </div>
    </dialog>
  );
}
