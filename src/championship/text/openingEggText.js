import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';
const COPY=withHans({
 'zh-Hant':{title:'挑一顆蛋吧',hint:'你的拍檔就在裡面。',egg:'蛋 {n}',confirm:'就這顆',back:'返回選蛋',cancel:'取消新遊戲',
  tap:'敲一下蛋殼看看',answer:'我才敲一下，\n牠敲了兩下耶！',toName:'幫牠取名字',partnerBox:'拍檔',partnerNote:'留給牠自己簽'},
 en:{title:'Pick an egg',hint:'Your partner is inside.',egg:'Egg {n}',confirm:'This one!',back:'Back to eggs',cancel:'Cancel new game',
  tap:'Give the shell a tap',answer:'I only tapped once,\nand it tapped back twice!',toName:'Give it a name',partnerBox:'Partner',partnerNote:'Leave it for them to sign'},
 ja:{title:'タマゴを1つ選ぼう',hint:'パートナーは、この中にいるよ。',egg:'タマゴ {n}',confirm:'この子にする',back:'タマゴ選びに戻る',cancel:'ニューゲームを取り消す',
  tap:'殻を一回たたいてみて',answer:'一回たたいただけで、\n二回も返ってきた！',toName:'名前をつける',partnerBox:'パートナー',partnerNote:'本人がサインするよ'},
 th:{title:'เลือกไข่สักใบสิ',hint:'คู่หูของคุณอยู่ข้างในนี้แหละ',egg:'ไข่ {n}',confirm:'เอาใบนี้แหละ',back:'กลับไปเลือกไข่',cancel:'ยกเลิกเกมใหม่',
  tap:'ลองเคาะเปลือกไข่สักครั้งสิ',answer:'ฉันเคาะแค่ครั้งเดียวเอง\nมันเคาะกลับมาตั้งสองครั้ง!',toName:'ตั้งชื่อให้มัน',partnerBox:'คู่หู',partnerNote:'เว้นไว้ให้เจ้าตัวเซ็นเอง'},
 vi:{title:'Chọn một quả trứng đi',hint:'Bạn đồng hành của bạn ở trong đó.',egg:'Trứng {n}',confirm:'Quả này nhé!',back:'Quay lại chọn trứng',cancel:'Hủy trò chơi mới',
  tap:'Gõ thử vào vỏ trứng một cái xem',answer:'Mình gõ có một cái,\nnó gõ lại tận hai cái!',toName:'Đặt tên cho nó',partnerBox:'Bạn đồng hành',partnerNote:'Để trống cho nó tự ký'}
});
export function openingEggText(){return COPY[getLocale()]??COPY['zh-Hant'];}
