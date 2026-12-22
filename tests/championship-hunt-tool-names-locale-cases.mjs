// Prelaunch batch 2, PL-015 (2026-12-08): every hunt tool name and every world-map zone name
// reaches the player in all five languages; tool names keep their α/β/γ grade mark.
// HUNT_TOOL_ONE_NAME_20261222: a tool has one name, the Shop's, on every screen and in every hint.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setLocale } from '../src/championship/text/locale.js';
import { uiText } from '../src/championship/text/uiText.js';
import { HUNT_CATALOG_ITEMS, HUNT_MEMORY_CARDS } from '../src/championship/hunt/loadout/huntEquipmentCatalog.js';
import { helpText, shopItemName } from '../src/championship/text/zhHant.js';
import { HELP_ZH } from '../src/championship/text/catalogs.zhHant.js';
import { ZONES } from '../src/championship/worldMap/worldLayoutPlanner.js';

const OTHER_LOCALES = ['en', 'ja', 'th', 'vi'];
const HAN = /[㐀-鿿]/;
const KANA_OK = locale => locale === 'ja';

function eachLocale(run) {
  try { for (const locale of OTHER_LOCALES) { setLocale(locale); run(locale); } } finally { setLocale('zh-Hant'); }
}

const TOOLS = [...HUNT_CATALOG_ITEMS, ...HUNT_MEMORY_CARDS];

test('all 79 tools carry the name the Shop sells them under, in the language shown now', () => {
  assert.equal(TOOLS.length, 79);
  const zh = TOOLS.map(item => item.displayName);
  assert.equal(new Set(zh).size, 79, 'no two tools share a name');
  assert.deepEqual([zh[3], zh[12], zh[45]], ['強力繩 α', '手槍 α', '拘束監獄']);
  for (const locale of ['zh-Hant', 'zh-Hans', ...OTHER_LOCALES]) {
    setLocale(locale);
    try {
      for (const item of TOOLS) {
        assert.equal(item.displayName, shopItemName(item.shopRecordIndex), `${locale} ${item.itemId}`);
        // The screens pass a name through uiText once more: it must come out unchanged.
        assert.equal(uiText(item.displayName), item.displayName, `${locale} ${item.itemId}`);
      }
    } finally { setLocale('zh-Hant'); }
  }
  assert.ok(Object.isFrozen(TOOLS[0]));
});

test('every hunt tool name is translated and keeps its grade mark', () => {
  const zh = TOOLS.map(item => item.displayName);
  eachLocale(locale => TOOLS.forEach((item, i) => {
    const shown = item.displayName, name = zh[i];
    assert.notEqual(shown, name, `${locale}: ${name} has no translation`);
    for (const mark of ['α', 'β', 'γ', 'Ω']) if (name.includes(mark)) assert.ok(shown.includes(mark), `${locale}: ${name} → ${shown} lost ${mark}`);
    assert.doesNotMatch(shown, /\|/, `${locale}: ${name} → ${shown}`);
    if (!KANA_OK(locale)) assert.doesNotMatch(shown, HAN, `${locale}: ${name} → ${shown}`);
  }));
});

test('the twelve ropes read as one family in every language', () => {
  const ropes = HUNT_CATALOG_ITEMS.filter(item => item.equipmentClass === 'ROPE');
  assert.equal(ropes.length, 12);
  eachLocale(locale => {
    // Each grade (α, β, γ) of one tier shares the same words before the mark.
    for (let tier = 0; tier < 4; tier += 1) {
      const shown = ropes.slice(tier * 3, tier * 3 + 3).map(item => item.displayName);
      assert.equal(new Set(shown.map(text => text.replace(/\s*[αβγ]$/, ''))).size, 1, `${locale}: ${shown.join(' / ')}`);
    }
  });
});

test('hints name the tool and the key as they read on the screen', () => {
  const name = (subcategory, i) => shopItemName(TOOLS.find(item => item.nativeSubcategory === subcategory && item.nativeItemIndex === i).shopRecordIndex);
  const stem = text => text.replace(/\s*[αβγ]$/, '').toLowerCase();
  const captureBasics = HELP_ZH.findIndex(entry => entry.title === '捕捉基礎');
  assert.ok(captureBasics > 0);
  for (const locale of ['zh-Hant', ...OTHER_LOCALES]) {
    setLocale(locale);
    try {
      const sleepGun = stem(name('SHOT', 4));
      assert.ok(uiText('FIRST_HINT_HUNT_SLEEP_SHOT').toLowerCase().includes(sleepGun), `${locale}: ${sleepGun}`);
      // 捕捉基礎 sent the player to a "hand icon"; the key reads 捕獲移動.
      const grab = uiText('捕獲移動');
      assert.ok(helpText(captureBasics, 'body').includes(grab), `${locale}: ${grab}`);
    } finally { setLocale('zh-Hant'); }
  }
});

test('every world-map zone name is translated where the mode shows it', () => {
  assert.equal(ZONES.length, 16);
  const main = fs.readFileSync('src/championship/app/main.js', 'utf8');
  assert.match(main, /zoneName: \(mapId\) => uiText\(names\.get\(mapId\) \?\? mapId\)/, 'the mode shows zone names through uiText');
  eachLocale(locale => {
    for (const zone of ZONES) {
      const shown = uiText(zone.name);
      if (!KANA_OK(locale)) assert.notEqual(shown, zone.name, `${locale}: ${zone.name}`);
      if (!KANA_OK(locale)) assert.doesNotMatch(shown, HAN, `${locale}: ${zone.name} → ${shown}`);
    }
  });
  // worldBehavior.js shows no text of its own: its only Chinese is in a comment.
  const behavior = fs.readFileSync('src/championship/worldMap/worldBehavior.js', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(behavior, HAN);
});
