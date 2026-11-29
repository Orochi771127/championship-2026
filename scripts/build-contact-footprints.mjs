#!/usr/bin/env node
// Re-measures the contact-footprint table from the artwork that is live now.
//
// Run it whenever a character set is added or replaced (the table test names the
// command when the artwork and the table disagree):
//   npm run art:footprints:build
//   npm run art:footprints:build -- --sheet     also draws old-against-new ellipses
// Needs Python 3 with numpy and Pillow. Working files go to .tmp/contact-footprints.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { emitFootprintFrames } from './qa/footprint/emit_frames.mjs';
import { footprintSourceDigest } from './qa/footprint/selection-digest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TABLE = 'src/data/championship/raising-contact-footprints.v1.json';
const WORK = path.join(ROOT, '.tmp/contact-footprints');
const tools = path.join(ROOT, 'scripts/qa/footprint');
const J = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

function python(args) {
  // -I: isolated mode, so nothing beside the measured files is importable.
  const done = spawnSync(process.env.PYTHON ?? 'python', ['-I', ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  if (done.status !== 0) throw new Error(`CONTACT_FOOTPRINT_TOOL_FAILED ${path.basename(args[0])}`);
  return done.stdout;
}

fs.mkdirSync(WORK, { recursive: true });
const frames = await emitFootprintFrames(ROOT);
const framesFile = path.join(WORK, 'frames.json');
fs.writeFileSync(framesFile, JSON.stringify(frames));
console.log(frames.length, 'frames,', new Set(frames.map(f => f.speciesId)).size, 'species');
python([path.join(tools, 'measure_shadows.py'), ROOT, framesFile, WORK]);
const digest = footprintSourceDigest(J('src/data/championship/reviewed-animation-selection.v1.json'),
  J('src/data/championship/public-character-catalog.v1.json'));
const previous = path.join(WORK, 'previous.json');
fs.copyFileSync(path.join(ROOT, TABLE), previous);
process.stdout.write(python([path.join(tools, 'build_footprint_table.py'), path.join(WORK, 'SHADOW_FRAMES.csv'),
  path.join(ROOT, TABLE), String(digest.sets), digest.sha256]));
if (process.argv.includes('--sheet')) {
  process.stdout.write(python([path.join(tools, 'compare_sheet.py'), ROOT, framesFile, previous, path.join(ROOT, TABLE),
    path.join(WORK, 'footprint_old_vs_new.png'), '12']));
}
console.log('wrote', TABLE, '- now refresh its hash in WEB_BUILD_INPUTS and PUBLIC_RUNTIME_ALLOWLIST');
