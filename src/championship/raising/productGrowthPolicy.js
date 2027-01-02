import {ranchActorChannel,validRanchActorSlot} from './ranchActorSlots.js';
// OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102): natural growth ends at 成熟期.
// 覺醒體 and 究極體 become burst forms a 成熟期 partner takes only in battle, so in the ranch:
//   * a fresh egg (no ancestry) hatches a 幼年期 I species, never a 幼年期 II one;
//   * 成熟期 neither evolves nor reaches the end of its life; rebirth is the player's choice;
//   * a few species that could only wait for their lifetime gain an ordinary branch (appended, so the
//     native branch positions that history records keep their meaning).
// The native functions and tables stay exactly as traced; this module is the product layer around them.
import {PRODUCT_FINAL_NATURAL_GENERATION,PRODUCT_GROWTH_RULES,PRODUCT_HATCH_POOL,productGeneration} from '../contracts/productGrowthRules.js';
import {normalizeNativeIndividualProfile} from './nativeIndividualProfile.js';
import {selectNativeHatchSpecies} from './nativeIndividualEvolution.js';
import {nativeHuntSpeciesByIndex} from '../hunt/capture/nativeHuntSources.js';
import {evaluateNativeEvolution,evaluateNativeRebirth} from './nativeRaisingLifecycle.js';
import {evolutionLevelShort,EVOLUTION_LEVEL_RECHECK_MINUTES} from '../contracts/productSyncLevel.js';
import {selectOpenEvolutionTarget} from './productOpenEvolution.js';

export {PRODUCT_FINAL_NATURAL_GENERATION,PRODUCT_GROWTH_RULES};
export const PRODUCT_NO_LIFE_LIMIT = 0xffffffff;
const ABSENT = 228;

// OWNER_PROPOSED_ADAPTATION 2026-12-27 (Batch 1: 夥伴不再莫名消失):
// During the new-player protection window (Tamer Rank 0–1, i.e. Lv.1–9 through Chapters 1–2,
// or whenever the partner is the ranch's last remaining partner), a partner never permanently
// disappears: collapse/lifetime expiry converts it to an egg while preserving Sync Level & Stars.
export const NEW_PLAYER_PROTECTION_MAX_RANK = 1;
export const COLLAPSE_TRIGGER_UNITS = 1200;
export const COLLAPSE_LIMIT_UNITS = 1440;

export function isNewPlayerProtected({ tamerRank = 0, partnerCount = 0 } = {}) {
  const rank = Number.isSafeInteger(tamerRank) ? tamerRank : 0;
  return rank <= NEW_PLAYER_PROTECTION_MAX_RANK || (Number.isSafeInteger(partnerCount) && partnerCount <= 1);
}

/**
 * Classify a collapsed partner (`fields['13c'] === 1`) into its primary cause, rescue tool,
 * remaining countdown before expiry, and pause status (stabilized in an infirmary/hot spring).
 * Returns null when the partner is not collapsed.
 */
export function classifyCollapseState(profile, { state = 18, ageRate = null } = {}) {
  const f = profile?.fields;
  if (!f || (f['13c'] | 0) !== 1) return null;
  const causes = [];
  const sickOrHurtElapsed = f['180'] >>> 0;
  const hungerElapsed = f['184'] >>> 0;
  const lowHp = (f['050'] | 0) <= Math.trunc((f['058'] | 0) / 10);
  if ((f['134'] | 0) === 1 && sickOrHurtElapsed >= COLLAPSE_TRIGGER_UNITS) causes.push('INJURY');
  if ((f['138'] | 0) === 1 && sickOrHurtElapsed >= COLLAPSE_TRIGGER_UNITS) causes.push('ILLNESS');
  if (hungerElapsed >= COLLAPSE_TRIGGER_UNITS) causes.push('HUNGER');
  if (lowHp) causes.push('LOW_HP');
  if (!causes.length) {
    if ((f['134'] | 0) === 1) causes.push('INJURY');
    else if ((f['138'] | 0) === 1) causes.push('ILLNESS');
    else causes.push('LOW_HP');
  }
  const cause = causes[0];
  const rescueTool = cause === 'INJURY' ? 'woundMedicine'
    : cause === 'ILLNESS' ? 'medicine'
    : cause === 'HUNGER' ? 'feed'
    : 'infirmary';
  const elapsed = f['188'] >>> 0;
  const remainingUnits = Math.max(0, COLLAPSE_LIMIT_UNITS - elapsed);
  const remainingSeconds = Number.isFinite(ageRate) && ageRate > 0 ? Math.ceil(remainingUnits / ageRate) : null;
  const paused = state === 19;
  const urgent = !paused && (remainingSeconds !== null ? remainingSeconds <= 600 : remainingUnits <= 360);
  return Object.freeze({
    cause,
    causes: Object.freeze(causes),
    rescueTool,
    remainingUnits,
    remainingSeconds,
    paused,
    urgent
  });
}

/** Map a collapse cause to a structured departure/rebirth cause code. */
export function collapseDepartureCause(profile) {
  const info = classifyCollapseState(profile);
  if (!info) return 'COLLAPSE_LOW_HP';
  return `COLLAPSE_${info.cause}`;
}

/**
 * Product rebirth wrapper around native `evaluateNativeRebirth`:
 * preserves 100% native behavior by default; when `newPlayerProtected` is true,
 * prevents permanent disappearance (`target < 0`) by converting to an egg and flagging
 * `protectedRebirth: true` so the host retains Sync Level & Stars.
 */
export function evaluateProductRebirth(profile, { force = false, newPlayerProtected = false } = {}) {
  const native = evaluateNativeRebirth(profile, force);
  if (native.target >= 0) return { ...native, protectedRebirth: false };
  if (newPlayerProtected === true) {
    const saved = evaluateNativeRebirth(profile, true);
    return { ...saved, protectedRebirth: true };
  }
  return { ...native, protectedRebirth: false };
}

/** A partner that comes back to the ranch comes back healthy: no illness, injury, hunger or collapse, HP and TP full. */
export function recoveredPartnerProfile(profile) {
  const next = structuredClone(normalizeNativeIndividualProfile(profile)), f = next.fields;
  for (const key of ['134', '138', '13c', '170', '174', '180', '184', '188']) f[key] = 0;
  f['008'] = nativeHuntSpeciesByIndex(f['000'])?.field1c ?? f['008'];
  f['050'] = f['058']; f['054'] = f['05c'];
  return normalizeNativeIndividualProfile(next);
}

export function isFinalNaturalStage(speciesIndex) {
  const generation = productGeneration(speciesIndex);
  return Number.isInteger(generation) && generation >= PRODUCT_FINAL_NATURAL_GENERATION;
}

/** Same draw as the native selector (one channel value), over the 幼年期 I pool when there is no ancestry. */
export function selectProductHatchSpecies(profile, rng, poolSlot) {
  const {fields: f} = normalizeNativeIndividualProfile(profile);
  if (f['140'] !== ABSENT) return selectNativeHatchSpecies(profile, rng, poolSlot);
  if (!validRanchActorSlot(poolSlot)) throw new TypeError('INVALID_RAISING_POOL_SLOT');
  return Math.trunc(32766 * rng.next(ranchActorChannel(0x26,poolSlot)) / 102) % PRODUCT_HATCH_POOL.count + PRODUCT_HATCH_POOL.first;
}

/** Life threshold for the actor (+0x428): 成熟期 and later never reach the end of their life. */
export function productLifeThreshold(profile, nativeThreshold) {
  return isFinalNaturalStage(normalizeNativeIndividualProfile(profile).fields['000']) ? PRODUCT_NO_LIFE_LIMIT : nativeThreshold;
}

/** Native evaluation over the product growth tables. */
// GACHA_FULL_EFFECTS_20261109: land expansion adds capacityBonusG to every rank's ranch capacity.
const bonusTables = new Map();
function growthTableWithBonus(bonus) {
  if (!Number.isSafeInteger(bonus) || bonus <= 0) return PRODUCT_GROWTH_RULES;
  if (!bonusTables.has(bonus)) bonusTables.set(bonus, Object.freeze({...PRODUCT_GROWTH_RULES,
    ranks: Object.freeze(PRODUCT_GROWTH_RULES.ranks.map(rank => Object.freeze({...rank, capacity: rank.capacity + bonus})))}));
  return bonusTables.get(bonus);
}
// ROADMAP_R2_20261118: with `syncLevel` given, a partner the native rules would evolve (code 1) waits while
// its level is under its stage's gate. The native result is thrown away whole, so nothing of the profile moves:
// in the day's check it reads as "not yet" (code 0); at the end of its life it reads as "life goes on" (code 2)
// and is asked again an hour later, so waiting for a level never costs the partner its life. Every other native
// result -- no route, a full cage, a licence too low, a rebirth -- passes through untouched. Without
// `syncLevel` (the tutorial, the friends playtest) the gate is off.
function targetFitsRanch(table, rank, roster, currentSpecies, targetSpecies) {
  const rankRow = table.ranks[Math.max(0, Math.min(table.ranks.length - 1, rank | 0))];
  const targetRow = table.species[targetSpecies];
  if (!rankRow || !targetRow) return false;
  if (productGeneration(targetSpecies) > rankRow.generation) return false;
  if (!Array.isArray(roster) || !roster.length) return true;
  const currentRow = table.species[currentSpecies];
  const currentG = currentRow?.capacity ?? 0;
  const totalG = roster.reduce((sum, idx) => sum + (table.species[idx]?.capacity ?? 0), 0);
  return totalG - currentG + targetRow.capacity <= rankRow.capacity;
}

export function evaluateProductEvolution(profile, {capacityBonusG = 0, syncLevel = null, openEvolution = null, safeLifetimeWait = false, ...context}, rng) {
  const table = growthTableWithBonus(capacityBonusG);
  const result = evaluateNativeEvolution(profile, {...context, table}, rng);
  const waiting = normalizeNativeIndividualProfile(profile);
  const currentSpecies = waiting.fields['000'];
  const currentGen = productGeneration(currentSpecies);
  const lifetime = context.lifetime === true;
  const openEnabled = openEvolution?.enabled === true && Number.isInteger(currentGen) && currentGen >= 1 && currentGen < PRODUCT_FINAL_NATURAL_GENERATION;
  const rankRow = table.ranks[Math.max(0, Math.min(table.ranks.length - 1, (context.rank ?? 0) | 0))];
  const rankBlocked = Boolean(rankRow && Number.isInteger(currentGen) && currentGen >= 1 && currentGen < PRODUCT_FINAL_NATURAL_GENERATION && rankRow.generation <= currentGen);

  // Open Blind-Box Evolution v1 (2026-11-21): if the partner reached its natural age window
  // (lifetime) without matching a narrow native corridor, open evolution still grants a
  // 3-axis blind-box evolution (subject to syncLevel, rank and ranch capacity).
  let effectiveResult = result;
  let openPick = null;
  if (openEnabled && (result.code === 1 || (lifetime && (result.code === 0 || result.code === 2) && !result.capacityBlocked))) {
    const registered = typeof openEvolution.registeredSpecies === 'function'
      ? openEvolution.registeredSpecies()
      : openEvolution.registeredSpecies ?? [];
    const candidate = selectOpenEvolutionTarget(waiting, {
      registeredSpecies: registered,
      nativeTarget: result.code === 1 ? result.target : null,
      rng
    });
    if (candidate && targetFitsRanch(table, context.rank ?? 0, context.roster, currentSpecies, candidate.target)) {
      openPick = candidate;
      const rules = PRODUCT_GROWTH_RULES.rules[currentSpecies - 8] ?? [];
      const nativeMatchIndex = result.code === 1 && rules[result.actor?.['1f4']]?.target === candidate.target
        ? result.actor['1f4']
        : rules.findIndex((rule) => rule?.target === candidate.target);
      effectiveResult = {
        ...result,
        code: 1,
        target: candidate.target,
        actor: { ...(result.actor ?? {}), '1f4': nativeMatchIndex >= 0 ? nativeMatchIndex : -1 },
        openEvolution: candidate
      };
    } else if (result.code === 1 && candidate) {
      // If the blind-box target exceeds current capacity/rank, keep the native target safely.
      effectiveResult = result;
    }
  }

  // Batch 1 (2026-12-27): on the live realtime ranch (`safeLifetimeWait`), reaching natural
  // lifetime while blocked by ranch G capacity or tamer rank waits for the player instead of
  // deleting a healthy partner. Mirrors the existing `levelBlocked` extension behavior.
  if (safeLifetimeWait && lifetime && effectiveResult.code !== 1 && effectiveResult.code !== 2 && (effectiveResult.capacityBlocked || rankBlocked)) {
    return {
      profile: waiting,
      code: 2,
      target: null,
      capacityBlocked: Boolean(effectiveResult.capacityBlocked),
      capacityStep: effectiveResult.capacityStep ?? 0,
      rankBlocked,
      actor: {
        ...effectiveResult.actor,
        '1e8': 0, '1f0': 0, '1f4': 0,
        '428': (waiting.fields['18c'] + EVOLUTION_LEVEL_RECHECK_MINUTES) >>> 0
      }
    };
  }

  if (syncLevel === null || effectiveResult.code !== 1) return rankBlocked ? { ...effectiveResult, rankBlocked } : effectiveResult;
  const short = evolutionLevelShort(currentGen, syncLevel);
  if (!short) return effectiveResult;
  return {profile: waiting, code: lifetime ? 2 : 0, target: null, levelBlocked: short,
    actor: {...effectiveResult.actor, '1e8': 0, '1f0': 0, '1f4': 0,
      '428': lifetime ? (waiting.fields['18c'] + EVOLUTION_LEVEL_RECHECK_MINUTES) >>> 0 : context.lifeThreshold ?? effectiveResult.actor['428']}};
}

/**
 * The player's own rebirth of a 成熟期 partner: the native rebirth record (cycle +1, egg target) with force,
 * so the native evolution presentation carries it back to an egg.
 */
export function productRebirth(profile) {
  const p = normalizeNativeIndividualProfile(profile);
  if (!isFinalNaturalStage(p.fields['000'])) return {ok: false, reason: 'NOT_FINAL_STAGE'};
  const result = evaluateNativeRebirth(p, true);
  return {ok: true, profile: result.profile, target: result.target};
}
