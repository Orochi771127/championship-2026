// ROADMAP_R4_20261118 (Owner 2026-11-18): the tamer's 20 skill cards. Three in the hand in an auto battle, drawn from
// the cards the tamer owns (four basic, sixteen by the talent lines); the player throws them. Rules, battle effects and
// settlement here; the hand on screen in tests/championship-skill-hand-cases.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {SKILL_CARDS, SKILL_CARD_IDS, SKILL_CARD_LINE_GATES, SKILL_CARD_FIRST_FRAMES, SKILL_CARD_STEP_FRAMES, skillCardGate, ownedSkillCards,
  nextSkillCard, skillCardHandSize, drawSkillHand, skillCardsAllowedAt, getSkillCard} from '../src/championship/contracts/productTamerSkillCards.js';
import {createBattleSkillCards} from '../src/championship/battle/battleSkillCards.js';
import {createBattleSession, createSessionCombatant, stepBattleSession} from '../src/championship/battle/battleSession.js';
import {stepBattlePursuit} from '../src/championship/battle/battleNormalFlow.js';
import {createChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {resolveBattleDamage} from '../src/championship/battle/battleDamageResolver.js';
import {TALENT_NODES} from '../src/championship/contracts/productTamerTalents.js';
import {skillCardText} from '../src/championship/text/skillCardText.js';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const teamOf = slot => Math.floor(slot / 3);
const fighter = (extra = {}) => ({currentHp: 1000, maxHp: 1000, metricLimit: 100, metricBase: 100, field28: 40, statusCode: 0, ...extra});
const field = () => [fighter({currentHp: 600}), fighter({currentHp: 300}), null, fighter({currentHp: 900}), fighter({currentHp: 200}), fighter()];
/** A talent state with `spent` points in one line (ranks spread over its open nodes). */
function spentIn(line, spent) {
  const nodes = {}; let left = spent;
  for (const node of TALENT_NODES.filter(entry => entry.line === line)) { if (left <= 0) break; const ranks = Math.min(node.max, left); nodes[node.id] = ranks; left -= ranks * node.cost; }
  return {version: 1, level: 50, exp: 0, nodes, keystones: {}, respecs: 0};
}

test('twenty cards: four basic and four for each talent line, given at 3, 9, 15 and 22 points spent', () => {
  assert.equal(SKILL_CARDS.length, 20);
  assert.deepEqual(['basic', 'hunter', 'breeder', 'commander', 'trader'].map(line => SKILL_CARDS.filter(card => card.line === line).length), [4, 4, 4, 4, 4]);
  assert.deepEqual([...SKILL_CARD_LINE_GATES], [3, 9, 15, 22]);
  assert.deepEqual(SKILL_CARD_IDS.map(skillCardGate), [0, 0, 0, 0, 3, 9, 15, 22, 3, 9, 15, 22, 3, 9, 15, 22, 3, 9, 15, 22]);
  assert.deepEqual(ownedSkillCards(null), ['basic.cheer', 'basic.firstAid', 'basic.focus', 'basic.cover']);
  assert.deepEqual(ownedSkillCards(spentIn('breeder', 9)).filter(id => !id.startsWith('basic.')), ['breeder.nutrient', 'breeder.calm']);
  assert.deepEqual(ownedSkillCards(spentIn('trader', 2)).length, 4, 'two points open nothing');
  // CARD_TALENT_BALANCE_20261224: the talent page names the next card and the points still missing.
  assert.deepEqual([nextSkillCard(null, 'hunter'), nextSkillCard(spentIn('trader', 2), 'trader'), nextSkillCard(spentIn('breeder', 9), 'breeder'), nextSkillCard(spentIn('commander', 22), 'commander'), nextSkillCard(null, 'basic')],
    [{id: 'hunter.stunShot', need: 3}, {id: 'trader.bounty', need: 1}, {id: 'breeder.vitality', need: 6}, null, null]);
  for (const card of SKILL_CARDS) for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
    for (const part of ['name', 'effect']) assert.notEqual(skillCardText(`${card.id}.${part}`, null, locale), `${card.id}.${part}`, `${locale} ${card.id} ${part}`);
    assert.ok([...skillCardText(`${card.id}.effect`, null, 'zh-Hant')].length <= 16, card.id);
  }
});

test('the hand: three in Free and Practice, by title rank in titles and tournaments, none in password and link', () => {
  assert.deepEqual([2, 5].map(mode => skillCardHandSize(mode, 0)), [3, 3]);
  assert.deepEqual([0, 2, 3, 5, 6, 9].map(rank => skillCardHandSize(1, rank)), [1, 1, 2, 2, 3, 3]);
  assert.equal(skillCardHandSize(0, 4), 2);
  assert.deepEqual([3, 4, 6, -1].map(mode => skillCardHandSize(mode, 9)), [0, 0, 0, 0]);
  const rolls = [0.5, 0.99, 0];
  const hand = drawSkillHand(SKILL_CARD_IDS, 3, () => rolls.shift());
  assert.equal(new Set(hand).size, 3);
  assert.deepEqual(drawSkillHand(['basic.cheer', 'basic.cheer', 'nope'], 3, () => 0), ['basic.cheer'], 'no duplicates, no unknown cards');
  assert.deepEqual(drawSkillHand([], 3), []);
  // the burst gauge card is dealt only where a partner can awaken; the hand stays full with another card
  const few = ['basic.cheer', 'commander.awaken', 'commander.link', 'basic.cover'];
  assert.deepEqual([...drawSkillHand(few, 3, () => 0, {canBurst: false})].sort(), ['basic.cheer', 'basic.cover', 'commander.link']);
  assert.ok(drawSkillHand(few, 3, () => 0, {canBurst: true}).includes('commander.awaken'));
  // pacing: nothing for 3 s, then one card, one more every 6 s (a free battle can end in 13 s)
  assert.deepEqual([SKILL_CARD_FIRST_FRAMES, SKILL_CARD_STEP_FRAMES], [180, 360]);
  assert.deepEqual([0, 179, 180, 539, 540, 899, 900, 99999].map(frame => skillCardsAllowedAt(frame, 3)), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(skillCardsAllowedAt(99999, 1), 1);
});

test('a thrown card waits its turn, is played once, and lands on the next step', () => {
  const cards = createBattleSkillCards({hand: ['basic.cheer', 'basic.firstAid', 'breeder.nutrient'], team: 0, teamOf});
  const slots = field();
  assert.deepEqual(cards.request('basic.cheer', 100), {ok: false, reason: 'NOT_READY'});
  assert.deepEqual(cards.request('hunter.snare', 700), {ok: false, reason: 'NOT_IN_HAND'});
  assert.equal(cards.snapshot(200).cards.filter(card => card.state === 'READY').length, 3);
  assert.deepEqual(cards.request('basic.cheer', 200), {ok: true, id: 'basic.cheer'});
  assert.deepEqual(cards.request('basic.cheer', 200), {ok: false, reason: 'ALREADY_PLAYED'});
  assert.deepEqual(cards.request('basic.firstAid', 200), {ok: false, reason: 'NOT_READY'}, 'the second waits until 9 s');
  assert.equal(slots[0].metricLimit, 100, 'nothing before the step');
  const step = cards.step(201, slots);
  assert.deepEqual(step.landed, ['basic.cheer']);
  assert.deepEqual(slots.map(c => c?.metricLimit ?? null), [115, 115, null, 100, 100, 100], 'the local team only');
  const view = cards.snapshot(201);
  assert.deepEqual([view.used, view.allowed, view.nextFrame, view.cards.map(card => card.state)], [1, 1, 540, ['PLAYED', 'WAIT', 'WAIT']]);
  assert.equal(cards.request('basic.firstAid', 900).ok, true);
  cards.step(901, slots);
  assert.deepEqual(slots.map(c => c?.currentHp ?? null), [600, 420, null, 900, 200, 1000], 'first aid heals the local partner lowest in HP');
  assert.equal(cards.request('breeder.nutrient', 1300).ok, true);
  assert.equal(cards.step(1301, slots).changed, true);
  assert.deepEqual(slots.map(c => c?.currentHp ?? null), [680, 500, null, 900, 200, 1000]);
  assert.deepEqual(cards.snapshot(1301).nextFrame, null);
});

test('every effect touches only what it names, and only for its side', () => {
  const play = (id, slots = field(), frame = 700) => { const cards = createBattleSkillCards({hand: [id], team: 0, teamOf}); assert.equal(cards.request(id, frame).ok, true, id); cards.step(frame + 1, slots); return {cards, slots}; };
  // the stops: the foe with the most HP (slot 5) for 2 s, every foe for 1 s, and never the cooldown an attack overwrites
  const held = cards => [0, 1, 2, 3, 4, 5].filter(slot => cards.holdsAction(slot));
  const stun = play('hunter.stunShot');
  assert.deepEqual(stun.slots.map(c => c?.field28 ?? null), [40, 40, null, 40, 40, 40]);
  assert.deepEqual(held(stun.cards), [5]);
  stun.cards.step(701 + 119, stun.slots); assert.deepEqual(held(stun.cards), [5]);
  stun.cards.step(701 + 120, stun.slots); assert.deepEqual(held(stun.cards), [], 'two seconds from the first time it wanted to act');
  const late = play('hunter.stunShot');
  late.cards.step(1500, late.slots);
  assert.deepEqual(held(late.cards), [5], 'a foe that was mid-attack is stopped when it next chooses');
  late.cards.step(1500 + 120, late.slots); assert.deepEqual(held(late.cards), []);
  const snare = play('hunter.snare');
  assert.deepEqual(held(snare.cards), [3, 4, 5]);
  snare.cards.step(701 + 60, snare.slots); assert.deepEqual(held(snare.cards), []);
  assert.deepEqual(play('commander.link').slots.map(c => c?.metricLimit ?? null), [130, 130, null, 100, 100, 100]);
  assert.deepEqual(play('hunter.smoke').slots.map(c => c?.metricLimit ?? null), [100, 100, null, 75, 75, 75]);
  const status = field(); status[0].statusCode = 3; status[3].statusCode = 3;
  const calm = play('breeder.calm', status).slots;
  assert.deepEqual(calm.map(c => c?.statusCode ?? null), [0, 0, null, 3, 0, 0]);
  assert.deepEqual(calm.map(c => c?.currentHp ?? null), [660, 360, null, 900, 200, 1000], 'and 6 % HP, so it is never an empty card');
  // damage: +25 % dealt, -15 % taken, the marked foe (the most HP) +30 %, the next signature +25 % once
  const charge = play('commander.charge').cards;
  assert.deepEqual([charge.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), charge.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 100})], [125, 100]);
  const cover = play('basic.cover').cards;
  assert.deepEqual([cover.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 100}), cover.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100})], [85, 100]);
  const mark = play('hunter.weakMark').cards;
  assert.deepEqual([mark.scaleDamage({attackerSlot: 0, defenderSlot: 5, damage: 100}), mark.scaleDamage({attackerSlot: 0, defenderSlot: 4, damage: 100})], [130, 100]);
  const focus = play('basic.focus').cards;
  assert.deepEqual([focus.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), focus.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100, signature: true}),
    focus.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100, signature: true})], [100, 125, 100]);
  const crit = play('commander.critDrill').cards;
  assert.deepEqual([crit.critBonus(0), crit.critBonus(3)], [62, 0], '60 points of 100 on the original roll, never a negative bonus');
  let crits = 0;
  const rolls = createChannelRng(20), wide = 103 * 4;
  for (let i = 0; i < wide; i += 1) crits += Number(resolveBattleDamage({attackerIndex: 0, defenderIndex: 0, attackCurve: 500, defenseCurve: 100, power: 50, applyVariance: false, critBonus: crit.critBonus(0), rng: rolls}).critical);
  assert.ok(Math.abs(crits / wide - 0.62) < 0.03, `the real roll gives what the card says on top of the 2 in 103 it had: ${crits / wide}`);
  const guts = play('breeder.guts').cards;
  assert.equal(guts.scaleDamage({attackerSlot: 3, defenderSlot: 1, damage: 500, defenderHp: 300}), 299);
  assert.equal(guts.scaleDamage({attackerSlot: 3, defenderSlot: 1, damage: 500, defenderHp: 299}), 500, 'once');
  // timed effects end
  const later = createBattleSkillCards({hand: ['commander.charge'], team: 0, teamOf});
  later.request('commander.charge', 700); later.step(701, field());
  later.step(701 + 8 * 60, field());
  assert.equal(later.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), 100, 'after 8 s');
  // regeneration: +3 % every 2 s for 10 s
  const regen = createBattleSkillCards({hand: ['breeder.vitality'], team: 0, teamOf}), slots = field();
  regen.request('breeder.vitality', 700); regen.step(700, slots);
  for (let frame = 701; frame <= 700 + 12 * 60; frame += 1) regen.step(frame, slots);
  assert.deepEqual(slots.map(c => c?.currentHp ?? null), [750, 450, null, 900, 200, 1000], 'five ticks of 30 HP on the local team');
  // the clock runs on while a special scene holds the step: the heals that came due meanwhile are paid, never more than five
  const paused = createBattleSkillCards({hand: ['breeder.vitality'], team: 0, teamOf}), after = field();
  paused.request('breeder.vitality', 700);
  for (const [frame, hp] of [[700, 600], [815, 600], [835, 630], [1190, 720], [1500, 750], [1900, 750]]) { paused.step(frame, after); assert.equal(after[0].currentHp, hp, `frame ${frame}`); }
  // the burst gauge card is paid by the runtime's burst module
  const awaken = createBattleSkillCards({hand: ['commander.awaken'], team: 0, teamOf});
  awaken.request('commander.awaken', 700);
  assert.equal(awaken.step(701, field()).burstGaugePercent, 25);
  // no hand: nothing at all
  const off = createBattleSkillCards();
  assert.deepEqual([off.on, off.request('basic.cheer', 900).reason, off.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), off.critBonus(0), off.holdsAction(3)], [false, 'NO_HAND', 100, 0, false]);
});

test('reward cards change nothing in the fight and are read by the settlement of a won match', () => {
  const cards = createBattleSkillCards({hand: ['trader.bounty', 'trader.sync', 'trader.probe'], team: 0, teamOf});
  const slots = field(), before = JSON.stringify(slots);
  cards.request('trader.bounty', 700); cards.step(701, slots);
  cards.request('trader.probe', 900); cards.step(901, slots);
  assert.equal(JSON.stringify(slots), before);
  assert.deepEqual(cards.rewards(), {bitsPercent: 20, syncPercent: 0, crystals: 30, ticketPercent: 0, played: ['trader.bounty', 'trader.probe']});
  assert.equal(getSkillCard('trader.lucky').amount, 30);
  const app = source('src/championship/app/championshipStandaloneApp.js');
  assert.match(app, /const talentWallet=wallet,cards=syncKind\?skillCards:null,cardBits=cards\?\.bitsPercent>0\?Math\.floor\(purse\*cards\.bitsPercent\/100\):0;/);
  assert.match(app, /const cardCrystals=addSyncCrystals\(cards\?\.crystals\?\?0\);/);
  // REWARD_LOOPHOLES_20261221: the 幸運籤 ticket shares the day's ten win tickets.
  assert.match(app, /if\(cards\?\.ticketPercent>0&&gachaRandom\(\)\*100<cards\.ticketPercent\)\{const grant=grantWinTickets\(cyberGacha,1,journeyLocalDay\(\)\);cyberGacha=grant\.state;cardTickets=grant\.granted;\}/);
  assert.match(app, /cardPercent:skillCards\?\.syncPercent\?\?0\}\);/);
  assert.match(app, /const syncBonus=talent\('syncExpPercent',battleTalents\(kind\)\)\+\(won\?Math\.max\(0,cardPercent\|0\):0\);/);
});

test('a stopped foe chooses nothing, and one on its way to a move gives that move up', () => {
  for (const [state, after] of [[1, 1], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [23, 23]]) {
    const body = () => createSessionCombatant({speciesId: 81, currentHp: 100, maxHp: 100});
    const session = createBattleSession({roster: [body(), null, null, body(), null, null], rng: createChannelRng(1)});
    const chose = [];
    session.normalFlow = {beforeFrame() {}, afterActions() {}, statusGate(slot) { chose.push(slot); return true; }, inFlight: () => [], isActive: () => false,
      stepState(slot, gate) { gate(); return true; }};
    for (const slot of [0, 3]) session.slots[slot].state = state;
    session.holdsAction = slot => slot === 3;
    stepBattleSession(session);
    assert.deepEqual([chose, session.slots[3].state], [[0], after], `from state ${state}`);
  }
  // a provoked foe runs at its target without asking the gate: it waits in front of it until the stop is over
  for (const [held, after] of [[true, 8], [false, 14]]) {
    const foe = {state: 8, field24: 0};
    stepBattlePursuit(foe, {target: {}, angle: 0, point: [0, 0], targetPoint: [0, 0], distance: 0, launchSlots: [null, null, null], held: () => held});
    assert.equal(foe.state, after);
  }
});

test('the runtime: opt-in per battle, effects after the native step, and the app draws no hand where it must not', () => {
  const runtime = source('src/championship/app/battleRuntime.js');
  assert.match(runtime, /let skillCards=createBattleSkillCards\(\);/);
  assert.match(runtime, /skillCards=createBattleSkillCards\(\{hand:Array\.isArray\(options\.skillCards\)\?options\.skillCards:\[\],team:localTeamIndex,teamOf:battleTeamOfSlot,\s+clearStatus:/);
  assert.match(runtime, /critBonus: taxonomy\.critBonus\(slot\) \+ skillCards\.critBonus\(slot\)/);
  assert.match(runtime, /const cardStep=skillCards\.step\(liveSession\.frame,liveSession\.slots\);/);
  assert.match(runtime, /session\.holdsAction=skillCards\.on\?slot=>skillCards\.holdsAction\(slot\):null;/);
  assert.match(runtime, /if\(cardStep\.burstGaugePercent\)burst\.boostTeam\(localTeamIndex,cardStep\.burstGaugePercent\);/);
  assert.match(runtime, /getSkillCards\(\) \{ return session&&!session\.ended\?skillCards\.snapshot\(session\.frame\):null; \},/);
  assert.match(runtime, /\.\.\.\(skillCards\.on\?\{skillCards:skillCards\.rewards\(\)\}:\{\}\),/, 'no hand: the settlement is unchanged');
  const app = source('src/championship/app/championshipStandaloneApp.js');
  assert.match(app, /getBattleSkillHand\(mode,\{canBurst=true\}=\{\}\)\{\s+if\(!session\|\|tutorialBaseline\)return null;/);
  assert.match(source('src/championship/app/main.js'), /tripLoadout: partner => \(\{[^\n]*getBattleSkillHand\?\.\(2, \{ canBurst: Boolean\(partner\?\.burst\) \}\)/, 'the world map trip keeps to the same rule');
  assert.match(source('src/championship/worldMap/worldMapSession.js'), /tripLoadout\(partner\)/);
  assert.match(source('src/championship/app/main.js'), /skillCards: app\?\.getBattleSkillHand\?\.\(options\.mode, \{ canBurst: BATTLE_BURST_POLICY !== \"OFF\" && team\(options\.playerIndividuals\)\.some\(Boolean\) \}\) \?\? null, \.\.\.options \}\);/);
  assert.match(source('src/championship/battle/battleBurst.js'), /boostTeam\(team, percent\) \{/);
});
