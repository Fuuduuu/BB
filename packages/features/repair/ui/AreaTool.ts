import { createElement, type ChangeEvent, type PointerEvent } from 'react';
import type { IdGen } from '@pcbk/contracts';
import type { DamageArea } from '@pcbk/domain';
import type { CanvasPointer, CanvasTool, ToolSpec } from '@pcbk/ui';
import { repairEt } from './i18n/et';

export const AREA_TOOL_ID = 'repair.area';
export type AreaDraft = Omit<DamageArea, 'id' | 'text'>;

function draggedArea(
  start: CanvasPointer,
  end: CanvasPointer,
  pxPerMm: number,
  shape: DamageArea['shape'],
): AreaDraft | undefined {
  if (Math.hypot(end.screen.x - start.screen.x, end.screen.y - start.screen.y) < 4) return;
  const { world: a } = start;
  const { world: b } = end;
  if (a.x === b.x || a.y === b.y) return;
  return {
    x: Math.min(a.x, b.x) / pxPerMm,
    y: Math.min(a.y, b.y) / pxPerMm,
    w: Math.abs(a.x - b.x) / pxPerMm,
    h: Math.abs(a.y - b.y) / pxPerMm,
    shape,
  };
}

const stopPointer = (event: PointerEvent) => event.stopPropagation();

function createAreaTool(ids: IdGen): CanvasTool {
  let shape: DamageArea['shape'] = 'rect';
  let start: CanvasPointer | undefined;
  return {
    id: AREA_TOOL_ID,
    cursor: 'crosshair',
    onPointerDown(event) {
      start = event;
    },
    onPointerMove(event, api) {
      if (!start) return;
      const area = draggedArea(start, event, api.snapshot().doc.scale.pxPerMm, shape);
      api.setPreview(area ? { owner: AREA_TOOL_ID, data: area } : null);
    },
    onPointerUp(event, api) {
      if (!start) return;
      const area = draggedArea(start, event, api.snapshot().doc.scale.pxPerMm, shape);
      start = undefined;
      api.setPreview(null);
      if (!area) return;
      const id = ids.newId('are');
      if (api.execute('areas.add', { id, ...area, text: '' }).ok) {
        api.select({ items: [{ kind: 'area', id }] });
      }
    },
    onCancel(api) {
      start = undefined;
      api.setPreview(null);
    },
    hud: () =>
      createElement(
        'div',
        {
          className: 'pcbk-area-hud',
          role: 'group',
          'aria-label': repairEt.areaTool,
          onPointerDown: stopPointer,
          onPointerMove: stopPointer,
          onPointerUp: stopPointer,
        },
        createElement(
          'select',
          {
            className: 'bb-input',
            'aria-label': repairEt.shape,
            defaultValue: shape,
            onChange(event: ChangeEvent<HTMLSelectElement>) {
              shape = event.currentTarget.value === 'ellipse' ? 'ellipse' : 'rect';
            },
          },
          createElement('option', { value: 'rect' }, repairEt.shapes.rect),
          createElement('option', { value: 'ellipse' }, repairEt.shapes.ellipse),
        ),
      ),
  };
}

export function areaToolSpec(ids: IdGen): ToolSpec {
  return {
    id: AREA_TOOL_ID,
    label: repairEt.areaTool,
    key: 'X',
    group: 'draw',
    icon: 'area',
    create: () => createAreaTool(ids),
  };
}
