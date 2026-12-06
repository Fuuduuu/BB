import type { CommandSpec, EngineModule } from '@pcbk/engine';
import { GuideLessonParamsSchema } from '../contract';
import type { GuideLessonParams } from '../contract';

const skip: CommandSpec<GuideLessonParams> = {
  id: 'guide.skip',
  title: 'guide.skip',
  params: GuideLessonParamsSchema,
  run(doc, { id }) {
    if (!doc.guide.skipped.includes(id)) doc.guide.skipped.push(id);
  },
};

const unskip: CommandSpec<GuideLessonParams> = {
  id: 'guide.unskip',
  title: 'guide.unskip',
  params: GuideLessonParamsSchema,
  run(doc, { id }) {
    const { skipped } = doc.guide;
    if (skipped.includes(id)) doc.guide.skipped = skipped.filter((lessonId) => lessonId !== id);
  },
};

export const guideEngine: EngineModule = {
  id: 'guide',
  owns: ['guide'],
  commands: [skip, unskip],
};
