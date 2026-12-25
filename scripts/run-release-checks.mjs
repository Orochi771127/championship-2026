// Starts every browser check on GitHub for one pushed branch and waits for the results.
// node scripts/run-release-checks.mjs [branch, default main]
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const RELEASE_CHECKS = Object.freeze(['alternate-form-browser', 'character-asset-bridge', 'cm07-renderer-review',
  'currency-layout-browser', 'dex-portrait-browser', 'evolution-streaming-review', 'raising-hints-browser',
  'scene-music-browser', 'ui-audit-browser'].map(name => `${name}.yml`));

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });
const wait = ms => new Promise(done => setTimeout(done, ms));

async function main(branch) {
  const head = JSON.parse(gh('api', `repos/{owner}/{repo}/commits/${encodeURIComponent(branch)}`)).sha;
  const runs = file => JSON.parse(gh('run', 'list', '--workflow', file, '--commit', head, '--event', 'workflow_dispatch',
    '--limit', '20', '--json', 'databaseId,status,conclusion,url'));
  const pending = new Map();
  for (const file of RELEASE_CHECKS) {
    const before = new Set(runs(file).map(run => run.databaseId));
    gh('workflow', 'run', file, '--ref', branch);
    pending.set(file, before);
  }
  console.log(`${pending.size} checks started for ${branch} at ${head.slice(0, 8)}`);
  let failed = 0;
  for (const end = Date.now() + 60 * 60_000; pending.size && Date.now() < end;) {
    await wait(30_000);
    for (const [file, before] of pending) {
      let run;
      try { run = runs(file).find(item => !before.has(item.databaseId)); } catch { continue; }
      if (run?.status !== 'completed') continue;
      pending.delete(file);
      if (run.conclusion !== 'success') failed++;
      console.log(`${run.conclusion === 'success' ? 'PASS' : 'FAIL'} ${file} ${run.url}`);
    }
  }
  for (const file of pending.keys()) console.log(`NO RESULT ${file}`);
  process.exitCode = failed || pending.size ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2] ?? 'main');
