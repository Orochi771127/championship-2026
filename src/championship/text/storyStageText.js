// Copy for the one main line (Owner 2026-12-19): the Journey map's story keys, and the short scenes around the zone
// stages (data/storyStageScenes.js). PRODUCT_AUTHORED, written with Codex. Registered as a scoped dictionary in
// scripts/check-locale-coverage.mjs. Placeholders: {tamer}, {partner}, {n}, {stage}.
import { withHans } from "./zhHans.js";
import { STORY_VN_CHAPTERS } from "../data/storyVnCampaign.js";
import { storyRiftMapText } from "../data/storyRiftMap.js";
import { storyVnText } from "./storyVnText.js";

const freezeDeep = value => {
  if (value && typeof value === "object") { for (const item of Object.values(value)) freezeDeep(item); return Object.freeze(value); }
  return value;
};

export const STORY_STAGE_COPY = withHans(freezeDeep({
  "zh-Hant": {
    LINE_NEXT: "主線下一步", LINE_READ: "看故事", LINE_CHAPTER: "第 {n} 章", LINE_NEED_STAGE: "先打贏 {stage}", LINE_DONE: "主線完結",
    GOOD_NIGHT: "晚安。", KNOCK: "敲兩下", LORD: "螺旋領主"
  },
  en: {
    LINE_NEXT: "Next on the main line", LINE_READ: "Read the story", LINE_CHAPTER: "Chapter {n}", LINE_NEED_STAGE: "Win {stage} first", LINE_DONE: "Main line complete",
    GOOD_NIGHT: "Good night.", KNOCK: "Tap twice", LORD: "Spiral Lord"
  },
  ja: {
    LINE_NEXT: "メインの続き", LINE_READ: "物語を見る", LINE_CHAPTER: "第{n}章", LINE_NEED_STAGE: "先に{stage}をクリア", LINE_DONE: "メイン完結",
    GOOD_NIGHT: "おやすみ。", KNOCK: "2回ノック", LORD: "螺旋の主"
  },
  th: {
    LINE_NEXT: "ขั้นต่อไปของเส้นทางหลัก", LINE_READ: "ดูเนื้อเรื่อง", LINE_CHAPTER: "บทที่ {n}", LINE_NEED_STAGE: "ชนะ {stage} ก่อน", LINE_DONE: "จบเส้นทางหลักแล้ว",
    GOOD_NIGHT: "ราตรีสวัสดิ์", KNOCK: "เคาะสองครั้ง", LORD: "เจ้าแห่งเกลียว"
  },
  vi: {
    LINE_NEXT: "Bước tiếp theo", LINE_READ: "Xem truyện", LINE_CHAPTER: "Chương {n}", LINE_NEED_STAGE: "Thắng {stage} trước", LINE_DONE: "Hoàn thành tuyến chính",
    GOOD_NIGHT: "Ngủ ngon.", KNOCK: "Gõ hai lần", LORD: "Chúa Tể Xoắn Ốc"
  }
}));

export function storyStageText(key, locale = "zh-Hant", params = {}) {
  const raw = (STORY_STAGE_COPY[locale] ?? STORY_STAGE_COPY["zh-Hant"])[key] ?? STORY_STAGE_COPY["zh-Hant"][key];
  if (typeof raw !== "string") return null;
  return raw.replace(/\{(\w+)\}/g, (match, name) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : match));
}

/** The title and the one-line summary of a main-line chapter step (data/storyMainLine.js). */
export function mainLineChapterText(step, locale = "zh-Hant") {
  const chapter = STORY_VN_CHAPTERS[step?.play?.vnChapterId];
  if (chapter) return { title: storyVnText(chapter.titleKey, locale) ?? "", summary: storyVnText(chapter.summaryKey, locale) ?? "" };
  return { title: storyRiftMapText("NODE_C1_TITLE", locale) ?? "", summary: storyRiftMapText("NODE_C1_SUMMARY", locale) ?? "" };
}
