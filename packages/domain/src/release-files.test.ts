import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { validateDocument } from '../../engine/src/invariants';
import { migrateDoc } from './migrations';
import { BoardDocSchema } from './model/board';
import { SCHEMATIC_GRID_MM, schematicSymbol } from './schematic';

test('all_release_pcbk_documents_migrate_and_validate', () => {
  const directory = fileURLToPath(
    new URL('../../../apps/desktop/src-tauri/tests/fixtures/', import.meta.url),
  );
  const files = readdirSync(directory, { recursive: true, encoding: 'utf8' }).filter((file) =>
    file.endsWith('.pcbk'),
  );
  expect(files.length, directory).toBeGreaterThan(0);

  for (const file of files) {
    expect(() => {
      const db = new DatabaseSync(join(directory, file), { readOnly: true });
      try {
        const row = db.prepare('SELECT json, rev FROM document WHERE id = 1').get();
        if (typeof row?.json !== 'string') throw new Error('Missing document row or JSON');
        const raw = JSON.parse(row.json) as { format_version: number; rev: number };
        expect(raw.rev).toBe(row.rev);
        const migrated = migrateDoc(raw, raw.format_version);
        validateDocument(BoardDocSchema.parse(migrated));
      } finally {
        db.close();
      }
    }, file).not.toThrow();
  }
});

test('every_release_document_migrates_and_validates', () => {
  const directory = new URL('./__fixtures__/releases/', import.meta.url);
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.document.json'))
    .sort();
  expect(files.length, 'At least one release document fixture is required').toBeGreaterThan(0);

  for (const file of files) {
    const raw = JSON.parse(readFileSync(new URL(file, directory), 'utf8')) as {
      format_version: number;
    };
    const migrated = migrateDoc(raw, raw.format_version);
    const parsed = BoardDocSchema.parse(migrated);
    const doc = validateDocument(parsed);

    expect(
      doc.components.find((component) => component.ref === 'R1'),
      file,
    ).toBeDefined();
    const u1 = doc.components.find((component) => component.ref === 'U1');
    expect(u1, file).toBeDefined();
    expect(u1?.pins.find((pin) => pin.id === '3')?.name, file).toBe('FB');
    expect(u1?.pins.find((pin) => pin.id === '8')?.nc, file).toBe(true);
  }
});

test('release_documents_v060_v070_keep_their_content', () => {
  function loadRelease(version: string) {
    const file = new URL(`./__fixtures__/releases/${version}.document.json`, import.meta.url);
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { format_version: number };
    const migrated = migrateDoc(raw, raw.format_version);
    return validateDocument(BoardDocSchema.parse(migrated));
  }

  const v060 = loadRelease('v0.6.0');
  const continuity = v060.measurements.filter(
    ({ mode, source }) => mode === 'continuity' && source === 'beep_mode',
  );
  expect(continuity.length).toBeGreaterThanOrEqual(2);
  expect(continuity.map(({ beep }) => beep)).toEqual(expect.arrayContaining([true, false]));
  expect(v060.connections).toEqual(
    expect.arrayContaining([expect.objectContaining({ basis: 'assumed' })]),
  );
  expect(v060.roles).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'ground' })]));

  const v070 = loadRelease('v0.7.0');
  expect(v070.scale.calibrated).toBe(true);
  expect(Math.abs((v070.scale.calib?.mm ?? Infinity) - 3.81)).toBeLessThanOrEqual(0.001);
  expect(v070.components.find(({ ref }) => ref === 'C1')?.board?.footprint).toBe('radial');
  expect(v070.components.find(({ ref }) => ref === 'U1')?.board?.footprint).toBe('soic');
});

test('release_document_v080_keeps_schematic', () => {
  const file = new URL('./__fixtures__/releases/v0.8.0.document.json', import.meta.url);
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { format_version: number };
  const migrated = migrateDoc(raw, raw.format_version);
  const doc = validateDocument(BoardDocSchema.parse(migrated));

  const r1 = doc.components.find(({ ref }) => ref === 'R1');
  expect(r1?.board).toBeDefined();
  expect(r1?.schematic?.rot).toBe(90);
  for (const coordinate of [r1!.schematic!.at.x, r1!.schematic!.at.y]) {
    const steps = coordinate / SCHEMATIC_GRID_MM;
    expect(steps).toBeCloseTo(Math.round(steps));
  }

  const q1 = doc.components.find(({ ref }) => ref === 'Q1');
  expect(q1?.board).toBeDefined();
  expect(q1?.schematic?.pinMap).toEqual({ B: '2', C: '1', E: '3' });
  expect(schematicSymbol(q1!)?.id).toBe('npn');

  const c2 = doc.components.find(({ ref }) => ref === 'C2');
  expect(c2?.schematic).toBeDefined();
  expect(c2?.board).toBeUndefined();
});

test('release_document_v090_keeps_wires_and_labels', () => {
  const file = new URL('./__fixtures__/releases/v0.9.0.document.json', import.meta.url);
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { format_version: number };
  const migrated = migrateDoc(raw, raw.format_version);
  const doc = validateDocument(BoardDocSchema.parse(migrated));

  expect(doc.junctions).toHaveLength(1);
  const junction = doc.junctions[0]!;
  expect(junction.schematic).toBeDefined();
  for (const coordinate of [junction.schematic!.at.x, junction.schematic!.at.y]) {
    const steps = coordinate / SCHEMATIC_GRID_MM;
    expect(steps).toBeCloseTo(Math.round(steps));
  }

  const anchor = { junction: junction.id };
  const wires = doc.connections.filter(({ schematic }) => schematic);
  expect(wires).toHaveLength(3);
  const pins = wires.map(({ a, b }) => {
    expect([a, b]).toContainEqual(anchor);
    const end = 'pin' in a ? a : b;
    expect(end).toHaveProperty('pin');
    if (!('pin' in end)) throw new Error('Expected the other wire end to be a pin');
    const component = doc.components.find(({ id }) => id === end.pin.c);
    return `${component?.ref}.${end.pin.p}`;
  });
  expect(pins.sort()).toEqual(['C1.1', 'R1.2', 'U1.1']);
  expect(doc.netLabels).toContainEqual(
    expect.objectContaining({ anchor, name: 'VSUP', roleId: 'rol_5v', source: 'user' }),
  );
});
