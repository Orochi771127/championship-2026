// Builds src/data/championship/product-burst-evolution.r1.json (OWNER_APPROVED_ADAPTATION 2026-11-02,
// STAGE_REDESIGN_BURST_20261102; visually-coherent zero-dead-end lineage refresh 2026-12-08).
// Deterministic: the same tables always give the same file.
//
// Every 成熟期 (generation 4) gets visually-coherent Pokémon/Digimon-style tier-1 (former 覺醒體) and tier-2
// (former 究極體) branches with ZERO dead-end tier-1 routes: every tier-1 branch leads to a distinct tier-2 form.
// Every native tier-1 (51) and tier-2 (37) form is reached by at least one 成熟期, with balanced fan-in (<= 4 tier-1,
// <= 5 tier-2). Unlock conditions preserve native route thresholds wherever a native link exists, and use the
// tier's standard race-counter / battle / win-percent condition for visually-aligned lineage links.
//
// usage (repo root): node scripts/build-product-burst-evolution.mjs [--check]
import fs from 'node:fs';
const read = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const lifecycle = read('src/data/championship/catalogs/raising-lifecycle.r1.json');
const species = read('src/data/championship/catalogs/creature-species.r1.json').records;
const taxonomy = new Map(read('src/data/championship/species-taxonomy.v1.json').entries.map(e => [e.speciesIndex, e]));
const extensions = read('src/data/championship/product-species-extensions.r1.json').entries;
const originals = read('src/data/championship/product-species-originals.r1.json').entries;
const OUT = 'src/data/championship/product-burst-evolution.r1.json';
const TIER1_FAN_CAP = 4, TIER2_FAN_CAP = 5, TIER1_PER_BASE = 2, TIER2_PER_BASE = 2;
// Native attribute counter index (thresholds 0..10) of each race: the standard condition's counter.
const RACE_COUNTER = {DRAGON: 3, BEAST: 4, AQUATIC: 5, AVIAN: 6, SYLVAN: 7, ASTRAL: 8, NETHER: 9, MECHANOID: 10};

const generation = i => species[i]?.generationIndex;
const ids = g => species.map((s, i) => [s, i]).filter(([s, i]) => s.generationIndex === g && i >= 8 && i < 224).map(([, i]) => i);
const MA = ids(4), AW = ids(5), UL = ids(6);
const standard = (form, tier) => {
  const t = Array(26).fill(0), counter = RACE_COUNTER[taxonomy.get(form)?.race];
  if (counter !== undefined) t[counter] = tier === 1 ? 30 : 60;
  t[22] = tier === 1 ? 8 : 16;
  if (tier === 2) t[23] = 50;
  return t;
};

// Visually-curated awakening tree for all 64 native 成熟期 (Owner 2026-12-08 visual & zero-dead-end pass):
// Each entry maps base 成熟期 -> [[tier1A, tier2A], [tier1B, tier2B]].
// Branch 1 preserves direct Pokémon-like visual/motif continuity; Branch 2 offers a thematic Digimon-style alternate.
const VISUAL_NATIVE_BURST = new Map([
  // 水棲 AQUATIC (7)
  [73,  [[147, 187], [161, 206]]], // 破冰吼 -> 划槳將->拋錨王 | 海島鯨->海神龍
  [90,  [[151, 203], [155, 190]]], // 動次蛙 -> 蛙塞皇->氣噗鯖 | 三叉將->潛艇龍
  [91,  [[148, 203], [137, 190]]], // 深海魷 -> 深淵魔->氣噗鯖 | 大螯蝦->潛艇龍
  [95,  [[137, 203], [161, 206]]], // 大螺王 -> 大螯蝦->氣噗鯖 | 海島鯨->海神龍
  [97,  [[166, 214], [161, 190]]], // 海蛟龍 -> 雷海龍->海皇龍 | 海島鯨->潛艇龍
  [116, [[155, 206], [186, 221]]], // 雪人偶 -> 三叉將->海神龍 | 青火騎->月神姬
  [133, [[147, 187], [186, 198]]], // 冰石人 -> 划槳將->拋錨王 | 青火騎->時鐘神

  // 星靈 ASTRAL (7)
  [77,  [[162, 188], [153, 223]]], // 白天使 -> 審判神->金武神 | 聖盾騎->白槍皇
  [86,  [[142, 208], [182, 220]]], // 火九尾 -> 火鳳王->金鳳凰 | 金冠獅->太陽獅神
  [99,  [[184, 205], [153, 220]]], // 星星俠 -> 星警長->土豪豆 | 聖盾騎->太陽獅神
  [100, [[140, 188], [162, 223]]], // 女武神 -> 罰單仙子->金武神 | 審判神->白槍皇
  [103, [[140, 192], [182, 220]]], // 白靈貓 -> 罰單仙子->獅鷲王 | 金冠獅->太陽獅神
  [125, [[182, 220], [179, 199]]], // 太陽獅 -> 金冠獅->太陽獅神 | 血嚎狼->好獅雷
  [130, [[140, 221], [158, 215]]], // 冰雪巫 -> 罰單仙子->月神姬 | 小花仙->玫瑰后

  // 鳥翼 AVIAN (5)
  [85,  [[180, 192], [154, 193]]], // 鐵嘴鳥 -> 神槍鷹->獅鷲王 | 彩羽皇->黃金鷹
  [93,  [[150, 193], [172, 208]]], // 戰鬥雞 -> 孔雀皇->黃金鷹 | 鴉力大->金鳳凰
  [110, [[142, 208], [154, 193]]], // 火烈鳥 -> 火鳳王->金鳳凰 | 彩羽皇->黃金鷹
  [112, [[180, 192], [142, 208]]], // 針嘴鷹 -> 神槍鷹->獅鷲王 | 火鳳王->金鳳凰
  [131, [[150, 192], [154, 193]]], // 紅冠鳥 -> 孔雀皇->獅鷲王 | 彩羽皇->黃金鷹

  // 野獸 BEAST (10)
  [78,  [[139, 211], [156, 199]]], // 鐵爪鬼 -> 搖滾猿->蹦迪猿 | 功夫熊->好獅雷
  [79,  [[163, 209], [178, 212]]], // 風刃狼 -> 音速狼->銀狼爵 | 功夫狼->冰砲狼
  [81,  [[174, 197], [185, 213]]], // 耳砲兔 -> 噴射兔->重砲兔 | 黑槍兔->夜機狼
  [82,  [[178, 212], [163, 216]]], // 雪紋狼 -> 功夫狼->冰砲狼 | 音速狼->雷狼王
  [83,  [[179, 213], [178, 216]]], // 黑煞狼 -> 血嚎狼->夜機狼 | 功夫狼->雷狼王
  [92,  [[163, 209], [138, 198]]], // 金角鹿 -> 音速狼->銀狼爵 | 半機神->時鐘神
  [114, [[165, 196], [156, 187]]], // 大雪怪 -> 長毛象->白骨象 | 功夫熊->拋錨王
  [117, [[162, 192], [153, 209]]], // 挑騎馬 -> 審判神->獅鷲王 | 聖盾騎->銀狼爵
  [119, [[178, 216], [165, 194]]], // 金山貓 -> 功夫狼->雷狼王 | 長毛象->劍齒虎
  [121, [[182, 199], [179, 194]]], // 鋼鐵獅 -> 金冠獅->好獅雷 | 血嚎狼->劍齒虎
  [128, [[179, 199], [163, 209]]], // 刀疤狼 -> 血嚎狼->好獅雷 | 音速狼->銀狼爵

  // 龍族 DRAGON (11)
  [72,  [[146, 196], [152, 219]]], // 錘尾龍 -> 骨氣龍->白骨象 | 三角犀->挖土龍
  [76,  [[180, 218], [166, 214]]], // 破雲龍 -> 神槍鷹->天蒼龍 | 雷海龍->海皇龍
  [87,  [[168, 189], [152, 217]]], // 鐵頭角龍 -> 紅機龍->鋼爪王牌 | 三角犀->炎刃龍
  [96,  [[173, 217], [168, 195]]], // 熔岩龍 -> 雙砲龍->炎刃龍 | 紅機龍->太陽龍
  [102, [[170, 189], [173, 217]]], // 紅喑霸 -> 亮晶金龍->鋼爪王牌 | 雙砲龍->炎刃龍
  [107, [[181, 219], [152, 196]]], // 岩石龜 -> 鑽地龍->挖土龍 | 三角犀->白骨象
  [115, [[152, 219], [181, 196]]], // 鑽角龍 -> 三角犀->挖土龍 | 鑽地龍->白骨象
  [123, [[169, 218], [173, 195]]], // 藍電龍 -> 大鐵爪->天蒼龍 | 雙砲龍->太陽龍
  [124, [[146, 222], [144, 210]]], // 黑岩龍 -> 骨氣龍->天帝龍 | 高壓龍->毀滅龍
  [134, [[169, 218], [144, 222]]], // 蒼雷龍 -> 大鐵爪->天蒼龍 | 高壓龍->天帝龍
  [135, [[167, 210], [170, 204]]], // 紅紋龍 -> 機翼龍->毀滅龍 | 亮晶金龍->黑鎧龍

  // 機械 MECHANOID (8)
  [84,  [[138, 198], [157, 197]]], // 鐵衛兵 -> 半機神->時鐘神 | 鐵球豆->重砲兔
  [88,  [[138, 198], [157, 201]]], // 鐘錶伯 -> 半機神->時鐘神 | 鐵球豆->發條皮偶
  [94,  [[157, 195], [184, 205]]], // 漏電球 -> 鐵球豆->太陽龍 | 星警長->土豪豆
  [98,  [[143, 205], [177, 201]]], // 泥巴怪 -> 桶治者->土豪豆 | 縫線熊->發條皮偶
  [108, [[164, 205], [171, 201]]], // 軟泥怪 -> 小鋼豆->土豪豆 | 抱抱熊->發條皮偶
  [113, [[149, 204], [168, 189]]], // 大火人 -> 火鐮騎->黑鎧龍 | 紅機龍->鋼爪王牌
  [120, [[143, 211], [160, 210]]], // 廢泥怪 -> 桶治者->蹦迪猿 | 外星人->毀滅龍
  [129, [[164, 205], [171, 202]]], // 滑泥怪 -> 小鋼豆->土豪豆 | 抱抱熊->法老王

  // 幽暗 NETHER (9)
  [74,  [[176, 200], [160, 202]]], // 符文師 -> 黑魔女->老千皇 | 外星人->法老王
  [101, [[167, 210], [146, 204]]], // 黑喑霸 -> 機翼龍->毀滅龍 | 骨氣龍->黑鎧龍
  [104, [[144, 222], [167, 210]]], // 四眼龍 -> 高壓龍->天帝龍 | 機翼龍->毀滅龍
  [105, [[159, 200], [176, 202]]], // 長手魔 -> 雙槍鬼->老千皇 | 黑魔女->法老王
  [109, [[176, 200], [177, 201]]], // 提燈鬼 -> 黑魔女->老千皇 | 縫線熊->發條皮偶
  [118, [[183, 221], [149, 204]]], // 紅妖狐 -> 月鐮姬->月神姬 | 火鐮騎->黑鎧龍
  [126, [[185, 213], [183, 221]]], // 月宮兔 -> 黑槍兔->夜機狼 | 月鐮姬->月神姬
  [127, [[186, 204], [159, 200]]], // 冰魔人 -> 青火騎->黑鎧龍 | 雙槍鬼->老千皇
  [132, [[172, 200], [144, 222]]], // 黑炎鳥 -> 鴉力大->老千皇 | 高壓龍->天帝龍

  // 森精 SYLVAN (6)
  [75,  [[145, 201], [175, 215]]], // 枯木爺 -> 千年樹->發條皮偶 | 百合仙->玫瑰后
  [80,  [[136, 207], [141, 191]]], // 電鍬蟲 -> 雷角皇->大力蟲 | 黑鋏王->黑帝鍬
  [89,  [[141, 191], [136, 207]]], // 大剪蟲 -> 黑鋏王->黑帝鍬 | 雷角皇->大力蟲
  [106, [[175, 215], [158, 188]]], // 刺拳花 -> 百合仙->玫瑰后 | 小花仙->金武神
  [111, [[145, 207], [175, 215]]], // 偽裝花 -> 千年樹->大力蟲 | 百合仙->玫瑰后
  [122, [[175, 215], [145, 191]]]  // 紅毒花 -> 百合仙->玫瑰后 | 千年樹->黑帝鍬
]);

// Extra visual tier-2 completion for playable original 成熟期 so every original tier-1 also reaches a tier-2.
const ORIGINAL_T2_FALLBACK = new Map([
  [155, 206], // 三叉將 -> 海神龍
  [175, 215]  // 百合仙 -> 玫瑰后
]);

const nativeRule = (from, to) => (lifecycle.rules[from - 8] ?? []).find(r => r.target === to) ?? null;
const conditionOf = (rule, target, tier) => {
  if (!rule) return {thresholds: standard(target, tier), source: 'VISUAL_LINEAGE_ROUTE'};
  return rule.kind === 1
    ? {thresholds: standard(target, tier), source: 'STANDARD_FOR_LIFETIME_ROUTE'}
    : {thresholds: [...rule.thresholds], source: 'NATIVE_ROUTE'};
};

// ---- native tier 1 & tier 2 ----
const tier1 = new Map(MA.map(m => [m, []])), sources1 = new Map(AW.map(a => [a, []]));
const tier2 = new Map(MA.map(m => [m, []])), sources2 = new Map(UL.map(u => [u, []]));

for (const m of MA) {
  const pairs = VISUAL_NATIVE_BURST.get(m);
  if (!pairs || !pairs.length) throw new Error(`MISSING_VISUAL_BURST_MAP ${m}`);
  for (const [a, u] of pairs) {
    if (generation(a) !== 5 || generation(u) !== 6) throw new Error(`BAD_VISUAL_BURST_GEN ${m}:${a}->${u}`);
    if (!tier1.get(m).some(f => f.form === a)) {
      tier1.get(m).push({form: a, tier: 1, via: null, ...conditionOf(nativeRule(m, a), a, 1)});
      sources1.get(a).push(m);
    }
    if (!tier2.get(m).some(f => f.form === u)) {
      tier2.get(m).push({form: u, tier: 2, via: a, ...conditionOf(nativeRule(a, u), u, 2)});
      sources2.get(u).push(m);
    }
  }
}

// Alternate battle forms (product extensions) are a choice on their base form.
for (const e of extensions.filter(e => e.runtimeReady && e.evolutionReady)) {
  for (const m of sources2.get(e.baseSpeciesIndex) ?? []) tier2.get(m).find(f => f.form === e.baseSpeciesIndex).alternates = [e.speciesIndex];
}

// Playable original 成熟期 (Owner 2026-11-03) come after every native base.
// Every tier-1 branch of an original base is also guaranteed at least one tier-2 form (zero dead-ends).
const playable = new Set(originals.filter(e => e.runtimeReady && e.evolutionReady).map(e => e.speciesIndex));
const originalBases = originals.filter(e => playable.has(e.speciesIndex) && e.generationIndex === 4).map(e => {
  const t1 = e.evolution.filter(r => (playable.has(r.target) || r.target < 224) && generation(r.target) === 5)
    .slice(0, TIER1_PER_BASE)
    .map(rule => ({form: rule.target, tier: 1, via: null, ...conditionOf(rule, rule.target, 1)}));
  for (const f of t1) sources1.get(f.form)?.push(e.speciesIndex);
  const t2 = [];
  for (const f of t1) {
    const nativeTargets = (lifecycle.rules[f.form - 8] ?? []).filter(r => generation(r.target) === 6 && !t2.some(x => x.form === r.target));
    if (nativeTargets.length) {
      const picked = nativeTargets[0];
      t2.push({form: picked.target, tier: 2, via: f.form, ...conditionOf(picked, picked.target, 2)});
      sources2.get(picked.target)?.push(e.speciesIndex);
    } else {
      const fb = ORIGINAL_T2_FALLBACK.get(f.form);
      if (fb && !t2.some(x => x.form === fb)) {
        t2.push({form: fb, tier: 2, via: f.form, ...conditionOf(nativeRule(f.form, fb), fb, 2)});
        sources2.get(fb)?.push(e.speciesIndex);
      }
    }
  }
  // If a base only has 1 tier-1 form and a second native tier-2 exists for it, keep it up to TIER2_PER_BASE.
  if (t1.length === 1 && t2.length < TIER2_PER_BASE) {
    const extra = (lifecycle.rules[t1[0].form - 8] ?? []).filter(r => generation(r.target) === 6 && !t2.some(x => x.form === r.target));
    for (const rule of extra.slice(0, TIER2_PER_BASE - t2.length)) {
      t2.push({form: rule.target, tier: 2, via: t1[0].form, ...conditionOf(rule, rule.target, 2)});
      sources2.get(rule.target)?.push(e.speciesIndex);
    }
  }
  return {base: e.speciesIndex, forms: [...t1, ...t2]};
});

// Strict invariants: 100% coverage of all 51 AW & 37 UL, bounded fan-in, and ZERO dead-end tier-1 branches!
const missing1 = AW.filter(a => !sources1.get(a).length), missing2 = UL.filter(u => !sources2.get(u).length);
if (missing1.length || missing2.length) throw new Error(`BURST_FORM_UNREACHED ${missing1} ${missing2}`);
const over1 = AW.filter(a => sources1.get(a).filter(b => b < 224).length > TIER1_FAN_CAP);
const over2 = UL.filter(u => sources2.get(u).filter(b => b < 224).length > TIER2_FAN_CAP);
if (over1.length || over2.length) throw new Error(`BURST_FAN_IN_OVER_CAP T1:${over1} T2:${over2}`);
const allBases = [...MA.map(m => ({base: m, forms: [...tier1.get(m), ...tier2.get(m)]})), ...originalBases];
for (const entry of allBases) {
  const t1s = entry.forms.filter(f => f.tier === 1);
  const t2Vias = new Set(entry.forms.filter(f => f.tier === 2).map(f => f.via));
  const dead = t1s.filter(f => !t2Vias.has(f.form));
  if (dead.length) throw new Error(`DEAD_END_TIER1 base=${entry.base} dead=${dead.map(f => f.form)}`);
}

const document = {
  schemaVersion: 1,
  contract: 'PRODUCT_BURST_EVOLUTION.v1',
  authority: 'OWNER_APPROVED_ADAPTATION_STAGE_REDESIGN_20261102',
  generator: 'scripts/build-product-burst-evolution.mjs',
  note: 'A 成熟期 partner bursts in battle into a former 覺醒體 (tier 1) or 究極體 (tier 2). Thresholds use the native 26-value evolution layout and are read on the 成熟期 itself; stat percentages refer to its own curve. Visually-aligned zero-dead-end lineage refresh (Owner 2026-12-08).',
  rules: {tierMultiplier: {1: 1.4, 2: 1.7}, oncePerBattle: true, durationSeconds: 20, durationRounds: 3, weaknessSeconds: 5,
    weaknessMultiplier: 0.85, minimumTamerRank: {1: 0, 2: 0}, unlockMetalRarity: {1: 'SSR', 2: 'UR'}, gaugeMaximum: 100,
    awakening: {shardEnergy: {R: 5, SR: 10, SSR: 15}, metalEnergy: {SSR: {1: 30, 2: 20}}, itemCap: 40, fillRarity: 'UR',
      thresholdScale: {1: 2.5, 2: 3}, memoryThresholdPercent: 50, glowPercent: 80, ceremonyDisplaySeconds: 600,
      transcendence: {bondMinimum: 80, maxStars: 5, metalRarities: ['SSR', 'UR']}},
    battle: {manualSeconds: 6, pinchHpPercent: 30, pinchTakenMultiplier: 1.5, bondChargeBonus: 0.2, warnGauge: 80, chainFrames: 78},
    bloodlinePerks: {emma: {chargeMultiplier: 1.2}, beta: {noWeakness: true}, chronoOre: {extraSeconds: 4},
      chronoMetal: {healPercent: 15}, chronoAlloy: {cooldownMultiplier: 0.85, speedPercent: 15}, supernova: {multiplierBonus: 0.1}},
    training: {cooldownSeconds: 300, dwellSeconds: 300, afterMatchMinimumSeconds: 60, counterBestGain: 10}},
  bases: allBases
};
const text = JSON.stringify(document, null, 1) + '\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(OUT, 'utf8') !== text) { console.error('product-burst-evolution.r1.json is stale'); process.exit(1); }
  console.log('up to date');
} else {
  fs.writeFileSync(OUT, text);
  const fan1 = [...sources1.values()].map(l => l.filter(b => b < 224).length);
  const fan2 = [...sources2.values()].map(l => l.filter(b => b < 224).length);
  console.log(JSON.stringify({bases: allBases.length, nativeBases: MA.length, tier1Forms: AW.length, tier2Forms: UL.length,
    maxNativeFanInT1: Math.max(...fan1), maxNativeFanInT2: Math.max(...fan2), deadEndTier1: 0}));
}
