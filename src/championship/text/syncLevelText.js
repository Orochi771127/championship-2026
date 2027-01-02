// Five-locale copy for Sync Level (OWNER_APPROVED_ADAPTATION 2026-11-09): the
// post-battle EXP panel, level badges and the breakthroughs. Each breakthrough
// line says what the level really does in each engine (see productSyncLevel.js).
import { deepFreeze } from '../contracts/championshipContracts.js';
import { getLocale } from './locale.js';
import {withHans} from './zhHans.js';

export const SYNC_LEVEL_COPY = withHans(deepFreeze({
  'zh-Hant': {
    'panel.kicker': '心核同步', 'panel.title': '同步經驗', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP・TP +{value}%', 'overflow': '滿級溢出經驗轉化為經驗結晶 +{value}', 'capped': 'Lv.{level} 上限・融合同種升星',
    'breakthrough': '心核突破！', 'cap': '本戰同步上限 Lv.{level}', 'crown': '巔峰傳奇金冠',
    'STRIKE': '攻擊潛力進階・數據競技場戰力 +2%', 'GUARD': '防禦潛力進階・數據競技場戰力 +2%',
    'TEMPO': '速度與副屬性潛力進階・數據競技場戰力 +2%', 'SIGNATURE': '攻擊潛力再度進階・數據競技場戰力 +2%',
    'CROWN': '全四維潛力進階・解鎖金冠・溢出經驗轉結晶',
    'STRIKE.title': 'Lv.10 攻勢突破', 'GUARD.title': 'Lv.20 守勢突破', 'TEMPO.title': 'Lv.30 節奏突破', 'SIGNATURE.title': 'Lv.40 必殺突破', 'CROWN.title': 'Lv.50 巔峰共鳴',
    'fusion.rel.same': '同種 ×1.0', 'fusion.rel.lower': '同線 ×{rate}', 'fusion.rel.cross': '全線 ×{rate}',
    'fusion.pickAll': '全選未鎖定', 'fusion.releaseBtn': '放生', 'fusion.releaseTitle': '確定要放生 {name} 嗎？',
    'fusion.releaseWarn': '放生後將離開牧場，圖鑑紀錄會完整保留。', 'fusion.releaseConfirm': '確認放生',
    'fusion.releaseDone': '已放生 {name}。', 'fusion.releaseLocked': '已鎖定保護，請先解鎖再放生。',
    'fusion.releaseLast': '至少保留 1 隻拍檔', 'fusion.releaseUnavailable': '目前無法放生。',
    'fusion.crossHint': '同種效率最高，異線未鎖定也可融合升星'
  },
  en: {
    'panel.kicker': 'Core Sync', 'panel.title': 'Sync EXP', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP · TP +{value}%', 'overflow': 'Max level! Extra EXP became {value} EXP Crystals', 'capped': 'Lv.{level} cap · Fuse the same species to raise stars',
    'breakthrough': 'Core Breakthrough!', 'cap': 'Sync cap this match: Lv.{level}', 'crown': 'Golden Legend Crown',
    'STRIKE': 'Attack potential up · Data Arena power +2%', 'GUARD': 'Defense potential up · Data Arena power +2%',
    'TEMPO': 'Speed and secondary stat potential up · Data Arena power +2%', 'SIGNATURE': 'Attack potential up again · Data Arena power +2%',
    'CROWN': 'All 4 stats\' potential up · Gold crown unlocked · Extra EXP becomes crystals',
    'STRIKE.title': 'Lv.10 Strike breakthrough', 'GUARD.title': 'Lv.20 Guard breakthrough', 'TEMPO.title': 'Lv.30 Tempo breakthrough', 'SIGNATURE.title': 'Lv.40 Special Move breakthrough', 'CROWN.title': 'Lv.50 Peak Resonance',
    'fusion.rel.same': 'Same ×1.0', 'fusion.rel.lower': 'Line ×{rate}', 'fusion.rel.cross': 'Any ×{rate}',
    'fusion.pickAll': 'Pick unlocked', 'fusion.releaseBtn': 'Release', 'fusion.releaseTitle': 'Release {name}?',
    'fusion.releaseWarn': 'This partner leaves the ranch. Its Dex entry stays.', 'fusion.releaseConfirm': 'Confirm Release',
    'fusion.releaseDone': 'Released {name}.', 'fusion.releaseLocked': 'Locked. Unlock first to release.',
    'fusion.releaseLast': 'Keep at least 1 partner', 'fusion.releaseUnavailable': 'Cannot release right now.',
    'fusion.crossHint': 'Same species pays best; any unlocked partner can fuse'
  },
  ja: {
    'panel.kicker': 'コアシンクロ', 'panel.title': 'シンクロ経験値', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP・TP +{value}%', 'overflow': 'レベル上限であふれた経験値が、経験結晶 +{value} になりました', 'capped': 'Lv.{level} 上限・同種融合で星アップ',
    'breakthrough': 'コア突破', 'cap': 'この試合のシンクロ上限 Lv.{level}', 'crown': '伝説の金冠',
    'STRIKE': '攻撃の伸び +1段階・データアリーナ戦力 +2%', 'GUARD': '防御の伸び +1段階・データアリーナ戦力 +2%',
    'TEMPO': '素早さとサブ能力の伸び +1段階・データアリーナ戦力 +2%', 'SIGNATURE': '攻撃の伸び さらに +1段階・データアリーナ戦力 +2%',
    'CROWN': '4能力すべての伸び +1段階・金冠を解放・あふれた経験値は結晶に',
    'STRIKE.title': 'Lv.10 攻勢突破', 'GUARD.title': 'Lv.20 守勢突破', 'TEMPO.title': 'Lv.30 テンポ突破', 'SIGNATURE.title': 'Lv.40 必殺突破', 'CROWN.title': 'Lv.50 頂点共鳴',
    'fusion.rel.same': '同種 ×1.0', 'fusion.rel.lower': '同系統 ×{rate}', 'fusion.rel.cross': '全系統 ×{rate}',
    'fusion.pickAll': 'ロック外全選択', 'fusion.releaseBtn': '逃がす', 'fusion.releaseTitle': '{name}を逃がしますか？',
    'fusion.releaseWarn': '牧場から離れます（図鑑記録は残ります）。', 'fusion.releaseConfirm': '逃がす',
    'fusion.releaseDone': '{name}を逃がしました。', 'fusion.releaseLocked': 'ロック中です。解除してから逃がしてください。',
    'fusion.releaseLast': 'パートナーは最低1体必要', 'fusion.releaseUnavailable': '今は逃がせません。',
    'fusion.crossHint': '同種が最高効率・異系統でも未ロックなら融合可能'
  },
  th: {
    'panel.kicker': 'ซิงก์แกนหัวใจ', 'panel.title': 'EXP ซิงก์', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP · TP +{value}%', 'overflow': 'เลเวลเต็ม: EXP ส่วนเกินเป็นคริสตัล EXP +{value}', 'capped': 'เลเวลสูงสุด Lv.{level} · หลอมรวมพันธุ์เดียวกันเพื่อเพิ่มดาว',
    'breakthrough': 'แกนหัวใจทะลุขีดจำกัด!', 'cap': 'เพดานซิงก์ของแมตช์นี้ Lv.{level}', 'crown': 'มงกุฎทองตำนาน',
    'STRIKE': 'ศักยภาพโจมตี +1 ขั้น · พลังในดาต้าอารีนา +2%', 'GUARD': 'ศักยภาพป้องกัน +1 ขั้น · พลังในดาต้าอารีนา +2%',
    'TEMPO': 'ศักยภาพความเร็วและค่ารอง +1 ขั้น · พลังในดาต้าอารีนา +2%', 'SIGNATURE': 'ศักยภาพโจมตี +1 ขั้นอีกครั้ง · พลังในดาต้าอารีนา +2%',
    'CROWN': 'ศักยภาพทั้ง 4 ด้าน +1 ขั้น · ปลดล็อกมงกุฎทอง · EXP ส่วนเกินเปลี่ยนเป็นคริสตัล',
    'STRIKE.title': 'Lv.10 ทะลุขีดจำกัด: โจมตี', 'GUARD.title': 'Lv.20 ทะลุขีดจำกัด: ป้องกัน', 'TEMPO.title': 'Lv.30 ทะลุขีดจำกัด: ความเร็ว', 'SIGNATURE.title': 'Lv.40 ทะลุขีดจำกัด: ท่าไม้ตาย', 'CROWN.title': 'Lv.50 เรโซแนนซ์สูงสุด',
    'fusion.rel.same': 'พันธุ์เดียวกัน ×1.0', 'fusion.rel.lower': 'ร่วมสาย ×{rate}', 'fusion.rel.cross': 'ข้ามสาย ×{rate}',
    'fusion.pickAll': 'เลือกทั้งหมดที่ไม่ล็อก', 'fusion.releaseBtn': 'ปล่อย', 'fusion.releaseTitle': 'ยืนยันปล่อย {name}?',
    'fusion.releaseWarn': 'คู่หูจะออกจากฟาร์ม แต่บันทึกสมุดภาพยังอยู่ครบ', 'fusion.releaseConfirm': 'ยืนยันปล่อย',
    'fusion.releaseDone': 'ปล่อย {name} แล้ว', 'fusion.releaseLocked': 'ล็อกป้องกันอยู่ โปรดปลดล็อกก่อนปล่อย',
    'fusion.releaseLast': 'ต้องเหลือคู่หูอย่างน้อย 1 ตัว', 'fusion.releaseUnavailable': 'ไม่สามารถปล่อยได้ตอนนี้',
    'fusion.crossHint': 'พันธุ์เดียวกันคุ้มสุด แต่คู่หูข้ามสายที่ไม่ล็อกก็หลอมได้'
  },
  vi: {
    'panel.kicker': 'Đồng bộ lõi tim', 'panel.title': 'EXP đồng bộ', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP · TP +{value}%', 'overflow': 'Đã tối đa cấp: EXP dư đổi thành +{value} tinh thể EXP', 'capped': 'Giới hạn Lv.{level} · dung hợp cùng loài để lên sao',
    'breakthrough': 'Đột phá lõi tim!', 'cap': 'Giới hạn đồng bộ trận này Lv.{level}', 'crown': 'Vương miện vàng huyền thoại',
    'STRIKE': 'Tiềm năng tấn công +1 bậc · lực chiến Đấu trường Dữ liệu +2%', 'GUARD': 'Tiềm năng phòng thủ +1 bậc · lực chiến Đấu trường Dữ liệu +2%',
    'TEMPO': 'Tiềm năng tốc độ và chỉ số phụ +1 bậc · lực chiến Đấu trường Dữ liệu +2%', 'SIGNATURE': 'Tiềm năng tấn công +1 bậc nữa · lực chiến Đấu trường Dữ liệu +2%',
    'CROWN': 'Cả 4 tiềm năng +1 bậc · mở vương miện vàng · EXP dư đổi thành tinh thể',
    'STRIKE.title': 'Lv.10 Đột phá tấn công', 'GUARD.title': 'Lv.20 Đột phá phòng thủ', 'TEMPO.title': 'Lv.30 Đột phá nhịp độ', 'SIGNATURE.title': 'Lv.40 Đột phá tuyệt chiêu', 'CROWN.title': 'Lv.50 Cộng hưởng đỉnh cao',
    'fusion.rel.same': 'Cùng loài ×1.0', 'fusion.rel.lower': 'Cùng dòng ×{rate}', 'fusion.rel.cross': 'Toàn tuyến ×{rate}',
    'fusion.pickAll': 'Chọn tất cả chưa khóa', 'fusion.releaseBtn': 'Thả', 'fusion.releaseTitle': 'Xác nhận thả {name}?',
    'fusion.releaseWarn': 'Bạn đồng hành sẽ rời nông trại, mục từ điển vẫn giữ.', 'fusion.releaseConfirm': 'Xác nhận thả',
    'fusion.releaseDone': 'Đã thả {name}.', 'fusion.releaseLocked': 'Đang khóa bảo vệ, hãy mở khóa trước khi thả.',
    'fusion.releaseLast': 'Giữ lại ít nhất 1 bạn đồng hành', 'fusion.releaseUnavailable': 'Hiện không thể thả.',
    'fusion.crossHint': 'Cùng loài hiệu quả nhất; bạn đồng hành khác dòng chưa khóa vẫn dung hợp được'
  }
}));

export function syncText(key, values = {}, locale = getLocale()) {
  const table = Object.hasOwn(SYNC_LEVEL_COPY, locale) ? SYNC_LEVEL_COPY[locale] : SYNC_LEVEL_COPY['zh-Hant'];
  const text = Object.hasOwn(table, key) ? table[key] : (SYNC_LEVEL_COPY['zh-Hant'][key] ?? '');
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
