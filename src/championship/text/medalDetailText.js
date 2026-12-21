// Product-authored presentation copy for the read-only medal detail adapter.
// This copy explains existing runtime rules; it is not recovered original UI.
// Shared item, gate, growth-stage, personality and family names stay in zhHant.js.
import { getLocale } from './locale.js';
import { deepFreeze } from '../contracts/championshipContracts.js';
import {withHans} from './zhHans.js';

export const MEDAL_DETAIL_TEXT = withHans(deepFreeze({
  'zh-Hant': {
    teamSize: '出戰名額', participation: '出賽資格', arena: '指定賽場', entryFee: '報名費', victoryPrize: '奪冠獎金', functions: '奪冠解鎖',
    slots: '最多 {count} 隻拍檔', unrestricted: '無額外隊員限制',
    family: '限定種族：{names}（符合其一即可）', generation: '限定{value}', attribute: '限定{value}陣營', personality: '限定{value}個性',
    rebirth: '每隻隊員須轉生為蛋至少 {count} 次', capacity: '每隻隊員容量須達 {count} 以上',
    plantType: '限定植物類型', mamemonType: '限定參賽種類：{names}',
    originDigital: '限定起源組：{names}', originPendulum: '限定擺錘組：{names}',
    unknown: '神秘賽事條件', bits: '{value} 位元幣',
    shop: '奪冠上架商店：{names}（須於商店購買）',
    gate: '奪冠解鎖狩獵場：{names}（照常收取出發入場費）',
    noDirectUnlock: '收錄至榮譽頭銜殿堂（無額外商店或狩獵場解鎖）',
    ageHealth: '出戰拍檔須處於健康且可參賽的成長階段。',
    collection: '奪冠即收錄至頭銜殿堂，累積指定階級的頭銜數即可晉升馴獸師階級。',
    noEquipment: '徽章為純榮譽收藏品，不提供額外攻防加成。',
    prizeNote: '獎金只在第一次奪冠時發放，賽後立即入帳。之後重打免報名費，也沒有獎金。',
    attributes: { 1: '心輝', 2: '裂隙', 3: '黑鐵' },
    arenas: { 2: '火山', 3: '水域', 4: '冰雪', 5: '沙漠', 8: '競技場' }
  },
  en: {
    teamSize: 'Team size', participation: 'Eligibility', arena: 'Fixed arena', entryFee: 'Entry fee', victoryPrize: 'Prize money', functions: 'Win to unlock',
    slots: 'Up to {count} partners', unrestricted: 'No extra team restrictions',
    family: 'Allowed families: {names} (any one qualifies)', generation: '{value} only', attribute: '{value} faction only', personality: '{value} personality only',
    rebirth: 'Each partner must have been reborn at least {count} times', capacity: 'Each partner needs {count}+ Capacity',
    plantType: 'Plant type only', mamemonType: 'Eligible species: {names}',
    originDigital: 'Origin group: {names}', originPendulum: 'Pendulum group: {names}',
    unknown: 'Special event rules', bits: '{value} Bits',
    shop: 'Unlocks in Shop: {names} (purchase required)',
    gate: 'Opens Hunting Ground: {names} (standard entry fee applies)',
    noDirectUnlock: 'Recorded in your Hall of Titles (no extra shop or hunt unlocks)',
    ageHealth: 'All entrants must be healthy and at a battle-ready growth stage.',
    collection: 'Every title you win goes into your Hall of Titles. Win enough titles in the required tier to raise your Tamer Rank.',
    noEquipment: 'Medals are just for bragging rights — no stat bonuses.',
    prizeNote: 'Prize money is paid once, right after your first win. Later replays cost no entry fee and pay no prize.',
    attributes: { 1: 'Lumen', 2: 'Rift', 3: 'Black Iron' },
    arenas: { 2: 'Volcano', 3: 'Water', 4: 'Ice', 5: 'Desert', 8: 'Colosseum' }
  },
  ja: {
    teamSize: '出場枠', participation: '出場条件', arena: '指定ステージ', entryFee: '参加費', victoryPrize: '優勝賞金', functions: '優勝特典',
    slots: 'パートナー最大{count}体', unrestricted: '追加のメンバー制限なし',
    family: '対象種族：{names}（どれか1つでOK）', generation: '{value}限定', attribute: '{value}陣営限定', personality: '性格「{value}」限定',
    rebirth: '各メンバーがタマゴに{count}回以上転生', capacity: '各メンバーの容量{count}以上',
    plantType: '植物タイプ限定', mamemonType: '対象種：{names}',
    originDigital: '起源グループ：{names}', originPendulum: '振り子グループ：{names}',
    unknown: '特殊大会ルール', bits: '{value} ビット',
    shop: '優勝でショップ入荷：{names}（ショップでの購入が必要）',
    gate: '優勝で狩り場開放：{names}（通常の入場料がかかります）',
    noDirectUnlock: '栄誉タイトル殿堂に記録（ショップや狩り場の追加開放なし）',
    ageHealth: '出場するパートナーは健康で、バトル可能な成長段階である必要があります。',
    collection: '優勝するとタイトル殿堂に記録され、指定ランクのタイトルを必要数集めるとテイマーランクが上がります。',
    noEquipment: 'メダルは名誉のコレクション品です。攻撃力や防御力は上がりません。',
    prizeNote: '賞金は初めて優勝したときだけ、試合後すぐに加算されます。再挑戦は参加費無料で、賞金はありません。',
    attributes: { 1: '心輝', 2: '裂隙', 3: '黒鉄' },
    arenas: { 2: '火山', 3: '水域', 4: '氷雪', 5: '砂漠', 8: 'コロシアム' }
  },
  th: {
    teamSize: 'จำนวนที่ลงสนามได้', participation: 'คุณสมบัติเข้าแข่ง', arena: 'สนามประจำรายการ', entryFee: 'ค่าสมัคร', victoryPrize: 'เงินรางวัลแชมป์', functions: 'ปลดล็อกเมื่อคว้าแชมป์',
    slots: 'คู่หูสูงสุด {count} ตัว', unrestricted: 'ไม่มีข้อจำกัดสมาชิกทีมเพิ่มเติม',
    family: 'เผ่าที่เข้าร่วมได้: {names} (ตรงเผ่าใดเผ่าหนึ่งก็ได้)', generation: 'เฉพาะ{value}', attribute: 'เฉพาะฝ่าย{value}', personality: 'เฉพาะนิสัย{value}',
    rebirth: 'สมาชิกแต่ละตัวต้องกลับเป็นไข่อย่างน้อย {count} ครั้ง', capacity: 'สมาชิกแต่ละตัวต้องมีความจุอย่างน้อย {count}',
    plantType: 'เฉพาะประเภทพืช', mamemonType: 'สายพันธุ์ที่เข้าร่วมได้: {names}',
    originDigital: 'กลุ่มต้นกำเนิด: {names}', originPendulum: 'กลุ่มลูกตุ้ม: {names}',
    unknown: 'เงื่อนไขปริศนาของการแข่งขัน', bits: '{value} บิต',
    shop: 'คว้าแชมป์เพื่อปลดล็อกในร้านค้า: {names} (ต้องซื้อในร้านค้า)',
    gate: 'คว้าแชมป์เพื่อเปิดพื้นที่ล่า: {names} (เก็บค่าเข้าตามปกติ)',
    noDirectUnlock: 'บันทึกเข้าหอเกียรติยศ (ไม่ได้ปลดล็อกร้านค้าหรือพื้นที่ล่าใหม่)',
    ageHealth: 'คู่หูที่ลงสนามต้องมีสุขภาพแข็งแรงและอยู่ในขั้นเติบโตที่ลงแข่งได้',
    collection: 'คว้าแชมป์แล้วตำแหน่งจะถูกบันทึกลงหอเกียรติยศ สะสมตำแหน่งตามระดับที่กำหนดให้ครบเพื่อเลื่อนแรงก์เทมเมอร์',
    noEquipment: 'เหรียญตราเป็นของสะสมไว้อวด ไม่ได้เพิ่มพลังโจมตีหรือป้องกัน',
    prizeNote: 'เงินรางวัลจ่ายเฉพาะครั้งแรกที่ได้แชมป์ และเข้ากระเป๋าทันทีหลังแข่ง การแข่งซ้ำสมัครฟรีและไม่มีเงินรางวัล',
    attributes: { 1: 'ลูเมน', 2: 'รอยแยก', 3: 'เหล็กดำ' },
    arenas: { 2: 'ภูเขาไฟ', 3: 'น้ำ', 4: 'น้ำแข็ง', 5: 'ทะเลทราย', 8: 'โคลอสเซียม' }
  },
  vi: {
    teamSize: 'Suất ra sân', participation: 'Điều kiện dự giải', arena: 'Đấu trường chỉ định', entryFee: 'Phí ghi danh', victoryPrize: 'Thưởng vô địch', functions: 'Mở khóa khi vô địch',
    slots: 'Tối đa {count} bạn đồng hành', unrestricted: 'Không có yêu cầu riêng về thành viên',
    family: 'Tộc được tham gia: {names} (chỉ cần thuộc một tộc)', generation: 'Chỉ {value}', attribute: 'Chỉ phe {value}', personality: 'Chỉ tính cách {value}',
    rebirth: 'Mỗi thành viên phải từng tái sinh thành trứng ít nhất {count} lần', capacity: 'Mỗi thành viên phải có dung lượng từ {count} trở lên',
    plantType: 'Chỉ dành cho hệ thực vật', mamemonType: 'Các loài được dự: {names}',
    originDigital: 'Nhóm Khởi nguyên: {names}', originPendulum: 'Nhóm Con lắc: {names}',
    unknown: 'Điều kiện dự giải bí ẩn', bits: '{value} Bit',
    shop: 'Vô địch để mở bán tại cửa hàng: {names} (mua tại cửa hàng)',
    gate: 'Vô địch để mở khóa bãi săn: {names} (áp dụng phí vào cửa thông thường)',
    noDirectUnlock: 'Ghi danh vào Đại sảnh Danh hiệu (không mở thêm vật phẩm cửa hàng hay bãi săn)',
    ageHealth: 'Bạn đồng hành ra sân cần khỏe mạnh và ở giai đoạn đủ điều kiện thi đấu.',
    collection: 'Vô địch là được ghi vào Đại sảnh Danh hiệu; tích đủ số danh hiệu theo bậc sẽ thăng hạng Tamer.',
    noEquipment: 'Huy chương là vật phẩm sưu tầm danh dự, không trực tiếp cộng chỉ số công thủ.',
    prizeNote: 'Tiền thưởng chỉ trả một lần, ngay sau lần vô địch đầu tiên. Đấu lại thì miễn phí tham gia và không có tiền thưởng.',
    attributes: { 1: 'Tâm Huy', 2: 'Khe Nứt', 3: 'Hắc Thiết' },
    arenas: { 2: 'Núi lửa', 3: 'Vùng nước', 4: 'Băng tuyết', 5: 'Sa mạc', 8: 'Đấu trường' }
  }
}));

export function medalDetailText(key, params = {}) {
  const table = MEDAL_DETAIL_TEXT[getLocale()] ?? MEDAL_DETAIL_TEXT['zh-Hant'];
  const template = table[key];
  if (typeof template !== 'string') return null;
  return template.replace(/\{(\w+)\}/g, (match, name) => params[name] === undefined ? match : String(params[name]));
}

export function medalDetailTerm(group, key) {
  const table = MEDAL_DETAIL_TEXT[getLocale()] ?? MEDAL_DETAIL_TEXT['zh-Hant'];
  return table[group]?.[key] ?? null;
}
