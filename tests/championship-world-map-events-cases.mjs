// World map survival: events on the ground (2026-12-01): spring, merchant, shrine, cursed chest, trial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES } from '../src/championship/worldMap/worldBattleRules.js';
import { placeWorldEvents, rollMerchantWares, WORLD_EVENT_KINDS, WORLD_EVENT_PACE, WORLD_EVENT_RULES } from '../src/championship/worldMap/worldEvents.js';
import { worldBoon } from '../src/championship/worldMap/worldBoons.js';
import { createWorldRandom } from '../src/championship/worldMap/worldRandom.js';
import { buildTripWorld } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { createWorldZoneTerrain, worldReachable } from '../src/championship/worldMap/worldZoneTerrain.js';
import { worldStartSpot } from '../src/championship/worldMap/worldRun.js';

const R = WORLD_BATTLE_RULES, E = WORLD_EVENT_RULES;
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
const SPOT = { x: 1600, y: 1400 };
const zoneWith = (kind, { tier = 2, spawns = {}, mapId = 'hm04' } = {}) => ({ mapId, fieldId: `field_${mapId}_01`, tier, exits: [], warps: [],
  events: [{ kind, x: SPOT.x, y: SPOT.y }], spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const battleOf = (kind, { carry = null, tier, spawns, mapId, seed = 5 } = {}) =>
  createZoneBattle({ terrain: openField(), zone: zoneWith(kind, { tier, spawns, mapId }), entry: HOME, partner: { speciesId: 'species-035' }, seed, carry, boonChoice: 'PAUSE' });
function run(battle, seconds, input = () => ({ x: 0, y: 0 }), each = null) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 30) {
    if (battle.state.offer) battle.chooseBoon(0);
    battle.step(1 / 30, input(battle.state));
    for (const event of battle.takeEvents()) events.push(event);
    if (each?.(battle.state, events) === false) break;
  }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const standAt = (battle, x = SPOT.x - 10, y = SPOT.y) => { battle.state.tamer.x = x; battle.state.tamer.y = y; battle.step(1 / 30, { x: 0, y: 0 }); return battle.takeEvents(); };

test('placement: seeded per trip and zone, rest by the way in, never two risks in a pair, on open ground away from what is there', () => {
  const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
  const world = buildTripWorld(expansions, { seed: 22 });
  const seen = new Set();
  for (const zone of world.zones) {
    const terrain = createWorldZoneTerrain(expansions.environments[zone.fieldId]);
    const events = placeWorldEvents(zone, terrain, world.seed);
    assert.deepEqual(placeWorldEvents(zone, terrain, world.seed), events, 'same trip, same events');
    assert.ok(events.length >= 1 && events.length <= E.count.max, `${zone.mapId}: ${events.length}`);
    if (zone.stepsFromStart === 0) assert.ok(events.every(event => E.startKinds.includes(event.kind)), 'only rest by the way in');
    if (events.length === 2) assert.ok(events.some(event => WORLD_EVENT_PACE[event.kind] === 'rest'), `${zone.mapId}: a pair is never two risks`);
    assert.equal(new Set(events.map(event => event.kind)).size, events.length, 'no kind twice in a zone');
    for (const event of events) {
      seen.add(event.kind);
      assert.ok(terrain.walkableAt(event.x, event.y) && !terrain.waterAt(event.x, event.y));
      for (const other of events) if (other !== event) assert.ok(Math.hypot(other.x - event.x, other.y - event.y) >= E.spacing);
      for (const pack of zone.spawns.packs) assert.ok(Math.hypot(pack.x - event.x, pack.y - event.y) >= E.keepFrom.pack);
      if (zone.spawns.boss) assert.ok(Math.hypot(zone.spawns.boss.x - event.x, zone.spawns.boss.y - event.y) >= E.keepFrom.boss);
      if (zone.spawns.extraction) assert.ok(Math.hypot(zone.spawns.extraction.x - event.x, zone.spawns.extraction.y - event.y) >= E.keepFrom.extraction);
    }
  }
  assert.deepEqual([...seen].sort(), [...WORLD_EVENT_KINDS].sort(), 'a trip has every kind somewhere');
  const other = buildTripWorld(expansions, { seed: 23 });
  const zone = other.zones.find(entry => entry.mapId === 'hm02'), terrain = createWorldZoneTerrain(expansions.environments[zone.fieldId]);
  assert.notDeepEqual(placeWorldEvents(zone, terrain, other.seed), placeWorldEvents({ ...zone, spawns: zone.spawns }, terrain, world.seed), 'another trip, other events');
});

// Owner 2026-12-23: every thing of the world map must stand where it can be used on the new maps too.
test('on every map, trip after trip, a tamer can walk to each thing and to each start: none stands in an opening closed in by rock', () => {
  const expansions = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8')), ground = new Map();
  let things = 0;
  for (let trip = 1; trip <= 24; trip++) {
    const world = buildTripWorld(expansions, { seed: trip * 7919 });
    for (const zone of world.zones) {
      if (!ground.has(zone.fieldId)) ground.set(zone.fieldId, createWorldZoneTerrain(expansions.environments[zone.fieldId]));
      const terrain = ground.get(zone.fieldId), reachable = worldReachable(zone, terrain), { spawns } = zone;
      for (const spot of [...placeWorldEvents(zone, terrain, world.seed), ...spawns.chests, ...spawns.packs, spawns.boss, spawns.extraction, worldStartSpot(zone, terrain)]) {
        if (!spot) continue;
        things++;
        assert.ok(reachable(spot.x, spot.y), `${zone.mapId}, trip ${world.seed}: ${spot.kind ?? ''} at ${spot.x},${spot.y}`);
      }
    }
  }
  assert.ok(things > 4000, `${things}`);
  // The rule itself: a pocket walled in on every side is not reachable, water is, and a zone without ways in is open everywhere.
  const cells = Array.from({ length: 180 * 180 }, () => 0);
  for (let n = 60; n <= 80; n++) for (const [x, y] of [[n, 60], [n, 80], [60, n], [80, n]]) cells[y * 180 + x] = 1;
  cells[100 * 180 + 100] = 2;
  const boxed = createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: cells.map(value => [1, value]) }), at = tile => tile * 16 + 8;
  const walk = worldReachable({ exits: [{ side: 'N', from: 80, to: 88 }], warps: [] }, boxed);
  assert.deepEqual([walk(at(70), at(70)), walk(at(60), at(70)), walk(at(100), at(100)), walk(at(20), at(170))], [false, false, true, true]);
  assert.equal(worldReachable({ exits: [{ side: 'N', from: 80, to: 88 }], warps: [{ a: [70, 70], b: [90, 90] }] }, boxed)(at(65), at(75)), true, 'a warp point opens it');
  assert.equal(worldReachable({ exits: [], warps: [] }, boxed)(at(70), at(70)), true);
});

test('nothing starts by walking over it; the player starts it, standing there', () => {
  const battle = battleOf('SHRINE');
  const s = battle.state, event = s.events[0];
  assert.equal(battle.activateEvent(event.id), false, 'from afar it does nothing');
  const near = standAt(battle);
  assert.equal(of(near, 'EVENT_NEAR')[0].kind, 'SHRINE');
  assert.equal(s.nearEvent, event.id);
  run(battle, 3);
  assert.equal(s.tamer.hp, s.tamer.maxHp, 'standing on it costs nothing');
  assert.equal(event.status, 'READY');
});

test('a spring heals both, gets a fallen partner back up, and is used once even after leaving the zone', () => {
  const battle = battleOf('SPRING'), s = battle.state;
  s.tamer.hp = 40; s.partner.hp = 0;
  standAt(battle);
  assert.equal(battle.activateEvent(), true);
  const events = battle.takeEvents();
  assert.equal(of(events, 'PARTNER_UP')[0].reason, 'SPRING');
  assert.equal(s.partner.hp, Math.round(s.partner.maxHp * E.spring.revive));
  assert.equal(s.tamer.hp, 40 + Math.round(s.tamer.maxHp * E.spring.heal));
  assert.equal(of(events, 'EVENT_DONE')[0].revived, true);
  assert.equal(battle.activateEvent(), false, 'once');
  const back = battleOf('SPRING', { carry: battle.carryOut() });
  assert.equal(back.state.events[0].status, 'DONE', 'still used when the player comes back');
});

test('a shrine takes a quarter of the tamer\'s life for a choice of better boons, and refuses when that would be all of it', () => {
  const battle = battleOf('SHRINE'), s = battle.state;
  standAt(battle);
  assert.equal(battle.activateEvent(), true);
  const events = battle.takeEvents();
  assert.equal(of(events, 'SHRINE_PAID')[0].hp, Math.round(s.tamer.maxHp * E.shrine.cost));
  assert.equal(s.tamer.hp, s.tamer.maxHp - Math.round(s.tamer.maxHp * E.shrine.cost));
  const offer = of(events, 'BOON_OFFER')[0];
  assert.equal(offer.reason, 'SHRINE');
  assert.ok(offer.options.every(id => worldBoon(id).rarity >= 2), 'no common boon at a shrine');
  const poor = battleOf('SHRINE');
  poor.state.tamer.hp = Math.round(poor.state.tamer.maxHp * E.shrine.cost);
  standAt(poor);
  assert.equal(poor.activateEvent(), false);
  assert.equal(of(poor.takeEvents(), 'EVENT_REFUSED')[0].reason, 'LIFE');
  assert.equal(poor.state.events[0].status, 'READY', 'it can still be used later');
});

test('a merchant sells for carried coins while the tamer stands at the stall', () => {
  const wares = rollMerchantWares(createWorldRandom(7), 4);
  assert.equal(wares.length, E.merchant.wares);
  assert.equal(new Set(wares.map(ware => ware.id)).size, wares.length);
  const base = E.merchant.stock.find(row => row.id === wares[0].id).price;
  assert.equal(wares[0].price, Math.round(base * (1 + E.merchant.tierMarkup * 4) / 5) * 5, 'dearer further out');

  const battle = battleOf('MERCHANT', { tier: 0 }), s = battle.state;
  assert.equal(s.shop, null);
  const open = standAt(battle);
  assert.equal(of(open, 'SHOP_OPEN').length, 1);
  assert.equal(s.shop.wares.length, E.merchant.wares);
  const cheapest = s.shop.wares.reduce((a, b) => (b.price < a.price ? b : a));
  assert.equal(battle.buy(cheapest.index), false, 'no coins, no sale');
  assert.equal(of(battle.takeEvents(), 'EVENT_REFUSED')[0].reason, 'COINS');
  s.carried.coins = s.coins = 1000;
  assert.equal(battle.buy(cheapest.index), true);
  assert.equal(s.carried.coins, 1000 - cheapest.price, 'paid from what is carried');
  assert.equal(battle.buy(cheapest.index), false, 'each ware sells once');
  const boon = s.shop.wares.find(ware => ware.kind === 'BOON');
  if (boon) { assert.equal(battle.buy(boon.index), true); assert.equal(s.offer.reason, 'MERCHANT'); battle.chooseBoon(0); }
  run(battle, 0.1, state => { state.tamer.x = HOME.x; state.tamer.y = HOME.y; return { x: 0, y: 0 }; });
  assert.equal(s.shop, null, 'the stall closes when the tamer walks away');
  const back = battleOf('MERCHANT', { tier: 0, carry: battle.carryOut() });
  standAt(back);
  assert.equal(back.state.shop.wares[cheapest.index].sold, true, 'what was sold stays sold');
  assert.equal(back.state.carried.coins, 1000 - cheapest.price - (boon?.price ?? 0));
});

test('a cursed chest: three chests of coins and a rare boon, an ambush now and tougher enemies for the rest of the trip', () => {
  const battle = battleOf('CURSED', { tier: 2, spawns: { packs: [{ x: 600, y: 600, size: 3, elite: false }] } }), s = battle.state;
  const before = s.enemies.length, minionHp = s.enemies.find(body => body.kind === 'MINION').maxHp;
  standAt(battle);
  assert.equal(battle.activateEvent(), true);
  const events = battle.takeEvents();
  const done = of(events, 'EVENT_DONE')[0];
  assert.ok(done.coins >= Math.round(E.cursed.coins[0] * (1 + E.cursed.perTier * 2)));
  assert.equal(of(events, 'CURSE')[0].curses, 1);
  assert.equal(worldBoon(s.offer.options[0]).rarity, 3, 'a rare boon first');
  const ambush = s.enemies.slice(before);
  assert.ok(ambush.some(body => body.kind === 'ELITE') && ambush.length >= 3, 'an elite and its pack');
  assert.ok(ambush.every(body => body.alert), 'and they already know where the tamer is');
  // Take a boon that does not itself make enemies tougher, so the curse is measured alone.
  battle.chooseBoon(Math.max(0, s.offer.options.findIndex(id => !worldBoon(id).mods.enemyHp)));
  const next = createZoneBattle({ terrain: openField(), zone: { ...zoneWith('SPRING', { tier: 2, mapId: 'hm05' }), spawns: { packs: [{ x: 600, y: 600, size: 3, elite: false }], chests: [], boss: null, extraction: null } },
    entry: HOME, partner: { speciesId: 'species-035' }, seed: 5, carry: battle.carryOut() });
  assert.equal(next.state.curses, 1);
  assert.equal(next.state.enemies.find(body => body.kind === 'MINION').maxHp, Math.round(minionHp * (1 + E.cursed.enemyHpPerCurse)), 'the curse goes with the trip');
});

test('a trial: waves while the tamer stays in the ring; leaving it too long loses the trial, staying wins coins and a boon', () => {
  const play = leave => {
    const battle = battleOf('TRIAL', { tier: 3 }), s = battle.state;
    s.tamer.maxHp = s.tamer.hp = 1e7; s.partner.maxHp = s.partner.hp = 1e7;
    standAt(battle);
    assert.equal(battle.activateEvent(), true);
    // Counted in the fight's own time, not in loop turns: a choice of boons stops its clock, and a
    // knock from the last wave's elite must not carry the tamer out of the ring by chance.
    const event = s.events[0], startedAt = s.time, events = [];
    for (let turn = 0; turn < 6000 && s.status === 'RUNNING' && event.status === 'ACTIVE' && s.time - startedAt < E.trial.seconds + 4; turn++) {
      if (s.offer) battle.chooseBoon(0);
      if (leave && s.time - startedAt > 5) { s.tamer.x = SPOT.x + E.trial.ring + 60; s.tamer.y = SPOT.y; }
      else if (!leave) { s.tamer.x = SPOT.x - 10; s.tamer.y = SPOT.y + 4; s.tamer.kbx = s.tamer.kby = 0; }
      battle.step(1 / 30, { x: 0, y: 0 });
      events.push(...battle.takeEvents());
      // A level-up resets life to the trip's real maximum, so keep both standing every turn instead.
      s.tamer.hp = s.tamer.maxHp; if (s.partner.hp > 0) s.partner.hp = s.partner.maxHp;
    }
    return { battle, events, why: `status ${event.status}, trial time ${(s.time - startedAt).toFixed(2)} s, wave ${event.wave}, fight ${s.status}, offer ${Boolean(s.offer)}` };
  };
  const stayed = play(false);
  const waves = of(stayed.events, 'TRIAL_WAVE');
  assert.equal(waves.length, E.trial.waves.length);
  assert.ok(waves.every(wave => wave.foes >= 2));
  assert.ok(stayed.battle.state.enemies.some(body => body.kind === 'ELITE'), 'the last wave brings an elite from tier 3');
  const won = of(stayed.events, 'EVENT_DONE')[0];
  assert.ok(won, `the trial ended: ${stayed.why}`);
  assert.equal(won.result, 'CLEARED');
  assert.ok(won.coins >= E.trial.coins);
  assert.ok(of(stayed.events, 'BOON_OFFER').some(offer => offer.reason === 'TRIAL'));
  const left = play(true);
  assert.equal(of(left.events, 'TRIAL_OUTSIDE').length, 1);
  const lost = of(left.events, 'EVENT_DONE')[0];
  assert.ok(lost, `the trial ended: ${left.why}`);
  assert.equal(lost.result, 'FAILED');
  assert.equal(of(left.events, 'BOON_OFFER').filter(offer => offer.reason === 'TRIAL').length, 0);
  // A trial still running when the player walks into another zone is lost.
  const half = battleOf('TRIAL'); half.state.tamer.maxHp = half.state.tamer.hp = 1e7;
  standAt(half); half.activateEvent(); run(half, 3);
  assert.equal(battleOf('TRIAL', { carry: half.carryOut() }).state.events[0].status, 'FAILED');
});

test('every event, in every state, has a model, and the marker floats over it', async () => {
  const { worldEventLook, WORLD_EVENT_MODELS } = await import('../src/championship/worldMap/worldEventModels.mjs');
  const glb = readFileSync(`${WORLD_EVENT_MODELS.directory}grass/${WORLD_EVENT_MODELS.themes.grass.file}`), doc = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  const names = new Set(doc.scenes[0].nodes.map(i => doc.nodes[i].name));
  for (const kind of WORLD_EVENT_KINDS) for (const status of ['READY', 'ACTIVE', 'DONE'])
    for (const piece of worldEventLook({ kind, status }).pieces) assert.ok(names.has(piece), `${kind} ${status} ${piece}`);
});
