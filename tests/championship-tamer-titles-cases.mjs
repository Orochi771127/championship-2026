// TAMER_TITLES_20261220. Owner 2026-12-20: titles go on the badges and can be worn beside the player's name (card and
// tamer page); the little pictures on the card page are the game's own drawings, not system emoji.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCALES } from '../src/championship/text/locale.js';
import { TITLE_MATCH_COUNT, describeTitle, heldTitles, matchTitleKey, normalizeWornTitle, shownTitle } from '../src/championship/contracts/tamerTitles.js';

const every = Array.from({ length: TITLE_MATCH_COUNT }, (_, id) => id);

test('every title match gives one title, with a name and a plate in every language', () => {
  for (const locale of LOCALES) {
    const names = every.map(id => describeTitle(matchTitleKey(id), locale));
    for (const title of names) {
      assert.ok(title.name && !/[{}|]/.test(title.name), `${locale} ${title.key}`);
      assert.ok(['copper', 'silver', 'gold', 'paleBlueSilver', 'crystal'].includes(title.plate));
    }
    assert.equal(new Set(names.map(title => title.name)).size, TITLE_MATCH_COUNT, `${locale}: two titles read the same`);
  }
});

test('a title is held by winning its match, and only a held title is shown', () => {
  assert.deepEqual(heldTitles({ badges: [13, 2, 13, 61, -1, 'x'] }), ['match-02', 'match-13']);
  assert.equal(shownTitle({ worn: 'match-13', badges: [13] }, 'zh-Hant').name, '龍族領主');
  assert.equal(shownTitle({ worn: 'match-13', badges: [2] }), null);
  assert.equal(shownTitle({ worn: null, badges: [13] }), null);
  for (const bad of ['match-61', 'match-1', 'boss-9', '', 5, {}, null]) assert.equal(normalizeWornTitle(bad), null);
});

test('the founder title is held by the free founder box only, has a name in every language and a plate of its own metal', () => {
  assert.deepEqual(heldTitles({ badges: [2], tiers: { '1-6': 1 }, founder: true }), ['founder', 'boss-1-6', 'match-02']);
  assert.equal(normalizeWornTitle('founder'), 'founder');
  assert.equal(shownTitle({ worn: 'founder' }), null);
  assert.deepEqual(LOCALES.map(locale => shownTitle({ worn: 'founder', founder: true }, locale).name).slice(0, 2), ['創始', '创始']);
  for (const locale of LOCALES) assert.equal(describeTitle('founder', locale).plate, 'gold');
});

test('the card and the tamer page carry no system emoji', () => {
  const emoji = /[\u{1F000}-\u{1FAFF}\u2600-\u26FF\u2702-\u27B0\u231A-\u23FF\u2B50\u2B55\uFE0F]/u;
  const strip = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const file of ['text/socialText.js', 'text/onlineText.js', 'app/bindRewardPopup.js', 'app/socialLinkDock.js', 'app/bragCardPreview.js',
    'config/socialLinksConfig.js', 'presentation/tamerBragCardGenerator.js', 'app/tamerInfoScreen.js', 'app/onlineAccountPanel.js', 'app/friendsDrawer.js']) {
    const line = strip(readFileSync(new URL(`../src/championship/${file}`, import.meta.url), 'utf8')).split('\n').find(text => emoji.test(text));
    assert.equal(line, undefined, `${file}: ${line?.trim().slice(0, 120)}`);
  }
});

import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { deserializeChampionshipModernSave } from '../src/championship/app/championshipStandaloneSave.js';
import { buildCloudSaveEnvelope } from '../src/championship/online/cloudSaveEnvelope.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const key = 'championshipModernSave:v1';

test('local titles survive reload, reject unearned medals and disappear on removal', async () => {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
  const boot = () => createChampionshipStandaloneApp({ storage,
    catalog: json('src/data/championship/catalogs/creature-species.r1.json'),
    cages: json('docs/contracts/championship/raising-home-presentation.v1.json').cages });
  const app = boot();
  await app.newGame();
  app.save();
  assert.ok(!Object.hasOwn(JSON.parse(data.get(key)).progression, 'wornTitle'));
  assert.equal(app.getBragCardFrame(), null);
  assert.equal(app.wearFrame('FOUNDER_GOLD').ok, false);
  app.setBattleBadges([13]);
  assert.equal(app.wearTitle('match-12').ok, false);
  assert.equal(app.wearTitle('match-13').ok, true);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('quota'); };
  assert.equal(app.wearTitle(null).ok, false);
  assert.equal(app.getTamerTitles().worn, 'match-13');
  storage.setItem = write;
  const loaded = boot();
  await loaded.continueGame();
  assert.equal(loaded.getTamerTitles().shown.key, 'match-13');
  assert.equal(loaded.wearTitle(null).ok, true);
  assert.ok(!Object.hasOwn(JSON.parse(data.get(key)).progression, 'wornTitle'));

  const founder = json('qa/championship-full-qa-save.json');
  founder.progression.cyberGacha.claimed.push('founder:v1');
  data.set(key, JSON.stringify(founder));
  const first = boot();
  await first.continueGame();
  assert.equal(first.getBragCardFrame(), 'FOUNDER_GOLD');
  // FOUNDER_TITLE_20261224: the box claimed before 12-24 gives its owner the title too.
  assert.equal(first.getFounderPack().claimed, true);
  assert.equal(first.wearTitle('founder').ok, true);
  assert.equal(first.wearFrame('PLAIN').ok, true);
  const second = boot();
  await second.continueGame();
  assert.equal(second.getBragCardFrame(), null);
  assert.equal(second.getTamerTitles().shown.name, '創始', 'the worn title comes back after a reload');
  second.setBattleBadges([2]);
  assert.equal(second.getTamerTitles().worn, 'founder', 'a new badge does not take it off');
  assert.equal(second.wearFrame('FOUNDER_GOLD').ok, true);
  assert.ok(!Object.hasOwn(JSON.parse(data.get(key)).progression, 'wornFrame'));
});

test('old saves and invalid appearance, and the title goes with the save to every device', async () => {
  const save = json('qa/championship-full-qa-save.json');
  const load = () => deserializeChampionshipModernSave(JSON.stringify(save)).progression;
  assert.equal(load().wornFrame, undefined);
  save.progression.battleBadges = [2];
  for (const bad of ['match-03', 'match-99', ['match-02'], { toString: 0 }]) {
    save.progression.wornTitle = bad;
    assert.equal(load().wornTitle, undefined);
  }
  save.progression.wornTitle = 'founder';
  assert.equal(load().wornTitle, undefined, 'a save without the founder box cannot wear its title');
  save.progression.wornTitle = 'match-02';
  save.progression.wornFrame = 'PLAIN';
  assert.equal(load().wornFrame, 'PLAIN');
  // The cloud copy is the stored text itself: the same save has the same hash on both sides, and the other device shows the title.
  const { payload } = await buildCloudSaveEnvelope(JSON.stringify(save));
  assert.equal(payload, JSON.stringify(save));
  const data = new Map();
  const boot = () => createChampionshipStandaloneApp({ storage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) },
    catalog: json('src/data/championship/catalogs/creature-species.r1.json'), cages: json('docs/contracts/championship/raising-home-presentation.v1.json').cages });
  assert.equal((await boot().adoptExternalSaveAtTitle(payload)).ok, true);
  const other = boot();
  await other.continueGame();
  assert.equal(other.getTamerTitles().worn, 'match-02');
});
