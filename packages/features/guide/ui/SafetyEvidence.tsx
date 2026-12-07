import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { pinKey, safetyRows } from '@pcbk/domain/rules';
import type { SafetyGap, SafetyReading, SafetyRow, SafetyTarget } from '@pcbk/domain/rules';
import { Button } from '@pcbk/ui';
import { guideEt as text } from './i18n/et';
import { pinLabel } from './lessons';
import type { GuideOpeners } from './lessons';

const safety = text.safetyEvidence;

type SafetyEvidenceProps = {
  snapshot: Snapshot;
  targets: readonly SafetyTarget[];
  onTargetsChange(targets: readonly SafetyTarget[]): void;
  openMeasurement?: GuideOpeners['openSafetyMeasurement'];
  formatReading?: GuideOpeners['formatSafetyReading'];
  expanded: boolean;
  onToggle(): void;
  focusRequest: number;
  hintStep: number;
  onHint(): void;
  reflected: boolean;
  onReflect(): void;
};

type PinOption = { pin: MeasuredPin; label: string; key?: string };
const actions: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'end' };
const field: CSSProperties = { minWidth: 0, display: 'grid', gap: 2, flex: '1 1 7rem' };
const input: CSSProperties = {
  width: '100%',
  color: 'var(--ink)',
  background: 'var(--panel)',
  border: '1px solid var(--line)',
  borderRadius: 4,
  padding: '4px 5px',
};
const paragraph: CSSProperties = { margin: '5px 0' };
const compactList: CSSProperties = { margin: '5px 0', paddingInlineStart: 20 };

export function safetyHintRow(rows: readonly SafetyRow[]) {
  return rows.find((row) => row.kind !== 'empty' && row.missing.length > 0);
}

function rowLabels(snapshot: Snapshot, row: SafetyRow) {
  return {
    rail: row.at ? pinLabel(snapshot, row.at) : (row.rail?.name ?? safety.railPin),
    ground: row.ref ? pinLabel(snapshot, row.ref) : safety.gaps.ground_unselected,
  };
}

function choices(snapshot: Snapshot): PinOption[] {
  return snapshot.doc.components.flatMap(({ id, ref, pins }) =>
    pins.map((pin) => ({
      pin: { c: id, p: pin.id, uid: pin.uid },
      label: `${ref}.${pin.id}`,
      key: snapshot.derived.nets?.netOf[pinKey({ c: id, p: pin.id })],
    })),
  );
}

function PinSelect({
  name,
  options,
  uid,
  empty,
  group,
  onPick,
}: {
  name: string;
  options: readonly PinOption[];
  uid?: string;
  empty: string;
  group?: string;
  onPick(pin: MeasuredPin | undefined): void;
}) {
  const entries = options.map(({ pin, label }) => (
    <option key={pin.uid} value={pin.uid}>
      {label}
    </option>
  ));
  return (
    <label style={field}>
      {name}
      <select
        style={input}
        value={options.some(({ pin }) => pin.uid === uid) ? uid : ''}
        onChange={(event) => {
          const value = event.currentTarget.value;
          onPick(options.find(({ pin }) => pin.uid === value)?.pin);
        }}
      >
        <option value="">{empty}</option>
        {group ? <optgroup label={group}>{entries}</optgroup> : entries}
      </select>
    </label>
  );
}

function Gaps({
  missing,
  conflicts,
}: {
  missing: readonly SafetyGap[];
  conflicts: readonly string[];
}) {
  if (missing.length === 0) return null;
  return (
    <ul style={compactList}>
      {missing.map((gap) => (
        <li key={gap}>
          {safety.gaps[gap]}
          {gap === 'role_conflict' && conflicts.length > 0 ? `: ${conflicts.join(', ')}` : ''}
        </li>
      ))}
    </ul>
  );
}

function EvidenceReading({
  reading,
  showGaps,
  formatReading,
}: {
  reading: SafetyReading;
  showGaps: boolean;
  formatReading?: GuideOpeners['formatSafetyReading'];
}) {
  const { mode, overload, value } = reading;
  const formatted =
    mode === 'continuity'
      ? reading.beep === undefined
        ? safety.gaps.unmeasured
        : reading.beep
          ? text.beeped
          : text.silent
      : overload
        ? (formatReading?.({ overload: true }, mode) ?? 'OL')
        : value === undefined
          ? safety.gaps.unmeasured
          : (formatReading?.({ value }, mode) ?? String(value));
  return (
    <div data-measurement-id={reading.id} style={{ marginBlock: 5 }}>
      <p style={paragraph}>{safety.direction(reading.atLabel, reading.refLabel)}</p>
      <p style={paragraph}>
        {safety.modes[mode]} · <strong>{formatted}</strong>
        {(!reading.verdict || reading.verdict === 'none') && ` · ${safety.noVerdict}`}
      </p>
      <p style={paragraph}>
        <time dateTime={reading.takenAt} title={reading.takenAt}>
          {new Date(reading.takenAt).toLocaleString('et-EE')}
        </time>{' '}
        · {safety.power[reading.power]}
      </p>
      {showGaps && <Gaps missing={reading.missing} conflicts={reading.conflictRoles} />}
      {reading.verdict === 'short' && (
        <>
          <p style={paragraph}>{safety.finding}</p>
          <p style={paragraph}>{safety.noReference}</p>
        </>
      )}
    </div>
  );
}

function SafetyRowView({
  snapshot,
  row,
  pins,
  grounds,
  highlighted,
  onRailChange,
  openMeasurement,
  formatReading,
}: {
  snapshot: Snapshot;
  row: SafetyRow;
  pins: readonly PinOption[];
  grounds: readonly PinOption[];
  highlighted: boolean;
  onRailChange(at: MeasuredPin | undefined, ref: MeasuredPin | undefined): void;
  openMeasurement?: GuideOpeners['openSafetyMeasurement'];
  formatReading?: GuideOpeners['formatSafetyReading'];
}) {
  if (row.kind === 'empty') {
    return (
      <tr>
        <td>{safety.unassigned}</td>
      </tr>
    );
  }
  const { rail, ground } = rowLabels(snapshot, row);
  const { at, ref } = row;
  const railPins = row.kind === 'rail' ? pins.filter((pin) => pin.key === row.rail?.key) : pins;
  const refPins = row.kind === 'rail' ? grounds : pins;
  const matches = (options: readonly PinOption[], target: MeasuredPin) =>
    options.some(({ pin }) => pin.uid === target.uid && pin.c === target.c && pin.p === target.p);
  const canOpen =
    at &&
    ref &&
    at.uid !== ref.uid &&
    (row.kind !== 'rail' || row.rail?.kind === 'power') &&
    matches(railPins, at) &&
    matches(refPins, ref);
  return (
    <tr
      data-safety-row={row.kind}
      data-safety-evidence={row.evidence}
      data-safety-highlight={highlighted || undefined}
    >
      <td
        style={{
          padding: '7px 5px',
          borderBlockStart: '1px solid var(--line)',
          background: highlighted
            ? 'color-mix(in srgb, var(--frame-active) 24%, transparent)'
            : undefined,
        }}
      >
        <strong>
          {rail} – {ground}
        </strong>
        {row.rail?.name && row.rail.name !== rail && <span> · {row.rail.name}</span>}
        {row.kind === 'rail' && (
          <div style={{ ...actions, marginBlock: 4 }}>
            <PinSelect
              name={safety.railPin}
              empty={text.missingPin}
              options={railPins}
              uid={at?.uid}
              onPick={(pin) => onRailChange(pin, ref)}
            />
            <PinSelect
              name={safety.groundPin}
              empty={safety.gaps.ground_unselected}
              options={refPins}
              uid={ref?.uid}
              group={row.suggestedGround?.name}
              onPick={(pin) => onRailChange(at, pin)}
            />
          </div>
        )}
        <Gaps missing={row.missing} conflicts={row.conflictRoles} />
        {row.readings.map((reading) => (
          <EvidenceReading
            key={reading.id}
            reading={reading}
            showGaps={row.readings.length > 1}
            formatReading={formatReading}
          />
        ))}
        {canOpen && openMeasurement && (
          <Button onClick={() => openMeasurement(snapshot, { at, ref, mode: 'resistance' })}>
            {safety.open}
          </Button>
        )}
      </td>
    </tr>
  );
}

export function SafetyEvidence({
  snapshot,
  targets,
  onTargetsChange,
  openMeasurement,
  formatReading,
  expanded,
  onToggle,
  focusRequest,
  hintStep,
  onHint,
  reflected,
  onReflect,
}: SafetyEvidenceProps) {
  const [manualAt, setManualAt] = useState<MeasuredPin>();
  const [manualRef, setManualRef] = useState<MeasuredPin>();
  const heading = useRef<HTMLButtonElement>(null);
  const contentId = useId();
  useLayoutEffect(() => {
    if (focusRequest > 0) heading.current?.focus();
  }, [focusRequest]);

  const rows = safetyRows(snapshot, targets);
  const rails = rows.filter((row) => row.kind === 'rail' && row.rail?.kind === 'power');
  const showReflection =
    rails.length > 0 &&
    rails.every((row) => row.evidence) &&
    rows.every((row) => row.readings.length > 0);
  const netKeys = new Set(
    snapshot.derived.nets?.list
      .filter(
        ({ roleConflict, roleId }) =>
          !roleConflict &&
          snapshot.doc.roles.some((role) => role.id === roleId && role.kind === 'ground'),
      )
      .map(({ key }) => key),
  );
  const pins = choices(snapshot);
  const grounds = pins.filter(({ key }) => key !== undefined && netKeys.has(key));
  const firstGap = safetyHintRow(rows);
  const hint = firstGap && rowLabels(snapshot, firstGap);
  const alreadyAdded = targets.some(
    (target) =>
      target.kind === 'pair' &&
      ((target.at.uid === manualAt?.uid && target.ref.uid === manualRef?.uid) ||
        (target.ref.uid === manualAt?.uid && target.at.uid === manualRef?.uid)),
  );
  const canAdd = manualAt && manualRef && manualAt.uid !== manualRef.uid && !alreadyAdded;

  function changeRail(netKey: string, at: MeasuredPin | undefined, ref: MeasuredPin | undefined) {
    onTargetsChange([
      ...targets.filter((target) => target.kind !== 'rail' || target.netKey !== netKey),
      { kind: 'rail', netKey, at, ref },
    ]);
  }

  return (
    <section
      aria-label={safety.title}
      data-guide-panel=""
      style={{ border: '1px solid var(--line)', borderRadius: 8, background: 'var(--panel)' }}
    >
      <h2 style={{ margin: 0, fontSize: '1rem' }}>
        <button
          type="button"
          ref={heading}
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={onToggle}
          style={{ ...input, textAlign: 'start', padding: '6px 8px', font: 'inherit' }}
        >
          {safety.title}
        </button>
      </h2>
      {expanded && (
        <div
          id={contentId}
          style={{ maxHeight: '68vh', overflowY: 'auto', padding: '4px 8px 8px' }}
        >
          <p style={paragraph}>{safety.what}</p>
          <p style={paragraph}>
            <b>{text.why} · </b>
            {safety.why}
          </p>
          {snapshot.doc.guide.skipped.includes('guide.safety') && (
            <p style={paragraph}>{safety.skipped}</p>
          )}
          <table style={{ width: '100%', borderCollapse: 'collapse' }} aria-label={safety.title}>
            <caption style={{ textAlign: 'start', paddingBlock: 3 }}>
              {safety.scope(rails.length)}
            </caption>
            <tbody>
              {rows.map((row) => (
                <SafetyRowView
                  key={row.key}
                  snapshot={snapshot}
                  row={row}
                  pins={pins}
                  grounds={grounds}
                  highlighted={hintStep >= 2 && row.missing.length > 0}
                  onRailChange={(at, ref) => {
                    if (row.rail) changeRail(row.rail.key, at, ref);
                  }}
                  openMeasurement={openMeasurement}
                  formatReading={formatReading}
                />
              ))}
            </tbody>
          </table>
          <details>
            <summary>{safety.addPair}</summary>
            <div style={actions}>
              <PinSelect
                name={safety.railPin}
                empty={text.missingPin}
                options={pins}
                uid={manualAt?.uid}
                onPick={setManualAt}
              />
              <PinSelect
                name={safety.groundPin}
                empty={safety.gaps.ground_unselected}
                options={pins}
                uid={manualRef?.uid}
                onPick={setManualRef}
              />
              <Button
                disabled={!canAdd}
                onClick={() => {
                  if (!canAdd) return;
                  onTargetsChange([...targets, { kind: 'pair', at: manualAt, ref: manualRef }]);
                  setManualAt(undefined);
                  setManualRef(undefined);
                }}
              >
                {safety.addPair}
              </Button>
            </div>
          </details>
          <ol aria-label={text.how} style={compactList}>
            {safety.how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {hintStep > 0 && (
            <ol style={compactList}>
              <li>{safety.help.question}</li>
              {hintStep >= 2 && <li>{safety.help.place}</li>}
              {hintStep >= 3 && hint && (
                <li>
                  {safety.help.answer.replace('{rail}', hint.rail).replace('{ground}', hint.ground)}
                </li>
              )}
            </ol>
          )}
          {hintStep < 3 && (
            <Button onClick={onHint}>
              {[text.showHint, text.showPlace, text.showAnswer][hintStep]}
            </Button>
          )}
          <details>
            <summary>{text.more}</summary>
            <ul style={compactList}>
              {safety.more.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </details>
          {showReflection && (
            <div>
              <p style={paragraph}>
                <b>{text.think} · </b>
                {safety.reflect.question}
              </p>
              {reflected ? (
                <p style={paragraph}>{safety.reflect.answer}</p>
              ) : (
                <Button aria-label={`${text.showAnswer} · ${text.think}`} onClick={onReflect}>
                  {text.showAnswer}
                </Button>
              )}
            </div>
          )}
          <section aria-label={safety.checklist.title}>
            <h3 style={{ marginBlock: 5 }}>{safety.checklist.title}</h3>
            <ul style={compactList}>
              {safety.checklist.questions.map((question) => (
                <li key={question}>{question}</li>
              ))}
            </ul>
          </section>
          <p style={paragraph}>{safety.decision}</p>
          {/* This lesson has no verified classification of the physical power source. */}
          <p style={paragraph}>{safety.stop}</p>
        </div>
      )}
    </section>
  );
}
