// TAMER_TITLES_20261220 (Owner 2026-12-20 「徽章也把稱號加進去」): a title worn beside the player's name. Every title match
// that was won gives one; it is shown and nothing else: no number in the game reads it.
// A title match whose name is already a name for a person is worn as it is (titleEventText). The others get one here.
import { getLocale } from "../text/locale.js";
import { titleEventText } from "../text/zhHant.js";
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

const MATCH_KEY = /^match-(\d{2})$/;
export const matchTitleKey = recordIndex => `match-${String(recordIndex).padStart(2, "0")}`;
function matchIndex(key) {
  const index = Number(MATCH_KEY.exec(String(key ?? ""))?.[1] ?? NaN);
  return Number.isInteger(index) && index < TITLE_MATCH_COUNT ? index : null;
}
/** The saved value, or null: an unknown key never reaches a screen. */
export const normalizeWornTitle = key => (matchIndex(key) === null ? null : String(key));
/** Every title the player holds, in the order of the badge collection. */
export function heldTitles({ badges = [] } = {}) {
  return Object.freeze([...new Set(badges)].filter(id => Number.isInteger(id) && id >= 0 && id < TITLE_MATCH_COUNT)
    .sort((a, b) => a - b).map(matchTitleKey));
}
/** What a title looks like: its name in the player's language and the plate it is written on (the badge's own metal). */
export function describeTitle(key, locale = getLocale()) {
  const index = matchIndex(key);
  if (index === null) return null;
  const own = WORN_TITLE_NAMES[index]?.[LOCALE_COLUMN[locale] ?? 0];
  return Object.freeze({ key, recordIndex: index, name: own ?? titleEventText(index, "name", ""), plate: getMedalPresentationProfile(index)?.material ?? "gold" });
}
/** The title to show: the worn one, as long as the player still holds it. */
export function shownTitle({ worn = null, badges = [] } = {}, locale = getLocale()) {
  const key = normalizeWornTitle(worn);
  return key && heldTitles({ badges }).includes(key) ? describeTitle(key, locale) : null;
}
