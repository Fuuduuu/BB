import type { IdGen, Snapshot } from '@pcbk/contracts';
import type { EndRef, Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { Button, CanvasHudAnchor, Field, useSessionStore } from '@pcbk/ui';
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

function anchorFor(item?: SelectionItem): EndRef | undefined {
  if (item?.kind === 'pin' && item.componentId) {
    return { pin: { c: item.componentId, p: item.id } };
  }
  if (item?.kind === 'junction') return { junction: item.id };
}

function labelTarget(snapshot: Snapshot, anchor: EndRef) {
  const member = endKey(anchor);
  const at = schematicEndpoints(snapshot.doc, [anchor]).get(member);
  if (!at) return;
  // The net list omits isolated, unlabeled pins even though they can receive a label.
  return { at, net: netInfo(snapshot, member) };
}

type LabelTarget = NonNullable<ReturnType<typeof labelTarget>>;

type NetLabelPopoverProps = LabelTarget & {
  snapshot: Snapshot;
  anchor: EndRef;
  ids: IdGen;
  api: ToolApi;
  close(): void;
};

function NetLabelPopover({ at, net, snapshot, anchor, ids, api, close }: NetLabelPopoverProps) {
  const [name, setName] = useState(net && net.nameSource !== 'auto' ? net.name : '');
  const roles = snapshot.doc.roles;
  const initialRole = net?.roleId;
  const missingRole = initialRole && !roles.some(({ id }) => id === initialRole);
  const currentRole = net?.roleConflict
    ? netsEt.conflict
    : missingRole
      ? roleLabel(roles, initialRole)
      : undefined;
  const [roleId, setRoleId] = useState<string | null | undefined>(
    currentRole ? undefined : (initialRole ?? null),
  );
  let currentOption = 'current-role';
  while (currentRole && roles.some(({ id }) => id === currentOption)) currentOption += '-';
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const formerFocus = useRef<HTMLElement | SVGElement | null>(null);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement || active instanceof SVGElement) formerFocus.current = active;
    input.current?.focus({ preventScroll: true });
  }, [anchor]);

  function dismiss() {
    close();
    formerFocus.current?.focus({ preventScroll: true });
  }

  function save() {
    const result = api.execute('nets.assign', {
      anchor,
      labelId: ids.newId('lbl'),
      name,
      ...(roleId !== undefined && { roleId }),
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
            value={roleId === undefined ? currentOption : (roleId ?? '')}
            onChange={(event) => setRoleId(event.target.value || null)}
          >
            <option value="">{netsEt.unavailable}</option>
            {currentRole && (
              <option value={currentOption} disabled>
                {currentRole}
              </option>
            )}
            {roles.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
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
): Pick<UiModule, 'schematicTools' | 'schematicKeys' | 'schematicContextMenu' | 'onSessionReset'> {
  const useAnchor = create<{ anchor: EndRef | null }>(() => ({ anchor: null }));
  const reset = () => useAnchor.setState({ anchor: null });
  const close = () => {
    reset();
    useSessionStore.getState().setToolId('select');
  };

  function Hud({ api, snapshot }: { api: ToolApi; snapshot: Snapshot }) {
    const anchor = useAnchor(({ anchor }) => anchor);
    const target = anchor && labelTarget(snapshot, anchor);
    return anchor && target ? (
      <NetLabelPopover
        key={endKey(anchor)}
        {...target}
        snapshot={snapshot}
        anchor={anchor}
        ids={ids}
        api={api}
        close={close}
      />
    ) : null;
  }

  return {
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
              if (anchor && labelTarget(api.snapshot(), anchor)) useAnchor.setState({ anchor });
            },
            onKey(event) {
              if (event.key !== 'Escape' || !useAnchor.getState().anchor) return false;
              close();
              return true;
            },
            hud: (api, snapshot) => <Hud api={api} snapshot={snapshot} />,
            onCancel() {
              down = undefined;
              reset();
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
          reset();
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
          if (!anchor || !labelTarget(api.snapshot(), anchor)) return false;
          useAnchor.setState({ anchor });
          useSessionStore.getState().setToolId(toolId);
          return true;
        },
      },
    ],
    onSessionReset: reset,
  };
}
