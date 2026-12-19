// Simplified Chinese (zh-Hans) is derived from the Traditional source (text/zhHans.js). These
// checks read every Chinese line the game can show, so a new line with a character or a word
// the tables do not know fails here instead of on a player's screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {LOCALES, formatList, getLocale, isChinese, setLocale} from '../src/championship/text/locale.js';
import {HANS_CHAR_PAIRS, HANS_PHRASES} from '../src/championship/text/zhHans.terms.js';
import {canvasFonts, keepAsTyped, localeEntry, showHant, toHans, toHansDeep, withHans} from '../src/championship/text/zhHans.js';
import {TAMER_FIELD_LABELS, UI_COPY, uiText} from '../src/championship/text/uiText.js';
import {TEXT_EN} from '../src/championship/text/uiText.en.js';
import {HELP_ZH, SHOP_DESCRIPTIONS_ZH, SHOP_NAMES_ZH, SPECIES_NAMES_ZH, TITLE_EVENTS_ZH} from '../src/championship/text/catalogs.zhHant.js';
import {raisingDisplayName, shopItemName, speciesName, starterName} from '../src/championship/text/zhHant.js';
import {APPROVED_GAME_TITLES, getActiveGameTitle, getOpeningBrandTerms, getTitleHeadingHtml} from '../src/championship/text/brandTerms.js';
import {raisingMessageText} from '../src/championship/text/raisingMessages.zhHant.js';
import {TUTORIAL_TEXT_IDS, tutorialLine} from '../src/championship/text/tutorialMessages.zhHant.js';
import {battleMoveName} from '../src/championship/text/battleMoveNames.js';
import {DATA_ARENA_TEXT, arenaText} from '../src/championship/text/dataArenaText.js';
import {STORY_STAGE_COPY} from '../src/championship/text/storyStageText.js';
import {STORY_VN_COPY} from '../src/championship/text/storyVnText.js';
import {STORY_RIFT_COPY} from '../src/championship/data/storyRiftChapters.js';
import {aiChanStoryText} from '../src/championship/text/aiChanStoryText.js';
import {onboardingText} from '../src/championship/text/onboardingText.js';
import {SOCIAL_COPY} from '../src/championship/text/socialText.js';
import {ONLINE_COPY} from '../src/championship/text/onlineText.js';
import {TAXONOMY_COPY} from '../src/championship/text/taxonomyText.js';
import {MEDAL_PRESENTATION_COPY} from '../src/championship/presentation/medals/medalPresentationText.js';
import {DATABASE_STORY_COPY, databaseStory} from '../src/championship/database/databaseStories.js';
import {musicTrackTitle, SCENE_MUSIC_TRACKS} from '../src/championship/presentation/sceneMusicCatalog.js';
import {ORIGINAL_SHARED_TEXT_HANS_IMAGE, originalTextSetFor} from '../src/championship/presentation/originalSharedVfxReview.js';
import {normalizePreferences, parsePreferences, serializePreferences} from '../src/championship/app/settings/preferenceSchema.js';

const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
const inHans = run => { const before = getLocale(); try { assert.equal(setLocale('zh-Hans'), true); return run(); } finally { setLocale(before); } };
const strings = value => typeof value === 'string' ? [value]
  : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
// Characters that exist only as Traditional forms: the left side of the character table,
// minus those that are also ordinary Simplified characters in their own right.
const simplified = new Set();
for (let at = 1; at < HANS_CHAR_PAIRS.length; at += 2) simplified.add(HANS_CHAR_PAIRS[at]);
for (const row of HANS_PHRASES) for (const entry of row.split(' ')) for (const char of entry.split('>')[1]) simplified.add(char);
const traditional = new Set();
for (let at = 0; at < HANS_CHAR_PAIRS.length; at += 2) if (!simplified.has(HANS_CHAR_PAIRS[at])) traditional.add(HANS_CHAR_PAIRS[at]);
// 囉 and 瘮 have Simplified forms GB2312 (1980) does not list; every current phone font has them.
const BEYOND_GB2312 = new Set(['啰', '瘆']);
const gb2312 = (() => {
  const decoder = new TextDecoder('gb2312'), known = new Set();
  for (let high = 0xb0; high <= 0xf7; high += 1) for (let low = 0xa1; low <= 0xfe; low += 1) known.add(decoder.decode(new Uint8Array([high, low])));
  return known;
})();

const authored = [...new Set([
  // TEXT_EN is keyed by the Chinese each screen writes; its coverage check finds a missing key.
  ...Object.values(UI_COPY), ...Object.keys(TEXT_EN),
  ...strings(SPECIES_NAMES_ZH), ...strings(SHOP_NAMES_ZH), ...strings(SHOP_DESCRIPTIONS_ZH), ...strings(HELP_ZH), ...strings(TITLE_EVENTS_ZH),
  ...TUTORIAL_TEXT_IDS.map(id => tutorialLine(id)), ...Array.from({length: 220}, (_, id) => raisingMessageText(id, '拍檔')),
  ...[DATA_ARENA_TEXT, STORY_VN_COPY, STORY_STAGE_COPY, STORY_RIFT_COPY, SOCIAL_COPY, ONLINE_COPY, TAXONOMY_COPY, MEDAL_PRESENTATION_COPY, DATABASE_STORY_COPY].flatMap(table => strings(table['zh-Hant'])),
  ...strings(aiChanStoryText('zh-Hant')), ...strings(onboardingText('zh-Hant'))
].filter(text => typeof text === 'string' && HAN.test(text) && !/[\u3040-\u30ff]/.test(text)))];

test('every Chinese line converts to Simplified characters, once and for all', () => {
  assert.ok(authored.length > 4000, `${authored.length} lines`);
  const left = [], beyond = new Map();
  for (const text of authored) {
    if (text === '繁體中文') continue;
    const out = toHans(text);
    assert.equal(toHans(out), out, `converting twice changes: ${text}`);
    for (const char of out) {
      if (traditional.has(char)) left.push(`${char} in ${out}`);
      if (HAN.test(char) && !gb2312.has(char) && !BEYOND_GB2312.has(char)) beyond.set(char, out);
    }
  }
  assert.deepEqual(left, []);
  assert.deepEqual([...beyond], [], 'characters no Simplified reader uses: add them to zhHans.terms.js');
});

test('the tables are well formed: no duplicate, no row that says nothing', () => {
  const seen = new Map();
  assert.equal(HANS_CHAR_PAIRS.length % 2, 0);
  for (let at = 0; at < HANS_CHAR_PAIRS.length; at += 2) {
    const [from, to] = [HANS_CHAR_PAIRS[at], HANS_CHAR_PAIRS[at + 1]];
    assert.ok(!seen.has(from), `${from} twice`); assert.notEqual(from, to); seen.set(from, to);
  }
  const phrases = new Set();
  for (const row of HANS_PHRASES) for (const entry of row.split(' ')) {
    const parts = entry.split('>');
    assert.equal(parts.length, 2, entry); assert.ok(parts[0] && parts[1], entry);
    assert.ok(!phrases.has(parts[0]), `${parts[0]} twice`); phrases.add(parts[0]);
  }
});

test('Mainland words replace the Taiwanese ones, and look-alikes stay apart', () => {
  for (const [from, to] of [
    ['儲存遊戲資料', '保存游戏数据'], ['網路連線中斷', '网络连接中断'], ['訊號不穩', '信号不稳'], ['拖曳旋轉', '拖动旋转'], ['加入主畫面', '加入主屏幕'],
    ['輕觸地點選擇', '轻触地点选择'], ['紀錄已更新，打破紀錄', '记录已更新，打破纪录'], ['頭髮發光', '头发发光'], ['乾淨的乾坤', '干净的乾坤'],
    ['1,250 位元幣', '1,250 位元币'], ['拍檔', '拍档'], ['「杂讯」與雜訊', '「杂讯」与杂讯']
  ]) assert.equal(toHans(from), to);
});

test('what a player typed is shown exactly as typed', () => inHans(() => {
  const typed = '龍寶貝與貓';
  assert.equal(uiText('{name}　{n} 星', {name: typed, n: 3}), `${typed}　3 星`);
  assert.equal(uiText(`Release ${typed}?`), `要放生「${typed}」吗？`);
  assert.equal(uiText(typed), typed, 'a nickname handed straight to the text layer');
  assert.equal(starterName(typed), typed);
  assert.ok(raisingMessageText(196, typed).includes(typed));
  assert.equal(toHans(`${keepAsTyped(typed)}與我`), `${typed}与我`);
}));

test('zh-Hans reads as Chinese everywhere and leaves the other languages alone', () => {
  assert.equal(LOCALES[1], 'zh-Hans');
  assert.equal(isChinese('zh-Hans'), true); assert.equal(isChinese('ja'), false);
  const table = withHans({'zh-Hant': {a: '儲存', f: n => `還有 ${n} 個`, list: ['龍']}, en: {a: 'Save'}});
  assert.deepEqual(Object.keys(table), ['zh-Hant', 'zh-Hans', 'en']);
  assert.equal(table['zh-Hant'].a, '儲存'); assert.equal(table['zh-Hans'].a, '保存'); assert.equal(table['zh-Hans'].f(2), '还有 2 个');
  assert.equal(table['zh-Hans'], table['zh-Hans'], 'made once'); assert.ok(Object.isFrozen(table['zh-Hans'].list));
  assert.equal(localeEntry({'zh-Hant': '龍', en: 'Dragon'}, 'zh-Hans'), '龙'); assert.equal(localeEntry({en: 'Dragon'}, 'zh-Hans'), undefined);
  assert.equal(showHant('龍', 'zh-Hant'), '龍'); assert.equal(showHant('龍', 'en'), '龍'); assert.equal(showHant('龍', 'zh-Hans'), '龙');
  assert.deepEqual(toHansDeep(null), null);
  for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
    setLocale(locale);
    assert.notEqual(uiText('SAVE'), '保存', locale); assert.equal(speciesName(30) === SPECIES_NAMES_ZH[30], locale === 'zh-Hant', locale);
  }
  setLocale('zh-Hant');
  inHans(() => {
    assert.equal(formatList(['甲', '乙']), '甲、乙');
    assert.equal(uiText('SAVE'), '保存');
    for (const [id, name] of Object.entries(SPECIES_NAMES_ZH)) assert.equal(speciesName(Number(id)), toHans(name));
    assert.equal(shopItemName(0), toHans(shopItemName(0)));
    assert.equal(battleMoveName(51), toHans(battleMoveName(51)));
    assert.equal(arenaText('touch.surge'), toHans(DATA_ARENA_TEXT['zh-Hant']['touch.surge']));
    assert.equal(databaseStory(30), toHans(databaseStory(30, 'zh-Hant')));
    for (const track of SCENE_MUSIC_TRACKS) assert.equal(musicTrackTitle(track.id, 'zh-Hans'), toHans(track.titles.zh));
  });
});

test('the title, the setting and the boot screen offer Simplified Chinese', () => {
  assert.equal(APPROVED_GAME_TITLES['zh-Hans'], '网线拍档：锦标赛');
  assert.equal(getActiveGameTitle('zh-Hans'), '网线拍档：锦标赛');
  assert.equal(getTitleHeadingHtml('zh-Hans'), '网线拍档<br><span>锦标赛</span>');
  assert.equal(getOpeningBrandTerms('zh-Hans').tournament, '拍档锦标赛');
  assert.equal(parsePreferences(serializePreferences(normalizePreferences({locale: 'zh-Hans'}))).preferences.locale, 'zh-Hans');
  const html = readFileSync(new URL('../championship.html', import.meta.url), 'utf8');
  assert.match(html, /pick\(p\.locale, \["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"\], "zh-Hant"\)/);
  const boot = html.match(/"zh-Hant": (\["進入遊戲".*?\]),\s*"zh-Hans": (\[.*?\]),/s);
  assert.deepEqual(JSON.parse(boot[2]), JSON.parse(boot[1]).map(text => toHans(text)), 'the boot copy is the zh-Hant copy in Simplified');
  const tokens = readFileSync(new URL('../src/championship/app/ui/tokens.css', import.meta.url), 'utf8');
  const labels = rule => Object.fromEntries([...tokens.match(rule)[1].matchAll(/(--label-[a-z-]+): "(.*?)"/g)].map(m => [m[1], m[2]]));
  assert.deepEqual(labels(/:root:lang\(zh-Hans\) \{\s*(--label[\s\S]*?)\}/), toHansDeep(labels(/:root \{\s*(--label-not-open[\s\S]*?)\}/)));
});

test('a partner that carries a species name follows the language, a name the player typed does not', () => {
  const [, name] = Object.entries(SPECIES_NAMES_ZH).find(([, zh]) => toHans(zh) !== zh);
  const shown = displayName => raisingDisplayName({displayName, speciesId: 'species-030', source: {kind: 'HUNT'}});
  inHans(() => { assert.equal(shown(name), toHans(name)); assert.equal(shown('龍寶貝'), '龍寶貝'); });
  assert.equal(shown(name), name);
});

test('the battle pop-up labels have a Simplified picture in the Traditional layout', () => {
  assert.deepEqual(['zh-Hant', 'zh-Hans', 'ja', 'vi'].map(originalTextSetFor), ['zh-Hant', 'zh-Hans', 'ja', 'en']);
  const root = new URL('../', import.meta.url), bytes = readFileSync(new URL(ORIGINAL_SHARED_TEXT_HANS_IMAGE.src, root));
  const traditional = JSON.parse(readFileSync(new URL('assets/production/public-runtime/shared-vfx.render.v1.json', root), 'utf8')).localizedText.sets['zh-Hant'].image;
  assert.equal(createHash('sha256').update(bytes).digest('hex'), ORIGINAL_SHARED_TEXT_HANS_IMAGE.sha256);
  assert.notEqual(ORIGINAL_SHARED_TEXT_HANS_IMAGE.sha256, traditional.sha256);
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [traditional.width, traditional.height]);
});

test('the tamer page labels answer in every language (a frozen proxy target threw in all but zh-Hant)', () => {
  const shown = new Set();
  try { for (const locale of LOCALES) { setLocale(locale); shown.add(TAMER_FIELD_LABELS.title); assert.equal(TAMER_FIELD_LABELS.nothing, undefined); } }
  finally { setLocale('zh-Hant'); }
  assert.equal(shown.size, LOCALES.length);
});

test('only a Simplified reader gets, and downloads, the Simplified rounded font', () => {
  const css = readFileSync(new URL('../src/championship/app/ui/tokens.css', import.meta.url), 'utf8');
  const lists = [...css.matchAll(/([^{}]+)\{[^{}]*--font-ui:([^;]+);/g)].map(([, selector, fonts]) => [selector.split('*/').at(-1).trim(), fonts]);
  assert.ok(lists.length > 4);
  for (const [selector, fonts] of lists) assert.equal(fonts.includes('Rounded SC'), selector === ':root:lang(zh-Hans)', selector);
  const battle = '"Cyber Partner Rounded",sans-serif';
  assert.equal(canvasFonts(battle, 'zh-Hant'), battle);
  assert.ok(canvasFonts(battle, 'zh-Hans').startsWith('"Cyber Partner Rounded SC",'));
  assert.ok(!canvasFonts('"Noto Sans TC",sans-serif', 'zh-Hans').includes('Rounded'));
});
