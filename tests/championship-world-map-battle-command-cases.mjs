// World map survival: what the player commands (Owner 2026-12-01). The player walks, dodges and decides
// who to fight, where, and when to leave; the partner fights by itself. Two orders and one dodge:
// tap an enemy (focus), recall, and the tamer's own dodge.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES } from '../src/championship/worldMap/worldBattleRules.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const R = WORLD_BATTLE_RULES;
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
const QUIET = { ...R, damage: { ...R.damage, variance: 0, critChance: 0 }, elite: { ...R.elite, escort: [0, 0] } };
const battleOf = (spawns = {}, { rules = QUIET, terrain = openField(), seed = 5 } = {}) => createZoneBattle({ terrain, entry: HOME, partner: { speciesId: 'species-035' }, seed, rules, boonChoice: 'OFF',
  zone: { mapId: 'hm02', fieldId: 'field_hm02_01', tier: 0, exits: [], warps: [], spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } } });
function run(battle, seconds, input = () => ({ x: 0, y: 0 }), each = null) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 60) {
    battle.step(1 / 60, input(battle.state));
    for (const event of battle.takeEvents()) events.push(event);
    if (each?.(battle.state, events) === false) break;
  }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mark = (s, fields) => s.telegraphs.push({ id: 9000 + s.telegraphs.length, shape: 'CIRCLE', x: 0, y: 0, radius: 40, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: s.time, hitsAt: s.time,
  resolved: false, team: 'W', sourceId: 0, damage: 50, weight: 2, element: null, status: null, moveId: null, friendly: false, ...fields });

test('recall: the partner drops what it chases, runs back without teleporting, and takes on whoever is near its tamer', () => {
  const battle = battleOf({ packs: [{ x: HOME.x + 330, y: HOME.y, size: 0, elite: true }, { x: HOME.x - 60, y: HOME.y + 30, size: 2, elite: false }] });
  const s = battle.state, away = s.enemies.find(body => body.kind === 'ELITE'), near = s.enemies.filter(body => body.kind === 'MINION');
  for (const body of s.enemies) { body.maxHp = body.hp = 1e6; body.thinkAt = 1e9; }   // they stand and take it
  s.tamer.maxHp = s.tamer.hp = 1e6;
  assert.equal(battle.focus(away.id), away.id);
  run(battle, 4);
  assert.ok(far(s.partner, away) < 120 && far(s.partner, s.tamer) > 180, 'it went out to the elite it was pointed at');
  assert.equal(battle.recall(), true);
  assert.equal(s.focusId, null, 'the order to chase is dropped');
  assert.ok(s.recallUntil > s.time + R.recall.seconds - 0.1);
  let previous = { x: s.partner.x, y: s.partner.y }, longest = 0, back = null;
  const events = run(battle, 5, undefined, state => {
    longest = Math.max(longest, far(state.partner, previous)); previous = { x: state.partner.x, y: state.partner.y };
    if (back === null && far(state.partner, state.tamer) <= R.recall.arrive + 4) back = state.time;
    return true;
  });
  assert.ok(back !== null && back - (s.recallUntil - R.recall.seconds) < 3.5, 'it is back within a few seconds');
  assert.ok(longest < 30, `it ran every step of the way (longest step ${longest.toFixed(1)} px)`);
  assert.ok(s.tamer.invulnUntil <= s.time && s.tamer.shield === 0, 'nothing shields the tamer');
  const hits = of(events, 'HIT').filter(event => event.sourceKind === 'PARTNER');
  assert.ok(hits.some(event => near.some(body => body.id === event.targetId)), 'it fights the minions beside its tamer');
  const afterArrival = hits.filter(event => event.targetId === away.id && of(events, 'RECALL').length);
  assert.equal(afterArrival.length, 0, 'and leaves the far elite alone');
  // It ends by itself, or at once when the player points at an enemy again.
  const later = run(battle, R.recall.seconds);
  assert.equal(of(later, 'RECALL_END')[0].reason, 'TIME');
  assert.equal(s.recallUntil, 0);
  battle.recall();
  battle.focus(away.id);
  assert.equal(of(battle.takeEvents(), 'RECALL_END')[0].reason, 'FOCUS');
  assert.equal(s.recallUntil, 0);
});

test('dodge: a short dash the way the tamer walks, on a cooldown, that goes through a hit', () => {
  const battle = battleOf();
  const s = battle.state, rule = R.tamer.dodge;
  s.partner.hp = 0;
  run(battle, 0.3, () => ({ x: 0, y: -1 }));
  const from = { x: s.tamer.x, y: s.tamer.y };
  assert.equal(battle.dodge(), true, 'no direction given: the way it last walked');
  assert.equal(battle.dodge(1, 0), false, 'not again at once');
  run(battle, rule.seconds + 0.05);
  assert.ok(Math.abs(s.tamer.x - from.x) < 1 && Math.abs((from.y - s.tamer.y) - rule.distance) < 4, `it dashed ${(from.y - s.tamer.y).toFixed(0)} px up`);
  assert.ok(Math.abs(s.dodgeReadyAt - (s.time - rule.seconds - 0.05) - rule.cooldown) < 0.05);
  run(battle, rule.cooldown);
  // Through a blow and a shot that land mid-dash.
  assert.equal(battle.dodge(1, 0), true);
  mark(s, { x: s.tamer.x, y: s.tamer.y, radius: 200, damage: 80 });
  s.bullets.push({ id: 9990, x: s.tamer.x + 3, y: s.tamer.y, vx: 0, vy: 0, radius: 3, color: 0, kind: 'AIMED', team: 'W', damage: 30, bornAt: 0, dieAt: 99, sourceId: 0, element: null });
  const through = run(battle, 0.05);
  assert.equal(s.tamer.hp, s.tamer.maxHp, 'nothing lands during the dash');
  assert.ok(of(through, 'DODGED').length >= 1);
  assert.equal(of(through, 'NEAR_MISS')[0].through, true, 'dodging through a blow is a near miss');
  // After it, the same blow hurts.
  run(battle, rule.seconds + 0.1);
  mark(s, { x: s.tamer.x, y: s.tamer.y, radius: 200, damage: 80 });
  run(battle, 0.05);
  assert.equal(s.tamer.hp, s.tamer.maxHp - 80);
  // A wall stops it.
  const runs = [];
  for (let y = 0; y < 180; y++) runs.push([88, 0], [1, 1], [91, 0]);
  const walled = battleOf({}, { terrain: createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: runs }) });
  walled.state.tamer.x = 88 * 16 + 30;
  walled.dodge(-1, 0);
  run(walled, rule.seconds + 0.1);
  assert.ok(walled.state.tamer.x >= 89 * 16 + R.tamer.radius - 1, 'it does not pass through blocked ground');
  // Straight into a wall it does not start at all, and the cooldown is not spent.
  const cornered = battleOf({}, { terrain: createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: runs }) });
  cornered.state.tamer.x = 89 * 16 + R.tamer.radius + 2;
  assert.equal(cornered.dodge(-1, 0), false);
  assert.equal(cornered.state.dodgeReadyAt, 0);
  assert.equal(cornered.takeEvents().some(event => event.type === 'DODGE_BLOCKED'), true);
  assert.equal(cornered.dodge(1, 0), true, 'away from the wall it works');
});

test('some of a pack go round the partner for the tamer, so a busy partner leaves its tamer exposed', () => {
  const battle = battleOf({ packs: [{ x: HOME.x + 150, y: HOME.y, size: 6, elite: false }] }, { rules: { ...QUIET, rushShare: 1 } });
  const s = battle.state;
  s.tamer.maxHp = s.tamer.hp = 1e6; s.partner.maxHp = s.partner.hp = 1e6;
  // The partner stands between the pack and its tamer.
  s.partner.x = HOME.x + 90; s.partner.y = HOME.y;
  for (const body of s.enemies) { body.maxHp = body.hp = 1e6; body.alert = true; }
  run(battle, 2.5, state => { state.partner.x = HOME.x + 90; state.partner.y = HOME.y; return { x: 0, y: 0 }; });
  const hunters = s.enemies.filter(body => body.hunter), others = s.enemies.filter(body => !body.hunter);
  assert.equal(hunters.length, 2, 'one in three of a pack of six');
  assert.ok(hunters.every(body => body.targetId === s.tamer.id), 'they go for the tamer though the partner is nearer');
  assert.ok(others.every(body => body.targetId === s.partner.id), 'the rest take whoever is nearest');
  assert.ok(Math.min(...hunters.map(body => far(body, s.tamer))) < 40, 'and they reach the tamer');
});

test('the partner knocked out does not end the trip: the tamer can still dodge, walk and leave', () => {
  const battle = battleOf({ extraction: { x: HOME.x + 200, y: HOME.y } });
  const s = battle.state;
  s.partner.hp = 1;
  mark(s, { x: s.partner.x, y: s.partner.y, radius: 10, damage: 999 });
  const events = run(battle, 0.1);
  assert.equal(of(events, 'PARTNER_DOWN').length, 1);
  assert.equal(s.status, 'RUNNING');
  assert.equal(battle.recall(), false, 'there is nobody to call back');
  assert.equal(battle.dodge(1, 0), true);
  run(battle, 12, state => ({ x: Math.sign(state.extraction.x - state.tamer.x), y: 0 }), state => !state.extraction.open);
  assert.equal(s.extraction.open, true);
  assert.equal(battle.leave(), true);
  assert.equal(s.status, 'EXTRACTED');
  assert.equal(battle.summary().partnerDowns, 1);
});
