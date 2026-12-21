// Story Rift chapters (OWNER_APPROVED_ADAPTATION 2026-10-28): the original
// "noise rift" story for the hybrid story theater. Script drafted with
// Fable 5.1 against the beat schema below and reviewed by hand. Pure data:
// the only import derives the Simplified copy; no ROM evidence, never a save field. Original names only.
//
// Beat schema (HybridStoryDirector reads exactly these):
//   camera    {target:'partner'|'rift'|'center', zoom, ms}
//   spotlight {on, target}
//   rift      {state:'open'|'pulse'|'close', anchor:'edge-left'|'edge-right'|'sky'}
//   echoes    {keys:[textKey]}            floating comment fragments
//   actor     {who:'partner', action:'walk'|'face'|'idle'|'attack'|'hit'|'hop', toward?}
//   emote     {who:'partner', glyph:'!'|'?'|'...'|'💢'|'🎵'|'⚡'}   pops, holds 300 ms, then the next line
//   line      {speaker, motion, key, label?}
//   choice    {key, options:[{key,next}]}
//   wait      {ms, label?}   jump {next}   end
// Text keys resolve in STORY_RIFT_COPY[locale]; {tamer} and {partner} are filled at play time.

import { withHans } from "../text/zhHans.js";

export const STORY_RIFT_SCHEMA_VERSION = 1;
export const STORY_RIFT_LOCALES = Object.freeze(["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]);
export const STORY_RIFT_BEAT_TYPES = Object.freeze(["camera", "spotlight", "rift", "echoes", "actor", "emote", "line", "choice", "wait", "jump", "end"]);
export const STORY_RIFT_EMOTES = Object.freeze(["!", "?", "...", "💢", "🎵", "⚡"]);
export const STORY_RIFT_PORTRAIT_MOTIONS = Object.freeze(["idle-breathe", "talk-bounce", "shock-shake", "nod", "silhouette", "noise-glitch"]);
export const STORY_RIFT_CHAPTER_IDS = Object.freeze(["prologue","first-resonance"]);

const freezeDeep = value => {
  if (Array.isArray(value)) { for (const item of value) freezeDeep(item); return Object.freeze(value); }
  if (value && typeof value === "object") { for (const item of Object.values(value)) freezeDeep(item); return Object.freeze(value); }
  return value;
};

/** Speakers by name key in STORY_RIFT_COPY; the partner is the player's own partner. */
export const STORY_RIFT_SPEAKERS = freezeDeep({"aichan":{"nameKey":"SPEAKER_AICHAN"},"navi":{"nameKey":"SPEAKER_NAVI"},"partner":{"nameKey":"SPEAKER_PARTNER"},"echo":{"nameKey":"SPEAKER_ECHO"},"narrator":{"nameKey":"SPEAKER_NARRATOR"}});

export const STORY_RIFT_CHAPTERS = freezeDeep({
  "prologue": {
    titleKey: "TITLE_PROLOGUE",
    beats: [
      {"type":"line","speaker":"narrator","motion":"idle-breathe","key":"PRO_T1_SEA"},
      {"type":"line","speaker":"narrator","motion":"noise-glitch","key":"PRO_T3_NOISE"},
      {"type":"line","speaker":"narrator","motion":"idle-breathe","key":"PRO_T2_WORLD"},
      {"type":"line","speaker":"narrator","motion":"idle-breathe","key":"PRO_T4_INVITE"},
      {"type":"end"}
    ]
  },
  "first-resonance": {
    titleKey: "TITLE_FIRST_RESONANCE",
    beats: [
      {"type":"camera","target":"partner","zoom":1.2,"ms":700},
      {"type":"emote","who":"partner","glyph":"🎵"},
      {"type":"actor","who":"partner","action":"hop","toward":"player"},
      {"type":"line","speaker":"partner","motion":"talk-bounce","key":"FR_PARTNER_HELLO"},
      {"type":"line","speaker":"aichan","motion":"talk-bounce","key":"FR_NAVI_WELCOME"},
      {"type":"line","speaker":"aichan","motion":"nod","key":"FR_NAVI_BEFORE"},
      {"type":"line","speaker":"aichan","motion":"talk-bounce","key":"FR_NAVI_FEED"},
      {"type":"end"}
    ]
  }
});

/** Scoped five-locale dictionary; scripts/check-locale-coverage.mjs registers it. */
export const STORY_RIFT_COPY = withHans(freezeDeep({
  "zh-Hant": {
    "SPEAKER_AICHAN": "愛醬",
    "SPEAKER_NAVI": "大會導覽 NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "雜訊殘響",
    "SPEAKER_NARRATOR": "旁白",
    "TITLE_PROLOGUE": "序章：叩、叩",
    "TITLE_FIRST_RESONANCE": "第一次共鳴",
    "PRO_T1_SEA": "那天，你在手機上看上屆比賽的重播。小滿被龍尾巴掃倒了。",
    "PRO_T2_WORLD": "牠的馴獸師伸出手，牠敲了兩下。那是他們的暗號。",
    "PRO_T3_NOISE": "雜訊害牠連自己的名字都忘了。",
    "PRO_T4_INVITE": "{tamer}也好想參加。協會送來一顆蛋，敲一下，{partner}就回敲兩下。",
    "FR_PARTNER_HELLO": "{tamer}！{tamer}！你終於來啦！",
    "FR_NAVI_WELCOME": "這裡就是你們的牧場。{partner}從早上就守在門口。",
    "FR_NAVI_BEFORE": "牠在你手心敲了兩下耶！還記得你們的暗號吧？",
    "FR_NAVI_FEED": "下次換你回敲兩下吧！"
  },
  "en": {
    "SPEAKER_AICHAN": "Ai-chan",
    "SPEAKER_NAVI": "Tournament Guide NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "Noise Echo",
    "SPEAKER_NARRATOR": "Narrator",
    "TITLE_PROLOGUE": "Prologue: Tap, Tap",
    "TITLE_FIRST_RESONANCE": "First Resonance",
    "PRO_T1_SEA": "You watched a replay of the last tournament on your phone that day. The dragon's tail knocked Manny down.",
    "PRO_T2_WORLD": "Its tamer held out a hand. It tapped twice. That was their secret signal.",
    "PRO_T3_NOISE": "The Noise made it forget its own name.",
    "PRO_T4_INVITE": "{tamer} wanted to enter too. The Association sent an egg. One tap, and {partner} tapped back twice.",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! You came!",
    "FR_NAVI_WELCOME": "This is your ranch. {partner} has been waiting at the gate since morning.",
    "FR_NAVI_BEFORE": "It tapped your palm twice! You remember your secret signal, right?",
    "FR_NAVI_FEED": "Next time, you tap back twice!"
  },
  "ja": {
    "SPEAKER_AICHAN": "アイちゃん",
    "SPEAKER_NAVI": "大会ナビ NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "ノイズの残響",
    "SPEAKER_NARRATOR": "ナレーション",
    "TITLE_PROLOGUE": "序章：トン、トン",
    "TITLE_FIRST_RESONANCE": "はじめての共鳴",
    "PRO_T1_SEA": "あの日、あなたはスマホで前回大会のリプレイを見ていた。シャオマンが竜のしっぽに倒された。",
    "PRO_T2_WORLD": "テイマーが手を出すとシャオマンがトントン。ふたりの合図。",
    "PRO_T3_NOISE": "ノイズのせいで、自分の名前まで忘れてしまった。",
    "PRO_T4_INVITE": "{tamer}も出てみたくなった。協会から届いたタマゴを一回たたくと、{partner}が二回たたき返してきた。",
    "FR_PARTNER_HELLO": "{tamer}！{tamer}！来てくれた！",
    "FR_NAVI_WELCOME": "ここがあなたたちの牧場。{partner}は朝からずっと門の前で待ってたよ。",
    "FR_NAVI_BEFORE": "手のひらを二回たたいたよ！ふたりの合図、覚えてるよね？",
    "FR_NAVI_FEED": "今度は二回たたき返してあげて！"
  },
  "th": {
    "SPEAKER_AICHAN": "ไอจัง",
    "SPEAKER_NAVI": "ไกด์การแข่งขัน NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "เสียงสะท้อนแห่งสัญญาณรบกวน",
    "SPEAKER_NARRATOR": "ผู้บรรยาย",
    "TITLE_PROLOGUE": "บทนำ: ก๊อก ก๊อก",
    "TITLE_FIRST_RESONANCE": "เสียงใจที่ตรงกันครั้งแรก",
    "PRO_T1_SEA": "วันนั้น คุณดูรีเพลย์การแข่งครั้งก่อนบนมือถือ เสี่ยวหม่านโดนหางมังกรฟาดจนล้ม",
    "PRO_T2_WORLD": "เทมเมอร์ของมันยื่นมือออกมา มันเคาะสองครั้ง นั่นคือรหัสลับของพวกเขา",
    "PRO_T3_NOISE": "สัญญาณรบกวนทำให้มันลืมแม้แต่ชื่อตัวเอง",
    "PRO_T4_INVITE": "{tamer} ก็อยากลงแข่งบ้าง สมาคมส่งไข่มาให้ พอเคาะหนึ่งครั้ง {partner} ก็เคาะกลับมาสองครั้ง",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! มาสักทีนะ!",
    "FR_NAVI_WELCOME": "ที่นี่คือฟาร์มของพวกคุณ {partner} รออยู่หน้าประตูตั้งแต่เช้าแล้ว",
    "FR_NAVI_BEFORE": "มันเคาะฝ่ามือคุณสองครั้งแน่ะ! ยังจำรหัสลับของทั้งคู่ได้ไหม?",
    "FR_NAVI_FEED": "คราวหน้าคุณเคาะกลับสองครั้งบ้างนะ!"
  },
  "vi": {
    "SPEAKER_AICHAN": "Ai-chan",
    "SPEAKER_NAVI": "Hướng dẫn giải đấu NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "Dư âm Nhiễu",
    "SPEAKER_NARRATOR": "Người dẫn chuyện",
    "TITLE_PROLOGUE": "Mở đầu: Cốc, cốc",
    "TITLE_FIRST_RESONANCE": "Lần cộng hưởng đầu tiên",
    "PRO_T1_SEA": "Hôm đó, bạn xem lại giải đấu lần trước trên điện thoại. Tiểu Mãn bị đuôi rồng quật ngã.",
    "PRO_T2_WORLD": "Tamer của nó chìa tay ra, nó gõ hai cái. Đó là ám hiệu của họ.",
    "PRO_T3_NOISE": "Nhiễu làm nó quên cả tên mình.",
    "PRO_T4_INVITE": "{tamer} cũng muốn tham gia. Hiệp hội gửi tới một quả trứng. Gõ một cái, {partner} gõ lại hai cái.",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! Bạn đến rồi!",
    "FR_NAVI_WELCOME": "Đây là nông trại của hai bạn. {partner} đã đợi ở cổng từ sáng.",
    "FR_NAVI_BEFORE": "Nó gõ hai cái vào lòng bàn tay bạn kìa! Còn nhớ ám hiệu của hai bạn chứ?",
    "FR_NAVI_FEED": "Lần sau đến lượt bạn gõ lại hai cái nhé!"
  }
}));

export function storyRiftChapter(chapterId) {
  return Object.hasOwn(STORY_RIFT_CHAPTERS, chapterId) ? STORY_RIFT_CHAPTERS[chapterId] : null;
}

/** Fills {tamer} / {partner}; a missing key returns null so a caller can refuse. */
export function storyRiftText(key, locale = "zh-Hant", params = {}) {
  const table = STORY_RIFT_COPY[locale] ?? STORY_RIFT_COPY["zh-Hant"];
  const text = table?.[key] ?? STORY_RIFT_COPY["zh-Hant"][key];
  if (typeof text !== "string") return null;
  return text.replace(/{(tamer|partner)}/g, (_, name) => String(params[name] ?? ""));
}

export function storyRiftSpeakerName(speakerId, locale = "zh-Hant", params = {}) {
  const speaker = STORY_RIFT_SPEAKERS[speakerId];
  return speaker ? storyRiftText(speaker.nameKey, locale, params) : null;
}
export function storyRiftChapterTitle(chapterId, locale = "zh-Hant") {
  const chapter = storyRiftChapter(chapterId);
  return chapter ? storyRiftText(chapter.titleKey, locale) : null;
}

/** Structural check used by the unit tests and by the director before play. */
export function validateStoryRiftChapter(chapter) {
  const problems = [];
  if (!chapter || !Array.isArray(chapter.beats) || chapter.beats.length === 0) return ["NO_BEATS"];
  const labels = new Set(chapter.beats.map(beat => beat.label).filter(Boolean));
  chapter.beats.forEach((beat, index) => {
    if (!STORY_RIFT_BEAT_TYPES.includes(beat.type)) problems.push(`BEAT_${index}_TYPE`);
    if (beat.type === "line" && (!STORY_RIFT_SPEAKERS[beat.speaker] || !STORY_RIFT_PORTRAIT_MOTIONS.includes(beat.motion))) problems.push(`BEAT_${index}_LINE`);
    if (beat.type === "emote" && !STORY_RIFT_EMOTES.includes(beat.glyph)) problems.push(`BEAT_${index}_EMOTE`);
    if (beat.type === "jump" && !labels.has(beat.next)) problems.push(`BEAT_${index}_JUMP`);
    if (beat.type === "choice") for (const option of beat.options ?? []) if (!labels.has(option.next)) problems.push(`BEAT_${index}_CHOICE`);
    for (const key of beat.type === "echoes" ? beat.keys ?? [] : beat.type === "choice" ? [beat.key, ...(beat.options ?? []).map(o => o.key)] : beat.key ? [beat.key] : []) {
      for (const locale of STORY_RIFT_LOCALES) if (typeof STORY_RIFT_COPY[locale]?.[key] !== "string") problems.push(`KEY_${key}_${locale}`);
    }
  });
  if (chapter.beats.at(-1)?.type !== "end") problems.push("NO_END");
  return problems;
}
