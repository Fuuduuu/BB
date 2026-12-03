import { useState } from 'react';
import type { FormEvent } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import { parseReading } from '@pcbk/domain/measure/reading';
import { Button, Field } from '@pcbk/ui';
import { commandError, measureEt, toleranceText as text } from './i18n/et';

const decimal = new Intl.NumberFormat('et', { useGrouping: false, maximumSignificantDigits: 21 });

function percentage(input: string): number | undefined {
  const match = /^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*%?$/.exec(input.trim());
  if (!match) return undefined;
  const value = Number(match[1]!.replace(',', '.'));
  return value >= 0 && value <= 100 ? value : undefined;
}

export function ToleranceSetting() {
  const engine = useEngine();
  const settings = useSnapshot((snapshot) => snapshot.doc.measureSettings);
  const [draft, setDraft] = useState<{ pct: string; minV: string }>();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string>();

  if (!draft) {
    const pct = decimal.format(settings.voltageTolerancePct);
    const minV = decimal.format(settings.voltageToleranceMinV);
    return (
      <div className="pcbk-tolerance-row">
        <span>{text.summary(pct, minV)}</span>
        <Button
          variant="ghost"
          onClick={() => {
            setSubmitted(false);
            setError(undefined);
            setDraft({ pct, minV });
          }}
        >
          {text.edit}
        </Button>
      </div>
    );
  }

  const pct = percentage(draft.pct);
  const minV = parseReading(draft.minV, 'voltage')?.value;
  const validMin = minV !== undefined && minV >= 0 && minV <= 10;

  function save(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (pct === undefined || !validMin) return;
    const result = engine.execute('measurements.setTolerance', {
      voltageTolerancePct: pct,
      voltageToleranceMinV: minV,
    });
    if (result.ok) setDraft(undefined);
    else setError(commandError(result.error));
  }

  return (
    <form
      className="pcbk-tolerance-editor"
      onSubmit={save}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          setDraft(undefined);
        }
      }}
    >
      <Field
        autoFocus
        label={text.percent}
        inputMode="decimal"
        value={draft.pct}
        onChange={(event) => setDraft({ ...draft, pct: event.currentTarget.value })}
        error={submitted && pct === undefined ? text.invalidPercent : undefined}
      />
      <Field
        label={text.minimum}
        value={draft.minV}
        onChange={(event) => setDraft({ ...draft, minV: event.currentTarget.value })}
        error={submitted && !validMin ? text.invalidMinimum : undefined}
      />
      {error && <p role="alert">{error}</p>}
      <div className="pcbk-measure-actions">
        <Button type="submit" variant="primary">
          {measureEt.save}
        </Button>
        <Button type="button" onClick={() => setDraft(undefined)}>
          {text.cancel}
        </Button>
      </div>
    </form>
  );
}
