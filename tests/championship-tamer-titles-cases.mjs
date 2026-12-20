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

test('the card and the tamer page carry no system emoji', () => {
  const emoji = /[\u{1F000}-\u{1FAFF}\u2600-\u26FF\u2702-\u27B0\u231A-\u23FF\u2B50\u2B55\uFE0F]/u;
  const strip = source => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const file of ['text/socialText.js', 'text/onlineText.js', 'app/bindRewardPopup.js', 'app/socialLinkDock.js', 'app/bragCardPreview.js',
    'config/socialLinksConfig.js', 'presentation/tamerBragCardGenerator.js', 'app/tamerInfoScreen.js', 'app/onlineAccountPanel.js', 'app/friendsDrawer.js']) {
    const line = strip(readFileSync(new URL(`../src/championship/${file}`, import.meta.url), 'utf8')).split('\n').find(text => emoji.test(text));
    assert.equal(line, undefined, `${file}: ${line?.trim().slice(0, 120)}`);
  }
});
