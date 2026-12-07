import type { Snapshot } from '@pcbk/contracts';
import type { MeasuredPin } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { pinKey } from '@pcbk/domain/rules';
import { measureEt } from './i18n/et';

type GroundPin = { pin: MeasuredPin; label: string };
export type GroundCandidate = {
  key: string;
  label: string;
  recommended: GroundPin;
  alternatives: GroundPin[];
};

const pinOrder = new Intl.Collator('et', { numeric: true });

export function groundCandidates(snapshot: Snapshot): GroundCandidate[] {
  const { doc, derived } = snapshot;
  const nets = derived.nets;
  if (!nets) return [];

  const groundRoles = new Set(
    doc.roles.filter(({ kind }) => kind === 'ground').map(({ id }) => id),
  );
  const grounds = nets.list.filter(
    ({ roleConflict, roleId }) => !roleConflict && roleId !== undefined && groundRoles.has(roleId),
  );
  if (grounds.length === 0) return [];

  const pinsByNet = new Map<string, GroundPin[]>(grounds.map(({ key }) => [key, []]));
  for (const { id, ref, pins, board } of doc.components) {
    if (!board) continue;
    const pinsById = new Map(pins.map((pin) => [pin.id, pin]));
    const pads = boardPads(board, [...pinsById.keys()], doc.scale.pxPerMm);
    for (const p of new Set(pads.map(({ pinId }) => pinId))) {
      const pin = pinsById.get(p);
      if (!pin) continue;
      const measured = { c: id, p, uid: pin.uid };
      const netKey = nets.netOf[pinKey(measured)];
      if (netKey !== undefined) {
        pinsByNet.get(netKey)?.push({ pin: measured, label: `${ref}.${p}` });
      }
    }
  }

  return grounds.flatMap(({ key, name, nameSource }) => {
    const [recommended, ...alternatives] = pinsByNet
      .get(key)!
      .sort((a, b) => pinOrder.compare(a.label, b.label));
    return recommended
      ? [
          {
            key,
            label: nameSource !== 'auto' && name ? name : measureEt.ground,
            recommended,
            alternatives,
          },
        ]
      : [];
  });
}
