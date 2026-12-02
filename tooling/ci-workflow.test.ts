import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

function block(lines: string[], key: string): string[] {
  const start = lines.indexOf(key + ':');
  expect(start, key + ' block').toBeGreaterThanOrEqual(0);
  const rest = lines.slice(start + 1);
  const next = rest.findIndex((line) => !line.startsWith('  '));
  return rest.slice(0, next < 0 ? rest.length : next).map((line) => line.slice(2));
}

test('ci_skips_docs_only_pushes', () => {
  const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const lines = workflow
    .split(/\r?\n/)
    .filter((line) => line.trim() && !line.trimStart().startsWith('#'));
  const events = block(lines, 'on');
  const push = block(events, 'push');
  expect(push).toContain("branches: ['**']");

  expect(block(push, 'paths')).toEqual(["- '**'", "- '!docs/**'", "- 'docs/api/**'"]);
  expect(push).toContain("tags: ['v*']");
  expect(block(events, 'pull_request').join('\n')).not.toMatch(/^paths(?:-ignore)?:/m);
});
