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
    'STRIKE.title': 'Lv.10 攻勢突破', 'GUARD.title': 'Lv.20 守勢突破', 'TEMPO.title': 'Lv.30 節奏突破', 'SIGNATURE.title': 'Lv.40 必殺突破', 'CROWN.title': 'Lv.50 巔峰共鳴'
  },
  en: {
    'panel.kicker': 'Core Sync', 'panel.title': 'Sync EXP', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP · TP +{value}%', 'overflow': 'Extra EXP turned into {value} EXP Crystals', 'capped': 'Lv.{level} max · fuse the same species to star up',
    'breakthrough': 'Core Breakthrough!', 'cap': 'Sync cap this match: Lv.{level}', 'crown': 'Legend crown',
    'STRIKE': 'Attack potential up · Data Arena power +2%', 'GUARD': 'Defense potential up · Data Arena power +2%',
    'TEMPO': 'Speed and secondary stat potential up · Data Arena power +2%', 'SIGNATURE': 'Attack potential up again · Data Arena power +2%',
    'CROWN': 'All 4 stats\' potential up · gold crown · extra EXP becomes crystals',
    'STRIKE.title': 'Lv.10 Strike breakthrough', 'GUARD.title': 'Lv.20 Guard breakthrough', 'TEMPO.title': 'Lv.30 Tempo breakthrough', 'SIGNATURE.title': 'Lv.40 Special Move breakthrough', 'CROWN.title': 'Lv.50 Peak Resonance'
  },
  ja: {
    'panel.kicker': 'コアシンクロ', 'panel.title': 'シンクロ経験値', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP・TP +{value}%', 'overflow': 'あふれた経験値が高純度経験結晶 +{value} になりました', 'capped': 'Lv.{level} 上限・同種融合で星アップ',
    'breakthrough': 'コア突破', 'cap': 'この試合のシンクロ上限 Lv.{level}', 'crown': '伝説の金冠',
    'STRIKE': '攻撃の伸び +1段階・データアリーナ戦力 +2%', 'GUARD': '防御の伸び +1段階・データアリーナ戦力 +2%',
    'TEMPO': '素早さとサブ能力の伸び +1段階・データアリーナ戦力 +2%', 'SIGNATURE': '攻撃の伸び さらに +1段階・データアリーナ戦力 +2%',
    'CROWN': '全能力の伸び +1段階・金冠を解放・あふれた経験値は結晶に',
    'STRIKE.title': 'Lv.10 攻勢突破', 'GUARD.title': 'Lv.20 守勢突破', 'TEMPO.title': 'Lv.30 テンポ突破', 'SIGNATURE.title': 'Lv.40 必殺突破', 'CROWN.title': 'Lv.50 頂点共鳴'
  },
  th: {
    'panel.kicker': 'ซิงก์แกนหัวใจ', 'panel.title': 'EXP ซิงก์', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP・TP +{value}%', 'overflow': 'EXP ส่วนเกินกลายเป็นคริสตัล EXP บริสุทธิ์ +{value}', 'capped': 'ถึงขีด Lv.{level} · หลอมรวมพันธุ์เดียวกันเพื่อเพิ่มดาว',
    'breakthrough': 'แกนหัวใจทะลุขีดจำกัด!', 'cap': 'เพดานซิงก์ของแมตช์นี้ Lv.{level}', 'crown': 'มงกุฎทองตำนาน',
    'STRIKE': 'ศักยภาพโจมตี +1 ขั้น · พลังใน ดาต้าอารีนา +2%', 'GUARD': 'ศักยภาพป้องกัน +1 ขั้น · พลังใน ดาต้าอารีนา +2%',
    'TEMPO': 'ศักยภาพความเร็วและค่ารอง +1 ขั้น · พลังใน ดาต้าอารีนา +2%', 'SIGNATURE': 'ศักยภาพโจมตี +1 ขั้นอีกครั้ง · พลังใน ดาต้าอารีนา +2%',
    'CROWN': 'ศักยภาพทั้งสี่ด้าน +1 ขั้น · มงกุฎทอง · EXP ส่วนเกินกลายเป็นคริสตัล',
    'STRIKE.title': 'Lv.10 ทะลุขีดจำกัด: โจมตี', 'GUARD.title': 'Lv.20 ทะลุขีดจำกัด: ป้องกัน', 'TEMPO.title': 'Lv.30 ทะลุขีดจำกัด: ความเร็ว', 'SIGNATURE.title': 'Lv.40 ทะลุขีดจำกัด: ท่าไม้ตาย', 'CROWN.title': 'Lv.50 จุดสูงสุด'
  },
  vi: {
    'panel.kicker': 'Đồng bộ lõi tim', 'panel.title': 'EXP đồng bộ', 'level': 'Lv.{level}', 'level.max': 'Lv.MAX',
    'exp.gain': '+{exp} EXP', 'exp.next': '{exp} / {next}', 'levelUp': 'LEVEL UP!', 'levelUp.range': 'Lv.{before} → Lv.{after}',
    'stat.vital': 'HP・TP +{value}%', 'overflow': 'EXP dư đã đổi thành +{value} tinh thể EXP', 'capped': 'Giới hạn Lv.{level} · dung hợp cùng loài để lên sao',
    'breakthrough': 'Đột phá lõi tim!', 'cap': 'Giới hạn đồng bộ trận này Lv.{level}', 'crown': 'Vương miện huyền thoại',
    'STRIKE': 'Tiềm năng tấn công +1 bậc · lực chiến Đấu trường Dữ liệu +2%', 'GUARD': 'Tiềm năng phòng thủ +1 bậc · lực chiến Đấu trường Dữ liệu +2%',
    'TEMPO': 'Tiềm năng tốc độ và chỉ số phụ +1 bậc · lực chiến Đấu trường Dữ liệu +2%', 'SIGNATURE': 'Tiềm năng tấn công +1 bậc nữa · lực chiến Đấu trường Dữ liệu +2%',
    'CROWN': 'Cả 4 tiềm năng +1 bậc · mở vương miện vàng · EXP dư đổi thành tinh thể',
    'STRIKE.title': 'Lv.10 Đột phá tấn công', 'GUARD.title': 'Lv.20 Đột phá phòng thủ', 'TEMPO.title': 'Lv.30 Đột phá nhịp độ', 'SIGNATURE.title': 'Lv.40 Đột phá tuyệt chiêu', 'CROWN.title': 'Lv.50 Đỉnh cao'
  }
}));

export function syncText(key, values = {}, locale = getLocale()) {
  const table = Object.hasOwn(SYNC_LEVEL_COPY, locale) ? SYNC_LEVEL_COPY[locale] : SYNC_LEVEL_COPY['zh-Hant'];
  const text = Object.hasOwn(table, key) ? table[key] : (SYNC_LEVEL_COPY['zh-Hant'][key] ?? '');
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
