import type { EngineModule } from '@pcbk/engine';
import { areaCommands } from './area-commands';
import { commands } from './commands';

export const repairEngine: EngineModule = {
  id: 'repair',
  dependsOn: ['components', 'connections', 'measurements'],
  owns: ['repairs', 'areas'],
  commands: [...commands, ...areaCommands],
};
