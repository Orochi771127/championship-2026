// JOURNEY_GLANCE_20261118 (Owner 2026-11-18: 「這些系統都太多字了太複雜了…直覺的系統不需要這麼多說明」): the Journey's
// purse, patrol pod, star rules and sparring rules read at a glance; the sentences stay as accessible names or
// behind a ? key. No rule changes.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {towerFollowDelta} from '../src/championship/app/journeyScreen.js';
import {journeyText} from '../src/championship/text/journeyText.js';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the purse and the patrol pod are icons, a gauge and a tag; their sentences are accessible names', () => {
  const screen = source('src/championship/app/journeyScreen.js');
  assert.match(screen, /crystals\.replaceChildren\(\.\.\.\[tamerEmblem\("exp-crystal", \{ size: 18 \}\)\]\.filter\(Boolean\), el\("b", "", frame\.crystals\.toLocaleString\(\)\)\);/);
  assert.match(screen, /crystals\.setAttribute\("aria-label", t\("crystals", \{ value: frame\.crystals\.toLocaleString\(\) \}\)\);/);
  assert.match(screen, /pod\.setAttribute\("aria-label", `\$\{t\("patrol\.title"\)\}・\$\{t\("patrol\.rate", \{ rate: patrol\.rate\.toLocaleString\(\) \}\)\}`\);/);
  assert.match(screen, /const icon = talentIcon\("trader\.patrol", \{ size: 40 \}\);/);
  assert.match(screen, /top\.append\(gauge, el\("span", "cm-journey__pod-rate", `\+\$\{patrol\.rate\.toLocaleString\(\)\}\/h`\)\);/);
  assert.doesNotMatch(screen, /el\("strong", "cm-journey__pod-title"/, 'no title sentence on the pod');
});

test('the star rules are three short chips, and the sparring rules sit behind a ? key', () => {
  const screen = source('src/championship/app/journeyScreen.js');
  assert.match(screen, /legend\.setAttribute\("aria-label", t\("zone\.rule"\)\);/);
  assert.doesNotMatch(screen, /el\("p", "cm-journey__hint", t\("zone\.rule"\)\)/);
  assert.match(screen, /const ask = button\("cm-journey__ask cm-arcade-key", "\?", \(\) => \{ practiceRulesOpen = !practiceRulesOpen; paint\(\); \}\);/);
  assert.match(screen, /rules\.hidden = !practiceRulesOpen;/);
  for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
    for (const key of ['zone.star1', 'zone.star2', 'zone.star3']) {
      const word = journeyText(key, {}, locale);
      assert.ok(word.length > 0 && word !== key, `${locale} ${key}`);
      assert.ok([...word].length <= 14, `${locale} ${key}: ${word}`);
    }
  }
  assert.deepEqual(['zone.star1', 'zone.star2', 'zone.star3'].map(key => journeyText(key, {}, 'zh-Hant')), ['通關', '90 秒內', '無人倒下']);
  const css = source('src/championship/app/ui/journey.css');
  for (const rule of ['.cm-journey__gauge-label {', '.cm-journey__star-chip {', '.cm-journey__ask {', ':root[data-motion="reduced"] .cm-journey__gauge[data-full="true"] { animation: none; }'])
    assert.ok(css.includes(rule), rule);
  assert.doesNotMatch(css.slice(css.indexOf('JOURNEY_GLANCE_20261118')), /font-size: \d+px/);
});

// TOWER_KEY_IN_REACH_20261222: at 812x375 the team and 挑戰第 1 層 lay 500px under the floors, so a tapped floor seemed dead.
test('the tower keeps its challenge key at the bottom edge and a tapped floor brings up its team', () => {
  const screen = source('src/championship/app/journeyScreen.js'), css = source('src/championship/app/ui/journey.css');
  // the key is the panel's own last row: inside the card it could not leave the card, which starts below the edge
  assert.match(screen, /keyBar\.append\(go\);\n    panel\.append\(detail, keyBar\);/);
  assert.doesNotMatch(screen, /detail\.append\([^;]*\bgo\);\n    panel\.append\(detail\)/);
  assert.match(css, /\.cm-journey__tower \{ display: flex; flex-direction: column;/);
  assert.match(css, /\.cm-journey__tower-key \{[^}]*position: sticky; bottom: calc\(-1 \* var\(--under\)\);/);
  assert.match(css, /\.cm-journey__body:has\(\.cm-journey__tower\) \{ scroll-padding-bottom: 84px; \}/);

  const box = (top, height) => ({ top, bottom: top + height });
  // a short landscape screen: 211px show above the key, floor 1 is the last row, its card starts under it
  const room = { top: 65, bottom: 276 }, card = box(347, 420);
  const low = { floor: box(280, 48), card, team: box(420, 140) };
  assert.equal(towerFollowDelta('OPEN', room, low), 58, 'floor 1 comes clear of the key');
  assert.equal(towerFollowDelta('PICK', room, low), 276, 'the card comes up, but never past its own top');
  // a tall screen: everything shows, so nothing moves
  assert.equal(Math.abs(towerFollowDelta('OPEN', { top: 230, bottom: 740 }, { floor: box(414, 48), card: box(470, 400), team: box(540, 110) })), 0);
  assert.equal(Math.abs(towerFollowDelta('PICK', { top: 230, bottom: 740 }, { floor: box(414, 48), card: box(470, 400), team: box(540, 110) })), 0);
  // a chosen floor above the top edge comes back down into view
  assert.equal(towerFollowDelta('OPEN', room, { floor: box(20, 48), card: box(90, 420), team: box(160, 60) }), -51);
});
