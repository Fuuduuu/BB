import { useMemo, useState } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import { Button, TrashIcon } from '@pcbk/ui';
import { resolveContact } from './contacts';
import { commandError, measureEt, measurementListText } from './i18n/et';
import { displayValue } from './measurement-display';
import './measurement-list.css';

const localTime = new Intl.DateTimeFormat('et', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function MeasurementList() {
  const engine = useEngine();
  const snapshot = useSnapshot((current) => current);
  const { measurements } = snapshot.doc;
  const sorted = useMemo(
    () => [...measurements].reverse().sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt)),
    [measurements],
  );
  const [error, setError] = useState<string>();

  if (sorted.length === 0) return <p className="pcbk-empty-pane">{measurementListText.empty}</p>;

  return (
    <>
      {error && (
        <p className="bb-field__error" role="alert">
          {error}
        </p>
      )}
      <ol className="pcbk-measurement-list" role="list">
        {sorted.map((measurement) => {
          const { id, at, atLabel, ref, refLabel, mode, power, takenAt } = measurement;
          const removed = !resolveContact(snapshot, at) || (ref && !resolveContact(snapshot, ref));
          const value = displayValue(measurement);
          const evaluation = snapshot.derived.measurementVerdicts?.[id];
          const pair = `${atLabel}${refLabel ? ` → ${refLabel}` : ''}`;
          return (
            <li className="pcbk-measurement-row" key={id}>
              <div className="pcbk-measurement-row__details">
                <strong className="pcbk-measurement-row__value bb-mono">{value}</strong>
                <div className="pcbk-measurement-row__contacts bb-mono">
                  <span>{atLabel}</span>
                  {refLabel && <span>→ {refLabel}</span>}
                </div>
                <div className="pcbk-measurement-row__metadata">
                  <span>{measureEt.powerLabels[power]}</span>
                  <time className="bb-mono" dateTime={takenAt}>
                    {localTime.format(new Date(takenAt))}
                  </time>
                </div>
                {mode !== 'voltage' && <span>{measurementListText.modes[mode]}</span>}
                {evaluation && evaluation.verdict !== 'none' && (
                  <span>{measurementListText.verdicts[evaluation.verdict]}</span>
                )}
                {evaluation?.hint && <span>{measurementListText.hints[evaluation.hint]}</span>}
                {removed && <span>{measurementListText.removedContact}</span>}
              </div>
              <Button
                variant="ghost"
                className="pcbk-measurement-row__delete"
                aria-label={measurementListText.removeLabel(value, pair)}
                title={measurementListText.remove}
                onClick={() => {
                  const result = engine.execute('measurements.remove', { id });
                  setError(result.ok ? undefined : commandError(result.error));
                }}
              >
                <TrashIcon />
              </Button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
