import { invoke } from '@tauri-apps/api/core';
import { warn } from '@tauri-apps/plugin-log';
import { newBoardDoc } from '@pcbk/domain';
import { expect, test, vi } from 'vitest';
import { createRuntime } from './runtime';

vi.mock(import('@tauri-apps/api/core'), async (original) => ({
  ...(await original()),
  invoke: vi.fn(),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({}) }));
vi.mock('@tauri-apps/plugin-log', () => ({ warn: vi.fn() }));

test('desktop_log_records_project_open_failure_cause', async () => {
  const name = 'Sünteetiline privaatne projekti nimi';
  const photo = 'synthetic-private-photo.png';
  const path = 'test.pcbk';
  const dto = {
    session: 'synthetic-session',
    project_id: 'p1',
    file_id: 'f1',
    path,
    doc_json: JSON.stringify({ ...newBoardDoc(name), photos: [photo] }),
    view_json: null,
    format_version: 1,
    read_only: false,
    saved_at: '2026-01-01T00:00:00Z',
  };
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === 'project_open' ? dto : undefined,
  );
  vi.mocked(warn)
    .mockRejectedValueOnce(new Error('Testlogi ei ole kirjutatav'))
    .mockResolvedValue(undefined);
  const { projects, engine } = createRuntime();
  const result = await projects.open({ path });
  expect(warn).toHaveBeenCalledOnce();
  const [message] = vi.mocked(warn).mock.calls[0]!;
  expect(message).toContain('project_open');
  expect(message).toContain('validate');
  expect(message).toContain('photos');
  expect(message).toContain('invalid_type');
  expect(message).not.toContain(name);
  expect(message).not.toContain(photo);
  expect(result).toMatchObject({ ok: false, error: { code: 'validation' } });
  expect(invoke).toHaveBeenCalledWith('project_close', { session: dto.session });

  const doc = newBoardDoc(name);
  dto.doc_json = JSON.stringify({ ...doc, junctions: [{ id: 'jun_private' }] });
  expect(await projects.open({ path })).toMatchObject({ ok: false, error: { code: 'validation' } });
  expect(warn).toHaveBeenLastCalledWith(expect.stringContaining('orphan_junction'));
  expect(vi.mocked(warn).mock.lastCall![0]).not.toContain('jun_private');

  dto.doc_json = JSON.stringify({ ...doc, rev: Number.MAX_SAFE_INTEGER });
  expect((await projects.open({ path })).ok).toBe(true);
  expect(engine.execute('project.setInfo', { problem: name })).toEqual({
    ok: false,
    error: { code: 'internal', message: 'revision_overflow' },
  });
  expect(warn).toHaveBeenLastCalledWith(expect.stringContaining('project.setInfo'));
  expect(vi.mocked(warn).mock.lastCall![0]).not.toContain(name);
  await projects.close();
});
