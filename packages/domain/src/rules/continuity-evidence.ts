import type { BoardDoc } from '../model/board';
import type { MeasuredPin } from '../model/primitives';
import { compareTimestamps } from './compare-timestamps';
import { pinKey } from './nets';

export type ContinuityEvidence = { start: string; end: string; beep: boolean; takenAt: string };

export function latestContinuityEvidence(doc: BoardDoc): Map<string, ContinuityEvidence> {
  const pinUids = new Map(
    doc.components.map(({ id, pins }) => [id, new Map(pins.map((pin) => [pin.id, pin.uid]))]),
  );
  const isActive = ({ c, p, uid }: MeasuredPin) => pinUids.get(c)?.get(p) === uid;
  const evidence = new Map<string, ContinuityEvidence>();
  for (const { mode, at, ref, beep, staleByRepairId, takenAt } of doc.measurements) {
    if (mode !== 'continuity' || !ref || beep === undefined || staleByRepairId !== undefined) {
      continue;
    }
    if (!isActive(at) || !isActive(ref)) continue;
    const pair: [string, string] = [pinKey(at), pinKey(ref)];
    const [start, end] = pair.sort();
    if (start === end) continue;
    const key = JSON.stringify(pair);
    const prior = evidence.get(key);
    if (!Number.isFinite(Date.parse(takenAt))) continue;
    if (prior && compareTimestamps(takenAt, prior.takenAt) < 0) continue;
    evidence.set(key, { start, end, beep, takenAt });
  }
  return evidence;
}
