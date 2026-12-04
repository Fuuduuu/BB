import { DamageAreaSchema, type DamageArea } from '@pcbk/domain';
import { CommandTargetNotFound, type CommandSpec } from '@pcbk/engine';
import {
  RemoveAreaSchema,
  UpdateAreaSchema,
  type RemoveAreaParams,
  type UpdateAreaParams,
} from '../contract';

const add: CommandSpec<DamageArea> = {
  id: 'areas.add',
  title: 'areas.add',
  params: DamageAreaSchema,
  run(doc, area) {
    doc.areas.push(area);
  },
};

const update: CommandSpec<UpdateAreaParams> = {
  id: 'areas.update',
  title: 'areas.update',
  params: UpdateAreaSchema,
  run(doc, { id, text, shape }) {
    const area = doc.areas.find((item) => item.id === id);
    if (!area) throw new CommandTargetNotFound(id);
    if (text !== undefined) area.text = text;
    if (shape !== undefined) area.shape = shape;
  },
};

const remove: CommandSpec<RemoveAreaParams> = {
  id: 'areas.remove',
  title: 'areas.remove',
  params: RemoveAreaSchema,
  run(doc, { id }) {
    const index = doc.areas.findIndex((item) => item.id === id);
    if (index < 0) throw new CommandTargetNotFound(id);
    doc.areas.splice(index, 1);
  },
};

export const areaCommands = [add, update, remove];
