import { normalizeWornTitle, heldTitles, bossTierHoldings } from "../contracts/tamerTitles.js";
import { normalizeFriendsPlaytestState } from './friendsPlaytestPolicy.js';
import { normalizeOnlineBindReward } from './onlineBindRewardPolicy.js';
import { normalizePartnerTendencies } from '../contracts/productPartnerTendency.js';
import {requiresProductSaveVersion} from '../contracts/productSpeciesData.js';
// Championship Modern -- standalone player save envelope.
//
// This is the standalone Championship 2026 save envelope. It has one storage
// key, its own schema, and its own validation.
//
// The Raising Home slice is stored as the canonical string produced by
// serializeRaisingHomeSaveR2(), so that the existing R2 persistence contract
// -- byte budget, schema version, payload digest -- keeps validating it on the
// way back in. This envelope adds standalone identity around that, nothing more.

import { BITS_WALLET_CAP, SHOP_RECORD_COUNT } from "../shop/shopCatalog.js";
import { normalizeHuntToolTiers, normalizeRopeWear } from "../shop/huntToolTiers.js";
import { createBattleEconomyState, normalizeBattleEconomyState } from "../battle/battleEconomyTransaction.js";
import { createRaisingInstanceIdentityState, normalizeRaisingInstanceIdentityState } from "../raising/raisingInstanceIdentity.js";
import { normalizeGameplayRngState } from "../battle/battleRngChannel.js";
import { normalizeNativeHuntPersistentSave } from "../hunt/capture/nativeHuntPersistentState.js";
import { assertRaisingNativeProfiles, normalizeNativeIndividualProfile } from "../raising/nativeIndividualProfile.js";
import { normalizeRegisteredSpecies, retainOwnedBookSpecies } from "../database/nativeBookRegistration.js";
import { normalizeNativeRaisingHome } from "../raising/nativeRaisingHomeState.js";
import { composeProductRanchGround } from '../raising/nativeRaisingRanchRing.js';
import { normalizeNativeTitleProgress } from "../battle/nativeTitleProgression.js";
import { normalizeNativeChampionshipRun } from "../battle/nativeChampionshipRounds.js";
import { normalizeFreeBattleMenu } from "../battle/nativeFreeBattle.js";
import { normalizeNativeRaisingMessages } from "../raising/nativeRaisingMessages.js";
import { normalizeNativeOpening } from './nativeOpeningState.js';
import { normalizeCyberGacha } from '../gacha/cyberGacha.js';
import { founderFreeClaimed } from '../gacha/diamondRewards.js';
import { royalCopiesByDefinition } from '../gacha/ranchAutomation.js';
import { migrateRoyalCagePlacements } from '../cage/royalCageMigration.js';
import { normalizeBurstEvolution } from '../contracts/productBurstEvolution.js';
import { normalizeSyncLevels } from '../contracts/productSyncLevel.js';
import { normalizeTamerTalents } from '../contracts/productTamerTalents.js';
import { normalizeTamerSupplies } from '../contracts/productSupplements.js';
import {normalizeWaveRun} from '../contracts/productWaveRun.js';
import {normalizeWorldSurvival} from '../contracts/productWorldSurvival.js';
import {normalizeArenaRecord,normalizeEvolutionPins} from '../contracts/productArenaRecord.js';
import {normalizeFirstSteps} from '../contracts/productFirstSteps.js';
import { normalizeJourney } from '../contracts/productJourney.js';
import { RANCH_DECKS_LAYOUT, normalizeRanchExpansion } from "../cage/ranchExpansion.js";

import { getCageDefinitionByModuleId, getGachaCageDefinitionByEdition } from "../cage/productCageCatalog.js";
import { PRODUCT_RANCH_GRID, PRODUCT_RANCH_LAYOUTS, LEGACY_PRODUCT_RANCH_GRID, normalizeProductRanchAccess, migrateProductRanch, validateProductRanch } from '../cage/productRanchGrid.js';

export const CHAMPIONSHIP_MODERN_SAVE_KEY = "championshipModernSave:v1";
export const CHAMPIONSHIP_MODERN_SAVE_SCHEMA_VERSION = 5;
export const CHAMPIONSHIP_MODERN_SAVE_KIND = "CHAMPIONSHIP_MODERN_STANDALONE_SAVE";

// A player save is small. The forensic catalog tree is ~35MB; a single promoted
// family is far past this. The ceiling is a blunt instrument on purpose: it
// fails long before anything catalog-shaped could be committed.
export const CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES = 64 * 1024;
export const CHAMPIONSHIP_MODERN_SAVE_MAX_DEPTH = 12;

// Deny-by-default. An unknown top-level key is refused rather than carried:
// silently passing unknown keys through is how a catalog ends up in a save.
const ALLOWED_TOP_LEVEL_KEYS_V1 = Object.freeze([
  "schemaVersion", "saveKind", "sessionId", "creature",
  // `raisingHome` is the frozen R2 slice; `raising` is the production slice
  // (cage assignment and product-authored interaction flags). They are kept
  // apart on purpose: R2 is research history, `raising` is product gameplay.
  "raisingHome", "raising", "shop", "cageEdit", "progression", "flags", "updatedAt"
]);
const ALLOWED_TOP_LEVEL_KEYS_V2 = Object.freeze([...ALLOWED_TOP_LEVEL_KEYS_V1, "battleEconomy"]);
const ALLOWED_TOP_LEVEL_KEYS_V3 = Object.freeze([...ALLOWED_TOP_LEVEL_KEYS_V2, "instanceIdentity"]);
const ALLOWED_TOP_LEVEL_KEYS_V4 = Object.freeze([...ALLOWED_TOP_LEVEL_KEYS_V3, "gameplayRng"]);
const ALLOWED_TOP_LEVEL_KEYS = Object.freeze([...ALLOWED_TOP_LEVEL_KEYS_V4, "huntHistory"]);

const ALLOWED_CREATURE_KEYS = Object.freeze(["creatureId", "speciesId", "displayName", "nativeProfile"]);
const ALLOWED_PROGRESSION_KEYS = Object.freeze(["interactionCount", "revision", "tamerRank", "battleBadges", "wornTitle", "wornFrame", "registeredSpecies", "nativeTitles", "nativeMessages", "nativeOpening", "championshipRun", "freeBattleMenu", "battleTactics", "trainingTendencies", "cyberGacha", "burstEvolution", "syncLevels", "journey", "tamerTalents", "tamerSupplies", "waveRun", "worldSurvival", "firstSteps", "arenaRecord", "evolutionPins"]);
// toolTiers / ropeWear: hunt tool families (HUNT_TOOL_TIERS_20261103); a save without them is migrated by the shop.
const ALLOWED_SHOP_KEYS = Object.freeze(["bits", "visibility", "quantities", "cageOwned", "cageQuantities", "toolTiers", "ropeWear"]);
// `expansion` exists only beside layoutVersion NATIVE_DECKS_V1 (2026-10-05):
// the ranch expansion prototype versions its own slice, so a save that never
// takes the grant keeps exactly its old shape and schemaVersion stays 5.
const ALLOWED_CAGE_EDIT_KEYS = Object.freeze(["placements", "layoutVersion", "expansion", "gridAccess", "nextInstanceSequence"]);
// rotation is accepted only as legacy input and removed by the normalizer.
const ALLOWED_CAGE_PLACEMENT_KEYS = Object.freeze(["moduleId", "slotIndex", "instanceId", "rotation"]);

// Every one of these names identifies forensic/evidence data, catalog structure,
// binary provenance, or promotion bookkeeping. None of them has any business in
// a player save: the save references product content by stable ID only.
const FORENSIC_MARKER_KEYS = Object.freeze([
  // catalog artifact + record structure
  "catalogKind", "records", "recordCount", "recordStrideBytes",
  "expectedForensicRecordCount", "recordsDigestSha256", "generatorVersion",
  // evidence claims
  "evidenceClaims", "claims", "claimCount", "claimTopic", "requiredTrace",
  // the six taxonomy dimensions
  "sourceAuthority", "evidenceLevel", "evidenceBasis", "traceState",
  "executionScope", "originalParityClaim",
  // source provenance + legacy dialects
  "provenance", "sourceFile", "sourceRow", "sourcePack", "evidenceDialect",
  "legacyEvidenceStatus", "evidenceFromColumn", "legacyToken",
  // binary metadata
  "romOffset", "binaryOffset", "strideBytes", "overlayId",
  // promotion bookkeeping
  "promotionId", "promotedBy", "artifactDigest", "stagingSha256", "ownerGate"
]);

const FORENSIC_MARKER_SET = new Set(FORENSIC_MARKER_KEYS);


/**
 * Each partner's battle plan (作戰方針), keyed by instance id. The team-setup
 * menu stores the chosen row: 0 スペシャルアタック, 1 ノーマルアタック (the
 * team-init default, never stored), 2 サポート (ROM trace 2026-10-28,
 * docs/reports/battle-tactics-policy-trace-2026-10-28). Anything else is
 * dropped, so an unreadable entry falls back to the default.
 */
export const BATTLE_TACTIC_DEFAULT = 1;
export function normalizeBattleTactics(value) {
  const out = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [id, tactic] of Object.entries(value)) {
    // BATTLE_PERSONALITY_20261201: an explicit 1 is kept as well (it now differs from "no plan": the personality).
    if (/^[\w:.-]{1,80}$/.test(id) && (tactic === 0 || tactic === 1 || tactic === 2)) out[id] = tactic;
  }
  return out;
}

/**
 * The save's own fixed id (Owner 2026-11-08). Made once per new game, or written
 * once into an older save the first time it is opened, then carried unchanged by
 * every write. It lives in `flags`, where an older build drops an unknown entry
 * instead of refusing the save. The first-bind gift ledger keys on its hash: the
 * session id it used before is the same constant for every save.
 */
const SAVE_ID_PATTERN = /^sv1-[0-9a-f]{32}$/;
export function createChampionshipSaveId({ crypto = globalThis.crypto } = {}) {
  if (typeof crypto?.getRandomValues !== "function") throw saveError("SAVE_ID_RANDOM_UNAVAILABLE");
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return "sv1-" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
export function normalizeChampionshipSaveId(value) {
  if (typeof value !== "string" || !SAVE_ID_PATTERN.test(value)) throw saveError("INVALID_SAVE_ID");
  return value;
}

export function saveError(message) {
  const error = new Error(message);
  error.name = "ChampionshipModernSaveError";
  return error;
}

/**
 * Refuse anything forensic-shaped, at any depth, before it can be committed.
 *
 * This is a machine guard, not a convention: the promoted 1,720 records and
 * 34,492 evidence claims are a different authority from Championship Modern
 * product data, and they must never round-trip through a player save.
 */
export function assertNoForensicPayload(value, path = "save", depth = 0) {
  if (depth > CHAMPIONSHIP_MODERN_SAVE_MAX_DEPTH) {
    throw saveError(`SAVE_TOO_DEEP: ${path}`);
  }
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoForensicPayload(entry, `${path}[${index}]`, depth + 1));
    return value;
  }
  for (const key of Object.keys(value)) {
    if (FORENSIC_MARKER_SET.has(key)) {
      throw saveError(`FORENSIC_CATALOG_IN_PLAYER_SAVE: ${path}.${key}`);
    }
    assertNoForensicPayload(value[key], `${path}.${key}`, depth + 1);
  }
  return value;
}

function assertAllowedKeys(object, allowed, label) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) throw saveError(`UNEXPECTED_SAVE_KEY: ${label}.${key}`);
  }
}

/**
 * Shop is the durable economy slice: Bits, visibility, quantities, cages.
 * Hunt expedition state still must not appear here.
 */
export function normalizeShopSlice(shop) {
  if (shop == null) return null;
  if (typeof shop !== "object" || Array.isArray(shop)) throw saveError("INVALID_SHOP_SLICE");
  assertAllowedKeys(shop, ALLOWED_SHOP_KEYS, "shop");
  if (!Number.isSafeInteger(shop.bits) || shop.bits < 0 || shop.bits > BITS_WALLET_CAP) {
    throw saveError("INVALID_SHOP_BITS");
  }
  if (!Array.isArray(shop.visibility) || shop.visibility.length !== SHOP_RECORD_COUNT) {
    throw saveError("INVALID_SHOP_VISIBILITY");
  }
  if (!Array.isArray(shop.quantities) || shop.quantities.length !== SHOP_RECORD_COUNT) {
    throw saveError("INVALID_SHOP_QUANTITIES");
  }
  for (let index = 0; index < SHOP_RECORD_COUNT; index += 1) {
    const visibility = shop.visibility[index];
    const quantity = shop.quantities[index];
    if (!Number.isSafeInteger(visibility) || visibility < 0 || visibility > 2) {
      throw saveError("INVALID_SHOP_VISIBILITY");
    }
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      throw saveError("INVALID_SHOP_QUANTITIES");
    }
  }
  if (!Array.isArray(shop.cageOwned)) throw saveError("INVALID_SHOP_CAGE_OWNED");
  const cageOwned = [];
  for (const recordIndex of shop.cageOwned) {
    if (!Number.isSafeInteger(recordIndex) || recordIndex < 0 || recordIndex >= SHOP_RECORD_COUNT) {
      throw saveError("INVALID_SHOP_CAGE_OWNED");
    }
    cageOwned.push(recordIndex);
  }
  let cageQuantities;
  if(shop.cageQuantities!==undefined){
    if(!shop.cageQuantities||typeof shop.cageQuantities!=='object'||Array.isArray(shop.cageQuantities))throw saveError('INVALID_CAGE_STOCK');
    cageQuantities={};
    for(const [key,value]of Object.entries(shop.cageQuantities)){
      const index=Number(key);
      if(!/^(0|[1-9][0-9]*)$/.test(key)||!cageOwned.includes(index)||!Number.isSafeInteger(value)||value<1||value>100)throw saveError('INVALID_CAGE_STOCK');
      cageQuantities[index]=value;
    }
    if(cageOwned.some(index=>cageQuantities[index]===undefined))throw saveError('INVALID_CAGE_STOCK');
  }
  if (shop.ropeWear !== undefined && shop.toolTiers === undefined) throw saveError("INVALID_ROPE_WEAR");
  return {
    ...(cageQuantities?{cageQuantities}:{}),
    ...(shop.toolTiers !== undefined ? { toolTiers: normalizeHuntToolTiers(shop.toolTiers, saveError) } : {}),
    ...(shop.ropeWear !== undefined ? { ropeWear: normalizeRopeWear(shop.ropeWear, saveError) } : {}),
    bits: shop.bits,
    visibility: [...shop.visibility],
    quantities: [...shop.quantities],
    cageOwned
  };
}

function normalizeCageEditSlice(cageEdit) {
  if (cageEdit == null) return null;
  if (typeof cageEdit !== "object" || Array.isArray(cageEdit)) throw saveError("INVALID_CAGE_EDIT_SLICE");
  assertAllowedKeys(cageEdit, ALLOWED_CAGE_EDIT_KEYS, "cageEdit");
  if (!Array.isArray(cageEdit.placements)) throw saveError("INVALID_CAGE_EDIT_PLACEMENTS");
  const placements = [];
  for (const entry of cageEdit.placements) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw saveError("INVALID_CAGE_EDIT_PLACEMENT");
    assertAllowedKeys(entry, ALLOWED_CAGE_PLACEMENT_KEYS, "cageEdit.placement");
    assertStableId(entry.moduleId, "cageEdit.placement.moduleId");
    if (!Number.isSafeInteger(entry.slotIndex) || entry.slotIndex < 0) {
      throw saveError("INVALID_CAGE_EDIT_SLOT");
    }
    if(entry.instanceId!==undefined)assertStableId(entry.instanceId,"cageEdit.placement.instanceId");
    if(entry.rotation!==undefined&&(!Number.isInteger(entry.rotation)||entry.rotation<0||entry.rotation>5
      ||!PRODUCT_RANCH_LAYOUTS.includes(cageEdit.layoutVersion)||cageEdit.layoutVersion===PRODUCT_RANCH_GRID))throw saveError('INVALID_CAGE_ROTATION');
    placements.push({ moduleId: entry.moduleId, slotIndex: entry.slotIndex, ...(entry.instanceId?{instanceId:entry.instanceId}:{}),
      ...(entry.rotation?{rotation:entry.rotation}:{}) });
  }
  if (cageEdit.layoutVersion !== undefined && cageEdit.layoutVersion !== 'NATIVE_ANCHORS_V1' && cageEdit.layoutVersion !== RANCH_DECKS_LAYOUT && !PRODUCT_RANCH_LAYOUTS.includes(cageEdit.layoutVersion)) {
    throw saveError('INVALID_RANCH_LAYOUT_VERSION');
  }
  if (PRODUCT_RANCH_LAYOUTS.includes(cageEdit.layoutVersion)) {
    if(cageEdit.layoutVersion!==LEGACY_PRODUCT_RANCH_GRID && placements.some(p=>!p.instanceId))throw saveError("CAGE_INSTANCE_ID_REQUIRED");
    if(cageEdit.layoutVersion===LEGACY_PRODUCT_RANCH_GRID && placements.some(p=>p.slotIndex>=50||p.instanceId!==undefined))throw saveError("INVALID_LEGACY_PRODUCT_RANCH");
    if(cageEdit.nextInstanceSequence!==undefined&&(!Number.isSafeInteger(cageEdit.nextInstanceSequence)||cageEdit.nextInstanceSequence<1))throw saveError("INVALID_CAGE_INSTANCE_SEQUENCE");
    if (cageEdit.expansion !== undefined) throw saveError('INVALID_PRODUCT_RANCH');
    const gridAccess = normalizeProductRanchAccess(cageEdit.gridAccess);
    // Hex cage world (2026-10-26): a 10×10 save is laid into the world once,
    // keeping every instance id and footprint; cage-local resident positions
    // need no change.
    let world;
    try {
      world = migrateProductRanch({ layoutVersion:cageEdit.layoutVersion, gridAccess, placements,
        ...(cageEdit.nextInstanceSequence!==undefined?{nextInstanceSequence:cageEdit.nextInstanceSequence}:{}) }, 20);
    } catch { throw saveError('INVALID_PRODUCT_RANCH'); }
    if (!validateProductRanch(world.placements)) throw saveError('INVALID_PRODUCT_RANCH');
    return { layoutVersion:PRODUCT_RANCH_GRID, gridAccess:world.gridAccess, placements:world.placements,
      ...(cageEdit.nextInstanceSequence!==undefined||world.nextInstanceSequence!==1?{nextInstanceSequence:world.nextInstanceSequence}:{}) };
  }
  if (cageEdit.gridAccess !== undefined) throw saveError('INVALID_PRODUCT_RANCH_ACCESS');
  let expansion = null;
  if (cageEdit.layoutVersion === RANCH_DECKS_LAYOUT) {
    try { expansion = normalizeRanchExpansion(cageEdit.expansion); } catch { throw saveError('INVALID_RANCH_EXPANSION'); }
    if (!expansion) throw saveError('INVALID_RANCH_EXPANSION');
  } else if (cageEdit.expansion !== undefined) {
    throw saveError('INVALID_RANCH_EXPANSION');
  }
  return { ...(cageEdit.layoutVersion ? { layoutVersion: cageEdit.layoutVersion } : {}), ...(expansion ? { expansion } : {}), placements };
}

function normalizeBattleEconomySlice(battleEconomy) {
  const normalized = normalizeBattleEconomyState(battleEconomy);
  // No battle runtime snapshot or original mid-match resume contract exists.
  // Preserve manual save timing; refuse an unfinished attempt instead of losing
  // its fee, inventing a refund, or restoring a fabricated result.
  if (normalized.active !== null) throw saveError("SAVE_WHILE_BATTLE_ACTIVE");
  return normalized;
}

function restoreFixedRanchContents(save, previousLayout) {
  const rotated = new Map(previousLayout?.placements?.filter(p => p.rotation).map(p => [p.instanceId, p]) ?? []);
  const home = save.raising?.nativeHome;
  if (!rotated.size || !home) return;
  const layout = save.cageEdit;
  const ground = composeProductRanchGround({...layout, landCapacity:100});
  const destination = id => ground.placement(id) ?? ground.placement(35);
  const profiles = [save.creature, ...(save.raising.collection ?? [])];
  for (const [id, owner] of Object.entries(home.cageAssignments ?? {})) {
    if (!rotated.has(owner)) continue;
    const target = destination(owner);
    home.cageAssignments[id] = target.instanceId;
    for (const profile of profiles.filter(p => (p.creatureId ?? p.instanceId) === id && p.nativeProfile)) {
      // Existing actor hydration chooses an open native spawn for zero local XY.
      profile.nativeProfile = normalizeNativeIndividualProfile({...profile.nativeProfile,
        fields:{...profile.nativeProfile.fields, '014':target.definitionIndex, '1c0':0, '1c4':0}}, profile.speciesId);
    }
  }
  for (const item of [...(home.foods ?? []), ...(home.waste ?? [])]) {
    if (!rotated.has(item.cageInstanceId)) continue;
    const target = destination(item.cageInstanceId), origin = ground.origin(target.instanceId);
    const desired = [origin[0]+item.localPositionQ12[0]/4096, origin[1]+item.localPositionQ12[1]/4096];
    let best = null;
    for (let y=0; y<ground.height; y++) for (let x=0; x<ground.width; x++) {
      if (ground.readTerrain(x,y)===1 || ground.readClearance(x,y)<2 || ground.cageAt(x*8,y*8)?.ownerIndex!==target.ownerIndex) continue;
      const point=[x*8+4,y*8+4], distance=(point[0]-desired[0])**2+(point[1]-desired[1])**2;
      if (!best || distance<best.distance) best={point,distance};
    }
    if (!best) throw saveError('RANCH_MIGRATION_NO_SAFE_GROUND');
    item.cageInstanceId=target.instanceId; item.cageDefinitionIndex=target.definitionIndex;
    item.localPositionQ12=[Math.round((best.point[0]-origin[0])*4096),Math.round((best.point[1]-origin[1])*4096),0];
  }
}

/** Residents of a royal cage moved onto its own map spawn afresh in it; food and droppings
 * keep their instance and move to the nearest safe ground of the new map. */
function rehomeRoyalCageContents(save, moved) {
  const home = save.raising?.nativeHome;
  if (!home) return;
  const ids = new Set(moved.map((entry) => entry.instanceId));
  const ground = composeProductRanchGround({...save.cageEdit, landCapacity:100});
  const profiles = [save.creature, ...(save.raising.collection ?? [])];
  for (const [id, owner] of Object.entries(home.cageAssignments ?? {})) {
    if (!ids.has(owner)) continue;
    for (const profile of profiles.filter(p => (p.creatureId ?? p.instanceId) === id && p.nativeProfile)) {
      profile.nativeProfile = normalizeNativeIndividualProfile({...profile.nativeProfile,
        fields:{...profile.nativeProfile.fields, '1c0':0, '1c4':0}}, profile.speciesId);
    }
  }
  for (const item of [...(home.foods ?? []), ...(home.waste ?? [])]) {
    if (!ids.has(item.cageInstanceId)) continue;
    const target = ground.placement(item.cageInstanceId), origin = ground.origin(item.cageInstanceId);
    const desired = [origin[0]+item.localPositionQ12[0]/4096, origin[1]+item.localPositionQ12[1]/4096];
    let best = null;
    for (let y=0; y<ground.height; y++) for (let x=0; x<ground.width; x++) {
      if (ground.readTerrain(x,y)===1 || ground.readClearance(x,y)<2 || ground.cageAt(x*8,y*8)?.ownerIndex!==target.ownerIndex) continue;
      const point=[x*8+4,y*8+4], distance=(point[0]-desired[0])**2+(point[1]-desired[1])**2;
      if (!best || distance<best.distance) best={point,distance};
    }
    if (!best) throw saveError('RANCH_MIGRATION_NO_SAFE_GROUND');
    item.localPositionQ12=[Math.round((best.point[0]-origin[0])*4096),Math.round((best.point[1]-origin[1])*4096),0];
  }
}

function assertStableId(value, label) {
  if (typeof value !== "string" || !/^[a-z0-9:_-]{3,96}$/i.test(value)) {
    throw saveError(`INVALID_STABLE_ID: ${label}`);
  }
  return value;
}

/** Structural copy. Refuses functions, symbols and class instances outright: a
 *  player save is plain data, and anything else is a bug or an attack. */
function clonePlain(value, path = "save.raising", depth = 0) {
  if (depth > CHAMPIONSHIP_MODERN_SAVE_MAX_DEPTH) throw saveError(`SAVE_TOO_DEEP: ${path}`);
  if (value === null) return null;
  const type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") return value;
  if (Array.isArray(value)) return value.map((entry, i) => clonePlain(entry, `${path}[${i}]`, depth + 1));
  if (type === "object") {
    const out = {};
    for (const key of Object.keys(value)) out[key] = clonePlain(value[key], `${path}.${key}`, depth + 1);
    return out;
  }
  throw saveError(`UNSUPPORTED_SAVE_VALUE: ${path}`);
}

function byteLength(text) {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Build a standalone save envelope.
 *
 * `raisingHomeSerialized` is the canonical string from serializeRaisingHomeSaveR2().
 * It is parsed and scanned here as well as validated on the way back in: a string
 * is opaque to a key scan, so a forensic payload smuggled inside one would sail
 * past the guard if the guard only looked at the envelope.
 */
export function createChampionshipModernSave({
  sessionId,
  creature,
  raisingHomeSerialized,
  raising = null,
  shop = null,
  cageEdit = null,
  battleEconomy = createBattleEconomyState(),
  instanceIdentity,
  gameplayRng = null,
  huntHistory = null,
  progression = {},
  flags = {},
  updatedAt = new Date().toISOString()
} = {}) {
  assertStableId(sessionId, "sessionId");
  if (!creature || typeof creature !== "object") throw saveError("MISSING_CREATURE");
  assertAllowedKeys(creature, ALLOWED_CREATURE_KEYS, "creature");
  assertStableId(creature.creatureId, "creature.creatureId");
  assertStableId(creature.speciesId, "creature.speciesId");
  if (typeof creature.displayName !== "string" || creature.displayName.length === 0 || creature.displayName.length > 64) {
    throw saveError("INVALID_CREATURE_DISPLAY_NAME");
  }
  if (typeof raisingHomeSerialized !== "string" || raisingHomeSerialized.length === 0) {
    throw saveError("MISSING_RAISING_HOME_SLICE");
  }

  assertAllowedKeys(progression, ALLOWED_PROGRESSION_KEYS, "progression");
  const wornTitle = typeof progression.wornTitle === "string" ? normalizeWornTitle(progression.wornTitle) : null;
  const battleBadges = Object.hasOwn(progression, "battleBadges") ? progression.battleBadges : [];
  if (!Array.isArray(battleBadges) || battleBadges.length > 62 || new Set(battleBadges).size !== battleBadges.length
    || [...battleBadges].some(n=>!Number.isInteger(n) || n<0 || n>61)) throw saveError("INVALID_BATTLE_BADGES");
  assertRaisingNativeProfiles(raising);
  if(raising?.nativeHome!==undefined)normalizeNativeRaisingHome(raising.nativeHome);
  const registeredSpecies = retainOwnedBookSpecies(
    normalizeRegisteredSpecies(progression.registeredSpecies), creature, raising?.collection ?? []);

  let nested;
  try {
    nested = JSON.parse(raisingHomeSerialized);
  } catch {
    throw saveError("RAISING_HOME_SLICE_IS_NOT_JSON");
  }
  assertNoForensicPayload(nested, "save.raisingHome");
  // Only allocation history is added. Identity/species/name remain in the
  // existing starter, R2 resident and Raising collection slices.
  const identitySources = {
    creature,
    residents: nested.payload?.residents ?? [],
    collection: raising?.collection ?? [],
    assignments: raising?.assignments ?? {},
    interactions: raising?.interactions ?? {}
  };

  const save = {
    schemaVersion: CHAMPIONSHIP_MODERN_SAVE_SCHEMA_VERSION,
    saveKind: CHAMPIONSHIP_MODERN_SAVE_KIND,
    sessionId,
    creature: {
      creatureId: creature.creatureId,
      speciesId: creature.speciesId,
      displayName: creature.displayName,
      ...(Object.hasOwn(creature,"nativeProfile") ? {nativeProfile:normalizeNativeIndividualProfile(creature.nativeProfile,creature.speciesId)} : {})
    },
    raisingHome: raisingHomeSerialized,
    raising: raising === null ? null : clonePlain(raising),
    shop: normalizeShopSlice(shop),
    cageEdit: normalizeCageEditSlice(cageEdit),
    battleEconomy: normalizeBattleEconomySlice(battleEconomy),
    gameplayRng: normalizeGameplayRngState(gameplayRng),
    huntHistory: normalizeNativeHuntPersistentSave(huntHistory),
    instanceIdentity: instanceIdentity === undefined
      ? createRaisingInstanceIdentityState(identitySources)
      : normalizeRaisingInstanceIdentityState(instanceIdentity, identitySources),
    progression: {
      ...(progression.freeBattleMenu!==undefined?{freeBattleMenu:normalizeFreeBattleMenu(progression.freeBattleMenu)}:{}),
      ...(progression.battleTactics!==undefined?{battleTactics:normalizeBattleTactics(progression.battleTactics)}:{}),
      ...(progression.trainingTendencies!==undefined&&Object.keys(normalizePartnerTendencies(progression.trainingTendencies)).length?{trainingTendencies:normalizePartnerTendencies(progression.trainingTendencies)}:{}),
      // OWNER_APPROVED_ADAPTATION 2026-10-29: Cyber Gachapon tickets, chips, metals and bloodlines.
      ...(progression.cyberGacha!==undefined?{cyberGacha:normalizeCyberGacha(progression.cyberGacha)}:{}),
      // OWNER_APPROVED_ADAPTATION 2026-11-02: burst evolution unlocks per partner.
      ...(progression.burstEvolution!==undefined?{burstEvolution:normalizeBurstEvolution(progression.burstEvolution)}:{}),
      // OWNER_APPROVED_ADAPTATION 2026-11-09: Sync Level and EXP per partner, plus crystal points.
      ...(progression.syncLevels!==undefined?{syncLevels:normalizeSyncLevels(progression.syncLevels)}:{}),
      // OWNER_APPROVED_ADAPTATION 2026-11-10: Journey -- the tower's best floor and team, and the patrol pod's clock.
      ...(progression.journey!==undefined?{journey:normalizeJourney(progression.journey)}:{}),
      // TAMER_TALENTS_20261117: the tamer level and where its talent points were spent; the points themselves are worked out.
      ...(progression.tamerTalents!==undefined?{tamerTalents:normalizeTamerTalents(progression.tamerTalents)}:{}),
      // SUPPLEMENTS_20261118: the supplement bag and the ranch supplements that are running.
      ...(progression.tamerSupplies!==undefined?{tamerSupplies:normalizeTamerSupplies(progression.tamerSupplies)}:{}),
      // WAVE_RUN_20261118: a story or challenge run between waves (a finished run is never saved).
      ...(progression.waveRun!==undefined&&normalizeWaveRun(progression.waveRun)?{waveRun:normalizeWaveRun(progression.waveRun)}:{}),
      ...(progression.worldSurvival!==undefined&&normalizeWorldSurvival(progression.worldSurvival)?{worldSurvival:normalizeWorldSurvival(progression.worldSurvival)}:{}),
      // 2026-12-17: the 3v3 rank, moves and team, and each partner's evolution goal, follow the account with the save.
      ...(normalizeArenaRecord(progression.arenaRecord)?{arenaRecord:normalizeArenaRecord(progression.arenaRecord)}:{}),
      ...(normalizeEvolutionPins(progression.evolutionPins)?{evolutionPins:normalizeEvolutionPins(progression.evolutionPins)}:{}),
      // FIRST_STEPS_20261211: only a new game carries the goal line; a save without it has every goal behind it.
      ...(progression.firstSteps!==undefined&&normalizeFirstSteps(progression.firstSteps)?{firstSteps:normalizeFirstSteps(progression.firstSteps)}:{}),
      ...(progression.nativeTitles!==undefined?{nativeTitles:normalizeNativeTitleProgress(progression.nativeTitles)}:{}),
      // A tournament runs over several rounds, and a browser tab can close
      // between them, so the run is carried. Whether the original's own save
      // carries its run is not traced -- see
      // docs/research/CHAMPIONSHIP_RUN_PERSISTENCE_2026-09-11.json.
      ...(progression.championshipRun===undefined?{}
        :{championshipRun:progression.championshipRun===null?null
          :normalizeNativeChampionshipRun(progression.championshipRun)}),
      ...(progression.nativeMessages!==undefined?{nativeMessages:normalizeNativeRaisingMessages(progression.nativeMessages)}:{}),
      ...(progression.nativeOpening!==undefined?{nativeOpening:normalizeNativeOpening(progression.nativeOpening)}:{}),
      registeredSpecies: [...registeredSpecies],
      // Only wins observed by this build are carried. Legacy saves did not
      // retain this history; missing badges are not reconstructed from guesses.
      battleBadges: [...battleBadges].sort((a,b)=>a-b),
      ...(wornTitle && heldTitles({ badges: battleBadges, tiers: progression.journey?.campaign?.tiers,
        founder: founderFreeClaimed(progression.cyberGacha?.claimed) }).includes(wornTitle) ? { wornTitle } : {}),
      ...(progression.wornFrame === "PLAIN" || bossTierHoldings(progression.journey?.campaign?.tiers).frames.includes(progression.wornFrame) ? { wornFrame: progression.wornFrame } : {}),
      interactionCount: Number.isSafeInteger(progression.interactionCount) ? progression.interactionCount : 0,
      revision: Number.isSafeInteger(progression.revision) ? progression.revision : 0,
      tamerRank: Number.isSafeInteger(progression.tamerRank) && progression.tamerRank > 0
        ? Math.min(progression.tamerRank, 65535)
        : 0
    },
    // onlineBindReward (Owner 2026-10-29) appears only once the first-bind gift is paid, so other saves keep their exact shape.
    flags: { newGameCompleted: flags.newGameCompleted === true, ...(flags.friendsPlaytest != null ? {friendsPlaytest:normalizeFriendsPlaytestState(flags.friendsPlaytest)} : {}),
      ...(flags.onlineBindReward != null ? {onlineBindReward:normalizeOnlineBindReward(flags.onlineBindReward)} : {}),
      ...(flags.saveId != null ? {saveId:normalizeChampionshipSaveId(flags.saveId)} : {}) },
    updatedAt
  };

  // Owner 2026-11-03: royal cages placed as their base cage move onto their own maps.
  if(save.cageEdit?.layoutVersion===PRODUCT_RANCH_GRID&&Object.keys(save.progression.cyberGacha?.editions??{}).length){
    const migrated=migrateRoyalCagePlacements(save.cageEdit.placements,save.progression.cyberGacha.editions);
    if(migrated.moved.length){save.cageEdit={...save.cageEdit,placements:migrated.placements};rehomeRoyalCageContents(save,migrated.moved);}
  }
  if(save.cageEdit?.layoutVersion===PRODUCT_RANCH_GRID){
    const placedCounts=new Map();
    // DIAMOND_ECONOMY_20261102: a gachapon royal cage (bag or placed) is one more copy of its base cage.
    const royal=royalCopiesByDefinition(save.progression.cyberGacha);
    for(const placement of save.cageEdit.placements){
      const placed=getCageDefinitionByModuleId(placement.moduleId);
      if(placed.alwaysOwned)continue;
      // A full ranch leaves a royal cage on its base map (royalCageMigration.js): it is still one of the royal copies.
      const royalMap=getGachaCageDefinitionByEdition(save.progression.cyberGacha?.editions?.[placement.instanceId]);
      const definition=royalMap?.ruleDefinitionIndex===placed.cageDefinitionIndex?royalMap:placed;
      const count=(placedCounts.get(definition.moduleId)??0)+1;
      const stock=(save.shop?.cageQuantities?.[definition.shopRecordIndex]??(save.shop?.cageOwned.includes(definition.shopRecordIndex)?1:0))
        +(royal.get(definition.cageDefinitionIndex)??0);
      if(count>stock)throw saveError('CAGE_INSTANCE_STOCK_MISMATCH');
      placedCounts.set(definition.moduleId,count);
    }
  }
  restoreFixedRanchContents(save, cageEdit);
  if(requiresProductSaveVersion(save))save.schemaVersion=6;
  if(save.cageEdit?.layoutVersion===PRODUCT_RANCH_GRID||save.shop?.cageQuantities)save.schemaVersion=7;
  assertAllowedKeys(save, ALLOWED_TOP_LEVEL_KEYS, "save");
  if (save.battleEconomy.settledThrough > 0 && save.shop === null) throw saveError("MISSING_BATTLE_WALLET_SLICE");
  assertNoForensicPayload(save);
  return save;
}

export function serializeChampionshipModernSave(save) {
  if(save?.schemaVersion===5&&requiresProductSaveVersion(save))throw saveError('PRODUCT_SPECIES_REQUIRES_SAVE_V6');
  if((save.cageEdit?.layoutVersion===PRODUCT_RANCH_GRID||save.shop?.cageQuantities)&&save.schemaVersion!==7)throw saveError('CAGE_INSTANCES_REQUIRE_SAVE_V7');
  assertAllowedKeys(save, ALLOWED_TOP_LEVEL_KEYS, "save");
  if (![CHAMPIONSHIP_MODERN_SAVE_SCHEMA_VERSION,6,7].includes(save.schemaVersion)) throw saveError("SAVE_SCHEMA_VERSION_UNSUPPORTED");
  assertNoForensicPayload(save);
  const text = JSON.stringify(save);
  const bytes = byteLength(text);
  if (bytes > CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES) {
    throw saveError(`SAVE_EXCEEDS_BYTE_BUDGET: ${bytes} > ${CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES}`);
  }
  // Validate the complete boundary even if a caller bypassed the constructor.
  deserializeChampionshipModernSave(text);
  return text;
}

/**
 * Parse a stored save. A malformed save must fail safely -- it never throws past
 * the caller in a way that would strand the player with an unopenable game; the
 * app treats a rejected save as "no save" and offers New Game.
 */
export function deserializeChampionshipModernSave(text) {
  if (typeof text !== "string" || text.length === 0) throw saveError("EMPTY_SAVE");
  if (byteLength(text) > CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES) throw saveError("SAVE_EXCEEDS_BYTE_BUDGET");
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw saveError("SAVE_IS_NOT_JSON");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw saveError("SAVE_IS_NOT_AN_OBJECT");
  if (parsed.saveKind !== CHAMPIONSHIP_MODERN_SAVE_KIND) throw saveError("SAVE_KIND_MISMATCH");
  const isV1 = parsed.schemaVersion === 1;
  const isV2 = parsed.schemaVersion === 2;
  const isV3 = parsed.schemaVersion === 3;
  const isV4 = parsed.schemaVersion === 4;
  const missingRngHistory = isV1 || isV2 || isV3;
  const legacy = missingRngHistory || isV4;
  if (!legacy && ![CHAMPIONSHIP_MODERN_SAVE_SCHEMA_VERSION,6,7].includes(parsed.schemaVersion)) throw saveError("SAVE_SCHEMA_VERSION_UNSUPPORTED");
  assertAllowedKeys(parsed, isV1 ? ALLOWED_TOP_LEVEL_KEYS_V1 : isV2 ? ALLOWED_TOP_LEVEL_KEYS_V2 : isV3 ? ALLOWED_TOP_LEVEL_KEYS_V3 : isV4 ? ALLOWED_TOP_LEVEL_KEYS_V4 : ALLOWED_TOP_LEVEL_KEYS, "save");
  assertNoForensicPayload(parsed);
  if(parsed.schemaVersion<7&&(parsed.cageEdit?.layoutVersion===PRODUCT_RANCH_GRID||parsed.shop?.cageQuantities))throw saveError('CAGE_INSTANCES_REQUIRE_SAVE_V7');
  if(parsed.schemaVersion<6&&requiresProductSaveVersion(parsed))throw saveError('PRODUCT_SPECIES_REQUIRES_SAVE_V6');
  if (!isV1 && !Object.hasOwn(parsed, "battleEconomy")) throw saveError("MISSING_BATTLE_ECONOMY_SLICE");
  if (!isV1 && !isV2 && !Object.hasOwn(parsed, "instanceIdentity")) throw saveError("MISSING_INSTANCE_IDENTITY_SLICE");
  if (!missingRngHistory && !Object.hasOwn(parsed, "gameplayRng")) throw saveError("MISSING_GAMEPLAY_RNG_SLICE");
  if (!legacy && !Object.hasOwn(parsed, "huntHistory")) throw saveError("MISSING_HUNT_HISTORY_SLICE");

  // Rebuilt rather than returned as parsed, so a stored save cannot introduce a
  // shape the constructor would have refused.
  return createChampionshipModernSave({
    sessionId: parsed.sessionId,
    creature: parsed.creature,
    raisingHomeSerialized: parsed.raisingHome,
    raising: parsed.raising ?? null,
    shop: parsed.shop ?? null,
    cageEdit: parsed.cageEdit ?? null,
    // Explicit v1..v4 -> v5 migration at the same key. The canonical R2 string
    // and old payload digest pass through unchanged until the normal restore.
    battleEconomy: isV1 ? createBattleEconomyState() : parsed.battleEconomy,
    instanceIdentity: isV1 || isV2 ? undefined : parsed.instanceIdentity,
    gameplayRng: missingRngHistory ? null : parsed.gameplayRng,
    // Older Web saves never recorded this slice. Do not invent a blank past.
    huntHistory: legacy ? null : parsed.huntHistory,
    progression: parsed.progression ?? {},
    flags: parsed.flags ?? {},
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString()
  });
}

