// New Game opening story and Ai-chan guide copy.
//
// PROVENANCE
// - Owner 2026-12-25, the new prologue: the player passes the poster of the match they forgot, watches it on
//   the phone until dark and says 「我也好想要有拍檔，可以一起參加比賽喔！」; the lamps go out, a hand reaches
//   for the heart, and the Association's call interrupts it. The player signs the licence card and gives the
//   egg its name INSIDE this story (typed or random); there are no separate naming screens.
// - Owner 2026-12-18/19: the photos and wishes people left online slowly gathered into a WORLD. Partners live
//   in it; they do not grow out of photos. The egg answers a tap twice: 「這就是你們的暗號」, never explained.
// - 「歡迎回來」 is a slip Ai-chan does not explain; the main plot pays it off.
// - Every line must be something a person would say out loud. {tamer} is the name the player has just signed.
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const COPY = withHans({
 'zh-Hant': {
  name: '愛醬', player: '你', forms: {cat: '小貓', catgirl: '貓娘'},
  speakers: {phone: '拍檔協會'},
  sections: {river: '回家路上', call: '視訊通話', world: '那個世界', desk: '拍檔協會', sign: '馴獸師證', egg: '第一顆蛋'},
  scene: {caller: '拍檔協會'},
  poster: {title: '拍檔錦標賽', note: '決勝局　今天重播'},
  lines: {
   'poster-forgot': '啊！\n我忘記看那場比賽了！',
   'river-watch': '拍檔錦標賽，\n四年才一次。',
   'river-wish': '我也好想要有拍檔，\n可以一起參加比賽喔！',
   'call-ring': '視訊來電',
   'call-cat': '咦？\n我的拍檔是一隻貓？',
   'call-desk': '不是啦！\n我是接待員，叫愛醬。',
   'call-food': '不過你要養我也可以，\n我很會吃喔！',
   'call-form': '這樣呢？\n你比較喜歡哪個？',
   'call-welcome': '歡迎回來！\n……啊，不對，你是第一次來。',
   'world-gather': '大家留在網路上的照片和心願，\n慢慢聚在一起，就變成了這個世界！',
   'world-home': '拍檔們就住在這裡喔！',
   'world-wish': '咦？這個心願，\n是剛剛才飄進來的耶。',
   'call-want': '你剛剛說，\n你也很想參加，對吧？',
   'call-seek': '我們正在尋找\n像你這樣的有志青年！',
   'call-egg': '問得好！你很幸運，\n協會要送你一顆蛋！'
  },
  // The scenes the player acts in: the licence card, the eggs, the note.
  live: {
   'sign': '等等！蛋只能送給馴獸師。\n先在這裡寫上你的名字！',
   'signed': '好！{tamer}，從今天起，\n你就是拍檔馴獸師了！',
   'partnerBox': '旁邊這格先空著，\n等牠自己來簽！',
   'pick': '你的拍檔就在裡面。\n來，挑一顆吧！',
   'caught': '那就接好囉！\n只有蛋可以這樣送喔！',
   'enter': '有了牠，\n你就可以參賽了！',
   'tap': '敲一下蛋殼看看',
   'answered': '牠回你了耶！\n這就是你們的暗號囉。',
   'name': '牠還沒孵出來。\n你先幫牠取個名字吧！',
   'named': '牠喜歡耶！\n你看，牠在點頭！',
   'go': '大賽過幾天就開幕！\n先帶牠去牧場住，我在那裡等你們！'
  },
  answer: {'call-ring': '接聽', 'call-seek': '那我的拍檔在哪裡？'},
  card: {tamer: '馴獸師', partner: '拍檔', self: '留給牠自己簽'},
  choose: {catgirl: '現在這樣很好看', cat: '小貓比較可愛'},
  previous: '上一頁', replay: '重看', leave: '離開', rewrite: '重寫', resumed: '已接續上次看到的地方。',
  backdropFailed: '背景影像暫時載入失敗，不過故事依然能順暢閱讀。',
  guideAppearance: '愛醬外觀', guideAppearanceHint: '小貓與貓娘都是同一位愛醬，隨時可自由切換。',
  portraitLabel: '愛醬（{form}）'
 },
 en: {
  name: 'Ai-chan', player: 'You', forms: {cat: 'Kitten', catgirl: 'Cat girl'},
  speakers: {phone: 'Partner Association'},
  sections: {river: 'On the Way Home', call: 'Video Call', world: 'That World', desk: 'Partner Association', sign: 'Tamer License', egg: 'Your First Egg'},
  scene: {caller: 'Partner Association'},
  poster: {title: 'PARTNER TOURNAMENT', note: 'The final · replay today'},
  lines: {
   'poster-forgot': 'Oh no!\nI forgot to watch that match!',
   'river-watch': 'The Partner Tournament…\nOnce every four years.',
   'river-wish': 'I wish I had a partner too,\nso we could enter together!',
   'call-ring': 'Incoming video call',
   'call-cat': 'Wait,\nmy partner is a cat?',
   'call-desk': 'Nope! I\'m Ai-chan.\nI work the front desk.',
   'call-food': 'You can keep me, though.\nI eat a lot!',
   'call-form': 'How about this?\nWhich one do you like better?',
   'call-welcome': 'Welcome back!\n…Oh, wait. It\'s your first time here.',
   'world-gather': 'The photos and wishes people left online\nslowly came together and became this world!',
   'world-home': 'This is where\nthe partners live!',
   'world-wish': 'Huh? This wish\nonly just floated in.',
   'call-want': 'You said you want in too,\nright?',
   'call-seek': 'We\'re looking for\nsomeone just like you!',
   'call-egg': 'Good question! Lucky you:\nthe Association is giving you an egg!'
  },
  // The scenes the player acts in: the licence card, the eggs, the note.
  live: {
   'sign': 'Hold on! Eggs are for tamers only.\nWrite your name here first!',
   'signed': 'All set, {tamer}! From today on,\nyou\'re a Partner Tamer!',
   'partnerBox': 'Leave the other box blank.\nThey\'ll sign it themselves!',
   'pick': 'Your partner\'s inside one of these.\nGo on, pick one!',
   'caught': 'Now, catch!\nOnly eggs can be sent like this!',
   'enter': 'With your partner,\nyou can enter!',
   'tap': 'Give the shell a tap',
   'answered': 'It answered you!\nThat\'s your secret signal now.',
   'name': 'It hasn\'t hatched yet.\nGive it a name first!',
   'named': 'It likes it!\nLook, it\'s nodding!',
   'go': 'The tournament opens in a few days!\nTake it to the ranch. I\'ll be waiting there!'
  },
  answer: {'call-ring': 'Answer', 'call-seek': 'So where\'s my partner?'},
  card: {tamer: 'Tamer', partner: 'Partner', self: 'Theirs to sign'},
  choose: {catgirl: 'This one looks great', cat: 'The kitten\'s cuter'},
  previous: 'Previous', replay: 'Replay', leave: 'Leave', rewrite: 'Rewrite', resumed: 'Picked up right where you left off.',
  backdropFailed: 'The backdrop video hit a snag, but you can read the story without missing a beat.',
  guideAppearance: 'Ai-chan Appearance', guideAppearanceHint: 'Kitten or cat girl, she\'s the same Ai-chan. Switch anytime.',
  portraitLabel: 'Ai-chan ({form})'
 },
 ja: {
  name: 'アイちゃん', player: 'あなた', forms: {cat: '子猫', catgirl: '猫娘'},
  speakers: {phone: 'パートナー協会'},
  sections: {river: '帰り道', call: 'ビデオ通話', world: 'あの世界', desk: 'パートナー協会', sign: 'テイマー証', egg: 'はじめてのタマゴ'},
  scene: {caller: 'パートナー協会'},
  poster: {title: 'パートナートーナメント', note: '決勝戦　本日再放送'},
  lines: {
   'poster-forgot': 'あっ！\nあの試合、見るの忘れてた！',
   'river-watch': 'パートナートーナメント、\n四年に一度か。',
   'river-wish': 'わたしもパートナーがほしいな。\nいっしょに出場したい！',
   'call-ring': 'ビデオ通話の着信',
   'call-cat': 'えっ？\nパートナーって、ネコなの？',
   'call-desk': 'ちがうよ！\n受付のアイちゃんだよ。',
   'call-food': '飼ってくれてもいいけど、\nいっぱい食べるよ？',
   'call-form': 'じゃあ、これは？\nどっちが好き？',
   'call-welcome': 'おかえりなさい！\n……あ、ちがった。はじめて来たんだよね。',
   'world-gather': 'ネットに残された写真や願いごとが、\n少しずつ集まって、この世界になったの！',
   'world-home': 'パートナーたちは、\nここに住んでるんだよ！',
   'world-wish': 'あれ？この願いごと、\nたった今届いたみたい。',
   'call-want': 'さっき言ってたよね。\n出場したいって！',
   'call-seek': 'わたしたち、\nキミみたいな人を探してたの！',
   'call-egg': 'いい質問！キミは運がいいよ。\n協会からタマゴをプレゼント！'
  },
  // The scenes the player acts in: the licence card, the eggs, the note.
  live: {
   'sign': '待って！タマゴはテイマーにしか渡せないの。\nまずここに名前を書いてね！',
   'signed': 'よし！{tamer}、今日からキミは\nパートナーテイマーだよ！',
   'partnerBox': 'となりの欄は空けておいてね。\n本人がサインするから！',
   'pick': 'キミのパートナーはこの中。\nさあ、1つ選んで！',
   'caught': 'それじゃ、ちゃんと受け取ってね！\nこうやって送れるのはタマゴだけだよ！',
   'enter': 'この子といっしょなら、\nキミも出場できるよ！',
   'tap': '殻を一回たたいてみて',
   'answered': '返事してくれた！\nそれがふたりの合図だね。',
   'name': 'まだ生まれてないけど、\n先に名前をつけてあげて！',
   'named': '気に入ったみたい！\nほら、うなずいてる！',
   'go': '大会はもうすぐ開幕！\nまずは牧場へ連れていってね。待ってるよ！'
  },
  answer: {'call-ring': '出る', 'call-seek': 'じゃあ、パートナーはどこにいるの？'},
  card: {tamer: 'テイマー', partner: 'パートナー', self: '本人がサインするよ'},
  choose: {catgirl: '今のままがいい', cat: '子猫のほうがかわいい'},
  previous: '前へ', replay: '最初から', leave: 'やめる', rewrite: '書き直す', resumed: '前回の続きから再開したよ。',
  backdropFailed: '背景ムービーの読み込みに失敗しちゃったけど、物語はこのまま読めるよ。',
  guideAppearance: 'アイちゃんの姿', guideAppearanceHint: '子猫でも猫娘でも同じアイちゃん。いつでも自由に切り替えられます。',
  portraitLabel: 'アイちゃん（{form}）'
 },
 th: {
  name: 'ไอจัง', player: 'คุณ', forms: {cat: 'ลูกแมว', catgirl: 'สาวน้อยหูแมว'},
  speakers: {phone: 'สมาคมพาร์ตเนอร์'},
  sections: {river: 'ระหว่างทางกลับบ้าน', call: 'วิดีโอคอล', world: 'โลกใบนั้น', desk: 'สมาคมพาร์ตเนอร์', sign: 'บัตรเทมเมอร์', egg: 'ไข่ใบแรก'},
  scene: {caller: 'สมาคมพาร์ตเนอร์'},
  poster: {title: 'ทัวร์นาเมนต์พาร์ตเนอร์', note: 'รอบชิง · ฉายซ้ำวันนี้'},
  lines: {
   'poster-forgot': 'อ๊ะ!\nลืมดูแมตช์นั้นไปเลย!',
   'river-watch': 'ทัวร์นาเมนต์พาร์ตเนอร์\nสี่ปีถึงจะมีสักครั้ง',
   'river-wish': 'อยากมีคู่หูบ้างจัง\nจะได้ลงแข่งด้วยกัน!',
   'call-ring': 'วิดีโอคอลเข้า',
   'call-cat': 'เอ๊ะ?\nคู่หูของฉันเป็นแมวเหรอ?',
   'call-desk': 'ไม่ใช่สิ! ฉันชื่อไอจัง\nอยู่ฝ่ายต้อนรับน่ะ',
   'call-food': 'แต่จะเลี้ยงฉันก็ได้นะ\nฉันกินจุสุด ๆ เลย!',
   'call-form': 'แล้วแบบนี้ล่ะ?\nชอบแบบไหนมากกว่ากัน?',
   'call-welcome': 'ยินดีต้อนรับกลับมา!\n...อ๊ะ ไม่ใช่สิ คุณเพิ่งมาครั้งแรกนี่นา',
   'world-gather': 'รูปและคำขอที่ทุกคนทิ้งไว้ในเน็ต\nค่อย ๆ มารวมกันจนกลายเป็นโลกใบนี้!',
   'world-home': 'พวกคู่หู\nอาศัยอยู่ที่นี่แหละ!',
   'world-wish': 'เอ๊ะ? คำขออันนี้\nเพิ่งลอยเข้ามาเมื่อกี้เอง',
   'call-want': 'เมื่อกี้คุณบอกว่า\nอยากลงแข่งด้วยใช่ไหม?',
   'call-seek': 'เรากำลังตามหา\nคนแบบคุณอยู่พอดีเลย!',
   'call-egg': 'ถามได้ดี! คุณโชคดีมาก\nสมาคมจะมอบไข่ให้คุณหนึ่งใบ!'
  },
  // The scenes the player acts in: the licence card, the eggs, the note.
  live: {
   'sign': 'เดี๋ยวก่อน! ไข่ให้ได้แค่เทมเมอร์นะ\nเขียนชื่อของคุณตรงนี้ก่อน!',
   'signed': 'เรียบร้อย! {tamer}\nตั้งแต่วันนี้คุณคือเทมเมอร์แล้ว!',
   'partnerBox': 'ช่องข้าง ๆ เว้นไว้ก่อนนะ\nเดี๋ยวเจ้าตัวมาเซ็นเอง!',
   'pick': 'คู่หูของคุณอยู่ข้างใน\nเอ้า เลือกสักใบสิ!',
   'caught': 'งั้นรับให้ดีนะ!\nมีแต่ไข่เท่านั้นที่ส่งแบบนี้ได้!',
   'enter': 'มีคู่หูแล้ว\nก็ลงแข่งได้เลย!',
   'tap': 'ลองเคาะเปลือกไข่สักครั้งสิ',
   'answered': 'มันตอบคุณด้วย!\nนี่แหละรหัสลับของทั้งคู่',
   'name': 'มันยังไม่ฟักเลย\nตั้งชื่อให้มันก่อนนะ!',
   'named': 'มันชอบด้วยล่ะ!\nดูสิ มันพยักหน้าอยู่!',
   'go': 'อีกไม่กี่วันการแข่งขันก็เริ่มแล้ว!\nพามันไปอยู่ที่ฟาร์มก่อน ฉันจะรออยู่ที่นั่น!'
  },
  answer: {'call-ring': 'รับสาย', 'call-seek': 'แล้วคู่หูของฉันอยู่ไหน?'},
  card: {tamer: 'เทมเมอร์', partner: 'คู่หู', self: 'เว้นไว้ให้เจ้าตัวเซ็น'},
  choose: {catgirl: 'แบบนี้ดูดีแล้ว', cat: 'ลูกแมวน่ารักกว่า'},
  previous: 'ก่อนหน้า', replay: 'เริ่มใหม่', leave: 'ออก', rewrite: 'เขียนใหม่', resumed: 'เล่นต่อจากจุดที่ค้างไว้แล้วนะ',
  backdropFailed: 'วิดีโอพื้นหลังโหลดไม่ขึ้นชั่วคราว แต่ยังอ่านเนื้อเรื่องต่อได้ตามปกตินะ',
  guideAppearance: 'รูปลักษณ์ไอจัง', guideAppearanceHint: 'ไม่ว่าจะลูกแมวหรือสาวน้อยหูแมวก็คือไอจังคนเดียวกัน สลับเปลี่ยนได้ทุกเมื่อ',
  portraitLabel: 'ไอจัง ({form})'
 },
 vi: {
  name: 'Ai-chan', player: 'Bạn', forms: {cat: 'Mèo con', catgirl: 'Cô gái mèo'},
  speakers: {phone: 'Hiệp hội Bạn đồng hành'},
  sections: {river: 'Trên đường về', call: 'Cuộc gọi video', world: 'Thế giới ấy', desk: 'Hiệp hội Bạn đồng hành', sign: 'Thẻ Tamer', egg: 'Quả trứng đầu tiên'},
  scene: {caller: 'Hiệp hội Bạn đồng hành'},
  poster: {title: 'GIẢI ĐẤU BẠN ĐỒNG HÀNH', note: 'Chung kết · phát lại hôm nay'},
  lines: {
   'poster-forgot': 'Thôi chết!\nMình quên xem trận đó rồi!',
   'river-watch': 'Giải đấu Bạn đồng hành,\nbốn năm mới có một lần.',
   'river-wish': 'Ước gì mình cũng có bạn đồng hành,\nđể cùng nhau đi thi!',
   'call-ring': 'Cuộc gọi video đến',
   'call-cat': 'Ủa?\nBạn đồng hành của mình là mèo à?',
   'call-desk': 'Đâu có! Ai-chan đây,\nmình làm lễ tân!',
   'call-food': 'Nhưng nuôi mình cũng được,\nmình ăn khỏe lắm đó!',
   'call-form': 'Còn thế này thì sao?\nBạn thích kiểu nào hơn?',
   'call-welcome': 'Mừng bạn trở lại!\n…Ơ, nhầm rồi. Lần đầu bạn đến mà!',
   'world-gather': 'Ảnh và điều ước mọi người để lại trên mạng\ndần dần tụ lại, rồi thành thế giới này!',
   'world-home': 'Các bạn đồng hành\nsống ở đây đó!',
   'world-wish': 'Ủa? Điều ước này\nvừa mới bay vào thôi.',
   'call-want': 'Bạn vừa nói\nbạn cũng muốn đi thi, đúng không?',
   'call-seek': 'Bọn mình đang tìm\nđúng người như bạn đó!',
   'call-egg': 'Hỏi hay lắm! Bạn may mắn ghê,\nHiệp hội tặng bạn một quả trứng!'
  },
  // The scenes the player acts in: the licence card, the eggs, the note.
  live: {
   'sign': 'Khoan đã! Trứng chỉ tặng cho Tamer thôi.\nGhi tên bạn vào đây trước nhé!',
   'signed': 'Xong! {tamer} ơi, từ hôm nay\nbạn là Tamer rồi đó!',
   'partnerBox': 'Ô bên cạnh cứ để trống,\nđợi nó tự ký!',
   'pick': 'Bạn đồng hành của bạn ở trong đó.\nNào, chọn một quả đi!',
   'caught': 'Vậy thì đỡ lấy nhé!\nChỉ trứng mới gửi được kiểu này thôi!',
   'enter': 'Có nó rồi,\nbạn được đi thi!',
   'tap': 'Gõ thử vào vỏ trứng một cái xem',
   'answered': 'Nó trả lời bạn kìa!\nĐó là ám hiệu của hai bạn rồi.',
   'name': 'Nó chưa nở đâu.\nBạn đặt tên cho nó trước đi!',
   'named': 'Nó thích lắm!\nNhìn kìa, nó đang gật đầu!',
   'go': 'Vài ngày nữa là khai mạc rồi!\nĐưa nó về trang trại trước nhé, mình đợi ở đó!'
  },
  answer: {'call-ring': 'Nghe máy', 'call-seek': 'Vậy bạn đồng hành của mình ở đâu?'},
  card: {tamer: 'Tamer', partner: 'Bạn đồng hành', self: 'Để nó tự ký'},
  choose: {catgirl: 'Thế này đẹp rồi', cat: 'Mèo con dễ thương hơn'},
  previous: 'Trước', replay: 'Xem lại', leave: 'Rời đi', rewrite: 'Viết lại', resumed: 'Đã tiếp tục đúng chỗ bạn dừng lần trước.',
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
