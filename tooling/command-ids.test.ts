import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, test } from 'vitest';
import { coreItems } from '../packages/engine/src/items';
import { buildRegistry } from '../packages/engine/src/registry';
import { engineFeatures, RESERVED_FIELDS } from '../packages/features/engine';

test('registered_commands_match_contract_ids', () => {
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

  const program = ts.createProgram(parsed.fileNames, parsed.options);
  const contract = program.getSourceFile(join(root, 'packages/contracts/src/document-engine.ts'));
  const alias = contract?.statements
    .filter(ts.isTypeAliasDeclaration)
    .find(({ name }) => name.text === 'CommandId');
  if (!alias) throw new Error('CommandId is missing from the application project');
  const idType = program.getTypeChecker().getTypeAtLocation(alias);
  const members = idType.isUnion() ? idType.types : [idType];
  const contractIds = new Set(
    members.map((member) => {
      if (!member.isStringLiteral()) throw new Error('CommandId must contain only literal IDs');
      return member.value;
    }),
  );

  const { commands } = buildRegistry([...engineFeatures, coreItems], RESERVED_FIELDS);
  expect({
    missing: [...contractIds].filter((id) => !commands.has(id)).sort(),
    extra: [...commands.keys()].filter((id) => !contractIds.has(id)).sort(),
  }).toEqual({ missing: [], extra: [] });
  expect(hasAppConfig, 'tsconfig.app.json must exist').toBe(true);
}, 60_000);
