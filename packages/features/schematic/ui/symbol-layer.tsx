import type { Snapshot } from '@pcbk/contracts';
import type { Vec2 } from '@pcbk/domain';
import {
  schematicSymbol,
  symbolToSchematic,
  SCHEMATIC_GRID_MM,
  snapToSchematicGrid,
} from '@pcbk/domain/schematic';
import type { SymbolId, SymbolPin, SymbolPrim } from '@pcbk/domain/schematic';
import { MONO_ADVANCE_EM, monoLabelHalf, useSessionStore } from '@pcbk/ui';
import type { HitItem, LayerSpec, TranslatePreviewData } from '@pcbk/ui';
import { Fragment, memo } from 'react';
import { schematicEt } from './i18n/et';

type Component = Snapshot['doc']['components'][number];
type DrawnSymbol = {
  id: SymbolId;
  prims: readonly SymbolPrim[];
  pins: readonly (SymbolPin & { nc: boolean })[];
  body: Vec2[];
  label: Vec2;
  textRotation: 0 | 90;
};

const symbolCache = new WeakMap<Component, DrawnSymbol | null>();
const markFontSize = SCHEMATIC_GRID_MM * 0.75;
const markHalfWidth =
  (Array.from(schematicEt.unidentifiedMark).length * MONO_ADVANCE_EM * markFontSize) / 2;
const stroke = { stroke: 'currentColor', strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' };

function drawnSymbol(component: Component): DrawnSymbol | null {
  const cached = symbolCache.get(component);
  if (cached !== undefined) return cached;
  const placement = component.schematic;
  const symbol = placement && schematicSymbol(component);
  if (!placement || !symbol) {
    symbolCache.set(component, null);
    return null;
  }

  const at = (local: Vec2) => symbolToSchematic(placement, local);
  const { min, max } = symbol.bounds;
  const label = at(symbol.label);
  const offset = placement.labelOffset;
  // Keep glyphs unmirrored while their text starts in the same local direction.
  const reverseAnchor = placement.mirror !== placement.rot >= 180;
  const textRotation = placement.rot === 90 || placement.rot === 270 ? 90 : 0;
  const ncPins = new Set(component.pins.filter(({ nc }) => nc).map(({ id }) => id));
  const geometry: DrawnSymbol = {
    id: symbol.id,
    prims: symbol.prims.map((shape) => {
      if (shape.kind === 'line') return { ...shape, points: shape.points.map(at) };
      if (shape.kind !== 'text' || !reverseAnchor || shape.anchor === 'middle') {
        return { ...shape, at: at(shape.at) };
      }
      return { ...shape, at: at(shape.at), anchor: shape.anchor === 'start' ? 'end' : 'start' };
    }),
    pins: symbol.pins.map((pin) => ({
      ...pin,
      end: at(pin.end),
      inner: at(pin.inner),
      nc: ncPins.has(pin.pinId),
    })),
    body: [min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }].map(at),
    label: { x: label.x + (offset?.x ?? 0), y: label.y + (offset?.y ?? 0) },
    textRotation,
  };
  symbolCache.set(component, geometry);
  return geometry;
}

function SymbolPrimitive({ shape, textRotation }: { shape: SymbolPrim; textRotation: number }) {
  switch (shape.kind) {
    case 'line': {
      const Element = shape.closed ? 'polygon' : 'polyline';
      return (
        <Element
          points={shape.points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill={shape.fill ? 'currentColor' : 'none'}
          {...stroke}
        />
      );
    }
    case 'circle':
      return (
        <circle
          cx={shape.at.x}
          cy={shape.at.y}
          r={shape.r}
          fill={shape.fill ? 'currentColor' : 'none'}
          {...stroke}
        />
      );
    case 'text':
      return (
        <text
          x={shape.at.x}
          y={shape.at.y}
          textAnchor={shape.anchor}
          transform={`rotate(${textRotation} ${shape.at.x} ${shape.at.y})`}
          dominantBaseline="central"
          fontSize={shape.size}
          fill="currentColor"
        >
          {shape.text}
        </text>
      );
  }
}

function NcCross({ pinId, end: { x, y } }: { pinId: string; end: Vec2 }) {
  const half = SCHEMATIC_GRID_MM / 4;
  const left = x - half;
  const right = x + half;
  const top = y - half;
  const bottom = y + half;
  return (
    <path
      data-nc-cross={pinId}
      d={`M${left},${top} L${right},${bottom} M${right},${top} L${left},${bottom}`}
      fill="none"
      {...stroke}
    />
  );
}

const SchematicSymbol = memo(function SchematicSymbol({
  component,
  selected,
  dx,
  dy,
}: {
  component: Component;
  selected: boolean;
  dx: number;
  dy: number;
}) {
  const symbol = drawnSymbol(component);
  if (!symbol) return null;
  return (
    <g
      data-component={component.id}
      data-symbol={symbol.id}
      data-selected={selected ? 'true' : undefined}
      transform={dx || dy ? `translate(${dx} ${dy})` : undefined}
      opacity={component.dnp ? 0.4 : undefined}
      color={selected ? 'var(--accent)' : 'var(--ink)'}
    >
      {symbol.prims.map((shape, index) => (
        <SymbolPrimitive key={index} shape={shape} textRotation={symbol.textRotation} />
      ))}
      {symbol.pins.map(({ pinId, end, inner, nc }) => (
        <Fragment key={pinId}>
          <line data-pin={pinId} x1={end.x} y1={end.y} x2={inner.x} y2={inner.y} {...stroke} />
          {nc && <NcCross pinId={pinId} end={end} />}
        </Fragment>
      ))}
      <text
        x={symbol.label.x}
        y={symbol.label.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={SCHEMATIC_GRID_MM}
        fill="currentColor"
      >
        {component.dnp ? (
          <tspan textDecoration="line-through">{component.ref}</tspan>
        ) : (
          component.ref
        )}
        {!component.identified && (
          <tspan fontSize={markFontSize}>{schematicEt.unidentifiedMark}</tspan>
        )}
      </text>
    </g>
  );
});

function SchematicSymbols({
  snapshot,
  preview,
}: Pick<Parameters<LayerSpec['render']>[0], 'snapshot' | 'preview'>) {
  const translation = preview?.owner === 'select' ? (preview.data as TranslatePreviewData) : null;
  const moved = new Set(
    translation?.items.filter(({ kind }) => kind === 'component').map(({ id }) => id),
  );
  const selection = useSessionStore((state) => state.selection);
  const selected = new Set(
    selection.items.filter(({ kind }) => kind === 'component').map(({ id }) => id),
  );

  return (
    <g data-layer="schematic.symbols" pointerEvents="none" fontFamily="var(--f-mono)">
      {snapshot.doc.components.map((component) => {
        const at = component.schematic?.at;
        if (!at) return null;
        const previewAt =
          translation && moved.has(component.id)
            ? snapToSchematicGrid({ x: at.x + translation.dx, y: at.y + translation.dy })
            : at;
        return (
          <SchematicSymbol
            key={component.id}
            component={component}
            selected={selected.has(component.id)}
            dx={previewAt.x - at.x}
            dy={previewAt.y - at.y}
          />
        );
      })}
    </g>
  );
}

export const symbolLayer: LayerSpec = {
  id: 'schematic.symbols',
  z: 10,
  previewOwners: ['select'],
  render: ({ snapshot, preview }) => <SchematicSymbols snapshot={snapshot} preview={preview} />,
  hits: (snapshot, zoom) => {
    const hits: HitItem[] = [];
    for (const component of snapshot.doc.components) {
      const geometry = drawnSymbol(component);
      if (!geometry) continue;
      const half = monoLabelHalf(component.ref, SCHEMATIC_GRID_MM, zoom, 0);
      if (!component.identified) half.x += markHalfWidth;
      hits.push(
        {
          kind: 'component',
          id: component.id,
          priority: 0,
          shape: { type: 'area', polygon: geometry.body },
        },
        {
          kind: 'component',
          id: component.id,
          priority: 1,
          shape: {
            type: 'rect',
            at: geometry.label,
            half,
            angleDeg: 0,
          },
        },
      );
      for (const { pinId, end } of geometry.pins) {
        hits.push({
          kind: 'pin',
          id: pinId,
          componentId: component.id,
          priority: 2,
          shape: { type: 'point', at: end, r: 1 },
        });
      }
    }
    return hits;
  },
};
