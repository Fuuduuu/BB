import type { BoardDoc } from '../model/board';
import type { Component } from '../model/component';
import type { NetLabel } from '../model/net';
import { latestContinuityEvidence } from './continuity-evidence';
import { endKey, pinKey, resolveNets } from './nets';

export interface NetInfo {
  key: string;
  members: readonly string[];
  name: string;
  nameSource: 'user' | 'import' | 'auto';
  roleId?: string;
  roleConflict: boolean;
  conflictingRoles: readonly string[];
  beepContradiction: boolean;
}

export interface NetsDerived {
  list: NetInfo[];
  netOf: Record<string, string>;
  shortedComponents: string[];
}

const shortableKinds = new Set<Component['kind']>([
  'resistor',
  'capacitor',
  'capacitor_polarized',
  'inductor',
  'diode',
  'led',
  'zener',
  'fuse',
  'crystal',
]);

export function isShortableKind(kind: Component['kind']): boolean {
  return shortableKinds.has(kind);
}

function labelsByAnchor(netLabels: readonly NetLabel[]): Map<string, NetLabel[]> {
  const byAnchor = new Map<string, NetLabel[]>();
  for (const label of netLabels) {
    const key = endKey(label.anchor);
    const group = byAnchor.get(key);
    if (group) group.push(label);
    else byAnchor.set(key, [label]);
  }
  return byAnchor;
}

function contradictionNets(doc: BoardDoc, netOf: ReadonlyMap<string, string>): Set<string> {
  const contradictions = new Set<string>();
  for (const { start, end, beep } of latestContinuityEvidence(doc).values()) {
    if (beep) continue;
    const key = netOf.get(start);
    if (key !== undefined && key === netOf.get(end)) contradictions.add(key);
  }
  return contradictions;
}

export function shortedComponents(
  components: readonly Component[],
  findNet: (key: string) => string | undefined,
): string[] {
  const shorted: string[] = [];
  for (const { id, kind, pins } of components) {
    if (pins.length !== 2 || !isShortableKind(kind)) continue;
    const first = findNet(pinKey({ c: id, p: pins[0]!.id }));
    const second = findNet(pinKey({ c: id, p: pins[1]!.id }));
    if (first !== undefined && first === second) shorted.push(id);
  }
  return shorted.sort();
}

export function describeNets(doc: BoardDoc): NetsDerived {
  const membership = resolveNets(doc);
  const labels = labelsByAnchor(doc.netLabels);
  const contradictions = contradictionNets(doc, membership.netOf);
  const list: NetInfo[] = [];
  const visibleMembership: [string, string][] = [];
  let unnamed = 0;

  // resolveNets sorts both the network keys and the member keys.
  for (const [key, members] of membership.members) {
    const netLabels = members.flatMap((member) => labels.get(member) ?? []);
    if (members.length < 2 && netLabels.length === 0) continue;
    const namedLabel = netLabels.find((label) => label.name);
    const roles = [...new Set(netLabels.flatMap(({ roleId }) => (roleId ? [roleId] : [])))].sort();
    const roleConflict = roles.length > 1;
    list.push({
      key,
      members: [...members],
      name: namedLabel?.name ?? `N${++unnamed}`,
      nameSource: namedLabel?.source ?? 'auto',
      ...(roles.length === 1 ? { roleId: roles[0]! } : {}),
      roleConflict,
      conflictingRoles: roleConflict ? roles : [],
      beepContradiction: contradictions.has(key),
    });
    for (const member of members) visibleMembership.push([member, key]);
  }

  return {
    list,
    netOf: Object.fromEntries(visibleMembership),
    shortedComponents: shortedComponents(doc.components, (key) => membership.netOf.get(key)),
  };
}

const snapshotDescriptions = new WeakMap<BoardDoc, NetsDerived>();

/** Reuse the network description across derivations of the same immutable document. */
export function describeSnapshotNets(doc: BoardDoc): NetsDerived {
  const cached = snapshotDescriptions.get(doc);
  if (cached) return cached;
  const nets = describeNets(doc);
  snapshotDescriptions.set(doc, nets);
  return nets;
}
