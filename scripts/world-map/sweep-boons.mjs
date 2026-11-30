// Measures the world map boons by playing many seeded fights with no screen (2026-12-01).
//
//   node scripts/world-map/sweep-boons.mjs [--seeds 8] [--seconds 90] [--map hm05]
//
// Two questions a boon table must answer before anyone balances it by feel:
//  1. Does each boon move the number it is meant to move, by enough to matter and not by
//     so much that it is the only sensible pick? (each boon alone against no boon)
//  2. Do trips end up with different sets of boons, and is any one boon always taken?
//     (many simulated runs of choices by a picker that takes the strongest on offer)
// The bar: one stack must move its number by 8% (4% for a boon that stacks three times or more) and by no
// more than 60%.
// A scripted tamer walks at the nearest enemy, keeps a distance, steps out of circles and
// picks up what drops. It is not a player; it holds the fights still enough to compare.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import { buildTripWorld } from '../../src/championship/worldMap/worldLayoutPlanner.js';
import { createWorldZoneTerrain } from '../../src/championship/worldMap/worldZoneTerrain.js';
import { createZoneBattle } from '../../src/championship/worldMap/worldBattle.js';
import { createWorldNav } from '../../src/championship/worldMap/worldBattleNav.js';
import { createWorldBoons, emptyWorldMods, WORLD_BOONS, worldBoon } from '../../src/championship/worldMap/worldBoons.js';
import { createWorldRandom } from '../../src/championship/worldMap/worldRandom.js';
import { WORLD_BATTLE_RULES } from '../../src/championship/worldMap/worldBattleRules.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2), option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback; };
const SEEDS = Number(option('--seeds', 8)), SECONDS = Number(option('--seconds', 90)), MAP = option('--map', 'hm05');
// --hpScale tries another partner life scale; --base stops after the two no-boon lines (for tuning the fight itself).
const HP_SCALE = Number(option('--hpScale', WORLD_BATTLE_RULES.partner.hpScale)), BASE_ONLY = args.includes('--base');
const RULES = { ...WORLD_BATTLE_RULES, partner: { ...WORLD_BATTLE_RULES.partner, hpScale: HP_SCALE } };
const expansions = JSON.parse(readFileSync(resolve(ROOT, 'src/data/championship/catalogs/hunt-art-expansions-20261023.json'), 'utf8'));
const world = buildTripWorld(expansions, { seed: 11 });
const zone = world.zones.find(entry => entry.mapId === MAP);
const terrain = createWorldZoneTerrain(expansions.environments[zone.fieldId]), nav = createWorldNav(terrain);
// What each boon is FOR: the number it should move.
const PURPOSE = { 'partner.might': 'dealt', 'partner.swift': 'dealt', 'partner.ultimate': 'dealt', 'trip.glass': 'dealt', 'partner.vital': 'safety', 'partner.leech': 'safety',
  'partner.secondWind': 'insurance', 'tamer.vital': 'safety', 'tamer.ward': 'safety', 'tamer.nearMiss': 'skill', 'tamer.swift': 'skill', 'tamer.roll': 'skill',   // the scripted tamer neither kites nor dodges, so it cannot show what feet are worth 'card.deck': 'skill', 'supply.strong': 'safety',
  'trip.magnet': 'coins', 'trip.greed': 'coins', 'trip.curse': 'coins' };

// hard: the trip is already twelve minutes old (danger 7), where staying alive is the question.
function fight(seed, boons, hard = false) {
  const pack = zone.spawns.packs[0], entry = terrain.nearestOpen(pack.x + 220, pack.y + 40, 6, 24) ?? pack;
  const battle = createZoneBattle({ terrain, zone, entry, world: null, seed, boonChoice: 'OFF', rules: RULES, partner: { speciesId: 'species-034' }, bring: { 'supply:vigor': 3, 'field:medkit': 2, 'field:revive': 1 },
    carry: boons || hard ? { boons: boons ?? {}, time: hard ? 725 : 0, level: hard ? 6 : 1 } : null });
  const s = battle.state, dir = { x: 0, y: 0 }, out = { dealt: 0, taken: 0, coins: 0, kills: 0, seconds: 0, downs: 0, low: 1 };
  const life = s.tamer.maxHp + s.partner.maxHp;
  const started = s.time;
  for (let t = 0; t < (hard ? SECONDS * 2 : SECONDS) && s.status === 'RUNNING'; t += 1 / 30) {
    let input = { x: 0, y: 0 }, goal = null, far = Infinity;
    for (const body of s.enemies) { if (body.hp <= 0 || body.team !== 'W') continue; const d = Math.hypot(body.x - s.tamer.x, body.y - s.tamer.y); if (d < far) { far = d; goal = body; } }
    const drop = s.drops.find(item => Math.hypot(item.x - s.tamer.x, item.y - s.tamer.y) < 140);
    if (goal && far > 135) { if (nav.steer(nav.fieldTo(goal.x, goal.y), s.tamer.x, s.tamer.y, dir) >= 0) input = { x: dir.x, y: dir.y }; }
    else if (goal && far < 85) input = { x: (s.tamer.x - goal.x) / far, y: (s.tamer.y - goal.y) / far };
    else if (drop) input = { x: Math.sign(drop.x - s.tamer.x), y: Math.sign(drop.y - s.tamer.y) };
    for (const mark of s.telegraphs) {
      if (mark.resolved || mark.team !== 'W') continue;
      const dx = s.tamer.x - mark.x, dy = s.tamer.y - mark.y, d = Math.hypot(dx, dy) || 1;
      if (mark.shape === 'CIRCLE' && d < mark.radius + 14) input = { x: dx / d, y: dy / d };
    }
    battle.step(1 / 30, input);
    out.low = Math.min(out.low, s.partner.hp / s.partner.maxHp);
    if (s.tamer.hp < s.tamer.maxHp * 0.5) battle.useItem('field:medkit');
    if (s.partner.hp > 0 && s.partner.hp < s.partner.maxHp * 0.4) battle.useItem('supply:vigor');
    if (s.partner.hp <= 0) battle.useItem('field:revive');
    if (s.hand.some(card => card.charges > 0 && s.time >= card.readyAt) && s.tamer.hp < s.tamer.maxHp * 0.7) battle.throwCard(s.hand.findIndex(card => card.charges > 0), s.tamer.x, s.tamer.y);
    for (const event of battle.takeEvents()) {
      if (event.type === 'HIT' && event.sourceKind === 'PARTNER') out.dealt += event.amount;
      else if (event.type === 'HIT' && (event.kind === 'TAMER' || event.kind === 'PARTNER')) out.taken += event.amount;
      else if (event.type === 'PARTNER_DOWN') out.downs++;
    }
  }
  out.coins = s.coins; out.kills = s.kills; out.seconds = s.time - started; out.fell = s.status === 'DEFEATED' ? 1 : 0;
  // Safety: the share of the side's life left untouched per minute fought (higher is safer), less a charge for each time the partner fell.
  out.safety = 1 - Math.min(1, out.taken / life / Math.max(1, out.seconds / 60) / 3) - out.downs * 0.1 - (s.status === 'DEFEATED' ? 0.5 : 0);
  return out;
}
// Damage is measured on its own: one elite that cannot die, a tamer that cannot fall, a minute of hitting it.
// (In a real fight the total is capped by how many enemies there are to hit, which hides a damage boon.)
function bench(seed, boons) {
  const open = createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
  const battle = createZoneBattle({ terrain: open, entry: { x: 1400, y: 1400 }, seed, boonChoice: 'OFF', partner: { speciesId: 'species-034' }, carry: boons ? { boons } : null,
    rules: { ...RULES, elite: { ...RULES.elite, escort: [0, 0] } },
    zone: { mapId: 'hm02', fieldId: 'bench', tier: 0, exits: [], warps: [], spawns: { packs: [{ x: 1480, y: 1400, size: 0, elite: true }], chests: [], boss: null, extraction: null } } });
  const s = battle.state, foe = s.enemies[0];
  foe.maxHp = foe.hp = 1e9; s.tamer.maxHp = s.tamer.hp = 1e9; s.partner.maxHp = s.partner.hp = 1e9;
  battle.setStrategy('ATTACK');
  let dealt = 0;
  for (let t = 0; t < 60; t += 1 / 30) { battle.step(1 / 30, { x: 0, y: 0 }); for (const event of battle.takeEvents()) if (event.type === 'HIT' && event.sourceKind === 'PARTNER') dealt += event.amount; }
  return { dealt };
}
const mean = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
const seeds = Array.from({ length: SEEDS }, (_, i) => 101 + i * 7);
const base = seeds.map(seed => fight(seed, null)), baseHard = seeds.map(seed => fight(seed, null, true)), baseBench = seeds.map(seed => bench(seed, null));
console.log(`zone ${MAP} (tier ${zone.tier}), ${SEEDS} seeds x ${SECONDS} s, partner species-034`);
console.log(`no boon, start of a trip: dealt ${mean(base, 'dealt').toFixed(0)}, taken ${mean(base, 'taken').toFixed(0)}, coins ${mean(base, 'coins').toFixed(0)}, kills ${mean(base, 'kills').toFixed(1)}`);
console.log(`no boon, a minute on a target that cannot die: dealt ${mean(baseBench, 'dealt').toFixed(0)}`);
console.log(`no boon, twelve minutes in (danger 7): alive for ${mean(baseHard, 'seconds').toFixed(0)} s of ${SECONDS * 2}, tamer fell in ${(mean(baseHard, 'fell') * 100).toFixed(0)}% of fights, partner down ${mean(baseHard, 'downs').toFixed(1)} times, partner's lowest life ${(mean(baseHard, 'low') * 100).toFixed(0)}%`);
if (BASE_ONLY) process.exit(0);
const value = {}, flags = [];
console.log('\nboon                   purpose  dealt   coins   alive   verdict');
for (const boon of WORLD_BOONS) {
  const rows = seeds.map(seed => fight(seed, { [boon.id]: 1 }));
  const change = key => (mean(rows, key) - mean(base, key)) / Math.max(1e-9, Math.abs(mean(base, key)));
  const hardRows = seeds.map(seed => fight(seed, { [boon.id]: 1 }, true));
  // Staying alive: seconds survived in the hard fight, with a charge for each time the partner fell.
  const alive = rowsOf => mean(rowsOf, 'seconds') - mean(rowsOf, 'downs') * 6;
  const benchRows = seeds.map(seed => bench(seed, { [boon.id]: 1 }));
  const dealt = (mean(benchRows, 'dealt') - mean(baseBench, 'dealt')) / mean(baseBench, 'dealt'), coins = change('coins'), safety = (alive(hardRows) - alive(baseHard)) / Math.max(1, alive(baseHard));
  const purpose = PURPOSE[boon.id], moved = purpose === 'dealt' ? dealt : purpose === 'coins' ? coins : safety;
  // A boon that rewards the player's own timing cannot be judged by a scripted tamer.
  const verdict = purpose === 'skill' ? 'needs a player' : purpose === 'insurance' ? 'pays only when needed' : moved < (boon.max >= 3 ? 0.04 : 0.08) ? 'TOO WEAK' : moved > 0.6 ? 'TOO STRONG' : 'ok';
  if (verdict.startsWith('TOO')) flags.push(`${boon.id} ${verdict} (${(moved * 100).toFixed(0)}%)`);
  // One number to compare boons by: what a careful player would weigh.
  value[boon.id] = Math.max(0, dealt) + Math.max(0, coins) * 0.6 + safety;
  console.log(`${boon.id.padEnd(22)} ${purpose.padEnd(7)} ${(dealt * 100).toFixed(0).padStart(5)}%  ${(coins * 100).toFixed(0).padStart(5)}%  ${(safety * 100).toFixed(0).padStart(5)}%  ${verdict}`);
}

// Runs of choices: eight offers a trip, one picker that takes the strongest and one that picks at random.
function draft(seed, pick) {
  const state = { time: 0, tamer: { x: 0, y: 0 }, hand: [] }, mods = emptyWorldMods();
  const boons = createWorldBoons({ state, carry: null, random: createWorldRandom(seed), emit: () => {}, refreshStats: () => {}, systems: { items: { addCharge: () => true } } }, mods, { choice: 'PAUSE' });
  const offered = {}, taken = {};
  for (let n = 0; n < 8; n++) {
    boons.earn(n === 5 ? 'BOSS' : 'LEVEL');
    if (!state.offer) break;
    for (const id of state.offer.options) offered[id] = (offered[id] ?? 0) + 1;
    const index = pick(state.offer.options, seed + n);
    taken[state.offer.options[index]] = (taken[state.offer.options[index]] ?? 0) + 1;
    boons.choose(index);
  }
  return { offered, taken, set: state.boons.map(boon => `${boon.id}x${boon.stacks}`).sort().join(' ') };
}
const greedy = options => options.reduce((best, id, index) => (value[id] > value[options[best]] ? index : best), 0);
const RUNS = 200, greedyRuns = [], randomRuns = [];
for (let seed = 1; seed <= RUNS; seed++) { greedyRuns.push(draft(seed, greedy)); randomRuns.push(draft(seed, (options, salt) => createWorldRandom(salt * 31).int(0, options.length - 1))); }
const variety = runs => { let differ = 0, pairs = 0; for (let a = 0; a < runs.length; a += 7) for (let b = a + 1; b < runs.length; b += 13) { pairs++; if (runs[a].set !== runs[b].set) differ++; } return differ / pairs; };
const rate = {};
for (const boon of WORLD_BOONS) {
  const offered = greedyRuns.reduce((sum, run) => sum + (run.offered[boon.id] ?? 0), 0), taken = greedyRuns.reduce((sum, run) => sum + (run.taken[boon.id] ?? 0), 0);
  rate[boon.id] = offered ? taken / offered : 0;
}
const picked = Object.entries(rate).sort((a, b) => b[1] - a[1]);
const share = id => greedyRuns.reduce((sum, run) => sum + (run.taken[id] ?? 0), 0) / (RUNS * 8);
console.log(`\n${RUNS} runs of eight choices:`);
console.log(`  different sets of boons between two trips: random picker ${(variety(randomRuns) * 100).toFixed(0)}%, strongest-first picker ${(variety(greedyRuns) * 100).toFixed(0)}% (wanted: 60% or more)`);
console.log(`  taken when offered, strongest-first picker: ${picked.slice(0, 4).map(([id, r]) => `${id} ${(r * 100).toFixed(0)}%`).join(', ')} ... ${picked.slice(-3).map(([id, r]) => `${id} ${(r * 100).toFixed(0)}%`).join(', ')}`);
const hog = WORLD_BOONS.map(boon => [boon.id, share(boon.id)]).sort((a, b) => b[1] - a[1])[0];
console.log(`  largest share of all picks: ${hog[0]} ${(hog[1] * 100).toFixed(0)}% (wanted: 35% or less)`);
const never = picked.filter(([id, r]) => r < 0.05 && !['skill', 'insurance'].includes(PURPOSE[id])).map(([id]) => id);
if (never.length) flags.push(`never the strongest on offer: ${never.join(', ')}`);
console.log(flags.length ? `\nFLAGS:\n  ${flags.join('\n  ')}` : '\nno flags');
