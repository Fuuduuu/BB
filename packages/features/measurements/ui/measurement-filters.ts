import type { Component, MeasuredPin, Measurement } from '@pcbk/domain';
import type { Verdict } from '@pcbk/domain/measure';

export interface MeasurementFilters {
  mode: Measurement['mode'] | 'all';
  verdict: 'all' | 'suspects' | 'ok' | 'none';
  component: string;
}

export const defaultFilters: MeasurementFilters = { mode: 'all', verdict: 'all', component: '' };

export function isSuspect(verdict: Verdict | undefined): boolean {
  return verdict === 'low' || verdict === 'high' || verdict === 'short';
}

export function matchesMeasurementFilters(
  measurement: Readonly<Measurement>,
  verdict: Verdict | undefined,
  filters: MeasurementFilters,
): boolean {
  if (filters.mode !== 'all' && filters.mode !== measurement.mode) return false;
  if (
    filters.component &&
    filters.component !== measurement.at.c &&
    filters.component !== measurement.ref?.c
  ) {
    return false;
  }
  if (filters.verdict === 'suspects') return isSuspect(verdict);
  return filters.verdict === 'all' || filters.verdict === (verdict ?? 'none');
}

const byReference = new Intl.Collator('et', { numeric: true });

export function measuredComponents(
  components: readonly Pick<Component, 'id' | 'ref'>[],
  measurements: readonly Readonly<Measurement>[],
) {
  const refs = new Map(components.map(({ id, ref }) => [id, ref]));
  const measured = new Map<string, string>();
  function add(pin: MeasuredPin, label?: string) {
    if (measured.has(pin.c)) return;
    const suffix = '.' + pin.p;
    const savedRef = label?.endsWith(suffix) ? label.slice(0, -suffix.length) : label;
    measured.set(pin.c, refs.get(pin.c) ?? savedRef ?? pin.c);
  }
  for (const { at, atLabel, ref, refLabel } of measurements) {
    add(at, atLabel);
    if (ref) add(ref, refLabel);
  }
  return Array.from(measured).sort((a, b) => byReference.compare(a[1], b[1]));
}
