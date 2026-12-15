import { useSnapshot } from '@pcbk/client';
import type { Snapshot } from '@pcbk/contracts';
import type { EndRef } from '@pcbk/domain';
import { endKey } from '@pcbk/domain/rules';
import type { Selection } from '@pcbk/ui';
import { connectionsEt } from './i18n/et';
import type { ConnectionNetInfo } from './trace-labels-layer';

export function endLabel({ doc }: Snapshot, end: EndRef): string | null {
  if ('junction' in end) return connectionsEt.junctionEnd;
  const component = doc.components.find(({ id }) => id === end.pin.c);
  const pin = component?.pins.find(({ id }) => id === end.pin.p);
  if (!component || !pin) return null;
  const { name, id } = pin;
  const label = `${component.ref}.${name || id}`;
  const duplicate = name && component.pins.some((other) => other.id !== id && other.name === name);
  return duplicate ? `${label} (${id})` : label;
}

export function ConnectionProperties({
  selection,
  netInfo,
}: {
  selection: Selection;
  netInfo: ConnectionNetInfo;
}) {
  const snapshot = useSnapshot((current) => current);
  const [item] = selection.items;
  if (selection.items.length !== 1 || item?.kind !== 'connection') return null;
  const connection = snapshot.doc.connections.find(({ id }) => id === item.id);
  if (!connection) return null;
  const from = endLabel(snapshot, connection.a);
  const to = endLabel(snapshot, connection.b);
  if (from === null || to === null) return null;

  const name = netInfo(snapshot, endKey(connection.a))?.name;
  const { board, basis } = connection;
  const level = snapshot.derived.connectionLevels?.[connection.id];
  const drawing = board
    ? {
        title:
          board.kind === 'wire'
            ? connectionsEt.traceWire
            : board.layer === 'top'
              ? connectionsEt.traceTop
              : connectionsEt.traceBottom,
        width: connectionsEt.traceLength(board.widthMm),
      }
    : undefined;

  return (
    <section>
      <p className="bb-mono">{`${from} → ${to}`}</p>
      <p>{basis === 'visual' ? connectionsEt.basisVisual : connectionsEt.basisAssumed}</p>
      {name !== undefined && <p>{connectionsEt.networkLabel(name)}</p>}
      {drawing && <p>{`${drawing.title} · ${drawing.width}`}</p>}
      {level?.level === 'measured' && <p>{connectionsEt.measured}</p>}
      {level?.noContinuity && (
        <p
          role="alert"
          style={{
            color: 'var(--danger)',
            border: '1px solid var(--danger)',
            borderRadius: 7,
            padding: 8,
          }}
        >
          {connectionsEt.noContinuity}
        </p>
      )}
    </section>
  );
}
