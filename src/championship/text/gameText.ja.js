import { AWAKENED_FORM_NAMES, AWAKENED_SECOND_TIER_NAMES } from "./growthStageTerms.js";
// Japanese for the tables in zhHant.js. PRODUCT_AUTHORED, 2026-10-09.

export const GENERATIONS_JA = Object.freeze(["タマゴ", "初生体", "幼生体", "成長体", "成熟体", AWAKENED_FORM_NAMES.ja, AWAKENED_SECOND_TIER_NAMES.ja]);
export const PERSONALITIES_JA = Object.freeze(["素直", "わがまま", "せっかち", "のんき", "熱血", "冷静", "大胆", "臆病", "？？？"]);
export const ROSTER_FAMILIES_JA = Object.freeze(["なし", "獣族", "機巧族", "森羅族", "羽翼族", "竜族", "海淵族", "星霊族", "幽冥族"]);
export const TAMER_RANK_NAMES_JA = Object.freeze(["グリーン", "ブルー", "レッド", "ホワイト", "ブロンズ", "シルバー", "ゴールド", "プラチナ", "チャンピオン", "マスター"]);
export const SPECIAL_SKILLS_JA = Object.freeze(["なし", "挑発", "ヒール α", "ヒール β", "ヒール γ", "全体ヒール α", "全体ヒール β", "全体ヒール γ",
  "クレンズ", "全体クレンズ", "パワーアップ", "全体パワーアップ", "ガード", "全体ガード", "スピードアップ", "全体スピードアップ", "感知アップ", "全体感知アップ",
  "炎耐性", "全体炎耐性", "水耐性", "全体水耐性", "雷耐性", "全体雷耐性", "光耐性", "全体光耐性", "闇耐性", "全体闇耐性", "リバイブ α", "リバイブ β", "勇気"]);

export const MODE_LABELS_JA = Object.freeze({ RAISING: "育成", BATTLE: "バトル", HUNT: "ハント", SHOP: "ショップ" });
export const STAT_LABELS_JA = Object.freeze({ HP: "HP", TP: "TP", ATTACK: "攻撃", DEFENSE: "防御", WISDOM: "賢さ", SPEED: "素早さ" });
export const RESIST_LABELS_JA = Object.freeze({ ねつ: "耐熱", さむさ: "耐寒", かみなり: "耐雷", ひかり: "耐光", やみ: "耐闇" });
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
  20: "氷原", 21: "発電所", 22: "ポイズンルーム", 23: "寺院",
  24: "動物園", 25: "牧場", 26: "リング", 27: "ミニ運動場",
  28: "保健室", 29: "ミニ花園", 30: "ミニジム", 31: "ミニ火山",
  32: "ミニ高山", 33: "ミニビーチ", 34: "洞窟", 35: "待機室",
  36: "全自動ロイヤル牧場", 37: "全自動スター動物園"
});

export const CAGE_EFFECT_LABELS_JA = Object.freeze({
  "STAT_UP:HP": "HP上昇",
  "STAT_UP:TP": "TP上昇",
  "STAT_UP:ATTACK": "攻撃上昇",
  "STAT_UP:DEFENSE": "防御上昇",
  "STAT_UP:SPEED": "素早さ上昇",
  "STAT_UP:WISDOM": "賢さ上昇",
  "STAT_UP:BATTLE_COUNT": "バトル回数増加",
  "RECOVER:HP_AND_STRESS": "HP回復・ストレス解消",
  "AUTO_CARE:FOOD_AND_DROPPINGS": "自動給餌・清掃"
});

export const GATE_NAMES_JA = Object.freeze({
  0: "ダイナ大草原", 1: "ドライブ大平原", 2: "モジュールの森", 3: "ブートの密林",
  4: "ぬめりの沼", 5: "ウェーブ海岸", 6: "南橋渓谷", 7: "クローン鉱山",
  8: "ドルビ工場", 9: "下水道通り", 10: "雪の国", 11: "ひび割れ岩地",
  12: "マグマ山脈", 13: "灼熱の砂漠", 14: "清らかなオアシス", 15: "臨界遺跡",
  16: "チュートリアル"
});

export const BATTLE_FACE_LABELS_JA = Object.freeze({
  HUB_JOURNEY: "遠征",
  HUB_TOURNAMENT: "トーナメント",
  HUB_LINK: "オンライン対戦",
  HUB_WORLD: "ワールドマップ",
  WORLD_MAP: "ワールドマップ",
  JOURNEY: "遠征",
  CHAMPIONSHIP: "チャンピオンシップ",
  TITLE_MATCH: "タイトルマッチ",
  FREE_BATTLE: "フリーバトル",
  LINK_BATTLE: "通信バトル",
  PASSWORD_BATTLE: "パスワードバトル",
  PRACTICE_BATTLE: "練習バトル"
});

export const BATTLE_MENU_LABELS_JA = Object.freeze({
  menu: "バトルメニュー", kicker: "バトル", chooseMatch: "対戦を選択",
  faceNotice: "左右にスワイプしてプリズムを回し、面をタップするとモードが並びます。",
  availableMatches: "参加可能な対戦", noMatch: "現在開催中の対戦はありません。",
  match: "対戦", noPayout: "賞金なし", returnHome: "牧場に戻る", conference: "チャンピオンシップ"
});

export const BATTLE_FACE_TAGLINES_JA = Object.freeze({
  HUB_JOURNEY: "メインストーリー・シンクロの塔・テイマー",
  HUB_TOURNAMENT: "タイトルマッチ・チャンピオンシップ",
  HUB_LINK: "ルームコードでフレンドとバトル",
  HUB_WORLD: "野外サバイバル・脱出",
  WORLD_MAP: "野外サバイバル・脱出",
  JOURNEY: "メインストーリー・シンクロの塔・テイマー",
  CHAMPIONSHIP: "連戦カップでメダル獲得",
  TITLE_MATCH: "カレンダーの大会でタイトルを獲得",
  FREE_BATTLE: "好きな相手と自由に対戦",
  LINK_BATTLE: "2人部屋でリアルタイムにオートバトル",
  PASSWORD_BATTLE: "AIが操作する他プレイヤーの防衛チームに挑戦",
  PRACTICE_BATTLE: "自分のパートナー同士で練習"
});

export const BATTLE_PRISM_LABELS_JA = Object.freeze({
  canvas: "バトルモードのプリズム：左右にスワイプで回転、面をタップでモードに入ります",
  enter: "タップで入る",
  current: "選択中",
  previous: "前のモード",
  next: "次のモード"
});

export const UNKNOWN_PARTNER_JA = "未確認生物";
export const DIGI_EGG_JA = "タマゴ";
