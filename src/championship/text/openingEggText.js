import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';
const COPY=withHans({
 'zh-Hant':{title:'選擇你的起始蛋',hint:'每顆都在敲。選一顆，再替牠取名字。',egg:'蛋 {n}',confirm:'選這顆蛋',back:'返回選蛋',cancel:'取消新遊戲'},
 en:{title:'Choose your first egg',hint:'They are all knocking. Pick one, then name it.',egg:'Egg {n}',confirm:'Choose this egg',back:'Back to eggs',cancel:'Cancel new game'},
 ja:{title:'最初のタマゴを選ぼう',hint:'どれもノックしてる。1つ選んで、名前を付けよう。',egg:'タマゴ {n}',confirm:'このタマゴにする',back:'タマゴ選びに戻る',cancel:'ニューゲームを取り消す'},
 th:{title:'เลือกไข่ใบแรกของคุณ',hint:'ทุกใบกำลังเคาะ เลือกหนึ่งใบ แล้วตั้งชื่อให้คู่หู',egg:'ไข่ {n}',confirm:'เลือกไข่ใบนี้',back:'กลับไปเลือกไข่',cancel:'ยกเลิกเกมใหม่'},
 vi:{title:'Chọn quả trứng đầu tiên',hint:'Quả nào cũng đang gõ. Chọn một quả rồi đặt tên nhé.',egg:'Trứng {n}',confirm:'Chọn trứng này',back:'Quay lại chọn trứng',cancel:'Hủy trò chơi mới'}
});
export function openingEggText(){return COPY[getLocale()]??COPY['zh-Hant'];}
