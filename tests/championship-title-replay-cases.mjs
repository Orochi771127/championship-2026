// FOUNDER_ECONOMY_20261220 (Owner 2026-12-20): a title pays its prize once. A title already won stays open for
// another bout, free to enter and with no prize money, so it cannot be farmed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { createBattleRuntime } from '../src/championship/app/battleRuntime.js';
import { createBattleSelectView } from '../src/championship/app/vs5Screens.js';
import { createScheduleView } from '../src/championship/app/scheduleScreen.js';
import { getMatchRecord, matchEntryFee, matchPayout, titleMatchTerms } from '../src/championship/battle/battleMatchSelection.js';

import { createNativeHuntIndividual } from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import { nativeHuntSpeciesByIndex } from '../src/championship/hunt/capture/nativeHuntSources.js';
import { nativeIndividualProfile } from '../src/championship/raising/nativeIndividualProfile.js';
import { GACHA_WIN_TICKET_DAILY } from '../src/championship/gacha/cyberGacha.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const catalog = read('src/data/championship/catalogs/creature-species.r1.json');
const { cages } = read('docs/contracts/championship/raising-home-presentation.v1.json');
const storage = () => { const data = new Map(); return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }; };
const make = disk => createChampionshipStandaloneApp({ storage: disk, catalog, cages, locks: null, rngClock: () => ({ hour: 13, minute: 20, second: 50 }) });

const TITLE = 45; // rank tier 2: 900 to enter, 18,000 to win
async function onTitleDay(app, bits = 100_000) {
  const match = getMatchRecord(TITLE);
  await app.newGame();
  app.setTamerRank(match.field10 * 2);
  app.advanceClock({ units: (match.field14 * 8 + match.field18) * 1440 * 400 });
  if (bits) app.creditBits(bits);
}
async function bout(app, won) {
  app.openBattle();
  const before = app.getShopFrame().bits;
  const entry = await app.enterMatch({ recordIndex: TITLE, mode: 1, battleType: 0 });
  assert.equal(entry.ok, true, entry.reason);
  const paidIn = before - app.getShopFrame().bits;
  const result = app.finishMatch({ attemptId: entry.attempt.attemptId, ended: true, mode: 1, battleType: 0, matchIndex: TITLE, outcomeEntries: [won ? 1 : 0] });
  assert.equal(result.ok, true, result.reason);
  const paidOut = app.getShopFrame().bits - (before - paidIn);
  app.exitBattle();
  return { paidIn, paidOut, receipt: result.receipt };
}
const listed = app => { const runtime = createBattleRuntime({ schedule: app.getBattleSchedule(), mode: 1, battleType: 0 });
  try { return runtime.listMatches().find(match => match.recordIndex === TITLE); } finally { runtime.dispose(); } };

test('the terms: the record\'s own fee and prize until the title is won, then neither', () => {
  for (let index = 0; index < 61; index += 1) {
    assert.deepEqual(titleMatchTerms(index, []), { replay: false, entryFee: matchEntryFee(index), payout: matchPayout(index) });
    assert.deepEqual(titleMatchTerms(index, [index]), { replay: true, entryFee: 0, payout: 0 });
    assert.equal(titleMatchTerms(index, [(index + 1) % 61]).replay, false, 'another title changes nothing');
  }
});

test('app: a lost title costs the fee again, the first win pays in full, every later win pays nothing, also after Continue', async () => {
  const disk = storage(); let app = make(disk);
  try {
    await onTitleDay(app);
    const fee = matchEntryFee(TITLE), prize = matchPayout(TITLE);
    assert.deepEqual([listed(app).replay, listed(app).entryFee, listed(app).payout], [false, fee, prize]);
    const lost = await bout(app, false);
    assert.deepEqual([lost.paidIn, lost.paidOut], [fee, 0]);
    const first = await bout(app, true);
    assert.deepEqual([first.paidIn, first.paidOut, first.receipt.credited], [fee, prize, prize]);
    assert.ok(app.getBattleBadges().includes(TITLE));
    assert.deepEqual([listed(app).replay, listed(app).entryFee, listed(app).payout], [true, 0, 0], 'the list shows what the player will meet');
    for (let again = 0; again < 3; again += 1) {
      const win = await bout(app, true);
      assert.deepEqual([win.paidIn, win.paidOut, win.receipt.won, win.receipt.credited], [0, 0, true, 0]);
    }
    const bits = app.getShopFrame().bits;
    assert.equal(bits, 100_000 - 2 * fee + prize);
    assert.equal(app.save().phase, 'SAVED');
    await app.dispose(); app = make(disk); await app.continueGame();
    const later = await bout(app, true);
    assert.deepEqual([later.paidIn, later.paidOut], [0, 0]);
    assert.equal(app.getShopFrame().bits, bits);
  } finally { await app.dispose(); }
});

test('app: a won title can be fought with an empty wallet, and its win still counts in the record', async () => {
  const app = make(storage());
  try {
    await onTitleDay(app, 0);
    app.openBattle();
    assert.ok(app.getShopFrame().bits < matchEntryFee(TITLE), 'too poor for the fee');
    assert.equal((await app.enterMatch({ recordIndex: TITLE, mode: 1, battleType: 0 })).ok, false);
    app.leaveScreen();
    app.setBattleBadges([TITLE]);
    const record = app.getTitleProgress().record;
    const win = await bout(app, true);
    assert.deepEqual([win.paidIn, win.paidOut], [0, 0]);
    assert.equal(app.getTitleProgress().record.wins, record.wins + 1);
    assert.equal(app.getTitleProgress().record.battles, record.battles + 1);
  } finally { await app.dispose(); }
});

/** A grown partner in the team, and the given progression, through the real save. */
async function teamApp(progression) {
  const disk = storage();
  const app = make(disk);
  await app.newGame(); app.save();
  const [key, text] = [...disk.data].find(([, value]) => value.includes('"creature"')), save = JSON.parse(text);
  save.creature.nativeProfile = nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(34), rng: { next: () => 11 } }));
  save.creature.speciesId = 'species-034';
  Object.assign(save.progression, progression);
  disk.setItem(key, JSON.stringify(save));
  await app.continueGame();
  app.advanceClock({ units: 19 * 1440 * 400 }); app.creditBits(1_000);
  return { app, saved: () => { app.save(); return JSON.parse(disk.data.get(key)); } };
}
/** One whole title bout with the real party, run to its own end; `outcome` then settles it as a win. */
async function teamBout(app) {
  app.openBattle();
  const id = app.getRaisingInstances()[0].instanceId;
  const preparation = app.prepareBattleRng();
  const listRuntime = createBattleRuntime({ schedule: app.getBattleSchedule(), mode: 1, battleType: 0 });
  const recordIndex = listRuntime.listMatches()[0].recordIndex; listRuntime.dispose();
  const party = await app.prepareBattleParty(recordIndex, [id]);
  assert.equal(party.ok, true, party.reason);
  const runtime = createBattleRuntime({ schedule: app.getBattleSchedule(), mode: 1, battleType: 0, playerIndividuals: party.individuals, rng: preparation.rng });
  try {
    runtime.chooseMatch(recordIndex);
    const context = runtime.getEconomyContext(), source = runtime.startMatch();
    const entry = await app.enterMatch({ ...context, playerInstanceIds: [id], rngPreparation: preparation });
    assert.equal(entry.ok, true, entry.reason);
    for (let i = 0; i < 30_000 && !source.getView().outcome.ended; i += 1) source.tick();
    const before = app.getSyncLevel(id), result = runtime.getSettlementResult();
    const settled = app.finishMatch({ ...result, attemptId: entry.attempt.attemptId, outcomeEntries: [1] });
    assert.equal(settled.ok, true, settled.reason);
    app.exitBattle();
    return { recordIndex, before, after: app.getSyncLevel(id), receipt: settled.receipt };
  } finally { runtime.dispose(); }
}

test('app: a replay keeps an armed bounty beacon for a match that pays, and still trains Sync and drops win tickets', async () => {
  const gacha = { version: 1, welcome: true, armed: { bounty: 'chip:bounty-gamma' } };
  const probe = await teamApp({ cyberGacha: gacha });
  let title, firstSync;
  try {
    const first = await teamBout(probe.app); title = first.recordIndex; firstSync = first;
    assert.ok(first.receipt.credited > 0);
    assert.equal(probe.saved().progression.cyberGacha.armed?.bounty, undefined, 'the first win pays, so the beacon is used');
  } finally { await probe.app.dispose(); }
  const { app, saved } = await teamApp({ cyberGacha: gacha, battleBadges: [title] });
  try {
    const replay = await teamBout(app);
    assert.deepEqual([replay.recordIndex, replay.receipt.won, replay.receipt.entryFee, replay.receipt.credited], [title, true, 0, 0]);
    assert.notDeepEqual(replay.after, replay.before, 'Sync EXP is paid');
    assert.deepEqual(replay.after, firstSync.after, 'the same Sync EXP as a first win');
    const state = saved().progression.cyberGacha;
    assert.equal(state.armed?.bounty, 'chip:bounty-gamma', 'nothing to multiply, so it stays armed');
    assert.ok((state.tickets ?? 0) <= 1, 'no beacon tickets either');
    for (let win = 1; win < 60; win += 1) await teamBoutFast(app, title);
    const later = saved().progression.cyberGacha;
    assert.equal(later.winDrops.count, GACHA_WIN_TICKET_DAILY, 'win tickets drop up to the daily cap, as in any match');
    assert.equal(later.armed?.bounty, 'chip:bounty-gamma');
  } finally { await app.dispose(); }
});

/** The same settlement without a party: the ticket rule does not read one. */
async function teamBoutFast(app, recordIndex) {
  app.openBattle();
  const entry = await app.enterMatch({ recordIndex, mode: 1, battleType: 0 });
  assert.equal(entry.ok, true, entry.reason);
  app.finishMatch({ attemptId: entry.attempt.attemptId, ended: true, mode: 1, battleType: 0, matchIndex: recordIndex, outcomeEntries: [1] });
  app.exitBattle();
}

// ---- What the screens say. A small DOM is enough; the layout is checked in a browser. ----
class Element {
  constructor(tagName) { Object.assign(this, { tagName, children: [], dataset: {}, attributes: {}, listeners: {}, className: '', textContent: '', style: { setProperty() {}, removeProperty() {} } });
    this.classList = { add: name => { this.className = `${this.className} ${name}`.trim(); } }; }
  append(...nodes) { this.children.push(...nodes); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  removeAttribute(key) { delete this.attributes[key]; }
  addEventListener(key, listener) { this.listeners[key] = listener; }
  getBoundingClientRect() { return { height: 31 }; }
  remove() {}
  all() { return this.children.flatMap(child => child instanceof Element ? [child, ...child.all()] : []); }
  byClass(name) { return this.all().filter(node => node.className.split(' ').includes(name)); }
  querySelectorAll(selector) { return selector.startsWith('.') ? this.byClass(selector.slice(1)) : selector === '[data-record-index]' ? this.all().filter(node => 'recordIndex' in node.dataset) : []; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  get text() { return [this, ...this.all()].map(node => node.textContent).filter(Boolean).join(' '); }
}
function screen(t) {
  const before = globalThis.document, body = new Element('body');
  globalThis.document = { body, createElement: tag => new Element(tag), createDocumentFragment: () => new Element('fragment') };
  t.after(() => { if (before === undefined) delete globalThis.document; else globalThis.document = before; });
  return new Element('main');
}

test('match list and team panel: a replay reads free and without prize, and an armed beacon is kept, not offered', async t => {
  const beacon = armed => ({ id: 'chip:bounty-gamma', rarity: 'SR', name: '深網強敵信標', effect: { bitsRate: 3 }, effectText: '', owned: 1, armed });
  const open = async (match, armed) => {
    const root = screen(t);
    const view = createBattleSelectView({ root, matches: [match], onEnter: () => ({ ok: true }), mountCube: () => ({ dispose() {} }),
      menuCopy: { menu: '對戰', chooseMatch: '選擇對戰', availableMatches: '賽事', noPayout: '無獎金' },
      gachaBeacons: { read: () => [beacon(armed)], arm() {}, disarm() {} },
      getPartySelection: () => ({ limit: 1, candidates: [{ instanceId: 'a', displayName: '甲', admission: { ok: true } }] }) });
    const labels = ['fee', 'payout'].map(part => root.byClass(`cm-vs5-match__${part}`)[0].textContent);
    root.byClass('cm-vs5-match__enter')[0].listeners.click();
    await Promise.resolve(); await Promise.resolve();
    const result = { labels, beacons: root.byClass('cm-vs5-beacons').length, kept: root.text.includes('信標會留著') };
    view.dispose();
    return result;
  };
  const first = { recordIndex: TITLE, ...titleMatchTerms(TITLE, []) }, again = { recordIndex: TITLE, ...titleMatchTerms(TITLE, [TITLE]) };
  const paid = await open(first, true);
  assert.match(paid.labels[0], /900/); assert.match(paid.labels[1], /18,?000/);
  assert.deepEqual([paid.beacons, paid.kept], [1, false]);
  assert.deepEqual(await open(again, true), { labels: ['已奪冠・免報名費', '無獎金'], beacons: 0, kept: true });
  assert.deepEqual(await open(again, false), { labels: ['已奪冠・免報名費', '無獎金'], beacons: 0, kept: false }, 'nothing armed, nothing to explain');
});

test('schedule page: the fee and the prize shown are those this player meets', t => {
  const detail = won => {
    const root = screen(t);
    const view = createScheduleView({ root, bits: 100_000, calendar: { season: 0, dayOfSeason: 0 }, eligibleRecordIndices: [],
      progress: { rank: 10, won, registered: [], championship: { stage: 0 } }, onToggleRegistration() {} });
    root.querySelectorAll('[data-record-index]').find(node => Number(node.dataset.recordIndex) === TITLE).listeners.click();
    const text = root.byClass('cm-schedule-facts')[0].text;
    view.dispose();
    return text;
  };
  assert.match(detail([]), /900/); assert.match(detail([]), /18,?000/); assert.doesNotMatch(detail([]), /免報名費/);
  assert.match(detail([TITLE]), /已奪冠・免報名費/); assert.match(detail([TITLE]), /無獎金/); assert.doesNotMatch(detail([TITLE]), /18,?000/);
});

test('wiring: the brag card is given its frame, and the zone chest label reads the number that is paid', () => {
  const source = path => readFileSync(new URL(`../src/championship/app/${path}`, import.meta.url), 'utf8');
  const input = source('main.js').split('function bragCardInput(')[1].split('async function openTamerBragCard(')[0];
  assert.match(input, /frame: app\.getBragCardFrame\?\.\(\)/);
  assert.match(source('journeyScreen.js'), /t\("zone\.chest", \{ diamonds: CAMPAIGN_ZONE_CHEST\.diamonds, tickets: CAMPAIGN_ZONE_CHEST\.tickets \}\)/);
});
