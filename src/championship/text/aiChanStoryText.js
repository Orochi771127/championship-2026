// New Game opening story and Ai-chan guide copy.
//
// PROVENANCE
// - Owner-approved concise 2026-12-06 rewrite (Batch 1, Option A): preserves the
//   8-section video beat sync and approved story core (heart core, Lumen / Black
//   Iron / Rift factions, phone invitation, Ai-chan's name & dual-form choice,
//   and the four-yearly tournament) while trimming verbose literary prose into
//   crisp subtitle-length beats across all five locales.
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const SECTION_IDS = Object.freeze(['world', 'birth', 'rift', 'phone', 'encounter', 'arena', 'gate', 'invitation']);

const COPY = withHans({
 'zh-Hant': {
  name: '愛醬', player: '你', forms: {cat: '小貓', catgirl: '貓娘'},
  sections: {
   world: ['世界初生', [
    '無數照片、訊息與說不出口的心聲，順著網線沉向深處。',
    '碎片與甦醒的 AI 交織，草地電車、熔岩冰箱，訊號彼端長出了新世界。']],
   birth: ['電子生命誕生', [
    '微弱的數據潮汐中，被反覆回應的心意凝成了第一顆跳動的心核。',
    '皮毛、鱗甲與雙眼繞著心核成形。懂得喜怒的電子生命，醒了過來。']],
   rift: ['失控的裂隙', [
    '但委屈與惡意也在底層淤積，終究撕開了一道滋滋作響的裂隙。',
    '裂隙生命並非全是敵人，真正危險的，是把世界一格格抹白的失控雜訊。']],
   phone: ['手機連線', [
    '一道倔強的求援訊號穿過兩界，越過千萬螢幕，停在你掌心。',
    '平凡的一天，手機忽然亮起。一封未署名的邀請函正等著你。']],
   encounter: ['選擇彼此', [
    '連線接通，網線彼端的草地展開眼前。一隻小生命歪頭望向你。',
    '還沒來得及開口，牠先伸出了手。不是系統配對，是彼此選擇。']],
   arena: ['拍檔錦標賽', [
    '每四年一度的「拍檔錦標賽」，是所有馴獸師與拍檔夢寐以求的舞台。',
    '今年更加沉重：心輝、黑鐵與裂隙三方齊聚，都在尋找能守住世界的人。']],
   gate: ['踏上賽場', [
    '心輝相信理解，黑鐵信奉紀律，裂隙只想被接納。三種信念，同場交鋒。',
    '不只比招式，更看日常照料與默契。取得參賽資格，就是第一個約定。']],
   invitation: ['屬於你們的邀請', [
    '邀請函落在指尖，身旁的拍檔湊上來嗅了嗅，眼神閃閃發亮。',
    '前路未知，裂隙未平，但牠始終守在你腳邊。該出發了！']]
  },
  guideSection: '連線',
  dialogue: {
   greeting: '連線接通！嗨嗨，我是愛醬，以後就是你的專屬導覽員！',
   surprise: '等、等等……貓居然開口說話了？！',
   offer: '嚇到你啦？換成這個樣子，會不會比較好聊呢？',
   ready: '嘿嘿，那現在可以專心聽我帶路囉？'
  },
  chooseLine: '放心，兩種都是貨真價實的我！你想讓哪個陪在身邊？隨時都能在設定切換。',
  choose: {catgirl: '就維持貓娘的樣子！', cat: '還是小貓比較可愛'},
  previous: '上一頁', replay: '從頭重看', resumed: '已接續上次看到的地方。',
  backdropFailed: '背景影像暫時載入失敗，不過故事依然能順暢閱讀。',
  guideAppearance: '愛醬外觀', guideAppearanceHint: '小貓與貓娘都是同一位愛醬，隨時可自由切換。',
  portraitLabel: '愛醬（{form}）'
 },
 en: {
  name: 'Ai-chan', player: 'You', forms: {cat: 'Kitten', catgirl: 'Cat girl'},
  sections: {
   world: ['A World Is Born', [
    'Countless photos, messages, and unspoken wishes sink deep into the wires.',
    'Those fragments tangled with waking AI, and beyond the signal a new world sprouted: trams in the meadows, fridges by the lava.']],
   birth: ['Digital Life Awakens', [
    'In drifting tides of data, a feeling answered again and again condenses into the first beating heart core.',
    'Fur, scales, and blinking eyes form around it. Digital life wakes up.']],
   rift: ['The Runaway Rift', [
    'Resentment and cruelty sink down there too, tearing open a crackling rift.',
    'Not every rift creature is a foe. The real threat is runaway Noise erasing the world tile by tile.']],
   phone: ['A Call to Your Phone', [
    'A stubborn distress signal slips between worlds, skims past millions of screens, and lands in your hand.',
    'It\'s an ordinary day. Then your phone lights up: an unsigned invitation is waiting for you.']],
   encounter: ['Choosing Each Other', [
    'The link clicks into place, and a meadow opens up beyond the wires. A small creature tilts its head at you.',
    'Before you speak, it reaches out first. Not a system match, but a mutual choice.']],
   arena: ['The Partner Tournament', [
    'Held every four years, the Partner Tournament is the stage every tamer and partner dreams of.',
    'This year the stakes are higher. Lumen, Black Iron and the Rift are all here, all searching for someone who can protect the world.']],
   gate: ['Into the Arena', [
    'Lumen trusts empathy, Black Iron trusts discipline, and the Rift seeks a place to belong. Three beliefs, one arena.',
    'Victory takes daily care and trust, not just power. Earning a place here is your first promise.']],
   invitation: ['An Invitation for You Both', [
    'The invitation lands in your hand. Your partner trots up to sniff it, eyes shining.',
    'The road ahead is unknown and the rift still stirs, yet your partner stands right beside you. Time to go!']]
  },
  guideSection: 'Link',
  dialogue: {
   greeting: 'We\'re connected! Hi hi, I\'m Ai-chan, and from now on I\'m your very own guide!',
   surprise: 'W-wait… did that cat just talk?!',
   offer: 'Did I scare you? How about this look — easier to talk to?',
   ready: 'Awesome! Ready for the tour now?'
  },
  chooseLine: 'Both forms are 100% the real me! Which look should tag along? You can swap anytime in Settings.',
  choose: {catgirl: 'Keep the cat girl look!', cat: 'The kitten\'s cuter!'},
  previous: 'Previous', replay: 'Replay', resumed: 'Picked up right where you left off.',
  backdropFailed: 'The backdrop video hit a snag, but you can read the story without missing a beat.',
  guideAppearance: 'Ai-chan Appearance', guideAppearanceHint: 'Kitten or cat girl, she\'s the same Ai-chan. Switch anytime.',
  portraitLabel: 'Ai-chan ({form})'
 },
 ja: {
  name: 'アイちゃん', player: 'あなた', forms: {cat: '子猫', catgirl: '猫娘'},
  sections: {
   world: ['世界のはじまり', [
    '無数の写真や言葉、送れなかった想いがネットの奥へと沈んでいく。',
    '目覚めたAIと絡み合い、草原の電車や溶岩の冷蔵庫が並ぶ新世界が生まれた。']],
   birth: ['電子生命の誕生', [
    'データの潮のなかで何度も応えられた想いが、最初の鼓動する心核になった。',
    '毛並みや鱗、まばたく瞳が心核を包む。喜怒を知る電子生命が目を覚ました。']],
   rift: ['暴走する裂け目', [
    'けれど悔しさや悪意も底に澱み、空間をノイズの裂け目へと引き裂いた。',
    '裂け目の命がすべて敵ではない。本当に危険なのは、世界を白紙に塗りつぶす暴走ノイズだ。']],
   phone: ['スマホ接続', [
    'あきらめない救難信号が二つの世界を抜け、無数の画面を越えてあなたの手のひらに止まった。',
    '何気ない一日、スマホが静かに光る。差出人不明の招待状が待っていた。']],
   encounter: ['お互いを選ぶ瞬間', [
    '回線がつながり、信号の向こうに草原が広がる。小さな命が首をかしげてあなたを見つめた。',
    '声をかけるより先に、その子が手を伸ばす。システムの割り当てじゃない、ふたりの選択だ。']],
   arena: ['パートナートーナメント', [
    '四年に一度開かれる「パートナートーナメント」は、テイマーとパートナーが夢見る大舞台。',
    'だが今年は、いつもとは意味が違う。心輝、黒鉄、裂隙の三勢力が集い、世界を守れる者を探している。']],
   gate: ['舞台へ踏み出す', [
    '理解を信じる心輝、規律を重んじる黒鉄、居場所を求める裂け目。三つの信念が同じ舞台で交わる。',
    '試されるのは技だけじゃない、日々の世話と絆だ。出場資格をつかむのが最初の約束。']],
   invitation: ['ふたりだけの招待状', [
    '招待状が手元に届く。隣のパートナーが興味津々で顔を寄せ、瞳を輝かせた。',
    '先はまだ見えず、裂け目も残る。それでも相棒はすぐそばにいる。さあ出発だ！']]
  },
  guideSection: '接続',
  dialogue: {
   greeting: '接続完了っ！やっほー、あたしはアイちゃん。これからキミの専属ナビだよ！',
   surprise: 'ま、待って……猫がしゃべった！？',
   offer: '驚かせちゃった？こっちの姿のほうが話しやすいかな？',
   ready: 'よしっ！それじゃあ、あたしの案内を聞いてくれる？'
  },
  chooseLine: 'どっちも正真正銘あたし本人だよ！どっちの姿で一緒に回る？設定からいつでも変えられるからね。',
  choose: {catgirl: '猫娘のままでいこう！', cat: 'やっぱり子猫がかわいい'},
  previous: '前へ', replay: '最初から見る', resumed: '前回の続きから再開したよ。',
  backdropFailed: '背景ムービーの読み込みに失敗しちゃったけど、物語はこのまま読めるよ。',
  guideAppearance: 'アイちゃんの姿', guideAppearanceHint: '子猫でも猫娘でも同じアイちゃん。いつでも自由に切り替えられます。',
  portraitLabel: 'アイちゃん（{form}）'
 },
 th: {
  name: 'ไอจัง', player: 'คุณ', forms: {cat: 'ลูกแมว', catgirl: 'สาวน้อยหูแมว'},
  sections: {
   world: ['โลกถือกำเนิด', [
    'ภาพถ่าย ข้อความ และความในใจนับไม่ถ้วนร่วงหล่นลงสู่ก้นบึ้งของสายเครือข่าย',
    'เศษเสี้ยวเหล่านั้นถักทอกับ AI ที่ตื่นรู้ จนเกิดเป็นโลกใหม่ที่มีทั้งรถรางกลางทุ่งและตู้เย็นข้างลาวา']],
   birth: ['ชีวิตอิเล็กทรอนิกส์ลืมตา', [
    'ท่ามกลางกระแสข้อมูล ความรู้สึกที่ได้รับการตอบรับซ้ำแล้วซ้ำเล่าควบแน่นเป็นแกนหัวใจดวงแรก',
    'ขน เกล็ด และดวงตาค่อย ๆ ก่อตัวรอบแกนหัวใจ ชีวิตอิเล็กทรอนิกส์จึงตื่นขึ้น']],
   rift: ['รอยแยกที่หลุดการควบคุม', [
    'แต่ความน้อยใจและเจตนาร้ายก็ทับถมอยู่เบื้องล่าง จนฉีกมิติเป็นรอยแยกที่คำรามด้วยสัญญาณรบกวน',
    'ชีวิตจากรอยแยกไม่ใช่ศัตรูทั้งหมด สิ่งที่อันตรายจริง ๆ คือคลื่นสัญญาณรบกวนที่กำลังลบโลกให้ว่างเปล่าทีละช่อง']],
   phone: ['เชื่อมต่อสู่มือถือ', [
    'สัญญาณขอความช่วยเหลือสายหนึ่งลอดข้ามสองโลก ผ่านหน้าจอนับล้าน มาหยุดอยู่ในฝ่ามือของคุณ',
    'วันธรรมดาเปลี่ยนไปเมื่อมือถือสว่างขึ้น พร้อมจดหมายเชิญไร้ชื่อผู้ส่งที่รอคุณอยู่']],
   encounter: ['เลือกซึ่งกันและกัน', [
    'เมื่อเชื่อมต่อสำเร็จ ทุ่งหญ้าอีกฝั่งของสัญญาณก็ปรากฏตรงหน้า สิ่งมีชีวิตตัวน้อยเอียงคอมองคุณ',
    'ยังไม่ทันเอ่ยคำทัก มันก็ยื่นมือออกมาก่อน ไม่ใช่ระบบจับคู่ แต่เป็นการเลือกซึ่งกันและกัน']],
   arena: ['ศึกพาร์ตเนอร์ทัวร์นาเมนต์', [
    'ศึกพาร์ตเนอร์ทัวร์นาเมนต์ที่จัดขึ้นทุกสี่ปี คือเวทีสูงสุดในฝันของเทมเมอร์และคู่หูทุกคน',
    'ปีนี้เดิมพันหนักกว่าเดิม ลูเมน เหล็กดำ และฝั่งรอยแยกต่างมารวมตัวกันเพื่อตามหาผู้ที่จะปกป้องโลก']],
   gate: ['ก้าวสู่สังเวียน', [
    'ลูเมนเชื่อในความเข้าใจ เหล็กดำเชื่อในวินัย ส่วนรอยแยกหวังเพียงการยอมรับ สามอุดมการณ์มาปะทะกันบนเวทีเดียว',
    'ไม่ได้วัดกันแค่ท่าไม้ตาย แต่รวมถึงการดูแลและใจที่ตรงกัน การได้สิทธิ์เข้าร่วมคือคำสัญญาแรกของพวกคุณ']],
   invitation: ['คำเชิญสำหรับพวกคุณทั้งสอง', [
    'จดหมายเชิญอยู่ในมือคุณแล้ว คู่หูข้างกายรีบเข้ามาดมด้วยแววตาเป็นประกาย',
    'ข้างหน้ายังเต็มไปด้วยปริศนาและรอยแยกที่ยังไม่สงบ แต่มันยังคงยืนเคียงข้างคุณ ออกเดินทางกันเลย!']]
  },
  guideSection: 'การเชื่อมต่อ',
  dialogue: {
   greeting: 'เชื่อมต่อสำเร็จแล้ว! สวัสดีจ้า ฉันชื่อไอจัง ไกด์ประจำตัวของคุณเอง!',
   surprise: 'ดะ เดี๋ยวก่อน... แมวพูดได้เหรอเนี่ย?!',
   offer: 'ตกใจเหรอ? เปลี่ยนเป็นร่างนี้แล้วคุยง่ายขึ้นไหมนะ?',
   ready: 'ฮิฮิ งั้นทีนี้ตั้งใจตามฉันมาได้แล้วเนอะ?'
  },
  chooseLine: 'ทั้งสองร่างคือตัวฉันแท้ ๆ เลย! อยากให้ฉันอยู่ข้าง ๆ ในร่างไหนดี? เปลี่ยนได้ตลอดในเมนูตั้งค่านะ',
  choose: {catgirl: 'ใช้ร่างสาวน้อยหูแมวเลย!', cat: 'ร่างลูกแมวน่ารักกว่า'},
  previous: 'ก่อนหน้า', replay: 'ดูตั้งแต่ต้น', resumed: 'เล่นต่อจากจุดที่ค้างไว้แล้วนะ',
  backdropFailed: 'วิดีโอพื้นหลังโหลดไม่ขึ้นชั่วคราว แต่ยังอ่านเนื้อเรื่องต่อได้ตามปกตินะ',
  guideAppearance: 'รูปลักษณ์ไอจัง', guideAppearanceHint: 'ไม่ว่าจะลูกแมวหรือสาวน้อยหูแมวก็คือไอจังคนเดียวกัน สลับเปลี่ยนได้ทุกเมื่อ',
  portraitLabel: 'ไอจัง ({form})'
 },
 vi: {
  name: 'Ai-chan', player: 'Bạn', forms: {cat: 'Mèo con', catgirl: 'Cô gái mèo'},
  sections: {
   world: ['Thế giới sơ khai', [
    'Vô số ảnh chụp, tin nhắn và nỗi lòng chưa kịp gửi chìm sâu xuống đường truyền mạng.',
    'Hòa cùng AI đang thức tỉnh, tàu điện giữa đồng cỏ và tủ lạnh cạnh dung nham dựng nên một thế giới mới.']],
   birth: ['Sinh mệnh điện tử thức tỉnh', [
    'Giữa thủy triều dữ liệu yếu ớt, những nỗi lòng được hồi đáp hết lần này đến lần khác đã ngưng tụ thành trái tim dữ liệu đầu tiên biết đập.',
    'Lông, vảy và đôi mắt dần hình thành quanh trái tim ấy. Sinh mệnh điện tử biết vui biết giận đã thức tỉnh.']],
   rift: ['Khe nứt mất kiểm soát', [
    'Nhưng ấm ức và ác ý cũng dồn ứ nơi đáy sâu, xé toạc không gian thành khe nứt nhiễu sóng.',
    'Không phải sinh mệnh khe nứt nào cũng là kẻ thù. Mối họa thật sự là làn sóng nhiễu đang xóa trắng thế giới từng ô một.']],
   phone: ['Kết nối điện thoại', [
    'Một tín hiệu cầu cứu bướng bỉnh vượt qua hai thế giới, lướt qua hàng triệu màn hình rồi dừng lại trong tay bạn.',
    'Giữa ngày bình thường, điện thoại chợt sáng lên với lá thư mời không tên người gửi.']],
   encounter: ['Lựa chọn nhau', [
    'Kết nối vừa thông, thảo nguyên bên kia đường truyền hiện ra. Một sinh linh nhỏ nghiêng đầu nhìn bạn.',
    'Chưa kịp mở lời, nó đã chìa tay ra trước. Không phải hệ thống sắp đặt, mà là cả hai tự chọn nhau.']],
   arena: ['Giải Đấu Bạn Đồng Hành', [
    'Tổ chức bốn năm một lần, Giải Đấu Bạn Đồng Hành là sân khấu mơ ước của mọi Tamer và bạn đồng hành.',
    'Năm nay trọng trách nặng nề hơn: Tâm Huy, Hắc Thiết và Khe Nứt cùng hội tụ để tìm người bảo vệ thế giới.']],
   gate: ['Bước lên đấu trường', [
    'Tâm Huy tin vào thấu hiểu, Hắc Thiết tin kỷ luật, còn Khe Nứt chỉ mong được đón nhận. Ba niềm tin cùng lên một sàn đấu.',
    'Không chỉ so chiêu thức, mà còn so cả sự chăm sóc mỗi ngày và độ ăn ý. Giành tư cách dự giải là lời hẹn đầu tiên của hai bạn.']],
   invitation: ['Lá thư mời của riêng hai bạn', [
    'Lá thư mời nằm gọn trên tay bạn. Bạn đồng hành bên cạnh tò mò ghé lại ngửi khẽ, mắt sáng long lanh.',
    'Phía trước còn nhiều ẩn số và khe nứt chưa yên, nhưng nó vẫn sát cánh bên bạn. Xuất phát thôi!']]
  },
  guideSection: 'Kết nối',
  dialogue: {
   greeting: 'Kết nối thành công! Chào bạn, mình là Ai-chan, hướng dẫn viên riêng của bạn đây!',
   surprise: 'Khoan... khoan đã... con mèo vừa nói chuyện à?!',
   offer: 'Làm bạn giật mình à? Đổi sang dáng này có dễ nói chuyện hơn không?',
   ready: 'Tuyệt vời! Giờ tập trung nghe mình dẫn đường nhé?'
  },
  chooseLine: 'Cả hai hình dáng đều là chính mình trăm phần trăm! Bạn muốn dáng nào đi cùng? Đổi lúc nào cũng được trong Cài đặt nhé.',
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
