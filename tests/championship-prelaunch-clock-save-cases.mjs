// Pre-launch audit 2026-12-08, Batch 1:
//   PL-005  every daily/weekly allowance and the patrol pod read the day through the save's
//           high-water mark, so turning the device clock back never starts a new day again.
//   PL-006  Journey payouts (patrol pod, quick patrol, sweep, a settled zone stage) are written
//           at once, not when the page hides.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {nextJourneyClock, normalizeJourney, createJourneyState} from '../src/championship/contracts/productJourney.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const HOUR = 3600000;
// Local noon, so the local day is the calendar day on every time zone the tests run in.
const noon = (month, day) => new Date(2026, month - 1, day, 12, 0, 0).getTime();
const levelFifty = {version: 1, level: 50, exp: 0, nodes: {}, keystones: {}, respecs: 0};

async function clockApp(t, startMs, {campaign} = {}) {
  const clock = {ms: startMs};
  t.mock.method(Date, 'now', () => clock.ms);
  const data = new Map(), fail = {writes: false};
  const storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key),
    setItem: (key, value) => { if (fail.writes && key === CHAMPIONSHIP_MODERN_SAVE_KEY) throw new Error('QUOTA'); data.set(key, value); }};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => new Date(clock.ms).toISOString()});
  const first = make(); await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.tamerTalents = levelFifty;
  save.progression.syncLevels = {version: 1, partners: {}, crystals: 100000};
  save.progression.journey = {...createJourneyState(), ...(campaign ? {campaign} : {})};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const open = async () => { const app = make(); await app.continueGame(); return app; };
  return {clock, fail, open, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

test('nextJourneyClock only moves forward, and a save keeps it', () => {
  const day8 = {day: '2026-12-08', ms: noon(12, 8)};
  assert.deepEqual(nextJourneyClock(null, day8.ms, day8.day), day8, 'the first reading starts the mark');
  assert.equal(nextJourneyClock(null, 0, ''), null, 'no reading, no mark');
  assert.equal(nextJourneyClock(day8, noon(12, 1), '2026-12-01'), day8, 'a clock set back keeps the same mark');
  assert.equal(nextJourneyClock(day8, day8.ms, day8.day), day8, 'the same reading is the same object');
  assert.deepEqual(nextJourneyClock(day8, noon(12, 9), '2026-12-09'), {day: '2026-12-09', ms: noon(12, 9)});
  assert.deepEqual(nextJourneyClock(day8, day8.ms + HOUR, '2026-12-07'), {day: '2026-12-08', ms: day8.ms + HOUR},
    'a later time with an earlier day (a time-zone change) keeps the later day');
  const kept = normalizeJourney({...createJourneyState(), clock: day8});
  assert.deepEqual(kept.clock, day8);
  for (const bad of [{day: '8 Dec', ms: 1}, {day: '2026-12-08', ms: -5}, {day: '2026-12-08', ms: 1.5}, 'x'])
    assert.equal('clock' in normalizeJourney({...createJourneyState(), clock: bad}), false, JSON.stringify(bad));
  assert.deepEqual(normalizeJourney(createJourneyState()), createJourneyState(), 'old saves read the same');
});

test('setting the clock back does not reopen the quick patrol, the sweeps or the workshop week', async t => {
  const campaign = {stars: {'1-1': 3}, sweepDay: '2026-12-08', sweeps: 10, chests: []};
  const env = await clockApp(t, noon(12, 8), {campaign});
  let app = await env.open();
  try {
    assert.equal(app.quickPatrol().ok, true);
    assert.equal(app.quickPatrol().reason, 'QUICK_PATROL_USED');
    assert.equal(app.sweepCampaignStage(1, 1).reason, 'SWEEP_UNAVAILABLE', 'ten sweeps are used today');
    for (let i = 0; i < 3; i++) assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').ok, true);
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').reason, 'WORKSHOP_SOLD_OUT');
    assert.equal(app.getWorkshopFrame().week, '2026-W50');

    env.clock.ms = noon(12, 1); // a week back
    assert.equal(app.quickPatrol().reason, 'QUICK_PATROL_USED');
    assert.equal(app.sweepCampaignStage(1, 1).reason, 'SWEEP_UNAVAILABLE');
    assert.equal(app.getWorkshopFrame().week, '2026-W50');
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').reason, 'WORKSHOP_SOLD_OUT');
    assert.equal(app.getJourneyFrame().patrol.quickAvailable, false);
  } finally { await app.dispose(); }

  // The mark is in the save: a reload with the clock still set back changes nothing.
  assert.equal(env.saved().progression.journey.clock.day, '2026-12-08');
  app = await env.open();
  try {
    assert.equal(app.quickPatrol().reason, 'QUICK_PATROL_USED');
    assert.equal(app.sweepCampaignStage(1, 1).reason, 'SWEEP_UNAVAILABLE');
    env.clock.ms = noon(12, 9); // real time moves on: the next day opens as before
    assert.equal(app.quickPatrol().ok, true);
    assert.equal(app.sweepCampaignStage(1, 1).ok, true);
    env.clock.ms = noon(12, 15); // the next week
    assert.equal(app.getWorkshopFrame().week, '2026-W51');
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').ok, true);
  } finally { await app.dispose(); }
});

test('setting the clock back neither restarts nor refills the patrol pod', async t => {
  const start = noon(12, 8), env = await clockApp(t, start);
  const app = await env.open();
  try {
    assert.equal(app.claimPatrol().crystals, 0, 'the first collect starts the count');
    env.clock.ms = start + 3 * HOUR;
    assert.equal(app.getJourneyFrame().patrol.hours, 3);
    assert.ok(app.claimPatrol().crystals > 0);
    env.clock.ms = start - 24 * HOUR; // a day back
    assert.equal(app.getJourneyFrame().patrol.hours, 0);
    assert.equal(app.claimPatrol().crystals, 0);
    env.clock.ms = start + 5 * HOUR; // two real hours after the last collect
    const pod = app.getJourneyFrame().patrol;
    assert.equal(pod.hours, 2, 'counts from the last real collect, not from the day the clock showed');
    assert.equal(app.claimPatrol().crystals, pod.crystals);
  } finally { await app.dispose(); }
});

test('patrol, quick patrol and sweep are in the save at once; a failed write keeps nothing', async t => {
  const campaign = {stars: {'1-1': 3}, sweepDay: null, sweeps: 0, chests: []};
  const start = noon(12, 8), env = await clockApp(t, start, {campaign});
  const app = await env.open();
  try {
    const crystals = () => env.saved().progression.syncLevels.crystals;
    app.claimPatrol();
    assert.equal(env.saved().progression.journey.patrol.since, start, 'the pod start is written');
    env.clock.ms = start + 4 * HOUR;
    let before = crystals();
    const pod = app.claimPatrol();
    assert.equal(crystals(), before + pod.crystals, 'the pod payout is written before any page hide');
    before = crystals();
    const quick = app.quickPatrol();
    assert.equal(crystals(), before + quick.crystals);
    assert.equal(env.saved().progression.journey.patrol.quickDay, '2026-12-08');
    before = crystals();
    const swept = app.sweepCampaignStage(1, 1);
    assert.equal(crystals(), before + swept.crystals);
    assert.equal(env.saved().progression.journey.campaign.sweeps, 1);

    env.fail.writes = true;
    const frame = app.getJourneyFrame().crystals;
    assert.deepEqual(app.sweepCampaignStage(1, 1), {ok: false, reason: 'SAVE_FAILED'});
    assert.equal(app.getJourneyFrame().crystals, frame, 'a failed write takes the crystals back');
    env.fail.writes = false;
    assert.equal(app.sweepCampaignStage(1, 1).ok, true, 'the sweep it did not get is still there');
    assert.equal(env.saved().progression.journey.campaign.sweeps, 2);
  } finally { await app.dispose(); }
});

test('a settled zone stage is in the save at once', async t => {
  // A replay (no first-clear tickets or diamonds, which save on their own) is the case that waited for the page to hide.
  const env = await clockApp(t, noon(12, 8), {campaign: {stars: {'1-1': 1}, sweepDay: null, sweeps: 0, chests: []}});
  const app = await env.open();
  try {
    assert.equal(app.beginCampaignStage(1, 1).ok, true);
    const won = app.settleCampaignStage({outcome: 'VICTORY', timeSeconds: 30, fainted: 0});
    const saved = env.saved().progression;
    assert.equal(won.firstClear, false);
    assert.ok(won.stars > 1);
    assert.equal(saved.journey.campaign.stars['1-1'], won.stars);
    assert.equal(saved.syncLevels.crystals, 100000 + won.crystals);
  } finally { await app.dispose(); }
});

test('the daily tamer experience and gacha win tickets read the same high-water day', () => {
  const app = source('src/championship/app/championshipStandaloneApp.js');
  assert.equal((app.match(/tamerDailyExp\(talentState\(\),\s*journeyLocalDay\(\)/g) ?? []).length, 3, 'battle, hunt and the shared path');
  assert.equal((app.match(/settleGachaBattleWin\(gachaState\(\),\{[^}]*day:journeyLocalDay\(\)\}/g) ?? []).length, 2);
  assert.match(app, /function supplyDeal\(\)\{return \{day:journeyLocalDay\(\)/);
  assert.match(app, /workshop:state\.workshop\?\?null,day:journeyLocalDay\(\)/, 'workshop and overclock');
  assert.doesNotMatch(app, /function journeyNow\(\)\{return Date\.now\(\);\}/);
});
