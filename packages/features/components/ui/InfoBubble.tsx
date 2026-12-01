import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import { boardPads, bodyOutline } from '@pcbk/domain/geometry';
import { SCHEMATIC_GRID_MM, schematicSymbol, symbolToSchematic } from '@pcbk/domain/schematic';
import { CanvasHudAnchor, useCanvasHover, useSessionStore, useViewStore } from '@pcbk/ui';
import type { SelectionItem } from '@pcbk/ui';
import { selectComponent } from '../contract';
import { infoBubbleEt } from './i18n/et';
import { footprintName } from './placement';

const maxPinRows = 12;
const hoverDelayMs = 500;
type Space = 'board' | 'schematic';
type Component = Snapshot['doc']['components'][number];
export type ComponentPinReading = (snapshot: Snapshot, pinUid: string) => string | undefined;
type Bounds = { min: Vec2; max: Vec2 };

function boundsOf(points: readonly Vec2[], center: Vec2): Bounds {
  const min = { ...center };
  const max = { ...center };
  for (const { x, y } of points) {
    min.x = Math.min(min.x, x);
    min.y = Math.min(min.y, y);
    max.x = Math.max(max.x, x);
    max.y = Math.max(max.y, y);
  }
  return { min, max };
}

function schematicBounds(component: Component): Bounds | null {
  const placement = component.schematic;
  const symbol = placement && schematicSymbol(component);
  if (!placement || !symbol) return null;
  const { min, max } = symbol.bounds;
  const corners = [min, { x: min.x, y: max.y }, max, { x: max.x, y: min.y }];
  const points = corners.map((point) => symbolToSchematic(placement, point));
  const ncPins = new Set(component.pins.filter(({ nc }) => nc).map(({ id }) => id));
  const ncHalf = SCHEMATIC_GRID_MM / 4;
  for (const { pinId, end } of symbol.pins) {
    const at = symbolToSchematic(placement, end);
    points.push(at);
    if (ncPins.has(pinId)) {
      // NC arms extend from the transformed pin end by a quarter grid step on each axis.
      points.push({ x: at.x - ncHalf, y: at.y - ncHalf }, { x: at.x + ncHalf, y: at.y + ncHalf });
    }
  }
  return boundsOf(points, points[0]!);
}

function boardBounds(component: Component, pxPerMm: number, zoom: number): Bounds | null {
  const { board, pins } = component;
  if (!board) return null;
  const points = bodyOutline(board, pxPerMm);
  for (const { at, angleDeg, halfPx, shape } of boardPads(
    board,
    pins.map(({ id }) => id),
    pxPerMm,
  )) {
    // Enclose the visible pad with the same minimum size and rounding as its marker.
    const half = { x: Math.max(halfPx.x, 2.5 / zoom), y: Math.max(halfPx.y, 2.5 / zoom) };
    const angle = (angleDeg * Math.PI) / 180;
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const corner = Math.min(half.x, half.y) * (shape === 'oval' ? 1 : 0.4);
    const extent = (a: number, b: number) =>
      shape === 'circle'
        ? Math.hypot(a * half.x, b * half.y)
        : a * (half.x - corner) + b * (half.y - corner) + corner;
    const dx = extent(cos, sin);
    const dy = extent(sin, cos);
    points.push({ x: at.x - dx, y: at.y - dy }, { x: at.x + dx, y: at.y + dy });
  }
  return boundsOf(points, board.center);
}

function componentIdOf(item: SelectionItem | null | undefined): string | undefined {
  if (item?.kind === 'component') return item.id;
  if (item?.kind === 'pin') return item.componentId;
  return undefined;
}

const panelStyle: CSSProperties = {
  width: 260,
  maxWidth: '100%',
  boxSizing: 'border-box',
  padding: '10px 12px 8px',
  pointerEvents: 'none',
  border: '1px solid var(--line)',
  borderRadius: 8,
  boxShadow: 'var(--shadow)',
  background: 'var(--panel)',
  color: 'var(--ink)',
  fontFamily: 'var(--f-ui)',
  fontSize: 12,
  fontVariantNumeric: 'tabular-nums',
  overflowWrap: 'anywhere',
};
const cell = { padding: '3px 5px', textAlign: 'left' } as const;

type PanelProps = {
  component: Component;
  bounds: Bounds;
  selectedPinId?: string;
  reading(pinUid: string): string | undefined;
};

function BubblePanel({ component, bounds, selectedPinId, reading }: PanelProps) {
  const { ref, value, marking, board, pins } = component;
  const at = { x: (bounds.min.x + bounds.max.x) / 2, y: (bounds.min.y + bounds.max.y) / 2 };
  const visiblePins = pins.slice(0, maxPinRows);
  if (selectedPinId && !visiblePins.some(({ id }) => id === selectedPinId)) {
    const selectedPin = pins.find(({ id }) => id === selectedPinId);
    if (selectedPin) visiblePins[maxPinRows - 1] = selectedPin;
  }
  return (
    <CanvasHudAnchor at={at} avoid={bounds} pointerEvents="none">
      <section data-component-info-bubble="" role="tooltip" aria-label={ref} style={panelStyle}>
        <header
          style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 8px', alignItems: 'baseline' }}
        >
          <strong style={{ fontFamily: 'var(--f-mono)', fontWeight: 600 }}>{ref}</strong>
          {value && <span>{value}</span>}
        </header>
        {(marking || board) && (
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'max-content minmax(0, 1fr)',
              gap: '3px 8px',
              margin: '6px 0 0',
            }}
          >
            {marking && (
              <>
                <dt style={{ color: 'var(--ink-2)' }}>{infoBubbleEt.marking}</dt>
                <dd style={{ margin: 0 }}>{marking}</dd>
              </>
            )}
            {board && (
              <>
                <dt style={{ color: 'var(--ink-2)' }}>{infoBubbleEt.footprint}</dt>
                <dd style={{ margin: 0 }}>{footprintName(board.footprint)}</dd>
              </>
            )}
          </dl>
        )}
        <table style={{ borderCollapse: 'collapse', width: '100%', marginTop: 8 }}>
          <thead style={{ color: 'var(--ink-2)', borderBlock: '1px solid var(--line)' }}>
            <tr>
              {[infoBubbleEt.pin, infoBubbleEt.name, infoBubbleEt.reading].map((title) => (
                <th key={title} scope="col" style={cell}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiblePins.map(({ id, uid, name, nc }) => (
              <tr
                key={uid}
                style={id === selectedPinId ? { backgroundColor: 'var(--sel-fill)' } : undefined}
              >
                <td style={{ ...cell, fontFamily: 'var(--f-mono)' }}>{id}</td>
                <td style={cell}>{name}</td>
                <td style={{ ...cell, color: nc ? 'var(--ink-3)' : 'var(--ink)' }}>
                  {nc ? infoBubbleEt.nc : reading(uid)}
                </td>
              </tr>
            ))}
            {pins.length > maxPinRows && (
              <tr>
                <td colSpan={3} style={{ ...cell, color: 'var(--ink-2)' }}>
                  {infoBubbleEt.morePins(pins.length - maxPinRows)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </CanvasHudAnchor>
  );
}

function HoveredBubble(props: PanelProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), hoverDelayMs);
    return () => clearTimeout(timer);
  }, []);
  return open ? <BubblePanel {...props} /> : null;
}

export function InfoBubble({
  snapshot,
  space,
  pinReading,
}: {
  snapshot: Snapshot;
  space: Space;
  pinReading?: ComponentPinReading;
}) {
  const selection = useSessionStore(({ selection }) => selection.items);
  const isPreviewing = useSessionStore(({ preview }) => preview !== null);
  const zoom = useViewStore(({ boardView }) => (space === 'board' ? boardView.zoom : 1));
  const selectedItem = selection.length === 1 ? selection[0] : undefined;
  const selectedId = componentIdOf(selectedItem);
  const hoveredId = useCanvasHover((hover) =>
    !selectedId && !isPreviewing && hover.space === space ? componentIdOf(hover.item) : undefined,
  );
  const id = selectedId ?? hoveredId;
  if (isPreviewing || !id) return null;
  const component = selectComponent(snapshot, id);
  if (!component) return null;
  const bounds =
    space === 'board'
      ? boardBounds(component, snapshot.doc.scale.pxPerMm, zoom)
      : schematicBounds(component);
  if (!bounds) return null;

  const props: PanelProps = {
    component,
    bounds,
    selectedPinId: selectedItem?.kind === 'pin' ? selectedItem.id : undefined,
    reading: (pinUid) => pinReading?.(snapshot, pinUid),
  };
  return selectedId ? (
    <BubblePanel {...props} />
  ) : (
    <HoveredBubble key={`${snapshot.sessionId}:${id}`} {...props} />
  );
}
