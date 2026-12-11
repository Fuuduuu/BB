import { useId, useLayoutEffect, useRef } from 'react';
import { create } from 'zustand';
import { useEngine } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { Button } from '@pcbk/ui';
import { recognitionEt } from './i18n/et';

const useRecognitionStore = create<{ sessionId: string | null }>(() => ({ sessionId: null }));

export function openComponentRecognition(snapshot: Snapshot): boolean {
  useRecognitionStore.setState({ sessionId: snapshot.sessionId });
  return true;
}

export function closeComponentRecognition() {
  useRecognitionStore.setState({ sessionId: null });
}

function RecognitionDialog() {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closeComponentRecognition();
    }

    window.addEventListener('keydown', dismissOnEscape, true);
    return () => {
      window.removeEventListener('keydown', dismissOnEscape, true);
      element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        closeComponentRecognition();
      }}
      style={{
        width: 'min(34rem, calc(100vw - 2rem))',
        maxHeight: 'calc(100dvh - 2rem)',
        boxSizing: 'border-box',
        padding: '1.25rem',
        border: '1px solid var(--frame, GrayText)',
        borderRadius: '0.75rem',
        background: 'var(--surface, Canvas)',
        color: 'var(--text, CanvasText)',
        boxShadow: '0 12px 40px rgb(0 0 0 / 35%)',
      }}
    >
      <h2 id={titleId} style={{ margin: 0, fontSize: '1.125rem' }}>
        {recognitionEt.title}
      </h2>
      <ol style={{ display: 'grid', gap: '0.75rem', paddingInlineStart: '1.5rem' }}>
        {recognitionEt.sections.map(({ title, description }) => (
          <li key={title}>
            <strong>{title}</strong> {description}
          </li>
        ))}
      </ol>
      <footer style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="button" onClick={closeComponentRecognition}>
          {recognitionEt.close}
        </Button>
      </footer>
    </dialog>
  );
}

function SessionRecognitionDialog({ sessionId }: { sessionId: Snapshot['sessionId'] }) {
  const snapshot = useEngine().snapshot();
  return snapshot.sessionId === sessionId ? <RecognitionDialog /> : null;
}

export function RecognitionBubble() {
  const sessionId = useRecognitionStore((state) => state.sessionId);
  return sessionId === null ? null : <SessionRecognitionDialog sessionId={sessionId} />;
}
