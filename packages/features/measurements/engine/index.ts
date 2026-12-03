import type { EngineModule } from '@pcbk/engine';
import { commands } from './commands';
import { measurementVerdictsDerive, pinReadingsDerive } from './derive';

export const measurementsEngine: EngineModule = {
  id: 'measurements',
  dependsOn: ['components', 'connections'],
  owns: ['measurements', 'measureSettings'],
  commands,
  derive: [pinReadingsDerive, measurementVerdictsDerive],
};
