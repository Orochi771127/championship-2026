// The boss fight simulations take about half of the main check. A change that cannot reach them does not run them.
// Anything uncertain runs them.
import fs from 'node:fs';
import path from 'node:path';

export const HEAVY_TESTS = Object.freeze(['conquest', 'tier', 'lamp', 'spear', 'shield']
  .map(name => `tests/championship-boss-${name}-cases.mjs`));

const ALWAYS = new Set(['package.json', 'package-lock.json', '.github/workflows/ci.yml',
  'scripts/test-ci.mjs', 'scripts/lib/ci-heavy-selection.mjs']);
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
// A file that builds a path at run time hides what it depends on.
const HIDDEN = /\breadFile(?:Sync)?\s*\(|\bcreateRequire\b|\bfetch\s*\(|\bimport\s*\(\s*[^'"\s]/;

export function dependencies(entries, read = file => fs.readFileSync(file, 'utf8')) {
  const files = new Set(), hidden = [], queue = [...entries];
  while (queue.length) {
    const file = queue.pop();
    if (files.has(file)) continue;
    files.add(file);
    if (!/\.[cm]?js$/.test(file)) continue;
    let text;
    try { text = read(file); } catch { hidden.push(file); continue; }
    if (HIDDEN.test(text)) hidden.push(file);
    for (const match of text.matchAll(SPECIFIER)) {
      queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1])));
    }
  }
  return { files, hidden };
}

// changed: repository paths, or null when they could not be read.
export function heavyDecision(changed, read) {
  if (!changed?.length) return { run: true, reason: 'the changed files are unknown' };
  const always = changed.find(file => ALWAYS.has(file));
  if (always) return { run: true, reason: `${always} changed` };
  const { files, hidden } = dependencies(HEAVY_TESTS, read);
  if (hidden.length) return { run: true, reason: `${hidden[0]} hides what it reads` };
  const touched = changed.find(file => files.has(file));
  return touched ? { run: true, reason: `${touched} changed` }
    : { run: false, reason: `none of their ${files.size} files changed` };
}
