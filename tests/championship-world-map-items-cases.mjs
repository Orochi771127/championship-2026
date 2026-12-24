// World map survival, batch 3: supplements, tamer cards, chests, drops, and carrying loot out.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES } from '../src/championship/worldMap/worldBattleRules.js';
import { WORLD_ITEMS, WORLD_ITEM_RULES, worldCardUsable } from '../src/championship/worldMap/worldItems.js';
import { WORLD_EXTRACTION_RULES, worldTripPayout } from '../src/championship/worldMap/worldExtraction.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';
import { SKILL_CARDS, SKILL_CARD_HAND_MAX } from '../src/championship/contracts/productTamerSkillCards.js';
import { SUPPLEMENTS } from '../src/championship/contracts/productSupplements.js';

const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
const zoneOf = (spawns = {}, mapId = 'hm02') => ({ mapId, fieldId: `field_${mapId}_01`, tier: 1, exits: [], warps: [], spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } });
const battleOf = ({ spawns, bring = null, hand = null, carry = null, seed = 5, mapId } = {}) =>
  createZoneBattle({ terrain: openField(), zone: zoneOf(spawns, mapId), entry: HOME, carry, partner: { speciesId: 'species-035' }, seed, bring, hand });
function run(battle, seconds, input = () => ({ x: 0, y: 0 })) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 30) { battle.step(1 / 30, input(battle.state)); events.push(...battle.takeEvents()); }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);

test('the item table: one real supplement, two field items, two medicines that are only loot', () => {
  assert.ok(SUPPLEMENTS.some(entry => entry.id === 'supply:vigor'), 'the supplement the player can bring exists in the game');
  assert.equal(WORLD_ITEMS['supply:vigor'].use, 'HEAL_PARTNER');
  assert.equal(WORLD_ITEMS['field:medkit'].use, 'HEAL_TAMER');
  assert.equal(WORLD_ITEMS['field:revive'].use, 'REVIVE');
  assert.equal(WORLD_ITEMS['shop:wound'].use, null);
  assert.deepEqual([WORLD_ITEMS['shop:wound'].shopRecord, WORLD_ITEMS['shop:medicine'].shopRecord], [2, 3]);
});

test('supplements heal and revive; what was found is used before the player\'s own stock', () => {
  const battle = battleOf({ bring: { 'supply:vigor': 9, 'field:medkit': 1, 'field:revive': 1, 'shop:wound': 4, nonsense: 2 } });
  const s = battle.state;
  assert.deepEqual(s.items.map(item => [item.id, item.count]), [['supply:vigor', WORLD_ITEMS['supply:vigor'].bringMax], ['field:medkit', 1], ['field:revive', 1]], 'only usable items come along, up to their limit');
  assert.equal(battle.useItem('field:medkit'), false, 'not at full life');
  s.tamer.hp = 10;
  assert.equal(battle.useItem('field:medkit'), true);
  assert.equal(s.tamer.hp, 10 + Math.round(s.tamer.maxHp * 0.5));
  assert.equal(battle.useItem('supply:vigor'), false, 'one item, then a short wait');
  run(battle, WORLD_ITEM_RULES.useGap + 0.1);
  s.partner.hp = 1;
  assert.equal(battle.useItem('supply:vigor'), true);
  assert.equal(s.partner.hp, 1 + Math.round(s.partner.maxHp * 0.6));
  run(battle, WORLD_ITEM_RULES.useGap + 0.1);
  assert.equal(battle.useItem('field:revive'), false, 'the partner is standing');
  s.partner.hp = 0;
  assert.equal(battle.useItem('field:revive'), true);
  assert.equal(s.partner.hp, Math.round(s.partner.maxHp * 0.5));
  assert.deepEqual(battle.summary().spent, { 'field:medkit': 1, 'supply:vigor': 1, 'field:revive': 1 });
  assert.equal(battle.useItem('field:revive'), false, 'none left');
});

test('a chest opens after standing by it, gives coins and sometimes an item, and stays open', () => {
  const battle = battleOf({ spawns: { chests: [{ x: HOME.x + 14, y: HOME.y }, { x: HOME.x + 600, y: HOME.y }] } });
  const half = run(battle, WORLD_BATTLE_RULES.chest.openSeconds * 0.5);
  assert.equal(of(half, 'CHEST_OPEN').length, 0);
  assert.ok(battle.state.chests[0].progress > 0.3);
  const events = run(battle, WORLD_BATTLE_RULES.chest.openSeconds);
  const [opened] = of(events, 'CHEST_OPEN');
  assert.ok(opened && opened.chestId === 1 && opened.coins >= WORLD_ITEM_RULES.chest.coins[0]);
  assert.equal(battle.state.coins, opened.coins);
  assert.equal(battle.state.chests[1].opened, false);
  // Walking away and coming back to the zone: the chest is still open.
  const again = battleOf({ spawns: { chests: [{ x: HOME.x + 14, y: HOME.y }, { x: HOME.x + 600, y: HOME.y }] }, carry: battle.carryOut() });
  assert.equal(again.state.chests[0].opened, true);
  assert.equal(again.state.coins, opened.coins, 'carried coins come along');
});

test('what a fallen enemy leaves lies on the ground and comes to a tamer who walks near', () => {
  const battle = battleOf({ spawns: { packs: [{ x: HOME.x + 60, y: HOME.y, size: 3, elite: false }] } });
  battle.setStrategy('ATTACK');
  const events = run(battle, 25);
  assert.ok(of(events, 'DROP').length >= 3);
  const far = battle.state.drops.length;
  const walk = run(battle, 8, state => { const drop = state.drops[0]; return drop ? { x: Math.sign(drop.x - state.tamer.x), y: Math.sign(drop.y - state.tamer.y) } : { x: 0, y: 0 }; });
  assert.ok(of(walk, 'LOOT').length + of(events, 'LOOT').length >= 1);
  assert.ok(battle.state.drops.length < far || far === 0);
  assert.ok(battle.state.coins > 0);
  assert.equal(battle.state.coins, battle.summary().carried.coins);
});

test('tamer cards: a hand of three, thrown at a point, each doing its own thing in a field', () => {
  assert.equal(WORLD_ITEM_RULES.cards.hand, SKILL_CARD_HAND_MAX);
  for (const card of SKILL_CARDS) assert.equal(worldCardUsable(card.id), !['SYNC_EXP', 'CRYSTALS', 'TICKET'].includes(card.kind), card.id);
  const battle = battleOf({ hand: ['basic.firstAid', 'trader.sync', 'hunter.snare', 'basic.cover', 'commander.charge'], spawns: { packs: [{ x: HOME.x + 150, y: HOME.y, size: 4, elite: false }] } });
  const s = battle.state;
  assert.deepEqual(s.hand.map(card => card.id), ['basic.firstAid', 'hunter.snare', 'basic.cover'], 'cards with no meaning here are left out, three at most');
  // First aid heals whoever stands where it lands.
  s.tamer.hp = 20;
  assert.equal(battle.throwCard(0, s.tamer.x + 5, s.tamer.y), true);
  assert.equal(battle.throwCard(0, s.tamer.x, s.tamer.y), false, 'no charge left');
  const healed = run(battle, 1);
  assert.equal(of(healed, 'CARD_THROWN').length, 1);
  assert.equal(of(healed, 'CARD_LAND')[0].kind, 'HEAL_LOWEST');
  assert.ok(s.tamer.hp >= 20 + Math.round(s.tamer.maxHp * 0.24) - 1);
  // The snare holds a pack where it stands.
  const pack = s.enemies.filter(body => body.kind === 'MINION');
  assert.equal(battle.throwCard(1, pack[0].x, pack[0].y), true);
  run(battle, 0.8);
  assert.ok(pack.some(body => body.rootUntil > s.time), 'foes in the snare cannot walk');
  // Calming incense clears what ails the side and heals a little (CARD_TALENT_BALANCE_20261224); link order gives energy.
  const calm = battleOf({ hand: ['breeder.calm', 'commander.link'] }), c = calm.state;
  c.tamer.hp = 20; c.tamer.poisonUntil = c.time + 60; c.partner.energy = 0;
  assert.equal(calm.throwCard(0, c.tamer.x, c.tamer.y), true); assert.equal(calm.throwCard(1, c.tamer.x, c.tamer.y), true);
  run(calm, 1);
  assert.equal(c.tamer.poisonUntil, 0);
  assert.ok(c.tamer.hp >= 20 + Math.round(c.tamer.maxHp * 0.12) - 1);
  assert.ok(c.partner.energy >= 60);
  // Cover: less damage while standing in it. A throw beyond reach lands at the reach.
  assert.equal(battle.throwCard(2, s.tamer.x + 5000, s.tamer.y), true);
  const thrown = of(run(battle, 1), 'CARD_LAND')[0];
  assert.ok(Math.abs(Math.hypot(thrown.x - s.tamer.x, thrown.y - s.tamer.y) - WORLD_ITEM_RULES.cards.reach) < 40);
  assert.ok(s.zones.some(area => area.kind === 'COVER'));
  // The hand and its charges go on to the next zone.
  const next = battleOf({ carry: battle.carryOut(), mapId: 'hm04' });
  assert.deepEqual(next.state.hand.map(card => [card.id, card.charges]), [['basic.firstAid', 0], ['hunter.snare', 0], ['basic.cover', 0]]);
});

test('a marked foe takes as much more as the card says', () => {
  // the partner is out, so the burn is the only thing that hurts the foe
  const lost = marked => {
    const battle = battleOf({ hand: ['hunter.weakMark'], spawns: { packs: [{ x: HOME.x + 150, y: HOME.y, size: 1, elite: false }] } }), s = battle.state;
    s.partner.hp = 0;
    const foe = s.enemies.find(body => body.kind === 'MINION');
    foe.maxHp = foe.hp = 1e6;
    if (marked) assert.equal(battle.throwCard(0, foe.x, foe.y), true);
    run(battle, 1);
    assert.equal(foe.markUntil > s.time, marked);
    foe.burnUntil = s.time + 100;
    const before = foe.hp; run(battle, 5);
    return before - foe.hp;
  };
  const plain = lost(false), card = SKILL_CARDS.find(entry => entry.id === 'hunter.weakMark');
  assert.ok(plain > 0);
  assert.ok(Math.abs(lost(true) / plain - (1 + card.amount / 100)) < 0.03, `${lost(true)} against ${plain}`);
});

test('the critical card keeps its own time: the charge card neither brings it back nor is made longer by it', () => {
  const both = hand => battleOf({ hand }), of8 = SKILL_CARDS.find(entry => entry.id === 'commander.critDrill');
  const first = both(['commander.critDrill', 'commander.charge']), a = first.state;
  assert.equal(first.throwCard(0, a.partner.x, a.partner.y), true); run(first, 1);
  assert.deepEqual([a.partner.critBonus, a.time < a.partner.critUntil, a.time < a.partner.mightUntil], [of8.amount / 100, true, false]);
  run(first, of8.seconds + 1);
  assert.equal(first.throwCard(1, a.partner.x, a.partner.y), true); run(first, 1);
  assert.deepEqual([a.time < a.partner.critUntil, a.time < a.partner.mightUntil], [false, true]);
  const second = both(['commander.charge', 'commander.critDrill']), b = second.state;
  assert.equal(second.throwCard(0, b.partner.x, b.partner.y), true); run(second, 1);
  const end = b.partner.mightUntil;
  assert.equal(second.throwCard(1, b.partner.x, b.partner.y), true); run(second, 1);
  assert.deepEqual([b.partner.mightUntil, b.partner.might, b.time < b.partner.critUntil], [end, 1.25, true]);
});

test('smoke eats the shots that fly into it', () => {
  const rules = { ...WORLD_BATTLE_RULES, minion: { ...WORLD_BATTLE_RULES.minion, think: 0.1, kite: { near: 60, far: 170, fireEvery: [0.2, 0.3] } }, rushShare: 0 };
  const battle = createZoneBattle({ terrain: openField(), zone: zoneOf({ packs: [{ x: HOME.x + 140, y: HOME.y, size: 6, elite: false }] }), entry: HOME, partner: { speciesId: 'species-035' }, seed: 5, rules, hand: ['hunter.smoke'] });
  const s = battle.state;
  s.partner.hp = 0;
  assert.equal(battle.throwCard(0, s.tamer.x, s.tamer.y), true);
  run(battle, 0.7);
  assert.ok(s.zones.some(area => area.kind === 'SMOKE'));
  const hits = run(battle, 4, state => { state.tamer.x = HOME.x; state.tamer.y = HOME.y; return { x: 0, y: 0 }; });
  assert.ok(of(hits, 'BULLET_FIRE').length > 2);
  assert.equal(hits.filter(event => event.type === 'HIT' && event.kind === 'TAMER' && event.bullet).length, 0);
});

test('extraction: stand still unhurt to open it; bank and stay, or bank and leave', () => {
  const point = { x: HOME.x + 20, y: HOME.y };
  const battle = battleOf({ spawns: { extraction: point, chests: [{ x: HOME.x + 14, y: HOME.y }] } });
  const s = battle.state;
  assert.equal(battle.bank(), false, 'not before it is open');
  const events = run(battle, WORLD_EXTRACTION_RULES.seconds + 0.3);
  assert.equal(of(events, 'EXTRACT_READY').length, 1);
  assert.equal(s.extraction.open, true);
  const carried = s.coins;
  assert.ok(carried > 0, 'the chest beside it was opened meanwhile');
  assert.equal(battle.bank(), true);
  assert.equal(s.coins, 0);
  assert.equal(s.banked.coins, carried);
  assert.equal(s.status, 'RUNNING', 'banking does not end the trip');
  // Walking out closes it; being hit while counting starts the count again.
  run(battle, 1, () => ({ x: 1, y: 0 }));
  assert.equal(s.extraction.open, false);
  s.tamer.x = point.x; s.tamer.y = point.y;
  run(battle, 1.5);
  assert.ok(s.extraction.progress > 0.3);
  s.telegraphs.push({ id: 7001, shape: 'CIRCLE', x: point.x, y: point.y, radius: 30, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: s.time, hitsAt: s.time, resolved: false,
    team: 'W', sourceId: 0, damage: 5, weight: 1, element: null, status: null, moveId: null, friendly: false });
  run(battle, 0.1);
  assert.ok(s.extraction.progress < 0.1, 'a hit restarts the count');
  run(battle, WORLD_EXTRACTION_RULES.seconds + WORLD_EXTRACTION_RULES.calm + 0.3);
  assert.equal(battle.leave(), true);
  assert.equal(s.status, 'EXTRACTED');
  const end = battle.takeEvents().find(event => event.type === 'RUN_END');
  assert.equal(end.result, 'EXTRACTED');
  assert.equal(end.summary.banked.coins, carried);
});

test('a tamer knocked out loses what is carried and keeps what was banked; the payout says what the game owes', () => {
  const battle = battleOf({ bring: { 'supply:vigor': 2 }, spawns: { extraction: { x: HOME.x, y: HOME.y }, chests: [{ x: HOME.x + 10, y: HOME.y }, { x: HOME.x + 300, y: HOME.y }] } });
  const s = battle.state;
  run(battle, WORLD_EXTRACTION_RULES.seconds + 0.5);
  const first = s.coins;
  assert.equal(battle.bank(), true);
  run(battle, 6, state => ({ x: state.tamer.x < HOME.x + 290 ? 1 : 0, y: 0 }));
  const second = s.coins;
  assert.ok(second > 0, 'a second chest, carried and not banked');
  s.partner.hp = 1; run(battle, 0.1);
  // A chest may have held one: what was found or banked is drunk before the player's own.
  const lucky = (battle.summary().carried.items['supply:vigor'] ?? 0) + (battle.summary().banked.items['supply:vigor'] ?? 0) > 0;
  assert.equal(battle.useItem('supply:vigor'), true);
  s.tamer.hp = 1;
  s.telegraphs.push({ id: 7002, shape: 'CIRCLE', x: s.tamer.x, y: s.tamer.y, radius: 30, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: s.time, hitsAt: s.time, resolved: false,
    team: 'W', sourceId: 0, damage: 500, weight: 1, element: null, status: null, moveId: null, friendly: false });
  const events = run(battle, 0.2);
  assert.equal(s.status, 'DEFEATED');
  assert.equal(of(events, 'CARRIED_LOST')[0].coins, second);
  const payout = worldTripPayout(battle.summary());
  assert.equal(payout.extracted, false);
  assert.equal(payout.bits, first);
  assert.deepEqual(payout.spent, lucky ? {} : { 'supply:vigor': 1 }, 'only a supplement the player brought and used is charged');
  assert.ok(payout.battle.seconds >= 9);
  assert.deepEqual(worldTripPayout(null), { extracted: false, bits: 0, items: {}, spent: {}, battle: { kills: 0, bossKills: 0, level: 1, seconds: 0 } });
});
