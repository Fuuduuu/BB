import type { EngineModule } from '@pcbk/engine';
import { commands } from './commands';

export const repairEngine: EngineModule = {
  id: 'repair',
  dependsOn: ['components', 'connections', 'measurements'],
  owns: ['repairs'],
  commands,
};
