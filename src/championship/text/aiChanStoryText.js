// New Game opening story and Ai-chan guide copy.
//
// PROVENANCE
// - Owner 2026-12-18 「可以重寫開場」, then, after seeing it play: the creatures in the film are not the
//   player's partner (「真正屬於你的搭檔是後面給的那一顆蛋」) and Ai-chan calls by phone, so there is no door.
//   The story is now somebody else's match, watched as a replay on your phone; the Association calls; your
//   own egg answers you. Owner 2026-12-19: the tapping is simply 「啊！那是他們的暗號！」 (never explain
//   what it means; the two taps are heard and drawn, not written in the line), and every line must be something a person would say out loud.
// - Owner, same day: the photos and wishes people left online slowly gathered into a WORLD
//   (「世界而不是長成拍檔」). Partners live in it; they do not grow out of photos.
// - 「歡迎回來」 is a slip Ai-chan does not explain; part three pays it off.
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const COPY = withHans({
 'zh-Hant': {
  name: '愛醬', player: '你', forms: {cat: '小貓', catgirl: '貓娘'},
  speakers: {commentator: '主播', phone: '手機'},
  sections: {replay: '上屆重播', river: '河邊', call: '視訊通話', world: '那個世界', entry: '報名表'},
  scene: {knock: '叩', tag: '重播', title: '上屆拍檔錦標賽', round: '決勝局', nick: '小滿', wins: '小滿　勝', wish: '我也想參加！', caller: '拍檔協會', ringing: '視訊來電', desk: '接待員　愛醬'},
  lines: {
   'replay-hit': '尾巴掃中了！\n小滿，快站起來！',
   'replay-lost': '全場都在喊小滿！\n咦？牠在找誰？',
   'replay-noise': '糟了，是雜訊！\n小滿連自己的名字都忘了！',
   'replay-tap': '啊！那是他們的暗號！',
   'replay-win': '小滿站起來了！躲開了！反擊！\n贏了！小滿贏了！',
   'river-wish': '拍檔錦標賽，四年才一次。\n我也好想參加！',
   'river-ring': '拍檔協會　視訊來電',
   'call-cat': '咦？我的拍檔是一隻貓？',
   'call-desk': '不是啦！我是接待員，叫愛醬。\n不過你要養我也可以，我很會吃喔。',
   'call-form': '這樣呢？\n你比較喜歡哪個？',
   'call-welcome': '歡迎回來！\n……啊，不對，你是第一次來。',
   'call-partner': '那我的拍檔在哪裡？',
   'world-gather': '大家留在網路上的照片啊，\n還有偷偷許的願望……',
   'world-born': '一點一點聚在一起，\n就變成了這個世界！',
   'world-egg': '看到那些蛋了嗎？\n你的拍檔，就在其中一顆裡面喔。',
   'call-entry': '報名表寄給你了，先寫你的名字。\n拍檔那格空著，牠會自己簽。'
  },
  answer: '接聽',
  choose: {catgirl: '現在這樣很好看', cat: '小貓比較可愛'},
  previous: '上一頁', replay: '從頭重看', resumed: '已接續上次看到的地方。',
  backdropFailed: '背景影像暫時載入失敗，不過故事依然能順暢閱讀。',
  guideAppearance: '愛醬外觀', guideAppearanceHint: '小貓與貓娘都是同一位愛醬，隨時可自由切換。',
  portraitLabel: '愛醬（{form}）'
 },
 en: {
  name: 'Ai-chan', player: 'You', forms: {cat: 'Kitten', catgirl: 'Cat girl'},
  speakers: {commentator: 'Commentator', phone: 'Phone'},
  sections: {replay: 'Last Tournament', river: 'By the River', call: 'Video Call', world: 'That World', entry: 'Entry Form'},
  scene: {knock: 'Tap', tag: 'REPLAY', title: 'Last Partner Tournament', round: 'Final round', nick: 'Manny', wins: 'MANNY WINS', wish: 'I want in too!', caller: 'Partner Association', ringing: 'Video call', desk: 'Ai-chan, reception'},
  lines: {
   'replay-hit': 'That tail hit hard!\nCome on, Manny, get up!',
   'replay-lost': 'The crowd\'s chanting\nManny\'s name!\nWho\'s it looking for?',
   'replay-noise': 'Oh no, it\'s the Noise!\nManny can\'t even remember its own name!',
   'replay-tap': 'Oh! That\'s their secret signal!',
   'replay-win': 'Manny\'s up! Dodges! Hits back!\nThat\'s it! Manny wins!',
   'river-wish': 'The Partner Tournament…\nOnce every four years.\nI want in too!',
   'river-ring': 'Partner Association\nIncoming video call',
   'call-cat': 'Wait, my partner is a cat?',
   'call-desk': 'Nope! I\'m Ai-chan.\nI work the front desk.\nYou can keep me,\nbut I eat a lot!',
   'call-form': 'How about this?\nWhich one do you like better?',
   'call-welcome': 'Welcome back!\n…Oh, wait. It\'s your first time here.',
   'call-partner': 'So where\'s my partner?',
   'world-gather': 'Those photos people post online,\nand the wishes they make in secret…',
   'world-born': 'Little by little, they came together\nand became this world!',
   'world-egg': 'See those eggs over there?\nYour partner\'s inside one of them.',
   'call-entry': 'I sent the entry form!\nWrite your name first.\nLeave “Partner” blank\nfor them to sign!'
  },
  answer: 'Answer',
  choose: {catgirl: 'This one looks great', cat: 'The kitten\'s cuter'},
  previous: 'Previous', replay: 'Replay', resumed: 'Picked up right where you left off.',
  backdropFailed: 'The backdrop video hit a snag, but you can read the story without missing a beat.',
  guideAppearance: 'Ai-chan Appearance', guideAppearanceHint: 'Kitten or cat girl, she\'s the same Ai-chan. Switch anytime.',
  portraitLabel: 'Ai-chan ({form})'
 },
 ja: {
  name: 'アイちゃん', player: 'あなた', forms: {cat: '子猫', catgirl: '猫娘'},
  speakers: {commentator: '実況', phone: 'スマホ'},
  sections: {replay: '前回大会', river: '川辺', call: 'ビデオ通話', world: 'あの世界', entry: 'エントリー用紙'},
  scene: {knock: 'トン', tag: 'リプレイ', title: '前回のパートナートーナメント', round: '決勝', nick: 'シャオマン', wins: 'シャオマン　勝利', wish: 'わたしも出たい！', caller: 'パートナー協会', ringing: 'ビデオ通話', desk: '受付　アイちゃん'},
  lines: {
   'replay-hit': 'しっぽが直撃！\nシャオマン、立ってくれ！',
   'replay-lost': '場内はシャオマンコール！\nあれ？誰を探してるんだ？',
   'replay-noise': 'まずい、ノイズだ！\n自分の名前まで忘れてる！',
   'replay-tap': 'あっ！ふたりの合図だ！',
   'replay-win': '立った！よけた！反撃だ！\n勝ったのはシャオマン！',
   'river-wish': 'パートナートーナメント、\n四年に一度か。\nわたしも出たい！',
   'river-ring': 'パートナー協会\nビデオ通話の着信',
   'call-cat': 'えっ？パートナーって、ネコなの？',
   'call-desk': 'ちがうよ！\n受付のアイちゃんだよ。\n飼ってくれてもいいけど、\nいっぱい食べるよ？',
   'call-form': 'じゃあ、これは？\nどっちが好き？',
   'call-welcome': 'おかえりなさい！\n……あ、ちがった。はじめて来たんだよね。',
   'call-partner': 'じゃあ、パートナーはどこにいるの？',
   'world-gather': 'ネットに残した写真や、\nみんながこっそり\n願ったことがね……',
   'world-born': 'ちょっとずつ集まって、\nこの世界になったんだよ！',
   'world-egg': 'あのタマゴ、見える？\nキミのパートナーは\nどれかの中にいるよ！',
   'call-entry': '用紙、送ったよ！\nまずはキミの名前から。\nパートナー欄は空けてね。\n本人がサインするから！'
  },
  answer: '出る',
  choose: {catgirl: '今のままがいい', cat: '子猫のほうがかわいい'},
  previous: '前へ', replay: '最初から見る', resumed: '前回の続きから再開したよ。',
  backdropFailed: '背景ムービーの読み込みに失敗しちゃったけど、物語はこのまま読めるよ。',
  guideAppearance: 'アイちゃんの姿', guideAppearanceHint: '子猫でも猫娘でも同じアイちゃん。いつでも自由に切り替えられます。',
  portraitLabel: 'アイちゃん（{form}）'
 },
 th: {
  name: 'ไอจัง', player: 'คุณ', forms: {cat: 'ลูกแมว', catgirl: 'สาวน้อยหูแมว'},
  speakers: {commentator: 'ผู้บรรยาย', phone: 'มือถือ'},
  sections: {replay: 'รีเพลย์ครั้งก่อน', river: 'ริมแม่น้ำ', call: 'วิดีโอคอล', world: 'โลกใบนั้น', entry: 'ใบสมัคร'},
  scene: {knock: 'ก๊อก', tag: 'รีเพลย์', title: 'ทัวร์นาเมนต์พาร์ตเนอร์ครั้งก่อน', round: 'รอบตัดสิน', nick: 'เสี่ยวหม่าน', wins: 'เสี่ยวหม่าน ชนะ', wish: 'อยากลงแข่งบ้าง!', caller: 'สมาคมพาร์ตเนอร์', ringing: 'วิดีโอคอลเข้า', desk: 'ไอจัง ฝ่ายต้อนรับ'},
  lines: {
   'replay-hit': 'หางฟาดเข้าเต็ม ๆ!\nเสี่ยวหม่าน รีบลุกเร็ว!',
   'replay-lost': 'ทั้งสนามกำลังเรียกชื่อเสี่ยวหม่าน!\nเอ๊ะ? มันมองหาใครอยู่?',
   'replay-noise': 'แย่แล้ว สัญญาณรบกวน!\nเสี่ยวหม่านลืมแม้แต่ชื่อตัวเอง!',
   'replay-tap': 'อ๊ะ! รหัสลับของทั้งคู่นี่!',
   'replay-win': 'เสี่ยวหม่านลุกแล้ว!\nหลบได้! สวนกลับ!\nชนะแล้ว! เสี่ยวหม่านชนะแล้ว!',
   'river-wish': 'ทัวร์นาเมนต์พาร์ตเนอร์\nสี่ปีถึงจะมีสักครั้ง\nอยากลงแข่งบ้างจัง!',
   'river-ring': 'สมาคมพาร์ตเนอร์\nวิดีโอคอลเข้า',
   'call-cat': 'เอ๊ะ? คู่หูของฉันเป็นแมวเหรอ?',
   'call-desk': 'ไม่ใช่สิ! ฉันชื่อไอจัง\nอยู่ฝ่ายต้อนรับน่ะ\nเลี้ยงฉันก็ได้นะ\nแต่กินจุสุด ๆ!',
   'call-form': 'แล้วแบบนี้ล่ะ?\nชอบแบบไหนมากกว่ากัน?',
   'call-welcome': 'ยินดีต้อนรับกลับมา!\n...อ๊ะ ไม่ใช่สิ คุณเพิ่งมาครั้งแรกนี่นา',
   'call-partner': 'แล้วคู่หูของฉันอยู่ไหน?',
   'world-gather': 'รูปที่ทุกคนโพสต์ไว้ในเน็ต\nกับพรที่แอบขอกันไว้...',
   'world-born': 'ค่อย ๆ มารวมกันทีละนิด\nจนกลายเป็นโลกใบนี้ไง!',
   'world-egg': 'เห็นไข่พวกนั้นไหม?\nคู่หูของคุณอยู่ในไข่สักใบนี่แหละ',
   'call-entry': 'ส่งใบสมัครไปให้แล้ว เขียนชื่อคุณก่อนเลย\nช่องคู่หูเว้นไว้นะ เดี๋ยวเจ้าตัวเซ็นเอง'
  },
  answer: 'รับสาย',
  choose: {catgirl: 'แบบนี้ดูดีแล้ว', cat: 'ลูกแมวน่ารักกว่า'},
  previous: 'ก่อนหน้า', replay: 'ดูตั้งแต่ต้น', resumed: 'เล่นต่อจากจุดที่ค้างไว้แล้วนะ',
  backdropFailed: 'วิดีโอพื้นหลังโหลดไม่ขึ้นชั่วคราว แต่ยังอ่านเนื้อเรื่องต่อได้ตามปกตินะ',
  guideAppearance: 'รูปลักษณ์ไอจัง', guideAppearanceHint: 'ไม่ว่าจะลูกแมวหรือสาวน้อยหูแมวก็คือไอจังคนเดียวกัน สลับเปลี่ยนได้ทุกเมื่อ',
  portraitLabel: 'ไอจัง ({form})'
 },
 vi: {
  name: 'Ai-chan', player: 'Bạn', forms: {cat: 'Mèo con', catgirl: 'Cô gái mèo'},
  speakers: {commentator: 'Bình luận viên', phone: 'Điện thoại'},
  sections: {replay: 'Xem lại giải trước', river: 'Bên bờ sông', call: 'Cuộc gọi video', world: 'Thế giới ấy', entry: 'Đơn đăng ký'},
  scene: {knock: 'Cốc', tag: 'XEM LẠI', title: 'Giải đấu Bạn đồng hành lần trước', round: 'Trận quyết định', nick: 'Tiểu Mãn', wins: 'TIỂU MÃN THẮNG', wish: 'Mình cũng muốn thi!', caller: 'Hiệp hội Bạn đồng hành', ringing: 'Cuộc gọi video', desk: 'Ai-chan, lễ tân'},
  lines: {
   'replay-hit': 'Cái đuôi quật trúng rồi!\nTiểu Mãn, mau đứng dậy!',
   'replay-lost': 'Cả khán đài đang gọi tên Tiểu Mãn!\nỦa? Nó đang tìm ai thế?',
   'replay-noise': 'Nguy rồi, là Nhiễu!\nTiểu Mãn quên cả tên mình rồi!',
   'replay-tap': 'A! Đó là ám hiệu của họ!',
   'replay-win': 'Tiểu Mãn đứng dậy rồi! Né được! Phản công!\nThắng rồi! Tiểu Mãn thắng rồi!',
   'river-wish': 'Giải đấu Bạn đồng hành,\nbốn năm mới có một lần.\nMình cũng muốn thi!',
   'river-ring': 'Hiệp hội Bạn đồng hành\nCuộc gọi video đến',
   'call-cat': 'Ủa? Bạn đồng hành của mình là mèo à?',
   'call-desk': 'Đâu có! Ai-chan đây,\nmình làm lễ tân!\nNuôi mình cũng được,\nnhưng mình ăn khỏe lắm!',
   'call-form': 'Còn thế này thì sao?\nBạn thích kiểu nào hơn?',
   'call-welcome': 'Mừng bạn trở lại!\n…Ơ, nhầm rồi. Lần đầu bạn đến mà!',
   'call-partner': 'Vậy bạn đồng hành của mình ở đâu?',
   'world-gather': 'Mấy tấm ảnh mọi người để lại trên mạng ấy,\ncùng những điều ước thầm kín…',
   'world-born': 'dần dần tụ lại,\nrồi thành thế giới này!',
   'world-egg': 'Thấy mấy quả trứng kia chứ?\nBạn đồng hành của bạn\nở trong một quả đấy!',
   'call-entry': 'Mình gửi đơn rồi!\nGhi tên bạn trước nhé.\nChừa ô Bạn đồng hành\ncho nó tự ký!'
  },
  answer: 'Nghe máy',
  choose: {catgirl: 'Thế này đẹp rồi', cat: 'Mèo con dễ thương hơn'},
  previous: 'Trang trước', replay: 'Xem lại từ đầu', resumed: 'Đã tiếp tục đúng chỗ bạn dừng lần trước.',
  backdropFailed: 'Video nền tạm thời chưa tải được, nhưng bạn vẫn đọc trọn câu chuyện bình thường nhé.',
  guideAppearance: 'Ngoại hình Ai-chan', guideAppearanceHint: 'Mèo con hay cô gái mèo đều là cùng một Ai-chan, đổi tự do bất cứ lúc nào.',
  portraitLabel: 'Ai-chan ({form})'
 }
});

export const AI_CHAN_TEXT_LOCALES = Object.freeze(Object.keys(COPY));
/** The copy for a locale; any unknown locale reads the approved Chinese. */
export function aiChanStoryText(locale = getLocale()) { return COPY[locale] ?? COPY['zh-Hant']; }
export function fillAiChanText(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(params, key) ? String(params[key]) : match);
}
