// Tamer level and talent tree -- OWNER_APPROVED_ADAPTATION 2026-11-17 (LINE_FUSION_TAMER_TALENTS_DESIGN_20261117,
// docs/planning/TAMER_TALENT_TREE_AND_SUPPLEMENTS_PLAN_2026-11-17_ZH_TW.md sections 3-4).
//
// NOT original behaviour. The original tamer has only the title rank. The product adds a tamer level 1..50 with
// its own EXP, and a tree of four lines (hunter, breeder, commander, trader). Points are WORKED OUT, never stored:
//
//   points = (level - 1) + 2 x title rank + floor(registered species / 25) + overdrive   (about 76, 96 with overdrive)
//
// and the save keeps only where they were spent. A whole tree costs 122, so a tamer has to choose.
//
// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 (Owner authorisation 2026-12-08): past Lv.50 crystals pour into the
// 超載認證 (overdrive, 0..20, each level one more point) and a tamer keeps three talent builds (presets). The build
// in use is always the top-level nodes/keystones, so every reader (talentValue, hasKeystone, the commander cap)
// is unchanged; the other builds wait in `presets`. New fields are written only when they are not the default.
// Each line has three tiers of three nodes (a rank costs one point; tiers open at 6 and 14 points spent in the
// line) and two keystones of which one may be taken (4 points, at 22 points in the line).
//
// A talent is a MODIFIER read where the game works something out (talentValue). It never writes a native
// individual, a save word or a battle code, and password, link and online battles never read it. A node is only
// offered once its effect is wired (TALENT_WIRED_KEYS): the tree shows the rest as not open yet.
//
// Pure: numbers in, numbers out. The saved record lives at progression.tamerTalents.

import { deepFreeze } from "./championshipContracts.js";
import { normalizeWorkshop } from "./productCrystalWorkshop.js";

export const TAMER_LEVEL_MAX = 50;
export const TALENT_LINES = Object.freeze(["hunter", "breeder", "commander", "trader"]);
export const TALENT_TIER_GATE = deepFreeze({ 1: 0, 2: 6, 3: 14 });
export const TALENT_KEYSTONE_GATE = 22;
export const TALENT_KEYSTONE_COST = 4;
export const TALENT_RESPEC_CRYSTALS = 500;
export const TALENT_TREE_POINTS = 122;
const COUNT_MAX = 1e9;

/** EXP needed to go from `level` to `level + 1`. */
export function tamerExpRequired(level) {
  return Math.round(40 * Math.pow(Math.max(1, Math.min(TAMER_LEVEL_MAX, level)), 1.3));
}

/** What an action pays in tamer EXP (plan 3.2). A loss pays 40 % of a win. */
export const TAMER_EXP = deepFreeze({
  CAPTURE: 20, FUSION: 8, CARE: 2, CARE_DAILY_CAP: 60, JOURNEY_STAR: 15, TOWER_FIRST_CLEAR: 40, DAILY_FIRST: 100,
  BATTLE: { TITLE: 60, CHAMPIONSHIP: 60, FREE: 30, ARENA: 30, PRACTICE: 5 }, LOSS_SHARE: 0.4,
  GRADE: { UR: 2, S: 1.6, A: 1.25, B: 1, C: 0.8 }
});
export function tamerCaptureExp(grade) { return Math.round(TAMER_EXP.CAPTURE * (TAMER_EXP.GRADE[grade] ?? 1)); }
export function tamerBattleExp(kind, won) {
  const base = TAMER_EXP.BATTLE[kind];
  return base ? Math.max(1, Math.round(base * (won ? 1 : TAMER_EXP.LOSS_SHARE))) : 0;
}

const node = (id, tier, key, per, extra = {}) => ({ id, line: id.split(".")[0], tier, key, per, max: 3, cost: 1, ...extra });
/** The tree. `key` is what talentValue reads; `per` is the value one rank adds. */
export const TALENT_NODES = deepFreeze([
  node("hunter.breath", 1, "huntSeconds", 5),
  node("hunter.ropeCare", 1, "ropeWearPercent", -10),
  node("hunter.memory", 1, "memoryG", 8),
  node("hunter.herdSense", 2, "herdExtra", 1),
  node("hunter.appraise", 2, "gradeHighPercent", 10),
  node("hunter.wildSense", 2, "elitePercent", 30),
  node("hunter.swift", 3, "tamerSpeedPercent", 5),
  node("hunter.steady", 3, "paralysisPercent", 10),
  node("hunter.thrift", 3, "ammoSavePercent", 10),
  node("breeder.care", 1, "growthPercent", 4),
  node("breeder.soothe", 1, "moodDecayPercent", -10),
  node("breeder.nightWatch", 1, "nightDisturbPercent", -15),
  node("breeder.syncFusion", 2, "fusionExpPercent", 10),
  node("breeder.lineAffinity", 2, "fusionLowerLine", 0.1),
  node("breeder.automation", 2, "coreTimePercent", 10),
  node("breeder.strollLuck", 3, "strollExtraPercent", 10),
  node("breeder.herbal", 3, "supplementPercent", 10),
  node("breeder.lasting", 3, "supplementBattles", 1),
  node("commander.syncTraining", 1, "syncExpPercent", 5),
  node("commander.opening", 1, "openingTpPercent", 5),
  // CARD_TALENT_BALANCE_20261224 (Owner approved): 好心情 changed no battle and is gone (a point spent on it comes back by
  // itself: normalizeTamerTalents drops the id); 心輝 was the strongest node, 裂隙 and 蓄能 among the weakest.
  node("commander.lumen", 2, "resonanceLumenPercent", 12),
  node("commander.iron", 2, "resonanceIronPercent", 20),
  node("commander.rift", 2, "resonanceRiftPercent", 30),
  node("commander.charge", 3, "openingAwakening", 10),
  node("commander.adversity", 3, "lowHpDefensePercent", 5),
  // ENDGAME_BALANCE_20261208: a third-tier key read weaker than the first tier (+3 % a rank); +5 % a rank, 15 % at three.
  node("commander.finisher", 3, "ultimatePercent", 5),
  node("trader.haggle", 1, "shopBitsPercent", -3),
  node("trader.bounty", 1, "battleBitsPercent", 5),
  node("trader.crystal", 1, "crystalPercent", 10),
  // WAVE_RUN_20261118: drops on a story or challenge field fly to the bag by themselves (one rank).
  node("trader.magnet", 1, "dropMagnet", 1, { max: 1 }),
  node("trader.patrol", 2, "patrolPercent", 10),
  node("trader.tower", 2, "towerRewardPercent", 10),
  node("trader.regular", 2, "firstSupplyDiscountPercent", 15),
  node("trader.belt", 3, "supplySlots", 1, { max: 1, cost: 3 }),
  node("trader.scavenge", 3, "scavengePercent", 10),
  node("trader.appraisal", 3, "strollBitsPercent", 10)
]);
/** Two keystones a line; a tamer takes one. */
export const TALENT_KEYSTONES = deepFreeze([
  { id: "hunter.keenEye", line: "hunter" }, { id: "hunter.chainHunt", line: "hunter" },
  { id: "breeder.inherit", line: "breeder" }, { id: "breeder.extract", line: "breeder" },
  { id: "commander.pureFaction", line: "commander" }, { id: "commander.triColor", line: "commander" },
  { id: "trader.bountyHunter", line: "trader" }, { id: "trader.peddler", line: "trader" }
]);
const nodeById = new Map(TALENT_NODES.map((entry) => [entry.id, entry]));
const keystoneById = new Map(TALENT_KEYSTONES.map((entry) => [entry.id, entry]));
export function getTalentNode(id) { return nodeById.get(id) ?? null; }
export function getTalentKeystone(id) { return keystoneById.get(id) ?? null; }

/**
 * Effects the game reads today. A node or keystone outside this set is shown as not open yet and cannot be
 * learned, so a point is never spent on something that does nothing. Each batch that wires a hook adds its key.
 */
export const TALENT_WIRED_KEYS = new Set([
  // T1 (TAMER_TALENTS_20261117): each of these is read where the game works the value out.
  "memoryG", "huntSeconds", "herdExtra", "gradeHighPercent",
  "growthPercent", "nightDisturbPercent", "fusionExpPercent", "fusionLowerLine",
  "syncExpPercent", "crystalPercent",
  // T2 (TAMER_TALENTS_T2_20261118): the core clock, the supplement talents and the trader's battle and journey pay.
  "coreTimePercent", "supplementPercent", "supplementBattles",
  "battleBitsPercent", "patrolPercent", "towerRewardPercent", "firstSupplyDiscountPercent", "supplySlots",
  // T3 (TAMER_TALENTS_T3_20261118): the commander line in the auto battle, and the hunter's elite sense.
  "openingTpPercent", "resonanceLumenPercent", "resonanceIronPercent", "resonanceRiftPercent",
  "lowHpDefensePercent", "ultimatePercent", "elitePercent",
  // T4 (TAMER_TALENTS_T4_20261118): the shop's Bits prices, what a hunt and a stroll bring back.
  "shopBitsPercent", "scavengePercent", "strollBitsPercent", "strollExtraPercent",
  // T5 (TAMER_TALENTS_T5_20261118)
  "moodDecayPercent",
  // T7 (TAMER_TALENTS_T7_20261118)
  "ammoSavePercent",
  // WAVE_RUN_20261118: the wave field's magnet
  "dropMagnet",
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the last four nodes. 疾步 is read where the tamer really walks,
  // the world map (the hunt field has no walking tamer: its view is panned by hand).
  "ropeWearPercent", "paralysisPercent", "openingAwakening", "tamerSpeedPercent"
]);
// T5 (TAMER_TALENTS_T5_20261118): the first keystones. A line takes one of its two.
// T6 (TAMER_TALENTS_T6_20261118) adds the breeder's 傳承.
// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B wires the last four: every line now offers both of its keystones.
export const TALENT_WIRED_KEYSTONES = new Set(["commander.pureFaction", "commander.triColor", "trader.bountyHunter", "breeder.inherit",
  "hunter.keenEye", "hunter.chainHunt", "breeder.extract", "trader.peddler"]);
/** What the wired keystones are worth, in one place for the rules, the copy and the tests. */
export const KEYSTONE_RULES = deepFreeze({
  pureFactionPercent: 50,             // 純色陣營: three of one faction make that resonance's own bonus half as large again
  triColor: { attackPercent: 114, defensePercent: 114, rewardPercent: 125 }, // 三色指揮: 108 / 108 / 115 become these
  bountyHunterPercent: 50,            // 賞金獵人: the bounty beacon's extra Bits half as large again
  keenEyeGrades: ["UR", "S", "A"],     // 慧眼: these grades glow under a wild partner's feet during a hunt (gold, silver)
  chainHunt: { windowSeconds: 20, bonusSeconds: 5 }, // 連獵: the same species again within 20 s -- no rope wear, +5 s
  peddlerPackBonus: 2                  // 行商: a 結晶工坊 補給包 holds two more (SUPPLEMENTS_ONE_KIND_20261213; it traded three for one 高級)
});
export function talentOpen(id) {
  const entry = nodeById.get(id);
  return entry ? TALENT_WIRED_KEYS.has(entry.key) : TALENT_WIRED_KEYSTONES.has(id);
}

const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? Math.min(value, COUNT_MAX) : 0);
const level = (value) => (Number.isSafeInteger(value) ? Math.max(1, Math.min(TAMER_LEVEL_MAX, value)) : 1);

// ---- 超載認證 and talent presets (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208) ----
export const TAMER_OVERDRIVE_MAX = 20;
// ENDGAME_BALANCE_20261208: 15,000 + 5,000n (1.25M in all) was under ten days of endgame income (patrol, sweeps and
// overclock bring 110-280k a day); 20,000 + 8,000n (1.92M) keeps the twenty points a goal for two to three weeks.
export const TAMER_OVERDRIVE_BASE = 20000;
export const TAMER_OVERDRIVE_STEP = 8000;
/**
 * NUMBERS_RESTRAINT_20261213 (Owner 2026-12-13): a player reads ONE tamer level. Past Lv.50 the overdrive levels
 * count on, so the level shown runs 1..70. Display only: the save, the costs and every gate keep `level` (1..50)
 * and `overdriveLevel` (0..20) apart.
 */
export const TAMER_SHOWN_LEVEL_MAX = TAMER_LEVEL_MAX + TAMER_OVERDRIVE_MAX;
export function tamerShownLevel(level, overdriveLevel = 0) {
  const lv = Number.isFinite(level) ? Math.max(1, Math.min(TAMER_LEVEL_MAX, Math.floor(level))) : 1;
  const od = Number.isFinite(overdriveLevel) ? Math.max(0, Math.min(TAMER_OVERDRIVE_MAX, Math.floor(overdriveLevel))) : 0;
  return lv < TAMER_LEVEL_MAX ? lv : lv + od;
}
export const TALENT_PRESET_SLOTS = 3;
export const TALENT_PRESET_NAME_MAX = 24;
/** What opens a preset slot: the first always, the second at Lv.50, the third at overdrive 5. */
export const TALENT_PRESET_GATE = deepFreeze([null, "LV50", "OD5"]);
export const TALENT_PRESET_OVERDRIVE_GATE = 5;
/** Crystals that raise the overdrive from `overdrive` to `overdrive + 1`: 20,000 + 8,000 per level (172,000 for the last). */
export function tamerOverdriveRequired(overdrive) {
  const od = Number.isFinite(overdrive) ? Math.max(0, Math.min(TAMER_OVERDRIVE_MAX - 1, Math.floor(overdrive))) : 0;
  return TAMER_OVERDRIVE_BASE + TAMER_OVERDRIVE_STEP * od;
}
const overdriveLevel = (value) => Math.min(TAMER_OVERDRIVE_MAX, count(value));
/** The nodes and the keystones of one build, cleaned the same way as the build in use. */
function cleanBuild(value) {
  const nodes = {}, keystones = {};
  for (const entry of TALENT_NODES) {
    const rank = value?.nodes?.[entry.id];
    if (Number.isSafeInteger(rank) && rank > 0) nodes[entry.id] = Math.min(entry.max, rank);
  }
  for (const line of TALENT_LINES) {
    const chosen = keystoneById.get(value?.keystones?.[line]);
    if (chosen && chosen.line === line) keystones[line] = chosen.id;
  }
  return { nodes, keystones };
}
function presetName(value) { return typeof value?.name === "string" ? value.name.slice(0, TALENT_PRESET_NAME_MAX) : ""; }

export function createTamerTalentState() {
  return { version: 1, level: 1, exp: 0, nodes: {}, keystones: {}, respecs: 0 };
}

/** The day's once-only and capped tamer EXP: `day` is the player's local date, YYYY-MM-DD. */
function normalizeDaily(value) {
  if (!value || typeof value !== "object" || typeof value.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.day)) return null;
  return { day: value.day, care: Math.min(TAMER_EXP.CARE_DAILY_CAP, count(value.care)), hunt: value.hunt === true, battle: value.battle === true };
}

/** Accept only the known shape; anything else starts again at Lv.1 with nothing spent. */
export function normalizeTamerTalents(value) {
  const base = createTamerTalentState();
  if (!value || typeof value !== "object" || value.version !== 1) return base;
  const lv = level(value.level);
  const build = cleanBuild(value);
  const state = { version: 1, level: lv, exp: lv >= TAMER_LEVEL_MAX ? 0 : Math.min(count(value.exp), tamerExpRequired(lv) - 1),
    nodes: build.nodes, keystones: build.keystones, respecs: count(value.respecs) };
  const daily = normalizeDaily(value.daily);
  if (daily) state.daily = daily;
  // 超載認證 exists only at Lv.50; an old save (no fields) stays exactly as it was.
  const od = lv >= TAMER_LEVEL_MAX ? overdriveLevel(value.overdriveLevel) : 0;
  const odExp = lv >= TAMER_LEVEL_MAX && od < TAMER_OVERDRIVE_MAX ? Math.min(count(value.overdriveExp), tamerOverdriveRequired(od) - 1) : 0;
  if (od > 0) state.overdriveLevel = od;
  if (odExp > 0) state.overdriveExp = odExp;
  const wanted = value.activePreset;
  const active = Number.isSafeInteger(wanted) && wanted > 0 && wanted < TALENT_PRESET_SLOTS && presetGateOpen(lv, od, wanted) ? wanted : 0;
  if (Array.isArray(value.presets)) {
    // The build in use is the top level: its own slot keeps only a name. A slot with nothing in it is null.
    const presets = [];
    for (let slot = 0; slot < TALENT_PRESET_SLOTS; slot++) {
      const raw = value.presets[slot], name = presetName(raw);
      const kept = raw && typeof raw === "object" && slot !== active ? cleanBuild(raw) : { nodes: {}, keystones: {} };
      const empty = Object.keys(kept.nodes).length === 0 && Object.keys(kept.keystones).length === 0;
      presets.push(empty && !name ? null : { ...(name ? { name } : {}), nodes: kept.nodes, keystones: kept.keystones });
    }
    if (presets.some(Boolean)) state.presets = presets;
  }
  if (active > 0) state.activePreset = active;
  // Batch B: the 結晶工坊's weekly count and the 超頻協議's daily count (only once used).
  const workshop = normalizeWorkshop(value.workshop);
  if (workshop) state.workshop = workshop;
  return state;
}
function presetGateOpen(lv, od, slot) {
  const gate = TALENT_PRESET_GATE[slot];
  if (gate === "LV50") return lv >= TAMER_LEVEL_MAX;
  if (gate === "OD5") return lv >= TAMER_LEVEL_MAX && od >= TALENT_PRESET_OVERDRIVE_GATE;
  return slot === 0;
}

/**
 * Tamer EXP that is counted by the day (plan 3.2): a care action pays 2 up to 60 a day, the day's first hunt
 * and first battle 100 each. Returns the state with the day's record and the EXP to grant (0 when used up).
 */
export function tamerDailyExp(state, day, kind) {
  const current = normalizeTamerTalents(state);
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { state: current, amount: 0 };
  const daily = current.daily?.day === day ? { ...current.daily } : { day, care: 0, hunt: false, battle: false };
  let amount = 0;
  if (kind === "CARE") { amount = Math.max(0, Math.min(TAMER_EXP.CARE, TAMER_EXP.CARE_DAILY_CAP - daily.care)); daily.care += amount; }
  else if (kind === "HUNT" && !daily.hunt) { amount = TAMER_EXP.DAILY_FIRST; daily.hunt = true; }
  else if (kind === "BATTLE" && !daily.battle) { amount = TAMER_EXP.DAILY_FIRST; daily.battle = true; }
  return amount > 0 ? { state: { ...current, daily }, amount } : { state: current, amount: 0 };
}

/** Points a tamer has to spend: worked out from the level, the tamer rank (+2 a rank), the Dex and the overdrive, never stored. */
export function tamerTalentPoints({ level: lv = 1, rank = 0, registered = 0, overdrive = 0 } = {}) {
  const tamerLevel = level(lv);
  return (tamerLevel - 1) + 2 * Math.max(0, Math.min(9, count(rank))) + Math.floor(count(registered) / 25)
    + (tamerLevel >= TAMER_LEVEL_MAX ? overdriveLevel(overdrive) : 0);
}
/** The most points the formula can give: 49 + 18 + 9 (232 species) + 20 = 96. */
export const TAMER_TALENT_POINTS_MAX = tamerTalentPoints({ level: TAMER_LEVEL_MAX, rank: 9, registered: 232, overdrive: TAMER_OVERDRIVE_MAX });

/** Points spent in one line (keystone included), and in all. */
export function talentSpentInLine(state, line) {
  const current = normalizeTamerTalents(state);
  let spent = current.keystones[line] ? TALENT_KEYSTONE_COST : 0;
  for (const entry of TALENT_NODES) if (entry.line === line) spent += (current.nodes[entry.id] ?? 0) * entry.cost;
  return spent;
}
export function talentSpent(state) { return TALENT_LINES.reduce((sum, line) => sum + talentSpentInLine(state, line), 0); }

/** Points spent in a line's nodes only: what opens its tiers and its keystones. */
function nodePointsInLine(current, line) {
  let spent = 0;
  for (const entry of TALENT_NODES) if (entry.line === line) spent += (current.nodes[entry.id] ?? 0) * entry.cost;
  return spent;
}

/** Why `id` cannot take one more rank with `points` to spend in all; null when it can. */
export function talentRefusal(state, id, points) {
  const current = normalizeTamerTalents(state), entry = nodeById.get(id);
  if (!entry) return "TALENT_UNKNOWN";
  if (!talentOpen(id)) return "TALENT_NOT_OPEN";
  if ((current.nodes[id] ?? 0) >= entry.max) return "TALENT_MAX";
  if (nodePointsInLine(current, entry.line) < TALENT_TIER_GATE[entry.tier]) return "TALENT_TIER_LOCKED";
  if (talentSpent(current) + entry.cost > count(points)) return "TALENT_NO_POINTS";
  return null;
}
/** One more rank of `id`; null when refused. */
export function learnTalent(state, id, points) {
  if (talentRefusal(state, id, points)) return null;
  const current = normalizeTamerTalents(state);
  return { ...current, nodes: { ...current.nodes, [id]: (current.nodes[id] ?? 0) + 1 } };
}

export function keystoneRefusal(state, id, points) {
  const current = normalizeTamerTalents(state), entry = keystoneById.get(id);
  if (!entry) return "TALENT_UNKNOWN";
  if (!talentOpen(id)) return "TALENT_NOT_OPEN";
  if (current.keystones[entry.line]) return current.keystones[entry.line] === id ? "TALENT_MAX" : "TALENT_KEYSTONE_TAKEN";
  if (nodePointsInLine(current, entry.line) < TALENT_KEYSTONE_GATE) return "TALENT_TIER_LOCKED";
  if (talentSpent(current) + TALENT_KEYSTONE_COST > count(points)) return "TALENT_NO_POINTS";
  return null;
}
export function chooseKeystone(state, id, points) {
  if (keystoneRefusal(state, id, points)) return null;
  const current = normalizeTamerTalents(state), entry = keystoneById.get(id);
  return { ...current, keystones: { ...current.keystones, [entry.line]: id } };
}

/** Crystals a respec costs now: the first is free. */
export function talentRespecCost(state) { return normalizeTamerTalents(state).respecs > 0 ? TALENT_RESPEC_CRYSTALS : 0; }
/** Every point back, keystones included. Null when nothing is spent. */
export function respecTalents(state) {
  const current = normalizeTamerTalents(state);
  if (talentSpent(current) === 0) return null;
  return { ...current, nodes: {}, keystones: {}, respecs: current.respecs + 1 };
}

/** Add tamer EXP. Past Lv.50 it is dropped. Returns the new state and what changed. */
export function grantTamerExp(state, amount) {
  const current = normalizeTamerTalents(state);
  let lv = current.level, exp = current.exp, left = count(Math.round(amount));
  const granted = left;
  while (left > 0 && lv < TAMER_LEVEL_MAX) {
    const need = tamerExpRequired(lv) - exp;
    if (left < need) { exp += left; left = 0; break; }
    left -= need; lv += 1; exp = 0;
  }
  if (lv >= TAMER_LEVEL_MAX) exp = 0;
  return { state: { ...current, level: lv, exp },
    gain: deepFreeze({ amount: granted, before: { level: current.level, exp: current.exp }, after: { level: lv, exp,
      next: lv >= TAMER_LEVEL_MAX ? 0 : tamerExpRequired(lv) }, levels: lv - current.level }) };
}

// ---- Crystals feed the tamer (ROADMAP_R1_20261118, Owner 2026-11-18) ----
//
// The EXP crystals of the six zones, the tower and the patrol pod used to be poured into a partner's Sync level.
// They now raise the TAMER: one crystal is one tamer EXP. A partner grows by fusing its own kind and by the little
// Sync EXP a battle pays; it no longer takes crystals.
export const TAMER_CRYSTAL_EXP = 1;
/** EXP still missing from `state` to Lv.50 (0 at the top). */
export function tamerExpToMax(state) {
  const current = normalizeTamerTalents(state);
  let left = 0;
  for (let lv = current.level; lv < TAMER_LEVEL_MAX; lv++) left += tamerExpRequired(lv) - (lv === current.level ? current.exp : 0);
  return left;
}
/**
 * Pour up to `amount` of the `crystals` held into the tamer. Nothing more than the tamer can still use is spent.
 * Returns the new tamer state, the crystals spent and the level gain, or null when nothing can be poured.
 */
export function feedTamerCrystals(state, crystals, amount) {
  const room = Math.ceil(tamerExpToMax(state) / TAMER_CRYSTAL_EXP);
  const spend = Math.min(count(Math.round(amount)), count(crystals), room);
  if (spend <= 0) return null;
  const fed = grantTamerExp(state, spend * TAMER_CRYSTAL_EXP);
  return { state: fed.state, spent: spend, gain: fed.gain };
}

// ---- 超載認證: crystals past Lv.50 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208) ----
//
// At Lv.50 the crystals no longer go to waste: they pour into the overdrive, 0..20. Each level is one more talent
// point. A level costs 20,000 + 8,000 x level crystals (1,920,000 for all twenty); nothing is spent past 20.
/** Crystals still missing from `state` to overdrive 20 (0 below Lv.50 and at the top). */
export function tamerOverdriveToMax(state) {
  const current = normalizeTamerTalents(state);
  if (current.level < TAMER_LEVEL_MAX) return 0;
  const od = current.overdriveLevel ?? 0;
  let left = 0;
  for (let step = od; step < TAMER_OVERDRIVE_MAX; step++) left += tamerOverdriveRequired(step) - (step === od ? current.overdriveExp ?? 0 : 0);
  return left;
}
/**
 * Pour up to `amount` of the `crystals` held into the overdrive. Only at Lv.50, and never more than it can still
 * use. Returns the new state, the crystals spent and the level gain, or null when nothing can be poured.
 */
export function feedTamerOverdrive(state, crystals, amount) {
  const current = normalizeTamerTalents(state);
  if (current.level < TAMER_LEVEL_MAX) return null;
  const spend = Math.min(count(Math.round(amount)), count(crystals), tamerOverdriveToMax(current));
  if (spend <= 0) return null;
  const beforeLevel = current.overdriveLevel ?? 0, beforeExp = current.overdriveExp ?? 0;
  let od = beforeLevel, exp = beforeExp, left = spend;
  while (left > 0 && od < TAMER_OVERDRIVE_MAX) {
    const need = tamerOverdriveRequired(od) - exp;
    if (left < need) { exp += left; left = 0; break; }
    left -= need; od += 1; exp = 0;
  }
  if (od >= TAMER_OVERDRIVE_MAX) exp = 0;
  const next = normalizeTamerTalents({ ...current, overdriveLevel: od, overdriveExp: exp });
  return { state: next, spent: spend, gain: deepFreeze({ amount: spend, before: { level: beforeLevel, exp: beforeExp },
    after: { level: od, exp, next: od >= TAMER_OVERDRIVE_MAX ? 0 : tamerOverdriveRequired(od) }, levels: od - beforeLevel }) };
}

// ---- Talent presets (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208) ----
//
// Three builds; the one in use is the top-level nodes/keystones. Switching is free and keeps `respecs`: the build
// in use goes back to its slot and the chosen slot's build comes out. Changing a build is learning (free points)
// or a respec (the first free, then 500 crystals), as before.
/** Why a slot cannot be used: "LV50", "OD5", "UNKNOWN", or null when it is open. */
export function talentPresetLock(state, slot) {
  if (!Number.isSafeInteger(slot) || slot < 0 || slot >= TALENT_PRESET_SLOTS) return "UNKNOWN";
  const current = normalizeTamerTalents(state);
  return presetGateOpen(current.level, current.overdriveLevel ?? 0, slot) ? null : TALENT_PRESET_GATE[slot];
}
export function talentPresetUnlocked(state, slot) { return talentPresetLock(state, slot) === null; }
/** The slot in use (0 for an old save). */
export function activeTalentPreset(state) { return normalizeTamerTalents(state).activePreset ?? 0; }
/** The build kept in `slot` (the one in use comes from the top level). */
export function talentPresetBuild(state, slot) {
  const current = normalizeTamerTalents(state);
  if (slot === (current.activePreset ?? 0)) return { nodes: { ...current.nodes }, keystones: { ...current.keystones } };
  const kept = current.presets?.[slot];
  return kept ? { nodes: { ...kept.nodes }, keystones: { ...kept.keystones } } : { nodes: {}, keystones: {} };
}
/** Why switching to `slot` is refused; null when it can be done. */
export function talentPresetRefusal(state, slot, points) {
  const lock = talentPresetLock(state, slot);
  if (lock === "UNKNOWN") return "TALENT_PRESET_UNKNOWN";
  if (lock) return "TALENT_PRESET_LOCKED";
  const current = normalizeTamerTalents(state);
  if (slot === (current.activePreset ?? 0)) return "TALENT_PRESET_SAME";
  if (talentSpent({ ...current, ...talentPresetBuild(current, slot) }) > count(points)) return "TALENT_PRESET_OVER_POINTS";
  return null;
}
/** Put the build in use away and take out `slot`'s. Free. Null when refused. */
export function switchTalentPreset(state, slot, points) {
  if (talentPresetRefusal(state, slot, points)) return null;
  const current = normalizeTamerTalents(state), active = current.activePreset ?? 0;
  const presets = Array.from({ length: TALENT_PRESET_SLOTS }, (_, index) => current.presets?.[index] ?? null);
  const incoming = talentPresetBuild(current, slot);
  const activeName = presetName(presets[active]), incomingName = presetName(presets[slot]);
  presets[active] = { ...(activeName ? { name: activeName } : {}), nodes: { ...current.nodes }, keystones: { ...current.keystones } };
  presets[slot] = incomingName ? { name: incomingName, nodes: {}, keystones: {} } : null;
  return normalizeTamerTalents({ ...current, nodes: incoming.nodes, keystones: incoming.keystones, presets, activePreset: slot });
}
/** The line a build leans on most (null when nothing is spent); ties go to the tree's own order. */
export function talentBuildLine(state, build) {
  const current = normalizeTamerTalents({ ...normalizeTamerTalents(state), ...build });
  let best = null, bestSpent = 0;
  for (const line of TALENT_LINES) { const spent = talentSpentInLine(current, line); if (spent > bestSpent) { best = line; bestSpent = spent; } }
  return best;
}

// ---- One tamer rank (ROADMAP_R1B_20261118, made the only rank by TAMER_RANK_UNIFIED_20261216) ----
//
// Every 5 tamer levels are one rank (Lv.5 = rank 1 ... Lv.45 = rank 9). Owner 2026-12-16: the Journey showed
// this rank while the tamer card showed the rank the titles gave, under the same ten names, and the two could
// be two or three rungs apart. There is one rank now: the higher of the two, read by everything a rank opens or
// caps (shop, hunt gates and tools, title entry tiers, growth licence, ranch capacity, Sync and commander caps,
// talent points, card hand, rank diamonds). Winning titles can still lift it ahead of the level; it never falls.
export const TAMER_LEVELS_PER_RANK = 5;
export const TAMER_LEVEL_RANK_MAX = 9;
/** The rank a tamer level stands for at the shop and the gates (0..9). */
export function tamerLevelRank(level) {
  const lv = Number.isFinite(level) ? Math.floor(level) : 0;
  return Math.max(0, Math.min(TAMER_LEVEL_RANK_MAX, Math.floor(lv / TAMER_LEVELS_PER_RANK)));
}
/** THE tamer rank: the rank the level stands for or the one the title matches gave, whichever is higher. */
export function tamerUnifiedRank(titleRank, level) {
  const title = Number.isSafeInteger(titleRank) && titleRank > 0 ? titleRank : 0; // a legacy counter above 9 is read as it always was
  return Math.max(title, tamerLevelRank(level));
}
/** The tamer level that stands for `rank` (rank 0 needs none). */
export function tamerLevelForRank(rank) {
  const r = Number.isFinite(rank) ? Math.floor(rank) : 0;
  return Math.max(0, Math.min(TAMER_LEVEL_RANK_MAX, r)) * TAMER_LEVELS_PER_RANK;
}

/** A talent that is a chance: true when `roll` (in [0, 1)) falls under `percent`. No chance without the talent or a roll. */
export function talentChance(percent, roll) {
  return Number.isFinite(percent) && percent > 0 && Number.isFinite(roll) && roll >= 0 && roll * 100 < Math.min(100, percent);
}

/** The summed value of an effect key over the learned nodes (0 when none). */
export function talentValue(state, key) {
  const current = normalizeTamerTalents(state);
  let total = 0;
  for (const entry of TALENT_NODES) if (entry.key === key) total += (current.nodes[entry.id] ?? 0) * entry.per;
  return Math.round(total * 1000) / 1000;
}
export function hasKeystone(state, id) {
  const entry = keystoneById.get(id);
  return Boolean(entry) && normalizeTamerTalents(state).keystones[entry.line] === id;
}

/**
 * Title matches and championships count only the first `6 + 3 x rank` commander points, in the tree's own order:
 * tier one, two, three, each node rank by rank across the tier, the keystone last (plan 4.3). The other three
 * lines do not act in battle. Returns the state a capped battle reads.
 */
export function commanderCappedTalents(state, rank) {
  const current = normalizeTamerTalents(state);
  let budget = 6 + 3 * Math.max(0, Math.min(9, count(rank)));
  const nodes = {};
  for (const [id, value] of Object.entries(current.nodes)) if (!id.startsWith("commander.")) nodes[id] = value;
  for (const tier of [1, 2, 3]) {
    const tierNodes = TALENT_NODES.filter((entry) => entry.line === "commander" && entry.tier === tier);
    for (let rankIndex = 1; rankIndex <= 3; rankIndex++) for (const entry of tierNodes) {
      if ((current.nodes[entry.id] ?? 0) < rankIndex) continue;
      if (budget < entry.cost) { budget = 0; continue; }
      budget -= entry.cost; nodes[entry.id] = rankIndex;
    }
  }
  const keystones = { ...current.keystones };
  if (keystones.commander && budget < TALENT_KEYSTONE_COST) delete keystones.commander;
  return { ...current, nodes, keystones };
}
