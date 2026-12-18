// World map survival: boons, the choices that shape a trip (2026-12-01).
import test from 'node:test';
import assert from 'node:assert/strict';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES } from '../src/championship/worldMap/worldBattleRules.js';
import { WORLD_BOONS, WORLD_BOON_RULES, WORLD_MOD_KEYS, worldBoon } from '../src/championship/worldMap/worldBoons.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const R = WORLD_BATTLE_RULES;
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
// No luck in the numbers, so one boon's effect can be read exactly.
const EXACT = { ...R, damage: { ...R.damage, variance: 0, critChance: 0 }, elite: { ...R.elite, escort: [0, 0] }, boss: { ...R.boss, escort: [0, 0], phases: [] } };
const zoneOf = (spawns = {}, mapId = 'hm02') => ({ mapId, fieldId: `field_${mapId}_01`, tier: 0, exits: [], warps: [], spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const battleOf = ({ spawns, boons = null, carry = null, boonChoice = 'TIMED', seed = 5, rules = EXACT, mapId, hand = null } = {}) =>
  createZoneBattle({ terrain: openField(), zone: zoneOf(spawns, mapId), entry: HOME, partner: { speciesId: 'species-035' }, seed, rules, boonChoice, hand,
    carry: carry ?? (boons ? { boons } : null) });
function run(battle, seconds, each = null) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 30) {
    battle.step(1 / 30, { x: 0, y: 0 });
    for (const event of battle.takeEvents()) events.push(event);
    if (each?.(battle.state, events) === false) break;
  }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);
const levelUp = battle => { battle.state.xp = battle.state.xpToNext - 1; battle.state.partner.hp = battle.state.partner.maxHp; };
const PACK = { packs: [{ x: HOME.x + 70, y: HOME.y, size: 4, elite: false }] };

test('the boon table: four families, three rarities, known modifiers, and some boons that cost something', () => {
  assert.equal(new Set(WORLD_BOONS.map(boon => boon.id)).size, WORLD_BOONS.length);
  assert.deepEqual([...new Set(WORLD_BOONS.map(boon => boon.family))].sort(), ['CARD', 'PARTNER', 'TAMER', 'TRIP']);
  for (const rarity of [1, 2, 3]) assert.ok(WORLD_BOONS.filter(boon => boon.rarity === rarity).length >= 3, `rarity ${rarity}`);
  for (const boon of WORLD_BOONS) {
    assert.ok(boon.max >= 1 && boon.max <= 5, boon.id);
    for (const [key, value] of Object.entries(boon.mods)) { assert.ok(WORLD_MOD_KEYS.includes(key), `${boon.id} ${key}`); assert.ok(value !== 0); }
  }
  const costly = WORLD_BOONS.filter(boon => Object.entries(boon.mods).some(([key, value]) => value < 0 || key === 'enemyHp'));
  assert.ok(costly.length >= 2 && costly.every(boon => boon.rarity === 3), 'a boon with a cost is a rare one');
  // A trip ends with the tamer, so nothing may protect the partner alone.
  for (const boon of WORLD_BOONS.filter(entry => entry.mods.partnerHp > 0 || entry.mods.killHeal > 0)) assert.ok(boon.mods.guardAura > 0 || boon.mods.killHealTamer > 0, `${boon.id} also helps the tamer`);
  assert.equal(worldBoon('partner.might').mods.partnerDamage, 0.12);
  assert.equal(worldBoon('nope'), null);
});

test('a trip level offers three different boons; the fight waits for the choice, or takes the first after a while', () => {
  const waiting = battleOf({ spawns: PACK, boonChoice: 'PAUSE' });
  waiting.setStrategy('ATTACK');
  levelUp(waiting);
  const events = run(waiting, 30, state => state.offer === null);
  const offer = of(events, 'BOON_OFFER')[0];
  assert.ok(offer && offer.reason === 'LEVEL' && offer.pause === true);
  assert.equal(new Set(offer.options).size, WORLD_BOON_RULES.options);
  assert.ok(offer.options.every(id => worldBoon(id)));
  const frozen = waiting.state.time;
  for (let i = 0; i < 60; i++) waiting.step(1 / 30, { x: 1, y: 0 });
  assert.equal(waiting.state.time, frozen, 'the fight stands still until a boon is taken');
  assert.equal(waiting.chooseBoon(7), false);
  assert.equal(waiting.chooseBoon(1), true);
  assert.equal(waiting.state.offer, null);
  assert.deepEqual(waiting.state.boons.map(boon => [boon.id, boon.stacks]), [[offer.options[1], 1]]);
  assert.equal(of(waiting.takeEvents(), 'BOON_TAKEN')[0].id, offer.options[1]);
  waiting.step(1 / 30, { x: 0, y: 0 });
  assert.ok(waiting.state.time > frozen, 'and then it goes on');

  const timed = battleOf({ spawns: PACK });
  timed.setStrategy('ATTACK');
  levelUp(timed);
  const later = run(timed, 40, (state, all) => !all.some(event => event.type === 'BOON_TAKEN'));
  const shown = of(later, 'BOON_OFFER')[0], took = of(later, 'BOON_TAKEN')[0];
  assert.equal(shown.pause, false);
  assert.equal(took.id, shown.options[0], 'left alone, the first option is taken');
  assert.ok(timed.state.time > 1, 'the fight never stopped');
});

test('offers come from the trip\'s seed, a boss always offers a rare boon, and a boon at its limit is not offered again', () => {
  const offersOf = seed => {
    const battle = battleOf({ spawns: PACK, seed, boonChoice: 'PAUSE' });
    battle.setStrategy('ATTACK');
    levelUp(battle);
    return of(run(battle, 30, state => state.offer === null), 'BOON_OFFER')[0].options.join(',');
  };
  assert.equal(offersOf(5), offersOf(5));
  assert.notEqual([5, 6, 7, 8].map(offersOf).join('|'), [5, 5, 5, 5].map(offersOf).join('|'), 'other seeds offer other boons');

  const boss = battleOf({ spawns: { boss: { x: HOME.x + 120, y: HOME.y } }, boonChoice: 'PAUSE' });
  const body = boss.state.enemies.find(entry => entry.kind === 'BOSS');
  body.hp = 1; boss.setStrategy('ATTACK');
  const offer = of(run(boss, 20, state => state.offer === null), 'BOON_OFFER').find(entry => entry.reason === 'BOSS');
  assert.ok(offer, 'beating a boss earns a choice');
  assert.equal(worldBoon(offer.options[0]).rarity, 3);

  const full = Object.fromEntries(WORLD_BOONS.map(boon => [boon.id, boon.id === 'partner.might' || boon.id === 'tamer.vital' ? 0 : boon.max]));
  const nearlyDone = battleOf({ spawns: PACK, boons: full, boonChoice: 'PAUSE' });
  nearlyDone.setStrategy('ATTACK');
  levelUp(nearlyDone);
  const last = of(run(nearlyDone, 30, state => state.offer === null), 'BOON_OFFER')[0];
  assert.deepEqual([...last.options].sort(), ['partner.might', 'tamer.vital'], 'only what can still be taken');
});

test('each boon does what its row says', () => {
  // More damage, and more from the ultimate.
  const firstHit = boons => {
    const battle = battleOf({ boons, spawns: { packs: [{ x: HOME.x + 60, y: HOME.y, size: 0, elite: true }] } });
    battle.setStrategy('ATTACK');
    const foe = battle.state.enemies[0]; foe.maxHp = foe.hp = 1e6;
    return of(run(battle, 6, (state, all) => !all.some(event => event.type === 'HIT' && event.kind === 'ELITE' && event.sourceKind === 'PARTNER')), 'HIT').find(event => event.kind === 'ELITE').amount;
  };
  const plain = firstHit(null), mighty = firstHit({ 'partner.might': 2 }), glass = firstHit({ 'trip.glass': 1 });
  assert.ok(Math.abs(mighty / plain - 1.24) < 0.03, `two stacks of might: ${plain} -> ${mighty}`);
  assert.ok(Math.abs(glass / plain - 1.4) < 0.03);
  // Life: more for vital, less for glass; the share of life is kept.
  const base = battleOf({}).state, vital = battleOf({ boons: { 'partner.vital': 1, 'tamer.vital': 2 } }).state, brittle = battleOf({ boons: { 'trip.glass': 1 } }).state;
  assert.equal(vital.partner.maxHp, Math.round(base.partner.maxHp * 1.18));
  assert.equal(vital.tamer.maxHp, Math.round(base.tamer.maxHp * 1.4));
  assert.equal(brittle.tamer.maxHp, Math.round(base.tamer.maxHp * 0.8), 'the tamer pays for the glass cannon');
  assert.equal(brittle.partner.maxHp, base.partner.maxHp);
  assert.equal(vital.partner.hp, vital.partner.maxHp);
  // A curse: tougher enemies and more coins.
  const cursed = battleOf({ boons: { 'trip.curse': 1 }, spawns: PACK }), normal = battleOf({ spawns: PACK });
  assert.equal(cursed.state.enemies[0].maxHp, Math.round(normal.state.enemies[0].maxHp * 1.25));
  const pile = battle => { battle.state.drops.push({ id: 9999, kind: 'COINS', x: HOME.x, y: HOME.y, amount: 100, itemId: null, bornAt: 0 }); battle.step(1 / 30, { x: 0, y: 0 }); return battle.state.coins; };
  assert.equal(pile(battleOf({ boons: { 'trip.curse': 1, 'trip.greed': 2 } })), 195);
  assert.equal(pile(battleOf({})), 100);
  // A ward takes a quarter off every shot.
  const shot = boons => {
    const battle = battleOf({ boons });
    battle.state.partner.hp = 0;
    battle.state.bullets.push({ id: 9998, x: HOME.x, y: HOME.y, vx: 0, vy: 0, radius: 3, color: 0, kind: 'AIMED', team: 'W', damage: 50, bornAt: 0, dieAt: 9, sourceId: 0, element: null });
    battle.step(1 / 30, { x: 0, y: 0 });
    return battle.state.tamer.maxHp - battle.state.tamer.hp;
  };
  assert.equal(shot(null), 50);
  assert.equal(shot({ 'tamer.ward': 1 }), 38);
  // Sheltered: beside a partner with the vital boon the tamer takes less from anything.
  const struck = (boons, apart) => {
    const battle = battleOf({ boons }), s = battle.state;
    s.partner.x = s.tamer.x + apart; s.partner.y = s.tamer.y; s.partner.thinkAt = 1e9;
    s.telegraphs.push({ id: 9700, shape: 'CIRCLE', x: s.tamer.x, y: s.tamer.y, radius: 10, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: s.time, hitsAt: s.time, resolved: false,
      team: 'W', sourceId: 0, damage: 100, weight: 1, element: null, status: null, moveId: null, friendly: false });
    battle.step(1 / 30, { x: 0, y: 0 });
    return s.tamer.maxHp - s.tamer.hp;
  };
  assert.equal(struck(null, 40), 100);
  assert.equal(struck({ 'partner.vital': 2 }, 40), 84, 'two stacks: 16% off beside the partner');
  assert.equal(struck({ 'partner.vital': 2 }, 300), 100, 'and nothing off away from it');
  // Supplies heal more.
  const sip = boons => { const battle = createZoneBattle({ terrain: openField(), zone: zoneOf(), entry: HOME, partner: { speciesId: 'species-035' }, seed: 5, rules: EXACT, bring: { 'field:medkit': 1 }, carry: null });
    if (boons) { /* boons arrive through a carry; items through bring: build again with both */ }
    return battle; };
  const strong = createZoneBattle({ terrain: openField(), zone: zoneOf(), entry: HOME, partner: { speciesId: 'species-035' }, seed: 5, rules: EXACT,
    carry: { boons: { 'supply.strong': 1 }, pack: { brought: { 'field:medkit': 1 }, found: {}, banked: {}, spent: {} } } });
  const weak = sip(null);
  for (const battle of [strong, weak]) { battle.state.tamer.hp = 1; assert.equal(battle.useItem('field:medkit'), true); }
  assert.equal(weak.state.tamer.hp, 1 + Math.round(weak.state.tamer.maxHp * 0.5));
  assert.equal(strong.state.tamer.hp, 1 + Math.round(strong.state.tamer.maxHp * 0.75));
});

test('a second wind gets the partner up once; walking out of a hit at the last moment is a near miss', () => {
  const battle = battleOf({ boons: { 'partner.secondWind': 1 } });
  const s = battle.state, strike = () => {
    s.telegraphs.push({ id: 9000 + s.telegraphs.length + Math.round(s.time * 100), shape: 'CIRCLE', x: s.partner.x, y: s.partner.y, radius: 20, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: s.time, hitsAt: s.time,
      resolved: false, team: 'W', sourceId: 0, damage: 1e6, weight: 1, element: null, status: null, moveId: null, friendly: false });
    battle.step(1 / 30, { x: 0, y: 0 });
    return battle.takeEvents();
  };
  s.tamer.x = HOME.x + 400;       // out of the way
  const first = strike();
  assert.equal(of(first, 'PARTNER_UP')[0].reason, 'SECOND_WIND');
  assert.equal(s.partner.hp, Math.round(s.partner.maxHp * 0.4));
  assert.equal(of(first, 'PARTNER_DOWN').length, 0);
  run(battle, 1.2);
  const second = strike();
  assert.equal(of(second, 'PARTNER_DOWN').length, 1, 'only once a trip');
  assert.equal(battle.carryOut().secondWindUsed, true);

  const dodge = boons => {
    const fight = battleOf({ boons }), state = fight.state;
    state.partner.energy = 10;
    state.telegraphs.push({ id: 9500, shape: 'CIRCLE', x: state.tamer.x, y: state.tamer.y, radius: 40, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: state.time, hitsAt: state.time + 0.4,
      resolved: false, team: 'W', sourceId: 0, damage: 30, weight: 2, element: null, status: null, moveId: null, friendly: false });
    const events = [];
    for (let i = 0; i < 20; i++) { fight.step(1 / 30, { x: 0, y: 0 }); if (i === 4) state.tamer.x += 80; events.push(...fight.takeEvents()); }
    return { miss: of(events, 'NEAR_MISS')[0], hurt: of(events, 'HIT').some(event => event.kind === 'TAMER'), energy: state.partner.energy, focus: state.partner.focusBonus };
  };
  const plain = dodge(null), keen = dodge({ 'tamer.nearMiss': 1 });
  assert.ok(plain.miss && plain.miss.boon === false && !plain.hurt, 'anyone can make a near miss');
  assert.ok(plain.energy < 30, 'without the boon it is only a close call');
  assert.ok(keen.miss.boon === true && keen.energy >= 35 && keen.focus === 0.25, 'with it the partner is fired up');
});

test('boons go with the trip from zone to zone and are gone when a new trip starts', () => {
  const first = battleOf({ boons: { 'partner.might': 1 }, spawns: PACK, boonChoice: 'PAUSE', hand: ['basic.firstAid', 'basic.cover', 'basic.cheer'] });
  first.setStrategy('ATTACK');
  levelUp(first);
  run(first, 30, state => state.offer === null);
  const waiting = first.state.offer;
  const carry = first.carryOut();
  assert.deepEqual(carry.boons, { 'partner.might': 1 });
  assert.deepEqual(carry.boonQueue, [waiting.reason], 'a choice not yet made is carried too');
  const next = battleOf({ carry, mapId: 'hm04', boonChoice: 'PAUSE' });
  assert.deepEqual(next.state.boons.map(boon => boon.id), ['partner.might']);
  assert.ok(next.state.offer && next.state.offer.options.length >= 2, 'and is asked again in the next zone');
  // A deck boon hands out its charges when it is taken.
  const deck = battleOf({ boonChoice: 'PAUSE', hand: ['basic.firstAid', 'basic.cover', 'basic.cheer'], carry: { boonQueue: ['LEVEL'],
    boons: Object.fromEntries(WORLD_BOONS.filter(boon => boon.id !== 'card.deck' && boon.id !== 'trip.magnet').map(boon => [boon.id, boon.max])) } });
  const at = deck.state.offer.options.indexOf('card.deck'), before = deck.state.hand.map(card => card.charges);
  assert.equal(deck.chooseBoon(at), true);
  assert.deepEqual(deck.state.hand.map(card => card.charges), before.map(count => count + 1));
  assert.deepEqual(battleOf({}).state.boons, [], 'a new trip starts with none');
  assert.equal('boons' in (battleOf({}).summary().banked), false, 'boons are never part of what a trip pays');
});

test('walking faster and dodging sooner: the two boons for the tamer\'s own feet', () => {
  const walked = boons => { const battle = battleOf({ boons }); for (let i = 0; i < 30; i++) battle.step(1 / 30, { x: 1, y: 0 }); return battle.state.tamer.x - HOME.x; };
  const plain = walked(null), one = walked({ 'tamer.swift': 1 }), three = walked({ 'tamer.swift': 3 });
  assert.ok(Math.abs(plain - R.tamer.speed) < 1);
  assert.ok(Math.abs(one / plain - 1.08) < 0.005);
  assert.ok(Math.abs(three / plain - 1.24) < 0.005);
  // Even at the limit the fastest shot is still faster than the tamer.
  const fastest = Math.max(...Object.values(R.patterns).map(pattern => pattern.speed));
  assert.ok(R.tamer.speed * (1 + WORLD_BOON_RULES.caps.tamerSpeed) < fastest, 'shots are to be read, not outrun');
  const keen = battleOf({ boons: { 'tamer.roll': 2 } }), plainRoll = battleOf({});
  assert.equal(keen.dodge(1, 0), true); assert.equal(plainRoll.dodge(1, 0), true);
  assert.ok(Math.abs(keen.state.dodgeReadyAt - R.tamer.dodge.cooldown * 0.6) < 1e-6);
  assert.ok(Math.abs(plainRoll.state.dodgeReadyAt - R.tamer.dodge.cooldown) < 1e-6);
});

test('the 疾步 talent makes the tamer walk faster on the world map, on top of a boon', () => {
  const walk = (perks, boons = null) => {
    const battle = createZoneBattle({ terrain: openField(), zone: zoneOf(), entry: { x: 1000, y: 1000 }, partner: { speciesId: 'species-035' }, seed: 1, perks, carry: boons ? { boons } : null });
    for (let n = 0; n < 30; n++) battle.step(1 / 30, { x: 1, y: 0 });
    return battle.state.tamer.x - 1000;
  };
  const plain = walk(null), talent = walk({ tamerSpeed: 0.1 }), swift = worldBoon('tamer.swift').mods.tamerSpeed;
  assert.ok(Math.abs(talent / plain - 1.1) < 0.01, `${talent} against ${plain}`);
  assert.ok(Math.abs(walk({ tamerSpeed: 0.5 }) / plain - 1.15) < 0.01, 'the talent is held to 15%');
  // A boon taken during the trip recomputes the table: the talent stays.
  assert.ok(Math.abs(walk({ tamerSpeed: 0.1 }, { 'tamer.swift': 1 }) / plain - (1.1 + swift)) < 0.01);
});
