/** @param {string} markdown */
export function readCardHeader(markdown) {
  const header = markdown.split(/^## /m, 1)[0] ?? '';
  const branch = header.match(/\bHaru:\**[ \t]*`([^`\r\n]+)`/i)?.[1] ?? null;
  const lane = header.match(/\bRada:\**[ \t]*([AB])\b/i)?.[1]?.toUpperCase() ?? null;
  const accepted =
    header
      .match(/\bOlek:\**[ \t]*vastu võetud[ \t]+`?([a-f0-9]{7,64})`?(?=[ \t·]|$)/im)?.[1]
      ?.toLowerCase() ?? null;
  return { branch, lane, accepted };
}

/** @param {string} markdown @param {string} id */
export function allowedPaths(markdown, id) {
  const afterHeading = markdown.split(/^## Muuda[ \t]*\r?$/m)[1] ?? '';
  const section = afterHeading.split(/^## /m, 1)[0] ?? '';
  const paths = new Set([`docs/tasks/${id}.md`, 'docs/api/**']);
  for (const match of section.matchAll(/`[^`\r\n]+`/g)) {
    const path = match[0].slice(1, -1);
    if (/[/.]/.test(path)) paths.add(path);
  }
  return [...paths];
}

/** @param {string[]} changed @param {string[]} allowed */
export function extraFiles(changed, allowed) {
  return changed.filter(
    (file) =>
      !allowed.some((path) => {
        const prefix = path.endsWith('/**') ? path.slice(0, -2) : path;
        return prefix.endsWith('/') ? file.startsWith(prefix) : file === path;
      }),
  );
}

/** @typedef {{headSha: string, databaseId: number, status: string, conclusion: string | null}} BranchRun */
/** @param {BranchRun[]} runs @param {string} tipSha */
export function pickBranchRun(runs, tipSha) {
  const run = runs.find((entry) => entry.headSha === tipSha) ?? null;
  if (!run) return { verdict: 'missing', run };
  if (run.status !== 'completed') return { verdict: 'running', run };
  return { verdict: run.conclusion === 'success' ? 'success' : 'failed', run };
}

/** @param {{card: string, statusChanged: boolean, tipShort: string}} input */
export function finishProblems({ card, statusChanged, tipShort }) {
  const { accepted } = readCardHeader(card);
  const problems = [];
  if (!accepted) {
    problems.push('Kaardi päises puudub „vastu võetud“ koos haru tipu hashiga.');
  } else if (!tipShort.toLowerCase().startsWith(accepted)) {
    problems.push('Kaardi päise hash erineb haru tipust.');
  }
  if (!/^## Arhitekti ülevaatus\b.*$/m.test(card)) {
    problems.push('Kaardil puudub jaotis „Arhitekti ülevaatus“.');
  }
  if (!statusChanged) problems.push('docs/STATUS.md pole muudetud.');
  return problems;
}

/** @param {{branchChanged: string[], mainChanged: string[], differentFromTip: string[], changedFromParent: string[]}} changes */
export function mergeCodeProblems({
  branchChanged,
  mainChanged,
  differentFromTip,
  changedFromParent,
}) {
  const branch = new Set(branchChanged);
  const main = new Set(mainChanged);
  const different = new Set(differentFromTip);
  return {
    problems: [
      ...branchChanged.filter((file) => !main.has(file) && different.has(file)),
      ...changedFromParent.filter((file) => !branch.has(file)),
    ],
    warnings: branchChanged.filter((file) => main.has(file)),
  };
}
