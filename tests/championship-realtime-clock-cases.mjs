// OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102, real time): the ranch on the device's clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import species from '../src/data/championship/catalogs/creature-species.r1.json' with {type: 'json'};
import lifecycle from '../src/data/championship/catalogs/raising-lifecycle.r1.json' with {type: 'json'};
import {REALTIME_AGE_UNITS_PER_SECOND,REALTIME_OFFLINE_CAP_SECONDS,realtimeAgeRate,isNightNap,localMinuteOfDay,realtimeAwaySeconds,
  realtimeClockAdvance,realtimeDayPeriod,realtimeRecoveryEffect,realtimeRecoveryTp,takeAgeUnits} from '../src/championship/time/realtimeClock.js';
import {nativeCageConditionEffects} from '../src/championship/raising/nativeRaisingOvernight.js';
import {REALTIME_AWAY_SATIETY_FLOOR,awaySleepSpans,nativeProfileAsleep,settleRealtimeAwayTime} from '../src/championship/raising/realtimeAwayTime.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {SHOP_DESCRIPTIONS_ZH} from '../src/championship/text/catalogs.zhHant.js';
import {SHOP_DESCRIPTIONS_EN} from '../src/championship/text/catalogs.en.js';
import {SHOP_DESCRIPTIONS_JA} from '../src/championship/text/catalogs.ja.js';
import {SHOP_DESCRIPTIONS_TH} from '../src/championship/text/catalogs.th.js';
import {SHOP_DESCRIPTIONS_VI} from '../src/championship/text/catalogs.vi.js';
import cageDefinitions from '../src/data/championship/catalogs/cage-definitions.r1.json' with {type: 'json'};
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';

const HOUR = 3_600_000;
// A local time of day on a fixed local date, independent of the machine's time zone.
const at = (hour, minute = 0, dayOffset = 0) => new Date(2026, 10, 2 + dayOffset, hour, minute, 0).getTime();

test('the clock moves to the device time: same day, across midnight, never backwards', () => {
  assert.equal(realtimeClockAdvance({clockMinutes: 13 * 60, lastMs: at(13), nowMs: at(15, 30)}), 150);
  assert.equal(realtimeClockAdvance({clockMinutes: 23 * 60, lastMs: at(23), nowMs: at(1, 0, 1)}), 120);
  assert.equal(realtimeClockAdvance({clockMinutes: 9 * 60, lastMs: at(9), nowMs: at(9, 0, 3)}), 3 * 1440);
  assert.equal(realtimeClockAdvance({clockMinutes: 21 * 60, lastMs: at(10), nowMs: at(10), rollForward: true}), 13 * 60, 'on loading, a clock ahead moves on to the next day');
  assert.equal(realtimeClockAdvance({clockMinutes: 21 * 60, lastMs: at(10), nowMs: at(10)}), 0, 'while playing it waits instead');
  assert.equal(realtimeClockAdvance({clockMinutes: 12 * 60, lastMs: at(12), nowMs: at(11)}), 0, 'a device clock set back never rewinds the world');
});

test('the night nap is 22:00-07:00; four parts of the day; time away counts in full', () => {
  assert.deepEqual([21 * 60 + 59, 22 * 60, 3 * 60, 6 * 60 + 59, 7 * 60].map(isNightNap), [false, true, true, true, false]);
  assert.deepEqual([6 * 60, 12 * 60, 18 * 60, 23 * 60].map(realtimeDayPeriod), ['MORNING', 'DAY', 'DUSK', 'NIGHT']);
  // Owner 2026-12-18: growth counts in full, so the time away has no cap (food alone keeps the twelve hours).
  assert.equal(realtimeAwaySeconds(at(8), at(10)), 7200);
  assert.equal(realtimeAwaySeconds(at(8), at(8, 0, 2)), 48 * 3600);
  assert.equal(realtimeAwaySeconds(at(10), at(8)), 0, 'a device clock set back');
  assert.equal(realtimeAwaySeconds(at(10), at(10) + 1500), 0, 'an ordinary frame gap is the frames\' own');
  assert.equal(realtimeAwaySeconds(null, at(10)), 0);
});

test('egg hatch times (Owner 2026-11-09): the new game egg in 30 s, a reborn egg in 3 min', () => {
  assert.equal(61 / realtimeAgeRate(0, {starterEgg: true}), 30, 'the crack starts once the age passes 60');
  assert.equal(61 / realtimeAgeRate(0), 180);
  assert.equal(realtimeAgeRate(1, {starterEgg: true}), REALTIME_AGE_UNITS_PER_SECOND[1], 'only an egg takes the starter pace');
  const acc = new Map();
  let units = 0;
  for (let frame = 0; frame < 30 * 60; frame++) units += takeAgeUnits(acc, 'starter', realtimeAgeRate(0, {starterEgg: true}) / 60);
  assert.equal(units, 61, 'thirty seconds of frames pass the egg lifespan of 60 units');
});

test('growth pace: an egg reaches 成熟期 in about a day and a half of real time', () => {
  const life = generation => lifecycle.species[species.records.findIndex((r, i) => i >= 8 && r.generationIndex === generation)].life;
  const seconds = 60 / REALTIME_AGE_UNITS_PER_SECOND[0] + [1, 2, 3].reduce((sum, g) => sum + life(g) / REALTIME_AGE_UNITS_PER_SECOND[g], 0);
  assert.ok(seconds > 1.3 * 86400 && seconds < 1.6 * 86400, `${(seconds / 86400).toFixed(2)} days`);
  assert.ok(life(1) / REALTIME_AGE_UNITS_PER_SECOND[1] <= 1800 + 1, '幼年期 I about thirty minutes');
  const acc = new Map();
  let units = 0;
  for (let frame = 0; frame < 75; frame++) units += takeAgeUnits(acc, 'p', 0.8 / 60);
  assert.equal(units, 1, '0.8 units a second is one unit every 75 frames');
});

function harness(clock) {
  const data = new Map(), storage = {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k)};
  const cages = JSON.parse(readFileSync('docs/contracts/championship/raising-home-presentation.v1.json', 'utf8')).cages;
  const make = (policy, options = {}) => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: species, clockPolicy: policy,
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => new Date(clock.ms).toISOString(), ...options});
  return {data, cages, make};
}

test('REALTIME_V1: the ranch clock is the device time, runs past 22:00 and rolls the calendar at midnight', async () => {
  const clock = {ms: at(13, 20)};
  const {make} = harness(clock);
  const app = make('REALTIME_V1');
  try {
    await app.newGame();
    assert.equal(app.getClockPolicy(), 'REALTIME_V1');
    assert.equal(app.getCalendar().clockMinutes, localMinuteOfDay(clock.ms));
    clock.ms = at(21, 59);
    app.advanceNaturalClock({frames: 1});
    assert.equal(app.getCalendar().clockMinutes, 21 * 60 + 59);
    const day = app.getCalendar().dayOfSeason;
    clock.ms = at(22, 30);
    app.advanceNaturalClock({frames: 1});
    assert.equal(app.getClockRunState().reason, 'NORMAL_RAISING', 'no 22:00 day end');
    assert.equal(app.getDayPeriod().nightNap, true);
    clock.ms = at(0, 15, 1);
    app.advanceNaturalClock({frames: 1});
    assert.equal(app.getCalendar().clockMinutes, 15);
    assert.equal(app.getCalendar().dayOfSeason, (day + 1) % 8, 'midnight starts the next day');
  } finally { await app.dispose(); }
});

test('NATIVE stays the default: the fast clock still stops at 22:00', async () => {
  const clock = {ms: at(13, 20)};
  const {make} = harness(clock);
  const app = make(undefined);
  try {
    await app.newGame();
    assert.equal(app.getClockPolicy(), 'NATIVE');
    assert.equal(app.getCalendar().clockMinutes, 7 * 60);
    assert.equal(app.getDayPeriod(), null);
  } finally { await app.dispose(); }
});

test('REALTIME_V1 load: up to twelve hours of growth while closed, partners nap at night, a touch wakes one, rest lays them down', async () => {
  const clock = {ms: at(9)};
  const {data, cages, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame();
  first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  // One partner is a 成長期 with no age yet; the save was written twenty hours ago.
  const grower = saved.raising.collection[0];
  grower.nativeProfile.fields['000'] = 34; grower.speciesId = 'species-034'; grower.nativeProfile.fields['18c'] = 0;
  saved.updatedAt = new Date(at(9) - 20 * HOUR).toISOString();
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  clock.ms = at(23);
  const app = make('REALTIME_V1');
  await app.continueGame();
  try {
    const profileOf = id => app.getRaisingInstances().find(e => e.instanceId === id);
    const life = lifecycle.species[34].life;
    const grown = Math.min(life, Math.floor(REALTIME_AGE_UNITS_PER_SECOND[3] * REALTIME_OFFLINE_CAP_SECONDS));
    assert.equal(app.getCalendar().clockMinutes, 23 * 60, 'the clock shows the device time after loading');
    const stored = () => { app.save(); return JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.collection.find(e => e.instanceId === grower.instanceId).nativeProfile.fields['18c']; };
    assert.ok(stored() >= grown, `twelve hours of 成長期 growth (${stored()} >= ${grown})`);
    assert.ok(profileOf(grower.instanceId));
    // Night: idle partners lie down within a few frames.
    for (let i = 0; i < 120; i++) app.advanceNaturalClock({frames: 1});
    const ids = saved.raising.collection.slice(1).map(e => e.instanceId);
    const states = () => ids.map(id => app.getRaisingActorFrame(id)?.state);
    assert.ok(states().filter(s => s === 4).length >= 3, `most partners asleep at night: ${states()}`);
    const napper = ids.find(id => app.getRaisingActorFrame(id)?.state === 4);
    app.touchRaisingPartner(napper);
    assert.notEqual(app.getRaisingActorFrame(napper).state, 4, 'a touch wakes it');
    for (let i = 0; i < 60; i++) app.advanceNaturalClock({frames: 1});
    assert.notEqual(app.getRaisingActorFrame(napper).state, 4, 'and it stays up for a while');
    // Day: 「讓拍檔休息」 lays the idle ones down without moving the clock.
    clock.ms = at(11, 0, 1);
    app.advanceNaturalClock({frames: 1});
    const before = app.getCalendar().clockMinutes;
    assert.equal(app.endDay().code, 'REST');
    assert.equal(app.getCalendar().clockMinutes, before);
  } finally { await app.dispose(); }
});

test('night disturbance: handling a sleeping partner costs 育成妨礙 and affection; care does not; once per wake', async () => {
  const clock = {ms: at(9)};
  const {data, cages, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame();
  first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  saved.raising.collection.forEach(entry => { entry.nativeProfile.fields['020'] = 50; entry.nativeProfile.narrowFields['03d'] = 0; });
  saved.updatedAt = new Date(at(23)).toISOString();
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  clock.ms = at(23);
  const app = make('REALTIME_V1');
  await app.continueGame();
  try {
    for (let i = 0; i < 120; i++) app.advanceNaturalClock({frames: 1});
    const asleep = saved.raising.collection.map(e => e.instanceId).filter(id => app.getRaisingActorFrame(id)?.state === 4);
    assert.ok(asleep.length >= 2, 'partners nap at 23:00');
    const stored = id => {
      app.save();
      const entry = JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.collection.find(c => c.instanceId === id);
      return {care: entry.nativeProfile.narrowFields['03d'], bond: entry.nativeProfile.fields['020']};
    };
    const events = [], off = app.subscribePartnerLife(event => events.push(event));
    const [a, b] = asleep;
    app.touchRaisingPartner(a);
    assert.notEqual(app.getRaisingActorFrame(a).state, 4, 'the tap wakes it');
    assert.deepEqual(stored(a), {care: 1, bond: 45}, '育成妨礙 +1 and affection -5');
    assert.ok(events.some(event => event.kind === 'disturbed' && event.partnerId === a));
    app.touchRaisingPartner(a);
    assert.deepEqual(stored(a), {care: 1, bond: 45}, 'awake for ten minutes: no second count');
    app.treatRaisingResident(b, 0);
    assert.notEqual(app.getRaisingActorFrame(b).state, 4, 'treatment wakes it too');
    assert.deepEqual(stored(b), {care: 0, bond: 50}, 'care never counts as 育成妨礙');
    off();
  } finally { await app.dispose(); }
});

test('night disturbance with the hand: one press counts once, its release is no extra tap, a refused hand wakes nobody', async () => {
  const clock = {ms: at(9)};
  const {data, cages, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame();
  first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  saved.raising.collection.forEach(entry => { entry.nativeProfile.fields['020'] = 50; entry.nativeProfile.narrowFields['03d'] = 0; });
  saved.updatedAt = new Date(at(23)).toISOString();
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  clock.ms = at(23);
  const app = make('REALTIME_V1', {partnerLife: true});
  await app.continueGame();
  try {
    for (let i = 0; i < 120; i++) app.advanceNaturalClock({frames: 1});
    const asleep = saved.raising.collection.map(e => e.instanceId).filter(id => app.getRaisingActorFrame(id)?.state === 4);
    assert.ok(asleep.length >= 2, 'partners nap at 23:00');
    const stored = id => {
      app.save();
      const entry = JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.collection.find(c => c.instanceId === id);
      return {care: entry.nativeProfile.narrowFields['03d'], bond: entry.nativeProfile.fields['020']};
    };
    const events = [], off = app.subscribePartnerLife(event => events.push(event));
    const [a, b] = asleep;
    assert.equal(app.beginRaisingHand(a, {x: 120, y: 100}), true, 'the hand takes hold');
    assert.deepEqual(stored(a), {care: 1, bond: 45}, 'picking it up is 育成妨礙');
    assert.equal(app.beginRaisingHand(b, {x: 160, y: 100}), false, 'a second hand is refused');
    assert.equal(app.getRaisingActorFrame(b).state, 4, 'and that partner sleeps on');
    assert.deepEqual(stored(b), {care: 0, bond: 50});
    const release = app.touchRaisingPartner(a);
    assert.equal(release?.disturbed, true, 'the tap on release belongs to the same press');
    assert.equal(release.gained, 0);
    assert.ok(!events.some(event => event.kind === 'tap'), 'no pleased emote over the cross one');
    assert.deepEqual(stored(a), {care: 1, bond: 45}, 'no second count and no pet');
    assert.equal(app.endRaisingHand(a), true);
    const before = stored(a);
    const pet = app.touchRaisingPartner(a);
    assert.equal(pet?.disturbed, undefined, 'awake now: a later tap is a normal one');
    assert.equal(pet.gained, 1);
    assert.deepEqual(stored(a), {care: 1, bond: before.bond + 1});
    assert.equal(events.filter(event => event.kind === 'disturbed').length, 1);
    off();
  } finally { await app.dispose(); }
});

// OWNER_APPROVED_ADAPTATION 2026-11-03: recovery cages heal on real time, not on the partner's age clock.
// Owner 2026-12-16: the two infirmary cages heal 1.6 times as fast; they and the hot spring restore TP at the same share.
test('recovery cages on real time: full HP in about 6 / 4 / 4 minutes at any maximum HP, TP in the same time', () => {
  const hpOf = definition => nativeCageConditionEffects(definition).find(e => e.kind === 1);
  const fullSeconds = (definition, maxHp) => Math.ceil(maxHp / realtimeRecoveryEffect(hpOf(definition), maxHp, definition).delta) * hpOf(definition).interval;
  const tpSeconds = (definition, maxTp) => Math.ceil(maxTp / realtimeRecoveryTp(hpOf(definition), maxTp, definition)) * hpOf(definition).interval;
  for (const maxHp of [300, 1090, 1600, 4800]) {
    assert.ok(fullSeconds(15, maxHp) <= 376 && fullSeconds(15, maxHp) >= 300, `mini infirmary ${maxHp}: ${fullSeconds(15, maxHp)} s`);
    assert.ok(fullSeconds(28, maxHp) <= 250 && fullSeconds(28, maxHp) >= 200, `infirmary ${maxHp}: ${fullSeconds(28, maxHp)} s`);
    assert.ok(fullSeconds(18, maxHp) <= 240, `hot spring ${maxHp}`);
    assert.ok(fullSeconds(18, maxHp) <= fullSeconds(28, maxHp), 'the hot spring stays the fastest');
  }
  assert.equal(realtimeRecoveryEffect(hpOf(18), 1600, 18).delta, realtimeRecoveryEffect(hpOf(18), 1600).delta, 'hot spring step unchanged');
  for (const maxTp of [40, 255, 999]) {
    assert.ok(tpSeconds(15, maxTp) <= 376, `mini infirmary TP ${maxTp}: ${tpSeconds(15, maxTp)} s`);
    assert.ok(tpSeconds(28, maxTp) <= 250, `infirmary TP ${maxTp}: ${tpSeconds(28, maxTp)} s`);
    assert.ok(tpSeconds(18, maxTp) <= 240, `hot spring TP ${maxTp}: ${tpSeconds(18, maxTp)} s`);
  }
  assert.equal(realtimeRecoveryTp(hpOf(18), 2400, 18), 20, 'the hot spring restores TP at its own unboosted share');
  assert.equal(realtimeRecoveryTp(hpOf(15), 255, 16), 0, 'a cage that is not a recovery cage restores no TP');
  assert.equal(realtimeRecoveryTp(hpOf(15), 0, 15), 0, 'no TP bar, nothing to restore');
  const stress = nativeCageConditionEffects(15).find(e => e.kind === 2);
  assert.deepEqual(realtimeRecoveryEffect(stress, 1600, 15), stress, 'stress keeps its native step');
  assert.equal(realtimeRecoveryTp(stress, 255, 15), 0, 'only the HP step carries TP');
});

test('REALTIME_V1: a partner at HP 57 and TP 0 in the mini infirmary heals fully, refills TP and calms down within ten minutes', async () => {
  const clock = {ms: at(17, 40)};
  const {data, cages, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame();
  first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  const patient = saved.raising.collection[1];
  patient.nativeProfile.fields['050'] = 57; patient.nativeProfile.fields['01c'] = 60; patient.nativeProfile.fields['054'] = 0;
  saved.updatedAt = new Date(clock.ms).toISOString(); // saved just now: nothing heals before the first minute
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  const app = make('REALTIME_V1');
  await app.continueGame();
  try {
    const id = patient.instanceId;
    let placed = false;
    for (let y = 4; y < 2000 && !placed; y += 8) for (let x = 4; x < 2000 && !placed; x += 8)
      placed = app.moveRaisingResidentToGround(id, {x, y}) && app.getRaisingActorFrame(id)?.cageDefinitionIndex === 15;
    assert.ok(placed, 'the QA save has a mini infirmary');
    const fields = () => { app.save(); return JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.collection.find(e => e.instanceId === id).nativeProfile.fields; };
    const maxHp = fields()['058'], maxTp = fields()['05c'];
    assert.ok(maxTp > 0 && fields()['054'] === 0, `the patient starts with an empty TP bar of ${maxTp}`);
    const minutes = n => { for (let s = 0; s < n * 60; s++) { clock.ms += 1000; app.advanceNaturalClock({frames: 60}); } };
    minutes(3);
    const half = fields();
    assert.ok(half['050'] > maxHp * 0.4 && half['050'] < maxHp, `about half way after three minutes: ${half['050']}/${maxHp}`);
    assert.ok(half['054'] > maxTp * 0.4 && half['054'] <= maxTp, `TP about half way after three minutes: ${half['054']}/${maxTp}`);
    minutes(4);
    const full = fields();
    assert.equal(full['050'], maxHp, 'full HP after seven minutes (Owner 2026-12-16: 1.6 times as fast)');
    assert.equal(full['054'], maxTp, 'full TP after seven minutes');
    minutes(3);
    const done = fields();
    assert.equal(done['050'], maxHp, 'still full after ten minutes');
    assert.equal(done['054'], maxTp, 'TP never passes its maximum');
    assert.equal(done['01c'], 0, 'stress gone');
    assert.equal(done['13c'], 0, 'no longer collapsed');
  } finally { await app.dispose(); }
});

test('cage shop descriptions name the cage effect in every locale (no stray Defense copy)', () => {
  const defense = {ja: /防御↑/, th: /ป้องกัน↑/, vi: /Phòng thủ ↑/};
  const tables = {ja: SHOP_DESCRIPTIONS_JA, th: SHOP_DESCRIPTIONS_TH, vi: SHOP_DESCRIPTIONS_VI};
  const beast = {zh: /獸族點數上升/, en: /Raises Beast points/, ja: /獣族ポイント/, th: /แต้มเผ่าสัตว์ป่า/, vi: /Điểm tộc Thú/}; // WEEKLY_SEASON_FACTIONS_20261110
  const recover = {zh: /回復生命值/, en: /Recovers HP/, ja: /HP・TP.*回復/, th: /ฟื้น HP/, vi: /hồi HP/i};
  for (const cage of cageDefinitions.records.filter(c => c.playerFacing && Number.isInteger(c.shopRecordIndex))) {
    const isDefense = cage.effect.kind === 'STAT_UP' && cage.effect.target === 'DEFENSE';
    for (const [locale, table] of Object.entries(tables))
      assert.equal(defense[locale].test(table[cage.shopRecordIndex]), isDefense, `${locale} cage ${cage.cageIndex}: ${table[cage.shopRecordIndex]}`);
    // DIAMOND_ECONOMY_20261102: the Bits shop zoo and ranch train the beast family instead of caring automatically.
    if (cage.effect.kind === 'AUTO_CARE')
      for (const [locale, table] of Object.entries({zh: SHOP_DESCRIPTIONS_ZH, en: SHOP_DESCRIPTIONS_EN, ...tables}))
        assert.match(table[cage.shopRecordIndex], beast[locale], `${locale} cage ${cage.cageIndex}: ${table[cage.shopRecordIndex]}`);
    if (cage.effect.kind === 'RECOVER')
      for (const [locale, table] of Object.entries({zh: SHOP_DESCRIPTIONS_ZH, en: SHOP_DESCRIPTIONS_EN, ...tables}))
        assert.match(table[cage.shopRecordIndex], recover[locale], `${locale} cage ${cage.cageIndex}`);
  }
});

test('night: a partner fresh out of its egg stays up for the wake window, then naps', async () => {
  // Owner 2026-11-03: at 22:59 a new partner hatched straight into its night nap.
  const clock = {ms: at(23)};
  const {make} = harness(clock);
  const app = make('REALTIME_V1');
  await app.newGame();
  try {
    const id = app.getRaisingInstances()[0].instanceId;
    assert.equal(app.getDayPeriod().nightNap, true);
    for (let i = 0; i < 3; i++) { assert.equal(app.touchRaisingEgg(id), true); app.advanceNaturalClock({frames: 1}); }
    for (let i = 0; i < 60 && app.getRaisingActorFrame(id)?.speciesIndex < 8; i++) app.advanceNaturalClock({frames: 60});
    assert.ok(app.getRaisingActorFrame(id).speciesIndex >= 8, 'hatched');
    for (let i = 0; i < 240; i++) app.advanceNaturalClock({frames: 1});
    assert.notEqual(app.getRaisingActorFrame(id).state, 4, 'awake right after hatching');
    clock.ms += 11 * 60_000;
    for (let i = 0; i < 600 && app.getRaisingActorFrame(id).state !== 4; i++) app.advanceNaturalClock({frames: 1});
    assert.equal(app.getRaisingActorFrame(id).state, 4, 'naps once the wake window has passed');
  } finally { await app.dispose(); }
});

test('REALTIME_V1: a hunt starts at 00:41 and 01:59, before the original 02:00 day (CI found Start doing nothing then)', async () => {
  for (const [hour, minute] of [[0, 41], [1, 59], [13, 0]]) {
    const clock = {ms: at(hour, minute)};
    const {make} = harness(clock);
    const app = make('REALTIME_V1');
    await app.newGame();
    try {
      app.openGate(); app.selectGate(app.getGates().find(g => g.biomeId === 'Grass').gateId); app.confirmGate();
      assert.equal(await app.beginHunt(), 'HUNT_FIELD', `${hour}:${minute}`);
      assert.equal(app.getHuntEntryError(), null);
    } finally { await app.dispose(); }
  }
});

test('REALTIME_V1 catch-up cap: the ranch catches up at most four frames a drawn frame, a real-time hunt counts every frame', async () => {
  const clock = {ms: at(13, 20)};
  const {make} = harness(clock);
  const app = make('REALTIME_V1');
  try {
    await app.newGame();
    assert.equal(app.naturalClockFrameLimit(), 4);
    app.openGate(); app.selectGate(app.getGates().find(g => g.biomeId === 'Grass').gateId); app.confirmGate(); await app.beginHunt();
    assert.equal(app.getScreen(), 'HUNT_FIELD');
    assert.equal(app.naturalClockFrameLimit(), Infinity, 'one real minute stays one real minute on a slow device');
    const before = app.getHuntTimeState().remainingSeconds;
    app.advanceNaturalClock({frames: 120});
    assert.equal(before - app.getHuntTimeState().remainingSeconds, 2);
    app.exitHunt();
    assert.equal(app.naturalClockFrameLimit(), 4);
  } finally { await app.dispose(); }
});

test('FOOD_SPOILS_REALTIME_20261211: the time the ranch did not run is food time, capped like offline growth', async () => {
  const {realtimeFoodAwayAmount, REALTIME_FOOD_CATCHUP_GAP_MS, REALTIME_FOOD_UNITS_PER_SECOND} = await import('../src/championship/time/realtimeClock.js');
  const {spoilNativeRaisingFoods, createNativeRaisingFood} = await import('../src/championship/raising/nativeRaisingFood.js');
  assert.equal(realtimeFoodAwayAmount(REALTIME_FOOD_CATCHUP_GAP_MS), 0, 'frame gaps are counted by the frames themselves');
  assert.equal(realtimeFoodAwayAmount(-HOUR), 0);
  assert.equal(realtimeFoodAwayAmount(NaN), 0);
  assert.equal(realtimeFoodAwayAmount(HOUR), 3600 * REALTIME_FOOD_UNITS_PER_SECOND);
  assert.equal(realtimeFoodAwayAmount(48 * HOUR), REALTIME_OFFLINE_CAP_SECONDS * REALTIME_FOOD_UNITS_PER_SECOND, 'at most twelve hours');
  assert.equal(1440 / REALTIME_FOOD_UNITS_PER_SECOND / 3600, 4, 'food left out spoils in four hours');
  const food = (freshness, present = true) => ({...createNativeRaisingFood({slot: 0, cageDefinitionIndex: 35, positionQ12: [0, 0, 0], freshness, restored: true}), present});
  const foods = [food(1440), food(100), food(0), food(50, false)];
  const spoiled = spoilNativeRaisingFoods(foods, 360);
  assert.deepEqual(foods.map(f => f.freshness), [1080, 0, 0, 50], 'only food still out and fresh loses freshness');
  assert.deepEqual(spoiled, [foods[1]], 'the food that spoiled now');
  assert.deepEqual(spoilNativeRaisingFoods(foods, 0), []);
  assert.deepEqual(spoilNativeRaisingFoods(foods, 1.5), [], 'whole units only');
});

test('FOOD_SPOILS_REALTIME_20261211 (Owner 2026-12-11 「A」): food left out spoils on real time while the ranch is not running', async () => {
  const clock = {ms: at(13)};
  const {data, make} = harness(clock);
  const app = make('REALTIME_V1');
  const step = (ms = 1000 / 60) => { clock.ms += ms; app.advanceNaturalClock({frames: 1}); };
  const freshness = (who = app) => who.getRaisingFoodFrame()[0].freshness;
  try {
    await app.newGame();
    step();
    assert.equal(app.placeRaisingFood({x: 180, y: 100}).ok, true);
    step();
    const start = freshness();
    for (let i = 0; i < 600; i++) step();
    assert.ok(start - freshness() <= 1, `ten seconds on the ranch: at most one unit, nothing counted twice (${start} -> ${freshness()})`);
    // The page in the background for an hour (no frames at all), then the ranch again.
    const beforeAway = freshness();
    step(HOUR);
    assert.ok(Math.abs(beforeAway - 360 - freshness()) <= 1, `an hour away is an hour of food time (${beforeAway} -> ${freshness()})`);
    // Three more hours on another screen: the food has spoiled when the ranch comes back, and it is still there to clean.
    app.openShop();
    clock.ms += 3 * HOUR;
    app.advanceNaturalClock({frames: 1});
    assert.ok(freshness() > 0, 'nothing moves while the shop is open');
    app.leaveScreen();
    step();
    assert.equal(freshness(), 0, 'spoiled after four hours in all');
    assert.equal(app.getRaisingFoodFrame().length, 1, 'spoiled food stays out until it is cleaned');
    assert.equal(app.save().phase, 'SAVED');
    assert.equal(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.nativeHome.foods[0].freshness, 0);
  } finally { await app.dispose(); }
});

test('FOOD_SPOILS_REALTIME_20261211: food on the ranch keeps spoiling while the game is closed', async () => {
  const clock = {ms: at(13)};
  const {data, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame();
  clock.ms += 16; first.advanceNaturalClock({frames: 1});
  assert.equal(first.placeRaisingFood({x: 180, y: 100}).ok, true);
  clock.ms += 16; first.advanceNaturalClock({frames: 1});
  const start = first.getRaisingFoodFrame()[0].freshness;
  assert.equal(first.save().phase, 'SAVED');
  await first.dispose();
  // Closed for two hours.
  clock.ms += 2 * HOUR;
  const second = make('REALTIME_V1');
  assert.ok(await second.continueGame());
  try {
    clock.ms += 16; second.advanceNaturalClock({frames: 1});
    const now = second.getRaisingFoodFrame()[0].freshness;
    assert.ok(Math.abs(start - 720 - now) <= 1, `two hours closed: half its freshness (${start} -> ${now})`);
    assert.equal(second.save().phase, 'SAVED');
  } finally { await second.dispose(); }
  // Closed for two days: only twelve hours count, more than enough to spoil it.
  clock.ms += 48 * HOUR;
  const third = make('REALTIME_V1');
  assert.ok(await third.continueGame());
  try {
    assert.equal(third.getRaisingFoodFrame()[0].freshness, 0, 'caught up at load, before any ranch frame');
    assert.equal(third.save().phase, 'SAVED');
    assert.equal(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.nativeHome.foods[0].freshness, 0, 'a save right after loading keeps it');
    clock.ms += 16; third.advanceNaturalClock({frames: 1});
    assert.equal(third.getRaisingFoodFrame()[0].freshness, 0);
  } finally { await third.dispose(); }
});

// RANCH_AWAY_TIME_20261218 (Owner 2026-12-18): partners' time goes on while the ranch is not running.
const awaySpecies = () => Object.keys(lifecycle.species).map(Number).filter(index => index >= 8 && nativeHuntSpeciesByIndex(index));
/** A saved partner of the QA save turned into `index`, standing awake with nothing owed. */
async function awayFixture() {
  const {data, cages, make} = harness({ms: at(9)});
  const first = make('REALTIME_V1');
  await first.newGame(); first.save(); await first.dispose();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  const base = saved.raising.collection[1].nativeProfile;
  const partner = (index, fields = {}) => {
    const p = structuredClone(base), s = nativeHuntSpeciesByIndex(index);
    Object.assign(p.fields, {'000': index, '008': s.field1c, '00c': 0, '170': 0, '174': 0, '178': s.field20, '17c': 0, '180': 0, '184': 0, '188': 0, '18c': 0,
      '134': 0, '138': 0, '13c': 0, '050': p.fields['058'], '04c': 0}, fields);
    return p;
  };
  return {saved, partner};
}
const steadyRng = () => { let i = 0; return {next: () => (i = (i * 37 + 11) % 103)}; };
const settle = (profile, {from, to, rng = steadyRng(), ...rest}) => {
  const rate = realtimeAgeRate(nativeHuntSpeciesByIndex(profile.fields['000']).generation), seconds = (to - from) / 1000;
  return settleRealtimeAwayTime(profile, {seconds, nowMs: to, rate, units: Math.floor(rate * seconds + 1e-9), rng, ...rest});
};

test('RANCH_AWAY_TIME: a saved profile tells whether the partner was asleep, for every species', () => {
  for (const index of awaySpecies()) {
    const rule = lifecycle.species[index], s = nativeHuntSpeciesByIndex(index);
    assert.ok(rule.sleepMax < s.field20, `species ${index}: its longest sleep is shorter than its shortest day`);
    assert.equal(nativeProfileAsleep({fields: {'000': index, '178': rule.sleepMax}}), true);
    assert.equal(nativeProfileAsleep({fields: {'000': index, '178': s.field20}}), false);
  }
  assert.equal(nativeProfileAsleep({fields: {'000': 3, '178': 0}}), false, 'an egg does not sleep');
});

test('RANCH_AWAY_TIME: the time away is cut at 22:00 and 07:00, and only its last day decides the sleep', () => {
  const hours = spans => spans.map(span => [span.night, span.seconds / 3600]);
  assert.deepEqual(hours(awaySleepSpans(at(22, 30), at(16, 30, 1))), [[true, 8.5], [false, 9.5]]);
  assert.deepEqual(hours(awaySleepSpans(at(1), at(6))), [[true, 5]]);
  assert.deepEqual(hours(awaySleepSpans(at(20), at(23))), [[false, 2], [true, 1]]);
  assert.deepEqual(awaySleepSpans(at(9), at(9)), []);
  const long = awaySleepSpans(at(9), at(12, 0, 90));
  assert.equal(long.reduce((sum, span) => sum + span.seconds, 0), 24 * 3600, 'ninety days away: one day and night is worked through');
});

test('RANCH_AWAY_TIME: closed asleep at night, up in the morning; asleep again only for its own afternoon nap', async () => {
  const {partner} = await awayFixture();
  let naps = 0, all = 0;
  for (const index of awaySpecies().filter(i => nativeHuntSpeciesByIndex(i).generation >= 4)) {
    const asleep = partner(index, {'00c': 400, '178': 100, '17c': 0});
    assert.equal(settle(asleep, {from: at(22, 30), to: at(6, 30, 1)}).asleep, true, `species ${index} sleeps through the night`);
    for (const [hour, minute] of [[8, 30], [11, 0], [13, 0], [17, 0]]) {
      const away = settle(asleep, {from: at(22, 30), to: at(hour, minute, 1)});
      assert.equal(away.asleep, false, `species ${index} is up at ${hour}:${minute}`);
      assert.equal(nativeProfileAsleep(away.profile), false);
      assert.ok(away.profile.fields['00c'] < away.profile.fields['178'], 'and does not lie down again at once');
    }
    all++; if (settle(asleep, {from: at(22, 30), to: at(14, 45, 1)}).asleep) naps++;
  }
  assert.ok(naps < all, 'the afternoon nap is each partner\'s own, not the whole ranch at once');
});

test('RANCH_AWAY_TIME: one long absence equals many short ones (growth, sleep and hunger)', async () => {
  const {partner} = await awayFixture();
  for (const index of [34, awaySpecies().find(i => nativeHuntSpeciesByIndex(i).generation === 4), awaySpecies().find(i => nativeHuntSpeciesByIndex(i).generation === 6)]) {
    const start = partner(index), whole = settle(start, {from: at(8), to: at(20)});
    const rng = steadyRng(); let step = {profile: start};
    for (let t = at(8); t < at(20); t += 600_000) step = settle(step.profile, {from: t, to: t + 600_000, rng});
    assert.equal(step.asleep, whole.asleep);
    for (const key of ['008', '00c', '170', '174', '178', '17c', '18c']) assert.equal(step.profile.fields[key], whole.profile.fields[key], `species ${index} field ${key}`);
  }
});

test('RANCH_AWAY_TIME: time away feeds nobody to death: hunger stops at the bubble, nothing gets worse', async () => {
  const {partner} = await awayFixture();
  const untouched = ['134', '138', '13c', '180', '184', '188', '190', '020', '040', '100', '104', '108', '10c', '110', '114', '118', '11c'];
  for (const index of awaySpecies()) for (const hours of [0.01, 1, 9, 30, 24 * 40]) {
    const s = nativeHuntSpeciesByIndex(index), start = partner(index, {'050': 1, '01c': 70, '184': 900, '190': 50});
    const {profile} = settle(start, {from: at(10) - hours * HOUR, to: at(10)}), f = profile.fields;
    assert.ok(f['008'] >= REALTIME_AWAY_SATIETY_FLOOR && f['008'] <= s.field1c, `species ${index}: satiety ${f['008']}`);
    if (hours >= 30) assert.equal(f['008'], Math.min(s.field1c, REALTIME_AWAY_SATIETY_FLOOR), 'a long absence ends at the hungry bubble');
    assert.ok(f['050'] >= start.fields['050'] && f['050'] <= f['058'], 'HP only recovers, never past its maximum');
    assert.equal(f['01c'], 70, 'stress eases in a recovery cage only');
    for (const key of untouched) assert.equal(f[key], start.fields[key], `species ${index}: field ${key} belongs to the ranch`);
    assert.deepEqual(profile.narrowFields, start.narrowFields);
    if (s.generation < 4) assert.ok(f['18c'] <= lifecycle.species[index].life, 'growth waits at the end of the stage');
    else assert.equal(f['18c'], start.fields['18c']);
  }
  const starved = partner(34, {'008': 1});
  assert.equal(settle(starved, {from: at(1), to: at(13)}).profile.fields['008'], 1, 'one that was already starving is not fed either');
});

test('RANCH_AWAY_TIME: 成長期 growth counts in full, past the old twelve hours', async () => {
  const {partner} = await awayFixture();
  const grown = hours => settle(partner(34), {from: at(9) - hours * HOUR, to: at(9)}).profile.fields['18c'];
  assert.equal(grown(6), 2160);
  assert.equal(grown(24), 8640);
  assert.equal(grown(24 * 9), lifecycle.species[34].life, 'nine days away: the end of the stage, and the evolution waits');
});

test('RANCH_AWAY_TIME: the infirmaries and the hot spring treat a partner while the player is away', async () => {
  const {partner} = await awayFixture();
  const hurt = partner(34, {'050': 10, '058': 2000, '054': 0, '05c': 200, '01c': 60});
  const after = (cage, minutes) => settle(hurt, {from: at(12) - minutes * 60_000, to: at(12), cage}).profile.fields;
  for (const cage of [15, 18, 28]) {
    const done = after(cage, 10), half = after(cage, 2);
    assert.deepEqual([done['050'], done['054'], done['01c']], [2000, 200, 0], `cage ${cage}: well again after ten minutes`);
    assert.ok(half['050'] > 500 && half['050'] < 2000, `cage ${cage}: on the way after two minutes (${half['050']})`);
  }
  const elsewhere = after(0, 10);
  assert.ok(elsewhere['050'] < 300 && elsewhere['054'] === 0 && elsewhere['01c'] === 60, 'another cage only has the slow HP recovery');
});

test('RANCH_AWAY_TIME: a partner that cannot lie down only grows tired', async () => {
  const {partner} = await awayFixture();
  const tired = settle(partner(34), {from: at(22), to: at(6, 0, 1), canSleep: false});
  assert.equal(tired.asleep, false);
  assert.equal(tired.profile.fields['00c'], tired.profile.fields['178'], 'ready to lie down, not past it');
  const collapsed = partner(34, {'13c': 1, '00c': 1100, '178': 110, '17c': 5, '040': 2, '01c': 30});
  const {profile: {fields}} = settle(collapsed, {from: at(9), to: at(9, 1), canSleep: false});
  assert.deepEqual([fields['13c'], fields['040'], fields['01c']], [1, 2, 30], 'a collapsed partner asleep when saved: no care mistake, no stress');
});

async function rosterSave({savedAt, fields = {}}) {
  const clock = {ms: at(9)};
  const {data, cages, make} = harness(clock);
  const first = make('REALTIME_V1');
  await first.newGame(); first.save();
  const saved = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  for (const entry of saved.raising.collection) Object.assign(entry.nativeProfile.fields, fields);
  saved.updatedAt = new Date(savedAt).toISOString();
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(saved));
  const ids = saved.raising.collection.filter(e => nativeHuntSpeciesByIndex(e.nativeProfile.fields['000'])?.generation >= 4).map(e => e.instanceId);
  const states = app => ids.map(id => app.getRaisingActorFrame(id)?.state);
  const stored = app => { app.save(); return JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.collection.filter(e => ids.includes(e.instanceId)).map(e => e.nativeProfile.fields); };
  return {clock, make, ids, states, stored, run: (app, frames) => { for (let i = 0; i < frames; i++) { clock.ms += 1000 / 60; app.advanceNaturalClock({frames: 1}); } }};
}

test('RANCH_AWAY_TIME (Owner 2026-12-18 「為什麼下午4:13這些夥伴還會再睡覺」): closed asleep at 22:30, opened in the morning and at 17:00', async () => {
  const {clock, make, ids, states, stored, run} = await rosterSave({savedAt: at(21, 50), fields: {'00c': 400}});
  clock.ms = at(22, 30);
  const night = make('REALTIME_V1');
  await night.continueGame();
  run(night, 120);
  assert.ok(ids.length >= 3 && states(night).every(state => state === 4), `asleep at night: ${states(night)}`);
  assert.ok(stored(night).every(f => f['00c'] >= f['178']), 'the save keeps the tiredness it lay down with');
  await night.dispose();
  for (const [hour, minute] of [[8, 44], [17, 0]]) {
    clock.ms = at(hour, minute, 1);
    const app = make('REALTIME_V1');
    await app.continueGame();
    run(app, 180);
    assert.ok(states(app).every(state => state !== 4), `up at ${hour}:${minute}: ${states(app)}`);
    app.save();
    await app.dispose();
  }
});

test('RANCH_AWAY_TIME: reopening in the night goes on with the sleep at once, and a short nap by day is not started again', async () => {
  const asleepField = {'00c': 1250, '178': 120, '17c': 60};
  const {clock, make, states, stored, run} = await rosterSave({savedAt: at(14), fields: asleepField});
  clock.ms = at(14, 10); // ten minutes: thirty units of the sixty left
  const app = make('REALTIME_V1');
  await app.continueGame();
  try {
    assert.ok(states(app).every(state => state === 4), `still asleep on loading: ${states(app)}`);
    assert.ok(stored(app).every(f => f['178'] === 120 && f['17c'] === 90), 'the same sleep, ten minutes further on');
    run(app, 60);
    assert.ok(states(app).every(state => state === 4));
    clock.ms = at(14, 25); // the player was on another screen or the phone was locked
    run(app, 2);
    assert.ok(states(app).every(state => state !== 4), `slept out while the ranch was not running: ${states(app)}`);
    assert.ok(stored(app).every(f => f['00c'] < 200 && f['178'] >= 1200), 'rested');
  } finally { await app.dispose(); }
});

test('RANCH_AWAY_TIME: hunts and other screens count too, and a partner woken by hand at night stays up', async () => {
  const {clock, make, ids, states, run, stored} = await rosterSave({savedAt: at(22, 59), fields: {'00c': 0}});
  clock.ms = at(23);
  const app = make('REALTIME_V1');
  await app.continueGame();
  try {
    run(app, 60);
    assert.ok(states(app).every(state => state === 4));
    app.touchRaisingPartner(ids[0]);
    assert.notEqual(app.getRaisingActorFrame(ids[0]).state, 4);
    app.openShop?.();
    const onRanch = app.getScreen() === 'RAISING_HOME';
    clock.ms += 60_000;
    if (!onRanch) app.leaveScreen();
    run(app, 2);
    assert.notEqual(app.getRaisingActorFrame(ids[0]).state, 4, 'a minute later it is still within its ten minutes');
    assert.equal(app.getRaisingActorFrame(ids[1]).state, 4, 'the others sleep on');
    const before = stored(app)[1]['17c'];
    clock.ms += 20_000; run(app, 1);
    assert.equal(stored(app)[1]['17c'] - before, 1, 'twenty seconds: one unit, counted once');
  } finally { await app.dispose(); }
});
