// BOSS_TIERS_20261220. Owner 2026-12-20: 「六區域跟三章劇情全破之後還會有困難等級、地獄等級跟巔峰等級」, with prizes the
// player can show: 困難 a title, 地獄 a card frame, 巔峰 a ring of light on the player's own partner of that species.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LOCALES } from '../src/championship/text/locale.js';
import { CAMPAIGN_TIERS, CAMPAIGN_DAILY_SWEEPS, bossTierBest, bossTierOpen, bossTierPrize, campaignMechanic, campaignRewards, normalizeCampaign,
  recordBossTier, recordCampaignStage } from '../src/championship/contracts/productCampaign.js';
import { BOSS_TITLE_KEYS, bossTierHoldings, describeTitle, heldTitles, normalizeWornTitle, shownTitle } from '../src/championship/contracts/tamerTitles.js';
import { MAIN_LINE_LAST_REWARD, MAIN_LINE_CHAPTERS } from '../src/championship/data/storyMainLine.js';
import { storyVnRewardKey } from '../src/championship/data/storyVnCampaign.js';
import { BOSS_TIERS } from '../src/championship/modes/dataArena/dataArenaBossData.js';
import { BOSS_GLOW, gradeAuraLook } from '../src/championship/presentation/gradeAura.js';
import { BRAG_CARD_FRAMES, bragFrameThumb, titlePlateSrc } from '../src/championship/presentation/tamerBragCardGenerator.js';
import { journeyText } from '../src/championship/text/journeyText.js';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';

const ZONES = [1, 2, 3, 4, 5, 6], DAY = '2026-12-21';
const stars = keys => Object.fromEntries(keys.map(key => [key, 1]));
const allDown = () => normalizeCampaign({ stars: stars(ZONES.map(zone => `${zone}-6`)) });

test('the harder fights open after every gatekeeper and the last chapter, one after the other', () => {
  assert.deepEqual(CAMPAIGN_TIERS, Object.keys(BOSS_TIERS));
  assert.equal(MAIN_LINE_LAST_REWARD, storyVnRewardKey(MAIN_LINE_CHAPTERS.at(-1).play.vnChapterId));
  const fiveDown = normalizeCampaign({ stars: stars(['1-6', '2-6', '3-6', '4-6', '5-6']) });
  assert.equal(bossTierOpen(fiveDown, 1, 'HARD', true), false, 'one gatekeeper still stands');
  assert.equal(bossTierOpen(allDown(), 1, 'HARD', false), false, 'the story is not over');
  let campaign = allDown();
  assert.equal(bossTierOpen(campaign, 1, 'HARD', true), true);
  assert.equal(bossTierOpen(campaign, 1, 'HELL', true), false);
  campaign = recordBossTier(campaign, 1, 'HELL', { storyDone: true, localDay: DAY }).campaign;
  assert.equal(bossTierBest(campaign, 1), 0, 'a locked tier cannot be recorded');
  campaign = recordBossTier(campaign, 1, 'HARD', { storyDone: true, localDay: DAY }).campaign;
  assert.equal(bossTierOpen(campaign, 1, 'HELL', true), true);
  assert.equal(bossTierOpen(campaign, 2, 'HELL', true), false, 'each gatekeeper has its own ladder');
});

test('each tier pays its prize once; after that a win pays crystals and uses one of the day\'s sweeps', () => {
  let campaign = allDown();
  const first = recordBossTier(campaign, 3, 'HARD', { storyDone: true, localDay: DAY });
  assert.equal(first.first, true);
  assert.deepEqual(first.prize, { crystals: bossTierPrize(3, 'HARD').crystals, tickets: 2, diamonds: 0 });
  assert.equal(first.campaign.sweeps, 0, 'a first win costs no sweep');
  campaign = first.campaign;
  for (let i = 0; i < CAMPAIGN_DAILY_SWEEPS; i += 1) {
    const again = recordBossTier(campaign, 3, 'HARD', { storyDone: true, localDay: DAY });
    assert.equal(again.first, false);
    assert.deepEqual(again.prize, { crystals: bossTierPrize(3, 'HARD').again, tickets: 0, diamonds: 0 });
    campaign = again.campaign;
  }
  assert.equal(recordBossTier(campaign, 3, 'HARD', { storyDone: true, localDay: DAY }).prize, null, 'no endless crystals');
  assert.ok(recordBossTier(campaign, 3, 'HARD', { storyDone: true, localDay: '2026-12-22' }).prize);
  for (const zone of ZONES) {
    const normal = campaignRewards(zone, 6).crystals, [hard, hell, apex] = ['HARD', 'HELL', 'APEX'].map(tier => bossTierPrize(zone, tier).crystals);
    assert.ok(normal < hard && hard < hell && hell < apex);
  }
  assert.equal(bossTierPrize(1, 'HELL').diamonds, 100);
});

test('the record survives a save and a later normal win, and is cleaned', () => {
  let campaign = recordBossTier(allDown(), 2, 'HARD', { storyDone: true, localDay: DAY }).campaign;
  campaign = recordCampaignStage(campaign, 2, 6, 3).campaign;
  assert.equal(bossTierBest(normalizeCampaign(JSON.parse(JSON.stringify(campaign))), 2), 1);
  assert.deepEqual(normalizeCampaign({ stars: { '1-6': 2 }, tiers: { '1-6': 9, '2-6': 2, '1-5': 1, '3-6': -1, x: 1 } }).tiers, { '1-6': 3 });
  assert.ok(!Object.hasOwn(allDown(), 'tiers'), 'an older save keeps its exact shape');
});

test('titles at 困難, frames at 地獄, rings at 巔峰, and one more set for all six', () => {
  assert.deepEqual(bossTierHoldings({ '1-6': 1, '4-6': 2, '6-6': 3 }), { titles: ['boss-1-6', 'boss-4-6', 'boss-6-6'], frames: ['boss-4-6', 'boss-6-6'], glows: ['6-6'] });
  const all = bossTierHoldings(Object.fromEntries(ZONES.map(zone => [`${zone}-6`, 3])));
  assert.deepEqual(all.titles, BOSS_TITLE_KEYS);
  assert.deepEqual(all.frames, BOSS_TITLE_KEYS);
  assert.equal(all.glows.length, 6);
  assert.deepEqual(heldTitles({ badges: [2], tiers: { '1-6': 1 } }), ['boss-1-6', 'match-02']);
  assert.equal(shownTitle({ worn: 'boss-1-6', badges: [], tiers: {} }), null);
  assert.equal(shownTitle({ worn: 'boss-1-6', tiers: { '1-6': 1 } }, 'zh-Hant').name, '撼樹者');
  for (const bad of ['boss-7-6', 'boss-', 'toString', 'boss-1-5']) assert.equal(normalizeWornTitle(bad), null);
});

test('every prize has its picture, its name in every language and its own colour', () => {
  const root = new URL('../', import.meta.url), has = path => existsSync(new URL(path, root));
  for (const key of BOSS_TITLE_KEYS) {
    assert.ok(has(titlePlateSrc(key)), key);
    assert.ok(has(bragFrameThumb(key)), key);
    for (const src of Object.values(BRAG_CARD_FRAMES[key].art)) assert.ok(has(src), src);
  }
  for (const locale of LOCALES) {
    const names = BOSS_TITLE_KEYS.map(key => describeTitle(key, locale).name);
    assert.equal(new Set(names).size, names.length, locale);
    for (const tier of CAMPAIGN_TIERS) assert.ok(!journeyText(`tier.${tier}`, {}, locale).includes('tier.'), `${locale} ${tier}`);
  }
  for (const zone of ZONES) {
    const glow = BOSS_GLOW[`${zone}-6`], look = gradeAuraLook({ grade: null, glow: `${zone}-6` }, 500);
    assert.ok(glow && look.crest.marks === glow.marks && look.kind === 0, 'a plain partner gets the ring and no foil');
  }
  assert.equal(gradeAuraLook({ grade: 'UR', glow: '2-6' }, 0).kind, 2, 'a UR partner keeps its foil');
  assert.equal(gradeAuraLook({ grade: 'C', glow: null }), null);
  assert.equal(gradeAuraLook('S').crest, null);
});

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
async function boot(data = new Map(), edit = null) {
  const key = 'championshipModernSave:v1';
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const make = () => createChampionshipStandaloneApp({ storage, now: () => Date.parse('2026-12-21T04:00:00Z'),
    catalog: json('src/data/championship/catalogs/creature-species.r1.json'),
    cages: json('docs/contracts/championship/raising-home-presentation.v1.json').cages });
  const app = make();
  if (!data.has(key)) { await app.newGame(); app.save(); } else await app.continueGame();
  return { app, data, key, reboot: async () => { const next = make(); await next.continueGame(); return next; } };
}

test('in the game: locked until the story ends, then a title, a frame and a ring that stay after a reload', async () => {
  const { app, reboot } = await boot();
  for (const zone of ZONES) for (let stage = 1; stage <= 6; stage += 1) {
    assert.equal(app.beginCampaignStage(zone, stage).ok, true);
    app.settleCampaignStage({ outcome: 'VICTORY', timeSeconds: 60, fainted: 0 });
  }
  assert.equal(app.beginCampaignStage(1, 6, 'HARD').reason, 'TIER_LOCKED');
  const row = tier => app.getCampaignFrame().zones[0].stages[5].tiers.find(entry => entry.tier === tier);
  assert.equal(row('HARD').waits, 'STORY');
  app.claimGachaReward(MAIN_LINE_LAST_REWARD, 0);
  assert.equal(app.beginCampaignStage(1, 5, 'HARD').reason, 'TIER_LOCKED', 'only the gatekeeper');
  assert.equal(row('HELL').waits, 'HARD');
  const win = tier => { const begun = app.beginCampaignStage(1, 6, tier); assert.equal(begun.ok, true, tier); assert.equal(begun.mechanic.tier, tier);
    return app.settleCampaignStage({ outcome: 'VICTORY', timeSeconds: 100, fainted: 1 }); };
  app.beginCampaignStage(1, 6, 'HARD');
  const lost = app.settleCampaignStage({ outcome: 'DEFEAT', timeSeconds: 50, fainted: 3 });
  assert.equal(lost.won, false);
  assert.deepEqual([lost.crystals, lost.titles.length, app.getTamerTitles().held.length], [0, 0, 0]);
  const hard = win('HARD');
  assert.deepEqual([hard.firstTier, hard.tickets, hard.titles], [true, 2, ['boss-1-6']]);
  assert.equal(hard.best, 3, 'the stars of the normal fight stay');
  assert.equal(app.wearTitle('boss-1-6').ok, true);
  assert.equal(app.wearFrame('boss-1-6').ok, false);
  const hell = win('HELL');
  assert.deepEqual(hell.frames, ['boss-1-6']);
  assert.equal(app.wearFrame('boss-1-6').ok, true);
  assert.equal(app.getBragCardFrame(), 'boss-1-6');
  assert.deepEqual(win('APEX').glows, ['1-6']);
  const again = win('APEX');
  assert.deepEqual([again.firstTier, again.glows.length, again.crystals > 0], [false, 0, true]);
  app.save();
  const next = await reboot();
  assert.equal(next.getTamerTitles().shown.key, 'boss-1-6');
  assert.equal(next.getBragCardFrame(), 'boss-1-6');
  assert.ok(next.getCampaignFrame().zones[0].stages[5].tiers.every(entry => entry.beaten));
  assert.equal(next.getCampaignFrame().zones[1].stages[5].tiers[1].beaten, false);
});

test('an aura is worn only by the partner of that species', () => {
  assert.equal(new Set(ZONES.map(zone => campaignMechanic(zone, 6).speciesId)).size, 6);
});
