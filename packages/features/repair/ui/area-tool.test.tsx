// @vitest-environment jsdom
import { act, fireEvent, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { useSessionStore } from '@pcbk/ui';
import { mountMeasurements, openSelected, pointer } from '../../measurements/__tests__/workspace';

test('area_tool_draws_rect_and_ellipse', () => {
  const { engine, svg } = mountMeasurements({ seed: (doc) => (doc.scale.pxPerMm = 10) });
  fireEvent.keyDown(svg, { key: 'x' });
  const hud = within(screen.getByRole('group', { name: 'Märgi ala' }));
  const shapes = hud.getByRole('combobox', { name: 'Kuju' });
  expect(shapes).toHaveProperty('value', 'rect');

  const areas = () => engine.snapshot().doc.areas;
  const initial = engine.snapshot().doc;
  pointer(svg, 'pointerdown', 320, 250);
  pointer(svg, 'pointermove', 220, 200);
  expect(svg.querySelector('rect[data-area-preview]')?.getAttribute('width')).toBe('100');
  expect(engine.snapshot().doc).toBe(initial);
  pointer(svg, 'pointerup', 220, 200);
  expect(areas()).toEqual([
    { id: expect.any(String), x: 22, y: 20, w: 10, h: 5, shape: 'rect', text: '' },
  ]);
  expect(svg.querySelector('[data-area-preview]')).toBeNull();
  expect(useSessionStore.getState().selection.items).toEqual([
    { kind: 'area', id: areas()[0]!.id },
  ]);

  fireEvent.change(shapes, { target: { value: 'ellipse' } });
  pointer(svg, 'pointerdown', 450, 180);
  pointer(svg, 'pointermove', 490, 260);
  expect(svg.querySelector('ellipse[data-area-preview]')?.getAttribute('cy')).toBe('220');
  pointer(svg, 'pointerup', 490, 260);
  expect(areas()[1]).toEqual({
    id: expect.any(String),
    shape: 'ellipse',
    x: 45,
    y: 18,
    w: 4,
    h: 8,
    text: '',
  });
  expect(useSessionStore.getState().selection.items).toEqual([
    { kind: 'area', id: areas()[1]!.id },
  ]);
  expect(svg.querySelector('ellipse[data-area]')?.getAttribute('rx')).toBe('20');

  const completed = engine.snapshot().doc;
  pointer(svg, 'pointerdown', 300, 360);
  pointer(svg, 'pointerup', 303, 362);
  expect(engine.snapshot().doc).toBe(completed);
  pointer(svg, 'pointerdown', 310, 315);
  pointer(svg, 'pointermove', 340, 378);
  fireEvent.keyDown(svg, { key: 'Escape' });
  pointer(svg, 'pointerup', 340, 378);
  expect(svg.querySelector('[data-area-preview]')).toBeNull();
  expect(engine.snapshot().doc).toBe(completed);
});

test('area_section_edits_text_shape_and_removes', () => {
  const { engine, host, svg } = mountMeasurements({
    seed(doc) {
      doc.areas.push({ id: 'are_1', shape: 'rect', x: 30, y: 20, w: 12, h: 8, text: '' });
    },
  });
  const click = (x: number, y: number) => {
    pointer(svg, 'pointerdown', x, y);
    pointer(svg, 'pointerup', x, y);
  };
  click(360, 240);
  const selected = [{ kind: 'area', id: 'are_1' }];
  expect(useSessionStore.getState().selection.items).toEqual(selected);
  openSelected();
  const props = () => within(screen.getByRole('tabpanel', { name: 'Valitud' }));
  const note = props().getByRole('textbox', { name: 'Märkus' });
  fireEvent.change(note, { target: { value: 'põlenud' } });
  fireEvent.keyDown(note, { key: 'Enter' });
  fireEvent.blur(note);
  expect(host.drainJournal().map(({ commandId }) => commandId)).toEqual(['areas.update']);
  expect(engine.snapshot().doc.areas[0]?.text).toBe('põlenud');
  fireEvent.change(note, { target: { value: 'kriim' } });
  fireEvent.blur(note);
  expect(engine.snapshot().doc.areas[0]?.text).toBe('kriim');
  fireEvent.change(props().getByRole('combobox', { name: 'Kuju' }), {
    target: { value: 'ellipse' },
  });
  expect(engine.snapshot().doc.areas[0]?.shape).toBe('ellipse');

  click(301, 201);
  expect(useSessionStore.getState().selection.items).toEqual([]);
  click(360, 240);
  expect(useSessionStore.getState().selection.items).toEqual(selected);
  const before = engine.snapshot().doc;
  pointer(svg, 'pointerdown', 360, 240);
  pointer(svg, 'pointermove', 380, 250);
  pointer(svg, 'pointerup', 380, 250);
  fireEvent.keyDown(svg, { key: 'Delete' });
  expect(engine.snapshot().doc).toBe(before);

  fireEvent.click(props().getByRole('button', { name: 'Eemalda ala' }));
  expect(engine.snapshot().doc.areas).toEqual([]);
  act(() => {
    expect(engine.undo().ok).toBe(true);
  });
  expect(engine.snapshot().doc.areas).toEqual(before.areas);
  fireEvent.contextMenu(svg, { button: 2, clientX: 360, clientY: 240 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Eemalda ala' }));
  expect(engine.snapshot().doc.areas).toEqual([]);
});
