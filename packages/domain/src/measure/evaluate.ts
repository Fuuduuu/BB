import type { BoardDoc } from '../model/board';
import type { Measurement } from '../model/measurement';
import type { NetRole } from '../model/net';
import type { MeasuredPin } from '../model/primitives';
import { compareTimestamps } from '../rules/compare-timestamps';
import { describeNets } from '../rules/net-info';
import { pinKey } from '../rules/nets';

export type Verdict = 'ok' | 'low' | 'high' | 'short' | 'none';
export type VerdictHint = 'probes_swapped' | 'ground_drop';

export interface Evaluation {
  verdict: Verdict;
  hint?: VerdictHint;
}

export interface EvaluateContext {
  isActive(ref: MeasuredPin): boolean;
  roleOf(ref: MeasuredPin): NetRole | undefined;
}

export function evaluationContext(doc: BoardDoc, nets = describeNets(doc)): EvaluateContext {
  const pinUids = new Map(
    doc.components.map(({ id, pins }) => [id, new Map(pins.map(({ id, uid }) => [id, uid]))]),
  );
  const { list, netOf } = nets;
  const roles = new Map(doc.roles.map((role) => [role.id, role]));
  const netRoles = new Map<string, NetRole>();
  for (const net of list) {
    if (net.roleConflict || net.roleId === undefined) continue;
    const role = roles.get(net.roleId);
    if (role) netRoles.set(net.key, role);
  }
  return {
    isActive: ({ c, p, uid }) => pinUids.get(c)?.get(p) === uid,
    roleOf(ref) {
      const key = netOf[pinKey(ref)];
      return key === undefined ? undefined : netRoles.get(key);
    },
  };
}

function hasCurrentContacts(m: Readonly<Measurement>, ctx: EvaluateContext): boolean {
  return m.staleByRepairId === undefined && ctx.isActive(m.at) && (!m.ref || ctx.isActive(m.ref));
}

function isSupplyRole(role: NetRole | undefined): role is NetRole {
  return role?.kind === 'power' || role?.kind === 'ground';
}

function activeEvaluation(
  m: Readonly<Measurement>,
  ctx: EvaluateContext,
  settings: BoardDoc['measureSettings'],
): Evaluation {
  if (!m.ref) return { verdict: 'none' };
  const at = ctx.roleOf(m.at);
  const ref = ctx.roleOf(m.ref);
  if (!isSupplyRole(at) || !isSupplyRole(ref)) return { verdict: 'none' };

  if (m.mode === 'continuity') {
    return { verdict: m.beep && at.id !== ref.id ? 'short' : 'none' };
  }
  const { value } = m;
  if (m.overload || value === undefined || !Number.isFinite(value)) return { verdict: 'none' };
  if (m.mode !== 'voltage') {
    const threshold = m.mode === 'resistance' ? 1 : 0.05;
    const differentPowerRails = at.kind === 'power' && ref.kind === 'power' && at.id !== ref.id;
    const short = (at.kind !== ref.kind || differentPowerRails) && value < threshold;
    return { verdict: short ? 'short' : 'none' };
  }

  if (m.power !== 'on' || at.nominalV === undefined || ref.nominalV === undefined) {
    return { verdict: 'none' };
  }
  const expected = at.nominalV - ref.nominalV;
  const tolerance = Math.max(
    settings.voltageToleranceMinV,
    (settings.voltageTolerancePct / 100) * Math.abs(expected),
  );
  // Decimal readings at the inclusive boundary can differ by a rounding error after subtraction.
  const roundoff = Number.EPSILON * Math.max(Math.abs(expected), Math.abs(value));
  if (Math.abs(value - expected) <= tolerance + roundoff) {
    return at.kind === 'ground' && ref.kind === 'ground' && Math.abs(value) > 0.05
      ? { verdict: 'ok', hint: 'ground_drop' }
      : { verdict: 'ok' };
  }
  if (expected !== 0 && Math.sign(value) !== Math.sign(expected) && Math.abs(value) > tolerance) {
    return { verdict: 'high', hint: 'probes_swapped' };
  }
  return { verdict: Math.abs(value) < Math.abs(expected) ? 'low' : 'high' };
}

export function evaluate(
  m: Readonly<Measurement>,
  ctx: EvaluateContext,
  settings: BoardDoc['measureSettings'],
): Evaluation {
  return hasCurrentContacts(m, ctx) ? activeEvaluation(m, ctx, settings) : { verdict: 'none' };
}

export function latestVerdicts(doc: BoardDoc): Record<string, Verdict> {
  const ctx = evaluationContext(doc);
  const latest = new Map<string, { takenAt: string; verdict: Verdict }>();
  for (const m of doc.measurements) {
    if (!hasCurrentContacts(m, ctx) || !Number.isFinite(Date.parse(m.takenAt))) continue;
    const { verdict } = activeEvaluation(m, ctx, doc.measureSettings);
    const pins = m.mode !== 'voltage' && m.ref ? [m.at, m.ref] : [m.at];
    for (const { uid } of pins) {
      const previous = latest.get(uid);
      if (!previous || compareTimestamps(m.takenAt, previous.takenAt) >= 0) {
        latest.set(uid, { takenAt: m.takenAt, verdict });
      }
    }
  }
  return Object.fromEntries(Array.from(latest, ([uid, { verdict }]) => [uid, verdict]));
}
