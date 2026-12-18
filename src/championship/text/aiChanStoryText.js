// New Game opening story and Ai-chan guide copy.
//
// PROVENANCE
// - Owner 2026-12-18 「可以重寫開場」 after a fresh playthrough (「故事寫得好爛…一點都不吸引人」):
//   the eight sections keep their video beats, but the pages now follow one distress call instead
//   of a lore lecture. "Is anyone out there?" drifts down, a light grows ears and waits, the phone
//   knocks, the player answers, Ai-chan (the receptionist) opens the door and slips 「歡迎回來」
//   (paid off in part three), the partner taps the player's palm twice, and the tournament is the
//   way to keep its name from the Noise. The three factions are left to part one.
// - Replaces the Owner-approved concise 2026-12-06 rewrite (Batch 1, Option A).
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const SECTION_IDS = Object.freeze(['world', 'birth', 'rift', 'phone', 'encounter', 'arena', 'gate', 'invitation']);

const COPY = withHans({
 'zh-Hant': {
  name: '愛醬', player: '你', forms: {cat: '小貓', catgirl: '貓娘'},
  sections: {
   world: ['漂流的訊息', [
    '「外面有人嗎？」',
    '這句話在網路裡漂了很久，\n一直沒有人回。']],
   birth: ['草地上的光', [
    '它沉到最底下，\n變成一團光，落在草地上。',
    '光慢慢長出了耳朵。\n牠還在等人回話。']],
   rift: ['雜訊', [
    '天邊裂開一條縫，\n滋滋作響。',
    '被雜訊碰到的東西，\n會忘記自己叫什麼。']],
   phone: ['外面有人嗎', [
    '傍晚，你的手機自己亮了。\n寄件人：空白。',
    '「外面有人嗎？」\n叩、叩。聲音是從螢幕裡傳來的。']],
   encounter: ['敲門的孩子', [
    '……啊，說錯了，你是第一次來。\n敲門的是那孩子。',
    '牠在你手心敲了兩下。\n意思是：找到了。']],
   arena: ['拍檔錦標賽', [
    '想讓牠不被雜訊抹掉？\n就讓大家記住牠的名字。',
    '四年一次的拍檔錦標賽。\n冠軍的名字，五萬人一起喊。']],
   gate: ['空著的一格', [
    '報名表我帶來了。\n拍檔那一格，還空著。',
    '牠還在蛋裡做夢。\n名字，等見面再寫。']],
   invitation: ['兩個爪印', [
    '蛋已經寄出去了，\n報名表也是。',
    '信封角落有兩個小爪印。\n走吧，牠在等你回話。']]
  },
  guideSection: '接通',
  dialogue: {
   greeting: '接通了！你也聽到敲門聲了吧？',
   surprise: '聽、聽到了……可是你是貓？',
   offer: '我是接待員愛醬。爪子轉不動門把，等我一下。',
   ready: '門開了。……歡迎回來。'
  },
  chooseLine: '兩個都是我。喜歡哪個？之後也能換。',
  choose: {catgirl: '就維持貓娘的樣子！', cat: '還是小貓比較可愛'},
  previous: '上一頁', replay: '從頭重看', resumed: '已接續上次看到的地方。',
  backdropFailed: '背景影像暫時載入失敗，不過故事依然能順暢閱讀。',
  guideAppearance: '愛醬外觀', guideAppearanceHint: '小貓與貓娘都是同一位愛醬，隨時可自由切換。',
  portraitLabel: '愛醬（{form}）'
 },
 en: {
  name: 'Ai-chan', player: 'You', forms: {cat: 'Kitten', catgirl: 'Cat girl'},
  sections: {
   world: ['A Drifting Message', [
    '"Is anyone out there?"',
    'That line drifted through the net for a long time.\nNo one answered.']],
   birth: ['A Light in the Grass', [
    'It sank all the way down,\nturned into light and landed in a meadow.',
    'Slowly, the light grew ears.\nIt was still waiting for a reply.']],
   rift: ['Noise', [
    'A crack split the sky,\nhissing.',
    'Anything the Noise touches\nforgets its own name.']],
   phone: ['Is Anyone Out There', [
    'At dusk, your phone lit up on its own.\nSender: blank.',
    '"Is anyone out there?"\nKnock, knock. It came from inside the screen.']],
   encounter: ['The One Who Knocked', [
    '…Oops, wrong line. It\'s your first time here.\nThe knocking was that little one.',
    'It tapped your palm twice.\nThat means: found you.']],
   arena: ['The Partner Tournament', [
    'Want to keep it safe from the Noise?\nMake everyone remember its name.',
    'The Partner Tournament, once every four years.\nFifty thousand people shout the champion\'s name.']],
   gate: ['An Empty Box', [
    'I brought the entry form.\nThe partner box is still empty.',
    'It\'s still dreaming inside its egg.\nWrite its name when you meet.']],
   invitation: ['Two Paw Prints', [
    'The egg is already on its way.\nSo is the form.',
    'Two tiny paw prints on the envelope.\nCome on. It\'s waiting for your answer.']]
  },
  guideSection: 'Connected',
  dialogue: {
   greeting: 'Connected! You heard the knocking too, right?',
   surprise: 'I-I did… but you\'re a cat?',
   offer: 'I\'m Ai-chan, the receptionist. Paws can\'t turn doorknobs. One sec.',
   ready: 'The door\'s open. …Welcome back.'
  },
  chooseLine: 'Both are me. Which one do you like? You can switch later.',
  choose: {catgirl: 'Keep the cat girl look!', cat: 'The kitten\'s cuter!'},
  previous: 'Previous', replay: 'Replay', resumed: 'Picked up right where you left off.',
  backdropFailed: 'The backdrop video hit a snag, but you can read the story without missing a beat.',
  guideAppearance: 'Ai-chan Appearance', guideAppearanceHint: 'Kitten or cat girl, she\'s the same Ai-chan. Switch anytime.',
  portraitLabel: 'Ai-chan ({form})'
 },
 ja: {
  name: 'アイちゃん', player: 'あなた', forms: {cat: '子猫', catgirl: '猫娘'},
  sections: {
   world: ['漂うメッセージ', [
    '「だれか、いますか？」',
    'その一言は、長いあいだネットを漂っていた。\n返事はなかった。']],
   birth: ['草むらの光', [
    'いちばん底まで沈んで、\n光になって草原に落ちた。',
    '光に、ゆっくり耳が生えた。\nその子はまだ、返事を待っている。']],
   rift: ['ノイズ', [
    '空に裂け目が走った。\nジジッと音を立てて。',
    'ノイズに触れたものは、\n自分の名前を忘れてしまう。']],
   phone: ['だれか、いますか', [
    '夕方、スマホがひとりでに光った。\n差出人：空欄。',
    '「だれか、いますか？」\nコン、コン。画面の内側から聞こえた。']],
   encounter: ['ノックした子', [
    '……あ、間違えた。キミは初めてだよね。\nノックしたのは、あの子。',
    'その子が、手のひらを二回たたいた。\n「見つけた」って意味。']],
   arena: ['パートナートーナメント', [
    'ノイズに消されたくない？\nなら、みんなに名前を覚えてもらおう。',
    '四年に一度のパートナートーナメント。\n優勝者の名前を、五万人が叫ぶ。']],
   gate: ['空いている一枠', [
    'エントリー用紙、持ってきたよ。\nパートナーの欄は、まだ空いてる。',
    'あの子はまだタマゴの中で夢を見てる。\n名前は、会えたときに書こう。']],
   invitation: ['ふたつの足あと', [
    'タマゴはもう発送済み。\n用紙もね。',
    '封筒のすみに、小さな足あとがふたつ。\n行こう。あの子が返事を待ってる。']]
  },
  guideSection: '接続',
  dialogue: {
   greeting: 'つながった！キミもノックの音、聞こえたよね？',
   surprise: 'き、聞こえた……けど、猫？',
   offer: '受付係のアイちゃんだよ。肉球じゃドアノブが回せないの。ちょっと待って。',
   ready: 'ドア、開いたよ。……おかえりなさい。'
  },
  chooseLine: 'どっちもあたし。どっちが好き？あとで変えられるよ。',
  choose: {catgirl: '猫娘のままでいこう！', cat: 'やっぱり子猫がかわいい'},
  previous: '前へ', replay: '最初から見る', resumed: '前回の続きから再開したよ。',
  backdropFailed: '背景ムービーの読み込みに失敗しちゃったけど、物語はこのまま読めるよ。',
  guideAppearance: 'アイちゃんの姿', guideAppearanceHint: '子猫でも猫娘でも同じアイちゃん。いつでも自由に切り替えられます。',
  portraitLabel: 'アイちゃん（{form}）'
 },
 th: {
  name: 'ไอจัง', player: 'คุณ', forms: {cat: 'ลูกแมว', catgirl: 'สาวน้อยหูแมว'},
  sections: {
   world: ['ข้อความที่ล่องลอย', [
    '"มีใครอยู่ข้างนอกไหม?"',
    'ประโยคนี้ล่องลอยอยู่ในเครือข่ายมานาน\nไม่มีใครตอบเลย']],
   birth: ['แสงในทุ่งหญ้า', [
    'มันจมลงไปถึงก้นบึ้ง\nกลายเป็นแสง แล้วตกลงบนทุ่งหญ้า',
    'แสงนั้นค่อย ๆ งอกหูออกมา\nเจ้าตัวเล็กยังรอให้ใครสักคนตอบ']],
   rift: ['สัญญาณรบกวน', [
    'ท้องฟ้าแยกออกเป็นรอย\nส่งเสียงซ่า ๆ',
    'อะไรที่โดนสัญญาณรบกวน\nจะลืมชื่อของตัวเอง']],
   phone: ['มีใครอยู่ข้างนอกไหม', [
    'ตอนเย็น มือถือของคุณสว่างขึ้นเอง\nผู้ส่ง: ว่างเปล่า',
    '"มีใครอยู่ข้างนอกไหม?"\nก๊อก ก๊อก เสียงดังมาจากในจอ']],
   encounter: ['คนที่เคาะประตู', [
    '...อุ๊ย พูดผิด คุณเพิ่งมาครั้งแรกนี่นา\nคนที่เคาะคือเจ้าตัวเล็กนั่น',
    'มันเคาะฝ่ามือคุณสองครั้ง\nแปลว่า "เจอแล้ว"']],
   arena: ['ศึกพาร์ตเนอร์ทัวร์นาเมนต์', [
    'ไม่อยากให้มันถูกสัญญาณรบกวนลบไปใช่ไหม?\nงั้นทำให้ทุกคนจำชื่อมันให้ได้',
    'ศึกพาร์ตเนอร์ทัวร์นาเมนต์ จัดทุกสี่ปี\nชื่อแชมป์จะถูกตะโกนโดยคนห้าหมื่นคน']],
   gate: ['ช่องที่ยังว่าง', [
    'ฉันเอาใบสมัครมาด้วยนะ\nช่องคู่หูยังว่างอยู่',
    'มันยังฝันอยู่ในไข่\nชื่อน่ะ ไว้เขียนตอนเจอกัน']],
   invitation: ['รอยเท้าสองรอย', [
    'ไข่ส่งออกไปแล้ว\nใบสมัครด้วย',
    'มุมซองมีรอยเท้าเล็ก ๆ สองรอย\nไปกันเถอะ มันรอคำตอบจากคุณอยู่']]
  },
  guideSection: 'เชื่อมต่อแล้ว',
  dialogue: {
   greeting: 'ติดแล้ว! คุณก็ได้ยินเสียงเคาะใช่ไหม?',
   surprise: 'ดะ ได้ยิน... แต่เธอเป็นแมวเหรอ?',
   offer: 'ฉันไอจัง พนักงานต้อนรับ อุ้งเท้าหมุนลูกบิดไม่ได้ รอแป๊บนะ',
   ready: 'ประตูเปิดแล้ว... ยินดีต้อนรับกลับมา'
  },
  chooseLine: 'ทั้งสองแบบคือฉันเอง ชอบแบบไหน? เปลี่ยนทีหลังได้',
  choose: {catgirl: 'ใช้ร่างสาวน้อยหูแมวเลย!', cat: 'ร่างลูกแมวน่ารักกว่า'},
  previous: 'ก่อนหน้า', replay: 'ดูตั้งแต่ต้น', resumed: 'เล่นต่อจากจุดที่ค้างไว้แล้วนะ',
  backdropFailed: 'วิดีโอพื้นหลังโหลดไม่ขึ้นชั่วคราว แต่ยังอ่านเนื้อเรื่องต่อได้ตามปกตินะ',
  guideAppearance: 'รูปลักษณ์ไอจัง', guideAppearanceHint: 'ไม่ว่าจะลูกแมวหรือสาวน้อยหูแมวก็คือไอจังคนเดียวกัน สลับเปลี่ยนได้ทุกเมื่อ',
  portraitLabel: 'ไอจัง ({form})'
 },
 vi: {
  name: 'Ai-chan', player: 'Bạn', forms: {cat: 'Mèo con', catgirl: 'Cô gái mèo'},
  sections: {
   world: ['Tin nhắn trôi dạt', [
    '"Có ai ngoài đó không?"',
    'Câu ấy trôi trên mạng đã lâu.\nChưa ai trả lời.']],
   birth: ['Ánh sáng giữa đồng cỏ', [
    'Nó chìm xuống tận đáy,\nhóa thành ánh sáng, rơi xuống đồng cỏ.',
    'Ánh sáng từ từ mọc ra đôi tai.\nNó vẫn đang chờ ai đó đáp lời.']],
   rift: ['Nhiễu', [
    'Bầu trời nứt ra một đường,\nkêu xè xè.',
    'Thứ gì chạm phải Nhiễu\nsẽ quên mất tên mình.']],
   phone: ['Có ai ngoài đó không', [
    'Chiều tối, điện thoại của bạn tự sáng lên.\nNgười gửi: trống.',
    '"Có ai ngoài đó không?"\nCốc, cốc. Tiếng gõ vọng ra từ trong màn hình.']],
   encounter: ['Đứa bé gõ cửa', [
    '…A, nói nhầm rồi. Bạn mới đến lần đầu mà.\nNgười gõ cửa là bé con kia.',
    'Nó gõ hai cái vào lòng bàn tay bạn.\nNghĩa là: tìm thấy rồi.']],
   arena: ['Giải Đấu Bạn Đồng Hành', [
    'Không muốn nó bị Nhiễu xóa mất?\nVậy hãy để mọi người nhớ tên nó.',
    'Giải Đấu Bạn Đồng Hành, bốn năm một lần.\nNăm vạn người cùng hô tên nhà vô địch.']],
   gate: ['Ô còn trống', [
    'Mình mang đơn đăng ký tới rồi.\nÔ bạn đồng hành vẫn còn trống.',
    'Nó vẫn đang mơ trong quả trứng.\nTên thì để lúc gặp nhau hãy viết.']],
   invitation: ['Hai dấu chân nhỏ', [
    'Trứng đã gửi đi rồi.\nĐơn cũng vậy.',
    'Góc phong bì có hai dấu chân nhỏ.\nĐi thôi, nó đang chờ bạn đáp lời.']]
  },
  guideSection: 'Đã kết nối',
  dialogue: {
   greeting: 'Thông rồi! Bạn cũng nghe tiếng gõ cửa đúng không?',
   surprise: 'N-nghe rồi… nhưng bạn là mèo à?',
   offer: 'Mình là Ai-chan, lễ tân ở đây. Chân mèo không vặn được tay nắm. Chờ chút nhé.',
   ready: 'Cửa mở rồi. …Mừng bạn trở về.'
  },
  chooseLine: 'Cả hai đều là mình. Bạn thích dáng nào? Đổi sau cũng được.',
  choose: {catgirl: 'Giữ dáng cô gái mèo đi!', cat: 'Mèo con đáng yêu hơn'},
  previous: 'Trang trước', replay: 'Xem lại từ đầu', resumed: 'Đã tiếp tục đúng chỗ bạn dừng lần trước.',
  backdropFailed: 'Video nền tạm thời chưa tải được, nhưng bạn vẫn đọc trọn câu chuyện bình thường nhé.',
  guideAppearance: 'Ngoại hình Ai-chan', guideAppearanceHint: 'Mèo con hay cô gái mèo đều là cùng một Ai-chan, đổi tự do bất cứ lúc nào.',
  portraitLabel: 'Ai-chan ({form})'
 }
});

export const AI_CHAN_TEXT_LOCALES = Object.freeze(Object.keys(COPY));
export const OPENING_STORY_SECTION_IDS = SECTION_IDS;
/** The copy for a locale; any unknown locale reads the approved Chinese. */
export function aiChanStoryText(locale = getLocale()) { return COPY[locale] ?? COPY['zh-Hant']; }
export function fillAiChanText(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(params, key) ? String(params[key]) : match);
}
