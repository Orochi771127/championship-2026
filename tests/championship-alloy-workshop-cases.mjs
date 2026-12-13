// ALLOY_WORKSHOP_20261213 (Owner 2026-12-13): the 超新星合金 gets its one source, the 結晶工坊: 60,000 crystals, one a week.
// It could be used (one whole star for one partner) and was listed in the backpack, but nothing granted it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {WORKSHOP_OFFERS, getWorkshopOffer, workshopRefusal, buyWorkshopOffer, workshopFrame} from '../src/championship/contracts/productCrystalWorkshop.js';
import {journeyText} from '../src/championship/text/journeyText.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

async function endgameApp(crystals) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-12-08T03:00:00.000Z'});
  const first = make(); await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.tamerTalents = {version: 1, level: 50, exp: 0, nodes: {}, keystones: {}, respecs: 0};
  save.progression.syncLevels = {version: 1, partners: {}, crystals};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make(); await app.continueGame();
  return {app, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

test('the alloy is the dearest offer, one a week, and only the alloy', () => {
  const alloy = getWorkshopOffer('alloy');
  assert.deepEqual([alloy.crystals, alloy.weekly, [...alloy.choices]], [60000, 1, ['alloy:supernova']]);
  assert.equal(Math.max(...WORKSHOP_OFFERS.map(offer => offer.crystals)), 60000);
  assert.equal(alloy.crystals, 3 * getWorkshopOffer('scroll').crystals, 'three times the 拓印卷');
  const context = {level: 50, crystals: 60000, workshop: null, day: '2026-12-08'};
  assert.equal(workshopRefusal({...context, crystals: 59999}, 'alloy', 'alloy:supernova'), 'CRYSTALS_SHORT');
  assert.equal(workshopRefusal({...context, level: 49}, 'alloy', 'alloy:supernova'), 'WORKSHOP_LOCKED');
  assert.equal(workshopRefusal(context, 'alloy', 'ticket:gacha'), 'WORKSHOP_UNKNOWN');
  const bought = buyWorkshopOffer(context, 'alloy', 'alloy:supernova');
  assert.deepEqual([bought.ok, bought.spent, bought.grant], [true, 60000, {id: 'alloy:supernova', quantity: 1}]);
  assert.equal(workshopRefusal({...context, workshop: bought.workshop}, 'alloy', 'alloy:supernova'), 'WORKSHOP_SOLD_OUT');
  assert.equal(workshopRefusal({...context, workshop: bought.workshop, day: '2026-12-14'}, 'alloy', 'alloy:supernova'), null, 'back on Monday');
  assert.equal(workshopFrame({...context, workshop: bought.workshop}).offers.find(offer => offer.id === 'alloy').left, 0);
});

test('app: the workshop gives the alloy in one save, the backpack spends it on a star', async () => {
  const {app, saved} = await endgameApp(100000);
  try {
    assert.equal(saved().progression.cyberGacha.supernovaAlloys ?? 0, 0, 'no alloy before the workshop');
    assert.deepEqual(app.buyWorkshopOffer('alloy', 'alloy:supernova'), {ok: true, offerId: 'alloy', choice: 'alloy:supernova', spent: 60000, crystals: 40000});
    assert.equal(saved().progression.cyberGacha.supernovaAlloys, 1);
    assert.equal(saved().progression.syncLevels.crystals, 40000);
    assert.equal(saved().progression.tamerTalents.workshop.bought.alloy, 1);
    assert.equal(app.buyWorkshopOffer('alloy', 'alloy:supernova').reason, 'WORKSHOP_SOLD_OUT', 'one a week');
    assert.equal(app.getCyberGachaFrame().supernovaAlloys, 1, 'the backpack reads it');
    const partner = app.getCyberGachaFrame().partners.find(entry => entry.star < 5);
    const used = app.useSupernovaAlloy(partner.instanceId, partner.star);
    assert.deepEqual(used, {ok: true, star: partner.star + 1});
    assert.equal(saved().progression.cyberGacha.supernovaAlloys ?? 0, 0);
    assert.equal(app.getCyberGachaFrame().partners.find(entry => entry.instanceId === partner.instanceId).star, partner.star + 1);
  } finally { await app.dispose(); }
});

test('app: too few crystals buys nothing', async () => {
  const {app, saved} = await endgameApp(59999);
  try {
    assert.equal(app.buyWorkshopOffer('alloy', 'alloy:supernova').reason, 'CRYSTALS_SHORT');
    assert.equal(saved().progression.cyberGacha.supernovaAlloys ?? 0, 0);
    assert.equal(saved().progression.syncLevels.crystals, 59999);
  } finally { await app.dispose(); }
});

test('the Journey card shows the alloy with its own art and a short note, in five languages', () => {
  const screen = source('src/championship/app/journeyScreen.js');
  assert.match(screen, /"alloy:supernova": "assets\/production\/items\/star-alloy\/supernova-alloy\.png"/);
  assert.match(screen, /WORKSHOP_NOTE\[choice\]\) left\.append\(el\("b", "cm-journey__offer-note"/);
  assert.match(source('src/championship/app/ui/journey.css'), /\.cm-journey__offer-note \{/);
  const expected = {'zh-Hant': ['超新星合金', '拍檔 +1 星'], en: ['Supernova Alloy', 'Partner +1 star'], ja: ['超新星合金', 'パートナー 星+1'],
    th: ['โลหะผสมซูเปอร์โนวา', 'คู่หู +1 ดาว'], vi: ['Hợp kim siêu tân tinh', 'Bạn đồng hành +1 sao']};
  for (const [language, [name, note]] of Object.entries(expected)) {
    assert.equal(journeyText('workshop.item.alloy:supernova', {}, language), name, language);
    assert.equal(journeyText('workshop.note.alloy:supernova', {}, language), note, language);
  }
  for (const file of ['docs/contracts/championship/WEB_BUILD_INPUTS.v1.json', 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json'])
    assert.ok(source(file).includes('assets/production/items/star-alloy/supernova-alloy.png'), `${file} publishes the art`);
  assert.match(source('docs/coordination/OWNER_DIRECTION.md'), /ALLOY_WORKSHOP_20261213/);
});
