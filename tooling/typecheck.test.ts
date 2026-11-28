import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });

test('strict typecheck includes both application and package source files', () => {
  const root = mkdtempSync(join(tmpdir(), 'bb-typecheck-'));
  try {
    for (const filename of ['tsconfig.json', 'tsconfig.base.json']) {
      copyFileSync(fileURLToPath(new URL(`../${filename}`, import.meta.url)), join(root, filename));
    }
    const paths = ['apps/web/src/bad.ts', 'packages/engine/src/bad.ts'].map((relative) => {
      const path = join(root, relative);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, 'const values: number[] = []; export const value: number = values[0];\n');
      return path.replaceAll('\\', '/');
    });
    const parsed = ts.getParsedCommandLineOfConfigFile(
      join(root, 'tsconfig.json'),
      {},
      {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
          throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
        },
      },
    );
    expect(parsed).toBeDefined();
    if (!parsed) throw new Error('tsconfig did not load');
    expect(parsed.fileNames.map((path) => path.replaceAll('\\', '/'))).toEqual(
      expect.arrayContaining(paths),
    );
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const diagnostics = ts.getPreEmitDiagnostics(program);
    for (const path of paths) {
      expect(
        diagnostics
          .filter((diagnostic) => diagnostic.file?.fileName.replaceAll('\\', '/') === path)
          .map((diagnostic) => diagnostic.code),
      ).toContain(2322);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('production_typecheck_rejects_test_and_typo_commands', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const appConfig = join(root, 'tsconfig.app.json');
  const hasAppConfig = ts.sys.fileExists(appConfig);
  const parsed = ts.getParsedCommandLineOfConfigFile(
    hasAppConfig ? appConfig : join(root, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: ({ messageText }) => {
        throw new Error(ts.flattenDiagnosticMessageText(messageText, '\n'));
      },
    },
  );
  if (!parsed) throw new Error('TypeScript project did not load');

  const virtualPath = join(root, 'apps/web/src/command-typecheck-probe.ts').replaceAll('\\', '/');
  const probe = [
    "import type { DocumentEngine } from '@pcbk/contracts';",
    "import type { CommandSpec } from '@pcbk/engine';",
    'declare const engine: DocumentEngine;',
    "engine.execute('test.mutate', {});",
    "export const command: Pick<CommandSpec<unknown>, 'id'> = { id: 'project.renaem' };",
  ].join('\n');
  const host = ts.createCompilerHost(parsed.options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreateNewSourceFile) =>
    fileName.replaceAll('\\', '/') === virtualPath
      ? ts.createSourceFile(fileName, probe, languageVersion)
      : getSourceFile(fileName, languageVersion, onError, shouldCreateNewSourceFile);
  const program = ts.createProgram([...parsed.fileNames, virtualPath], parsed.options, host);
  const source = program.getSourceFile(virtualPath);
  if (!source) throw new Error('Virtual production file missing from the program');
  const diagnostics = program.getSemanticDiagnostics(source);
  const codesFor = (marker: string) => {
    const { line } = source.getLineAndCharacterOfPosition(probe.indexOf(marker));
    return diagnostics
      .filter(
        ({ start }) =>
          start !== undefined && source.getLineAndCharacterOfPosition(start).line === line,
      )
      .map(({ code }) => code);
  };

  expect.soft(codesFor('test.mutate'), 'test.mutate diagnostics').toContain(2345);
  expect
    .soft(
      codesFor('project.renaem').some((code) => code === 2322 || code === 2820),
      'project.renaem must fail assignment to the command spec id',
    )
    .toBe(true);
  expect
    .soft(
      program
        .getSourceFiles()
        .some(({ fileName }) =>
          fileName.replaceAll('\\', '/').endsWith('/packages/engine/src/__tests__/helpers.ts'),
        ),
      'test command declarations must be outside the application project',
    )
    .toBe(false);
  expect(hasAppConfig, 'tsconfig.app.json must exist').toBe(true);
});
