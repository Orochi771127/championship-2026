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
export const STORY_RIFT_CHAPTER_IDS = Object.freeze(["prologue","first-resonance","chapter1-first-rift"]);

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
  },
  "chapter1-first-rift": {
    titleKey: "TITLE_CHAPTER1",
    beats: [
      {"type":"line","speaker":"narrator","motion":"idle-breathe","key":"C1_NARR_OPEN"},
      {"type":"rift","state":"open","anchor":"edge-left"},
      {"type":"camera","target":"rift","zoom":1.3,"ms":900},
      {"type":"spotlight","on":true,"target":"rift"},
      {"type":"echoes","keys":["C1_ECHO_1","C1_ECHO_2","C1_ECHO_3"]},
      {"type":"line","speaker":"echo","motion":"noise-glitch","key":"C1_ECHO_VOICE"},
      {"type":"actor","who":"partner","action":"face","toward":"rift"},
      {"type":"emote","who":"partner","glyph":"!"},
      {"type":"actor","who":"partner","action":"attack","toward":"rift"},
      {"type":"line","speaker":"partner","motion":"talk-bounce","key":"C1_PARTNER_GROWL"},
      {"type":"line","speaker":"aichan","motion":"shock-shake","key":"C1_NAVI_ALARM"},
      {"type":"line","speaker":"aichan","motion":"nod","key":"C1_NAVI_EXPLAIN"},
      {"type":"choice","key":"C1_CHOICE_PROMPT","options":[{"key":"C1_OPT_REACH","next":"reach"},{"key":"C1_OPT_GUARD","next":"guard"}]},
      {"type":"line","speaker":"partner","motion":"idle-breathe","key":"C1_REACH_PARTNER","label":"reach"},
      {"type":"line","speaker":"aichan","motion":"nod","key":"C1_REACH_NAVI"},
      {"type":"jump","next":"rejoin"},
      {"type":"line","speaker":"partner","motion":"talk-bounce","key":"C1_GUARD_PARTNER","label":"guard"},
      {"type":"line","speaker":"aichan","motion":"talk-bounce","key":"C1_GUARD_NAVI"},
      {"type":"wait","ms":400,"label":"rejoin"},
      {"type":"rift","state":"pulse","anchor":"edge-left"},
      {"type":"line","speaker":"echo","motion":"silhouette","key":"C1_ECHO_FADE"},
      {"type":"rift","state":"close","anchor":"edge-left"},
      {"type":"spotlight","on":false,"target":"rift"},
      {"type":"camera","target":"center","zoom":1,"ms":800},
      {"type":"line","speaker":"aichan","motion":"talk-bounce","key":"C1_NAVI_DIRECT"},
      {"type":"line","speaker":"partner","motion":"talk-bounce","key":"C1_PARTNER_READY"},
      {"type":"line","speaker":"narrator","motion":"idle-breathe","key":"C1_NARR_CLOSE"},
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
    "TITLE_CHAPTER1": "第一章：初遇裂縫",
    "PRO_T1_SEA": "那天，你在手機上看上屆比賽的重播。小滿被龍尾巴掃倒了。",
    "PRO_T2_WORLD": "牠的馴獸師伸出手，牠敲了兩下。那是他們的暗號。",
    "PRO_T3_NOISE": "雜訊害牠連自己的名字都忘了。",
    "PRO_T4_INVITE": "{tamer}也好想參加。協會送來一顆蛋，敲一下，{partner}就回敲兩下。",
    "FR_PARTNER_HELLO": "{tamer}！{tamer}！你終於來啦！",
    "FR_NAVI_WELCOME": "這裡就是你們的牧場。{partner}從早上就守在門口。",
    "FR_NAVI_BEFORE": "牠在你手心敲了兩下耶！還記得你們的暗號吧？",
    "FR_NAVI_FEED": "下次換你回敲兩下吧！",
    "C1_NARR_OPEN": "牧場的午後靜悄悄的。安靜得……連風吹過草葉的聲音都突然斷了。",
    "C1_ECHO_1": "只要贏過別人就好了吧…",
    "C1_ECHO_2": "為什麼沒有人看見我…",
    "C1_ECHO_3": "明明我也很努力了啊…",
    "C1_ECHO_VOICE": "……沒人看我一眼。要是拿了冠軍，就會有人記住我了嗎……",
    "C1_PARTNER_GROWL": "嗚……！站後面！那股聲音聽起來好痛、好難過……",
    "C1_NAVI_ALARM": "雜訊！{tamer}，退後一點！",
    "C1_NAVI_EXPLAIN": "那是一直沒人回的話。積太久，就會裂開。",
    "C1_CHOICE_PROMPT": "裂縫裡細碎的哭聲還沒停。你打算怎麼做？",
    "C1_OPT_REACH": "朝那道發抖的聲音伸出手",
    "C1_OPT_GUARD": "和 {partner} 並肩戒備",
    "C1_REACH_PARTNER": "……不抖了。{partner} 也在旁邊。我們陪你把話說完。",
    "C1_REACH_NAVI": "波形……安靜下來了。{tamer}，你剛剛回話了呢。",
    "C1_GUARD_PARTNER": "{tamer} 退後，{partner} 頂在前面！誰都別想越過這條線！",
    "C1_GUARD_NAVI": "好判斷。{partner}擋在前面，雜訊碰不到你。",
    "C1_ECHO_FADE": "……真的，有人在聽嗎……",
    "C1_NAVI_DIRECT": "裂縫先縮回去了。源頭還在野外，我們慢慢找。",
    "C1_PARTNER_READY": "走吧，{tamer}！順著風，我們把那個聲音找回來！",
    "C1_NARR_CLOSE": "紫色的裂縫慢慢合上。你知道，它不會只開這一次。"
  },
  "en": {
    "SPEAKER_AICHAN": "Ai-chan",
    "SPEAKER_NAVI": "Tournament Guide NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "Noise Echo",
    "SPEAKER_NARRATOR": "Narrator",
    "TITLE_PROLOGUE": "Prologue: Tap, Tap",
    "TITLE_FIRST_RESONANCE": "First Resonance",
    "TITLE_CHAPTER1": "Chapter 1: The First Rift",
    "PRO_T1_SEA": "You watched a replay of the last tournament on your phone that day. The dragon's tail knocked Manny down.",
    "PRO_T2_WORLD": "Its tamer held out a hand. It tapped twice. That was their secret signal.",
    "PRO_T3_NOISE": "The Noise made it forget its own name.",
    "PRO_T4_INVITE": "{tamer} wanted to enter too. The Association sent an egg. One tap, and {partner} tapped back twice.",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! You came!",
    "FR_NAVI_WELCOME": "This is your ranch. {partner} has been waiting at the gate since morning.",
    "FR_NAVI_BEFORE": "It tapped your palm twice! You remember your secret signal, right?",
    "FR_NAVI_FEED": "Next time, you tap back twice!",
    "C1_NARR_OPEN": "Afternoon settles quietly over the ranch. So quiet... even the breeze through the grass suddenly cuts off.",
    "C1_ECHO_1": "As long as I win, it'll all be okay, right...",
    "C1_ECHO_2": "Why does nobody see me...",
    "C1_ECHO_3": "I tried so hard too...",
    "C1_ECHO_VOICE": "...Nobody even looks my way. If I take the trophy, will someone finally remember me...?",
    "C1_PARTNER_GROWL": "Grr—! Get behind me! That voice... it sounds so hurt, so lonely...",
    "C1_NAVI_ALARM": "Noise! {tamer}, step back!",
    "C1_NAVI_EXPLAIN": "Those are words no one ever answered. Left too long, they crack open.",
    "C1_CHOICE_PROMPT": "The trembling sobs inside the rift won't stop. What do you do?",
    "C1_OPT_REACH": "Reach toward the trembling voice",
    "C1_OPT_GUARD": "Stand guard beside {partner}",
    "C1_REACH_PARTNER": "...No more shaking. {partner} is right here too. We'll stay till you say it all.",
    "C1_REACH_NAVI": "The waveform... went quiet. {tamer}, you answered it.",
    "C1_GUARD_PARTNER": "{tamer}, stay back — {partner}'s got the front! Nothing gets past this line!",
    "C1_GUARD_NAVI": "Good call. With {partner} in front, the Noise can't reach you.",
    "C1_ECHO_FADE": "...Wait — is someone really listening...?",
    "C1_NAVI_DIRECT": "The rift has pulled back for now. Its source is still out in the wild. We'll find it, step by step.",
    "C1_PARTNER_READY": "Come on, {tamer}! Let's follow the wind and bring that voice home!",
    "C1_NARR_CLOSE": "The violet crack slowly closed. You knew it would open again."
  },
  "ja": {
    "SPEAKER_AICHAN": "アイちゃん",
    "SPEAKER_NAVI": "大会ナビ NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "ノイズの残響",
    "SPEAKER_NARRATOR": "ナレーション",
    "TITLE_PROLOGUE": "序章：トン、トン",
    "TITLE_FIRST_RESONANCE": "はじめての共鳴",
    "TITLE_CHAPTER1": "第一章：はじめての裂け目",
    "PRO_T1_SEA": "あの日、あなたはスマホで前回大会のリプレイを見ていた。シャオマンが竜のしっぽに倒された。",
    "PRO_T2_WORLD": "テイマーが手を出すとシャオマンがトントン。ふたりの合図。",
    "PRO_T3_NOISE": "ノイズのせいで、自分の名前まで忘れてしまった。",
    "PRO_T4_INVITE": "{tamer}も出てみたくなった。協会から届いたタマゴを一回たたくと、{partner}が二回たたき返してきた。",
    "FR_PARTNER_HELLO": "{tamer}！{tamer}！来てくれた！",
    "FR_NAVI_WELCOME": "ここがあなたたちの牧場。{partner}は朝からずっと門の前で待ってたよ。",
    "FR_NAVI_BEFORE": "手のひらを二回たたいたよ！ふたりの合図、覚えてるよね？",
    "FR_NAVI_FEED": "今度は二回たたき返してあげて！",
    "C1_NARR_OPEN": "午後の牧場は静まり返っていた。あまりにも静かで……草の葉を揺らす風の音さえ、ふっと途絶えた。",
    "C1_ECHO_1": "勝てばいいんでしょ…",
    "C1_ECHO_2": "どうして誰も見てくれないの…",
    "C1_ECHO_3": "私だって頑張ったのに…",
    "C1_ECHO_VOICE": "……誰も私を見てくれない。優勝したら、誰かが私のことを覚えていてくれるのかな……",
    "C1_PARTNER_GROWL": "うぅ——！さがって！あの声…すごく、かなしい…",
    "C1_NAVI_ALARM": "ノイズ！{tamer}、下がって！",
    "C1_NAVI_EXPLAIN": "あれは、ずっと返事をもらえなかった言葉。たまりすぎると、裂けちゃうの。",
    "C1_CHOICE_PROMPT": "裂け目の中から、まだかすかなすすり泣きが聞こえる。どうする？",
    "C1_OPT_REACH": "震える声のほうへ手を伸ばす",
    "C1_OPT_GUARD": "{partner}と一緒に身構える",
    "C1_REACH_PARTNER": "……もう、ふるえてないね。{partner}もそばにいるよ。話し終わるまで、ちゃんと聞いてるからね。",
    "C1_REACH_NAVI": "波形が……静かになった。{tamer}、今、返事をしたんだね。",
    "C1_GUARD_PARTNER": "{tamer}はうしろ、{partner}はまえ！だれも通さない！",
    "C1_GUARD_NAVI": "いい判断。{partner}が前にいれば、ノイズはあなたに届かない。",
    "C1_ECHO_FADE": "…誰か聞いてる…？",
    "C1_NAVI_DIRECT": "裂け目はいったん引っ込んだ。でも元はまだ野外にある。ゆっくり探そう。",
    "C1_PARTNER_READY": "行こう、{tamer}！あの声をさがしに！",
    "C1_NARR_CLOSE": "紫の裂け目がゆっくり閉じた。これで終わりじゃないって、分かってた。"
  },
  "th": {
    "SPEAKER_AICHAN": "ไอจัง",
    "SPEAKER_NAVI": "ไกด์การแข่งขัน NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "เสียงสะท้อนแห่งสัญญาณรบกวน",
    "SPEAKER_NARRATOR": "ผู้บรรยาย",
    "TITLE_PROLOGUE": "บทนำ: ก๊อก ก๊อก",
    "TITLE_FIRST_RESONANCE": "เสียงใจที่ตรงกันครั้งแรก",
    "TITLE_CHAPTER1": "บทที่ 1: รอยแยกแรก",
    "PRO_T1_SEA": "วันนั้น คุณดูรีเพลย์การแข่งครั้งก่อนบนมือถือ เสี่ยวหม่านโดนหางมังกรฟาดจนล้ม",
    "PRO_T2_WORLD": "เทมเมอร์ของมันยื่นมือออกมา มันเคาะสองครั้ง นั่นคือรหัสลับของพวกเขา",
    "PRO_T3_NOISE": "สัญญาณรบกวนทำให้มันลืมแม้แต่ชื่อตัวเอง",
    "PRO_T4_INVITE": "{tamer} ก็อยากลงแข่งบ้าง สมาคมส่งไข่มาให้ พอเคาะหนึ่งครั้ง {partner} ก็เคาะกลับมาสองครั้ง",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! มาสักทีนะ!",
    "FR_NAVI_WELCOME": "ที่นี่คือฟาร์มของพวกคุณ {partner} รออยู่หน้าประตูตั้งแต่เช้าแล้ว",
    "FR_NAVI_BEFORE": "มันเคาะฝ่ามือคุณสองครั้งแน่ะ! ยังจำรหัสลับของทั้งคู่ได้ไหม?",
    "FR_NAVI_FEED": "คราวหน้าคุณเคาะกลับสองครั้งบ้างนะ!",
    "C1_NARR_OPEN": "บ่ายวันนั้นในฟาร์มเงียบสงบ เงียบจน… แม้แต่เสียงลมพัดใบหญ้าก็หายไปเฉย ๆ",
    "C1_ECHO_1": "แค่ชนะคนอื่นก็พอแล้วใช่ไหม…",
    "C1_ECHO_2": "ทำไมไม่มีใครมองเห็นฉัน…",
    "C1_ECHO_3": "ฉันก็พยายามแล้วนะ…",
    "C1_ECHO_VOICE": "…ไม่มีใครเหลียวมองฉันเลย ถ้าฉันได้เป็นแชมป์ จะมีใครจดจำฉันได้บ้างไหม…",
    "C1_PARTNER_GROWL": "อึก…! หลบมาข้างหลังฉันก่อน! เสียงนั้น… ฟังดูเจ็บปวดแล้วก็เศร้ามากเลย…",
    "C1_NAVI_ALARM": "สัญญาณรบกวน! {tamer} ถอยออกมาก่อน!",
    "C1_NAVI_EXPLAIN": "นั่นคือคำพูดที่ไม่เคยมีใครตอบ ถ้าสะสมนานเกินไป มันจะแตกออก",
    "C1_CHOICE_PROMPT": "เสียงสะอื้นเบา ๆ ในรอยแยกยังไม่หยุด คุณจะทำยังไง?",
    "C1_OPT_REACH": "ยื่นมือออกไปหาเสียงนั้น",
    "C1_OPT_GUARD": "ตั้งรับไปพร้อมกับ {partner}",
    "C1_REACH_PARTNER": "…ไม่สั่นแล้วนะ {partner} ก็อยู่ตรงนี้ด้วย พวกเราจะอยู่ฟังจนเธอพูดจบเอง",
    "C1_REACH_NAVI": "คลื่น……สงบลงแล้ว {tamer} คุณเพิ่งตอบมันไปนี่นา",
    "C1_GUARD_PARTNER": "{tamer} อยู่ข้างหลัง {partner} อยู่ข้างหน้า! ห้ามใครผ่านมา!",
    "C1_GUARD_NAVI": "ตัดสินใจได้ดี มี {partner} ยืนขวางอยู่ สัญญาณรบกวนแตะคุณไม่ได้",
    "C1_ECHO_FADE": "…มีใครฟังอยู่ไหม…",
    "C1_NAVI_DIRECT": "รอยแยกหดกลับไปก่อนแล้ว แต่ต้นตอยังอยู่ในป่า ค่อย ๆ ตามหากันนะ",
    "C1_PARTNER_READY": "ไปกันเถอะ {tamer}! ไปตามหาเสียงนั้นกัน!",
    "C1_NARR_CLOSE": "รอยแยกสีม่วงค่อย ๆ ปิดลง คุณรู้ดีว่ามันจะเปิดอีก"
  },
  "vi": {
    "SPEAKER_AICHAN": "Ai-chan",
    "SPEAKER_NAVI": "Hướng dẫn giải đấu NAVI",
    "SPEAKER_PARTNER": "{partner}",
    "SPEAKER_ECHO": "Dư âm Nhiễu",
    "SPEAKER_NARRATOR": "Người dẫn chuyện",
    "TITLE_PROLOGUE": "Mở đầu: Cốc, cốc",
    "TITLE_FIRST_RESONANCE": "Lần cộng hưởng đầu tiên",
    "TITLE_CHAPTER1": "Chương 1: Khe nứt đầu tiên",
    "PRO_T1_SEA": "Hôm đó, bạn xem lại giải đấu lần trước trên điện thoại. Tiểu Mãn bị đuôi rồng quật ngã.",
    "PRO_T2_WORLD": "Tamer của nó chìa tay ra, nó gõ hai cái. Đó là ám hiệu của họ.",
    "PRO_T3_NOISE": "Nhiễu làm nó quên cả tên mình.",
    "PRO_T4_INVITE": "{tamer} cũng muốn tham gia. Hiệp hội gửi tới một quả trứng. Gõ một cái, {partner} gõ lại hai cái.",
    "FR_PARTNER_HELLO": "{tamer}! {tamer}! Bạn đến rồi!",
    "FR_NAVI_WELCOME": "Đây là nông trại của hai bạn. {partner} đã đợi ở cổng từ sáng.",
    "FR_NAVI_BEFORE": "Nó gõ hai cái vào lòng bàn tay bạn kìa! Còn nhớ ám hiệu của hai bạn chứ?",
    "FR_NAVI_FEED": "Lần sau đến lượt bạn gõ lại hai cái nhé!",
    "C1_NARR_OPEN": "Buổi chiều ở trang trại thật yên tĩnh. Yên tĩnh đến mức… cả tiếng gió lướt qua lá cỏ cũng đột ngột im bặt.",
    "C1_ECHO_1": "Chỉ cần thắng người khác là được, phải không…",
    "C1_ECHO_2": "Sao chẳng ai nhìn thấy tôi…",
    "C1_ECHO_3": "Tôi cũng đã cố gắng lắm rồi mà…",
    "C1_ECHO_VOICE": "…Chẳng ai thèm nhìn tôi lấy một lần. Nếu tôi giành chức vô địch, liệu có ai nhớ đến tôi không…",
    "C1_PARTNER_GROWL": "Ư…! Đứng sau mình đi! Giọng nói ấy… nghe đau đớn quá, buồn quá…",
    "C1_NAVI_ALARM": "Nhiễu kìa! {tamer}, lùi lại!",
    "C1_NAVI_EXPLAIN": "Đó là những lời chưa từng có ai đáp. Dồn lâu quá, chúng sẽ nứt ra.",
    "C1_CHOICE_PROMPT": "Tiếng thút thít trong khe nứt vẫn chưa dứt. Bạn định làm gì?",
    "C1_OPT_REACH": "Đưa tay về phía giọng nói run rẩy ấy",
    "C1_OPT_GUARD": "Sát cánh cùng {partner} đề phòng bất trắc",
    "C1_REACH_PARTNER": "…Nó hết run rồi. Có {partner} ở đây nữa. Bọn mình sẽ ở lại nghe bạn nói hết.",
    "C1_REACH_NAVI": "Sóng… lặng xuống rồi. {tamer}, bạn vừa đáp lời nó đấy.",
    "C1_GUARD_PARTNER": "{tamer} ở sau, {partner} ở trước! Không ai được qua đây!",
    "C1_GUARD_NAVI": "Quyết định hay lắm. Có {partner} chắn phía trước, Nhiễu không chạm được bạn.",
    "C1_ECHO_FADE": "…có ai đang nghe không…",
    "C1_NAVI_DIRECT": "Vết nứt tạm rút rồi. Nguồn gốc vẫn ở ngoài hoang dã. Mình cứ từ từ tìm.",
    "C1_PARTNER_READY": "Đi thôi, {tamer}! Đi tìm giọng nói đó!",
    "C1_NARR_CLOSE": "Vết nứt tím từ từ khép lại. Bạn biết nó sẽ còn mở ra nữa."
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
