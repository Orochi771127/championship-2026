// World map survival, batch 3: AI tamer teams.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { rollWorldTeams, WORLD_TEAM_RULES } from '../src/championship/worldMap/worldTeams.js';
import { rollWorldEntrants, worldEntrantsLeft, worldSeatCount, WORLD_ENTRANT_COUNT } from '../src/championship/worldMap/worldEntrants.js';
import { worldLobbySeats, worldLobbyTimes, WORLD_LOBBY_MS } from '../src/championship/worldMap/worldLobby.js';
import { createWorldRandom } from '../src/championship/worldMap/worldRandom.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';
import { buildTripWorld } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { worldRosterEntry } from '../src/championship/worldMap/worldBattleMoves.js';

const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
const zoneOf = (spawns = {}) => ({ mapId: 'hm02', fieldId: 'field_hm02_01', tier: 1, exits: [{ side: 'E', toMap: 'hm04', from: 80, to: 87 }], warps: [],
  spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const team = (fields = {}) => ({ id: 'R1', seat: 1, name: '小澄', look: 2, ai: true, speciesId: 'species-036', level: 2, mapId: 'hm02', status: 'ACTIVE', goal: 'FARM', coins: 120, heals: 2,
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

test('a trip rolls its 15 other entrants: named, a walker each, a partner with a kit, a zone of their own', () => {
  const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
  const world = buildTripWorld(expansions, { seed: 11 });
  const teams = rollWorldTeams(world, createWorldRandom(3));
  assert.equal(teams.length, WORLD_TEAM_RULES.count);
  assert.equal(teams.length, 15, '16 entrants with the player');
  assert.equal(new Set(teams.map(entry => entry.name)).size, teams.length, 'no two share a name');
  assert.equal(new Set(teams.map(entry => entry.look)).size, teams.length, 'no two share a walker');
  assert.equal(new Set(teams.map(entry => entry.mapId)).size, Math.min(teams.length, world.zones.length - 1), 'a zone each');
  assert.ok(teams.every(entry => entry.ai === true && Number.isInteger(entry.seat)), 'the record says who plays the seat');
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

test('CX-F3: a rival walks out from the exact centre of a circle', t => {
  const battle = battleOf({ rivals: [team()] }), { lead } = bodiesOf(battle);
  const { x, y, hp } = lead;
  const mark = { id: 9000, sourceId: 9001, team: 'W', shape: 'CIRCLE', x, y, radius: 72, hitsAt: 1.05, resolved: false, damage: 34, weight: 2 };
  battle.state.telegraphs.push(mark);
  while (!mark.resolved && battle.state.time < 2) battle.step(1 / 60);
  const travel = Math.hypot(lead.x - x, lead.y - y);
  t.diagnostic(JSON.stringify({ travel, loss: hp - lead.hp }));
  assert.ok(mark.resolved && travel > mark.radius + lead.radius);
  assert.equal(lead.hp, hp);
});

test('CX-F3: no reachable exit lets the rival try the next action', () => {
  const terrain = openField();
  const battle = createZoneBattle({ terrain, zone: zoneOf(), entry: HOME, partner: { speciesId: 'species-035' }, seed: 5, carry: { rivals: [team()] } });
  const { lead } = bodiesOf(battle);
  lead.x = lead.y = 808;
  // A closed wall surrounds open ground. The points beyond it are open too.
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) === 2) terrain.cells[(50 + dy) * 180 + 50 + dx] = 1;
  }
  battle.state.telegraphs.push({ team: 'W', shape: 'CIRCLE', x: lead.x - 1, y: lead.y, radius: 72, hitsAt: 1.05 });
  run(battle, 0.5);
  assert.equal(lead.imode, 'HOLD');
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

// ---- WORLD_SIXTEEN_20261218: 16 entrants -------------------------------------------------------
test('the entrants of a trip: names as players type them, none repeating the player\'s own name or walker', () => {
  for (const locale of ['zh-Hant', 'zh-Hans', 'ja', 'en', 'th', 'vi']) {
    for (let seed = 1; seed <= 40; seed++) {
      const entrants = rollWorldEntrants(createWorldRandom(seed), { locale, taken: { name: 'kai', look: 4 } });
      assert.equal(entrants.length, WORLD_ENTRANT_COUNT - 1);
      assert.deepEqual(entrants.map(entry => entry.seat), Array.from({ length: 15 }, (_, i) => i + 1));
      assert.equal(new Set(entrants.map(entry => entry.name.toLowerCase())).size, 15);
      assert.ok(!entrants.some(entry => entry.name.toLowerCase() === 'kai'), 'the player\'s own name is theirs alone');
      assert.ok(!entrants.some(entry => entry.look === 4), 'so is their walker');
      for (const entry of entrants) {
        // The name box's own limits (nativeOpeningState.js): 5 Chinese characters, 8 kana, 12 Latin letters.
        const limit = /[\u4e00-\u9fff]/.test(entry.name) ? 5 : /[\u3040-\u30ff]/.test(entry.name) ? 8 : 12;
        assert.ok(entry.name.length >= 2 && entry.name.length <= limit, entry.name);
        assert.ok(entry.look >= 0 && entry.look < 16);
      }
    }
  }
  assert.deepEqual(rollWorldEntrants(createWorldRandom(9)), rollWorldEntrants(createWorldRandom(9)), 'same seed, same entrants');
  // Most names are in the player's own language.
  const share = (locale, test) => { let hit = 0, all = 0; for (let seed = 1; seed <= 60; seed++) for (const entry of rollWorldEntrants(createWorldRandom(seed), { locale })) { all++; if (test.test(entry.name)) hit++; } return hit / all; };
  assert.ok(share('zh-Hant', /[\u4e00-\u9fff]/) > 0.45);
  assert.ok(share('en', /^[\x20-\x7e]+$/) > 0.55);
});

test('who is left counts the player and every entrant still on the trip; the seats say who played them', () => {
  const rivals = [team(), team({ id: 'R2', status: 'OUT' }), team({ id: 'R3', status: 'EXTRACTED' }), team({ id: 'R4', ai: false })];
  assert.equal(worldEntrantsLeft(rivals), 3);
  assert.equal(worldEntrantsLeft(rivals, false), 2);
  assert.deepEqual(worldSeatCount(rivals), { seats: 5, people: 2, ai: 3 });
  const battle = battleOf({ rivals: [team()] });
  assert.deepEqual(battle.summary().entrants, { seats: 2, people: 1, ai: 1, left: 2 });
});

test('away from the player the trip goes on: entrants fall to each other and to the wild, never all at once', () => {
  const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
  const left = [];
  for (const seed of [11, 12, 13]) {
    const world = buildTripWorld(expansions, { seed });
    const zone = world.zones.find(entry => entry.mapId === world.layout.startMap);
    const battle = createZoneBattle({ terrain: createWorldZoneTerrain(expansions.environments[zone.fieldId]), zone, entry: { x: 1440, y: 1440 }, partner: { speciesId: 'species-035' }, seed, world });
    assert.equal(battle.state.rivals.length, 15);
    assert.equal(worldEntrantsLeft(battle.state.rivals), 16, 'everyone starts');
    battle.state.tamer.hp = battle.state.tamer.maxHp = 1e9; battle.state.tamer.invulnUntil = 1e9;
    const events = run(battle, 600);
    const fallen = of(events, 'RIVAL_DEFEATED').filter(event => event.away);
    for (const event of fallen) assert.ok(event.name && event.mapId !== zone.mapId, 'a fall elsewhere names who fell');
    for (const event of fallen.filter(entry => entry.by)) assert.ok(event.byName && event.byName !== event.name, 'and who beat them');
    left.push(worldEntrantsLeft(battle.state.rivals));
  }
  // Ten minutes in: the trip has thinned, and it has not emptied.
  for (const count of left) assert.ok(count >= 4 && count <= 14, `left after 10 minutes: ${left}`);
});

test('the way in: 15 seats fill at uneven moments inside the board\'s time, each entrant in a seat of their own', () => {
  const times = worldLobbyTimes(createWorldRandom(4), 15);
  assert.equal(times.length, 15);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] >= times[i - 1]);
  assert.ok(times[0] > 0 && times.at(-1) <= WORLD_LOBBY_MS.fill);
  const gaps = times.map((at, i) => at - (times[i - 1] ?? 0));
  assert.ok(Math.max(...gaps) > 3 * Math.min(...gaps), 'not a metronome');
  assert.deepEqual([...worldLobbySeats(createWorldRandom(4), 15)].sort((a, b) => a - b), Array.from({ length: 15 }, (_, i) => i + 1));
  assert.ok(WORLD_LOBBY_MS.fill + WORLD_LOBBY_MS.hold <= 4500, 'the board is a few seconds, not a wait');
});

test('an entrant who walks in mid-zone gets its partner\'s own art, never a copy of the player', () => {
  const session = readFileSync(new URL('../src/championship/worldMap/worldMapSession.js', import.meta.url), 'utf8');
  const scene = readFileSync(new URL('../src/championship/worldMap/worldZoneScene.js', import.meta.url), 'utf8');
  // The art is asked for when they arrive, one load per species at a time.
  assert.match(session, /event\.type === 'RIVAL_ENTER'\) void preloadBodies\(\)/);
  assert.match(session, /bundleLoads\.has\(speciesId\)\) return bundleLoads\.get\(speciesId\)/);
  // Until it is in, the partner shows nothing (the fallback used to be the player's own walker)...
  assert.match(session, /if \(unit\.kind === 'RIVAL_PARTNER'\) return PIXI\.Texture\.EMPTY;/);
  // ...and the scene rebuilds the body once it is.
  assert.match(session, /pending: unit =>/);
  assert.match(scene, /speciesKey: art\.pending\?\.\(unit\) \? null : art\.speciesOf\?\.\(unit\) \?\? null/);
  assert.doesNotMatch(session, /__wmDebug/);
});
