import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { et } from '../shell/i18n/et';
import { searchPaletteEntries, type RunnablePaletteEntry } from './command-palette';
import './command-palette.css';

interface CommandPaletteProps {
  entries: readonly RunnablePaletteEntry[];
  onClose(): void;
}

export function CommandPalette({ entries, onClose }: CommandPaletteProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const results = searchPaletteEntries(entries, query);
  const active = Math.min(index, results.length - 1);
  const text = et.commandPalette;

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    input.current?.focus();
    return () => {
      if (element.open) element.close();
    };
  }, []);

  useLayoutEffect(() => {
    list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, query]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  function activate(entry: RunnablePaletteEntry) {
    close();
    entry.run();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    event.stopPropagation();
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'Tab':
        event.preventDefault();
        input.current?.focus();
        break;
      case 'Escape':
        event.preventDefault();
        close();
        break;
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (results.length) {
          const direction = event.key === 'ArrowDown' ? 1 : -1;
          setIndex((active + direction + results.length) % results.length);
        }
        break;
      case 'Enter':
        event.preventDefault();
        if (!event.repeat && results[active]) activate(results[active]);
        break;
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="bb-dialog bb-command-palette"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerMove={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <header className="bb-dialog__header">
        <h2 id={`${id}-title`}>{text.title}</h2>
      </header>
      <div className="bb-command-palette__body">
        <input
          ref={input}
          className="bb-input"
          role="combobox"
          aria-label={text.search}
          aria-controls={`${id}-list`}
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          placeholder={text.search}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setIndex(0);
          }}
        />
        <div ref={list} id={`${id}-list`} role="listbox" aria-label={text.title}>
          {results.map((entry, position) => (
            <button
              type="button"
              key={entry.id}
              id={`${id}-${position}`}
              role="option"
              aria-selected={position === active}
              tabIndex={-1}
              onClick={() => activate(entry)}
            >
              <span className="bb-command-palette__label">{entry.label}</span>
              <span className="bb-command-palette__group">{entry.group}</span>
              {entry.shortcut && <kbd>{entry.shortcut}</kbd>}
            </button>
          ))}
        </div>
        {!results.length && <p role="status">{text.empty}</p>}
      </div>
    </dialog>,
    document.body,
  );
}
