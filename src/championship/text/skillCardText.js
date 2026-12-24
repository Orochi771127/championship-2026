// Five-locale copy for the tamer skill cards (ROADMAP_R4_20261118). A name and one short line each; the card's picture
// says the rest (in-game copy short: numbers first, no sentences).
import {deepFreeze} from '../contracts/championshipContracts.js';
import {getLocale} from './locale.js';
import {withHans} from './zhHans.js';

const LOCALES = ['zh-Hant', 'en', 'ja', 'th', 'vi'];
// [name, effect] per locale, in LOCALES order.
const ROWS = {
  'basic.cheer': [['加油聲援', '全隊 TP +15%'], ['Cheer', 'Team TP +15%'], ['声援', '全員 TP +15%'], ['เชียร์', 'TP ทีม +15%'], ['Cổ vũ', 'TP đội +15%']],
  'basic.firstAid': [['急救噴霧', '最傷的回 12% HP'], ['First aid', 'Heals your most injured partner for 12% HP'], ['救急スプレー', '一番傷ついた味方 HP +12%'], ['ปฐมพยาบาล', 'ตัวที่เจ็บสุด HP +12%'], ['Sơ cứu', 'Hồi 12% HP cho đồng đội bị thương nặng nhất']],
  'basic.focus': [['專注指令', '下一招必殺 +25%'], ['Focus', 'Next special move +25%'], ['集中指令', '次の必殺 +25%'], ['สมาธิ', 'ท่าไม้ตายถัดไป +25%'], ['Tập trung', 'Tuyệt chiêu kế +25%']],
  'basic.cover': [['掩護指令', '8 秒受傷 −15%'], ['Cover', 'Damage taken −15% for 8s'], ['援護指令', '8 秒 被ダメ −15%'], ['คุ้มกัน', 'รับดาเมจ −15% นาน 8 วิ'], ['Yểm hộ', '8 giây: sát thương nhận vào −15%']],
  'hunter.stunShot': [['麻痺彈', '一名敵人停 2 秒'], ['Paralysis shot', 'Stuns one foe for 2s'], ['麻痺弾', '敵 1 体 2 秒停止'], ['กระสุนอัมพาต', 'ศัตรู 1 ตัวหยุด 2 วิ'], ['Đạn tê liệt', 'Gây choáng 1 địch trong 2 giây']],
  'hunter.weakMark': [['弱點標記', '一名敵人 10 秒受傷 +30%'], ['Weak Point', 'One foe takes +30% damage for 10s'], ['弱点マーク', '敵 1 体 10 秒 被ダメ +30%'], ['มาร์กจุดอ่อน', 'ศัตรู 1 ตัวรับดาเมจ +30% นาน 10 วิ'], ['Đánh dấu', '1 địch nhận thêm 30% sát thương trong 10 giây']],
  'hunter.smoke': [['干擾煙幕', '敵方 TP −25%'], ['Smoke screen', 'Foes\' TP −25%'], ['煙幕', '敵 TP −25%'], ['ม่านควัน', 'TP ศัตรู −25%'], ['Màn khói', 'TP địch −25%']],
  'hunter.snare': [['陷阱繩', '全體敵人停 1 秒'], ['Snare', 'Stuns all foes for 1s'], ['トラップロープ', '敵全員 1 秒停止'], ['บ่วงดัก', 'ศัตรูทั้งหมดหยุด 1 วิ'], ['Bẫy dây', 'Gây choáng mọi địch trong 1 giây']],
  'breeder.nutrient': [['營養劑', '全隊 HP +8%'], ['Nutrient', 'Team HP +8%'], ['栄養剤', '全員 HP +8%'], ['อาหารเสริม', 'HP ทีม +8%'], ['Dinh dưỡng', 'HP đội +8%']],
  'breeder.calm': [['鎮靜香', '解除異常・全隊 HP +6%'], ['Calming incense', 'Cures ailments, team HP +6%'], ['鎮静香', '状態異常解除・全員 HP +6%'], ['กำยานสงบใจ', 'ล้างสถานะผิดปกติ · HP ทีม +6%'], ['Hương an thần', 'Xóa hiệu ứng xấu, HP đội +6%']],
  'breeder.vitality': [['活力循環', '10 秒每 2 秒 HP +3%'], ['Vitality', 'HP +3% every 2s for 10s'], ['活力循環', '10 秒間、2 秒ごと HP +3%'], ['วงจรพลัง', 'HP +3% ทุก 2 วิ นาน 10 วิ'], ['Sinh lực', 'Hồi 3% HP mỗi 2 giây trong 10 giây']],
  'breeder.guts': [['毅力', '下次致命傷留 1 HP'], ['Guts', 'Next fatal hit leaves 1 HP'], ['根性', '次の致命傷を HP 1 で耐える'], ['ใจสู้', 'ครั้งหน้าที่จะล้ม เหลือ 1 HP แทน'], ['Kiên cường', 'Còn 1 HP khi trúng đòn chí tử tiếp theo']],
  'commander.charge': [['全軍突擊', '8 秒傷害 +25%'], ['Charge', 'Damage +25% for 8s'], ['全軍突撃', '8 秒 与ダメ +25%'], ['บุกเต็มกำลัง', '8 วิ ดาเมจ +25%'], ['Xung phong', '8 giây: sát thương +25%']],
  'commander.critDrill': [['爆擊教範', '8 秒爆擊率 +28%'], ['Crit drill', 'Crit chance +28% for 8s'], ['クリティカル教範', '8 秒 クリティカル率 +28%'], ['ตำราคริติคอล', '8 วิ โอกาสคริ +28%'], ['Giáo trình chí mạng', '8 giây: tỉ lệ chí mạng +28%']],
  'commander.link': [['連攜號令', '全隊 TP +30%'], ['Link order', 'Team TP +30%'], ['連携号令', '全員 TP +30%'], ['คำสั่งประสาน', 'TP ทีม +30%'], ['Hiệu lệnh', 'TP đội +30%']],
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
