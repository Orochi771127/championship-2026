// World map survival, batch 3: AI tamer teams.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { rollWorldTeams, WORLD_TEAM_RULES } from '../src/championship/worldMap/worldTeams.js';
import { createWorldRandom } from '../src/championship/worldMap/worldRandom.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';
import { buildTripWorld } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { worldRosterEntry } from '../src/championship/worldMap/worldBattleMoves.js';

const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
const zoneOf = (spawns = {}) => ({ mapId: 'hm02', fieldId: 'field_hm02_01', tier: 1, exits: [{ side: 'E', toMap: 'hm04', from: 80, to: 87 }], warps: [],
  spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const team = (fields = {}) => ({ id: 'R1', nameId: 0, speciesId: 'species-036', level: 2, mapId: 'hm02', status: 'ACTIVE', goal: 'FARM', coins: 120, heals: 2,
  tamerShare: 1, partnerShare: 1, bold: 0, nextTravelAt: 9999, arrivedAt: 0, ...fields });
const battleOf = ({ spawns, rivals, seed = 5, world = null }) =>
  createZoneBattle({ terrain: openField(), zone: zoneOf(spawns), entry: HOME, partner: { speciesId: 'species-035' }, seed, world, carry: { rivals } });
function run(battle, seconds, input = () => ({ x: 0, y: 0 })) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 30) { battle.step(1 / 30, input(battle.state)); events.push(...battle.takeEvents()); }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const bodiesOf = battle => ({ lead: battle.state.enemies.find(body => body.kind === 'RIVAL_TAMER'), mate: battle.state.enemies.find(body => body.kind === 'RIVAL_PARTNER') });

test('a trip rolls its teams: named, each with a partner that has a kit, spread over the near zones', () => {
  const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
  const world = buildTripWorld(expansions, { seed: 11 });
  const teams = rollWorldTeams(world, createWorldRandom(3));
  assert.equal(teams.length, WORLD_TEAM_RULES.count);
  assert.equal(new Set(teams.map(entry => entry.nameId)).size, teams.length);
  for (const entry of teams) {
    assert.ok(worldRosterEntry(entry.speciesId), entry.speciesId);
    assert.notEqual(entry.mapId, world.layout.startMap, 'nobody waits at the way in');
    assert.ok(['FARM', 'BOSS', 'EXTRACT'].includes(entry.goal));
  }
  assert.deepEqual(rollWorldTeams(world, createWorldRandom(3)), teams, 'same seed, same teams');
  assert.deepEqual(rollWorldTeams(null, createWorldRandom(3)), []);

  // Teams elsewhere move along the trip's map while the player is busy; some end up in the player's zone.
  const zone = world.zones.find(entry => entry.mapId === teams[0].mapId);
  const battle = createZoneBattle({ terrain: createWorldZoneTerrain(expansions.environments[zone.fieldId]), zone, entry: zone.spawns.packs[0], partner: { speciesId: 'species-035' }, seed: 1, world, carry: { rivals: teams } });
  assert.ok(battle.state.rivals.length === WORLD_TEAM_RULES.count);
  assert.ok(battle.state.enemies.some(body => body.kind === 'RIVAL_TAMER'), 'the team that is here stands on the ground');
  battle.state.tamer.hp = battle.state.tamer.maxHp = 1e9; battle.state.tamer.invulnUntil = 1e9;
  const before = battle.state.rivals.map(entry => entry.mapId).join(',');
  run(battle, 260);
  assert.notEqual(battle.state.rivals.map(entry => entry.mapId).join(','), before, 'teams moved on');
  assert.ok(battle.carryOut().rivals.length === WORLD_TEAM_RULES.count);
});

test('a team hunts the zone\'s packs with its partner and is paid for its own kills', () => {
  const battle = battleOf({ rivals: [team()], spawns: { packs: [{ x: 500, y: 500, size: 4, elite: false }, { x: 800, y: 500, size: 3, elite: false }] } });
  const { lead, mate } = bodiesOf(battle);
  assert.ok(lead && mate && mate.speciesId === 'species-036');
  assert.ok(Math.hypot(lead.x - HOME.x, lead.y - HOME.y) > 400, 'it does not start on top of the player');
  const events = run(battle, 45);
  assert.ok(of(events, 'DOWN').filter(event => event.kind === 'MINION').length >= 3);
  assert.equal(battle.state.kills, 0, 'not the player\'s kills');
  assert.ok(battle.state.rivals[0].coins > 120);
  assert.equal(of(events, 'RIVAL_HOSTILE').length, 0, 'a timid team far from the player minds its own business');
});

test('pointing the partner at a team starts a fight; a beaten tamer drops what the team carried', () => {
  const battle = battleOf({ rivals: [team({ heals: 0 })], spawns: { packs: [{ x: HOME.x + 420, y: HOME.y + 380, size: 2, elite: false }] } });
  const { lead, mate } = bodiesOf(battle);
  const hostileBefore = run(battle, 1);
  assert.equal(of(hostileBefore, 'HIT').filter(event => event.targetId === lead.id && event.sourceKind === 'PARTNER').length, 0);
  lead.x = HOME.x + 90; lead.y = HOME.y; mate.x = HOME.x + 110; mate.y = HOME.y + 20;
  assert.equal(battle.focus(lead.id), lead.id);
  const start = battle.takeEvents();
  assert.equal(of(start, 'RIVAL_HOSTILE')[0].reason, 'CHALLENGED');
  lead.hp = 12; lead.maxHp = 12;      // it cannot run far enough
  const events = run(battle, 20);
  const beaten = of(events, 'RIVAL_DEFEATED');
  if (beaten.length) {
    assert.equal(battle.state.rivals[0].status, 'OUT');
    assert.ok(of(events, 'DROP').filter(event => event.kind === 'COINS').length >= 3, 'its coins lie on the ground');
    assert.equal(battle.state.enemies.some(body => body.kind === 'RIVAL_TAMER' || body.kind === 'RIVAL_PARTNER'), false);
  } else {
    assert.ok(of(events, 'RIVAL_FLED').length === 1, 'or it got away through an exit');
  }
});

test('a bold team that sees a weaker, loaded player attacks; the fight is called off when the player gets away', () => {
  const battle = battleOf({ rivals: [team({ bold: 1, level: 6 })], spawns: {} });
  const { lead, mate } = bodiesOf(battle);
  lead.x = HOME.x + 150; lead.y = HOME.y; mate.x = HOME.x + 160; mate.y = HOME.y + 20;
  battle.state.partner.hp = Math.round(battle.state.partner.maxHp * 0.3);
  battle.state.carried.coins = 600;
  const events = run(battle, 4);
  assert.equal(of(events, 'RIVAL_HOSTILE')[0]?.reason, 'AMBUSH');
  assert.ok(of(events, 'HIT').some(event => event.sourceKind === 'RIVAL_PARTNER'), 'its partner attacks the player\'s side');
  // Far away for long enough: it gives up.
  battle.state.tamer.invulnUntil = 1e9;
  const away = run(battle, 16, state => { state.tamer.x = 300; state.tamer.y = 2600; state.partner.x = 320; state.partner.y = 2600; state.tamer.hp = state.tamer.maxHp; return { x: 0, y: 0 }; });
  assert.ok(of(away, 'RIVAL_CALM').length + of(away, 'RIVAL_LEFT').length + of(away, 'RIVAL_FLED').length >= 1);
});

test('a boss\'s area attacks hit a team as they hit the player, and a team heading for the boss fights it', () => {
  const battle = battleOf({ rivals: [team({ goal: 'BOSS', level: 4 })], spawns: { boss: { x: 600, y: 600 } } });
  battle.state.tamer.invulnUntil = 1e9;
  const events = run(battle, 50);
  const boss = battle.state.enemies.find(body => body.kind === 'BOSS');
  assert.ok(of(events, 'HIT').some(event => event.targetId === boss.id && event.sourceKind === 'RIVAL_PARTNER'), 'the team\'s partner hits the boss');
  assert.ok(of(events, 'HIT').some(event => (event.kind === 'RIVAL_TAMER' || event.kind === 'RIVAL_PARTNER') && event.sourceKind === 'BOSS'), 'the boss hits the team');
  assert.equal(battle.state.status, 'RUNNING');
});

test('a hurt team drinks, a broken one runs for an exit, and one that wants out uses the extraction point', () => {
  const hurt = battleOf({ rivals: [team()], spawns: {} });
  const a = bodiesOf(hurt);
  a.mate.hp = Math.round(a.mate.maxHp * 0.2);
  const drank = run(hurt, 2);
  assert.equal(of(drank, 'RIVAL_ITEM').length, 1);
  assert.equal(hurt.state.rivals[0].heals, 1);

  const broken = battleOf({ rivals: [team({ heals: 0 })], spawns: {} });
  const b = bodiesOf(broken);
  b.lead.x = 2700; b.lead.y = 1350; b.mate.hp = 0;
  const fled = run(broken, 12);
  assert.equal(of(fled, 'RIVAL_FLED').length, 1);
  assert.equal(broken.state.enemies.length, 0);

  const leaving = battleOf({ rivals: [team({ goal: 'EXTRACT' })], spawns: { extraction: { x: 700, y: 700 } } });
  const c = bodiesOf(leaving);
  c.lead.x = 720; c.lead.y = 700;
  const out = run(leaving, 8);
  assert.equal(of(out, 'RIVAL_EXTRACTED').length, 1);
  assert.equal(leaving.state.rivals[0].status, 'EXTRACTED');
  assert.ok(leaving.state.feed.some(entry => entry.type === 'RIVAL_EXTRACTED'), 'the player hears about it');
});
