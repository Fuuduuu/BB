import { RepairActionSchema, type RepairAction } from '@pcbk/domain';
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
    for (const measurement of doc.measurements) {
      if (measurement.staleByRepairId === id) delete measurement.staleByRepairId;
    }
  },
};

export const commands = [add, remove];
