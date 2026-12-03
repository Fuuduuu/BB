import type { IdGen } from '@pcbk/contracts';
import type { ContextMenuItemSpec, UiModule } from '@pcbk/ui';
import { create } from 'zustand';
import { repairEt } from './i18n/et';
import { RepairDialog, type AffectedMeasurementIds, type RepairSubject } from './RepairDialog';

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
    contextMenu,
    schematicContextMenu: contextMenu,
    bottomBar: [{ id: 'repair.dialog', render: () => <DialogSlot /> }],
    onSessionReset: close,
  };
}
