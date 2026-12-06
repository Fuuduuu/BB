import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cruise, type IConfiguration } from 'dependency-cruiser';
import { expect, test, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });

const require = createRequire(import.meta.url);
const configPath = fileURLToPath(new URL('../.dependency-cruiser.cjs', import.meta.url));
const fixturePath = fileURLToPath(new URL('./fixtures/depcruise', import.meta.url));

async function cruiseFixture() {
  expect(existsSync(configPath), 'dependency rules must exist').toBe(true);
  const configuration = require(configPath) as IConfiguration;
  const report = await cruise(['packages', 'apps'], {
    ...configuration.options,
    baseDir: fixturePath,
    tsConfig: { fileName: `${fixturePath}/tsconfig.json` },
    validate: true,
    ruleSet: configuration,
    outputType: 'json',
  });
  expect(typeof report.output).toBe('string');
  return JSON.parse(report.output as string) as {
    modules: { source: string; dependencies: { resolved: string }[] }[];
    summary: { violations: { rule: { name: string }; from: string; to: string }[] };
  };
}

test('feature UI importing engine is a violation', async () => {
  const result = await cruiseFixture();
  expect(result.summary.violations.map((violation) => violation.rule.name)).toContain(
    'feature-ui-not-engine',
  );
});

test('feature UI cannot bypass the boundary through a workspace alias', async () => {
  const result = await cruiseFixture();
  expect(
    result.summary.violations.some(
      (violation) =>
        violation.rule.name === 'feature-ui-not-engine' && violation.from.endsWith('/bad-alias.ts'),
    ),
  ).toBe(true);
});

test('feature UI cannot import the features registry', async () => {
  const result = await cruiseFixture();
  const violations = result.summary.violations.filter(
    (violation) => violation.rule.name === 'features-registry-apps-only',
  );
  expect(violations.map(({ from, to }) => [from, to])).toEqual(
    expect.arrayContaining([
      ['packages/features/demo/ui/bad-registry.ts', 'packages/features/engine.ts'],
      ['packages/features/demo/ui/bad-registry.ts', 'packages/features/ui.ts'],
    ]),
  );
  const app = result.modules.find(({ source }) => source === 'apps/demo/src/good.ts');
  expect(app?.dependencies.map(({ resolved }) => resolved)).toEqual(
    expect.arrayContaining(['packages/features/engine.ts', 'packages/features/ui.ts']),
  );
  expect(violations.some(({ from }) => from.startsWith('apps/'))).toBe(false);
});

test('workflow_module_cannot_import_guide', async () => {
  const { summary } = await cruiseFixture();
  const violations = summary.violations.filter(({ rule }) => rule.name === 'workflow-no-guide');
  expect(violations.map(({ from, to }) => [from, to])).toEqual([
    ['packages/features/demo/ui/bad-guide.ts', 'packages/features/guide/contract.ts'],
  ]);
});

test('all eight layer boundaries reject forbidden imports', async () => {
  const result = await cruiseFixture();
  expect([...new Set(result.summary.violations.map((violation) => violation.rule.name))]).toEqual(
    expect.arrayContaining([
      'domain-pure',
      'contracts-no-impl',
      'engine-no-ui',
      'ui-not-engine',
      'feature-ui-not-engine',
      'feature-engine-no-ui',
      'client-no-engine',
      'adapters-no-ui',
    ]),
  );
});

test.each([
  ['contracts-domain-types-only', '/contracts/src/bad-runtime-model.ts'],
  ['ui-domain-runtime-allowlist', '/ui/src/bad-domain-runtime.ts'],
  ['feature-private-api', '/features/demo/ui/bad-private.ts'],
  ['feature-private-api', '/features/demo/engine/bad-private.ts'],
  ['shared-code-no-node', '/engine/src/bad-host.ts'],
  ['domain-pure', '/domain/src/bad-third-party.ts'],
  ['engine-public-api-only', '/features/demo/engine/bad-engine-internal.ts'],
  ['engine-public-api-only', '/adapters/src/bad-engine-internal.ts'],
])('%s blocks %s', async (rule, from) => {
  const result = await cruiseFixture();
  expect(
    result.summary.violations.some(
      (violation) => violation.rule.name === rule && violation.from.endsWith(from),
    ),
  ).toBe(true);
});

test('allowed public APIs, geometry, footprints, type imports and nanoid stay valid', async () => {
  const result = await cruiseFixture();
  expect(
    result.summary.violations.filter((violation) => violation.from.endsWith('/good.ts')),
  ).toEqual([]);
});

test('ui_may_import_reading_but_not_pin_readings', async () => {
  const { modules, summary } = await cruiseFixture();
  const expectedImports = [
    ['good.ts', 'footprints/index.ts'],
    ['good.ts', 'measure/reading.ts'],
    ['bad-pin-readings.ts', 'measure/pin-readings.ts'],
    ['bad-measure-barrel.ts', 'measure/index.ts'],
  ];
  for (const [filename, target] of expectedImports) {
    const source = modules.find(({ source }) => source === `packages/ui/src/${filename}`);
    expect(source?.dependencies.map(({ resolved }) => resolved)).toContain(
      `packages/domain/src/${target}`,
    );
  }
  const domainViolations = summary.violations.filter(
    ({ rule }) => rule.name === 'ui-domain-runtime-allowlist',
  );
  expect(domainViolations.map(({ from, to }) => [from, to])).toEqual(
    expect.arrayContaining([
      ['packages/ui/src/bad-pin-readings.ts', 'packages/domain/src/measure/pin-readings.ts'],
      ['packages/ui/src/bad-measure-barrel.ts', 'packages/domain/src/measure/index.ts'],
    ]),
  );
  expect(domainViolations.some(({ from }) => from === 'packages/ui/src/good.ts')).toBe(false);
});

test('the domain exports reading directly to feature packages', () => {
  const fromFeatures = createRequire(new URL('../packages/features/package.json', import.meta.url));
  expect(fromFeatures.resolve('@pcbk/domain/measure/reading')).toBe(
    fileURLToPath(new URL('../packages/domain/src/measure/reading.ts', import.meta.url)),
  );
});

test.each([
  ['model', 'model/index.ts'],
  ['components', 'components/index.ts'],
  ['footprints', 'footprints/index.ts'],
  ['geometry', 'geometry/board.ts'],
  ['measure', 'measure/index.ts'],
  ['measure/reading', 'measure/reading.ts'],
  ['migrations', 'migrations/index.ts'],
  ['ids', 'ids.ts'],
  ['doc', 'doc.ts'],
  ['constants', 'constants.ts'],
])('feature consumers can resolve the domain %s subpath', (subpath, target) => {
  const fromFeatures = createRequire(new URL('../packages/features/package.json', import.meta.url));
  const resolved = fromFeatures.resolve(`@pcbk/domain/${subpath}`);
  expect(resolved).toBe(
    fileURLToPath(new URL(`../packages/domain/src/${target}`, import.meta.url)),
  );
  expect(existsSync(resolved)).toBe(true);
});

test('new domain subpaths cannot expose runtime imports to UI', async () => {
  const { modules, summary } = await cruiseFixture();
  const source = 'packages/ui/src/bad-domain-subpaths.ts';
  const targets = [
    'model/index.ts',
    'components/index.ts',
    'migrations/index.ts',
    'ids.ts',
    'doc.ts',
    'constants.ts',
  ].map((target) => `packages/domain/src/${target}`);
  expect(
    modules
      .find(({ source: path }) => path === source)
      ?.dependencies.map(({ resolved }) => resolved),
  ).toEqual(expect.arrayContaining(targets));
  expect(
    summary.violations
      .filter(({ rule, from }) => rule.name === 'ui-domain-runtime-allowlist' && from === source)
      .map(({ to }) => to),
  ).toEqual(expect.arrayContaining(targets));
});

test('the dependency CLI fails for forbidden imports', () => {
  const dependencyRoot = new URL('../node_modules/dependency-cruiser/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('package.json', dependencyRoot), 'utf8')) as {
    bin: { depcruise: string };
  };
  const cli = fileURLToPath(new URL(manifest.bin.depcruise, dependencyRoot));
  const result = spawnSync(
    process.execPath,
    [
      cli,
      '--config',
      configPath,
      '--ts-config',
      'tsconfig.json',
      '--output-type',
      'err',
      'packages',
    ],
    { cwd: fixturePath, encoding: 'utf8' },
  );
  expect(result.error).toBeUndefined();
  expect(result.status).toBeGreaterThan(0);
  expect(result.stdout + result.stderr).toContain('feature-ui-not-engine');
  expect(result.stdout + result.stderr).toContain('bad-alias.ts');
});

test('feature_root_helper_cannot_bridge_layers', async () => {
  const { modules, summary } = await cruiseFixture();
  const demo = 'packages/features/demo';
  const engine = `${demo}/engine/root-helper-bridge.ts`;
  const ui = `${demo}/ui/root-helper-bridge.ts`;
  const uiHelper = `${demo}/root-ui-helper.ts`;
  const nodeHelper = `${demo}/root-node-helper.ts`;
  const pureHelper = `${demo}/root-pure-helper.ts`;
  const imports = [
    [engine, uiHelper],
    [ui, nodeHelper],
    [engine, pureHelper],
    [ui, pureHelper],
    [uiHelper, `${demo}/ui/private.ts`],
    [nodeHelper, 'path'],
    [pureHelper, 'packages/domain/src/index.ts'],
  ] as const;

  for (const [from, to] of imports) {
    const module = modules.find(({ source }) => source === from);
    expect(
      module?.dependencies.map(({ resolved }) => resolved),
      from,
    ).toContain(to);
  }

  const sources = new Set<string>(imports.map(([from]) => from));
  const violations = summary.violations
    .filter(({ from }) => sources.has(from))
    .map(({ rule, from, to }) => [rule.name, from, to]);
  expect(violations).toEqual(
    expect.arrayContaining([
      ['feature-root-pure', uiHelper, `${demo}/ui/private.ts`],
      ['shared-code-no-node', nodeHelper, 'path'],
    ]),
  );
  expect(violations).toHaveLength(2);
});
