// MOVE_LOOKS_20261229 (Owner 2026-12-29 of 菜蟲仔 with 磁浮領域: 「這個就有點不合理…檢查一下每一支配的這個招式」, 「或是有一些招式
// 應該要給哪一隻但是卻沒有給的」). The body rule (PB324_BODY_NEEDS) knows wings, claws and tails; it does not know that a
// magnet belongs to a machine, a gear to clockwork, a chirp to an insect or a coin to a rich king. Every partner's Dex and
// battle picture was looked at again; this table says who a move of that kind belongs to.
//   only    nobody else learns it
//   native  every partner of the move's own element may learn it as well
//   never   these do not learn it, whatever their element
//   teach   these always learn it
//   wear    these start a 3v3 with it: the move they are known by (「K歌蚪會唱歌」)
const row = (rule) => Object.freeze(Object.fromEntries(Object.entries(rule).map(([key, list]) => [key, Array.isArray(list) ? Object.freeze(list) : list])));

// 發條龍 齒輪仔 耳砲兔 鐵衛兵 鐘錶伯 漏電球 軟泥怪 鋼鐵獅 半機神 桶治者 高壓龍 鐵球豆 外星人 音速狼 小鋼豆 機翼龍 紅機龍 大鐵爪
// 雙砲龍 噴射兔 星警長 黑槍兔 鋼爪王牌 潛艇龍 重砲兔 時鐘神 發條皮偶 毀滅龍 冰砲狼 夜機狼
const MACHINES = [50, 52, 81, 84, 88, 94, 108, 121, 138, 143, 144, 157, 160, 163, 164, 167, 168, 169, 173, 174, 184, 185, 189, 190, 197, 198, 201, 210, 212, 213];
// 菜蟲仔 講理蟲 電鍬蟲 大剪蟲 雷角皇 黑鋏王 黑帝鍬 大力蟲
const INSECTS = [44, 49, 80, 89, 136, 141, 191, 207];
// 太陽獅神 半機神 青火騎 時鐘神 大火人 審判神 黃金鷹: a sword in the hand, in the Dex or in battle
const SWORDS = [220, 138, 186, 198, 113, 162, 193];
export const SCYTHES = Object.freeze([149, 159, 183]); // 火鐮騎 雙槍鬼 月鐮姬
/** The move in which they throw it (旋刃風渦). */
export const SCYTHE_THROW = 'pb-224';
// 斜眼蜥 嚇人蜥 紫小鬼 小壞蝠 頑皮菇 傲嬌魔 泥巴怪 軟泥怪 偽裝花 廢泥怪 紅毒花 滑泥怪 黑鋏王 桶治者 深淵魔 黑魔女 黑帝鍬
const TOXIC = [39, 42, 46, 55, 60, 69, 98, 108, 111, 120, 122, 129, 141, 143, 148, 176, 191];
// 阿花仔 花束妹 頑皮菇 花苞妹 刺拳花 偽裝花 紅毒花 小花仙 百合仙 玫瑰后
const FLOWERS = [54, 59, 60, 68, 106, 111, 122, 158, 175, 215];

// 符文師 冰雪巫 罰單仙子 小花仙: they fight with a staff, not with their fists
const CASTERS = [74, 130, 140, 158];

export const MOVE_LOOKS = Object.freeze({
  // Machines, clockwork, guns
  'pb-172': row({ native: true, only: [52, 144, 157, 173], teach: [52, 144, 157] }), // 磁浮領域
  'pb-119': row({ only: MACHINES, teach: [84, 88, 157] }), // 齒輪絞射
  'pb-251': row({ only: MACHINES, teach: [50, 52, 198, 201] }), // 齒輪強化
  'pb-179': row({ only: MACHINES }), 'pb-102': row({ native: true, only: MACHINES }), // 隨機鋼彈 鋼光砲
  'pb-085': row({ only: MACHINES }), 'pb-244': row({ only: MACHINES }), // 自爆衝擊 自毀爆破
  // 王盾架勢: a shield or a shell
  'pb-155': row({ only: [41, 50, 84, 100, 138, 153, 202, 223], teach: [41, 84, 153, 202] }),
  // 金幣衝撞: gold and riches
  'pb-196': row({ only: [92, 170, 182, 193, 200, 202, 205, 211, 229], teach: [200, 202, 205, 229], wear: [205] }),
  'pb-152': row({ native: true, only: [87], teach: [87] }), // 鋼頭撞: 鐵頭角龍
  // Voices, music, sleep
  'pb-030': row({ only: INSECTS, teach: INSECTS, wear: [44] }), // 蟲鳴音波
  'pb-161': row({ only: [...INSECTS, 55, 69], teach: [44, 55, 69, 89, 141, 191] }), // 吸血蟲落
  'pb-141': row({ native: true, only: [37, 90, 139, 164, 211], teach: [37, 90, 139, 211], wear: [37] }), // 大聲波
  'pb-284': row({ native: true, only: [37, 139, 211], teach: [37, 48] }), // 音波漩渦
  'pb-267': row({ native: true, only: [49, 90, 108, 139, 163, 211], teach: [90, 139, 163, 211], wear: [163] }), // 音速波
  'pb-254': row({ only: [37, 58, 140, 158, 171, 175, 211], teach: [37, 158, 175] }), // 歌聲催眠
  'pb-198': row({ only: [37, 77, 103, 140, 150, 171, 211], teach: [37] }), // 終焉歌陣
  'pb-081': row({ only: [37, 99, 103, 140, 171, 174, 184, 200, 211], teach: [37, 99] }), // 安可光環
  'pb-018': row({ only: [90, 114, 156, 171], teach: [90, 114, 156, 171] }), // 鼓腹蓄力
  // Charm and play
  'pb-070': row({ only: [48, 53, 58, 62, 99, 103, 117, 140, 153, 158, 171, 174, 175], teach: [62, 103, 171, 175] }), // 光吻吸取
  'pb-204': row({ only: [46, 53, 58, 70, 99, 103, 117, 171, 174], teach: [58, 103] }), // 嬉鬧亂打
  'pb-258': row({ only: [58, 103, 117, 171], teach: [171] }), // 偷懶光環
  'pb-104': row({ only: FLOWERS, teach: [59, 175, 215] }), // 花香強化
  'pb-114': row({ native: true, only: [57, 92, 108, 142, 164, 180, 192, 222, 230], teach: [108, 164] }), // 凝視光束
  'pb-163': row({ native: true, only: [108], never: [141, 191], teach: [46, 108, 148, 159] }), // 幽靈舔
  // Weapons: a sword is not a staff, a trident or a club
  'pb-239': row({ only: SWORDS, teach: SWORDS }), // 聖劍斬
  'pb-287': row({ only: [...SWORDS, ...SCYTHES, 221, 223], teach: [138, 183, 186, 220] }), // 刃舞強化
  'pb-157': row({ only: [...SWORDS, ...SCYTHES, 221, 223], teach: [149, 159, 162, 183], wear: [149, 159, 183] }), // 叩首斬: with their own scythe
  'pb-159': row({ native: true, only: [...SWORDS, ...SCYTHES, 223], never: [201] }), // 葉刃穿斬
  'pb-025': row({ only: [143, 145, 147, 151, 156, 187, 201, 211], teach: [143, 156, 201] }), // 骨棒連打
  'pb-321': row({ only: [143, 145, 147, 156, 187, 201], teach: [143, 187, 201], wear: [201] }), // 巨木重錘: 發條皮偶 with its own royal hammer
  // 作祟潛襲: the coffin (Owner 2026-12-29: for the scythe bearers too)
  'pb-133': row({ never: [65, 115, 126, 131], teach: [146, 148, 149, 159, 176, 183, 202] }),
  'pb-124': row({ teach: [...SWORDS, ...SCYTHES] }), // 陀螺衝撞: they turn with the weapon held out
  // Fists and feet that suit the build
  'pb-037': row({ teach: [38, 156, 178, 209] }), // 貼身亂拳
  'pb-170': row({ teach: [38] }), 'pb-257': row({ never: CASTERS, teach: [38, 178] }), // 疾拳 衝天上勾拳
  'pb-111': row({ teach: [156, 178] }), // 發勁掌
  ...Object.fromEntries(['pb-032', 'pb-109', 'pb-145', 'pb-178', 'pb-203', 'pb-243', 'pb-283', 'pb-294', 'pb-298'].map((id) => [id, row({ never: CASTERS })])),
  'pb-220': row({ native: true, only: [106, 114, 156], teach: [114, 156, 157, 229] }), // 蠻牛猛摔
  'pb-134': row({ never: [68, 86, 118, 215], teach: [114, 165] }), // 蠻力踏震
  'pb-135': row({ never: [35, 181] }), 'pb-167': row({ never: [72, 95, 107] }), // 跳膝重踢 下段踢: not on four short legs
  'pb-305': row({ never: [80, 90, 165, 196, 207] }), // 三旋冰踢
  'pb-236': row({ only: [35, 45, 72, 98, 107, 128, 129], teach: [35] }), // 翻滾衝撞
  // Mud, stones, poison
  'pb-185': row({ native: true }), 'pb-186': row({ native: true, teach: [129] }), // 泥巴彈 泥漿射擊
  'pb-187': row({ native: true, only: [98], teach: [98] }), // 泥水巨浪
  'pb-210': row({ native: true, never: [98, 108, 129], teach: [35] }), // 寶石散射
  'pb-123': row({ only: TOXIC, teach: [98, 108, 120, 129] }), // 毒垃圾砸
  'pb-206': row({ only: TOXIC }), 'pb-263': row({ only: TOXIC }), 'pb-264': row({ only: TOXIC }), 'pb-302': row({ only: TOXIC }), // poison mud and gas
  // Leaves, petals, seeds, vines
  'pb-199': row({ native: true, never: [156, 201] }), 'pb-200': row({ native: true, never: [49, 156, 201] }), // 花瓣捲摔 狂花光束
  'pb-208': row({ native: true, never: [201] }), 'pb-261': row({ native: true }), // 花粉球 催眠花粉
  'pb-274': row({ native: true, teach: [60] }), 'pb-219': row({ native: true, never: [75, 156], teach: [158, 215] }), // 孢子漩渦 翩舞強化
  'pb-168': row({ native: true, only: [194] }), 'pb-122': row({ native: true }), // 撲擊 草地滑行
  'pb-223': row({ native: true, only: [194], teach: [44, 54] }), // 飛葉射線
  'pb-242': row({ native: true, never: [201] }), 'pb-033': row({ native: true, never: [201] }), // 種子炸擊 連發種子
  'pb-307': row({ only: [54, 63, 75, 106, 111, 122, 145, 215], teach: [106, 122, 145, 215] }), // 藤鞭抽
  'pb-270': row({ native: true, only: [35, 203], teach: [35, 203] }) // 尖刺護盾
});

// MARTIAL_ARTISTS_20261229 (Owner 2026-12-29: 「功夫狼跟銀狼爵還有功夫熊還有番長獅…都要多一些看起來像格鬥技，有位移，有出拳或踢人」):
// they start with one shot and three moves of fists and feet that carry them through the fight, and learn more to choose from.
export const FIGHTING_SETS = Object.freeze({
  38: row({ start: ['pb-304', 'pb-170', 'pb-002', 'pb-257'], learn: ['pb-037', 'pb-032', 'pb-056', 'pb-076', 'pb-109', 'pb-178', 'pb-298'] }), // 拳擊狼: fists, and a spinning leap of its own element
  62: row({ start: ['pb-114', 'pb-324', 'pb-301', 'pb-178'], learn: ['pb-037', 'pb-057', 'pb-135', 'pb-257'] }), // 小仙狐
  126: row({ start: ['pb-092', 'pb-156', 'pb-135', 'pb-057'], learn: ['pb-037', 'pb-167', 'pb-301', 'pb-294'] }), // 月宮兔: kicks
  156: row({ start: ['pb-083', 'pb-037', 'pb-074', 'pb-111'], learn: ['pb-134', 'pb-167', 'pb-220', 'pb-243', 'pb-257'] }), // 功夫熊: palms and throws
  178: row({ start: ['pb-013', 'pb-037', 'pb-257', 'pb-135'], learn: ['pb-057', 'pb-111', 'pb-154', 'pb-167', 'pb-170', 'pb-243', 'pb-301'] }), // 功夫狼
  199: row({ start: ['pb-300', 'pb-203', 'pb-301', 'pb-298'], learn: ['pb-037', 'pb-057', 'pb-076', 'pb-109', 'pb-135', 'pb-243', 'pb-257', 'pb-283'] }), // 好獅雷 (番長獅)
  // The scythe bearers (Owner, the same day: 「拿鐮刀的…給他們那種割裂的技能，或招式是那種彎刀特效的」): their own scythe, thrown like a
  // shuriken, a cut from behind, the coffin.
  149: row({ start: ['pb-188', 'pb-157', 'pb-224', 'pb-068'], learn: ['pb-322', 'pb-192', 'pb-133', 'pb-287'] }), // 火鐮騎
  159: row({ start: ['pb-071', 'pb-157', 'pb-133', 'pb-224'], learn: ['pb-192', 'pb-322', 'pb-287', 'pb-159'] }), // 雙槍鬼
  183: row({ start: ['pb-092', 'pb-157', 'pb-224', 'pb-192'], learn: ['pb-133', 'pb-322', 'pb-159'] }), // 月鐮姬
  209: row({ start: ['pb-107', 'pb-301', 'pb-042', 'pb-170'], learn: ['pb-037', 'pb-057', 'pb-135', 'pb-154', 'pb-167', 'pb-178', 'pb-257'] }) // 銀狼爵
});

/** Whether a partner's look suits a move; `nativeElement`: the move is of the partner's own element. */
export function moveSuitsLook(speciesIndex, moveId, nativeElement) {
  const rule = MOVE_LOOKS[moveId], index = Number(speciesIndex);
  if (!rule) return true;
  if (rule.never?.includes(index)) return false;
  if (!rule.only) return rule.native ? nativeElement : true;
  return rule.only.includes(index) || Boolean(rule.native && nativeElement);
}
/** The move a partner is known by and starts with, or null. */
export function moveWornByLook(speciesIndex) {
  return Object.keys(MOVE_LOOKS).find((id) => MOVE_LOOKS[id].wear?.includes(Number(speciesIndex))) ?? null;
}
/** The moves a partner's look calls for. */
export function movesTaughtByLook(speciesIndex) {
  const fighter = FIGHTING_SETS[Number(speciesIndex)];
  return [...new Set([...(fighter ? [...fighter.start, ...fighter.learn] : []), ...Object.keys(MOVE_LOOKS).filter((id) => MOVE_LOOKS[id].teach?.includes(Number(speciesIndex)))])];
}
