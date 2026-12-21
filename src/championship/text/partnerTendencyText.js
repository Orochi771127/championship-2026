// Five-locale copy for reversible per-individual ranch battle tendency (P1, 2026-11-21).
import { deepFreeze } from '../contracts/championshipContracts.js';
import { getLocale } from './locale.js';
import {withHans} from './zhHans.js';

export const PARTNER_TENDENCY_COPY = withHans(deepFreeze({
  'zh-Hant': {
    title: '戰鬥傾向練習',
    current: '目前：{label}',
    sourceDrill: '牧場練習',
    sourceCage: '籠舍習慣',
    none: '預設平衡',
    'kind.ENDURANCE': '耐力練習',
    'kind.SKILL': '招式練習',
    'tag.ENDURANCE': '耐力',
    'tag.SKILL': '招式',
    clear: '清除傾向',
    'desc.ENDURANCE': '偏普通攻擊、保守留 TP，適合多連戰續航；代價：前期施壓較緩，可能錯過速攻擊倒。',
    'desc.SKILL': '較早施放符合條件的技能搶節奏；代價：TP 消耗較快，可能影響後續連戰。',
    'desc.NONE': '尚未設定訓練傾向，出戰時沿用預設平衡方針（不改動數值、個性與招式）。',
    sparCta: '帶這隻去陪練驗證',
    'arena.pickIndividual': '同種多隻・選擇出戰個體'
  },
  en: {
    title: 'Battle habit training',
    current: 'Current: {label}',
    sourceDrill: 'Ranch drill',
    sourceCage: 'Facility habit',
    none: 'Balanced (default)',
    'kind.ENDURANCE': 'Endurance drill',
    'kind.SKILL': 'Skill drill',
    'tag.ENDURANCE': 'Endurance',
    'tag.SKILL': 'Skill',
    clear: 'Reset',
    'desc.ENDURANCE': 'Favors basic attacks and saves TP for back-to-back battles. Trade-off: less early pressure and fewer quick KOs.',
    'desc.SKILL': 'Uses skills early to take control. Trade-off: burns TP faster, so it may run low in later battles.',
    'desc.NONE': 'No tendency set yet. Your partner fights in the default balanced style. (Doesn\'t change stats, personality or moves.)',
    sparCta: 'Test this partner in Sparring',
    'arena.pickIndividual': 'Same species · Choose which one'
  },
  ja: {
    title: 'バトル傾向の練習',
    current: '現在：{label}',
    sourceDrill: '牧場練習',
    sourceCage: '施設での習慣',
    none: '標準（バランス）',
    'kind.ENDURANCE': '持久練習',
    'kind.SKILL': '技練習',
    'tag.ENDURANCE': '持久重視',
    'tag.SKILL': '技重視',
    clear: '解除',
    'desc.ENDURANCE': '通常攻撃寄りでTPを温存、連戦向き。弱点：序盤の圧力が弱く、速攻で倒すチャンスを逃しやすい。',
    'desc.SKILL': '条件を満たした技を早めに使って主導権を握る。弱点：TP消費が早く、後の連戦に響きやすい。',
    'desc.NONE': '傾向未設定（標準方針を使用。能力・性格・技は変わりません）。',
    sparCta: 'この子で練習試合をしてみる',
    'arena.pickIndividual': '同じ種類が複数います。出撃する1体を選んでください'
  },
  th: {
    title: 'ฝึกสไตล์การต่อสู้',
    current: 'ปัจจุบัน: {label}',
    sourceDrill: 'ฝึกในฟาร์ม',
    sourceCage: 'นิสัยจากสิ่งปลูกสร้าง',
    none: 'สมดุล (ค่าเริ่มต้น)',
    'kind.ENDURANCE': 'ฝึกความอึด',
    'kind.SKILL': 'ฝึกใช้ท่า',
    'tag.ENDURANCE': 'อึด',
    'tag.SKILL': 'ใช้ท่า',
    clear: 'ล้างค่า',
    'desc.ENDURANCE': 'เน้นโจมตีปกติและประหยัด TP เหมาะกับการสู้หลายแมตช์ติดกัน ข้อเสีย: ช่วงต้นกดดันคู่ต่อสู้ได้น้อย อาจพลาดโอกาสน็อกเร็ว',
    'desc.SKILL': 'รีบออกท่าทันทีที่เงื่อนไขครบเพื่อชิงจังหวะ ข้อเสีย: ใช้ TP หมดไว อาจกระทบแมตช์ถัดไป',
    'desc.NONE': 'ยังไม่ได้ตั้งสไตล์การสู้ จะใช้แผนสมดุลเริ่มต้น (ไม่เปลี่ยนค่าพลัง นิสัย หรือท่า)',
    sparCta: 'ลองส่งตัวนี้ลงซ้อม',
    'arena.pickIndividual': 'สายพันธุ์เดียวกัน · เลือกตัวลงสู้'
  },
  vi: {
    title: 'Luyện xu hướng chiến đấu',
    current: 'Hiện tại: {label}',
    sourceDrill: 'Tập tại trang trại',
    sourceCage: 'Thói quen theo công trình',
    none: 'Cân bằng mặc định',
    'kind.ENDURANCE': 'Luyện sức bền',
    'kind.SKILL': 'Luyện tung chiêu',
    'tag.ENDURANCE': 'Bền bỉ',
    'tag.SKILL': 'Tung chiêu',
    clear: 'Xóa',
    'desc.ENDURANCE': 'Ưu tiên đánh thường và giữ TP cho chuỗi trận; đánh đổi: áp lực đầu trận yếu, dễ lỡ dịp hạ nhanh.',
    'desc.SKILL': 'Tung kỹ năng sớm khi đủ điều kiện để giành nhịp; đánh đổi: tốn TP nhanh, dễ hụt ở trận sau.',
    'desc.NONE': 'Chưa đặt xu hướng; ra trận dùng lối cân bằng mặc định (không đổi chỉ số, tính cách hay chiêu).',
    sparCta: 'Đưa bạn này đi đấu tập thử',
    'arena.pickIndividual': 'Cùng loài · Chọn bạn ra trận'
  }
}));

export function partnerTendencyText(key, values = {}, locale = getLocale()) {
  const lang = Object.hasOwn(PARTNER_TENDENCY_COPY, locale) ? locale : 'zh-Hant';
  const raw = PARTNER_TENDENCY_COPY[lang][key] ?? PARTNER_TENDENCY_COPY['zh-Hant'][key] ?? '';
  return raw.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
