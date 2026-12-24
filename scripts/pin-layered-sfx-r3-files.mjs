// Lists the r3 sounds in the two publication lists, takes out the recordings they replaced, and refreshes
// the hash of every listed source file (WEB_BUILD_INPUTS.v1.json, PUBLIC_RUNTIME_ALLOWLIST.v1.json).
//
//   node scripts/pin-layered-sfx-r3-files.mjs [--check]
//
// The replaced files stay in the repository; the game no longer asks for them. Writes LF.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = 'docs/contracts/championship/WEB_BUILD_INPUTS.v1.json';
const ALLOW = 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json';
const MANIFESTS = ['game', 'move', 'fight', 'boss', 'auto'].map(set => `assets/production/original-${set}-sfx-r3/manifest.json`);
const PLAYERS = ['dataArena/dataArenaMoveSounds', 'dataArena/dataArenaMoveSoundTable', 'dataArena/dataArenaBasicSounds', 'dataArena/dataArenaFightSounds', 'dataArena/dataArenaBossSounds',
  'battleFx/battleMoveSounds', 'battleFx/battleMoveSoundTable'].map(name => `src/championship/presentation/${name}.js`);
const REPLACED = /^assets\/production\/(?:original-(?:field|opening)-sfx-r1\/|original-game-sfx-r2\/(?:ui|ceremony-story)\/)[^/]+\.wav$/;

const sha = file => createHash('sha256').update(readFileSync(resolve(ROOT, file))).digest('hex');
const read = file => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const write = (file, value) => writeFileSync(resolve(ROOT, file), `${JSON.stringify(value, null, 2)}\n`);

const check = process.argv.includes('--check');
const web = read(WEB), allow = read(ALLOW), problems = new Set();
const keep = path => { if (!REPLACED.test(path)) return true; problems.add(`replaced ${path}`); return false; };
web.files = web.files.filter(keep);
web.publicPlaytest.files = web.publicPlaytest.files.filter(row => keep(row.path));
allow.files = allow.files.filter(row => keep(row.path));

const upsert = (list, path, hash) => {
  const row = list.find(entry => entry.path === path);
  if (!row) { problems.add(`missing ${path}`); list.push({ path, sha256: hash }); }
  else if (row.sha256 !== hash) { problems.add(`stale ${path}`); row.sha256 = hash; }
};
const inputs = new Set(web.files);
for (const { src } of MANIFESTS.flatMap(file => read(file).sounds)) {
  const hash = sha(src);
  if (!inputs.has(src)) { problems.add(`not a build input ${src}`); web.files.push(src); }
  upsert(web.publicPlaytest.files, src, hash);
  upsert(allow.files, src, hash);
}
for (const src of PLAYERS) {
  const hash = sha(src);
  if (!inputs.has(src)) { problems.add(`not a build input ${src}`); web.files.push(src); }
  upsert(web.publicPlaytest.files, src, hash);
  upsert(allow.files, src, hash);
}
for (const list of [web.publicPlaytest.files, allow.files]) for (const row of list) {
  if (!row.path?.startsWith('src/') || !existsSync(resolve(ROOT, row.path))) continue;
  const hash = sha(row.path);
  if (hash !== row.sha256) { problems.add(`stale ${row.path}`); row.sha256 = hash; }
}
if (!check) { write(WEB, web); write(ALLOW, allow); }
const counts = {};
for (const line of problems) { const kind = line.slice(0, line.lastIndexOf(' ')); counts[kind] = (counts[kind] ?? 0) + 1; if (kind === 'stale') console.log(line); }
console.log(JSON.stringify(counts), check ? (problems.size ? 'FAILED' : 'OK') : 'updated');
process.exit(check && problems.size ? 1 : 0);
