import { useEngine } from '@pcbk/client';
import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { EndRef, MeasuredPin, Vec2 } from '@pcbk/domain';
import { boardPads } from '@pcbk/domain/geometry';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { Button, CanvasHudAnchor, Field, useSessionStore, useViewStore } from '@pcbk/ui';
import type { SelectionItem, ToolApi, UiModule } from '@pcbk/ui';
import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { create } from 'zustand';
import { netInfo, roleLabel } from '../contract';
import { netsEt } from './i18n/et';
import { netCommandError } from './net-details';
import './net-label-popover.css';

const toolId = 'nets.label';
const toolKey = 'L';
const clickRadius = 3;

type LabelEdit = {
  anchor: EndRef;
  boardPin?: MeasuredPin;
  sessionId: Snapshot['sessionId'];
  focus: 'name' | 'role';
};

const useLabelEdit = create<{ edit: LabelEdit | null }>(() => ({ edit: null }));

function anchorFor(item?: SelectionItem): EndRef | undefined {
  if (item?.kind === 'pin' && item.componentId) {
    return { pin: { c: item.componentId, p: item.id } };
  }
  if (item?.kind === 'junction') return { junction: item.id };
}

function pinComponent(snapshot: Snapshot, pin: MeasuredPin) {
  const component = snapshot.doc.components.find(({ id }) => id === pin.c);
  if (component?.pins.some(({ id, uid }) => id === pin.p && uid === pin.uid)) return component;
}

function boardPinAt(snapshot: Snapshot, pin: MeasuredPin) {
  const component = pinComponent(snapshot, pin);
  if (!component?.board) return;
  const pinIds = component.pins.map(({ id }) => id);
  return boardPads(component.board, pinIds, snapshot.doc.scale.pxPerMm).find(
    ({ pinId }) => pinId === pin.p,
  )?.at;
}

function labelTarget(snapshot: Snapshot, anchor: EndRef, boardPin?: MeasuredPin) {
  const member = endKey(anchor);
  const at = boardPin
    ? boardPinAt(snapshot, boardPin)
    : schematicEndpoints(snapshot.doc, [anchor]).get(member);
  if (!at) return;
  // The net list omits isolated, unlabeled pins even though they can receive a label.
  return { at, net: netInfo(snapshot, member) };
}

function prepareLabel(snapshot: Snapshot, anchor: EndRef, focus: LabelEdit['focus'] = 'name') {
  if (!labelTarget(snapshot, anchor)) return false;
  useLabelEdit.setState({ edit: { anchor, sessionId: snapshot.sessionId, focus } });
  return true;
}

export function openNetRole(snapshot: Snapshot, pin: MeasuredPin): boolean {
  const session = useSessionStore.getState();
  if (session.sessionId !== snapshot.sessionId || !pinComponent(snapshot, pin)) return false;
  const anchor = { pin: { c: pin.c, p: pin.p } };
  const { activeView, setActiveView } = useViewStore.getState();
  const onBoard = boardPinAt(snapshot, pin);
  if (onBoard && (activeView === 'board' || !labelTarget(snapshot, anchor))) {
    setActiveView('board');
    useLabelEdit.setState({
      edit: { anchor, boardPin: pin, sessionId: snapshot.sessionId, focus: 'role' },
    });
    return true;
  }
  if (!prepareLabel(snapshot, anchor, 'role')) return false;
  setActiveView('schematic');
  session.setToolId(toolId);
  return true;
}

type LabelTarget = NonNullable<ReturnType<typeof labelTarget>>;

type NetLabelPopoverProps = LabelTarget & {
  snapshot: Snapshot;
  anchor: EndRef;
  focus: LabelEdit['focus'];
  ids: IdGen;
  api: Pick<ToolApi, 'execute'>;
  close(): void;
};

function NetLabelPopover({
  at,
  net,
  snapshot,
  anchor,
  focus,
  ids,
  api,
  close,
}: NetLabelPopoverProps) {
  const roles = snapshot.doc.roles;
  const initialRole = net?.roleId;
  const missingRole = initialRole && !roles.some(({ id }) => id === initialRole);
  const currentRole = net?.roleConflict
    ? netsEt.conflict
    : missingRole
      ? roleLabel(roles, initialRole)
      : undefined;
  const [initialValues] = useState(() => ({
    name: net && net.nameSource !== 'auto' ? net.name : '',
    roleId: currentRole ? undefined : (initialRole ?? null),
  }));
  const [name, setName] = useState(initialValues.name);
  const [roleId, setRoleId] = useState(initialValues.roleId);
  let currentOption = 'current-role';
  while (currentRole && roles.some(({ id }) => id === currentOption)) currentOption += '-';
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const roleSelect = useRef<HTMLSelectElement>(null);
  const formerFocus = useRef<HTMLElement | SVGElement | null>(null);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement || active instanceof SVGElement) formerFocus.current = active;
  }, []);
  useLayoutEffect(() => {
    const ref = focus === 'role' ? roleSelect : input;
    ref.current?.focus({ preventScroll: true });
  }, [anchor, focus]);

  function dismiss() {
    close();
    formerFocus.current?.focus({ preventScroll: true });
  }

  function save() {
    const nameChanged = name.trim() !== initialValues.name.trim();
    const roleChanged = roleId !== undefined && roleId !== initialValues.roleId;
    if (!nameChanged && !roleChanged) {
      dismiss();
      return;
    }
    const result = api.execute('nets.assign', {
      anchor,
      labelId: ids.newId('lbl'),
      ...(nameChanged && { name }),
      ...(roleChanged && { roleId }),
    });
    if (result.ok) dismiss();
    else setError(netCommandError(result.error));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save();
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    } else if (
      event.key === 'Enter' &&
      (event.target === input.current || event.target instanceof HTMLSelectElement)
    ) {
      event.preventDefault();
      if (!event.repeat) save();
    }
  }

  return (
    <CanvasHudAnchor at={at}>
      <form
        className="pcbk-net-form pcbk-net-label-popover"
        role="dialog"
        aria-label={netsEt.netLabel}
        onSubmit={submit}
        onKeyDown={onKeyDown}
      >
        <h2>{netsEt.netLabel}</h2>
        <Field
          label={netsEt.name}
          value={name}
          placeholder={net?.nameSource === 'auto' ? net.name : undefined}
          ref={input}
          onChange={(event) => setName(event.target.value)}
        />
        <label className="bb-field">
          <span className="bb-field__label">{netsEt.role}</span>
          <select
            className="bb-input"
            ref={roleSelect}
            value={roleId === undefined ? currentOption : (roleId ?? '')}
            onChange={(event) => setRoleId(event.target.value || null)}
          >
            <option value="">{netsEt.unavailable}</option>
            {currentRole && (
              <option value={currentOption} disabled>
                {currentRole}
              </option>
            )}
            {roles.map(({ id, kind, label }) => (
              <option key={id} value={id}>
                {focus === 'role' && kind === 'ground'
                  ? netsEt.roleWithKind(netsEt.roleKinds.ground, label)
                  : label}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p className="bb-field__error" role="alert">
            {error}
          </p>
        )}
        <div className="pcbk-net-actions">
          <Button type="button" onClick={dismiss}>
            {netsEt.cancel}
          </Button>
          <Button type="submit" variant="primary">
            {netsEt.save}
          </Button>
        </div>
      </form>
    </CanvasHudAnchor>
  );
}

export function createNetLabelSchematicUi(
  ids: IdGen,
): Pick<
  UiModule,
  'canvasHuds' | 'schematicTools' | 'schematicKeys' | 'schematicContextMenu' | 'onSessionReset'
> {
  const reset = () => useLabelEdit.setState({ edit: null });
  const resetSchematic = () => {
    if (!useLabelEdit.getState().edit?.boardPin) reset();
  };
  const closeSchematic = () => {
    reset();
    useSessionStore.getState().setToolId('select');
  };

  function Hud({
    api,
    snapshot,
    board,
  }: {
    api: Pick<ToolApi, 'execute'>;
    snapshot: Snapshot;
    board: boolean;
  }) {
    const edit = useLabelEdit(({ edit }) => edit);
    if (edit?.sessionId !== snapshot.sessionId || Boolean(edit.boardPin) !== board) return null;
    const target = labelTarget(snapshot, edit.anchor, edit.boardPin);
    return target ? (
      <NetLabelPopover
        key={endKey(edit.anchor)}
        {...target}
        snapshot={snapshot}
        anchor={edit.anchor}
        focus={edit.focus}
        ids={ids}
        api={api}
        close={board ? reset : closeSchematic}
      />
    ) : null;
  }

  function BoardHud({ snapshot }: { snapshot: Snapshot }) {
    const engine = useEngine();
    return <Hud api={engine} snapshot={snapshot} board />;
  }

  return {
    canvasHuds: [{ id: 'nets.board-label', render: (props) => <BoardHud {...props} /> }],
    schematicTools: [
      {
        id: toolId,
        label: netsEt.netLabel,
        icon: 'label',
        group: 'draw',
        create() {
          let down: Vec2 | undefined;
          return {
            id: toolId,
            cursor: 'crosshair',
            onPointerDown({ screen }) {
              down = screen;
            },
            onPointerMove() {},
            onPointerUp({ screen, hit }, api) {
              const click = down && Math.hypot(screen.x - down.x, screen.y - down.y) <= clickRadius;
              down = undefined;
              if (!click) return;
              const anchor = anchorFor(hit?.target ?? hit);
              if (anchor) prepareLabel(api.snapshot(), anchor);
            },
            onKey(event) {
              const { edit } = useLabelEdit.getState();
              if (event.key !== 'Escape' || !edit || edit.boardPin) return false;
              closeSchematic();
              return true;
            },
            hud: (api, snapshot) => <Hud api={api} snapshot={snapshot} board={false} />,
            onCancel() {
              down = undefined;
              resetSchematic();
            },
          };
        },
      },
    ],
    schematicKeys: [
      {
        id: 'nets.labelKey',
        title: netsEt.editNetLabel,
        key: toolKey,
        run() {
          resetSchematic();
          useSessionStore.getState().setToolId(toolId);
          return true;
        },
      },
    ],
    schematicContextMenu: [
      {
        id: 'nets.label',
        appliesTo: ['pin', 'junction'],
        order: 20,
        label: () => netsEt.editNetLabel,
        available: (snapshot, selection) =>
          selection.items.some((item) => {
            const anchor = anchorFor(item);
            return anchor && labelTarget(snapshot, anchor);
          }),
        run(api, selection, _at, target) {
          const anchor = anchorFor(target ?? selection.items[0]);
          if (!anchor || !prepareLabel(api.snapshot(), anchor)) return false;
          useSessionStore.getState().setToolId(toolId);
          return true;
        },
      },
    ],
    onSessionReset: reset,
  };
}
