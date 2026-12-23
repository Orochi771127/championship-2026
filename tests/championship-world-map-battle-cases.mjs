// World map survival, batch 2: the field fight of one zone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { createZoneBattle, insideWorldMark } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES, worldEnemyScale, worldXpToNext } from '../src/championship/worldMap/worldBattleRules.js';
import { resolveWorldPartner, worldMove, worldRosterEntry } from '../src/championship/worldMap/worldBattleMoves.js';
import { WORLD_ZONE_BIOME, worldZoneRoster } from '../src/championship/worldMap/worldBattleRoster.js';
import { createWorldNav } from '../src/championship/worldMap/worldBattleNav.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';
import { relayKit, relayMove } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { arenaPartnerProfile } from '../src/championship/contracts/productArenaProfile.js';

const R = WORLD_BATTLE_RULES;
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const rulesWith = patch => ({ ...R, ...Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, { ...R[key], ...value }])) });
const zoneOf = (spawns = {}, tier = 0) => ({ mapId: 'hm02', fieldId: 'field_hm02_01', tier, exits: [], warps: [],
  spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const PARTNER = { speciesId: 'species-035' };
const HOME = { x: 1400, y: 1400 };
function battleOf({ spawns, tier, rules, seed = 7, carry = null, partner = PARTNER, entry = HOME, terrain = openField(), world = null } = {}) {
  return createZoneBattle({ terrain, zone: zoneOf(spawns, tier), entry, carry, partner, seed, rules: rules ?? R, world });
}
function run(battle, seconds, input = () => ({ x: 0, y: 0 }), onEvent = null) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 30) {
    battle.step(1 / 30, input(battle.state));
    for (const event of battle.takeEvents()) { events.push(event); onEvent?.(event, battle); }
  }
  return events;
}
const count = (events, type, where = () => true) => events.filter(event => event.type === type && where(event)).length;

test('a partner fights with its own 3v3 kit; the arena profile and power scale it, nothing else does', () => {
  const kit = resolveWorldPartner(PARTNER), arena = relayKit(worldRosterEntry('species-035').id);
  assert.deepEqual(kit.moves.map(move => move.id), arena.moves);
  assert.equal(kit.ultimate.id, arena.ultimate);
  for (const move of kit.moves) {
    const source = relayMove(move.id);
    assert.equal(move.damage, source.damage); assert.equal(move.cooldown, source.cooldown); assert.equal(move.energy, source.energy);
  }
  // Reaches shrink to a field; a 3v3 arena is wider than what a phone shows of a zone.
  const shot = kit.moves.find(move => move.shape === 'SHOT');
  assert.ok(Math.abs(shot.range - relayMove(shot.id).range * R.arenaDistance) < 1e-6);
  const baseHp = worldRosterEntry('species-035').hp;
  assert.equal(kit.stats.maxHp, Math.round(baseHp * R.partner.hpScale));
  const raised = { stage: 1.1, life: 1.1 * 1.25, melee: 1.1 * 1.25, ranged: 1.1, guard: 1.2, speed: 1.08, energy: 1.15 };
  const strong = resolveWorldPartner({ speciesId: 'species-035', profile: raised, power: 1.2 });
  assert.equal(strong.stats.maxHp, Math.round(baseHp * R.partner.hpScale * raised.life * 1.2));
  assert.ok(Math.abs(strong.stats.melee - raised.melee * 1.2) < 1e-9);
  assert.equal(strong.stats.guard, 1.2);
  assert.equal(resolveWorldPartner({ speciesId: 'species-035', profile: arenaPartnerProfile({ fields: null, generation: 3 }) }).stats.maxHp, kit.stats.maxHp);
  // A burst plan names a form that has its own kit.
  const burst = resolveWorldPartner({ speciesId: 'species-100', burst: { form: 176, tier: 1 } }).burst;
  assert.equal(burst.speciesId, 'species-176');
  assert.equal(burst.multiplier, 1.4);
  assert.ok(burst.moves.length >= 1);
  assert.throws(() => resolveWorldPartner({ speciesId: 'species-010' }), /WORLD_BATTLE_PARTNER_HAS_NO_KIT/);
});

test('every zone has its own minions, elites and a boss, all with an arena kit', () => {
  for (const mapId of Object.keys(WORLD_ZONE_BIOME)) {
    const roster = worldZoneRoster(mapId);
    assert.ok(roster.minions.length >= 1 && roster.elites.length >= 1 && roster.bosses.length >= 1, mapId);
    for (const speciesId of [...roster.minions, ...roster.elites, ...roster.bosses]) assert.ok(worldRosterEntry(speciesId), `${mapId} ${speciesId}`);
  }
});

test('the same seed and inputs replay the same fight', () => {
  const play = () => {
    const battle = battleOf({ spawns: { packs: [{ x: 1500, y: 1400, size: 4, elite: false }] } });
    run(battle, 12, () => ({ x: 0.4, y: 0.1 }));
    const s = battle.state;
    return [s.tamer.x, s.tamer.hp, s.partner.x, s.partner.hp, s.kills, s.xp, ...s.enemies.map(body => `${body.hp}:${body.x.toFixed(3)}`)].join('|');
  };
  assert.equal(play(), play());
});

test('minions shoot plain bullets: capped, stopped by walls, and they hurt what they reach', () => {
  const rules = rulesWith({ bullets: { cap: 12 }, minion: { think: 0.1, kite: { near: 60, far: 150, fireEvery: [0.2, 0.3] } } });
  const battle = battleOf({ rules, spawns: { packs: [{ x: 1500, y: 1400, size: 6, elite: false }, { x: 1300, y: 1400, size: 6, elite: false }] } });
  let most = 0;
  const events = run(battle, 10, () => ({ x: 0, y: 0 }), (event, b) => { most = Math.max(most, b.state.bullets.length); });
  assert.ok(count(events, 'BULLET_FIRE') > 5);
  assert.ok(most <= 12, `at most 12 bullets, saw ${most}`);
  assert.ok(battle.diagnostics().bulletsSkipped > 0, 'shots over the cap are not fired');
  assert.ok(count(events, 'HIT', event => event.bullet && (event.kind === 'TAMER' || event.kind === 'PARTNER')) > 0);
  for (const bullet of battle.state.bullets) assert.ok(Number.isFinite(bullet.x) && bullet.radius > 0 && Number.isInteger(bullet.color) && Number.isFinite(bullet.bornAt));

  // A wall between a shooter and the tamer eats the shots.
  const runs = [];
  for (let y = 0; y < 180; y++) runs.push([92, 0], [1, y > 60 && y < 120 ? 1 : 0], [87, 0]);
  const walled = createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: runs });
  const behind = createZoneBattle({ terrain: walled, zone: zoneOf({ packs: [{ x: 1560, y: 1400, size: 5, elite: false }] }), entry: { x: 1400, y: 1400 }, partner: PARTNER, seed: 3,
    rules: rulesWith({ minion: { think: 0.1, kite: { near: 60, far: 220, fireEvery: [0.2, 0.3] } } }) });
  behind.state.partner.hp = 0;     // only the tamer is there to be shot
  const shots = run(behind, 6, state => { state.tamer.x = 1400; state.tamer.y = 1400; return { x: 0, y: 0 }; });
  assert.ok(count(shots, 'BULLET_FIRE') > 3);
  assert.equal(count(shots, 'HIT', event => event.kind === 'TAMER'), 0);
});

test('an elite announces its attack on the ground; walking out avoids it, standing in is hit', () => {
  const rules = rulesWith({ elite: { escort: [0, 0], think: 0.1, attackGap: [0.5, 0.6] } });
  const outcome = stay => {
    const battle = battleOf({ rules, seed: 9, spawns: { packs: [{ x: 1500, y: 1400, size: 0, elite: true }] } });
    battle.state.partner.hp = 0;
    let mark = null, hurtAt = null;
    run(battle, 14, state => {
      if (!mark) mark = state.telegraphs.find(entry => entry.team === 'W' && !entry.resolved) ?? null;
      else if (!mark.resolved) {
        // Stand in the middle of the mark, or well away from every reach of it.
        const elite = state.enemies[0];
        const in_ = mark.shape === 'CIRCLE' ? 0 : mark.shape === 'RING' ? mark.inner + 30 : 30;
        if (stay) { state.tamer.x = mark.x + Math.cos(mark.angle) * in_; state.tamer.y = mark.y + Math.sin(mark.angle) * in_; }
        else { state.tamer.x = elite.x - Math.cos(mark.angle) * 400; state.tamer.y = elite.y - Math.sin(mark.angle) * 400 - 400; }
      }
      // Only this first attack is under test: once it has landed, the tamer is out of the fight.
      if (mark?.resolved && state.time > mark.hitsAt + 0.2) state.status = 'EXTRACTED';
      return { x: 0, y: 0 };
    }, (event, b) => { if (event.type === 'HIT' && event.kind === 'TAMER' && mark && hurtAt === null) hurtAt = b.state.time; });
    return { mark, hurtAt };
  };
  const hit = outcome(true), safe = outcome(false);
  assert.ok(hit.mark && safe.mark, 'the elite attacked');
  assert.ok(hit.mark.hitsAt - hit.mark.startedAt >= 0.8, 'at least 0.8 s of warning');
  assert.ok(hit.hurtAt !== null && Math.abs(hit.hurtAt - hit.mark.hitsAt) < 0.1, 'it lands when announced');
  assert.equal(safe.hurtAt, null);
  assert.equal(insideWorldMark({ shape: 'RING', x: 0, y: 0, inner: 60, radius: 150 }, { x: 10, y: 0, radius: 5 }), false, 'the eye of a ring is safe');
  assert.equal(insideWorldMark({ shape: 'LINE', x: 0, y: 0, angle: 0, length: 200, halfWidth: 20 }, { x: 100, y: 30, radius: 5 }), false);
  assert.equal(insideWorldMark({ shape: 'CONE', x: 0, y: 0, angle: 0, spread: 0.6, radius: 100 }, { x: 50, y: 10, radius: 5 }), true);
});

test('strategy, focus and a tapped move steer the partner', () => {
  const spawns = { packs: [{ x: 1400 + 330, y: 1400, size: 3, elite: false }] };
  const guard = battleOf({ spawns }), attack = battleOf({ spawns });
  guard.setStrategy('GUARD'); attack.setStrategy('ATTACK');
  let guardFar = 0;
  run(guard, 6, state => { guardFar = Math.max(guardFar, Math.hypot(state.partner.x - state.tamer.x, state.partner.y - state.tamer.y)); return { x: 0, y: 0 }; });
  const attackEvents = run(attack, 6);
  assert.ok(guardFar < R.partner.guardRing * 1.7 + 20, `a guarding partner stays by its tamer (${guardFar.toFixed(0)} px)`);
  assert.equal(guard.state.kills, 0);
  assert.ok(count(attackEvents, 'HIT', event => event.kind === 'MINION') > 0, 'an attacking partner goes out to a pack that has not noticed');
  attack.setStrategy('NOPE');
  assert.equal(attack.state.strategy, 'ATTACK');

  // Focus: the partner goes for the named enemy even while guarding.
  const focused = battleOf({ spawns });
  focused.setStrategy('GUARD');
  const prey = focused.state.enemies[0];
  assert.equal(focused.focus(prey.id), prey.id);
  const hits = run(focused, 7);
  assert.ok(count(hits, 'HIT', event => event.targetId === prey.id) > 0);
  assert.equal(focused.focus(999999), null);

  // A move button: that move is cast at once when it can be.
  const tapped = battleOf({ spawns });
  tapped.setStrategy('GUARD');     // it would not go for this pack by itself
  run(tapped, 1);
  const slot = tapped.state.moves.findIndex(move => move.id === tapped.kit.moves.find(entry => entry.shape === 'SHOT').id);
  assert.equal(tapped.castSkill(slot), true);
  const casts = run(tapped, 2);
  assert.equal(count(casts, 'CAST', event => event.moveId === tapped.state.moves[slot].id), 1);
  assert.ok(tapped.state.moves[slot].readyAt > tapped.state.time, 'the move is on cooldown');
  assert.equal(tapped.castSkill(slot), false, 'not while it cools down');
});

test('CX-F2: guard and recall drop an old target outside the ring and accept it on re-entry', t => {
  const results = [];
  for (const recall of [false, true]) {
    const battle = battleOf({ spawns: { boss: { x: HOME.x + 90, y: HOME.y } }, rules: rulesWith({ boss: { escort: [0, 0] } }) });
    const { partner, enemies: [boss] } = battle.state;
    boss.thinkAt = Infinity;
    battle.setStrategy(recall ? 'ATTACK' : 'GUARD');
    const decide = () => {
      partner.thinkAt = 0;
      partner.cast = null;
      battle.step(1 / 60);
      return partner.targetId;
    };
    assert.equal(decide(), boss.id);
    boss.x = HOME.x + 200;
    if (recall) assert.ok(battle.recall());
    const out = decide();
    boss.x = HOME.x + 90;
    const back = decide();
    boss.hp = 0;
    const dead = decide();
    t.diagnostic(JSON.stringify({ recall, out, back, dead }));
    results.push(out === 0 && back === boss.id && dead === 0);
  }
  assert.deepEqual(results, [true, true]);
});

// No roster partner carries a shield since the 3v3 kits follow the card element and the body (2026-12-21: 蛙塞皇 holds a
// sceptre, so 王盾架勢 left its kit). The shield rules stay, so a partner with a loadout that carries one is staged here.
const SHIELD_LOADOUT = (() => {
  const base = resolveWorldPartner({ speciesId: 'species-151' });
  return Object.freeze({ ...base, moves: Object.freeze([...base.moves.slice(0, -1), worldMove('pb-155')]) });
})();
function shieldFight(gap, cooling) {
  const battle = battleOf({ seed: 3, partner: { speciesId: 'species-151', loadout: SHIELD_LOADOUT },
    spawns: { boss: { x: HOME.x + 150, y: HOME.y } }, rules: rulesWith({ boss: { escort: [0, 0] } }) });
  const { partner, enemies: [boss] } = battle.state;
  boss.thinkAt = Infinity;
  partner.x = boss.x - gap; partner.y = boss.y; partner.hp *= 0.35; partner.energy = 50; partner.thinkAt = 0;
  if (cooling) partner.readyAt[partner.kit.ultimate.id] = 30;
  battle.focus(boss.id);
  return { battle, partner, boss };
}

test('CX-F5: low HP cannot spend the energy reserved for an ultimate', t => {
  const { battle, partner } = shieldFight(6, false);
  battle.step(1 / 60);
  assert.equal(partner.board.saving, true);
  t.diagnostic(JSON.stringify([partner.cast?.move.id, partner.energy]));
  assert.equal(partner.cast?.move.slot, 'BASIC');
  assert.ok(partner.energy >= 50);
});

test('CL-F1: with the ultimate cooling down the shield casts on self without approaching', t => {
  const casts = [];
  for (const gap of [104, 144, 184]) {
    const { battle, partner, boss } = shieldFight(gap, true);
    for (let frame = 1; frame <= 150; frame++) {
      battle.step(1 / 60);
      if (!partner.cast) continue;
      assert.equal(partner.cast.move.shape, 'SHIELD');
      casts.push([frame, Math.round(boss.x - partner.x), partner.cast.targetId === partner.id]);
      break;
    }
    run(battle, 0.45);
    assert.ok(partner.shield > 0);
  }
  t.diagnostic(JSON.stringify(casts));
  assert.deepEqual(casts, [[1, 104, true], [1, 144, true], [1, 184, true]]);
});

test('a guarding or balanced partner steps out of an announced hit; an attacking one stays', () => {
  const left = strategy => {
    const battle = battleOf({ spawns: {} });
    battle.setStrategy(strategy);
    run(battle, 0.5);
    const mate = battle.state.partner;
    battle.state.telegraphs.push({ id: 9001, shape: 'CIRCLE', x: mate.x, y: mate.y, radius: 60, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0,
      startedAt: battle.state.time, hitsAt: battle.state.time + 1.0, resolved: false, team: 'W', sourceId: 0, damage: 50, weight: 2, element: null, status: null, moveId: null, friendly: false });
    const events = run(battle, 1.3);
    return count(events, 'HIT', event => event.kind === 'PARTNER');
  };
  assert.equal(left('BALANCED'), 0);
  assert.equal(left('GUARD'), 0);
  assert.equal(left('ATTACK'), 1);
});

test('a boss changes phase as its life falls: more minions, one more attack, faster', () => {
  const battle = battleOf({ tier: 2, spawns: { boss: { x: 1400 + 200, y: 1400 } } });
  const boss = battle.state.enemies.find(body => body.kind === 'BOSS');
  assert.ok(boss && boss.maxHp === Math.round(R.boss.hp * worldEnemyScale(2, 1).hp));
  assert.equal(boss.attacks.length, 5);
  const before = battle.state.enemies.length;
  boss.alert = true; boss.hp = Math.round(boss.maxHp * 0.6);
  const first = run(battle, 0.5);
  assert.equal(count(first, 'BOSS_PHASE', event => event.phase === 1), 1);
  assert.equal(count(first, 'BOSS_ENRAGE'), 1);
  assert.ok(battle.state.enemies.length > before, 'it called more minions');
  boss.hp = Math.round(boss.maxHp * 0.3);
  const second = run(battle, 0.5);
  assert.equal(count(second, 'BOSS_PHASE', event => event.phase === 2), 1);
  assert.equal(boss.attacks.length, 7, 'one more attack learned at each phase');
  // Its marks land on the announced time and weigh more than an elite's.
  const marks = run(battle, 12).filter(event => event.type === 'TELEGRAPH' && event.sourceId === boss.id);
  assert.ok(marks.length >= 2);
  assert.ok(marks.every(mark => mark.weight >= 2));
});

test('the trip gets harder with time: the danger level rises and an ambush walks in', () => {
  const rules = rulesWith({ danger: { every: 4 } });
  const battle = battleOf({ rules, spawns: {} });
  assert.equal(battle.state.danger, 1);
  const events = run(battle, 9);
  assert.equal(battle.state.danger, 3);
  assert.equal(count(events, 'DANGER_UP'), 2);
  assert.ok(count(events, 'PACK_SPAWN') >= 1);
  assert.ok(battle.state.enemies.some(body => body.alert), 'the ambush already knows where the tamer is');
  assert.ok(battle.state.dangerProgress >= 0 && battle.state.dangerProgress <= 1);
  const weak = worldEnemyScale(0, 1), hard = worldEnemyScale(3, 6);
  assert.ok(hard.hp > weak.hp * 1.5 && hard.attack > weak.attack * 1.3);
});

test('kills give experience; a trip level raises life and is carried into the next zone with everything else', () => {
  const battle = battleOf({ spawns: { packs: [{ x: 1460, y: 1400, size: 5, elite: false }], chests: [] } });
  battle.setStrategy('ATTACK');
  const maxBefore = battle.state.partner.maxHp;
  const events = run(battle, 40, state => {
    const prey = state.enemies.find(body => body.hp > 0);
    return prey ? { x: Math.sign(prey.x - state.tamer.x) * 0.2, y: 0 } : { x: 0, y: 0 };
  });
  assert.ok(battle.state.kills >= 5);
  assert.ok(count(events, 'LEVEL_UP') >= 1 || battle.state.xp > 0);
  assert.ok(count(events, 'PACK_CLEARED') >= 1);
  assert.equal(worldXpToNext(1), R.level.xpBase);
  battle.state.xp = battle.state.xpToNext - 1;      // one more kill's worth away
  const out = battle.carryOut();
  assert.ok(out.time > 39 && out.level === battle.state.level && out.zones.hm02.cleared[0] > 0);

  // The next zone starts from what was carried: time, level, life shares.
  const hurt = { ...out, tamer: { ...out.tamer, share: 0.5 }, partner: { ...out.partner, share: 0.25 } };
  const next = createZoneBattle({ terrain: openField(), zone: { ...zoneOf({ packs: [{ x: 300, y: 300, size: 3, elite: false }] }), mapId: 'hm04' }, entry: HOME, carry: hurt, partner: PARTNER, seed: 2 });
  assert.equal(next.state.level, out.level);
  assert.ok(Math.abs(next.state.time - out.time) < 1e-9);
  assert.equal(next.state.tamer.hp, Math.round(next.state.tamer.maxHp * 0.5));
  assert.equal(next.state.partner.hp, Math.round(next.state.partner.maxHp * 0.25));
  if (out.level > 1) assert.ok(next.state.partner.maxHp > maxBefore);
  // Coming back to the first zone at once: the cleared pack is still gone.
  const back = createZoneBattle({ terrain: openField(), zone: zoneOf({ packs: [{ x: 1460, y: 1400, size: 5, elite: false }] }), entry: HOME, carry: next.carryOut(), partner: PARTNER, seed: 4 });
  assert.equal(back.state.enemies.filter(body => body.kind === 'MINION').length, 0);
});

test('the tamer knocked out ends the trip; the partner knocked out does not', () => {
  const battle = battleOf({ spawns: { packs: [{ x: 1450, y: 1400, size: 4, elite: false }] } });
  battle.state.partner.hp = 1;
  const early = run(battle, 20, () => ({ x: 0, y: 0 }), (event, b) => { if (event.type === 'PARTNER_DOWN') b.state.tamer.invulnUntil = 0; });
  if (count(early, 'PARTNER_DOWN')) assert.ok(battle.state.status === 'RUNNING' || battle.state.status === 'DEFEATED');
  battle.state.tamer.hp = 1;
  const events = run(battle, 30);
  assert.equal(battle.state.status, 'DEFEATED');
  assert.equal(count([...early, ...events], 'RUN_END', event => event.result === 'DEFEATED'), 1);
  const frozen = battle.state.time;
  battle.step(1, { x: 1, y: 0 });
  assert.equal(battle.state.time, frozen, 'a finished trip does not move on');
});

test('burst evolution: the gauge fills from the fight, the button changes the form, and it ends', () => {
  const rules = rulesWith({ burst: { perDealt: 2 } });
  const battle = battleOf({ rules, partner: { speciesId: 'species-100', burst: { form: 176, tier: 1 } }, spawns: { packs: [{ x: 1450, y: 1400, size: 6, elite: false }] } });
  assert.equal(battle.state.burst.phase, 'CHARGING');
  assert.equal(battle.burst(), false, 'not before the gauge is full');
  const events = run(battle, 20, () => ({ x: 0, y: 0 }), (event, b) => { if (event.type === 'BURST_READY') assert.equal(b.burst(), true); });
  assert.equal(count(events, 'BURST_READY'), 1);
  const start = events.find(event => event.type === 'BURST_START');
  assert.equal(start.speciesId, 'species-176');
  assert.equal(start.from, 'species-100');
  const later = run(battle, battle.kit.burst.seconds + 1);
  assert.equal(count([...events, ...later], 'BURST_END'), 1);
  assert.equal(battle.state.partner.speciesId, 'species-100');
  // A partner with no burst form has no gauge to press.
  assert.equal(battleOf({ spawns: {} }).state.burst.phase, 'NONE');
});

test('a body that must go round a wall is given a way', () => {
  const runs = [];
  for (let y = 0; y < 180; y++) runs.push([90, 0], [1, y < 150 ? 1 : 0], [89, 0]);
  const terrain = createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: runs });
  const nav = createWorldNav(terrain), out = { x: 0, y: 0 };
  assert.equal(nav.clearWalk(1200, 800, 1700, 800), false);
  let x = 1200, y = 800, steps = 0;
  const field = nav.fieldTo(1700, 800);
  while (Math.hypot(x - 1700, y - 800) > 12 && steps++ < 4000) {
    assert.ok(nav.steer(field, x, y, out) >= 0);
    const next = terrain.slide(x, y, out.x * 6, out.y * 6, 5); x = next.x; y = next.y;
  }
  assert.ok(Math.hypot(x - 1700, y - 800) <= 12, `arrived after ${steps} steps`);
  assert.equal(nav.fieldTo(1700, 800), field, 'the same goal reuses its flood');
});

test('a burn or poison drains HP without re-flashing the body on every tick (Owner 2026-12-12)', () => {
  // 「燃燒狀態的只要閃一下不要一直閃」: each half-second tick used to re-arm the hurt flash, so a burning body blinked
  // for the whole burn. The scene flashes on flashUntil; ticks leave it alone, and hitUntil keeps its rule role.
  for (const status of ['burnUntil', 'poisonUntil']) {
    const battle = battleOf();
    const mate = battle.state.partner;
    mate.flashUntil = 0;
    mate[status] = battle.state.time + 3;
    const hp0 = mate.hp;
    let flashed = 0, ticked = 0;
    for (let t = 0; t < 2.5; t += 1 / 30) {
      battle.step(1 / 30, { x: 0, y: 0 }); battle.takeEvents();
      if (battle.state.time < mate.flashUntil) flashed++;
      if (battle.state.time < mate.hitUntil) ticked++;
    }
    assert.ok(mate.hp < hp0, `${status} still drains HP`);
    assert.ok(ticked > 0, `${status} ticks still mark the body as hit for the rules`);
    assert.equal(flashed, 0, `${status} ticks do not flash the body`);
  }
  // The scene flashes and tints from flashUntil, not from the rules' hitUntil.
  const scene = fs.readFileSync(new URL('../src/championship/worldMap/worldZoneScene.js', import.meta.url), 'utf8');
  assert.equal((scene.match(/time < \(unit\.flashUntil \?\? unit\.hitUntil\)/g) ?? []).length, 2);
});
