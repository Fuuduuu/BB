import { RepairActionSchema, type RepairAction } from '@pcbk/domain';
import { compareTimestamps } from '@pcbk/domain/rules';
import { CommandTargetNotFound, type CommandSpec } from '@pcbk/engine';
import { RemoveRepairSchema, type RemoveRepairParams } from '../contract';
import { affectedMeasurementIds } from './stale';

const add: CommandSpec<RepairAction> = {
  id: 'repair.add',
  title: 'repair.add',
  params: RepairActionSchema,
  alsoWrites: ['measurements'],
  run(doc, repair) {
    const affected = new Set(affectedMeasurementIds(doc, repair.affects));
    doc.repairs.push(repair);
    for (const measurement of doc.measurements) {
      if (measurement.staleByRepairId === undefined && affected.has(measurement.id)) {
        measurement.staleByRepairId = repair.id;
      }
    }
  },
};

const remove: CommandSpec<RemoveRepairParams> = {
  id: 'repair.remove',
  title: 'repair.remove',
  params: RemoveRepairSchema,
  alsoWrites: ['measurements'],
  run(doc, { id }) {
    const index = doc.repairs.findIndex((repair) => repair.id === id);
    if (index < 0) throw new CommandTargetNotFound(id);
    doc.repairs.splice(index, 1);

    const toReassign = new Map(
      doc.measurements
        .filter((measurement) => measurement.staleByRepairId === id)
        .map((measurement) => [measurement.id, measurement]),
    );
    if (toReassign.size === 0) return;
    const repairsByTime = [...doc.repairs].sort((a, b) => compareTimestamps(a.at, b.at));
    for (const repair of repairsByTime) {
      for (const measurementId of affectedMeasurementIds(doc, repair.affects)) {
        const measurement = toReassign.get(measurementId);
        if (!measurement || compareTimestamps(repair.at, measurement.takenAt) < 0) continue;
        measurement.staleByRepairId = repair.id;
        toReassign.delete(measurementId);
      }
      if (toReassign.size === 0) return;
    }
    for (const measurement of toReassign.values()) {
      const fallback = repairsByTime.find(
        (repair) =>
          !('nothing' in repair.affects) && compareTimestamps(repair.at, measurement.takenAt) >= 0,
      );
      if (fallback) measurement.staleByRepairId = fallback.id;
      else delete measurement.staleByRepairId;
    }
  },
};

export const commands = [add, remove];
