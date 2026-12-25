// Dynamic battle presentation (OWNER_APPROVED_ADAPTATION 2026-10-12).
//
// The layer is presentation only. These cases pin what it decides from data
// (tier, form, colour, names), how its tracker reads the published view, how
// the camera frames a fight, and -- most important -- that reading views for
// the presentation never changes a battle's result.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {PUBLIC_PLAYTEST_HTML} from './lib/publicPlaytestUrl.mjs';

import {
  BATTLE_FX_FORMS, BATTLE_FX_PALETTES, battleFxMoveBanks, battleFxMoveTier, describeBattleFxMove
} from '../src/championship/presentation/battleFx/battleFxRecipes.js';
import {BATTLE_FX_DOT_PERCENT, battleFxDotTick, createBattleFxEventTracker} from '../src/championship/presentation/battleFx/battleFxEvents.js';
import {tickNegativeStatus} from '../src/championship/battle/battleStatus.js';
import {battleFxFrameShot, battleFxUnionBox, createBattleFxCamera} from '../src/championship/presentation/battleFx/battleFxCamera.js';
import {
  battleFxHitPoint, battleFxHitTier, battleFxOnBody, battleFxProject, battleFxRandom, createBattleFxLayer, mixColor
} from '../src/championship/presentation/battleFx/battleFxLayer.js';
import {battleFxApprovedMoveName, createBattleFxLookups} from '../src/championship/app/battleFxLookups.js';
import {BATTLE_MOVE_NAMES, battleMoveName} from '../src/championship/text/battleMoveNames.js';
import {SPECIES_NAMES_ZH} from '../src/championship/text/catalogs.zhHant.js';
import {getBattleCatalogRecord, listBattleCatalogRecords, listMoveRecordsForSpecies} from '../src/championship/battle/battleCatalogs.js';
import {listProductOriginalMoveRecords} from '../src/championship/contracts/productOriginalSpecies.js';
import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';

const SCHEDULE = Object.freeze({entryMode: 0, scheduleSlotA: 2, scheduleSlotB: 3, progressCounter: 0});

test('every fighting species has exactly one signature ultimate among its own kind-1 moves', () => {
  const moves = listBattleCatalogRecords('moves').filter(m => m.recordIndex > 30);
  const bySpecies = new Map();
  for (const move of moves) bySpecies.set(move.speciesId, [...(bySpecies.get(move.speciesId) ?? []), move]);
  let fighters = 0;
  for (const [, list] of bySpecies) {
    const skills = list.filter(m => m.kind === 1);
    if (!skills.length) continue;
    fighters++;
    const ultimates = skills.filter(m => battleFxMoveTier(m, list) === 'ultimate');
    assert.equal(ultimates.length, 1, `species ${list[0].speciesId}`);
    const strongest = Math.max(...skills.map(m => m.power));
    assert.equal(ultimates[0].power, strongest, 'the signature move is the strongest skill');
  }
  assert.equal(fighters, 204);
  assert.equal(battleFxMoveTier(getBattleCatalogRecord('moves', 59), listMoveRecordsForSpecies(34)), 'basic');
  assert.equal(battleFxMoveTier(getBattleCatalogRecord('moves', 5)), 'support', 'a special skill is a support look');
});

test('every move resolves to a known form and palette from existing bank names and its element', () => {
  for (const move of listBattleCatalogRecords('moves')) {
    const look = describeBattleFxMove(move, listMoveRecordsForSpecies(move.speciesId));
    assert.ok(Object.hasOwn(BATTLE_FX_PALETTES, look.palette), `${move.recordIndex} palette ${look.palette}`);
    assert.ok(BATTLE_FX_FORMS.includes(look.form) && look.form !== 'common', `${move.recordIndex} form ${look.form}`);
    for (const bank of battleFxMoveBanks(move)) assert.ok(look.bankIds.includes(bank.bankId));
  }
  // 火甲龍 (species 34): basic strike, fire shot, fire beam signature.
  const agumon = listMoveRecordsForSpecies(34);
  assert.deepEqual(agumon.map(m => {const l = describeBattleFxMove(m, agumon); return [m.recordIndex, l.tier, l.form, l.palette];}),
    [[59, 'basic', 'melee', 'neutral'], [60, 'skill', 'projectile', 'fire'], [61, 'ultimate', 'beam', 'fire']]);
});

test('only approved move names are shown; local acceptance shows stable skill IDs (Owner 2026-10-12)', async () => {
  const {setLocale} = await import('../src/championship/text/locale.js');
  setLocale('zh-Hant');
  // The 30 learnable special skills keep their existing approved names.
  assert.equal(battleFxApprovedMoveName(1), '挑釁');
  assert.equal(battleFxApprovedMoveName(5), '全體治癒 α');
  // Species moves use the approved table; records without a name show none.
  assert.equal(battleFxApprovedMoveName(61), '烈鎧焰砲');
  assert.equal(battleFxApprovedMoveName(0), null);
  assert.equal(battleFxApprovedMoveName(9999), null);
  const view = {combatants: [{displayName: '火甲龍'}]};
  const lines = [];
  const player = createBattleFxLookups({getView: () => view, onFeed: line => lines.push(line)});
  assert.equal(player.moveNameOf(61), '烈鎧焰砲');
  player.onEvent({type: 'LAUNCH', slot: 0, moveId: 61});
  player.onEvent({type: 'LAUNCH', slot: 0, moveId: 60});
  player.onEvent({type: 'LAUNCH', slot: 0, moveId: 59});
  assert.deepEqual(lines, ['火甲龍發動絕招「烈鎧焰砲」！', '火甲龍使出「焰鱗彈」！'], 'a basic attack writes no line');
  const review = createBattleFxLookups({getView: () => view, showIds: true});
  assert.equal(review.moveNameOf(61), '烈鎧焰砲 #61');
  assert.equal(review.moveNameOf(5), '全體治癒 α #5');
  setLocale('en');
  const english = battleFxApprovedMoveName(1);
  assert.ok(typeof english === 'string' && english.length > 0 && english !== '挑釁', 'the approved name follows the game language');
  setLocale('zh-Hant');
});

test('every species move has one unique approved name in each shipped language (Owner 2026-10-12)', async () => {
  const {setLocale} = await import('../src/championship/text/locale.js');
  const speciesMoves = listBattleCatalogRecords('moves').filter(move => move.recordIndex > 30);
  assert.equal(speciesMoves.length, 565);
  // The playable original characters' moves (records 596+, Owner 2026-11-03 & 2026-11-20 B215) carry their own five names.
  speciesMoves.push(...listProductOriginalMoveRecords());
  assert.equal(speciesMoves.length, 565 + 24);
  assert.deepEqual(Object.keys(BATTLE_MOVE_NAMES).map(Number).sort((a, b) => a - b), speciesMoves.map(move => move.recordIndex));
  for (const [column, locale] of ['zh-Hant', 'en', 'ja', 'th', 'vi'].entries()) {
    const names = Object.values(BATTLE_MOVE_NAMES).map(entry => entry[column]);
    assert.ok(names.every(name => typeof name === 'string' && name.trim() === name && name.length > 0), locale);
    assert.equal(new Set(names.map(name => name.toLowerCase())).size, names.length, `${locale} names are unique`);
    setLocale(locale);
    assert.equal(battleMoveName(595), BATTLE_MOVE_NAMES[595][column]);
  }
  setLocale('zh-Hant');
  // A name is display text only; English stays short enough for the callout.
  assert.ok(Object.values(BATTLE_MOVE_NAMES).every(entry => entry[1].length <= 18));
});

test('in-game species names are original (Owner 2026-10-12 rename)', () => {
  assert.equal(SPECIES_NAMES_ZH[181], '鑽地龍');
  assert.equal(SPECIES_NAMES_ZH[211], '蹦迪猿');
  assert.equal(SPECIES_NAMES_ZH[222], '天帝龍');
  for (const retired of ['地龍獸', '鋼鐵猿猴獸', '帝皇龍甲獸']) assert.ok(!Object.values(SPECIES_NAMES_ZH).includes(retired), retired);
});

test('every new battle word has a translation in each shipped language', () => {
  const words = ['絕招！', '技能', '對戰開始！', '會心一擊！', '重擊！', '命中！', '回復', '倒下！',
    '{name}發動絕招「{move}」！', '{name}使出「{move}」！', '{name}發動絕招！', '{name}使出技能！', '{name}倒下了！'];
  for (const locale of ['en', 'ja', 'th', 'vi']) {
    const source = fs.readFileSync(new URL(`../src/championship/text/uiText.${locale}.js`, import.meta.url), 'utf8');
    for (const word of words) assert.ok(source.includes(`${JSON.stringify(word)}:`), `${locale} ${word}`);
  }
});

function fakeView({frame, hps, down = [], active = [], history = [], ended = false, flash = false, status = {}, contacts = []}) {
  return {animationFrame: frame, clock: {frames: frame},
    combatants: hps.map((hp, slot) => hp === null ? {slot, present: false} : {slot, team: slot < 3 ? 0 : 1, present: true,
      down: down.includes(slot), hp: {current: hp, maximum: 1000, ratio: hp / 1000}, status: {code: status[slot] ?? 0, remaining: status[slot] ? 300 : 0}}),
    nativeLifecycle: {active, reactions: {history}, flash: {active: flash}, contacts: {confirmed: contacts}},
    outcome: {ended, verdict: ended ? 'TEAM_ZERO_AHEAD' : 'RUNNING', winningTeam: ended ? 0 : null}};
}

test('the tracker turns successive views into launch, hit, status, knockout and end events once each', () => {
  const tracker = createBattleFxEventTracker();
  const types = events => events.map(e => e.type);
  assert.deepEqual(types(tracker.consume(fakeView({frame: 1, hps: [1000, null, null, 1000, null, null]}))), ['START']);
  const launch = {object: 0x11000000, moveId: 61, ownerSlot: 0, phase: 'RUN'};
  let events = tracker.consume(fakeView({frame: 2, hps: [1000, null, null, 1000, null, null], active: [launch]}));
  assert.deepEqual(events.map(e => [e.type, e.slot, e.moveId]), [['LAUNCH', 0, 61]]);
  assert.deepEqual(tracker.consume(fakeView({frame: 3, hps: [1000, null, null, 1000, null, null], active: [launch]})), [], 'a live launch fires once');
  events = tracker.consume(fakeView({frame: 4, hps: [1000, null, null, 760, null, null], active: [launch], flash: true,
    history: [{frame: 4, slot: 3, type: 'STATUS_APPLIED', code: 3}]}));
  assert.deepEqual(types(events), ['STATUS', 'HIT', 'FLASH']);
  const hit = events.find(e => e.type === 'HIT');
  assert.deepEqual([hit.slot, hit.damage, hit.attackerSlot, hit.moveId], [3, 240, null, null]);
  assert.equal(hit.ratio, 0.24);
  // The same history entry is not reported again on the next view.
  assert.deepEqual(types(tracker.consume(fakeView({frame: 5, hps: [1000, null, null, 760, null, null],
    history: [{frame: 4, slot: 3, type: 'STATUS_APPLIED', code: 3}]}))), []);
  events = tracker.consume(fakeView({frame: 6, hps: [1000, null, null, 0, null, null], down: [3], ended: true}));
  assert.deepEqual(types(events), ['HIT', 'KO', 'END']);
  assert.equal(events.find(e => e.type === 'KO').teamDown, true);
});

test('a burn, poison or curse tick drains HP without reading as a hit (Owner 2026-12-12 「只要閃一下」)', () => {
  const tracker = createBattleFxEventTracker();
  const types = events => events.map(e => e.type);
  const hps = hp3 => [1000, null, null, hp3, null, null];
  tracker.consume(fakeView({frame: 1, hps: hps(1000), status: {3: 14}}));
  // Burn: 5 % of max HP per tick, one or two ticks between views.
  let events = tracker.consume(fakeView({frame: 2, hps: hps(950), status: {3: 14}}));
  assert.deepEqual(types(events), ['DOT']);
  assert.deepEqual([events[0].slot, events[0].damage, events[0].code], [3, 50, 14]);
  assert.deepEqual(types(tracker.consume(fakeView({frame: 3, hps: hps(850), status: {3: 14}}))), ['DOT']);
  // A real blow on the burning body still reads as a hit: its contact or its hit state says so.
  events = tracker.consume(fakeView({frame: 4, hps: hps(700), status: {3: 14},
    history: [{frame: 4, slot: 3, type: 'HIT_STATE_WRITTEN', hp: 700, attackerSlot: 0, moveId: 61}]}));
  assert.deepEqual(types(events), ['HIT']);
  assert.equal(events[0].moveId, 61);
  // A drop that is not whole ticks is not a tick.
  assert.deepEqual(types(tracker.consume(fakeView({frame: 5, hps: hps(613), status: {3: 14}}))), ['HIT']);
  // The tick that empties the bar clears the status in the same view: still a tick, then the knockout.
  const last = createBattleFxEventTracker();
  last.consume(fakeView({frame: 1, hps: hps(40), status: {3: 14}}));
  assert.deepEqual(types(last.consume(fakeView({frame: 2, hps: hps(0), down: [3]}))), ['DOT', 'KO']);
  // A drop to 0 bigger than one tick is a blow, even on a burning fighter.
  const finish = createBattleFxEventTracker();
  finish.consume(fakeView({frame: 1, hps: hps(130), status: {3: 14}}));
  assert.deepEqual(types(finish.consume(fakeView({frame: 2, hps: hps(0), down: [3]}))), ['HIT', 'KO']);
  // Poison and curse tick 3 %; a fighter with no damage-over-time status never reads a tick.
  const poisoned = createBattleFxEventTracker();
  poisoned.consume(fakeView({frame: 1, hps: hps(1000), status: {3: 7}}));
  assert.deepEqual(types(poisoned.consume(fakeView({frame: 2, hps: hps(970), status: {3: 7}}))), ['DOT']);
  const asleep = createBattleFxEventTracker();
  asleep.consume(fakeView({frame: 1, hps: hps(1000), status: {3: 9}}));
  assert.deepEqual(types(asleep.consume(fakeView({frame: 2, hps: hps(950), status: {3: 9}}))), ['HIT']);
});

test('the tick table matches the battle runtime (battleStatus.tickNegativeStatus)', () => {
  for (const code of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    const maxHp = 873;
    let remaining = code === 14 ? 900 : 600, hp = maxHp, losses = new Set();
    for (let i = 0; i < 400 && remaining > 0; i++) {
      const next = tickNegativeStatus({runtimeCode: code, remainingDuration: remaining, currentHp: hp, maxHp});
      if (next.currentHp < hp && next.currentHp > 0) losses.add(hp - next.currentHp);
      hp = next.currentHp; remaining = next.remainingDuration;
      if (next.runtimeCode === 0) break;
    }
    const share = BATTLE_FX_DOT_PERCENT[code];
    if (!share) { assert.equal(losses.size, 0, `code ${code} deals no damage over time`); continue; }
    assert.deepEqual([...losses], [Math.trunc(maxHp * share / 100)], `code ${code} ticks ${share} %`);
    assert.equal(battleFxDotTick({code, maxHp, hpBefore: maxHp, hpAfter: maxHp - Math.trunc(maxHp * share / 100)}), true);
  }
});

test('the camera fills the field with the arena and looks past an edge only as far as the fighters need', () => {
  const viewport = {width: 390, height: 360}, art = {x: 0, y: 52, width: 390, height: 255};
  const cover = Math.max(390 / 390, 360 / 255);
  const wide = battleFxFrameShot({viewport, art, box: {left: 100, top: 120, right: 300, bottom: 220}});
  assert.ok(wide.zoom >= cover - 1e-9 && wide.zoom <= wide.maxZoom);
  const half = viewport.width / (2 * wide.zoom);
  assert.ok(wide.cx - half >= art.x - 1e-9 && wide.cx + half <= art.x + art.width + 1e-9, 'no side letterbox');
  // A body past the far edge pulls the view up, but only as far as it needs.
  const tall = battleFxFrameShot({viewport, art, box: {left: 150, top: 20, right: 260, bottom: 160}});
  const halfH = viewport.height / (2 * tall.zoom), viewTop = tall.cy - halfH;
  assert.ok(viewTop < art.y, 'it looks past the edge');
  assert.ok(viewTop >= 20 - (140 * 0.12 + 28) - 1e-6, 'no further than the body and its overhead room');
  assert.ok(tall.over.top > 0 && tall.over.top <= halfH + 1e-9);
  assert.deepEqual([wide.over.left, wide.over.right], [0, 0], "a centred group never looks past the sides");
  assert.equal(battleFxUnionBox([]), null);
});

test('camera punch and shake decay, and reduced motion keeps a steady shot', () => {
  const viewport = {width: 390, height: 360}, art = {x: 0, y: 52, width: 390, height: 255};
  const subjects = [{slot: 0, left: 120, right: 170, top: 120, bottom: 200}, {slot: 3, left: 230, right: 280, top: 130, bottom: 200}];
  const camera = createBattleFxCamera();
  const first = camera.update({dtMs: 0, viewport, art, subjects});
  camera.punch(0.07); camera.shake(0.5);
  const hit = camera.update({dtMs: 16, viewport, art, subjects});
  assert.ok(hit.zoom > first.zoom && hit.trauma > 0);
  let later = hit;
  for (let i = 0; i < 120; i++) later = camera.update({dtMs: 16, viewport, art, subjects});
  assert.ok(later.punch < 0.001 && later.trauma === 0);
  const calm = createBattleFxCamera({reducedMotion: true});
  calm.update({dtMs: 0, viewport, art, subjects});
  calm.punch(0.1); calm.shake(1); calm.focus([0], 1000, 0.3);
  const steady = calm.update({dtMs: 16, viewport, art, subjects});
  assert.equal(steady.punch, 0); assert.equal(steady.trauma, 0); assert.deepEqual(steady.focused, []);
});

test('field marks anchor to the native ground and the real contact point (Owner 2026-10-12)', () => {
  const art = {x: 10, y: 20, width: 416, height: 272};
  // A projectile 12 native px above ground at (100, 150): drawn up, grounded below.
  const p = battleFxProject([100 * 4096, 150 * 4096, 12 * 4096], art, 1);
  assert.deepEqual([p.x, p.y, p.groundY, p.heightNative], [110, 158, 170, 12]);
  const target = {x: 200, groundY: 190, top: 130, height: 60, width: 40, facing: -1};
  // A native impact near the target wins, even with a projectile ending there.
  assert.deepEqual(battleFxHitPoint({target, impacts: [{x: 205, y: 160}, {x: 400, y: 100}], endings: [{x: 198, y: 150}]}),
    {x: 205, y: 160, groundY: 190, source: 'NATIVE_IMPACT'});
  // Without an impact, the projectile's last position is the contact point.
  assert.deepEqual(battleFxHitPoint({target, endings: [{x: 190, y: 150}, {x: 20, y: 150}]}),
    {x: 190, y: 150, groundY: 190, source: 'PROJECTILE_END'});
  // A melee hit with neither lands on the attacker's side of the body; ground is the target's.
  const side = battleFxHitPoint({target, attacker: {x: 120}});
  assert.equal(side.source, 'BODY_SIDE');
  assert.ok(side.x < target.x && side.groundY === 190);
  assert.deepEqual(battleFxOnBody(side, target), side, 'the body-side point is already on the body');
});

test('a hit draws on the struck body, never at its feet or off it (Owner 2026-12-12 「不會有錯位」)', () => {
  const target = {x: 200, groundY: 190, top: 130, height: 60, width: 40, facing: -1};
  // The original's contact point lies on the ground under the target: the flash moves up to the body's middle.
  assert.deepEqual(battleFxOnBody({x: 205, y: 190, groundY: 190, source: 'NATIVE_IMPACT'}, target),
    {x: 205, y: 157, groundY: 190, source: 'NATIVE_IMPACT'});
  // An area move's one point for every target: far below another target's feet, and wide of it.
  assert.deepEqual(battleFxOnBody({x: 260, y: 300, groundY: 300, source: 'NATIVE_IMPACT'}, target),
    {x: 216, y: 157, groundY: 190, source: 'NATIVE_IMPACT'});
  // Over the head comes down too; a point already on the body stays where it struck.
  assert.equal(battleFxOnBody({x: 195, y: 90, groundY: 190, source: 'NATIVE_IMPACT'}, target).y, 157);
  const struck = {x: 190, y: 150, groundY: 190, source: 'PROJECTILE_END'};
  assert.equal(battleFxOnBody(struck, target), struck);
});

test('the camera opens wide, pushes in for a launch, pulls out after, and follows a live shot', () => {
  const viewport = {width: 390, height: 360}, art = {x: 0, y: 52, width: 390, height: 255};
  const subjects = [{slot: 0, left: 150, right: 175, top: 150, bottom: 185}, {slot: 3, left: 230, right: 255, top: 150, bottom: 185}];
  const camera = createBattleFxCamera();
  const opening = camera.update({dtMs: 16, viewport, art, subjects});
  const cover = Math.max(390 / 390, 360 / 255);
  assert.ok(Math.abs(opening.zoom - cover) < 0.05, 'the first frame is the wide shot');
  let shot = opening;
  for (let i = 0; i < 90; i++) shot = camera.update({dtMs: 16, viewport, art, subjects});
  const settled = shot.zoom;
  assert.ok(settled > opening.zoom + 0.2, 'then it pushes in on the fighters');
  camera.sequence([{slots: [0], durationMs: 600, boost: 0.38}, {slots: [0, 3], durationMs: 900, boost: -0.05}]);
  for (let i = 0; i < 30; i++) shot = camera.update({dtMs: 16, viewport, art, subjects});
  const pushed = shot.zoom;
  assert.ok(pushed > settled, 'a signature launch pushes in on the attacker');
  for (let i = 0; i < 50; i++) shot = camera.update({dtMs: 16, viewport, art, subjects});
  assert.ok(shot.zoom < pushed, 'and then pulls out to show the path');
  // A live projectile far to the side widens the frame toward it.
  const calm = createBattleFxCamera();
  let a = null, b = null;
  for (let i = 0; i < 80; i++) a = calm.update({dtMs: 16, viewport, art, subjects});
  for (let i = 0; i < 80; i++) b = calm.update({dtMs: 16, viewport, art, subjects, points: [{x: 40, y: 120}]});
  assert.ok(b.centerX < a.centerX && b.zoom <= a.zoom, 'the shot follows the projectile');
});

test('layer helpers: hit tiers, colour mix, seeded noise, and no layer without a 2D canvas', () => {
  assert.equal(battleFxHitTier({ratio: 0.02}), 'light');
  assert.equal(battleFxHitTier({ratio: 0.08}), 'medium');
  assert.equal(battleFxHitTier({ratio: 0.2}), 'heavy');
  assert.equal(battleFxHitTier({ratio: 0.01, ultimate: true}), 'heavy');
  assert.equal(mixColor(0x000000, 0xffffff, 0.5), 0x808080);
  const a = battleFxRandom(7), b = battleFxRandom(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.equal(createBattleFxLayer({PIXI: {}, worldBack: null, worldFront: null, screen: null}), null,
    'Node has no canvas; the scene then keeps the classic view');
});

test('reading every view for the presentation never changes the battle', () => {
  const run = withFx => {
    const runtime = createBattleRuntime({schedule: SCHEDULE});
    runtime.chooseMatch(runtime.listMatches()[0].recordIndex);
    const source = runtime.startMatch();
    const tracker = createBattleFxEventTracker();
    const lookups = createBattleFxLookups({getView: () => source.getView()});
    const hp = [], events = [];
    for (let i = 0; i < 4000 && !source.getView().outcome.ended; i++) {
      source.tick();
      const view = source.getView();
      if (withFx) for (const event of tracker.consume(view)) {
        events.push(event.type);
        if (event.type === 'LAUNCH') lookups.describeMove(event.slot, event.moveId);
      }
      hp.push(view.combatants.map(c => c.hp?.current ?? null).join(','));
    }
    const outcome = source.getView().outcome;
    runtime.dispose();
    return {hp, outcome: JSON.stringify(outcome), events};
  };
  const plain = run(false), dressed = run(true);
  assert.deepEqual(dressed.hp, plain.hp);
  assert.equal(dressed.outcome, plain.outcome);
  for (const type of ['START', 'LAUNCH', 'HIT', 'KO', 'END']) assert.ok(dressed.events.includes(type), type);
});

test('the approved public playtest URL plays the selected remade shared effects only (Owner 2026-10-12, 292 atlas 2026-11-02)', async () => {
  const {ORIGINAL_SHARED_WEB_ATLAS_RENDER, originalSharedVfxManifestFor, originalSharedVfxPublicSelected, originalSharedVfxReviewRequested} =
    await import('../src/championship/presentation/originalSharedVfxReview.js');
  const ORIGINAL_SHARED_PUBLIC_MANIFEST = ORIGINAL_SHARED_WEB_ATLAS_RENDER.replace('render.v1.json', 'manifest.json');
  const policy = JSON.parse(fs.readFileSync('src/data/championship/public-playtest.r1.json', 'utf8'));
  const selection = policy.acceptedOriginalSharedVfx;
  assert.equal(selection.selectionId, 'ACCEPTED_ORIGINAL_SHARED_VFX_20261102');
  assert.equal(selection.supersedes, 'ACCEPTED_ORIGINAL_SHARED_VFX_20261012');
  assert.equal(selection.manifestPath, ORIGINAL_SHARED_PUBLIC_MANIFEST);
  const inputs = JSON.parse(fs.readFileSync('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json', 'utf8'));
  for (const file of selection.files) {
    if(file.endsWith('.json'))assert.ok(!inputs.files.includes(file),file);else assert.ok(inputs.files.includes(file),file);
    assert.ok(fs.existsSync(file), file);
  }
  const manifest = JSON.parse(fs.readFileSync(ORIGINAL_SHARED_PUBLIC_MANIFEST, 'utf8'));
  assert.ok(!manifest.banks.some(bank => bank.bankId === 110), 'the withdrawn bank 110 stays out');
  assert.deepEqual([manifest.image.src, manifest.webp.src, ...Object.values(manifest.localizedText.sets).map(set => set.image.src)].sort(),
    selection.files.filter(file => !file.endsWith('.json')).sort());
  assert.ok(!inputs.files.includes('assets/production/vfx/original-shared-review-210-seamfix-r1/effects.png'), 'the superseded 210 atlas is no longer published');
  const publicUrl = PUBLIC_PLAYTEST_HTML;
  assert.equal(originalSharedVfxPublicSelected(publicUrl), true);
  assert.equal(originalSharedVfxReviewRequested(publicUrl + '?vfxOriginal=shared-v1'), true);
  assert.equal(originalSharedVfxReviewRequested(publicUrl), false, 'the app opts in; ?vfxOriginal=off stays off');
  // Review revisions are loopback choices; the public URL always plays the selection.
  assert.equal(originalSharedVfxManifestFor(publicUrl + '?vfxOriginal=shared-v1&vfxRevision=157-baseline'), 'assets/production/public-runtime/shared-vfx.render.v1.json');
  for (const url of ['https://orochi771127.github.io/other/?vfxOriginal=shared-v1', 'https://example.org/championship-2026/?vfxOriginal=shared-v1'])
    assert.equal(originalSharedVfxReviewRequested(url), false, url);
});

test('a confirmed older Auto projectile keeps its owner and move after a new launch by the same slot', () => {
  const tracker = createBattleFxEventTracker();
  const launch = moveId => ({ object: moveId, ownerSlot: 0, moveId, phase: 'PRIMARY' });
  const hps = [900, null, null, 800];
  tracker.consume(fakeView({ frame: 10, hps, active: [launch(76)] }));
  tracker.consume(fakeView({ frame: 12, hps, active: [launch(76), launch(143)] }));
  const view = fakeView({ frame: 14, hps: [900, null, null, 731], active: [launch(143)] });
  const contact = { id: 1, actionId: 4, actorId: 18, frame: 13, moveId: 76, slot: 0, targetSlot: 3,
    hpBefore: 800, hpAfter: 731, sourcePoint: [68, 88, 10], targetPoint: [76, 90, 0] };
  view.nativeLifecycle.contacts = { confirmed: [contact] };
  const events = tracker.consume(view);
  assert.deepEqual(events.find(e => e.type === 'MOVE_CONTACT').contact, contact);
  assert.equal(events.find(e => e.type === 'HIT').moveId, 76);
  assert.equal(tracker.consume(view).filter(e => e.type === 'MOVE_CONTACT').length, 0);
});


test('coalesced damage identifies all and only the receipts for that target, once', () => {
  const tracker=createBattleFxEventTracker();
  tracker.consume(fakeView({frame:10,hps:[900,null,null,800]}));
  const view=fakeView({frame:14,hps:[900,null,null,700]});
  const receipt=(id,slot,before,after)=>({id,actionId:8,actorId:40,slot:0,targetSlot:slot,frame:12,
    moveId:76,hpBefore:before,hpAfter:after,sourcePoint:[40,80,0],targetPoint:[50,90,0]});
  view.nativeLifecycle.contacts={confirmed:[receipt(1,3,800,750),receipt(2,4,150,90),receipt(3,3,750,700)]};
  const events=tracker.consume(view);
  assert.deepEqual(events.filter(e=>e.type==='HIT').map(e=>e.contactId),[1,3]);
  assert.equal(events.filter(e=>e.type==='MOVE_CONTACT').length,3);
  assert.equal(tracker.consume(view).filter(e=>e.type==='MOVE_CONTACT').length,0);
});

test('neutral native releases are reported once per confirmed action', () => {
  const tracker=createBattleFxEventTracker(),view=fakeView({frame:10,hps:[900,null,null,800]});
  view.nativeLifecycle.neutralReleases=[{actionId:7,moveId:28,slot:0,frame:8},{actionId:8,moveId:30,slot:0,frame:10}];
  assert.deepEqual(tracker.consume(view).filter(e=>e.type==='NEUTRAL_RELEASE').map(e=>e.moveId),[28,30]);
  assert.equal(tracker.consume(view).filter(e=>e.type==='NEUTRAL_RELEASE').length,0);
});


test('two casters retain independent hit details after a late projectile, with one upstream sound cue', () => {
  const tracker=createBattleFxEventTracker();
  const cast=(slot,moveId,object)=>({object,ownerSlot:slot,moveId,phase:'PRIMARY'});
  const hp=[900,800,850,500],old=cast(1,76,7),newer=cast(2,143,8);
  tracker.consume(fakeView({frame:10,hps:hp,active:[old]}));
  tracker.consume(fakeView({frame:11,hps:hp,active:[newer]}));
  const view=fakeView({frame:12,hps:[900,800,850,455],active:[newer]});
  const first={id:10,frame:12,actionId:7,actorId:21,slot:1,targetSlot:3,moveId:76,critical:true,hpBefore:500,hpAfter:480};
  const second={id:11,frame:12,actionId:8,actorId:22,slot:2,targetSlot:3,moveId:143,critical:false,hpBefore:480,hpAfter:455};
  view.nativeLifecycle.contacts={confirmed:[first,second]};
  const events=tracker.consume(view),hits=events.filter(e=>e.type==='HIT');
  assert.deepEqual(hits.map(e=>[e.attackerSlot,e.moveId,e.actionId,e.actorId,e.slot,e.contactId,e.damage,e.critical]),
    [[1,76,7,21,3,10,20,true],[2,143,8,22,3,11,25,false]]);
  assert.deepEqual(hits.map(e=>e.sound),[false,{ratio:45/hits[0].maxHp,critical:true}]);
  assert.deepEqual(events.filter(e=>e.type==='MOVE_CONTACT').map(e=>e.contact),[first,second]);
  assert.equal(tracker.consume(view).filter(e=>e.type==='HIT'||e.type==='MOVE_CONTACT').length,0);
});

test('getting back up with Revive alpha/beta plays that skill once as a release on the revived body (REVIVE_RELEASE_20261210)', () => {
  const tracker=createBattleFxEventTracker(),view=fakeView({frame:20,hps:[300,null,null,800]});
  view.nativeLifecycle.reactions={...(view.nativeLifecycle.reactions??{}),history:[
    {frame:19,slot:0,type:'NOTIFICATION_CHANGED',from:19,to:20,hp:0},
    {frame:20,slot:0,type:'RECOVERED',moveId:29,hp:300},
    {frame:20,slot:3,type:'RECOVERED',moveId:null,hp:40}]};
  const revives=tracker.consume(view).filter(e=>e.type==='NEUTRAL_RELEASE');
  assert.deepEqual(revives.map(e=>[e.moveId,e.slot,e.recovered]),[[29,0,true]],'a skill-less get-up plays nothing of its own');
  assert.equal(tracker.consume(view).filter(e=>e.type==='NEUTRAL_RELEASE').length,0,'once per get-up');
});

test('a real battle records which revive skill a downed partner spent: beta gets up at 30 %, alpha at 5 % (REVIVE_RELEASE_20261210)', async () => {
  const {createBattleRuntime} = await import('../src/championship/app/battleRuntime.js');
  const {createNativeHuntIndividual} = await import('../src/championship/hunt/capture/nativeHuntIndividual.js');
  const {nativeHuntSpeciesByIndex} = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  const {nativeIndividualProfile} = await import('../src/championship/raising/nativeIndividualProfile.js');
  const individual = (id, species, seed, skill) => {
    const profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(species), rng: {next: () => seed}})));
    profile.fields['054'] = 999; profile.fields['05c'] = 999; profile.fields['12c'] = skill;
    return {instanceId: id, nativeProfile: profile};
  };
  const runtime = createBattleRuntime({mode: 5, battleType: 0, seed: 3, aiPolicy: 'IMPROVED_V1',
    playerIndividuals: [159, 148, 61].map((s, i) => individual('A' + i, s, 3 + i, i === 0 ? 29 : 28)),
    opponentIndividuals: [124, 149, 186].map((s, i) => individual('B' + i, s, 21 + i, 29))});
  runtime.choosePracticeBattle({arenaIndex: 2});
  const source = runtime.startMatch(), found = new Map();
  try {
    for (let t = 0; t < 12000 && !source.getView().outcome.ended; t++) {
      source.tick();
      const view = source.getView();
      for (const e of view.nativeLifecycle?.reactions?.history ?? []) if (e.type === 'RECOVERED') found.set(`${e.frame}:${e.slot}`, {...e, max: view.combatants[e.slot].hp.maximum});
    }
  } finally { runtime.dispose(); }
  const revives = [...found.values()];
  assert.ok(revives.some(e => e.moveId === 29 && Math.abs(e.hp - Math.floor(e.max * 0.3)) <= 1), JSON.stringify(revives));
  assert.ok(revives.some(e => e.moveId === 28 && Math.abs(e.hp - Math.floor(e.max * 0.05)) <= 1), JSON.stringify(revives));
});

test('normal battle only replaces matching, visible fists and rays, with fallbacks for missing parts', async t => {
  const {createAutoMoveAtlas} = await import('../src/championship/presentation/battleFx/autoMoveAtlas.js');
  const {createBattleEffectSprites} = await import('../src/championship/presentation/battleEffectSprites.js');
  const saved = {document:globalThis.document, fetch:globalThis.fetch, createImageBitmap:globalThis.createImageBitmap, Image:globalThis.Image};
  t.after(() => {
    for (const [key,value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  globalThis.document = {baseURI:'https://battle.test/'};
  globalThis.createImageBitmap = async () => ({close(){}});
  globalThis.fetch = async url => {
    const path = new URL(url).pathname.slice(1);
    const json = path.endsWith('.json');
    return {ok:true, headers:{get:()=>json?'application/json':'image/png'}, blob:async()=>null,
      json:async()=>JSON.parse(fs.readFileSync(path,'utf8'))};
  };
  const live = new Set();
  const layer = {addChild:s=>live.add(s), removeChild:s=>live.delete(s)};
  class Texture {
    static from() { return new Texture(); }
    source = {};
    destroy(){}
  }
  class Sprite {
    position = {set:(x,y)=>Object.assign(this,{x,y})};
    pivot = {set(){}};
    anchor = {set(){}};
    scale = {set:(x,y)=>Object.assign(this,{sx:x,sy:y})};
    destroy(){ live.delete(this); }
  }
  const PIXI = {Texture, Rectangle:class {}, ImageSource:Texture, Sprite};
  const atlas = createAutoMoveAtlas({PIXI, front:layer, ground:layer});
  const bodies = new Map([[0,{x:120,top:20,width:60,height:80}], [3,{x:20,top:20,width:60,height:80}]]);
  const point = [20*4096,60*4096,0];
  const actor = (id,moveId,selector,extra={}) => ({id,point,origin:{actionId:7,slot:0,moveId,selector,...extra}});
  const contact = (id,moveId,actorId=null) => ({type:'MOVE_CONTACT',contact:{actionId:7,id,moveId,actorId,slot:0,
    targetSlot:3,casterPoint:[120*4096,60*4096,0],targetPoint:point,sourcePoint:point}});
  const frame = (actors,events=[]) => atlas.update({nativeLifecycle:{effectActors:actors}}, {x:0,y:0}, 1, 50, events, bodies);
  const punches = [actor(1,71,0x5101),actor(2,71,0x5101,{slot:1}),actor(3,71,0x5101,{actionId:8}),actor(4,71,0x5102)];
  const rays = [actor(5,227,0x9602,{contactProbe:true}),actor(6,227,0x9601),actor(7,227,0x9604),actor(8,227,0x9604,{slot:1})];
  frame([...punches,...rays],[contact(1,71),contact(2,227,5)]);
  assert.deepEqual(atlas.diagnostics().flightIds, []);
  assert.deepEqual(atlas.diagnostics().contactIds, []);
  frame([], [71,227,580].map(moveId=>({type:'LAUNCH',moveId,slot:0})));
  await new Promise(resolve=>setImmediate(resolve));
  frame(punches,[contact(3,71)]);
  assert.deepEqual(atlas.diagnostics().flightIds,[1]);
  assert.ok(atlas.ownsContact(3));
  const fist = [...live].find(s=>s.label==='auto-move/71/contact');
  assert.ok(fist.sx<0 && Math.abs(fist.sx)*86 <= 108);
  frame(rays,[contact(4,227,5)]);
  assert.deepEqual(atlas.diagnostics().flightIds,[5,6,7]);
  assert.equal(atlas.impact({moveId:227}, {}, {}),'MOON');
  const finishers = new Map([[94,'WIND'],[167,'WIND'],[274,'FIRE'],[128,'ICE'],[170,'SUN'],
    [176,'FIRE'],[201,'WATER'],[203,'WATER'],[208,'EARTH']]);
  const controls = [61,103,144,148,192,206,229,232,268,295,297];
  for (const [moveId,element] of finishers) {
    assert.equal(atlas.hasBeamFinisher(moveId),true);
    assert.equal(atlas.impact({moveId},{},{}),element,'an unloaded finisher uses a local elemental burst');
  }
  frame([actor(9,580,0x5101)]);
  assert.equal(atlas.ownsActor(9),false);
  frame([actor(9,580,0x5101)],[contact(5,580)]);
  assert.ok(atlas.ownsContact(5));
  assert.equal(atlas.ownsActor(9),false,'the uppercut keeps its independent lead-in');
  atlas.dispose();
  assert.equal(live.size,0);

  const sprites = createBattleEffectSprites({PIXI,parent:layer,art:{getCell:()=>({frame:[0,0,20,20],origin:[0,0],pixelsPerNativePixel:1})}});
  sprites.update(punches,{x:0,y:0},1);
  sprites.retireOwned(id=>id===1);
  assert.deepEqual(sprites.getDiagnostics().sprites.map(s=>s.id),[2,3,4]);
  sprites.dispose();
  assert.equal(live.size,0);

  // Exercise the real packed clip manifests in the decoder-ready path.
  globalThis.Image = class { async decode(){} };
  const moves = [580], ordinary = [171,254,256,324,551,604]; // an ordinary attack shows its one mark (clearHits) instead
  for (const reducedMotion of [false,true]) {
    const player = createAutoMoveAtlas({PIXI,front:layer,ground:layer,reducedMotion});
    const advance = (events=[],held=false) =>
      player.update({nativeLifecycle:{effectActors:[]}}, {x:0,y:0},1,50,events,bodies,held);
    const launch = keys => advance(keys.map(moveId=>({type:'LAUNCH',moveId,slot:0})));
    const beamActors = [actor(81,609,0x0c02,{contactProbe:true}),actor(82,609,0x0c01),
      actor(83,609,0x0c04),actor(84,609,0x0c04,{slot:1}),actor(85,609,0x0c01,{actionId:8}),
      actor(86,609,0x0c03),actor(87,609,0x0c04,{contactProbe:true})];
    const shoot = events => player.update({nativeLifecycle:{effectActors:beamActors}},
      {x:0,y:0},4,50,events,bodies);
    shoot([contact(610,609,81)]);
    assert.deepEqual(player.diagnostics().flightIds,[],'use the native sequence if the sheet is missing');
    assert.equal(player.ownsContact(610),false);
    launch([609]);
    await new Promise(resolve=>setImmediate(resolve));
    shoot([contact(611,609,81)]);
    assert.deepEqual(player.diagnostics().flightIds,[81,87,82,83],'retain both probes and only replace sibling rays from this cast');
    assert.ok(player.ownsContact(611));
    const flare = [...live].find(s=>s.label==='auto-move/609/contact');
    assert.ok(flare.x>20 && flare.x<60 && flare.sx<0,'impact meets the near side, facing left');
    const pose = () => [flare.x,flare.y,flare.sx,flare.alpha,flare.texture];
    const firstPose = pose();
    for(let i=0;i<5;i++) advance([],true);
    assert.deepEqual(pose(),firstPose);
    // BATTLE_PACE_20261216: the impact plays its whole authored clip (it was cut at 440 ms and faded from
    // its first frame); only the last quarter fades. Reduced motion keeps its short still.
    const authored = JSON.parse(fs.readFileSync('assets/production/vfx/auto-moves/609.json','utf8'))
      .phases.find(phase=>phase.key==='contact').frames.reduce((sum,cell)=>sum+cell.durationMs,0);
    assert.ok(authored>440,`the authored impact is longer than the old cap: ${authored}`);
    if (!reducedMotion) {
      for(let i=0;i<5;i++) advance();
      assert.equal(flare.alpha,1,'no fade in the first three quarters');
      for(let i=5;i*50<authored-50;i++) advance();
      assert.ok(live.has(flare),'still on screen just before its authored end');
      assert.ok(flare.alpha<1 && flare.alpha>0,'the tail fades');
    }
    for(let i=0;i<4;i++) advance();
    assert.equal(live.size,0);
    const discActors = [actor(91,159,0x5101),actor(92,159,0x5101,{actionId:9}),
      actor(93,159,0x5101,{slot:1}),actor(94,159,0x5101,{contactProbe:true}),actor(95,159,0x5102)];
    const step = (actors,events=[],held=false) => player.update(
      {animationFrame:42,nativeLifecycle:{effectActors:actors}}, {x:0,y:0},4,50,events,bodies,held);
    step(discActors,[contact(700,159)]);
    assert.deepEqual(player.diagnostics().flightIds,[]);
    assert.equal(player.ownsContact(700),false);
    launch([159,525,143,605,240,183,465,305,535,604,38,408]);
    await new Promise(resolve=>setImmediate(resolve));
    step(discActors);
    assert.deepEqual(player.diagnostics().flightIds,[],'keep the lead-in until the stroke is visible');
    step(discActors,[contact(701,159)]);
    assert.deepEqual(player.diagnostics().flightIds,[91]);
    const stroke = [...live].find(s=>s.label==='auto-move/159/contact');
    assert.ok(stroke.x<120 && stroke.x>20 && stroke.sx<0 && stroke.sy*102<=80*1.71);
    player.impact({moveId:159,slot:3,attackerSlot:0,contactId:701},{x:39,y:60},bodies.get(3));
    const frozen = [stroke.x,stroke.y,stroke.alpha,stroke.texture];
    for(let i=0;i<3;i++) step(discActors,[],true);
    assert.deepEqual([stroke.x,stroke.y,stroke.alpha,stroke.texture],frozen);
    for(let i=0;i<11;i++) step([]);
    const spell = contact(702,525);
    step([],[spell,contact(703,525),contact(704,143),contact(705,605)]);
    assert.ok([702,703,704,705].every(player.ownsContact));
    const effects = id=>[...live].filter(s=>s.label?.startsWith('auto-move/'+id+'/'));
    assert.equal(effects(525).length,1,'multi-hit curse animation has one attached layer');
    const groundX = effects(143)[0].x;
    const hitX = effects(605)[0].x;
    bodies.get(3).x=60;
    step([]);
    assert.equal(effects(525)[0].x,60);
    assert.equal(effects(143)[0].x,groundX);
    assert.equal(effects(605)[0].x,hitX);
    bodies.get(3).x=20;
    for(let i=0;i<21;i++) step([]);
    const fan = [1,2,3].map(id=>({...actor(id,240,0x3502,{contactProbe:true}),sin:0,cos:1}));
    step([...fan,actor(4,183,0x6d01),actor(5,465,0x8b01,{contactProbe:true}),actor(6,183,0x6d03)],[contact(706,240,1)]);
    assert.deepEqual(player.diagnostics().flightIds,[1,2,3,4,5]);
    assert.equal(effects(240).filter(s=>s.label.endsWith('/travel') && s.sx*72<=60).length,3);
    assert.ok(player.ownsContact(706));
    for(let i=0;i<12;i++) step([]);
    assert.ok([...live].every(s=>!s.visible));
    const eye = actor(11,305,0x7f01,{contactProbe:true});
    eye.point = [30*4096,50*4096,0];
    step([eye,actor(12,305,0x7f02,{contactProbe:true}),actor(13,305,0x7f02,{actionId:8})]);
    assert.deepEqual(player.diagnostics().flightIds,[11,12],'do not link beams across actions');
    step([],[contact(710,535)]);
    assert.ok(player.ownsContact(710));
    assert.equal(effects(535).length,0,'water tail uses the PB arc and scale');
    for(let i=0;i<10;i++) step([]);
    step([],[contact(711,604)]);
    assert.ok(player.ownsContact(711));
    assert.equal(effects(604).length,0,'an ordinary attack plays no sheet');
    for(let i=0;i<10;i++) step([]);
    const start = {...actor(17,38,0x5101),alpha:31,scaleX:4096,scaleY:4096};
    step([{...start,scaleX:0}]);
    assert.equal(player.ownsActor(17),false,'the hidden wind-up stays hidden');
    step([start,actor(18,38,0x5101,{slot:1}),actor(19,38,0x5101)]);
    assert.deepEqual(player.diagnostics().flightIds,[17],'use an elemental cue only for the visible wind-up');
    step([actor(19,605,0x5101)],[contact(712,38)]);
    assert.deepEqual(player.diagnostics().flightIds,[17],'retire the frozen lead-in, excluding other slots and recycled IDs');
    step([actor(21,408,0x8101),actor(22,408,0x8102,{contactProbe:true}),actor(23,408,0x8103)]);
    assert.deepEqual(player.diagnostics().flightIds,[21,22]);
    for(let i=0;i<10;i++) step([]);
    launch([...moves,...ordinary]);
    await new Promise(resolve=>setImmediate(resolve));
    const stats = () => player.diagnostics().pb;
    assert.equal(stats().pending,0);
    for (const moveId of ordinary) {
      advance([contact(moveId,moveId)]);
      assert.ok(player.ownsContact(moveId) && player.takesHit(moveId),`${moveId} is a plain hit`);
      assert.equal(stats().strokes,0,'and no big fist besides');
      for(let i=0;i<9;i++) advance();
    }
    for (const moveId of moves) {
      const c = contact(moveId,moveId);
      advance([c]);
      assert.equal(stats().strokes,1);
      assert.ok(player.ownsContact(moveId));
      const sprite = [...live].find(s=>s.visible);
      assert.ok(sprite.sx<0 && sprite.x<120 && sprite.x>20);
      player.impact({moveId,slot:3,attackerSlot:0,contactId:moveId},{x:30,y:60},bodies.get(3));
      for(let i=0;i<8;i++) advance([],true);
      assert.equal(stats().impacts,1);
      for(let i=0;i<9;i++) advance();
      assert.equal(stats().strokes+stats().impacts,0);
      assert.ok([...live].every(s=>!s.visible));
    }
    const target = {...bodies.get(3),groundY:100};
    const hit = {x:34,y:60,groundY:100};
    launch([...finishers.keys()]);
    await new Promise(resolve=>setImmediate(resolve));
    for (let i=0;i<100;i++) {
      const moveId = [...finishers.keys()][i%finishers.size];
      const before = stats().draws;
      const probe = actor(30,moveId,1,{contactProbe:true});
      player.update({nativeLifecycle:{effectActors:[probe]}},{x:0,y:0},1,50,[contact(moveId,moveId,30)],bodies);
      assert.ok(player.ownsActor(30));
      assert.equal(stats().draws,before,'a contact probe alone cannot create a hit');
      assert.equal(player.impact({moveId,slot:3,attackerSlot:0,contactId:moveId},hit,target),undefined);
      assert.ok(stats().draws>before);
      const pose = () => [...live].filter(s=>s.visible).map(s=>[s.x,s.y,s.sx,s.sy,s.alpha]);
      const first = pose();
      for(let j=0;j<3;j++) advance([],true);
      assert.deepEqual(pose(),first,'the finisher holds its contact pose through the same hit-stop');
      for(let j=0;j<3;j++) advance();
      assert.equal(stats().impacts,reducedMotion?0:1);
      for(let j=0;j<10;j++) advance();
      assert.equal(stats().impacts,0);
      assert.equal(pose().length,0);
      assert.ok(live.size<=6,'repeated finishers reuse the same sprite pool');
    }
    assert.deepEqual(stats().misses,[]);
    for (const moveId of [170,176,208]) {
      const pair = [actor(31,moveId,1,{contactProbe:true}),actor(32,moveId,2,{contactProbe:true})];
      const sweep = events=>player.update({nativeLifecycle:{effectActors:pair}},{x:0,y:0},1,50,events,bodies);
      sweep([contact(50,moveId,32)]);
      assert.equal(player.diagnostics().actors.length,2);
      const start = player.diagnostics().actors[1].y;
      pair[1].point = [20*4096,140*4096,0];
      sweep([]);
      assert.notEqual(player.diagnostics().actors[1].y,start,'the second ray can still sweep after its contact');
      advance();
    }
    // BEAM_ONE_RAY_20261217: a straight ray flies from two probes but is one flame on screen. It stops at the body
    // it hits, stays through the blow and goes out once that body is thrown clear (Owner: 「好像兩個區塊」).
    {
      const at = (x,y) => [x*4096,y*4096,0];
      const far = new Map([...bodies,[3,{x:20,top:20,width:30,height:40}]]);
      const ray = (tip,extra=[]) => [{...actor(41,170,0x0c01,{contactProbe:true}),point:at(118,60)},
        {...actor(42,170,0x0c02,{contactProbe:true}),point:tip}, actor(43,170,0x0c04), ...extra];
      const go = (actors,events=[],held=false,who=far) =>
        player.update({nativeLifecycle:{effectActors:actors}},{x:0,y:0},1,50,events,who,held);
      const beams = () => [...live].filter(a=>a.label==='auto-move/170/beam');
      go(ray(at(60,60)));
      assert.equal(beams().length,1,'the mouth probe adds no second flame');
      assert.ok([41,42,43].every(id=>player.ownsActor(id)),'the mouth parts of a drawn ray stay hidden');
      go(ray(at(30,60)),[contact(60,170,42)]);
      const tip = {...beams()[0]};
      go(ray(at(-80,60)));
      assert.deepEqual([beams()[0].x,beams()[0].sx,beams()[0].rotation],[tip.x,tip.sx,tip.rotation],'the ray does not run on past the body it hit');
      const thrown = new Map([...far,[3,{x:20,top:-80,width:30,height:40,down:true}]]);
      for(let i=0;i<3;i++) go(ray(at(-120,60)),[],false,thrown);
      assert.equal(beams().length,1,'the ray stays for the blow');
      for(let i=0;i<20;i++) go(ray(at(-120,60)),[],true,thrown);
      assert.equal(beams().length,1,'hit-stop holds it');
      for(let i=0;i<8;i++) go(ray(at(-140,60)),[],false,thrown);
      assert.equal(beams().length,0,'then it goes out, with no second flame left behind');
      assert.ok([41,42,43].every(id=>player.ownsActor(id)));
      // The mouth probe can be the one that hits. The same ray answers for it, with no loose piece at the target.
      const near = new Map([...bodies,[3,{x:118,top:30,width:40,height:60}]]);
      const close = [{...actor(51,170,0x0c01,{contactProbe:true,actionId:8}),point:at(100,60)},
        {...actor(52,170,0x0c02,{contactProbe:true,actionId:8}),point:at(90,60)}];
      const struck = contact(61,170,51); struck.contact.actionId = 8;
      go(close,[struck],false,near);
      assert.equal(beams().length,1,'a point-blank hit still shows one ray');
      go(close,[],false,near);
      assert.equal(beams().length,1);
      advance();
      // A lone mouth probe is still drawn.
      go([{...actor(44,170,0x0c01,{contactProbe:true,actionId:9}),point:at(60,60)}]);
      assert.equal(beams().length,1);
      advance();
    }
    launch(controls);
    await new Promise(resolve=>setImmediate(resolve));
    const draws = stats().draws;
    for (const moveId of controls) {
      assert.equal(player.hasBeamFinisher(moveId),false);
      advance([contact(moveId,moveId)]);
      assert.equal(stats().draws,draws,'unrelated beams retain their original choreography');
    }
    player.dispose();
    assert.equal(live.size,0);
  }
});
