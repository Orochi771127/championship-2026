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

// Owner, 12-18: the world map's money did not look like the game's money. It is the same money (a trip pays out
// in Bits), so every place that showed the "◆" mark now shows the game's own coin picture.
test("the world map shows the game's own coin wherever its money is named", async () => {
  const {worldCoinParts, worldCoinMarkup, setCoinText, WORLD_COIN_SRC, WORLD_COIN_SRC_2X} = await import('../src/championship/worldMap/worldCoinMark.js');
  // The picture is the wallet's own, and both sizes are on the public file list.
  const allow = JSON.parse(source('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json')).files.map(file => file.path);
  for (const [src, name] of [[WORLD_COIN_SRC, 'bits-24.png'], [WORLD_COIN_SRC_2X, 'bits-48.png']]) {
    assert.ok(src.endsWith(`/assets/production/public-media-clean-20261017/currency-hud-r1/${name}`), src);
    assert.ok(allow.includes(`assets/production/public-media-clean-20261017/currency-hud-r1/${name}`), name);
  }
  assert.ok(allow.includes('src/championship/worldMap/worldCoinMark.js'));
  assert.match(worldCoinMarkup(), /^<img class="wm-bit" alt="" src="[^"]+bits-24\.png" srcset="[^"]+bits-48\.png 2x">$/);
  // Copy keeps "◆" as the place the coin stands, in any language and anywhere in the line.
  assert.deepEqual(worldCoinParts('◆240'), [null, '240']);
  assert.deepEqual(worldCoinParts('帶在身上 ◆51'), ['帶在身上 ', null, '51']);
  assert.deepEqual(worldCoinParts('Lost ◆51 · banked ◆9'), ['Lost ', null, '51 · banked ', null, '9']);
  assert.deepEqual(worldCoinParts('已售'), ['已售']);
  assert.deepEqual(worldCoinParts(null), []);
  // Drawn: words stay text (never markup), the mark becomes the picture.
  const made = [];
  const doc = { createTextNode: words => ({ words }), createElement: tag => { const node = { tag }; made.push(node); return node; } };
  const node = { ownerDocument: doc, replaceChildren(...kids) { this.kids = kids; } };
  setCoinText(node, '失去 ◆<b>51</b>');
  assert.deepEqual(node.kids.map(kid => kid.words ?? kid.tag), ['失去 ', 'img', '<b>51</b>']);
  assert.equal(made[0].className, 'wm-bit'); assert.equal(made[0].alt, ''); assert.equal(made[0].src, WORLD_COIN_SRC);
  // Every screen of the trip uses it: counter, leave card, extract line, merchant prices, result plate, the field.
  assert.match(session, /<span class="wm-coins">\$\{worldCoinMarkup\(\)\}<span data-coins>/);
  const ask = session.slice(session.indexOf('function askLeave()'), session.indexOf('// ---- Overview map'));
  assert.equal(ask.split('setCoinText(').length - 1, 2);
  assert.doesNotMatch(session.replace(/T\('[^']*'/g, ''), /[>`'"]◆/, 'a bare ◆ is still drawn by the session');
  assert.match(source('src/championship/worldMap/worldEventHud.js'), /setCoinText\(node\.querySelector\('\.wm-ware__price'\)/);
  assert.match(source('src/championship/worldMap/worldGateFx.js'), /gate\.showResult\(\{ \.\.\.worldResultCard\(result, summary\), paint: setCoinText \}\)/);
  assert.match(source('src/championship/app/ui/huntGateCurtain.js'), /showResult\(\{[^)]*paint = null \} = \{\}\)[^]*if \(paint\) paint\(p, text\);/);
  assert.match(session, /coinTexture: await coinArt/);
  assert.match(session, /\(await coinArt\)\?\.destroy\(true\)/);
  assert.match(scene, /createWorldLootFx\(\{[^}]*coinTexture/);
  // A coin on the ground is the lent picture; the zone that borrows it never destroys it.
  const loot = source('src/championship/worldMap/worldLootFx.js');
  assert.match(loot, /const coin = coinTexture \?\? bake\(/);
  assert.match(loot, /list: \[coin, body, lid, gem, star, beam\]\.filter\(texture => texture !== coinTexture\)/);
  const css = source('src/championship/worldMap/worldMap.css');
  assert.match(css, /img\.wm-bit\.wm-bit \{[^}]*width: 1\.2em;[^}]*pointer-events: none/);
  assert.match(css, /\.wm-leave__card:where\(:not\(\[hidden\]\)\) \{ display: grid/);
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

// F01 (keys under 44px). The keys keep their drawn size (eight dock keys cannot be 44px wide on a 375px phone);
// what grows is where a press counts: a key's whole column of the rail, the gaps between the card keys, and the
// battle-select arrows are simply 44px. Official-site test 2026-12-18: the dock's 4px gaps and the card's 6px gaps
// make every column 44px wide on a 375px phone.
test('small keys are pressed over a larger area than they are drawn', () => {
  const arcade = source('src/championship/app/ui/arcade.css');
  const dock = ':root[data-theme="arcade"] body:has(#cm-root[data-active-screen="RAISING_HOME"]:not([hidden])) .cm-toolbar[data-mode="1"] .cm-toolbar__cell';
  const at = arcade.indexOf(`${dock}::after {`);
  assert.ok(at > 0, 'dock key press area');
  const rule = arcade.slice(at, arcade.indexOf('}', at));
  assert.match(rule, /content: "";[^]*display: block;[^]*position: absolute;[^]*inset: -9px -4px;[^]*background: none;/);
  assert.ok(arcade.includes(`${dock}[data-menu-id="MANAGEMENT"]::after { left: -9px; }`));
  const layout = source('src/championship/app/ui/screenLayout.css');
  const keys = ':root[data-theme="arcade"] body .int-rh2-root .int-rh2-companion :is(.int-rh2-companion__nav, .int-rh2-companion__close, .int-rh2-companion__boost)';
  assert.ok(layout.includes(`${keys} { position: relative; }`));
  assert.ok(layout.includes(`${keys}::after { content: ""; position: absolute; inset: -5px; }`));
  assert.ok(layout.includes(':root[data-theme="arcade"] body .int-rh2-root .int-rh2-companion__actions { gap: 7px; }\n  /* Round keys: one size'));
  const vs5 = source('src/championship/app/vs5Styles.css');
  assert.match(vs5, /\.cm-vs5-prism__turn \{[^}]*width: 44px; height: 44px;/);
  assert.match(vs5, /\.cm-vs5-prism__hint \{[^}]*position: relative; \}/);
  assert.ok(vs5.includes('.cm-vs5-prism__hint::after { content: ""; position: absolute; inset: -10px -2px; }'));
  const page = source('championship.html');
  assert.ok(page.includes('vs5Styles.css?v=touch-20261218'), 'vs5Styles.css');
  assert.ok(page.includes('ui/screenLayout.css?v=dex-one-key-20261219'), 'ui/screenLayout.css');
  assert.ok(page.includes('ui/arcade.css?v=ranch-dock-20261218'), 'ui/arcade.css');
});
