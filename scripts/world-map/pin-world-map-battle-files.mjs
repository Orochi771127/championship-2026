// Pins the world map battle batches' files in the two published-file lists (2026-11-30).
//
//   node scripts/world-map/pin-world-map-battle-files.mjs [--check]
//
// docs/contracts/championship/WEB_BUILD_INPUTS.v1.json and PUBLIC_RUNTIME_ALLOWLIST.v1.json
// name every file the public build may serve, with its sha256. This script adds the
// batches' new files after a named neighbour and refreshes the hash of every file
// listed below. It edits the lists as text so their layout stays as it is, and it can
// be run again after a merge: it only ever touches its own rows.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const INPUTS = 'docs/contracts/championship/WEB_BUILD_INPUTS.v1.json';
const ALLOWLIST = 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json';

// New files: [path, the listed file it goes after, is it a JS module].
export const NEW_FILES = Object.freeze([
  ['src/championship/contracts/productWorldSurvival.js', 'src/championship/contracts/productPartnerTendency.js', true]
]);
// Listed files these batches changed: only their hash is refreshed.
export const CHANGED_FILES = Object.freeze([
  'championship.html',
  'src/championship/app/championshipStandaloneSave.js',
  'src/championship/app/ChampionshipPersistentSavePort.js',
  'src/championship/app/championshipStandaloneApp.js'
]);

const sha = path => createHash('sha256').update(readFileSync(resolve(ROOT, path))).digest('hex');
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function pin(text, { withStrings }) {
  let out = text;
  for (const [path, after, isModule] of NEW_FILES) {
    const hash = sha(path);
    // Rows of { "path", "sha256" }.
    if (!new RegExp(`"path": "${escape(path)}"`).test(out)) {
      const row = new RegExp(`(\\n([ \\t]*)\\{\\s*\\n([ \\t]*)"path": "${escape(after)}",\\s*\\n[ \\t]*"sha256": "[0-9a-f]{64}"\\s*\\n[ \\t]*\\},?)`, 'g');
      if (!row.test(out)) throw new Error(`PIN_ANCHOR_ROW_MISSING ${after}`);
      out = out.replace(row, (match, whole, outer, inner) => `${whole.endsWith(',') ? whole : `${whole},`}\n${outer}{\n${inner}"path": "${path}",\n${inner}"sha256": "${hash}"\n${outer}}${whole.endsWith(',') ? ',' : ''}`);
    }
    // Plain lists of paths (module entries, then every published file).
    if (withStrings) {
      const line = new RegExp(`(\\n([ \\t]*)"${escape(after)}",?)`, 'g');
      const present = (out.match(new RegExp(`\\n[ \\t]*"${escape(path)}",?`, 'g')) ?? []).length;
      const anchors = (out.match(line) ?? []).length;
      if (!anchors) throw new Error(`PIN_ANCHOR_LINE_MISSING ${after}`);
      if (present === 0) {
        let seen = 0;
        out = out.replace(line, (match, whole, indent) => {
          seen++;
          // The first list is module entries: only JS modules go there.
          if (seen === 1 && anchors > 1 && !isModule) return match;
          return `${whole.endsWith(',') ? whole : `${whole},`}\n${indent}"${path}"${whole.endsWith(',') ? ',' : ''}`;
        });
      }
    }
  }
  for (const path of [...CHANGED_FILES, ...NEW_FILES.map(entry => entry[0])]) {
    const row = new RegExp(`("path": "${escape(path)}",\\s*\\n[ \\t]*"sha256": ")[0-9a-f]{64}(")`, 'g');
    if (!row.test(out)) throw new Error(`PIN_ROW_MISSING ${path}`);
    out = out.replace(row, `$1${sha(path)}$2`);
  }
  return out;
}

const check = process.argv.includes('--check');
let stale = 0;
for (const [file, withStrings] of [[INPUTS, true], [ALLOWLIST, false]]) {
  const before = readFileSync(resolve(ROOT, file), 'utf8'), after = pin(before, { withStrings });
  JSON.parse(after);
  if (after === before) { console.log(`up to date: ${file}`); continue; }
  stale++;
  if (check) console.error(`STALE: ${file}`);
  else { writeFileSync(resolve(ROOT, file), after); console.log(`pinned: ${file}`); }
}
process.exit(check && stale ? 1 : 0);
