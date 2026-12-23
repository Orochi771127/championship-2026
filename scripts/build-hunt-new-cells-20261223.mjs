// Maps whose walk cells change with their new model (Owner 2026-12-23): hm16 灼熱沙漠 with five cave mouths instead of two,
// hm10 杜比工廠 with its four bridges open over the whole deck, hm11 下水道路 with cut corners and a fourth door. Rewrites their fields in the expansion catalog; every other field stays byte for byte.
//
// hm15 岩漿山脈, hm17 and hm18 change no cell: their caves are the original's own exits (escape cells at the far ends). They are named as
// caves here, so a wild fades into one and walks out of another, and the map's edge counts as a way out as before.
//
// node scripts/build-hunt-new-cells-20261223.mjs [--check] [hm16 ...]
//
// scripts/data/hunt-<map>-grid-20261223.json: rows (# closed, . open, ~ shallow water one can walk in) and caveGroups.
// Steering cells, by the rules measured on the shipped maps:
//  - a cell whose ground did not change, and that touches no change, keeps its own steering cell (day and night);
//  - a cave: the two anchor cells, then hard "up" cells to the mouth, as in the desert's north-west cave;
//  - open ground beside new rock in the old 128 x 128 core: hard "up" at its sides and above, hard "away from the
//    middle" below, so a runner goes round it; elsewhere the light "up" of open ground;
//  - the appended tiles (x or y from 128) take the neutral cell of the other appended tiles;
//  - ground that is new at the map's edge lets a runner out there, like its neighbours.
// Safe to run again: the catalog is its own source.
import fs from 'node:fs';
import { createNativeHuntEnvironment } from '../src/championship/hunt/capture/nativeHuntSceneSources.js';

// Caves of the original that only get a name: [id, x of the left end tile, y of the end]; the mouth lies five tiles below.
const NAMED = { hm15: [['west', 35, 74], ['north', 119, 14]], hm17: [['west', 31, 5], ['east', 103, 32]], hm18: [['west', 15, 5], ['east', 111, 5], ['south', 23, 56]] };
const named = map => ({ caveGroups: [{ id: `${map}-original-caves`, caves: NAMED[map].map(([id, x, y]) => ({ id: `${map}-cave-${id}`, anchorTiles: [[x, y], [x + 1, y]], mouthTile: [x, y + 5] })) }] });
const MAPS = { hm16: { fields: ['field_hm16_01', 'field_hm16_02'], fleeToEdges: true }, hm10: { fields: ['field_hm10_01'] }, hm11: { fields: ['field_hm11_01'] },
  ...Object.fromEntries(Object.keys(NAMED).map(m => [m, { fields: [`field_${m}_01`, `field_${m}_02`], fleeToEdges: true, sameCells: true }])) }, TERRAIN = { '.': 0, '#': 1, '~': 2 };
const planFile = map => `scripts/data/hunt-${map}-grid-20261223.json`;
const CHECK = process.argv.includes('--check'), CATALOG = 'src/data/championship/catalogs/hunt-art-expansions-20261023.json', asked = process.argv.slice(2).filter(a => MAPS[a]);
const text = fs.readFileSync(CATALOG, 'utf8'), catalog = JSON.parse(text), N = 180, CORE = 128;
const expand = runs => runs.flatMap(([n, v]) => Array(n).fill(v)), key = c => JSON.stringify(c);
const runs = values => { const out = []; for (const v of values) { const last = out.at(-1); if (last && last[1] === v) last[0]++; else out.push([1, v]); } return out; };
const cell = (x, y, blendQ12) => ({ targetQ12: [x, y, 0], blendQ12, escapeAnchor: false, escapeBoundary: false });
const UP = cell(0, -4096, 4096), LEFT = cell(-4096, 0, 4096), RIGHT = cell(4096, 0, 4096), OPEN = cell(0, -4096, 205), NEUTRAL = cell(0, -4096, 0);
const EDGE = { unknownDirection: 15, blendQ12: 205, escapeAnchor: false, escapeBoundary: true }, ANCHOR = { ...EDGE, escapeAnchor: true };
const report = {};
for (const map of asked.length ? asked : Object.keys(MAPS).filter(m => NAMED[m] || fs.existsSync(planFile(m)))) {
  const plan = NAMED[map] ? named(map) : JSON.parse(fs.readFileSync(planFile(map), 'utf8')), { fields, fleeToEdges, sameCells } = MAPS[map];
  const want = plan.rows ? plan.rows.map(r => [...r].map(c => { if (!(c in TERRAIN)) throw Error('GRID_CELL ' + map); return TERRAIN[c]; }))
    : Array.from({ length: N }, (_, y) => expand(catalog.environments[fields[0]].terrainRuns).slice(y * N, y * N + N));
  if (want.length !== N || want.some(r => r.length !== N)) throw Error('GRID_SIZE ' + map);
  const caves = plan.caveGroups.flatMap(g => g.caves), inCave = new Map();
  for (const { anchorTiles: [[x, y]], mouthTile: [, my] } of caves) for (let v = y; v <= my; v++) for (const u of [x, x + 1]) inCave.set(v * N + u, v === y ? ANCHOR : UP);
  for (const id of fields) {
    const data = catalog.environments[id], terrain = expand(data.terrainRuns), cells = expand(data.directionRuns).map(i => data.directionPalette[i]), next = [...cells];
    const solid = (x, y) => x < 0 || y < 0 || x >= N || y >= N || want[y][x] === 1, changed = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (want[y][x] !== terrain[y * N + x]) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (x + u >= 0 && y + v >= 0 && x + u < N && y + v < N) changed.add((y + v) * N + x + u);
    if (sameCells && changed.size) throw Error(`CELLS_CHANGED ${id}`);
    let steered = 0;
    for (const i of changed) {
      const x = i % N, y = (i - x) / N; steered++;
      if (x === 0 || y === 0 || x === N - 1 || y === N - 1) { if (!solid(x, y) && !cells[i].escapeBoundary) next[i] = EDGE; continue; }
      if (x >= CORE || y >= CORE) { next[i] = NEUTRAL; continue; }
      if (solid(x, y)) { next[i] = OPEN; continue; }
      if (solid(x, y - 1) && !solid(x, y + 1)) {                          // below rock: out to the nearer end of its lower side
        let a = x, b = x; while (solid(a - 1, y - 1) && a > 0) a--; while (solid(b + 1, y - 1) && b < N - 1) b++; next[i] = x - a < b - x ? LEFT : RIGHT; continue;
      }
      next[i] = solid(x - 1, y) || solid(x + 1, y) || solid(x, y + 1) || solid(x - 1, y + 1) || solid(x + 1, y + 1) || solid(x - 1, y - 1) || solid(x + 1, y - 1) ? UP : OPEN;
    }
    for (const [i, c] of inCave) { if (solid(i % N, Math.floor(i / N))) throw Error(`CAVE_CLOSED ${i % N},${Math.floor(i / N)}`); if (!sameCells) next[i] = c; else if (c === ANCHOR && !cells[i].escapeAnchor) throw Error(`CAVE_NO_EXIT ${map} ${i}`); }
    const palette = [], index = new Map(), ids = next.map(c => { const k = key(c); if (!index.has(k)) { index.set(k, palette.length); palette.push(c); } return index.get(k); });
    const { width, height, wrap, base, adaptation } = data;
    catalog.environments[id] = { width, height, wrap, base, terrainRuns: runs(want.flat()), directionRuns: runs(ids), directionPalette: palette, caveGroups: plan.caveGroups, ...(fleeToEdges ? { fleeToEdges } : {}), adaptation };
    const env = createNativeHuntEnvironment(catalog.environments[id]);
    // No open ground is cut off that was not cut off before (hm10 always had yards of its own), and every cave can be reached from its mouth.
    const area = blocked => { const of = new Int16Array(N * N).fill(-1); let n = 0; for (let s = 0; s < N * N; s++) { if (of[s] >= 0 || blocked(s % N, Math.floor(s / N))) continue; const queue = [s]; of[s] = n;
      for (let q = 0; q < queue.length; q++) { const i = queue[q], x = i % N, y = (i - x) / N; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < N && v < N && !blocked(u, v) && of[v * N + u] < 0) { of[v * N + u] = n; queue.push(v * N + u); } } n++; } return { of, n }; };
    const before = area((x, y) => terrain[y * N + x] === 1), after = area((x, y) => env.isBlocked(x, y)), open = want.flat().filter(v => v !== 1).length;
    if (after.n > before.n) throw Error(`ISLAND ${id} ${before.n} areas before, ${after.n} now`);
    for (const c of caves) for (const [x, y] of c.anchorTiles) if (after.of[y * N + x] < 0 || after.of[y * N + x] !== after.of[c.mouthTile[1] * N + c.mouthTile[0]]) throw Error(`CAVE_UNREACHED ${c.id}`);
    report[id] = { open, changedCells: want.flat().filter((v, i) => v !== terrain[i]).length, steered, areas: after.n, caves: caves.length };
  }
}
const out = JSON.stringify(catalog) + (text.endsWith('\n') ? '\n' : '');
if (CHECK) { if (out !== text) throw Error('GRID_STALE'); } else fs.writeFileSync(CATALOG, out);
console.log(JSON.stringify(report, null, 1));
