import type { Snapshot } from '@pcbk/contracts';
import type { BoardPlacement, MeasuredPin } from '@pcbk/domain';
import { footprintPinIds } from '@pcbk/domain/footprints';
import { boardPads } from '@pcbk/domain/geometry';
import { pinKey, schematicEndpoints } from '@pcbk/domain/rules';
import type { HitItem } from '@pcbk/ui';
import type { ProbePad } from './beep-store';
import { resolveContact } from './contacts';

export type ProbeView = 'board' | 'schematic';

function pinPadIds(board: BoardPlacement, pinId: string) {
  // boardPads emits footprint pads in this order, then any custom pad.
  return (footprintPinIds(board.footprint, board.params) ?? []).filter(
    (id) => (board.padMap?.[id] ?? id) === pinId,
  );
}

export function clickedPad(
  snapshot: Snapshot,
  contact: MeasuredPin,
  { shape }: HitItem,
): ProbePad | null {
  const board = resolveContact(snapshot, contact)?.component.board;
  if (!board || (shape.type !== 'point' && shape.type !== 'rect')) return null;
  const index = boardPads(board, [contact.p], snapshot.doc.scale.pxPerMm).findIndex((pad) => {
    if (pad.at.x !== shape.at.x || pad.at.y !== shape.at.y) return false;
    const circular = pad.shape === 'circle' && pad.halfPx.x === pad.halfPx.y;
    return shape.type === 'point'
      ? circular && pad.halfPx.x === shape.r
      : !circular && pad.halfPx.x === shape.half.x && pad.halfPx.y === shape.half.y;
  });
  return index < 0 ? null : (pinPadIds(board, contact.p)[index] ?? index);
}

export function probePosition(
  snapshot: Snapshot,
  contact: MeasuredPin | null,
  location: ProbePad | null,
  view: ProbeView,
) {
  if (!contact) return;
  const found = resolveContact(snapshot, contact);
  if (!found) return;
  const { component, pin } = found;
  const ref = `${component.ref}.${pin.id}`;
  if (view === 'schematic') {
    const at = schematicEndpoints(snapshot.doc, [{ pin: contact }]).get(pinKey(contact));
    return at && { at, radius: 1, ref };
  }
  const { board } = component;
  if (!board) return;
  const pads = boardPads(board, [pin.id], snapshot.doc.scale.pxPerMm);
  const index =
    typeof location === 'string' ? pinPadIds(board, pin.id).indexOf(location) : location;
  const pad = pads[index ?? 0] ?? pads[0];
  if (!pad) return;
  const radius = pad.shape === 'rect' ? Math.hypot(pad.halfPx.x, pad.halfPx.y) : pad.radiusPx;
  return { at: pad.at, radius, ref };
}
