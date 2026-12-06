// World map survival, batch 1: the way in from the battle prism (public since 2026-12-06; ?worldMap=0 hides it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { battleFaceLabel, battleFaceTagline } from '../src/championship/text/zhHant.js';
import { setLocale, getLocale } from '../src/championship/text/locale.js';
import { uiText } from '../src/championship/text/uiText.js';
import { WORLD_MAP_FILES } from '../scripts/world-map/pin-world-map-files.mjs';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the world face is its own pillar with one option, labelled in every locale', async () => {
  const prism = source('src/championship/presentation/vs5/createBattleSelectThreePresentation.js');
  assert.match(prism, /export const BATTLE_WORLD_FACE = Object\.freeze\(\{ id: "HUB_WORLD"[^]*options: Object\.freeze\(\["WORLD_MAP"\]\)/);
  const before = getLocale();
  try {
    for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
      setLocale(locale);
      for (const id of ['HUB_WORLD', 'WORLD_MAP']) {
        assert.notEqual(battleFaceLabel(id), id, `${locale} ${id} label`);
        assert.notEqual(battleFaceTagline(id) ?? '', '', `${locale} ${id} tagline`);
      }
      if (locale !== 'zh-Hant') for (const text of ['大地圖', '帶誰出發', '危險 {n}', '馴獸師倒下 · 這一趟的收穫全失']) assert.notEqual(uiText(text, { n: 1 }), text, `${locale} ${text}`);
    }
  } finally { setLocale(before); }
});

test('the face shows unless ?worldMap=0, and the menu routes it to the mode', () => {
  const main = source('src/championship/app/main.js'), menu = source('src/championship/app/vs5Screens.js');
  assert.match(main, /const worldMapEntryEnabled = \(\) => \{ try \{ return new URLSearchParams\(location\.search\)\.get\("worldMap"\) !== "0"; \} catch \{ return true; \} \};/);
  assert.match(main, /worldMapEntryEnabled\(\) \? \[\.\.\.prism\.BATTLE_HUB_FACES, prism\.BATTLE_WORLD_FACE\] : prism\.BATTLE_HUB_FACES/);
  assert.match(main, /onOpenWorldMap: worldMapEntryEnabled\(\) \? \(\) => void enterWorldMap\(\) : null,/);
  assert.match(main, /import\("\.\.\/worldMap\/worldMapSession\.js"\)/);
  assert.match(menu, /if\(id==='WORLD_MAP'\)\{onOpenWorldMap\?\.\(\);return;\}/);
  assert.match(menu, /\.\.\.\(onOpenWorldMap\?\['WORLD_MAP'\]:\[\]\)/);
});

test('every module the game reaches by import() is a module entry in the build lists', () => {
  const web = JSON.parse(source('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json'));
  const allow = JSON.parse(source('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json'));
  for (const { path, entry } of WORLD_MAP_FILES) {
    assert.ok(web.files.includes(path), path);
    assert.equal(web.moduleEntries.includes(path), entry, `${path} entry`);
    assert.ok(web.publicPlaytest.files.some(row => row.path === path), path);
    assert.ok(allow.files.some(row => row.path === path), path);
  }
  // Every world map module in src is in the list, so nothing reaches the live site unlisted.
  const listed = new Set(WORLD_MAP_FILES.map(file => file.path));
  const imports = [...source('src/championship/worldMap/worldMapSession.js').matchAll(/from '\.\/([\w.]+)'/g)].map(match => `src/championship/worldMap/${match[1]}`);
  for (const path of imports) assert.ok(listed.has(path), `${path} is imported by the session but not listed`);
});
