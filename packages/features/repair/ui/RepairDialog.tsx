import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { EndRef, RepairAction } from '@pcbk/domain';
import { Button, Field } from '@pcbk/ui';
import { repairEt as text } from './i18n/et';
import './repair-dialog.css';

export type RepairSubject = { component: string } | { nets: [EndRef] } | 'board';
export type AffectedMeasurementIds = (
  doc: Snapshot['doc'],
  affects: RepairAction['affects'],
) => string[];
type Impact = '' | 'subject' | 'wholeBoard' | 'nothing';

function repairScope(subject: RepairSubject, impact: Impact): RepairAction['affects'] | undefined {
  if (impact === 'wholeBoard') return { wholeBoard: true };
  if (impact === 'nothing') return { nothing: true };
  if (impact === 'subject' && subject !== 'board') return subject;
}

export function RepairDialog({
  ids,
  subject,
  affectedMeasurementIds,
  onClose,
}: {
  ids: IdGen;
  subject: RepairSubject;
  affectedMeasurementIds: AffectedMeasurementIds;
  onClose(): void;
}) {
  const doc = useSnapshot((snapshot) => snapshot.doc);
  const engine = useEngine();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [action, setAction] = useState<RepairAction['action']>(
    subject === 'board' ? 'other' : 'component' in subject ? 'replaced' : 'trace_fixed',
  );
  const [note, setNote] = useState('');
  const [impact, setImpact] = useState<Impact>(subject === 'board' ? '' : 'subject');
  const [error, setError] = useState('');
  const affects = useMemo(() => repairScope(subject, impact), [subject, impact]);
  const count = useMemo(() => {
    if (!affects) return 0;
    const impacted = new Set(affectedMeasurementIds(doc, affects));
    return doc.measurements.filter((m) => !m.staleByRepairId && impacted.has(m.id)).length;
  }, [affectedMeasurementIds, doc, affects]);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      className="bb-dialog"
      ref={dialog}
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="bb-dialog__header">
        <h2 id={titleId}>{text.title}</h2>
      </header>
      <form
        className="bb-dialog__body pcbk-repair-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!affects) return;
          const result = engine.execute('repair.add', {
            id: ids.newId('rep'),
            at: new Date().toISOString(),
            action,
            text: note.trim(),
            affects,
          });
          if (result.ok) onClose();
          else setError(result.error.code === 'read_only' ? text.readOnly : text.saveError);
        }}
      >
        <label className="bb-field">
          <span className="bb-field__label">{text.action}</span>
          <select
            className="bb-input"
            value={action}
            onChange={(event) => setAction(event.target.value as RepairAction['action'])}
          >
            {Object.entries(text.actions).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Field label={text.note} value={note} onChange={(event) => setNote(event.target.value)} />
        <label className="bb-field">
          <span className="bb-field__label">{text.impact}</span>
          <select
            className="bb-input"
            value={impact}
            onChange={(event) => setImpact(event.target.value as Impact)}
          >
            {subject === 'board' ? (
              <option value="" disabled>
                {text.chooseImpact}
              </option>
            ) : (
              <option value="subject">
                {'component' in subject ? text.component : text.traceNet}
              </option>
            )}
            <option value="wholeBoard">{text.wholeBoard}</option>
            <option value="nothing">{text.nothing}</option>
          </select>
        </label>
        <output aria-live="polite">{text.count(count)}</output>
        {error && (
          <p className="bb-field__error" role="alert">
            {error}
          </p>
        )}
        <div className="pcbk-repair-form__actions">
          <Button onClick={onClose}>{text.cancel}</Button>
          <Button type="submit" variant="primary" disabled={!affects}>
            {text.save}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
