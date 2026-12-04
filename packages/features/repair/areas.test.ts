import { newBoardDoc, type DamageArea } from '@pcbk/domain';
import { expect, test } from 'vitest';
import { setupWithAllFeatures } from '../__tests__/helpers';
import { RESERVED_FIELDS } from '../engine';

test('areas_commands_add_update_remove', () => {
  const { engine } = setupWithAllFeatures(newBoardDoc('Sünteetiline alade proov'));
  const areas = () => engine.snapshot().doc.areas;
  const area: DamageArea = { id: 'are_burnt', shape: 'rect', x: 8, y: 4, w: 12, h: 6, text: '' };
  const labelled = { ...area, text: 'põlenud' };
  const ellipse = { ...labelled, shape: 'ellipse' };

  expect(engine.execute('areas.add', area)).toMatchObject({ ok: true });
  expect(areas()).toEqual([area]);
  expect(RESERVED_FIELDS).not.toContain('areas');
  expect(engine.execute('areas.update', { id: area.id, text: 'põlenud' })).toMatchObject({
    ok: true,
  });
  expect(areas()).toEqual([labelled]);
  expect(engine.execute('areas.update', { id: area.id, shape: 'ellipse' })).toMatchObject({
    ok: true,
  });
  expect(areas()).toEqual([ellipse]);
  expect(engine.execute('areas.remove', { id: area.id })).toMatchObject({ ok: true });
  expect(areas()).toEqual([]);

  const before = engine.snapshot();
  for (const command of ['areas.update', 'areas.remove'] as const) {
    expect(engine.execute(command, { id: 'are_missing' })).toEqual({
      ok: false,
      error: { code: 'not_found', id: 'are_missing' },
    });
    expect(engine.snapshot()).toBe(before);
  }
  for (const expected of [[ellipse], [labelled], [area], []]) {
    expect(engine.undo()).toMatchObject({ ok: true });
    expect(areas()).toEqual(expected);
  }
  expect(engine.snapshot().history.canUndo).toBe(false);
});
