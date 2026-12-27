// Owner 2026-10-30: UI portraits show the current design (published Dex illustration), not the
// original HUD cell, wherever one exists; the HUD record still gates readiness and sizing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {newArtPortrait, newArtPortraitLike} from '../src/championship/presentation/newArtPortrait.js';
import {databaseHeroPortrait, databaseHeroFace} from '../src/championship/presentation/databaseHeroPortraits.js';
import {RELAY_ROSTER} from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import {dataArenaArtRecord} from '../src/championship/presentation/dataArena/dataArenaRoster.js';
const source = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('a species with a published illustration resolves to it; others keep nothing', () => {
  const hero = databaseHeroPortrait(159);
  assert.deepEqual({...newArtPortrait('species-159')}, {src: hero.src, sha256: hero.sha256, width: hero.width, height: hero.height});
  assert.equal(newArtPortrait('championship:creature:species-159').src, hero.src);
  assert.equal(newArtPortrait('species-999'), null);
  assert.equal(newArtPortrait(null), null);
});

test('in place of a HUD record: same longest side, the illustration aspect, other fields kept', () => {
  const hud = {src: 'assets/production/characters/x/hud-r01/main-cell_000.webp', width: 40, height: 56, nativeScale: 2, cell: 0};
  const p = newArtPortraitLike('species-159', hud), hero = databaseHeroPortrait(159);
  assert.equal(p.src, hero.src); assert.equal(p.art, 'DATABASE_ILLUSTRATION');
  assert.equal(Math.max(p.width, p.height), 56);
  assert.ok(Math.abs(p.width / p.height - hero.width / hero.height) < 1e-9);
  assert.equal(p.nativeScale, 2); assert.equal(p.cell, 0);
  assert.equal(newArtPortraitLike('species-999', hud), hud, 'no illustration: the HUD record unchanged');
  assert.equal(newArtPortraitLike('species-159', null), null, 'no HUD record yet: still not ready');
});

// Owner 2026-11-12 (supersedes 2026-10-30 for every screen outside the Database): 「圖鑑插畫就請讓他出現在圖鑑就好
// ... 其他都可以用成角色的動作動畫」. The Dex keeps the illustration; the HUD art, the Data Arena select and
// every other partner portrait draw the character's own action animation (presentation/juicy/actionPortrait.js).
test('the Dex keeps the illustration; HUD art and the Data Arena select no longer substitute it', () => {
  const hud = source('src/championship/presentation/publicCharacterHudArt.js');
  assert.doesNotMatch(hud, /newArtPortrait/, 'the HUD record never hands out the Database illustration');
  assert.match(hud, /getPortrait:id=>get\(id\)\?\.portrait\?\?null/);
  const dex = source('src/championship/app/vs4Screens.js');
  assert.match(dex, /const hero = databaseHeroPortrait\(speciesIndex\);\s*if \(hero\) \{\s*holder\.dataset\.source = 'illustration';/);
  const art = dataArenaArtRecord('species-159', 'http://127.0.0.1:8768/championship.html');
  assert.notEqual(new URL(art.portraitUrl).pathname, '/' + databaseHeroPortrait(159).src);
  assert.match(art.portraitUrl, /main-cell_000\.webp$/);
  assert.equal(art.speciesId, 'species-159', 'the select card draws the body from the species');
  // Outside the Database, the screens that showed a partner now stand its animated body.
  for (const [file, pattern] of [
    ['src/championship/app/raisingHomeP1RView.js', /actionPortraits\?\.set\?\.\(portraitSlot,resident\?\.speciesId/],
    ['src/championship/app/vs5Screens.js', /speciesBody\(\{species,still:true\}\)/],
    ['src/championship/app/vs5Screens.js', /hudArt\?\.setActionPortrait\?\.\(miniImage,next\.speciesId/],
    ['src/championship/app/partnerListScreen.js', /createActionPortrait\(\{ species: entry\.identity\.recordIndex, still: true \}\)/],
    // Owner 2026-12-01: the 3v3 seat plays its idle loop (still is the default, off for a chosen seat).
    ['src/championship/app/dataArenaScreen.js', /createActionPortrait\(\{ species: art\.speciesId, still,/],
    ['src/championship/app/journeyScreen.js', /createActionPortrait\(\{ species: src\.species, still: true \}\)/],
    ['src/championship/app/ui/syncGainPanel.js', /createActionPortrait\(\{ species: portrait\.species/],
    ['src/championship/presentation/juicy/skillCutIn.js', /sequence: ACTION_PORTRAIT_SEQUENCES\.attack/],
    ['src/championship/presentation/ceremony/ceremonyScenes.js', /sequence: ACTION_PORTRAIT_SEQUENCES\.cheer/]]) assert.match(source(file), pattern, file);
  for (const file of ['src/championship/app/main.js', 'src/championship/app/partnerListScreen.js'])
    assert.doesNotMatch(source(file), /databaseHeroPortrait\(/, `${file} no longer reaches for the Database illustration`);
  // The one exception (Owner 2026-12-01 「選擇出戰拍檔…用每一隻的圖鑑的立繪的頭部」): the 3v3 partner list shows a head
  // close-up of the illustration, framed on the measured head box; the seats keep the animated body.
  const arena = source('src/championship/app/dataArenaScreen.js');
  assert.match(arena, /function headCloseUp\(id\) \{[\s\S]*?databaseHeroFace\(hero\)/);
  assert.match(arena, /createActionPortrait\(\{ species: art\.speciesId, still, snug,/);
  assert.match(arena, /art\.append\(portrait\(id, "da-seat__img", \{ still: false, snug: true, greet: entered \}\)\)/);
  assert.match(source('src/championship/app/styles.css'), /img\[src\*="\/production\/database-"\]\[src\] \{ image-rendering: auto; \}/);
});

test('lazy Relay face crops have dimensions before the image is decoded', () => {
  const arena = source('src/championship/app/dataArenaScreen.js');
  // The size of the picture the tile loads: the small head cut (2026-12-27), else the whole illustration.
  assert.match(arena, /"da-head__img"\), \{[^}]*width: small\?\.size \?\? hero\.width, height: small\?\.size \?\? hero\.height,[^}]*loading: "lazy"/);
  for (const {speciesIndex} of RELAY_ROSTER) {
    const hero = databaseHeroPortrait(speciesIndex);
    if (!hero || !databaseHeroFace(hero)) continue;
    const [cx, cy, size] = databaseHeroFace(hero);
    const k = 0.8 / size;
    const left = 0.5 - cx * k, top = 0.54 - cy * k;
    assert.ok(left < 1 && left + hero.width * k > 0, 'horizontal crop ' + speciesIndex);
    assert.ok(top < 1 && top + hero.height * k > 0, 'vertical crop ' + speciesIndex);
  }
});

test('move previews centre on the visible panel, keeping the canvas in view on short phones', async () => {
  const {centerMovePreview} = await import('../src/championship/app/dataArenaScreen.js');
  for (const [height, preview, art, y] of [[598, 287, 139, 87], [171, 142, 114, 14], [160, 265, 132, 73]]) {
    const body = {clientHeight: height, clientTop: 2, scrollTop: 117, getBoundingClientRect: () => ({top: 135})};
    const box = {offsetHeight: preview, getBoundingClientRect: () => ({top: 805, height: preview}),
      querySelector: () => ({getBoundingClientRect: () => ({top: 805 + y, height: art})})};
    centerMovePreview(body, box);
    const top = 805 - (body.scrollTop - 117) - 137;
    assert.ok(top + y >= 0 && top + y + art <= height);
    if (preview <= height) assert.equal(top, (height - preview) / 2);
  }
});
