// Journey zones (六大戰區) -- OWNER_APPROVED_ADAPTATION 2026-11-10 (BATTLE_MODE_PRISM_AND_JOURNEY_20261109).
//
// NOT original behaviour. Six zones of six stages, each fought as a Data Arena
// RELAY match on one of the existing relay fields: two guards, then the
// stage's lead (a mid boss on stage 3, the zone boss on stage 6), with a
// three-choice buff between waves. Stars: clear / clear within 90 s / no
// partner knocked out. A zone's 18 stars open its chest; three-star stages
// can be swept for crystal points, ten sweeps a local day.
//
// Pure: data and rules only. Progress is saved in progression.journey.campaign
// (productJourney.normalizeJourney keeps the shape).

import { OLD_GROWTH, RISING_TIDE, LAME_FOOT, SHIELD_OATH, FAR_SIGHT, LAST_LAMP, bossAtTier } from "../modes/dataArena/dataArenaBossData.js";
import roster from "../../data/championship/data-arena-relay-roster.v1.json" with { type: "json" };
import { speciesElement, speciesElementGroup } from "./speciesTaxonomy.js";
import { deepFreeze } from "./championshipContracts.js";

export const CAMPAIGN_STAGES = 6;
export const CAMPAIGN_STAR_SECONDS = 90;
export const CAMPAIGN_DAILY_SWEEPS = 10;

/** Zone order, field and bosses (the brief's names; species indices). */
export const CAMPAIGN_ZONES = deepFreeze([
  { zone: 1, field: "field_bm02_01", map: 2, elements: ["nature"], midBoss: 106, boss: 145 },
  { zone: 2, field: "field_bm04_01", map: 4, elements: ["water"], midBoss: 47, boss: 166 },
  { zone: 3, field: "field_bm03_01", map: 3, elements: ["fire"], midBoss: 113, boss: 96 },
  { zone: 4, field: "field_bm05_01", map: 5, elements: ["frost", "shadow"], midBoss: 73, boss: 153 },
  { zone: 5, field: "field_bm06_01", map: 6, elements: ["earth", "storm"], midBoss: 181, boss: 180 },
  { zone: 6, field: "field_bm01_01", map: 1, elements: ["light", "physical"], midBoss: 148, boss: 222 }
]);

const species = (index) => `species-${String(index).padStart(3, "0")}`;
// Owner 2026-12-21: a rival fights as the element its card shows (ten-element table), wherever the stage is; the zone
// only decides which species come out. elementOf is the arena move group, ownElement the element itself.
const elementOf = { get: (index) => speciesElementGroup(index, roster.entries.find((row) => row.speciesIndex === index)?.element) };
const ownElement = (index) => speciesElement(index, roster.entries.find((row) => row.speciesIndex === index)?.element);
const generationOf = new Map(roster.entries.map((row) => [row.speciesIndex, row.generationIndex]));
// The three rival kits the relay AI drives, by element family. The kit sets a rival's pace only: its moves come
// from its own element (AI audit 2026-12-21; wood rivals used to fight with thunder moves).
const kitFor = (index) => ["water", "frost"].includes(elementOf.get(index)) ? "tide" : elementOf.get(index) === "fire" ? "flame" : "storm";

/** Each zone's guard pool: 成長期 / 成熟期 roster species of its elements, roster order. */
const GUARD_POOLS = deepFreeze(CAMPAIGN_ZONES.map((zone) => {
  const pool = roster.entries.filter((row) => zone.elements.includes(elementOf.get(row.speciesIndex)) && row.generationIndex <= 4
    && row.speciesIndex !== zone.midBoss && row.speciesIndex !== zone.boss).map((row) => row.speciesIndex);
  return pool.length >= 2 ? pool : roster.entries.filter((row) => row.generationIndex <= 4).map((row) => row.speciesIndex);
}));

export const stageKey = (zone, stage) => `${zone}-${stage}`;
const clampZone = (zone) => Math.max(1, Math.min(CAMPAIGN_ZONES.length, zone | 0));
const clampStage = (stage) => Math.max(1, Math.min(CAMPAIGN_STAGES, stage | 0));
export const stageDepth = (zone, stage) => (clampZone(zone) - 1) * CAMPAIGN_STAGES + clampStage(stage);

/**
 * One special field rule per stage (Owner 2026-12-15: 一關一場＋特殊機制), on top of the same 3v3 fight.
 * Rows are data the arena runs (modes/dataArena/dataArenaStageMechanic.js); spots are fractions of the field.
 * A zone teaches, then tests: a helpful rule first, the mid boss and the boss get the two that change the plan most.
 */
export const CAMPAIGN_MECHANICS = deepFreeze({
  // Zone 1, 綠野林間: the gardens, the ground, the sky, the way in, then all of it under a clock.
  "1-1": { id: "BLOOM_RUSH", kind: "ZONE_PACE", firstWarning: 4, intervalSeconds: 13 },
  "1-2": { id: "MUD", kind: "PATCHES", patch: "MUD_PATCH", radius: 80, regrow: 8, spots: [[0.38, 0.56], [0.5, 0.56], [0.62, 0.56]] },
  "1-3": { id: "SUN", kind: "WEATHER", weather: "SUN" },
  "1-4": { id: "THORNS", kind: "ENTRY_HAZARD", layers: 1, regrow: 10 },
  "1-5": { id: "VINES", kind: "PATCHES", patch: "VINE_PATCH", radius: 72, regrow: 10, spots: [[0.36, 0.38], [0.5, 0.56], [0.64, 0.74]] },
  "1-6": OLD_GROWTH,
  "2-6": RISING_TIDE,
  "3-6": LAME_FOOT,
  "4-6": SHIELD_OATH,
  "5-6": FAR_SIGHT,
  "6-6": LAST_LAMP
});

/** The stage's special rule, or null where a zone has none yet. `tier` only changes a gatekeeper (BOSS_TIERS). */
export const campaignMechanic = (zone, stage, tier) => {
  const row = CAMPAIGN_MECHANICS[stageKey(clampZone(zone), clampStage(stage))] ?? null;
  return row?.kind === 'BOSS' && tier ? deepFreeze(bossAtTier(row, tier)) : row;
};

/** The stage's three rivals in fighting order: two guards, then its lead. */
export function campaignRivals(zone, stage) {
  const z = clampZone(zone), s = clampStage(stage), info = CAMPAIGN_ZONES[z - 1], pool = GUARD_POOLS[z - 1];
  const depth = stageDepth(z, s), scale = 0.75 + 0.06 * depth;
  // Three different species a stage: a pick already taken steps on to the next one in the pool.
  const pick = (start, taken) => {
    for (let step = 0; step < pool.length; step++) if (!taken.includes(pool[(start + step) % pool.length])) return pool[(start + step) % pool.length];
    return pool[start % pool.length];
  };
  const reserved = z === 1 && s === 1 ? [info.midBoss, info.boss, 111] : [info.midBoss, info.boss];
  const first = pick(s * 3, reserved);
  const guards = [first, pick(s * 3 + 1, [first, ...reserved])];
  const lead = s === 6 ? info.boss : s === 3 ? info.midBoss : (z === 1 && s === 1 ? 111 : pick(s * 5 + 3, guards));
  return deepFreeze([...guards, lead].map((index, order) => {
    const boss = order === 2 && (s === 3 || s === 6);
    const kit = kitFor(index);
    // One HP base for every kit, so a stage further in is never easier because of its element.
    const base = 820;
    return {
      id: `${kit}:${z}-${s}-${order}`, speciesId: species(index), kit, element: ownElement(index),
      hp: Math.round(base * scale * (boss ? 1.35 : order === 2 ? 1.12 : 1)),
      speed: kit === "storm" ? 195 : kit === "flame" ? 205 : 225, radius: (generationOf.get(index) ?? 4) >= 5 ? 30 : 26,
      preferredRange: kit === "storm" ? 330 : kit === "flame" ? 420 : 380, canSwim: elementOf.get(index) === "water", champion: boss
    };
  }));
}

/**
 * How the three of a stage play and how strong they are (Owner 2026-12-28: 「主線任務的3V3也是超強」, 「主線第一次是簡單難度，之後過完
 * 六至六才會有困難，所以第一輪應該都不用太難」). The main line's first round is the easy one from its first stage to its last,
 * whatever the player's tamer rank. The strength belongs to the stage and grows a little with every step; it follows
 * neither the rank nor the Sync Level, so raising a team pays. A gatekeeper (stage 6) keeps
 * its own rules (Owner, the same day: 「但王關不會難」): null.
 */
export function campaignRivalRules(zone, stage) {
  if (clampStage(stage) === CAMPAIGN_STAGES) return null;
  return deepFreeze({ aiDifficulty: "easy", relayAiSkill: 0.55, relayRivalEase: "story", relayRivalRaising: 0,
    relayRivalStrength: Math.round((0.76 + 0.012 * (stageDepth(zone, stage) - 1)) * 1000) / 1000 });
}

/** Stars a finished stage earns. */
export function campaignStars({ outcome, timeSeconds, fainted }) {
  if (outcome !== "VICTORY") return 0;
  return 1 + (Number.isFinite(timeSeconds) && timeSeconds <= CAMPAIGN_STAR_SECONDS ? 1 : 0) + (fainted === 0 ? 1 : 0);
}

/** A stage's first-clear prize and its sweep prize. */
export function campaignRewards(zone, stage) {
  const depth = stageDepth(zone, stage), boss = clampStage(stage) === 3 || clampStage(stage) === 6;
  return deepFreeze({ crystals: 200 + 60 * depth + (boss ? 300 : 0), tickets: boss ? 1 : 0, sweepCrystals: Math.round((200 + 60 * depth) * 0.6) });
}

export const CAMPAIGN_ZONE_CHEST = deepFreeze({ stars: 18, diamonds: 300, tickets: 2 });

export const stageIntroduced = (campaign, zone, stage) => Object.hasOwn(campaign?.stars ?? {}, stageKey(zone, stage));

/** Stars held for one stage (0..3) in a normalized campaign record. */
export const starsOf = (campaign, zone, stage) => campaign?.stars?.[stageKey(zone, stage)] ?? 0;
export const zoneStars = (campaign, zone) => Array.from({ length: CAMPAIGN_STAGES }, (_, i) => starsOf(campaign, zone, i + 1)).reduce((a, b) => a + b, 0);
export const totalStars = (campaign) => CAMPAIGN_ZONES.reduce((sum, z) => sum + zoneStars(campaign, z.zone), 0);

/** A stage is open once the one before it is cleared; a zone once the previous zone's boss is. */
export function stageOpen(campaign, zone, stage) {
  const z = clampZone(zone), s = clampStage(stage);
  if (s > 1) return starsOf(campaign, z, s - 1) > 0;
  return z === 1 || starsOf(campaign, z - 1, CAMPAIGN_STAGES) > 0;
}

// BOSS_TIERS_20261220 (Owner 2026-12-20: 「六區域跟三章劇情全破之後還會有困難等級、地獄等級跟巔峰等級」): after the last
// chapter each gatekeeper can be fought again, harder. One tier opens the next on the same gatekeeper. Each tier of
// each gatekeeper pays once; after that a win pays crystals and uses one of the day's sweeps.
export const CAMPAIGN_TIERS = Object.freeze(["NORMAL", "HARD", "HELL", "APEX"]);
const TIER_PRIZES = deepFreeze({
  HARD: { crystals: 1.5, again: 1.5, tickets: 2 },
  HELL: { crystals: 2, again: 2, diamonds: 100 },
  APEX: { crystals: 3, again: 3 }
});
/** The highest tier beaten on a zone's gatekeeper: 0 none, 1 HARD, 2 HELL, 3 APEX. */
export const bossTierBest = (campaign, zone) => campaign?.tiers?.[stageKey(clampZone(zone), CAMPAIGN_STAGES)] ?? 0;
/** Every gatekeeper fell; the story's last chapter is the host's to say. */
export const gatekeepersDown = (campaign) => CAMPAIGN_ZONES.every(({ zone }) => starsOf(campaign, zone, CAMPAIGN_STAGES) > 0);
export function bossTierOpen(campaign, zone, tier, storyDone = false) {
  const rank = CAMPAIGN_TIERS.indexOf(tier);
  if (rank <= 0) return rank === 0 && stageOpen(campaign, zone, CAMPAIGN_STAGES);
  return storyDone === true && gatekeepersDown(campaign) && bossTierBest(campaign, zone) >= rank - 1;
}
/** What beating `tier` pays: the first time, and every time after. */
export function bossTierPrize(zone, tier) {
  const prize = TIER_PRIZES[tier];
  if (!prize) return null;
  const base = campaignRewards(zone, CAMPAIGN_STAGES);
  return deepFreeze({ crystals: Math.round(base.crystals * prize.crystals), again: Math.round(base.sweepCrystals * prize.again),
    tickets: prize.tickets ?? 0, diamonds: prize.diamonds ?? 0 });
}
/** Record a won tier: {campaign, first, prize} with the prize null when today has no sweep left for a repeat. */
export function recordBossTier(campaign, zone, tier, { storyDone = false, localDay = null } = {}) {
  const current = normalizeCampaign(campaign), rank = CAMPAIGN_TIERS.indexOf(tier), prize = bossTierPrize(zone, tier);
  if (!prize || !bossTierOpen(current, zone, tier, storyDone)) return { campaign: current, first: false, prize: null };
  if (bossTierBest(current, zone) < rank) {
    const next = normalizeCampaign({ ...current, tiers: { ...(current.tiers ?? {}), [stageKey(clampZone(zone), CAMPAIGN_STAGES)]: rank } });
    return { campaign: next, first: true, prize: { crystals: prize.crystals, tickets: prize.tickets, diamonds: prize.diamonds } };
  }
  const used = current.sweepDay === localDay ? current.sweeps : 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDay ?? "") || used >= CAMPAIGN_DAILY_SWEEPS) return { campaign: current, first: false, prize: null };
  return { campaign: { ...current, sweepDay: localDay, sweeps: used + 1 }, first: false, prize: { crystals: prize.again, tickets: 0, diamonds: 0 } };
}

export function normalizeCampaign(value) {
  const stars = {};
  for (const zone of CAMPAIGN_ZONES) for (let s = 1; s <= CAMPAIGN_STAGES; s++) {
    const n = value?.stars?.[stageKey(zone.zone, s)];
    // A present zero means the introduction played but the stage has no win.
    if (Number.isInteger(n) && n >= 0) stars[stageKey(zone.zone, s)] = Math.min(3, n);
  }
  const sweepDay = typeof value?.sweepDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.sweepDay) ? value.sweepDay : null;
  const sweeps = sweepDay && Number.isInteger(value?.sweeps) ? Math.max(0, Math.min(CAMPAIGN_DAILY_SWEEPS, value.sweeps)) : 0;
  const chests = Array.isArray(value?.chests) ? [...new Set(value.chests.filter((z) => Number.isInteger(z) && z >= 1 && z <= CAMPAIGN_ZONES.length))].sort() : [];
  const tiers = {};
  for (const { zone } of CAMPAIGN_ZONES) {
    const key = stageKey(zone, CAMPAIGN_STAGES), rank = value?.tiers?.[key];
    if (Number.isInteger(rank) && rank > 0 && stars[key] > 0) tiers[key] = Math.min(CAMPAIGN_TIERS.length - 1, rank);
  }
  // An older save, and every save before the first harder win, keeps its exact shape.
  return { stars, sweepDay, sweeps, chests, ...(Object.keys(tiers).length ? { tiers } : {}) };
}

/**
 * Record a finished stage. Stars only ever go up; the first clear pays the
 * stage prize; reaching 18 stars in a zone opens its chest once.
 */
export function recordCampaignStage(campaign, zone, stage, stars) {
  const current = normalizeCampaign(campaign), z = clampZone(zone), s = clampStage(stage), key = stageKey(z, s);
  if (!stageOpen(current, z, s) || !(stars > 0)) return { campaign: current, firstClear: null, chest: null };
  const before = current.stars[key] ?? 0;
  const next = normalizeCampaign({ ...current, stars: { ...current.stars, [key]: Math.max(before, stars) } });
  const firstClear = before === 0 ? campaignRewards(z, s) : null;
  const chest = zoneStars(next, z) >= CAMPAIGN_ZONE_CHEST.stars && !next.chests.includes(z) ? CAMPAIGN_ZONE_CHEST : null;
  if (chest) next.chests = [...next.chests, z].sort();
  return { campaign: next, firstClear, chest };
}

/** Sweep a three-star stage: its sweep crystals, within today's ten. */
export function sweepCampaignStage(campaign, zone, stage, localDay) {
  const current = normalizeCampaign(campaign);
  if (starsOf(current, zone, stage) < 3 || !/^\d{4}-\d{2}-\d{2}$/.test(localDay ?? "")) return null;
  const used = current.sweepDay === localDay ? current.sweeps : 0;
  if (used >= CAMPAIGN_DAILY_SWEEPS) return null;
  return { campaign: { ...current, sweepDay: localDay, sweeps: used + 1 }, crystals: campaignRewards(zone, stage).sweepCrystals };
}

export const sweepsLeft = (campaign, localDay) => {
  const current = normalizeCampaign(campaign);
  return CAMPAIGN_DAILY_SWEEPS - (current.sweepDay === localDay ? current.sweeps : 0);
};
