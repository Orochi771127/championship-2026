// Five-locale copy for the tamer skill cards (ROADMAP_R4_20261118). A name and one short line each; the card's picture
// says the rest (in-game copy short: numbers first, no sentences).
import {deepFreeze} from '../contracts/championshipContracts.js';
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const LOCALES = ['zh-Hant', 'en', 'ja', 'th', 'vi'];
// [name, effect] per locale, in LOCALES order.
const ROWS = {
  'basic.cheer': [['加油聲援', '全隊 TP +20%'], ['Cheer', 'Team TP +20%'], ['声援', '全員 TP +20%'], ['เชียร์', 'TP ทีม +20%'], ['Cổ vũ', 'TP đội +20%']],
  'basic.firstAid': [['急救噴霧', '最傷的回 15% HP'], ['First aid', 'Heals your most injured partner for 15% HP'], ['救急スプレー', '一番傷ついた味方 HP +15%'], ['ปฐมพยาบาล', 'ตัวที่เจ็บสุด HP +15%'], ['Sơ cứu', 'Hồi 15% HP cho đồng đội bị thương nặng nhất']],
  'basic.focus': [['專注指令', '下一招必殺 +25%'], ['Focus', 'Next special move +25%'], ['集中指令', '次の必殺 +25%'], ['สมาธิ', 'ท่าไม้ตายถัดไป +25%'], ['Tập trung', 'Tuyệt chiêu kế +25%']],
  'basic.cover': [['掩護指令', '8 秒受傷 −20%'], ['Cover', 'Damage taken −20% for 8s'], ['援護指令', '8 秒 被ダメ −20%'], ['คุ้มกัน', 'รับดาเมจ −20% นาน 8 วิ'], ['Yểm hộ', '8 giây: sát thương nhận vào −20%']],
  'hunter.stunShot': [['麻痺彈', '一名敵人停 2 秒'], ['Paralysis shot', 'Stuns one foe for 2s'], ['麻痺弾', '敵 1 体 2 秒停止'], ['กระสุนอัมพาต', 'ศัตรู 1 ตัวหยุด 2 วิ'], ['Đạn tê liệt', 'Gây choáng 1 địch trong 2 giây']],
  'hunter.weakMark': [['弱點標記', '一名敵人 10 秒受傷 +15%'], ['Weak Point', 'One foe takes +15% damage for 10s'], ['弱点マーク', '敵 1 体 10 秒 被ダメ +15%'], ['มาร์กจุดอ่อน', 'ศัตรู 1 ตัวรับดาเมจ +15% นาน 10 วิ'], ['Đánh dấu', '1 địch nhận thêm 15% sát thương trong 10 giây']],
  'hunter.smoke': [['干擾煙幕', '敵方 TP −30%'], ['Smoke screen', 'Foes\' TP −30%'], ['煙幕', '敵 TP −30%'], ['ม่านควัน', 'TP ศัตรู −30%'], ['Màn khói', 'TP địch −30%']],
  'hunter.snare': [['陷阱繩', '全體敵人停 1 秒'], ['Snare', 'Stuns all foes for 1s'], ['トラップロープ', '敵全員 1 秒停止'], ['บ่วงดัก', 'ศัตรูทั้งหมดหยุด 1 วิ'], ['Bẫy dây', 'Gây choáng mọi địch trong 1 giây']],
  'breeder.nutrient': [['營養劑', '全隊 HP +10%'], ['Nutrient', 'Team HP +10%'], ['栄養剤', '全員 HP +10%'], ['อาหารเสริม', 'HP ทีม +10%'], ['Dinh dưỡng', 'HP đội +10%']],
  'breeder.calm': [['鎮靜香', '解除全隊異常'], ['Calming incense', 'Cures all team ailments'], ['鎮静香', '全員の状態異常を解除'], ['กำยานสงบใจ', 'ล้างสถานะผิดปกติให้ทั้งทีม'], ['Hương an thần', 'Xóa hiệu ứng xấu cho cả đội']],
  'breeder.vitality': [['活力循環', '10 秒每 2 秒 HP +2%'], ['Vitality', 'HP +2% every 2s for 10s'], ['活力循環', '10 秒間、2 秒ごと HP +2%'], ['วงจรพลัง', 'HP +2% ทุก 2 วิ นาน 10 วิ'], ['Sinh lực', 'Hồi 2% HP mỗi 2 giây trong 10 giây']],
  'breeder.guts': [['毅力', '下次致命傷留 1 HP'], ['Guts', 'Next fatal hit leaves 1 HP'], ['根性', '次の致命傷を HP 1 で耐える'], ['ใจสู้', 'ครั้งหน้าที่จะล้ม เหลือ 1 HP แทน'], ['Kiên cường', 'Còn 1 HP khi trúng đòn chí tử tiếp theo']],
  'commander.charge': [['全軍突擊', '8 秒傷害 +15%'], ['Charge', 'Damage +15% for 8s'], ['全軍突撃', '8 秒 与ダメ +15%'], ['บุกเต็มกำลัง', '8 วิ ดาเมจ +15%'], ['Xung phong', '8 giây: sát thương +15%']],
  'commander.critDrill': [['爆擊教範', '8 秒爆擊 +15'], ['Crit drill', 'Crit +15 for 8s'], ['クリティカル教範', '8 秒 クリティカル +15'], ['ตำราคริติคอล', '8 วิ คริ +15'], ['Giáo trình chí mạng', '8 giây: chí mạng +15']],
  'commander.link': [['連攜號令', '全隊冷卻減半'], ['Link order', 'Team cooldowns halved'], ['連携号令', '全員のクールダウン半減'], ['คำสั่งประสาน', 'คูลดาวน์ทั้งทีมลดครึ่งหนึ่ง'], ['Hiệu lệnh', 'Giảm 50% hồi chiêu cả đội']],
  'commander.awaken': [['覺醒共鳴', '爆裂量表 +25%'], ['Awaken', 'Burst gauge +25%'], ['覚醒共鳴', 'バーストゲージ +25%'], ['ปลุกพลัง', 'เกจเบิร์สต์ +25%'], ['Thức tỉnh', 'Thanh bùng nổ +25%']],
  'trader.bounty': [['賞金加碼', '勝利 Bits +20%'], ['Bounty up', 'Win: Bits +20%'], ['賞金アップ', '勝利 ビット +20%'], ['เพิ่มรางวัล', 'ชนะ: บิต +20%'], ['Thưởng thêm', 'Thắng: Bit +20%']],
  'trader.sync': [['同步增幅', '勝利同步 EXP +25%'], ['Sync boost', 'Win: Sync EXP +25%'], ['シンクロブースト', '勝利 シンクロ EXP +25%'], ['เพิ่มซิงก์', 'ชนะ: EXP ซิงก์ +25%'], ['Tăng đồng bộ', 'Thắng: EXP đồng bộ +25%']],
  'trader.probe': [['結晶探測', '勝利結晶 +30'], ['Crystal probe', 'Win: crystals +30'], ['結晶探知', '勝利 結晶 +30'], ['เรดาร์คริสตัล', 'ชนะ: คริสตัล +30'], ['Dò tinh thể', 'Thắng: tinh thể +30']],
  'trader.lucky': [['幸運籤', '勝利 30% 得轉蛋券'], ['Lucky draw', 'Win: 30% chance of a Gacha Ticket'], ['幸運くじ', '勝利時 30% でガチャチケット'], ['สลากโชค', 'ชนะ: 30% ได้ตั๋วกาชา'], ['Thăm may mắn', 'Thắng: 30% cơ hội nhận vé gacha']]
};
const UI = {
  'hand': ['馴獸師技能卡', 'Skill Cards', 'テイマースキルカード', 'การ์ดสกิลเทมเมอร์', 'Thẻ kỹ năng Tamer'],
  'hint': ['上滑丟出', 'Swipe up to play', '上にスワイプで投げる', 'ปัดขึ้นเพื่อโยน', 'Vuốt lên để ném'],
  'wait': ['{seconds} 秒', '{seconds}s', '{seconds} 秒', '{seconds} วิ', '{seconds} giây'],
  'NOT_READY': ['還沒好', 'Not yet', '準備中', 'ยังไม่พร้อม', 'Chưa được'],
  'ALREADY_PLAYED': ['已使用', 'Used', '使用済み', 'ใช้แล้ว', 'Đã dùng']
};
export const SKILL_CARD_COPY = withHans(deepFreeze(Object.fromEntries(LOCALES.map((locale, i) => [locale, {
  ...Object.fromEntries(Object.entries(ROWS).flatMap(([id, row]) => [[`${id}.name`, row[i][0]], [`${id}.effect`, row[i][1]]])),
  ...Object.fromEntries(Object.entries(UI).map(([key, row]) => [key, row[i]]))
}]))));

export function skillCardText(key, params = null, locale = getLocale()) {
  const table = SKILL_CARD_COPY[locale] ?? SKILL_CARD_COPY['zh-Hant'];
  const template = table[key] ?? SKILL_CARD_COPY['zh-Hant'][key] ?? key;
  return params ? template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match)) : template;
}
