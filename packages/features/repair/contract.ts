import { DamageAreaSchema, IdSchema, type DamageArea, type RepairAction } from '@pcbk/domain';
import { z } from 'zod';

export const RemoveRepairSchema = z.strictObject({ id: IdSchema });
export type RemoveRepairParams = z.infer<typeof RemoveRepairSchema>;

export const UpdateAreaSchema = z.strictObject({
  id: IdSchema,
  text: z.string().optional(),
  shape: DamageAreaSchema.shape.shape.optional(),
});
export type UpdateAreaParams = z.infer<typeof UpdateAreaSchema>;

export const RemoveAreaSchema = DamageAreaSchema.pick({ id: true });
export type RemoveAreaParams = z.infer<typeof RemoveAreaSchema>;

declare module '@pcbk/contracts' {
  interface CommandMap {
    'repair.add': RepairAction;
    'repair.remove': RemoveRepairParams;
    'areas.add': DamageArea;
    'areas.update': UpdateAreaParams;
    'areas.remove': RemoveAreaParams;
  }
}
