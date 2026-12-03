import { IdSchema, type RepairAction } from '@pcbk/domain';
import { z } from 'zod';

export const RemoveRepairSchema = z.strictObject({ id: IdSchema });
export type RemoveRepairParams = z.infer<typeof RemoveRepairSchema>;

declare module '@pcbk/contracts' {
  interface CommandMap {
    'repair.add': RepairAction;
    'repair.remove': RemoveRepairParams;
  }
}
