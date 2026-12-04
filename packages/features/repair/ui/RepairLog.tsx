import { useState } from 'react';
import type { ReactNode } from 'react';
import { useEngine, useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import { Button, useSessionStore, type SelectionItem } from '@pcbk/ui';
import { repairEt as text } from './i18n/et';
import './repair-log.css';

type Doc = Snapshot['doc'];
type Affects = Doc['repairs'][number]['affects'];

const clock = new Intl.DateTimeFormat('et', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function utcSortKey(at: string): string {
  // Repair timestamps are UTC. Preserve all fractional digits and sort equivalent instants stably.
  const [whole = '', fraction = ''] = at.slice(0, -1).split('.');
  return whole.padEnd(19, ':00') + '.' + fraction.replace(/0+$/, '');
}

function impact(doc: Doc, affects: Affects): { label: string; target?: SelectionItem } {
  if ('wholeBoard' in affects) return { label: text.wholeBoard };
  if ('nothing' in affects) return { label: text.noImpact };
  if ('component' in affects) {
    const component = doc.components.find(({ id }) => id === affects.component);
    return {
      label: text.componentImpact(component?.ref ?? affects.component),
      target: component && { kind: 'component', id: component.id },
    };
  }
  const end = affects.nets[0];
  if (!end) return { label: text.noImpact };
  if ('junction' in end) {
    const junction = doc.junctions.find(({ id }) => id === end.junction);
    return {
      label: text.netImpact(text.junction),
      target: junction && { kind: 'junction', id: junction.id },
    };
  }
  const { c, p } = end.pin;
  const component = doc.components.find(({ id }) => id === c);
  const pin = component?.pins.find(({ id }) => id === p);
  return {
    label: text.netImpact(`${component?.ref ?? c}.${p}`),
    target: pin && { kind: 'pin', componentId: c, id: p },
  };
}

function RowContent({ target, children }: { target?: SelectionItem; children: ReactNode }) {
  if (!target) return <div className="pcbk-repair-log__entry">{children}</div>;
  return (
    <button
      type="button"
      className="pcbk-repair-log__entry"
      onClick={() => useSessionStore.getState().setSelection({ items: [target] })}
    >
      {children}
    </button>
  );
}

export function RepairLog() {
  const doc = useSnapshot((snapshot) => snapshot.doc);
  const engine = useEngine();
  const [error, setError] = useState('');
  if (!doc.repairs.length && !doc.areas.length)
    return <p className="pcbk-empty-pane">{text.logEmpty}</p>;
  const newestFirst = [...doc.repairs].sort((a, b) =>
    utcSortKey(b.at).localeCompare(utcSortKey(a.at)),
  );

  return (
    <div className="pcbk-repair-log">
      {error && (
        <p className="bb-field__error" role="alert">
          {error}
        </p>
      )}
      {newestFirst.length > 0 && (
        <section aria-label={text.repairs}>
          <h3>{text.repairs}</h3>
          <ol>
            {newestFirst.map((repair) => {
              const { label, target } = impact(doc, repair.affects);
              return (
                <li key={repair.id}>
                  <RowContent target={target}>
                    <strong>{text.actions[repair.action]}</strong>
                    {repair.text && <span>{repair.text}</span>}
                    <span className="pcbk-repair-log__detail">{label}</span>
                    <time className="bb-mono" dateTime={repair.at}>
                      {clock.format(new Date(repair.at))}
                    </time>
                  </RowContent>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const result = engine.execute('repair.remove', { id: repair.id });
                      setError(
                        result.ok
                          ? ''
                          : result.error.code === 'read_only'
                            ? text.readOnly
                            : text.saveError,
                      );
                    }}
                  >
                    {text.remove}
                  </Button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {doc.areas.length > 0 && (
        <section aria-label={text.areas}>
          <h3>{text.areas}</h3>
          <ul>
            {doc.areas.map((area) => (
              <li key={area.id}>
                <RowContent target={{ kind: 'area', id: area.id }}>
                  <strong>{area.text || text.areaFallback}</strong>
                  <span className="pcbk-repair-log__detail">{text.shapes[area.shape]}</span>
                </RowContent>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
