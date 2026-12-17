// Rift observation chart (OWNER_APPROVED_ADAPTATION 2026-10-28): the chapter
// map the story theater opens on. Pure data: the coordinates of each chapter
// node on the chart, which story chapter (if any) it plays, the device-scope
// preference that remembers it was watched, and its copy in the five locales.
// Nodes without a chapter are reserved coordinates for chapters not written
// yet; they show on the chart but never play. The only import derives the Simplified copy; never a save field.
//
// Node schema:
//   id          stable node id
//   chapterId   a STORY_RIFT_CHAPTERS id, or null for a reserved coordinate
//   vnChapterId a STORY_VN_CHAPTERS id (the half-body story theater), played instead of chapterId
//   branchOf    a side story's main node; it hangs off that node instead of the main lane
//   kind        'prologue' | 'interlude' | 'chapter' | 'side' | 'unknown'
//   number      chapter number for kind 'chapter'
//   x, y        position on the chart, in percent of its width and height
//   seenKey     preference id that turns true once the chapter was watched or skipped
//   seenWith    'opening' when the new-game opening and tutorial already show it
//   titleKey, summaryKey, sigilKey   keys into STORY_RIFT_MAP_COPY
//   theme       the chart tint around the node: 'sea' | 'ranch' | 'track' | 'oasis' | 'core' | 'void'

import { withHans } from "../text/zhHans.js";

export const STORY_RIFT_MAP_SCHEMA_VERSION = 1;
export const STORY_RIFT_MAP_LOCALES = Object.freeze(["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]);

const freezeDeep = value => {
  if (Array.isArray(value)) { for (const item of value) freezeDeep(item); return Object.freeze(value); }
  if (value && typeof value === "object") { for (const item of Object.values(value)) freezeDeep(item); return Object.freeze(value); }
  return value;
};

export const STORY_RIFT_MAP_NODES = freezeDeep([
  // Rows bottom to top, a fixed band each (the chart scrolls); part one = chapters 2-7, part two = 8-13 (storyVnPartTwo.js).
  { id: "prologue", chapterId: "prologue", kind: "prologue", number: 0, x: 30, y: 95.0, seenKey: null, seenWith: "opening", theme: "sea",
    titleKey: "NODE_PROLOGUE_TITLE", summaryKey: "NODE_PROLOGUE_SUMMARY", sigilKey: "SIGIL_PROLOGUE" },
  { id: "first-resonance", chapterId: "first-resonance", kind: "interlude", number: 0, x: 70, y: 90.3, seenKey: null, seenWith: "opening", theme: "ranch",
    titleKey: "NODE_RESONANCE_TITLE", summaryKey: "NODE_RESONANCE_SUMMARY", sigilKey: "SIGIL_RESONANCE" },
  { id: "chapter1", chapterId: "chapter1-first-rift", kind: "chapter", number: 1, x: 30, y: 85.5, seenKey: "storyRiftChapter1Seen", theme: "ranch",
    titleKey: "NODE_C1_TITLE", summaryKey: "NODE_C1_SUMMARY", sigilKey: "SIGIL_C1" },
  { id: "chapter2", chapterId: null, vnChapterId: "vn1-c1", kind: "chapter", number: 2, x: 70, y: 80.8, seenKey: null, theme: "track" },
  { id: "chapter3", chapterId: null, vnChapterId: "vn1-c2", kind: "chapter", number: 3, x: 30, y: 76.1, seenKey: null, theme: "track" },
  { id: "chapter4", chapterId: null, vnChapterId: "vn1-c3", kind: "chapter", number: 4, x: 70, y: 61.8, seenKey: null, theme: "core" },
  { id: "chapter5", chapterId: null, vnChapterId: "vn1-c4", kind: "chapter", number: 5, x: 30, y: 57.1, seenKey: null, theme: "oasis" },
  { id: "chapter6", chapterId: null, vnChapterId: "vn1-c5", kind: "chapter", number: 6, x: 70, y: 52.4, seenKey: null, theme: "void" },
  { id: "chapter7", chapterId: null, vnChapterId: "vn1-c6", kind: "chapter", number: 7, x: 30, y: 47.6, seenKey: null, theme: "void" },
  { id: "side1", chapterId: null, vnChapterId: "vn1-s1", kind: "side", branchOf: "chapter3", number: 0, x: 16, y: 71.3, seenKey: null, theme: "ranch" },
  { id: "side2", chapterId: null, vnChapterId: "vn1-s2", kind: "side", branchOf: "chapter3", number: 0, x: 84, y: 66.6, seenKey: null, theme: "ranch" },
  { id: "chapter8", chapterId: null, vnChapterId: "vn2-c1", kind: "chapter", number: 8, x: 70, y: 42.9, seenKey: null, theme: "sea" },
  { id: "chapter9", chapterId: null, vnChapterId: "vn2-c2", kind: "chapter", number: 9, x: 30, y: 33.4, seenKey: null, theme: "track" },
  { id: "chapter10", chapterId: null, vnChapterId: "vn2-c3", kind: "chapter", number: 10, x: 70, y: 28.7, seenKey: null, theme: "core" },
  { id: "chapter11", chapterId: null, vnChapterId: "vn2-c4", kind: "chapter", number: 11, x: 30, y: 19.2, seenKey: null, theme: "track" },
  { id: "chapter12", chapterId: null, vnChapterId: "vn2-c5", kind: "chapter", number: 12, x: 70, y: 14.5, seenKey: null, theme: "void" },
  { id: "chapter13", chapterId: null, vnChapterId: "vn2-c6", kind: "chapter", number: 13, x: 30, y: 9.7, seenKey: null, theme: "void" },
  { id: "side3", chapterId: null, vnChapterId: "vn2-s1", kind: "side", branchOf: "chapter8", number: 0, x: 16, y: 38.2, seenKey: null, theme: "sea" },
  { id: "side4", chapterId: null, vnChapterId: "vn2-s2", kind: "side", branchOf: "chapter10", number: 0, x: 16, y: 23.9, seenKey: null, theme: "track" },
  // Part three: the Tamer Union reception hall, a walkable hub whose counter hands out chapters 14-19 and requests.
  { id: "union", chapterId: null, vnChapterId: "vn3-hub", kind: "chapter", number: 14, x: 70, y: 5.0, seenKey: null, theme: "ranch" }
]);

export const STORY_RIFT_MAP_COPY = withHans(freezeDeep({
  "zh-Hant": {
    "MAP_KICKER": "裂縫觀測",
    "MAP_TITLE": "裂縫觀測星圖",
    "MAP_SUBTITLE": "沿著星軌相位，鎖定下一個故事座標。",
    "MAP_PROGRESS": "已觀測 {seen} / {total}",
    "MAP_CLOSE": "返回牧場",
    "MAP_CLOSE_JOURNEY": "返回征途",
    "MAP_PLAY": "展開章節",
    "MAP_REPLAY": "重溫章節",
    "MAP_LOCKED_ACTION": "訊號未接通",
    "MAP_STATUS_CURRENT": "進行中",
    "MAP_STATUS_SEEN": "已觀測",
    "MAP_STATUS_OPEN": "可觀測",
    "MAP_STATUS_LOCKED": "未解鎖",
    "MAP_LABEL_PROGRESS": "觀測進度",
    "MAP_LABEL_CAST": "登場身影",
    "MAP_LABEL_REWARD": "首通獎勵",
    "MAP_LABEL_UNLOCK": "解鎖條件",
    "MAP_PROGRESS_DONE": "觀測完成",
    "MAP_PROGRESS_NONE": "尚未展開",
    "MAP_PROGRESS_SIGNAL": "訊號校準中",
    "MAP_REWARD_NOTE": "觀測徽記會在星圖上點亮這處座標。",
    "MAP_UNLOCK_NEXT": "走完上一段旅程後，靜候下一道訊號亮起。",
    "MAP_CAST_UNKNOWN": "？？？",
    "MAP_JUST_SEEN": "星圖座標已點亮！",
    "MAP_REFUSED": "目前無法展開觀測，先回牧場再試一次吧。",
    "NUM_PROLOGUE": "序章",
    "NUM_INTERLUDE": "幕間",
    "NUM_CHAPTER": "第 {n} 章",
    "NUM_UNKNOWN": "未知座標",
    "NODE_PROLOGUE_TITLE": "網線之海",
    "NODE_PROLOGUE_SUMMARY": "墜入網線深處的人間話語凝出了拍檔的世界，也在陰影裡醞釀出撕裂空間的惡意雜訊。",
    "NODE_RESONANCE_TITLE": "第一次共鳴",
    "NODE_RESONANCE_SUMMARY": "牧場裡初見面的午後。出發追查裂縫前，導覽員 NAVI 有件最要緊的事得先提醒你。",
    "NODE_C1_TITLE": "初遇裂縫",
    "NODE_C1_SUMMARY": "萬籟俱寂的午後，牧場邊緣無聲裂開了一道暗紫縫隙。裡頭漏出的，像是誰嚥回肚裡的嘆息。",
    "NODE_C2_TITLE": "運動場的殘響",
    "NODE_C2_SUMMARY": "空蕩蕩的跑道上，一道殘響一圈又一圈地狂奔，彷彿在等誰終於喊住牠的名字。",
    "NODE_C3_TITLE": "綠洲異變",
    "NODE_C3_SUMMARY": "澄澈水面突然映出異界的天色，波紋底下有細碎的雜訊正在低聲耳語。",
    "NODE_C4_TITLE": "心核共鳴",
    "NODE_C4_SUMMARY": "所有失落的回聲都指向同一處——拍檔心核最深處，那句它最初聽見的聲音。",
    "NODE_BEYOND_TITLE": "未知訊號",
    "NODE_BEYOND_SUMMARY": "星圖盡頭還有更遙遠的微光，訊號仍太微弱，暫時無法解析。",
    "SIGIL_PROLOGUE": "觀測徽記「網線之海」",
    "SIGIL_RESONANCE": "觀測徽記「初次共鳴」",
    "SIGIL_C1": "觀測徽記「第一道裂縫」",
    "SIGIL_RESERVED": "敬請期待",
    "NUM_SIDE": "支線",
    "MAP_UNLOCK_PREV": "完成前一章節後解鎖。",
    "MAP_SIDE_BRANCH": "完成第 {n} 章後開放的番外支線。"
  },
  "en": {
    "MAP_KICKER": "Rift watch",
    "MAP_TITLE": "Rift Observation Chart",
    "MAP_SUBTITLE": "Follow the phase lanes to locate the next story coordinate.",
    "MAP_PROGRESS": "Observed {seen} / {total}",
    "MAP_CLOSE": "Back to the ranch",
    "MAP_CLOSE_JOURNEY": "Back to the Journey",
    "MAP_PLAY": "Play chapter",
    "MAP_REPLAY": "Replay chapter",
    "MAP_LOCKED_ACTION": "No signal yet",
    "MAP_STATUS_CURRENT": "In progress",
    "MAP_STATUS_SEEN": "Observed",
    "MAP_STATUS_OPEN": "Open",
    "MAP_STATUS_LOCKED": "Locked",
    "MAP_LABEL_PROGRESS": "Progress",
    "MAP_LABEL_CAST": "Characters",
    "MAP_LABEL_REWARD": "First-clear reward",
    "MAP_LABEL_UNLOCK": "How to unlock",
    "MAP_PROGRESS_DONE": "Observed",
    "MAP_PROGRESS_NONE": "Not yet observed",
    "MAP_PROGRESS_SIGNAL": "Calibrating signal",
    "MAP_REWARD_NOTE": "The sigil lights this coordinate on the chart.",
    "MAP_UNLOCK_NEXT": "Finish the previous chapter, then wait for the next signal to light up.",
    "MAP_CAST_UNKNOWN": "???",
    "MAP_JUST_SEEN": "Coordinate lit up on the chart!",
    "MAP_REFUSED": "Observation can't start right now. Return to the ranch and try again.",
    "NUM_PROLOGUE": "Prologue",
    "NUM_INTERLUDE": "Interlude",
    "NUM_CHAPTER": "Chapter {n}",
    "NUM_UNKNOWN": "Unknown coordinate",
    "NODE_PROLOGUE_TITLE": "The Sea of Wires",
    "NODE_PROLOGUE_SUMMARY": "Deep within the wires, the words people leave online crystallize into the world of partners. In the shadows, those same words give rise to the malicious Noise that tears space apart.",
    "NODE_RESONANCE_TITLE": "First Resonance",
    "NODE_RESONANCE_SUMMARY": "An afternoon at the ranch, and your very first meeting. Before you set out to track the rifts, NAVI has one urgent thing to tell you.",
    "NODE_C1_TITLE": "The First Rift",
    "NODE_C1_SUMMARY": "On a hushed afternoon, a dark violet crack silently opens at the edge of the ranch. What leaks out sounds like a sigh someone swallowed.",
    "NODE_C2_TITLE": "Echoes on the Track",
    "NODE_C2_SUMMARY": "On the empty track, an echo races lap after lap, as if waiting for someone to finally call its name.",
    "NODE_C3_TITLE": "The Oasis Shift",
    "NODE_C3_SUMMARY": "The oasis water mirrors a sky that does not belong here, and Noise whispers beneath the surface.",
    "NODE_C4_TITLE": "Core Resonance",
    "NODE_C4_SUMMARY": "Every echo leads back to your partner's core, where the first voice it ever heard is kept.",
    "NODE_BEYOND_TITLE": "Unknown Signal",
    "NODE_BEYOND_SUMMARY": "There are farther coordinates at the edge of the chart, but the signal is too weak to read for now.",
    "SIGIL_PROLOGUE": "Sigil: The Sea of Wires",
    "SIGIL_RESONANCE": "Sigil: First Resonance",
    "SIGIL_C1": "Sigil: The First Rift",
    "SIGIL_RESERVED": "To be revealed",
    "NUM_SIDE": "Side story",
    "MAP_UNLOCK_PREV": "Clear the previous chapter to unlock.",
    "MAP_SIDE_BRANCH": "A side story that opens after chapter {n}."
  },
  "ja": {
    "MAP_KICKER": "裂け目観測",
    "MAP_TITLE": "裂け目観測星図",
    "MAP_SUBTITLE": "星の軌道と位相をたどって、次の物語の座標を特定しよう。",
    "MAP_PROGRESS": "観測済み {seen} / {total}",
    "MAP_CLOSE": "牧場に戻る",
    "MAP_CLOSE_JOURNEY": "遠征に戻る",
    "MAP_PLAY": "観測を始める",
    "MAP_REPLAY": "もう一度観測する",
    "MAP_LOCKED_ACTION": "信号未接続",
    "MAP_STATUS_CURRENT": "進行中",
    "MAP_STATUS_SEEN": "観測済み",
    "MAP_STATUS_OPEN": "観測可能",
    "MAP_STATUS_LOCKED": "未解放",
    "MAP_LABEL_PROGRESS": "観測の進捗",
    "MAP_LABEL_CAST": "登場キャラ",
    "MAP_LABEL_REWARD": "初回クリア報酬",
    "MAP_LABEL_UNLOCK": "解放条件",
    "MAP_PROGRESS_DONE": "観測完了",
    "MAP_PROGRESS_NONE": "未観測",
    "MAP_PROGRESS_SIGNAL": "信号を調整中",
    "MAP_REWARD_NOTE": "観測の紋章が星図のこの座標を照らします。",
    "MAP_UNLOCK_NEXT": "ひとつ前の座標を観測したら、新しい信号を待ちましょう。",
    "MAP_CAST_UNKNOWN": "？？？",
    "MAP_JUST_SEEN": "星図の座標が点灯した！",
    "MAP_REFUSED": "いまは観測を始められません。牧場にもどってからもう一度試してください。",
    "NUM_PROLOGUE": "序章",
    "NUM_INTERLUDE": "幕間",
    "NUM_CHAPTER": "第{n}章",
    "NUM_UNKNOWN": "未知の座標",
    "NODE_PROLOGUE_TITLE": "ネットワークの海",
    "NODE_PROLOGUE_SUMMARY": "ネットに残された言葉が見えない海になり、ネットの奥でパートナーの世界として結晶した。裂け目を開く悪意のノイズも、そこで生まれた。",
    "NODE_RESONANCE_TITLE": "はじめての共鳴",
    "NODE_RESONANCE_SUMMARY": "牧場でパートナーと初めて出会った午後。裂け目の調査に出る前に、ナビ役のNAVIからどうしても伝えておきたいことがある。",
    "NODE_C1_TITLE": "はじめての裂け目",
    "NODE_C1_SUMMARY": "静まり返った午後、牧場の端に暗紫色の裂け目が音もなく開いた。そこから漏れてきたのは、誰かがのみ込んだため息のようだった。",
    "NODE_C2_TITLE": "運動場の残響",
    "NODE_C2_SUMMARY": "誰もいないトラックを、ひとつの残響が何周も全力で駆けている。まるで、誰かが名前を呼び止めてくれるのを待っているかのように。",
    "NODE_C3_TITLE": "オアシスの異変",
    "NODE_C3_SUMMARY": "オアシスの水面に、ここにはないはずの空が映る。水の底でノイズがささやいている。",
    "NODE_C4_TITLE": "心核の共鳴",
    "NODE_C4_SUMMARY": "失われた残響がすべて、ひとつの場所を指し示している——パートナーの心核の奥深く、あの子が最初に聞いた声のもとへ。",
    "NODE_BEYOND_TITLE": "未知の信号",
    "NODE_BEYOND_SUMMARY": "星図の端にはさらに遠い座標があるが、信号が弱すぎて今はまだ読めない。",
    "SIGIL_PROLOGUE": "観測の紋章「ネットワークの海」",
    "SIGIL_RESONANCE": "観測の紋章「はじめての共鳴」",
    "SIGIL_C1": "観測の紋章「最初の裂け目」",
    "SIGIL_RESERVED": "お楽しみに",
    "NUM_SIDE": "サイド",
    "MAP_UNLOCK_PREV": "前の章をクリアすると解放されます。",
    "MAP_SIDE_BRANCH": "第{n}章クリア後に解放されるサイドストーリー。"
  },
  "th": {
    "MAP_KICKER": "เฝ้าดูรอยแยก",
    "MAP_TITLE": "แผนที่ดาวสังเกตรอยแยก",
    "MAP_SUBTITLE": "ไล่ตามวงโคจรดาว แล้วเลือกพิกัดเรื่องราวถัดไป",
    "MAP_PROGRESS": "ดูแล้ว {seen} / {total}",
    "MAP_CLOSE": "กลับฟาร์ม",
    "MAP_CLOSE_JOURNEY": "กลับไปหน้าการเดินทาง",
    "MAP_PLAY": "เริ่มบทนี้",
    "MAP_REPLAY": "ดูบทนี้อีกครั้ง",
    "MAP_LOCKED_ACTION": "ยังไม่มีสัญญาณ",
    "MAP_STATUS_CURRENT": "กำลังดำเนินอยู่",
    "MAP_STATUS_SEEN": "ดูแล้ว",
    "MAP_STATUS_OPEN": "เปิดดูได้",
    "MAP_STATUS_LOCKED": "ยังไม่ปลดล็อก",
    "MAP_LABEL_PROGRESS": "ความคืบหน้า",
    "MAP_LABEL_CAST": "ตัวละครในบทนี้",
    "MAP_LABEL_REWARD": "รางวัลผ่านครั้งแรก",
    "MAP_LABEL_UNLOCK": "เงื่อนไขปลดล็อก",
    "MAP_PROGRESS_DONE": "ดูครบแล้ว",
    "MAP_PROGRESS_NONE": "ยังไม่ได้เริ่ม",
    "MAP_PROGRESS_SIGNAL": "กำลังปรับสัญญาณ",
    "MAP_REWARD_NOTE": "ตราสังเกตการณ์จะทำให้พิกัดนี้ส่องสว่างบนแผนที่ดาว",
    "MAP_UNLOCK_NEXT": "จบการเดินทางช่วงก่อนหน้าให้เรียบร้อย แล้วรอให้สัญญาณถัดไปสว่างขึ้น",
    "MAP_CAST_UNKNOWN": "???",
    "MAP_JUST_SEEN": "พิกัดบนแผนที่ดาวสว่างขึ้นแล้ว!",
    "MAP_REFUSED": "ตอนนี้ยังเริ่มสังเกตไม่ได้ กลับไปที่ฟาร์มแล้วลองอีกครั้ง",
    "NUM_PROLOGUE": "บทนำ",
    "NUM_INTERLUDE": "บทแทรก",
    "NUM_CHAPTER": "บทที่ {n}",
    "NUM_UNKNOWN": "พิกัดที่ไม่รู้จัก",
    "NODE_PROLOGUE_TITLE": "ทะเลแห่งสายเน็ต",
    "NODE_PROLOGUE_SUMMARY": "ถ้อยคำของผู้คนที่จมลึกลงไปในสายเน็ตก่อตัวเป็นโลกของคู่หู ขณะเดียวกัน ในเงามืดก็มีสัญญาณรบกวนชั่วร้ายก่อตัวขึ้นจนฉีกมิติออกเป็นรอยแยก",
    "NODE_RESONANCE_TITLE": "เสียงใจที่ตรงกันครั้งแรก",
    "NODE_RESONANCE_SUMMARY": "บ่ายวันแรกที่คุณกับคู่หูได้พบกันในฟาร์ม ก่อนออกไปตามรอยแยก NAVI มีเรื่องสำคัญที่สุดต้องบอกก่อน",
    "NODE_C1_TITLE": "รอยแยกแรก",
    "NODE_C1_SUMMARY": "บ่ายวันหนึ่งที่เงียบสนิท รอยแยกสีม่วงเข้มเปิดออกเงียบ ๆ ที่ชายขอบฟาร์ม เสียงที่เล็ดลอดออกมาเหมือนเสียงถอนใจที่ใครบางคนกลืนเก็บไว้",
    "NODE_C2_TITLE": "เสียงสะท้อนในสนามกีฬา",
    "NODE_C2_SUMMARY": "บนลู่วิ่งที่ว่างเปล่า เสียงสะท้อนหนึ่งวิ่งสุดแรงวนไปทีละรอบ ราวกับเฝ้ารอให้ใครสักคนเรียกชื่อมันเสียที",
    "NODE_C3_TITLE": "โอเอซิสแปรปรวน",
    "NODE_C3_SUMMARY": "ผิวน้ำของโอเอซิสสะท้อนท้องฟ้าที่ไม่ใช่ของที่นี่ และสัญญาณรบกวนกำลังกระซิบอยู่ใต้น้ำ",
    "NODE_C4_TITLE": "แกนหัวใจขานรับ",
    "NODE_C4_SUMMARY": "เสียงสะท้อนที่สูญหายไปทั้งหมดล้วนชี้ไปยังจุดเดียวกัน ลึกที่สุดในแกนหัวใจของคู่หู ที่นั่นมีถ้อยคำแรกที่มันเคยได้ยิน",
    "NODE_BEYOND_TITLE": "สัญญาณที่ไม่รู้จัก",
    "NODE_BEYOND_SUMMARY": "ที่ขอบแผนที่ดาวยังมีพิกัดที่ไกลกว่านี้ แต่สัญญาณอ่อนเกินกว่าจะอ่านได้ในตอนนี้",
    "SIGIL_PROLOGUE": "ตราสังเกตการณ์ “ทะเลแห่งสายเน็ต”",
    "SIGIL_RESONANCE": "ตราสังเกตการณ์ “เสียงใจที่ตรงกันครั้งแรก”",
    "SIGIL_C1": "ตราสังเกตการณ์ “รอยแยกแรก”",
    "SIGIL_RESERVED": "เร็ว ๆ นี้",
    "NUM_SIDE": "เรื่องเสริม",
    "MAP_UNLOCK_PREV": "ผ่านบทก่อนหน้าเพื่อปลดล็อก",
    "MAP_SIDE_BRANCH": "เรื่องเสริมที่เปิดหลังจบบทที่ {n}"
  },
  "vi": {
    "MAP_KICKER": "Quan sát khe nứt",
    "MAP_TITLE": "Bản đồ sao quan sát khe nứt",
    "MAP_SUBTITLE": "Lần theo các pha trên quỹ đạo sao để xác định tọa độ tiếp theo của câu chuyện.",
    "MAP_PROGRESS": "Đã quan sát {seen} / {total}",
    "MAP_CLOSE": "Về trang trại",
    "MAP_CLOSE_JOURNEY": "Về Hành trình",
    "MAP_PLAY": "Mở chương",
    "MAP_REPLAY": "Xem lại chương",
    "MAP_LOCKED_ACTION": "Chưa có tín hiệu",
    "MAP_STATUS_CURRENT": "Đang diễn ra",
    "MAP_STATUS_SEEN": "Đã quan sát",
    "MAP_STATUS_OPEN": "Có thể quan sát",
    "MAP_STATUS_LOCKED": "Chưa mở khóa",
    "MAP_LABEL_PROGRESS": "Tiến độ quan sát",
    "MAP_LABEL_CAST": "Nhân vật xuất hiện",
    "MAP_LABEL_REWARD": "Thưởng hoàn thành lần đầu",
    "MAP_LABEL_UNLOCK": "Điều kiện mở khóa",
    "MAP_PROGRESS_DONE": "Đã quan sát xong",
    "MAP_PROGRESS_NONE": "Chưa quan sát",
    "MAP_PROGRESS_SIGNAL": "Đang hiệu chỉnh tín hiệu",
    "MAP_REWARD_NOTE": "Ấn quan sát sẽ thắp sáng tọa độ này trên bản đồ sao.",
    "MAP_UNLOCK_NEXT": "Hoàn thành chặng trước rồi chờ tín hiệu tiếp theo sáng lên nhé.",
    "MAP_CAST_UNKNOWN": "???",
    "MAP_JUST_SEEN": "Tọa độ trên bản đồ sao đã sáng lên!",
    "MAP_REFUSED": "Hiện chưa thể bắt đầu quan sát. Hãy quay về trang trại rồi thử lại.",
    "NUM_PROLOGUE": "Mở đầu",
    "NUM_INTERLUDE": "Chương xen kẽ",
    "NUM_CHAPTER": "Chương {n}",
    "NUM_UNKNOWN": "Tọa độ chưa biết",
    "NODE_PROLOGUE_TITLE": "Biển dây mạng",
    "NODE_PROLOGUE_SUMMARY": "Những lời của con người chìm sâu vào lòng dây mạng, kết tụ thành thế giới của các bạn đồng hành. Trong bóng tối, chúng cũng nuôi dưỡng thứ Nhiễu đầy ác ý có thể xé toạc không gian.",
    "NODE_RESONANCE_TITLE": "Lần cộng hưởng đầu tiên",
    "NODE_RESONANCE_SUMMARY": "Buổi chiều bạn và bạn đồng hành gặp nhau lần đầu ở trang trại. Trước khi đi điều tra khe nứt, NAVI có một điều quan trọng cần dặn bạn.",
    "NODE_C1_TITLE": "Khe nứt đầu tiên",
    "NODE_C1_SUMMARY": "Một buổi chiều yên ắng, một khe nứt tím sẫm lặng lẽ hé mở ở rìa trang trại. Thứ rò ra từ bên trong như tiếng thở dài ai đó đã nuốt vào lòng.",
    "NODE_C2_TITLE": "Tiếng vọng trên sân vận động",
    "NODE_C2_SUMMARY": "Trên đường chạy vắng tanh, một tiếng vọng cứ lao đi hết vòng này đến vòng khác, như chờ mãi một ai đó cất tiếng gọi tên mình.",
    "NODE_C3_TITLE": "Hiện tượng lạ ở ốc đảo",
    "NODE_C3_SUMMARY": "Mặt nước trong veo bỗng phản chiếu sắc trời của một thế giới khác. Dưới những gợn sóng, từng đợt Nhiễu khe khẽ thì thầm.",
    "NODE_C4_TITLE": "Cộng hưởng lõi tim",
    "NODE_C4_SUMMARY": "Mọi tiếng vọng đều dẫn về lõi tim của bạn đồng hành, nơi cất giữ giọng nói đầu tiên nó từng nghe thấy.",
    "NODE_BEYOND_TITLE": "Tín hiệu chưa biết",
    "NODE_BEYOND_SUMMARY": "Ở rìa bản đồ sao còn những tọa độ xa hơn, nhưng tín hiệu quá yếu để đọc được lúc này.",
    "SIGIL_PROLOGUE": "Ấn quan sát “Biển dây mạng”",
    "SIGIL_RESONANCE": "Ấn quan sát “Lần cộng hưởng đầu tiên”",
    "SIGIL_C1": "Ấn quan sát “Khe nứt đầu tiên”",
    "SIGIL_RESERVED": "Sắp công bố",
    "NUM_SIDE": "Truyện phụ",
    "MAP_UNLOCK_PREV": "Hoàn thành chương trước để mở khóa.",
    "MAP_SIDE_BRANCH": "Truyện phụ mở sau khi hoàn thành chương {n}."
  }
}));

/** Copy for a chart key in a locale, falling back to zh-Hant, with {n}/{seen}/{total} filled. */
export function storyRiftMapText(key, locale = "zh-Hant", params = {}) {
  const table = STORY_RIFT_MAP_COPY[locale] ?? STORY_RIFT_MAP_COPY["zh-Hant"];
  const raw = table[key] ?? STORY_RIFT_MAP_COPY["zh-Hant"][key];
  if (typeof raw !== "string") return null;
  return raw.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(params, name) ? String(params[name]) : match);
}

/**
 * Each node's state from what was watched: a node is `seen` once its chapter
 * was watched or skipped (`isSeen(node)`); the first playable node not yet
 * seen is `current`; other playable nodes are `open`; a reserved coordinate
 * is `locked`.
 */
export function storyRiftMapStates(isSeen = () => false, nodes = STORY_RIFT_MAP_NODES, vnStateOf = () => "locked") {
  let current = null;
  return Object.freeze(nodes.map(node => {
    // A story-theater chapter: cleared -> seen; open -> current (the first) or open; else locked.
    if (node.vnChapterId) {
      const vn = vnStateOf(node);
      if (vn === "cleared") return Object.freeze({ id: node.id, state: "seen" });
      if (vn !== "open") return Object.freeze({ id: node.id, state: "locked" });
      if (current === null && node.kind !== "side") { current = node.id; return Object.freeze({ id: node.id, state: "current" }); }
      return Object.freeze({ id: node.id, state: "open" });
    }
    if (!node.chapterId) return Object.freeze({ id: node.id, state: "locked" });
    if (isSeen(node)) return Object.freeze({ id: node.id, state: "seen" });
    if (current === null) { current = node.id; return Object.freeze({ id: node.id, state: "current" }); }
    return Object.freeze({ id: node.id, state: "open" });
  }));
}

/** The node a chapter plays from. */
export function storyRiftMapNodeForChapter(chapterId, nodes = STORY_RIFT_MAP_NODES) {
  return nodes.find(node => node.chapterId === chapterId) ?? null;
}
