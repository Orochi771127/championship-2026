// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B1 (Owner authorisation 2026-12-08): the 結晶工坊 gives Lv.50
// crystals a weekly use (ISO week, Monday reset) and the 超頻協議 sells one hard, well-paid run for 5,000.
import assert from 'node:assert/strict';
import test from 'node:test';
import {WORKSHOP_LEVEL, WORKSHOP_FIRST_LEVEL, WORKSHOP_OFFERS, isoWeekOf, workshopDaysLeft, normalizeWorkshop, workshopBought, workshopRefusal,
  buyWorkshopOffer, workshopFrame, OVERCLOCK_RULES, OVERCLOCK_MODES, overclockUsed, overclockRefusal, startOverclock, overclockWinPay,
  overclockFrame} from '../src/championship/contracts/productCrystalWorkshop.js';

const offer = id => WORKSHOP_OFFERS.find(entry => entry.id === id);

test('the weekly offers carry the Owner numbers, the blank scroll on its own (ENDGAME_BALANCE_20261208)', () => {
  assert.deepEqual(WORKSHOP_OFFERS.map(entry => [entry.id, entry.crystals, entry.weekly]),
    [['ticket', 15000, 3], ['supply', 8000, 5], ['scroll', 20000, 1], ['lure', 20000, 2], ['alloy', 60000, 1]]);
  assert.ok(!offer('supply').choices.includes('scroll:blank:SR'), 'the 拓印卷 left the supply count');
  assert.deepEqual([...offer('scroll').choices], ['scroll:blank:SR']);
  assert.equal(WORKSHOP_LEVEL, 50);
  assert.equal(WORKSHOP_FIRST_LEVEL, 15);
  assert.deepEqual(WORKSHOP_OFFERS.map(entry => [entry.id, entry.minLevel]),
    [['ticket', 25], ['supply', 15], ['scroll', 35], ['lure', 25], ['alloy', 50]]);
});

test('ISO weeks reset on Monday, and the year of a week is the year of its Thursday', () => {
  assert.equal(isoWeekOf('2026-12-07'), '2026-W50'); // Monday
  assert.equal(isoWeekOf('2026-12-13'), '2026-W50'); // Sunday, same week
  assert.equal(isoWeekOf('2026-12-14'), '2026-W51'); // next Monday
  assert.equal(isoWeekOf('2027-01-01'), '2026-W53'); // a Friday that still belongs to 2026's last week
  assert.equal(isoWeekOf('2024-12-30'), '2025-W01'); // a Monday that opens 2025's first week
  assert.equal(isoWeekOf('2026-02-30'), null);
  assert.equal(isoWeekOf('soon'), null);
  assert.equal(workshopDaysLeft('2026-12-07'), 7);
  assert.equal(workshopDaysLeft('2026-12-13'), 1);
});

test('a purchase counts this week only and the count is shared by every choice of one offer', () => {
  const ctx = {level: 50, crystals: 100000, workshop: null, day: '2026-12-08'};
  let workshop = null;
  for (const choice of ['supply:power', 'supply:growth', 'supply:sync', 'supply:snack', 'supply:gale']) {
    const bought = buyWorkshopOffer({...ctx, workshop}, 'supply', choice);
    assert.equal(bought.ok, true, choice);
    assert.equal(bought.spent, 8000);
    assert.deepEqual(bought.grant, {id: choice, quantity: 3}, 'a 補給包 is three of the kind');
    workshop = bought.workshop;
  }
  assert.equal(workshopBought(workshop, 'supply', '2026-W50'), 5);
  assert.equal(workshopRefusal({...ctx, workshop}, 'supply', 'supply:guard'), 'WORKSHOP_SOLD_OUT');
  // Next Monday the count starts again.
  assert.equal(workshopRefusal({...ctx, workshop, day: '2026-12-14'}, 'supply', 'supply:guard'), null);
  assert.equal(workshopFrame({...ctx, workshop, day: '2026-12-14'}).offers.find(entry => entry.id === 'supply').left, 5);
  // The scroll is its own offer: one a week, never through the supply count.
  assert.equal(workshopRefusal(ctx, 'supply', 'scroll:blank:SR'), 'WORKSHOP_UNKNOWN');
  const scroll = buyWorkshopOffer(ctx, 'scroll', 'scroll:blank:SR');
  assert.deepEqual([scroll.ok, scroll.spent], [true, 20000]);
  assert.equal(workshopRefusal({...ctx, workshop: scroll.workshop}, 'scroll', 'scroll:blank:SR'), 'WORKSHOP_SOLD_OUT');
});

test('the workshop unlocks in tiers (Lv.15 supply, Lv.25 ticket/lure, Lv.35 scroll, Lv.50 alloy) and refuses below tier or without crystals', () => {
  const ctx = {level: 50, crystals: 15000, workshop: null, day: '2026-12-08'};
  assert.equal(workshopRefusal({...ctx, level: 14}, 'supply', 'supply:power'), 'WORKSHOP_LOCKED');
  assert.equal(workshopRefusal({...ctx, level: 15}, 'supply', 'supply:power'), null);
  assert.equal(workshopRefusal({...ctx, level: 24}, 'ticket', 'ticket:gacha'), 'WORKSHOP_LOCKED');
  assert.equal(workshopRefusal({...ctx, level: 25}, 'ticket', 'ticket:gacha'), null);
  assert.equal(workshopRefusal({...ctx, level: 24, crystals: 20000}, 'lure', 'supply:grade-lure'), 'WORKSHOP_LOCKED');
  assert.equal(workshopRefusal({...ctx, level: 25, crystals: 20000}, 'lure', 'supply:grade-lure'), null);
  assert.equal(workshopRefusal({...ctx, level: 34, crystals: 20000}, 'scroll', 'scroll:blank:SR'), 'WORKSHOP_LOCKED');
  assert.equal(workshopRefusal({...ctx, level: 35, crystals: 20000}, 'scroll', 'scroll:blank:SR'), null);
  assert.equal(workshopRefusal({...ctx, level: 49, crystals: 60000}, 'alloy', 'alloy:supernova'), 'WORKSHOP_LOCKED');
  assert.equal(workshopFrame({...ctx, level: 14}).open, false);
  const mid = workshopFrame({...ctx, level: 25});
  assert.deepEqual([mid.open, mid.fullOpen], [true, false]);
  assert.deepEqual(mid.offers.map(o => [o.id, o.unlocked]), [['ticket', true], ['supply', true], ['scroll', false], ['lure', true], ['alloy', false]]);
  assert.equal(workshopRefusal({...ctx, crystals: 14999}, 'ticket', 'ticket:gacha'), 'CRYSTALS_SHORT');
  assert.equal(workshopRefusal(ctx, 'ticket', 'supply:power'), 'WORKSHOP_UNKNOWN');
  assert.equal(workshopRefusal(ctx, 'diamonds', 'ticket:gacha'), 'WORKSHOP_UNKNOWN');
  assert.equal(workshopRefusal({...ctx, day: null}, 'ticket', 'ticket:gacha'), 'WORKSHOP_UNKNOWN');
  assert.equal(workshopRefusal(ctx, 'ticket', 'ticket:gacha'), null);
});

test('a saved record is cleaned: unknown offers dropped, counts held to the weekly limit, empty means none', () => {
  assert.equal(normalizeWorkshop(null), null);
  assert.equal(normalizeWorkshop({week: '2026-W50', bought: {}}), null);
  assert.equal(normalizeWorkshop({week: 'last week', bought: {ticket: 1}}), null);
  assert.deepEqual(normalizeWorkshop({week: '2026-W50', bought: {ticket: 99, lure: 1, gems: 4, supply: -1}}),
    {week: '2026-W50', bought: {ticket: 3, lure: 1}});
});

test('超頻協議 carries the Owner numbers: 5,000 stake, foes +40 %, a win pays the stake back twice and the run again', () => {
  assert.deepEqual({...OVERCLOCK_RULES}, {crystals: 5000, enemyPercent: 40, rewardPercent: 200, stakeBack: 10000, daily: 3, towerTop: 5, worldDanger: 4});
  assert.deepEqual([...OVERCLOCK_MODES], ['TOWER', 'ZONE', 'WORLD']);
  assert.deepEqual(overclockWinPay({crystals: 1100}), {crystals: 11100, bits: 0}, 'a tower first clear: 10,000 back and its crystals again');
  assert.deepEqual(overclockWinPay({bits: 2345}), {crystals: 10000, bits: 2345}, 'a world-map extraction: its Bits again');
  assert.deepEqual(overclockWinPay({crystals: -5, bits: 1.5}), {crystals: 10000, bits: 0}, 'nothing odd is paid twice');
});

test('超頻協議 runs three times a local day, Lv.50 only, and its stake must be on hand', () => {
  const ctx = {level: 50, crystals: 20000, workshop: null, day: '2026-12-08'};
  assert.equal(overclockRefusal({...ctx, level: 49}, 'TOWER'), 'OVERCLOCK_LOCKED');
  assert.equal(overclockRefusal(ctx, 'LINK'), 'OVERCLOCK_UNKNOWN', 'never a link, password or friend battle');
  assert.equal(overclockRefusal({...ctx, crystals: 4999}, 'ZONE'), 'CRYSTALS_SHORT');
  let workshop = {week: '2026-W50', bought: {ticket: 2}};
  for (const mode of ['TOWER', 'ZONE', 'WORLD']) {
    const started = startOverclock({...ctx, workshop}, mode);
    assert.equal(started.ok, true, mode);
    assert.equal(started.spent, 5000);
    workshop = started.workshop;
  }
  assert.deepEqual(normalizeWorkshop(workshop), {week: '2026-W50', bought: {ticket: 2}, ocDay: '2026-12-08', ocUsed: 3}, 'the weekly purchases stay');
  assert.equal(overclockRefusal({...ctx, workshop}, 'TOWER'), 'OVERCLOCK_DAILY');
  assert.equal(overclockFrame({...ctx, workshop}, 'TOWER').left, 0);
  assert.equal(overclockUsed(workshop, '2026-12-09'), 0, 'a new day starts again');
  assert.equal(overclockRefusal({...ctx, workshop, day: '2026-12-09'}, 'TOWER'), null);
  const frame = overclockFrame(ctx, 'WORLD');
  assert.deepEqual([frame.open, frame.left, frame.crystals, frame.enemyPercent, frame.reason], [true, 3, 5000, 40, null]);
  assert.equal(overclockFrame({...ctx, level: 30}, 'WORLD').open, false);
});

test('超頻協議 pays only on the front line: the top five tower floors, the furthest zone, danger 4 on the world map', async () => {
  const {overclockFrontline, overclockWorldWon} = await import('../src/championship/contracts/productCrystalWorkshop.js');
  const ctx = {level: 50, crystals: 20000, workshop: null, day: '2026-12-08', frontier: {towerNext: 41, zone: 4}};
  // ENDGAME_BALANCE_20261208: an overclocked floor 1 or stage 1-1 was a sure +5,000 three times a day.
  assert.equal(overclockRefusal(ctx, 'TOWER', 1), 'OVERCLOCK_EASY');
  assert.equal(overclockRefusal(ctx, 'TOWER', 36), 'OVERCLOCK_EASY');
  for (const floor of [37, 40, 41]) assert.equal(overclockRefusal(ctx, 'TOWER', floor), null, `floor ${floor}`);
  assert.equal(overclockRefusal({...ctx, frontier: {towerNext: 100, zone: 6}}, 'TOWER', 96), null, 'the top of the tower');
  assert.equal(overclockRefusal(ctx, 'ZONE', 3), 'OVERCLOCK_EASY');
  assert.equal(overclockRefusal(ctx, 'ZONE', 4), null);
  assert.equal(startOverclock(ctx, 'ZONE', 1).reason, 'OVERCLOCK_EASY', 'the stake is never taken for an easy fight');
  assert.equal(overclockFrame(ctx, 'TOWER', 2).reason, 'OVERCLOCK_EASY');
  assert.equal(overclockFrame(ctx, 'WORLD').worldDanger, 4);
  // No target or no frontier: the earlier calls still work.
  assert.equal(overclockRefusal(ctx, 'TOWER'), null);
  assert.equal(overclockFrontline('TOWER', 1, null), true);
  assert.deepEqual([3, 4, 9].map(danger => overclockWorldWon(true, danger)), [false, true, true]);
  assert.equal(overclockWorldWon(false, 9), false, 'a knock-out never wins');
});
