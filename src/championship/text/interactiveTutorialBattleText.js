import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';
const COPY=withHans({
 'zh-Hant':{policy:'這是示範對戰。結果如實顯示；勝、負或平手均可結束示範，繼續教學。隊伍、獎金與戰績不會帶回牧場。',end:'結束示範並繼續'},
 en:{policy:'This is just a demo battle. Win, lose or draw, you can move on. The team, prizes and records here won\'t carry over to your ranch.',end:'Finish demo and continue'},
 ja:{policy:'これはお試しバトル。勝っても負けても引き分けでも、そのままチュートリアルを続けられるよ。チーム・賞金・戦績は牧場には持ち帰れません。',end:'体験を終了して続ける'},
 th:{policy:'แมตช์นี้เป็นการสาธิต ผลแพ้ชนะเป็นของจริง จะชนะ แพ้ หรือเสมอก็ไปบทเรียนต่อไปได้เลย แต่ทีม เงินรางวัล และสถิติจะไม่ติดกลับไปที่ฟาร์มนะ',end:'จบการสาธิตและเรียนต่อ'},
 vi:{policy:'Đây là trận đấu mẫu, đánh ra sao thì kết quả hiện vậy. Thắng, thua hay hòa đều có thể kết thúc và học tiếp. Đội hình, tiền thưởng và thành tích trận này không mang về trang trại.',end:'Kết thúc trận mẫu và tiếp tục'}
});
export function tutorialBattleText(){return COPY[getLocale()]??COPY['zh-Hant'];}
