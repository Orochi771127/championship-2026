// Five-locale copy for battle styles, special-skill effects and status names (BATTLE_STYLE_V1,
// 2026-11-16). Short labels, no sentences: they sit beside icons on cards and plates.
import { deepFreeze } from '../contracts/championshipContracts.js';
import { getLocale } from './locale.js';
import {withHans} from './zhHans.js';

const ZH = {
  label: '戰鬥風格',
  'style.DEFENSE': '防禦型', 'style.SPEED': '速度型', 'short.DEFENSE': '防', 'short.SPEED': '速',
  'role.RECOVERY': '保留技力，倒下時有機會自行起身',
  'role.ATTACK': '和隊友集火同一個對手', 'role.SKILL': '技力充足時優先放重招', 'role.DEFENSE': '優先保護正被盯上的隊友', 'role.SPEED': '替攻擊手加速，追擊殘血對手', 'role.SUPPORT': '隊友血量偏低時優先治療',
  'growth.progress': '養成進度', 'growth.stage': '世代加成', 'moves.species': '固有招式', 'moves.legacy': '舊版額外招式', 'moves.remove': '卸下',
  'style.ATTACK': '攻擊型', 'style.SKILL': '技能型', 'style.SUPPORT': '支援型',
  'short.ATTACK': '攻', 'short.SKILL': '技', 'short.SUPPORT': '支',
  'class.ATTACK': '攻擊', 'class.SKILL': '技能', 'class.SUPPORT': '支援',
  'target.ONE': '我方 1 隻', 'target.ALL': '我方全體', 'target.SELF': '自己',
  'effect.skill_taunt': '吸引敵人攻擊', 'effect.skill_heal': '{who}回復 HP', 'effect.skill_cleanse': '{who}解除異常',
  'effect.skill_attack_up': '{who}攻擊提升', 'effect.skill_guard': '{who}受到防護', 'effect.skill_haste': '{who}速度提升',
  'effect.skill_sense': '{who}感知提升', 'effect.resist_fire': '{who}耐火', 'effect.resist_water': '{who}耐水',
  'effect.resist_thunder': '{who}耐雷', 'effect.resist_light': '{who}耐光', 'effect.resist_dark': '{who}耐暗',
  'effect.skill_revive': '倒下時有機會消耗技力自行起身', 'effect.skill_courage': '',
  'status.status_stunned': '暈眩', 'status.status_charmed': '魅惑', 'status.status_frozen': '冰凍', 'status.status_rage': '狂暴',
  'status.status_confused': '混亂', 'status.status_slowed': '緩慢', 'status.status_poisoned': '中毒', 'status.status_bleeding': '流血',
  'status.status_sleep': '睡眠', 'status.status_electrified': '麻痺', 'status.status_petrified': '石化', 'status.status_cursed': '詛咒',
  'status.status_burning': '灼燒',
  foeStatus: '對手：{list}', statusCount: '{name} ×{n}'
};

export const BATTLE_STYLE_COPY = withHans(deepFreeze({
  'zh-Hant': ZH,
  en: {
    label: 'Battle style',
    'style.DEFENSE': 'Defender', 'style.SPEED': 'Speedster', 'short.DEFENSE': 'Def', 'short.SPEED': 'Spd',
    'role.RECOVERY': 'Saves TP for a chance to get back up',
    'role.ATTACK': 'Focuses fire with allies', 'role.SKILL': 'Uses stronger skills when TP is plentiful', 'role.DEFENSE': 'Guards allies under pressure', 'role.SPEED': 'Hastens attackers and pursues weakened foes', 'role.SUPPORT': 'Prioritizes healing wounded allies',
    'growth.progress': 'Growth progress', 'growth.stage': 'Stage bonus', 'moves.species': 'Species moves', 'moves.legacy': 'Legacy extra move', 'moves.remove': 'Unequip',
    'style.ATTACK': 'Attacker', 'style.SKILL': 'Skill user', 'style.SUPPORT': 'Supporter',
    'short.ATTACK': 'ATK', 'short.SKILL': 'SKL', 'short.SUPPORT': 'SUP',
    'class.ATTACK': 'Attack', 'class.SKILL': 'Skill', 'class.SUPPORT': 'Support',
    'target.ONE': 'One ally', 'target.ALL': 'All allies', 'target.SELF': 'Self',
    'effect.skill_taunt': 'Draws enemy attacks', 'effect.skill_heal': '{who}: restore HP', 'effect.skill_cleanse': '{who}: cure ailments',
    'effect.skill_attack_up': '{who}: attack up', 'effect.skill_guard': '{who}: guard', 'effect.skill_haste': '{who}: speed up',
    'effect.skill_sense': '{who}: sense up', 'effect.resist_fire': '{who}: fire resist', 'effect.resist_water': '{who}: water resist',
    'effect.resist_thunder': '{who}: thunder resist', 'effect.resist_light': '{who}: light resist', 'effect.resist_dark': '{who}: dark resist',
    'effect.skill_revive': 'May spend TP to get back up after falling', 'effect.skill_courage': '',
    'status.status_stunned': 'Stun', 'status.status_charmed': 'Charm', 'status.status_frozen': 'Freeze', 'status.status_rage': 'Rage',
    'status.status_confused': 'Confuse', 'status.status_slowed': 'Slow', 'status.status_poisoned': 'Poison', 'status.status_bleeding': 'Bleed',
    'status.status_sleep': 'Sleep', 'status.status_electrified': 'Paralyze', 'status.status_petrified': 'Stone', 'status.status_cursed': 'Curse',
    'status.status_burning': 'Burn',
    foeStatus: 'Foes: {list}', statusCount: '{name} ×{n}'
  },
  ja: {
    label: 'バトルスタイル',
    'style.DEFENSE': '防御型', 'style.SPEED': '速攻型', 'short.DEFENSE': '守', 'short.SPEED': '速',
    'role.RECOVERY': 'TPを温存し、倒れた時に復帰を狙う',
    'role.ATTACK': '味方と同じ敵を狙う', 'role.SKILL': 'TPに余裕があれば大技を使う', 'role.DEFENSE': '狙われた味方を優先して守る', 'role.SPEED': '攻撃役を加速し、弱った敵を追う', 'role.SUPPORT': 'HPが減った味方を優先して回復する',
    'growth.progress': '育成進度', 'growth.stage': '世代ボーナス', 'moves.species': '固有技', 'moves.legacy': '旧追加技', 'moves.remove': '外す',
    'style.ATTACK': 'アタック型', 'style.SKILL': 'スキル型', 'style.SUPPORT': 'サポート型',
    'short.ATTACK': '攻', 'short.SKILL': '技', 'short.SUPPORT': '支',
    'class.ATTACK': 'こうげき', 'class.SKILL': 'わざ', 'class.SUPPORT': 'サポート',
    'target.ONE': '味方1体', 'target.ALL': '味方全員', 'target.SELF': '自分',
    'effect.skill_taunt': '敵の攻撃を引きつける', 'effect.skill_heal': '{who}のHP回復', 'effect.skill_cleanse': '{who}の状態異常回復',
    'effect.skill_attack_up': '{who}の攻撃アップ', 'effect.skill_guard': '{who}を守る', 'effect.skill_haste': '{who}のスピードアップ',
    'effect.skill_sense': '{who}の感知アップ', 'effect.resist_fire': '{who}の火耐性', 'effect.resist_water': '{who}の水耐性',
    'effect.resist_thunder': '{who}の雷耐性', 'effect.resist_light': '{who}の光耐性', 'effect.resist_dark': '{who}の闇耐性',
    'effect.skill_revive': '倒れた時にTPを消費して立ち上がることがある', 'effect.skill_courage': '',
    'status.status_stunned': 'スタン', 'status.status_charmed': 'みりょう', 'status.status_frozen': 'こおり', 'status.status_rage': 'いかり',
    'status.status_confused': 'こんらん', 'status.status_slowed': 'スロウ', 'status.status_poisoned': 'どく', 'status.status_bleeding': 'しゅっけつ',
    'status.status_sleep': 'ねむり', 'status.status_electrified': 'まひ', 'status.status_petrified': 'せきか', 'status.status_cursed': 'のろい',
    'status.status_burning': 'やけど',
    foeStatus: '相手：{list}', statusCount: '{name} ×{n}'
  },
  th: {
    label: 'สไตล์การต่อสู้',
    'style.DEFENSE': 'สายป้องกัน', 'style.SPEED': 'สายความเร็ว', 'short.DEFENSE': 'ป้อง', 'short.SPEED': 'เร็ว',
    'role.RECOVERY': 'เก็บ TP ไว้เพื่อลุ้นลุกขึ้นหลังล้ม',
    'role.ATTACK': 'โจมตีเป้าหมายเดียวกับเพื่อน', 'role.SKILL': 'ใช้ท่าแรงเมื่อมี TP มาก', 'role.DEFENSE': 'ป้องกันเพื่อนที่ถูกเล็ง', 'role.SPEED': 'เร่งความเร็วให้ตัวโจมตีและไล่ล่าศัตรูใกล้แพ้', 'role.SUPPORT': 'เน้นรักษาเพื่อนที่บาดเจ็บ',
    'growth.progress': 'ความคืบหน้าการเลี้ยงดู', 'growth.stage': 'โบนัสช่วงวัย', 'moves.species': 'ท่าประจำสายพันธุ์', 'moves.legacy': 'ท่าเสริมเดิม', 'moves.remove': 'ถอดออก',
    'style.ATTACK': 'สายโจมตี', 'style.SKILL': 'สายท่า', 'style.SUPPORT': 'สายสนับสนุน',
    'short.ATTACK': 'โจมตี', 'short.SKILL': 'ท่า', 'short.SUPPORT': 'ซัพ',
    'class.ATTACK': 'โจมตี', 'class.SKILL': 'ท่า', 'class.SUPPORT': 'สนับสนุน',
    'target.ONE': 'พวกเดียวกัน 1 ตัว', 'target.ALL': 'พวกเดียวกันทั้งหมด', 'target.SELF': 'ตัวเอง',
    'effect.skill_taunt': 'ล่อการโจมตีของศัตรู', 'effect.skill_heal': '{who} ฟื้น HP', 'effect.skill_cleanse': '{who} ล้างสถานะผิดปกติ',
    'effect.skill_attack_up': '{who} พลังโจมตีขึ้น', 'effect.skill_guard': '{who} ได้รับการป้องกัน', 'effect.skill_haste': '{who} ความเร็วขึ้น',
    'effect.skill_sense': '{who} การรับรู้ขึ้น', 'effect.resist_fire': '{who} ต้านไฟ', 'effect.resist_water': '{who} ต้านน้ำ',
    'effect.resist_thunder': '{who} ต้านสายฟ้า', 'effect.resist_light': '{who} ต้านแสง', 'effect.resist_dark': '{who} ต้านความมืด',
    'effect.skill_revive': 'มีโอกาสใช้ TP เพื่อลุกขึ้นหลังล้ม', 'effect.skill_courage': '',
    'status.status_stunned': 'มึน', 'status.status_charmed': 'หลงเสน่ห์', 'status.status_frozen': 'แช่แข็ง', 'status.status_rage': 'คลั่ง',
    'status.status_confused': 'สับสน', 'status.status_slowed': 'ช้าลง', 'status.status_poisoned': 'พิษ', 'status.status_bleeding': 'เลือดออก',
    'status.status_sleep': 'หลับ', 'status.status_electrified': 'ชา', 'status.status_petrified': 'กลายเป็นหิน', 'status.status_cursed': 'คำสาป',
    'status.status_burning': 'ไฟไหม้',
    foeStatus: 'ศัตรู: {list}', statusCount: '{name} ×{n}'
  },
  vi: {
    label: 'Phong cách chiến đấu',
    'style.DEFENSE': 'Phòng thủ', 'style.SPEED': 'Tốc độ', 'short.DEFENSE': 'Thủ', 'short.SPEED': 'Tốc',
    'role.RECOVERY': 'Giữ TP để có cơ hội tự đứng dậy',
    'role.ATTACK': 'Tập trung đánh cùng đồng đội', 'role.SKILL': 'Ưu tiên chiêu mạnh khi còn nhiều TP', 'role.DEFENSE': 'Bảo vệ đồng đội đang bị nhắm tới', 'role.SPEED': 'Tăng tốc cho đồng đội tấn công và đuổi địch yếu máu', 'role.SUPPORT': 'Ưu tiên hồi máu cho đồng đội bị thương',
    'growth.progress': 'Tiến độ nuôi dưỡng', 'growth.stage': 'Thưởng giai đoạn', 'moves.species': 'Chiêu riêng', 'moves.legacy': 'Chiêu phụ cũ', 'moves.remove': 'Tháo',
    'style.ATTACK': 'Tấn công', 'style.SKILL': 'Kỹ năng', 'style.SUPPORT': 'Hỗ trợ',
    'short.ATTACK': 'Công', 'short.SKILL': 'Kỹ', 'short.SUPPORT': 'Hỗ',
    'class.ATTACK': 'Tấn công', 'class.SKILL': 'Kỹ năng', 'class.SUPPORT': 'Hỗ trợ',
    'target.ONE': '1 đồng đội', 'target.ALL': 'Cả đội', 'target.SELF': 'Bản thân',
    'effect.skill_taunt': 'Hút đòn của địch', 'effect.skill_heal': '{who} hồi HP', 'effect.skill_cleanse': '{who} giải trạng thái',
    'effect.skill_attack_up': '{who} tăng công', 'effect.skill_guard': '{who} được bảo vệ', 'effect.skill_haste': '{who} tăng tốc',
    'effect.skill_sense': '{who} tăng cảm nhận', 'effect.resist_fire': '{who} kháng lửa', 'effect.resist_water': '{who} kháng nước',
    'effect.resist_thunder': '{who} kháng sét', 'effect.resist_light': '{who} kháng ánh sáng', 'effect.resist_dark': '{who} kháng bóng tối',
    'effect.skill_revive': 'Có thể dùng TP để tự đứng dậy sau khi gục', 'effect.skill_courage': '',
    'status.status_stunned': 'Choáng', 'status.status_charmed': 'Mê hoặc', 'status.status_frozen': 'Đóng băng', 'status.status_rage': 'Cuồng nộ',
    'status.status_confused': 'Rối loạn', 'status.status_slowed': 'Chậm', 'status.status_poisoned': 'Độc', 'status.status_bleeding': 'Chảy máu',
    'status.status_sleep': 'Ngủ', 'status.status_electrified': 'Tê liệt', 'status.status_petrified': 'Hóa đá', 'status.status_cursed': 'Nguyền',
    'status.status_burning': 'Bỏng',
    foeStatus: 'Đối thủ: {list}', statusCount: '{name} ×{n}'
  }
}));

export function battleStyleText(key, values = {}, locale = getLocale()) {
  const lang = Object.hasOwn(BATTLE_STYLE_COPY, locale) ? locale : 'zh-Hant';
  const text = BATTLE_STYLE_COPY[lang][key] ?? BATTLE_STYLE_COPY['zh-Hant'][key] ?? '';
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}

/** One short effect line for a special skill glyph and reach (ONE / ALL / SELF); '' when untraced. */
export function specialSkillEffect(glyph, group, locale = getLocale()) {
  return battleStyleText(`effect.${glyph}`, { who: battleStyleText(`target.${group}`, {}, locale) }, locale);
}
