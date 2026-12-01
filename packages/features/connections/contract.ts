import { EndRefSchema, IdSchema, LayerSchema, PinRefSchema, Vec2Schema } from '@pcbk/domain';
import type { ConnectionLevel } from '@pcbk/domain/rules';
import { z } from 'zod';

export const TRACE_WIDTH_MM = 0.3;
export const WIRE_WIDTH_MM = 0.5;

const BoardDrawingInput = z.strictObject({
  kind: z.enum(['trace', 'wire']),
  layer: LayerSchema,
  waypoints: z.array(Vec2Schema),
  widthMm: z.number().positive(),
});
const SchematicDrawingInput = z.strictObject({ waypoints: z.array(Vec2Schema) });
const EndInput = z.strictObject({
  id: IdSchema,
  a: EndRefSchema,
  b: EndRefSchema,
  board: BoardDrawingInput.optional(),
  schematic: SchematicDrawingInput.optional(),
});
const JunctionInput = z
  .strictObject({
    id: IdSchema,
    board: z.strictObject({ at: Vec2Schema, layer: LayerSchema }).optional(),
    schematic: z.strictObject({ at: Vec2Schema }).optional(),
  })
  .refine(
    ({ board, schematic }) => board !== undefined || schematic !== undefined,
    'junction_without_position',
  );

export const AddConnectionsSchema = z.strictObject({
  items: z.array(EndInput).min(1),
  basis: z.enum(['assumed', 'visual']),
  skipJoined: z.boolean(),
  junctions: z.array(JunctionInput).optional(),
});
export const ConnectionIdsSchema = z.strictObject({ ids: z.array(z.string()).min(1) });
export const DrawOnBoardSchema = z.strictObject({ id: z.string(), board: BoardDrawingInput });
export const DrawOnSchematicSchema = z.strictObject({
  id: z.string(),
  waypoints: z.array(Vec2Schema),
});
export const BranchConnectionSchema = z.strictObject({
  view: z.enum(['board', 'schematic']).optional(),
  target: z.string(),
  segment: z.number(),
  at: Vec2Schema,
  junctionId: z.string(),
  splitId: z.string(),
  trace: EndInput,
});
export const UpdateConnectionSchema = z.strictObject({
  id: z.string(),
  waypoints: z.array(Vec2Schema),
});
export const InsertWaypointSchema = z.strictObject({
  id: z.string(),
  index: z.number(),
  at: Vec2Schema,
});
export const RemoveWaypointSchema = z.strictObject({ id: z.string(), index: z.number() });
export const SetLabelOffsetSchema = z.strictObject({
  id: z.string(),
  offset: Vec2Schema.nullable(),
});
export const MoveJunctionSchema = z.strictObject({ id: z.string(), at: Vec2Schema });
export const AttachJunctionToPinSchema = z.strictObject({ id: z.string(), pin: PinRefSchema });
export const UpdateSchematicSchema = UpdateConnectionSchema;
export const MoveSchematicJunctionSchema = MoveJunctionSchema;

export const ConnectionLevelsSchema = z.record(
  IdSchema,
  z.strictObject({
    level: z.enum(['measured', 'visual', 'assumed']),
    noContinuity: z.literal(true).optional(),
  }),
) satisfies z.ZodType<Record<string, ConnectionLevel>>;

export type AddConnectionsParams = z.infer<typeof AddConnectionsSchema>;
export type ConnectionIdsParams = z.infer<typeof ConnectionIdsSchema>;
export type DrawOnBoardParams = z.infer<typeof DrawOnBoardSchema>;
export type DrawOnSchematicParams = z.infer<typeof DrawOnSchematicSchema>;
export type BranchConnectionParams = z.infer<typeof BranchConnectionSchema>;
export type UpdateConnectionParams = z.infer<typeof UpdateConnectionSchema>;
export type InsertWaypointParams = z.infer<typeof InsertWaypointSchema>;
export type RemoveWaypointParams = z.infer<typeof RemoveWaypointSchema>;
export type SetLabelOffsetParams = z.infer<typeof SetLabelOffsetSchema>;
export type MoveJunctionParams = z.infer<typeof MoveJunctionSchema>;
export type AttachJunctionToPinParams = z.infer<typeof AttachJunctionToPinSchema>;
export type UpdateSchematicParams = z.infer<typeof UpdateSchematicSchema>;
export type MoveSchematicJunctionParams = z.infer<typeof MoveSchematicJunctionSchema>;

declare module '@pcbk/contracts' {
  interface CommandMap {
    'connections.add': AddConnectionsParams;
    'connections.drawOnBoard': DrawOnBoardParams;
    'connections.drawOnSchematic': DrawOnSchematicParams;
    'connections.branch': BranchConnectionParams;
    'connections.update': UpdateConnectionParams;
    'connections.insertWaypoint': InsertWaypointParams;
    'connections.removeWaypoint': RemoveWaypointParams;
    'connections.setLabelOffset': SetLabelOffsetParams;
    'connections.remove': ConnectionIdsParams;
    'connections.removeBoardDrawing': ConnectionIdsParams;
    'connections.updateSchematic': UpdateSchematicParams;
    'connections.moveSchematicJunction': MoveSchematicJunctionParams;
    'connections.removeSchematicDrawing': ConnectionIdsParams;
    'junctions.move': MoveJunctionParams;
    'junctions.attachToPin': AttachJunctionToPinParams;
    'junctions.remove': ConnectionIdsParams;
  }

  interface Derived {
    connectionLevels?: Record<string, ConnectionLevel>;
  }
}
