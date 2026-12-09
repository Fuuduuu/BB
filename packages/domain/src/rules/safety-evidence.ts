import type { Verdict } from '../measure/evaluate';
import type { Measurement } from '../model/measurement';
import type { NetRole } from '../model/net';
import type { MeasuredPin } from '../model/primitives';
import { compareTimestamps } from './compare-timestamps';
import type { NetInfo } from './net-info';
import { pinKey } from './nets';

export interface SafetyReadSnapshot {
  doc: {
    components: readonly {
      id: string;
      ref: string;
      pins: readonly { id: string; uid: string }[];
    }[];
    roles: readonly Readonly<Pick<NetRole, 'id' | 'label' | 'kind'>>[];
    measurements: readonly Readonly<Measurement>[];
    guide: { skipped: readonly string[] };
  };
  derived: {
    nets?: {
      list: readonly NetInfo[];
      netOf: Readonly<Record<string, string>>;
    };
    measurementVerdicts?: Readonly<Record<string, { verdict: Verdict }>>;
  };
}

export type SafetyTarget =
  | { kind: 'rail'; netKey: string; at?: MeasuredPin; ref?: MeasuredPin }
  | { kind: 'pair'; at: MeasuredPin; ref: MeasuredPin };

export interface SafetyNet {
  key: string;
  name: string;
  kind?: NetRole['kind'];
}

const gapOrder = [
  'short',
  'role_conflict',
  'power_unconfirmed',
  'before_repair',
  'contact_deleted',
  'missing_role',
  'ground_unselected',
  'unmeasured',
] as const;

export type SafetyGap = (typeof gapOrder)[number];

export interface SafetyReading {
  id: string;
  mode: Exclude<Measurement['mode'], 'voltage'>;
  at: MeasuredPin;
  ref: MeasuredPin;
  atLabel: string;
  refLabel: string;
  takenAt: string;
  power: Measurement['power'];
  value?: number;
  overload?: boolean;
  beep?: boolean;
  verdict?: Verdict;
  evidence: boolean;
  missing: readonly SafetyGap[];
  conflictRoles: readonly string[];
}

export interface SafetyRow {
  key: string;
  kind: 'rail' | 'pair' | 'between-rails' | 'empty';
  powerRail: boolean;
  rail?: SafetyNet;
  reference?: SafetyNet;
  at?: MeasuredPin;
  ref?: MeasuredPin;
  suggestedGround?: SafetyNet;
  readings: readonly SafetyReading[];
  evidence: boolean;
  missing: readonly SafetyGap[];
  conflictRoles: readonly string[];
  skipped: boolean;
}

type PairedReading = Readonly<Measurement> & { mode: SafetyReading['mode']; ref: MeasuredPin };
type Network = SafetyNet & {
  roleId?: string;
  hasPowerRole: boolean;
  roleConflict: boolean;
  conflictingRoles: readonly string[];
};
type RowInput = Pick<SafetyRow, 'key' | 'kind' | 'at' | 'ref' | 'suggestedGround'> & {
  rail?: Network;
  reference?: Network;
  confirmed: boolean;
};

function includesPair(m: Readonly<Measurement>): m is PairedReading {
  return m.mode !== 'voltage' && m.ref !== undefined && m.at.uid !== m.ref.uid;
}

function pairKey(at: MeasuredPin, ref: MeasuredPin) {
  return JSON.stringify(at.uid < ref.uid ? [at.uid, ref.uid] : [ref.uid, at.uid]);
}

function latestByPair(measurements: readonly Readonly<Measurement>[]) {
  const pairs = new Map<string, Map<string, PairedReading>>();
  for (const m of measurements) {
    if (!includesPair(m)) continue;
    const key = pairKey(m.at, m.ref);
    let readings = pairs.get(key);
    if (!readings) {
      readings = new Map();
      pairs.set(key, readings);
    }
    const slot = m.mode === 'diode' ? `diode:${m.at.uid}` : m.mode;
    const previous = readings.get(slot);
    if (!previous || compareTimestamps(m.takenAt, previous.takenAt) >= 0) readings.set(slot, m);
  }
  return pairs;
}

function publicNet(network: Network | undefined): SafetyNet | undefined {
  return network && { key: network.key, name: network.name, kind: network.kind };
}

function hasExpectedRole(network: Network | undefined, expected: NetRole['kind']) {
  return network?.roleConflict || network?.kind === expected;
}

function areDifferentPowerRoles(at: Network | undefined, ref: Network | undefined) {
  return at?.kind === 'power' && ref?.kind === 'power' && at.roleId !== ref.roleId;
}

function isPassive(m: PairedReading) {
  return m.mode !== 'continuity' && (m.overload === true || Number.isFinite(m.value));
}

export function safetyRows(
  { doc, derived }: SafetyReadSnapshot,
  targets: readonly SafetyTarget[],
): readonly SafetyRow[] {
  const roles = new Map(doc.roles.map((role) => [role.id, role]));
  const networks = new Map<string, Network>();
  for (const net of derived.nets?.list ?? []) {
    const kind = net.roleId && !net.roleConflict ? roles.get(net.roleId)?.kind : undefined;
    const hasPowerRole = net.roleConflict
      ? net.conflictingRoles.some((id) => roles.get(id)?.kind === 'power')
      : kind === 'power';
    networks.set(net.key, {
      key: net.key,
      name: net.name,
      kind,
      roleId: net.roleId,
      hasPowerRole,
      roleConflict: net.roleConflict,
      conflictingRoles: net.conflictingRoles.map((id) => roles.get(id)?.label ?? id),
    });
  }
  const grounds = [...networks.values()].filter((net) => net.kind === 'ground');
  const railTargets = new Map<string, Extract<SafetyTarget, { kind: 'rail' }>>();
  for (const net of networks.values()) {
    if (net.hasPowerRole) railTargets.set(net.key, { kind: 'rail', netKey: net.key });
  }
  for (const target of targets) {
    if (target.kind === 'rail') railTargets.set(target.netKey, target);
  }
  const components = new Map(doc.components.map((component) => [component.id, component]));
  const pairs = latestByPair(doc.measurements);
  const claimed = new Set<string>();
  const skipped = doc.guide.skipped.includes('guide.safety');

  function netOf(pin: MeasuredPin | undefined) {
    const key = pin && derived.nets?.netOf[pinKey(pin)];
    return key === undefined ? undefined : networks.get(key);
  }

  function isActive({ c, p, uid }: MeasuredPin) {
    return components.get(c)?.pins.some((pin) => pin.id === p && pin.uid === uid) ?? false;
  }

  function label(pin: MeasuredPin, saved?: string) {
    if (!isActive(pin) && saved) return saved;
    return `${components.get(pin.c)?.ref ?? pin.c}.${pin.p}`;
  }

  function buildRow(input: RowInput, records: readonly PairedReading[]): SafetyRow {
    const { kind, at, ref, rail, reference } = input;
    const conflictRoles = [
      ...new Set([...(rail?.conflictingRoles ?? []), ...(reference?.conflictingRoles ?? [])]),
    ];
    const roleConflict = Boolean(rail?.roleConflict || reference?.roleConflict);
    const missingRole = Boolean(
      ((at || kind === 'rail') && !hasExpectedRole(rail, 'power')) ||
      (at && kind === 'rail' && netOf(at)?.key !== rail?.key) ||
      (ref && !hasExpectedRole(reference, kind === 'between-rails' ? 'power' : 'ground')),
    );
    const contactDeleted = Boolean((at && !isActive(at)) || (ref && !isActive(ref)));
    const gaps = new Set<SafetyGap>();
    if (roleConflict) gaps.add('role_conflict');
    if (contactDeleted) gaps.add('contact_deleted');
    if (missingRole) gaps.add('missing_role');
    if (
      !input.confirmed &&
      (kind === 'rail' || (rail?.kind === 'power' && reference?.kind === 'ground'))
    )
      gaps.add('ground_unselected');
    if (!records.some(isPassive)) gaps.add('unmeasured');

    const readings = records.map((m): SafetyReading => {
      const missing = new Set<SafetyGap>();
      const verdict = derived.measurementVerdicts?.[m.id]?.verdict;
      if (verdict === 'short') missing.add('short');
      if (roleConflict) missing.add('role_conflict');
      if (m.mode === 'continuity' || m.power !== 'off') missing.add('power_unconfirmed');
      if (m.staleByRepairId !== undefined) missing.add('before_repair');
      if (contactDeleted || !isActive(m.at) || !isActive(m.ref)) missing.add('contact_deleted');
      if (missingRole) missing.add('missing_role');
      for (const gap of missing) gaps.add(gap);
      return {
        id: m.id,
        mode: m.mode,
        at: m.at,
        ref: m.ref,
        atLabel: label(m.at, m.atLabel),
        refLabel: label(m.ref, m.refLabel),
        takenAt: m.takenAt,
        power: m.power,
        value: m.overload ? undefined : m.value,
        overload: m.overload,
        beep: m.beep,
        verdict,
        evidence:
          input.confirmed &&
          kind !== 'between-rails' &&
          isPassive(m) &&
          gapOrder.every((gap) => gap === 'short' || !missing.has(gap)),
        missing: gapOrder.filter((gap) => missing.has(gap)),
        conflictRoles,
      };
    });

    return {
      key: input.key,
      kind,
      powerRail: kind === 'rail' && rail?.hasPowerRole === true,
      at,
      ref,
      rail: publicNet(rail),
      reference: publicNet(reference),
      suggestedGround: input.suggestedGround,
      readings,
      evidence: readings.some((reading) => reading.evidence),
      missing: gapOrder.filter((gap) => gaps.has(gap)),
      conflictRoles,
      skipped,
    };
  }

  function claim(at: MeasuredPin | undefined, ref: MeasuredPin | undefined) {
    if (!at || !ref) return [];
    const key = pairKey(at, ref);
    claimed.add(key);
    return [...(pairs.get(key)?.values() ?? [])];
  }

  function readPair(
    key: string,
    at: MeasuredPin,
    ref: MeasuredPin,
    confirmed: boolean,
    records: readonly PairedReading[],
  ) {
    const rail = netOf(at);
    const reference = netOf(ref);
    const betweenRails = areDifferentPowerRoles(rail, reference);
    return buildRow(
      {
        key: `pair:${key}`,
        kind: betweenRails ? 'between-rails' : 'pair',
        at,
        ref,
        rail,
        reference,
        confirmed,
      },
      records,
    );
  }

  const rows: SafetyRow[] = [];
  for (const { netKey, at, ref } of railTargets.values()) {
    const reference = netOf(ref);
    const records = areDifferentPowerRoles(netOf(at), reference) ? [] : claim(at, ref);
    rows.push(
      buildRow(
        {
          key: `rail:${netKey}`,
          kind: 'rail',
          at,
          ref,
          rail: networks.get(netKey),
          reference,
          suggestedGround:
            ref === undefined && grounds.length === 1 ? publicNet(grounds[0]) : undefined,
          confirmed: ref !== undefined,
        },
        records,
      ),
    );
  }
  for (const target of targets) {
    if (target.kind !== 'pair') continue;
    const { at, ref } = target;
    const key = pairKey(at, ref);
    if (!claimed.has(key)) rows.push(readPair(key, at, ref, true, claim(at, ref)));
  }
  for (const [key, slots] of pairs) {
    if (claimed.has(key)) continue;
    const records = [...slots.values()];
    const { at, ref } = records[0]!;
    const atPower = isActive(at) && netOf(at)?.kind === 'power';
    const refPower = isActive(ref) && netOf(ref)?.kind === 'power';
    if (!atPower && !refPower) continue;
    const reverse = !atPower && refPower;
    rows.push(readPair(key, reverse ? ref : at, reverse ? at : ref, false, records));
  }

  return rows.length ? rows : [buildRow({ key: 'empty', kind: 'empty', confirmed: false }, [])];
}
