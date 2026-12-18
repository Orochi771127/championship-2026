// World map: the names the trip's other entrants carry (WORLD_SIXTEEN_20261218, worldMap/worldEntrants.js).
//
// A player's name is shown as it was typed, in every language: these are never translated and have
// no row in the uiText tables. They live in the text layer so the translation coverage check reads
// them as a table, not as untranslated display text.
//
// Names as players type them: the game's name box takes 5 Chinese characters, 8 kana or 12 Latin
// letters (nativeOpeningState.js). Originals of this game; every Han and kana character here is in
// the interface font's subset (tests/championship-ui-font-coverage-cases.mjs reads this file too).
export const WORLD_ENTRANT_NAMES = Object.freeze({
  han: Object.freeze(['阿凱', '小澄', '星奈', '阿哲', '小魚', '糖糖', '阿寶', '小黑', '布丁', '阿翔', '雪球', '阿樂', '柚子', '紅茶',
    '小麥', '波波', '豆花', '阿虎', '月見', '夜貓', '老張', '阿峰', '小綠', '餅乾', '鐵男', '珊瑚', '美雪', '卓也', '莉娜', '大白']),
  kana: Object.freeze(['ゆき', 'たくや', 'ハル', 'ミナト', 'そら', 'レン', 'あおい', 'リク', 'まる', 'コタロー']),
  latin: Object.freeze(['Kai', 'Mochi07', 'Luna', 'neko_22', 'Rex', 'Aki', 'ShiroFox', 'Tommy', 'yuzu', 'Momo', 'Jay99', 'Pan', 'Lin_0420',
    'mint', 'Zed', 'Nova', 'Bobo', 'Ken88', 'Aria', 'taro', 'Minh', 'Linh', 'Bao', 'Ploy', 'Nam', 'Ryo', 'xXkumaXx', 'pudding', 'Ace', 'Sora_k'])
});
