import { AWAKENED_FORM_NAMES, AWAKENED_SECOND_TIER_NAMES } from "./growthStageTerms.js";
// Japanese for the tables in zhHant.js. PRODUCT_AUTHORED, 2026-10-09.

export const GENERATIONS_JA = Object.freeze(["タマゴ", "幼年期Ⅰ", "幼年期Ⅱ", "成長期", "成熟期", AWAKENED_FORM_NAMES.ja, AWAKENED_SECOND_TIER_NAMES.ja]);
export const PERSONALITIES_JA = Object.freeze(["すなお", "わがまま", "せっかち", "のんき", "ねっけつ", "れいせい", "たいだん", "おくびょう", "？？？"]);
export const ROSTER_FAMILIES_JA = Object.freeze(["なし", "獣族", "機巧族", "森羅族", "羽翼族", "竜族", "海淵族", "星霊族", "幽冥族"]);
export const TAMER_RANK_NAMES_JA = Object.freeze(["グリーン", "ブルー", "レッド", "ホワイト", "ブロンズ", "シルバー", "ゴールド", "プラチナ", "チャンピオン", "マスター"]);
export const SPECIAL_SKILLS_JA = Object.freeze(["なし", "挑発", "ヒール α", "ヒール β", "ヒール γ", "全体ヒール α", "全体ヒール β", "全体ヒール γ",
  "クレンズ", "全体クレンズ", "パワーアップ", "全体パワーアップ", "ガード", "全体ガード", "スピードアップ", "全体スピードアップ", "センス", "全体センス",
  "耐火", "全体耐火", "耐水", "全体耐水", "耐雷", "全体耐雷", "耐光", "全体耐光", "耐暗", "全体耐暗", "リバイブ α", "リバイブ β", "勇気"]);

export const MODE_LABELS_JA = Object.freeze({ RAISING: "育成", BATTLE: "バトル", HUNT: "ハント", SHOP: "ショップ" });
export const STAT_LABELS_JA = Object.freeze({ HP: "HP", TP: "TP", ATTACK: "こうげき", DEFENSE: "ぼうぎょ", WISDOM: "かしこさ", SPEED: "すばやさ" });
export const RESIST_LABELS_JA = Object.freeze({ ねつ: "耐熱", さむさ: "耐寒", かみなり: "耐雷", ひかり: "耐光", やみ: "耐暗" });
export const FAMILY_LABELS_JA = Object.freeze({
  ワクチン: "心輝", データ: "黒鉄", リュウ: "竜族", ケモノ: "獣族", ミズ: "海淵族", トリ: "羽翼族",
  キカイ: "機巧族", セイ: "星霊族", ムシクサ: "森羅族", アンコク: "幽冥族", ウイルス: "裂隙"
});

export const CAGE_NAMES_JA = Object.freeze({
  0: "空き地", 1: "運動場", 2: "競技場", 3: "道場",
  4: "ジム", 5: "研究所", 6: "火山", 7: "草原",
  8: "ビーチ", 9: "高山", 10: "森林", 11: "ジャングル",
  12: "神殿", 13: "墓地", 14: "工場", 15: "ミニ保健室",
  16: "病院", 17: "花園", 18: "温泉", 19: "砂漠",
  20: "氷原", 21: "発電所", 22: "毒ガス室", 23: "寺院",
  24: "動物園", 25: "牧場", 26: "リング", 27: "ミニ運動場",
  28: "保健室", 29: "ミニ花園", 30: "ミニジム", 31: "ミニ火山",
  32: "ミニ高山", 33: "ミニビーチ", 34: "洞窟", 35: "待機室",
  36: "全自動ロイヤル牧場", 37: "全自動スター動物園"
});

export const CAGE_EFFECT_LABELS_JA = Object.freeze({
  "STAT_UP:HP": "HP上昇",
  "STAT_UP:TP": "TP上昇",
  "STAT_UP:ATTACK": "こうげき上昇",
  "STAT_UP:DEFENSE": "ぼうぎょ上昇",
  "STAT_UP:SPEED": "すばやさ上昇",
  "STAT_UP:WISDOM": "かしこさ上昇",
  "STAT_UP:BATTLE_COUNT": "バトル回数上昇",
  "RECOVER:HP_AND_STRESS": "HPとストレス回復",
  "AUTO_CARE:FOOD_AND_DROPPINGS": "自動給餌・清掃"
});

export const GATE_NAMES_JA = Object.freeze({
  0: "ダイナ草原", 1: "ドライブサバンナ", 2: "モジュールフォレスト", 3: "ブートジャングル",
  4: "スラッジスワンプ", 5: "ウェイブコースト", 6: "サウスブリッジバレー", 7: "クローンマイン",
  8: "ドルビープラント", 9: "シーウェイズ", 10: "スノーランド", 11: "クラックロックス",
  12: "マグママウンテン", 13: "バーニングデザート", 14: "クリアオアシス", 15: "クリティカルルインズ",
  16: "チュートリアル"
});

export const BATTLE_FACE_LABELS_JA = Object.freeze({
  HUB_JOURNEY: "征途",
  HUB_TOURNAMENT: "トーナメント",
  HUB_LINK: "通信",
  HUB_WORLD: "大地図",
  WORLD_MAP: "大地図",
  JOURNEY: "征途",
  CHAMPIONSHIP: "チャンピオンシップ",
  TITLE_MATCH: "タイトルマッチ",
  FREE_BATTLE: "フリーバトル",
  LINK_BATTLE: "つうしんバトル",
  PASSWORD_BATTLE: "パスワードバトル",
  PRACTICE_BATTLE: "れんしゅうバトル"
});

export const BATTLE_MENU_LABELS_JA = Object.freeze({
  menu: "バトルメニュー", kicker: "バトル", chooseMatch: "対戦を選択",
  faceNotice: "左右にスワイプしてプリズムを回し、面をタップするとモードが並びます。",
  availableMatches: "参加可能な対戦", noMatch: "現在開催中の対戦はありません。",
  match: "対戦", noPayout: "賞金なし", returnHome: "牧場に戻る", conference: "トーナメント大会"
});

export const BATTLE_FACE_TAGLINES_JA = Object.freeze({
  HUB_JOURNEY: "ストーリー・チャレンジ・塔",
  HUB_TOURNAMENT: "称号戦・大会",
  HUB_LINK: "ルーム同期・防衛隊チャレンジ",
  HUB_WORLD: "野外サバイバル・撤退",
  WORLD_MAP: "野外サバイバル・撤退",
  JOURNEY: "ストーリー・チャレンジ・塔・巡航",
  CHAMPIONSHIP: "連戦カップでメダル獲得",
  TITLE_MATCH: "日程の大会で称号を獲得",
  FREE_BATTLE: "好きな相手と自由に対戦",
  LINK_BATTLE: "2人ルーム同期オートバトル",
  PASSWORD_BATTLE: "非同期AI防衛隊への挑戦",
  PRACTICE_BATTLE: "自分のパートナー同士で練習"
});

export const BATTLE_PRISM_LABELS_JA = Object.freeze({
  canvas: "バトルモードのプリズム：スワイプで回転、面をタップでモードに入ります",
  enter: "タップで入る",
  current: "選択中",
  previous: "前のモード",
  next: "次のモード"
});

export const UNKNOWN_DIGIMON_JA = "未知の個体";
export const DIGI_EGG_JA = "タマゴ";
