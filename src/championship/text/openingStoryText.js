import {uiText} from './uiText.js';
import {getLocale} from './locale.js';
import {getOpeningBrandTerms} from './brandTerms.js';
import {withHans} from './zhHans.js';

// Only these authored story paragraphs and opening letters use the brand terms.
// Source strings remain translation keys; saved names and technical IDs are untouched.
const SOURCE = [
  '每四年舉辦一次的\n拍檔錦標賽。',
  '取得參賽資格，\n正是身為真正拍檔馴獸師的證明。',
  '而今天，你也迎來了\n參加拍檔錦標賽的機會。\n\n奪下勝利吧！\n拍檔錦標賽！',
  '好像已經收到郵件了。',
  '從現在起，你也是拍檔馴獸師了。\n與夥伴一起，朝冠軍賽優勝邁進吧！\n贈禮應該就快送到了。',
  '這顆培育蛋送給你。\n請替牠取個名字。',
  '請替培育蛋取名字',
  '歡迎來到數位世界。\n首先，請輸入姓名，完成馴獸師登錄。'
];
const COPY = withHans({
  'zh-Hant': ({creature:c,tournament:t}) => [
    `每四年才燃起一次戰火的\n${t}。`, `親手握住入場資格的那一刻，\n才算是真正獨當一面的${c}馴獸師。`,
    `而今天，命運的入場券\n終於在你的螢幕前亮了起來。\n\n去奪下桂冠吧！\n${t}！`, '叮咚！信箱裡躺著一封新郵件。'],
  en: ({creature:c,tournament:t}) => [
    `Once every four years, the fires of\nthe ${t} ignite.`, `Holding that entry pass\nis the proof of a true ${c} Tamer.`,
    `And today, your own ticket\nlights up before your eyes.\n\nGo seize the crown!\nThe ${t}!`, 'Ding! A new letter just landed in your inbox.'],
  ja: ({creature:c,tournament:t}) => [
    `四年に一度、熱戦の火ぶたが切られる\n${t}。`, `出場資格をその手につかむことこそ、\n一人前の${c}テイマーである証。`,
    `そして今日、運命の招待状が\nあなたの画面にともった。\n\n栄冠をつかみ取れ！\n${t}！`, 'ピコン――メールボックスに新着メールが届いている。'],
  th: ({creature:c,tournament:t}) => [
    `ทุกสี่ปี เปลวไฟแห่ง\n${t} จะลุกโชนขึ้นอีกครั้ง`, `วินาทีที่ได้กำสิทธิ์เข้าแข่งขันไว้ในมือ\nคือบทพิสูจน์ของเทมเมอร์${c}ตัวจริง`,
    `และวันนี้ บัตรเชิญแห่งโชคชะตา\nก็สว่างขึ้นตรงหน้าคุณแล้ว\n\nออกไปคว้ามงกุฎแชมป์กันเลย!\n${t}!`, 'ติ๊ง— มีจดหมายฉบับใหม่ส่งมาถึงกล่องข้อความแล้ว'],
  vi: ({creature:c,tournament:t}) => [
    `Bốn năm một lần, ngọn lửa của\n${t} lại bùng cháy.`, `Nắm chắc tấm vé và giành quyền tham dự\nchính là minh chứng của một Tamer ${c} thực thụ.`,
    `Và hôm nay, tấm vé định mệnh\nđã bừng sáng ngay trước mắt bạn.\n\nHãy đoạt lấy ngôi vương!\n${t}!`, 'Tinh— một bức thư mới vừa rơi vào hộp thư đến.']
});
export function openingStoryText(source) {
  const rawIndex = SOURCE.indexOf(source);
  if (rawIndex < 0) return uiText(source);
  const index = rawIndex;
  const locale = getLocale();
  const terms=getOpeningBrandTerms(locale);
  if(index>=4)return (LETTER_COPY[locale]??LETTER_COPY['zh-Hant'])(terms)[index-4];
  return (COPY[locale] ?? COPY['zh-Hant'])(terms)[index];
}

// Owner 2026-12-18 「可以重寫開場」: the letters carry the opening's knock. The welcome letter brings the
// entry form Ai-chan promised; the gift box knocks; the egg is the one that was knocking all along.
// Index 3 is the welcome letter before the tamer licence.
const LETTER_COPY=withHans({
  'zh-Hant':({creature:c,egg:e})=>[
    `報名完成！你是正式的${c}馴獸師了。\n協會的贈禮寄到了。\n箱子裡，有東西在敲。`,
    `叩、叩。是${e}在敲殼。\n幫裡面的小傢伙取個名字吧。`,`幫${e}取個名字`,
    '報名表到了。\n先在馴獸師欄寫上你的名字。'],
  en:({creature:c,egg:e})=>[
    `Registration complete! You're an official ${c} Tamer now.\nThe Association's gift just arrived.\nSomething inside the box is knocking.`,
    `Knock, knock. It's the ${e}, tapping its shell.\nGive the little one inside a name.`,`Name your ${e}`,
    'Your entry form is here.\nFirst, write your name in the tamer box.'],
  ja:({creature:c,egg:e})=>[
    `エントリー完了！今日からあなたは正式な${c}テイマー。\n協会からの贈り物が届いたよ。\n箱の中で、何かがノックしてる。`,
    `コン、コン。${e}が殻をたたいてる。\n中の子に名前を付けてあげよう。`,`${e}に名前を付けよう`,
    'エントリー用紙が届いた。\nまずはテイマー欄に名前を書こう。'],
  th:({creature:c,egg:e})=>[
    `สมัครเรียบร้อย! ตอนนี้คุณเป็นเทมเมอร์${c}อย่างเป็นทางการแล้ว\nของขวัญจากสมาคมมาถึงแล้ว\nมีอะไรบางอย่างเคาะอยู่ในกล่อง`,
    `ก๊อก ก๊อก ${e}กำลังเคาะเปลือก\nตั้งชื่อให้เจ้าตัวเล็กข้างในกันเถอะ`,`ตั้งชื่อให้${e}`,
    'ใบสมัครมาถึงแล้ว\nก่อนอื่น เขียนชื่อคุณในช่องเทมเมอร์'],
  vi:({creature:c,egg:e})=>[
    `Đăng ký xong! Giờ bạn là Tamer ${c} chính thức.\nQuà của Hiệp hội đã tới.\nCó thứ gì đó đang gõ trong hộp.`,
    `Cốc, cốc. ${e} đang gõ vỏ.\nĐặt tên cho bé con bên trong nhé.`,`Đặt tên cho ${e}`,
    'Đơn đăng ký đã tới.\nTrước tiên, hãy viết tên bạn vào ô Tamer.']
});
