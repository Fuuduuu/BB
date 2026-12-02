import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  allowedPaths,
  extraFiles,
  finishProblems,
  mergeCodeProblems,
  pickBranchRun,
  readCardHeader,
} from './merge.mjs';

/** @typedef {{approved?: boolean, wait?: boolean, 'accept-extra'?: boolean, 'no-push'?: boolean, trailer?: string[]}} Flags */
const identity = ['-c', 'user.name=Fuuduuu', '-c', 'user.email=elarvaltri@gmail.com'];

/** @param {string} program @param {string[]} args */
function execute(program, args, quiet = false) {
  const result = spawnSync(program, args, {
    encoding: 'utf8',
    windowsHide: true,
    stdio: quiet ? 'ignore' : 'pipe',
  });
  if (result.error)
    throw new Error(`Käsku ${program} ei saanud käivitada: ${result.error.message}`);
  return result;
}

/** @param {string} program @param {string[]} args */
function checked(program, args) {
  const { status, stderr, stdout } = execute(program, args);
  if (status !== 0) {
    const detail = (stderr.trim() || stdout.trim()).split(/\r?\n/)[0];
    throw new Error(`Käsk ${program} ${args[0]} ebaõnnestus. ${detail}`.trim());
  }
  return stdout;
}

/** @param {...string} args */
const git = (...args) => checked('git', args).trimEnd();
/** @param {...string} args */
const fileList = (...args) =>
  checked('git', ['diff', '--name-only', '--no-renames', '-z', ...args])
    .split('\0')
    .filter(Boolean);

/** @param {string} branch @param {string} tip @param {boolean | undefined} wait */
function requireGreenCI(branch, tip, wait) {
  const runs = JSON.parse(
    checked('gh', [
      'run',
      'list',
      '--branch',
      branch,
      '--json',
      'databaseId,headSha,status,conclusion',
    ]),
  );
  const { verdict, run } = pickBranchRun(runs, tip);
  if (!run) throw new Error('Haru tipul pole CI jooksu.');
  if (verdict === 'success') return;
  if (verdict === 'failed') throw new Error(`Haru CI: ${run.conclusion}.`);
  if (!wait) throw new Error('CI jookseb veel.');
  const id = String(run.databaseId);
  if (execute('gh', ['run', 'watch', id, '--exit-status'], true).status !== 0) {
    const result = JSON.parse(checked('gh', ['run', 'view', id, '--json', 'conclusion']));
    if (result.conclusion) throw new Error(`Haru CI: ${result.conclusion}.`);
    throw new Error('CI tulemust ei saanud kinnitada.');
  }
}

/** @param {string} id @param {string} card @param {string} branch @param {string} lane @param {Flags} flags */
function startMerge(id, card, branch, lane, flags) {
  git('fetch', '-q', 'origin');
  if (
    git('status', '--porcelain') ||
    git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')
  ) {
    throw new Error('Tööpuu pole puhas või pole origin/main peal.');
  }
  if (lane === 'B' && !flags.approved)
    throw new Error('Rada B liitmine vajab kasutaja luba (--approved).');
  const ref = 'origin/' + branch;
  const tip = git('rev-parse', '--verify', ref + '^{commit}');
  requireGreenCI(branch, tip, flags.wait);

  const outside = extraFiles(fileList('HEAD...' + tip), allowedPaths(card, id));
  if (outside.length) {
    const message = 'Failid väljaspool „Muuda“-loendit: ' + outside.join(', ');
    if (!flags['accept-extra']) throw new Error(message);
    console.log(message);
  }
  const tree = execute('git', ['merge-tree', '--write-tree', '--name-only', '-z', 'HEAD', tip]);
  if (tree.status === 1) {
    const [conflicts = ''] = tree.stdout.split('\0\0', 1);
    const paths = conflicts.split('\0').slice(1);
    throw new Error(`Liitmiskonflikt: ${paths.join(', ')}.`);
  }
  if (tree.status !== 0) throw new Error('Liitmiskonfliktide eelkontroll ebaõnnestus.');
  // Merge the exact commit whose CI and files were checked, even if a background fetch moves the ref.
  git(...identity, 'merge', '--no-ff', '--no-commit', tip);
  if (execute('git', ['rev-parse', '--verify', '-q', 'MERGE_HEAD']).status !== 0) {
    throw new Error('Haru on juba liidetud.');
  }
  const short = git('rev-parse', '--short', tip);
  console.log(
    `Lisa kaardile ülevaatus ja päis "vastu võetud ${short}", uuenda STATUS, siis pnpm bb-merge ${id} --finish.`,
  );
}

/** @param {string[]} files */
function checkMarkdown(files) {
  if (!files.length) return;
  const cli = process.env.npm_execpath;
  const args = ['exec', 'prettier', '--check', '--', ...files];
  if (cli && /\.[cm]?js$/i.test(cli)) checked(process.execPath, [cli, ...args]);
  else checked(cli || 'pnpm', args);
}

/** @param {string} id @param {string} path @param {string} card @param {string} branch @param {string} mergeHead @param {Flags} flags */
function finishMerge(id, path, card, branch, mergeHead, flags) {
  const ref = 'origin/' + branch;
  const tip = git('rev-parse', '--verify', ref + '^{commit}');
  if (mergeHead !== tip) throw new Error('Pooleli liitmine ei vasta kaardi haru tipule.');
  if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) {
    throw new Error('Liitmise alus erineb origin/main tipust.');
  }
  const statusPath = 'docs/STATUS.md';
  const statusChanged = fileList('--diff-filter=M', 'HEAD', '--', statusPath).includes(statusPath);
  const [problem] = finishProblems({ card, statusChanged, tipShort: tip });
  if (problem) throw new Error(problem);
  const title = card.match(/^# [^\n]+? · (.+)$/m)?.[1]?.trim();
  if (!title) throw new Error('Kaardil puudub pealkiri.');

  checkMarkdown(
    fileList('--diff-filter=ACMT', 'HEAD', '--', 'docs/').filter((file) => file.endsWith('.md')),
  );
  git('add', '--', path, statusPath);
  const nonDocs = ['--', '.', ':(exclude)docs'];
  const staged = new Set(fileList('--cached', ...nonDocs));
  const branchFiles = new Set(fileList('HEAD...' + tip, ...nonDocs));
  // An identical change on both sides can already be present in HEAD.
  const mainFiles = new Set(fileList(tip + '...HEAD', ...nonDocs));
  const unexpected = [...staged].some((file) => !branchFiles.has(file));
  const missing = [...branchFiles].some((file) => !mainFiles.has(file) && !staged.has(file));
  if (unexpected || missing) {
    throw new Error('Lisatud koodifailide loend erineb harust.');
  }
  const subject = `Merge branch '${branch}': ${id} ${title}`;
  const message = flags.trailer?.length ? subject + '\n\n' + flags.trailer.join('\n') : subject;
  git(...identity, 'commit', '-m', message);
  const parent = 'HEAD^1';
  const base = git('merge-base', parent, tip);
  const { problems, warnings } = mergeCodeProblems({
    branchChanged: fileList(base, tip, ...nonDocs),
    mainChanged: fileList(base, parent, ...nonDocs),
    differentFromTip: changedBlobs(tip, 'HEAD', nonDocs),
    changedFromParent: fileList(parent, 'HEAD', ...nonDocs),
  });
  if (warnings.length)
    console.warn('Muudetud ka main-is, kontrolli käsitsi: ' + warnings.join(', '));
  if (problems.length) throw new Error('Liidetud kood erineb harust.');
  if (!flags['no-push']) git('push', 'origin', 'HEAD:main');
  console.log('Liitmise commit: ' + git('rev-parse', '--short', 'HEAD'));
}

/** @param {string} before @param {string} after @param {string[]} paths */
function changedBlobs(before, after, paths) {
  // With rename detection off, each raw header is followed by one NUL-delimited path.
  const raw = checked('git', [
    'diff',
    '--raw',
    '--no-abbrev',
    '--no-renames',
    '-z',
    before,
    after,
    ...paths,
  ]);
  const records = raw.split('\0').values();
  const files = [];
  for (const header of records) {
    if (!header) break;
    const [, , oldObject, newObject] = header.split(' ');
    const file = records.next().value;
    if (file === undefined) throw new Error('Git-i väljundist puudub failitee.');
    if (oldObject !== newObject) files.push(file);
  }
  return files;
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      approved: { type: 'boolean' },
      wait: { type: 'boolean' },
      'accept-extra': { type: 'boolean' },
      finish: { type: 'boolean' },
      'no-push': { type: 'boolean' },
      trailer: { type: 'string', multiple: true },
    },
  });
  const [id] = positionals;
  if (!id || positionals.length !== 1 || !/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(id)) {
    throw new Error('Kasutus: pnpm bb-merge <ID> [--finish] [lipud].');
  }
  const mergeHead = values.finish
    ? execute('git', ['rev-parse', '--verify', '-q', 'MERGE_HEAD']).stdout.trim()
    : '';
  if (values.finish && !mergeHead) throw new Error('Liitmine pole pooleli.');
  const path = `docs/tasks/${id}.md`;
  if (!existsSync(path)) throw new Error(`Kaarti ${path} ei leitud.`);
  const card = readFileSync(path, 'utf8');
  const { branch, lane } = readCardHeader(card);
  if (!branch) throw new Error('Kaardi päises pole haru.');
  if (!lane) throw new Error('Kaardi päises pole rada.');
  if (values.finish) finishMerge(id, path, card, branch, mergeHead, values);
  else startMerge(id, card, branch, lane, values);
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const detail = message.replace(/[\r\n]+/g, ' ');
  const invalidArgs =
    error instanceof TypeError &&
    'code' in error &&
    String(error.code).startsWith('ERR_PARSE_ARGS');
  console.error(invalidArgs ? 'Vigased käsurea argumendid: ' + detail : detail);
  process.exitCode = 1;
}
