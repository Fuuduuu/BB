import type { IdGen } from '@pcbk/contracts';
import type { ContextMenuItemSpec, UiModule } from '@pcbk/ui';
import { create } from 'zustand';
import { areaLayer } from './AreaLayer';
import { AreaSection } from './AreaSection';
import { areaToolSpec } from './AreaTool';
import { repairEt } from './i18n/et';
import { RepairDialog, type AffectedMeasurementIds, type RepairSubject } from './RepairDialog';
import { RepairLog } from './RepairLog';

export function createRepairUi(
  ids: IdGen,
  affectedMeasurementIds: AffectedMeasurementIds,
): UiModule {
  const useDialog = create<{ subject: RepairSubject | null }>(() => ({ subject: null }));
  const close = () => useDialog.setState({ subject: null });

  function DialogSlot() {
    const subject = useDialog((state) => state.subject);
    return (
      subject && (
        <RepairDialog
          ids={ids}
          subject={subject}
          affectedMeasurementIds={affectedMeasurementIds}
          onClose={close}
        />
      )
    );
  }

  const contextMenu: ContextMenuItemSpec[] = [
    {
      id: 'repair.mark',
      appliesTo: ['component', 'empty'],
      order: 100,
      label: () => repairEt.mark,
      run(_api, _selection, _at, target) {
        useDialog.setState({
          subject: target?.kind === 'component' ? { component: target.id } : 'board',
        });
        return true;
      },
    },
    {
      id: 'repair.fixTrace',
      appliesTo: ['connection'],
      order: 100,
      label: () => repairEt.fixTrace,
      run(api, _selection, _at, target) {
        const connection = api.snapshot().doc.connections.find(({ id }) => id === target?.id);
        if (!connection) return false;
        useDialog.setState({ subject: { nets: [connection.a] } });
        return true;
      },
    },
  ];
  return {
    id: 'repair',
    title: repairEt.module,
    tools: [areaToolSpec(ids)],
    canvasLayers: [areaLayer],
    selectionKinds: [
      {
        kind: 'area',
        exists: ({ doc }, item) => doc.areas.some(({ id }) => id === item.id),
        label({ doc }, item) {
          const area = doc.areas.find(({ id }) => id === item.id);
          return area ? area.text || repairEt.areaFallback : null;
        },
      },
    ],
    contextSections: [
      {
        id: 'repair.area',
        order: 0,
        appliesTo: ['area'],
        render: ({ selection }) => <AreaSection selection={selection} />,
      },
    ],
    contextMenu: [
      ...contextMenu,
      {
        id: 'repair.removeArea',
        appliesTo: ['area'],
        order: 0,
        label: () => repairEt.removeArea,
        run(api, _selection, _at, target) {
          return target?.kind === 'area' && api.execute('areas.remove', { id: target.id }).ok;
        },
      },
    ],
    navigatorTabs: [
      {
        id: 'repair.log',
        title: repairEt.log,
        order: 4,
        summary: ({ doc }) => repairEt.logSummary(doc.repairs.length, doc.areas.length),
        render: () => <RepairLog />,
      },
    ],
    schematicContextMenu: contextMenu,
    bottomBar: [{ id: 'repair.dialog', render: () => <DialogSlot /> }],
    onSessionReset: close,
  };
}
