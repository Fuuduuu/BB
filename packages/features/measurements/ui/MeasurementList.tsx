import { useEffect, useMemo, useState } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Measurement } from '@pcbk/domain';
import { compareTimestamps } from '@pcbk/domain/rules';
import { Button, TrashIcon, useSessionStore, useViewStore } from '@pcbk/ui';
import { BEEP_TOOL_ID } from './BeepTool';
import { resolveContact } from './contacts';
import { commandError, measureEt, measurementListText } from './i18n/et';
import { pairKey, useMeasureStore } from './measure-store';
import { displayValue } from './measurement-display';
import {
  matchesMeasurementFilters,
  measuredComponents,
  type MeasurementFilters,
} from './measurement-filters';
import { PICK_REF_TOOL_ID } from './PickRefTool';
import { ToleranceSetting } from './ToleranceSetting';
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
  const filters = useMeasureStore((state) => state.filters);
  const setFilters = useMeasureStore((state) => state.setFilters);
  const componentOptions = useMemo(
    () => measuredComponents(snapshot.doc.components, measurements),
    [snapshot.doc.components, measurements],
  );
  useEffect(() => {
    if (filters.component && !componentOptions.some(([id]) => id === filters.component)) {
      setFilters({ component: '' });
    }
  }, [componentOptions, filters.component, setFilters]);
  const sorted = useMemo(
    () => [...measurements].reverse().sort((a, b) => compareTimestamps(b.takenAt, a.takenAt)),
    [measurements],
  );
  const [error, setError] = useState<string>();

  const filtered = filters.mode !== 'all' || filters.verdict !== 'all' || filters.component !== '';
  const visible = filtered
    ? sorted.filter((m) =>
        matchesMeasurementFilters(
          m,
          snapshot.derived.measurementVerdicts?.[m.id]?.verdict,
          filters,
        ),
      )
    : sorted;
  const text = measurementListText.filters;

  function measureAgain({ at, ref, mode, power }: Measurement) {
    const session = useSessionStore.getState();
    if (session.toolId === BEEP_TOOL_ID || session.toolId === PICK_REF_TOOL_ID) {
      session.setToolId('select');
    }
    const store = useMeasureStore.getState();
    const pair = pairKey(at, ref ?? null, mode);
    store.setDraft(pair, { text: store.drafts[pair]?.text ?? '', power });
    session.setSelection({
      items: resolveContact(snapshot, at) ? [{ kind: 'pin', componentId: at.c, id: at.p }] : [],
    });
    store.setMeasureAt(at);
    store.setBlackProbe(ref ?? null);
    store.setMode(mode);
    useViewStore.getState().openSelected();
    store.requestFocus();
  }

  return (
    <>
      <ToleranceSetting />
      <div className="pcbk-measurement-filters">
        <label>
          {measureEt.mode}
          <select
            className="bb-input"
            value={filters.mode}
            onChange={(event) =>
              setFilters({ mode: event.currentTarget.value as MeasurementFilters['mode'] })
            }
          >
            <option value="all">{text.all}</option>
            {Object.entries(measureEt.modes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {text.verdict}
          <select
            className="bb-input"
            value={filters.verdict}
            onChange={(event) =>
              setFilters({ verdict: event.currentTarget.value as MeasurementFilters['verdict'] })
            }
          >
            <option value="all">{text.all}</option>
            <option value="suspects">{text.suspects}</option>
            <option value="ok">{measurementListText.verdicts.ok}</option>
            <option value="none">{text.none}</option>
          </select>
        </label>
        <label>
          {text.component}
          <select
            className="bb-input"
            value={filters.component}
            onChange={(event) => setFilters({ component: event.currentTarget.value })}
          >
            <option value="">{text.all}</option>
            {componentOptions.map(([id, ref]) => (
              <option key={id} value={id}>
                {ref}
              </option>
            ))}
          </select>
        </label>
      </div>
      {filtered && (
        <p className="pcbk-measurement-count">{text.count(visible.length, measurements.length)}</p>
      )}
      {error && (
        <p className="bb-field__error" role="alert">
          {error}
        </p>
      )}
      {visible.length === 0 ? (
        <p className="pcbk-empty-pane">{filtered ? text.empty : measurementListText.empty}</p>
      ) : (
        <ol className="pcbk-measurement-list" role="list">
          {visible.map((measurement) => {
            const { id, at, atLabel, ref, refLabel, mode, power, takenAt } = measurement;
            const removed =
              !resolveContact(snapshot, at) || (ref && !resolveContact(snapshot, ref));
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
                    <span data-verdict={evaluation.verdict}>
                      {measurementListText.verdicts[evaluation.verdict]}
                    </span>
                  )}
                  {evaluation?.hint && <span>{measurementListText.hints[evaluation.hint]}</span>}
                  {removed && <span>{measurementListText.removedContact}</span>}
                  {measurement.staleByRepairId && (
                    <div className="pcbk-measurement-row__stale">
                      <span data-stale>{measurementListText.beforeRepair}</span>
                      <Button variant="ghost" onClick={() => measureAgain(measurement)}>
                        {measurementListText.measureAgain}
                      </Button>
                    </div>
                  )}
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
      )}
    </>
  );
}
