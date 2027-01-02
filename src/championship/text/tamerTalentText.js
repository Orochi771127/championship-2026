// Five-locale copy for the tamer level and talent tree (OWNER_APPROVED_ADAPTATION 2026-11-17, TAMER_TALENTS_20261117).
// Numbers first, at most 24 characters a line (Owner copy rule). Node names are short nouns; what a node does is
// printed from its own numbers (talentEffectText), so the copy cannot drift from the rules.
import { deepFreeze } from '../contracts/championshipContracts.js';
import { getLocale } from './locale.js';
import {withHans} from './zhHans.js';

const LOCALES = ['zh-Hant', 'en', 'ja', 'th', 'vi'];
// key -> [zh-Hant, en, ja, th, vi]
const ROWS = {
  'title': ['天賦', 'Talents', '天賦', 'พรสวรรค์', 'Thiên phú'],
  'open': ['天賦', 'Talents', '天賦', 'พรสวรรค์', 'Thiên phú'],
  'level': ['馴獸師 Lv.{level}', 'Tamer Lv.{level}', 'テイマー Lv.{level}', 'เทมเมอร์ Lv.{level}', 'Tamer Lv.{level}'],
  'exp': ['{exp} / {next} EXP', '{exp} / {next} EXP', '{exp} / {next} EXP', '{exp} / {next} EXP', '{exp} / {next} EXP'],
  'exp.max': ['Lv.MAX', 'Lv.MAX', 'Lv.MAX', 'Lv.MAX', 'Lv.MAX'],
  'unlock': ['Lv.{level} 升{rank}', 'Lv.{level}: rank up to {rank}', 'Lv.{level}：{rank}に昇級', 'Lv.{level}: ขึ้นระดับ {rank}', 'Lv.{level}: lên hạng {rank}'],
  'points': ['點數 {free} / {points}', 'Points {free} / {points}', 'ポイント {free} / {points}', 'แต้ม {free} / {points}', 'Điểm {free} / {points}'],
  'line.spent': ['已投入 {spent}', 'Spent {spent}', '投入 {spent}', 'ใช้ไป {spent}', 'Đã dùng {spent}'],
  'tier': ['第 {tier} 層・{gate} 點開放', 'Tier {tier} · opens at {gate} pts', '第{tier}層・{gate}ポイントで解放', 'ชั้น {tier} · เปิดที่ {gate} แต้ม', 'Tầng {tier} · mở khi có {gate} điểm'],
  'keystone': ['頂點・{gate} 點・二選一', 'Keystone · {gate} pts · Pick 1 of 2', '最終・{gate}ポイント・どちらか1つ', 'ขั้นสุด · {gate} แต้ม · เลือก 1 ใน 2', 'Đỉnh · {gate} điểm · chọn 1 trong 2'],
  'learn': ['+1', '+1', '+1', '+1', '+1'],
  // TALENT_TREE_20261118: the tree's only words beside names.
  'hint': ['點一下點亮・按住看作用', 'Tap to unlock · Hold for details', 'タップで習得・長押しで効果を確認', 'แตะเพื่อเปิดใช้ · กดค้างเพื่อดูผล', 'Chạm để bật · giữ để xem công dụng'],
  // CARD_TALENT_BALANCE_20261224: points in a line also give skill cards; the reading bar names the next one.
  'card.next': ['再 {need} 點得到技能卡「{card}」', 'Next card: {card} · {need} to go', 'あと {need} ポイントでカード「{card}」', 'อีก {need} แต้ม ได้การ์ด {card}', 'Thêm {need} điểm: thẻ {card}'],
  'card.got': ['得到技能卡「{card}」', 'New card: {card}', 'カード「{card}」を獲得', 'ได้การ์ด {card}', 'Nhận thẻ {card}'],
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208: the talent web (drag, pinch or the zoom keys) and its root.
  'board': ['天賦星盤', 'Talent web', '天賦星盤', 'กระดานพรสวรรค์', 'Bảng thiên phú'],
  'zoom.in': ['放大', 'Zoom in', '拡大', 'ขยาย', 'Phóng to'],
  'zoom.out': ['縮小', 'Zoom out', '縮小', 'ย่อ', 'Thu nhỏ'],
  'either': ['二選一', 'Pick 1 of 2', '二択', 'เลือก 1 ใน 2', 'Chọn 1 trong 2'],
  'tier.gate': ['本線已投入 {spent} / {gate}', 'Points in this line: {spent} / {gate}', 'この系統に投入 {spent} / {gate}', 'ใช้ในสายนี้ {spent} / {gate}', 'Nhánh này đã dùng {spent} / {gate}'],
  'rank': ['{rank} / {max}', '{rank} / {max}', '{rank} / {max}', '{rank} / {max}', '{rank} / {max}'],
  'respec': ['重置天賦', 'Reset talents', '天賦リセット', 'รีเซ็ตพรสวรรค์', 'Đặt lại thiên phú'],
  'respec.free': ['首次免費', 'First reset free', '初回無料', 'ครั้งแรกฟรี', 'Lần đầu miễn phí'],
  'respec.cost': ['{cost} 結晶（持有 {have}）', '{cost} crystals (have {have})', '結晶 {cost}（所持 {have}）', 'คริสตัล {cost} (มี {have})', '{cost} tinh thể (có {have})'],
  'respec.confirm': ['確認重置', 'Confirm reset', 'リセットする', 'ยืนยันรีเซ็ต', 'Xác nhận đặt lại'],
  'gain': ['馴獸師 +{exp} EXP', 'Tamer +{exp} EXP', 'テイマー +{exp} EXP', 'เทมเมอร์ +{exp} EXP', 'Tamer +{exp} EXP'],
  'TALENT_NOT_OPEN': ['未開放', 'Not open yet', '未解放', 'ยังไม่เปิด', 'Chưa mở'],
  'TALENT_MAX': ['已滿', 'Max', '最大', 'เต็ม', 'Tối đa'],
  'TALENT_TIER_LOCKED': ['層級未開', 'Tier locked', 'この層は未解放', 'ชั้นยังล็อก', 'Tầng chưa mở'],
  'TALENT_NO_POINTS': ['點數不足', 'Not enough points', 'ポイント不足', 'แต้มไม่พอ', 'Thiếu điểm'],
  'TALENT_KEYSTONE_TAKEN': ['已選另一個', 'Already chose the other', 'もう一方を選択済み', 'เลือกอีกอันแล้ว', 'Đã chọn cái kia'],
  'TALENT_NOTHING_SPENT': ['沒有可退的點數', 'Nothing to reset', '戻せるポイントがありません', 'ไม่มีแต้มให้คืน', 'Không có điểm để hoàn'],
  'TALENT_NO_CRYSTALS': ['結晶不足', 'Not enough crystals', '結晶不足', 'คริสตัลไม่พอ', 'Thiếu tinh thể'],
  'SAVE_FAILED': ['存檔失敗，沒有變更', 'Save failed. Nothing changed', '保存失敗、変更なし', 'บันทึกล้มเหลว ไม่มีการเปลี่ยนแปลง', 'Lưu thất bại, chưa đổi gì'],
  'line.hunter': ['獵人', 'Hunter', 'ハンター', 'นักล่า', 'Thợ săn'],
  'line.breeder': ['育成師', 'Breeder', 'ブリーダー', 'บรีดเดอร์', 'Người nuôi'],
  'line.commander': ['指揮官', 'Commander', 'コマンダー', 'ผู้บัญชาการ', 'Chỉ huy'],
  'line.trader': ['商人', 'Trader', 'トレーダー', 'พ่อค้า', 'Thương nhân'],
  'hunter.breath': ['長息', 'Long Breath', 'ロングブレス', 'ลมหายใจยาว', 'Bền sức'],
  'hunter.ropeCare': ['繩索保養', 'Rope Care', 'ロープの手入れ', 'ดูแลเชือก', 'Bảo dưỡng dây'],
  'hunter.memory': ['記憶擴充', 'Memory Boost', 'メモリ拡張', 'ขยายหน่วยความจำ', 'Mở rộng bộ nhớ'],
  'hunter.herdSense': ['群聚嗅覺', 'Herd Sense', '群れの気配', 'สัมผัสฝูง', 'Đánh hơi bầy'],
  'hunter.appraise': ['識貨', 'Appraise', '目利き', 'ตาถึง', 'Biết nhìn hàng'],
  'hunter.wildSense': ['野性嗅覺', 'Wild Sense', '野性の嗅覚', 'สัมผัสป่า', 'Đánh hơi hoang dã'],
  'hunter.swift': ['疾步', 'Swift Step', '疾走', 'ก้าวไว', 'Bước nhanh'],
  'hunter.steady': ['穩手', 'Steady Hand', 'ブレない手', 'มือนิ่ง', 'Vững tay'],
  'hunter.thrift': ['省彈', 'Ammo Saver', '弾薬節約', 'ประหยัดกระสุน', 'Tiết kiệm đạn'],
  'hunter.keenEye': ['慧眼', 'Keen Eye', '慧眼', 'ตาทิพย์', 'Mắt thần'],
  'hunter.chainHunt': ['連獵', 'Chain Hunt', '連続狩り', 'ล่าต่อเนื่อง', 'Săn liên hoàn'],
  'breeder.care': ['精心照料', 'Tender Care', '丁寧な世話', 'ดูแลใส่ใจ', 'Chăm kỹ'],
  'breeder.soothe': ['安撫', 'Soothe', 'なだめる', 'ปลอบโยน', 'Vỗ về'],
  'breeder.nightWatch': ['守夜', 'Night Watch', '夜番', 'เฝ้ายาม', 'Canh đêm'],
  'breeder.syncFusion': ['同調融合', 'Sync Fusion', '同調融合', 'หลอมรวมซิงก์', 'Dung hợp đồng điệu'],
  'breeder.lineAffinity': ['同線親和', 'Line Affinity', '系統親和', 'ผูกพันร่วมสาย', 'Hợp dòng tiến hóa'],
  'breeder.automation': ['自動化', 'Automation', '自動化', 'ระบบอัตโนมัติ', 'Tự động hóa'],
  'breeder.strollLuck': ['散步好運', 'Stroll Luck', '散歩でラッキー', 'เดินเล่นรับโชค', 'Đi dạo may mắn'],
  'breeder.herbal': ['藥膳', 'Herbal Diet', '薬膳', 'อาหารสมุนไพร', 'Món ăn bổ dưỡng'],
  'breeder.lasting': ['長效', 'Lasting', '長持ち', 'ออกฤทธิ์นาน', 'Bền lâu'],
  'breeder.inherit': ['傳承', 'Inheritance', '継承', 'สืบทอด', 'Kế thừa'],
  'breeder.extract': ['萃取', 'Extract', '抽出', 'สกัด', 'Chiết xuất'],
  'commander.syncTraining': ['同步訓練', 'Sync Training', 'シンクロ訓練', 'ฝึกซิงก์', 'Luyện đồng bộ'],
  'commander.opening': ['先手', 'First Move', '先手', 'เปิดก่อน', 'Ra tay trước'],
  'commander.lumen': ['心輝共鳴', 'Lumen Resonance', '心輝共鳴', 'เรโซแนนซ์ลูเมน', 'Cộng hưởng Tâm Huy'],
  'commander.iron': ['黑鐵共鳴', 'Black Iron Resonance', '黒鉄共鳴', 'เรโซแนนซ์เหล็กดำ', 'Cộng hưởng Hắc Thiết'],
  'commander.rift': ['裂隙共鳴', 'Rift Resonance', '裂隙共鳴', 'เรโซแนนซ์รอยแยก', 'Cộng hưởng Khe Nứt'],
  'commander.charge': ['蓄能', 'Charge', 'チャージ', 'สะสมพลัง', 'Tích năng'],
  'commander.adversity': ['逆境', 'Adversity', '逆境', 'ยามคับขัน', 'Nghịch cảnh'],
  'commander.finisher': ['必殺', 'Special Move', '必殺', 'ท่าไม้ตาย', 'Tuyệt chiêu'],
  'commander.pureFaction': ['純色陣營', 'Pure Faction', '単色チーム', 'ฝ่ายสีเดียว', 'Đội cùng phe'],
  'commander.triColor': ['三色指揮', 'Tri-Color Command', '三色指揮', 'บัญชาการสามสี', 'Chỉ huy ba phe'],
  'trader.haggle': ['殺價', 'Haggle', '値切り', 'ต่อราคา', 'Mặc cả'],
  'trader.bounty': ['賞金', 'Bounty', '賞金', 'เงินรางวัล', 'Tiền thưởng'],
  'trader.crystal': ['結晶', 'Crystals', '結晶', 'คริสตัล', 'Tinh thể'],
  'trader.patrol': ['巡邏', 'Patrol', '巡回', 'ลาดตระเวน', 'Tuần tra'],
  'trader.tower': ['塔', 'Tower', '塔', 'หอคอย', 'Tháp'],
  'trader.regular': ['熟客', 'Regular Customer', '常連', 'ลูกค้าประจำ', 'Khách quen'],
  'trader.belt': ['補給帶', 'Supply Belt', '補給ベルト', 'เข็มขัดเสบียง', 'Đai tiếp tế'],
  'trader.scavenge': ['拾荒', 'Scavenge', '拾い物', 'เก็บของ', 'Nhặt nhạnh'],
  'trader.appraisal': ['鑑價', 'Appraisal', '鑑定', 'ตีราคา', 'Định giá'],
  'trader.magnet': ['磁吸', 'Magnet', 'マグネット', 'แม่เหล็ก', 'Nam châm'],
  'trader.bountyHunter': ['賞金獵人', 'Bounty Hunter', '賞金稼ぎ', 'นักล่าเงินรางวัล', 'Thợ săn tiền thưởng'],
  'trader.peddler': ['行商', 'Peddler', '行商', 'พ่อค้าเร่', 'Lái buôn'],
  // What an effect key counts, for "+8 G 記憶卡".
  'key.memoryG': ['{value} G 記憶卡', '{value} G memory card', 'メモリーカード {value} G', 'การ์ดความจำ {value} G', 'Thẻ nhớ {value} G'],
  'key.huntSeconds': ['{value} 秒狩獵', '{value} s hunt time', 'ハント {value} 秒', 'ล่า {value} วิ', 'Săn {value} giây'],
  'key.herdExtra': ['{value} 隻群體', 'Herd size: {value}', '群れ {value} 体', 'ฝูง {value} ตัว', 'Bầy {value} con'],
  'key.gradeHighPercent': ['{value}% S／A 機率', '{value}% S/A chance', 'S／A 率 {value}%', 'โอกาส S/A {value}%', 'Tỉ lệ S/A {value}%'],
  'key.growthPercent': ['{value}% 訓練成長', '{value}% training gains', '訓練成長 {value}%', 'เติบโตจากการฝึก {value}%', 'Tăng trưởng huấn luyện {value}%'],
  'key.nightDisturbPercent': ['{value}% 夜間妨礙', '{value}% night disturbance', '夜の妨害 {value}%', 'รบกวนกลางคืน {value}%', 'Bị quấy đêm {value}%'],
  'key.fusionExpPercent': ['{value}% 融合 EXP', '{value}% fusion EXP', '融合 EXP {value}%', 'EXP หลอม {value}%', 'EXP dung hợp {value}%'],
  'key.fusionLowerLine': ['{value} 低階／異線融合倍率', '{value} lower-stage & cross-line fusion EXP rate', '下位・異系統の融合倍率 {value}', 'ตัวคูณหลอมระดับต่ำและข้ามสาย {value}', 'Hệ số dung hợp bậc thấp & khác dòng {value}'],
  'key.syncExpPercent': ['{value}% 同步 EXP', '{value}% Sync EXP', 'シンクロ EXP {value}%', 'EXP ซิงก์ {value}%', 'EXP đồng bộ {value}%'],
  'key.crystalPercent': ['{value}% 結晶', '{value}% crystals', '結晶 {value}%', 'คริสตัล {value}%', 'Tinh thể {value}%'],
  // T2 (TAMER_TALENTS_T2_20261118)
  'key.coreTimePercent': ['{value}% 核心時間', '{value}% core duration', 'コア時間 {value}%', 'เวลาคอร์ {value}%', 'Thời gian lõi {value}%'],
  'key.supplementPercent': ['{value}% 補品效果', '{value}% tonic effect', 'サプリ効果 {value}%', 'ประสิทธิภาพของบำรุง {value}%', 'Hiệu quả thuốc bổ {value}%'],
  'key.supplementBattles': ['{value} 場戰前補品', 'Pre-battle tonic duration (battles): {value}', 'バトル前サプリ {value} 戦', 'ของบำรุงก่อนสู้อยู่นาน {value} ศึก', 'Thuốc bổ {value} trận'],
  'key.battleBitsPercent': ['{value}% 對戰金幣', '{value}% battle Bits', 'バトルのビット {value}%', 'บิตจากการสู้ {value}%', 'Bit từ trận {value}%'],
  'key.patrolPercent': ['{value}% 巡邏結晶', '{value}% patrol crystals', '巡回結晶 {value}%', 'คริสตัลลาดตระเวน {value}%', 'Tinh thể tuần tra {value}%'],
  'key.towerRewardPercent': ['{value}% 塔首通結晶', '{value}% tower first-clear crystals', '塔初クリア結晶 {value}%', 'คริสตัลผ่านหอคอยครั้งแรก {value}%', 'Tinh thể tháp lần đầu {value}%'],
  'key.firstSupplyDiscountPercent': ['每天第 1 個補品 −{amount}%', 'First tonic each day −{amount}%', '毎日1個目のサプリ {amount}%オフ', 'ของบำรุงชิ้นแรกของวัน −{amount}%', 'Thuốc bổ đầu ngày −{amount}%'],
  'key.supplySlots': ['{value} 格戰前補品', 'Pre-battle tonic slots: {value}', 'バトル前サプリ枠 {value}', 'ช่องของบำรุงก่อนสู้ {value}', '{value} ô thuốc bổ'],
  // T3 (TAMER_TALENTS_T3_20261118)
  'key.openingTpPercent': ['{value}% 開場 TP', '{value}% opening TP', '開幕 TP {value}%', 'TP เปิดศึก {value}%', 'TP mở trận {value}%'],
  'key.resonanceLumenPercent': ['{value}% 心輝共鳴', '{value}% Lumen resonance', '心輝共鳴 {value}%', 'เรโซแนนซ์ลูเมน {value}%', 'Cộng hưởng Tâm Huy {value}%'],
  'key.resonanceIronPercent': ['{value}% 黑鐵共鳴', '{value}% Black Iron resonance', '黒鉄共鳴 {value}%', 'เรโซแนนซ์เหล็กดำ {value}%', 'Cộng hưởng Hắc Thiết {value}%'],
  'key.resonanceRiftPercent': ['{value}% 裂隙共鳴', '{value}% Rift resonance', '裂隙共鳴 {value}%', 'เรโซแนนซ์รอยแยก {value}%', 'Cộng hưởng Khe Nứt {value}%'],
  'key.lowHpDefensePercent': ['HP 30% 以下防禦 {value}%', '{value}% defense at 30% HP or less', 'HP 30% 以下で防御 {value}%', 'ป้องกัน {value}% เมื่อ HP ไม่เกิน 30%', 'Thủ {value}% khi HP ≤ 30%'],
  'key.ultimatePercent': ['{value}% 必殺技傷害', '{value}% special move damage', '必殺技ダメージ {value}%', 'ดาเมจท่าไม้ตาย {value}%', 'Sát thương tuyệt chiêu {value}%'],
  'key.elitePercent': ['{value}% 菁英出現率', '{value}% elite chance', 'エリート出現率 {value}%', 'โอกาสพบอีลีท {value}%', 'Tỉ lệ tinh anh {value}%'],
  // T4 (TAMER_TALENTS_T4_20261118)
  'key.shopBitsPercent': ['{value}% 商店金幣價格', '{value}% shop prices (Bits)', 'ショップのビット価格 {value}%', 'ราคาร้านค้า {value}%', 'Giá Bit cửa hàng {value}%'],
  'key.scavengePercent': ['狩獵後 {amount}% 撿到補品', '{amount}% chance to find a tonic after a hunt', 'ハント後 {amount}% でサプリ獲得', 'หลังล่ามีโอกาส {amount}% เก็บของบำรุงได้', '{amount}% cơ hội nhặt được thuốc bổ sau khi săn'],
  'key.dropMagnet': ['掉落物自動飛進袋子', 'Drops fly to your bag', 'ドロップが自動で袋に入る', 'ของดรอปบินเข้ากระเป๋า', 'Đồ rơi tự bay vào túi'],
  'key.strollBitsPercent': ['{value}% 散步金幣', '{value}% stroll Bits', '散歩のビット {value}%', 'บิตจากเดินเล่น {value}%', 'Bit khi đi dạo {value}%'],
  'key.strollExtraPercent': ['散步 {amount}% 多帶 1 個', '{amount}% chance to bring back 1 extra find from a stroll', '散歩時 {amount}% でもう 1 個獲得', 'เดินเล่นมีโอกาส {amount}% ได้ของเพิ่ม 1 ชิ้น', '{amount}% cơ hội mang về thêm 1 món khi đi dạo'],
  // T5 (TAMER_TALENTS_T5_20261118)
  'key.moodDecayPercent': ['{value}% 心情扣分', '{value}% mood penalties', '気分の減点 {value}%', 'อารมณ์ที่ลดลง {value}%', 'Điểm trừ tâm trạng {value}%'],
  'key.ammoSavePercent': ['射擊 {amount}% 不耗彈', '{amount}% chance a shot uses no ammo', '射撃時 {amount}% で弾消費なし', 'ยิงแล้วมีโอกาส {amount}% ไม่เสียกระสุน', '{amount}% cơ hội bắn không tốn đạn'],
  'ks.commander.pureFaction': ['三隻同陣營：該共鳴 +50%', 'Three of one faction: its resonance +50%', '同陣営 3 体：その共鳴 +50%', '3 ตัวฝ่ายเดียวกัน: เรโซแนนซ์ฝ่ายนั้น +50%', '3 con cùng phe: cộng hưởng +50%'],
  'ks.commander.triColor': ['三色共鳴：攻防 114%・獎勵 125%', 'Three factions: attack and defense ×1.14, rewards ×1.25', '三色共鳴：攻防 114%・報酬 125%', 'เรโซแนนซ์สามสี: โจมตี/ป้องกัน 114% · รางวัล 125%', 'Cộng hưởng ba phe: tấn công và phòng thủ 114%, thưởng 125%'],
  'ks.trader.bountyHunter': ['賞金信標加成 +50%', 'Bounty beacon bonus +50%', '賞金ビーコン効果 +50%', 'โบนัสบีคอนเงินรางวัล +50%', 'Hiệu quả Đèn hiệu tiền thưởng +50%'],
  // T6 (TAMER_TALENTS_T6_20261118)
  'ks.breeder.inherit': ['融合：素材較強的能力 +1', 'Fusion: +1 to any stat where the material is stronger', '融合：素材の方が高い能力 +1', 'หลอมรวม: ค่าพลังที่วัตถุดิบสูงกว่า +1', 'Dung hợp: chỉ số mạnh hơn của nguyên liệu +1'],
  // Batch B (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208): the four nodes and four keystones wired in this batch.
  'key.ropeWearPercent': ['{value}% 繩索耗損', '{value}% rope wear', 'ロープ消耗 {value}%', 'เชือกสึกหรอ {value}%', 'Hao mòn dây {value}%'],
  'key.tamerSpeedPercent': ['{value}% 大地圖步速', '{value}% world-map walk speed', 'ワールド移動速度 {value}%', 'ความเร็วในการเดินบนแผนที่โลก {value}%', 'Tốc độ đi trên Bản đồ thế giới {value}%'],
  'key.paralysisPercent': ['{value}% 麻痺時間', '{value}% paralysis time', '麻痺時間 {value}%', 'เวลาอัมพาต {value}%', 'Thời gian tê liệt {value}%'],
  'key.openingAwakening': ['{value}% 開場爆裂量表', '{value}% opening burst gauge', '開幕バーストゲージ {value}%', 'เกจเบิร์สต์เปิดศึก {value}%', 'Thanh bùng nổ mở trận {value}%'],
  'ks.hunter.keenEye': ['狩獵時 UR・S・A 腳下發光', 'UR, S and A partners glow at their feet on hunts', 'ハントで UR・S・A の足元が光る', 'UR/S/A เรืองแสงใต้เท้าตอนล่า', 'Khi săn, mục tiêu UR, S, A phát sáng dưới chân'],
  'ks.hunter.chainHunt': ['20 秒內再抓同種：不耗繩・+5 秒', 'Catch the same species again within 20s: no rope wear, +5s', '20 秒内に同種を捕獲：ロープ消耗なし・+5 秒', 'จับชนิดเดิมซ้ำใน 20 วิ: เชือกไม่สึก · +5 วิ', 'Bắt tiếp cùng loài trong 20 giây: dây không mòn, +5 giây'],
  'ks.breeder.extract': ['融合可萃取：素材變補品', 'When fusing, you can turn the material into tonics', '融合で抽出：素材がサプリに', 'หลอมแบบสกัด: วัตถุดิบกลายเป็นของบำรุง', 'Dung hợp có thể chiết xuất: nguyên liệu thành thuốc bổ'],
  'ks.trader.peddler': ['工坊補給包 +2 個', 'Workshop supply pack +2', '工房の補給パック +2 個', 'แพ็กของบำรุงโรงคริสตัล +2', 'Gói tiếp tế ở xưởng +2 gói']
};

export const TAMER_TALENT_COPY = withHans(deepFreeze(Object.fromEntries(LOCALES.map((locale, i) =>
  [locale, Object.fromEntries(Object.entries(ROWS).map(([key, row]) => [key, row[i]]))]))));

export function talentText(key, params = null, locale = getLocale()) {
  const table = TAMER_TALENT_COPY[locale] ?? TAMER_TALENT_COPY['zh-Hant'];
  const template = table[key] ?? TAMER_TALENT_COPY['zh-Hant'][key] ?? key;
  return params ? template.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match)) : template;
}

/** "+8 G 記憶卡" for one rank of a node; an effect with no copy yet prints nothing. */
/** What a keystone does, in the current language ('' when it has no line of copy yet). */
export function talentKeystoneText(id, locale = getLocale()) {
  return `ks.${id}` in TAMER_TALENT_COPY['zh-Hant'] ? talentText(`ks.${id}`, {}, locale) : '';
}
export function talentEffectText(node, ranks = 1, locale = getLocale()) {
  if (!(`key.${node.key}` in TAMER_TALENT_COPY['zh-Hant'])) return '';
  const amount = Math.round(node.per * ranks * 1000) / 1000;
  return talentText(`key.${node.key}`, { value: `${amount > 0 ? '+' : '−'}${Math.abs(amount)}`, amount: Math.abs(amount) }, locale);
}
