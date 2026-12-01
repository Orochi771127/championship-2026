// World-map layout planner (batch 0 of the world-map survival mode, 2026-11-30).
//
// Reads the hunt maps' walkability READ-ONLY (hunt-art-expansions-20261023.json) and
// proposes: a grid cell for each of the 16 zones, a pair of exits for every joined
// side, warp points between the pieces of maps that cliffs split, and a boss-throne
// candidate per zone. It writes a draft JSON for review; it never touches hunt data.
//
//   node scripts/world-map/plan-world-layout.mjs [--out <file>] [--check <file>] [--seed <n>]
//
// Product-authored for the new mode: zone tiers, grid size and all scoring weights.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const EXPANSIONS = resolve(ROOT, 'src/data/championship/catalogs/hunt-art-expansions-20261023.json');
const DEFAULT_OUT = resolve(ROOT, 'docs/reports/world-map-2026-11-30/world-layout.draft.json');

import { ZONES, GRID, START_MAP, decodeTerrain, surveyZone, planGrid, buildLayout, checkLayout, buildTripWorld, TRIP_RULES }
  from '../../src/championship/worldMap/worldLayoutPlanner.js';
export { ZONES, GRID, START_MAP, decodeTerrain, surveyZone, planGrid, buildLayout, checkLayout, buildTripWorld, TRIP_RULES };

// The rules live in src/championship/worldMap/worldLayoutPlanner.js so the game builds the same worlds.

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const option = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : null; };
  const expansions = JSON.parse(readFileSync(EXPANSIONS, 'utf8'));
  const checkFile = option('--check');
  if (checkFile) {
    const problems = checkLayout(JSON.parse(readFileSync(resolve(checkFile), 'utf8')), expansions);
    for (const line of problems) console.error(line);
    console.log(problems.length ? `FAILED: ${problems.length} problem(s)` : 'OK: every exit and warp end is reachable ground and every exit has a return');
    process.exit(problems.length ? 1 : 0);
  }
  const seed = option('--seed');
  // A seed asks for one of the random worlds a trip can get; no seed rebuilds the fixed draft.
  const layout = buildLayout(expansions, seed === null ? {} : { seed: Number(seed), geoWeight: 0, restarts: 2, steps: 20000 });
  const out = resolve(option('--out') ?? DEFAULT_OUT);
  writeFileSync(out, `${JSON.stringify(layout, null, 2)}\n`);
  const problems = checkLayout(layout, expansions);
  for (let row = 0; row < GRID.rows; row++) {
    console.log(Array.from({ length: GRID.cols }, (_, col) => layout.zones.find(z => z.cell[0] === col && z.cell[1] === row)?.mapId ?? ' -- ').join('  '));
  }
  console.log(`links ${layout.links}; problems ${problems.length}; wrote ${out}`);
  for (const line of problems) console.error(line);
  process.exit(problems.length ? 1 : 0);
}
