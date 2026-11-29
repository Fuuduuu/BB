// @vitest-environment jsdom
import { newBoardDoc } from '@pcbk/domain';
import type { Component, Vec2 } from '@pcbk/domain';
import { endKey, schematicEndpoints } from '@pcbk/domain/rules';
import { snapToSchematicGrid } from '@pcbk/domain/schematic';
import { useSessionStore } from '@pcbk/ui';
import { expect, test } from 'vitest';
import { mountSchematicMeasure } from '../../measurements/__tests__/schematic-workspace';

function chip(id: string, ref: string, at: Vec2): Component {
  return {
    id,
    ref,
    kind: 'ic',
    marking: '',
    value: '',
    note: '',
    identified: true,
    dnp: false,
    pins: ['1', '2'].map((pin) => ({ id: pin, uid: `pin_${id}_${pin}`, nc: false })),
    schematic: { symbol: 'box', at, rot: 0, mirror: false },
  };
}

const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
const subtract = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });

function translationOf(element: Element | null): Vec2 | undefined {
  const translation = /^translate\((\S+) ([^)]+)\)/u.exec(element?.getAttribute('transform') ?? '');
  return translation ? { x: Number(translation[1]), y: Number(translation[2]) } : undefined;
}

test('schematic_net_labels_follow_pin_and_junction_drag_preview', async () => {
  const doc = newBoardDoc('Sünteetiline sildi lohistus');
  const componentAt = { x: 83.2, y: 92.37 };
  const junctionAt = { x: 178.31, y: 82.17 };
  const pin = { pin: { c: 'cmp_drag', p: '1' } };
  const still = { pin: { c: 'cmp_still', p: '1' } };
  const junction = { junction: 'jun_drag' };
  const joint = { junction: 'jun_ref' };
  doc.components.push(
    chip(pin.pin.c, 'U1', componentAt),
    chip(still.pin.c, 'U2', { x: 126, y: 150 }),
  );
  doc.junctions.push(
    { id: junction.junction, schematic: { at: junctionAt } },
    { id: joint.junction, schematic: { at: { x: 218, y: junctionAt.y } } },
  );
  doc.connections.push(
    { id: 'con_air', a: pin, b: still, basis: 'assumed' },
    { id: 'con_power', a: junction, b: joint, basis: 'assumed', schematic: { waypoints: [] } },
  );
  doc.netLabels.push(
    { id: 'lbl_moving', anchor: pin, name: 'Maa', roleId: 'rol_gnd', source: 'user' },
    { id: 'lbl_still', anchor: still, name: 'Paigal', source: 'user' },
    { id: 'lbl_joint', anchor: junction, name: 'Pinge', roleId: 'rol_5v', source: 'user' },
  );
  const { engine, engineHost, getSvg, pointer, key } = await mountSchematicMeasure(doc);
  const group = (anchor: string) => getSvg().querySelector(`[data-net-anchor="${anchor}"]`)!;
  const namedPosition = (anchor: string, label: string) => {
    const text = group(anchor).querySelector(`[data-net-label="${label}"]`)!.parentElement!;
    return { x: Number(text.getAttribute('x')), y: Number(text.getAttribute('y')) };
  };
  const pinPosition = () => {
    const line = getSvg().querySelector(`[data-component="${pin.pin.c}"] line[data-pin="1"]`)!;
    const at = { x: Number(line.getAttribute('x1')), y: Number(line.getAttribute('y1')) };
    const shift = translationOf(line.parentElement);
    return shift ? add(at, shift) : at;
  };
  const junctionPosition = () => {
    const circle = getSvg().querySelector(`circle[data-junction="${junction.junction}"]`)!;
    return { x: Number(circle.getAttribute('cx')), y: Number(circle.getAttribute('cy')) };
  };

  const at = schematicEndpoints(doc).get(endKey(pin))!;
  const movement = { x: 13.09, y: 8.91 };
  for (const moving of [
    {
      anchor: endKey(pin),
      label: 'lbl_moving',
      marker: 'ground',
      start: componentAt,
      position: pinPosition,
      original: at,
      owner: 'select',
      command: 'items.translate',
    },
    {
      anchor: endKey(junction),
      label: 'lbl_joint',
      marker: 'power',
      start: junctionAt,
      position: junctionPosition,
      original: junctionAt,
      owner: 'connections.schematicJunction',
      command: 'connections.moveSchematicJunction',
    },
  ]) {
    const before = engine.snapshot().doc;
    const stationary = group(endKey(still)).outerHTML;
    const from = namedPosition(moving.anchor, moving.label);
    const drop = add(moving.start, movement);
    const snapped = snapToSchematicGrid(drop);
    const offset = subtract(snapped, moving.start);
    const movedAnchor = add(moving.original, offset);

    function assertAnchor(position: Vec2, label: Vec2) {
      const at = moving.position();
      expect(at.x).toBeCloseTo(position.x, 8);
      expect(at.y).toBeCloseTo(position.y, 8);
      const nameAt = namedPosition(moving.anchor, moving.label);
      expect.soft(nameAt.x, `${moving.label} x`).toBeCloseTo(label.x, 8);
      expect.soft(nameAt.y, `${moving.label} y`).toBeCloseTo(label.y, 8);
      expect.soft(group(moving.anchor).getAttribute('data-net-symbol')).toBe(moving.marker);
      const markAt = translationOf(group(moving.anchor).querySelector('path'));
      expect.soft(markAt?.x, `${moving.marker} ${moving.anchor} x`).toBeCloseTo(position.x, 8);
      expect.soft(markAt?.y, `${moving.marker} ${moving.anchor} y`).toBeCloseTo(position.y, 8);
      expect(group(endKey(still)).outerHTML).toBe(stationary);
    }

    function drag() {
      pointer('pointerdown', moving.start);
      pointer('pointermove', drop);
      expect(useSessionStore.getState().preview?.owner).toBe(moving.owner);
      expect(engine.snapshot().doc).toBe(before);
      expect(engineHost.drainJournal()).toEqual([]);
      assertAnchor(movedAnchor, add(from, offset));
    }

    drag();
    key('Escape');
    pointer('pointerup', drop);
    assertAnchor(moving.original, from);
    expect(engine.snapshot().doc).toBe(before);
    expect(engineHost.drainJournal()).toEqual([]);

    drag();
    pointer('pointerup', drop);
    assertAnchor(movedAnchor, add(from, offset));
    expect(engineHost.drainJournal().map(({ commandId }) => commandId)).toEqual([moving.command]);
    key('z', { ctrlKey: true });
    assertAnchor(moving.original, from);
    expect(engine.snapshot().doc).toEqual({ ...before, rev: before.rev + 2 });
    expect(engineHost.drainJournal().map(({ kind }) => kind)).toEqual(['undo']);
  }
});
