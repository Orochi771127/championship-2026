// METALS_EVOLUTION_ONLY_20261213 (Owner 2026-12-13): three families of items raised the same four stats. A metal
// now pushes an evolution or an awakening and never a stat; growth chips are the one item that raises a stat for good.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {GACHA_METALS, GACHA_CHIPS, METAL_SHARD_GAP_EXP, METAL_WHOLE_EVERY_EXP, metalUseEffect, gachaMetalEffectLines, applyGachaBoost,
  normalizeCyberGacha, GACHA_COUNTER_FIELDS} from '../src/championship/gacha/cyberGacha.js';
import {resolveGachaEffect} from '../src/championship/gacha/gachaItemExecutor.js';
import {PRODUCT_GROWTH_RULES} from '../src/championship/raising/productGrowthPolicy.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {gachaMetalNote} from '../src/championship/app/cyberGachaView.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const caught = index => structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(index), rng: {next: () => 11}})));
const STAT_WORDS = ['050', '054', '058', '05c', '060', '064', '068', '06c'];

test('every metal carries evolution points and no stat: a shard 25 to one counter, a whole metal 30 to all eleven', () => {
  assert.equal(GACHA_METALS.length, 12);
  assert.deepEqual([METAL_SHARD_GAP_EXP, METAL_WHOLE_EVERY_EXP], [25, 30]);
  for (const metal of GACHA_METALS) {
    const shard = metal.id.endsWith('-shard');
    assert.equal('boost' in metal, false, `${metal.id}: the stat boost is gone`);
    assert.deepEqual([metal.gapExp ?? 0, metal.everyExp ?? 0], shard ? [25, 0] : [0, 30], metal.id);
    assert.equal(Boolean(metal.bond), !shard, `${metal.id}: only a whole metal raises the bond`);
    const effect = metalUseEffect(metal);
    for (const key of ['all', 'hp', 'attack', 'defense', 'wisdom', 'speed', 'statPercent']) assert.equal(key in effect, false, `${metal.id}: no ${key}`);
    const lines = gachaMetalEffectLines(metal).map(line => line.text);
    assert.ok(!lines.some(text => /攻擊|防禦|最大 HP/.test(text)), `${metal.id}: no stat line`);
    assert.ok(lines.includes(shard ? '下一次進化最缺的種族或陣營經驗 +{n}' : '八種族與三陣營的進化經驗各 +{n}'), metal.id);
  }
  assert.deepEqual(Object.fromEntries(GACHA_METALS.filter(metal => metal.bond).map(metal => [metal.id, metal.bond])),
    {'metal:emma': 9, 'metal:beta': 9, 'metal:chrono-ore': 15, 'metal:chrono-metal': 15, 'metal:chrono-alloy': 15, 'metal:supernova': 20},
    'the bond points each whole metal always gave');
  assert.ok(GACHA_CHIPS.some(chip => chip.effect?.attack) && GACHA_CHIPS.some(chip => chip.effect?.all), 'growth chips still raise stats');
});

test('used on a partner a metal moves counters (and a whole metal the bond), never a stat word', () => {
  const profile = caught(34);
  for (const metal of GACHA_METALS) {
    const effect = resolveGachaEffect(metalUseEffect(metal), profile, {table: PRODUCT_GROWTH_RULES, gapExp: metal.gapExp ?? 0});
    const after = applyGachaBoost(profile, effect);
    for (const word of STAT_WORDS) assert.equal(after.fields[word], profile.fields[word], `${metal.id}: ${word}`);
    const gained = GACHA_COUNTER_FIELDS.map(field => (after.fields[field] | 0) - (profile.fields[field] | 0)).filter(Boolean);
    assert.deepEqual(gained, metal.everyExp ? Array(11).fill(30) : [25], metal.id);
    assert.equal(after.fields['020'], Math.min(100, (profile.fields['020'] | 0) + (metal.bond ?? 0)), `${metal.id}: bond`);
  }
});

async function appWith(metals) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-12-08T03:00:00.000Z'});
  const first = make(); await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.cyberGacha = {...normalizeCyberGacha(save.progression.cyberGacha ?? null), welcome: true, metals};
  // The second partner becomes a 成長期 with an evolution still ahead of it; the first stays a 成熟期.
  const young = save.raising.collection[1];
  young.nativeProfile = caught(34); young.speciesId = 'species-034';
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make(); await app.continueGame();
  return {app, mature: save.raising.collection[0].instanceId, young: young.instanceId, owned: id => app.getCyberGachaFrame().metals.find(metal => metal.id === id).owned};
}

test('app: a shard feeds the evolution of a young partner and is kept where no evolution is left', async () => {
  const {app, mature, young, owned} = await appWith({'metal:emma-shard': 2, 'metal:chrono-ore-shard': 1});
  try {
    assert.ok(app.getCyberGachaFrame().partners.find(partner => partner.instanceId === young).routes.length > 0, 'the 成長期 has a route');
    const used = app.gachaUseItem('metal:emma-shard', young, {mode: 'ENHANCE'});
    assert.equal(used.ok, true, used.reason);
    assert.deepEqual(used.after, used.before, 'no stat moved');
    assert.deepEqual(Object.values(used.counters), [25]);
    assert.equal(owned('metal:emma-shard'), 1);
    for (const id of ['metal:emma-shard', 'metal:chrono-ore-shard']) {
      assert.equal(app.gachaUseItem(id, mature, {mode: 'ENHANCE'}).reason, 'METAL_NO_USE', `${id} on a 成熟期`);
      assert.equal(owned(id), 1, `${id} is kept`);
    }
  } finally { await app.dispose(); }
});

test('app: a whole metal on a 成熟期 still gives its bond and its bloodline, and no stat', async () => {
  const {app, mature, owned} = await appWith({'metal:emma': 1});
  try {
    const used = app.gachaUseItem('metal:emma', mature, {mode: 'ENHANCE'});
    assert.equal(used.ok, true, used.reason);
    assert.deepEqual(used.after, used.before, 'no stat moved');
    assert.equal(used.bloodline, 'emma');
    assert.equal(app.getPartnerBloodline(mature).family, 'emma');
    assert.equal(owned('metal:emma'), 0);
  } finally { await app.dispose(); }
});

test('the bag words a metal by what it does now, in five languages, under the key 進化銘刻', () => {
  const awaken = {fill: false, tier1: 10, tier2: 5, cap: 60};
  const shard = gachaMetalNote({id: 'metal:emma-shard', family: 'emma', rarity: 'R', gapExp: 25, awaken});
  const sr = gachaMetalNote({id: 'metal:supernova-shard', family: 'supernova', rarity: 'SSR', gapExp: 25, awaken});
  const whole = gachaMetalNote({id: 'metal:emma', family: 'emma', rarity: 'SSR', everyExp: 30, bond: 9, awaken});
  assert.match(shard, /^注入：下一次進化最缺的經驗 \+25。/);
  assert.match(sr, /^注入：下一次進化最缺的經驗 \+25，並銘刻金屬血統/);
  assert.match(whole, /^注入：十一項進化經驗各 \+30，並銘刻金屬血統/);
  for (const note of [shard, sr, whole]) assert.ok(!note.includes('全能力'), 'no stat promise');
  for (const file of ['src/championship/app/cyberGachaView.js', 'src/championship/app/ranchBackpack.js']) {
    assert.ok(source(file).includes('進化銘刻'), file);
    assert.ok(!source(file).includes('強化銘刻'), `${file}: the old key name is gone`);
  }
  const keys = ['注入：下一次進化最缺的經驗 +{n}。', '注入：下一次進化最缺的經驗 +{n}，並銘刻金屬血統「{perk}」與腳底流光。',
    '注入：十一項進化經驗各 +{n}，並銘刻金屬血統「{perk}」與腳底流光。', '進化銘刻', '進化經驗各 +{n}', '這隻拍檔沒有進化路線，用不到這塊金屬。'];
  for (const language of ['en', 'ja', 'th', 'vi']) {
    const text = source(`src/championship/text/uiText.${language}.js`);
    for (const key of keys) assert.ok(text.includes(`  "${key}": "`), `${language}: ${key}`);
    assert.ok(!text.includes('"強化：全能力 +{n}。"'), `${language}: the stat wording is gone`);
  }
  assert.match(source('docs/coordination/OWNER_DIRECTION.md'), /METALS_EVOLUTION_ONLY_20261213/);
});
