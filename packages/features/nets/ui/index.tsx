import { createElement } from 'react';
import type { AppHost, IdGen } from '@pcbk/contracts';
import type { UiModule } from '@pcbk/ui';
import { netsEt } from './i18n/et';
import { createNetLabelSchematicUi } from './NetLabelPopover';
import type { ConnectionPoints } from './net-details';
import { NetsNotices } from './NetsNotices';
import { NetsTab } from './NetsTab';
import { schematicLabelsLayer } from './schematic-labels-layer';

export { hideSchematicAirLine } from './schematic-labels-layer';
export { openNetRole } from './NetLabelPopover';

export function createNetsUi(
  ids: IdGen,
  connectionPoints: ConnectionPoints,
  saveTextFile?: AppHost['saveTextFile'],
): UiModule {
  return {
    id: 'nets',
    title: netsEt.title,
    ...createNetLabelSchematicUi(ids),
    schematicLayers: [schematicLabelsLayer],
    bottomBar: [{ id: 'nets.notices', render: () => createElement(NetsNotices) }],
    navigatorTabs: [
      {
        id: 'nets',
        title: netsEt.title,
        order: 2,
        summary: (snapshot) => netsEt.summary(snapshot.derived.nets?.list.length ?? 0),
        render: () => createElement(NetsTab, { ids, connectionPoints, saveTextFile }),
      },
    ],
  };
}
