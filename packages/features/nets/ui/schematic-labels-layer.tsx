import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { endKey, pinKey, schematicEndpoints } from '@pcbk/domain/rules';
import { schematicSymbol, symbolToSchematic } from '@pcbk/domain/schematic';
import type { LayerSpec } from '@pcbk/ui';
import { Fragment } from 'react';
import { roleLabel, roleSwatchColor } from '../contract';

type Position = { at: Vec2; outward: Vec2 };
type SchematicPin = Position & { key: string; ref: string; pin: string };
type Label = { id: string; text: string; named: boolean };
type RoleSymbol = { kind: 'ground' | 'power'; label: string; color: string };
type Anchor = Position & { labels: Label[]; symbol?: RoleSymbol };
type Layout = { anchors: Map<string, Anchor>; hiddenNets: Set<string> };
type Nets = Snapshot['derived']['nets'];

const cache = new WeakMap<Snapshot['doc'], { nets: Nets; layout: Layout }>();
const natural = new Intl.Collator('et', { numeric: true });
const right = { x: 1, y: 0 };
const textClearance = 1.25;
const groundPath = 'M0,0H1.6 M1.6,-1.05V1.05 M2.25,-0.7V0.7 M2.9,-0.35V0.35';
const powerPath = 'M0,0H2.7 M1.8,-0.8L2.7,0L1.8,0.8';

function placedPins(doc: Snapshot['doc']): Map<string, SchematicPin> {
  const pins = new Map<string, SchematicPin>();
  for (const part of doc.components) {
    const placement = part.schematic;
    const symbol = placement && schematicSymbol(part);
    if (!placement || !symbol) continue;
    for (const { pinId, inner, end } of symbol.pins) {
      const anchor = symbolToSchematic(placement, end);
      const from = symbolToSchematic(placement, inner);
      const x = anchor.x - from.x;
      const y = anchor.y - from.y;
      const length = Math.hypot(x, y);
      const key = pinKey({ c: part.id, p: pinId });
      const outward = length > 0 ? { x: x / length, y: y / length } : right;
      pins.set(key, { key, ref: part.ref, pin: pinId, at: anchor, outward });
    }
  }
  return pins;
}

function comparePins(a: SchematicPin, b: SchematicPin): number {
  const visibleOrder = natural.compare(a.ref, b.ref) || natural.compare(a.pin, b.pin);
  if (visibleOrder !== 0 || a.key === b.key) return visibleOrder;
  return a.key < b.key ? -1 : 1;
}

function getAnchor(anchors: Map<string, Anchor>, key: string, position: Position): Anchor {
  const current = anchors.get(key);
  if (current) return current;
  const anchor = { ...position, labels: [] };
  anchors.set(key, anchor);
  return anchor;
}

function arrangeLabels({ doc, derived }: Snapshot): Layout {
  const anchors = new Map<string, Anchor>();
  const hiddenNets = new Set<string>();
  if (doc.netLabels.length === 0) return { anchors, hiddenNets };

  const pins = placedPins(doc);
  const roles = new Map(doc.roles.map((role) => [role.id, role]));
  const endpoints = schematicEndpoints(
    doc,
    doc.netLabels.map(({ anchor }) => anchor),
  );
  for (const label of doc.netLabels) {
    const key = endKey(label.anchor);
    const at = endpoints.get(key);
    const text = label.name || (label.roleId && roleLabel(doc.roles, label.roleId));
    if (!at || !text) continue;
    getAnchor(anchors, key, pins.get(key) ?? { at, outward: right }).labels.push({
      id: label.id,
      text,
      named: Boolean(label.name),
    });
  }

  const wired = new Set<string>();
  for (const { a, b, schematic } of doc.connections) {
    if (!schematic) continue;
    wired.add(endKey(a));
    wired.add(endKey(b));
  }
  for (const net of derived.nets?.list ?? []) {
    const role = !net.roleConflict && net.roleId ? roles.get(net.roleId) : undefined;
    if (role?.kind !== 'ground' && role?.kind !== 'power') continue;
    hiddenNets.add(net.key);
    const symbol: RoleSymbol = { kind: role.kind, label: role.label, color: roleSwatchColor(role) };
    const placed = net.members.flatMap((member) => {
      const pin = pins.get(member);
      return pin ? [pin] : [];
    });
    const unwired = placed.filter(({ key }) => !wired.has(key));
    const candidates = unwired.length > 0 ? unwired : placed.sort(comparePins).slice(0, 1);
    for (const pin of candidates) getAnchor(anchors, pin.key, pin).symbol = symbol;
  }
  return { anchors, hiddenNets };
}

function labelLayout(snapshot: Snapshot): Layout {
  const { doc, derived } = snapshot;
  const previous = cache.get(doc);
  if (previous && previous.nets === derived.nets) return previous.layout;
  const layout = arrangeLabels(snapshot);
  cache.set(doc, { nets: derived.nets, layout });
  return layout;
}

export function hideSchematicAirLine(snapshot: Snapshot, memberKey: string): boolean {
  const netKey = snapshot.derived.nets?.netOf[memberKey];
  return netKey !== undefined && labelLayout(snapshot).hiddenNets.has(netKey);
}

function AnchorLabels({ anchorKey, anchor }: { anchorKey: string; anchor: Anchor }) {
  const { at, outward, labels, symbol } = anchor;
  const direction = (Math.atan2(outward.y, outward.x) * 180) / Math.PI;
  const distance = symbol ? 3.7 : 0.9;
  const vertical = Math.abs(outward.y) > Math.abs(outward.x);
  // Keep text above a horizontal wire or next to a vertical one.
  const clearance = symbol ? 0 : textClearance;
  const textAnchor = vertical && symbol ? 'middle' : outward.x < 0 ? 'end' : 'start';
  const roleName = symbol?.kind === 'power' ? symbol.label : undefined;
  // A matched role-only label is represented by the symbol. Distinct names remain at that anchor.
  const names = symbol ? labels.filter(({ named, text }) => named && text !== roleName) : labels;
  return (
    <g data-net-anchor={anchorKey} data-net-symbol={symbol?.kind}>
      {symbol && (
        <path
          d={symbol.kind === 'ground' ? groundPath : powerPath}
          transform={`translate(${at.x} ${at.y}) rotate(${direction})`}
          fill="none"
          stroke={symbol.color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {(roleName || names.length > 0) && (
        <text
          x={at.x + outward.x * distance + (vertical ? clearance : 0)}
          y={at.y + outward.y * distance - (vertical ? 0 : clearance)}
          textAnchor={textAnchor}
          dominantBaseline={
            outward.y === 0 ? 'central' : outward.y < 0 ? 'text-after-edge' : 'hanging'
          }
          fontFamily="var(--f-mono)"
          fontSize={1.8}
          fill="var(--ink)"
        >
          {roleName}
          {names.map(({ id, text }, index) => (
            <Fragment key={id}>
              {(roleName || index > 0) && ' · '}
              <tspan data-net-label={id}>{text}</tspan>
            </Fragment>
          ))}
        </text>
      )}
    </g>
  );
}

export const schematicLabelsLayer: LayerSpec = {
  id: 'nets.schematicLabels',
  z: 11,
  render({ snapshot }) {
    const { anchors } = labelLayout(snapshot);
    if (anchors.size === 0) return null;
    return (
      <g data-layer="nets.schematicLabels" pointerEvents="none" aria-hidden="true">
        {[...anchors].map(([key, anchor]) => (
          <AnchorLabels key={key} anchorKey={key} anchor={anchor} />
        ))}
      </g>
    );
  },
};
