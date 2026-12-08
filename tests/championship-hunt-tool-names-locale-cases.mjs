// Prelaunch batch 2, PL-015 (2026-12-08): every hunt tool name and every world-map zone name
// reaches the player in all five languages; tool names keep their α/β/γ grade mark; the labels
// are written out (no assembled strings the locale scan cannot see).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setLocale } from '../src/championship/text/locale.js';
import { uiText } from '../src/championship/text/uiText.js';
import { HUNT_CATALOG_ITEMS, HUNT_MEMORY_CARDS } from '../src/championship/hunt/loadout/huntEquipmentCatalog.js';
import { ZONES } from '../src/championship/worldMap/worldLayoutPlanner.js';

const OTHER_LOCALES = ['en', 'ja', 'th', 'vi'];
const HAN = /[㐀-鿿]/;
const KANA_OK = locale => locale === 'ja';

function eachLocale(run) {
  try { for (const locale of OTHER_LOCALES) { setLocale(locale); run(locale); } } finally { setLocale('zh-Hant'); }
}

test('every hunt tool name is translated and keeps its grade mark', () => {
  const names = [...HUNT_CATALOG_ITEMS, ...HUNT_MEMORY_CARDS].map(item => item.displayName);
  assert.equal(names.length, 79);
  eachLocale(locale => {
    for (const name of names) {
      const shown = uiText(name);
      // Japanese may write a name with the same kanji (肉餌); the other three never keep the Chinese.
      if (!KANA_OK(locale)) assert.notEqual(shown, name, `${locale}: ${name} has no translation`);
      for (const mark of ['α', 'β', 'γ']) if (name.includes(mark)) assert.ok(shown.includes(mark), `${locale}: ${name} → ${shown} lost ${mark}`);
      assert.doesNotMatch(shown, /\|/, `${locale}: ${name} → ${shown}`);
      if (!KANA_OK(locale)) assert.doesNotMatch(shown, HAN, `${locale}: ${name} → ${shown}`);
    }
  });
});

test('the twelve ropes read as one family in every language', () => {
  const ropes = HUNT_CATALOG_ITEMS.filter(item => item.equipmentClass === 'ROPE').map(item => item.displayName);
  assert.equal(ropes.length, 12);
  eachLocale(locale => {
    const shown = ropes.map(name => uiText(name));
    // Each grade (α, β, γ) of one tier shares the same words before the mark.
    for (let tier = 0; tier < 4; tier += 1) {
      const stems = new Set(shown.slice(tier * 3, tier * 3 + 3).map(text => text.replace(/\s*[αβγ]$/, '')));
      assert.equal(stems.size, 1, `${locale}: ${shown.slice(tier * 3, tier * 3 + 3).join(' / ')}`);
    }
  });
});

test('the hunt tool labels are written out, so the locale scan sees each one', () => {
  const source = fs.readFileSync('src/championship/hunt/loadout/huntEquipmentCatalog.js', 'utf8');
  const labels = source.slice(source.indexOf('const LABELS'), source.indexOf('};', source.indexOf('const LABELS')));
  assert.doesNotMatch(labels, /`/, 'no template-built label');
  assert.doesNotMatch(labels, /Array\.from/);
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
