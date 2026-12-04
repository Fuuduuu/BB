import { useState } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { Button, Field, type Selection } from '@pcbk/ui';
import { repairEt as text } from './i18n/et';
import './repair-log.css';

type Area = Snapshot['doc']['areas'][number];

export function AreaSection({ selection }: { selection: Selection }) {
  const [selected] = selection.items;
  const area = useSnapshot(({ doc }) => doc.areas.find(({ id }) => id === selected?.id));
  if (selection.items.length !== 1 || selected?.kind !== 'area' || !area) return null;
  return <AreaEditor key={area.id} area={area} />;
}

function AreaEditor({ area }: { area: Area }) {
  const engine = useEngine();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  function report(result: ReturnType<typeof engine.execute>) {
    setError(result.ok ? '' : result.error.code === 'read_only' ? text.readOnly : text.saveError);
  }
  function saveNote() {
    if (draft === null) return;
    if (draft !== area.text) {
      const result = engine.execute('areas.update', { id: area.id, text: draft });
      report(result);
      if (!result.ok) return;
    }
    setDraft(null);
  }

  return (
    <div className="pcbk-area-editor">
      <Field
        label={text.note}
        value={draft ?? area.text}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={saveNote}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            saveNote();
          }
        }}
      />
      <label className="bb-field">
        <span className="bb-field__label">{text.shape}</span>
        <select
          className="bb-input"
          value={area.shape}
          onChange={(event) =>
            report(
              engine.execute('areas.update', {
                id: area.id,
                shape: event.currentTarget.value as Area['shape'],
              }),
            )
          }
        >
          <option value="rect">{text.shapes.rect}</option>
          <option value="ellipse">{text.shapes.ellipse}</option>
        </select>
      </label>
      <Button
        variant="ghost"
        onClick={() => report(engine.execute('areas.remove', { id: area.id }))}
      >
        {text.removeArea}
      </Button>
      {error && (
        <p className="bb-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
