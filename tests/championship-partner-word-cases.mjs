// PARTNER_WORD_20261215: the game says 拍檔, not 夥伴. Every authored zh string shown through uiText() resolves to
// 拍檔; the other languages keep their own text, a player's nickname is never rewritten, and the protected
// prologue and letter (Owner: never changed unless named) keep their words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { uiText } from '../src/championship/text/uiText.js';
import { getLocale, setLocale } from '../src/championship/text/locale.js';
import { TEXT_EN } from '../src/championship/text/uiText.en.js';
import { scanLiterals } from '../scripts/check-locale-coverage.mjs';
import { tutorialLine, TUTORIAL_TEXT_IDS } from '../src/championship/text/tutorialMessages.zhHant.js';

const PROTECTED = ['src/championship/text/openingStoryText.js', 'src/championship/app/openingPresentation.js'];
const zh = fn => { const previous = getLocale(); try { setLocale('zh-Hant'); return fn(); } finally { setLocale(previous); } };
const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

test('every authored zh string with 夥伴 is shown as 拍檔', () => {
  const shown = scanLiterals().filter(({ text, file }) => /夥伴/.test(text) && !PROTECTED.some(p => String(file ?? '').replaceAll('\\', '/').endsWith(p)));
  assert.ok(shown.length >= 25, `scan found ${shown.length}`);
  zh(() => { for (const { text, file } of shown) assert.doesNotMatch(uiText(text, { g: 8, n: 2 }), /夥伴/, `${file}: ${text}`); });
});

test('other languages keep their translations and nicknames are not rewritten', () => {
  const previous = getLocale();
  try {
    setLocale('en');
    assert.equal(uiText('點選夥伴查看狀態・左右滑動查看牧場'), TEXT_EN['點選夥伴查看狀態・左右滑動查看牧場']);
    setLocale('zh-Hant');
    assert.equal(uiText('點選夥伴查看狀態・左右滑動查看牧場'), '點選拍檔查看狀態・左右滑動查看牧場');
    assert.equal(uiText('{name}', { name: '我的夥伴' }), '我的夥伴');
    assert.equal(uiText('夥伴'), '夥伴', 'a bare word, e.g. a nickname typed by the player, stays as typed');
  } finally { setLocale(previous); }
});

test('zh-only tables say 拍檔, the protected prologue and letter are unchanged', () => {
  for (const id of TUTORIAL_TEXT_IDS) assert.doesNotMatch(String(tutorialLine(id)), /夥伴/, String(id));
  assert.doesNotMatch(read('src/championship/text/interactiveTutorialPreviewText.js').split('\n').filter(l => l.includes('"zh-Hant":')).join('\n'), /夥伴/);
  assert.match(read('src/championship/text/dataArenaText.js'), /帶著拍檔與潮汐搭檔/);
  assert.match(read('src/championship/text/openingStoryText.js'), /與夥伴一起，朝冠軍賽優勝邁進吧！/);
});
