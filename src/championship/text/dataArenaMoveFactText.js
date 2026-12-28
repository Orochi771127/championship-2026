// The facts of a 3v3 move in five languages (modes/dataArena/dataArenaMoveFacts.js), as short as a badge.
import { isChinese } from "./locale.js";
import { showHant } from "./zhHans.js";

const COPY = Object.freeze({
  "zh-Hant": { ATTACK: "物攻", SPECIAL: "特攻", SUPPORT: "輔助", NEAR: "近距離", MIDDLE: "中距離", LONG: "遠距離",
    GRAB: "抓住，掙不開", DOWN: "一擊倒下", LAUNCH: "打飛", PUSH: "推開", BURN_IN: "持續受傷", STAGGER: "硬直", ARMOUR: "蓄力霸體", BREAKS: "打斷蓄力",
    seconds: "{n} 秒", power: "威力 {n}", hint: "硬直時可衝刺或擋招掙開；被抓住、打飛時不行。" },
  en: { ATTACK: "Attack", SPECIAL: "Sp. attack", SUPPORT: "Support", NEAR: "Short range", MIDDLE: "Mid range", LONG: "Long range",
    GRAB: "Grab, no escape", DOWN: "Knocks out", LAUNCH: "Launches", PUSH: "Pushes", BURN_IN: "Keeps hurting", STAGGER: "Staggers", ARMOUR: "Armoured charge", BREAKS: "Breaks charges",
    seconds: "{n} s", power: "Power {n}", hint: "Staggered? Dash or guard to get out. Not when grabbed or launched." },
  ja: { ATTACK: "攻撃", SPECIAL: "特攻", SUPPORT: "補助", NEAR: "近距離", MIDDLE: "中距離", LONG: "遠距離",
    GRAB: "つかみ・脱出不可", DOWN: "一撃で倒す", LAUNCH: "打ち上げ", PUSH: "押し出し", BURN_IN: "継続ダメージ", STAGGER: "ひるみ", ARMOUR: "ため中アーマー", BREAKS: "ためを中断",
    seconds: "{n}秒", power: "威力 {n}", hint: "ひるみ中はダッシュかガードで脱出。つかみと打ち上げ中は不可。" },
  th: { ATTACK: "โจมตี", SPECIAL: "โจมตีพิเศษ", SUPPORT: "สนับสนุน", NEAR: "ระยะใกล้", MIDDLE: "ระยะกลาง", LONG: "ระยะไกล",
    GRAB: "จับ หนีไม่ได้", DOWN: "ล้มทันที", LAUNCH: "ลอยขึ้น", PUSH: "ผลักออก", BURN_IN: "เจ็บต่อเนื่อง", STAGGER: "ชะงัก", ARMOUR: "ชาร์จไม่สะดุ้ง", BREAKS: "ขัดการชาร์จ",
    seconds: "{n} วิ", power: "พลัง {n}", hint: "ตอนชะงัก พุ่งหรือป้องกันเพื่อหลุดได้ แต่ถ้าถูกจับหรือลอยอยู่จะทำไม่ได้" },
  vi: { ATTACK: "Tấn công", SPECIAL: "Tấn công đặc biệt", SUPPORT: "Hỗ trợ", NEAR: "Tầm gần", MIDDLE: "Tầm trung", LONG: "Tầm xa",
    GRAB: "Tóm, không thoát", DOWN: "Hạ gục ngay", LAUNCH: "Hất tung", PUSH: "Đẩy lùi", BURN_IN: "Sát thương liên tục", STAGGER: "Choáng", ARMOUR: "Tụ lực bất khuất", BREAKS: "Ngắt tụ lực",
    seconds: "{n} giây", power: "Uy lực {n}", hint: "Khi choáng, lướt hoặc đỡ để thoát. Bị tóm hay hất tung thì không." }
});
export const MOVE_FACT_KEYS = Object.freeze(Object.keys(COPY.en));
export const MOVE_FACT_COPY = COPY;

export function moveFactText(key, locale = "zh-Hant", n = 0) {
  const text = (isChinese(locale) ? showHant(COPY["zh-Hant"][key], locale) : (COPY[locale] ?? COPY.en)[key]) ?? key;
  return text.replace("{n}", String(n));
}
