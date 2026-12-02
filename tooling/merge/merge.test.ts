import { expect, test } from 'vitest';

const card = [
  '# M3-4 · Teegi ikoonid',
  '',
  '**Olek:** ülevaatusel · **Rada:** A · **Haru:** `codex/m3-4` · **Alus:** `origin/main`',
  '',
  '## Muuda',
  '',
  '- Muuda: `package.json`, `packages/features/ui/` (funktsioon `run`).',
  '',
  '## Ära puutu',
  '',
  '- `packages/engine/index.ts`',
].join('\n');

test('card_header_gives_branch_lane_and_acceptance', async () => {
  const { readCardHeader } = await import('./merge.mjs');
  expect(readCardHeader(card)).toEqual({ branch: 'codex/m3-4', lane: 'A', accepted: null });
  expect(readCardHeader(card.replace('ülevaatusel', 'vastu võetud `5003473`')).accepted).toBe(
    '5003473',
  );
  expect(readCardHeader(card.replace('**Haru:** `codex/m3-4`', '')).branch).toBeNull();
});

test('changed_files_outside_muuda_list_are_reported', async () => {
  const { allowedPaths, extraFiles } = await import('./merge.mjs');
  const allowed = allowedPaths(card, 'M3-4');
  const changed = [
    'package.json',
    'packages/features/ui/icons/LibraryIcon.tsx',
    'packages/engine/index.ts',
    'docs/tasks/M3-4.md',
    'docs/api/x.md',
  ];
  expect(extraFiles(changed, allowed)).toEqual(['packages/engine/index.ts']);
});

test('branch_run_must_be_green_on_tip', async () => {
  const { pickBranchRun } = await import('./merge.mjs');
  const tip = 'a'.repeat(40);
  const success = { databaseId: 12, headSha: tip, status: 'completed', conclusion: 'success' };
  const older = { ...success, databaseId: 11, headSha: 'b'.repeat(40) };
  expect(pickBranchRun([older, success], tip)).toEqual({ verdict: 'success', run: success });
  const running = { ...success, status: 'in_progress', conclusion: '' };
  expect(pickBranchRun([running], tip)).toEqual({ verdict: 'running', run: running });
  expect(pickBranchRun([older], tip).verdict).toBe('missing');
  for (const conclusion of ['failure', 'cancelled']) {
    const failed = { ...success, conclusion };
    expect(pickBranchRun([failed], tip)).toEqual({ verdict: 'failed', run: failed });
  }
});

test('finish_requires_review_header_and_status', async () => {
  const { finishProblems, mergeCodeProblems } = await import('./merge.mjs');
  const accepted = card.replace('ülevaatusel', 'vastu võetud `5003473`');
  const reviewed = accepted + '\n\n## Arhitekti ülevaatus\n\nSobib.';
  const valid = { card: reviewed, statusChanged: true, tipShort: '5003473' };
  expect(finishProblems(valid)).toEqual([]);
  for (const invalid of [
    { ...valid, card: reviewed.replace('vastu võetud `5003473`', 'ülevaatusel') },
    { ...valid, tipShort: '1234567' },
    { ...valid, card: accepted },
    { ...valid, statusChanged: false },
  ]) {
    expect(finishProblems(invalid)).toHaveLength(1);
  }

  const datedReview = reviewed.replace(
    '## Arhitekti ülevaatus',
    '## Arhitekti ülevaatus (2026-12-02)',
  );
  expect.soft(finishProblems({ ...valid, card: datedReview })).toEqual([]);

  const branchFile = 'src/card.ts';
  const mainFile = 'src/other.ts';
  const advancedMain = {
    branchChanged: [branchFile],
    mainChanged: [mainFile],
    differentFromTip: [mainFile],
    changedFromParent: [branchFile],
  };
  expect(mergeCodeProblems(advancedMain)).toEqual({ problems: [], warnings: [] });
  expect(mergeCodeProblems({ ...advancedMain, differentFromTip: [mainFile, branchFile] })).toEqual({
    problems: [branchFile],
    warnings: [],
  });
  expect(
    mergeCodeProblems({
      ...advancedMain,
      mainChanged: [mainFile, branchFile],
      differentFromTip: [mainFile, branchFile],
    }),
  ).toEqual({ problems: [], warnings: [branchFile] });
  const extra = 'src/unexpected.ts';
  expect(
    mergeCodeProblems({
      ...advancedMain,
      differentFromTip: [mainFile, extra],
      changedFromParent: [branchFile, extra],
    }),
  ).toEqual({ problems: [extra], warnings: [] });
});
