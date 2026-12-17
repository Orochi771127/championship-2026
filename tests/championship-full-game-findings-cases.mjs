// Full-game play test, 2026-12-18 (a second tester walked the whole game on a phone-sized screen). Each case
// below is one thing that tester met, held in place by the source that answers it:
//   - the world map's ✕ ended the trip on one press, and what was carried was gone;
//   - crossing between zones sometimes threw from the minimap;
//   - coming into a zone from the south, the tamer stood behind the card hand;
//   - a result named a burst form nobody had picked as the MVP;
//   - a tower floor's first clear paid more than the result listed;
//   - a settings category opened half-way down;
//   - upright, the card hand's names were below the screen; on its side, the 3v3 result's keys and the ranch
//     hint's first words were out of sight;
//   - in English the System keys' words ran onto the key's frame, and a two-line Thai shop tab's lines touched.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {UI_COPY_EN, TEXT_EN} from '../src/championship/text/uiText.en.js';
import {UI_COPY_JA, TEXT_JA} from '../src/championship/text/uiText.ja.js';
import {UI_COPY_TH, TEXT_TH} from '../src/championship/text/uiText.th.js';
import {UI_COPY_VI, TEXT_VI} from '../src/championship/text/uiText.vi.js';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const session = source('src/championship/worldMap/worldMapSession.js');
const scene = source('src/championship/worldMap/worldZoneScene.js');
const main = source('src/championship/app/main.js');

test('the world map asks before a trip is walked away from, and waits while it asks', () => {
  const click = session.slice(session.indexOf("if (action === 'leave') {"), session.indexOf("else if (action === 'burst')"));
  // ✕ during a running trip opens the question; only its own red key settles the trip as abandoned.
  assert.match(click, /if \(action === 'leave'\) \{\s*if \(battle\?\.state\.status === 'RUNNING' && !busy && !soak\) askLeave\(\);/);
  assert.equal(click.split("settleTrip('ABANDONED')").length - 1, 1);
  assert.match(click, /action === 'leave-now'[^]*settleTrip\('ABANDONED'\); endTrip\('ABANDONED'/);
  assert.match(click, /action === 'stay'\) pick\('\.wm-leave'\)\.hidden = true;/);
  // The card names what is carried and the leaving key names the loss, in words every language already has.
  const ask = session.slice(session.indexOf('function askLeave()'), session.indexOf('// ---- Overview map'));
  assert.match(ask, /T\('帶在身上 ◆\{n\}', \{ n: carried \}\)/);
  assert.match(ask, /carried > 0 \? `\$\{T\('離開'\)\}・\$\{T\('失去 ◆\{n\}', \{ n: carried \}\)\}` : T\('離開'\)/);
  for (const copy of [{...UI_COPY_EN, ...TEXT_EN}, {...UI_COPY_JA, ...TEXT_JA}, {...UI_COPY_TH, ...TEXT_TH}, {...UI_COPY_VI, ...TEXT_VI}])
    for (const key of ['帶在身上 ◆{n}', '失去 ◆{n}', '離開', '取消']) assert.ok(copy[key], key);
  // Markup: one card, a way back first, and the trip's clock stops behind it like behind the overview.
  assert.match(session, /<div class="wm-leave" hidden[^]*data-action="stay"[^]*data-action="leave-now"/);
  assert.match(session, /if \(!pick\('\.wm-overview'\)\.hidden \|\| !pick\('\.wm-leave'\)\.hidden\) return;/);
  assert.match(source('src/championship/worldMap/worldMap.css'), /\.wm-leave:not\(\[hidden\]\) \{[^}]*pointer-events: auto/);
});

test('a zone crossing that starts on a frame ends that frame before the old scene is used again', () => {
  const tick = session.slice(session.indexOf('function tick(ticker)'), session.indexOf('const session = Object.freeze'));
  const cross = tick.indexOf('void crossTo(step)'), minimap = tick.indexOf('scene.drawMinimap(');
  assert.ok(cross > 0 && minimap > cross);
  assert.match(tick.slice(cross, minimap), /console\.error\('WORLD_MAP_CROSS_FAILED', error\); \}\);[^]*?\n\s*return;\n\s*\}/);
  assert.doesNotMatch(session, /__wmQA/);
});

test('upright, the world map camera may run under the card hand at the south edge', () => {
  assert.match(scene, /const SOUTH_EDGE_UNDER_HAND = 0\.1\d;/);
  assert.match(scene, /const under = upright \? spanY \* SOUTH_EDGE_UNDER_HAND : 0;/);
  assert.match(scene, /camera\.cy = clamp\([^;]*WORLD_ZONE_SIZE - spanY \/ 2 \+ under\);/);
  // Sideways and north stay on the map.
  assert.match(scene, /camera\.cx = clamp\([^;]*spanX \/ 2, WORLD_ZONE_SIZE - spanX \/ 2\);/);
});

test('the result names each fighter as the match first showed it, not by a later burst form', () => {
  assert.match(main, /function noteBattleSummaryNames\(attemptId, combatants\) \{[^]*?!tally\.names\.has\(c\.slot\)\) tally\.names\.set\(c\.slot, c\.displayName\);/);
  assert.match(main, /name: tally\.names\.get\(c\.slot\) \?\? c\.displayName \?\? ''/);
  // Names are noted on every observed frame, before the last frame is kept for the table.
  const seen = main.indexOf('noteBattleSummaryNames(attemptId, observed.combatants);');
  assert.ok(seen > 0 && seen < main.indexOf('battleSummaryTally.final = {combatants: observed.combatants.map'));
  assert.match(main, /battleSummaryTally = \{attemptId, damage: new Map\(\), knockouts: new Map\(\), lastHitter: new Map\(\), names: new Map\(\), final: null\};/);
});

test("a tower floor's first-clear reward is listed on the result", () => {
  assert.match(main, /const matchNotes = tower\?\.won && tower\.rewards \? \[`\$\{journeyText\('tower\.rewards'\)\}/);
  for (const key of ['tower.crystals', 'tower.tickets', 'tower.diamonds']) assert.ok(main.includes(`journeyText('${key}'`), key);
  assert.match(main, /\n\s*matchTitle,\r?\n\s*matchNotes,/);
  const view = source('src/championship/app/vs5Screens.js');
  assert.match(view, /matchTitle = null, matchNotes = \[\], /);
  assert.match(view, /for \(const note of matchNotes \?\? \[\]\) frag\.append\(element\("p", "cm-vs5-result__detail cm-vs5-result__note", note, false\)\);/);
});

test('a settings category opens at its first choice', () => {
  const panel = source('src/championship/app/settings/settingsPanel.js');
  const show = panel.slice(panel.indexOf('function showCategory('), panel.indexOf('function showList('));
  assert.match(show, /renderAll\(\);[^]*content\.scrollTop = 0;/);
});

test('phone layouts: card names, the sideways 3v3 result keys and the sideways ranch hint stay in sight', () => {
  const styles = source('src/championship/app/styles.css');
  // 92px card, name at 57px: a peek deeper than about 20px puts the name under the screen's edge.
  const peek = Number(styles.match(/\.cm-skill-card \{[^}]*bottom: calc\((-?\d+)px \+ env\(safe-area-inset-bottom, 0px\)\)/)?.[1]);
  assert.ok(peek <= 0 && peek >= -16, String(peek));
  const arena = source('src/championship/app/dataArena.css');
  assert.match(arena, /@media \(max-height: 520px\) \{\s*\.da-panel--result \.da-actions \{ position: sticky;/);
  const layout = source('src/championship/app/ui/layoutSets.css');
  assert.match(layout, /\.int-rh2-root:has\(\.int-rh2-mail-icon:not\(\[hidden\]\)\) \.int-rh2-hint \{\s*left: calc\(max\(12px, var\(--safe-left\)\) \+ 64px\);/);
});

test('long-word languages: the System keys keep their words inside the frame and two-line shop tabs get air', () => {
  const layout = source('src/championship/app/ui/screenLayout.css');
  const key = String.raw`\.cm-toolbar__group\[data-separate="true"\] \.cm-toolbar__entry\[data-glyph="prefix"\]:is\(:lang\(en\), :lang\(vi\), :lang\(th\)\)`;
  assert.match(layout, new RegExp(`${key} \\{ grid-template-columns: 20px minmax\\(0, 1fr\\); padding-inline: 4px; \\}`));
  assert.match(layout, new RegExp(`${key} \\.cm-toolbar__entry-label \\{ font-size: calc\\(13px \\* var\\(--text-scale, 1\\)\\); overflow-wrap: anywhere; \\}`));
  assert.match(source('src/championship/app/vs2Styles.css'), /\.cm-vs2-shop__tab:is\(:lang\(th\), :lang\(vi\)\) \{ line-height: 1\.25; \}/);
});
