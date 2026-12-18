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
  '請替培育蛋取名字'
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

// Owner 2026-12-18/19: the player's partner is the egg. The Association's one letter hands it over ({tamer} is
// filled by the opening), and Ai-chan asks for its name once it has tapped back. Order: the gift with eight eggs
// to choose from, the gift of one fixed egg, the egg's name.
const LETTER_COPY=withHans({
  'zh-Hant':()=>['{tamer}，歡迎加入！\n協會要送你一顆蛋，自己挑吧。','{tamer}，歡迎加入！\n協會要送你一顆蛋。','這就是你們的暗號囉。\n要叫牠什麼名字？'],
  en:()=>['Welcome aboard, {tamer}!\nThe Association has an egg for you. Go on, pick one.','Welcome aboard, {tamer}!\nThe Association has an egg for you.','That\'s your secret signal now.\nWhat will you call it?'],
  ja:()=>['{tamer}さん、ようこそ！\n協会からタマゴを1つ贈ります。好きなのを選んでね。','{tamer}さん、ようこそ！\n協会からタマゴを1つ贈ります。','これで、ふたりの合図ができたね。\n名前は何にする？'],
  th:()=>['ยินดีต้อนรับนะ {tamer}!\nสมาคมมีไข่ให้หนึ่งใบ เลือกเองได้เลย','ยินดีต้อนรับนะ {tamer}!\nสมาคมมีไข่ให้คุณหนึ่งใบ','นี่ไง รหัสลับของทั้งคู่\nจะตั้งชื่อว่าอะไรดี?'],
  vi:()=>['Chào mừng {tamer}!\nHiệp hội tặng bạn một quả trứng, tự chọn nhé.','Chào mừng {tamer}!\nHiệp hội tặng bạn một quả trứng.','Vậy là hai bạn có ám hiệu rồi đó.\nBạn muốn gọi nó là gì?']
});
