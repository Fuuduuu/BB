import type { Snapshot } from '@pcbk/contracts';
import type { BoardDoc, MeasuredPin, RepairAction } from '@pcbk/domain';
import { endKey, pinKey, resolveNets } from '@pcbk/domain/rules';

export function affectedMeasurementIds(
  doc: Snapshot['doc'],
  affects: RepairAction['affects'],
): string[] {
  if ('nothing' in affects) return [];
  if ('wholeBoard' in affects) return doc.measurements.map(({ id }) => id);

  const { netOf } = resolveNets(doc as BoardDoc);
  const affectedNets = new Set<string>();
  const addNet = (key: string) => {
    const net = netOf.get(key);
    if (net !== undefined) affectedNets.add(net);
  };
  if ('component' in affects) {
    const component = doc.components.find(({ id }) => id === affects.component);
    for (const pin of component?.pins ?? []) addNet(pinKey({ c: affects.component, p: pin.id }));
  } else {
    for (const end of affects.nets) addNet(endKey(end));
  }

  // A reused pin number must not attach an old measurement to its replacement's net.
  const affectedPins = new Map<string, string>();
  for (const component of doc.components) {
    for (const pin of component.pins) {
      const key = pinKey({ c: component.id, p: pin.id });
      const net = netOf.get(key);
      if (net !== undefined && affectedNets.has(net)) affectedPins.set(key, pin.uid);
    }
  }
  const includes = (pin: MeasuredPin) => affectedPins.get(pinKey(pin)) === pin.uid;
  return doc.measurements
    .filter(({ at, ref }) => includes(at) || (ref && includes(ref)))
    .map(({ id }) => id);
}
