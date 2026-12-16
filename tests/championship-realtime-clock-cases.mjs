// OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102, real time): the ranch on the device's clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import species from '../src/data/championship/catalogs/creature-species.r1.json' with {type: 'json'};
import lifecycle from '../src/data/championship/catalogs/raising-lifecycle.r1.json' with {type: 'json'};
import {REALTIME_AGE_UNITS_PER_SECOND,REALTIME_OFFLINE_CAP_SECONDS,realtimeAgeRate,isNightNap,localMinuteOfDay,offlineGrowthSeconds,
  realtimeClockAdvance,realtimeDayPeriod,realtimeRecoveryEffect,realtimeRecoveryTp,takeAgeUnits} from '../src/championship/time/realtimeClock.js';
import {nativeCageConditionEffects} from '../src/championship/raising/nativeRaisingOvernight.js';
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

test('the night nap is 22:00-07:00; four parts of the day; offline growth counts at most twelve hours', () => {
  assert.deepEqual([21 * 60 + 59, 22 * 60, 3 * 60, 6 * 60 + 59, 7 * 60].map(isNightNap), [false, true, true, true, false]);
  assert.deepEqual([6 * 60, 12 * 60, 18 * 60, 23 * 60].map(realtimeDayPeriod), ['MORNING', 'DAY', 'DUSK', 'NIGHT']);
  assert.equal(offlineGrowthSeconds(at(8), at(10)), 7200);
  assert.equal(offlineGrowthSeconds(at(8), at(8, 0, 2)), REALTIME_OFFLINE_CAP_SECONDS);
  assert.equal(offlineGrowthSeconds(at(10), at(8)), 0);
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
  const recover = {zh: /回復生命值/, en: /Recovers HP/, ja: /HP・TP・ストレス.*回復/, th: /ฟื้น HP/, vi: /hồi HP/i};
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
