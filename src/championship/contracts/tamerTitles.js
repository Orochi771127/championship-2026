// TAMER_TITLES_20261220 (Owner 2026-12-20 「徽章也把稱號加進去」): a title worn beside the player's name. Every title match
// that was won gives one; it is shown and nothing else: no number in the game reads it.
// A title match whose name is already a name for a person is worn as it is (titleEventText). The others get one here.
import { getLocale } from "../text/locale.js";
import { titleEventText } from "../text/zhHant.js";
import { titleText } from "../text/tamerTitleText.js";
import { getMedalPresentationProfile } from "../presentation/medals/medalPresentationProfiles.js";

export const TITLE_MATCH_COUNT = 61;
const LOCALE_COLUMN = Object.freeze({ "zh-Hant": 0, "zh-Hans": 0, en: 1, ja: 2, th: 3, vi: 4 });
/** record index: zh-Hant, en, ja, th, vi */
export const WORN_TITLE_NAMES = Object.freeze({
  2: ["陽光革命者", "Sunshine Rebel", "陽光の革命家", "นักปฏิวัติแสงตะวัน", "Nhà Cách Mạng Ánh Dương"],
  3: ["向量領航員", "Vector Navigator", "ベクターナビゲーター", "ผู้นำทางเวกเตอร์", "Hoa Tiêu Vector"],
  7: ["銀冰鬥士", "Silver Frost Fighter", "銀氷の闘士", "นักสู้น้ำแข็งเงิน", "Đấu Sĩ Băng Bạc"],
  12: ["孤身百萬敵", "One Against a Million", "単騎百万", "หนึ่งสู้ล้าน", "Một Chọi Triệu"],
  27: ["巨型征服者", "Giant Conqueror", "巨体を制す者", "ผู้พิชิตยักษ์", "Kẻ Chinh Phục Khổng Lồ"],
  36: ["暴雪行者", "Blizzard Walker", "吹雪を行く者", "ผู้ฝ่าพายุหิมะ", "Kẻ Vượt Bão Tuyết"],
  44: ["豆豆之王", "Bean King", "マメの王さま", "ราชาถั่ว", "Vua Đậu"],
  45: ["末日倖存者", "Doom Survivor", "終末の生存者", "ผู้รอดวันสิ้นโลก", "Kẻ Sống Sót Tận Thế"],
  49: ["擺錘舞者", "Pendulum Dancer", "振り子の踊り手", "นักเต้นลูกตุ้ม", "Vũ Công Con Lắc"],
  54: ["孤天行者", "Lonely Wanderer", "孤高の旅人", "ผู้เดินทางเดียวดาย", "Lữ Khách Cô Độc"],
  55: ["齒輪挑戰者", "Gear Challenger", "歯車の挑戦者", "ผู้ท้าชิงแห่งเฟือง", "Kẻ Thách Đấu Bánh Răng"],
  57: ["月下進化者", "Moonlit Evolver", "月下の進化者", "ผู้วิวัฒน์ใต้แสงจันทร์", "Kẻ Tiến Hóa Dưới Trăng"],
  60: ["反射大師", "Master of Reflection", "反射の達人", "จ้าวแห่งการสะท้อน", "Bậc Thầy Phản Chiếu"]
});

// BOSS_TIERS_20261220: a gatekeeper beaten at 困難 gives its title, all six at 巔峰 give the last one. Each has a plate of its own.
export const BOSS_TITLE_NAMES = Object.freeze({
  "boss-1-6": ["撼樹者", "Treeshaker", "大樹を揺らす者", "ผู้สั่นไม้ใหญ่", "Kẻ Lay Đại Thụ"],
  "boss-2-6": ["踏浪者", "Wavewalker", "波を踏む者", "ผู้เหยียบคลื่น", "Kẻ Đạp Sóng"],
  "boss-3-6": ["熔岩行者", "Lavawalker", "溶岩を行く者", "ผู้เดินบนลาวา", "Kẻ Băng Dung Nham"],
  "boss-4-6": ["破盾者", "Shieldbreaker", "盾を砕く者", "ผู้ทลายโล่", "Kẻ Phá Khiên"],
  "boss-5-6": ["逐鷹者", "Hawkchaser", "鷹を追う者", "ผู้ไล่ตามเหยี่ยว", "Kẻ Đuổi Ưng"],
  "boss-6-6": ["破曉者", "Daybreaker", "夜明けを呼ぶ者", "ผู้เปิดรุ่งอรุณ", "Kẻ Gọi Bình Minh"],
  "boss-all": ["一擊未中", "Untouched", "無傷の覇者", "ไร้รอยแผล", "Không Một Vết Xước"]
});
export const BOSS_TITLE_KEYS = Object.freeze(Object.keys(BOSS_TITLE_NAMES));
const TIER = Object.freeze({ HARD: 1, HELL: 2, APEX: 3 });
/** The gatekeeper prizes a record of beaten tiers ({'1-6': 2}) holds: titles at 困難, card frames at 地獄, glows at 巔峰. */
export function bossTierHoldings(tiers = {}) {
  const at = rank => BOSS_TITLE_KEYS.filter(key => key !== "boss-all" && (tiers?.[key.slice(5)] ?? 0) >= rank);
  const all = at(TIER.APEX).length === BOSS_TITLE_KEYS.length - 1 ? ["boss-all"] : [];
  return Object.freeze({ titles: Object.freeze([...at(TIER.HARD), ...all]), frames: Object.freeze([...at(TIER.HELL), ...all]),
    glows: Object.freeze(at(TIER.APEX).map(key => key.slice(5))) });
}

// FOUNDER_TITLE_20261224 (Owner 2026-12-24): the free founder box's title. The word is the one its card frame already has.
export const FOUNDER_TITLE_KEY = "founder";
const known = key => key === FOUNDER_TITLE_KEY || Object.hasOwn(BOSS_TITLE_NAMES, key);

const MATCH_KEY = /^match-(\d{2})$/;
export const matchTitleKey = recordIndex => `match-${String(recordIndex).padStart(2, "0")}`;
function matchIndex(key) {
  const index = Number(MATCH_KEY.exec(String(key ?? ""))?.[1] ?? NaN);
  return Number.isInteger(index) && index < TITLE_MATCH_COUNT ? index : null;
}
/** The saved value, or null: an unknown key never reaches a screen. */
export const normalizeWornTitle = key => (matchIndex(key) === null && !known(String(key ?? "")) ? null : String(key));
/** Every title the player holds: the founder's, the gatekeepers', then the badge collection in its order. */
export function heldTitles({ badges = [], tiers = {}, founder = false } = {}) {
  return Object.freeze([...(founder === true ? [FOUNDER_TITLE_KEY] : []), ...bossTierHoldings(tiers).titles, ...[...new Set(badges)].filter(id => Number.isInteger(id) && id >= 0 && id < TITLE_MATCH_COUNT)
    .sort((a, b) => a - b).map(matchTitleKey)]);
}
/** What a title looks like: its name in the player's language and the plate it is written on (the badge's own metal). */
export function describeTitle(key, locale = getLocale()) {
  if (key === FOUNDER_TITLE_KEY) return Object.freeze({ key, recordIndex: null, name: titleText("founder", "", locale), plate: "gold" });
  const boss = BOSS_TITLE_NAMES[key];
  if (boss) return Object.freeze({ key, recordIndex: null, name: boss[LOCALE_COLUMN[locale] ?? 0], plate: key });
  const index = matchIndex(key);
  if (index === null) return null;
  const own = WORN_TITLE_NAMES[index]?.[LOCALE_COLUMN[locale] ?? 0];
  return Object.freeze({ key, recordIndex: index, name: own ?? titleEventText(index, "name", ""), plate: getMedalPresentationProfile(index)?.material ?? "gold" });
}
/** The title to show: the worn one, as long as the player still holds it. */
export function shownTitle({ worn = null, badges = [], tiers = {}, founder = false } = {}, locale = getLocale()) {
  const key = normalizeWornTitle(worn);
  return key && heldTitles({ badges, tiers, founder }).includes(key) ? describeTitle(key, locale) : null;
}
