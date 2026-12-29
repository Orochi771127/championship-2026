// Data Arena: Tidal Data Harbor Challenge -- the match simulation.
//
// OWNER_APPROVED_ADAPTATION 2026-10-15. An original real-time 1vE mode built
// beside, not inside, the Championship parity product: it imports no Battle,
// Raising or save module and writes nothing they read.
//
// Pure and deterministic: (seed, partner, quality, the per-step input list)
// fully determine the match. It advances only through step(input) at the
// fixed DATA_ARENA_STEP_SECONDS; it owns no clock, no ticker and no DOM.
// The presentation reads getState() (read-only by contract) and drains the
// event queue to drive camera, sound, crowd and particles.
//
// MOVE-COLLISION RULES (pinned by tests):
//  * Laser vs ORB (static data shot): the orb is erased; the beam continues.
//  * Laser vs SHARD (null data shot): the beam STOPS at the shard and grinds its
//    HP down; the shard breaks when it reaches 0. Until then it shields what
//    stands behind it.
//  * Water (mate's tide bolt or surge) vs EMBER: the ember is extinguished
//    (steam). A tide bolt is spent by the ember; a surge wave keeps going.
//  * EMBER vs ICE: an ember that lands on an ice cell shortens that ice.
//  * Solid cover stops the laser, every shot and every body.

import {
  DATA_ARENA_BEACON, DATA_ARENA_BOSS, DATA_ARENA_CROWD, DATA_ARENA_ENEMIES, DATA_ARENA_GRID_RULES, DATA_ARENA_LEVELS,
  DATA_ARENA_MAP, DATA_ARENA_MATE, DATA_ARENA_PARTNERS, DATA_ARENA_PLAYER, DATA_ARENA_PROJECTILES, DATA_ARENA_SCAN,
  DATA_ARENA_SCORE, DATA_ARENA_SPAWN, DATA_ARENA_STEP_SECONDS, DATA_ARENA_TIMELINE,
  DATA_ARENA_DUEL_MAP, DATA_ARENA_ENERGY, DATA_ARENA_KITS, DATA_ARENA_MOVES, DATA_ARENA_RIVALS, DATA_ARENA_TOURNAMENT
} from "./dataArenaConfig.js";
import { createDataArenaGrid } from "./dataArenaGrid.js";
import { createFlowField } from "./dataArenaNav.js";
import { createArenaRandom, dataArenaUpgrade, drawUpgradeOffer, upgradeValue } from "./dataArenaUpgrades.js";
import { DATA_ARENA_SURVIVAL, createSurvivalStorm, survivalCircleAt, outsideCircle, createSurvivalField, survivalRank } from "./dataArenaSurvival.js";

import { relayPartner, RELAY_ROSTER } from './dataArenaRelayRoster.js';
import { relayBattleMap, relayMapForSide } from './dataArenaRelayMaps.js';
import { DATA_ARENA_RELAY, relayBurstPerformanceSeconds, RELAY_SWAP_SECONDS, RELAY_SWITCH_SHOW, RELAY_SHOW_PACE, relayShowPace, RELAY_ACTION_PROFILES, relayTeamIds, relayMove, relayHeldBeam, relayFacing8, relayKit, relayMoveElement, equippedArenaPassiveSkillII, RELAY_KIT_SIZE, RELAY_TRIAL_KIT_SIZE } from './dataArenaRelay.js';
import { relayWindup, PB_GROUND_MOVE_IDS, pb324Move, pb324PartnerKit, PB_MOVE_TUNING, pbMovePlayOut, pbMoveScriptTail, FIRE_BREATH, PB_GRIP_COMBOS, PB_GRIP_SECONDS, streamPush } from './dataArenaPb324Catalog.js';
import { relaySpeciesKit } from './dataArenaRelayKits.js';
import { SCYTHES, SCYTHE_THROW } from './dataArenaMoveLooks.js';
import { TEAM_METER, isOwnSpecial, ownSpecialMove, withOwnSpecial } from './dataArenaSignature.js';
import { createRelayArenaEvents, RELAY_FIELD_COVER } from './dataArenaRelayArena.js';
import { bossEntry, courtRatio, bossReplayInput, createBossFight } from './dataArenaBossFight.js';
import { bossBattleMap } from './dataArenaRelayMaps.js';
import { createStageMechanic, stageMechanicArenaRules, STAGE_MECHANIC_HOLD_SECONDS } from './dataArenaStageMechanic.js';
import {
  CONTROL_MODES, normalizeControlMode, AI_DIFFICULTIES, normalizeAiDifficulty, DEFAULT_AI_SETTINGS, normalizeAiSettings, GUARD_RULES, suddenDeathMultiplier,
  threatOfShot, detectIncomingThreat, pbRankInterceptDodge, pbRankCornerWaypoint, pbRankSpacingVector,
  chooseUnifiedGoal, pickUnifiedMove, evaluateMoveMatchups, shouldUseTacticalArt, evaluateSmartSwitch, computeMoveReach
} from './dataArenaUnifiedAI.js';
import {
  statStageMultiplier, speedStageMultiplier, TACTICAL_CAPS, WEATHER_RULES, desiredWeatherForElement, weatherDamageMultiplier, weatherImmune,
  DATA_ARENA_TACTICAL_ARTS, TACTICAL_ART_IDS,
  tacticalArtById, defaultTacticalArtForElement, moveCombatTraits, speedScaledDodgeChance
} from './dataArenaTacticalArts.js';
import { normalizeMoveSystem, resolveMoveSpecV2, calibrateV2Move } from './dataArenaMoveCatalogV2.js';
import {
  normalizeCanonicalElement, AILMENT_RULES, SURFACE_KINDS, inferMoveAilment,
  inferMoveSurfacePatch, resolveSurfaceReaction,
  resolveVortexTransform, resolveWallElementReaction, buildWallShatterShards
} from './dataArenaCombos.js';
import { speciesTaxonomyForId, elementMultiplierPercent, factionResonance, TAXONOMY_RESONANCE, TAXONOMY_EFFECTIVE_PERCENT, TAXONOMY_RESISTED_PERCENT, TAXONOMY_RESISTANCE_AXES } from '../../contracts/speciesTaxonomy.js';
import { BURST_RULES, BURST_BATTLE_RULES, BLOODLINE_BURST_PERKS, burstFormsFor, burstHpRatio, burstMultiplier } from '../../contracts/productBurstEvolution.js';
import { OVER_LIMIT_RULES } from '../../contracts/productAwakeningOverdrive.js';
import { arenaStageBonus, arenaTierProfile, ARENA_RESIST_CUT } from '../../contracts/productArenaProfile.js';
import { arenaPersonality, arenaPersonalityNow, rivalPersonalityIndex } from './dataArenaPersonality.js';
import { RELAY_STAT_MEDIANS, relaySpeciesStats, relayHitRatio } from './dataArenaSpeciesStats.js';
import { RIVAL_EASE, rivalEase } from './dataArenaRivalEase.js';
import { createMoveReactions } from './dataArenaReactions.js';
import { draftRivalTeam } from './dataArenaRivalDraft.js';
import { CHAIN_RULES, chainStarterTag as starterTagOf, chainLinkTag as linkTagOf } from './dataArenaChain.js';
import { createCastLedger, ARENA_NET, NET_TIMERS, NET_VALUES, netMoveId, netNumber, readSnapshot, writeSnapshot } from './dataArenaRemote.js';
import { BRAWLER_COMBAT_RULES, brawlerAiProfile, brawlerWhiffWindow, brawlerCastWindup, brawlerProjectileSpeed, brawlerLungeSpeed, brawlerEaseOutVelocity } from './dataArenaCombatFeel.js';

const DT = DATA_ARENA_STEP_SECONDS;
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/** Ray (origin, unit dir) vs circle: entry distance along the ray, or -1. */
export function rayCircle(ox, oy, dx, dy, cx, cy, radius) {
  const fx = ox - cx, fy = oy - cy;
  const b = fx * dx + fy * dy, c = fx * fx + fy * fy - radius * radius;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0 || b > 0) return -1;
  return -b - Math.sqrt(disc);
}

/** Distance from point to segment. */
export function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, length2 = vx * vx + vy * vy;
  const t = length2 > 0 ? clamp(((px - ax) * vx + (py - ay) * vy) / length2, 0, 1) : 0;
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

const NEUTRAL_INPUT = Object.freeze({ moveX: 0, moveY: 0, aimX: null, aimY: null, fire: false, dash: false, guard: false, tactical: false, surge: false, ride: false, cast: null, ult: false, autoAim: false });
// SURVIVAL (P4 prototype, 2026-11-16): the harbor match with a closing storm and eleven rival tamers.
export const DATA_ARENA_MODES = Object.freeze(["TOURNAMENT", "HARBOR", "RELAY", "SURVIVAL"]);

/** A power move stops the whole 3v3 this long, whoever casts it: its banner first, then the wide field to plan on (Owner 2026-12-25). */
export const RELAY_POWER_HOLD_SECONDS = 2;

export function createDataArenaSimulation({ seed = 1, partnerId = DATA_ARENA_PARTNERS[0].id, quality = "high", mode = "HARBOR", moveSystem = "legacy", controlMode = "MANUAL", aiDifficulty = null, aiSettings = null, tacticalArt = null, relayLoadouts = {}, relayReserveId = null, relayThirdId = null, relayCompanionSpecies = [], relayArenaId = null, portrait = false, partnerPower = {}, relayBurstPlans = {}, relayManualBurst = false, relayFieldControls = false, relayFilms = false, relayFieldCover = RELAY_FIELD_COVER, relayPlayerSide = null, rivalBoostPercent = 0, relayRivals = null, relayBuffPicks = false, relayRules = "classic", relaySpeedScale = {}, relayProfiles = {}, relayRivalDraft = true, relayRivalStyle = null, relayRivalDraftResult = null, relayRivalRaising = null, relayRivalEase = null, relayRivalStrength = null, relayAutoDifficulty = null, relayPersonalities = {}, relayAiSkill = null, relayRivalPassiveSkillII = {}, relayMechanic = null, relayRemote = null } = {}) {
  const v2Mode = mode === "RELAY" && normalizeMoveSystem(moveSystem) === "v2";
  const pbRankAi = v2Mode || (mode === "RELAY" && aiDifficulty !== null);
  const initialAiDifficulty = normalizeAiDifficulty(aiDifficulty);
  // A sponsor contract's rift gambit (AWAKENING_OVERDRIVE_20261109): every rival has this much more HP and damage.
  const rivalBoost = 1 + (Number.isSafeInteger(rivalBoostPercent) && rivalBoostPercent > 0 && rivalBoostPercent <= 100 ? rivalBoostPercent : 0) / 100;
  if (!DATA_ARENA_MODES.includes(mode)) throw new RangeError(`DATA_ARENA_UNKNOWN_MODE:${mode}`);
  const relayMode = mode === "RELAY";
  // RELAY_3V3_PB_TRIAL_20261130 (opt-in, `?relay3v3=pb`): the 3v3 rules trial. "classic" keeps every rule as it was.
  // Trial rules: a hit gives no blanket invulnerability (each move counts its own hits, both sides alike); a caught
  // hit keeps the guard up for the rest of that attack; a claw combo closes in before it swings; true sustained beams
  // that clash; after a knock-out the player picks who comes in; raising speeds the walk only.
  const pbRules = relayMode && relayRules === "pb";
  // Held swap and burst films (Owner 2026-12-08): the public 3v3 and the Journey zones, which fight the same 3v3.
  const relayFilmsOn = relayMode && (relayFieldControls || relayFilms);
  // ONLINE_ARENA_3V3_20261217: the rivals are another player's three (dataArenaRemote.js: `relayRemote` is
  // { team: readArenaLoadout(...), host }). They make no choice here; they do what that player's device reports.
  // Each device decides what a hit did to its own fighters. Null in every other match, where nothing below changes.
  const remote = pbRules && relayRemote?.team ? { team: relayRemote.team, host: relayRemote.host === true, out: [], waiting: [], urgent: false, sinceSnapshot: 0, claimed: false, lead: 0, trip: 0, casts: createCastLedger() } : null;
  const tell = (...event) => { if (remote) remote.out.push(event); };
  const tellSoon = () => { if (remote) remote.urgent = true; };
  // Trial: four moves a fighter, as the reference's four move buttons (Owner 2026-11-30).
  const kitSize = pbRules ? RELAY_TRIAL_KIT_SIZE : RELAY_KIT_SIZE;
  // Each fighter's own numbers (trial). Two layers, both sides alike:
  //  - the species (dataArenaSpeciesStats.js, Owner 2026-11-30 "PB 每一隻的強弱都不一樣"): its own HP, attack,
  //    defence, wisdom, speed and TP read like the reference's level-50 stats, as ratios to the roster median
  //    (HP about 1.8x strongest to weakest, a hit's attack / defence held to 0.5-2x, walk and TP +-15 %);
  //  - a held partner's raising on top (CORE_LOOP_CONVERGENCE_20261130, contracts/productArenaProfile.js): how far
  //    each stat has come, up to +25 % (guard +20 %, energy +15 %, speed +8 %). The profile's stage bonus is taken out:
  //    the species layer already carries the stage, so it is not counted twice.
  // Only explicit Skill II loadouts confer passives. Species and element never assign one.
  const abilityOf = (body) => !relayMode || !body ? null : equippedArenaPassiveSkillII(body === player
    ? relayProfiles?.[partner?.powerId ?? partner?.id]?.passiveSkillII : remote ? body.raising?.passiveSkillII : relayRivalPassiveSkillII?.[body.definitionId]);
  const NO_RAISING = Object.freeze({ life: 1, melee: 1, ranged: 1, guard: 1, energy: 1, speed: 1, resist: null });
  const RESIST_AXIS_OF_ELEMENT = Object.freeze(Object.fromEntries(Object.entries(TAXONOMY_RESISTANCE_AXES).flatMap(([axis, els]) => els.map((el) => [el, axis]))));
  const profileOf = (id, speciesId = relayPartner(id)?.speciesId) => {
    if (!pbRules) return null;
    return raisingFrom(relayProfiles?.[id], speciesId);
  };
  const raisingFrom = (own, speciesId) => {
    if (!own || typeof own !== "object") return NO_RAISING;
    const gen = RELAY_ROSTER.find((p) => p.speciesId === speciesId)?.generationIndex ?? 3;
    const given = Number(own.stage), stage = Number.isFinite(given) && given > 0 ? given : arenaStageBonus(gen);
    const n = (k, lo, hi, per = 1) => { const v = Number(own[k]) / per; return Number.isFinite(v) ? clamp(v, lo, hi) : 1; };
    // PARTNER_STATS_BUDGET_20261201: the grade (up to x1.18) rides on top of the raising.
    const resist = own.resist && typeof own.resist === "object" ? Object.fromEntries(Object.keys(TAXONOMY_RESISTANCE_AXES).map((k) => [k, clamp(Number(own.resist[k]) || 0, 0, 1)])) : null;
    return { life: n("life", 1, 1.48, stage), melee: n("melee", 1, 1.48, stage), ranged: n("ranged", 1, 1.48, stage), guard: n("guard", 1, 1.42), energy: n("energy", 1, 1.36), speed: n("speed", 1, 1.36), resist };
  };
  // The species layer of one body. A burst keeps the species it burst from: the approved burst rules already add its
  // power (damage x1.4 / x1.7 by tier, HP by the form's own curve), so the form's species numbers are not stacked on.
  const statSpeciesOf = (body) => body?.statSpeciesId ?? body?.speciesId;
  const speciesOf = (body) => relaySpeciesStats(statSpeciesOf(body));
  const trialSpeciesWalk = (body) => pbRules ? speciesOf(body).spd : 1;
  const trialSpeciesTp = (body) => pbRules ? speciesOf(body).tp : 1;
  // Trial HP: one base for every species, times the species' own HP ratio. The base is set to the reference's pace:
  // a PB practice 3v3 measured 2026-11-30 lost about 2.0 HP bars a minute a side, ours 2.7 at 135 (Owner 「照pb」).
  const TRIAL_BASE_HP = 180;
  const trialHp = (speciesId) => TRIAL_BASE_HP * relaySpeciesStats(speciesId).hp * DATA_ARENA_RELAY.playerHpScale;
  const walkScaleOf = (id) => {
    if (!pbRules) return 1;
    const v = Number(relaySpeedScale?.[id]);
    return Number.isFinite(v) && v > 0 ? clamp(v, 1, 1.36) : (profileOf(id)?.speed ?? 1);
  };
  // ARENA_SPEED_RIVAL_20261201 (Owner 2026-12-01: 「速度快就可以閃招式」): the player's agility is its species walk times
  // its raised walk (trial rules only). A quicker fighter recharges its dash sooner, stays untouchable a little longer
  // and reads a near miss from further away; a slow one the other way round.
  const AGILITY_BOUNDS = Object.freeze([0.8, 1.25]);
  const PERFECT_DODGE_TP = 8;
  const playerAgility = () => pbRules && player ? clamp(trialSpeciesWalk(player) * walkScaleOf(partner.id), ...AGILITY_BOUNDS) : 1;
  const playerDashCooldown = () => dashCooldown / playerAgility();
  // ARENA_PERSONALITY_20261201 (trial rules): each fighter plays by its own personality - the player's partner by the
  // individual's word 018 (relayPersonalities, auto mode only: manual input is never touched), a rival by one rolled
  // from the match seed. Only the AI's choices change (dataArenaPersonality.js).
  const NEUTRAL_PERSONA = arenaPersonality(0);
  const personaBase = (body) => body === player ? arenaPersonality(Number(relayPersonalities?.[partner.id])) : (body?.persona ?? NEUTRAL_PERSONA);
  const personaOf = (body) => !pbRules || !body ? NEUTRAL_PERSONA
    : arenaPersonalityNow(personaBase(body), (body.maxHp ?? 0) > 0 ? body.hp / body.maxHp : 1);
  /** The kit moves this fighter is willing to use (任性: only its favourites). */
  const personaMoves = (body) => { const ids = kitMoveIds(body), n = personaOf(body).favourite; return n > 0 ? ids.slice(0, n) : ids; };
  /** canCast, plus 悠閒 keeping a share of its TP back for anything but the ultimate. */
  const personaCanCast = (body, id) => canCast(body, id) && !reactions?.wasted(body, body === player ? state.rivals[0] : player, id) && (id === body.kit?.ultimate
    || (body.energy ?? 0) - (moveFor(id)?.energy ?? 0) >= personaOf(body).tpFloor * DATA_ARENA_RELAY.tpMax);
  /** 冷靜: a foe that has just committed to a move or a dash is answered at once. */
  const foeCommitted = (foe) => Boolean(foe && (foe.cast || foe.lunge || (foe.dashTimer ?? 0) > 0));
  /**
   * A personality's own gap (熱血 close, 膽小 far) as the last word on where an AI fighter walks: too far, it closes in
   * (round a corner when it cannot see the foe); too near, it backs off, circling; in between, the plan stands. Five idle
   * seconds (trialStale) still overrule it, so two cautious fighters never stall. Returns null to keep the plan.
   */
  /** 熱血 / 大膽: still far outside its own gap, it walks in rather than attack (five idle seconds still overrule it). */
  const personaPressing = (body, d) => { const p = personaOf(body); return pbRules && p.pressFirst && p.hold && !trialStale(body) && d > p.hold + 150; };
  function personaHoldStep(body, foe, corner) {
    const hold = pbRules && foe && !trialStale(body) ? personaOf(body).hold : null;
    if (!hold) return null;
    const dx = foe.x - body.x, dy = foe.y - body.y, d = Math.hypot(dx, dy) || 1;
    const field = body === player ? player.ai?.field : body.field;
    // Every step goes through the same pathing as the plan (flow field round cover, routeAround along walls).
    const routed = (x, y) => { const around = routeAround(body, field, foe.x, foe.y, x, y); return around ?? { x, y }; };
    if (d > hold + 35) {
      if (field && !hasSight(body.x, body.y, foe.x, foe.y)) {
        field.update(foe.x, foe.y, DT, 0.5);
        const dir = field.direction(body.x, body.y);
        if (dir) return dir;
      }
      return routed(dx / d, dy / d);
    }
    if (d < hold - 35) {
      const side = (body === player ? player.ai?.strafe : body.strafe) ?? 1;
      const bx = -dx / d * 0.8 - dy / d * side * 0.55, by = -dy / d * 0.8 + dx / d * side * 0.55, bl = Math.hypot(bx, by) || 1;
      return routed(bx / bl, by / bl);
    }
    return null;
  }
  // Melee blows use the melee factor; shots, beams, areas and everything else the ranged one.
  const MELEE_CAUSES = new Set(["LUNGE", "FLURRY", "BACKSTAB", "GRAB_SLAM", "LEAP_SLAM", "BURROW", "COMBO"]);
  // After a knock-out the player has this long to pick who comes in; then the best matchup is sent (trial).
  const KO_CHOOSE_SECONDS = 3;
  const SWAP_PRESS_SECONDS = 0.8; // how long a press of the swap key waits for the running blow to end
  // Pace (trial), measured on a PB Ranked practice match 2026-11-30 (Normal, 6 fighters, 154 s): fighters walk 0.7-1.6
  // body widths a second (median 1.2) and are walking only 3-37 % of the time; they close to about two body widths and
  // strike. Ours walked about 3.3 drawn widths a second (75 px bodies) for 80 % of the fight. The walk is scaled to the
  // reference pace; each species keeps its own speed relative to the others. Dashes, lunges and shots are unchanged.
  // Owner 2026-12-08 (「走路的速度可不可以再快一點」): 0.36 -> 0.5, about 1.7 body widths a second for a median fighter;
  // the walk cadence follows ground speed (dataArenaReviewedMotion.js), so feet do not skate.
  const TRIAL_WALK_SCALE = 0.5;
  const bossSpec = relayMode && !remote && relayMechanic?.kind === 'BOSS' ? relayMechanic : null;
  const relayDashes = !relayMode ? 0 : bossSpec ? BRAWLER_COMBAT_RULES.dash.gatekeeperCharges : BRAWLER_COMBAT_RULES.dash.relayCharges;
  const trialWalk = bossSpec ? 1.1 : pbRules ? TRIAL_WALK_SCALE : 1;
  const survivalMode = mode === "SURVIVAL";
  const tournamentMode = mode === "TOURNAMENT" || relayMode;
  const trialWindupCache = new Map();
  const baseMoveFor = (id, ultimate = false) => {
    const special = pbRules && ownSpecialMove(id, { boss: Boolean(bossSpec) });
    if (special) return special;
    const base = relayMode ? relayMove(id, ultimate) : DATA_ARENA_MOVES[id];
    return v2Mode && base ? calibrateV2Move(id, base, { ultimate }) : base;
  };
  // The gatekeepers' fights keep the chain routes they were tuned with.
  const chainStarterTag = id => starterTagOf(id, Boolean(bossSpec)), chainLinkTag = (tag, id) => linkTagOf(tag, id, Boolean(bossSpec));
  const moveFor = (id, ultimate = false) => {
    const move = baseMoveFor(id, ultimate);
    if (!pbRules || !move || move.stagedTuning || (move.damage ?? 0) <= 0) return move;
    const key = `${id}:${ultimate ? 1 : 0}`;
    if (!trialWindupCache.has(key)) {
      trialWindupCache.set(key, { ...move, windup: relayWindup(move, ultimate) });
    }
    return trialWindupCache.get(key);
  };
  // Trial dash (Owner 2026-12-01): both sides travel ~130-135 px; the rival's side-step runs at 690 px/s.
  const TRIAL_DASH = Object.freeze({ time: 0.15, speed: 900, grace: 0.22, rivalTime: 0.19 });
  const dashCooldown = tournamentMode ? DATA_ARENA_TOURNAMENT.dashCooldown : DATA_ARENA_PLAYER.dash.cooldown;
  const hasMate = !tournamentMode;
  // The kit a partner fights with: under the 3v3 rules its power key casts its own special (OWN_SPECIALS_20261226).
  const kitFor = (id) => { const kit = relayKit(id, relayLoadouts[id], kitSize); return pbRules ? withOwnSpecial(kit, relayPartner(id)?.speciesId) : kit; };
  // Owner 2026-12-08: the player starts on the left or the right of the field, drawn each match by the screen.
  let bossFight = null;
  // One reading per cast (including follow-up shots and lingering fields).
  const lampCasts = bossSpec?.lamps ? new Map() : null;
  const map = bossSpec ? bossBattleMap(bossSpec, relayPlayerSide) : relayMode ? relayMapForSide(relayBattleMap(relayArenaId,portrait,pbRules,relayFieldControls,{cover:relayFieldCover}), relayPlayerSide) : tournamentMode ? DATA_ARENA_DUEL_MAP : DATA_ARENA_MAP;
  let partner = relayMode ? relayPartner(partnerId) : DATA_ARENA_PARTNERS.find((entry) => entry.id === partnerId);
  if (!partner) throw new RangeError(`DATA_ARENA_UNKNOWN_PARTNER:${partnerId}`);
  // Entry power (Owner 2026-11-02): a partner raised on the ranch fights at
  // 1.1, a practice loan at 0.85, a Dex-registered one at 1. It scales the
  // partner's HP and every hit it deals; rivals and the course are unchanged.
  const powerOf = (id) => { const value = Number(partnerPower?.[id]); return Number.isFinite(value) && value > 0 ? value : 1; };
  const random = createArenaRandom(seed);
  const grid = createDataArenaGrid({ map });
  const cell = map.cell;
  const worldWidth = grid.cols * cell, worldHeight = grid.rows * cell;
  const at = ([c, r]) => ({ x: (c + 0.5) * cell, y: (r + 0.5) * cell });
  const walkerField = createFlowField(grid, "walker");
  const fireproofField = createFlowField(grid, "fireproof");
  const mateField = createFlowField(grid, "swimmer");
  const events = [];
  const emit = (event) => { event.t = state.time; events.push(event); return event; };
  let stageMechanic = null; // Journey stage rule; created with the relay match below.
  let relayArena = null; // RELAY stage three timed zones; created with the relay match below.
  let nextId = 1;
  let nextActionId = 1;

  const upgrades = { ...partner.startingUpgrades };
  const picks = {}; // the cards picked in this 3v3 match
  const playerSpawn = at(map.playerSpawn), mateSpawn = at(map.mateSpawn);
  // Both open facing each other, whichever end the player has.
  const startFacing = relayMode && map.rivalSpawn ? (map.rivalSpawn[0] >= map.playerSpawn[0] ? 1 : -1) : 1;

  const player = {
    partnerId, formPartnerId: null, speciesId: partner.speciesId, facing8: 2, recovery: 0, action: null,
    canSwim: partner.canSwim === true,
    id: nextId++, x: playerSpawn.x, y: playerSpawn.y, vx: 0, vy: 0, radius: DATA_ARENA_PLAYER.radius,
    hp: partner.hp, maxHp: partner.hp, state: "NORMAL", stateTime: 0, facing: startFacing,
    invulnerable: 0, dashGrace: 0, dashTimer: 0, dashDuration: 0.15, dashDirX: 1, dashDirY: 0, dashCharges: relayDashes || 1, dashRecharge: 0,
    parryEmpowerUntil: 0, lastCastWhiffed: false, whiffVulnerableUntil: 0, guardBuffer: null,
    perfectThisDash: false, dashHits: new Set(), revives: tournamentMode ? 0 : DATA_ARENA_PLAYER.revives, hitFlash: 0, hurtTimer: 0, hitDirX: 0, hitDirY: 0,
    fallFromX: 0, fallFromY: 0,
    // Kit: slots 2-4 spend energy and have cooldowns; the ultimate charges.
    team: "player", kit: relayMode ? kitFor(partnerId) : DATA_ARENA_KITS[partnerId], energy: DATA_ARENA_ENERGY.max, energySpentAt: -Infinity,
    cooldowns: Object.create(null), ult: 0, cast: null, lunge: null, barrier: 0, barrierAngle: 0,
    guardTimer: 0, guardCooldown: 0, guardBlocked: false, barrierStreak: 0,
    specialDefenseStage: 0, gearAura: false, soundShiverUntil: 0, magnetRiseUntil: 0, atkStage: 0, defStage: 0, spdStage: 0, buffsUsed: 0, healsUsed: 0,
    decoy: null, decoyUsed: false, restUsed: false, regen: null, lockOnUntil: 0, pinnedUntil: 0, dazedUntil: 0,
    tacticalArt: tacticalArt ? tacticalArtById(tacticalArt).id : defaultTacticalArtForElement(partner.element),
    tacticalCooldown: 0, tacticalBuffer: null, counterTimer: 0, flurry: null, backstab: null, approach: null,
    ai: { goal: null, goalTimer: 0, strafe: 1, strafeTimer: 1.2, threatSeen: new Set(), attackDelay: 0.35, field: createFlowField(grid, "walker"), wantsCover: false, calledMove: null },
    slow: 0, slowTimer: 0, root: 0, burn: 0, paralyze: 0, paralyzeTick: 0, poison: 0, poisonStacks: 0, sleep: 0, wet: 0, ccImmune: 0, damageScale: 1, tagShield: 0
  };
  if (tournamentMode) { player.maxHp = Math.round(partner.hp * DATA_ARENA_TOURNAMENT.playerHpScale); player.hp = player.maxHp; }
  if (powerOf(partnerId) !== 1) { player.maxHp = Math.round(player.maxHp * powerOf(partnerId)); player.hp = player.maxHp; }
  const laser = {
    angle: 0, firing: false, heat: 0, overheated: false, overheatTimer: 0,
    x0: 0, y0: 0, x1: 0, y1: 0, endKind: "RANGE", igniteCell: -1, igniteAccum: 0, hitTimer: 0
  };
  const mate = {
    canSwim: DATA_ARENA_MATE.canSwim === true,
    id: nextId++, x: mateSpawn.x, y: mateSpawn.y, vx: 0, vy: 0, radius: DATA_ARENA_MATE.radius,
    hp: DATA_ARENA_MATE.hp, maxHp: DATA_ARENA_MATE.hp, state: hasMate ? "FOLLOW" : "ABSENT", stateTime: 0, facing: -1,
    jetTimer: 0.6, surgeCooldown: 0, surgeAim: null, reviveProgress: 0, downedTime: 0, hitFlash: 0, swimming: false
  };

  const state = {
    seed, partnerId, quality, gameMode: mode, moveSystem: v2Mode ? "v2" : "legacy", controlMode: normalizeControlMode(controlMode),
    relayRules: pbRules ? "pb" : "classic",
    aiDifficulty: initialAiDifficulty,
    aiSettings: normalizeAiSettings(aiSettings),
    hazards: { player: 0, rival: 0 },
    toxicSpikes: { player: null, rival: null },
    auroraVeilUntil: { player: 0, rival: 0 },
    weather: { kind: null, remaining: 0, tickTimer: 0 },
    suddenDeath: { active: false, multiplier: 1 }, lastHit: null,
    time: 0, mode: "PLAY", phaseIndex: 0, phaseId: tournamentMode ? "DUEL" : survivalMode ? "SURVIVAL" : "WARMUP", warnedPhase: 0,
    rivals: [], zones: [], puddles: [], shockwaves: [], groundSpikes: [], beams: [], energyOrbs: [], energyOrbTimer: 10.5, tournament: null, relay: null,
    player, laser, mate, boss: null, enemies: [], projectiles: [], pickups: [], telegraphs: [], scans: [],
    pods: map.pods.map(([c, r]) => ({ id: nextId++, ...at([c, r]), hp: DATA_ARENA_GRID_RULES.podHp, respawn: 0, radius: 20 })),
    beacons: map.beacons.map(([c, r]) => ({ id: nextId++, ...at([c, r]), active: false, progress: 0, captured: false })),
    cores: [], surges: [],
    xp: 0, level: 1, upgrades, offer: null, pendingLevels: 0,
    score: 0, kills: 0, warmupDone: false,
    hype: 0, cheerTimer: 0, cheerCooldown: 0, cheers: 0,
    stats: { perfectDodges: 0, chains: 0, rescues: 0, falls: 0, coresOut: 0, beaconsCaptured: 0, shardsBroken: 0, orbsErased: 0,
      embersQuenched: 0, bridgesFormed: 0, rides: 0, damageTaken: 0, laserSeconds: 0,
      movesCast: 0, ultimates: 0, barrierBlocks: 0, rivalDodges: 0, roundsWon: 0 },
    spawnTimer: 1.2, scanRingTimer: 0, result: null, endTimer: 0, victoryAt: null,
    crowd: { lastBySource: Object.create(null), window: [] },
    killWindow: [],
    combo: { count: 0, timer: 0, max: 0 }
  };
  // Lens freeze bookkeeping and laser ignition use the grid; nothing else does.
  const maxAlive = DATA_ARENA_SPAWN.maxAlive[quality] ?? DATA_ARENA_SPAWN.maxAlive.high;
  // SURVIVAL: the storm and the field of rival tamers, both seeded at the start (dataArenaSurvival.js).
  state.survival = null;
  if (survivalMode) {
    const storm = createSurvivalStorm({ random, worldWidth, worldHeight });
    state.survival = { storm, circle: survivalCircleAt(storm, 0), tamers: createSurvivalField({ random, definitions: DATA_ARENA_RIVALS.map((r) => r.id) }),
      stage: 0, stormTick: 0, knockouts: 0, won: false };
  }

  // ------------------------------------------------------------------ derived stats
  const stat = {
    get speed() { return partner.speed * (1 + upgradeValue(upgrades, "speed")); },
    get laserDps() { return partner.laserDps * (1 + upgradeValue(upgrades, "laserDps")) * (state.cheerTimer > 0 ? DATA_ARENA_CROWD.cheerLaserDps : 1) * powerOf(partner.powerId ?? partner.id); },
    get heatCapacity() { return partner.heatCapacity * (1 + upgradeValue(upgrades, "heatCapacity")); },
    get cooling() { return partner.coolPerSecond * (1 + upgradeValue(upgrades, "cooling")) * (state.cheerTimer > 0 ? DATA_ARENA_CROWD.cheerCooling : 1); },
    get pierce() { return upgradeValue(upgrades, "pierce"); },
    get laserWidth() { return partner.laserWidth; },
    get dashCharges() { return (relayDashes || DATA_ARENA_PLAYER.dash.charges) + upgradeValue(upgrades, "dashCharges"); },
    get dashDamage() { return upgradeValue(upgrades, "dashDamage"); },
    get nearMiss() { return (DATA_ARENA_PLAYER.dash.nearMiss + upgradeValue(upgrades, "nearMiss")) * playerAgility(); },
    get perfectRefund() { return upgradeValue(upgrades, "perfectRefund") > 0; },
    get frostLens() { return upgradeValue(upgrades, "frostLens") > 0; },
    get iceScale() { return 1 + upgradeValue(upgrades, "iceDuration"); },
    get surgeRadius() { return 1 + upgradeValue(upgrades, "surgeRadius"); },
    get surgeCooldown() { return DATA_ARENA_MATE.surge.cooldown * (1 + upgradeValue(upgrades, "surgeCooldown")); },
    get mateHp() { return DATA_ARENA_MATE.hp * (1 + upgradeValue(upgrades, "mateHp")); },
    get reviveSpeed() { return 1 + upgradeValue(upgrades, "reviveSpeed"); },
    get hypeGain() { return 1 + upgradeValue(upgrades, "hypeGain"); },
    get energyRegen() { return DATA_ARENA_ENERGY.regen * (1 + upgradeValue(upgrades, "energyRegen")); },
    get cooldownScale() { return Math.max(0.5, 1 + upgradeValue(upgrades, "cooldown")); },
    get ultGain() { return 1 + upgradeValue(upgrades, "ultGain"); },
    get skillDamage() { return (1 + upgradeValue(upgrades, "skillDamage")) * powerOf(partner.powerId ?? partner.id); }
  };
  player.dashCharges = stat.dashCharges;

  // ------------------------------------------------------------------ movement
  const movementKind = (body) => body.canSwim === true ? "swimmer" : "walker";
  function blocked(x, y, radius, kind) {
    if (bossSpec && courtRatio(x,y,radius)>1) return true;
    if (x - radius < 0 || y - radius < 0 || x + radius > worldWidth || y + radius > worldHeight) return true;
    const c0 = grid.cellOf(x - radius), c1 = grid.cellOf(x + radius), r0 = grid.cellOf(y - radius), r1 = grid.cellOf(y + radius);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!grid.blocksMoveAt(c, r, kind)) continue;
      const nx = clamp(x, c * cell, (c + 1) * cell), ny = clamp(y, r * cell, (r + 1) * cell);
      if ((nx - x) ** 2 + (ny - y) ** 2 < radius * radius) return true;
    }
    return false;
  }
  /** Push a body (knockback velocity, decays); see stepKnock for walls and water. */
  function launch(body, dirX, dirY, speed) {
    if (!speed || body.remote || (body === player && player.state !== "NORMAL")) return;
    if (pbRules && (switchedAway(body) || armoured(body))) return;
    if (body.metalBrace || ((body.contactShield || body.domeMoveId) && body.barrier > 0)) return;
    if ((body.guardTimer ?? 0) > 0) return; // active Guard braces against knockback
    if (pbRules && body.guardHold && state.time < body.guardHold.until) return; // ...and keeps bracing for the attack it caught
    const kbMult = (relayMode && (body.punishKnockUntil ?? 0) >= state.time) ? BRAWLER_COMBAT_RULES.whiffPunish.knockbackMult : 1;
    body.kbx = (body.kbx ?? 0) + dirX * speed * kbMult; body.kby = (body.kby ?? 0) + dirY * speed * kbMult;
  }

  /** Trial guard hold: true when `actionId` is the attack this body's guard already caught. */
  function guardHeld(body, actionId, dotSource = false) {
    return pbRules && !dotSource && actionId != null && body.guardHold?.actionId === actionId && state.time < body.guardHold.until;
  }
  function holdGuard(body, actionId) {
    if (pbRules && actionId != null) body.guardHold = { actionId, until: state.time + 0.6 };
  }

  // Report the same cancellation that the combat rule actually performs. Rendering never cancels a move.
  function interruptAction(body, reason, cancelLunge = false, fromNet = false) {
    if (body.remote && !fromNet) return; // its own device says when a move is cut short
    const stopped = body.cast ?? (cancelLunge ? body.lunge : null);
    if (stopped && body === player) tell('x', reason, cancelLunge ? 1 : 0);
    if (pbRules && stopped) emit({ type: 'CAST_INTERRUPTED', casterId: body.id, team: body.team,
      actionId: stopped.actionId, moveId: stopped.moveId, reason, x: body.x, y: body.y });
    // The attack that held the foe in place is over: the foe is free again.
    const held = stopped && relayMode ? chainFoeOf(body) : null;
    if (held && held.pinnedBy === stopped.actionId) held.pinnedUntil = 0;
    if (body.cast) { removeTelegraph(`cast:${body.id}`); body.cast = null; }
    if (cancelLunge) body.lunge = null;
  }

  const ARMOUR = BRAWLER_COMBAT_RULES.armour;
  const CHARGE_BREAKS = new Set(['BROKEN', 'PARRY', 'AIR_LAUNCH', 'SLEEP']);
  /** A long heavy charge: light hits hurt but neither stop, delay nor move it. The gatekeepers' fights keep their old rules. */
  const armoured = body => Boolean(body?.cast?.armour) && !body.air && !isCaptured(body);
  const chargeDamage = move => move.damage ?? 0; // of the whole move: a volley shares it among its shots
  /** The charge is lost; its wait is cut to a few seconds, so losing one is a setback and not the end of the move. */
  function breakCharge(body, reason) {
    const cast = body?.cast;
    if (!cast) return false;
    interruptAction(body, reason);
    if (body.cast || !pbRules || bossFight || cast.ultimate) return !body.cast;
    settleBrokenCharge(body, cast);
    return true;
  }
  function settleBrokenCharge(body, cast) {
    if (body.cooldowns?.[cast.moveId] > ARMOUR.brokenCooldown) body.cooldowns[cast.moveId] = ARMOUR.brokenCooldown;
    body.chargeBrokenAt = state.time;
    emit({ type: 'CHARGE_BREAK', side: body === player ? 'player' : 'rival', moveId: cast.moveId, armour: Boolean(cast.armour), x: body.x, y: body.y });
  }
  /** What a blow does to the charge it met: it breaks it, or an armoured one goes on as if nothing had come. */
  function settleCharge(target, before, { amount, guardBreak, moveId, actionId, breaker }) {
    const { cast, stun, air } = before;
    if (target.hp <= 0 || (target.guardTimer ?? 0) > 0) return;
    if (target.cast !== cast) { if (!target.cast && target.air && !air) settleBrokenCharge(target, cast); return; }
    const attacker = chainFoeOf(target);
    const heavy = breaker || guardBreak || amount >= ARMOUR.breakerDamage || (moveId && chainStarterTag(moveId) === 'LAUNCH')
      || (actionId != null && attacker?.action?.id === actionId && attacker.action.ultimate);
    if (heavy && state.time - (target.chargeBrokenAt ?? -Infinity) >= ARMOUR.again) {
      if (target.remote) return; // its own device says so
      breakCharge(target, 'BROKEN');
      target.hitstun = Math.max(target.hitstun ?? 0, ARMOUR.brokenStun);
    } else if (cast.armour) {
      target.hitstun = stun;
      emit({ type: 'ARMOUR_HELD', side: target === player ? 'player' : 'rival', moveId: cast.moveId, x: target.x, y: target.y });
    }
  }

  /** Staggered, but free to dash or guard its way out (Owner 2026-12-29 「被打的人是硬直，但是他們可以用衝刺或擋招然後移動」):
   *  not when it is held, in the air, asleep, or its charge has just been broken. Gatekeeper fights keep their rule. */
  const canBreakOut = (body) => pbRules && !bossFight && !body.air && !held(body) && !((body.sleep ?? 0) > 0) && !((body.root ?? 0) > 0)
    && state.time - (body.chargeBrokenAt ?? -Infinity) >= ARMOUR.brokenStun;
  /** Precision Active Guard (0.5 s brace, -65 % dmg, no knockback; 3.0 s miss CD). */
  function tryStartGuard(body) {
    if (!body || body.hp <= 0 || body.lunge || body.beam || moveLocked(body)) return false;
    if (pbRules && (body.sleep ?? 0) > 0) return false; // AI audit 2026-12-21: no guard asleep (either side)
    if (body === player && player.state !== "NORMAL") return false;
    if ((body.guardTimer ?? 0) > 0 || (body.guardCooldown ?? 0) > 0 || ((body.hitstun ?? 0) > 0 && !canBreakOut(body))) return false;
    interruptAction(body, "GUARD");
    if (canBreakOut(body)) body.hitstun = 0;
    body.guardTimer = GUARD_RULES.duration;
    body.guardBlocked = false;
    if (body === player) tell('g');
    emit({ type: "GUARD_START", side: body === player ? "player" : "rival", x: body.x, y: body.y, duration: GUARD_RULES.duration });
    return true;
  }

  function tickGuard(body) {
    if (!body) return;
    if (body.guardCooldown > 0) body.guardCooldown = Math.max(0, body.guardCooldown - DT);
    if (body.guardTimer > 0) {
      body.guardTimer = Math.max(0, body.guardTimer - DT);
      if (body.guardTimer <= 0) {
        const manualParry = body === player && state.controlMode === "MANUAL" && body.guardBlocked;
        body.guardCooldown = manualParry ? GUARD_RULES.manualParryCooldown
          : body.guardBlocked ? GUARD_RULES.hitCooldown : GUARD_RULES.missCooldown;
        if (manualParry) {
          if (relayMode) {
            player.energy = Math.min(DATA_ARENA_RELAY.tpMax, player.energy + Math.max(18, BRAWLER_COMBAT_RULES.parryEmpower.tpGain));
            player.parryEmpowerUntil = state.time + BRAWLER_COMBAT_RULES.parryEmpower.duration;
            const foe = state.rivals[0];
            if (foe && foe.active && foe.hp > 0 && distance(foe.x, foe.y, player.x, player.y) < 175) {
              foe.hitstun = Math.max(foe.hitstun ?? 0, 0.42);
              breakCharge(foe, "PARRY");
              tell('p');
            }
          }
          emit({ type: "GUARD_PARRY", side: "player", x: body.x, y: body.y });
        }
        else if (!body.guardBlocked) emit({ type: "GUARD_MISS", side: body === player ? "player" : "rival", x: body.x, y: body.y });
      }
    }
  }

  function cleanseRecoveryStatus(caster) {
    caster.burn = 0; caster.slow = 0; caster.slowTimer = 0; caster.root = 0;
    caster.paralyze = 0; caster.paralyzeTick = 0; caster.poison = 0; caster.poisonStacks = 0; caster.sleep = 0; caster.wet = 0;
  }
  function applyStatDelta(body, { atk = 0, def = 0, spd = 0 }) {
    if (!body) return;
    body.atkStage = clamp((body.atkStage ?? 0) + atk, -2, 4);
    body.defStage = clamp((body.defStage ?? 0) + def, -2, 4);
    body.spdStage = clamp((body.spdStage ?? 0) + spd, -2, 4);
  }

  /** Execute one of the 8 universal Tactical Arts (same deterministic rules for BOTH player & rivals). */
  function tacticalRefusalReason(body) {
    if (!relayMode || !body || body.hp <= 0) return "BUSY";
    const art = tacticalArtById(body.tacticalArt);
    if (art.kind === "BUFF" && (body.buffsUsed ?? 0) >= TACTICAL_CAPS.buffsPerStay) return "SPENT";
    if (art.kind === "HEAL" && (body.healsUsed ?? 0) >= TACTICAL_CAPS.healsPerBattle) return "SPENT";
    if (art.kind === "DECOY" && (body.decoyUsed || body.decoy || body.hp <= Math.ceil(body.maxHp * art.hpShare))) return "SPENT";
    if ((body.tacticalCooldown ?? 0) > 0) return "COOLDOWN";
    if (body.energy < art.energy) return "ENERGY";
    if (body.cast || body.lunge || body.flurry || body.backstab || (body.recovery ?? 0) > 0 || (body.sleep ?? 0) > 0 || (body.root ?? 0) > 0 || body.regen || gripped(body)) return "BUSY";
    if (body === player && player.state !== "NORMAL") return "BUSY";
    return null;
  }

  function canUseTacticalArt(body) {
    return tacticalRefusalReason(body) === null;
  }

  function tryStartTacticalArt(body, foe = null, { allowApproach = true, aimX = null, aimY = null, fromPlayerPress = false, fromNet = false } = {}) {
    const refusal = fromNet ? null : tacticalRefusalReason(body);
    if (refusal) {
      if (fromPlayerPress && body === player) {
        if (refusal === "BUSY") {
          player.tacticalBuffer = { ttl: 0.28, aimX, aimY };
        } else {
          emit({ type: "TACTICAL_REFUSED", reason: refusal, artId: body.tacticalArt, x: body.x, y: body.y });
        }
      }
      return false;
    }
    const art = tacticalArtById(body.tacticalArt);
    const side = body === player ? "player" : "rival";
    const target = foe ?? (body === player ? state.rivals[0] : player);
    const explicitAim = Number.isFinite(aimX) && Number.isFinite(aimY);
    const dirAngle = explicitAim
      ? Math.atan2(aimY - body.y, aimX - body.x)
      : target && target.hp > 0 ? Math.atan2(target.y - body.y, target.x - body.x) : (body.facing >= 0 ? 0 : Math.PI);
    if (!art.selfOnly && target && target.hp > 0 && !explicitAim) {
      const dist = distance(body.x, body.y, target.x, target.y);
      if (dist > art.reach + 16) {
        if (!allowApproach) return false;
        // Auto-Approach-to-Cast: sprint seamlessly into contact range before unleashing!
        body.approach = { kind: "TACTICAL", artId: art.id, target, reach: art.reach + 8, ttl: TACTICAL_CAPS.autoApproachMaxSeconds };
        emit({ type: "APPROACH_START", side, moveId: art.id, x: body.x, y: body.y });
        return true;
      }
    }
    body.approach = null;
    if (body === player) tell('t', art.id, Math.round(body.x + Math.cos(dirAngle) * 100), Math.round(body.y + Math.sin(dirAngle) * 100), Math.round(body.x), Math.round(body.y));
    body.energy = Math.max(0, body.energy - art.energy);
    body.energySpentAt = state.time;
    body.tacticalCooldown = art.cooldown;
    body.recovery = art.recovery;
    body.followThrough = art.recovery ?? 0;
    if (body === player) state.stats.movesCast++;
    if (art.kind === "BUFF") {
      body.buffsUsed = (body.buffsUsed ?? 0) + 1;
      applyStatDelta(body, { atk: art.atkDelta ?? 1, spd: art.spdDelta ?? 1 });
      emit({ type: "STAT_BUFF", side, artId: art.id, atkStage: body.atkStage, spdStage: body.spdStage, buffsUsed: body.buffsUsed, x: body.x, y: body.y });
      return true;
    }
    if (art.kind === "HEAL") {
      body.healsUsed = (body.healsUsed ?? 0) + 1;
      const amt = Math.round(body.maxHp * art.healShare);
      body.hp = Math.min(body.maxHp, body.hp + amt);
      emit({ type: "TACTICAL_HEAL", side, artId: art.id, amount: amt, healsUsed: body.healsUsed, x: body.x, y: body.y });
      return true;
    }
    if (art.kind === "COUNTER") {
      body.counterTimer = art.duration;
      emit({ type: "COUNTER_UP", side, artId: art.id, duration: art.duration, x: body.x, y: body.y });
      return true;
    }
    if (art.kind === "HAZARD") {
      const enemySide = side === "player" ? "rival" : "player";
      state.hazards[enemySide] = Math.min(TACTICAL_CAPS.maxHazardLayers, (state.hazards[enemySide] ?? 0) + 1);
      const hx = explicitAim ? clamp(aimX, 56, worldWidth - 56) : (target ? target.x : body.x + Math.cos(dirAngle) * 140);
      const hy = explicitAim ? clamp(aimY, 56, worldHeight - 56) : (target ? target.y : body.y + Math.sin(dirAngle) * 140);
      emit({ type: "HAZARD_PLACED", side, enemySide, layers: state.hazards[enemySide], x: hx, y: hy, angle: dirAngle });
      return true;
    }
    if (art.kind === "DECOY") {
      const cost = Math.max(1, Math.round(body.maxHp * art.hpShare));
      body.hp = Math.max(1, body.hp - cost);
      body.decoyUsed = true;
      body.decoy = { hp: cost, maxHp: cost };
      emit({ type: "DECOY_SPAWN", side, hp: cost, x: body.x, y: body.y });
      return true;
    }
    if (art.kind === "WEATHER") {
      const kind = desiredWeatherForElement(casterElement(body));
      state.weather = { kind, remaining: art.duration ?? WEATHER_RULES.duration, tickTimer: WEATHER_RULES.chipInterval };
      emit({ type: "WEATHER_START", side, kind, duration: state.weather.remaining, x: body.x, y: body.y });
      return true;
    }
    if (art.kind === "FLURRY") {
      body.facing = Math.cos(dirAngle) >= 0 ? 1 : -1;
      body.facing8 = relayFacing8(dirAngle);
      body.flurry = { artId: art.id, hitsLeft: art.hits, timer: 0, interval: art.interval, damagePerHit: art.damagePerHit, dirX: Math.cos(dirAngle), dirY: Math.sin(dirAngle), target };
      applyStatDelta(body, { def: art.selfDefDelta ?? -1 });
      emit({ type: "FLURRY_START", side, artId: art.id, x: body.x, y: body.y, angle: dirAngle });
      return true;
    }
    if (art.kind === "BACKSTAB") {
      body.facing = Math.cos(dirAngle) >= 0 ? 1 : -1;
      body.facing8 = relayFacing8(dirAngle);
      body.invulnerable = Math.max(body.invulnerable ?? 0, art.vanishSeconds + 0.08);
      body.backstab = { artId: art.id, timer: art.vanishSeconds, damage: art.damage, target, angle: dirAngle };
      emit({ type: "BACKSTAB_VANISH", side, artId: art.id, x: body.x, y: body.y, angle: dirAngle });
      return true;
    }
    return false;
  }

  function triggerSwitchHazard(body, side) {
    if (relayMode && state.toxicSpikes[side] && body?.hp > 0 && !(body.airZ > 0 || body.air || body.magnetRiseUntil > state.time)) {
      inflictPbPoison(body, 'pb-303');
    }
    const layers = state.hazards?.[side] ?? 0;
    if (!relayMode || layers <= 0 || !body || body.hp <= 0) return;
    const share = TACTICAL_CAPS.hazardDamageShares[Math.min(layers, TACTICAL_CAPS.maxHazardLayers)] ?? 0.1;
    const dmg = Math.max(1, Math.round(body.maxHp * share));
    body.hp = Math.max(1, body.hp - dmg);
    body.hitFlash = 0.2;
    emit({ type: "HAZARD_TRIGGERED", side, layers, amount: dmg, x: body.x, y: body.y });
  }

  function tickTacticalStates(body) {
    if (!relayMode || !body) return;
    const side = body === player ? "player" : "rival";
    if (body.tacticalCooldown > 0) body.tacticalCooldown = Math.max(0, body.tacticalCooldown - DT);
    if (body.counterTimer > 0) body.counterTimer = Math.max(0, body.counterTimer - DT);
    // Multi-hit close-range martial-arts flurry (3-4 rapid hits with micro-steps & crescent slashes)
    if (body.flurry) {
      if (body.hp <= 0 || (body.hitstun ?? 0) > 0) { body.flurry = null; }
      else {
        body.flurry.timer -= DT;
        if (body.flurry.timer <= 0) {
          body.flurry.timer = body.flurry.interval;
          body.flurry.hitsLeft--;
          const target = body.flurry.target;
          if (target && target.hp > 0) {
            const d = distance(body.x, body.y, target.x, target.y) || 1;
            body.flurry.dirX = (target.x - body.x) / d;
            body.flurry.dirY = (target.y - body.y) / d;
            const step = Math.min(32, Math.max(12, d - 34));
            moveBody(body, body.flurry.dirX * step, body.flurry.dirY * step, movementKind(body));
          } else {
            moveBody(body, body.flurry.dirX * 16, body.flurry.dirY * 16, movementKind(body));
          }
          if (target && target.hp > 0 && distance(body.x, body.y, target.x, target.y) <= TACTICAL_CAPS.flurryReach + 34) {
            const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
            const finalHit = body.flurry.hitsLeft <= 0;
            const dmg = body.flurry.damagePerHit * scale * (finalHit ? 1.35 : 1);
            strikeMove(body.flurry, body.id, Math.atan2(body.flurry.dirY, body.flurry.dirX), target, dmg, "FLURRY", null, target.x, target.y, body.flurry.arenaElement ?? "physical", body.flurry.attackElement ?? null, false, { moveId: body.flurry.moveId ?? body.flurry.artId });
            if (finalHit) launch(target, body.flurry.dirX, body.flurry.dirY, 260);
            emit({ type: "FLURRY_HIT", side, hitIndex: TACTICAL_CAPS.flurryHits - body.flurry.hitsLeft, final: finalHit, x: target.x, y: target.y, angle: Math.atan2(body.flurry.dirY, body.flurry.dirX) });
          }
          // Martial-arts flurry punches shatter nearby temporary shield walls directionally (2.5x wall breaker)!
          if (relayMode) {
            const fAng = Math.atan2(body.flurry.dirY, body.flurry.dirX);
            const fScale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
            for (const prop of grid.props) {
              if (prop.destroyed || !prop.temporary) continue;
              const px = (prop.col + prop.width / 2) * cell, py = (prop.row + prop.height / 2) * cell;
              if (distance(body.x, body.y, px, py) <= TACTICAL_CAPS.flurryReach + 48) {
                reactAndShatterWall(prop, body.flurry.damagePerHit * fScale, body.flurry.attackElement ?? body.flurry.arenaElement ?? "METAL", body.flurry.moveId ?? body.flurry.artId, body.team, fAng, { melee: true, cause: "FLURRY" });
              }
            }
          }
          if (body.flurry.hitsLeft <= 0) body.flurry = null;
        }
      }
    }
    // Shadow Ambush vanish -> teleport behind target -> crit cross-slash!
    if (body.backstab) {
      if (body.hp <= 0) { body.backstab = null; }
      else {
        body.backstab.timer -= DT;
        if (body.backstab.timer <= 0) {
          const stab = body.backstab, { target, damage, artId } = stab;
          body.backstab = null;
          if (target && target.hp > 0) {
            const behindDir = -(target.facing || 1);
            const tx = clamp(target.x + behindDir * 44, 48, worldWidth - 48);
            const ty = clamp(target.y, 48, worldHeight - 48);
            if (!blocked(tx, ty, body.radius * 0.8, movementKind(body))) { body.x = tx; body.y = ty; }
            const ang = Math.atan2(target.y - body.y, target.x - body.x);
            body.facing = Math.cos(ang) >= 0 ? 1 : -1;
            body.facing8 = relayFacing8(ang);
            const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
            const dmg = damage * scale * TACTICAL_CAPS.backstabCritMultiplier;
            strikeMove(stab, body.id, ang, target, dmg, "BACKSTAB", { slow: 0.35, slowSeconds: 0.9 }, target.x, target.y, "shadow", null, false);
            launch(target, Math.cos(ang), Math.sin(ang), 220);
            emit({ type: "BACKSTAB_HIT", side, artId, x: target.x, y: target.y, fromX: body.x, fromY: body.y, angle: ang });
          }
        }
      }
    }
    // Auto-Approach-to-Cast sprint into melee reach
    if (body.approach) {
      const ap = body.approach;
      if (!moveLocked(body)) ap.ttl -= DT; // a tap during the last move's play-out waits for the feet
      const target = ap.target;
      if (ap.ttl <= 0 || body.hp <= 0 || !target || target.hp <= 0 || body.cast || body.lunge || (body.hitstun ?? 0) > 0) {
        body.approach = null;
      } else {
        const d = distance(body.x, body.y, target.x, target.y) || 1;
        if (d <= ap.reach) {
          body.approach = null;
          if (ap.kind === "TACTICAL") tryStartTacticalArt(body, target, { allowApproach: false });
          else if (ap.kind === "CAST") beginCast(body, ap.moveId, target.x, target.y, { ultimate: Boolean(ap.ultimate) });
        } else {
          const spd = (body === player ? stat.speed : body.speed) * moveScale(body) * 1.18 * trialWalk * trialSpeciesWalk(body);
          const dx = (target.x - body.x) / d, dy = (target.y - body.y) / d;
          body.vx = dx * spd; body.vy = dy * spd;
          body.facing = dx >= 0 ? 1 : -1;
          body.facing8 = relayFacing8(Math.atan2(dy, dx));
          moveBody(body, body.vx * DT, body.vy * DT, movementKind(body));
        }
      }
    }
    // V2 LEAP_SLAM: jump high into the air on a parabolic arc -> dive slam with Guard-Break & shockwave!
    if (body.leapSlam) {
      const ls = body.leapSlam;
      ls.t += DT;
      const p = clamp(ls.t / ls.duration, 0, 1);
      body.airZ = Math.round(Math.sin(p * Math.PI) * 86);
      body.invulnerable = Math.max(body.invulnerable ?? 0, p < 0.85 ? 0.08 : 0);
      const nx = ls.startX + (ls.destX - ls.startX) * p;
      const ny = ls.startY + (ls.destY - ls.startY) * p;
      if (!blocked(nx, ny, body.radius * 0.8, movementKind(body))) { body.x = nx; body.y = ny; }
      if (p >= 1 || body.hp <= 0) {
        body.airZ = 0;
        body.leapSlam = null;
        if (body.hp > 0) {
          const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
          const radius = ls.radius ?? 112;
          for (const target of targetsFor(body.team)) {
            if (distance(target.x, target.y, body.x, body.y) > radius + (target.radius ?? 20)) continue;
            strikeMove(ls, body.id, 0, target, ls.damage * scale, "LEAP_SLAM", { slow: 0.3, slowSeconds: 0.9 }, body.x, body.y, ls.arenaElement, ls.attackElement, false, { guardBreak: true });
            const d = distance(target.x, target.y, body.x, body.y) || 1;
            launch(target, (target.x - body.x) / d, (target.y - body.y) / d, ls.knock ?? 300);
          }
          for (const prop of grid.props) {
            if (prop.destroyed) continue;
            const px = (prop.col + prop.width / 2) * cell, py = (prop.row + prop.height / 2) * cell;
            if (distance(px, py, body.x, body.y) <= radius + cell * 0.6) {
              const wAng = Math.atan2(py - body.y, px - body.x);
              reactAndShatterWall(prop, ls.damage * 0.85, ls.attackElement ?? ls.arenaElement, ls.moveId, body.team, wAng, { melee: true, cause: "IMPACT" });
            }
          }
          triggerSurfaceReactionAt(body.x, body.y, ls.attackElement ?? ls.arenaElement, ls.moveId, body.team, Math.atan2(ls.destY - ls.startY, ls.destX - ls.startX));
          maybeSpawnMoveSurface(body.x, body.y, ls.moveId, ls.arenaElement, ls.attackElement, { v2Archetype: "LEAP_SLAM" }, body.team, false, ls.actionId);
          spawnShockwave({ team: body.team, x: body.x, y: body.y, moveId: ls.moveId, actionId: ls.actionId, casterId: body.id, maxRadius: radius * 1.45, duration: 0.36, damage: ls.damage * 0.42 * scale, arenaElement: ls.arenaElement, attackElement: ls.attackElement });
          emit({ type: "LEAP_SLAM_HIT", side, moveId: ls.moveId, x: body.x, y: body.y, radius });
        }
      }
    }
    // V2 GRAB_SLAM: rush-in grab -> lift enemy overhead -> slam violently into the arena floor!
    if (body.grabSlam) {
      const gs = body.grabSlam;
      gs.t += DT;
      const target = gs.target;
      if (body.hp <= 0 || !target || target.hp <= 0) {
        if (target) { target.airZ = 0; target.tkHeld = 0; }
        body.grabSlam = null;
      } else if (gs.phase === "RUSH" && pbRules && switchedAway(target)) {
        dodgedBySwitch(target);
        body.grabSlam = null;
      } else if (gs.phase === "RUSH") {
        const d = distance(body.x, body.y, target.x, target.y) || 1;
        const step = 680 * DT;
        moveBody(body, ((target.x - body.x) / d) * Math.min(step, d), ((target.y - body.y) / d) * Math.min(step, d), movementKind(body));
        if (distance(body.x, body.y, target.x, target.y) <= 72 || gs.t >= 0.36) {
          if (distance(body.x, body.y, target.x, target.y) <= 88) {
            gs.phase = "LIFT";
            gs.t = 0;
            if (!bossFight && !target.cast?.ultimate) breakCharge(target, 'BROKEN'); // a power move waits, it is not lost
            target.hitstun = Math.max(target.hitstun ?? 0, 0.48);
            emit({ type: "GRAB_LIFT", side, moveId: gs.moveId, x: target.x, y: target.y });
          } else {
            body.grabSlam = null;
          }
        }
      } else if (gs.phase === "LIFT") {
        const p = clamp(gs.t / 0.34, 0, 1);
        target.hitstun = Math.max(target.hitstun ?? 0, 0.14);
        const holdX = clamp(body.x + (body.facing || 1) * 28, 44, worldWidth - 44);
        const holdY = clamp(body.y - 4, 44, worldHeight - 44);
        if (!blocked(holdX, holdY, target.radius * 0.7, movementKind(target))) { target.x = holdX; target.y = holdY; }
        target.airZ = Math.round(Math.sin(p * Math.PI * 0.85) * 62);
        if (p >= 1) {
          target.airZ = 0;
          const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
          strikeMove(gs, body.id, 0, target, gs.damage * scale, "GRAB_SLAM", { slow: 0.35, slowSeconds: 1.0 }, body.x, body.y, gs.arenaElement, gs.attackElement, false, { guardBreak: true });
          launch(target, body.facing || 1, 0.15, 340);
          spawnShockwave({ team: body.team, x: target.x, y: target.y, moveId: gs.moveId, actionId: gs.actionId, casterId: body.id, maxRadius: 120, duration: 0.32, damage: gs.damage * 0.3 * scale, arenaElement: gs.arenaElement, attackElement: gs.attackElement });
          emit({ type: "GRAB_SLAM_HIT", side, moveId: gs.moveId, x: target.x, y: target.y });
          body.grabSlam = null;
        }
      }
    }
    // V2 TELEKINESIS_SLAM: levitate foe high in mid-air with psychic force -> slam straight down into the floor!
    if (body.tkSlam) {
      const tk = body.tkSlam;
      tk.t += DT;
      const target = tk.target;
      if (body.hp <= 0 || !target || target.hp <= 0) {
        if (target) { target.airZ = 0; target.tkHeld = 0; }
        body.tkSlam = null;
      } else if (tk.phase === "LIFT") {
        const p = clamp(tk.t / 0.42, 0, 1);
        target.hitstun = Math.max(target.hitstun ?? 0, 0.16);
        target.tkHeld = 1;
        target.airZ = Math.round(p * 78 + Math.sin(tk.t * 24) * 3);
        if (p >= 1) { tk.phase = "SLAM"; tk.t = 0; }
      } else if (tk.phase === "SLAM") {
        const p = clamp(tk.t / 0.12, 0, 1);
        target.tkHeld = 1;
        target.airZ = Math.round((1 - p) * 78);
        if (p >= 1) {
          target.airZ = 0;
          target.tkHeld = 0;
          const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
          const maxPower = PB_MOVE_TUNING[tk.moveId]?.crushGripPower;
          const power = maxPower ? Math.max(1, Math.round(maxPower * target.hp / target.maxHp)) : null;
          const crushScale = power == null ? 1 : power / maxPower;
          strikeMove(tk, body.id, 0, target, tk.damage * scale * crushScale, "TK_SLAM", maxPower ? null : { slow: 0.4, slowSeconds: 1.1 }, body.x, body.y, tk.arenaElement, tk.attackElement, false, { guardBreak: true });
          if (!maxPower) spawnShockwave({ team: body.team, x: target.x, y: target.y, moveId: tk.moveId, actionId: tk.actionId, casterId: body.id, maxRadius: 135, duration: 0.34, damage: tk.damage * 0.32 * scale, arenaElement: tk.arenaElement, attackElement: tk.attackElement });
          emit({ type: "TK_SLAM_HIT", side, moveId: tk.moveId, ...(power == null ? {} : {power}), x: target.x, y: target.y });
          body.tkSlam = null;
        }
      }
    }
    if (body.burrow) {
      const bw = body.burrow;
      bw.t += DT;
      if (body.hp <= 0) {
        body.burrowed = false;
        body.burrow = null;
      } else if (bw.phase === "DIVE") {
        body.burrowed = true;
        body.invulnerable = Math.max(body.invulnerable ?? 0, 0.16);
        if (bw.t >= 0.12) { bw.phase = "TUNNEL"; bw.t = 0; }
      } else if (bw.phase === "TUNNEL") {
        body.burrowed = true;
        body.invulnerable = Math.max(body.invulnerable ?? 0, 0.16);
        const p = clamp(bw.t / bw.duration, 0, 1);
        const nx = bw.startX + (bw.destX - bw.startX) * p;
        const ny = bw.startY + (bw.destY - bw.startY) * p;
        if (!blocked(nx, ny, body.radius * 0.72, "forced")) { body.x = nx; body.y = ny; }
        if (p >= 1) {
          body.burrowed = false;
          body.burrow = null;
          body.airZ = 34; // pops dramatically upward out of the earth!
          const scale = body === player ? stat.skillDamage * playerDealtScale(false) : (body.damageScale ?? 1);
          for (const target of targetsFor(body.team)) {
            if (distance(body.x, body.y, target.x, target.y) <= bw.radius + (target.radius ?? 20)) {
              strikeMove(bw, body.id, bw.angle ?? 0, target, bw.damage * scale, "BURROW_ERUPT", { slow: 0.3, slowSeconds: 0.9 }, body.x, body.y, bw.arenaElement, bw.attackElement, false, { guardBreak: true });
              target.airZ = Math.max(target.airZ ?? 0, 76);
              const dx = target.x - body.x, dy = target.y - body.y, d = Math.hypot(dx, dy) || 1;
              launch(target, dx / d, dy / d, 280);
            }
          }
          emit({ type: "BURROW_ERUPT", side: body === player ? "player" : "rival", moveId: bw.moveId, x: body.x, y: body.y, angle: bw.angle });
        }
      }
    }
    if ((body.vortexHeld ?? 0) > 0) body.vortexHeld = Math.max(0, body.vortexHeld - DT);
    if (!body.leapSlam && !(body.tkHeld > 0) && !(body.vortexHeld > 0) && body.airZ > 0) {
      const grabbedByOther = (body === player ? state.rivals : [player]).some((o) => o.grabSlam?.target === body || o.tkSlam?.target === body);
      if (!grabbedByOther) body.airZ = Math.max(0, body.airZ - 420 * DT);
    }
  }
  /** Advance a push. Solids stop it; a fast stop is a wall slam. Water does not stop it. */
  function stepKnock(body) {
    if (body.selfDash) {
      // A staged self dash (Agility): equal time per path leg, straight legs, forced movement (it stops at walls).
      const sd = body.selfDash; sd.t += DT;
      const legs = sd.path.length - 1, q = Math.min(1, sd.t / sd.dur) * legs, i = Math.min(legs - 1, Math.floor(q)), f = q - i;
      const a = sd.path[i], b = sd.path[i + 1], along = (a[0] + (b[0] - a[0]) * f) * sd.run, side = a[1] + (b[1] - a[1]) * f;
      moveBody(body, sd.fx + sd.ux * along - sd.uy * side - body.x, sd.fy + sd.uy * along + sd.ux * side - body.y, "forced");
      if (sd.t >= sd.dur) body.selfDash = null;
    }
    const speed = Math.hypot(body.kbx ?? 0, body.kby ?? 0);
    if (speed < 1) { body.kbx = body.kby = 0; return; }
    const x0 = body.x, y0 = body.y;
    moveBody(body, body.kbx * DT, body.kby * DT, "forced");
    const moved = Math.hypot(body.x - x0, body.y - y0);
    if (speed >= DATA_ARENA_ENERGY.slamSpeed && moved < speed * DT * 0.5) {
      const amount = Math.max(DATA_ARENA_ENERGY.slamMin, body.maxHp * DATA_ARENA_ENERGY.slamShare);
      body.kbx = body.kby = 0;
      if (body === player) hurtPlayer(amount, "SLAM", player.x, player.y);
      else if (body.rival) { damageRival(body, amount, "SLAM"); addHype("WALL_SLAM", body.x, body.y); }
      emit({ type: "WALL_SLAM", target: body === player ? "player" : "rival", x: body.x, y: body.y, amount: Math.round(amount) });
      return;
    }
    // RELAY slides further (PB: a struck body is pushed a visible distance, 2026-11-27 blind review).
    const decay = Math.exp(-(relayMode ? 5.5 : 8) * DT);
    body.kbx *= decay; body.kby *= decay;
  }
  // Route around (Owner 2026-11-30: fighters got stuck by the pitch-side fences). The chase and spacing steer in a
  // straight line; when that line runs into a wall or open water (melted ice on bm05 closes a snow lane into a dead
  // end) the body follows the walker flow field to its target instead, and a body that has not moved 6 px in 0.8 s
  // while steering does the same for the next 1.2 s. Returns the field direction, or null to keep the straight steer.
  function routeAround(body, field, tx, ty, ax, ay) {
    if (!field || (!ax && !ay) || !Number.isFinite(tx) || !Number.isFinite(ty)) return null;
    const w = body.routeWatch ?? (body.routeWatch = { x: body.x, y: body.y, t: state.time, until: 0, seen: state.time });
    // Steps where the body was not steering (a cast, a dash, hitstun, a cover run) do not count as standing still, nor
    // those where a move still holds its feet.
    if (moveLocked(body) || state.time - w.seen > DT * 1.5) { w.x = body.x; w.y = body.y; w.t = state.time; }
    w.seen = state.time;
    const len = Math.hypot(ax, ay) || 1, kind = movementKind(body), r = body.radius * 0.85;
    const ahead = blocked(body.x + ax / len * 14, body.y + ay / len * 14, r, kind);
    if (Math.hypot(body.x - w.x, body.y - w.y) > 6) { w.x = body.x; w.y = body.y; w.t = state.time; }
    else if (state.time - w.t > 0.8) { w.until = state.time + 1.2; w.t = state.time; }
    if (ahead) w.until = Math.max(w.until, state.time + 0.3); // hold the detour a moment so it does not flip every step
    if (state.time >= w.until) return null;
    // A retreat (backing off, kiting) that meets a wall or pillar side-steps along it, away from the target when both
    // sides are open; it is not turned into a charge. Only when both sides are shut does it follow the field.
    if (ax * (tx - body.x) + ay * (ty - body.y) <= 0) {
      const sides = [{ x: -ay / len, y: ax / len }, { x: ay / len, y: -ax / len }]
        .filter((o) => !blocked(body.x + o.x * 14, body.y + o.y * 14, r, kind))
        .sort((p, q) => Math.hypot(body.x + q.x - tx, body.y + q.y - ty) - Math.hypot(body.x + p.x - tx, body.y + p.y - ty));
      if (sides.length) return sides[0];
    }
    field.update(tx, ty, DT, 0.5);
    return field.direction(body.x, body.y);
  }
  /**
   * The far and near edges of a 3v3 field slope in steps of one cell. A body that walks along the edge and meets such a
   * step slips past it instead of stopping dead: the way round (one cell at most) and the slip itself must be free.
   * Until it is past, the part of the walk that presses back into the edge is left out, or the body would tremble there.
   * A boss court is a smooth oval without steps: no slip there.
   */
  const edgeSteps = relayMode && !bossSpec, edgeAlongX = !map.portrait, edgeSlips = new WeakMap();
  function slipPastStep(body, step, radius, kind) {
    for (let room = cell / 4; room <= cell; room += cell / 4) {
      for (const side of [1, -1]) {
        const x = edgeAlongX ? step : side * room, y = edgeAlongX ? side * room : step;
        if (blocked(body.x + x, body.y + y, radius, kind)) continue;
        const slip = side * Math.min(Math.abs(step), room);
        if (blocked(body.x + (edgeAlongX ? 0 : slip), body.y + (edgeAlongX ? slip : 0), radius, kind)) continue;
        if (edgeAlongX) body.y += slip; else body.x += slip;
        edgeSlips.set(body, { side, way: Math.sign(step), until: state.time + 0.12 });
        return true;
      }
    }
    return false;
  }
  function moveBody(body, dx, dy, kind) {
    const radius = body.radius * 0.8;
    if (edgeSteps && kind !== "forced") {
      const along = edgeAlongX ? dx : dy, across = edgeAlongX ? dy : dx, last = edgeSlips.get(body);
      const slipping = Boolean(last) && state.time < last.until && Math.sign(along) === last.way;
      if (Math.abs(along) > Math.abs(across) * (slipping ? 0.5 : 1.5) && blocked(body.x + (edgeAlongX ? along : 0), body.y + (edgeAlongX ? 0 : along), radius, kind)
        && slipPastStep(body, along, radius, kind)) return;
      if (slipping && Math.sign(across) === -last.side) { if (edgeAlongX) dy = 0; else dx = 0; }
    }
    if (dx && !blocked(body.x + dx, body.y, radius, kind)) body.x += dx;
    else if (dx) body.vx *= 0.3;
    if (dy && !blocked(body.x, body.y + dy, radius, kind)) body.y += dy;
    else if (dy) body.vy *= 0.3;
  }

  // ------------------------------------------------------------------ crowd
  function addHype(source, x = player.x, y = player.y) {
    const last = state.crowd.lastBySource[source] ?? -Infinity;
    if (state.time - last < DATA_ARENA_CROWD.sourceCooldown) return;
    state.crowd.lastBySource[source] = state.time;
    emit({ type: "CROWD", source, x, y });
    chargeUlt(DATA_ARENA_ENERGY.ultPerCrowd);
    if (state.cheerTimer > 0 || state.cheerCooldown > 0) return;
    const window = state.crowd.window;
    while (window.length && state.time - window[0].t > DATA_ARENA_CROWD.windowSeconds) window.shift();
    const used = window.reduce((sum, entry) => sum + entry.gain, 0);
    const gain = Math.min((DATA_ARENA_CROWD.gains[source] ?? 0) * stat.hypeGain, Math.max(0, DATA_ARENA_CROWD.windowCap - used));
    if (gain <= 0) return;
    window.push({ t: state.time, gain });
    state.hype = Math.min(100, state.hype + gain);
    if (state.hype >= 100) {
      state.hype = 0;
      state.cheerTimer = DATA_ARENA_CROWD.cheerSeconds;
      state.cheers++;
      if (state.cheers <= DATA_ARENA_CROWD.cheerScoreCap) state.score += DATA_ARENA_CROWD.cheerScore;
      emit({ type: "CHEER", count: state.cheers });
    }
  }
  const lastChain = Object.create(null);
  function chain(kind, x, y) {
    // A sustained effect (a beam freezing water frame after frame) is one chain.
    if (state.time - (lastChain[kind] ?? -Infinity) < 1.2) return;
    lastChain[kind] = state.time;
    state.stats.chains++;
    emit({ type: "ELEMENT_CHAIN", kind, x, y });
    addHype("ELEMENT_CHAIN", x, y);
  }

  // ------------------------------------------------------------------ damage
  /** `sweep`: a gatekeeper's whole-field attack; a guard stops all of it, a dash none. `lethal`: one clean hit ends this partner (巔峰). */
  function hurtPlayer(amount, source, x, y, { sureShock = false, guardBreak = false, actionId = null, fixedDamage = null, sweep = false, lethal = false } = {}) {
    if (state.mode !== "PLAY" && state.mode !== "VICTORY_POSE") return false;
    if (player.state === "DOWNED" || player.state === "DEFEATED" || player.state === "FALLING") return false;
    if (player.state === "RIDING") { hurtMate(amount * DATA_ARENA_MATE.ride.damageShare, source, x, y); return true; }
    if (!sweep && switchedAway(player)) { if (!player.recall.arriving) dodgedBySwitch(player, x, y); return false; }
    if (player.invulnerable > 0 && !sweep && !(sureShock && player.invulnerable <= player.dodgeEndsAt - state.time + DT)) return false;
    // Data Decoy absorbs hits until broken, shielding real HP & hitstun!
    if (relayMode && player.decoy && player.decoy.hp > 0 && source !== "BURN" && source !== "FIRE" && source !== "WATER" && source !== "WEATHER") {
      player.decoy.hp -= amount;
      emit({ type: "DECOY_HIT", side: "player", amount: Math.round(amount), remaining: Math.max(0, Math.round(player.decoy.hp)), x: player.x, y: player.y });
      if (player.decoy.hp <= 0) {
        player.decoy = null;
        emit({ type: "DECOY_BREAK", side: "player", x: player.x, y: player.y });
      }
      return false;
    }
    // 360-degree Protect Dome (RELAY BARRIER): blocks non-DOT attacks unless Guard-Break smashes through!
    if (relayMode && player.barrier > 0 && source !== "BURN" && source !== "FIRE" && source !== "WATER") {
      if (guardBreak) {
        player.barrier = 0;
        emit({ type: "GUARD_BROKEN", side: "player", x: player.x, y: player.y });
      } else {
        state.stats.barrierBlocks++;
        emit({ type: "GUARD_BLOCK", side: "player", amount: 0, dome: true, x: player.x, y: player.y });
        return false;
      }
    }
    amount *= playerTakenScale();
    if (player.tagShield > 0) amount *= 0.55;
    if (relayMode) {
      const attacker = state.rivals[0];
      amount *= statStageMultiplier(attacker?.atkStage ?? 0) / statStageMultiplier(player.defStage ?? 0);
      if (state.suddenDeath.multiplier > 1) amount *= state.suddenDeath.multiplier;
    }
    // Counter Riposte Stance: absorbs 70% damage and fires a 1.6x counter shockwave back!
    if (relayMode && player.counterTimer > 0 && source !== "BURN" && source !== "FIRE" && source !== "WATER") {
      player.counterTimer = 0;
      const reflected = Math.max(18, Math.round(amount * TACTICAL_CAPS.counterReflectMultiplier));
      amount *= TACTICAL_CAPS.counterDamageScale;
      const foe = state.rivals[0];
      emit({ type: "COUNTER_RIPOSTE", side: "player", reflected, x: player.x, y: player.y });
      if (foe && foe.active && foe.hp > 0 && distance(player.x, player.y, foe.x, foe.y) < 380) {
        damageRival(foe, reflected, "COUNTER");
        const d = distance(foe.x, foe.y, player.x, player.y) || 1;
        launch(foe, (foe.x - player.x) / d, (foe.y - player.y) / d, 300);
      }
    }
    if (fixedDamage != null) amount = fixedDamage;
    const dotSource = source === "BURN" || source === "FIRE" || source === "WATER";
    let guarded = player.guardTimer > 0 && !dotSource;
    // Trial: a hit caught by the guard keeps it up for every later hit of the same attack (a whole combo or beam).
    if (!guarded && guardHeld(player, actionId, dotSource)) guarded = true;
    if (guarded && guardBreak) {
      guarded = false;
      player.guardTimer = 0;
      player.guardCooldown = GUARD_RULES.missCooldown;
      emit({ type: "GUARD_BROKEN", side: "player", x: player.x, y: player.y });
    } else if (guarded) {
      amount *= sweep ? 0 : GUARD_RULES.damageScale;
      player.guardBlocked = true;
      holdGuard(player, actionId);
      const gAng = Number.isFinite(x) && Number.isFinite(y) ? Math.atan2(player.y - y, player.x - x) : (player.facing > 0 ? Math.PI : 0);
      emit({ type: "GUARD_BLOCK", side: "player", amount: Math.round(amount), angle: gAng, x: player.x, y: player.y });
    }
    if (guarded && sweep) return false;
    if (lethal && !guarded) amount = Math.max(amount, player.hp);
    // Burst evolution (relay): every hit on the fighter is scaled by both sides' burst and fills both gauges.
    if (fixedDamage == null) amount = scaleArenaBurst(player, amount);
    chargeArenaBurst(player, amount);
    // Combat Wave 5: STURDY passive ability (earth) survives a lethal hit from >50% HP at 1 HP once per partner!
    const playerAbility = abilityOf(player);
    if (relayMode && !lethal && playerAbility?.id === "STURDY" && !player.sturdyUsed && player.hp > player.maxHp * 0.5 && player.hp - amount <= 0) {
      player.sturdyUsed = true;
      amount = Math.max(0, player.hp - 1);
      player.invulnerable = Math.max(player.invulnerable ?? 0, 0.5);
      emit({ type: "ABILITY_PROC", side: "player", abilityId: "STURDY", x: player.x, y: player.y });
    }
    player.hp -= amount;
    tellSoon();
    if (relayMode && amount > 0 && source !== 'BURN' && source !== 'WATER') player.lastStruckAt = state.time;
    chargeUlt(amount * DATA_ARENA_ENERGY.ultPerDamageTaken);
    state.stats.damageTaken += amount;
    // Trial: no blanket invulnerability after a hit; each move counts its own hits on each body (rivals never had it).
    if (!pbRules) player.invulnerable = guarded ? Math.min(DATA_ARENA_PLAYER.hitInvulnerable, 0.12) : DATA_ARENA_PLAYER.hitInvulnerable;
    player.hitFlash = 0.2;
    player.hurtTimer = guarded ? 0.1 : 0.23;
    const hdx = player.x - (Number.isFinite(x) ? x : player.x - player.facing);
    const hdy = player.y - (Number.isFinite(y) ? y : player.y);
    const hd = Math.hypot(hdx, hdy) || 1;
    player.hitDirX = hdx / hd;
    player.hitDirY = hdy / hd;
    if (source === 'BOSS_AREA' && !guarded) launch(player, player.hitDirX, player.hitDirY, 245);
    if (relayMode && !guarded && source !== "BURN" && source !== "FIRE" && source !== "WATER" && source !== "WEATHER") {
      player.hitstun = Math.max(player.hitstun ?? 0, clamp(0.12 + amount / 1500, 0.12, 0.2));
    }
    state.lastHit = { target: "player", amount: Math.round(amount), source, guarded, hitstun: !guarded && relayMode, at: state.time };
    emit({ type: "PLAYER_HIT", amount, source, guarded, x: player.x, y: player.y, fromX: x, fromY: y });
    if (player.hp <= 0) {
      finishPlayerDown();
    }
    return true;
  }
  function healPlayer(amount) {
    if (player.state === "DOWNED" || player.state === "DEFEATED") return;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + amount);
    if (player.hp > before) emit({ type: "PLAYER_HEAL", amount: Math.round(player.hp - before), x: player.x, y: player.y });
  }
  function hurtMate(amount, source, x, y) {
    if (mate.state === "DOWNED") return false;
    mate.hp -= amount;
    mate.hitFlash = 0.2;
    emit({ type: "MATE_HIT", amount, source, x: mate.x, y: mate.y });
    if (mate.hp <= 0) {
      mate.hp = 0;
      const wasRidden = mate.state === "RIDDEN";
      mate.state = "DOWNED"; mate.stateTime = 0; mate.downedTime = 0; mate.reviveProgress = 0; mate.surgeAim = null;
      emit({ type: "MATE_DOWN", x: mate.x, y: mate.y, wasRidden });
      if (wasRidden) dismount(true);
      // Downed in open water, the mate washes onto the nearest bank so a rescue is reachable.
      if (grid.surfaceAt(mate.x, mate.y) === "WATER") {
        const bank = grid.nearestSafeCell(mate.x, mate.y);
        if (bank) { mate.x = bank.x; mate.y = bank.y; mate.swimming = false; emit({ type: "MATE_WASHED_ASHORE", x: mate.x, y: mate.y }); }
      }
    }
    return true;
  }
  function damageEnemy(enemy, amount, cause, x = enemy.x, y = enemy.y) {
    if (enemy.dead) return;
    enemy.hp -= amount;
    enemy.hitFlash = 0.12;
    if (enemy.hp <= 0) killEnemy(enemy, cause, x, y);
  }
  function killEnemy(enemy, cause) {
    enemy.dead = true;
    const def = DATA_ARENA_ENEMIES[enemy.kind];
    state.kills++;
    state.score += def.score;
    state.pickups.push({ id: nextId++, x: enemy.x, y: enemy.y, value: def.xp, age: 0 });
    emit({ type: "ENEMY_KILLED", kind: enemy.kind, cause, x: enemy.x, y: enemy.y });
    if (cause === "FIRE" || cause === "DROWN") chain(cause === "FIRE" ? "BURN" : "DROWN", enemy.x, enemy.y);
    state.killWindow.push(state.time);
    while (state.killWindow.length && state.time - state.killWindow[0] > 0.6) state.killWindow.shift();
    if (state.killWindow.length >= 3) { addHype("MULTI_KILL", enemy.x, enemy.y); state.killWindow.length = 0; }
  }
  function damageBoss(amount, cause) {
    const boss = state.boss;
    if (!boss || boss.state !== "FIGHT") return;
    const shielded = state.beacons.some((beacon) => !beacon.captured);
    boss.hp -= amount * (shielded ? 1 - DATA_ARENA_BOSS.shieldReduction : 1);
    boss.hitFlash = 0.1;
    if (!boss.enraged && boss.hp <= boss.maxHp * DATA_ARENA_BOSS.enrageShare) {
      boss.enraged = true;
      emit({ type: "BOSS_ENRAGE", x: boss.x, y: boss.y });
    }
    if (boss.hp <= 0) {
      boss.hp = 0; boss.state = "DOWN";
      state.score += DATA_ARENA_BOSS.score;
      emit({ type: "BOSS_DOWN", x: boss.x, y: boss.y, cause });
      addHype("BOSS_DOWN", boss.x, boss.y);
      state.telegraphs.length = 0;
      for (const projectile of state.projectiles) if (projectile.owner !== "mate") projectile.dead = true;
      for (const enemy of state.enemies) if (!enemy.dead) killEnemy(enemy, "BOSS_DOWN");
      state.mode = "VICTORY_POSE";
      state.endTimer = 2.2;
      state.victoryAt = state.time;
    }
  }

  // ------------------------------------------------------------------ player
  function setPlayerState(next) { player.state = next; player.stateTime = 0; }

  function startDash(input) {
    let dx = input.moveX, dy = input.moveY;
    if (!dx && !dy) { dx = Math.cos(laser.angle); dy = Math.sin(laser.angle); }
    const length = Math.hypot(dx, dy) || 1;
    player.dashDirX = dx / length; player.dashDirY = dy / length;
    // Plan A (PbRank rhythm): crisp 0.26 s invulnerable evasive roll in unified RELAY V2 mode.
    // Owner 2026-12-01 (「我們的衝刺距離也都比較長」): the trial dash covers ~135 px (was 210).
    player.dashTimer = pbRules ? TRIAL_DASH.time : v2Mode ? 0.20 : DATA_ARENA_PLAYER.dash.duration;
    player.dashDuration = player.dashTimer;
    player.dashGrace = pbRules ? TRIAL_DASH.grace * clamp(playerAgility(), 0.9, 1.25) : v2Mode ? 0.26 : DATA_ARENA_PLAYER.dash.invulnerable;
    player.dodgeEndsAt = state.time + player.dashGrace;
    player.invulnerable = Math.max(player.invulnerable, player.dashGrace);
    player.dashCharges--;
    if (player.dashRecharge <= 0) player.dashRecharge = playerDashCooldown();
    player.perfectThisDash = false;
    player.dashHits.clear();
    // Recovery Dash-Cancel (Hades / Battlerite feel): once the active move finishes
    // (`!moveLocked`), dashing cleanly cancels lingering post-move recovery frames.
    if (relayMode && !moveLocked(player)) { player.recovery = 0; player.followThrough = 0; }
    if (canBreakOut(player)) player.hitstun = 0;
    laser.firing = false;
    setPlayerState("DASH");
    tell('d', Math.round(player.dashDirX * 1000) / 1000, Math.round(player.dashDirY * 1000) / 1000, Math.round(player.x), Math.round(player.y));
    emit({ type: "DASH", x: player.x, y: player.y, dirX: player.dashDirX, dirY: player.dashDirY });
  }

  /** A shot or hazard reached the player while the dash grace protects them. */
  function perfectDodge(x, y) {
    if (player.perfectThisDash) return;
    player.perfectThisDash = true;
    state.stats.perfectDodges++;
    emit({ type: "PERFECT_DODGE", x: player.x, y: player.y, fromX: x, fromY: y });
    addHype("PERFECT_DODGE", player.x, player.y);
    // A clean dodge in the trial 3v3 also gives back a little TP (ARENA_SPEED_RIVAL_20261201).
    if (pbRules && relayMode) player.energy = Math.min(DATA_ARENA_RELAY.tpMax, (player.energy ?? 0) + PERFECT_DODGE_TP);
    if (stat.perfectRefund) {
      player.dashCharges = Math.min(stat.dashCharges, player.dashCharges + 1);
      laser.heat = Math.max(0, laser.heat - 30);
    }
  }

  function startFall() {
    if (player.canSwim || ["FALLING","DOWNED","DEFEATED"].includes(player.state)) return;
    player.lunge=null;player.cast=null;player.kbx=player.kby=player.vx=player.vy=0;player.dashTimer=0;
    removeTelegraph(`cast:${player.id}`);
    player.fallFromX = player.x; player.fallFromY = player.y;
    laser.firing = false;
    setPlayerState("FALLING");
    state.stats.falls++;
    emit({ type: "FELL_IN_WATER", x: player.x, y: player.y });
  }

  function finishFall() {
    const safe = grid.nearestSafeCell(player.x, player.y) ?? playerSpawn;
    player.x = safe.x; player.y = safe.y; player.vx = 0; player.vy = 0;
    player.hp = Math.max(1, player.hp - DATA_ARENA_PLAYER.fall.damage);
    player.invulnerable = DATA_ARENA_PLAYER.fall.invulnerable;
    setPlayerState("NORMAL");
    emit({ type: "RECOVERED", x: player.x, y: player.y, fromX: player.fallFromX, fromY: player.fallFromY });
  }

  function tryMount() {
    if (!hasMate || mate.state === "DOWNED" || mate.state === "RIDDEN") return false;
    if (distance(player.x, player.y, mate.x, mate.y) > DATA_ARENA_MATE.ride.reach) {
      emit({ type: "RIDE_REFUSED", reason: "TOO_FAR", x: player.x, y: player.y });
      return false;
    }
    setPlayerState("MOUNTING");
    mate.state = "RIDDEN"; mate.stateTime = 0; mate.vx = 0; mate.vy = 0;
    state.stats.rides++;
    emit({ type: "MOUNT_START", x: mate.x, y: mate.y });
    return true;
  }

  /** Leave the mount. Over open water: hop to a bank within reach, else fall in safely. */
  function dismount(thrown = false) {
    if (player.state !== "RIDING" && player.state !== "MOUNTING") return;
    if (mate.state === "RIDDEN") { mate.state = "FOLLOW"; mate.stateTime = 0; }
    const surface = grid.surfaceAt(player.x, player.y);
    if (surface === "WATER" && !player.canSwim) {
      const safe = grid.nearestSafeCell(player.x, player.y);
      if (!thrown && safe && distance(safe.x, safe.y, player.x, player.y) <= DATA_ARENA_MATE.ride.hopReach) {
        player.x = safe.x; player.y = safe.y;
        player.invulnerable = Math.max(player.invulnerable, 0.3);
        setPlayerState("NORMAL");
        emit({ type: "DISMOUNT", mode: "HOP", x: player.x, y: player.y });
      } else {
        emit({ type: "DISMOUNT", mode: thrown ? "THROWN" : "INTO_WATER", x: player.x, y: player.y });
        startFall();
      }
      return;
    }
    // On land: step off beside the mount.
    const side = player.facing >= 0 ? 1 : -1;
    const offX = player.x + side * 34;
    if (!blocked(offX, player.y + 10, player.radius * 0.8, movementKind(player))) player.x = offX;
    player.y += 10;
    player.invulnerable = Math.max(player.invulnerable, thrown ? 1.0 : 0.2);
    setPlayerState("NORMAL");
    emit({ type: "DISMOUNT", mode: thrown ? "THROWN" : "LAND", x: player.x, y: player.y });
  }

  function updatePlayer(input) {
    player.stateTime += DT;
    if (pbRules && stepHomeRun(player)) return;
    if (pbRules && player.air) { player.vx = player.vy = 0; return; }
    player.invulnerable = Math.max(0, player.invulnerable - DT);
    player.dashGrace = Math.max(0, player.dashGrace - DT);
    player.hitFlash = Math.max(0, player.hitFlash - DT);
    if (player.dashCharges < stat.dashCharges) {
      player.dashRecharge -= DT;
      if (player.dashRecharge <= 0) {
        player.dashCharges++;
        player.dashRecharge = player.dashCharges < stat.dashCharges ? playerDashCooldown() : 0;
        emit({ type: "DASH_READY", charges: player.dashCharges });
      }
    }
    if (input.aimX !== null && Number.isFinite(input.aimX)) {
      const target = Math.atan2(input.aimY - player.y, input.aimX - player.x);
      const delta = wrapAngle(target - laser.angle), maxTurn = DATA_ARENA_PLAYER.laser.turnRate * DT;
      laser.angle = wrapAngle(laser.angle + clamp(delta, -maxTurn, maxTurn));
    }
    const cos = Math.cos(laser.angle);
    if (Math.abs(cos) > 0.15) player.facing = cos >= 0 ? 1 : -1;

    // A dash, also one pressed a moment ago, calls a thrown weapon back; it goes before a guard, so the weapon only turns
    // round for a dash that is really made (the other device hears of the dash alone).
    const callsBack = Boolean(player.weaponOut) && player.state === "NORMAL" && player.dashCharges > 0 && (player.guardTimer ?? 0) <= 0
      && (input.dash || (player.dashBuffer && state.time - player.dashBuffer.at <= DATA_ARENA_ENERGY.inputBuffer))
      && !(player.root > 0) && !((player.sleep ?? 0) > 0) && !held(player) && (!((player.hitstun ?? 0) > 0) || canBreakOut(player));
    if (callsBack) recallWeapon(player);
    // Capture fighting-game Guard & Dash input buffers across NORMAL/lunge/DASH/hitstun
    // so pressing Guard or Dash in the last 180 ms of a commitment fires cleanly on Frame 1.
    const lockedNow = moveLocked(player);
    if (relayMode && input.guard && (player.state !== "NORMAL" || lockedNow || player.lunge || player.hitstun > 0 || player.guardTimer > 0)) {
      player.guardBuffer = { at: state.time };
    }
    if (player.guardBuffer && state.time - player.guardBuffer.at > DATA_ARENA_ENERGY.inputBuffer) player.guardBuffer = null;
    // With one dash (Owner 2026-12-29) a press just before it is back is kept too; a gatekeeper's fight stays as it was.
    if (input.dash && (player.state === "DASH" || lockedNow || player.lunge || player.hitstun > 0 || (relayMode && !bossFight && player.dashCharges <= 0))) {
      player.dashBuffer = { at: state.time, moveX: input.moveX, moveY: input.moveY };
    }
    if (player.dashBuffer && state.time - player.dashBuffer.at > DATA_ARENA_ENERGY.inputBuffer) player.dashBuffer = null;

    switch (player.state) {
      case "NORMAL": {
        if (player.lunge || player.flurry || player.backstab) break; // active martial-arts motion owns movement
        if (player.approach) {
          if (Math.hypot(input.moveX, input.moveY) > 0.25 && state.controlMode === "MANUAL") player.approach = null;
          else break;
        }
        const speed = stat.speed * moveScale(player) * walkScaleOf(partner.id) * trialWalk * trialSpeciesWalk(player);
        const tx = input.moveX * speed, ty = input.moveY * speed;
        const k = Math.min(1, DT * 14);
        player.vx += (tx - player.vx) * k; player.vy += (ty - player.vy) * k;
        if (player.hitstun > 0) player.vx = player.vy = 0; // staggered: no walking drift; knockback is separate
        moveBody(player, player.vx * DT, player.vy * DT, movementKind(player));
        if (input.ride) { if (tryMount()) break; }
        if (!callsBack && (input.guard || (player.guardBuffer && !lockedNow && ((player.hitstun ?? 0) <= 0 || canBreakOut(player))))) {
          if (tryStartGuard(player)) player.guardBuffer = null;
        }
        if (input.tactical && relayMode) {
          const explicit = !input.autoAim && Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
          tryStartTacticalArt(player, null, { aimX: explicit ? input.aimX : null, aimY: explicit ? input.aimY : null, fromPlayerPress: true });
        } else if (player.tacticalBuffer && relayMode) {
          player.tacticalBuffer.ttl -= DT;
          if (canUseTacticalArt(player)) {
            const buf = player.tacticalBuffer;
            player.tacticalBuffer = null;
            tryStartTacticalArt(player, null, { aimX: buf.aimX, aimY: buf.aimY });
          } else if (player.tacticalBuffer.ttl <= 0) {
            player.tacticalBuffer = null;
          }
        }
        const locked = lockedNow;
        const buffered = !locked ? player.dashBuffer : null;
        // AI audit 2026-12-21: no dash asleep in 3v3 (sleep already stops walking and moves).
        if ((input.dash || buffered) && !locked && player.dashCharges > 0 && player.root <= 0 && player.guardTimer <= 0 && !(pbRules && ((player.sleep ?? 0) > 0 || held(player)))) {
          player.dashBuffer = null;
          player.guardBuffer = null;
          interruptAction(player, "DASH");
          const steering = Math.hypot(input.moveX, input.moveY) > 0.2 || !buffered;
          startDash(steering ? input : { ...input, moveX: buffered.moveX, moveY: buffered.moveY }); break;
        }
        if (grid.surfaceAt(player.x, player.y) === "WATER") startFall();
        break;
      }
      case "DASH": {
        const dashSpeed = pbRules ? TRIAL_DASH.speed : v2Mode ? 1050 : DATA_ARENA_PLAYER.dash.speed;
        const dashDur = Math.max(DT, player.dashDuration || (pbRules ? TRIAL_DASH.time : v2Mode ? 0.20 : DATA_ARENA_PLAYER.dash.duration));
        const dashProgress = 1 - clamp(player.dashTimer / dashDur, 0, 1);
        const curveMult = relayMode ? brawlerEaseOutVelocity(dashProgress, 0.44) : 1;
        const step = dashSpeed * curveMult * DT;
        moveBody(player, player.dashDirX * step, player.dashDirY * step, movementKind(player));
        player.vx = player.dashDirX * stat.speed; player.vy = player.dashDirY * stat.speed;
        if (stat.dashDamage > 0) {
          for (const enemy of state.enemies) {
            if (enemy.dead || player.dashHits.has(enemy.id)) continue;
            if (distance(enemy.x, enemy.y, player.x, player.y) <= enemy.radius + player.radius) {
              player.dashHits.add(enemy.id);
              damageEnemy(enemy, stat.dashDamage, "DASH");
            }
          }
        }
        player.dashTimer -= DT;
        if (player.dashTimer <= 0) {
          setPlayerState("NORMAL");
          if (grid.surfaceAt(player.x, player.y) === "WATER") startFall();
        }
        break;
      }
      case "MOUNTING": {
        const k = Math.min(1, player.stateTime / DATA_ARENA_MATE.ride.mount);
        player.x += (mate.x - player.x) * k; player.y += (mate.y - player.y) * k;
        if (mate.state !== "RIDDEN") { setPlayerState("NORMAL"); break; }
        if (player.stateTime >= DATA_ARENA_MATE.ride.mount) {
          player.x = mate.x; player.y = mate.y;
          setPlayerState("RIDING");
          emit({ type: "MOUNTED", x: mate.x, y: mate.y });
        }
        break;
      }
      case "RIDING": {
        const onWater = grid.surfaceAt(mate.x, mate.y) === "WATER";
        const speed = (onWater ? DATA_ARENA_MATE.rideSpeedWater : DATA_ARENA_MATE.rideSpeedLand) * (1 + upgradeValue(upgrades, "speed") * 0.5);
        const k = Math.min(1, DT * 9);
        mate.vx += (input.moveX * speed - mate.vx) * k; mate.vy += (input.moveY * speed - mate.vy) * k;
        moveBody(mate, mate.vx * DT, mate.vy * DT, "swimmer");
        mate.swimming = grid.surfaceAt(mate.x, mate.y) === "WATER";
        if (Math.abs(mate.vx) > 8) mate.facing = mate.vx > 0 ? 1 : -1;
        player.x = mate.x; player.y = mate.y; player.vx = mate.vx; player.vy = mate.vy;
        if (input.ride || input.dash) dismount(false);
        break;
      }
      case "FALLING":
        if (player.stateTime >= DATA_ARENA_PLAYER.fall.sink) finishFall();
        break;
      case "DOWNED":
        if (player.stateTime >= DATA_ARENA_PLAYER.respawn.delay) {
          const anchor = hasMate && mate.state !== "DOWNED" ? mate : playerSpawn;
          const safe = grid.nearestSafeCell(anchor.x, anchor.y + 40) ?? playerSpawn;
          player.x = safe.x; player.y = safe.y; player.vx = 0; player.vy = 0;
          player.revives--;
          player.hp = Math.round(player.maxHp * DATA_ARENA_PLAYER.respawn.hpShare);
          player.invulnerable = DATA_ARENA_PLAYER.respawn.invulnerable;
          laser.heat = 0; laser.overheated = false;
          setPlayerState("NORMAL");
          emit({ type: "PLAYER_RESPAWN", x: player.x, y: player.y, revivesLeft: player.revives });
        }
        break;
      case "DEFEATED":
        // In the tournament the round flow decides what a knockout means.
        if (!tournamentMode && player.stateTime >= 1.6 && !state.result) finish("DEFEAT");
        break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ kits (player and rivals)
  const isRival = (body) => body && body.rival === true;
  const hostileTo = (team) => (team === "player" ? "rival" : "player");

  function chargeUlt(amount) {
    if (state.mode !== "PLAY") return;
    const before = player.ult;
    player.ult = Math.min(DATA_ARENA_ENERGY.ultMax, player.ult + amount * stat.ultGain);
    if (before < DATA_ARENA_ENERGY.ultMax && player.ult >= DATA_ARENA_ENERGY.ultMax) emit({ type: "ULT_READY" });
  }

  /** Bodies a caster's attacks may hit (enemies, guardian and rivals for the player; the player for rivals). */
  function targetsFor(team) {
    if (team !== "player") return player.state === "DOWNED" || player.state === "DEFEATED" || player.state === "FALLING" ? [] : [player];
    const list = [];
    for (const enemy of state.enemies) if (!enemy.dead) list.push(enemy);
    for (const rival of state.rivals) if (rival.hp > 0 && rival.active) list.push(rival);
    if (state.boss && state.boss.state === "FIGHT") list.push(state.boss);
    return list;
  }

  function hasSight(x0, y0, x1, y1) {
    const d = distance(x0, y0, x1, y1);
    if (d < 1) return true;
    return grid.raycast(x0, y0, (x1 - x0) / d, (y1 - y0) / d, d) >= d - 1;
  }

  /** Nearest hostile within range with a clear path (pillars block it); else straight ahead. */
  function autoAim(caster, range, lock = false) {
    let best = null, bestD = range;
    for (const target of targetsFor(caster.team)) {
      const d = distance(target.x, target.y, caster.x, caster.y);
      if (d < bestD && hasSight(caster.x, caster.y, target.x, target.y)) { best = target; bestD = d; }
    }
    if (best) return { x: best.x, y: best.y, target: best };
    // Owner 2026-12-01 (「不顯示的自動鎖定，招式都會往敵方來施放」): in 3v3 an auto-aimed move always goes at the
    // nearest living foe, out of range or behind cover too, instead of wherever the fighter faces. Nothing is drawn.
    if (lock && pbRules) {
      let foe = null, foeD = Infinity;
      for (const target of targetsFor(caster.team)) {
        if ((target.hp ?? 1) <= 0) continue;
        const d = distance(target.x, target.y, caster.x, caster.y);
        if (d < foeD) { foe = target; foeD = d; }
      }
      if (foe) return { x: foe.x, y: foe.y, target: foe };
    }
    const angle = caster === player ? laser.angle : caster.facing >= 0 ? 0 : Math.PI;
    return { x: caster.x + Math.cos(angle) * 200, y: caster.y + Math.sin(angle) * 200, target: null };
  }

  /** A hit from a move performed over time (flurry, backstab, slams, burrow, shockwave, spikes): in the trial it carries
   *  the cast's action - chains, the whole-attack guard, chain proration and one damage number per attack key on it. */
  function strikeMove(source, casterId, angle, target, amount, cause, onHit, x, y, element, attackElement, isBasic, opts = {}) {
    if (!pbRules) return strike(target, amount, cause, onHit, x, y, element, attackElement, isBasic, opts);
    const start = events.length, oldHp = target.hp;
    const applied = strike(target, amount, cause, onHit, x, y, element, attackElement, isBasic, { ...opts, moveId: opts.moveId ?? source?.moveId ?? null, actionId: source?.actionId ?? null });
    if (source?.actionId != null && casterId != null) confirmMoveContact(start, oldHp, target, source, casterId, x, y, angle ?? 0);
    return applied;
  }
  function blockDomeHit(target, guardBreak) {
    if (!relayMode || !target.domeMoveId || !(target.barrier > 0) || guardBreak) return false;
    if (target === player) state.stats.barrierBlocks++;
    emit({ type: 'GUARD_BLOCK', side: target === player ? 'player' : 'rival', moveId: target.domeMoveId,
      amount: 0, dome: true, x: target.x, y: target.y, casterId: target.id });
    return true;
  }

  /** Apply damage from a kit attack to whatever body it struck; a charge it met is broken, or its armour holds. */
  function strike(target, amount, cause, onHit, x = target.x, y = target.y, element = null, attackElement = null, isBasic = false, options = {}) {
    const cast = pbRules && !bossFight && !target?.cast?.ultimate ? target?.cast : null;
    const before = cast ? { cast, stun: target.hitstun ?? 0, air: target.air } : null;
    const applied = strikeBody(target, amount, cause, onHit, x, y, element, attackElement, isBasic, options);
    if (before && applied && amount > 0) settleCharge(target, before, { amount, guardBreak: options.guardBreak, moveId: options.moveId, actionId: options.actionId, breaker: options.breaker });
    return applied;
  }
  function strikeBody(target, amount, cause, onHit, x = target.x, y = target.y, element = null, attackElement = null, isBasic = false, { guardBreak = false, moveId = null, move = null, actionId = null } = {}) {
    const absoluteCold = pbRules && PB_MOVE_TUNING[moveId]?.absoluteCold;
    if (absoluteCold && speciesTaxonomyForId(target.speciesId)?.element === 'ICE') {
      emit({type:'ABSOLUTE_COLD_IMMUNE',moveId,actionId,x:target.x,y:target.y,targetId:target.id});
      return false;
    }
    if (relayMode && target.magnetRiseUntil > state.time && PB_GROUND_MOVE_IDS.includes(moveId)) return false;
    // Resolve personal shields before elemental reactions can consume a status on a blocked hit.
    if (blockDomeHit(target, guardBreak)) return false;
    if (relayMode && target.barrier > 0 && target.contactShield && amount > 0) {
      const shield = target.contactShield;
      const attacker = chainFoeOf(target);
      if (attacker && MELEE_CAUSES.has(cause) && (actionId == null || !shield.blocked.has(actionId))) {
        if (actionId != null) shield.blocked.add(actionId);
        const previous = attacker.atkStage ?? 0;
        if (!attacker.zoneBoss) applyStatDelta(attacker, { atk: -1 });
        if (attacker.atkStage < previous) emit({ type: 'CONTACT_ATTACK_FELL', x: attacker.x, y: attacker.y, moveId: shield.moveId, stage: attacker.atkStage });
        attacker.hitstun = Math.max(attacker.hitstun ?? 0, 0.13);
      }
      emit({ type: 'GUARD_BLOCK', side: target === player ? 'player' : 'rival', moveId: shield.moveId,
        amount: 0, angle: target.barrierAngle, x: target.x, y: target.y, casterId: target.id });
      return false;
    }
    // Owner 2026-10-29: an elemental hit uses the caster's taxonomy element on the dual ring (x1.5 / x0.75).
    const mult = relayMode && move?.effectiveOnWater && casterElement(target) === 'water' ? 2 : relayMode && element ? taxonomyMultiplier(attackElement, target) : 1;
    amount *= mult;
    if (relayMode && state.auroraVeilUntil[target === player ? 'player' : 'rival'] > state.time && (target === player || isRival(target))) amount *= 0.5;
    if (relayMode && target.specialDefenseStage && pb324Move(moveId)?.category === 'spec') {
      amount /= statStageMultiplier(target.specialDefenseStage);
    }
    // Owner 2026-12-22 「頭目也不受天氣影響」: weather neither chips a zone boss nor changes what it takes.
    if (relayMode && state.weather.kind && element && !target.zoneBoss) amount *= weatherDamageMultiplier(state.weather.kind, element);
    // Burn weakens attacker's outgoing damage by 15%
    const attackerBody = target === player ? state.rivals[0] : (isRival(target) ? player : null);
    if (pbRules && attackerBody) {
      if (PB_MOVE_TUNING[moveId]?.electroBall) {
        const speed = body => (speciesOf(body).raw?.spd ?? RELAY_STAT_MEDIANS.spd) * speedStageMultiplier(body.spdStage ?? 0);
        const ratio = speed(attackerBody) / speed(target);
        const power = ratio < 1 ? 40 : ratio < 2 ? 60 : ratio < 3 ? 80 : ratio < 4 ? 120 : 150;
        amount *= power / 60;
      }
      const melee = MELEE_CAUSES.has(cause);
      if (move?.retaliateWindow && state.time - (attackerBody.lastStruckAt ?? -Infinity) <= move.retaliateWindow) amount *= 2;
      if (attackerBody.specialAttackStage && pb324Move(moveId)?.category === 'spec') amount *= statStageMultiplier(attackerBody.specialAttackStage);
      const offense = move?.useTargetAttack ? target : attackerBody;
      amount *= relayHitRatio(statSpeciesOf(offense), statSpeciesOf(target), melee);
      if (move?.useTargetAttack) {
        // The recipient's damage routine applies the caster's stage to every ordinary hit.
        amount *= statStageMultiplier(target.atkStage ?? 0) / statStageMultiplier(attackerBody.atkStage ?? 0);
      }
      if (offense === player) { const own = profileOf(partner.id); amount *= melee ? own.melee : own.ranged; }
      else if (rivalMirror) { const raised = offense.raising ?? rivalMirror; amount *= melee ? raised.melee : raised.ranged; }
      if (target === player) amount /= profileOf(partner.id).guard;
      else if (rivalMirror && isRival(target)) amount /= (target.raising ?? rivalMirror).guard;
      // PARTNER_STATS_BUDGET_20261201: a raised resistance takes up to 10 % off a hit of its two elements (the rival at
      // its own raising share in all five). On top of the guard, never instead of it.
      const axis = attackElement ? RESIST_AXIS_OF_ELEMENT[String(attackElement).toUpperCase()] : null;
      if (axis) amount *= 1 - ARENA_RESIST_CUT * (target === player ? (profileOf(partner.id).resist?.[axis] ?? 0) : !isRival(target) || !rivalMirror ? 0 : target.raising ? target.raising.resist?.[axis] ?? 0 : rivalMirror.completion);
    }
    if (pbRules && attackerBody?.chain && actionId != null && (attackerBody.chain.linkActionId === actionId || (attackerBody.chain.count > 1 && attackerBody.chain.actionId === actionId)))
      amount *= CHAIN_RULES.proration[Math.min(CHAIN_RULES.proration.length, attackerBody.chain.count) - 1];
    if (relayMode && attackerBody && (attackerBody.burn ?? 0) > 0) amount *= AILMENT_RULES.burnAtkScale;
    // Combat Wave 5: Passive Abilities (FLASH_FIRE / WATER_ABSORB / VOLT_ABSORB / THICK_FAT / GUTS / INTIMIDATE)
    const canonicalHit = normalizeCanonicalElement(element ?? attackElement, moveId);
    if (relayMode && attackerBody) {
      if ((attackerBody.intimidateTimer ?? 0) > 0) amount *= 0.85;
      const atkAb = abilityOf(attackerBody);
      if (atkAb?.id === "GUTS" && ((attackerBody.burn ?? 0) > 0 || (attackerBody.poison ?? 0) > 0 || (attackerBody.slow ?? 0) > 0 || (attackerBody.paralyze ?? 0) > 0)) {
        amount *= 1.22;
      }
    }
    if (relayMode && target && target.hp > 0 && amount > 0 && cause !== "BURN" && cause !== "WEATHER") {
      const defAb = abilityOf(target);
      const defSide = target === player ? "player" : "rival";
      const cdReady = (target.abilityCooldown ?? 0) <= 0;
      if (defAb?.id === "WATER_ABSORB" && canonicalHit === "WATER" && cdReady) {
        target.abilityCooldown = 8.0;
        const healAmt = Math.max(1, Math.round(target.maxHp * 0.1));
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        emit({ type: "ABILITY_PROC", side: defSide, abilityId: "WATER_ABSORB", amount: healAmt, x: target.x, y: target.y });
        return false;
      }
      if (defAb?.id === "VOLT_ABSORB" && (canonicalHit === "THUNDER" || canonicalHit === "WIND") && cdReady) {
        target.abilityCooldown = 8.0;
        target.energy = Math.min(DATA_ARENA_RELAY.tpMax, (target.energy ?? 0) + 22);
        target.spdStage = Math.min(2, (target.spdStage ?? 0) + 1);
        emit({ type: "ABILITY_PROC", side: defSide, abilityId: "VOLT_ABSORB", amount: 22, x: target.x, y: target.y });
        return false;
      }
      if (defAb?.id === "FLASH_FIRE" && canonicalHit === "FIRE") {
        amount *= 0.65;
        if (!target.flashFireBoosted) {
          target.flashFireBoosted = true;
          target.atkStage = Math.min(2, (target.atkStage ?? 0) + 1);
          emit({ type: "ABILITY_PROC", side: defSide, abilityId: "FLASH_FIRE", x: target.x, y: target.y });
        }
      } else if (defAb?.id === "THICK_FAT" && (canonicalHit === "FIRE" || canonicalHit === "ICE")) {
        amount *= 0.75;
      }
    }
    // Cross-ring physical-chemistry combatant status reactions (6 ailments + wet): follow the move's element first!
    const reactions = [];
    // Trial: one attack (actionId) sets off a status reaction and lays its own ailment on a body once, however many
    // times it hits - a beam's every tick used to burst the poison it had just laid (review 2026-11-30).
    const repeatHit = pbRules && actionId != null && target?.lastStatusAction === actionId;
    if (pbRules && actionId != null && target) target.lastStatusAction = actionId;
    if (relayMode && target && target.hp > 0 && !repeatHit) {
      if ((target.sleep ?? 0) > 0 && amount > 0) {
        target.sleep = 0;
        target.ccImmune = Math.max(target.ccImmune ?? 0, AILMENT_RULES.ccImmunitySeconds);
        amount *= AILMENT_RULES.wakeSlapMultiplier;
        reactions.push({ kind: "WAKE_SLAP", bonus: Math.round(amount * 0.26), paletteKey: "light" });
      }
      if ((target.root ?? 0) > 0) {
        if (canonicalHit === "FIRE" || canonicalHit === "SUN") {
          target.root = 0;
          target.ccImmune = Math.max(target.ccImmune ?? 0, AILMENT_RULES.ccImmunitySeconds);
          amount *= AILMENT_RULES.meltMultiplier;
          reactions.push({ kind: "MELT", bonus: Math.round(amount * 0.26), paletteKey: "fire" });
        } else if (guardBreak || canonicalHit === "METAL" || canonicalHit === "EARTH") {
          target.root = 0;
          target.ccImmune = Math.max(target.ccImmune ?? 0, AILMENT_RULES.ccImmunitySeconds);
          amount *= AILMENT_RULES.shatterCritMultiplier;
          reactions.push({ kind: "SHATTER_CRIT", bonus: Math.round(amount * 0.26), paletteKey: "ice" });
        }
      }
      if ((target.burn ?? 0) > 0 && (canonicalHit === "WATER" || canonicalHit === "ICE")) {
        target.burn = 0;
        amount += AILMENT_RULES.steamBurstBonus;
        reactions.push({ kind: "STEAM", bonus: AILMENT_RULES.steamBurstBonus, paletteKey: "water" });
      }
      if ((target.poison ?? 0) > 0 && canonicalHit === "FIRE") {
        const stacks = Math.max(1, target.poisonStacks ?? 1);
        const blast = AILMENT_RULES.toxicBlastBonus + (stacks - 1) * 10;
        target.poison = 0;
        target.poisonStacks = 0;
        amount += blast;
        reactions.push({ kind: "TOXIC_BLAST", bonus: blast, paletteKey: "fire" });
      }
      if ((target.wet ?? 0) > 0 && canonicalHit === "ICE" && !(target.root > 0)) {
        target.wet = 0;
        reactions.push({ kind: "FLASH_FREEZE", bonus: 12, paletteKey: "ice", forceStatus: { root: AILMENT_RULES.freezeSeconds, freeze:true } });
        amount += 12;
      }
      if (((target.paralyze ?? 0) > 0 && (canonicalHit === "WATER" || canonicalHit === "ICE"))
        || ((target.wet ?? 0) > 0 && canonicalHit === "THUNDER")) {
        target.wet = 0;
        amount += AILMENT_RULES.electroChargeBonus;
        reactions.push({ kind: "ELECTRO_CHARGE", bonus: AILMENT_RULES.electroChargeBonus, paletteKey: "thunder", forceStatus: { paralyze: AILMENT_RULES.paralyzeSeconds } });
      }
    }
    // MOBA x 2D Brawler Counter-Hit, Whiff-Punish & Parry-Empower loop (2026-12-23):
    // rewards reading enemy telegraphs, dodging heavy commitments, and parrying.
    let combatCallout = null;
    if (relayMode && amount > 0 && target && (target.guardTimer ?? 0) <= 0) {
      if (attackerBody) { attackerBody.lastCastWhiffed = false; attackerBody.whiffVulnerableUntil = 0; }
      const attSide = attackerBody === player ? "player" : "rival";
      if (attackerBody?.parryEmpowerUntil > state.time) {
        amount *= BRAWLER_COMBAT_RULES.parryEmpower.damageMult;
        attackerBody.parryEmpowerUntil = 0;
        combatCallout = { kind: "PARRY_COUNTER", side: attSide };
      } else if (target.cast && !target.cast.countered && target.cast.t >= BRAWLER_COMBAT_RULES.counterHit.minWindupElapsed) {
        amount *= BRAWLER_COMBAT_RULES.counterHit.damageMult;
        target.cast.countered = true;
        if (attackerBody) attackerBody.energy = Math.min(DATA_ARENA_RELAY.tpMax, (attackerBody.energy ?? 0) + BRAWLER_COMBAT_RULES.counterHit.tpGain);
        // Ultimates keep super-armor against Counter hitstun so a stray poke cannot stun-lock a super move's windup.
        if (!target.cast.ultimate) {
          target.hitstun = Math.max(target.hitstun ?? 0, 0.14 + BRAWLER_COMBAT_RULES.counterHit.extraHitstun);
        }
        combatCallout = armoured(target) ? null : { kind: "COUNTER", side: attSide };
      } else if (!target.cast && target.lastCastWhiffed && (target.whiffVulnerableUntil ?? 0) > state.time
        && state.time - (target.action?.releasedAt ?? -Infinity) >= 0.08) {
        amount *= BRAWLER_COMBAT_RULES.whiffPunish.damageMult;
        if (attackerBody) attackerBody.energy = Math.min(DATA_ARENA_RELAY.tpMax, (attackerBody.energy ?? 0) + BRAWLER_COMBAT_RULES.whiffPunish.tpGain);
        target.lastCastWhiffed = false;
        target.whiffVulnerableUntil = 0;
        combatCallout = { kind: "PUNISH", side: attSide };
      }
      if (combatCallout) {
        if (combatCallout.kind === "PUNISH" && target) {
          target.punishKnockUntil = state.time + DT * 2;
        }
        emit({ type: "COMBAT_FEEL_CALLOUT", ...combatCallout, moveId, actionId, x: target.x, y: target.y });
      }
    }
    // Rift resonance: a player hit on a rival may land critical (x1.5) one time in ten.
    if (relayMode && isRival(target) && resonant('RIFT') && random() < TAXONOMY_RESONANCE.RIFT.critChancePercent / 100) { amount *= 1.5; emit({ type: 'RESONANCE_CRIT', x, y }); }
    if (target === player && attackerBody && rivalResonant('RIFT') && random() < TAXONOMY_RESONANCE.RIFT.critChancePercent / 100) { amount *= 1.5; emit({ type: 'RESONANCE_CRIT', side: 'rival', x, y }); }
    if (pbRules && attackerBody && attackerBody !== player) amount *= rivalDealtScale(false);
    const effectiveOnHit = repeatHit || move?.zoneHits || move?.freezeChance || PB_MOVE_TUNING[moveId]?.paralyzeChance != null || (PB_MOVE_TUNING[moveId]?.poisonPerHit != null || move?.venomFang) ? null : onHit ?? (relayMode && v2Mode && !isBasic && (moveId || element || attackElement)
      ? inferMoveAilment(moveId, element, attackElement, move, { isBasic })
      : null);
    const ray = pbRules ? PB_MOVE_TUNING[moveId] : null;
    const airCritical = ray?.airPressureCrit && random() < ray.airPressureCrit;
    if (airCritical) amount *= 1.5;
    const hpBeforeStrike = target.hp;
    function applyRayContact() {
      if (target.hp >= hpBeforeStrike || (target.guardTimer ?? 0) > 0) return;
      if (airCritical) {
        emit({type:'AIR_PRESSURE_CRIT', moveId, actionId, targetId:target.id, x:target.x, y:target.y});
      } else if (target.hp > 0 && random() < ray.lusterDrop) {
        const before = target.specialDefenseStage ?? 0;
        target.specialDefenseStage = Math.max(-2, before - 1);
        if (target.specialDefenseStage < before) {
          emit({type:'LUSTER_DEFENSE_FELL', moveId, actionId, targetId:target.id, stage:target.specialDefenseStage, x:target.x, y:target.y});
        }
      }
    }
    // The gatekeeper cannot be executed outright by a rental's absolute cold.
    const fraction = absoluteCold ? 1 : move?.fixedHpShare;
    const fixedDamage = target.zoneBoss && fraction ? Math.round(target.maxHp * Math.min(bossSpec.maxHpStrike, fraction))
      : absoluteCold ? target.hp : fraction ? Math.round(target.maxHp * fraction) : move?.fixedHp;
    if (target === player) {
      const applied=hurtPlayer(amount, cause, x, y, { guardBreak, actionId, sureShock: move?.sureShock, fixedDamage });
      if (applied) {
        recordBraceHit(target, attackerBody, hpBeforeStrike);
        if (airCritical || ray?.lusterDrop) applyRayContact();
        if (target.fateBond && (isBasic || moveId || actionId != null)) resolveFateBond(target, attackerBody, hpBeforeStrike, actionId);
      }
      if (applied && relayMode) {
        relayAfterHit(player, amount, element, mult, x, y);
        for (const rx of reactions) {
          emit({ type: "STATUS_REACT", kind: rx.kind, bonus: rx.bonus, paletteKey: rx.paletteKey, target: "player", x: player.x, y: player.y });
          if (rx.kind === "MELT") emit({ type: "STATUS_CLEARED", status: "ROOT", by: "fire", x: player.x, y: player.y });
          if (rx.kind === "STEAM") chain("STEAM", player.x, player.y);
          if (rx.forceStatus) applyStatus(player, rx.forceStatus);
        }
      }
      if (applied && effectiveOnHit) applyStatus(player, effectiveOnHit);
      if (applied && (player.guardTimer ?? 0) <= 0) chainOnHit(attackerBody, player, actionId);
      return applied;
    }
    if (isRival(target)) {
      const applied=damageRival(target, amount, cause, { guardBreak, actionId, sureShock: move?.sureShock, fixedDamage });
      if (applied) {
        recordBraceHit(target, attackerBody, hpBeforeStrike);
        if (airCritical || ray?.lusterDrop) applyRayContact();
        if (target.fateBond && (isBasic || moveId || actionId != null)) resolveFateBond(target, attackerBody, hpBeforeStrike, actionId);
      }
      if(relayMode&&!applied)return false;
      if (applied && (target.guardTimer ?? 0) <= 0) chainOnHit(attackerBody, target, actionId);
      if (relayMode) {
        if (isBasic) player.energy = Math.min(DATA_ARENA_RELAY.tpMax, player.energy + (DATA_ARENA_RELAY.basicTpGain ?? 5));
        relayAfterHit(target, amount, element, mult, x, y);
        for (const rx of reactions) {
          emit({ type: "STATUS_REACT", kind: rx.kind, bonus: rx.bonus, paletteKey: rx.paletteKey, target: "rival", x: target.x, y: target.y });
          if (rx.kind === "MELT") emit({ type: "STATUS_CLEARED", status: "ROOT", by: "fire", x: target.x, y: target.y });
          if (rx.kind === "STEAM") chain("STEAM", target.x, target.y);
          if (rx.forceStatus) applyStatus(target, rx.forceStatus);
        }
      }
    }
    else if (target === state.boss) damageBoss(amount, cause);
    else damageEnemy(target, amount, cause, x, y);
    if (effectiveOnHit && !target.dead) applyStatus(target, effectiveOnHit, actionId);
    state.combo.count++;
    state.combo.timer = 2.6;
    if (state.combo.count > state.combo.max) state.combo.max = state.combo.count;
    if (state.combo.count >= 2) emit({ type: "COMBO_HIT", count: state.combo.count, x, y });
    chargeUlt(amount * DATA_ARENA_ENERGY.ultPerDamageDealt);
    return true;
  }

  // RELAY stage four (2026-10-28): what a landed hit does beyond its damage.
  //  - hitstun 0.10-0.20 s (by damage) pauses the target's windup and walking;
  //  - fire thaws a root, frost puts a burn out (a steam chain);
  //  - an effective or resisted matchup is announced.
  function relayAfterHit(target, amount, element, mult, x, y) {
    const guarded = (target.guardTimer ?? 0) > 0;
    if (amount > 0 && !guarded) target.hitstun = Math.max(target.hitstun ?? 0, clamp(0.1 + amount / 400, 0.1, 0.2));
    if (element === 'fire' && target.root > 0) { target.root = 0; emit({ type: 'STATUS_CLEARED', status: 'ROOT', by: 'fire', x: target.x, y: target.y }); }
    if (element === 'frost' && target.burn > 0) { target.burn = 0; chain('STEAM', target.x, target.y); }
    if (mult !== 1) emit({ type: 'EFFECTIVE', mult, element, target: target === player ? 'player' : 'rival', x: target.x, y: target.y });
  }

  function applyStatus(body, effect, actionId=null) {
    if (!body || !effect || body.remote) return; // another player's fighter: its own device reports what took hold
    if (switchedAway(body)) return;
    if (body === player) tellSoon();
    let applied = null;
    if (effect.wet) {
      body.wet = Math.max(body.wet ?? 0, effect.wet);
      if ((body.burn ?? 0) > 0) { body.burn = 0; emit({ type: "STATUS_CLEARED", status: "BURN", by: "water", x: body.x, y: body.y }); }
    }
    if (effect.slow) {
      body.slow = Math.max(body.slow ?? 0, effect.slow);
      body.slowTimer = Math.max(body.slowTimer ?? 0, effect.slowSeconds ?? 1.5);
      applied = applied ?? "SLOW";
    }
    if (effect.sleep && body.zoneBoss) {
      // Owner 2026-12-22 「頭目免疫催眠」.
      emit({ type: "SUPPORT_FAILED", immune: true, actionId, x: body.x, y: body.y });
    } else if (effect.sleep) {
      if ((body.ccImmune ?? 0) <= 0 && !(body.guardTimer > 0)) { // a raised guard keeps it out, as it does 黑夜漩渦
        body.sleep = Math.max(body.sleep ?? 0, effect.sleep);
        const charge = body.cast;
        interruptAction(body, "SLEEP", true);
        if (charge && !body.cast && pbRules && !bossFight && !charge.ultimate) settleBrokenCharge(body, charge);
        body.approach = null;
        applied = "SLEEP";
      }
    }
    if (effect.root) {
      if ((body.ccImmune ?? 0) <= 0 || !relayMode) {
        if (effect.freeze && (!(body.root > 0) || body.frozenByIce)) body.frozenByIce = true;
        if (!effect.freeze) body.frozenByIce = false;
        body.root = Math.max(body.root ?? 0, effect.root);
        applied = applied ?? (effect.freeze ? 'FREEZE' : 'ROOT');
      }
    }
    if (effect.paralyze) {
      const was = (body.paralyze ?? 0) > 0;
      body.paralyze = Math.max(body.paralyze ?? 0, effect.paralyze);
      if (!was) body.paralyzeTick = AILMENT_RULES.paralyzeTwitchInterval * 0.65;
      applied = applied ?? "PARALYZE";
    }
    if (effect.poison && !body.pbVenom) {
      if (lampCasts && body.zoneBoss) body.poisonCast=actionId;
      body.poison = Math.max(body.poison ?? 0, effect.poison);
      body.poisonStacks = Math.min(AILMENT_RULES.poisonMaxStacks, (body.poisonStacks ?? 0) + (effect.poisonStacks ?? 1));
      applied = applied ?? "POISON";
    }
    let burnRefresh = false;
    if (effect.burn) {
      if ((body.wet ?? 0) > 0) { body.wet = 0; }
      burnRefresh = (body.burn ?? 0) > 0;
      body.burn = Math.max(body.burn ?? 0, effect.burn);
      if (lampCasts && body.zoneBoss) body.burnCast=actionId;
      applied = applied ?? "BURN";
    }
    if (applied) {
      emit({
        type: "STATUS",
        status: applied,
        stacks: applied === "POISON" ? (body.poisonStacks ?? 1) : 1,
        x: body.x,
        y: body.y,
        target: body === player ? "PLAYER" : "HOSTILE",
        // A burn topped up while it still burns (fire zones each tick): the scene does not announce it again.
        ...(applied === "BURN" && burnRefresh ? { refresh: true } : {})
      });
    }
  }

  function inflictPbPoison(body, moveId, severe = false, actionId = null) {
    if (!body || body.hp <= 0 || body.poison > 0) return false;
    if (body.remote) return true;
    if (body === player) tellSoon();
    body.poison = 1;
    body.poisonStacks = 1;
    body.pbVenom = { moveId, severe, ...(lampCasts ? {actionId} : {}), nextTick: 3, ticks: 0, since: state.time };
    emit({ type: "STATUS", status: "POISON", severe, stacks: 1, moveId, targetId: body.id,
      target: body === player ? "PLAYER" : "HOSTILE", x: body.x, y: body.y });
    return true;
  }

  function tickPbVenom(body) {
    const venom = body.pbVenom;
    venom.nextTick -= DT;
    if (venom.nextTick > 0 || body.hp <= 0) return;
    venom.nextTick += 3;
    venom.ticks++;
    // Normal poison takes one tenth of max HP. Severe poison adds one sixteenth each tick.
    const damage = Math.max(1, Math.round(body.maxHp * (venom.severe ? Math.min(16, venom.ticks) / 16 : 0.10)));
    const before = body.hp;
    if (body === player) {
      const amount = Math.min(damage, Math.max(0, player.hp - 1));
      player.hp -= amount;
      state.stats.damageTaken += amount;
      chargeArenaBurst(player, amount);
    } else if (isRival(body)) {
      damageRival(body, damage, "BURN", {fixedDamage: damage,actionId:venom.actionId});
    }
    if (before > body.hp) {
      body.hitFlash = 0.15;
      emit({type:"PB_POISON_TICK",moveId:venom.moveId,severe:venom.severe,targetId:body.id,
        tick:venom.ticks,amount:Math.round(before-body.hp),x:body.x,y:body.y});
    }
  }

  function resolveVenomCast(zone) {
    zone.done = true;
    const kind = zone.move.venomCast;
    if (kind === 'spikes') {
      const side = zone.team === 'player' ? 'rival' : 'player';
      state.toxicSpikes[side] = { x: zone.x, y: zone.y, angle: zone.angle, points: zone.spikes, since: state.time };
      emit({ type:'TOXIC_SPIKES_SCATTERED', moveId:zone.moveId, enemySide:side, actionId:zone.actionId, x:zone.x, y:zone.y });
      return;
    }
    for (const body of targetsFor(zone.team)) {
      if (body.hp <= 0 || body.barrier > 0 || body.guardTimer > 0 || body.recall || body.invulnerable > 0 ||
          distance(zone.x, zone.y, body.x, body.y) > zone.radius + body.radius || !hasSight(zone.fromX,zone.fromY,body.x,body.y)) continue;
      zone.affected = true;
      if (!inflictPbPoison(body, zone.moveId, kind === 'toxic',zone.actionId)) {
        emit({type:'PB_POISON_FAILED',moveId:zone.moveId,targetId:body.id,x:body.x,y:body.y});
      }
    }
  }
  function tickStatus(body) {
    if (body.remote) {
      // Only the clocks run on between two reports; what a burn or a poison costs is in the next one.
      for (const key of NET_TIMERS) if (body.net.held[key] > 0) body.net.held[key] = Math.max(0, body.net.held[key] - DT);
      if (body.net.held.slowTimer <= 0) body.net.held.slow = 0;
      return;
    }
    if (body.hitstun > 0) body.hitstun = Math.max(0, body.hitstun - DT);
    if ((body.ccImmune ?? 0) > 0) body.ccImmune = Math.max(0, body.ccImmune - DT);
    if ((body.wet ?? 0) > 0) body.wet = Math.max(0, body.wet - DT);
    if (body.slowTimer > 0) { body.slowTimer -= DT; if (body.slowTimer <= 0) body.slow = 0; }
    if ((body.sleep ?? 0) > 0) {
      body.sleep = Math.max(0, body.sleep - DT);
      if (body.sleep <= 0) body.ccImmune = Math.max(body.ccImmune ?? 0, AILMENT_RULES.ccImmunitySeconds);
    }
    if (!(body.root > 0)) body.frozenByIce = false;
    if (body.root > 0) {
      body.root = Math.max(0, body.root - DT);
      if (body.root <= 0 && relayMode) body.ccImmune = Math.max(body.ccImmune ?? 0, AILMENT_RULES.ccImmunitySeconds);
    }
    if ((body.paralyze ?? 0) > 0) {
      body.paralyze = Math.max(0, body.paralyze - DT);
      body.paralyzeTick = (body.paralyzeTick ?? AILMENT_RULES.paralyzeTwitchInterval) - DT;
      if (body.paralyzeTick <= 0 && body.paralyze > 0) {
        body.paralyzeTick = AILMENT_RULES.paralyzeTwitchInterval;
        body.hitstun = Math.max(body.hitstun ?? 0, AILMENT_RULES.paralyzeTwitchStun);
        interruptAction(body, "PARALYZE");
        emit({ type: "PARALYZE_TWITCH", side: body === player ? "player" : "rival", x: body.x, y: body.y });
      }
    }
    if (body.pbVenom && !(body.poison > 0)) body.pbVenom = null;
    if (body.pbVenom) tickPbVenom(body);
    else if ((body.poison ?? 0) > 0) {
      body.poison = Math.max(0, body.poison - DT);
      const stacks = clamp(body.poisonStacks ?? 1, 1, AILMENT_RULES.poisonMaxStacks);
      const share = AILMENT_RULES.poisonHpSharePerSec[stacks] ?? 0.014;
      const dps = Math.max(4, (body.maxHp ?? 200) * share) * DT;
      if (body === player) { if (player.invulnerable <= 0) { player.hp = Math.max(1, player.hp - dps); state.stats.damageTaken += dps; chargeArenaBurst(player, dps); } }
      else if (isRival(body)) damageRival(body, dps, "BURN", {actionId:body.poisonCast});
      else if (body !== state.boss) damageEnemy(body, dps, "POISON");
      if (body.poison <= 0) body.poisonStacks = 0;
    }
    if (body.burn > 0) {
      body.burn = Math.max(0, body.burn - DT);
      const dps = AILMENT_RULES.burnDps * DT;
      if (body === player) { if (player.invulnerable <= 0) { player.hp = Math.max(1, player.hp - dps); state.stats.damageTaken += dps; chargeArenaBurst(player, dps); } }
      else if (isRival(body)) damageRival(body, dps, "BURN", {actionId:body.burnCast});
      else if (body !== state.boss) damageEnemy(body, dps, "FIRE");
    }
  }
  // Owner 2026-12-12 「應該是要放完才能有動作」 (after 「施放到一半結果衝刺然後結果招式還在放」): in 3v3 a move plays to its
  // end before its caster does anything else. Through the windup, a held beam, a burst of shots and the move's own
  // follow-through the caster neither walks, dashes nor guards. A thrown shot flies on by itself: the longer play-out
  // (`recovery`) still holds the next move, not the feet. Being struck (stun, sleep, launch, KO) still cuts a move short.
  function moveLocked(body) {
    return pbRules && Boolean(body && (body.cast || (body.beam && !body.beam.dead) || body.burstShots || (body.followThrough ?? 0) > 0 || (body.playOut ?? 0) > 0));
  }
  // Owner 2026-12-29: a thrown scythe has to come back to the hand before its bearer does anything else; a dash calls it
  // back at once, even after a single hit, and what it had still to strike is given up.
  const WEAPON_BACK = Object.freeze({ least: 0.16, most: 0.42, speed: 1000 });
  function throwWeapon(caster, actionId, moveId) {
    if (pbRules && !bossFight && moveId === SCYTHE_THROW && SCYTHES.includes(Number(String(caster.speciesId).split('-').at(-1))))
      caster.weaponOut = { actionId, moveId, x: caster.x, y: caster.y, back: null };
  }
  function weaponComesBack(body, seconds) {
    emit({ type: 'WEAPON_BACK', actionId: body.weaponOut.actionId, casterId: body.id, team: body.team, moveId: body.weaponOut.moveId, seconds, x: body.x, y: body.y });
  }
  function recallWeapon(body) {
    const out = body?.weaponOut;
    if (!out) return false;
    for (const shot of state.projectiles) if (shot.actionId === out.actionId) shot.dead = true;
    weaponComesBack(body, WEAPON_BACK.least);
    body.weaponOut = null; body.burstShots = null;
    body.recovery = body.followThrough = body.playOut = 0;
    return true;
  }
  function tickWeapon(body) {
    const out = body.weaponOut;
    if (!out) return;
    if (body.hp <= 0) { body.weaponOut = null; return; }
    if (out.back === null) {
      const shot = state.projectiles.findLast(p => p.actionId === out.actionId && !p.dead);
      if (shot) { out.x = shot.x; out.y = shot.y; }
      else if (!body.burstShots) { out.back = clamp(distance(out.x, out.y, body.x, body.y) / WEAPON_BACK.speed, WEAPON_BACK.least, WEAPON_BACK.most); weaponComesBack(body, out.back); }
    } else if ((out.back -= DT) <= 0) { body.weaponOut = null; return; }
    body.recovery = Math.max(body.recovery ?? 0, DT * 2); body.followThrough = Math.max(body.followThrough ?? 0, DT * 2);
  }
  // PB_SUPPORT_EFFECTS_20261222: a locked-on body stands until the marked move has come; a confused one walks the wrong way.
  const gripped = (body) => (body.gripUntil ?? 0) > state.time;
  const held = (body) => (body.pinnedUntil ?? 0) > state.time || Boolean(body.regen) || gripped(body);
  const strays = (body) => (body.dazedUntil ?? 0) > state.time;
  // AI audit 2026-12-21: in 3v3 a fighter that is asleep, rooted (frozen) or staggered cannot side-step; the auto player
  // and the rival both read this (the rival used to dodge rooted, and both dodged asleep or staggered).
  const sidestepBlocked = (body) => (pbRules || relayMode) && Boolean(body && ((body.sleep ?? 0) > 0 || held(body) || (body.root ?? 0) > 0 || (body.hitstun ?? 0) > 0));
  const moveScale = (body) => ((body.root > 0 || (body.sleep ?? 0) > 0 || body.beam || held(body)) ? 0 : 1 - (body.slow ?? 0))
    * ((body.paralyze ?? 0) > 0 ? AILMENT_RULES.paralyzeMoveScale : 1)
    * (moveLocked(body) ? 0 : body.cast ? (body === player ? DATA_ARENA_ENERGY.playerCastMove : DATA_ARENA_ENERGY.rivalCastMove) : 1)
    * (relayArena?.speedScale(body) ?? 1) * (body.hitstun > 0 ? 0 : 1) * (relayMode ? speedStageMultiplier(body.spdStage ?? 0) : 1);

  function kitMoveIds(caster) { return caster.kit.moves; }

  // Trial (read from the reference's public engine 2026-11-30): a fighter picks its next move only while it has no
  // action of its own. The action is the whole performance (a dash, a combo, a slam, a dive, a held beam); a shot
  // that has left the body or a ground attack already set down does not hold it back.
  function moveInPlay(caster) {
    return Boolean(caster.metalBrace || caster.flurry || caster.backstab || caster.grabSlam || caster.tkSlam || caster.leapSlam || caster.burrow || caster.approach);
  }
  // Trial wait before the AI's next attack (same source): 22-70 ticks at 60 Hz scaled by aggression (1.3 - 0.5 here,
  // no per-fighter aggression yet), 1.45x slower in the fight's first 6 s, never under 14 ticks; the difficulty only
  // stretches or shortens it. Counted from the cast, so a long performance is its own wait.
  const TRIAL_WAIT_BY_DIFFICULTY = Object.freeze({ easy: 1.35, normal: 1, hard: 0.75 });
  // Owner 2026-12-01 (「他們的出招比較慢」): our fighters still cast about 30 times a minute; the wait is stretched 1.4x.
  const TRIAL_WAIT_PACE = 1.4;
  function trialAttackWait(difficulty = state.aiDifficulty) {
    const early = (state.tournament?.roundTime ?? 99) < 6 ? 1.45 : 1;
    const ticks = Math.max(14, (22 + random() * 48) * 0.8 * early) * (TRIAL_WAIT_BY_DIFFICULTY[difficulty] ?? 1);
    return ticks / 60 * TRIAL_WAIT_PACE;
  }
  // Trial move chains (連段, dataArenaChain.js). The attacker holds `chain` {count, tag, actionId, until, targetId,
  // linkActionId}; a launched body holds `air` {t, dur} and is drawn `airZ` px up; `chainImmuneUntil` stops a fresh
  // chain on a body that has just been through one.
  const chainActionMoves = new Map();
  const chainFoeOf = (body) => (body === player ? state.rivals[0] : player);
  /** 鎖定光圈 marks one partner: the player's body is shared by the three, so its seat counts too. */
  const markOf = (body) => (body === player ? `player:${state.relay?.active}` : body.id);
  const facesFoe = (move) => move.damage > 0 || !['NOVA', 'BARRIER', 'SLEEP_TALK'].includes(move.type) || Boolean(move.support?.range || move.encore || move.taunt || move.soundCone);
  /** The fighter's last move is still being shown: the next one waits for it, a link of a chain as well (Owner 2026-12-29
   *  「每招技能都要清楚的演出，而不是好像趕時間」). Gatekeeper fights keep the rule they were tuned with. */
  const inShow = (body) => pbRules && !bossFight && ((body.recovery ?? 0) > 0 || (body.playOut ?? 0) > 0);
  function chainCanLink(caster, moveId) {
    const c = caster?.chain;
    if (!pbRules || !c || state.time > c.until || c.count >= CHAIN_RULES.maxMoves || c.linkActionId != null) return false;
    const foe = chainFoeOf(caster);
    return Boolean(foe && foe.hp > 0 && foe.id === c.targetId && chainLinkTag(c.tag, moveId));
  }
  function chainStagger(target, tag, attacker, actionId) {
    if (target === player) tellSoon();
    // The next link comes when this move has been shown, so whoever it caught waits for it, a second at most.
    const show = inShow(attacker) ? Math.min(1, Math.max(attacker.recovery ?? 0, attacker.playOut ?? 0) + 0.12) : 0;
    target.hitstun = Math.max(target.hitstun ?? 0, CHAIN_RULES.stun, show);
    // A combo or a volley throws up with its last blow: until then its foe stands staggered and can still dash or guard its way out.
    const blows = attacker?.lunge?.comboHits?.length ?? 0;
    if (tag === 'LAUNCH' && !bossFight && blows > 1 && (attacker.lunge.combo?.i ?? 0) < blows - 1) return;
    if (tag === 'LAUNCH' && !bossFight && (attacker?.burstShots?.left > 0 || state.projectiles.filter(shot => shot.actionId === actionId && !shot.dead).length > 1)) return;
    if (tag === 'LAUNCH' && !target.air) {
      target.air = { t: 0, dur: Math.max(CHAIN_RULES.air, show && Math.min(1.2, show + 0.35)), extended: false }; // still up when the air chaser can leave
      if (target.remote) target.airGuessUntil = state.time + ARENA_NET.airGuessSeconds; // shown at once, kept if its device agrees
      interruptAction(target, "AIR_LAUNCH", true);
      emit({ type: 'AIR_LAUNCH', side: target === player ? 'player' : 'rival', x: target.x, y: target.y });
    } else if (tag === 'LAUNCH' && target.air && !target.air.relaunched) { target.air.t = Math.min(target.air.t, target.air.dur * 0.3, Math.max(0, target.air.dur - (show && show + 0.35))); target.air.relaunched = true; } // a multi-hit launcher's later hit keeps it up
    else if (tag === 'AIR' && target.air && !target.air.extended) { target.air.dur += CHAIN_RULES.juggle; target.air.extended = true; }
    if (target.air) target.hitstun = Math.max(target.hitstun, target.air.dur - target.air.t);
  }
  /** A landed, unguarded hit of `actionId` from `attacker` on `target`: start, carry on or link a chain. */
  function chainOnHit(attacker, target, actionId) {
    if (!pbRules || !attacker || !target || target.hp <= 0 || actionId == null) return;
    const moveId = chainActionMoves.get(actionId);
    if (!moveId) return;
    const c = attacker.chain;
    const airLeft = () => (target.air ? target.air.dur - target.air.t : 0);
    if (c && c.actionId === actionId) {
      chainStagger(target, c.tag, attacker, actionId);
      c.until = Math.max(c.until, state.time + CHAIN_RULES.window, state.time + airLeft());
      return;
    }
    if (c && c.linkActionId === actionId) {
      // A link that launches carries on as a launcher (its next link is an air chaser), whatever route it came by.
      const tag = chainStarterTag(moveId) === 'LAUNCH' ? 'LAUNCH' : chainLinkTag(c.tag, moveId) ?? c.tag;
      Object.assign(c, { tag, actionId, linkActionId: null, until: state.time + CHAIN_RULES.window });
      chainStagger(target, tag, attacker, actionId);
      c.until = Math.max(c.until, state.time + airLeft());
      return;
    }
    if (c || (target.chainImmuneUntil ?? 0) > state.time) return;
    const tag = chainStarterTag(moveId);
    if (!tag) return;
    attacker.chain = { count: 1, tag, actionId, linkActionId: null, until: state.time + CHAIN_RULES.window, targetId: target.id };
    // A landed starter halves what is left of the follow-ups' cooldowns, less half a second (a fighting-game cancel).
    for (const id of kitMoveIds(attacker)) if (id !== moveId && chainLinkTag(tag, id) && attacker.cooldowns[id] > 0)
      attacker.cooldowns[id] = Math.max(0, attacker.cooldowns[id] * CHAIN_RULES.cooldownKeep - CHAIN_RULES.cooldownCut);
    chainStagger(target, tag, attacker, actionId);
    attacker.chain.until = Math.max(attacker.chain.until, state.time + airLeft());
  }
  function endChain(body) {
    const c = body?.chain;
    if (!c) return;
    body.chain = null;
    const foe = chainFoeOf(body);
    if (foe && foe.id === c.targetId) foe.chainImmuneUntil = state.time + CHAIN_RULES.immune;
    if (c.count >= 2) emit({ type: 'CHAIN_END', side: body === player ? 'player' : 'rival', count: c.count });
  }
  /** Once per relay step (every rule set): a body that ends up inside a wall or open water is put back out.
   *  A dash, a claw combo or a push could carry a fighter into a pillar or the arena edge, where it could neither walk
   *  out nor see out (review 2026-11-30; Owner 2026-11-30: fighters stuck by the pitch-side fences). Put it on the
   *  nearest open cell. */
  function rescueFromWalls() {
    for (const body of [player, state.rivals[0]]) {
      if (!body || body.lunge) continue;
      const kind = movementKind(body), r = body.radius * 0.8;
      if (grid.blocksMoveAt(grid.cellOf(body.x), grid.cellOf(body.y), kind)) {
        const safe = grid.nearestSafeCell(body.x, body.y);
        if (safe) { body.x = safe.x; body.y = safe.y; body.kbx = body.kby = 0; }
        continue;
      }
      // The centre is on open ground but the body overlaps a wall (squeezed there by the other fighter or a push):
      // walking refuses every step that still overlaps, so it could not move at all. Slide it out by the shortest
      // clear offset (2 px steps, 16 directions, up to one cell).
      if (!blocked(body.x, body.y, r, kind)) continue;
      out: for (let d = 2; d <= cell; d += 2) for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, nx = body.x + Math.cos(a) * d, ny = body.y + Math.sin(a) * d;
        if (!blocked(nx, ny, r, kind)) { body.x = nx; body.y = ny; break out; }
      }
    }
  }
  /** Once per step: chains time out, launched bodies fall and land. */
  function tickChains() {
    for (const body of [player, state.rivals[0]]) {
      if (!body) continue;
      // A chain lasts while its current move is still being performed (a multi-hit's later hits), then its window.
      const performing = body.chain && [body.cast?.actionId, body.lunge?.actionId, body.beam?.actionId].includes(body.chain.actionId);
      if (body.chain && performing && state.time > body.chain.until) body.chain.until = state.time + DT;
      if (body.chain && inShow(body) && body.action?.id === body.chain.actionId) body.chain.until = Math.max(body.chain.until, state.time + 0.4); // room to link once it is over
      if (body.chain && (state.time > body.chain.until || body.hp <= 0 || (chainFoeOf(body)?.hp ?? 0) <= 0)) endChain(body);
      if (body.air) {
        body.air.t += DT;
        const k = Math.min(1, body.air.t / body.air.dur);
        body.airZ = 4 * 78 * k * (1 - k);
        if (k >= 1 || body.hp <= 0) {
          body.air = null; body.airZ = 0; body.hitstun = Math.max(body.hitstun ?? 0, 0.12);
          emit({ type: 'AIR_LAND', side: body === player ? 'player' : 'rival', x: body.x, y: body.y });
        }
      }
    }
  }
  /** The next move on the chain route that is ready and reaches the foe, or null. The AI keeps to its personality's moves; the key a hand player is shown may be `any`. */
  function chainLinkChoice(body, any = false) {
    const c = body?.chain, foe = chainFoeOf(body);
    if (!c || !foe || body.cast || body.lunge || body.beam) return null;
    const d = distance(body.x, body.y, foe.x, foe.y);
    let best = null;
    // ARENA_PERSONALITY_20261201: the AI links only moves its personality will use (任性's favourites, 悠閒's TP rule).
    const willing = new Set(personaMoves(body));
    kitMoveIds(body).forEach((id, slot) => {
      if (!(any || willing.has(id)) || !chainCanLink(body, id) || !(pbRules && !any ? personaCanCast(body, id) : canCast(body, id, false, any))) return;
      const move = moveFor(id);
      if (!move || d > Math.max(90, computeMoveReach(move))) return;
      // Prefer a link that can be linked again (a third move is still to come) over one that ends the chain.
      const nextTag = chainStarterTag(id) === 'LAUNCH' ? 'LAUNCH' : chainLinkTag(c.tag, id);
      const goesOn = c.count + 1 < CHAIN_RULES.maxMoves && kitMoveIds(body).some((other) => other !== id && chainLinkTag(nextTag, other));
      const value = (move.damage ?? 0) * (goesOn ? 1.6 : 1);
      if (!best || value > best.value) best = { id, slot, value };
    });
    return best;
  }
  // AI plan (trial): a chain starter whose follow-up on the route is ready (or nearly) is worth more; a follow-up is
  // worth less on its own while its starter is ready, so it is kept for the chain.
  function chainPlanBonus(body, moveId) {
    if (!pbRules) return 1;
    const ids = kitMoveIds(body);
    const ready = (id) => (body.cooldowns[id] ?? 0) < 1.2 && body.energy >= (moveFor(id)?.energy ?? 0);
    const tag = chainStarterTag(moveId);
    if (tag && ids.some((other) => other !== moveId && chainLinkTag(tag, other) && ready(other))) return 1.6;
    const soon = (id) => (body.cooldowns[id] ?? 0) < 1.5 && body.energy >= (moveFor(id)?.energy ?? 0);
    if (ids.some((other) => other !== moveId && soon(other) && chainLinkTag(chainStarterTag(other), moveId))) return 0.6;
    return 1;
  }
  function slashFollowup(caster, moveId) {
    const link = caster.slashLink;
    if (!link || moveId !== 'pb-192' || state.time > link.until || caster.recall || caster.hitstun > 0) return null;
    const foe = chainFoeOf(caster);
    return foe?.id === link.targetId && foe.hp > 0 ? link : null;
  }
  function remainingCooldown(caster, moveId) {
    return slashFollowup(caster, moveId) ? 0 : caster.cooldowns[moveId] ?? 0;
  }
  const soundArts = new Set(['pb-026','pb-030','pb-035','pb-036','pb-141','pb-177','pb-198','pb-254','pb-284']);
  function fateBondReserve(caster) {
    const own = caster === player;
    const party = own ? state.relay?.team : state.relay?.rivals;
    const active = own ? state.relay?.active : state.relay?.enemyIndex;
    return party?.some((body, i) => i !== active && body.hp > 0);
  }
  /** A support move with nothing left to give is refused before it costs energy. */
  function supportSpent(caster, support) {
    if (!support) return false;
    return Boolean((support.wish && !fateBondReserve(caster)) || (support.rest && caster.restUsed)
      || (support.regenShare && (caster.healsUsed ?? 0) >= TACTICAL_CAPS.healsPerBattle)
      || (support.decoy && (caster.decoyUsed || caster.decoy || caster.hp <= Math.ceil(caster.maxHp * 0.35))));
  }
  /** Gone for this battle (not merely "not now"). */
  const supportGone = (caster, moveId) => {
    const support = relayMode ? PB_MOVE_TUNING[moveId]?.support : null;
    return Boolean(support && ((support.rest && caster.restUsed) || (support.regenShare && (caster.healsUsed ?? 0) >= TACTICAL_CAPS.healsPerBattle) || (support.decoy && caster.decoyUsed)));
  };
  function artRestricted(caster, moveId) {
    if (relayMode && moveId === 'pb-053' && !fateBondReserve(caster)) return true;
    if (relayMode && supportSpent(caster, PB_MOVE_TUNING[moveId]?.support)) return true;
    // A lock on a move that is refused itself (used up, taunted out of it, silenced) would leave no move at all: it does not hold for as long.
    // Only read here, never ended: the HUD asks this too, and looking at a fight must not change it.
    const locked = caster.encoreLock?.moveId;
    const lockHolds = locked && !((relayMode && (supportSpent(caster, PB_MOVE_TUNING[locked]?.support) || (locked === 'pb-053' && !fateBondReserve(caster)))) ||
      (caster.tauntTurns > 0 && pb324Move(locked)?.category === 'status') || (caster.silencedUntil > state.time && soundArts.has(locked)));
    return pbRules && ((lockHolds && locked !== moveId) ||
      (caster.tauntTurns > 0 && pb324Move(moveId)?.category === 'status') ||
      (caster.silencedUntil > state.time && soundArts.has(moveId)));
  }
  function canCast(caster, moveId, fromSleepTalk = false, early = false) {
    const move = moveFor(moveId);
    if (!move || caster.cast || caster.lunge || caster.beam || ((caster.sleep ?? 0) > 0 && !(pbRules && (move.sleepTalk || fromSleepTalk))) || (relayMode && (caster.regen || (caster.root > 0 && !(move.selfThaw && caster.frozenByIce)) || (inShow(caster) ? !early && !slashFollowup(caster, moveId) : caster.recovery > 0 && !chainCanLink(caster, moveId) && !slashFollowup(caster, moveId))))) return false;
    if (pbRules && (moveInPlay(caster) || caster.homeRun || caster.air || gripped(caster))) return false;
    if (artRestricted(caster, moveId) || remainingCooldown(caster, moveId) > 0) return false;
    return fromSleepTalk || caster.energy >= (move.energy ?? 0);
  }

  /** Begin a cast: spend energy, start the cooldown, show the windup telegraph. */
  function beginCast(caster, moveId, aimX, aimY, { ultimate = false, fromSleepTalk = false, net = null } = {}) {
    let move = moveFor(moveId, ultimate);
    const meter = ultimate && isOwnSpecial(moveId) ? meterOf(caster) : null;
    if (!net && meter && meter.gauge < TEAM_METER.full) return false;
    if (!net && (artRestricted(caster, moveId) || (!ultimate && !canCast(caster, moveId, fromSleepTalk)))) return false;
    if (!net && ultimate && (caster.cast || caster.lunge || inShow(caster) || (relayMode && (caster.recovery > 0 || caster.energy < move.energy || (caster.cooldowns[moveId] ?? 0) > 0)))) return false;
    // Trial: the power move obeys the same rules as any move - not while another is being performed, not while
    // running home, not in the air, not under hit-stun or a beam (review 2026-11-30: it slipped past them all).
    if (!net && ultimate && pbRules && (caster.beam || moveInPlay(caster) || caster.homeRun || caster.air || (caster.hitstun ?? 0) > 0)) return false;
    // AI audit 2026-12-21: ...nor asleep or rooted, which an ordinary move already obeys (canCast); the rival's power move
    // used to start in both.
    if (!net && ultimate && pbRules && (((caster.sleep ?? 0) > 0 && !move.sleepTalk) || caster.regen || (caster.root > 0 && !(move.selfThaw && caster.frozenByIce)))) return false;
    if (!net && relayMode && strays(caster)) {
      // Confused: the move goes off to one side of where it was meant (never a cast the ground refuses).
      const off = Math.atan2(aimY - caster.y, aimX - caster.x) + (random() < 0.5 ? -0.6 : 0.6), far = distance(caster.x, caster.y, aimX, aimY);
      const x = caster.x + Math.cos(off) * far, y = caster.y + Math.sin(off) * far;
      if (move.type !== 'ZONE' || hasSight(caster.x, caster.y, x, y)) { aimX = x; aimY = y; }
    }
    const angle = Math.atan2(aimY - caster.y, aimX - caster.x);
    const range = move.range ?? move.distance ?? 0;
    const reach = Math.min(range || Infinity, distance(aimX, aimY, caster.x, caster.y));
    const targetX = move.type === "ZONE" ? caster.x + Math.cos(angle) * Math.min(reach, range) : aimX;
    const targetY = move.type === "ZONE" ? caster.y + Math.sin(angle) * Math.min(reach, range) : aimY;
    if (!net && relayMode && move.type === 'ZONE' && !hasSight(caster.x, caster.y, targetX, targetY)) return false;
    if (move.selfThaw && caster.root > 0 && caster.frozenByIce) {
      caster.root = 0;
      caster.frozenByIce = false;
      emit({ type:'STATUS_CLEARED', status:'FREEZE', by:moveId, x:caster.x, y:caster.y });
    }
    if (pbRules && (move.chainCuts || caster.lastCut)) {
      const chain = net ? Math.max(0, net.cut - 1) : move.chainCuts && caster.lastCut?.until >= state.time ? caster.lastCut.level : 0;
      caster.lastCut = null; // A miss, guard or intervening move breaks the sequence.
      if (move.chainCuts) {
        const count = 2 + Math.min(chain, 2);
        move = { ...move, cutLevel: count - 1, comboHits: Array.from({length:count}, (_, i) => ({
          dt:0.13, share:1/count, knock:i === count - 1 ? 22 : 0
        })) };
      }
    }
    if (meter) spendMeter(caster);
    if (ultimate && !relayMode) caster.ult = 0;
    else if (!net) {
      if (!fromSleepTalk) {
        caster.energy -= move.energy ?? 0;
        if(!relayMode||(move.energy??0)>0)caster.energySpentAt = state.time;
      }
      // A burst 時輪 bloodline shortens its cooldowns (awakening raising, 2026-11-02).
      const castBurst = relayMode && caster === player ? burstOfBody(player) : null;
      const scale = caster === player ? stat.cooldownScale * (resonant('IRON') ? TAXONOMY_RESONANCE.IRON.cooldownPercent / 100 : 1)
        * (castBurst?.phase === 'BURST' ? castBurst.cooldownScale / (castBurst.overLimit ? 1 + OVER_LIMIT_RULES.speedBonus : 1) : 1)
        : rivalResonant('IRON') ? TAXONOMY_RESONANCE.IRON.cooldownPercent / 100 : 1;
      const barrierPenalty = relayMode && move.type === "BARRIER" ? (caster.barrierStreak ?? 0) * GUARD_RULES.barrierEscalateStep : 0;
      if (relayMode && move.type === "BARRIER") caster.barrierStreak = Math.min(GUARD_RULES.maxBarrierEscalate, (caster.barrierStreak ?? 0) + 1);
      caster.cooldowns[moveId] = (move.cooldown ?? 0) * scale + barrierPenalty;
    }
    if (!net && pbRules && move.dreamSiphon && !(chainFoeOf(caster)?.sleep > 0)) {
      caster.lastCastAt = state.time;
      if (caster === player) state.stats.movesCast++;
      emit({type:'DREAM_UNAVAILABLE',moveId,casterId:caster.id,team:caster.team});
      return true;
    }
    if (pbRules && move.sleepTalk) {
      emit({type:'SLEEP_TALK_CALLED',moveId,casterId:caster.id,team:caster.team,asleep:caster.sleep>0,x:caster.x,y:caster.y});
      if (!net && !(caster.sleep > 0)) {
        caster.lastCastAt = state.time;
        if (caster === player) state.stats.movesCast++;
        return true;
      }
    }
    if (!net && move.ambush) {
      const foe = chainFoeOf(caster);
      const attack = foe?.cast ?? foe?.lunge ?? foe?.beam ?? (foe?.recovery > 0 ? foe.action : null);
      if (!attack || !foe.active && foe !== player || foe.hp <= 0 || pb324Move(attack.moveId)?.category === 'status') {
        caster.lastCastAt = state.time;
        emit({ type: 'AMBUSH_FAILED', moveId, x: caster.x, y: caster.y });
        return true;
      }
    }
    if (move.electroBall) {
      // The reference shows two separate throws. Alternate their appearance independently of power.
      const gold = net ? net.gold : caster.nextElectroGold === true;
      caster.nextElectroGold = !gold;
      move = { ...move, gold, windup: gold ? 0.50 : 1, speed: gold ? 665 : 480, radius: gold ? 16 : 12 };
    }
    const secondSlash = net ? net.slash : !ultimate && slashFollowup(caster, moveId);
    caster.slashLink = null;
    if (secondSlash) caster.recovery = 0;
    const linking = pbRules && !ultimate && (net ? net.linking && Boolean(caster.chain) : chainCanLink(caster, moveId));
    caster.lastCastAt = state.time;
    // A chain link flows straight on with the move's own quick windup; only a fresh cast charges the long one.
    const rawCastWindup = net ? net.windup : secondSlash ? 0.12 : linking ? Math.min(move.windup ?? 0, baseMoveFor(moveId)?.windup ?? move.windup ?? 0) : move.windup ?? 0;
    const castWindup = net ? rawCastWindup : brawlerCastWindup(move, rawCastWindup, { relayMode, linking, secondSlash });
    const hurtBeforeCast = move.hurtBeforeCast && state.time - (caster.lastStruckAt ?? -Infinity) <= move.hurtBeforeCast;
    const armour = pbRules && !bossFight && !ultimate && !linking && !secondSlash && castWindup >= ARMOUR.windup - 1e-6 && chargeDamage(move) >= ARMOUR.damage;
    caster.cast = { hurtBeforeCast, armour, actionId: nextActionId++, moveId, move, t: 0, windup: castWindup, secondSlash, angle, aimX: targetX, aimY: targetY, ultimate };
    if (caster === player && remote) remote.casts.note(0, caster.cast.actionId);
    reactions?.begun(caster, moveId, caster.cast.actionId);
    if (caster === player && remote) tell('c', moveId, Math.round(targetX), Math.round(targetY), (ultimate ? 1 : 0) | (fromSleepTalk ? 2 : 0) | (linking ? 4 : 0) | (move.gold ? 8 : 0),
      Math.round(castWindup * 1000) / 1000, Math.round(caster.x), Math.round(caster.y), move.cutLevel ?? 0, ...(secondSlash ? [secondSlash.dx, secondSlash.dy] : []));
    // Online the caster's next report already carries its new HP: what it gained is told from what it had as it began.
    if (net && move.support) caster.hpAtCast = caster.hp;
    if (move.phaseDuringCast) caster.invulnerable = Math.max(caster.invulnerable ?? 0, castWindup);
    if (relayMode && caster.lockOnUntil > state.time && facesFoe(move) && (move.energy ?? 0) > 0) {
      // The marked attack: from its windup until it has come, the foe can neither walk nor dash (a guard still blocks it).
      const foe = chainFoeOf(caster);
      caster.lockOnUntil = 0;
      if (foe?.hp > 0 && !foe.zoneBoss && caster.lockOnMark === markOf(foe)) {
        foe.pinnedBy = caster.cast.actionId;
        foe.pinnedUntil = state.time + Math.min(1.8, castWindup + trialPlayOut(move, caster, targetX, targetY, ultimate) + 0.1);
        emit({ type: 'LOCK_ON', holding: true, moveId, actionId: caster.cast.actionId, targetId: foe.id, x: foe.x, y: foe.y });
      }
    }
    if (pbRules) {
      chainActionMoves.set(caster.cast.actionId, moveId);
      if (chainActionMoves.size > 256) chainActionMoves.delete(chainActionMoves.keys().next().value);
      if (linking) {
        const c = caster.chain;
        c.count++; c.linkActionId = caster.cast.actionId; caster.recovery = 0;
        // The link has until its own hit lands (windup plus travel) to keep the chain going.
        c.until = Math.max(c.until, state.time + castWindup + 0.7);
        emit({ type: 'CHAIN', side: caster === player ? 'player' : 'rival', count: c.count, moveId, x: caster.x, y: caster.y });
      }
    }
    if (relayMode && move.counterGuard) caster.counterTimer = Math.max(caster.counterTimer ?? 0, move.counterGuard);
    caster.facing = Math.cos(angle) >= 0 ? 1 : -1;
    if (relayMode) {
      caster.facing8 = relayFacing8(angle);
      caster.action = { id: caster.cast.actionId, moveId, startedAt: state.time, releasedAt: null, windup: castWindup, recovery: move.recovery, angle, ultimate: Boolean(ultimate) };
    }
    if (caster === player && !fromSleepTalk) { state.stats.movesCast++; if (ultimate) state.stats.ultimates++; }
    const telegraph = { owner: `cast:${caster.id}`, actionId:caster.cast.actionId, team: caster.team, moveId, duration: Math.max(0.12, castWindup), follow: null };
    if (move.type === "BOLT" || move.type === "WAVE") addTelegraph({ ...telegraph, kind: "LINE", x: caster.x, y: caster.y, angle, length: move.range, width: move.radius * 2 });
    else if (move.type === "SPREAD" || move.type === "LANCE") addTelegraph({ ...telegraph, kind: "CONE", x: caster.x, y: caster.y, angle, spread: move.spread, length: Math.min(move.range, 520), count: move.count });
    else if (move.type === "LUNGE") addTelegraph({ ...telegraph, kind: "LINE", x: caster.x, y: caster.y, angle, length: move.distance, width: move.width });
    else if (move.type === "ZONE") addTelegraph({ ...telegraph, kind: "CIRCLE", x: targetX, y: targetY, radius: move.radius, danger: caster.team !== "player" });
    else if (move.type === "NOVA" && !move.refreshAilments) addTelegraph({ ...telegraph, kind: "CIRCLE", x: caster.x, y: caster.y, radius: move.radius, danger: caster.team !== "player" });
    // Publish the same footprint that produced the live warning. This is presentation metadata only.
    const warning = relayFieldControls ? state.telegraphs.find(g => g.actionId === caster.cast.actionId) : null;
    const areaRadius = warning?.kind === 'CIRCLE' && !move.selfBuff && !move.selfHeal && !move.magnetRiseSeconds && !move.clearHazards ? warning.radius : 0;
    const fanWidth = warning?.kind === 'CONE' ? warning.length * Math.sin(Math.min(Math.PI / 2, Math.abs(warning.spread ?? 0))) : 0;
    const lineWidth = warning?.kind === 'LINE' ? warning.width / 2 : 0;
    const broad = Math.max(areaRadius, fanWidth, lineWidth) >= grid.map.cell * 3;
    const framing = broad && !move.groundWave ? { ...warning, extent: Math.max(areaRadius, fanWidth, lineWidth) } : null;
    emit({ type: ultimate ? "ULT_CAST" : "CAST", framing, performance: relayFieldControls && ultimate, actionId: caster.cast.actionId, casterId: caster.id, team: caster.team, moveId, moveType: move.type, windup: castWindup, recovery: move.recovery, x: caster.x, y: caster.y, angle,
      ...(pbRules ? { lockOn: lockOnKind(moveId, move) } : {}) });
    // PB-Rank Wave 1: emit structured ground telegraph event for baked 00GameDevs circle/sector/rect indicators!
    if (v2Mode && !move.sleepTalk && (move.energy ?? 0) > 0 && (move.windup ?? 0) >= 0.14) {
      const v2Spec = resolveMoveSpecV2(moveId, move);
      if (v2Spec.telegraphShape && v2Spec.telegraphShape !== "none") {
        const atTarget = v2Spec.telegraphShape === "circle" && (move.type === "ZONE" || ["METEOR_RAIN", "VORTEX_PULL", "TELEKINESIS_SLAM", "LEAP_SLAM"].includes(v2Spec.v2Archetype));
        emit({
          type: "CAST_TELEGRAPH", actionId: caster.cast.actionId, casterId: caster.id, team: caster.team,
          moveId, shape: v2Spec.telegraphShape,
          x: atTarget ? targetX : caster.x, y: atTarget ? targetY : caster.y,
          angle, radius: v2Spec.combatRadius, range: v2Spec.combatRange, windup: move.windup, ultimate
        });
      }
    }
    if (relayFieldControls && relayMode && ultimate) {
      caster.cast.windup = Math.max(0.18, castWindup);
      caster.action.windup = caster.cast.windup;
      beginRelayPerformance({ kind: 'POWER', side: caster === player ? 'player' : 'rival', actionId: caster.cast.actionId,
        moveId, x: caster.x, y: caster.y, framing: broad || move.thunderCloud ? 'AREA' : move.type === 'LUNGE' ? 'TRAVEL' : 'SINGLE',
        duration: RELAY_POWER_HOLD_SECONDS, ...(move.ownSpecial ? { show: { x: targetX, y: targetY } } : {}) });
    } else if (caster.cast.windup <= 0) finishCast(caster);
    return true;
  }

  function updateCast(caster) {
    if (caster.burstShots) {
      const bs = caster.burstShots;
      if (caster.hp <= 0 || (caster.hitstun ?? 0) > 0) { caster.burstShots = null; }
      else {
        bs.timer -= DT;
        if (bs.timer <= 0) {
          // burstShots.marks: each shot carries its index so its contact reads as hit N of a multi-hit blow (last = final).
          shootBolt(caster, bs.move, bs.angle, bs.move.burstShots?.marks ? { ...bs.extra, burstIndex: bs.sent, burstCount: bs.sent + bs.left } : bs.extra);
          caster.burstPulse = { at: state.time, dur: 0.22 };
          if (relayMode) { caster.recovery = Math.max(caster.recovery ?? 0, 0.22); caster.followThrough = Math.max(caster.followThrough ?? 0, 0.22); }
          emit({ type: "CAST_RELEASE", actionId: bs.extra.actionId, casterId: caster.id, team: caster.team, moveId: bs.extra.moveId, moveType: bs.move.type, x: caster.x, y: caster.y, angle: bs.angle, burstIndex: bs.sent });
          bs.sent++;
          bs.left--;
          if (bs.left <= 0) caster.burstShots = null;
          else bs.timer = Math.max(bs.move.burstShots.minInterval ?? 0.06, bs.dts?.[bs.sent - 1] ?? bs.dt);
        }
      }
    }
    if (!caster.cast) return;
    if (caster.hitstun > 0) return; // RELAY: a staggered windup waits (hitstun is only set in RELAY)
    if (state.relay?.performance?.cues.some(c => c.kind === 'POWER' && c.actionId === caster.cast.actionId)) return;
    caster.cast.t += DT;
    if (caster.cast.t >= caster.cast.windup) finishCast(caster);
  }

  // Trial: moves that follow their target say so at the windup. "teleport" (vanish and strike from behind; a guard
  // still blocks it), "homing" (a shot that turns after you; a dash goes through it), "rush" (runs at you, then grabs).
  function lockOnKind(moveId, move) {
    if (!v2Mode || !move) return null;
    const a = resolveMoveSpecV2(moveId, move).v2Archetype;
    if (a === "SHADOW_BACKSTAB" && move.type !== "BOLT") return "teleport";
    if (a === "GRAB_SLAM" && move.type !== "BOLT" && !move.telekinesisSlam) return "rush";
    if (a === "HOMING_ORB" && move.type === "BOLT" && !move.noHoming) return "homing";
    return null;
  }
  function shootBolt(caster, move, angle, extra = {}) {
    const team = caster.team;
    const hostileKind = move.shard ? "SHARD" : move.type === "WAVE" ? "WAVE" : move.onTerrain === "IGNITE" ? "EMBER" : "RBOLT";
    const damageScale = (caster === player ? stat.skillDamage : caster.damageScale ?? 1);
    if (extra.fanFocus) {
      const lane = extra.burstIndex % 5 - 2;
      const bank = [-0.55,0.55,-0.25][Math.floor(extra.burstIndex / 5) % 3];
      extra = {...extra,fanSpread:move.burstShots.fanLanes?.[extra.burstIndex] ?? (lane + bank)*move.burstShots.fanWidth};
    }
    const boltSpeed = brawlerProjectileSpeed(move, { relayMode, chainActive: Boolean(caster.chain?.count > 1) });
    const shot = spawnProjectile({ casterId: caster.id, kind: team === "player" ? "PBOLT" : hostileKind, owner: team === "player" ? "player" : "rival", moveId: Object.keys(DATA_ARENA_MOVES).find((key) => DATA_ARENA_MOVES[key] === move),
      x: caster.x + Math.cos(angle) * (caster.radius + 8), y: caster.y + Math.sin(angle) * (caster.radius + 8),
      vx: Math.cos(angle) * boltSpeed, vy: Math.sin(angle) * boltSpeed, radius: move.radius, damage: move.damage * damageScale * (extra.damageBonus ?? 1),
      ...(move.electroBall ? {gold: move.gold} : {}), range: move.range, travelled: 0, pierce: move.pierce ?? 0, hits: new Set(), onHit: move.onHit ?? null, onTerrain: move.onTerrain ?? null,
      knockback: move.knockback ?? 0, hp: move.shard ?? 0, element: move.onTerrain ?? null, ...extra });
    reactions?.launched(shot, caster);
    return shot;
  }

  /** Raise a physical elemental barrier wall right in front of the caster to block shots & movement. */
  function spawnShieldWall(caster, angle, moveId, arenaElement) {
    if (!relayMode) return null;
    const elem = arenaElement ?? coverElement(caster, moveId) ?? "physical";
    const material = elem === "frost" ? "ICE"
      : elem === "nature" ? "WOOD"
        : elem === "earth" ? "STONE"
          : elem === "fire" ? "BASALT"
            : (elem === "light" || elem === "water" || elem === "shadow") ? "CRYSTAL"
              : "METAL";
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const px = -dy, py = dx;
    const candidates = [
      [caster.x + dx * 68, caster.y + dy * 68],
      [caster.x + dx * 88, caster.y + dy * 88],
      [caster.x + dx * 64 + px * 52, caster.y + dy * 64 + py * 52],
      [caster.x + dx * 64 - px * 52, caster.y + dy * 64 - py * 52]
    ];
    const bodies = [player, ...(state.rivals ?? []).filter((r) => r.active && r.hp > 0)];
    for (const [wx, wy] of candidates) {
      const c = grid.cellOf(wx), r = grid.cellOf(wy);
      const cx = (c + 0.5) * grid.cell, cy = (r + 0.5) * grid.cell;
      if (bodies.some((b) => distance(b.x, b.y, cx, cy) < b.radius + 26)) continue;
      const before = events.length;
      const prop = grid.spawnTemporaryProp({ col: c, row: r, material, element: elem, owner: caster.id, hp: 135, ttl: 8.5, maxPerOwner: 2, events });
      if (prop) {
        prop.angle = angle;
        for (let k = before; k < events.length; k++) { events[k].t = state.time; events[k].angle = angle; }
        return prop;
      }
    }
    return null;
  }

  // Owner 2026-12-01 (PB pace: 「放了以後，招式快結束才會下一招」): after a release the fighter waits until most of
  // the move has played out -- a shot 80 % of the way to its mark, a ground attack until it is about to go off --
  // before it may start another (a chain link still may). At least 0.35 s, never more than 1.2 s (1.6 s for a power
  // move).
  const TRIAL_PLAY_OUT = 1, TRIAL_PLAY_MIN = 0.35;
  function trialPlayOut(move, caster, aimX, aimY, ultimate) {
    let t = 0;
    if (move.type === "ZONE") t = (move.delay ?? 0.5) + 0.1;
    else if (move.type === "NOVA") t = 0.35;
    else if (move.type === "BLINK") t = 0.2;
    else if (move.speed > 0) {
      const effSpeed = move.type === "LUNGE"
        ? brawlerLungeSpeed(move, { relayMode })
        : brawlerProjectileSpeed(move, { relayMode, chainActive: Boolean(caster.chain?.count > 1) });
      const reach = Math.min(move.range ?? 460, distance(caster.x, caster.y, aimX ?? caster.x, aimY ?? caster.y) || (move.range ?? 460));
      t = reach / effSpeed + Math.max(0, (move.count ?? 1) - 1) * (move.interval ?? 0.08);
    }
    return Math.min(ultimate ? 1.6 : 1.2, Math.max(TRIAL_PLAY_MIN, t * TRIAL_PLAY_OUT));
  }
  // PB_SUPPORT_EFFECTS_20261222: what the moves without damage do (numbers in PB_MOVE_TUNING `support`). Online each
  // device settles its own fighter: a `remote` body's HP and ailments come with its next report, so they are left alone.
  function releaseSupport(caster, moveId, support, actionId) {
    const own = caster === player, side = own ? 'player' : 'rival', enemySide = own ? 'rival' : 'player';
    const say = (type, body, more = {}) => emit({ type, moveId, actionId, casterId: caster.id, x: body.x, y: body.y, ...more });
    tellSoon();
    if (support.weather) {
      state.weather = { kind: support.weather, moveId, remaining: WEATHER_RULES.duration, tickTimer: WEATHER_RULES.chipInterval };
      say('WEATHER_START', caster, { side, kind: support.weather, duration: WEATHER_RULES.duration });
    }
    if (support.heal && (caster.healsUsed ?? 0) < TACTICAL_CAPS.healsPerBattle) {
      caster.healsUsed = (caster.healsUsed ?? 0) + 1;
      supportHeal(caster, support.heal, moveId, caster.remote ? caster.hpAtCast : caster.hp);
    }
    if (support.trap) {
      const layers = state.hazards[enemySide] ?? 0, foe = chainFoeOf(caster);
      if (foe?.zoneBoss) return say('SUPPORT_FAILED', foe, { immune: true }); // it never switches
      if (layers >= TACTICAL_CAPS.maxHazardLayers) return say('SUPPORT_FAILED', caster);
      state.hazards[enemySide] = layers + 1;
      say('HAZARD_PLACED', foe?.hp > 0 ? foe : caster, { side, enemySide, layers: layers + 1 });
    }
    if (support.rest) {
      caster.restUsed = true;
      cleanseRecoveryStatus(caster);
      caster.pbVenom = null;
      supportHeal(caster, 1, moveId, caster.remote ? caster.hpAtCast : caster.hp);
      if (!caster.remote) {
        caster.ccImmune = 0; caster.approach = null; caster.sleep = support.rest; caster.restUntil = state.time + support.rest;
        say('STATUS', caster, { status: 'SLEEP', stacks: 1, target: own ? 'PLAYER' : 'HOSTILE' });
      }
    }
    if (support.regenShare) {
      caster.healsUsed = (caster.healsUsed ?? 0) + 1;
      // Its own roots, not the foe's ice: while they feed it, it stands still without the frozen look (see `held`).
      caster.regen = { moveId, share: support.regenShare, left: Math.round(support.regenSeconds), next: state.time + 1 };
    }
    if (support.lockOn) {
      const foe = chainFoeOf(caster);
      if (!(foe?.hp > 0)) return say('SUPPORT_FAILED', caster);
      if (foe.zoneBoss) return say('SUPPORT_FAILED', foe, { immune: true });
      caster.lockOnUntil = state.time + support.lockOn; caster.lockOnMark = markOf(foe);
      say('LOCK_ON', foe, { targetId: foe.id });
    }
    if (support.decoy) {
      if (!caster.remote) {
        const cost = Math.max(1, Math.round(caster.maxHp * TACTICAL_CAPS.decoyHpShare));
        caster.hp = Math.max(1, caster.hp - cost);
        caster.decoyUsed = true;
        caster.decoy = { hp: cost, maxHp: cost };
      }
      say('DECOY_SPAWN', caster, { side });
    }
    if (support.wish) {
      say('WISH_LEFT', caster, { side });
      if (caster.remote) return; // its own device reports the fall
      (state.relay.wish ??= {})[side] = moveId;
      caster.hp = 0;
      if (own) finishPlayerDown(); else finishRivalDown(caster);
    }
    if (support.range) {
      const foe = chainFoeOf(caster);
      // Online the one it is aimed at decides whether the split takes hold (it alone knows its dodge) and tells both shares.
      if (support.shareHp && foe?.remote) { state.relay.shareWait = { until: state.time + 3, seat: state.relay.active }; return; }
      // Out of reach, behind cover, mid-dash, behind a guard, a dome or a decoy: nothing takes hold.
      const open = foe && foe.hp > 0 && !foe.recall && !(foe.guardTimer > 0) && !(foe.barrier > 0) && !(foe.decoy?.hp > 0) && !(foe.invulnerable > 0) &&
        distance(caster.x, caster.y, foe.x, foe.y) <= support.range && hasSight(caster.x, caster.y, foe.x, foe.y);
      if (!open) { if (support.shareHp && caster.remote) tell('v', 0, 0); return say('SUPPORT_FAILED', caster); }
      if (foe.zoneBoss) return say('SUPPORT_FAILED', foe, { immune: true });
      if (support.sleep) {
        if (foe.ccImmune > 0) return say('SUPPORT_FAILED', foe);
        applyStatus(foe, { sleep: support.sleep }, actionId);
      }
      if (support.confuse) {
        foe.dazedUntil = foe.confusedUntil = state.time + support.confuse;
        foe.confuseAction = actionId;
        say('SPECTRAL_CONFUSED', foe, { targetId: foe.id });
      }
      if (support.foeAttack) {
        if ((foe.atkStage ?? 0) <= -2) return say('SUPPORT_FAILED', foe);
        if (!foe.remote) applyStatDelta(foe, { atk: support.foeAttack });
        say('CONTACT_ATTACK_FELL', foe, { stage: foe.atkStage });
      }
      if (support.shareHp) {
        const half = Math.max(1, Math.round((caster.hp + foe.hp) / 2)), changes = [caster, foe].map((body) => Math.round(Math.min(body.maxHp, half) - body.hp));
        if (caster.remote) tell('v', ...changes);
        [caster, foe].forEach((body, i) => shareOut(body, changes[i], moveId, actionId));
      }
    }
  }
  function shareOut(body, change, moveId, actionId = null) {
    if (body === player && change < 0) state.stats.damageTaken -= change;
    if (!body.remote) body.hp = clamp(body.hp + change, 1, body.maxHp);
    emit({ type: 'HP_SHARED', moveId, actionId, x: body.x, y: body.y, change });
  }
  function supportHeal(body, share, moveId, had = body.hp) {
    const amount = Math.max(0, Math.round(Math.min(body.maxHp - had, body.maxHp * share)));
    if (!body.remote) body.hp = Math.min(body.maxHp, body.hp + amount);
    if (body === player) tellSoon();
    emit({ type: 'SUPPORT_HEAL', side: body === player ? 'player' : 'rival', moveId, amount, x: body.x, y: body.y });
  }
  function tickRegen(body) {
    if (body.hp <= 0) { body.regen = null; return; }
    if (state.time < body.regen.next) return;
    supportHeal(body, body.regen.share, body.regen.moveId);
    body.regen.next += 1;
    if (--body.regen.left <= 0) body.regen = null;
  }
  /** 治癒祈願: whoever comes in after the one that gave itself up starts whole. */
  function grantWish(body, side) {
    const moveId = state.relay?.wish?.[side];
    if (!moveId) return;
    state.relay.wish[side] = null;
    cleanseRecoveryStatus(body);
    body.pbVenom = null;
    supportHeal(body, 1, moveId);
  }
  /** What a move without damage is worth to an AI fighter right now (0: not now). */
  function supportWorth(body, foe, move) {
    const s = move.support, share = body.hp / body.maxHp, side = body === player ? 'player' : 'rival', enemySide = side === 'player' ? 'rival' : 'player';
    const open = foe && foe.hp > 0 && !foe.zoneBoss && !(foe.barrier > 0) && !(foe.decoy?.hp > 0);
    const party = (own) => { const mine = (body === player) === own; return (mine ? state.relay?.team : state.relay?.rivals)?.filter((_, i) => i !== (mine ? state.relay.active : state.relay.enemyIndex)) ?? []; };
    const element = casterElement(body);
    if (s.weather === 'RAIN') return state.weather.kind === 'RAIN' || element === 'fire' ? 0 : element === 'water' || casterElement(foe) === 'fire' ? 58 : 34;
    if (s.weather === 'SAND') return share < 0.7 && (body.healsUsed ?? 0) < TACTICAL_CAPS.healsPerBattle ? 110 : state.weather.kind === 'SAND' ? 0 : weatherImmune('SAND', element) ? 50 : 20;
    if (s.trap) return !foe?.zoneBoss && (state.hazards[enemySide] ?? 0) < TACTICAL_CAPS.maxHazardLayers && party(false).some((b) => b.hp > 0) ? 50 : 0;
    if (s.rest) return share < 0.4 ? 170 : 0;
    if (s.regenShare) return share < 0.65 ? 150 : 0;
    if (s.wish) return share < 0.2 && party(true).some((b) => b.hp > 0 && b.hp < b.maxHp * 0.7) ? 130 : 0;
    if (s.decoy) return share > 0.55 ? 56 : 0;
    if (s.lockOn) return open && !(body.lockOnUntil > state.time && body.lockOnMark === markOf(foe)) ? 40 : 0;
    if (!open) return 0;
    if (s.sleep) return foe.sleep > 0 || foe.ccImmune > 0 ? 0 : 72;
    if (s.confuse) return strays(foe) || foe.sleep > 0 ? 0 : 60;
    if (s.foeAttack) return (foe.atkStage ?? 0) > -2 ? 44 : 0;
    if (s.shareHp) return foe.hp - body.hp > body.maxHp * 0.25 ? 140 : 0;
    return 0;
  }
  function finishCast(caster) {
    const { actionId, moveId, move, angle, aimX, aimY, ultimate, lostRecallTarget, secondSlash, hurtBeforeCast } = caster.cast;
    const owner = `cast:${caster.id}`;
    if (pbRules) {
      caster.lastEncoreMove = moveId;
      if (caster.encoreLock?.moveId === moveId) {
        const remaining = --caster.encoreLock.turns;
        if (!remaining) caster.encoreLock = null;
        emit({type:'ENCORE_REPEAT', casterId:caster.id, actionId, moveId, remaining, x:caster.x, y:caster.y});
      }
    }
    if (caster.tauntTurns > 0) caster.tauntTurns--;
    removeTelegraph(owner);
    caster.cast = null;
    if (pbRules && move.sleepTalk) {
      if (caster.action) caster.action.releasedAt = state.time;
      if (caster.remote || !(caster.sleep > 0) || caster.hp <= 0) return; // the move it called is told on its own
      const candidates = [...new Set(kitMoveIds(caster))].filter(id => id !== moveId && !moveFor(id)?.sleepTalk && canCast(caster,id,true));
      // Try the remaining legal slots in random order if sight prevents a selected ground cast.
      while (candidates.length) {
        const index = Math.floor(random()*candidates.length);
        const [calledMoveId] = candidates.splice(index,1);
        if (beginCast(caster,calledMoveId,aimX,aimY,{fromSleepTalk:true})) {
          emit({type:'SLEEP_TALK_USED',moveId,calledMoveId,casterId:caster.id,team:caster.team,x:caster.x,y:caster.y});
          break;
        }
      }
      return;
    }
    if (relayMode) {
      caster.followThrough = move.recovery ?? 0;
      // Gatekeepers keep the pace they were tuned at: neither the faster endings nor the remembered tap reach them.
      caster.playOut = !pbRules ? 0 : bossFight ? pbMoveScriptTail(moveId) : pbMovePlayOut(moveId);
      caster.recovery = Math.max(move.recovery ?? 0, pbRules ? trialPlayOut(move, caster, aimX, aimY, ultimate) : 0);
      caster.lastCastWhiffed = Boolean((move.energy ?? 0) > 0 && !move.selfBuff && !move.selfHeal && !move.support);
      caster.whiffVulnerableUntil = caster.lastCastWhiffed
        ? state.time + Math.max(caster.recovery ?? 0, caster.playOut ?? 0) + (move.whiffWindow ?? brawlerWhiffWindow(move.brawlerRole, { ultimate }))
        : 0;
      if (caster.action) caster.action.releasedAt = state.time;
    }
    if (lampCasts && caster===player) {
      lampCasts.set(actionId,bossFight.release(player));
      if (lampCasts.size>256) lampCasts.delete(lampCasts.keys().next().value);
    }
    emit({ type: 'CAST_RELEASE' , actionId, casterId: caster.id, team: caster.team, moveId, moveType: move.type,
      x: caster.x, y: caster.y, angle, ultimate, performance: relayFieldControls && ultimate, windup: move.windup, recovery: move.recovery });
    if (lostRecallTarget && lockOnKind(moveId, move) !== 'homing') {
      if (move.steelRecoil) paySteelBeamRecoil(caster,move,moveId,actionId);
      emit({ type: 'MOVE_WHIFF', casterId: caster.id, team: caster.team, actionId, moveId, x: aimX, y: aimY, angle });
      return;
    }
    const damageBonus = caster === player ? playerDealtScale(ultimate) : 1;
    // Trial: a power move hits for at most about twice an ordinary move (its total was 3.3x the median, up to 90 % of a
    // bar in one go; review 2026-11-30). The reference has no power moves; this keeps ours a highlight, not a KO.
    // `castBonus` is that rule for every kind of blow: a shot works out its caster's own scale when it leaves, so it takes this part only.
    const powerShare = pbRules && ultimate ? TRIAL_ULT_DAMAGE : 1;
    const castBonus = damageBonus * powerShare * (caster.remote && ultimate ? rivalDealtScale(true) / rivalDealtScale(false) : 1);
    const damageScale = (caster === player ? stat.skillDamage : caster.damageScale ?? 1) * castBonus;
    const arenaElement = relayMode ? coverElement(caster, moveId) : null, attackElement = relayMode ? attackElementOf(caster, moveId) : null;
    if (relayMode && (move.confuseLight || move.coffinGrip)) {
      const target=chainFoeOf(caster);
      if (!target || target.hp<=0 || distance(caster.x,caster.y,target.x,target.y)>move.range+target.radius ||
          distance(aimX,aimY,target.x,target.y)>move.radius+target.radius || !hasSight(caster.x,caster.y,target.x,target.y)) return;
      state.zones.push({id:nextId++,actionId,moveId,move,caster:caster.id,team:caster.team,targetId:target.id,
        casterSpecies:caster.speciesId,targetSpecies:target.speciesId,x:aimX,y:aimY,radius:move.radius,t:0,delay:move.delay,
        angle,damage:move.damage*damageScale,arenaElement,attackElement,hitIndex:0});
      return;
    }
    if (relayMode && move.venomCast) {
      const reach = Math.min(move.range, distance(caster.x,caster.y,aimX,aimY));
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const x = caster.x + dx*reach, y = caster.y + dy*reach;
      const zone = {id:nextId++, actionId, moveId, move, team:caster.team, caster:caster.id, angle,
        fromX:caster.x, fromY:caster.y, x, y, t:0, delay:move.delay, radius:move.radius};
      if (move.venomCast === 'spikes') {
        zone.spikes = Array.from({length:13}, (_,i) => {
          const a = i*2.40, r = 0.2 + 0.8*Math.sqrt(i/12);
          const forward = -44 + Math.cos(a)*75*r, across = Math.sin(a)*44*r;
          return {x:Math.round(x+dx*forward-dy*across), y:Math.round(y+dy*forward+dx*across)};
        });
      }
      state.zones.push(zone);
      return;
    }
    if (relayMode && move.fateBondSeconds) {
      const foe = chainFoeOf(caster);
      if (foe?.hp > 0 && fateBondReserve(caster)) {
        caster.fateBond = {actionId, targetId:foe.id, until:state.time+move.fateBondSeconds,
          ownSlot:state.relay.active, rivalSlot:state.relay.enemyIndex};
        emit({type:'FATE_BOND_ARMED', moveId, actionId, casterId:caster.id, targetId:foe.id, x:caster.x, y:caster.y});
      }
      return;
    }
    if (pbRules && (move.nightWell || move.dreamSiphon || move.crownCrush)) {
      const target = chainFoeOf(caster);
      if (!target || target.hp <= 0 || target.recall || !hasSight(caster.x,caster.y,target.x,target.y) ||
          distance(caster.x,caster.y,target.x,target.y) > move.range + target.radius) return;
      state.zones.push({id:nextId++,actionId,moveId,move,team:caster.team,caster:caster.id,targetId:target.id,
        ownSlot:state.relay.active,enemySlot:state.relay.enemyIndex,
        x:target.x,y:target.y,angle,t:0,delay:move.delay,radius:move.radius,beat:0,
        damage:move.damage*damageScale,arenaElement,attackElement});
      return;
    }
    if (relayMode && move.sureShock) {
      const target = chainFoeOf(caster);
      if (!target || target.hp <= 0 || target.recall ||
          distance(caster.x, caster.y, target.x, target.y) > move.range + target.radius ||
          !hasSight(caster.x, caster.y, target.x, target.y)) return;
      if (reactions?.shielded(caster, target, {moveId, actionId})) return;
      const direction = Math.atan2(target.y - caster.y, target.x - caster.x);
      strikeMove({moveId, actionId}, caster.id, direction, target, move.damage * damageScale, 'LANCE', null,
        target.x, target.y, arenaElement, attackElement, false, {moveId, move, actionId});
      return;
    }
    if (relayMode && move.dischargeArc) {
      const locked = chainFoeOf(caster);
      for (const target of targetsFor(caster.team)) {
        if (target.hp <= 0 || !hasSight(caster.x, caster.y, target.x, target.y)) continue;
        const reach = target === locked ? move.range : move.radius;
        if (distance(caster.x, caster.y, target.x, target.y) > reach + target.radius) continue;
        if (reactions?.shielded(caster, target, {moveId, actionId})) continue;
        if (target === player && player.dashGrace > 0) { perfectDodge(caster.x, caster.y); continue; }
        const direction = Math.atan2(target.y - caster.y, target.x - caster.x);
        strikeMove({moveId, actionId}, caster.id, direction, target, move.damage * damageScale, 'NOVA', null,
          target.x, target.y, arenaElement, attackElement, false, {moveId, move, actionId});
      }
      return;
    }
    if (relayMode && move.magnetRiseSeconds) {
      caster.magnetRiseUntil = state.time + move.magnetRiseSeconds;
      return;
    }
    if (relayMode && move.veilSeconds) {
      state.auroraVeilUntil[caster === player ? 'player' : 'rival'] = state.time + move.veilSeconds;
      return;
    }
    if (relayMode && move.summonHail) {
      state.weather = { kind: 'HAIL', moveId, remaining: WEATHER_RULES.duration, tickTimer: WEATHER_RULES.chipInterval };
      emit({ type: 'WEATHER_START', moveId, side: caster === player ? 'player' : 'rival', kind: 'HAIL', duration: WEATHER_RULES.duration, x: caster.x, y: caster.y });
      return;
    }
    if (relayMode && move.returnDamage) {
      caster.metalBrace = { actionId, moveId, until: state.time + move.braceSeconds, returnAt: state.time + move.braceSeconds + move.returnDelay,
        multiplier: move.returnDamage, range: move.range, taken: 0, attackerId: null };
      caster.root = Math.max(caster.root ?? 0, move.braceSeconds);
      return;
    }
    // Trial: a basic attack is a basic whoever throws it (before, a rival's basic ran the skill archetypes: a claw basic
    // became a three-hit combo for the rival but stayed one swipe for the player).
    const isBasic = relayMode && (caster === player || pbRules) && !ultimate && (move.energy ?? 0) === 0;
    const traits = relayMode ? moveCombatTraits(moveId, move) : null;
    const v2 = v2Mode ? resolveMoveSpecV2(moveId, move) : null;
    if (relayMode && traits?.clearsHazards) {
      const ownSide = caster === player ? "player" : "rival";
      if (state.hazards[ownSide] > 0 || state.toxicSpikes[ownSide]) {
        state.toxicSpikes[ownSide] = null;
        state.hazards[ownSide] = 0;
        emit({ type: "HAZARD_CLEARED", side: ownSide, moveId, x: caster.x, y: caster.y });
      }
    }
    // V2 Re-Architected 18-Archetype Execution (for skills & ultimates when moveSystem === 'v2')
    if (v2 && !isBasic) {
      const foe = caster === player ? state.rivals[0] : player;
      // A move staged one at a time (PB_MOVE_BY_MOVE_20261127) keeps its own shape: no archetype behaviour replaces it.
      const archetype = move.telekinesisSlam ? "TELEKINESIS_SLAM" : (move.stagedTuning ? null : v2.v2Archetype);
      const side = caster === player ? "player" : "rival";
      // Native skill absorption (replaces bolted-on Tactical Art button):
      // hazard moves lay switch-in spikes, illusion moves spawn a decoy, weather moves shift arena weather!
      if (v2.laysHazard && relayMode) {
        const enemySide = side === "player" ? "rival" : "player";
        if ((state.hazards[enemySide] ?? 0) < TACTICAL_CAPS.maxHazardLayers) {
          state.hazards[enemySide] = (state.hazards[enemySide] ?? 0) + 1;
          emit({ type: "HAZARD_PLACED", side, enemySide, layers: state.hazards[enemySide], x: foe?.x ?? aimX, y: foe?.y ?? aimY, angle });
        }
      }
      if (v2.spawnsDecoy && relayMode && !caster.decoyUsed && !caster.decoy && caster.hp > Math.ceil(caster.maxHp * 0.35)) {
        const cost = Math.max(1, Math.round(caster.maxHp * TACTICAL_CAPS.decoyHpShare));
        caster.hp = Math.max(1, caster.hp - cost);
        caster.decoyUsed = true;
        caster.decoy = { hp: cost, maxHp: cost };
        emit({ type: "DECOY_SPAWN", side, hp: cost, x: caster.x, y: caster.y });
      }
      if (v2.shiftsWeather && relayMode && !move.zoneHits && !move.freezeChance && !move.windCone) {
        const wKind = desiredWeatherForElement(arenaElement ?? casterElement(caster));
        if (wKind && state.weather.kind !== wKind) {
          state.weather = { kind: wKind, remaining: WEATHER_RULES.duration, tickTimer: WEATHER_RULES.chipInterval };
          emit({ type: "WEATHER_START", side, kind: wKind, duration: WEATHER_RULES.duration, x: caster.x, y: caster.y });
        }
      }
      // Trial: a claw combo is a dash that swings only once it reaches the body; every swing lands where the claw is.
      // A dash that misses swings at the air (MOVE_WHIFF) instead of landing hits from a distance.
      if (pbRules && archetype === "FLURRY_COMBO" && move.type === "LUNGE") {
        const n = Math.max(2, Math.min(5, v2.flurryHits || 3));
        const share = 0.6 / (n - 1);
        const comboHits = Array.from({ length: n }, (_, i) => i === 0 ? { share }
          : i === n - 1 ? { dt: 0.14, share: 0.4, knock: 260 } : { dt: 0.11, share });
        caster.lunge = { actionId, moveId, arenaElement, attackElement, isBasic: false, guardBreak: Boolean(traits?.guardBreak || v2?.guardBreak),
          rebound: false, secondDash: false, knock: 0, passThrough: false, comboHits, standOff: 2.4, reboundSpeed: 200, strikeDelay: 0,
          dirX: Math.cos(angle), dirY: Math.sin(angle), left: move.distance ?? 200, speed: brawlerLungeSpeed({ ...move, speed: move.speed ?? 920 }, { relayMode }), width: move.width ?? 72,
          damage: (move.damage ?? 24) * 1.25 * damageScale, hits: new Set(), flurry: true };
        emit({ type: "FLURRY_START", side, artId: moveId, moveId, actionId, x: caster.x, y: caster.y, angle, approach: true });
        return;
      }
      if (archetype === "FLURRY_COMBO" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= (move.distance ?? 220) + 80) {
        const hits = v2.flurryHits || 3;
        const dmgPerHit = Math.max(8, ((move.damage ?? 24) * 1.15) / hits);
        caster.flurry = { actionId, artId: moveId, moveId, hitsLeft: hits, timer: 0, interval: 0.11, damagePerHit: dmgPerHit, dirX: Math.cos(angle), dirY: Math.sin(angle), target: foe, arenaElement, attackElement };
        emit({ type: "FLURRY_START", side, artId: moveId, moveId, x: caster.x, y: caster.y, angle });
        return;
      }
      if (archetype === "SHADOW_BACKSTAB" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= 360) {
        caster.invulnerable = Math.max(caster.invulnerable ?? 0, 0.26);
        caster.backstab = { actionId, artId: moveId, moveId, timer: 0.2, damage: Math.max(26, (move.damage ?? 28) * 1.05), target: foe, arenaElement, attackElement };
        emit({ type: "BACKSTAB_VANISH", side, artId: moveId, moveId, x: caster.x, y: caster.y });
        return;
      }
      if (archetype === "SELF_BUFF" && (caster.buffsUsed ?? 0) < TACTICAL_CAPS.buffsPerStay) {
        caster.buffsUsed = (caster.buffsUsed ?? 0) + 1;
        applyStatDelta(caster, { atk: 1, spd: 1 });
        emit({ type: "STAT_BUFF", side, artId: moveId, moveId, atkStage: caster.atkStage, spdStage: caster.spdStage, buffsUsed: caster.buffsUsed, x: caster.x, y: caster.y });
        if (move.type === "NOVA") nova(caster, move, damageScale * 0.65, moveId, false);
        return;
      }
      if (archetype === "RECOVERY_SUPPORT" && (caster.healsUsed ?? 0) < TACTICAL_CAPS.healsPerBattle) {
        caster.healsUsed = (caster.healsUsed ?? 0) + 1;
        const amt = Math.round(caster.maxHp * (move.healShare ?? TACTICAL_CAPS.healShare));
        caster.hp = Math.min(caster.maxHp, caster.hp + amt);
        cleanseRecoveryStatus(caster);
        emit({ type: "TACTICAL_HEAL", side, artId: moveId, moveId, amount: amt, healsUsed: caster.healsUsed, x: caster.x, y: caster.y });
        return;
      }
      if (archetype === "LEAP_SLAM") {
        const leapDist = Math.min(240, foe && foe.hp > 0 ? distance(caster.x, caster.y, foe.x, foe.y) : 180);
        const destX = clamp(caster.x + Math.cos(angle) * leapDist, 48, worldWidth - 48);
        const destY = clamp(caster.y + Math.sin(angle) * leapDist, 48, worldHeight - 48);
        caster.leapSlam = { actionId, moveId, t: 0, duration: 0.44, startX: caster.x, startY: caster.y, destX, destY, radius: 112, damage: Math.max(26, (move.damage ?? 28) * 1.1), knock: move.slamKnock, arenaElement, attackElement };
        emit({ type: "LEAP_START", side, moveId, x: caster.x, y: caster.y, destX, destY });
        return;
      }
      if (archetype === "SHOCKWAVE_RING") {
        const maxR = Math.max(185, (move.radius ?? 140) * 1.4);
        spawnShockwave({ team: caster.team, x: caster.x, y: caster.y, moveId, actionId, casterId: caster.id, maxRadius: maxR, duration: 0.46, damage: Math.max(22, (move.damage ?? 26) * damageScale), arenaElement, attackElement, guardBreak: false });
        emit({ type: "SHOCKWAVE_START", side, moveId, x: caster.x, y: caster.y, maxRadius: maxR });
        return;
      }
      if (archetype === "GRAB_SLAM" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= Math.max(280, move.distance ?? 280)) {
        caster.grabSlam = { actionId, moveId, phase: "RUSH", t: 0, damage: Math.max(30, (move.damage ?? 30) * 1.15), target: foe, arenaElement, attackElement };
        return;
      }
      // Trial: the lift takes only a body still standing in the circle drawn at the windup (a dash or a walk out of it
      // escapes); the slam then lands on empty ground. Before, it lifted the foe wherever it had gone.
      if (pbRules && (archetype === "TELEKINESIS_SLAM" || v2?.v2Archetype === "TELEKINESIS_SLAM") && foe && foe.hp > 0) {
        const ring = (v2?.combatRadius ?? move.radius ?? 125) + (foe.radius ?? 20);
        const escaped = distance(foe.x, foe.y, aimX, aimY) > ring || (foe.dashGrace ?? 0) > 0 || (foe.invulnerable ?? 0) > 0;
        if (escaped) {
          emit({ type: "MOVE_WHIFF", actionId, casterId: caster.id, team: caster.team, moveId, x: aimX, y: aimY, angle, ground: true });
          return;
        }
      }
      if (archetype === "TELEKINESIS_SLAM" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= 390) {
        caster.tkSlam = { actionId, moveId, phase: "LIFT", t: 0, damage: Math.max(28, (move.damage ?? 28) * 1.12), target: foe, arenaElement, attackElement };
        emit({ type: "TK_LIFT", side, moveId, x: foe.x, y: foe.y, fromX: caster.x, fromY: caster.y });
        return;
      }
      if (move.crushGripPower) {
        emit({type:'MOVE_WHIFF', casterId:caster.id, team:caster.team, actionId, moveId, x:aimX, y:aimY, angle});
        return;
      }
      if (archetype === "BURROW_AMBUSH") {
        const dist = Math.min(280, foe && foe.hp > 0 ? distance(caster.x, caster.y, foe.x, foe.y) : 210);
        const destX = clamp(caster.x + Math.cos(angle) * dist, 56, worldWidth - 56);
        const destY = clamp(caster.y + Math.sin(angle) * dist, 56, worldHeight - 56);
        caster.burrowed = true;
        caster.invulnerable = Math.max(caster.invulnerable ?? 0, 0.65);
        caster.burrow = { actionId, moveId, phase: "DIVE", t: 0, duration: 0.44, startX: caster.x, startY: caster.y, destX, destY, radius: 108, damage: Math.max(28, (move.damage ?? 28) * 1.15), angle, arenaElement, attackElement };
        emit({ type: "BURROW_START", side, casterId: caster.id, moveId, x: caster.x, y: caster.y, angle, duration: 0.56 });
        return;
      }
      if (archetype === "GROUND_SPIKES") {
        state.groundSpikes.push({
          id: nextId++, team: caster.team, moveId, actionId, casterId: caster.id,
          startX: caster.x + Math.cos(angle) * 56, startY: caster.y + Math.sin(angle) * 56,
          angle, stepIndex: 0, count: 4, spacing: 64, interval: 0.085, timer: 0,
          damage: Math.max(16, ((move.damage ?? 24) * 0.82) * damageScale),
          arenaElement, attackElement, hits: new Set()
        });
        emit({ type: "GROUND_SPIKES_START", side, moveId, x: caster.x, y: caster.y, angle });
        return;
      }
      if (archetype === "VORTEX_PULL") {
        // Spawn a true lifting 3D storm/tornado vortex centered on target/aim (or around caster for NOVA)
        const vx = move.type === "NOVA" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= 290
          ? foe.x : (move.type === "NOVA" ? caster.x : aimX);
        const vy = move.type === "NOVA" && foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) <= 290
          ? foe.y : (move.type === "NOVA" ? caster.y : aimY);
        const radius = Math.max(110, move.radius ?? 124);
        const delay = Math.max(0.95, Math.min(1.25, move.delay ?? 1.05));
        state.zones.push({
          id: nextId++, actionId, moveId, team: caster.team, x: vx, y: vy,
          radius, delay, t: 0, move,
          damage: Math.max(24, (move.damage ?? 26) * damageScale),
          caster: caster.id, arenaElement, attackElement,
          pullForce: v2.pullForce || 235,
          vortexLift: true,
          angle,
          guardBreak: Boolean(traits?.guardBreak || v2?.guardBreak)
        });
        emit({ type: "ZONE_PLACED", moveId, team: caster.team, x: vx, y: vy, radius, delay, angle, vortexLift: true });
        return;
      }
      if (archetype === "PROTECT_COUNTER") {
        caster.domeMoveId = null;
        caster.barrier = move.duration ?? 1.2;
        caster.barrierAngle = angle; caster.barrierArc = move.arc ?? 2.2; caster.barrierRadius = move.radius ?? 64;
        caster.counterTimer = Math.max(caster.counterTimer ?? 0, 0.85);
        spawnShieldWall(caster, angle, moveId, arenaElement);
        emit({ type: "BARRIER_UP", x: caster.x, y: caster.y, angle, moveId });
        emit({ type: "COUNTER_UP", side, artId: moveId, duration: 0.85, x: caster.x, y: caster.y });
        return;
      }
    }
    const v2GuardBreak = Boolean(traits?.guardBreak || v2?.guardBreak);
    const v2Homing = move.noHoming ? 0 : (v2?.homing ? 3.2 : 0);
    const v2Pull = v2?.pullForce ?? 0;
    const v2Rebound = Boolean(v2?.rebound);
    // PB_MOVE_BY_MOVE_20261127: staged self-buff, self-heal, or hazard-clear moves execute cleanly without generic damage.
    if (move.encore) {
      const foe = chainFoeOf(caster);
      if (foe?.lastEncoreMove && foe.hp > 0 && !foe.recall && (foe.barrier ?? 0) <= 0 &&
          distance(caster.x,caster.y,foe.x,foe.y) <= move.range &&
          distance(aimX,aimY,foe.x,foe.y) < 90 && hasSight(caster.x,caster.y,foe.x,foe.y)) {
        foe.encoreLock = {moveId:foe.lastEncoreMove, turns:3};
        emit({type:'ENCORE_LOCKED', moveId, actionId, casterId:caster.id, targetId:foe.id,
          repeatMoveId:foe.lastEncoreMove, remaining:3, x:foe.x, y:foe.y});
      } else {
        emit({type:'ENCORE_FAILED', moveId, actionId, casterId:caster.id, x:caster.x, y:caster.y});
      }
      return;
    }
    if (move.taunt) {
      const foe = chainFoeOf(caster);
      if (foe && foe.hp > 0 && !foe.recall && (foe.barrier ?? 0) <= 0 &&
          distance(caster.x,caster.y,foe.x,foe.y) <= move.range &&
          distance(aimX,aimY,foe.x,foe.y) < 90 && hasSight(caster.x,caster.y,foe.x,foe.y)) {
        foe.tauntTurns = 3;
        foe.tauntFlashUntil = state.time + 0.16;
        emit({ type:'TAUNTED', moveId, targetId:foe.id, x:foe.x, y:foe.y });
      }
      return;
    }
    if (move.windCone) {
      state.zones.push({ id: nextId++, actionId, moveId, move, caster: caster.id, team: caster.team,
        x: caster.x, y: caster.y, angle, radius: 0, t: 0, delay: move.range / move.windCone,
        hits: new Set(), damage: move.damage * damageScale, arenaElement, attackElement });
      return;
    }
    if (move.soundCone) {
      for (const target of targetsFor(caster.team)) {
        const dx = target.x - caster.x, dy = target.y - caster.y;
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        const across = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
        if (target.hp <= 0 || target.barrier > 0 || along < 0 || along > move.range ||
            across > 20 + along * 0.17 || !hasSight(caster.x, caster.y, target.x, target.y)) continue;
        const before = target.specialDefenseStage ?? 0;
        target.specialDefenseStage = Math.max(-2, before - 2);
        target.soundShiverUntil = state.time + 0.58;
        emit({ type: "METAL_SOUND_CONTACT", moveId, casterId: caster.id, targetId: target.id,
          x: target.x, y: target.y, gain: target.specialDefenseStage - before });
      }
      return;
    }
    if (move.groundWave) {
      // Keep the speed of the filmed wave even when the caster lands in a corner.
      const radius = Math.hypot(Math.max(caster.x, worldWidth - caster.x), Math.max(caster.y, worldHeight - caster.y));
      const duration = move.duration * (radius - 26) / (move.radius - 26);
      spawnShockwave({ team: caster.team, x: caster.x, y: caster.y, moveId, actionId, casterId: caster.id,
        maxRadius: radius, duration, damage: move.damage * damageScale, arenaElement, attackElement });
      emit({ type: 'GROUND_WAVE_LAND', x: caster.x, y: caster.y, moveId, casterId: caster.id, angle });
      return;
    }
    if (move.shadowStep) {
      // Strike across the recipient along the actual approach vector, including vertical approaches.
      const target = targetsFor(caster.team).filter(body => body.hp > 0)
        .sort((a,b) => distance(a.x,a.y,aimX,aimY) - distance(b.x,b.y,aimX,aimY))[0];
      if (!target || distance(target.x,target.y,aimX,aimY) > (target.radius ?? 20)+92) return;
      const gap = distance(caster.x,caster.y,target.x,target.y);
      if (gap < 1 || gap > move.distance || !hasSight(caster.x,caster.y,target.x,target.y)) return;
      let dx = secondSlash ? -secondSlash.dy : (target.x - caster.x) / gap;
      let dy = secondSlash ? secondSlash.dx : (target.y - caster.y) / gap;
      const separation = (caster.radius + target.radius) * (move.fleeingBonus ? 0.87 : 1.03);
      const clearSide = (ax, ay) => {
        const x = target.x + ax * separation, y = target.y + ay * separation;
        return !blocked(x, y, caster.radius, movementKind(caster)) && hasSight(target.x, target.y, x, y);
      };
      if (!clearSide(dx,dy)) {
        if (!secondSlash || !clearSide(-dx,-dy)) return;
        dx = -dx; dy = -dy;
      }
      const x = target.x + dx * separation, y = target.y + dy * separation;
      const fleeing=(target.vx ?? 0)*dx+(target.vy ?? 0)*dy > 12 || Boolean(target.recall);
      caster.x=x; caster.y=y; caster.facing=dx>=0?-1:1;
      if (target === player && player.dashGrace>0) { perfectDodge(x,y); return; }
      const critical=move.critChance && random()<move.critChance;
      const amount=move.damage*damageScale*(critical || (move.fleeingBonus && fleeing) ? 2 : 1);
      const landed=strikeMove({moveId,actionId},caster.id,Math.atan2(-dy,-dx),target,amount,'LUNGE',null,
        target.x,target.y,arenaElement,attackElement,false,{moveId,actionId});
      if (landed) {
        launch(target,-dx,-dy,move.knockback);
        if (move.ambush) emit({ type: 'AMBUSH_LANDED', moveId, targetId: target.id, x: target.x, y: target.y });
        if (moveId === 'pb-192' && !secondSlash && !ultimate && target.hp > 0) {
          caster.slashLink = { targetId: target.id, dx, dy, until: state.time + 0.53 };
        }
      }
      return;
    }
    if (move.selfBuff) {
      const side = caster === player ? "player" : "rival";
      const delta = typeof move.selfBuff === "object" ? move.selfBuff : { atk: 1, spd: 0 };
      let gain = { atk: 0, spd: 0 };
      const cost = Math.floor(caster.maxHp * (move.buffHpShare ?? 0));
      if (!move.support && (caster.buffsUsed ?? 0) < TACTICAL_CAPS.buffsPerStay && caster.hp > cost) {
        caster.hp -= cost;
        caster.buffsUsed = (caster.buffsUsed ?? 0) + 1;
        const defenseBefore = caster.defStage ?? 0;
        applyStatDelta(caster, delta);
        if (delta.specialAttack) caster.specialAttackStage = Math.min(4,(caster.specialAttackStage ?? 0)+delta.specialAttack);
        if (delta.specialDefense) caster.specialDefenseStage = Math.min(4,(caster.specialDefenseStage ?? 0)+delta.specialDefense);
        if (moveId === 'pb-251') caster.gearAura = true;
        gain = { atk: delta.atk ?? 0, spd: delta.spd ?? 0 };
        if (delta.specialAttack) gain.specialAttack = delta.specialAttack;
        if (delta.specialDefense) gain.specialDefense = delta.specialDefense;
        if (moveId === 'pb-151' || moveId === 'pb-047') gain.def = caster.defStage - defenseBefore;
      }
      emit({ type: "STAT_BUFF", side, artId: moveId, moveId, atkStage: caster.atkStage, spdStage: caster.spdStage, buffsUsed: caster.buffsUsed, gain, x: caster.x, y: caster.y });
      if (relayMode && move.support) return releaseSupport(caster, moveId, move.support, actionId);
      // PB_MOVE_BY_MOVE: a speed buff the user acts out by running (Agility): dashes along [share, side px] path and stops short of foe.
      const sd = move.selfDash, foe = caster === player ? state.rivals.find((r) => r.active && r.hp > 0) : player;
      if (sd && foe) {
        const d = distance(caster.x, caster.y, foe.x, foe.y), run = Math.max(0, d - (sd.stopShort ?? 160));
        if (d > 1 && run > 8) caster.selfDash = { fx: caster.x, fy: caster.y, ux: (foe.x - caster.x) / d, uy: (foe.y - caster.y) / d, run, path: sd.path ?? [[0, 0], [1, 0]], t: 0, dur: sd.time ?? 0.8 };
      }
      return;
    }
    if (move.refreshAilments) {
      const cured = ['burn','poison','paralyze'].filter(status => caster[status] > 0);
      for (const status of cured) caster[status] = 0;
      if (cured.includes('poison')) {
        caster.poisonStacks = 0;
        caster.pbVenom = null;
      }
      if (cured.includes('paralyze')) caster.paralyzeTick = 0;
      emit({ type:'PB_REFRESH', moveId, actionId, cured, x:caster.x, y:caster.y, side:caster===player?'player':'rival' });
      return;
    }
    if (move.selfHeal) {
      const side = caster === player ? "player" : "rival";
      let amt = 0;
      if ((caster.healsUsed ?? 0) < TACTICAL_CAPS.healsPerBattle) {
        caster.healsUsed = (caster.healsUsed ?? 0) + 1;
        amt = Math.round(caster.maxHp * (move.healShare ?? TACTICAL_CAPS.healShare));
        caster.hp = Math.min(caster.maxHp, caster.hp + amt);
        if (move.selfHeal === "cleanse") cleanseRecoveryStatus(caster);
      } else if (move.selfHeal === "cleanse") {
        return;
      }
      emit({ type: "TACTICAL_HEAL", side, artId: moveId, moveId, amount: amt, healsUsed: caster.healsUsed, x: caster.x, y: caster.y });
      return;
    }
    if (move.clearHazards) {
      const side = caster === player ? "player" : "rival";
      state.toxicSpikes.player = null; state.toxicSpikes.rival = null;
      if (state.hazards) { state.hazards.player = 0; state.hazards.rival = 0; }
      emit({ type: "HAZARD_CLEARED", side, moveId, x: caster.x, y: caster.y });
      return;
    }
    if (pbRules && !isBasic && isTrialBeam(moveId, move, v2)) {
      startBeam(caster, move, moveId, angle, { actionId, arenaElement, attackElement, damageScale, guardBreak: v2GuardBreak });
      return;
    }
    if (move.burstShots && move.type === "BOLT") {
      const count = Math.max(2, move.burstShots.count ?? 3);
      const dt = Math.max(0.08, (pbRules && !bossFight ? move.burstShots.shown : null) ?? move.burstShots.dt ?? 0.35);
      const dts = Array.isArray(move.burstShots.dts) ? move.burstShots.dts : null;
      const extra = { actionId, moveId, arenaElement, attackElement, damageBonus: castBonus / count, powerShare, moveType: move.type, isBasic, guardBreak: v2GuardBreak, homing: 0, knockback: move.knockback ?? 0 };
      if (move.burstShots.fanWidth || move.burstShots.fanLanes) {
        extra.fanFocus = Math.max(54,distance(caster.x,caster.y,aimX,aimY)-caster.radius-28);
      }
      shootBolt(caster, move, angle, move.burstShots.marks ? { ...extra, burstIndex: 0, burstCount: count } : extra);
      caster.burstShots = { left: count - 1, timer: Math.max(move.burstShots.minInterval ?? 0.06, dts?.[0] ?? dt), dt, dts, move, angle, extra, sent: 1 };
      throwWeapon(caster, actionId, moveId);
      return;
    }
    // PB_MOVE_BY_MOVE_20261127: moves staged from a single-dash reference strike once (no follow-up dash).
    const v2SecondDash = Boolean(v2?.v2Archetype === "MULTI_DASH") && !move.singleDash;
    switch (move.type) {
      case "BOLT": case "WAVE": shootBolt(caster, move, angle, { actionId, moveId, arenaElement, attackElement, damageBonus: castBonus, powerShare, moveType: move.type, isBasic, guardBreak: v2GuardBreak, homing: move.type === "BOLT" && !lostRecallTarget ? v2Homing : 0, lostRecallTarget: Boolean(lostRecallTarget), knockback: v2?.v2Archetype === "DRAG_WAVE" ? Math.max(move.knockback ?? 0, 340) : (move.knockback ?? 0) }); break;
      case "SPREAD": case "LANCE":
        // Trial: a one-shot lance flies straight (classic divides by count - 1 = 0, and the shot is born NaN and vanishes).
        for (let i = 0; i < move.count; i++) shootBolt(caster, move, pbRules && move.count <= 1 ? angle : angle - move.spread / 2 + (move.spread * i) / (move.count - 1), { actionId, moveId, arenaElement, attackElement, damageBonus: castBonus, powerShare, moveType: move.type, isBasic, guardBreak: v2GuardBreak });
        break;
      case "LUNGE": {
        const lungeSpeed = brawlerLungeSpeed(move, { relayMode });
        const heavyFallbackKnock = (relayMode && move.brawlerRole === "HEAVY_ZONE" && !move.pinTarget && (move.damage ?? 0) >= 28) ? 240 : undefined;
        caster.lunge = { actionId, moveId, arenaElement, attackElement, isBasic, guardBreak: v2GuardBreak, rebound: v2Rebound, secondDash: v2SecondDash,
          knock: move.lungeKnock ?? (move.stagedTuning ? 400 : heavyFallbackKnock), pinTarget: move.pinTarget, contactGain: move.contactGain, sideKnock: move.sideKnock, knockAngle: move.knockAngle, move, reboundSpeed: move.reboundSpeed, passThrough: Boolean(move.passThrough), comboHits: pbRules && !bossFight && move.comboHits?.some(hit => hit.shown) ? move.comboHits.map(hit => hit.shown ? { ...hit, dt: hit.shown } : hit) : move.comboHits ?? null,
          standOff: move.standOff ?? (move.stagedTuning ? 2.05 : undefined), strikeDelay: move.strikeDelay ?? 0, dirX: Math.cos(angle), dirY: Math.sin(angle), left: move.distance, total: move.distance, speed: lungeSpeed, width: move.width,
          damage: move.damage * damageScale, hits: new Set() };
        if (move.returnFlight) caster.lunge.home = {x:caster.x, y:caster.y, angle};
        if (move.zigzag) {
          const gap = Math.min(move.distance, distance(caster.x, caster.y, aimX, aimY));
          const dx = Math.cos(angle), dy = Math.sin(angle), depth = Math.min(gap * 0.22, 48);
          const vertices = sign => [[0.28,depth], [0.60,-depth*0.77], [1,0]].map(([t, offset]) => ({
            x: caster.x + dx*gap*t - dy*offset*sign, y: caster.y + dy*gap*t + dx*offset*sign
          }));
          const clear = points => {
            let start = caster;
            for (const end of points) {
              const steps = Math.max(1, Math.ceil(distance(start.x,start.y,end.x,end.y)/12));
              for (let k = 1; k <= steps; k++) {
                if (blocked(start.x+(end.x-start.x)*k/steps, start.y+(end.y-start.y)*k/steps, caster.radius*0.8, movementKind(caster))) return false;
              }
              start=end;
            }
            return true;
          };
          // Keep both turns when a wall narrows one side of the lane.
          const routes = [1, -1, 0.72, -0.72, 0.48, -0.48].map(vertices);
          caster.lunge.corners = routes.find(clear) ?? routes[0];
          caster.lunge.corner = 0;
        }
        if (caster === player && move.invulnerable) { player.invulnerable = Math.max(player.invulnerable, move.distance / lungeSpeed + 0.08); player.dashGrace = player.invulnerable; player.perfectThisDash = false; }
        if (isRival(caster)) caster.invulnerable = Math.max(caster.invulnerable ?? 0, 0.1);
        break;
      }
      case "ZONE": {
        const zone = { id: nextId++, actionId, moveId, team: caster.team, x: aimX, y: aimY, radius: move.radius, delay: move.delay, t: 0, move, damage: move.damage * damageScale, caster: caster.id, arenaElement, attackElement, pullForce: v2Pull, guardBreak: v2GuardBreak };
        if (move.radialSalvo) {
          const reach = clamp(distance(caster.x, caster.y, aimX, aimY), 84, move.range);
          const salvo = [];
          for (let wave = 0; wave < 4; wave++) {
            for (let spoke = 0; spoke < 6; spoke++) {
              const bearing = angle + spoke * Math.PI / 3 + [0, 0.26, -0.20, 0.12][wave];
              const span = reach * [1, 0.79, 1.05, 0.89][wave];
              const x = clamp(caster.x + Math.cos(bearing) * span, 18, worldWidth - 18);
              const y = clamp(caster.y + Math.sin(bearing) * span, 18, worldHeight - 18);
              const launch = wave * 0.23 + spoke * 0.009;
              const flight = 0.46 + wave * 0.026 + (spoke % 3) * 0.031;
              salvo.push({ x, y, bearing, launch, flight });
              state.zones.push({ ...zone, id: nextId++, x, y, angle: bearing,
                pullForce: 0, delay: launch + flight, pulseIndex: wave * 6 + spoke, pulseCount: 24 });
            }
          }
          emit({type: "SALVO_LAUNCH", actionId, casterId: caster.id, moveId, team: caster.team,
            x: caster.x, y: caster.y, salvo});
          break;
        }
        if (move.landingShort) {
          const short = Math.min(move.landingShort, distance(caster.x,caster.y,aimX,aimY));
          zone.x -= Math.cos(angle)*short;
          zone.y -= Math.sin(angle)*short;
        }
        if (move.zoneHits || move.effectiveOnWater) zone.pullForce = 0;
        if (move.zoneHits) {
          const totalDamage = zone.damage * (hurtBeforeCast ? 2 : 1);
          const evenShare = 1 / move.zoneHits;
          zone.damage = totalDamage * (move.hitShares?.[0] ?? evenShare);
          zone.pulseCount = move.zoneHits;
          zone.pulseIndex = 0;
          for (let i = 1; i < move.zoneHits; i++) {
            const delay = move.delay + (move.hitDelays?.[i] ?? move.pulseInterval * i);
            const damage = totalDamage * (move.hitShares?.[i] ?? evenShare);
            state.zones.push({ ...zone, id: nextId++, pulseIndex: i, delay, damage });
          }
        }
        state.zones.push(zone);
        if (move.secondPulse) {
          state.zones.push({ ...zone, id: nextId++, pulseIndex: 1, delay: move.delay + move.secondPulse.delay, damage: zone.damage * move.secondPulse.share });
          zone.pulseIndex = 0;
          zone.damage *= 1 - move.secondPulse.share;
        }
        reactions?.placed({ ...zone, angle }, caster);
        emit({ type: "ZONE_PLACED", moveId, team: caster.team, x: zone.x, y: zone.y, radius: move.radius, delay: move.delay });
        break;
      }
      case "BARRIER":
        caster.barrier = move.duration; caster.barrierAngle = angle; caster.barrierArc = move.arc; caster.barrierRadius = move.radius;
        caster.contactShield = move.contactShield ? { moveId, blocked: new Set() } : null;
        caster.domeMoveId = move.domeOnly ? moveId : null;
        if (relayMode && !move.contactShield && !move.domeOnly) spawnShieldWall(caster, angle, moveId, arenaElement);
        emit({ type: "BARRIER_UP", actionId, casterId: caster.id, moveId, x: caster.x, y: caster.y, angle });
        break;
      case "BLINK": blink(caster, move, angle, moveId, actionId); break;
      case "NOVA": nova(caster, move, damageScale, moveId, isBasic, actionId); break;
      default: break;
    }
  }

  function blink(caster, move, angle, moveId, actionId) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const fromX = caster.x, fromY = caster.y;
    let travelled = 0;
    for (let s = 16; s <= move.distance; s += 16) {
      const x = fromX + dx * s, y = fromY + dy * s;
      // A frost blink creates actual walkable ice before occupying it. Hard
      // cover still stops the cast; ordinary movement never gets this bypass.
      if (blocked(x, y, caster.radius * 0.8, "forced")) break;
      if (move.freezeTrail) {
        const radius=caster.radius*.8,before=events.length;
        for(let r=grid.cellOf(y-radius);r<=grid.cellOf(y+radius);r++)for(let c=grid.cellOf(x-radius);c<=grid.cellOf(x+radius);c++)
          if(grid.inBounds(c,r))grid.freezeCell(grid.index(c,r),6*stat.iceScale,events,"BLINK");
        for(let k=before;k<events.length;k++)events[k].t=state.time;
      }
      if(blocked(x,y,caster.radius*.8,movementKind(caster)))break;
      travelled = s;
    }
    caster.x = fromX + dx * travelled; caster.y = fromY + dy * travelled;
    if (caster === player) { player.invulnerable = Math.max(player.invulnerable, 0.18); player.dashGrace = Math.max(player.dashGrace, 0.18); player.perfectThisDash = false; }
    emit({ type: "BLINK", actionId, casterId: caster.id, moveId, angle, fromX, fromY, x: caster.x, y: caster.y });
  }

  // RELAY stage three: the element a caster's hit carries against cover.
  const rosterElement = new Map(RELAY_ROSTER.map(p => [p.speciesId, p.element]));
  const casterElement = (caster) => caster === player ? partner.element ?? rosterElement.get(player.speciesId) ?? null : rosterElement.get(caster.speciesId) ?? null;
  const coverElement = (caster, moveId) => relayMoveElement(moveId, casterElement(caster));
  // Player-side faction resonance (relay only). Rivals fight alone and carry none.
  const resonant = key => relayMode && (state.relay?.resonance?.includes(key) ?? false);
  // Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02, STAGE_REDESIGN_BURST_20261102), RELAY only: a 成熟期
  // fighter's gauge fills from damage dealt (150 per foe max HP) and taken (200 per own max HP); full, it bursts once
  // per match for 20 s (dealt x1.4 / x1.7, taken divided by the same), then is weakened (x0.85) for 5 s. Switching
  // out ends a burst. Its form is drawn while it lasts. Awakening raising (2026-11-02): a ranch partner bursts into
  // the form it learned (relayBurstPlans[partnerId]) with its bloodline perk and bond; Owner 2026-11-08: a fighter
  // that learned none (Dex-only, rental, or a species with no form) never bursts. A rival bursts into its first tier-1
  // form. The player's fighter waits READY for the call when relayManualBurst until the player presses it (Owner 2026-11-08: never on a timer or a pinch); damage taken in a pinch fills the
  // gauge faster. Burst true form (BURST_TRUE_FORM_20261108): while burst the fighter IS the form -- the player takes
  // the form's relay role (kit, basic attack, element, speed) and every fighter its species and HP curve -- and is
  // itself again when the burst ends or it is switched out. Damage dealt keeps the tier multiplier; damage taken is
  // only raised while weakened, since the form's own HP carries its toughness.
  const arenaBurstPlan = (speciesId, own = undefined, manual = false) => {
    if (own === null) return null;
    let plan = own;
    if (plan === undefined) {
      const idx = Number(String(speciesId).split('-').at(-1));
      const form = burstFormsFor(idx).find(f => f.tier === 1);
      plan = form ? { form: form.form, tier: 1 } : null;
    }
    if (!plan || !Number.isInteger(plan.form)) return null;
    const tier = plan.tier === 2 ? 2 : 1, perk = BLOODLINE_BURST_PERKS[plan.bloodline] ?? {}, bond = Math.max(0, Math.min(100, Number(plan.bond) || 0));
    return { form: plan.form, tier, via: tier === 2 && Number.isInteger(plan.via) ? plan.via : null,
      bloodline: BLOODLINE_BURST_PERKS[plan.bloodline] ? plan.bloodline : null, manual,
      charge: (1 + BURST_BATTLE_RULES.bondChargeBonus * bond / 100) * (perk.chargeMultiplier ?? 1),
      multiplier: burstMultiplier(tier) + (perk.multiplierBonus ?? 0), seconds: BURST_RULES.durationSeconds + (perk.extraSeconds ?? 0),
      weak: perk.noWeakness !== true, heal: perk.healPercent ?? 0, cooldownScale: perk.cooldownMultiplier ?? 1,
      gauge: 0, phase: 'CHARGING', until: 0, startedAt: null, readyAt: null, requested: false, overLimit: false, foe: null };
  };
  const arenaPinched = body => body && body.hp > 0 && body.hp * 100 < (body.maxHp || 1) * BURST_BATTLE_RULES.pinchHpPercent;
  const burstOfBody = body => !relayMode || !body ? null : body === player ? state.relay?.team?.[state.relay.active]?.burst ?? null : body.burst ?? null;
  // Over-limit burst (AWAKENING_OVERDRIVE_20261109): the player's long press -- cooldowns reset, damage +50 %,
  // cooldowns run 1.5x faster, 10 s; if the rival it faced still stands at the end, 3 s of exhaustion (no move or
  // cast, damage taken x1.3), unless the fighter carries the beta bloodline.
  const burstFactor = b => !b ? 1 : b.phase === 'BURST' ? b.multiplier * (b.overLimit ? 1 + OVER_LIMIT_RULES.damageBonus : 1)
    : b.phase === 'WEAK' ? BURST_RULES.weaknessMultiplier : 1;
  const burstTakenFactor = b => b?.phase === 'WEAK' ? BURST_RULES.weaknessMultiplier : b?.phase === 'EXHAUSTED' ? 1 / OVER_LIMIT_RULES.exhaustTakenMultiplier : 1;
  const burstAttackerOf = target => target === player ? state.rivals[0] ?? null : isRival(target) ? player : null;
  function scaleArenaBurst(target, amount) {
    if (!relayMode) return amount;
    const attacker = burstAttackerOf(target);
    return attacker ? amount * burstFactor(burstOfBody(attacker)) / burstTakenFactor(burstOfBody(target)) : amount;
  }
  // Owner 2026-12-09: one meter for the whole team, for the burst evolution and the special alike. A zone boss keeps the
  // gauges its fight was tuned with.
  const meterOf = body => state.relay?.meters && body ? state.relay.meters[body === player ? 'player' : 'rival'] : null;
  const burstsOf = body => (body === player ? state.relay.team : state.relay.rivals).map(entry => entry.burst).filter(Boolean);
  /** Every partner's burst follows the team's meter: ready while it is full, charging again once somebody spent it. */
  function syncMeter(body) {
    const meter = meterOf(body);
    if (!meter) return;
    if (meter.gauge < TEAM_METER.full) meter.fullAt = meter.plan = null; else meter.fullAt ??= state.time;
    for (const b of burstsOf(body)) if (b.phase === 'READY' && meter.gauge < TEAM_METER.full) { b.phase = 'CHARGING'; b.requested = false; }
  }
  function spendMeter(body) { const meter = meterOf(body); if (meter) { meter.gauge = 0; syncMeter(body); } }
  /** What a rival does with its full meter, settled once per meter: a burst if the one on the field still has one, or its special. */
  function rivalMeterPlan(rival) {
    const meter = meterOf(rival);
    if (!meter || rival.remote || meter.gauge < TEAM_METER.full) return null;
    const canBurst = rival.burst?.phase === 'CHARGING';
    meter.plan ??= canBurst && random() < TEAM_METER.rivalBurst ? 'BURST' : 'SPECIAL';
    if (meter.plan === 'BURST' && !canBurst) meter.plan = 'SPECIAL';
    return meter.plan;
  }
  /** The power key's price is there: the team's meter, or the old TP and cooldown. */
  const powerCharged = body => { const meter = meterOf(body); return meter ? meter.gauge >= TEAM_METER.full : body.energy >= DATA_ARENA_RELAY.ultimateTp && !(body.cooldowns[body.kit.ultimate] > 0); };
  function chargeArenaBurst(target, amount) {
    if (!relayMode || !(amount > 0)) return;
    if (state.relay?.meters) {
      const gain = (body, value) => { const meter = meterOf(body); if (meter && !body.remote) meter.gauge = Math.min(TEAM_METER.full, meter.gauge + value * TEAM_METER.share * (burstOfBody(body)?.charge ?? 1)); };
      const whole = target.maxHp || 1;
      gain(burstAttackerOf(target), 150 * amount / whole);
      gain(target, 200 * amount / whole * (arenaPinched(target) ? BURST_BATTLE_RULES.pinchTakenMultiplier : 1));
      return;
    }
    const charge = (b, value) => { if (b && b.phase === 'CHARGING') b.gauge = Math.min(BURST_RULES.gaugeMaximum, b.gauge + value * b.charge); };
    const maxHp = target.maxHp || 1, pinch = arenaPinched(target) ? BURST_BATTLE_RULES.pinchTakenMultiplier : 1;
    charge(burstOfBody(burstAttackerOf(target)), 150 * amount / maxHp);
    charge(burstOfBody(target), 200 * amount / maxHp * pinch);
  }
  const speciesIndexOf = id => Number(String(id).split('-').at(-1));
  const resizeBody = (body, maxHp) => { const share = body.maxHp > 0 ? body.hp / body.maxHp : 1; body.maxHp = maxHp; body.hp = body.hp > 0 ? Math.min(maxHp, Math.max(1, share * maxHp)) : 0; };
  function becomeArenaForm(body, b) {
    if (!body || b.saved) return;
    b.saved = { speciesId: body.speciesId, maxHp: body.maxHp, kit: body.kit };
    body.encoreLock = body.lastEncoreMove = null; // they name a move of the other body, which this one may not own
    const form = body === player ? relayPartner(`relay-species-${String(b.form).padStart(3, '0')}`) : null;
    if (form) {
      // Its partner power (raised, registered, rental) stays the fighter's own; movement ability stays too, so a
      // burst never strands a swimmer mid-channel.
      b.saved.partner = partner;
      partner = Object.freeze({ ...form, powerId: partner.powerId ?? partner.id });
      player.formPartnerId = form.id; player.kit = kitFor(form.id);
    } else if (pbRules) body.kit = withOwnSpecial(body.kit, `species-${String(b.form).padStart(3, '0')}`);
    resizeBody(body, Math.round(b.saved.maxHp * burstHpRatio(speciesIndexOf(body.speciesId), b.form)));
    body.statSpeciesId = body.speciesId;
    body.speciesId = `species-${String(b.form).padStart(3, '0')}`;
  }
  function revertArenaForm(body, b) {
    const saved = b?.saved;
    if (!saved || !body) return;
    b.saved = null; body.encoreLock = body.lastEncoreMove = null;
    body.kit = saved.kit;
    if (saved.partner) { partner = saved.partner; player.formPartnerId = null; }
    body.speciesId = saved.speciesId; body.statSpeciesId = null; resizeBody(body, saved.maxHp);
  }
  // Owner 2026-12-29 「換回爆裂進化的那一支…爆裂進化就會結束」: off the field time stands still for it. The seconds left of a
  // burst, its weakness and an over-limit's exhaustion wait on the bench and go on when it comes back, in its form at once.
  function benchBurst(body, b, side) {
    if (!b) return;
    const { phase } = b;
    b.requested = false;
    if (phase !== 'BURST' && phase !== 'WEAK' && phase !== 'EXHAUSTED') return;
    if (phase === 'BURST') { revertArenaForm(body, b); body[body === player ? 'burstPartnerId' : 'burstSpeciesId'] = null; }
    if (body.hp > 0) { b.left = Math.max(0, b.until - state.time); return; }
    b.phase = 'SPENT';
    if (phase === 'BURST') emit({ type: 'BURST_END', side, form: b.form, x: body.x, y: body.y });
  }
  function fieldBurst(body, b) {
    if (b?.left == null) return;
    b.until = state.time + b.left; b.left = null;
    if (b.phase !== 'BURST') return;
    if (b.overLimit) b.foe = burstAttackerOf(body);
    becomeArenaForm(body, b);
    const form = `species-${String(b.form).padStart(3, '0')}`;
    if (body === player) body.burstPartnerId = `relay-${form}`; else body.burstSpeciesId = form;
  }
  // A recorded fixed step advances either the presentation or combat. A shared
  // performance admits every legal request on its opening tick, including both teams.
  function beginRelayPerformance(cue) {
    const film = state.relay.performance ??= { elapsed: 0, duration: 0, cues: [] };
    film.cues.push(cue);
    film.duration = Math.max(film.duration, cue.duration);
  }
  function advanceRelayPerformance(film) {
    const next = film.elapsed + DT;
    film.elapsed = next + 1e-8 >= film.duration ? film.duration : next;
    for (const cue of film.cues) {
      const body = cue.side === 'player' ? player : state.rivals[0];
      const shown = cue.kind === 'EVOLVE' ? burstOfBody(body) : null;
      if (cue.kind === 'EVOLVE') { if (shown) shown.performanceAge = Math.min(cue.duration, film.elapsed); }
      else if (cue.actionId != null && body?.action?.id === cue.actionId) body.action.anticipation = Math.min(1, film.elapsed / Math.min(1.1, cue.duration));
    }
    if (film.elapsed + 1e-8 < film.duration) return;
    // Resolve simultaneous waves from the original positions before applying either push.
    const waves = film.cues.filter(cue => cue.kind === 'EVOLVE').map(cue => {
      const foe = cue.side === 'player' ? state.rivals[0] : player;
      const dx = foe.x - cue.x, dy = foe.y - cue.y, gap = Math.hypot(dx, dy);
      const reached = foe.hp > 0 && (foe === player || foe.active) && gap <= 132 && hasSight(cue.x, cue.y, foe.x, foe.y);
      return { cue, foe, reached, dx: gap ? dx / gap : (cue.side === 'player' ? startFacing : -startFacing), dy: gap ? dy / gap : 0 };
    });
    state.relay.performance = null;
    for (const { cue, foe, reached, dx, dy } of waves) {
      let pushed = 0;
      if (reached) for (let i = 0; i < 12; i++) {
        const x = foe.x + dx * 3, y = foe.y + dy * 3;
        if (blocked(x, y, foe.radius, movementKind(foe))) break;
        if (!foe.remote) { foe.x = x; foe.y = y; } pushed += 3;
      }
      emit({ type: 'EVOLUTION_WAVE', side: cue.side, x: cue.x, y: cue.y, radius: 132, pushed });
    }
  }
  /** The whole team is beaten. Its winner stays in its form to the end: a burst that ran out in that last moment never reached
   *  the other device, and the two health bars differed. */
  function teamDown(ours) {
    const relay = state.relay;
    if (!pbRules || bossFight || !relay?.team || !relay.rivals?.length) return false;
    return ours ? relay.team.every((entry, i) => (i === relay.active ? player.hp : entry.hp) <= 0) : relay.rivals.every(rival => rival.hp <= 0);
  }
  function stepArenaBurst(body, b, side, silent = false) {
    if (!b) return;
    const down = !body || body.hp <= 0, display = body === player ? 'burstPartnerId' : 'burstSpeciesId';
    const formId = `species-${String(b.form).padStart(3, '0')}`;
    const meter = meterOf(body);
    const begin = () => {
      spendMeter(body);
      b.phase = 'BURST'; b.until = state.time + (b.overLimit ? OVER_LIMIT_RULES.seconds : b.seconds); b.startedAt = state.time;
      if (body.remote) { b.until += 2; b.netEnd = null; } // its own device calls the end
      else if (body === player) tell('b', b.overLimit ? 1 : 0);
      if (b.overLimit) { b.foe = burstAttackerOf(body); if (body?.cooldowns) body.cooldowns = {}; }
      // A bloodline that heals at the burst (時鋼) restores HP as the shell opens.
      becomeArenaForm(body, b);
      if (relayFilmsOn && !silent) {
        b.performanceAge = 0;
        beginRelayPerformance({ kind: 'EVOLVE', side, x: body.x, y: body.y,
          duration: relayBurstPerformanceSeconds(b) });
      }
      if (b.heal > 0 && body.hp > 0) body.hp = Math.min(body.maxHp, body.hp + body.maxHp * b.heal / 100);
      if (!silent) { body[display] = body === player ? `relay-${formId}` : formId;
        emit({ type: 'BURST', side, form: b.form, tier: b.tier, via: b.via, bloodline: b.bloodline, overLimit: b.overLimit, x: body.x, y: body.y }); }
    };
    if (b.phase === 'CHARGING' && !down && b.gauge >= BURST_RULES.gaugeMaximum) {
      if (b.manual) { b.phase = 'READY'; b.readyAt = state.time; b.requested = false; if (!silent) emit({ type: 'BURST_READY', side, form: b.form }); }
      else if (!meter || body === player || rivalMeterPlan(body) === 'BURST' && !meterHeld(body)) begin();
    } else if (b.phase === 'READY') {
      if (down) b.phase = 'SPENT';
      else if (b.requested) begin();
    } else if (b.phase === 'BURST' && (down || state.time >= b.until && !teamDown(body !== player))) {
      const exhausted = b.netEnd ? b.netEnd === 'EXHAUSTED' : b.overLimit && !down && b.foe && b.foe.hp > 0 && b.bloodline !== OVER_LIMIT_RULES.immuneBloodline;
      b.phase = down ? 'SPENT' : exhausted ? 'EXHAUSTED' : b.overLimit || !b.weak ? 'SPENT' : 'WEAK';
      b.until = state.time + (exhausted ? OVER_LIMIT_RULES.exhaustSeconds : BURST_RULES.weaknessSeconds);
      if (body === player) tell('e', b.phase);
      revertArenaForm(body, b);
      if (!silent && body) { body[display] = null; emit({ type: 'BURST_END', side, form: b.form, exhausted, x: body.x, y: body.y }); }
    } else if ((b.phase === 'WEAK' || b.phase === 'EXHAUSTED') && (down || state.time >= b.until)) b.phase = 'SPENT';
  }
  const burstSnapshot = b => b ? { phase: b.phase, gauge: Math.round(b.gauge), tier: b.tier, form: b.form, startedAt: b.startedAt, via: b.via,
    bloodline: b.bloodline, manual: b.manual, warn: b.phase === 'CHARGING' && b.gauge >= BURST_BATTLE_RULES.warnGauge,
    overLimit: b.overLimit, until: b.left == null && (b.phase === 'BURST' || b.phase === 'EXHAUSTED') ? b.until : null,
    left: b.left ?? null } : null;
  const rivalResonant = (key) => pbRules && (state.relay?.rivalResonance?.includes(key) ?? false);
  const rivalTakenScale = () => (rivalResonant('LUMEN') ? TAXONOMY_RESONANCE.LUMEN.damageTakenPercent / 100 : 1) * (rivalResonant('TRI') ? 100 / TAXONOMY_RESONANCE.TRI.defensePercent : 1);
  const rivalDealtScale = (ultimate) => (rivalResonant('TRI') ? TAXONOMY_RESONANCE.TRI.attackPercent / 100 : 1) * (ultimate && rivalResonant('RIFT') ? TAXONOMY_RESONANCE.RIFT.signaturePercent / 100 : 1);
  const playerTakenScale = () => (resonant('LUMEN') ? TAXONOMY_RESONANCE.LUMEN.damageTakenPercent / 100 : 1) * (resonant('TRI') ? 100 / TAXONOMY_RESONANCE.TRI.defensePercent : 1);
  const playerDealtScale = ultimate => (resonant('TRI') ? TAXONOMY_RESONANCE.TRI.attackPercent / 100 : 1) * (ultimate && resonant('RIFT') ? TAXONOMY_RESONANCE.RIFT.signaturePercent / 100 : 1);
  // The taxonomy element an elemental hit from this caster carries; physical hits carry none.
  const attackElementOf = (caster, moveId) => { const cover = isOwnSpecial(moveId) ? 'own' : coverElement(caster, moveId); return cover && cover !== 'physical' ? speciesTaxonomyForId(caster.speciesId)?.element ?? null : null; };
  // Trial (Owner 2026-11-30, chose the reference's strength): an effective hit x2 and a resisted one x0.5, as in the
  // reference's type chart, so the fighter that counters the foe ends it clearly faster and switching matters. No
  // immunity and no same-type bonus. The approved ring (x1.5 / x0.75, 2026-10-29) stays in the classic rules.
  const TRIAL_ELEMENT_PERCENT = Object.freeze({ [TAXONOMY_EFFECTIVE_PERCENT]: 200, [TAXONOMY_RESISTED_PERCENT]: 50 });
  const taxonomyMultiplier = (attackElement, target) => {
    if (!attackElement) return 1;
    const percent = elementMultiplierPercent(attackElement, speciesTaxonomyForId(target.speciesId)?.element);
    return (pbRules ? TRIAL_ELEMENT_PERCENT[percent] ?? percent : percent) / 100;
  };

  function nova(caster, move, damageScale, moveId, isBasic, actionId) {
    const team = caster.team;
    for (const target of targetsFor(team)) {
      if (distance(target.x, target.y, caster.x, caster.y) > move.radius + (target.radius ?? 20)) continue;
      if (target === player && player.dashGrace > 0) { perfectDodge(caster.x, caster.y); continue; }
      if(relayMode&&!hasSight(caster.x,caster.y,target.x,target.y))continue;
      const hit=strike(target, move.damage * damageScale, move.type, zoneStatus(move), target.x, target.y, relayMode ? coverElement(caster, moveId) : null, relayMode ? attackElementOf(caster, moveId) : null, isBasic, { moveId, move });
      if(relayMode&&!hit)continue;
      if (move.effect !== "ROOT") {
        const d = distance(target.x, target.y, caster.x, caster.y) || 1;
        launch(target, (target.x - caster.x) / d, (target.y - caster.y) / d, DATA_ARENA_ENERGY.launch.NOVA);
      }
    }
    const novaEl = relayMode ? (attackElementOf(caster, moveId) ?? coverElement(caster, moveId)) : null;
    areaElement(caster.x, caster.y, move.radius, move,move.damage*damageScale,relayMode?coverElement(caster,moveId):null);
    if (relayMode) {
      tryTransformVortexAt(caster.x, caster.y, novaEl, moveId, team);
      triggerSurfaceReactionAt(caster.x, caster.y, novaEl, moveId, team, caster.facing >= 0 ? 0 : Math.PI);
      maybeSpawnMoveSurface(caster.x, caster.y, moveId, coverElement(caster, moveId), attackElementOf(caster, moveId), move, team, isBasic, actionId);
    }
    tryRaiseTempPillar(caster.x, caster.y, moveId, relayMode ? coverElement(caster, moveId) : null);
    emit({ type: "NOVA", actionId, casterId: caster.id, team, moveId, x: caster.x, y: caster.y, radius: move.radius, effect: move.effect });
  }

  /** Heavy earth/ice area moves in RELAY can raise a temporary destructible cover pillar on a clear nearby tile. */
  const PILLAR_MOVES = new Set(["quakeSlam", "iceCage", "shardStorm", "whiteout"]);
  function tryRaiseTempPillar(x, y, moveId, arenaElement) {
    if (!relayMode || !PILLAR_MOVES.has(moveId)) return null;
    const activeTemp = grid.props.filter((p) => p.temporary && !p.destroyed).length;
    if (activeTemp >= 4) return null;
    const c0 = grid.cellOf(x), r0 = grid.cellOf(y);
    const offsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const actors = [player, ...state.rivals.filter((r) => r.active && r.hp > 0)];
    for (const [dc, dr] of offsets) {
      const c = c0 + dc, r = r0 + dr;
      const cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
      if (actors.some((a) => distance(a.x, a.y, cx, cy) < cell * 0.92)) continue;
      const before = events.length;
      const prop = grid.spawnTemporaryProp({ col: c, row: r, material: arenaElement === "frost" ? "ICE" : "STONE", hp: 110, ttl: 12, events });
      if (prop) {
        for (let k = before; k < events.length; k++) events[k].t = state.time;
        return prop;
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ 10-element physical-chemistry combos, ground surfaces, vortex evolutions & directional wall shatter
  const MAX_ACTIVE_PUDDLES = 12;

  function spawnSurfacePatch({ kind, x, y, radius = 72, ttl = 8.0, team = "player", moveId = null } = {}) {
    if (!relayMode || !kind) return null;
    const px = clamp(x, 42, worldWidth - 42);
    const py = clamp(y, 42, worldHeight - 42);
    // Merge into an overlapping patch of the same kind so fields stay clean & bounded.
    for (const existing of state.puddles) {
      if (!existing.done && existing.kind === kind && distance(existing.x, existing.y, px, py) <= existing.radius * 0.6) {
        existing.ttl = Math.max(existing.ttl, ttl);
        existing.maxTtl = Math.max(existing.maxTtl, ttl);
        existing.radius = Math.min(130, Math.max(existing.radius, radius));
        return existing;
      }
    }
    while (state.puddles.length >= MAX_ACTIVE_PUDDLES) {
      const oldest = state.puddles.shift();
      if (oldest && !oldest.done) {
        oldest.done = true;
        emit({ type: "SURFACE_EXPIRE", id: oldest.id, kind: oldest.kind, x: oldest.x, y: oldest.y });
      }
    }
    const patch = { id: nextId++, kind, x: px, y: py, radius, ttl, maxTtl: ttl, team, moveId, tickTimer: 0.25, done: false };
    state.puddles.push(patch);
    emit({ type: "SURFACE_SPAWN", id: patch.id, kind, x: px, y: py, radius, ttl, team, moveId });
    return patch;
  }

  function maybeSpawnMoveSurface(x, y, moveId, arenaElement, attackElement, move, team, isBasic = false, actionId = null) {
    if (!relayMode || !v2Mode || isBasic) return null;
    const spec = inferMoveSurfacePatch(moveId, arenaElement, attackElement, move, { isBasic });
    if (!spec) return null;
    const patch = spawnSurfacePatch({ kind: spec.kind, x, y, radius: spec.radius, ttl: spec.ttl, team, moveId });
    // A merged surface can outlive either contributing cast. These ids only guide the camera.
    if (relayFieldControls && patch && actionId != null) {
      patch.cameraActionIds ??= [];
      if (!patch.cameraActionIds.includes(actionId)) patch.cameraActionIds.push(actionId);
    }
    return patch;
  }

  function triggerSurfaceReactionAt(x, y, rawElement, moveId, team, strikeAngle = 0, { depth = 0 } = {}) {
    if (!relayMode || !state.puddles.length || depth > 3) return 0;
    let triggered = 0;
    const snapshot = state.puddles.slice();
    for (const patch of snapshot) {
      if (patch.done) continue;
      if (distance(x, y, patch.x, patch.y) > patch.radius + 36) continue;
      const rx = resolveSurfaceReaction(patch, rawElement, moveId);
      if (!rx) continue;
      triggered++;
      const prevKind = patch.kind;
      const rxRadius = rx.burstRadius ?? patch.radius;
      if (rx.consume) {
        patch.done = true;
        emit({ type: "SURFACE_EXPIRE", id: patch.id, kind: prevKind, x: patch.x, y: patch.y });
      } else if (rx.nextKind) {
        patch.kind = rx.nextKind;
        patch.ttl = rx.nextTtl ?? 6.0;
        patch.maxTtl = patch.ttl;
        patch.radius = Math.min(132, Math.round(patch.radius * (rx.nextRadiusMult ?? 1)));
        patch.team = team ?? patch.team;
      } else if (rx.growRadiusMult) {
        patch.radius = Math.min(138, Math.round(patch.radius * rx.growRadiusMult));
        patch.ttl = Math.max(patch.ttl, rx.extendTtl ?? 5.0);
        patch.maxTtl = Math.max(patch.maxTtl, patch.ttl);
      }
      if (rx.spreadForward && rx.spawnKind) {
        const sx = clamp(patch.x + Math.cos(strikeAngle) * (patch.radius * 1.15), 44, worldWidth - 44);
        const sy = clamp(patch.y + Math.sin(strikeAngle) * (patch.radius * 1.15), 44, worldHeight - 44);
        spawnSurfacePatch({ kind: rx.spawnKind, x: sx, y: sy, radius: Math.round(patch.radius * 0.92), ttl: rx.spawnTtl ?? 5.5, team, moveId });
      }
      if ((rx.burstDamage ?? 0) > 0 || rx.status) {
        const victims = [player, ...state.rivals.filter((r) => r.active && r.hp > 0)];
        for (const target of victims) {
          const isHostile = team ? target.team !== team : true;
          if (!isHostile && rx.kind !== "POISON_IGNITE") continue;
          const d = distance(target.x, target.y, patch.x, patch.y);
          if (d > rxRadius + (target.radius ?? 20)) continue;
          const dmg = (rx.burstDamage ?? 0) * (isHostile ? 1 : 0.4);
          // Trial: a body takes a surface reaction's damage at most once in 0.5 s - a spreading fire fan used to hit
          // once per patch it lit, 14 times in 0.2 s (review 2026-11-30).
          if (pbRules && dmg > 0 && (target.surfaceReactUntil ?? 0) > state.time) continue;
          if (pbRules && dmg > 0) target.surfaceReactUntil = state.time + 0.5;
          if (dmg > 0) {
            strike(target, dmg, "SURFACE_REACT", rx.status ?? null, patch.x, patch.y, rx.paletteKey, null, false);
          } else if (rx.status) {
            applyStatus(target, rx.status);
          }
          if (rx.knockback && d > 1) {
            launch(target, (target.x - patch.x) / d, (target.y - patch.y) / d, rx.knockback);
          }
        }
      }
      emit({
        type: "SURFACE_REACT",
        kind: rx.kind,
        fromKind: prevKind,
        nextKind: rx.nextKind ?? (rx.consume ? null : patch.kind),
        paletteKey: rx.paletteKey,
        x: patch.x,
        y: patch.y,
        radius: rxRadius,
        team
      });
      // Chain-detonate touching puddles of the same kind (e.g. Poison Pool chain explosion like gasoline, Water Freeze/Electrify chain)!
      if (rx.chainSameKind) {
        for (const neighbor of state.puddles) {
          if (neighbor.done || neighbor === patch || neighbor.kind !== prevKind) continue;
          if (distance(patch.x, patch.y, neighbor.x, neighbor.y) <= patch.radius + neighbor.radius + 28) {
            triggered += triggerSurfaceReactionAt(neighbor.x, neighbor.y, rawElement, moveId, team, strikeAngle, { depth: depth + 1 });
          }
        }
      }
    }
    if (state.puddles.some((p) => p.done)) state.puddles = state.puddles.filter((p) => !p.done);
    return triggered;
  }

  function updateSurfacePatches() {
    if (!state.puddles.length) return;
    const actors = [player, ...state.rivals.filter((r) => r.active && r.hp > 0)];
    for (const patch of state.puddles) {
      if (patch.done) continue;
      patch.ttl -= DT;
      if (patch.ttl <= 0) {
        patch.done = true;
        emit({ type: "SURFACE_EXPIRE", id: patch.id, kind: patch.kind, x: patch.x, y: patch.y });
        continue;
      }
      patch.tickTimer -= DT;
      if (patch.tickTimer <= 0) {
        patch.tickTimer = 0.48;
        for (const body of actors) {
          if (body.hp <= 0 || body.burrowed || (body.airZ ?? 0) > 16) continue;
          if (distance(body.x, body.y, patch.x, patch.y) > patch.radius + (body.radius ?? 18) * 0.45) continue;
          if (patch.kind === SURFACE_KINDS.POISON_POOL) {
            applyStatus(body, { poison: AILMENT_RULES.poisonSeconds, poisonStacks: 1, slow: 0.22, slowSeconds: 0.9 });
          } else if (patch.kind === SURFACE_KINDS.WATER_PUDDLE) {
            applyStatus(body, { wet: AILMENT_RULES.wetSeconds });
          } else if (patch.kind === SURFACE_KINDS.ICE_PATCH) {
            applyStatus(body, { slow: 0.38, slowSeconds: 0.9 });
          } else if (patch.kind === SURFACE_KINDS.FIRE_PATCH) {
            applyStatus(body, { burn: 3.0 },patch.cameraActionIds?.at(-1));
          } else if (patch.kind === SURFACE_KINDS.VINE_PATCH) {
            if (body.team !== patch.team) applyStatus(body, { slow: 0.42, slowSeconds: 1.0, poison: AILMENT_RULES.poisonSeconds, poisonStacks: 1 });
          } else if (patch.kind === SURFACE_KINDS.ELECTRIFIED_WATER) {
            applyStatus(body, { paralyze: 2.2 });
            if (body.team !== patch.team) strike(body, 9, "SHOCK", null, patch.x, patch.y, "storm", "THUNDER", false);
          } else if (patch.kind === SURFACE_KINDS.MUD_PATCH) {
            applyStatus(body, { slow: 0.52, slowSeconds: 1.0 });
          }
        }
      }
    }
    if (state.puddles.some((p) => p.done)) state.puddles = state.puddles.filter((p) => !p.done);
  }

  function tryTransformVortexAt(x, y, rawElement, moveId, team) {
    if (!relayMode || !state.zones.length) return null;
    for (const zone of state.zones) {
      if (!zone.vortexLift || zone.done || zone.evolvedKind) continue;
      if (distance(x, y, zone.x, zone.y) > zone.radius + 36) continue;
      const tx = resolveVortexTransform(zone, rawElement, moveId);
      if (!tx) continue;
      zone.evolvedKind = tx.kind;
      zone.canonicalElement = tx.canonicalElement;
      zone.paletteKey = tx.paletteKey;
      zone.radius = Math.round(zone.radius * tx.radiusMult);
      zone.damage = Math.round(zone.damage * tx.damageMult);
      zone.delay = Math.max(zone.delay, zone.t + (tx.extraDelay ?? 0.35));
      zone.evolvedStatus = tx.status ?? null;
      // Immediately apply evolved status to any enemies trapped inside the tornado!
      if (tx.status) {
        for (const target of targetsFor(zone.team)) {
          if (distance(target.x, target.y, zone.x, zone.y) <= zone.radius * 1.45) {
            applyStatus(target, tx.status);
          }
        }
      }
      if (tx.freezeGround) {
        const before = events.length;
        for (let r = grid.cellOf(zone.y - zone.radius); r <= grid.cellOf(zone.y + zone.radius); r++) {
          for (let c = grid.cellOf(zone.x - zone.radius); c <= grid.cellOf(zone.x + zone.radius); c++) {
            if (grid.inBounds(c, r) && distance((c + 0.5) * cell, (r + 0.5) * cell, zone.x, zone.y) <= zone.radius) {
              grid.freezeCell(grid.index(c, r), 6 * stat.iceScale, events, "COMBO");
            }
          }
        }
        for (let k = before; k < events.length; k++) events[k].t = state.time;
      }
      if (tx.igniteGround) {
        const before = events.length;
        for (let r = grid.cellOf(zone.y - zone.radius); r <= grid.cellOf(zone.y + zone.radius); r++) {
          for (let c = grid.cellOf(zone.x - zone.radius); c <= grid.cellOf(zone.x + zone.radius); c++) {
            if (grid.inBounds(c, r) && distance((c + 0.5) * cell, (r + 0.5) * cell, zone.x, zone.y) <= zone.radius) {
              grid.ignite(grid.index(c, r), events, "COMBO");
            }
          }
        }
        for (let k = before; k < events.length; k++) events[k].t = state.time;
      }
      if (tx.spawnPatch) {
        spawnSurfacePatch({ kind: tx.spawnPatch, x: zone.x, y: zone.y, radius: Math.round(zone.radius * 0.9), ttl: 7.5, team: team ?? zone.team, moveId });
      }
      emit({
        type: "ZONE_TRANSFORM",
        id: zone.id,
        kind: tx.kind,
        paletteKey: tx.paletteKey,
        x: zone.x,
        y: zone.y,
        radius: zone.radius,
        delay: Math.max(0.15, zone.delay - zone.t),
        team: team ?? zone.team
      });
      return tx;
    }
    return null;
  }

  function reactAndShatterWall(prop, damage, rawElement, moveId, team, strikeAngle, { melee = false, cause = "IMPACT" } = {}) {
    if (!prop || prop.destroyed) return false;
    const wasDestroyed = prop.destroyed;
    const px = (prop.col + prop.width / 2) * cell;
    const py = (prop.row + prop.height / 2) * cell;
    let totalDamage = damage * (melee && prop.temporary ? 2.5 : 1.0);
    const rx = relayMode ? resolveWallElementReaction(prop, rawElement, moveId) : null;
    if (rx) {
      totalDamage *= rx.damageMult ?? 1;
      if (rx.igniteRadius) {
        const beforeIgn = events.length;
        grid.igniteAt(px, py, events, "COMBO");
        for (let k = beforeIgn; k < events.length; k++) events[k].t = state.time;
      }
      if (rx.spawnPatch) {
        spawnSurfacePatch({ kind: rx.spawnPatch, x: px, y: py, radius: 74, ttl: 7.0, team: team ?? "player", moveId });
      }
      const rxRadius = rx.conductRadius ?? rx.steamRadius ?? rx.igniteRadius ?? 100;
      for (const target of targetsFor(team ?? "player")) {
        const d = distance(target.x, target.y, px, py);
        if (d > rxRadius + (target.radius ?? 20)) continue;
        if (rx.burstDamage) strike(target, rx.burstDamage, "WALL_REACT", rx.status ?? null, px, py, rawElement, null, false);
        else if (rx.status) applyStatus(target, rx.status);
        if (rx.knockback && d > 1) launch(target, (target.x - px) / d, (target.y - py) / d, rx.knockback);
      }
      emit({ type: "WALL_REACT", kind: rx.kind, material: prop.material, x: px, y: py, radius: rxRadius, team });
    }
    const before = events.length;
    const hit = grid.damageProp(prop, totalDamage, events, cause, rawElement);
    for (let k = before; k < events.length; k++) events[k].t = state.time;
    if (!wasDestroyed && prop.destroyed && prop.temporary && relayMode) {
      const shatter = buildWallShatterShards(prop, strikeAngle, team ?? "player", Math.max(18, damage));
      for (const s of shatter.shards) {
        spawnProjectile({
          casterId: team === "player" ? player.id : (state.rivals[0]?.id ?? 0),
          kind: s.kind, owner: s.owner, moveId: s.moveId,
          x: px + Math.cos(s.angle) * 18, y: py + Math.sin(s.angle) * 18,
          vx: s.vx, vy: s.vy, radius: s.radius, damage: s.damage,
          range: s.range, travelled: 0, pierce: 0, hits: new Set(),
          onHit: s.onHit, onTerrain: null, knockback: s.knockback, hp: 0,
          arenaElement: s.arenaElement, attackElement: s.attackElement,
          guardBreak: s.guardBreak, isWallShard: true, shardMaterial: s.shardMaterial
        });
      }
      emit({ type: "WALL_SHATTER", material: shatter.material, canonical: shatter.canonical, x: px, y: py, angle: strikeAngle, count: shatter.shards.length, team });
    }
    return hit;
  }

  function tryMoveFreeze(move, target) {
    if (target.hp <= 0 || !move?.freezeChance || random() >= move.freezeChance) return;
    if ((target.ccImmune ?? 0) > 0) return;
    const seconds = move.freezeSeconds ?? 2.5;
    applyStatus(target, { root: seconds, freeze: true });
    target.frostPrismAt = state.time;
    target.frostBubbleSeconds = move.prismDelay ?? 1.4;
    target.frostPrismFacets = Boolean(move.prismFacets);
    target.frostPrismUntil = state.time + seconds;
  }

  function zoneStatus(move) {
    if (move.effect === "ROOT") return { root: move.rootSeconds ?? 1 };
    if (move.effect === "SLOW") return { slow: move.slow ?? 0.5, slowSeconds: move.slowSeconds ?? 2 };
    if (move.effect === "IGNITE") return { burn: 2 };
    return null;
  }

  /** One resolved burst: fire thaws ice or lights fuel; frost freezes water. */
  function areaElement(x, y, radius, move,damage=move.damage,element=null) {
    const before = events.length;
    if(damage>0)grid.damagePropsInRadius(x,y,radius,damage,events,move.effect==="IGNITE"?"FIRE":"SKILL",element);
    const span = radius / cell;
    for (let r = grid.cellOf(y - radius); r <= grid.cellOf(y + radius); r++) for (let c = grid.cellOf(x - radius); c <= grid.cellOf(x + radius); c++) {
      if (!grid.inBounds(c, r) || Math.hypot(c + 0.5 - x / cell, r + 0.5 - y / cell) > span) continue;
      const i = grid.index(c, r);
      if (move.effect === "IGNITE") {
        if(grid.ice[i]>0)grid.meltAt((c+.5)*cell,(r+.5)*cell,DATA_ARENA_GRID_RULES.emberIceMelt,events);
        else grid.ignite(i, events, "SKILL");
      }
      if (move.freezeWater || (!relayMode && move.effect === "ROOT")) grid.freezeCell(i, 7 * stat.iceScale, events, "SKILL");
    }
    // Ice puts fire out: a freezing burst douses burning ground in its radius.
    if (move.freezeWater || (!relayMode && move.effect === "ROOT")) grid.applyWater(x, y, span, events);
    for (let k = before; k < events.length; k++) events[k].t = state.time;
    if (move.effect === "IGNITE" && events.slice(before).some(e=>e.type==='FIRE_IGNITE'||e.type==='PROP_HIT'&&e.cause==='FIRE')) chain("BURN", x, y);
    if ((move.freezeWater || (!relayMode && move.effect === "ROOT")) && events.slice(before).some((e) => e.type === "FIRE_OUT")) chain("STEAM", x, y);
    if ((move.freezeWater || (!relayMode && move.effect === "ROOT")) && events.slice(before).some((e) => e.type === "ICE_FORM")) chain("FROST", x, y);
  }

  // Report only a recipient whose HP actually changed during this resolved contact.
  // The existing damage events retain their HUD/audio roles and share this contact identity.
  /** Hold a fighter in a move's grip: it can do nothing of its own until the grip ends. A gatekeeper is not carried, so not held. */
  function grip(target, seconds, holderId = null) {
    // Online, only the held fighter's own device knows that it was caught.
    if (!(seconds > 0) || !(target?.hp > 0) || target.zoneBoss || target.remote) return;
    target.gripBy = holderId;
    if (!bossFight && !target.cast?.ultimate) breakCharge(target, 'BROKEN');
    target.gripUntil = Math.max(target.gripUntil ?? 0, state.time + seconds);
    target.hitstun = Math.max(target.hitstun ?? 0, seconds + DT);
  }
  function confirmMoveContact(start, oldHp, target, source, casterId, x, y, angle, extra = null) {
    if (!source.moveId || source.actionId == null || !(target.hp < oldHp)) return;
    if (pbRules && (extra?.hitIndex ?? 0) === 0 && (target.guardTimer ?? 0) <= 0) grip(target, PB_GRIP_SECONDS[source.moveId] ?? 0, casterId);
    const contact = { actionId: source.actionId, instanceId: source.id ?? source.actionId,
      casterId, targetId: target.id, moveId: source.moveId, x, y, angle, ...(source.gold == null ? {} : {gold: source.gold}), ...(extra ?? {}) };
    for (let i = start; i < events.length; i++) {
      if (['RIVAL_HIT', 'PLAYER_HIT', 'SKILL_HIT'].includes(events[i].type)) events[i].contact = contact;
    }
    if (source.live) reactions?.struck(source, target); // steel that lightning has jumped to
    const tuning = PB_MOVE_TUNING[source.moveId];
    if (relayMode && tuning?.poisonPerHit && target.hp > 0 && (target.guardTimer ?? 0) <= 0 && random() < tuning.poisonPerHit) {
      applyStatus(target, { poison: AILMENT_RULES.poisonSeconds, poisonStacks: 1 });
    }
    if (relayMode && tuning?.freezeChance && (extra?.hitIndex ?? 0) === 0 && (target.guardTimer ?? 0) <= 0) {
      tryMoveFreeze(tuning, target);
    }
    if (relayMode && (target.guardTimer ?? 0) <= 0 && extra?.final !== false) {
      if (tuning?.burnChance && target.hp > 0 && random() < tuning.burnChance) {
        applyStatus(target, { burn: 3 },source.actionId);
      }
      if (tuning?.venomFang && target.hp > 0 && random() < 0.50) {
        inflictPbPoison(target, source.moveId, true,source.actionId);
      }
      if (tuning?.drainShare) {
        const caster = casterId === player.id ? player : state.rivals.find(r => r.id === casterId);
        if (caster && caster.hp > 0) {
          const restored = Math.min(caster.maxHp - caster.hp, Math.round((oldHp - target.hp) * tuning.drainShare));
          caster.hp += restored;
          emit({ type:'MOVE_DRAIN', moveId:source.moveId, actionId:source.actionId, amount:restored, x:caster.x, y:caster.y });
        }
      }
      if (tuning?.attackDropChance && target.hp > 0 && random() < tuning.attackDropChance && !target.zoneBoss) {
        applyStatDelta(target,{atk:-1});
      }
      if (tuning?.specialDropChance && target.hp > 0 && random() < tuning.specialDropChance && !target.zoneBoss) {
        target.specialAttackStage = clamp((target.specialAttackStage ?? 0) - 1, -2, 4);
      }
      if (tuning?.selfAfterHit) {
        const owner = casterId === player.id ? player : state.rivals.find(r => r.id === casterId);
        if (owner && owner.lastStatCostAction !== source.actionId) {
          owner.lastStatCostAction = source.actionId;
          const delta = tuning.selfAfterHit;
          applyStatDelta(owner,delta);
          if (delta.specialAttack) owner.specialAttackStage = clamp((owner.specialAttackStage ?? 0)+delta.specialAttack,-2,4);
          emit({type:'STAT_BUFF',side:owner===player?'player':'rival',moveId:source.moveId,artId:source.moveId,gain:delta,x:owner.x,y:owner.y});
        }
      }
      if (source.move?.chainCuts && extra?.final) {
        const owner = casterId === player.id ? player : state.rivals.find(r => r.id === casterId);
        if (owner) owner.lastCut = {level:source.move.cutLevel, until:state.time+8};
      }
      if (target.hp > 0 && tuning?.paralyzeChance && random() < tuning.paralyzeChance) {
        applyStatus(target, { paralyze: AILMENT_RULES.paralyzeSeconds });
        if (tuning.thunderCloud) target.thunderFallUntil = state.time + target.paralyze;
      }
      if (tuning?.flinchChance && random() < tuning.flinchChance) {
        target.hitstun = Math.max(target.hitstun ?? 0, 0.38);
        emit({ type: 'MOVE_FLINCH', moveId: source.moveId, targetId: target.id, x, y });
      }
      if (tuning?.defenseDropChance && random() < tuning.defenseDropChance) applyStatDelta(target, { def: -1 });
    }
    emit({ type: 'MOVE_CONTACT', contact });
  }

  // Trial claw combos: each landed swing is drawn where claw meets body (the near edge of the struck body).
  function emitClawHit(caster, target, lunge, hitIndex, final) {
    const d = distance(caster.x, caster.y, target.x, target.y) || 1, edge = (target.radius ?? 20) * 0.6;
    emit({ type: "FLURRY_HIT", casterId: caster.id, side: caster === player ? "player" : "rival", actionId: lunge.actionId, moveId: lunge.moveId, hitIndex, final,
      x: target.x - (target.x - caster.x) / d * edge, y: target.y - (target.y - caster.y) / d * edge, angle: Math.atan2(target.y - caster.y, target.x - caster.x) });
  }
  function axelFloorPoint(cross, progress) {
    const arc = 4 * progress * (1 - progress) * cross.bend;
    return {
      x: cross.fromX + (cross.toX - cross.fromX) * progress + cross.perpX * arc,
      y: cross.fromY + (cross.toY - cross.fromY) * progress + cross.perpY * arc,
    };
  }

  // Pick an open arc and landing on the far side at takeoff. A blocked landing is a missed kick.
  function axelRoute(caster, target, lunge, side) {
    const gap = (caster.radius + target.radius) * 1.55;
    const cross = { fromX: caster.x, fromY: caster.y, aimX: target.x, aimY: target.y,
      perpX: lunge.dirY, perpY: -lunge.dirX, side };
    const kind = movementKind(caster);
    for (const depth of [12, -12, 36, -36]) {
      cross.toX = target.x + side * lunge.dirX * gap + cross.perpX * depth;
      cross.toY = target.y + side * lunge.dirY * gap + cross.perpY * depth;
      for (const bend of [0, 30, -30, 60, -60]) {
        cross.bend = bend;
        let open = true;
        for (let step = 1; step <= 20; step++) {
          const p = axelFloorPoint(cross, step / 20);
          if (blocked(p.x, p.y, caster.radius * 0.83, kind)) { open = false; break; }
        }
        if (open) return cross;
      }
    }
    return { ...cross, toX: caster.x, toY: caster.y, bend: 0, blocked: true };
  }

  function advanceAxelCross(caster, lunge) {
    const combo = lunge.combo;
    const target = combo.target;
    if (!combo.cross) {
      combo.cross = axelRoute(caster, target, lunge, combo.i === 1 ? 1 : -1);
    }
    const cross = combo.cross;
    // Hold the contact pose for the final 0.22 s. Lock the landing spot at takeoff so the target can evade.
    const airtime = lunge.comboHits[combo.i].dt - 0.22;
    const slide = lunge.move?.crossSlideSeconds;
    const progress = slide ? clamp((lunge.comboHits[combo.i].dt - combo.timer) / slide, 0, 1)
      : clamp(1 - combo.timer / airtime, 0, 1);
    const ease = progress * progress * (3 - 2 * progress);
    const next = axelFloorPoint(cross, ease);
    moveBody(caster, next.x - caster.x, next.y - caster.y, movementKind(caster));
    const landingHeight = combo.i === 1 ? 34 : 38 * clamp(combo.timer / 0.14, 0, 1);
    const takeoffHeight = combo.i === 1 ? 24 : 34;
    lunge.axelLift = slide ? 8 + 14 * Math.sin(Math.PI * progress) : takeoffHeight * (1 - progress) + landingHeight * progress
      + Math.sin(Math.PI * progress) * (combo.i === 1 ? 48 : 62);
    if (Math.abs(cross.aimX - caster.x) > 2) caster.facing = cross.aimX > caster.x ? 1 : -1;
  }

  /** Whoever is caught in a combo is staggered from its first blow to its last (Owner 2026-12-29), until it dashes or guards its
   *  way out. An armoured charge or a special is not stopped; a gatekeeper never is. */
  function holdForCombo(caster, combo) {
    const { target } = combo;
    if (!pbRules || bossFight || target.zoneBoss || combo.freed) return;
    if (target.recall || (target.guardTimer ?? 0) > 0 || (target.dashTimer ?? 0) > 0 || (target.invulnerable ?? 0) > 0) { combo.freed = true; return; }
    if (target.cast?.armour || target.cast?.ultimate || distance(caster.x, caster.y, target.x, target.y) > 230) return;
    target.hitstun = Math.max(target.hitstun ?? 0, 3.5 * DT);
  }
  /** What a fighter that plays itself does in a foe's combo: one try to get out, a moment after it was caught. "dash", "guard" or null. */
  function breakOutTry(body, foe, chance, canDash) {
    const combo = foe?.lunge?.combo;
    if (!pbRules || bossFight || combo?.target !== body || combo.freed || combo.tried || !((body.hitstun ?? 0) > 0) || !canBreakOut(body)) return null;
    combo.caughtAt ??= state.time;
    if (state.time - combo.caughtAt < 0.3) return null;
    combo.tried = true;
    if (random() >= chance) return null;
    return canDash ? 'dash' : (body.guardCooldown ?? 0) <= 0 && (body.guardTimer ?? 0) <= 0 ? 'guard' : null;
  }

  /** The later strikes of a multi-hit blow (PB_MOVE_BY_MOVE_20261127): the caster stays on the target and hits on a beat. */
  function tickLungeCombo(caster, lunge) {
    const combo = lunge.combo, hits = lunge.comboHits, target = combo.target;
    if (caster.hp <= 0 || (caster.hitstun ?? 0) > 0) { interruptAction(caster, caster.hp <= 0 ? "KO" : "HITSTUN", true); return; }
    if (!target || target.hp <= 0) { caster.lunge = null; return; }
    combo.timer -= DT;
    if (pbRules && PB_GRIP_COMBOS.has(lunge.moveId)) grip(target, 2.5 * DT); // held from blow to blow, free as soon as the move breaks off
    else holdForCombo(caster, combo);
    const axel = Boolean(lunge.move?.axelCross);
    if (axel) advanceAxelCross(caster, lunge);
    if (combo.timer > 0) return;
    const h = hits[combo.i], last = combo.i === hits.length - 1;
    const reach = ((target.radius ?? 20) + (caster.radius ?? 18)) * 2.6;
    let connected = false;
    const canLand = !axel || (
      !combo.cross.blocked &&
      distance(caster.x, caster.y, combo.cross.toX, combo.cross.toY) <= caster.radius * 0.65 &&
      !(target.dashGrace > 0 || target.invulnerable > 0) &&
      distance(target.x, target.y, combo.cross.aimX, combo.cross.aimY) < (target.radius ?? 20) + 24 &&
      hasSight(caster.x, caster.y, target.x, target.y)
    );
    if (canLand && distance(target.x, target.y, caster.x, caster.y) <= reach) {
      const before = events.length, oldHp = target.hp;
      const landed = strike(target, lunge.damage * h.share, "LUNGE", null, target.x, target.y, lunge.arenaElement, lunge.attackElement, lunge.isBasic, { moveId: lunge.moveId, actionId: lunge.actionId });
      if (landed) {
        connected = target.hp < oldHp;
        const angle = axel ? Math.atan2(target.y - caster.y, target.x - caster.x) : Math.atan2(lunge.dirY, lunge.dirX);
        confirmMoveContact(before, oldHp, target, lunge, caster.id, target.x, target.y, angle, { meleeCombo: true, hitIndex: combo.i, final: last });
        if (lunge.flurry) emitClawHit(caster, target, lunge, combo.i, last);
        const finalKnock = last && relayMode && !lunge.pinTarget ? Math.max(h.knock ?? 0, 420) : (h.knock ?? 0);
        if (finalKnock && connected && h.knockDelay) {
          caster.delayedKnock = { target, until: state.time + h.knockDelay, dx: lunge.dirX, dy: lunge.dirY, speed: finalKnock };
        } else if (finalKnock) launch(target, lunge.dirX, lunge.dirY, finalKnock);
      }
    }
    if (axel) {
      combo.cross = null;
      if (!connected || last) {
        emit({
          type: "AXEL_RESULT", moveId: lunge.moveId, actionId: lunge.actionId,
          x: target.x, y: target.y, count: combo.i + Number(connected),
          missed: !connected, side: caster === player ? "player" : "rival",
        });
        caster.lunge = null;
        return;
      }
    }
    combo.i++;
    if (combo.i >= hits.length) {
      if (lunge.reboundSpeed) launch(caster, -lunge.dirX, -lunge.dirY, lunge.reboundSpeed);
      caster.lunge = null;
      return;
    }
    combo.timer = hits[combo.i].dt;
  }

  function tickSpark(caster, lunge) {
    const end = lunge.corners[lunge.corner], dx = end.x - caster.x, dy = end.y - caster.y;
    const gap = Math.hypot(dx,dy), step = Math.min(lunge.speed*DT, gap);
    const nx = caster.x+dx*step/(gap || 1), ny = caster.y+dy*step/(gap || 1);
    if (!blocked(nx,ny,caster.radius*0.8,movementKind(caster))) {
      caster.x=nx; caster.y=ny;
      if (gap>0.01) { lunge.dirX=dx/gap; lunge.dirY=dy/gap; }
      if (lunge.corner === 2) {
        for (const target of targetsFor(caster.team)) {
          if (target.hp<=0 || target.recall || distance(caster.x,caster.y,target.x,target.y) > lunge.width/2+target.radius ||
              !hasSight(caster.x,caster.y,target.x,target.y)) continue;
          if (target === player && player.dashGrace > 0) continue;
          const hit = strikeMove(lunge,caster.id,Math.atan2(dy,dx),target,lunge.damage,'LUNGE',null,
            target.x,target.y,lunge.arenaElement,lunge.attackElement,false,{move:lunge.move,moveId:lunge.moveId,actionId:lunge.actionId});
          if (!hit) continue;
          const separation = Math.max(56,(target.radius + caster.radius)*1.45);
          const gap = Math.hypot(caster.x-target.x,caster.y-target.y);
          if (gap>0.01 && gap<separation) {
            moveBody(caster,(caster.x-target.x)*(separation/gap-1),(caster.y-target.y)*(separation/gap-1),movementKind(caster));
          }
          launch(caster,-lunge.dirX,-lunge.dirY,135);
          caster.lunge=null;
          return;
        }
      }
      if (gap > step + 0.01) return;
      if (++lunge.corner < lunge.corners.length) return;
    }
    emit({type:'MOVE_WHIFF',moveId:lunge.moveId,actionId:lunge.actionId,casterId:caster.id,team:caster.team,x:caster.x,y:caster.y});
    caster.lunge=null;
  }

  function updateLunge(caster) {
    const lunge = caster.lunge;
    if (!lunge) return;
    if (lunge.corners) { tickSpark(caster, lunge); return; }
    if (lunge.combo) { tickLungeCombo(caster, lunge); return; }
    // A blow that winds up at the target (PB_MOVE_BY_MOVE_20261127): it stands there for strikeDelay, then lands.
    if (lunge.pending) {
      if (caster.hp <= 0 || (caster.hitstun ?? 0) > 0) { interruptAction(caster, caster.hp <= 0 ? "KO" : "HITSTUN", true); return; }
      if (!(lunge.pending.afterPass && lunge.left > 0)) {
        lunge.pending.timer -= DT;
        if (lunge.move?.axelCross) {
          lunge.axelLift = 24 * Math.sin(Math.PI / 2 * clamp(1 - lunge.pending.timer / lunge.pending.total, 0, 1));
        }
        if (lunge.pending.timer > 0) return;
        lunge.forceHit = lunge.pending.target; lunge.pending = null; lunge.delayDone = true; lunge.left = Math.max(lunge.left, 0.5);
      }
    }
    if (lunge.bank) {
      const bank = lunge.bank;
      bank.age += DT;
      const t = clamp((bank.age - 0.13) / bank.duration, 0, 1);
      const u = t*t*(3-2*t);
      const bend = bank.bend*Math.sin(Math.PI*t);
      const nx = bank.x + (lunge.home.x-bank.x)*u - lunge.dirY*bend;
      const ny = bank.y + (lunge.home.y-bank.y)*u + lunge.dirX*bend;
      if (!blocked(nx,ny,caster.radius*0.8,movementKind(caster))) {
        caster.x = nx; caster.y = ny;
        if (t < 1) return;
      }
      caster.facing = lunge.dirX >= 0 ? 1 : -1;
      caster.facing8 = relayFacing8(lunge.home.angle);
      caster.lunge = null;
      return;
    }
    const lungeTotal = Math.max(1, lunge.total ?? lunge.left);
    const lungeCurve = relayMode ? brawlerEaseOutVelocity(1 - clamp(lunge.left / lungeTotal, 0, 1), 0.28) : 1;
    const step = Math.min(lunge.left, lunge.speed * lungeCurve * DT);
    const kind = movementKind(caster);
    const nx = caster.x + lunge.dirX * step, ny = caster.y + lunge.dirY * step;
    if (blocked(nx, ny, caster.radius * 0.8, kind)) {
      const strikeAngle = Math.atan2(lunge.dirY, lunge.dirX);
      for(const prop of grid.props) {
        if(prop.destroyed||lunge.hits.has(prop.id))continue;
        const px=clamp(nx,prop.col*cell,(prop.col+prop.width)*cell),py=clamp(ny,prop.row*cell,(prop.row+prop.height)*cell);
        if(distance(nx,ny,px,py)<=caster.radius*.8+4){
          reactAndShatterWall(prop, lunge.damage, lunge.attackElement ?? lunge.arenaElement, lunge.moveId, caster.team, strikeAngle, { melee: true, cause: "LUNGE" });
          lunge.hits.add(prop.id);
        }
      }
      lunge.left = 0;
    }
    else { caster.x = nx; caster.y = ny; lunge.left -= step; }
    if (relayMode) {
      const strikeAngle = Math.atan2(lunge.dirY, lunge.dirX);
      tryTransformVortexAt(caster.x, caster.y, lunge.attackElement ?? lunge.arenaElement, lunge.moveId, caster.team);
      triggerSurfaceReactionAt(caster.x, caster.y, lunge.attackElement ?? lunge.arenaElement, lunge.moveId, caster.team, strikeAngle);
    }
    for (const target of targetsFor(caster.team)) {
      if (lunge.pending || lunge.hits.has(target.id)) continue;
      if (distance(target.x, target.y, caster.x, caster.y) <= lunge.width / 2 + (target.radius ?? 20) || lunge.forceHit === target) {
        if (target.remote && !lunge.told) { lunge.told = true; tell('h', lunge.moveId); }
        if (relayMode && lunge.strikeDelay && !lunge.delayDone && !target.lunge) {
          if (lunge.passThrough) {
            // Uninterrupted pass-through first, then fire delayed iai hit after stopping on the far side.
            const beyond = ((target.radius ?? 20) + (caster.radius ?? 18)) * 1.9;
            lunge.left = Math.max(0, (target.x - caster.x) * lunge.dirX + (target.y - caster.y) * lunge.dirY) + beyond;
            lunge.pending = { target, timer: lunge.strikeDelay, total: lunge.strikeDelay, afterPass: true };
            return;
          }
          const reach = ((target.radius ?? 20) + (caster.radius ?? 18)) * (lunge.standOff ?? 1.8), gap = distance(target.x, target.y, caster.x, caster.y);
          if (gap < reach && gap > 0.01) { caster.x = target.x - (target.x - caster.x) / gap * reach; caster.y = target.y - (target.y - caster.y) / gap * reach; }
          lunge.pending = { target, timer: lunge.strikeDelay, total: lunge.strikeDelay }; lunge.left = 0;
          return;
        }
        lunge.forceHit = null;
        lunge.hits.add(target.id);
        lunge.reachedFighter = true;
        if (target === player && player.dashGrace > 0) { perfectDodge(caster.x, caster.y); continue; }
        if(relayMode&&!hasSight(caster.x,caster.y,target.x,target.y))continue;
        const beforeContact = events.length, oldHp = target.hp;
        const opposingMelee = lunge.move?.retaliateWindow && (target.cast?.move?.type === 'LUNGE' || target.lunge?.pending);
        const wasGuarded = relayMode && (target.guardTimer ?? 0) > 0 && !lunge.guardBreak;
        const comboHits = relayMode ? lunge.comboHits : null;
        const hit=strike(target, lunge.damage * (comboHits ? comboHits[0].share : 1), "LUNGE", { slow: 0.3, slowSeconds: 0.6 }, target.x, target.y, lunge.arenaElement, lunge.attackElement, lunge.isBasic, { actionId: lunge.actionId, guardBreak: Boolean(lunge.guardBreak), moveId: lunge.moveId, move: lunge.move });
        if (hit) confirmMoveContact(beforeContact, oldHp, target, lunge, caster.id, target.x, target.y, Math.atan2(lunge.dirY, lunge.dirX), comboHits ? { meleeCombo: true, hitIndex: 0, final: false } : null);
        if (hit && !wasGuarded && lunge.move?.silenceSeconds && target.hp < oldHp)
          target.silencedUntil = state.time + lunge.move.silenceSeconds;
        if (hit && !wasGuarded && opposingMelee && target.hp < oldHp) {
          interruptAction(target, 'CLASH', true);
          emit({ type: 'CLASH', kind: 'PAYBACK_CLASH', x: target.x, y: target.y });
        }
        const gain = lunge.contactGain;
        if (hit && target.hp < oldHp && gain && random() < gain.chance) {
          const atk = caster.atkStage ?? 0, def = caster.defStage ?? 0;
          applyStatDelta(caster, gain);
          emit({ type: "STAT_BUFF", side: caster === player ? "player" : "rival", moveId: lunge.moveId,
            gain: { atk: caster.atkStage - atk, def: caster.defStage - def }, x: caster.x, y: caster.y });
        }
        if (hit && lunge.flurry) emitClawHit(caster, target, lunge, 0, false);
        if (relayMode && !hit && target.contactShield && target.barrier > 0) { lunge.left = 0; break; }
        if(relayMode&&!hit)continue;
        if (wasGuarded) {
          // PB-Rank Guard Deflect: guarded melee bounces attacker back cleanly instead of sticking on top.
          const reach = ((target.radius ?? 20) + (caster.radius ?? 18)) * Math.max(lunge.standOff ?? 1.8, 1.55), gap = distance(target.x, target.y, caster.x, caster.y);
          if (gap < reach && gap > 0.01) { caster.x = target.x - (target.x - caster.x) / gap * reach; caster.y = target.y - (target.y - caster.y) / gap * reach; }
          launch(caster, -lunge.dirX, -lunge.dirY, 270);
          lunge.left = 0;
          break;
        }
        const pbMinKnock = relayMode && !comboHits && !lunge.pinTarget
          ? (lunge.damage >= 42 ? 560 : lunge.damage >= 24 ? 420 : 280)
          : 0;
        const appliedKnock = comboHits ? (comboHits[0].knock ?? 0) : Math.max(lunge.knock ?? DATA_ARENA_ENERGY.launch.LUNGE, pbMinKnock);
        if (hit && target.hp < oldHp && lunge.move?.throwDelay && !wasGuarded) {
          caster.delayedKnock = { target, until: state.time + lunge.move.throwDelay, dx: lunge.dirX, dy: lunge.dirY, speed: appliedKnock };
        } else if (lunge.knockAngle) {
          const a = Math.atan2(lunge.dirY,lunge.dirX) + (lunge.dirX < 0 ? -1 : 1) * lunge.knockAngle;
          launch(target, Math.cos(a), Math.sin(a), appliedKnock);
        } else if (lunge.sideKnock) launch(target, -lunge.dirY, lunge.dirX, appliedKnock);
        else launch(target, lunge.dirX, lunge.dirY, appliedKnock);
        if (comboHits && hit && comboHits.length > 1 && !target.lunge) lunge.combo = { target, i: 1, timer: comboHits[1].dt };
        // RELAY: a dash that connects stops at arm's reach instead of running into the body
        // (2026-11-26 blind review: "the caster ends clipped inside the target").
        if (relayMode && lunge.passThrough && !target.lunge) {
          if (lunge.delayDone) {
            lunge.left = 0;
          } else {
            // The dash carries on through the struck body and ends a body-width beyond it.
            const beyond = ((target.radius ?? 20) + (caster.radius ?? 18)) * 1.9;
            lunge.left = Math.max(0, (target.x - caster.x) * lunge.dirX + (target.y - caster.y) * lunge.dirY) + beyond;
          }
        } else if (relayMode && !lunge.rebound && !target.lunge) {
          // Drawn bodies are wider than their hit circles: stand a body-width off (PB-Rank separation floor >= 1.5x).
          const reach = ((target.radius ?? 20) + (caster.radius ?? 18)) * (lunge.move?.contactSpacing ?? Math.max(lunge.standOff ?? 1.8, 1.5)), gap = distance(target.x, target.y, caster.x, caster.y);
          if (gap < reach && gap > 0.01) { caster.x = target.x - (target.x - caster.x) / gap * reach; caster.y = target.y - (target.y - caster.y) / gap * reach; }
          lunge.left = 0;
          // A staged move hops back off the target after the blow (wait for final combo hit when multi-hit).
          const recoilSpd = lunge.reboundSpeed ?? (lunge.damage >= 35 && !lunge.combo ? 185 : 0);
          if (recoilSpd && !lunge.combo) launch(caster, -lunge.dirX, -lunge.dirY, recoilSpd);
        }
        if (lunge.rebound) {
          // UTURN_STRIKE: strike then spring back cleanly to safe spacing!
          launch(caster, -lunge.dirX, -lunge.dirY, 310);
          lunge.left = 0;
          break;
        }
      }
    }
    if (lunge.left <= 0) {
      if (lunge.combo || lunge.pending) return;
      if (caster.remote && !lunge.reachedFighter && (lunge.hold = (lunge.hold ?? ARENA_NET.rushHold) - DT) > 0) return;
      if (lunge.home && targetsFor(caster.team).some(t=>lunge.hits.has(t.id))) {
        const dx = lunge.home.x-caster.x, dy = lunge.home.y-caster.y;
        const samples = Math.max(8,Math.ceil(Math.hypot(dx,dy)/8));
        const clearArc = bend => {
          for (let i=1;i<=samples;i++) {
            const t=i/samples, u=t*t*(3-2*t), offset=bend*Math.sin(Math.PI*t);
            if (blocked(caster.x+dx*u-lunge.dirY*offset,caster.y+dy*u+lunge.dirX*offset,caster.radius*0.8,movementKind(caster))) return false;
          }
          return true;
        };
        const bend = [28,-28,0].find(clearArc) ?? 0;
        lunge.bank = {x:caster.x, y:caster.y, bend, age:0, duration:clamp(Math.hypot(dx,dy)/940,0.18,0.55)};
        caster.facing = lunge.dirX >= 0 ? -1 : 1;
        caster.facing8 = relayFacing8(lunge.home.angle + Math.PI);
        return;
      }
      if (lunge.secondDash) {
        const foe = caster === player ? state.rivals[0] : player;
        if (foe && foe.hp > 0 && distance(caster.x, caster.y, foe.x, foe.y) < 320) {
          const ang = Math.atan2(foe.y - caster.y, foe.x - caster.x);
          lunge.secondDash = false;
          lunge.dirX = Math.cos(ang); lunge.dirY = Math.sin(ang);
          lunge.left = 110; lunge.damage *= 0.72; lunge.hits.clear();
          caster.facing = lunge.dirX >= 0 ? 1 : -1;
          caster.facing8 = relayFacing8(ang);
          emit({ type: "DASH", x: caster.x, y: caster.y, dirX: lunge.dirX, dirY: lunge.dirY });
          return;
        }
      }
      if (pbRules && !lunge.isBasic && !lunge.reachedFighter)
        emit({ type: "MOVE_WHIFF", actionId: lunge.actionId, casterId: caster.id, team: caster.team, moveId: lunge.moveId, x: caster.x, y: caster.y, angle: Math.atan2(lunge.dirY, lunge.dirX) });
      caster.lunge = null;
      if (caster === player && grid.surfaceAt(player.x, player.y) === "WATER") startFall();
    }
  }

  function advanceWindFront(zone) {
    const { move, angle, x, y } = zone;
    const c = Math.cos(angle), s = Math.sin(angle);
    const front = 32 + zone.t * move.windCone;
    for (const target of targetsFor(zone.team)) {
      if (target.hp <= 0 || target.barrier > 0 || zone.hits.has(target.id)) continue;
      const dx = target.x - x, dy = target.y - y;
      const along = dx*c + dy*s, across = Math.abs(dy*c - dx*s);
      if (along < 0 || along > move.range || along > front ||
          across > 20 + along*0.34 || !hasSight(x,y,target.x,target.y)) continue;
      zone.hits.add(target.id);
      const oldHp = target.hp, start = events.length;
      strike(target, zone.damage, "SKILL", {}, target.x, target.y, zone.arenaElement, zone.attackElement, false,
        { actionId: zone.actionId, moveId: zone.moveId, move });
      if (target.hp >= oldHp) continue;
      confirmMoveContact(start, oldHp, target, zone, zone.caster, target.x, target.y, angle);
      if ((target.guardTimer ?? 0) <= 0) {
        const oldSpeed = target.spdStage ?? 0;
        applyStatDelta(target, { spd: -1 });
        if (target.spdStage < oldSpeed) emit({ type: "SPEED_FELL", targetId: target.id, x: target.x, y: target.y, moveId: zone.moveId });
      }
    }
    zone.done = front >= move.range;
  }

  // Both casts acquire one fighter. Check the actual recipient again when the wisp or claws arrive.
  function advanceSpectralCapture(zone) {
    const caster = zone.caster === player.id ? player : state.rivals.find(body => body.id === zone.caster);
    const target = zone.targetId === player.id ? player : state.rivals.find(body => body.id === zone.targetId);
    const active = caster && caster.hp > 0 && caster.speciesId === zone.casterSpecies &&
      target && target.hp > 0 && target.active !== false && caster.active !== false &&
      (target !== player || !['DOWNED','DEFEATED','FALLING'].includes(player.state)) && target.speciesId === zone.targetSpecies;
    if (!active || zone.done) {
      if (caster?.coffinAction === zone.actionId) caster.coffinHiddenUntil = 0;
      if (target?.coffinAction === zone.actionId) target.coffinHeldUntil = 0;
      zone.done = true;
      return;
    }
    if (zone.t < zone.delay) return;
    if (!zone.seized) {
      if (target.recall || target.guardTimer > 0 || target.barrier > 0 || target.invulnerable > 0 ||
          target.dashGrace > 0 || (target.coffinHeldUntil ?? 0) > state.time ||
          distance(caster.x,caster.y,target.x,target.y) > zone.move.range + target.radius ||
          distance(zone.x,zone.y,target.x,target.y) > zone.radius + target.radius ||
          !hasSight(caster.x,caster.y,target.x,target.y)) {
        zone.done = true;
        return;
      }
      if (zone.move.confuseLight && target.zoneBoss) {
        emit({ type: 'SUPPORT_FAILED', immune: true, moveId: zone.moveId, actionId: zone.actionId, x: target.x, y: target.y });
        zone.done = true;
        return;
      }
      if (zone.move.confuseLight) {
        target.confuseAction = zone.actionId;
        target.confusedUntil = state.time + 1.55;
        target.hitstun = Math.max(target.hitstun ?? 0, 0.20);
        emit({type:'SPECTRAL_CONFUSED',moveId:zone.moveId,actionId:zone.actionId,targetId:target.id,x:target.x,y:target.y});
        zone.done = true;
        return;
      }
      zone.seized = true;
      zone.fromX = target.x; zone.fromY = target.y;
      const gap = Math.max(1,distance(caster.x,caster.y,target.x,target.y));
      const mouth = Math.min(26,gap);
      zone.mouthX = caster.x + (target.x-caster.x)*mouth/gap;
      zone.mouthY = caster.y + (target.y-caster.y)*mouth/gap;
      zone.bonus = [target.poison,target.burn,target.paralyze,target.root,target.sleep,target.slowTimer].some(v => v > 0) ||
        (target.confusedUntil ?? 0) > state.time ? 1.5 : 1;
      target.coffinAction = caster.coffinAction = zone.actionId;
      if (target.cast) {
        emit({type:'CAST_INTERRUPTED',actionId:target.cast.actionId,moveId:target.cast.moveId,casterId:target.id});
        removeTelegraph(`cast:${target.id}`);
      }
      if (target === player && (target.cast || target.lunge)) tell('x', 'SEIZED', 1);
      if (!target.remote) target.cast = target.lunge = null;
      emit({type:'COFFIN_SEIZED',moveId:zone.moveId,actionId:zone.actionId,targetId:target.id,x:target.x,y:target.y});
    }
    const age = zone.t - zone.delay;
    const drag = clamp((age-0.60)/0.25,0,1);
    const eject = clamp((age-3.15)/0.27,0,1);
    const progress = drag * (1-eject);
    const wx = zone.fromX + (zone.mouthX - zone.fromX)*progress;
    const wy = zone.fromY + (zone.mouthY - zone.fromY)*progress;
    moveBody(target,wx-target.x,wy-target.y,movementKind(target));
    caster.recovery = Math.max(caster.recovery ?? 0,0.06);
    caster.root = Math.max(caster.root ?? 0,0.06);
    target.hitstun = Math.max(target.hitstun ?? 0,0.06);
    target.recovery = Math.max(target.recovery ?? 0,0.06);
    target.coffinHeldUntil = state.time+0.06;
    // Owner 2026-12-29: only the one who strikes goes unseen; the held one stays in sight for every blow.
    if (age >= 0.60 && age < 3.46) caster.coffinHiddenUntil = state.time + 0.055;
    const beats = [1.58,2.06,2.57,3.16];
    if (zone.hitIndex < beats.length && age >= beats[zone.hitIndex]) {
      const index = zone.hitIndex++;
      const before = events.length, oldHp = target.hp;
      const damage = zone.damage * zone.bonus * [0.215,0.195,0.20,0.39][index];
      strike(target,damage,'ZONE',null,target.x,target.y,zone.arenaElement,zone.attackElement,false,
        {actionId:zone.actionId,moveId:zone.moveId,move:zone.move});
      confirmMoveContact(before,oldHp,target,zone,zone.caster,target.x,target.y,zone.angle,{hitIndex:index,final:index===3});
    }
    if (age >= 3.50) {
      target.coffinHeldUntil = caster.coffinHiddenUntil = 0;
      zone.done = true;
    }
  }


  function advanceMindZone(zone) {
    const {move} = zone;
    if (zone.t < (move.crownBeats?.[zone.beat] ?? zone.delay)) return;
    zone.done = true;
    if (state.relay.active !== zone.ownSlot || state.relay.enemyIndex !== zone.enemySlot) return;
    const caster = zone.caster === player.id ? player : state.rivals.find(r=>r.id === zone.caster);
    const target = caster && chainFoeOf(caster);
    if (!(caster?.hp > 0 && target?.hp > 0) || target.id !== zone.targetId || target.recall) return;
    if (move.nightWell) {
      if (distance(zone.x,zone.y,target.x,target.y) <= zone.radius + target.radius &&
          !(target.invulnerable > 0 || target.dashGrace > 0 || target.barrier > 0 || target.guardTimer > 0)) {
        applyStatus(target,{sleep:move.sleepSeconds});
      }
      return;
    }
    if (move.dreamSiphon && !(target.sleep > 0)) return;
    const final = !move.crownBeats || zone.beat === move.crownBeats.length - 1;
    const share = move.crownCrush ? (final ? 0.48 : 0.13) : 1;
    const start = events.length, before = target.hp;
    const angle = Math.atan2(target.y-caster.y,target.x-caster.x);
    strike(target,zone.damage*share,'ZONE',null,target.x,target.y,zone.arenaElement,zone.attackElement,false,
      {moveId:zone.moveId,move,actionId:zone.actionId});
    confirmMoveContact(start,before,target,zone,zone.caster,target.x,target.y,angle,{hitIndex:zone.beat,final});
    zone.beat++;
    zone.done = final || target.hp <= 0;
  }
  function updateZones() {
    for (const zone of state.zones) {
      if (zone.held) continue; // the ray it belongs to pushes at a flame (dataArenaReactions.js)
      zone.t += DT;
      if (zone.move?.nightWell || zone.move?.dreamSiphon || zone.move?.crownCrush) {
        advanceMindZone(zone);
        continue;
      }
      if (zone.move?.coffinGrip || zone.move?.confuseLight) {
        advanceSpectralCapture(zone);
        continue;
      }
      if (zone.move?.venomCast) {
        if (zone.t >= zone.delay) resolveVenomCast(zone);
        continue;
      }
      if (zone.move?.windCone) {
        advanceWindFront(zone);
        continue;
      }
      // V2 VORTEX_PULL: draws enemies inward, lifts them physically off the ground (`airZ`),
      // and spirals them around the 3D tornado funnel before flinging them down on burst!
      if (zone.pullForce > 0 && zone.t < zone.delay && !zone.done) {
        const liftProg = clamp(zone.t / Math.max(0.25, zone.delay * 0.72), 0, 1);
        for (const target of targetsFor(zone.team)) {
          const dx = target.x - zone.x;
          const dy = target.y - zone.y;
          const d = Math.hypot(dx, dy);
          if (d <= zone.radius * 1.48 && (target.guardTimer ?? 0) <= 0) {
            const nx = d > 1 ? dx / d : Math.cos(zone.t * 8);
            const ny = d > 1 ? dy / d : Math.sin(zone.t * 8);
            // Radial inward pull toward funnel wall (keeps a tight ~22px spiral orbit radius)
            const radialSpeed = d > 22 ? zone.pullForce : -zone.pullForce * 0.25;
            // Tangential whirlwind orbit around the tornado eye!
            const swirlSpeed = zone.vortexLift ? 215 : 0;
            const mx = (-nx * radialSpeed - ny * swirlSpeed) * DT;
            const my = (-ny * radialSpeed + nx * swirlSpeed) * DT;
            moveBody(target, mx, my, movementKind(target));
            if (zone.vortexLift) {
              target.vortexHeld = 0.16;
              target.vortexSpin = (target.vortexSpin ?? 0) + DT * 16;
              const targetZ = Math.round(Math.sin(liftProg * Math.PI * 0.5) * 74 + Math.sin(zone.t * 18) * 6);
              target.airZ = Math.max(target.airZ ?? 0, targetZ);
            }
          }
        }
      }
      if (zone.t < zone.delay || zone.done) continue;
      zone.done = true;
      for (const target of targetsFor(zone.team)) {
        const d = distance(target.x, target.y, zone.x, zone.y);
        if (d > zone.radius + (target.radius ?? 20) * 0.5) continue;
        if (target === player && player.dashGrace > 0) { perfectDodge(zone.x, zone.y); continue; }
        if(relayMode&&!hasSight(zone.x,zone.y,target.x,target.y))continue;
        const oldHp = target.hp, before = events.length;
        strike(target, zone.damage, "ZONE", zone.evolvedStatus ?? zoneStatus(zone.move), zone.x, zone.y, zone.arenaElement, zone.canonicalElement ?? zone.attackElement, false, { actionId: zone.actionId ?? null, guardBreak: Boolean(zone.guardBreak), moveId: zone.moveId, move: zone.move });
        if (zone.pulseIndex != null) confirmMoveContact(before, oldHp, target, zone, zone.caster, target.x, target.y, zone.angle ?? 0, { hitIndex: zone.pulseIndex, final: zone.pulseIndex === (zone.pulseCount ?? 2) - 1 });
        if (zone.vortexLift) {
          target.vortexHeld = 0;
          const ox = d > 1 ? (target.x - zone.x) / d : Math.cos(zone.angle ?? 0);
          const oy = d > 1 ? (target.y - zone.y) / d : Math.sin(zone.angle ?? 0);
          launch(target, ox, oy, 290);
        }
      }
      areaElement(zone.x, zone.y, zone.radius, zone.move,zone.damage,zone.arenaElement);
      if (relayMode && !zone.move.radialSalvo && !zone.move.zoneHits && !zone.move.effectiveOnWater) {
        triggerSurfaceReactionAt(zone.x, zone.y, zone.canonicalElement ?? zone.attackElement ?? zone.arenaElement, zone.moveId, zone.team, zone.angle ?? 0);
        maybeSpawnMoveSurface(zone.x, zone.y, zone.moveId, zone.arenaElement, zone.canonicalElement ?? zone.attackElement, zone.move, zone.team, false, zone.actionId);
      }
      tryRaiseTempPillar(zone.x, zone.y, zone.moveId, zone.arenaElement);
      emit({ type: "ZONE_BURST", actionId: zone.actionId, instanceId: zone.id, casterId: zone.caster, moveId:zone.moveId, team: zone.team, x: zone.x, y: zone.y, radius: zone.radius, effect: zone.move.effect });
    }
    if (state.zones.some((zone) => zone.done)) state.zones = state.zones.filter((zone) => !zone.done);
  }

  function spawnShockwave({ team, x, y, moveId, maxRadius = 200, duration = 0.45, damage = 24, arenaElement = null, attackElement = null, guardBreak = false, actionId = null, casterId = null }) {
    state.shockwaves.push({
      id: nextId++, team, x, y, moveId, actionId, casterId,
      radius: 26, maxRadius, t: 0, duration,
      damage, arenaElement, attackElement, guardBreak,
      hits: new Set()
    });
  }

  function updateShockwaves() {
    if (!state.shockwaves.length) return;
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.t += DT;
      const p = clamp(sw.t / sw.duration, 0, 1);
      sw.radius = 26 + (sw.maxRadius - 26) * p;
      const band = 34;
      for (const target of targetsFor(sw.team)) {
        if (sw.hits.has(target.id)) continue;
        const d = distance(target.x, target.y, sw.x, sw.y);
        if (Math.abs(d - sw.radius) <= band + (target.radius ?? 20) * 0.5) {
          sw.hits.add(target.id);
          if (target === player && player.dashGrace > 0) { perfectDodge(sw.x, sw.y); continue; }
          const stagedWave = PB_MOVE_TUNING[sw.moveId]?.groundWave;
          if (stagedWave && target.burrowed) continue;
          // Authentic Dig vs Earthquake counterplay: ground shockwave hits burrowed foes for 2x damage & pops them out!
          const burrowedMult = target.burrowed ? 2.0 : 1.0;
          if (target.burrowed) { target.burrowed = false; target.burrow = null; target.invulnerable = 0; target.airZ = 52; }
          const hit = strikeMove(sw, sw.casterId, 0, target, sw.damage * burrowedMult, "SHOCKWAVE", stagedWave ? null : { slow: 0.25, slowSeconds: 0.7 }, stagedWave ? target.x : sw.x, stagedWave ? target.y : sw.y, sw.arenaElement, sw.attackElement, false, { guardBreak: sw.guardBreak || burrowedMult > 1, moveId: sw.moveId });
          const nx = d > 1 ? (target.x - sw.x) / d : 1, ny = d > 1 ? (target.y - sw.y) / d : 0;
          if (!stagedWave || hit) launch(target, nx, ny, stagedWave ? PB_MOVE_TUNING[sw.moveId].knockback : 240);
        }
      }
      // Expanding shockwaves shatter temporary shield walls radially outward!
      if (relayMode) {
        for (const prop of grid.props) {
          if (prop.destroyed || !prop.temporary || sw.hits.has(prop.id)) continue;
          const px = (prop.col + prop.width / 2) * cell, py = (prop.row + prop.height / 2) * cell;
          const d = distance(px, py, sw.x, sw.y);
          if (Math.abs(d - sw.radius) <= band + cell * 0.5) {
            sw.hits.add(prop.id);
            reactAndShatterWall(prop, sw.damage, sw.attackElement ?? sw.arenaElement, sw.moveId, sw.team, Math.atan2(py - sw.y, px - sw.x), { melee: true, cause: "SHOCKWAVE" });
          }
        }
      }
      if (p >= 1) {
        if (relayMode && sw.moveId !== 'pb-264') {
          triggerSurfaceReactionAt(sw.x, sw.y, sw.attackElement ?? sw.arenaElement, sw.moveId, sw.team, 0);
          maybeSpawnMoveSurface(sw.x, sw.y, sw.moveId, sw.arenaElement, sw.attackElement, { v2Archetype: "SHOCKWAVE_RING" }, sw.team, false, sw.actionId);
        }
        state.shockwaves.splice(i, 1);
      }
    }
  }

  function updateGroundSpikes() {
    if (!state.groundSpikes.length) return;
    for (let i = state.groundSpikes.length - 1; i >= 0; i--) {
      const gs = state.groundSpikes[i];
      gs.timer -= DT;
      if (gs.timer <= 0 && gs.stepIndex < gs.count) {
        const sx = clamp(gs.startX + Math.cos(gs.angle) * (gs.stepIndex * gs.spacing), 42, worldWidth - 42);
        const sy = clamp(gs.startY + Math.sin(gs.angle) * (gs.stepIndex * gs.spacing), 42, worldHeight - 42);
        gs.stepIndex++;
        gs.timer = gs.interval;
        if (blocked(sx, sy, 14, "forced")) { state.groundSpikes.splice(i, 1); continue; }
        emit({ type: "GROUND_SPIKE_ERUPT", moveId: gs.moveId, team: gs.team, x: sx, y: sy, angle: gs.angle, index: gs.stepIndex });
        if (relayMode) {
          triggerSurfaceReactionAt(sx, sy, gs.attackElement ?? gs.arenaElement, gs.moveId, gs.team, gs.angle);
          if (gs.stepIndex === gs.count) maybeSpawnMoveSurface(sx, sy, gs.moveId, gs.arenaElement, gs.attackElement, { v2Archetype: "GROUND_SPIKES" }, gs.team, false, gs.actionId);
        }
        for (const target of targetsFor(gs.team)) {
          if (distance(target.x, target.y, sx, sy) <= 56 + (target.radius ?? 20) * 0.5) {
            if (target === player && player.dashGrace > 0) { perfectDodge(sx, sy); continue; }
            const hitMult = gs.hits.has(target.id) ? 0.45 : 1.0;
            gs.hits.add(target.id);
            strikeMove(gs, gs.casterId, gs.angle ?? 0, target, gs.damage * hitMult, "GROUND_SPIKE", { slow: 0.25, slowSeconds: 0.65 }, sx, sy, gs.arenaElement, gs.attackElement, false, { guardBreak: gs.stepIndex === gs.count, moveId: gs.moveId });
            target.airZ = Math.max(target.airZ ?? 0, 36);
            launch(target, Math.cos(gs.angle), Math.sin(gs.angle), 185);
          }
        }
      }
      if (gs.stepIndex >= gs.count) state.groundSpikes.splice(i, 1);
    }
  }

  function resolveFateBond(body, attacker, previousHp, incomingActionId) {
    const bond = body.fateBond;
    if (!bond || body.hp > 0 || previousHp <= 0 || state.time > bond.until || !attacker || attacker.hp <= 0 ||
        attacker.id !== bond.targetId || state.relay.active !== bond.ownSlot || state.relay.enemyIndex !== bond.rivalSlot ||
        (incomingActionId != null && incomingActionId < (attacker.fateBondFirstAction ?? 0))) return;
    body.fateBond = attacker.fateBond = null;
    if (attacker.remote) tell('f', bond.rivalSlot);
    else {
      attacker.hp = 0;
      if (attacker === player) finishPlayerDown();
      else finishRivalDown(attacker);
    }
    emit({type:'FATE_BOND_FULFILLED', moveId:'pb-053', actionId:bond.actionId, incomingActionId,
      casterId:body.id,targetId:attacker.id,x:body.x,y:body.y,toX:attacker.x,toY:attacker.y});
  }
  function finishPlayerDown() {
    player.hp = 0;
    tellSoon();
    setPlayerState(player.revives > 0 ? "DOWNED" : "DEFEATED");
    laser.firing = false;
    emit({ type: "PLAYER_DOWN", revivesLeft: player.revives, x: player.x, y: player.y });
  }
  function finishRivalDown(rival) {
    if (bossFight?.state.reserve || bossFight?.state.rage) return;
    rival.koCounted = true;
    state.kills++;
    if (relayMode && state.relay) state.relay.defeatedCount = (state.relay.defeatedCount ?? 0) + 1;
    emit({ type: "RIVAL_KO", rivalId: rival.definitionId, speciesId: rival.speciesId, kills: state.kills, x: rival.x, y: rival.y });
  }
  function recordBraceHit(body, attacker, previousHp) {
    const brace = body.metalBrace;
    if (!brace || !attacker || body.hp >= previousHp || state.time > brace.until) return;
    brace.taken += previousHp - body.hp;
    brace.attackerId = attacker.id;
  }

  function tickMetalBrace(caster) {
    const brace = caster.metalBrace;
    if (state.time < brace.until) return;
    if (brace.taken > 0 && state.time < brace.returnAt) {
      if (!brace.announced) {
        brace.announced = true;
        emit({ type: 'RETURN_STRIKE_READY', x: caster.x, y: caster.y, moveId: brace.moveId });
      }
      return;
    }
    caster.metalBrace = null;
    const target = chainFoeOf(caster);
    if (!brace.taken || !target || target.id !== brace.attackerId || target.hp <= 0 || caster.hp <= 0 ||
        distance(caster.x, caster.y, target.x, target.y) > brace.range || !hasSight(caster.x, caster.y, target.x, target.y)) {
      emit({ type: 'MOVE_WHIFF', casterId: caster.id, team: caster.team, actionId: brace.actionId, moveId: brace.moveId, x: caster.x, y: caster.y });
      return;
    }
    const oldHp = target.hp, start = events.length;
    const angle = Math.atan2(target.y - caster.y, target.x - caster.x);
    const amount = brace.taken * brace.multiplier;
    const options = { actionId: brace.actionId, fixedDamage: amount };
    if (target === player) hurtPlayer(amount, 'COUNTER', caster.x, caster.y, options);
    else damageRival(target, amount, 'COUNTER', options);
    if (target.hp >= oldHp) return;
    caster.burstPulse = { at: state.time, dur: 0.20 };
    confirmMoveContact(start, oldHp, target, brace, caster.id, target.x, target.y, angle);
    launch(target, Math.cos(angle), Math.sin(angle), 475);
  }

  function tickKit(caster, regenScale = 1) {
    const grip = caster.delayedKnock;
    if (grip && state.time >= grip.until) {
      caster.delayedKnock = null;
      if (caster.hp > 0 && grip.target.hp > 0 && grip.target.active !== false &&
        distance(caster.x, caster.y, grip.target.x, grip.target.y) < 165 && (caster.hitstun ?? 0) <= 0) {
        launch(grip.target, grip.dx, grip.dy, grip.speed);
      }
    }
    if ((caster.hurtTimer ?? 0) > 0) caster.hurtTimer = Math.max(0, caster.hurtTimer - DT);
    if (relayMode) {
      caster.recovery = Math.max(0, (caster.recovery ?? 0) - DT);
      caster.followThrough = Math.max(0, (caster.followThrough ?? 0) - DT);
      tickWeapon(caster);
      // The strike pose and the hop back, counted from the end of the rush (Owner 2026-12-20 「在他放完招式前應該是不能移動」).
      // A blow that staggers the caster ends its move.
      if ((caster.hitstun ?? 0) > 0 || caster.hp <= 0) caster.playOut = 0;
      else if (!caster.lunge) caster.playOut = Math.max(0, (caster.playOut ?? 0) - DT);
      if ((caster.abilityCooldown ?? 0) > 0) caster.abilityCooldown = Math.max(0, caster.abilityCooldown - DT);
      if ((caster.intimidateTimer ?? 0) > 0) caster.intimidateTimer = Math.max(0, caster.intimidateTimer - DT);
      if (state.tournament?.status === "FIGHT" && caster.hp > 0) {
        const ab = abilityOf(caster);
        if (ab?.id === "SPEED_BOOST" && (caster.spdStage ?? 0) < 2) {
          caster.speedBoostTimer = (caster.speedBoostTimer ?? 0) + DT;
          if (caster.speedBoostTimer >= 6.0) {
            caster.speedBoostTimer = 0;
            caster.spdStage = Math.min(2, (caster.spdStage ?? 0) + 1);
            emit({ type: "ABILITY_PROC", side: caster === player ? "player" : "rival", abilityId: "SPEED_BOOST", x: caster.x, y: caster.y });
          }
        }
      }
      if (!caster.cast && !caster.lunge && caster.recovery <= 0 && !inShow(caster)) caster.action = null; // in 3v3 it lasts as long as it is shown: its chain waits for that
      if (caster.hp <= 0) { caster.cast = caster.lunge = caster.action = null; removeTelegraph(`cast:${caster.id}`); return; }
    }
    for (const id in caster.cooldowns) if (caster.cooldowns[id] > 0) caster.cooldowns[id] = Math.max(0, caster.cooldowns[id] - DT);
    // Plan A (PbRank rhythm): unified RELAY V2 uses rapid low-delay TP recovery so 4 active moves flow cleanly on independent cooldowns.
    const regenDelay = v2Mode ? 0.2 : DATA_ARENA_ENERGY.regenDelay;
    if (state.time - caster.energySpentAt >= regenDelay) {
      const baseRegen = v2Mode ? 26 : DATA_ARENA_ENERGY.regen;
      const regen = caster === player
        ? (v2Mode ? Math.max(stat.energyRegen, baseRegen * (1 + upgradeValue(upgrades, "energyRegen"))) : stat.energyRegen)
        : baseRegen * regenScale;
      caster.energy = Math.min(DATA_ARENA_ENERGY.max, caster.energy + regen * DT);
    }
    if (caster.barrier > 0) caster.barrier = Math.max(0, caster.barrier - DT);
    if (caster.contactShield && caster.barrier <= 0) caster.contactShield = null;
    if (caster.domeMoveId && caster.barrier <= 0) caster.domeMoveId = null;
    if (caster.metalBrace) tickMetalBrace(caster);
    if (caster.regen) tickRegen(caster);
    tickGuard(caster);
    tickTacticalStates(caster);
    tickStatus(caster);
    updateCast(caster);
    updateLunge(caster);
  }

  /** The player's slot 2-4 and ultimate inputs. A press made mid-dash, mid-windup or
   * mid-lunge is buffered briefly and fires on the first usable step, so no tap is lost. */
  let kitBuffer = null;
  // In a gatekeeper fight a slot press that links the open chain goes through while the last move is still playing out.
  const linkPress = (slot) => pbRules && Number.isInteger(slot) && (chainCanLink(player, kitMoveIds(player)[slot]) || slashFollowup(player, kitMoveIds(player)[slot]));
  function relayPowerReady() {
    const id = player.kit.ultimate;
    return player.hp > 0 && state.tournament.status === 'FIGHT' && !player.recall
      && (player.state === 'NORMAL' || player.state === 'RIDING') && player.recovery <= 0 && !inShow(player)
      && (!pbRules || !(player.hitstun > 0)) && burstOfBody(player)?.phase !== 'EXHAUSTED'
      && powerCharged(player) && player.energy >= (moveFor(id, true)?.energy ?? Infinity) && canCast(player, id);
  }
  function playerKitInput(input) {
    // 3v3 (2026-12-28): a tap made while the fighter is busy with its own move is kept until that one has been shown to its
    // end (Owner 2026-12-29); one tap, the latest. AUTO has its
    // own called move, and a gatekeeper fight keeps the rule it was tuned with.
    const keepsTaps = pbRules && !bossFight && state.controlMode !== "AUTO";
    const acting = keepsTaps && Boolean((player.beam && !player.beam.dead) || moveInPlay(player) || player.homeRun); // no move goes out now
    const usableFor = (slot) => (player.state === "NORMAL" || player.state === "RIDING") && !player.cast && !player.lunge && !acting && (!relayMode || (inShow(player) ? Boolean(slashFollowup(player, kitMoveIds(player)[slot])) : player.recovery <= 0 || linkPress(slot)));
    if (input.ult || Number.isInteger(input.cast)) {
      const usableNow = usableFor(input.cast);
      const cooling = keepsTaps && !usableNow && !input.ult && remainingCooldown(player, kitMoveIds(player)[input.cast]) > Math.max(DATA_ARENA_RELAY.tapMemory, player.recovery ?? 0, player.playOut ?? 0);
      // A move that will still be cooling is refused at once: it neither waits nor takes the place of a good tap.
      if (cooling) emit({ type: "CAST_REFUSED", reason: "COOLDOWN", slot: input.cast });
      else if (usableNow || state.aiSettings.inputBuffer !== false) {
        // A pointed press keeps its aim relative to the caster, so a buffered cast still goes where it was pointed.
        const pointed = !input.autoAim && input.aimX !== null ? { dx: input.aimX - player.x, dy: input.aimY - player.y } : null;
        kitBuffer = { ult: input.ult, cast: Number.isInteger(input.cast) ? input.cast : null, autoAim: input.autoAim, pointed, left: DATA_ARENA_ENERGY.inputBuffer, struck: false };
      }
    }
    if (!kitBuffer) return;
    // Being struck is not being busy: only the usual quarter second is left of a tap made before the blow.
    if (keepsTaps && (player.hitstun ?? 0) > 0) kitBuffer.struck = true;
    if (!usableFor(kitBuffer.cast)) {
      const busy = keepsTaps && (acting || moveLocked(player) || player.lunge || player.recovery > 0 || player.state === "DASH");
      if (!busy || kitBuffer.struck) kitBuffer.left -= DT;
      if (kitBuffer.left <= 0) kitBuffer = null;
      return;
    }
    const request = kitBuffer;
    kitBuffer = null;
    const ids = kitMoveIds(player);
    const aimFor = (range) => (request.pointed ? { x: player.x + request.pointed.dx, y: player.y + request.pointed.dy } : autoAim(player, range, true));
    if (request.ult) {
      if (relayMode ? relayPowerReady() : player.ult >= DATA_ARENA_ENERGY.ultMax) {
        const move = moveFor(player.kit.ultimate, true);
        const aim = aimFor(move.range ?? 600);
        beginCast(player, player.kit.ultimate, aim.x, aim.y, { ultimate: true });
        return;
      }
      emit({ type: "CAST_REFUSED", reason: "ULT_NOT_READY" });
    }
    if (request.cast !== null && request.cast >= 0 && request.cast < ids.length) {
      const id = ids[request.cast], move = moveFor(id);
      if (!canCast(player, id)) emit({ type: "CAST_REFUSED", reason: supportGone(player, id) ? "SPENT" : relayMode && supportSpent(player, move.support) ? "NO_EFFECT" : artRestricted(player, id) ? "BUSY" : (player.cooldowns[id] ?? 0) > 0 ? "COOLDOWN" : "ENERGY", slot: request.cast });
      else {
        const foe = relayMode ? state.rivals[0] : null;
        const closeMelee = relayMode && (move.type === "LUNGE" || (move.type === "NOVA" && !move.selfBuff && !move.selfHeal && !move.magnetRiseSeconds && !move.dischargeArc && !move.clearHazards && !move.returnDamage && !move.soundCone && !move.windCone && !move.encore && !move.taunt && !move.summonHail && !move.veilSeconds)) && request.autoAim && foe && foe.active && foe.hp > 0;
        const reach = move.approachReach ?? (move.type === "LUNGE" ? (move.distance ?? 200) + 18 : (move.radius ?? 110) + 10);
        if (closeMelee && distance(player.x, player.y, foe.x, foe.y) > reach && distance(player.x, player.y, foe.x, foe.y) < reach + BRAWLER_COMBAT_RULES.autoApproachMax) {
          player.approach = { kind: "CAST", moveId: id, ultimate: false, target: foe, reach, ttl: TACTICAL_CAPS.autoApproachMaxSeconds };
          emit({ type: "APPROACH_START", side: "player", moveId: id, x: player.x, y: player.y });
        } else {
          const aim = aimFor(move.range ?? move.distance ?? 400);
          beginCast(player, id, aim.x, aim.y);
        }
      }
    }
  }

  // ------------------------------------------------------------------ laser
  function updateLaser(input) {
    if (relayMode) {
      laser.firing = false; laser.heat = 0;
      if (input.fire && player.state === 'NORMAL' && canCast(player, RELAY_ACTION_PROFILES[partner.id].basic)) {
        const aim = input.autoAim || input.aimX === null ? autoAim(player, 620) : { x: input.aimX, y: input.aimY };
        beginCast(player, RELAY_ACTION_PROFILES[partner.id].basic, aim.x, aim.y);
      }
      return;
    }
    laser.hitTimer = Math.max(0, laser.hitTimer - DT);
    const canFire = (player.state === "NORMAL" || player.state === "RIDING") && !laser.overheated && !player.cast && !player.lunge && (!relayMode || player.recovery <= 0);
    laser.firing = Boolean(input.fire && canFire);
    if (!laser.firing) {
      laser.heat = Math.max(0, laser.heat - stat.cooling * DT);
      if (laser.overheated) {
        laser.overheatTimer -= DT;
        if (laser.overheatTimer <= 0 && laser.heat <= stat.heatCapacity * 0.35) {
          laser.overheated = false;
          emit({ type: "LASER_READY" });
        }
      }
      laser.igniteAccum = 0;
      return;
    }
    state.stats.laserSeconds += DT;
    laser.heat += partner.heatPerSecond * DT;
    if (laser.heat >= stat.heatCapacity) {
      laser.heat = stat.heatCapacity;
      laser.overheated = true;
      laser.overheatTimer = DATA_ARENA_PLAYER.laser.overheatLock;
      laser.firing = false;
      emit({ type: "OVERHEAT", x: player.x, y: player.y });
      return;
    }
    const dx = Math.cos(laser.angle), dy = Math.sin(laser.angle);
    const ox = player.x + dx * (player.radius + 4), oy = player.y + dy * (player.radius + 4);
    const range = DATA_ARENA_PLAYER.laser.range;
    const wall = grid.raycast(ox, oy, dx, dy, range);
    const halfWidth = stat.laserWidth / 2;
    const hits = [];
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const t = rayCircle(ox, oy, dx, dy, enemy.x, enemy.y, enemy.radius + halfWidth);
      if (t >= 0 && t <= wall) hits.push({ t, kind: "ENEMY", target: enemy });
    }
    const boss = state.boss;
    if (boss && boss.state === "FIGHT") {
      const t = rayCircle(ox, oy, dx, dy, boss.x, boss.y, boss.radius + halfWidth);
      if (t >= 0 && t <= wall) hits.push({ t, kind: "BOSS", target: boss });
    }
    for (const rival of state.rivals) {
      if (!rival.active || rival.hp <= 0) continue;
      const t = rayCircle(ox, oy, dx, dy, rival.x, rival.y, rival.radius + halfWidth);
      if (t >= 0 && t <= wall) hits.push({ t, kind: "RIVAL", target: rival });
    }
    for (const pod of state.pods) {
      if (pod.respawn > 0) continue;
      const t = rayCircle(ox, oy, dx, dy, pod.x, pod.y, pod.radius + halfWidth);
      if (t >= 0 && t <= wall) hits.push({ t, kind: "POD", target: pod });
    }
    for (const projectile of state.projectiles) {
      if (projectile.dead || (projectile.kind !== "ORB" && projectile.kind !== "SHARD")) continue;
      const t = rayCircle(ox, oy, dx, dy, projectile.x, projectile.y, projectile.radius + halfWidth);
      if (t >= 0 && t <= wall) hits.push({ t, kind: projectile.kind, target: projectile });
    }
    hits.sort((a, b) => a.t - b.t);
    const damage = stat.laserDps * DT;
    let pierceLeft = stat.pierce;
    let end = wall, endKind = wall < range ? "WALL" : "RANGE";
    const flash = laser.hitTimer <= 0;
    for (const hit of hits) {
      if (hit.kind === "ORB") {
        hit.target.dead = true;
        state.stats.orbsErased++;
        emit({ type: "CANCEL", rule: "LASER_ERASES_ORB", x: hit.target.x, y: hit.target.y });
        continue;
      }
      if (hit.kind === "SHARD") {
        hit.target.hp -= damage;
        end = hit.t; endKind = "SHARD";
        if (flash) emit({ type: "SHARD_BLOCK", x: hit.target.x, y: hit.target.y });
        if (hit.target.hp <= 0) {
          hit.target.dead = true;
          state.stats.shardsBroken++;
          emit({ type: "CANCEL", rule: "LASER_BREAKS_SHARD", x: hit.target.x, y: hit.target.y });
        }
        break;
      }
      if (hit.kind === "POD") {
        hit.target.hp -= damage;
        if (hit.target.hp <= 0) burstPod(hit.target);
        end = hit.t; endKind = "TARGET";
        break;
      }
      if (hit.kind === "BOSS") damageBoss(damage, "LASER");
      else if (hit.kind === "RIVAL") damageRival(hit.target, damage * DATA_ARENA_TOURNAMENT.rivalBeamScale, "LASER");
      else damageEnemy(hit.target, damage, "LASER", ox + dx * hit.t, oy + dy * hit.t);
      chargeUlt(damage * DATA_ARENA_ENERGY.ultPerDamageDealt);
      if (flash) emit({ type: "LASER_HIT", x: ox + dx * hit.t, y: oy + dy * hit.t, target: hit.kind });
      if (pierceLeft <= 0) { end = hit.t; endKind = "TARGET"; break; }
      pierceLeft--;
    }
    if (flash) laser.hitTimer = 0.08;
    laser.x0 = ox; laser.y0 = oy; laser.x1 = ox + dx * end; laser.y1 = oy + dy * end; laser.endKind = endKind;
    if(endKind==="WALL") {
      const before=events.length;
      grid.damageProp(grid.propAt(laser.x1+dx*.5,laser.y1+dy*.5),damage,events,"LASER");
      for(let k=before;k<events.length;k++)events[k].t=state.time;
    }
    // Where the beam strikes the floor (not a body or shard), it heats an oil
    // spill until it catches: aim at the yard on purpose to set it alight.
    const floorHit = endKind === "WALL" || endKind === "RANGE";
    const ec=grid.cellOf(laser.x1+dx*.5),er=grid.cellOf(laser.y1+dy*.5);
    const endCell = !floorHit || !grid.inBounds(ec,er) ? -1 : grid.index(ec,er);
    if(stat.frostLens&&endCell>=0){const before=events.length;grid.applyWater(laser.x1,laser.y1,.35,events);for(let k=before;k<events.length;k++)events[k].t=state.time;}
    if (!stat.frostLens && endCell >= 0 && grid.flammable[endCell] && grid.fire[endCell] <= 0) {
      laser.igniteAccum = endCell === laser.igniteCell ? laser.igniteAccum + DT : DT;
      laser.igniteCell = endCell;
      if (laser.igniteAccum >= DATA_ARENA_PLAYER.laser.igniteSeconds && grid.ignite(endCell, events, "LASER")) {
        laser.igniteAccum = 0;
        events[events.length - 1].t = state.time;
      }
    } else { laser.igniteAccum = 0; laser.igniteCell = endCell; }
    // Frost lens: the beam freezes the open water it passes over.
    if (stat.frostLens) {
      const seconds = DATA_ARENA_GRID_RULES.lensIceSeconds * stat.iceScale;
      let formed = 0;
      for (let s = 0; s <= end; s += 24) {
        const c = grid.cellOf(ox + dx * s), r = grid.cellOf(oy + dy * s);
        if (!grid.inBounds(c, r)) continue;
        const i = grid.index(c, r);
        if (grid.isWaterTerrain(i) && grid.ice[i] < seconds - 0.5) {
          const before = events.length;
          if (grid.freezeCell(i, seconds, events, "LENS")) { formed++; for (let k = before; k < events.length; k++) events[k].t = state.time; }
        }
      }
      if (formed >= 3) chain("FROST", laser.x1, laser.y1);
    }
  }

  function burstPod(pod) {
    pod.hp = 0;
    pod.respawn = DATA_ARENA_GRID_RULES.podRespawn;
    const before = events.length;
    const frozen = grid.applyCryoColumn(pod.x, pod.y, DATA_ARENA_GRID_RULES.podIceSeconds * stat.iceScale, events);
    for (let k = before; k < events.length; k++) events[k].t = state.time;
    emit({ type: "POD_BURST", x: pod.x, y: pod.y, frozen });
    if (frozen > 0) { state.stats.bridgesFormed++; chain("CRYO_BRIDGE", pod.x, pod.y); }
  }

  // ------------------------------------------------------------------ mate
  function updateMate(input) {
    if (!hasMate) return;
    mate.stateTime += DT;
    mate.hitFlash = Math.max(0, mate.hitFlash - DT);
    mate.surgeCooldown = Math.max(0, mate.surgeCooldown - DT);
    if (mate.state === "DOWNED") {
      mate.downedTime += DT;
      const near = (player.state === "NORMAL") && distance(player.x, player.y, mate.x, mate.y) <= DATA_ARENA_MATE.revive.radius;
      if (near) mate.reviveProgress += DT * stat.reviveSpeed / DATA_ARENA_MATE.revive.seconds;
      else mate.reviveProgress = Math.max(0, mate.reviveProgress - DT * 0.5);
      const rescued = mate.reviveProgress >= 1;
      if (rescued || mate.downedTime >= DATA_ARENA_MATE.revive.autoSeconds) {
        mate.state = "FOLLOW"; mate.stateTime = 0;
        mate.hp = Math.round(mate.maxHp * DATA_ARENA_MATE.revive.hpShare);
        emit({ type: "MATE_REVIVED", rescued, x: mate.x, y: mate.y });
        if (rescued) { state.stats.rescues++; addHype("RESCUE", mate.x, mate.y); }
      }
      return;
    }
    // Command: Tide Surge toward the aim point (also from the saddle).
    if (input.surge) {
      if (mate.surgeCooldown > 0 || mate.surgeAim) emit({ type: "SURGE_REFUSED", reason: "COOLDOWN" });
      else if (input.aimX === null) emit({ type: "SURGE_REFUSED", reason: "NO_AIM" });
      else {
        mate.surgeAim = { x: input.aimX, y: input.aimY, windup: DATA_ARENA_MATE.surge.windup };
        mate.surgeCooldown = stat.surgeCooldown;
        emit({ type: "SURGE_WINDUP", x: mate.x, y: mate.y, aimX: input.aimX, aimY: input.aimY });
      }
    }
    if (mate.surgeAim) {
      mate.surgeAim.windup -= DT;
      if (mate.surgeAim.windup <= 0) { launchSurge(mate.surgeAim.x, mate.surgeAim.y); mate.surgeAim = null; }
    }
    if (mate.state === "RIDDEN") return;
    // Follow: hold a spot behind the player; swim the channel when it is shorter.
    // Hold a spot behind and slightly north of the player, so the large mate is
    // drawn behind and never hides the player.
    const goalX = player.x - player.facing * DATA_ARENA_MATE.followDistance;
    const goalY = player.y - 34;
    const gap = distance(mate.x, mate.y, goalX, goalY);
    let ax = 0, ay = 0;
    if (gap > 40) {
      mateField.update(goalX, goalY, DT, 0.35);
      const direct = gap < cell * 1.6 && grid.raycast(mate.x, mate.y, (goalX - mate.x) / gap, (goalY - mate.y) / gap, gap) >= gap - 1;
      const dir = direct ? { x: (goalX - mate.x) / gap, y: (goalY - mate.y) / gap } : mateField.direction(mate.x, mate.y);
      if (dir) { ax = dir.x; ay = dir.y; }
    }
    mate.swimming = grid.surfaceAt(mate.x, mate.y) === "WATER";
    const speed = (mate.swimming ? DATA_ARENA_MATE.speedWater : DATA_ARENA_MATE.speedLand) * clamp(gap / 160, 0.35, 1.25);
    const k = Math.min(1, DT * 8);
    mate.vx += (ax * speed - mate.vx) * k; mate.vy += (ay * speed - mate.vy) * k;
    moveBody(mate, mate.vx * DT, mate.vy * DT, "swimmer");
    if (gap > 900) { // never strand the mate far behind (e.g. after a fall recovery)
      const safe = grid.nearestSafeCell(goalX, goalY);
      if (safe) { mate.x = safe.x; mate.y = safe.y; emit({ type: "MATE_REGROUP", x: mate.x, y: mate.y }); }
    }
    if (Math.abs(mate.vx) > 10) mate.facing = mate.vx > 0 ? 1 : -1;
    if (grid.burningAt(mate.x, mate.y)) hurtMate(DATA_ARENA_GRID_RULES.fireDps * 0.5 * DT, "FIRE", mate.x, mate.y);
    // Water jet at the nearest visible threat.
    mate.jetTimer -= DT;
    if (mate.jetTimer <= 0) {
      mate.jetTimer = DATA_ARENA_MATE.jet.interval;
      const target = nearestThreat(mate.x, mate.y, DATA_ARENA_MATE.jet.range);
      if (target) {
        const d = distance(target.x, target.y, mate.x, mate.y) || 1;
        const dx = (target.x - mate.x) / d, dy = (target.y - mate.y) / d;
        spawnProjectile({ kind: "TIDE", owner: "mate", x: mate.x + dx * 26, y: mate.y - 18 + dy * 26, vx: dx * DATA_ARENA_MATE.jet.speed, vy: dy * DATA_ARENA_MATE.jet.speed,
          radius: DATA_ARENA_MATE.jet.radius, damage: DATA_ARENA_MATE.jet.damage });
        mate.facing = dx >= 0 ? 1 : -1;
      }
    }
  }

  function nearestThreat(x, y, range) {
    let best = null, bestD = range;
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const d = distance(enemy.x, enemy.y, x, y);
      if (d < bestD && grid.raycast(x, y, (enemy.x - x) / (d || 1), (enemy.y - y) / (d || 1), d) >= d - 1) { best = enemy; bestD = d; }
    }
    const boss = state.boss;
    if (!best && boss?.state === "FIGHT" && distance(boss.x, boss.y, x, y) < range + boss.radius) best = boss;
    return best;
  }

  function launchSurge(aimX, aimY) {
    const d = distance(aimX, aimY, mate.x, mate.y) || 1;
    const dx = (aimX - mate.x) / d, dy = (aimY - mate.y) / d;
    const length = Math.min(DATA_ARENA_MATE.surge.range, Math.max(120, d));
    state.surges.push({ id: nextId++, x: mate.x, y: mate.y, ox: mate.x, oy: mate.y, dx, dy, length, travelled: 0, lastWater: -999,
      width: DATA_ARENA_MATE.surge.width * Math.sqrt(stat.surgeRadius), hit: new Set(), done: false });
    mate.facing = dx >= 0 ? 1 : -1;
    emit({ type: "SURGE", x: mate.x, y: mate.y, dirX: dx, dirY: dy, length });
  }

  function updateSurges() {
    const surge = DATA_ARENA_MATE.surge;
    for (const wave of state.surges) {
      if (wave.done) continue;
      const stepLength = Math.min(surge.speed * DT, wave.length - wave.travelled);
      // Cover blocks the wave too.
      const clear = grid.raycast(wave.x, wave.y, wave.dx, wave.dy, stepLength + 1);
      if(clear<stepLength+1){
        const before=events.length,prop=grid.propAt(wave.x+wave.dx*(clear+.5),wave.y+wave.dy*(clear+.5));
        if(prop&&!wave.hit.has(prop.id)){grid.damageProp(prop,surge.damage,events,"SURGE");wave.hit.add(prop.id);}
        grid.applyWater(wave.x+wave.dx*clear,wave.y+wave.dy*clear,surge.pathRadius,events);
        for(let k=before;k<events.length;k++)events[k].t=state.time;
      }
      const advance = Math.min(stepLength, clear);
      wave.x += wave.dx * advance; wave.y += wave.dy * advance; wave.travelled += advance;
      const radius = wave.width / 2;
      for (const enemy of state.enemies) {
        if (enemy.dead || wave.hit.has(enemy.id)) continue;
        if (distance(enemy.x, enemy.y, wave.x, wave.y) <= radius + enemy.radius) {
          wave.hit.add(enemy.id);
          enemy.kbx += wave.dx * surge.knockback; enemy.kby += wave.dy * surge.knockback;
          damageEnemy(enemy, surge.damage, "SURGE");
        }
      }
      const boss = state.boss;
      if (boss?.state === "FIGHT" && !wave.hit.has(boss.id) && distance(boss.x, boss.y, wave.x, wave.y) <= radius + boss.radius) {
        wave.hit.add(boss.id); damageBoss(surge.damage * 2, "SURGE");
      }
      for (const projectile of state.projectiles) {
        if (projectile.dead || projectile.kind !== "EMBER") continue;
        if (distance(projectile.x, projectile.y, wave.x, wave.y) <= radius + projectile.radius) {
          projectile.dead = true;
          state.stats.embersQuenched++;
          emit({ type: "CANCEL", rule: "WATER_QUENCHES_EMBER", x: projectile.x, y: projectile.y });
        }
      }
      if (wave.travelled - wave.lastWater >= 32) {
        wave.lastWater = wave.travelled;
        douse(wave.x, wave.y, surge.pathRadius);
      }
      for (const core of state.cores) {
        if (!core.out && distance(core.x, core.y, wave.x, wave.y) <= radius + 24) extinguishCore(core);
      }
      if (wave.travelled >= wave.length - 0.01 || advance < stepLength - 0.01) {
        wave.done = true;
        douse(wave.x, wave.y, surge.extinguishRadius * stat.surgeRadius);
        for (const core of state.cores) {
          if (!core.out && distance(core.x, core.y, wave.x, wave.y) <= surge.coreRadius * stat.surgeRadius) extinguishCore(core);
        }
        emit({ type: "SURGE_SPLASH", x: wave.x, y: wave.y, radius: surge.extinguishRadius * stat.surgeRadius * cell });
      }
    }
    state.surges = state.surges.filter((wave) => !wave.done);
  }

  function douse(x, y, radiusCells) {
    const before = events.length;
    const out = grid.applyWater(x, y, radiusCells, events);
    for (let k = before; k < events.length; k++) events[k].t = state.time;
    if (out > 0) chain("STEAM", x, y);
    return out;
  }

  function extinguishCore(core) {
    core.out = true;
    state.stats.coresOut++;
    state.score += DATA_ARENA_SCORE.coreOut;
    healPlayer(DATA_ARENA_SCORE.coreHeal);
    emit({ type: "CORE_OUT", x: core.x, y: core.y, remaining: state.cores.filter((c) => !c.out).length });
    addHype("CORE_OUT", core.x, core.y);
    douse(core.x, core.y, 2.4);
  }

  // ------------------------------------------------------------------ projectiles
  function spawnProjectile(spec) {
    if (state.projectiles.length >= DATA_ARENA_PROJECTILES.cap) return null;
    const projectile = { id: nextId++, life: 0, hp: 0, dead: false, ...spec };
    state.projectiles.push(projectile);
    return projectile;
  }

  function hitsPlayerBody(x, y, radius) {
    if (player.state === "RIDING" || player.state === "MOUNTING") return distance(x, y, mate.x, mate.y) <= radius + mate.radius;
    return distance(x, y, player.x, player.y) <= radius + player.radius;
  }

  /** Where a skillshot lands or breaks: fire lights oil, frost freezes open water, 666 moves deposit/react with surfaces. */
  function terrainEffect(projectile, backStep = 0) {
    const v = Math.hypot(projectile.vx, projectile.vy) || 1;
    const x = projectile.x + (projectile.vx / v) * backStep * 20, y = projectile.y + (projectile.vy / v) * backStep * 20;
    if (relayMode && !projectile.isWallShard) {
      const ang = Math.atan2(projectile.vy, projectile.vx);
      const team = projectile.owner === "player" ? "player" : "rival";
      const rxCount = triggerSurfaceReactionAt(x, y, projectile.arenaElement ?? projectile.attackElement, projectile.moveId, team, ang);
      if (rxCount === 0) {
        maybeSpawnMoveSurface(x, y, projectile.moveId, projectile.arenaElement, projectile.attackElement, { type: projectile.moveType ?? "BOLT" }, team, Boolean(projectile.isBasic), projectile.actionId);
      }
    }
    if (!projectile.onTerrain) return;
    const c = grid.cellOf(x), r = grid.cellOf(y);
    if (!grid.inBounds(c, r)) return;
    const before = events.length;
    if (projectile.onTerrain === "IGNITE") {
      if(grid.ice[grid.index(c,r)]>0)grid.meltAt(x,y,DATA_ARENA_GRID_RULES.emberIceMelt,events);
      else grid.ignite(grid.index(c, r), events, "SKILL");
    }
    if (projectile.onTerrain === "FREEZE") {
      // Ice freezes open water and puts out a burning cell where it lands.
      if (!grid.freezeCell(grid.index(c, r), 5 * stat.iceScale, events, "SKILL")) grid.applyWater(x, y, 0.75, events);
    }
    for (let k = before; k < events.length; k++) events[k].t = state.time;
  }

  function barrierBlocks(projectile, target) {
    if (!(target.barrier > 0)) return false;
    const d = distance(projectile.x, projectile.y, target.x, target.y);
    if (d > (target.barrierRadius ?? 64) + projectile.radius) return false;
    if (target.domeMoveId) return blockDomeHit(target, projectile.guardBreak);
    const angle = Math.atan2(projectile.y - target.y, projectile.x - target.x);
    return Math.abs(wrapAngle(angle - target.barrierAngle)) <= (target.barrierArc ?? 2) / 2;
  }

  /** Push of a shot where it lands; a stream pushes by how far it has come (see streamPush). */
  function shotPush(projectile, push) {
    return projectile.isBasic || !pbRules ? push : streamPush(projectile.moveId, push, projectile.travelled + 28);
  }
  function updatePlayerShot(projectile) {
    for (const target of targetsFor("player")) {
      if (projectile.lostRecallTarget || projectile.hits.has(target.id)) continue;
      if (target.domeMoveId && barrierBlocks(projectile, target)) {
        projectile.dead = true;
        emit({ type: "CANCEL", rule: "BARRIER_BLOCKS_SHOT", x: projectile.x, y: projectile.y });
        return;
      }
      if (distance(target.x, target.y, projectile.x, projectile.y) > (target.radius ?? 20) + projectile.radius) continue;
      if (switchedAway(target)) { if (!target.recall.arriving) dodgedBySwitch(target, projectile.x, projectile.y); continue; }
      projectile.hits.add(target.id);
      const beforeContact = events.length, oldHp = target.hp;
      const applied=strike(target, projectile.damage, "SKILL", projectile.onHit, projectile.x, projectile.y, projectile.arenaElement, projectile.attackElement, projectile.isBasic, { actionId: projectile.actionId ?? null, guardBreak: Boolean(projectile.guardBreak), moveId: projectile.moveId });
      if(relayMode&&!applied)return;
      // A shot pushes what it hits along its flight (PB: nearly every hit slides the body back;
      // 2026-11-26 blind review: "the promised knockback never happens"). Basics give a small shove.
      if (relayMode && target !== player && !PB_MOVE_TUNING[projectile.moveId]?.noShotPush) {
        const v = Math.hypot(projectile.vx, projectile.vy) || 1;
        launch(target, projectile.vx / v, projectile.vy / v, shotPush(projectile, projectile.knockback || (projectile.isBasic ? 60 : 110)));
      }
      emit({ type: "SKILL_HIT", actionId: projectile.actionId, x: projectile.x, y: projectile.y, moveId: projectile.moveId });
      if (applied) confirmMoveContact(beforeContact, oldHp, target, projectile, projectile.casterId, projectile.x, projectile.y, Math.atan2(projectile.vy, projectile.vx),
        projectile.burstCount ? { hitIndex: projectile.burstIndex, final: projectile.burstIndex === projectile.burstCount - 1 } : null);
      if (projectile.pierce <= 0) { projectile.dead = true; terrainEffect(projectile); return; }
      projectile.pierce--;
    }
    // Player skillshots erase static orbs and chip shards on contact. RELAY
    // resolves every shot pair in relayClash() instead, the same both ways.
    if (!relayMode) for (const other of state.projectiles) {
      if (other.dead || other === projectile || (other.kind !== "ORB" && other.kind !== "SHARD")) continue;
      if (distance(other.x, other.y, projectile.x, projectile.y) > other.radius + projectile.radius) continue;
      if (other.kind === "ORB") { other.dead = true; emit({ type: "CANCEL", rule: "SKILL_ERASES_ORB", x: other.x, y: other.y }); }
      else { other.hp -= projectile.damage; projectile.dead = true; if (other.hp <= 0) { other.dead = true; emit({ type: "CANCEL", rule: "SKILL_BREAKS_SHARD", x: other.x, y: other.y }); } return; }
    }
  }

  // RELAY stage four: opposing shots meet in the air, both ways.
  //  - water or frost meeting fire: both vanish in steam (an element chain);
  //  - a wave swallows ordinary shots;
  //  - otherwise the larger shot survives (a piercing one spends a pierce);
  //    equal shots trade and both vanish.
  // ------------------------------------------------------------------ beams (trial)
  // RELAY_3V3_PB_TRIAL_20261130: a sustained beam. It grows from the caster at the move's speed to its range, stops on
  // the first body or cover it meets, and hits that body every 0.1 s, pushing it along the beam. The caster stands
  // while it fires. Two opposing beams that meet stop at the meeting point and push it towards the weaker caster
  // (more damage wins ground); while they clash neither reaches a body. A beam pushed back onto its own caster ends.
  const BEAM_TICK = 0.1;
  // Water against fire, fire against leaves (dataArenaReactions.js). Gatekeeper fights keep the rules they were tuned with.
  const reactions = !pbRules || bossSpec ? null : createMoveReactions({ state, dt: DT, spawn: spawnProjectile, emit, chain, mouthOf: beamOrigin, coverLimit: beamCoverLimit, endBeam,
    net: remote && { casts: remote.casts, tell, trip: () => remote.trip },
    cutOff: (body) => !(body.hp > 0) || (isRival(body) && !body.active) || state.tournament?.status !== 'FIGHT' || (body.sleep ?? 0) > 0 || Boolean(body.air) || Boolean(body.recall) || gripped(body) });
  // Round 1 filmed the pair Draco Fire Ray (pb-100) and Rime Stream (pb-113); round 2 gives the same beam to every
  // stream move of the 324 pool the reference draws as a pure beam (flag "beam" without "projectile", or a stream hit),
  // except a move staged one at a time (it keeps its own script). Energy shots, lances and own moves stay shots.
  const isTrialBeam = (moveId, move, v2) => relayHeldBeam(move, v2?.v2Archetype);
  function beamOrigin(beam) {
    const c = beam.caster;
    return { x: c.x + beam.dirX * ((c.radius ?? 20) + 8), y: c.y + beam.dirY * ((c.radius ?? 20) + 8) };
  }
  function startBeam(caster, move, moveId, angle, { actionId, arenaElement, attackElement, damageScale, guardBreak }) {
    const duration = move.beamSeconds ?? 0.8;
    const tickInterval = move.beamTick ?? BEAM_TICK;
    const ticks = move.beamHits ?? Math.max(1, Math.round(duration / tickInterval));
    const beam = { id: nextId++, move, tickInterval, tickLimit: move.beamTick ? ticks : Infinity, actionId, moveId, team: caster.team, casterId: caster.id, caster, angle,
      dirX: Math.cos(angle), dirY: Math.sin(angle), len: 0, maxLen: move.range ?? 420, speed: Math.max(900, move.speed ?? 1180),
      width: clamp((move.radius ?? 11) * 2.2, 18, 34), t: 0, duration, tickTimer: 0, ticks: 0,
      tickDamage: (move.damage ?? 24) * damageScale * 1.15 / ticks, power: move.damage ?? 24, knock: move.beamKnock ?? 110,
      arenaElement, attackElement, guardBreak: Boolean(guardBreak), clash: null, contact: null, recovery: move.recovery ?? 0.22 };
    beam.o = beamOrigin(beam);
    caster.beam = beam; caster.vx = caster.vy = 0;
    state.beams.push(beam);
    emit({ type: "BEAM_START", beamId: beam.id, actionId, casterId: caster.id, team: caster.team, moveId, x: caster.x, y: caster.y, angle, range: beam.maxLen, width: beam.width, duration });
  }
  function paySteelBeamRecoil(caster,move,moveId,actionId) {
    if (!move.steelRecoil || caster.hp <= 0) return;
    const amount = Math.min(caster.hp,Math.ceil(caster.maxHp * move.steelRecoil));
    caster.hp -= amount;
    emit({type:'STEEL_BEAM_RECOIL',moveId,actionId,casterId:caster.id,x:caster.x,y:caster.y,amount});
    if (caster.hp === 0) {
      if (caster === player) finishPlayerDown();
      else if (!caster.remote) finishRivalDown(caster);
    }
  }
  function settleSteelBeam(beam) {
    if (!beam.move.steelRecoil || beam.recoilPaid) return;
    beam.recoilPaid = true;
    paySteelBeamRecoil(beam.caster,beam.move,beam.moveId,beam.actionId);
  }
  function endBeam(beam, reason) {
    settleSteelBeam(beam);
    beam.dead = true;
    if (beam.caster.beam === beam) { beam.caster.beam = null; if (beam.caster.hp > 0) { beam.caster.recovery = Math.max(beam.caster.recovery ?? 0, beam.recovery); beam.caster.followThrough = Math.max(beam.caster.followThrough ?? 0, beam.recovery); } }
    if (beam.clash) {
      const other = beam.clash.other;
      other.clash = null;
      emit({ type: "BEAM_CLASH_END", beamId: beam.id, winnerTeam: reason === "OVERPOWERED" ? other.team : null, x: beam.clash.x, y: beam.clash.y });
      beam.clash = null;
    }
    emit({ type: "BEAM_END", beamId: beam.id, actionId: beam.actionId, casterId: beam.casterId, team: beam.team, moveId: beam.moveId, reason });
  }
  // Distance along the beam to the first cover in its way.
  function beamCoverLimit(o, beam, len) {
    len = reactions?.stoneLimit(o, beam, len) ?? len;
    if (hasSight(o.x, o.y, o.x + beam.dirX * len, o.y + beam.dirY * len)) return len;
    let lo = 0, hi = len;
    for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; if (hasSight(o.x, o.y, o.x + beam.dirX * mid, o.y + beam.dirY * mid)) lo = mid; else hi = mid; }
    return lo;
  }
  function beamFirstBody(beam, o, len) {
    let best = null, bestAlong = Infinity;
    for (const target of targetsFor(beam.team)) {
      if (!target || target.hp <= 0) continue;
      const r = target.radius ?? 20, rx = target.x - o.x, ry = target.y - o.y, along = rx * beam.dirX + ry * beam.dirY;
      if (along < -r || along > len + r) continue;
      if (Math.abs(rx * beam.dirY - ry * beam.dirX) > beam.width / 2 + r) continue;
      if (switchedAway(target)) { if (!target.recall.arriving) dodgedBySwitch(target); continue; } // the stream goes on through the light
      if (along < bestAlong) { best = target; bestAlong = along; }
    }
    return best ? { target: best, along: Math.max(0, bestAlong - (best.radius ?? 20) * 0.6) } : null;
  }
  /** Flames a body may step out of: they burn without pushing (Owner 2026-12-29: 「所以對手就要閃招啊」). */
  function burningFlames(body) {
    return pbRules && (body.hitstun ?? 0) <= 0 ? state.beams.filter((beam) => FIRE_BREATH.has(beam.moveId) && beam.team !== body.team) : [];
  }
  function updateBeams() {
    if (!state.beams.length) return;
    for (const beam of state.beams) {
      const c = beam.caster;
      if (beam.dead) continue;
      if (c.hp <= 0 || (isRival(c) && !c.active) || state.tournament?.status !== "FIGHT") { endBeam(beam, "CASTER_DOWN"); continue; }
      // AI audit 2026-12-21: sleep or a launch cuts a held beam short, as it cuts a windup or a lunge (it used to keep
      // hitting for up to 46 frames from a sleeping caster). Online, the caster's own device decides and tells the other
      // ('x' with bit 2), so both stop the beam.
      if (pbRules && !c.remote && ((c.sleep ?? 0) > 0 || c.air || gripped(c))) {
        if (c === player) { tell('x', 'BEAM', 2); tellSoon(); }
        endBeam(beam, "INTERRUPTED"); continue;
      }
      if (beam.duel) continue; // held against a jet of water: the reaction sets how far it reaches, and its time stands still
      beam.t += DT;
      if (beam.t >= beam.duration) { endBeam(beam, "DONE"); continue; }
      if (beam.move.beamSweep && !beam.clash) {
        beam.originAngle ??= beam.angle;
        const facing = Math.cos(beam.originAngle) >= 0 ? 1 : -1;
        beam.angle = beam.originAngle + facing * beam.move.beamSweep * (0.5 - beam.t / beam.duration);
        beam.dirX = Math.cos(beam.angle);
        beam.dirY = Math.sin(beam.angle);
      }
      beam.o = beamOrigin(beam);
      if (!beam.clash) beam.len = Math.min(beam.maxLen, beam.len + beam.speed * DT);
      beam.len = beamCoverLimit(beam.o, beam, beam.len);
    }
    // Clash: opposing beams that meet hold at the meeting point, which drifts towards the weaker caster.
    const live = state.beams.filter((b) => !b.dead);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.team === b.team || a.clash || b.clash || a.duel || b.duel || reactions?.melts(a, b) || a.dirX * b.dirX + a.dirY * b.dirY > -0.3) continue;
      const aTip = { x: a.o.x + a.dirX * a.len, y: a.o.y + a.dirY * a.len }, bTip = { x: b.o.x + b.dirX * b.len, y: b.o.y + b.dirY * b.len };
      const reach = (a.width + b.width) / 2;
      const meet = pointSegmentDistance(aTip.x, aTip.y, b.o.x, b.o.y, bTip.x, bTip.y) <= reach
        || pointSegmentDistance(bTip.x, bTip.y, a.o.x, a.o.y, aTip.x, aTip.y) <= reach;
      if (!meet) continue;
      const x = (aTip.x + bTip.x) / 2, y = (aTip.y + bTip.y) / 2;
      a.clash = { other: b, x, y }; b.clash = { other: a, x, y };
      emit({ type: "CLASH", rule: "BEAM_CLASH", x, y, beams: [a.id, b.id], teams: [a.team, b.team] });
    }
    for (const beam of live) {
      if (beam.dead || !beam.clash) continue;
      const other = beam.clash.other;
      if (other.dead) { beam.clash = null; continue; }
      if (beam.id > other.id) continue; // each pair once
      const k = beam.clash;
      const diff = beam.power - other.power;
      const weaker = diff > 0 ? other : diff < 0 ? beam : null;
      if (weaker) {
        const push = (60 + 12 * Math.abs(diff)) * DT, wo = weaker.o;
        const d = distance(k.x, k.y, wo.x, wo.y) || 1;
        k.x += (wo.x - k.x) / d * Math.min(push, d); k.y += (wo.y - k.y) / d * Math.min(push, d);
      }
      other.clash.x = k.x; other.clash.y = k.y;
      for (const b of [beam, other]) b.len = Math.max(0, (k.x - b.o.x) * b.dirX + (k.y - b.o.y) * b.dirY);
      if (weaker && weaker.len <= 24) endBeam(weaker, "OVERPOWERED");
    }
    // Damage: a beam that is not clashing strikes the first body on it every 0.1 s and stops there.
    for (const beam of live) {
      if (beam.dead || beam.clash || beam.duel) { beam.contact = null; continue; }
      const first = beamFirstBody(beam, beam.o, beam.len);
      if (!first) { beam.contact = null; continue; }
      const { target } = first;
      beam.len = Math.min(beam.len, first.along);
      beam.contact = { x: beam.o.x + beam.dirX * beam.len, y: beam.o.y + beam.dirY * beam.len, targetId: target.id };
      beam.tickTimer -= DT;
      if (beam.tickTimer > 0 || beam.ticks >= beam.tickLimit) continue;
      beam.tickTimer += beam.tickInterval;
      if (target === player && (player.dashGrace > 0 || player.invulnerable > 0)) continue; // a dash goes through the beam
      const before = events.length, oldHp = target.hp, stagger = target.hitstun ?? 0;
      const landed = strike(target, beam.tickDamage, "BEAM", null, beam.contact.x, beam.contact.y, beam.arenaElement, beam.attackElement, false,
        { guardBreak: beam.guardBreak, moveId: beam.moveId, move: beam.move?.beamTick ? beam.move : null, actionId: beam.actionId });
      if (landed) {
        confirmMoveContact(before, oldHp, target, { moveId: beam.moveId, actionId: beam.actionId, id: beam.id }, beam.casterId, beam.contact.x, beam.contact.y, beam.angle,
          // One impact per beam (game feel: a held attack freezes once): the first tick is the hit, the rest are follow-ups.
          { hitIndex: beam.ticks, beam: true, ...(beam.move.beamHits ? { final: beam.ticks + 1 === beam.tickLimit } : beam.ticks > 0 ? { final: false } : {}) });
        settleSteelBeam(beam);
        // Only a flame's first lick staggers: after it the burnt one can dash out, it is not nailed to the spot tick by tick.
        if (pbRules && beam.ticks > 0 && FIRE_BREATH.has(beam.moveId)) target.hitstun = Math.min(target.hitstun ?? 0, stagger);
        const push = streamPush(beam.moveId, beam.knock, beam.len);
        if (push) launch(target, beam.dirX, beam.dirY, push);
        beam.ticks++;
      }
    }
    state.beams = state.beams.filter((b) => !b.dead);
  }

  function relayClash() {
    const shots = state.projectiles;
    for (let i = 0; i < shots.length; i++) {
      const a = shots[i];
      for (let j = i + 1; j < shots.length && !a.dead; j++) {
        const b = shots[j];
        if (b.dead || a.owner === b.owner || reactions?.waiting(a) || reactions?.waiting(b) || reactions?.apart(a, b) || (reactions?.gapOf(a, b) ?? distance(a.x, a.y, b.x, b.y)) > a.radius + b.radius) continue;
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        const douses = (p, q) => ['water', 'frost'].includes(p.arenaElement) && q.arenaElement === 'fire';
        if (douses(a, b) || douses(b, a)) { a.dead = b.dead = true; chain('STEAM', x, y); emit({ type: 'CANCEL', rule: 'STEAM_CLASH', x, y, melt: [a, b].some((p) => p.arenaElement === 'frost') }); emit({ type: 'CLASH', kind: 'STEAM_CLASH', x, y }); continue; }
        const wave = (p) => p.moveType === 'WAVE';
        if (wave(a) !== wave(b)) { (wave(a) ? b : a).dead = true; emit({ type: 'CANCEL', rule: 'WAVE_SWALLOWS_SHOT', x, y }); emit({ type: 'CLASH', kind: 'WAVE_CLASH', x, y }); continue; }
        const weight = (p) => p.radius * 4 + p.damage / (p.powerShare ?? 1); // the rule for power moves lowers what a shot does to a fighter, not its weight in the air
        if (Math.abs(weight(a) - weight(b)) < 1e-6) { a.dead = b.dead = true; emit({ type: 'CANCEL', rule: 'SHOTS_TRADE', x, y }); emit({ type: 'CLASH', kind: 'SHOT_CLASH', x, y }); continue; }
        const [big, small] = weight(a) > weight(b) ? [a, b] : [b, a];
        small.dead = true;
        if (big.pierce > 0) big.pierce--;
        emit({ type: 'CANCEL', rule: 'HEAVY_SHOT_WINS', x, y });
        emit({ type: 'CLASH', kind: 'HEAVY_CLASH', x, y });
      }
    }
    if (shots.some((p) => p.dead)) state.projectiles = shots.filter((p) => !p.dead);
    // Lunge-vs-Lunge bounce: colliding rushes deflect both fighters cleanly with a Clash spark.
    if (player.lunge && player.hp > 0) {
      for (const rival of state.rivals) {
        if (!rival.active || rival.hp <= 0 || !rival.lunge) continue;
        const reach = ((player.lunge.width ?? 44) + (rival.lunge.width ?? 44)) * 0.5 + 14;
        if (distance(player.x, player.y, rival.x, rival.y) <= reach) {
          const mx = (player.x + rival.x) * 0.5, my = (player.y + rival.y) * 0.5;
          const dx = player.x - rival.x, dy = player.y - rival.y, d = Math.hypot(dx, dy) || 1;
          player.lunge = null; rival.lunge = null;
          tell('x', 'CLASH', 1);
          launch(player, dx / d, dy / d, 240);
          launch(rival, -dx / d, -dy / d, 240);
          emit({ type: 'CLASH', kind: 'LUNGE_CLASH', x: mx, y: my });
        }
      }
    }
  }

  function updateProjectiles() {
    for (const projectile of state.projectiles) {
      if (projectile.dead || reactions?.waiting(projectile)) continue;
      projectile.life += DT;
      // V2 HOMING_ORB: smoothly curves flight heading toward nearest active hostile
      if (projectile.homing > 0) {
        const foe = projectile.owner === "player" ? state.rivals[0] : player;
        if (foe && foe.hp > 0 && (foe === player || foe.active)) {
          const spd = Math.hypot(projectile.vx, projectile.vy);
          if (spd > 1) {
            const cur = Math.atan2(projectile.vy, projectile.vx);
            const want = Math.atan2(foe.y - projectile.y, foe.x - projectile.x);
            const next = cur + clamp(wrapAngle(want - cur), -projectile.homing * DT, projectile.homing * DT);
            projectile.vx = Math.cos(next) * spd;
            projectile.vy = Math.sin(next) * spd;
          }
        }
      }
      // PB-Rank Wave 1: 8px anti-tunneling sub-stepping so fast beams/darts never skip past thin cover or fighters!
      const totalDx = projectile.vx * DT, totalDy = projectile.vy * DT;
      const stepDist = Math.hypot(totalDx, totalDy);
      const subSteps = Math.max(1, Math.min(12, Math.ceil(stepDist / 8)));
      const subDx = totalDx / subSteps, subDy = totalDy / subSteps, subDist = stepDist / subSteps;
      for (let sub = 0; sub < subSteps && !projectile.dead; sub++) {
        projectile.x += subDx; projectile.y += subDy;
        // Each needle takes its own lane through the collision grid and converges at the aimed point.
        if (projectile.fanFocus && subDist > 0 && projectile.travelled < projectile.fanFocus) {
          const u0 = projectile.travelled / projectile.fanFocus;
          const u1 = Math.min(1,(projectile.travelled + subDist) / projectile.fanFocus);
          const width = projectile.fanSpread * (Math.sin(Math.PI*u1) - Math.sin(Math.PI*u0));
          projectile.x -= subDy/subDist * width;
          projectile.y += subDx/subDist * width;
        }
        if (projectile.life > DATA_ARENA_PROJECTILES.maxLifetime || projectile.x < -40 || projectile.y < -40
          || projectile.x > worldWidth + 40 || projectile.y > worldHeight + 40) { projectile.dead = true; break; }
        const c = grid.cellOf(projectile.x), r = grid.cellOf(projectile.y);
        if (projectile.range) {
          projectile.travelled += subDist;
          if (projectile.travelled >= projectile.range) { projectile.dead = true; terrainEffect(projectile); break; }
        }
        if (grid.inBounds(c, r) && grid.blocksLaser(grid.index(c, r))) {
          const before=events.length,prop=grid.propAtCell(grid.index(c,r));
          const strikeAngle = Math.atan2(projectile.vy, projectile.vx);
          const cause = projectile.onTerrain==="IGNITE"||projectile.kind==="EMBER"?"FIRE":"PROJECTILE";
          const pTeam = projectile.owner === "player" ? "player" : "rival";
          reactAndShatterWall(prop, projectile.damage, projectile.attackElement ?? projectile.arenaElement, projectile.moveId, pTeam, strikeAngle, { melee: false, cause });
          if(projectile.onTerrain==="IGNITE"||projectile.kind==="EMBER")grid.ignite(grid.index(c,r),events,"PROJECTILE");
          if(projectile.kind==="WAVE"||projectile.kind==="TIDE"||projectile.onTerrain==="FREEZE")grid.applyWater(projectile.x,projectile.y,.8,events);
          for(let k=before;k<events.length;k++)events[k].t=state.time;
          projectile.dead = true;
          terrainEffect(projectile, -1);
          emit({ type: "SHOT_BLOCKED", kind: projectile.kind, x: projectile.x, y: projectile.y });
          break;
        }
        // Cross-ring mid-flight combos: evolve active vortexes, detonate/freeze/electrify ground surfaces, & fan flames along wind!
        if (relayMode && !projectile.isWallShard) {
          const pTeam = projectile.owner === "player" ? "player" : "rival";
          const pAngle = Math.atan2(projectile.vy, projectile.vx);
          const pEl = projectile.arenaElement ?? projectile.attackElement;
          if (tryTransformVortexAt(projectile.x, projectile.y, pEl, projectile.moveId, pTeam)) {
            if (projectile.pierce <= 0 && projectile.kind !== "WAVE") { projectile.dead = true; break; }
          }
          if (triggerSurfaceReactionAt(projectile.x, projectile.y, pEl, projectile.moveId, pTeam, pAngle) > 0) {
            const canon = normalizeCanonicalElement(pEl, projectile.moveId);
            if (canon !== "WIND" && projectile.pierce <= 0 && projectile.kind !== "WAVE") { projectile.dead = true; break; }
          }
          if (grid.inBounds(c, r) && grid.fire[grid.index(c, r)] > 0 && normalizeCanonicalElement(pEl, projectile.moveId) === "WIND") {
            const beforeSpread = events.length;
            for (const stepDist2 of [cell, cell * 2]) {
              const fx = projectile.x + Math.cos(pAngle) * stepDist2;
              const fy = projectile.y + Math.sin(pAngle) * stepDist2;
              grid.igniteAt(fx, fy, events, "WIND_SPREAD");
            }
            for (let k = beforeSpread; k < events.length; k++) events[k].t = state.time;
          }
        }
        if (projectile.kind === "WAVE") {
          const before = events.length;
          if (grid.applyWater(projectile.x, projectile.y, 0.8, events) > 0) chain("STEAM", projectile.x, projectile.y);
          for (let k = before; k < events.length; k++) events[k].t = state.time;
          // RELAY waves meet shots in relayClash() (steam against fire, both ways).
          if (!relayMode) for (const other of state.projectiles) {
            if (!other.dead && other.owner === "player" && distance(other.x, other.y, projectile.x, projectile.y) <= other.radius + projectile.radius) {
              other.dead = true; emit({ type: "CANCEL", rule: "WAVE_SWALLOWS_SHOT", x: other.x, y: other.y });
            }
          }
        }
        // Survival only: there an ember dies on the first ice it crosses. In the 3v3 every ice cell of the ice field lies under
        // its path, so no fire shot ever arrived; there it melts the ice where it lands (terrainEffect).
        if (!relayMode && (projectile.kind === "EMBER" || projectile.onTerrain === "IGNITE") && grid.inBounds(c, r) && grid.ice[grid.index(c, r)] > 0) {
          projectile.dead = true;
          const before = events.length;
          grid.meltAt(projectile.x, projectile.y, DATA_ARENA_GRID_RULES.emberIceMelt, events);
          for (let k = before; k < events.length; k++) events[k].t = state.time;
          break;
        }
        if (projectile.owner === "player") { updatePlayerShot(projectile); continue; }
        if (projectile.lostRecallTarget) continue;
        if (projectile.owner !== "mate" && barrierBlocks(projectile, player)) {
          projectile.dead = true;
          if (!player.domeMoveId) state.stats.barrierBlocks++;
          emit({ type: "CANCEL", rule: "BARRIER_BLOCKS_SHOT", x: projectile.x, y: projectile.y });
          break;
        }
        if (projectile.owner === "mate") {
          for (const other of state.projectiles) {
            if (other.dead || other.kind !== "EMBER") continue;
            if (distance(other.x, other.y, projectile.x, projectile.y) <= other.radius + projectile.radius) {
              other.dead = true; projectile.dead = true;
              state.stats.embersQuenched++;
              emit({ type: "CANCEL", rule: "WATER_QUENCHES_EMBER", x: other.x, y: other.y });
              break;
            }
          }
          if (projectile.dead) break;
          for (const enemy of state.enemies) {
            if (enemy.dead) continue;
            if (distance(enemy.x, enemy.y, projectile.x, projectile.y) <= enemy.radius + projectile.radius) {
              damageEnemy(enemy, projectile.damage, "TIDE"); projectile.dead = true; break;
            }
          }
          const boss = state.boss;
          if (!projectile.dead && boss?.state === "FIGHT" && distance(boss.x, boss.y, projectile.x, projectile.y) <= boss.radius + projectile.radius) {
            damageBoss(projectile.damage, "TIDE"); projectile.dead = true;
          }
          continue;
        }
        // Hostile shot vs the player (perfect dodge window) and the mate.
        const near = player.state !== "RIDING" && player.state !== "MOUNTING"
          && distance(projectile.x, projectile.y, player.x, player.y) <= projectile.radius + player.radius + stat.nearMiss;
        if (near && player.dashGrace > 0) perfectDodge(projectile.x, projectile.y);
        if (hitsPlayerBody(projectile.x, projectile.y, projectile.radius)) {
          if (player.dashGrace > 0 && player.state !== "RIDING") continue; // passes through the dash
          if (switchedAway(player)) { if (!player.recall.arriving) dodgedBySwitch(player, projectile.x, projectile.y); continue; } // and through the light
          if (pbRules) {
            // Trial: a shot strikes each body once (a wave keeps rolling through) and goes through the same
            // strike rules as the player's own shots (element ring, weather, abilities, guard hold).
            projectile.hits ??= new Set();
            if (projectile.hits.has(player.id)) continue;
            const beforeContact = events.length, oldHp = player.hp;
            const ailment = projectile.onHit ?? null;
            const landed = strike(player, projectile.damage, projectile.kind, ailment, projectile.x, projectile.y, projectile.arenaElement ?? null, projectile.attackElement ?? null, Boolean(projectile.isBasic),
              { guardBreak: Boolean(projectile.guardBreak), moveId: projectile.moveId ?? null, actionId: projectile.actionId ?? null });
            projectile.hits.add(player.id);
            if (landed) {
              confirmMoveContact(beforeContact, oldHp, player, projectile, projectile.casterId, projectile.x, projectile.y, Math.atan2(projectile.vy, projectile.vx),
                projectile.burstCount ? { hitIndex: projectile.burstIndex, final: projectile.burstIndex === projectile.burstCount - 1 } : null);
              if (projectile.knockback) { const v = Math.hypot(projectile.vx, projectile.vy) || 1; launch(player, projectile.vx / v, projectile.vy / v, projectile.kind === "WAVE" ? DATA_ARENA_ENERGY.launch.WAVE : shotPush(projectile, projectile.knockback)); }
            }
            if (projectile.kind !== "WAVE" && (projectile.pierce ?? 0) <= 0) { projectile.dead = true; if (landed) terrainEffect(projectile); }
            break;
          }
          const mult = relayMode && projectile.arenaElement ? taxonomyMultiplier(projectile.attackElement, player) : 1;
          const beforeContact = events.length, oldHp = player.hp;
          if (hurtPlayer(projectile.damage * mult, projectile.kind, projectile.x, projectile.y, { guardBreak: Boolean(projectile.guardBreak) })) {
            confirmMoveContact(beforeContact, oldHp, player, projectile, projectile.casterId, projectile.x, projectile.y, Math.atan2(projectile.vy, projectile.vx),
              projectile.burstCount ? { hitIndex: projectile.burstIndex, final: projectile.burstIndex === projectile.burstCount - 1 } : null);
            if (relayMode) relayAfterHit(player, projectile.damage * mult, projectile.arenaElement, mult, projectile.x, projectile.y);
            const hostileAilment = projectile.onHit ?? (relayMode && v2Mode && !projectile.isBasic ? inferMoveAilment(projectile.moveId, projectile.arenaElement, projectile.attackElement, null, { isBasic: false }) : null);
            if (hostileAilment) applyStatus(player, hostileAilment);
            if (projectile.knockback) { const v = Math.hypot(projectile.vx, projectile.vy) || 1; launch(player, projectile.vx / v, projectile.vy / v, DATA_ARENA_ENERGY.launch.WAVE); }
            if (projectile.kind !== "WAVE") { projectile.dead = true; terrainEffect(projectile); }
          } else if (player.invulnerable > 0 && projectile.kind !== "WAVE") projectile.dead = true;
          break;
        }
        if (hasMate && mate.state !== "DOWNED" && mate.state !== "RIDDEN" && distance(projectile.x, projectile.y, mate.x, mate.y) <= projectile.radius + mate.radius) {
          hurtMate(projectile.damage, projectile.kind, projectile.x, projectile.y);
          projectile.dead = true;
          break;
        }
      }
    }
    if (state.projectiles.some((p) => p.dead)) state.projectiles = state.projectiles.filter((p) => !p.dead);
  }

  // ------------------------------------------------------------------ enemies
  const hash = new Map();
  function hashKey(x, y) { return (Math.floor(x / 96) & 0xffff) | (Math.floor(y / 96) << 16); }

  function spawnEnemy(kind, x, y) {
    const def = DATA_ARENA_ENEMIES[kind];
    const enemy = { id: nextId++, kind, x, y, vx: 0, vy: 0, kbx: 0, kby: 0, hp: def.hp, maxHp: def.hp, radius: def.radius,
      contactCooldown: 0, shotTimer: def.shot ? def.shot.interval * (0.5 + random() * 0.5) : 0, windup: 0, aimX: 0, aimY: 0,
      hitFlash: 0, dead: false, facing: 1, spawnFx: 0.4 };
    state.enemies.push(enemy);
    emit({ type: "ENEMY_SPAWN", kind, x, y });
    return enemy;
  }

  function updateEnemies() {
    walkerField.update(player.x, player.y, DT, 0.4);
    fireproofField.update(player.x, player.y, DT, 0.4);
    hash.clear();
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const key = hashKey(enemy.x, enemy.y);
      let bucket = hash.get(key);
      if (!bucket) hash.set(key, bucket = []);
      bucket.push(enemy);
    }
    const targetBody = player.state === "RIDING" || player.state === "MOUNTING" ? mate : player;
    const playerTargetable = player.state !== "DOWNED" && player.state !== "DEFEATED" && player.state !== "FALLING";
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const def = DATA_ARENA_ENEMIES[enemy.kind];
      enemy.hitFlash = Math.max(0, enemy.hitFlash - DT);
      enemy.spawnFx = Math.max(0, enemy.spawnFx - DT);
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - DT);
      tickStatus(enemy);
      if (enemy.dead) continue;
      const tx = targetBody.x, ty = targetBody.y;
      const d = distance(enemy.x, enemy.y, tx, ty) || 1;
      let ax = 0, ay = 0;
      const field = def.fireImmune ? fireproofField : walkerField;
      const holdRange = def.shot ? def.shot.range * 0.55 : 0;
      // AI audit 2026-12-21: a shooter stops only where it can also shoot. Behind a wall inside its range it used to wait
      // forever (it may fire only with a clear line); now it keeps walking the flow field round the wall.
      const holding = d <= holdRange && grid.raycast(enemy.x, enemy.y, (tx - enemy.x) / d, (ty - enemy.y) / d, d) >= d - 1;
      if (!holding) {
        const sight = d < cell * 2 && grid.raycast(enemy.x, enemy.y, (tx - enemy.x) / d, (ty - enemy.y) / d, d) >= d - 1;
        const dir = sight ? { x: (tx - enemy.x) / d, y: (ty - enemy.y) / d } : field.direction(enemy.x, enemy.y);
        if (dir) { ax = dir.x; ay = dir.y; }
      }
      // Separation from neighbours.
      const hx = Math.floor(enemy.x / 96), hy = Math.floor(enemy.y / 96);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const bucket = hash.get(((hx + ox) & 0xffff) | ((hy + oy) << 16));
        if (!bucket) continue;
        for (const other of bucket) {
          if (other === enemy) continue;
          const sx = enemy.x - other.x, sy = enemy.y - other.y, sd = Math.hypot(sx, sy), min = enemy.radius + other.radius;
          if (sd > 0 && sd < min) { ax += sx / sd * (min - sd) / min * 1.4; ay += sy / sd * (min - sd) / min * 1.4; }
        }
      }
      const length = Math.hypot(ax, ay);
      if (length > 1) { ax /= length; ay /= length; }
      const k = Math.min(1, DT * 6);
      const slow = (enemy.windup > 0 ? 0.25 : 1) * moveScale(enemy);
      enemy.vx += (ax * def.speed * slow - enemy.vx) * k; enemy.vy += (ay * def.speed * slow - enemy.vy) * k;
      moveBody(enemy, (enemy.vx + enemy.kbx) * DT, (enemy.vy + enemy.kby) * DT, "walker");
      enemy.kbx *= 1 - Math.min(1, DT * 6); enemy.kby *= 1 - Math.min(1, DT * 6);
      if (Math.abs(enemy.vx) > 5) enemy.facing = enemy.vx > 0 ? 1 : -1;
      // Melted ice under a walker: it drowns.
      if (grid.surfaceAt(enemy.x, enemy.y) === "WATER") { killEnemy(enemy, "DROWN"); continue; }
      if (!def.fireImmune && grid.burningAt(enemy.x, enemy.y)) {
        damageEnemy(enemy, DATA_ARENA_GRID_RULES.fireDps * DT, "FIRE");
        if (enemy.dead) continue;
      }
      // Contact damage.
      if (enemy.contactCooldown <= 0 && playerTargetable && hitsPlayerBody(enemy.x, enemy.y, enemy.radius)) {
        if (player.dashGrace > 0 && player.state === "DASH") perfectDodge(enemy.x, enemy.y);
        else if (hurtPlayer(def.contactDamage, enemy.kind, enemy.x, enemy.y)) enemy.contactCooldown = def.contactCooldown;
      } else if (enemy.contactCooldown <= 0 && mate.state === "FOLLOW" && distance(enemy.x, enemy.y, mate.x, mate.y) <= enemy.radius + mate.radius) {
        hurtMate(def.contactDamage, enemy.kind, enemy.x, enemy.y); enemy.contactCooldown = def.contactCooldown;
      }
      // Ranged attack with a locked, telegraphed aim line.
      if (def.shot && playerTargetable) {
        if (enemy.windup > 0) {
          enemy.windup -= DT;
          if (enemy.windup <= 0) {
            const kind = enemy.kind === "sentinel" ? "SHARD" : "EMBER";
            spawnProjectile({ kind, owner: "enemy", x: enemy.x + enemy.aimX * (enemy.radius + 6), y: enemy.y + enemy.aimY * (enemy.radius + 6),
              vx: enemy.aimX * def.shot.speed, vy: enemy.aimY * def.shot.speed, radius: def.shot.radius, damage: def.shot.damage,
              hp: def.shot.shardHp ?? 0 });
            removeTelegraph(enemy.id);
            emit({ type: "ENEMY_SHOT", kind, x: enemy.x, y: enemy.y });
          }
        } else {
          enemy.shotTimer -= DT;
          if (enemy.shotTimer <= 0 && d <= def.shot.range && grid.raycast(enemy.x, enemy.y, (tx - enemy.x) / d, (ty - enemy.y) / d, d) >= d - 1) {
            enemy.shotTimer = def.shot.interval;
            enemy.windup = def.shot.windup;
            enemy.aimX = (tx - enemy.x) / d; enemy.aimY = (ty - enemy.y) / d;
            addTelegraph({ owner: enemy.id, kind: "LINE", x: enemy.x, y: enemy.y, angle: Math.atan2(enemy.aimY, enemy.aimX),
              length: Math.min(def.shot.range, d + 120), width: def.shot.radius * 2, duration: def.shot.windup, follow: enemy.id });
          }
        }
      }
    }
    if (state.enemies.some((enemy) => enemy.dead)) {
      for (const enemy of state.enemies) if (enemy.dead) removeTelegraph(enemy.id);
      state.enemies = state.enemies.filter((enemy) => !enemy.dead);
    }
  }

  function addTelegraph(spec) {
    const telegraph = { id: nextId++, t: 0, ...spec };
    state.telegraphs.push(telegraph);
    return telegraph;
  }
  function removeTelegraph(owner) {
    if (state.telegraphs.some((t) => t.owner === owner)) state.telegraphs = state.telegraphs.filter((t) => t.owner !== owner);
  }
  function updateTelegraphs() {
    for (const telegraph of state.telegraphs) {
      telegraph.t += DT;
      if (telegraph.follow) {
        const owner = state.enemies.find((enemy) => enemy.id === telegraph.follow);
        if (owner) { telegraph.x = owner.x; telegraph.y = owner.y; }
      }
    }
    if (state.telegraphs.some((t) => t.t > t.duration + 0.05 && !t.persistent)) {
      state.telegraphs = state.telegraphs.filter((t) => t.persistent || t.t <= t.duration + 0.05);
    }
  }

  // ------------------------------------------------------------------ spawning
  function pickWeighted(mix) {
    const entries = Object.entries(mix);
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let roll = random() * total;
    for (const [kind, weight] of entries) { roll -= weight; if (roll <= 0) return kind; }
    return entries[entries.length - 1][0];
  }

  function updateSpawner() {
    const rule = DATA_ARENA_SPAWN.phases[state.phaseId];
    if (!rule) return;
    state.spawnTimer -= DT;
    if (state.spawnTimer > 0) return;
    state.spawnTimer = rule.interval;
    const alive = state.enemies.length;
    if (alive >= maxAlive) return;
    const southOpen = state.beacons.some((b) => b.active && !b.captured);
    const gates = map.gates.map(at)
      .filter((g) => distance(g.x, g.y, player.x, player.y) >= DATA_ARENA_SPAWN.minDistance)
      .filter((g) => southOpen || g.y < 28 * cell || player.y > 28 * cell)
      .sort((a, b) => distance(a.x, a.y, player.x, player.y) - distance(b.x, b.y, player.x, player.y))
      .slice(0, 4);
    if (!gates.length) return;
    const gate = gates[Math.floor(random() * gates.length)];
    const group = Math.min(rule.group + (state.time > 120 ? 1 : 0), maxAlive - alive);
    for (let i = 0; i < group; i++) {
      const kind = pickWeighted(rule.mix);
      const x = gate.x + (random() - 0.5) * 60, y = gate.y + (random() - 0.5) * 60;
      if (!blocked(x, y, DATA_ARENA_ENEMIES[kind].radius * 0.8, "walker")) spawnEnemy(kind, x, y);
    }
  }

  // ------------------------------------------------------------------ phases
  function enterPhase(index) {
    const phase = DATA_ARENA_TIMELINE.phases[index];
    state.phaseIndex = index; state.phaseId = phase.id;
    emit({ type: "PHASE", id: phase.id });
    if (phase.id === "EMBERS") {
      state.cores = map.fireCores.map((pos) => ({ id: nextId++, ...at(pos), out: false, timer: 1.6, armed: false }));
      for (const core of state.cores) addTelegraph({ owner: core.id, kind: "CIRCLE", x: core.x, y: core.y, radius: DATA_ARENA_GRID_RULES.coreIgniteRadius * cell, duration: 1.6 });
    } else if (phase.id === "TIDE") {
      const before = events.length;
      grid.openTide(events);
      for (let k = before; k < events.length; k++) events[k].t = state.time;
      for (const beacon of state.beacons) beacon.active = true;
      // Nothing may be left standing on the lifted bridge.
      if ((player.state === "NORMAL" || player.state === "DASH") && grid.surfaceAt(player.x, player.y) === "WATER") startFall();
      if (mate.state !== "RIDDEN") mate.swimming = grid.surfaceAt(mate.x, mate.y) === "WATER";
    } else if (phase.id === "SCAN") {
      const base = random() * TAU, spin = random() < 0.5 ? 1 : -1;
      const center = at([map.stage.col, map.stage.row]);
      state.scans = [0, Math.PI].map((offset) => ({ id: nextId++, x: center.x, y: center.y, angle: base + offset, spin,
        telegraph: DATA_ARENA_SCAN.telegraph, cooldown: 0 }));
      state.scanRingTimer = 2.5;
    } else if (phase.id === "GUARDIAN") {
      state.scans = [];
      const spawn = at(map.bossSpawn);
      state.boss = { id: nextId++, x: spawn.x, y: spawn.y, vx: 0, vy: 0, hp: DATA_ARENA_BOSS.hp, maxHp: DATA_ARENA_BOSS.hp,
        radius: DATA_ARENA_BOSS.radius, state: "ENTRANCE", stateTime: 0, pattern: null, patternTime: 0, gap: 1.5,
        lastPattern: null, cycle: 0, enraged: false, hitFlash: 0, facing: -1, contactCooldown: 0, shots: 0, aim: 0, slam: null };
      addTelegraph({ owner: state.boss.id, kind: "CIRCLE", x: spawn.x, y: spawn.y, radius: 170, duration: DATA_ARENA_BOSS.entrance });
      emit({ type: "BOSS_SPAWN", x: spawn.x, y: spawn.y, shielded: state.beacons.some((b) => !b.captured) });
    }
  }

  function updatePhases() {
    const phases = DATA_ARENA_TIMELINE.phases;
    const next = phases[state.phaseIndex + 1];
    if (next) {
      if (state.warnedPhase <= state.phaseIndex && state.time >= next.at - DATA_ARENA_TIMELINE.warn) {
        state.warnedPhase = state.phaseIndex + 1;
        emit({ type: "PHASE_WARNING", id: next.id, inSeconds: next.at - state.time });
      }
      if (state.time >= next.at) enterPhase(state.phaseIndex + 1);
    }
    if (!state.warmupDone && state.kills >= DATA_ARENA_SPAWN.warmupKills) {
      state.warmupDone = true; state.score += 300;
      emit({ type: "OBJECTIVE_DONE", id: "WARMUP" });
    }
  }

  function updateCores() {
    for (const core of state.cores) {
      if (core.out) continue;
      core.timer -= DT;
      if (core.timer > 0) continue;
      core.timer = DATA_ARENA_GRID_RULES.coreIgniteInterval;
      const before = events.length;
      const span = DATA_ARENA_GRID_RULES.coreIgniteRadius;
      const c0 = grid.cellOf(core.x), r0 = grid.cellOf(core.y);
      for (let r = Math.floor(r0 - span); r <= Math.ceil(r0 + span); r++) for (let c = Math.floor(c0 - span); c <= Math.ceil(c0 + span); c++) {
        if (grid.inBounds(c, r) && Math.hypot(c - c0, r - r0) <= span) grid.ignite(grid.index(c, r), events, "CORE");
      }
      for (let k = before; k < events.length; k++) events[k].t = state.time;
      if (!core.armed) { core.armed = true; emit({ type: "CORE_IGNITE", x: core.x, y: core.y }); }
    }
  }

  function updateBeacons() {
    for (const beacon of state.beacons) {
      if (!beacon.active || beacon.captured) continue;
      const inside = player.state !== "DOWNED" && player.state !== "FALLING"
        && distance(player.x, player.y, beacon.x, beacon.y) <= DATA_ARENA_BEACON.radius;
      const before = beacon.progress;
      if (inside) beacon.progress += DT / DATA_ARENA_BEACON.seconds;
      else beacon.progress = Math.max(0, beacon.progress - DT * DATA_ARENA_BEACON.decayPerSecond / DATA_ARENA_BEACON.seconds);
      if (inside && Math.floor(before * 4) !== Math.floor(beacon.progress * 4)) emit({ type: "BEACON_PROGRESS", id: beacon.id, progress: beacon.progress });
      if (beacon.progress >= 1) {
        beacon.progress = 1; beacon.captured = true;
        state.stats.beaconsCaptured++;
        state.score += DATA_ARENA_BEACON.score;
        healPlayer(DATA_ARENA_BEACON.heal);
        const remaining = state.beacons.filter((b) => !b.captured).length;
        emit({ type: "BEACON_CAPTURED", id: beacon.id, x: beacon.x, y: beacon.y, remaining });
        addHype("BEACON", beacon.x, beacon.y);
        if (remaining === 0 && state.boss?.state === "FIGHT") emit({ type: "BOSS_SHIELD_DOWN", x: state.boss.x, y: state.boss.y });
      }
    }
  }

  function updateScans() {
    if (!state.scans.length) return;
    const body = player.state === "RIDING" ? mate : player;
    for (const scan of state.scans) {
      scan.cooldown = Math.max(0, scan.cooldown - DT);
      if (scan.telegraph > 0) { scan.telegraph -= DT; continue; }
      scan.angle = wrapAngle(scan.angle + scan.spin * DATA_ARENA_SCAN.turnRate * DT);
      const ex = scan.x + Math.cos(scan.angle) * DATA_ARENA_SCAN.length, ey = scan.y + Math.sin(scan.angle) * DATA_ARENA_SCAN.length;
      const reach = grid.raycast(scan.x + Math.cos(scan.angle) * 40, scan.y + Math.sin(scan.angle) * 40, Math.cos(scan.angle), Math.sin(scan.angle), DATA_ARENA_SCAN.length);
      scan.reach = reach + 40;
      const bx = scan.x + Math.cos(scan.angle) * scan.reach, by = scan.y + Math.sin(scan.angle) * scan.reach;
      void ex; void ey;
      const d = pointSegmentDistance(body.x, body.y, scan.x, scan.y, bx, by);
      if (d <= DATA_ARENA_SCAN.width / 2 + body.radius + stat.nearMiss && player.dashGrace > 0) perfectDodge(bx, by);
      if (scan.cooldown <= 0 && d <= DATA_ARENA_SCAN.width / 2 + body.radius && !(player.dashGrace > 0 && player.state !== "RIDING")) {
        if (hurtPlayer(DATA_ARENA_SCAN.damage, "SCAN", body.x, body.y)) scan.cooldown = DATA_ARENA_SCAN.hitCooldown;
      }
    }
    state.scanRingTimer -= DT;
    if (state.scanRingTimer <= 0) {
      state.scanRingTimer = DATA_ARENA_SCAN.ringInterval;
      const center = state.scans[0];
      queueRing(center.x, center.y, DATA_ARENA_SCAN.ringCount, DATA_ARENA_SCAN.ringGaps, DATA_ARENA_SCAN.ringSpeed, DATA_ARENA_PROJECTILES.orb.damage, 0.8, "scan-ring");
    }
  }

  // A ring telegraphs first, then releases with deliberate walk-through gaps.
  const pendingRings = [];
  function queueRing(x, y, count, gaps, speed, damage, telegraph, owner) {
    const gapAt = new Set();
    for (let g = 0; g < gaps; g++) {
      const start = Math.floor(random() * count);
      gapAt.add(start); gapAt.add((start + 1) % count);
    }
    const ring = { x, y, count, gapAt, speed, damage, timer: telegraph, owner: `${owner}:${nextId++}` };
    pendingRings.push(ring);
    addTelegraph({ owner: ring.owner, kind: "RING", x, y, radius: 110, duration: telegraph,
      gaps: [...gapAt].map((i) => (i / count) * TAU), count });
  }
  function updateRings() {
    for (let i = pendingRings.length - 1; i >= 0; i--) {
      const ring = pendingRings[i];
      ring.timer -= DT;
      if (ring.timer > 0) continue;
      pendingRings.splice(i, 1);
      removeTelegraph(ring.owner);
      for (let k = 0; k < ring.count; k++) {
        if (ring.gapAt.has(k)) continue;
        const angle = (k / ring.count) * TAU;
        spawnProjectile({ kind: "ORB", owner: "boss", x: ring.x + Math.cos(angle) * 50, y: ring.y + Math.sin(angle) * 50,
          vx: Math.cos(angle) * ring.speed, vy: Math.sin(angle) * ring.speed, radius: DATA_ARENA_PROJECTILES.orb.radius, damage: ring.damage });
      }
      emit({ type: "RING_RELEASE", x: ring.x, y: ring.y });
    }
  }

  // ------------------------------------------------------------------ guardian
  const PATTERNS = ["fan", "ring", "volley", "slam", "summon"];
  function updateBoss() {
    const boss = state.boss;
    if (!boss || boss.state === "DOWN") return;
    boss.stateTime += DT;
    boss.hitFlash = Math.max(0, boss.hitFlash - DT);
    boss.contactCooldown = Math.max(0, boss.contactCooldown - DT);
    if (boss.state === "ENTRANCE") {
      if (boss.stateTime >= DATA_ARENA_BOSS.entrance) {
        boss.state = "FIGHT"; boss.stateTime = 0;
        emit({ type: "BOSS_READY", x: boss.x, y: boss.y });
      }
      return;
    }
    const speedScale = boss.enraged ? DATA_ARENA_BOSS.enrageSpeed : 1;
    const body = player.state === "RIDING" ? mate : player;
    const d = distance(boss.x, boss.y, body.x, body.y) || 1;
    // Keep a fighting distance, stay near the stage.
    const center = at(map.bossSpawn);
    let ax = 0, ay = 0;
    if (!boss.pattern || boss.pattern === "summon") {
      if (d > 300) { ax = (body.x - boss.x) / d; ay = (body.y - boss.y) / d; }
      else if (d < 180) { ax = -(body.x - boss.x) / d; ay = -(body.y - boss.y) / d; }
    }
    const fromCenter = distance(boss.x, boss.y, center.x, center.y);
    if (fromCenter > 760) { ax += (center.x - boss.x) / fromCenter; ay += (center.y - boss.y) / fromCenter; }
    const k = Math.min(1, DT * 3);
    boss.vx += (ax * DATA_ARENA_BOSS.speed * speedScale - boss.vx) * k; boss.vy += (ay * DATA_ARENA_BOSS.speed * speedScale - boss.vy) * k;
    moveBody(boss, boss.vx * DT, boss.vy * DT, "walker");
    if (Math.abs(body.x - boss.x) > 10) boss.facing = body.x > boss.x ? 1 : -1;
    if (boss.contactCooldown <= 0 && hitsPlayerBody(boss.x, boss.y, boss.radius * 0.8)) {
      if (player.dashGrace > 0 && player.state === "DASH") perfectDodge(boss.x, boss.y);
      else if (hurtPlayer(DATA_ARENA_BOSS.contactDamage, "BOSS", boss.x, boss.y)) boss.contactCooldown = 1;
    }
    if (!boss.pattern) {
      boss.gap -= DT * speedScale;
      if (boss.gap > 0) return;
      let pick;
      do { pick = PATTERNS[Math.floor(random() * PATTERNS.length)]; } while (pick === boss.lastPattern || (pick === "summon" && state.enemies.length > maxAlive - 6));
      startPattern(boss, pick, body);
      return;
    }
    boss.patternTime += DT * speedScale;
    runPattern(boss, body);
  }

  function startPattern(boss, pattern, body) {
    boss.pattern = pattern; boss.patternTime = 0; boss.lastPattern = pattern; boss.shots = 0; boss.cycle++;
    boss.aim = Math.atan2(body.y - boss.y, body.x - boss.x);
    const cfg = DATA_ARENA_BOSS[pattern];
    emit({ type: "BOSS_PATTERN", pattern, x: boss.x, y: boss.y });
    if (pattern === "fan") addTelegraph({ owner: boss.id, kind: "CONE", x: boss.x, y: boss.y, angle: boss.aim, spread: cfg.spread, length: 620, duration: cfg.telegraph, count: cfg.count });
    else if (pattern === "ring") queueRing(boss.x, boss.y, cfg.count, cfg.gaps, cfg.speed, cfg.damage, cfg.telegraph, "boss-ring");
    else if (pattern === "volley") addTelegraph({ owner: boss.id, kind: "LINE", x: boss.x, y: boss.y, angle: boss.aim, length: 640, width: cfg.radius * 2, duration: cfg.telegraph });
    else if (pattern === "slam") {
      boss.slam = { x: body.x, y: body.y };
      addTelegraph({ owner: boss.id, kind: "CIRCLE", x: body.x, y: body.y, radius: cfg.radius, duration: cfg.telegraph, danger: true });
    }
  }

  function runPattern(boss, body) {
    const cfg = DATA_ARENA_BOSS[boss.pattern];
    const finish = () => { boss.pattern = null; boss.gap = DATA_ARENA_BOSS.patternGap; removeTelegraph(boss.id); };
    switch (boss.pattern) {
      case "fan":
        if (boss.patternTime >= cfg.telegraph) {
          for (let i = 0; i < cfg.count; i++) {
            const angle = boss.aim - cfg.spread / 2 + (cfg.spread * i) / (cfg.count - 1);
            spawnProjectile({ kind: "EMBER", owner: "boss", x: boss.x + Math.cos(angle) * 60, y: boss.y + Math.sin(angle) * 60,
              vx: Math.cos(angle) * cfg.speed, vy: Math.sin(angle) * cfg.speed, radius: cfg.radius, damage: cfg.damage });
          }
          emit({ type: "BOSS_FIRE", pattern: "fan", x: boss.x, y: boss.y });
          finish();
        }
        break;
      case "ring":
        if (boss.patternTime >= cfg.telegraph + 0.1) finish();
        break;
      case "volley":
        if (boss.patternTime >= cfg.telegraph + boss.shots * cfg.interval && boss.shots < cfg.count) {
          const aim = boss.shots === 0 ? boss.aim : Math.atan2(body.y - boss.y, body.x - boss.x);
          spawnProjectile({ kind: "SHARD", owner: "boss", x: boss.x + Math.cos(aim) * 64, y: boss.y + Math.sin(aim) * 64,
            vx: Math.cos(aim) * cfg.speed, vy: Math.sin(aim) * cfg.speed, radius: cfg.radius, damage: cfg.damage, hp: cfg.shardHp });
          boss.shots++;
          emit({ type: "BOSS_FIRE", pattern: "volley", x: boss.x, y: boss.y });
          if (boss.shots === 1) removeTelegraph(boss.id);
        }
        if (boss.shots >= cfg.count) finish();
        break;
      case "slam":
        if (boss.patternTime >= cfg.telegraph) {
          const { x, y } = boss.slam;
          const inside = distance(body.x, body.y, x, y) <= cfg.radius + body.radius * 0.5;
          if (inside) {
            if (player.dashGrace > 0 && player.state !== "RIDING") perfectDodge(x, y);
            else hurtPlayer(cfg.damage, "SLAM", x, y);
          } else if (distance(body.x, body.y, x, y) <= cfg.radius + body.radius + stat.nearMiss && player.dashGrace > 0) perfectDodge(x, y);
          if (mate.state === "FOLLOW" && distance(mate.x, mate.y, x, y) <= cfg.radius) hurtMate(cfg.damage, "SLAM", x, y);
          const before = events.length;
          const span = cfg.radius / cell;
          for (let r = grid.cellOf(y - cfg.radius); r <= grid.cellOf(y + cfg.radius); r++) for (let c = grid.cellOf(x - cfg.radius); c <= grid.cellOf(x + cfg.radius); c++) {
            if (grid.inBounds(c, r) && Math.hypot(c + 0.5 - x / cell, r + 0.5 - y / cell) <= span) grid.ignite(grid.index(c, r), events, "SLAM");
          }
          for (let k = before; k < events.length; k++) events[k].t = state.time;
          emit({ type: "SLAM", x, y, radius: cfg.radius });
          finish();
        }
        break;
      case "summon":
        if (boss.patternTime >= 0.6) {
          for (let i = 0; i < cfg.count; i++) {
            const angle = (i / cfg.count) * TAU + random();
            const x = boss.x + Math.cos(angle) * 120, y = boss.y + Math.sin(angle) * 120;
            if (!blocked(x, y, 15, "walker")) spawnEnemy("noise", x, y);
          }
          finish();
        }
        break;
      default: finish();
    }
  }

  // ------------------------------------------------------------------ rivals (tournament AI)
  function createRival(definition, tier) {
    const spawn = at(map.rivalSpawn ?? map.bossSpawn);
    const tierRule = DATA_ARENA_TOURNAMENT.tiers[tier] ?? DATA_ARENA_TOURNAMENT.tiers[0];
    // Wave 8.1: In RELAY mode, rivals ALSO fight exclusively with PB-324 10-element kits (zero legacy vortex/inferno/shardStorm!).
    const rivalSpeciesIdx = Number(String(definition.speciesId ?? "").split("-").at(-1)) || (tier + 1);
    // A rival that names its own element (a main-line stage) fights with that element's moves; the old tournament
    // and harbour rivals keep the element of their kit family (AI audit 2026-12-21).
    const ownElement = typeof definition.element === "string" ? definition.element : null;
    const rivalEl10 = ownElement ?? (definition.kit === "tide" ? "WATER" : definition.kit === "flame" ? "FIRE" : definition.kit === "storm" ? "THUNDER" : (rosterElement.get(definition.speciesId) ?? "FIRE"));
    // ORIGINAL_MOVES_ARENA_20261126: a rival fights with its own original moves first, as the player's partners do.
    const rivalPbKit = relayMode ? relaySpeciesKit(rivalSpeciesIdx, rivalEl10) : null;
    // The harbour tide rival keeps its fixed pool kit, ultimate included.
    const draftedKit = relayMode && definition.kit === "draft" && Array.isArray(definition.moves) ? relayKit(definition.id, definition.moves, kitSize) : null;
    const rivalKitObj = draftedKit ? draftedKit : relayMode && definition.kit === "tide" && !ownElement
      ? { moves: ["pb-311", "pb-285", "pb-316"], ultimate: pb324PartnerKit(rivalSpeciesIdx, rivalEl10).ultimate }
      : rivalPbKit ? { moves: rivalPbKit.moves.slice(0, kitSize), ultimate: rivalPbKit.ultimate } : DATA_ARENA_KITS[definition.kit];
    return { id: nextId++, rival: true, canSwim:definition.canSwim===true, definitionId: definition.id, speciesId: definition.speciesId, team: "rival", kit: pbRules && !bossSpec ? withOwnSpecial(rivalKitObj, definition.speciesId) : rivalKitObj,
      x: spawn.x, y: spawn.y, vx: 0, vy: 0, kbx: 0, kby: 0, radius: definition.radius, hp: Math.round(definition.hp * rivalBoost), maxHp: Math.round(definition.hp * rivalBoost),
      speed: definition.speed, preferredRange: definition.preferredRange, tier: tierRule, damageScale: tierRule.damage * rivalBoost * (relayMode ? 0.62 : 1),
      energy: DATA_ARENA_ENERGY.max, energySpentAt: -Infinity, cooldowns: Object.create(null), ult: 0, cast: null, lunge: null,
      barrier: 0, guardTimer: 0, guardCooldown: 0, guardBlocked: false, barrierStreak: 0,
      specialDefenseStage: 0, gearAura: false, soundShiverUntil: 0, magnetRiseUntil: 0, atkStage: 0, defStage: 0, spdStage: 0, buffsUsed: 0, healsUsed: 0, decoy: null, decoyUsed: false, restUsed: false, regen: null, lockOnUntil: 0, pinnedUntil: 0, dazedUntil: 0,
      tacticalArt: defaultTacticalArtForElement(rosterElement.get(definition.speciesId) ?? "fire"),
      tacticalCooldown: 2.5, counterTimer: 0, flurry: null, backstab: null, approach: null,
      slow: 0, slowTimer: 0, root: 0, burn: 0, paralyze: 0, paralyzeTick: 0, poison: 0, poisonStacks: 0, sleep: 0, wet: 0, ccImmune: 0, hitFlash: 0, facing: -startFacing, active: false, invulnerable: 0,
      goal: null, goalTimer: 0, strafe: 1, strafeTimer: 1.2, dodge: null, dashTimer: 0, dashCooldown: 0, dashX: 0, dashY: 0,
      threatSeen: new Set(), wantsCover: false, field: createFlowField(grid, "walker"), attackDelay: 0.8, style: definition.style ?? null };
  }

  function damageRival(rival, amount, cause, { sureShock = false, guardBreak = false, actionId = null, fixedDamage = null } = {}) {
    if (rival.hp <= 0 || !rival.active) return false;
    if (bossFight?.state.submerged) return false; // under the water there is nothing to strike
    if (switchedAway(rival)) { if (!rival.recall.arriving) dodgedBySwitch(rival); return false; }
    if (pbRules) amount *= rivalTakenScale();
    if (pbRules && (rival.tagShield ?? 0) > 0) amount *= 0.55; // the tag shield, as the player's
    if (rival.invulnerable > 0 && cause !== "BURN" && !(sureShock && rival.invulnerable <= rival.dodgeEndsAt - state.time + DT)) return false;
    if (relayMode && rival.decoy && rival.decoy.hp > 0 && cause !== "BURN" && cause !== "WATER" && cause !== "WEATHER") {
      rival.decoy.hp -= amount;
      emit({ type: "DECOY_HIT", side: "rival", amount: Math.round(amount), remaining: Math.max(0, Math.round(rival.decoy.hp)), x: rival.x, y: rival.y });
      if (rival.decoy.hp <= 0) {
        rival.decoy = null;
        emit({ type: "DECOY_BREAK", side: "rival", x: rival.x, y: rival.y });
      }
      return false;
    }
    if (relayMode && rival.barrier > 0 && cause !== "BURN" && cause !== "WATER") {
      if (guardBreak) {
        rival.barrier = 0;
        emit({ type: "GUARD_BROKEN", side: "rival", x: rival.x, y: rival.y });
      } else {
        emit({ type: "GUARD_BLOCK", side: "rival", amount: 0, dome: true, x: rival.x, y: rival.y });
        return false;
      }
    }
    if (relayMode) {
      amount *= statStageMultiplier(player.atkStage ?? 0) / statStageMultiplier(rival.defStage ?? 0);
      if (state.suddenDeath.multiplier > 1) amount *= state.suddenDeath.multiplier;
    }
    if (relayMode && rival.counterTimer > 0 && cause !== "BURN" && cause !== "WATER" && cause !== "COUNTER") {
      rival.counterTimer = 0;
      const reflected = Math.max(16, Math.round(amount * TACTICAL_CAPS.counterReflectMultiplier));
      amount *= TACTICAL_CAPS.counterDamageScale;
      emit({ type: "COUNTER_RIPOSTE", side: "rival", reflected, x: rival.x, y: rival.y });
      if (player.hp > 0 && distance(rival.x, rival.y, player.x, player.y) < 380) {
        hurtPlayer(reflected, "COUNTER", rival.x, rival.y);
        const d = distance(player.x, player.y, rival.x, rival.y) || 1;
        launch(player, (player.x - rival.x) / d, (player.y - rival.y) / d, 280);
      }
    }
    if (fixedDamage != null) amount = fixedDamage;
    let guarded = (rival.guardTimer ?? 0) > 0 && cause !== "BURN" && cause !== "WATER";
    if (!guarded && guardHeld(rival, actionId, cause === "BURN" || cause === "WATER" || cause === "FIRE")) guarded = true;
    if (guarded && guardBreak) {
      guarded = false;
      rival.guardTimer = 0;
      rival.guardCooldown = GUARD_RULES.missCooldown;
      emit({ type: "GUARD_BROKEN", side: "rival", x: rival.x, y: rival.y });
    } else if (guarded) {
      amount *= GUARD_RULES.damageScale;
      rival.guardBlocked = true;
      holdGuard(rival, actionId);
      const gAng = Math.atan2(rival.y - player.y, rival.x - player.x);
      emit({ type: "GUARD_BLOCK", side: "rival", amount: Math.round(amount), angle: gAng, x: rival.x, y: rival.y });
    }
    if (relayMode) {
      if (fixedDamage == null) amount = scaleArenaBurst(rival, amount);
      chargeArenaBurst(rival, amount);
    }
    const share = bossFight?.taken(player,lampCasts?.get(actionId));
    if (bossFight) amount *= share;
    const rivalAb = relayMode ? abilityOf(rival) : null;
    if (relayMode && rivalAb?.id === "STURDY" && !rival.remote && !rival.sturdyUsed && rival.hp > rival.maxHp * 0.5 && rival.hp - amount <= 0) {
      rival.sturdyUsed = true;
      amount = Math.max(0, rival.hp - 1);
      rival.invulnerable = Math.max(rival.invulnerable ?? 0, 0.5);
      emit({ type: "ABILITY_PROC", side: "rival", abilityId: "STURDY", x: rival.x, y: rival.y });
    }
    const locked = bossFight?.state.rage && rival.hp - amount <= 1;
    if (locked) amount=Math.max(0,rival.hp-1);
    rival.hp = Math.max(locked || rival.remote ? 1 : 0, rival.hp - amount); // a fall is for its own device to report
    if (relayMode && amount > 0 && cause !== 'BURN' && cause !== 'WATER') rival.lastStruckAt = state.time;
    // A burn or poison tick (cause BURN, every frame) drains HP without a blow: it no longer re-arms the hit flash
    // and shake, which kept a burning rival flashing white for the whole burn. Owner 2026-12-12 「燃燒狀態的只要閃一下
    // 不要一直閃」: the burn's single flash comes from its status look (battleStatusAilmentFx `once`). Display only.
    if (cause !== "BURN") {
      rival.hitFlash = 0.12;
      rival.hurtTimer = guarded ? 0.1 : 0.23;
    }
    const rdx = rival.x - player.x, rdy = rival.y - player.y, rd = Math.hypot(rdx, rdy) || 1;
    rival.hitDirX = rdx / rd;
    rival.hitDirY = rdy / rd;
    if (relayMode && !guarded && cause !== "BURN" && cause !== "WATER") {
      rival.hitstun = Math.max(rival.hitstun ?? 0, clamp(0.12 + amount / 1500, 0.12, 0.2));
    }
    if (cause !== "BURN") {
      state.lastHit = { target: "rival", amount: Math.round(amount), source: cause, guarded, hitstun: !guarded && relayMode, at: state.time };
      emit({ type: "RIVAL_HIT", amount, cause, guarded, x: rival.x, y: rival.y, ...(lampCasts ? {dark:locked || share===bossSpec.lamps.dark,actionId} : {}) });
    }
    if (rival.hp <= 0 && !rival.koCounted) {
      finishRivalDown(rival);
    }
    return true;
  }

  /** Closest approach of a moving shot to a body within `horizon` seconds. */
  function threatOf(shot, body, horizon) {
    return threatOfShot(shot, body, horizon);
  }

  function nearestEnergyOrb(body, maxDist = 360) {
    if (!relayMode || !state.energyOrbs.length) return null;
    if (body.energy > DATA_ARENA_RELAY.tpMax * 0.55) return null;
    let best = null, bestD = maxDist;
    for (const orb of state.energyOrbs) {
      const od = distance(body.x, body.y, orb.x, orb.y);
      if (od < bestD && hasSight(body.x, body.y, orb.x, orb.y)) { best = orb; bestD = od; }
    }
    return best;
  }

  // A vent warning and a raised shelf are public to both sides on the same tick.
  // Use the existing corner waypoint and flow field when the shelf blocks the current firing line.
  function lavaSteer(body, foe, field) {
    if (!map.basaltPilot) return null;
    for (const site of relayArena.state.fissures) {
      const dx = body.x - site.x, dy = body.y - site.y;
      if (Math.abs(dx) < cell + body.radius + 20 && Math.abs(dy) < cell / 2 + body.radius + 20) {
        return { x: 0, y: Math.sign(dy) || (site.y < worldHeight / 2 ? 1 : -1) };
      }
    }
    const shelves = grid.props.filter(prop => prop.basaltShelf && !prop.destroyed);
    if (!shelves.length || hasSight(body.x, body.y, foe.x, foe.y)) return null;
    const corner = pbRankCornerWaypoint({ body, target: foe, props: shelves, cell, pad: body.radius + 12,
      blocked: (x,y) => blocked(x,y,body.radius * .85,movementKind(body)), hasSight });
    if (corner) {
      const dx = corner.x - body.x, dy = corner.y - body.y, len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    }
    field.update(foe.x, foe.y, DT, 0.15);
    return field.direction(body.x, body.y);
  }
  function chooseRivalGoal(rival) {
    const orbGoal = nearestEnergyOrb(rival);
    const plan = chooseUnifiedGoal({
      body: rival,
      foe: player,
      arenaGoal: orbGoal ?? relayArena?.rivalTarget(rival) ?? null,
      kitReady: kitMoveIds(rival).some((id) => canCast(rival, id)),
      // AI audit 2026-12-21: the 3v3 plans with TP, as the player's auto does (the old meter gave the opposite cover call).
      ultReady: relayMode ? powerCharged(rival) : rival.ult >= DATA_ARENA_ENERGY.ultMax,
      ultMove: relayMode ? moveFor(rival.kit.ultimate, true) : DATA_ARENA_MOVES[rival.kit.ultimate],
      foeUltThreat: relayMode ? meterOf(player) ? powerCharged(player) : player.energy >= DATA_ARENA_RELAY.ultimateTp : player.ult >= DATA_ARENA_ENERGY.ultMax,
      preferredRange: rival.preferredRange,
      worldWidth,
      worldHeight,
      zones: state.zones,
      hostileTeam: "player",
      blocked: (x, y) => blocked(x, y, rival.radius * 0.8, movementKind(rival)),
      burningAt: (x, y) => grid.burningAt(x, y),
      hasSight,
      random
    });
    rival.wantsCover = plan.wantsCover && !trialStale(rival) && personaOf(rival).cover; // trial: no hiding behind cover once idle 5 s; a pressing personality never hides
    rival.goal = plan.goal;
  }

  // Trial: the rival walks at full speed and aims nearer the player's auto mode on normal and hard (the player's
  // auto fighter leads its shots with no spread; normal used to miss by 58 px and walk at 0.9 and lost almost every
  // match). Easy keeps its handicaps. The public rules keep the shared table.
  const TRIAL_AI_OVERRIDES = Object.freeze({ easy: {}, normal: { aimError: 12, lead: 0.62, movement: 1, dodgeChance: 0.46, decision: 0.22, choiceNoise: 0.3 }, hard: { aimError: 0, lead: 0.65, movement: 1, decision: 0.16 } });
  // Owner 2026-12-28 「AI太強」: what the rival leaves out so that a person can keep up (dataArenaRivalEase.js).
  const ease = () => !pbRules || bossSpec || remote ? RIVAL_EASE.none : typeof relayRivalEase === 'object' && relayRivalEase ? relayRivalEase : rivalEase(relayRivalEase, state.aiDifficulty);
  const meterHeld = (rival) => { const meter = meterOf(rival); return Boolean(meter) && state.time - (meter.fullAt ?? state.time) < ease().hold; };
  function rivalDifficulty() {
    const base = AI_DIFFICULTIES[state.aiDifficulty] ?? AI_DIFFICULTIES.normal;
    return pbRules ? { ...base, ...(TRIAL_AI_OVERRIDES[state.aiDifficulty] ?? TRIAL_AI_OVERRIDES.normal), ...ease().aim } : base;
  }
  function rivalPickMove(rival, d, incomingThreat = false) {
    const diff = rivalDifficulty();
    // AI audit 2026-12-21: in the trial the rival's power move needs what the player's does (relayPowerReady): not asleep,
    // rooted, guarding, staggered or exhausted. It used to start one asleep, rooted or behind its guard.
    const ultId = rival.kit.ultimate;
    const ultimateReady = relayMode
      ? powerCharged(rival) && !meterHeld(rival) && (!meterOf(rival) || rivalMeterPlan(rival) === 'SPECIAL')
        && (!pbRules || (rival.energy >= (moveFor(ultId, true)?.energy ?? Infinity) && canCast(rival, ultId)
          && !((rival.guardTimer ?? 0) > 0) && !((rival.hitstun ?? 0) > 0) && burstOfBody(rival)?.phase !== 'EXHAUSTED'))
      : rival.ult >= DATA_ARENA_ENERGY.ultMax;
    const rivalTaxEl = relayMode ? speciesTaxonomyForId(rival.speciesId)?.element ?? null : null;
    return pickUnifiedMove({
      body: rival,
      foe: player,
      dist: d,
      relayMode,
      canCast: pbRules ? personaCanCast : canCast,
      moveFor,
      kitMoveIds: personaMoves(rival),
      basicId: basicAllowed(rival) ? rival.basic ?? null : null,
      ultimateId: rival.kit.ultimate,
      ultimateReady,
      taxonomyMult: relayMode ? (id) => taxonomyMultiplier(attackElementOf(rival, id), player) ** ease().sense * chainPlanBonus(rival, id) : null,
      isStab: relayMode && rivalTaxEl ? (id) => attackElementOf(rival, id) === rivalTaxEl : null,
      moveArchetype: relayMode && v2Mode ? (id, m) => resolveMoveSpecV2(id, m).v2Archetype : null,
      supportWorth: relayMode ? supportWorth : null,
      incomingThreat,
      choiceNoise: pbRules ? (0.25 + 0.4 * (1 - trialSkill(rival)) + ease().noise) * personaOf(rival).noise : relayMode ? diff.choiceNoise : 0.35, // trial: the player's auto noise at full skill
      random
    });
  }

  function updateRival(rival) {
    rival.hitFlash = Math.max(0, rival.hitFlash - DT);
    rival.invulnerable = Math.max(0, rival.invulnerable - DT);
    rival.dashCooldown = Math.max(0, rival.dashCooldown - DT);
    if (!rival.active || rival.hp <= 0) return;
    if (bossFight) { tickKit(rival); return; }
    if (rival.remote) { playRemoteRival(rival); return; }
    // Review stage (loopback move filming only): a held rival is a training dummy that
    // stands still and still takes knockback. Never set in play.
    if (state.reviewHoldRivals === true) { rival.vx = rival.vy = 0; stepKnock(rival); return; }
    // Review and tests only: a puppet rival makes no decisions but finishes the moves it is given (cast, dash, beam).
    if (state.reviewPuppetRivals === true) { rival.vx = rival.vy = 0; tickKit(rival, (pbRules ? rivalMirror.energy : rival.tier.energyRegen) * trialSpeciesTp(rival)); if (!rival.lunge) stepKnock(rival); return; }
    const diff = rivalDifficulty();
    tickKit(rival, (pbRules ? rivalMirror.energy : rival.tier.energyRegen) * trialSpeciesTp(rival));
    // AI audit 2026-12-21: in 3v3 the wait before the next move runs every frame, as the player's auto wait does. It used
    // to stop while the rival dashed, lunged or held a beam, so the rival attacked less often than the same fighter on auto.
    if (pbRules) rival.attackDelay -= DT;
    if (rival.recall) { rival.vx = rival.vy = 0; stepKnock(rival); return; }
    rival.ult = Math.min(DATA_ARENA_ENERGY.ultMax, rival.ult + DT * 3.2);
    if (pbRules && stepHomeRun(rival)) return;
    if (pbRules && rival.air) { rival.vx = rival.vy = 0; rival.dodge = null; rival.dashTimer = 0; return; }
    // Trial chain: inside a link window the rival takes the next move on the route at once (no attack wait).
    // Not while still sliding out of a dodge: a move begun mid-dash would travel with the dash (play-to-end rule).
    if (pbRules && rival.chain && (rival.dashTimer ?? 0) <= 0 && !((rival.guardTimer ?? 0) > 0) && (!map.basaltPilot || hasSight(rival.x, rival.y, player.x, player.y))) {
      const link = chainLinkChoice(rival);
      if (link && beginCast(rival, link.id, player.x, player.y)) return;
    }
    const d = distance(rival.x, rival.y, player.x, player.y) || 1;
    if (Math.abs(player.x - rival.x) > 6 && !rival.cast) rival.facing = player.x > rival.x ? 1 : -1;
    // Dodge: react to a shot or zone heading our way using PbRank projectile-intercept math.
    if (rival.dashTimer > 0) {
      const rDur = pbRules ? TRIAL_DASH.rivalTime : relayMode ? 0.26 : 0.18;
      const rCurve = relayMode ? brawlerEaseOutVelocity(1 - clamp(rival.dashTimer / Math.max(DT, rDur), 0, 1), 0.40) : 1;
      rival.dashTimer -= DT;
      const step = (relayMode ? 690 : 980) * rCurve * DT;
      if (!blocked(rival.x + rival.dashX * step, rival.y + rival.dashY * step, rival.radius * 0.8, movementKind(rival))) { rival.x += rival.dashX * step; rival.y += rival.dashY * step; }
      return;
    }
    let activeThreat = false;
    if (player.lunge?.combo && !rival.lunge && !moveLocked(rival)) {
      const chance = Math.min(brawlerAiProfile(state.aiDifficulty).dodgeCap, speedScaledDodgeChance(rival.speed) * trialSkill(rival) * personaOf(rival).dodge);
      const way = breakOutTry(rival, player, chance, rival.dashCooldown <= 0);
      if (way) rival.hitstun = 0;
      if (way === 'dash') rival.dodge = { wait: 0, dirX: rival.x - player.x, dirY: rival.y - player.y };
      else if (way === 'guard') tryStartGuard(rival);
    }
    // A rival in the middle of a dash attack, or still playing a move, does not also sidestep (the player cannot either).
    if (rival.lunge || moveLocked(rival) || sidestepBlocked(rival)) rival.dodge = null;
    if (rival.dodge) {
      rival.dodge.wait -= DT;
      if (rival.dodge.wait <= 0) {
        const { dirX, dirY } = rival.dodge;
        const length = Math.hypot(dirX, dirY) || 1;
        let px = -dirY / length, py = dirX / length;
        if (blocked(rival.x + px * 120, rival.y + py * 120, rival.radius, movementKind(rival))) { px = -px; py = -py; }
        rival.dashX = px; rival.dashY = py;
        rival.dashTimer = pbRules ? TRIAL_DASH.rivalTime : relayMode ? 0.26 : 0.18;
        rival.invulnerable = pbRules ? TRIAL_DASH.grace : relayMode ? 0.26 : 0.22;
        rival.dodgeEndsAt = state.time + rival.invulnerable;
        const aiFeel = brawlerAiProfile(state.aiDifficulty);
        rival.dashCooldown = pbRules ? Math.max(dashCooldown, aiFeel.dashCooldown) : relayMode ? 2.8 : 2.2;
        interruptAction(rival, "DASH");
        rival.dodge = null;
        state.stats.rivalDodges++;
        emit({ type: "RIVAL_DODGE", x: rival.x, y: rival.y });
        return;
      }
    } else if (!rival.lunge) {
      const threat = (pbRankAi
        ? pbRankInterceptDodge({ body: rival, hostileOwner: "player", projectiles: state.projectiles, dangerRadius: diff.dangerRadius, threatSeen: rival.threatSeen })
        : null) ?? detectIncomingThreat({
        body: rival,
        hostileOwner: "player",
        hostileTeam: "player",
        hostileBody: player,
        projectiles: state.projectiles,
        zones: state.zones,
        telegraphs: state.telegraphs,
        flames: rival.zoneBoss ? [] : burningFlames(rival),
        threatSeen: rival.threatSeen,
        horizon: 0.45
      });
      if (threat) {
        activeThreat = true;
        const aiFeel = brawlerAiProfile(state.aiDifficulty);
        const rawDodge = pbRules ? speedScaledDodgeChance(rival.speed) * trialSkill(rival) * personaOf(rival).dodge : pbRankAi ? diff.dodgeChance : rival.tier.dodge;
        const dodgeProb = relayMode ? Math.min(aiFeel.dodgeCap, rawDodge) : Math.min(0.95, rawDodge);
        if (moveLocked(rival)) { /* still playing its own move: it commits */ }
        else if (!sidestepBlocked(rival) && rival.dashCooldown <= 0 && random() < dodgeProb) {
          // Point-blank threats (<= 0.22 s away) trigger quick reflex when the humanized dodge roll succeeds;
          // mid/long-range shots use human reaction latency so feints and spacing matter.
          const reactionWait = relayMode
            ? (threat.t <= 0.22 ? ease().reflex : aiFeel.reactionSeconds * clamp(personaOf(rival).dodgeLag ?? 1, 0.75, 1.35))
            : pbRankAi ? Math.min(0.08, rival.tier.reaction) : rival.tier.reaction;
          rival.dodge = { wait: reactionWait, dirX: threat.dirX, dirY: threat.dirY };
        } else if (relayMode && rival.guardCooldown <= 0 && rival.guardTimer <= 0 && (rival.hitstun ?? 0) <= 0 && threat.t < (pbRules ? 0.32 : 0.28) && random() < Math.min(aiFeel.guardCap, pbRules ? TRIAL_GUARD_CHANCE * trialSkill(rival) * personaOf(rival).guard : pbRankAi ? Math.max(0.25, diff.dodgeChance) : 0.45)) {
          tryStartGuard(rival);
        }
      }
    }
    if (rival.lunge || rival.flurry || rival.backstab || rival.approach || rival.beam) return;
    // Position: PbRank decision cadence + objective/orb priority + corner-waypoint obstacle pathing + spacing/strafing!
    rival.goalTimer -= DT;
    if (rival.goalTimer <= 0 || !rival.goal) {
      chooseRivalGoal(rival);
      rival.goalTimer = pbRankAi ? (diff.decision + random() * diff.decisionJitter) : (0.5 + random() * 0.3);
    }
    rival.strafeTimer -= DT;
    if (rival.strafeTimer <= 0 || (pbRankAi && random() < 0.015)) { rival.strafe = -rival.strafe; rival.strafeTimer = 1.1 + random() * 1.1; }
    let ax = 0, ay = 0;
    const objectiveGoal = pbRankAi ? (nearestEnergyOrb(rival) ?? relayArena?.rivalTarget(rival) ?? null) : null;
    if (pbRankAi && !rival.wantsCover) {
      const targetPt = objectiveGoal ?? player;
      // Trial: idle 5 s, the corner waypoint is dropped for the intent path (it could pin a fighter to a wall).
      const corner = pbRules && trialStale(rival) ? null : pbRankCornerWaypoint({
        body: rival, target: targetPt, props: grid.props, cell, pad: 45,
        blocked: (x, y) => blocked(x, y, rival.radius * 0.85, movementKind(rival)),
        hasSight
      });
      if (corner) {
        const cd = distance(rival.x, rival.y, corner.x, corner.y) || 1;
        ax = (corner.x - rival.x) / cd; ay = (corner.y - rival.y) / cd;
      } else {
        const kitMoves = kitMoveIds(rival).map((id) => moveFor(id)).filter(Boolean);
        const meleeCount = kitMoves.filter((m) => m.type === "LUNGE").length;
        const novaCount = kitMoves.filter((m) => m.type === "NOVA").length;
        const idealDist = meleeCount >= 2 ? 115 : novaCount >= 2 ? 170 : 245;
        // Trial: five seconds without a move and the fighter drops any field objective and closes in (no stand-offs).
        const intent = !objectiveGoal || trialStale(rival) ? trialIntent(rival, player) : null;
        const sp = intent ? trialIntentStep(rival, player, intent) : pbRankSpacingVector({
          body: rival, target: targetPt, idealDist,
          strafeDir: rival.strafe, strafeWeight: diff.strafe, hasObjective: Boolean(objectiveGoal),
          retreating: Boolean((rival.recovery ?? 0) > 0)
        });
        ax = sp.x; ay = sp.y;
      }
      const around = routeAround(rival, rival.field, targetPt.x, targetPt.y, ax, ay);
      if (around) { ax = around.x; ay = around.y; }
    } else {
      const gap = distance(rival.goal.x, rival.goal.y, rival.x, rival.y);
      if (gap > 40) {
        rival.field.update(rival.goal.x, rival.goal.y, DT, 0.5);
        const direct = gap < cell * 2 && hasSight(rival.x, rival.y, rival.goal.x, rival.goal.y);
        const dir = direct ? { x: (rival.goal.x - rival.x) / gap, y: (rival.goal.y - rival.y) / gap } : rival.field.direction(rival.x, rival.y);
        if (dir) { ax = dir.x; ay = dir.y; }
      } else if (!rival.wantsCover) {
        ax = (-(player.y - rival.y) / d) * rival.strafe; ay = ((player.x - rival.x) / d) * rival.strafe;
      }
    }
    { const held = personaHoldStep(rival, player, null); if (held) { ax = held.x; ay = held.y; } }
    for (const zone of state.zones) {
      if (zone.team !== "player") continue;
      const zd = distance(zone.x, zone.y, rival.x, rival.y);
      if (zd < zone.radius + rival.radius + 20) { ax += (rival.x - zone.x) / (zd || 1) * 2; ay += (rival.y - zone.y) / (zd || 1) * 2; }
    }
    if (grid.burningAt(rival.x, rival.y)) { ax += (rival.x - player.x) / d; ay += (rival.y - player.y) / d; }
    const detour = lavaSteer(rival, player, rival.field);
    if (detour) { ax = detour.x; ay = detour.y; }
    const length = Math.hypot(ax, ay);
    if (length > 1) { ax /= length; ay /= length; }
    if (strays(rival)) { ax = -ax; ay = -ay; }
    const speed = rival.speed * moveScale(rival) * (pbRankAi ? diff.movement : 1) * trialWalk * trialSpeciesWalk(rival)
      * (pbRules ? rivalMirror.speed : 1);
    // AI audit 2026-12-21: in 3v3 the rival turns and stops as fast as the player (k 14); at 7 it slid twice as far into a
    // move's windup and side-stepped late.
    const k = Math.min(1, DT * (pbRules ? 14 : 7));
    rival.vx += (ax * speed - rival.vx) * k; rival.vy += (ay * speed - rival.vy) * k;
    if (rival.hitstun > 0) rival.vx = rival.vy = 0; // staggered: no walking drift; knockback is separate
    moveBody(rival, rival.vx * DT, rival.vy * DT, movementKind(rival));
    stepKnock(rival);
    if (!rival.canSwim && grid.surfaceAt(rival.x, rival.y) === "WATER") {
      const bank = grid.nearestSafeCell(rival.x, rival.y);
      if (bank) { rival.x = bank.x; rival.y = bank.y; damageRival(rival, 12, "WATER"); emit({ type: "RIVAL_SPLASH", x: rival.x, y: rival.y }); chain("DROWN", rival.x, rival.y); }
    }
    if (grid.burningAt(rival.x, rival.y)) damageRival(rival, DATA_ARENA_GRID_RULES.fireDps * DT, "BURN");
    // Attack: PbRank telegraphed casts with velocity-lead aim + difficulty aimError, only with a clear line.
    if (!pbRules) rival.attackDelay -= DT;
    if (pbRules && personaOf(rival).counter && foeCommitted(player) && rival.attackDelay > ease().counter) rival.attackDelay = ease().counter;
    if (rival.cast || rival.attackDelay > 0 || (pbRankAi && (rival.hitstun ?? 0) > 0)) return; // rooted rivals still fight; they just cannot move
    if (pbRules && (rival.guardTimer ?? 0) > 0) return; // AI audit 2026-12-21: not from behind its guard (the player's auto waits it out too)
    if (personaPressing(rival, d)) return;
    const playerTargetable = player.state !== "DOWNED" && player.state !== "DEFEATED" && player.state !== "FALLING";
    if (!playerTargetable || !hasSight(rival.x, rival.y, player.x, player.y)) return;
    const pick = rivalPickMove(rival, d, activeThreat);
    if (!pick) return;
    const move = moveFor(pick.id, Boolean(pick.ultimate)) ?? DATA_ARENA_MOVES[pick.id];
    const travel = move.type === "ZONE" ? move.delay : move.speed ? d / move.speed + (move.windup ?? 0) : move.windup ?? 0;
    const lead = pbRankAi ? diff.lead : rival.tier.lead;
    const err = pbRankAi ? diff.aimError : 0;
    const aimX = player.x + player.vx * travel * lead + (random() - 0.5) * err;
    const aimY = player.y + player.vy * travel * lead + (random() - 0.5) * err;
    if (beginCast(rival, pick.id, aimX, aimY, { ultimate: Boolean(pick.ultimate) })) {
      rival.attackDelay = pbRules ? trialAttackWait() * ease().wait * (rival.style?.wait ?? 1) * personaOf(rival).wait : pbRankAi ? (diff.attackDelay + random() * diff.attackJitter) : (0.2 + random() * 0.35);
    }
  }

  // ------------------------------------------------------------------ survival (P4 prototype)
  const survivalOthersLeft = () => state.survival.tamers.filter((tamer) => tamer.state !== "OUT").length;
  function knockOutTamer(tamer, by) {
    if (!tamer || tamer.state === "OUT") return;
    tamer.state = "OUT"; tamer.by = by; tamer.fellAt = state.time;
    if (by === "PLAYER") state.survival.knockouts++;
    emit({ type: "SURVIVAL_OUT", tamer: tamer.index, definitionId: tamer.definitionId, by, left: survivalOthersLeft() });
  }
  /** A spot within the encounter range of the player, inside the safe circle and on open ground, or null. */
  function encounterSpot(circle) {
    const [near, far] = DATA_ARENA_SURVIVAL.encounterRange;
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = random() * TAU, reach = near + random() * (far - near);
      const x = player.x + Math.cos(angle) * reach, y = player.y + Math.sin(angle) * reach;
      if (x < 60 || y < 60 || x > worldWidth - 60 || y > worldHeight - 60) continue;
      if (outsideCircle(circle, x, y) || blocked(x, y, 30, "walker")) continue;
      return { x, y };
    }
    return null;
  }
  function startEncounter(tamer, circle) {
    const spot = encounterSpot(circle) ?? { x: circle.cx, y: circle.cy };
    const definition = DATA_ARENA_RIVALS.find((r) => r.id === tamer.definitionId) ?? DATA_ARENA_RIVALS[0];
    const rival = createRival(definition, 0);
    rival.hp = rival.maxHp = Math.max(1, Math.round(rival.maxHp * DATA_ARENA_SURVIVAL.rivalHpScale));
    rival.damageScale *= DATA_ARENA_SURVIVAL.rivalDamageScale;
    rival.x = spot.x; rival.y = spot.y; rival.active = true; rival.invulnerable = 0.8; rival.attackDelay = 1.2;
    rival.tamerIndex = tamer.index;
    tamer.state = "FIGHTING";
    state.rivals.push(rival);
    emit({ type: "SURVIVAL_ENCOUNTER", tamer: tamer.index, definitionId: tamer.definitionId, speciesId: rival.speciesId, x: rival.x, y: rival.y });
  }
  function updateSurvival() {
    const s = state.survival;
    const circle = s.circle = survivalCircleAt(s.storm, state.time);
    if (circle.stage !== s.stage) { s.stage = circle.stage; emit({ type: "STORM_CLOSE", stage: circle.stage, radius: circle.radius }); }
    // The storm drains whoever stands outside, through dodges and shields alike.
    const playerIn = !["DOWNED", "DEFEATED", "FALLING"].includes(player.state);
    if (playerIn && state.mode === "PLAY" && outsideCircle(circle, player.x, player.y)) {
      const amount = circle.drain * player.maxHp * DT;
      player.hp -= amount; state.stats.damageTaken += amount;
      s.stormTick += DT;
      if (s.stormTick >= 1) { s.stormTick = 0; emit({ type: "STORM_HIT", x: player.x, y: player.y }); }
      if (player.hp <= 0) { player.hp = 0.5; player.invulnerable = 0; hurtPlayer(1, "STORM", player.x, player.y); }
    } else s.stormTick = 0;
    for (const rival of state.rivals) {
      if (rival.tamerIndex == null || rival.hp <= 0 || !outsideCircle(circle, rival.x, rival.y)) continue;
      rival.hp -= circle.drain * rival.maxHp * DT;
      if (rival.hp <= 0) { rival.hp = 0.5; rival.invulnerable = 0; rival.stormKo = true; damageRival(rival, 1, "STORM"); }
    }
    // A knocked-out tamer leaves XP crystals and goes after a beat.
    for (const rival of state.rivals) {
      if (rival.tamerIndex == null || rival.hp > 0 || rival.survivalCounted) continue;
      rival.survivalCounted = true; rival.removeAt = state.time + 1.5;
      knockOutTamer(s.tamers.find((t) => t.index === rival.tamerIndex), rival.stormKo ? "STORM" : "PLAYER");
      for (let i = 0; i < 3; i++) state.pickups.push({ id: nextId++, x: rival.x + (i - 1) * 22, y: rival.y + (i % 2) * 18, value: DATA_ARENA_SURVIVAL.rivalXp / 3, age: 0 });
    }
    state.rivals = state.rivals.filter((rival) => !(rival.removeAt != null && state.time >= rival.removeAt));
    const fighting = state.rivals.some((rival) => rival.tamerIndex != null && rival.hp > 0);
    for (const tamer of s.tamers) {
      if (tamer.state === "WAITING" && tamer.fate === "OFFSCREEN" && state.time >= tamer.at) knockOutTamer(tamer, random() < 0.45 ? "STORM" : "TAMER");
    }
    // One tamer at a time comes for the player; once the storm is nearly shut, the rest come in turn.
    const due = s.tamers.filter((t) => t.state === "WAITING" && t.fate === "ENCOUNTER" && (state.time >= t.at || circle.stage >= 5))
      .sort((a, b) => a.at - b.at)[0];
    if (due && !fighting && playerIn && state.mode === "PLAY") startEncounter(due, circle);
    if (!s.won && state.mode === "PLAY" && survivalOthersLeft() === 0 && playerIn) {
      s.won = true; state.mode = "VICTORY_POSE"; state.endTimer = 2.2; laser.firing = false;
      emit({ type: "SURVIVAL_WIN", knockouts: s.knockouts });
    }
  }

  /**
   * Unified Fighter AI for the player's active partner in AUTO / COMMANDER modes.
   * Uses the exact same goal planner, threat detector, cover-seeking, Guard brace,
   * and move selector as rival fighters.
   *  - AUTO: AI moves, dodges, guards, and attacks; any player skill press becomes
   *    a priority Trainer Callout (`CALLED_MOVE`) that fires as soon as the fighter is free.
   *  - COMMANDER: AI handles movement, dodging, and guarding; only the player casts moves.
   */
  // Why a called move cannot go once the current attack ends: cooldown or TP (busy, range and sight do not refuse a call).
  function callRefusal(moveId) {
    const move = moveFor(moveId);
    if (!move) return "UNKNOWN";
    if (supportGone(player, moveId)) return 'SPENT';
    if (relayMode && supportSpent(player, move.support)) return 'NO_EFFECT';
    if (artRestricted(player, moveId)) return 'BUSY';
    if (remainingCooldown(player, moveId) > 0) return "COOLDOWN";
    if (player.energy < (move.energy ?? 0)) return "TP";
    return null;
  }
  /** HUD state of one kit move: READY, QUEUED, BUSY (another attack is on), COOLDOWN, TP, RANGE or SIGHT. */
  function moveHudState(moveId, slot) {
    const move = moveFor(moveId);
    if (!move) return "UNKNOWN";
    const called = player.ai?.calledMove;
    if (supportGone(player, moveId)) return 'SPENT';
    if (artRestricted(player, moveId) || (pbRules && player.sleep > 0 && !move.sleepTalk)) return 'BUSY';
    if ((called && called.kind === "SLOT" && called.slot === slot) || (kitBuffer && kitBuffer.cast === slot)) return "QUEUED";
    if (remainingCooldown(player, moveId) > 0) return "COOLDOWN";
    if (player.energy < (move.energy ?? 0)) return "TP";
    if (player.cast || player.lunge || player.beam || ((player.recovery ?? 0) > 0 && !slashFollowup(player, moveId)) || player.state !== "NORMAL") return "BUSY";
    if (move.sleepTalk) return 'READY';
    const foe = state.rivals[0];
    if (foe && foe.hp > 0) {
      const d = distance(player.x, player.y, foe.x, foe.y);
      if (d > computeMoveReach(move) + (foe.radius ?? 20)) return "RANGE";
      if (!hasSight(player.x, player.y, foe.x, foe.y) && move.type !== "NOVA" && move.type !== "BARRIER") return "SIGHT";
    }
    return "READY";
  }
  // Trial AI intent (PB pace): pick the move to use next among those that are ready (range ignored), then walk until
  // the foe is inside that move's reach and stand there. With nothing ready the fighter holds its ground at the reach
  // of the move that comes back first instead of circling. The choice is kept for 0.6 s so it does not flicker.
  function trialIntent(body, foe) {
    if (!pbRules || !foe) return null;
    if (body.intent && state.time < body.intent.until && personaMoves(body).includes(body.intent.id) && (body.cooldowns[body.intent.id] ?? 0) <= 0) return body.intent;
    let best = null, soonest = null;
    for (const id of personaMoves(body)) {
      const move = moveFor(id);
      if (!move || (move.damage ?? 0) <= 0 || move.type === "BARRIER") continue;
      const reach = Math.max(70, computeMoveReach(move) * 0.8);
      const cd = body.cooldowns[id] ?? 0;
      if (!soonest || cd < soonest.cd) soonest = { id, reach, cd };
      if (cd > 0 || body.energy < (move.energy ?? 0)) continue;
      const score = (move.damage ?? 20) * taxonomyMultiplier(attackElementOf(body, id), foe) * (trialKiter(body) ? 1 + reach / 800 : 1);
      if (!best || score > best.score) best = { id, reach, score };
    }
    const pick = best ?? (soonest ? { ...soonest, waiting: true } : null);
    body.intent = pick ? { ...pick, until: state.time + 0.6 } : null;
    return body.intent;
  }
  // Walk vector for a trial intent: close in past the reach, hold inside it (no circling), back off when crowded.
  const trialStale = (body) => pbRules && state.time - (body.lastCastAt ?? 0) > 5;
  // Owner 2026-12-01 (PB: 「角色AI不會一直往前衝，有的比較遠攻的，他們會後退拉距離」): a fighter whose kit mostly
  // reaches far (or whose style says so) is a kiter -- it prefers its long moves and backs off to keep its range.
  const TRIAL_KITE_REACH = 300;
  function trialKiter(body) {
    const ids = kitMoveIds(body), key = ids.join(",");
    if (body.kiterKey !== key) {
      const reaches = ids.map((id) => moveFor(id)).filter((m) => m && (m.damage ?? 0) > 0 && m.type !== "BARRIER").map((m) => computeMoveReach(m));
      const far = reaches.filter((r) => r >= TRIAL_KITE_REACH).length;
      body.kiterKey = key; body.kiter = Boolean(body.style?.kite) || (reaches.length > 0 && far * 2 > reaches.length);
    }
    const kite = personaOf(body).kite;
    return kite === true ? true : kite === false ? false : body.kiter;
  }
  // Trial dodge and guard (review 2026-11-30: the player always guarded and dodged more often; a fighter also cut its
  // own windup short). The same rule for both sides, from the reference: a fighter sidesteps by itself with a chance
  // that follows its speed and raises its guard now and then; never while winding up its own move. The rival, an AI
  // player, applies its skill by difficulty to both chances; the player's own fighter plays at full skill.
  const TRIAL_AI_SKILL = Object.freeze({ easy: 0.55, normal: 0.8, hard: 1 });
  const TRIAL_GUARD_CHANCE = 0.5;
  // ARENA_PERSONALITY_20261201: the screen passes the rival's skill from the tamer rank (0.55 + 0.05 a rank); else the band.
  const givenAiSkill = Number.isFinite(Number(relayAiSkill)) && relayAiSkill !== null ? Math.max(0.4, Math.min(1, Number(relayAiSkill))) : null;
  const trialSkill = (body) => (body === player ? 1 : givenAiSkill ?? TRIAL_AI_SKILL[state.aiDifficulty] ?? TRIAL_AI_SKILL.normal);
  function trialIntentStep(body, foe, intent) {
    const dx = foe.x - body.x, dy = foe.y - body.y, d = Math.hypot(dx, dy) || 1;
    const reach = (trialStale(body) ? intent.reach * 0.6 : intent.reach) * personaOf(body).reach;
    const crowd = (body.radius ?? 20) + (foe.radius ?? 20) + 30;
    // In reach but behind cover: a move needs a clear line, so walk round the cover (the flow field) instead of
    // standing still - two fighters used to hold either side of a pillar until the clock ran out (review 2026-11-30).
    if (d > crowd && !hasSight(body.x, body.y, foe.x, foe.y)) {
      const field = body === player ? player.ai?.field : body.field;
      let dir = null;
      if (field) { field.update(foe.x, foe.y, DT, 0.5); dir = field.direction(body.x, body.y); }
      // Side-step as well, so a fighter pressed against the pillar between them slides round it instead of pushing.
      // Pressed into a corner (hardly moved for 0.8 s): go round the other way.
      const mark = body.trialMark ?? (body.trialMark = { x: body.x, y: body.y, t: state.time });
      if (state.time - mark.t >= 0.8) {
        if (Math.hypot(body.x - mark.x, body.y - mark.y) < 14) { if (body === player && player.ai) player.ai.strafe = -(player.ai.strafe ?? 1); else body.strafe = -(body.strafe ?? 1); }
        Object.assign(mark, { x: body.x, y: body.y, t: state.time });
      }
      const side = (body === player ? player.ai?.strafe : body.strafe) ?? 1;
      const px = -dy / d * side, py = dx / d * side;
      const bx = (dir?.x ?? dx / d) * 0.6 + px * 0.8, by = (dir?.y ?? dy / d) * 0.6 + py * 0.8, bl = Math.hypot(bx, by) || 1;
      return { x: bx / bl, y: by / bl };
    }
    if (d > reach) return { x: dx / d, y: dy / d };
    if (d < crowd) return { x: -dx / d, y: -dy / d };
    // A kiter with a long move in hand steps back once the foe comes inside 55 % of that reach, drifting sideways so a
    // wall behind it turns the retreat into a circle rather than a stall.
    if (trialKiter(body) && intent.reach >= TRIAL_KITE_REACH * 0.8 && d < intent.reach * 0.55 && !trialStale(body)) {
      // Pinned (hardly moved for 0.6 s while backing off): circle the other way.
      const mark = body.kiteMark ?? (body.kiteMark = { x: body.x, y: body.y, t: state.time });
      if (state.time - mark.t >= 0.6) {
        if (Math.hypot(body.x - mark.x, body.y - mark.y) < 12) { if (body === player && player.ai) player.ai.strafe = -(player.ai.strafe ?? 1); else body.strafe = -(body.strafe ?? 1); }
        Object.assign(mark, { x: body.x, y: body.y, t: state.time });
      }
      const side = (body === player ? player.ai?.strafe : body.strafe) ?? 1;
      const bx = -dx / d * 0.85 - dy / d * side * 0.5, by = -dy / d * 0.85 + dx / d * side * 0.5, bl = Math.hypot(bx, by) || 1;
      return { x: bx / bl, y: by / bl };
    }
    return { x: 0, y: 0 };
  }
  // A basic attack only fills time: the trial AI uses it when no move will be ready within a second.
  // ARENA_PERSONALITY_20261201: counted over the moves its personality will use and can afford by its own TP rule, so
  // 任性 and 悠閒 fall back to the basic rather than stand idle.
  // A support move that would do nothing now (used up, out of reach, no use against this foe) is no reason to stand idle.
  const supportIdle = (body, move) => {
    if (!move?.support) return false;
    const foe = chainFoeOf(body);
    return !foe || supportSpent(body, move.support) || (move.support.range && distance(body.x, body.y, foe.x, foe.y) > move.support.range) || !(supportWorth(body, foe, move) > 0);
  };
  const basicAllowed = (body) => !pbRules || !personaMoves(body).some((id) => !supportIdle(body, moveFor(id)) && (body.cooldowns[id] ?? 0) < 1 && body.energy >= (moveFor(id)?.energy ?? 0)
    && (body.energy ?? 0) - (moveFor(id)?.energy ?? 0) >= personaOf(body).tpFloor * DATA_ARENA_RELAY.tpMax);
  function computePlayerAutoInput(rawInput) {
    const rival = state.rivals[0];
    if (!relayMode || state.controlMode === "MANUAL" || state.tournament?.status !== "FIGHT") return rawInput;
    // AI audit 2026-12-21: in 3v3 the wait before the next move runs every fight frame, through a dash too, exactly as
    // the rival's does (updateRival). A zone boss keeps the auto pace its fights were tuned with.
    if (pbRules && !bossFight && player.ai) player.ai.attackDelay -= DT;
    if (!rival || !rival.active || rival.hp <= 0 || player.state !== "NORMAL" || player.hp <= 0) return rawInput;
    const ai = player.ai;
    const out = { ...rawInput };
    // Trainer priority callout: in AUTO mode, pressing a move/ult queues it ahead of AI picks.
    if (state.controlMode === "AUTO") {
      if (rawInput.ult) {
        ai.calledMove = { kind: "ULT", moveId: player.kit.ultimate, left: 1.6 };
        emit({ type: "TRAINER_CALLOUT", moveId: player.kit.ultimate, ultimate: true, x: player.x, y: player.y });
      } else if (Number.isInteger(rawInput.cast) && rawInput.cast >= 0 && rawInput.cast < kitMoveIds(player).length) {
        const mid = kitMoveIds(player)[rawInput.cast];
        const why = pbRules ? callRefusal(mid) : null;
        if (why) emit({ type: "CAST_REFUSED", moveId: mid, slot: rawInput.cast, reason: why, x: player.x, y: player.y });
        else {
          ai.calledMove = { kind: "SLOT", slot: rawInput.cast, moveId: mid, left: 1.6 };
          emit({ type: "TRAINER_CALLOUT", moveId: mid, ultimate: false, x: player.x, y: player.y });
        }
      } else if (rawInput.fire) {
        const basicId = RELAY_ACTION_PROFILES[partner.id]?.basic ?? null;
        if (basicId) {
          ai.calledMove = { kind: "BASIC", moveId: basicId, left: 1.0 };
          emit({ type: "TRAINER_CALLOUT", moveId: basicId, ultimate: false, x: player.x, y: player.y });
        }
      }
      if (ai.calledMove) {
        ai.calledMove.left -= DT;
        if (ai.calledMove.left <= 0) ai.calledMove = null;
      }
    }
    const d = distance(player.x, player.y, rival.x, rival.y) || 1;
    // Threat reaction: PbRank projectile-intercept dodge or precision Guard (respecting aiSettings.autoGuard).
    let playerThreat = false;
    if (rival.lunge?.combo && !player.lunge && !moveLocked(player)) {
      const way = breakOutTry(player, rival, Math.min(0.95, speedScaledDodgeChance(stat.speed) * personaOf(player).dodge), player.dashCharges > 0);
      if (way === 'dash') { const len = Math.hypot(player.x - rival.x, player.y - rival.y) || 1; out.moveX = -(player.y - rival.y) / len; out.moveY = (player.x - rival.x) / len; out.dash = true; }
      else if (way === 'guard' && state.aiSettings.autoGuard !== false) out.guard = true;
    }
    if (!player.lunge && !player.flurry && !player.backstab && !out.dash && !out.guard) {
      const threat = pbRankInterceptDodge({
        body: player,
        hostileOwner: "rival",
        projectiles: state.projectiles,
        dangerRadius: 165,
        threatSeen: ai.threatSeen
      }) ?? detectIncomingThreat({
        body: player,
        hostileOwner: "rival",
        hostileTeam: "rival",
        hostileBody: rival,
        projectiles: state.projectiles,
        zones: state.zones,
        telegraphs: state.telegraphs,
        flames: burningFlames(player),
        threatSeen: ai.threatSeen,
        horizon: 0.45
      });
      if (threat) {
        playerThreat = true;
        const dodgeProb = Math.min(0.95, speedScaledDodgeChance(stat.speed) * personaOf(player).dodge);
        if (moveLocked(player)) { /* still playing its own move: it commits */ }
        else if (!sidestepBlocked(player) && player.dashCharges > 0 && player.root <= 0 && player.guardTimer <= 0 && random() < dodgeProb) {
          const len = Math.hypot(threat.dirX, threat.dirY) || 1;
          let px = -threat.dirY / len, py = threat.dirX / len;
          if (blocked(player.x + px * 110, player.y + py * 110, player.radius, movementKind(player))) { px = -px; py = -py; }
          out.moveX = px; out.moveY = py; out.dash = true;
        } else if (state.aiSettings.autoGuard !== false && player.guardCooldown <= 0 && player.guardTimer <= 0 && (player.hitstun ?? 0) <= 0 && threat.t < 0.32 && (!pbRules || random() < TRIAL_GUARD_CHANCE * trialSkill(player) * personaOf(player).guard)) {
          out.guard = true;
        }
      }
    }
    // Movement: PbRank corner-waypoint obstacle pathing + ideal spacing & lateral strafe + Energy Orb / Arena objective priority!
    const manualSteer = Math.hypot(rawInput.moveX, rawInput.moveY) > 0.08;
    if (!manualSteer && !out.dash && !player.lunge) {
      ai.goalTimer -= DT;
      const basicDef = moveFor(RELAY_ACTION_PROFILES[partner.id]?.basic);
      const prefRange = basicDef?.type === "LUNGE" ? 95 : basicDef?.type === "NOVA" ? 160 : 320;
      const objectiveGoal = nearestEnergyOrb(player) ?? relayArena?.zoneTargetFor?.(player, 0) ?? relayArena?.rivalTarget(player) ?? null;
      if (ai.goalTimer <= 0 || !ai.goal) {
        const plan = chooseUnifiedGoal({
          body: player,
          foe: rival,
          arenaGoal: objectiveGoal,
          kitReady: kitMoveIds(player).some((id) => canCast(player, id)),
          ultReady: powerCharged(player),
          ultMove: moveFor(player.kit.ultimate, true),
          foeUltThreat: meterOf(rival) ? powerCharged(rival) : rival.energy >= DATA_ARENA_RELAY.ultimateTp,
          preferredRange: prefRange,
          worldWidth,
          worldHeight,
          zones: state.zones,
          hostileTeam: "rival",
          blocked: (x, y) => blocked(x, y, player.radius * 0.8, movementKind(player)),
          burningAt: (x, y) => grid.burningAt(x, y),
          hasSight,
          random
        });
        ai.wantsCover = plan.wantsCover && !trialStale(player) && personaOf(player).cover; // trial: no hiding behind cover once idle 5 s; a pressing personality never hides
        ai.goal = plan.goal;
        ai.goalTimer = 0.28 + random() * 0.14;
      }
      ai.strafeTimer -= DT;
      if (ai.strafeTimer <= 0 || random() < 0.015) { ai.strafe = -ai.strafe; ai.strafeTimer = 1.0 + random() * 1.0; }
      let ax = 0, ay = 0;
      if (!ai.wantsCover) {
        const targetPt = objectiveGoal ?? rival;
        const corner = pbRules && trialStale(player) ? null : pbRankCornerWaypoint({
          body: player, target: targetPt, props: grid.props, cell, pad: 45,
          blocked: (x, y) => blocked(x, y, player.radius * 0.85, movementKind(player)),
          hasSight
        });
        if (corner) {
          const cd = distance(player.x, player.y, corner.x, corner.y) || 1;
          ax = (corner.x - player.x) / cd; ay = (corner.y - player.y) / cd;
        } else {
          const intent = !objectiveGoal || trialStale(player) ? trialIntent(player, rival) : null;
          const sp = intent ? trialIntentStep(player, rival, intent) : pbRankSpacingVector({
            body: player, target: targetPt, idealDist: prefRange,
            strafeDir: ai.strafe, strafeWeight: 0.36, hasObjective: Boolean(objectiveGoal),
            retreating: Boolean((player.recovery ?? 0) > 0)
          });
          ax = sp.x; ay = sp.y;
        }
        const around = routeAround(player, ai.field, targetPt.x, targetPt.y, ax, ay);
        if (around) { ax = around.x; ay = around.y; }
      } else {
        const gap = distance(ai.goal.x, ai.goal.y, player.x, player.y);
        if (gap > 38) {
          ai.field.update(ai.goal.x, ai.goal.y, DT, 0.5);
          const direct = gap < cell * 2 && hasSight(player.x, player.y, ai.goal.x, ai.goal.y);
          const dir = direct ? { x: (ai.goal.x - player.x) / gap, y: (ai.goal.y - player.y) / gap } : ai.field.direction(player.x, player.y);
          if (dir) { ax = dir.x; ay = dir.y; }
        }
      }
      { const held = personaHoldStep(player, rival, null); if (held) { ax = held.x; ay = held.y; } }
      for (const zone of state.zones) {
        if (zone.team !== "rival") continue;
        const zd = distance(zone.x, zone.y, player.x, player.y);
        if (zd < zone.radius + player.radius + 20) {
          ax += (player.x - zone.x) / (zd || 1) * 2;
          ay += (player.y - zone.y) / (zd || 1) * 2;
        }
      }
      const detour = lavaSteer(player, rival, ai.field);
      if (detour) { ax = detour.x; ay = detour.y; }
      if (grid.burningAt(player.x, player.y)) { ax += (player.x - rival.x) / d; ay += (player.y - rival.y) / d; }
      const len = Math.hypot(ax, ay);
      if (len > 1) { ax /= len; ay /= len; }
      out.moveX = ax; out.moveY = ay;
    }
    // Aim towards active rival with lead prediction when auto-aiming.
    out.aimX = rival.x + rival.vx * 0.16;
    out.aimY = rival.y + rival.vy * 0.16;
    out.autoAim = true;
    // Casting: in AUTO mode, execute priority Trainer Callout first, else pick unified move using PbRank contextual scoring.
    // Trial chain: the fighter takes the next move on the route at once (a manual player presses it in the window).
    // No link from behind a guard, nor in the frame it decides to guard (AI audit 2026-12-21, as the rival).
    if (pbRules && state.controlMode !== "MANUAL" && player.chain && (!map.basaltPilot || hasSight(player.x, player.y, rival.x, rival.y)) && (player.hitstun ?? 0) <= 0
      && !out.guard && !((player.guardTimer ?? 0) > 0)) {
      const link = chainLinkChoice(player);
      if (link) { out.cast = link.slot; out.aimX = rival.x; out.aimY = rival.y; out.autoAim = false; return out; }
    }
    if (state.controlMode === "AUTO") {
      const free = !player.cast && !player.lunge && player.recovery <= 0 && player.guardTimer <= 0 && (player.hitstun ?? 0) <= 0;
      if (free && ai.calledMove) {
        const req = ai.calledMove;
        if (req.kind === "ULT" && canCast(player, player.kit.ultimate) && (meterOf(player) ? powerCharged(player) : player.energy >= DATA_ARENA_RELAY.ultimateTp)) {
          out.ult = true; ai.calledMove = null; return out;
        }
        if (req.kind === "SLOT" && canCast(player, req.moveId)) {
          out.cast = req.slot; ai.calledMove = null; return out;
        }
        if (req.kind === "BASIC" && canCast(player, req.moveId)) {
          out.fire = true; ai.calledMove = null; return out;
        }
      }
      if (!pbRules || bossFight) ai.attackDelay -= DT;
      if (pbRules && personaOf(player).counter && foeCommitted(rival) && ai.attackDelay > 0.12) ai.attackDelay = 0.12;
      // AI audit 2026-12-21: not in the frame it decides to guard either (the guard rises in updatePlayer, after this).
      if (free && !(pbRules && out.guard) && state.aiSettings.autoAttack !== false && ai.attackDelay <= 0 && hasSight(player.x, player.y, rival.x, rival.y) && !personaPressing(player, d)) {
        const basicId = RELAY_ACTION_PROFILES[partner.id]?.basic ?? null;
        // AI audit 2026-12-21: auto play casts its own power move as the rival does. The field's power key used to switch
        // this off (0 power moves in 80 auto matches against the rival's 328); a press still goes first (calledMove).
        // A zone boss and the classic rules keep the old auto play (no power move of its own with the field keys on): the
        // bosses were tuned against it.
        // A burst is the player's alone to call: while it is ready, auto play keeps the meter for it a moment.
        const meter = meterOf(player), keeps = meter && burstOfBody(player)?.phase === 'READY' && state.time - (meter.fullAt ?? state.time) < TEAM_METER.autoWait;
        const ultimateReady = (!relayFieldControls || (pbRules && !bossFight)) && !keeps && relayPowerReady();
        const playerTaxEl = speciesTaxonomyForId(player.speciesId)?.element ?? null;
        const pick = pickUnifiedMove({
          body: player,
          foe: rival,
          dist: d,
          relayMode,
          canCast: pbRules ? personaCanCast : canCast,
          moveFor,
          kitMoveIds: personaMoves(player),
          basicId: basicAllowed(player) ? basicId : null,
          ultimateId: player.kit.ultimate,
          ultimateReady,
          taxonomyMult: (id) => taxonomyMultiplier(attackElementOf(player, id), rival) * chainPlanBonus(player, id),
          isStab: playerTaxEl ? (id) => attackElementOf(player, id) === playerTaxEl : null,
          moveArchetype: v2Mode ? (id, m) => resolveMoveSpecV2(id, m).v2Archetype : null,
          supportWorth,
          incomingThreat: playerThreat,
          choiceNoise: 0.25 * personaOf(player).noise,
          random
        });
        if (pick) {
          const move = moveFor(pick.id, Boolean(pick.ultimate));
          const travel = move?.type === "ZONE" ? move.delay : move?.speed ? d / move.speed + (move.windup ?? 0) : move?.windup ?? 0;
          out.aimX = rival.x + rival.vx * travel * 0.65;
          out.aimY = rival.y + rival.vy * travel * 0.65;
          out.autoAim = false;
          if (pick.ultimate) out.ult = true;
          else if (pick.id === basicId) out.fire = true;
          else {
            const slotIdx = kitMoveIds(player).indexOf(pick.id);
            if (slotIdx >= 0) out.cast = slotIdx;
          }
          const pace = AI_DIFFICULTIES[state.aiDifficulty] ?? AI_DIFFICULTIES.normal;
          ai.attackDelay = bossFight ? 2.9 : pbRules ? trialAttackWait(relayAutoDifficulty ?? state.aiDifficulty) * personaOf(player).wait : 0.24 + random() * 0.28;
        }
      }
    }
    return out;
  }

  // ------------------------------------------------------------------ tournament flow
  function clearSpectralHolds() {
    for (const body of [player, ...state.rivals]) {
      body.gripUntil = body.coffinHeldUntil = body.coffinHiddenUntil = body.confusedUntil = 0;
      body.coffinAction = body.confuseAction = null;
    }
  }

  function resetArenaForRound() {
    clearSpectralHolds();
    grid.resetDynamic();
    state.projectiles.length = 0; state.zones.length = 0; state.telegraphs.length = 0; state.surges.length = 0;
    for (const pod of state.pods) { pod.hp = DATA_ARENA_GRID_RULES.podHp; pod.respawn = 0; }
    const spawn = at(map.playerSpawn);
    Object.assign(player, { x: spawn.x, y: spawn.y, vx: 0, vy: 0, hp: player.maxHp, state: "NORMAL", stateTime: 0, invulnerable: 0, dashGrace: 0,
      energy: DATA_ARENA_ENERGY.max, cast: null, lunge: null, barrier: 0, contactShield: null, metalBrace: null, slow: 0, slowTimer: 0, root: 0, burn: 0, facing: 1 });
    player.cooldowns = Object.create(null);
    player.dashCharges = stat.dashCharges; player.dashRecharge = 0; player.kbx = player.kby = 0;
    kitBuffer = null;
    laser.heat = 0; laser.overheated = false; laser.firing = false; laser.angle = -Math.PI / 2;
  }

  function startRound(index) {
    const t = state.tournament;
    t.round = index; t.status = "INTRO"; t.timer = DATA_ARENA_TOURNAMENT.introSeconds; t.roundTime = 0; t.winner = null;
    resetArenaForRound();
    const definition = DATA_ARENA_RIVALS.find((rival) => rival.id === t.order[index]);
    state.rivals = [createRival(definition, index)];
    emit({ type: "ROUND_INTRO", round: index, rounds: DATA_ARENA_TOURNAMENT.rounds, rivalId: definition.id, speciesId: definition.speciesId });
  }

  function endRound(winner, reason) {
    const t = state.tournament;
    if (t.status !== "FIGHT") return;
    t.status = "KO"; t.timer = DATA_ARENA_TOURNAMENT.koSeconds; t.winner = winner;
    clearSpectralHolds();
    const rival = state.rivals[0];
    for (const shot of state.projectiles) shot.dead = true;
    state.zones.length = 0; state.telegraphs.length = 0;
    if (rival) { rival.cast = null; rival.lunge = null; }
    player.cast = null; player.lunge = null; laser.firing = false;
    if (winner === "player") {
      state.stats.roundsWon++;
      const left = Math.max(0, DATA_ARENA_TOURNAMENT.roundSeconds - t.roundTime);
      const gained = DATA_ARENA_TOURNAMENT.roundWinScore + Math.round(player.hp * DATA_ARENA_TOURNAMENT.perHpLeft) + Math.round(left * DATA_ARENA_TOURNAMENT.perSecondLeft);
      state.score += gained;
      t.results.push({ round: t.round, rivalId: rival?.definitionId, won: true, reason, seconds: Math.round(t.roundTime * 10) / 10, score: gained });
      addHype("ROUND_WIN", rival?.x ?? player.x, rival?.y ?? player.y);
    } else t.results.push({ round: t.round, rivalId: rival?.definitionId, won: false, reason, seconds: Math.round(t.roundTime * 10) / 10, score: 0 });
    emit({ type: winner === "player" ? "ROUND_WON" : "ROUND_LOST", round: t.round, reason, x: rival?.x, y: rival?.y });
  }

  function updateTournament() {
    if (relayMode) { updateRelay(); return; }
    const t = state.tournament;
    if (!t) return;
    const rival = state.rivals[0];
    if (t.status === "INTRO") {
      t.timer -= DT;
      if (t.timer <= 0) { t.status = "FIGHT"; if (rival) rival.active = true; emit({ type: "ROUND_START", round: t.round }); }
      return;
    }
    if (t.status === "FIGHT") {
      t.roundTime += DT;
      if (rival && rival.hp <= 0) endRound("player", "KO");
      else if (player.hp <= 0 || player.state === "DEFEATED") endRound("rival", "KO");
      else if (t.roundTime >= DATA_ARENA_TOURNAMENT.roundSeconds) {
        const mine = player.hp / player.maxHp, theirs = rival ? rival.hp / rival.maxHp : 0;
        endRound(mine >= theirs ? "player" : "rival", "TIME");
      }
      return;
    }
    if (t.status === "KO") {
      t.timer -= DT;
      if (t.timer > 0) return;
      if (t.winner !== "player") { finish("DEFEAT"); return; }
      if (t.round >= DATA_ARENA_TOURNAMENT.rounds - 1) { finish("VICTORY"); return; }
      t.status = "BETWEEN";
      state.pendingLevels = 1;
      openOffer();
    }
  }

  // Relay team orchestration. Benched members preserve HP, TP and cooldowns;
  // no restoration on switching, and no progression writes.
  const relayFields = ['hp', 'maxHp', 'energy', 'energySpentAt', 'cooldowns', 'ult', 'burn', 'slow', 'slowTimer', 'root', 'dashCharges', 'dashRecharge', 'healsUsed', 'decoyUsed', 'restUsed', 'sturdyUsed'];
  function saveRelayPlayer() {
    const entry = state.relay.team[state.relay.active];
    entry.pbVenom = player.poison > 0 ? player.pbVenom : null;
    for (const key of relayFields) entry[key] = player[key];
  }
  function isPerfectSwitchWindow() {
    const windowSec = DATA_ARENA_RELAY.perfectSwitchWindow ?? 0.45;
    const rival = state.rivals[0];
    if (rival && rival.active && rival.hp > 0 && rival.cast && (rival.cast.windup - rival.cast.t) <= windowSec) return true;
    for (const t of state.telegraphs) {
      if ((t.team && t.team !== 'player') || t.danger || (t.owner && t.owner !== `cast:${player.id}`)) {
        if ((t.duration ?? 0) - (t.t ?? 0) <= windowSec || (t.t ?? 0) >= (t.duration ?? 0) * 0.2) return true;
      }
    }
    for (const p of state.projectiles) {
      if (!p.dead && p.owner !== 'player' && p.owner !== 'mate' && distance(p.x, p.y, player.x, player.y) <= (p.radius ?? 10) + player.radius + 95) return true;
    }
    return false;
  }
  // The bench member that fares best against the active rival: its hits on the rival over the rival's hits on it, by HP.
  function relayAutoPickSlot(bench) {
    const rival = state.rivals[0];
    if (!rival) return bench[0]?.i ?? null;
    const rivalEl = attackElementOf(rival, rival.basic ?? 'relaySlash');
    let best = null, bestScore = -Infinity;
    for (const { entry, i } of bench) {
      const basicId = RELAY_ACTION_PROFILES[entry.partnerId]?.basic ?? 'relaySlash';
      const out = taxonomyMultiplier(attackElementOf(entry, basicId), rival), inc = taxonomyMultiplier(rivalEl, entry);
      const score = (out / Math.max(0.25, inc)) * (0.5 + 0.5 * entry.hp / entry.maxHp);
      if (score > bestScore + 1e-9) { best = i; bestScore = score; }
    }
    return best;
  }
  // Trial: the rival bench member that fares best against the player's fighter (mirror of relayAutoPickSlot).
  function rivalAutoPickIndex() {
    const relay = state.relay;
    const bench = relay.rivals.map((r, i) => ({ r, i })).filter(({ r, i }) => i !== relay.enemyIndex && r.hp > 0);
    if (!bench.length) return -1;
    const playerEl = attackElementOf(player, RELAY_ACTION_PROFILES[partner.id]?.basic ?? 'relaySlash');
    let best = bench[0].i, bestScore = -Infinity;
    for (const { r, i } of bench) {
      const out = taxonomyMultiplier(attackElementOf(r, r.basic ?? 'relaySlash'), player), inc = taxonomyMultiplier(playerEl, r);
      const score = (out / Math.max(0.25, inc)) * (0.5 + 0.5 * r.hp / r.maxHp);
      if (score > bestScore + 1e-9) { best = i; bestScore = score; }
    }
    return best;
  }
  // Trial: a rival's own switch-in gets the player's tag-in shockwave (and the perfect switch on an incoming attack).
  const rivalThreatened = rival => Boolean(player.cast && (player.cast.windup - player.cast.t) <= (DATA_ARENA_RELAY.perfectSwitchWindow ?? 0.45))
    || state.projectiles.some((p) => !p.dead && p.owner === 'player' && distance(p.x, p.y, rival.x, rival.y) <= (p.radius ?? 10) + rival.radius + 95);
  /** The wave of a switch throws back and slows (Owner 2026-12-29); it hurts only with the 登場雷暴 card. In a gatekeeper's
   *  fight it hurts as before, so that the fight is no harder. */
  function waveHit(target, amount, source, basicId, perfect) {
    const slow = { slow: 0.35, slowSeconds: 0.9 };
    if (amount > 0) { strike(target, amount, 'TAG_BURST', slow, target.x, target.y, coverElement(source, basicId), attackElementOf(source, basicId), false, { breaker: perfect }); return; }
    if (target.remote || (target.invulnerable ?? 0) > 0 || (target.guardTimer ?? 0) > 0 || (target.barrier ?? 0) > 0 || (target.decoy?.hp ?? 0) > 0) return;
    const cast = target.cast?.ultimate ? null : target.cast;
    if (cast) settleCharge(target, { cast, stun: target.hitstun ?? 0, air: target.air }, { amount: 0, breaker: perfect });
    applyStatus(target, slow);
  }
  /** `from`: where the last one was called back. The wave breaks there (Owner 2026-12-29), not at the end the next one lands on. */
  function rivalTagBurst(incoming, perfect, from) {
    if (perfect) {
      incoming.energy = Math.min(DATA_ARENA_RELAY.tpMax, incoming.energy + (DATA_ARENA_RELAY.perfectSwitchTp ?? 25));
      emit({ type: 'RELAY_PERFECT_SWITCH', side: 'rival', speciesId: incoming.speciesId, tpGain: DATA_ARENA_RELAY.perfectSwitchTp ?? 25, x: from.x, y: from.y });
    }
    const radius = perfect ? DATA_ARENA_RELAY.perfectShockwaveRadius : DATA_ARENA_RELAY.tagShockwaveRadius;
    // The computer picks no cards, so its wave only throws back; a gatekeeper has no wave at all.
    const damage = 0;
    const d = distance(player.x, player.y, from.x, from.y) || 1;
    if (player.hp > 0 && d <= radius + player.radius && hasSight(from.x, from.y, player.x, player.y)) {
      const basicId = incoming.basic ?? 'relaySlash';
      waveHit(player, damage, incoming, basicId, perfect);
      launch(player, (player.x - from.x) / d, (player.y - from.y) / d, perfect ? 380 : 300);
    }
    emit({ type: 'RELAY_TAG_BURST', side: 'rival', speciesId: incoming.speciesId, element: casterElement(incoming), x: from.x, y: from.y, radius, perfect, damage: Math.round(damage) });
  }
  const showOf = perfect => perfect ? RELAY_SWITCH_SHOW.perfect : RELAY_SWITCH_SHOW.normal;
  /** From the press on it is out of reach (Owner 2026-12-29: switching is a way to dodge), and so is the next one until it
   *  lands. In a gatekeeper's fight one that is being called back can still be hit, as before. */
  function switchedAway(body) { return Boolean(body?.recall) && (body.recall.arriving === true || !bossFight); }
  /** Something would have struck it: said once a switch. */
  function dodgedBySwitch(body, x = body.x, y = body.y) {
    if (body.recall.dodged) return;
    body.recall.dodged = true;
    emit({ type: 'SWITCH_DODGE', side: body === player ? 'player' : 'rival', x: body.x, y: body.y, hitX: x, hitY: y });
  }
  function beginRecall(body, slot, perfect = false) {
    if (body.recall) return;
    const show = showOf(perfect);
    body.recall = { slot, perfect, start: state.time, end: state.time + show.recall };
    body.vx = body.vy = body.kbx = body.kby = 0;
    slowForSwitch(show);
    if (body === player) tell('r', slot, perfect ? 1 : 0);
    emit({ type: 'RELAY_RECALL', side: body === player ? 'player' : 'rival', perfect, speciesId: body.speciesId, element: casterElement(body), seconds: show.recall, x: body.x, y: body.y });
  }
  /** The fight slows for the length of the show; a second switch inside it only makes it longer. Without films it keeps its pace. */
  function slowForSwitch(show) {
    if (!relayFilmsOn) return;
    const was = state.relay.slow, length = (show.recall + show.arrive) / show.rate;
    state.relay.slow = { rate: Math.min(show.rate, was?.rate ?? 1), now: show.rate, left: Math.max(length, was?.left ?? 0) };
  }
  function slowTick(slow) {
    slow.left -= DT;
    slow.now = slow.left > 0 ? slow.rate : slow.rate + (1 - slow.rate) * Math.min(1, -slow.left / RELAY_SWITCH_SHOW.ease);
    if (slow.left <= -RELAY_SWITCH_SHOW.ease) state.relay.slow = null;
    return slow.now;
  }
  /** The pace the move of this fighter asks for while it is being shown. */
  function showPace(body) {
    if (!body || body.active === false || !(body.hp > 0) || body.recall) return 1;
    if (body.lunge?.combo) return relayShowPace(body.lunge.moveId, body.lunge.comboHits);
    const { cast, action: act } = body, shot = (move) => ['BOLT', 'WAVE', 'SPREAD', 'LANCE'].includes(move?.type);
    if (cast) return !cast.ultimate && shot(cast.move) && (cast.move.burstShots || cast.move.count > 1) ? clamp(cast.windup / RELAY_SHOW_PACE.gather, 0.5, 1) : 1;
    if (!act || act.ultimate || act.releasedAt == null || state.time - act.releasedAt > RELAY_SHOW_PACE.longest || !pb324Move(act.moveId)) return 1;
    const move = moveFor(act.moveId);
    if (!(move?.damage > 0) || shot(move) || (body.beam && !body.beam.dead)) return 1;
    if (body.lunge && !body.lunge.pending) return 1; // the way to the foe is never slowed
    if (move.type === 'LUNGE' || moveInPlay(body)) return body.lunge || moveInPlay(body) || (body.playOut ?? 0) > 0 ? relayShowPace(act.moveId) : 1;
    return (body.playOut ?? 0) > 0 || state.zones.some(zone => zone.actionId === act.id) ? relayShowPace(act.moveId) : 1;
  }
  /** One step of the clock on the wall. True: the fight takes a step too. */
  function clockTick() {
    const clock = state.relay.clock ??= { now: 1, share: 0, pace: 1, behind: 0 };
    if (relayFilmsOn && pbRules && !bossFight) {
      let want = state.tournament?.status === 'FIGHT' ? Math.min(showPace(player), ...state.rivals.map(showPace)) : 1;
      if (remote) want = remote.lead > 0.08 ? Math.min(want, 0.85) : remote.lead < -0.08 ? Math.max(want, 0.92) : want; // two clocks slow in turn: they keep together
      clock.pace = clamp(want, clock.pace - RELAY_SHOW_PACE.turn, clock.pace + RELAY_SHOW_PACE.turn);
    }
    clock.now = Math.min(clock.pace, state.relay.slow ? slowTick(state.relay.slow) : 1);
    // `behind`: how much of its last step the picture has still to show, so a slowed fight moves on every frame.
    const full = clock.now > 1 - 1e-9;
    clock.share += full ? 1.12 : clock.now; // back at full pace the rest is caught up within a few steps
    if (clock.share < 1 - 1e-9) { clock.behind = 1 - clock.share; return false; }
    clock.share = full && (clock.behind ?? 0) < 0.12 ? 0 : Math.min(clock.share - 1, 1);
    clock.behind = full && clock.share === 0 ? 0 : 1 - clock.share;
    return true;
  }
  /** The next one is on its way as light; it stands on its own end when it lands. */
  function beginArrival(body, from, perfect) {
    const show = showOf(perfect);
    body.deployedAt = null;
    body.facing = body === player ? startFacing : -startFacing;
    body.recall = { arriving: true, perfect, start: state.time, end: state.time + show.arrive, from };
    body.invulnerable = Math.max(body.invulnerable ?? 0, 0) + show.arrive;
    if (body.tagShield > 0) body.tagShield += show.arrive;
    emit({ type: 'RELAY_ARRIVE', side: body === player ? 'player' : 'rival', perfect, speciesId: body.speciesId, seconds: show.arrive, from: { ...from }, to: { x: body.x, y: body.y }, x: body.x, y: body.y });
  }
  function stepArrival(body) {
    if (!body?.recall?.arriving || state.time + 1e-9 < body.recall.end) return;
    body.recall = null;
    emit({ type: 'RELAY_LANDED', side: body === player ? 'player' : 'rival', speciesId: body.speciesId, element: casterElement(body), x: body.x, y: body.y });
  }
  function isCaptured(body) {
    if ((body.coffinHeldUntil ?? 0) > state.time || (body.gripUntil ?? 0) > state.time) return true;
    const opponent = body === player ? state.rivals[0] : player;
    return (opponent?.grabSlam?.target === body && opponent.grabSlam.phase !== 'RUSH') ||
      opponent?.tkSlam?.target === body;
  }
  function releaseTracking(outgoing) {
    outgoing.gripUntil = outgoing.coffinHeldUntil = outgoing.coffinHiddenUntil = outgoing.confusedUntil = 0;
    outgoing.coffinAction = outgoing.confuseAction = null;
    outgoing.regen = outgoing.decoy = null; outgoing.lockOnUntil = outgoing.pinnedUntil = outgoing.dazedUntil = 0;
    const playerLeaving = outgoing === player;
    for (const shot of state.projectiles) {
      if ((shot.owner !== 'player') === playerLeaving && shot.homing > 0) {
        shot.homing = 0;
        shot.lostRecallTarget = true;
      }
    }
    const enemy = playerLeaving ? state.rivals[0] : player;
    if (enemy) {
      if (enemy.cast && lockOnKind(enemy.cast.moveId, enemy.cast.move)) enemy.cast.lostRecallTarget = true;
      if (enemy.lunge?.pending?.target === outgoing || enemy.lunge?.combo?.target === outgoing) enemy.lunge = null;
      for (const key of ['flurry','backstab','approach','grabSlam','tkSlam']) {
        if (enemy[key]?.target === outgoing) enemy[key] = null;
      }
    }
  }
  function switchRelayPlayer(forced = false, targetSlot = null, completing = false) {
    const relay = state.relay;
    if (!relay || (!forced && !completing && (player.recall || relay.switchCooldown > 0 || player.state !== 'NORMAL' || player.cast || player.lunge || player.beam || player.recovery > 0))) return false;
    let index = -1;
    if (Number.isInteger(targetSlot) && targetSlot >= 0 && targetSlot < relay.team.length && targetSlot !== relay.active && relay.team[targetSlot].hp > 0) {
      index = targetSlot;
    } else {
      index = relay.team.findIndex((entry, i) => i !== relay.active && entry.hp > 0);
    }
    if (index < 0) return false;
    if (!forced && pbRules && !completing) {
      if (moveInPlay(player) || player.homeRun || player.air || isCaptured(player) || player.hp <= 0) return false;
      if (burstOfBody(player)?.phase === 'EXHAUSTED') return false; // an over-limit is paid for on the field
      beginRecall(player, index, isPerfectSwitchWindow());
      return true;
    }
    const perfectSwitch = !forced && (player.recall?.perfect ?? isPerfectSwitchWindow());
    const calledBackAt = pbRules && !forced && !bossFight ? { x: player.x, y: player.y } : null;
    const leftAt = { x: player.x, y: player.y };
    player.recall = null;
    player.fateBond = null;
    player.fateBondFirstAction = nextActionId;
    if (state.rivals[0]) state.rivals[0].fateBond = null;
    if (pbRules && !forced) releaseTracking(player);
    benchBurst(player, relay.team[relay.active]?.burst, 'player');
    player.burstPartnerId = null;
    // Combat Wave 5: Outgoing passive abilities on switch-out (REGENERATOR +18% HP / NATURAL_CURE instant cleanse)
    const outgoingAb = abilityOf(player);
    if (!forced && player.hp > 0 && outgoingAb?.id === "REGENERATOR") {
      const regenAmt = Math.max(1, Math.round(player.maxHp * 0.18));
      player.hp = Math.min(player.maxHp, player.hp + regenAmt);
      emit({ type: "ABILITY_PROC", side: "player", abilityId: "REGENERATOR", amount: regenAmt, x: player.x, y: player.y });
    } else if (!forced && player.hp > 0 && outgoingAb?.id === "NATURAL_CURE" && ((player.burn ?? 0) > 0 || (player.poison ?? 0) > 0 || (player.paralyze ?? 0) > 0 || (player.slow ?? 0) > 0)) {
      player.burn = 0; player.poison = 0; player.poisonStacks = 0; player.paralyze = 0; player.slow = 0; player.slowTimer = 0;
      emit({ type: "ABILITY_PROC", side: "player", abilityId: "NATURAL_CURE", x: player.x, y: player.y });
    }
    saveRelayPlayer();
    // 睡眠回復 has to be slept off: called back asleep, it comes in again with the rest of its nap.
    relay.team[relay.active].napLeft = player.restUntil > state.time ? player.sleep : 0;
    relay.active = index;
    player.pbVenom = null;
    const entry = relay.team[index];
    partner = relayPartner(entry.partnerId);
    for(const key of Object.keys(upgrades))delete upgrades[key];Object.assign(upgrades,partner.startingUpgrades);
    // A card picked after a win is the team's: it stays when another partner comes in.
    for (const [key, levels] of Object.entries(picks)) upgrades[key] = Math.min(dataArenaUpgrade(key).max, (upgrades[key] ?? 0) + levels);
    for (const key of relayFields) player[key] = entry[key];
    Object.assign(player, { partnerId: partner.id, speciesId: partner.speciesId, canSwim: partner.canSwim === true, kit: kitFor(partner.id),
      state: 'NORMAL', stateTime: 0, cast: null, chargeBrokenAt: -Infinity, lunge: null, action: null, recovery: 0, followThrough: 0, playOut: 0, burstShots: null, weaponOut: null, dashBuffer: null, barrier: 0, contactShield: null, metalBrace: null, hitFlash: 0,
      guardTimer: 0, guardCooldown: 0, guardBlocked: false, barrierStreak: 0,
      encoreLock: null, lastEncoreMove: null,
      tauntTurns: 0, tauntFlashUntil: 0, silencedUntil: 0, slashLink: null, specialAttackStage: 0, lastStruckAt: -Infinity, specialDefenseStage: 0, gearAura: false, soundShiverUntil: 0, magnetRiseUntil: 0, atkStage: 0, defStage: 0, spdStage: 0, buffsUsed: 0, healsUsed: entry.healsUsed ?? 0,
      abilityCooldown: 0, flashFireBoosted: false, intimidateTimer: 0, speedBoostTimer: 0,
      decoy: null, decoyUsed: Boolean(entry.decoyUsed), restUsed: Boolean(entry.restUsed), regen: null, lockOnUntil: 0, pinnedUntil: 0, dazedUntil: 0, restUntil: entry.napLeft > 0 ? state.time + entry.napLeft : 0,
      counterTimer: 0, flurry: null, backstab: null, approach: null, chain: null, air: null, airZ: 0,
      slow: 0, slowTimer: 0, root: 0, burn: 0, paralyze: 0, paralyzeTick: 0, poison: 0, poisonStacks: 0, sleep: entry.napLeft ?? 0, wet: 0, ccImmune: 0,
      vx: 0, vy: 0, kbx: 0, kby: 0, dashTimer: 0, dashGrace: 0,
      invulnerable: forced ? 0.8 : (perfectSwitch ? 0.55 : 0.35),
      tagShield: forced ? 0 : (DATA_ARENA_RELAY.tagShieldSeconds ?? 1.2) });
    if (state.relay.wish?.player) entry.pbVenom = null;
    if (entry.pbVenom) {
      player.pbVenom = entry.pbVenom;
      player.poison = 1;
      player.poisonStacks = 1;
    }
    player.dashCharges = Math.min(stat.dashCharges, player.dashCharges ?? 0);
    fieldBurst(player, entry.burst);
    // Incoming passive ability: INTIMIDATE lowers rival's outgoing damage by 15% for 6s!
    const incomingAb = abilityOf(player);
    const foeOnEntry = state.rivals[0];
    if (incomingAb?.id === "INTIMIDATE" && foeOnEntry && foeOnEntry.active && foeOnEntry.hp > 0) {
      foeOnEntry.intimidateTimer = Math.max(foeOnEntry.intimidateTimer ?? 0, 6.0);
      emit({ type: "ABILITY_PROC", side: "player", abilityId: "INTIMIDATE", x: player.x, y: player.y });
    }
    if (player.ai) { player.ai.calledMove = null; player.ai.goal = null; player.ai.threatSeen.clear(); }
    grantWish(player, 'player');
    triggerSwitchHazard(player, 'player');
    // Owner 2026-12-08 「新換的那一支要從一開始的位置出現」: under the trial rules the one coming in starts on the
    // player's own end, a knock-out replacement too (before the switch events, so they name where it appears).
    if (pbRules) { const home = homeSpot(player); player.x = home.x; player.y = home.y; }
    bossFight?.relight();
    // Switching never moves a land creature into an impassable cell.
    if (blocked(player.x, player.y, player.radius, movementKind(player))) {
      const bank = grid.nearestSafeCell(player.x, player.y); if (bank) { player.x = bank.x; player.y = bank.y; }
    }
    relay.switchCooldown = DATA_ARENA_RELAY.switchCooldown; relay.playerDownAt = null;
    kitBuffer = null; removeTelegraph(`cast:${player.id}`); laser.firing = false;
    tell('w', index, forced ? 1 : 0, perfectSwitch ? 1 : 0); tellSoon();
    emit({ type: 'RELAY_SWITCH', partnerId: partner.id, speciesId: partner.speciesId, slot: index, forced, perfect: perfectSwitch, x: player.x, y: player.y });
    emit({ type: 'DEPLOY_SHIELD', casterId: player.id, team: 'player', x: player.x, y: player.y, duration: player.invulnerable });
    if (!forced) {
      if (perfectSwitch) {
        player.energy = Math.min(DATA_ARENA_RELAY.tpMax, player.energy + (DATA_ARENA_RELAY.perfectSwitchTp ?? 25));
        addHype('PERFECT_DODGE', player.x, player.y);
        emit({ type: 'RELAY_PERFECT_SWITCH', partnerId: partner.id, speciesId: partner.speciesId, tpGain: DATA_ARENA_RELAY.perfectSwitchTp ?? 25, x: (calledBackAt ?? player).x, y: (calledBackAt ?? player).y });
      }
      const rival = state.rivals[0];
      const shockRadius = calledBackAt && perfectSwitch ? DATA_ARENA_RELAY.perfectShockwaveRadius : (DATA_ARENA_RELAY.tagShockwaveRadius ?? 135) + (perfectSwitch ? 35 : 0);
      const thunder = upgradeValue(upgrades, "tagShock");
      const shockDamage = thunder > 0 || !pbRules || bossFight ? (DATA_ARENA_RELAY.tagShockwaveDamage ?? 28) * (perfectSwitch ? 2 : 1) * (1 + thunder) : 0;
      if (rival && rival.active && rival.hp > 0) {
        const d0 = distance(rival.x, rival.y, player.x, player.y) || 1;
        if (!bossFight && d0 > 58) moveBody(player, ((rival.x - player.x) / d0) * 26, ((rival.y - player.y) / d0) * 26, movementKind(player));
        const wave = calledBackAt ?? player;
        const d = distance(rival.x, rival.y, wave.x, wave.y) || 1;
        if ((d <= shockRadius + rival.radius || (perfectSwitch && !calledBackAt && d <= 280)) && hasSight(wave.x, wave.y, rival.x, rival.y)) {
          const basicId = RELAY_ACTION_PROFILES[partner.id]?.basic ?? 'relaySlash';
          waveHit(rival, shockDamage * stat.skillDamage, player, basicId, perfectSwitch);
          launch(rival, (rival.x - wave.x) / d, (rival.y - wave.y) / d, perfectSwitch ? 380 : 300);
        }
      }
      emit({ type: 'RELAY_TAG_BURST', partnerId: partner.id, speciesId: partner.speciesId, element: casterElement(player), x: (calledBackAt ?? player).x, y: (calledBackAt ?? player).y, radius: shockRadius, perfect: perfectSwitch, damage: Math.round(shockDamage) });
      if (pbRules) beginArrival(player, leftAt, perfectSwitch);
    }
    return true;
  }
  function triggerTriLinkRush(originX, originY) {
    const relay = state.relay;
    if (!relay) return;
    player.energy = Math.min(DATA_ARENA_RELAY.tpMax, player.energy + (DATA_ARENA_RELAY.triLinkTpGain ?? 30));
    const rival = state.rivals[0];
    const dmg = (DATA_ARENA_RELAY.triLinkDamage ?? 92) * stat.skillDamage;
    if (rival && rival.active && rival.hp > 0) {
      const basicId = RELAY_ACTION_PROFILES[partner.id]?.basic ?? 'relaySlash';
      strike(rival, dmg, 'TRI_LINK', { slow: 0.45, slowSeconds: 1.2 }, rival.x, rival.y, coverElement(player, basicId), attackElementOf(player, basicId), false);
      const d = distance(rival.x, rival.y, player.x, player.y) || 1;
      launch(rival, (rival.x - player.x) / d, (rival.y - player.y) / d, 360);
    }
    state.score += 600;
    emit({
      type: 'TRI_LINK_RUSH',
      x: rival?.x ?? originX, y: rival?.y ?? originY,
      originX, originY,
      damage: Math.round(dmg),
      members: relay.team.map((e, idx) => ({ slot: idx, partnerId: e.partnerId, speciesId: e.speciesId, element: rosterElement.get(e.speciesId) ?? 'fire' }))
    });
  }
  let rivalDraft = null;
  // Trial (Owner 2026-11-30: 「電腦方就是假裝成另一個玩家」 - the rival is an AI player until online play exists): it is
  // matched at the Sync Level power of the player's three. ARENA_SPEED_RIVAL_20261201 (Owner 2026-12-01): it no longer
  // copies the player's raising; it fights at a raising share of its own (relayRivalRaising, from the tamer rank, the
  // same in every stat) and at its own species' numbers (which carry the stage), so a partner raised further really is
  // stronger.
  const rivalMirror = (() => {
    if (!pbRules) return null;
    const ids = relayTeamIds(partnerId, relayReserveId, relayThirdId);
    const avg = (f) => ids.reduce((sum, id) => sum + f(id), 0) / Math.max(1, ids.length);
    const given = Number(relayRivalRaising), tier = arenaTierProfile(Number.isFinite(given) ? given : 0.25);
    return Object.freeze({ completion: tier.completion, life: tier.life, melee: tier.melee, ranged: tier.ranged,
      guard: tier.guard, energy: tier.energy, speed: tier.speed,
      // Owner 2026-12-28: a main-line stage has a strength of its own, so a team raised further really is stronger there.
      power: relayRivalStrength > 0 ? Number(relayRivalStrength) : avg((id) => powerOf(id)) });
  })();
  function relayRival(index) {
    // Journey zones (2026-11-10) bring their own three rivals; otherwise the arena's.
    const definition = remote ? remoteDefinition(index) : (rivalDraft?.rivals ?? relayRivals)?.[index] ?? DATA_ARENA_RIVALS[index % DATA_ARENA_RIVALS.length];
    const rival = createRival({ ...definition, hp: Math.round(definition.hp * DATA_ARENA_RELAY.rivalHpScale) }, Math.min(index, 1));
    rival.basic = RELAY_ACTION_PROFILES[RELAY_ROSTER.find(p => p.speciesId === definition.speciesId)?.id]?.basic ?? 'relaySlash';
    if (pbRules) { rival.personaIndex = rivalPersonalityIndex(seed, index); rival.persona = arenaPersonality(rival.personaIndex); }
    // Trial (PB: both sides are the same kind of fighter under the same rules): a rival takes the HP and hit scale a
    // partner of its species would have (roster HP x playerHpScale, damage x1), so the difficulty changes only how the
    // AI plays (reaction, dodge, aim, pace). Classic rivals stay boss-like (HP x0.55 of their definition, damage x0.62,
    // x1.45 from the second on) - which only balanced because the auto player used to attack 2.5 times as often.
    if (pbRules) {
      // AI audit 2026-12-21: no extra stage factor. The species layer (trialHp, relayHitRatio) already carries each
      // species' stage, and the player and an online rival take it out of their raising; this one counted it twice
      // (+5/10/15 % HP and damage from the third growth stage on: a mirror match of stage 4-6 teams went 93 % to the rival).
      const boost = 1 + Math.max(0, Number(rivalBoostPercent) || 0) / 100;
      rival.hp = rival.maxHp = Math.round(trialHp(definition.speciesId) * boost * rivalMirror.life * rivalMirror.power);
      rival.damageScale = boost * rivalMirror.power;
      // AI audit 2026-12-21: the same body as the player's fighter (radius 20, not 26). The wider body took about 7 % more
      // hits in a mirror match: the same team on auto beat itself as the rival 61 % of the time; with the same body 54-59 %.
      // Drawing does not read this; a zone boss sets its own radius after.
      rival.radius = DATA_ARENA_PLAYER.radius;
    }
    if (remote) {
      // The same sums as the owner's own team entry: species, raising, partner power. No AI share anywhere.
      const { team } = remote, power = team.power[index], raising = raisingFrom(team.profiles[index], definition.speciesId);
      rival.remote = true; rival.raising = { ...raising, passiveSkillII: team.profiles[index]?.passiveSkillII ?? null };
      rival.hp = rival.maxHp = Math.round(trialHp(definition.speciesId) * raising.life * power);
      rival.damageScale = (1 + upgradeValue(relayPartner(definition.id).startingUpgrades, "skillDamage")) * power;
      rival.personaIndex = 0; rival.persona = NEUTRAL_PERSONA;
      if (team.art && index === 0) rival.tacticalArt = tacticalArtById(team.art).id;
      rival.net = { at: -1, x: rival.x, y: rival.y, vx: 0, vy: 0, hp: rival.hp, air: null, casting: true, held: Object.fromEntries([...NET_TIMERS, ...NET_VALUES].map(key => [key, 0])) };
    }
    rival.active = true; rival.burst = remote ? arenaBurstPlan(definition.speciesId, remote.team.bursts[index], true) : arenaBurstPlan(definition.speciesId); rival.burstSpeciesId = null; rival.koCounted = false; return rival;
  }
  // Trial (PB, Owner 2026-11-30 「照pb」; read from the reference's send-in code): after a knock-out the next one is
  // sent in at its own end; then the newcomer may attack after 0.5 s and the one that stayed after 0.83 s (30 / 50
  // ticks). The camera's duel framing widens to show both. Owner 2026-12-08 「每一隻打完不需要再走回去一開始的位置」:
  // the fighter still standing no longer runs back to its end; it holds where it stands and cannot act until the
  // next pairing (the `homeRun` record is that hold, arrived from the start).
  // The next one is sent in no sooner than PAIRING_MIN after the knock-out (the reference: knock-out caption and
  // recall, then the camera pulls out; its next fighter showed 2.7-5.3 s after the knock-out).
  const TRIAL_OPENING_ULT_HOLD = 20, TRIAL_ULT_DAMAGE = 0.55;
  const HOME_RUN_SPEED = 300, HOME_RUN_MAX = 3, NEWCOMER_HOLD = 0.5, STAYER_HOLD = 0.83, PAIRING_MIN = 2.5;
  const homeSpot = (body) => bossFight && body===player ? bossEntry(state.rivals[0],bossFight.state.warning) : (body === player ? at(map.playerSpawn) : at(map.rivalSpawn ?? map.bossSpawn));
  function beginHomeRun(body, side) {
    if (!body || body.hp <= 0) return;
    Object.assign(body, { cast: null, lunge: null, action: null, approach: null, flurry: null, backstab: null, grabSlam: null, tkSlam: null,
      leapSlam: null, burrow: null, intent: null, recall: null, homeRun: { x: body.x, y: body.y, t: 0, arrived: true } });
    if (body.beam) endBeam(body.beam, "HOME_RUN");
    removeTelegraph(`cast:${body.id}`);
    emit({ type: 'RELAY_STANDBY', side, x: body.x, y: body.y });
  }
  /** A newcomer's entry film (3v3 and Journey zones): the fight holds while it is set down on its own end. */
  function beginSwapFilm(body, side) {
    if (!relayFilmsOn || !body) return;
    body.deployedAt = null;
    body.facing = (side === 'player' ? startFacing : -startFacing);
    beginRelayPerformance({ kind: 'SWAP', side, x: body.x, y: body.y, duration: RELAY_SWAP_SECONDS });
  }
  /** Runs the body home; true while the run owns it (also once home, until the next pairing begins). */
  function stepHomeRun(body) {
    const run = body?.homeRun;
    if (!run) return false;
    if (run.arrived) { body.vx = body.vy = 0; return true; }
    run.t += DT;
    const dx = run.x - body.x, dy = run.y - body.y, d = Math.hypot(dx, dy);
    if (d < 10 || run.t > HOME_RUN_MAX) {
      if (d >= 10) { body.x = run.x; body.y = run.y; } // held up behind cover: it gets there
      body.vx = body.vy = 0; run.arrived = true; return true;
    }
    const field = body === player ? player.ai?.field : body.field;
    let dir = { x: dx / d, y: dy / d };
    if (field && !hasSight(body.x, body.y, run.x, run.y)) { field.update(run.x, run.y, DT, 0.5); dir = field.direction(body.x, body.y) ?? dir; }
    const step = Math.min(d, HOME_RUN_SPEED * DT);
    body.vx = dir.x * HOME_RUN_SPEED; body.vy = dir.y * HOME_RUN_SPEED; body.kbx = body.kby = 0;
    moveBody(body, dir.x * step, dir.y * step, movementKind(body));
    if (Math.abs(dir.x) > 0.1) body.facing = dir.x >= 0 ? 1 : -1;
    return true;
  }
  const runnerHome = (body) => !body?.homeRun || body.homeRun.arrived;
  /** The next pairing: the newcomer stands on its own end, the field is cleared, both are held a moment. */
  function trialBeginPairing(newcomer) {
    clearSpectralHolds();
    reactions?.clear();
    const rival = state.rivals[0];
    for (const beam of state.beams) { settleSteelBeam(beam); beam.dead = true; if (beam.caster.beam === beam) beam.caster.beam = null; }
    state.beams.length = 0;
    state.projectiles.length = 0; state.zones.length = 0; state.telegraphs.length = 0; state.shockwaves.length = 0; state.groundSpikes.length = 0;
    const spot = homeSpot(newcomer);
    Object.assign(newcomer, { x: spot.x, y: spot.y, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, action: null, approach: null, intent: null });
    for (const body of [player, rival]) if (body) Object.assign(body, { homeRun: null, recovery: 0, followThrough: 0, playOut: 0, weaponOut: null, hitstun: 0, approach: null, intent: null, chain: null, air: null, airZ: 0 });
    const stayer = newcomer === player ? rival : player;
    const hold = (body, seconds) => { if (!body) return; if (body === player) { if (player.ai) player.ai.attackDelay = Math.max(player.ai.attackDelay ?? 0, seconds); } else body.attackDelay = Math.max(body.attackDelay ?? 0, seconds); };
    hold(newcomer, NEWCOMER_HOLD); hold(stayer, STAYER_HOLD);
    if (player.ai) player.ai.calledMove = null;
    kitBuffer = null;
    emit({ type: 'RELAY_PAIRING', newcomer: newcomer === player ? 'player' : 'rival', x: spot.x, y: spot.y });
  }
  /** After a knock-out the next rival takes the field at its own end and a new pairing begins. */
  function fieldNextRival(nextRivalIdx) {
    const relay = state.relay;
    player.fateBond = null; relay.enemyIndex = nextRivalIdx; relay.enemyDownAt = null;
    const nextRival = relay.rivals[nextRivalIdx];
    nextRival.active = true; nextRival.invulnerable = 0.5;
    nextRival.encoreLock = null; nextRival.lastEncoreMove = null;
    nextRival.tauntTurns = 0; nextRival.tauntFlashUntil = 0; nextRival.silencedUntil = 0; nextRival.slashLink = null; nextRival.specialAttackStage = 0; nextRival.lastStruckAt = -Infinity; nextRival.specialDefenseStage = 0; nextRival.gearAura = false; nextRival.soundShiverUntil = 0; nextRival.magnetRiseUntil = 0;
    nextRival.atkStage = 0; nextRival.defStage = 0; nextRival.spdStage = 0; nextRival.buffsUsed = 0;
    nextRival.metalBrace = null; nextRival.contactShield = null; nextRival.counterTimer = 0; nextRival.flurry = null; nextRival.backstab = null; nextRival.approach = null;
    grantWish(nextRival, 'rival');
    triggerSwitchHazard(nextRival, 'rival');
    state.rivals = [nextRival];
    if (pbRules) { fieldBurst(nextRival, nextRival.burst); trialBeginPairing(nextRival); beginSwapFilm(nextRival, 'rival'); }
    state.score += 1000; emit({ type: 'RELAY_RIVAL', rivalId: nextRival.definitionId, speciesId: nextRival.speciesId, enemyIndex: nextRivalIdx, x: nextRival.x, y: nextRival.y });
    emit({ type: 'DEPLOY_SHIELD', casterId: nextRival.id, team: 'rival', x: nextRival.x, y: nextRival.y, duration: nextRival.invulnerable });
  }
  /** A living rival is called back and another comes in. `told`: the other player's device says whether it was perfect. */
  function swapRivalIn(benchIdx, told = null) {
    const relay = state.relay, rival = state.rivals[0], from = { x: rival.x, y: rival.y }, perfect = told ?? rival.recall?.perfect ?? false;
    if (pbRules) { rival.recall = null; releaseTracking(rival); }
    // Trial: the AI player's switch carries the player's switch abilities (review 2026-11-30): the one leaving
    // regenerates or is cured by its ability, the one coming in intimidates and is covered by the tag shield.
    if (pbRules) {
      const outAb = abilityOf(rival);
      if (rival.hp > 0 && outAb?.id === "REGENERATOR") {
        const regenAmt = Math.max(1, Math.round(rival.maxHp * 0.18));
        rival.hp = Math.min(rival.maxHp, rival.hp + regenAmt);
        emit({ type: "ABILITY_PROC", side: "rival", abilityId: "REGENERATOR", amount: regenAmt, x: rival.x, y: rival.y });
      } else if (rival.hp > 0 && outAb?.id === "NATURAL_CURE" && ((rival.burn ?? 0) > 0 || (rival.poison ?? 0) > 0 || (rival.paralyze ?? 0) > 0 || (rival.slow ?? 0) > 0)) {
        Object.assign(rival, { burn: 0, poison: 0, poisonStacks: 0, paralyze: 0, slow: 0, slowTimer: 0 });
        emit({ type: "ABILITY_PROC", side: "rival", abilityId: "NATURAL_CURE", x: rival.x, y: rival.y });
      }
    }
    rival.active = false; rival.cast = rival.lunge = rival.action = rival.burstShots = null; removeTelegraph(`cast:${rival.id}`);
    if (pbRules) { if (rival.beam) endBeam(rival.beam, "SWITCH"); rival.chain = null; rival.air = null; rival.airZ = 0; }
    const incoming = relay.rivals[benchIdx];
    if (pbRules) { benchBurst(rival, rival.burst, 'rival'); fieldBurst(incoming, incoming.burst); }
    // Owner 2026-12-08 「新換的那一支要從一開始的位置出現」: under the trial rules it comes in at its own end.
    const entry = pbRules ? homeSpot(incoming) : rival;
    incoming.x = entry.x; incoming.y = entry.y; incoming.active = true; incoming.invulnerable = 0.45; incoming.barrierStreak = 0;
    incoming.encoreLock = null; incoming.lastEncoreMove = null;
    incoming.tauntTurns = 0; incoming.tauntFlashUntil = 0; incoming.silencedUntil = 0; incoming.slashLink = null; incoming.specialAttackStage = 0; incoming.lastStruckAt = -Infinity; incoming.specialDefenseStage = 0; incoming.gearAura = false; incoming.soundShiverUntil = 0; incoming.magnetRiseUntil = 0;
    incoming.atkStage = 0; incoming.defStage = 0; incoming.spdStage = 0; incoming.buffsUsed = 0;
    incoming.metalBrace = null; incoming.contactShield = null; incoming.counterTimer = 0; incoming.flurry = null; incoming.backstab = null; incoming.approach = null;
    incoming.weaponOut = null; incoming.followThrough = incoming.playOut = 0; // the bench does not tick: the move it left on is long over
    triggerSwitchHazard(incoming, 'rival');
    player.fateBond = null; rival.fateBond = null; relay.enemyIndex = benchIdx; relay.rivalSwitchCooldown = pbRules ? DATA_ARENA_RELAY.switchCooldown : state.aiDifficulty === "hard" ? 16 : 22;
    state.rivals = [incoming];
    if (pbRules) {
      incoming.tagShield = DATA_ARENA_RELAY.tagShieldSeconds ?? 1.2;
      if (abilityOf(incoming)?.id === "INTIMIDATE" && player.hp > 0) {
        player.intimidateTimer = Math.max(player.intimidateTimer ?? 0, 6.0);
        emit({ type: "ABILITY_PROC", side: "rival", abilityId: "INTIMIDATE", x: incoming.x, y: incoming.y });
      }
      rivalTagBurst(incoming, perfect, from);
      beginArrival(incoming, from, perfect);
    }
    emit({ type: 'RELAY_RIVAL_SWITCH', rivalId: incoming.definitionId, speciesId: incoming.speciesId, enemyIndex: benchIdx, x: incoming.x, y: incoming.y });
    emit({ type: 'DEPLOY_SHIELD', casterId: incoming.id, team: 'rival', x: incoming.x, y: incoming.y, duration: incoming.invulnerable });
  }
  // ------------------------------------------------------------------ another player's three (ONLINE_ARENA_3V3_20261217)
  function remoteDefinition(index) {
    const id = remote.team.ids[index], own = relayPartner(id);
    return { id, speciesId: own.speciesId, kit: 'draft', moves: remote.team.moves[index], hp: own.hp, speed: own.speed, radius: 26, preferredRange: 300, canSwim: own.canSwim === true };
  }
  /** The report outranks this device's guess: whatever a step did to the other player's fighter is put back to it. */
  function holdRemoteBody() {
    const rival = state.rivals[0], net = rival?.net;
    if (!net || rival.hp <= 0) return;
    Object.assign(rival, net.held);
    rival.hp = Math.min(rival.maxHp, net.hp); rival.kbx = rival.kby = 0; rival.frozenByIce = net.frozenByIce === true;
    if (!net.air && rival.air && (rival.airGuessUntil ?? 0) <= state.time) { rival.air = null; rival.airZ = 0; }
  }
  /** Moves the other player's fighter: the moves it was given play out here, its walk follows the reports. */
  function playRemoteRival(rival) {
    const net = rival.net, fromX = rival.x, fromY = rival.y;
    tickKit(rival, 0);
    if (rival.homeRun) { rival.vx = rival.vy = 0; return; }
    if (rival.dashTimer > 0) {
      rival.dashTimer -= DT;
      const step = 690 * DT, kind = movementKind(rival);
      if (!blocked(rival.x + rival.dashX * step, rival.y + rival.dashY * step, rival.radius * 0.8, kind)) { rival.x += rival.dashX * step; rival.y += rival.dashY * step; }
      net.movedAt = state.time; return;
    }
    // A rush, a blink, a hold: the move itself carries the body, and a report from before it says nothing about after.
    if (rival.lunge || isCaptured(rival) || Math.hypot(rival.x - fromX, rival.y - fromY) > 0.5) { rival.vx = rival.vy = 0; net.movedAt = state.time; return; }
    rival.vx = net.vx; rival.vy = net.vy;
    if (net.at <= (net.movedAt ?? -1)) return;
    const age = Math.min(ARENA_NET.steerSeconds, state.time - net.at);
    const dx = clamp(net.x + net.vx * age, 0, worldWidth) - rival.x, dy = clamp(net.y + net.vy * age, 0, worldHeight) - rival.y;
    const pull = Math.hypot(dx, dy) > ARENA_NET.snapDistance ? 1 : Math.min(1, DT * ARENA_NET.easing);
    rival.x += dx * pull; rival.y += dy * pull;
    if (!rival.cast) { rival.facing = net.facing; if (rival.recovery <= 0) rival.facing8 = net.facing8; }
  }
  const STATUS_TOLD = Object.freeze({ burn: 'BURN', poison: 'POISON', paralyze: 'PARALYZE', sleep: 'SLEEP', root: 'ROOT', slowTimer: 'SLOW' });
  function applyRemoteSnapshot(snap) {
    const relay = state.relay;
    if (!snap) return;
    relay.rivals.forEach((body, i) => { if (i !== snap.slot || i !== relay.enemyIndex) { if (body.koCounted && snap.hp[i] > 0) return; body.hp = Math.min(body.maxHp, snap.hp[i]); body.energy = snap.energy[i]; if (body.net) body.net.hp = body.hp; } });
    const rival = relay.rivals[snap.slot];
    if (snap.slot !== relay.enemyIndex || rival.koCounted) return;
    const before = rival.net.held;
    for (const key in STATUS_TOLD) if (snap.held[key] > 0 && !(before[key] > 0))
      emit({ type: 'STATUS', status: key === 'root' && snap.frozenByIce ? 'FREEZE' : STATUS_TOLD[key], stacks: key === 'poison' ? snap.held.poisonStacks : 1, x: rival.x, y: rival.y, target: 'HOSTILE' });
    Object.assign(rival.net, { at: state.time, x: snap.x, y: snap.y, vx: snap.vx, vy: snap.vy, facing: snap.facing, facing8: snap.facing8, hp: snap.hp[snap.slot], air: snap.air, casting: snap.casting, frozenByIce: snap.frozenByIce, held: snap.held });
    if (!rival.burst?.saved) rival.maxHp = snap.burst?.phase === 'BURST' ? rival.maxHp : snap.maxHp;
    rival.energy = snap.energy[snap.slot];
    rival.barrier = snap.barrier; rival.guardTimer = snap.guardTimer; rival.invulnerable = snap.invulnerable; rival.counterTimer = snap.counterTimer; rival.tagShield = snap.tagShield;
    if (!(snap.decoyHp > 0)) rival.decoy = null; else if (rival.decoy) rival.decoy.hp = snap.decoyHp; else rival.decoy = { hp: snap.decoyHp, maxHp: snap.decoyHp };
    if (snap.air) { rival.air = { extended: true, ...rival.air, ...snap.air }; rival.airGuessUntil = 0; }
    if (!snap.recall && !rival.recall?.arriving) rival.recall = null;
    const b = rival.burst;
    const meter = meterOf(rival);
    if (meter) { if (snap.burst) meter.gauge = snap.burst.gauge; syncMeter(rival); }
    else if (b && snap.burst && b.phase === 'CHARGING') b.gauge = snap.burst.phase === 'READY' ? BURST_RULES.gaugeMaximum : Math.min(BURST_RULES.gaugeMaximum - 1, snap.burst.gauge);
    // Its windup here goes on although its own device no longer casts: a cut this side was not told of.
    if (!snap.casting && rival.cast && rival.cast.windup - rival.cast.t > 0.1 && !(rival.castToldAt === state.time)) interruptAction(rival, 'HITSTUN', true, true);
    if (snap.hp[snap.slot] <= 0) {
      rival.hp = rival.net.hp = 0; rival.net.held = Object.fromEntries(Object.keys(snap.held).map(key => [key, 0]));
      if (rival.beam) endBeam(rival.beam, 'CASTER_DOWN');
      finishRivalDown(rival);
    }
    holdRemoteBody();
  }
  /** What came in plays at the start of a step, in order. A film holds back the rest, as it held the other device. */
  const shareFailed = () => emit({ type: 'SUPPORT_FAILED', moveId: 'pb-195', casterId: player.id, x: player.x, y: player.y });
  function playRemoteEvents() {
    if (state.relay.shareWait?.until <= state.time) { state.relay.shareWait = null; shareFailed(); } // nobody was left there to answer
    while (remote.waiting.length && !state.relay.performance && state.tournament.status !== 'KO') {
      const event = remote.waiting.shift();
      applyRemote(event);
      if (event[0] === 'b') return; // its film opens inside this step
    }
  }
  function standRemoteAt(rival, x, y) {
    if (![x, y].every(Number.isFinite)) return;
    rival.x = clamp(x, 0, worldWidth); rival.y = clamp(y, 0, worldHeight); rival.net.movedAt = state.time;
  }
  function applyRemote(event) {
    const relay = state.relay, rival = state.rivals[0], [kind, a, b, c, d, e, f, g, h, i, j] = event;
    const fighting = state.tournament.status === 'FIGHT' && rival?.hp > 0 && rival.active;
    switch (kind) {
      case 's': applyRemoteSnapshot(readSnapshot(event)); return;
      case 'c': {
        const moveId = netMoveId(a), ultimate = Boolean(d & 1);
        const missed = () => { reactions?.missed(rival, moveId); return remote.casts.note(1, null); }; // told but not played here: it still counts
        if (!fighting || player.hp <= 0 || rival.homeRun || !moveId || ![b, c].every(Number.isFinite)) return missed();
        let move = null; try { move = moveFor(moveId, ultimate); } catch { return missed(); }
        if (!move) return missed();
        // A power move opens a film that stops this clock: never two on top of each other (no fighter casts that fast).
        if (ultimate) { if (state.time - (remote.filmAt ?? -9) < 0.6) return missed(); remote.filmAt = state.time; }
        if (rival.cast) interruptAction(rival, 'REPLACED', false, true);
        rival.lunge = null; rival.dashTimer = 0;
        standRemoteAt(rival, f, g);
        rival.castToldAt = state.time;
        beginCast(rival, moveId, b, c, { ultimate, fromSleepTalk: Boolean(d & 2), net: { linking: Boolean(d & 4), gold: Boolean(d & 8), windup: netNumber(e, 0, 3), cut: netNumber(h, 0, 3) | 0,
          slash: Number.isFinite(i) && Number.isFinite(j) ? { dx: netNumber(i, -1, 1), dy: netNumber(j, -1, 1) } : null } });
        remote.casts.note(1, rival.cast?.actionId ?? null);
        return;
      }
      case 'h': {
        // Its rush touched us on its own screen. Near enough here it counts; a dodge or a guard still answers it.
        const rush = rival?.lunge;
        if (fighting && rush && !rush.combo && !rush.pending && rush.moveId === a && !rush.hits.has(player.id) &&
            distance(rival.x, rival.y, player.x, player.y) <= rush.width / 2 + player.radius + ARENA_NET.touchSlack) rush.forceHit = player;
        return;
      }
      case 'x':
        if (!fighting) return;
        if (CHARGE_BREAKS.has(a) && rival.cast && !rival.cast.ultimate) settleBrokenCharge(rival, rival.cast);
        interruptAction(rival, String(a).slice(0, 16), Boolean(b & 1), true);
        if ((b & 2) && rival.beam && !rival.beam.dead) endBeam(rival.beam, 'INTERRUPTED'); // its beam was cut short there
        return;
      case 'd': {
        const length = Math.hypot(netNumber(a, -1, 1), netNumber(b, -1, 1));
        if (!fighting || !length) return;
        recallWeapon(rival);
        standRemoteAt(rival, c, d);
        rival.dashX = netNumber(a, -1, 1) / length; rival.dashY = netNumber(b, -1, 1) / length;
        rival.dashTimer = TRIAL_DASH.rivalTime; rival.invulnerable = Math.max(rival.invulnerable, TRIAL_DASH.grace); rival.dodgeEndsAt = state.time + TRIAL_DASH.grace;
        state.stats.rivalDodges++;
        emit({ type: 'RIVAL_DODGE', x: rival.x, y: rival.y });
        return;
      }
      case 'g':
        if (!fighting) return;
        rival.guardTimer = GUARD_RULES.duration; rival.guardBlocked = false;
        emit({ type: 'GUARD_START', side: 'rival', x: rival.x, y: rival.y, duration: GUARD_RULES.duration });
        return;
      // What our 痛苦分擔 did, as told by the one it was aimed at: our share, then its own.
      case 'v': {
        const wait = relay.shareWait;
        if (!wait) return;
        relay.shareWait = null;
        const own = netNumber(a, -1e5, 1e5), other = netNumber(b, -1e5, 1e5), seat = relay.team[wait.seat];
        if (!own && !other) { shareFailed(); return; }
        tellSoon();
        // Called back in the meantime, it still gets its share on the bench.
        if (wait.seat !== relay.active) { if (seat?.hp > 0) seat.hp = clamp(seat.hp + own, 1, seat.maxHp); }
        else if (player.hp > 0) shareOut(player, own, 'pb-195');
        if (rival?.hp > 0) shareOut(rival, other, 'pb-195');
        return;
      }
      case 'p': if (fighting && player.hp > 0) { player.hitstun = Math.max(player.hitstun ?? 0, 0.42); breakCharge(player, 'PARRY'); tellSoon(); } return;
      case 't':
        if (!fighting || player.hp <= 0 || !TACTICAL_ART_IDS.includes(a)) return;
        standRemoteAt(rival, d, e); rival.tacticalArt = a;
        tryStartTacticalArt(rival, player, { allowApproach: false, aimX: netNumber(b, 0, worldWidth), aimY: netNumber(c, 0, worldHeight), fromNet: true });
        return;
      case 'r': if (fighting && relay.rivals[a]) beginRecall(rival, a, Boolean(b)); return;
      case 'w': {
        const incoming = [0, 1, 2].includes(a) && a !== relay.enemyIndex ? relay.rivals[a] : null;
        if (!incoming || incoming.koCounted || state.tournament.status !== 'FIGHT') return;
        incoming.net.movedAt = state.time;
        if (rival.hp <= 0) fieldNextRival(a);
        else {
          // A swap is a film as well: some fight time has to pass between two of them.
          if (state.time - (remote.swapAt ?? -9) < 0.4) return;
          remote.swapAt = state.time;
          swapRivalIn(a, Boolean(c));
        }
        incoming.net.hp = incoming.hp; incoming.cast = incoming.lunge = incoming.action = null; incoming.dashTimer = 0; incoming.recovery = 0;
        return;
      }
      // A burst that was used up cannot be called again.
      case 'b': { const own = rival?.burst; if (fighting && own && (own.phase === 'CHARGING' || own.phase === 'READY')) { if (meterOf(rival)) meterOf(rival).gauge = TEAM_METER.full; own.phase = 'READY'; own.requested = true; own.overLimit = Boolean(a); } return; }
      case 'e': { const own = rival?.burst; if (own?.phase === 'BURST') { own.until = state.time; own.netEnd = a === 'EXHAUSTED' ? 'EXHAUSTED' : 'WEAK'; } return; }
      case 'm': reactions?.heard(event); return;
      case 'O': {
        if (remote.host || !Number.isInteger(a) || state.energyOrbs.length >= 4) return;
        const orb = { id: nextId++, key: a, x: netNumber(b, 0, worldWidth), y: netNumber(c, 0, worldHeight), bornAt: state.time };
        state.energyOrbs.push(orb); emit({ type: 'ENERGY_ORB_SPAWN', id: orb.id, x: orb.x, y: orb.y });
        return;
      }
      case 'o': {
        const index = state.energyOrbs.findIndex(orb => orb.key === a);
        if (index < 0) return;
        const [orb] = state.energyOrbs.splice(index, 1);
        emit({ type: 'ENERGY_ORB_PICKUP', id: orb.id, side: 'rival', x: orb.x, y: orb.y, tpGain: 28 });
        return;
      }
      case 'f': if (player.hp > 0 && relay.active === a) { player.hp = 0; finishPlayerDown(); } return;
      default:
    }
  }
  /** After a step: where this player's fighter stands and how it is, 12 times a second and at once when that changed. */
  function tellSnapshot() {
    const net = remote, relay = state.relay;
    net.sinceSnapshot++;
    if (net.sinceSnapshot < (net.urgent ? ARENA_NET.urgentSteps : ARENA_NET.snapshotSteps) && !(player.hp <= 0 && !net.fallTold)) return;
    net.sinceSnapshot = 0; net.urgent = false; net.fallTold = player.hp <= 0;
    const own = key => relay.team.map((entry, i) => i === relay.active ? player[key] : entry[key]);
    tell(...writeSnapshot(player, { slot: relay.active, hp: own('hp'), energy: own('energy'), burst: { phase: burstOfBody(player)?.phase ?? 'NONE', gauge: relay.meters.player.gauge } }));
  }
  function clearBossAttacks(rival) {
    rival.hitFlash=rival.hurtTimer=0;
    rival.burn=rival.poison=0;
    rival.pbVenom=null;
    for (const beam of state.beams) beam.caster.beam=null;
    for (const list of [state.beams,state.projectiles,state.zones,state.telegraphs,state.shockwaves,state.groundSpikes,state.puddles]) list.length=0;
    for (const key of ['cast','lunge','action','flurry','backstab','leapSlam','grabSlam','tkSlam','burrow','burstShots','weaponOut','metalBrace']) player[key]=null;
    // A dig cut off here leaves no updater to bring the partner up: surface it, or the next scene hides it.
    player.burrowed=false;
    kitBuffer=null;
  }
  function updateRelay() {
    const relay = state.relay, t = state.tournament;
    if (bossFight?.state.rage && state.rivals[0].hp<=1 && t.status==='FIGHT') {
      bossFight.lock(relay.active,state.time,relay.fainted??0);
      clearBossAttacks(state.rivals[0]);
      player.recall=null;
      player.hitFlash=player.invulnerable=player.airZ=0;
      state.laser.firing=false;
      t.winner='player';
      state.score+=1500;
      return;
    }
    // A holder that falls lets go.
    for (const [body, holder] of [[player, state.rivals[0]], [state.rivals[0], player]]) {
      if (body && gripped(body) && body.gripBy != null && holder?.id === body.gripBy && holder.hp <= 0) { body.gripUntil = 0; body.hitstun = Math.min(body.hitstun ?? 0, 0.2); }
    }
    stepArrival(player); stepArrival(state.rivals[0]);
    for (const body of [player, state.rivals[0]]) if (body?.recall && !body.recall.arriving && isCaptured(body)) body.recall = null;
    if (player.recall && !player.recall.arriving && state.time + 1e-9 >= player.recall.end) {
      if (player.hp > 0 && t.status === 'FIGHT') switchRelayPlayer(false, player.recall.slot, true);
      if (!player.recall?.arriving) player.recall = null;
    }
    if (t.status === 'INTRO') { t.timer -= DT; if (t.timer <= 0) { t.status = 'FIGHT'; state.rivals[0].active = true; emit({ type: 'ROUND_START', round: 0 }); stageMechanic?.start(); } return; }
    if (t.status === 'KO') { bossFight?.fade(DT); t.timer -= DT; if (t.timer <= 0) finish(t.winner === 'player' ? 'VICTORY' : t.winner === 'draw' ? 'DRAW' : 'DEFEAT'); return; }
    t.roundTime += DT;
    const sdMult = bossFight ? 1 : Math.max(suddenDeathMultiplier(t.roundTime, DATA_ARENA_RELAY.seconds), stageMechanic?.damageRamp(t.roundTime) ?? 1);
    if (sdMult > 1 && !state.suddenDeath.active) {
      state.suddenDeath.active = true;
      emit({ type: 'SUDDEN_DEATH', multiplier: sdMult });
    }
    state.suddenDeath.multiplier = sdMult;
    if (state.weather.kind) {
      state.weather.remaining = Math.max(0, state.weather.remaining - DT);
      if (state.weather.kind === "SAND" || state.weather.kind === "HAIL") {
        state.weather.tickTimer -= DT;
        if (state.weather.tickTimer <= 0) {
          state.weather.tickTimer = WEATHER_RULES.chipInterval;
          for (const body of [player, state.rivals[0]]) {
            if (!body || body.hp <= 1 || (body !== player && !body.active) || body.zoneBoss) continue;
            if (weatherImmune(state.weather.kind, casterElement(body))) continue;
            const chip = Math.max(1, Math.round(body.maxHp * WEATHER_RULES.chipShare));
            body.hp = Math.max(1, body.hp - chip);
            emit({ type: "WEATHER_CHIP", side: body === player ? "player" : "rival", kind: state.weather.kind, amount: chip, x: body.x, y: body.y });
          }
        }
      }
      if (state.weather.remaining <= 0) {
        const ended = state.weather.kind;
        state.weather.kind = null;
        emit({ type: "WEATHER_END", kind: ended });
      }
    }
    if (player.tagShield > 0) player.tagShield = Math.max(0, player.tagShield - DT);
    for (const r of relay.rivals) if ((r.tagShield ?? 0) > 0) r.tagShield = Math.max(0, r.tagShield - DT);
    if (relay.rivalSwitchCooldown > 0) relay.rivalSwitchCooldown = Math.max(0, relay.rivalSwitchCooldown - DT);
    if (!bossFight) relayArena?.step(DT, t.roundTime);
    stageMechanic?.step(state.time);
    if (resonant('LUMEN') && player.hp > 0 && t.roundTime - relay.regenAt >= TAXONOMY_RESONANCE.LUMEN.regenSeconds) {
      relay.regenAt = t.roundTime;
      if (player.hp < player.maxHp) { player.hp = Math.min(player.maxHp, player.hp + player.maxHp * TAXONOMY_RESONANCE.LUMEN.regenPercent / 100); emit({ type: 'RESONANCE_REGEN', x: player.x, y: player.y }); }
    }
    const activeRival = state.rivals[0];
    if (rivalResonant('LUMEN') && activeRival?.hp > 0 && t.roundTime - (relay.rivalRegenAt ?? 0) >= TAXONOMY_RESONANCE.LUMEN.regenSeconds) {
      relay.rivalRegenAt = t.roundTime;
      if (activeRival.hp < activeRival.maxHp) { activeRival.hp = Math.min(activeRival.maxHp, activeRival.hp + activeRival.maxHp * TAXONOMY_RESONANCE.LUMEN.regenPercent / 100); emit({ type: 'RESONANCE_REGEN', side: 'rival', x: activeRival.x, y: activeRival.y }); }
    }
    // Cooldowns tick on the bench; PbRank 6s Bench Cleanse purifies lingering ailments off-field!
    relay.team.forEach((entry, i) => {
      if (i !== relay.active) {
        for (const id in entry.cooldowns) entry.cooldowns[id] = Math.max(0, entry.cooldowns[id] - DT);
        entry.benchTime = (entry.benchTime ?? 0) + DT;
        if (entry.benchTime >= 6.0) {
          entry.burn = 0; entry.slow = 0; entry.slowTimer = 0; entry.root = 0;
          entry.pbVenom = null; entry.paralyze = 0; entry.poison = 0; entry.poisonStacks = 0; entry.sleep = 0; entry.wet = 0;
        }
      } else {
        entry.benchTime = 0;
      }
    });
    relay.rivals.forEach((benchRival, i) => {
      if (i !== relay.enemyIndex && benchRival.hp > 0) {
        for (const id in benchRival.cooldowns) benchRival.cooldowns[id] = Math.max(0, benchRival.cooldowns[id] - DT);
        benchRival.benchTime = (benchRival.benchTime ?? 0) + DT;
        if (benchRival.benchTime >= 6.0) {
          benchRival.burn = 0; benchRival.slow = 0; benchRival.slowTimer = 0; benchRival.root = 0;
          benchRival.pbVenom = null; benchRival.paralyze = 0; benchRival.poison = 0; benchRival.poisonStacks = 0; benchRival.sleep = 0; benchRival.wet = 0;
        }
      } else {
        benchRival.benchTime = 0;
      }
    });
    // PbRank periodic Arena Energy/PP Orbs (spawns every 10-14s, max 2): restores +28 TP & trims -1.5s cooldowns!
    if (!bossFight && (!remote || remote.host)) state.energyOrbTimer -= DT; // seat 0 places the orbs for both devices
    if (state.energyOrbTimer <= 0) {
      state.energyOrbTimer = 10 + random() * 4;
      if (state.energyOrbs.length < 2) {
        for (let tries = 0; tries < 14; tries++) {
          const ox = 120 + random() * Math.max(120, worldWidth - 240);
          const oy = 110 + random() * Math.max(110, worldHeight - 220);
          if (blocked(ox, oy, 26, "walker")) continue;
          if (state.energyOrbs.some((o) => distance(o.x, o.y, ox, oy) < 150)) continue;
          const orb = { id: nextId++, x: ox, y: oy, bornAt: state.time };
          if (remote) { orb.key = orb.id; tell('O', orb.key, Math.round(ox), Math.round(oy)); }
          state.energyOrbs.push(orb);
          emit({ type: "ENERGY_ORB_SPAWN", id: orb.id, x: ox, y: oy });
          break;
        }
      }
    }
    if (state.energyOrbs.length) {
      const collectors = [player, state.rivals[0]].filter((b) => b && b.hp > 0 && !b.remote && (b === player ? player.state === "NORMAL" : b.active));
      for (let i = state.energyOrbs.length - 1; i >= 0; i--) {
        const orb = state.energyOrbs[i];
        const taker = collectors.find((b) => distance(b.x, b.y, orb.x, orb.y) <= (b.radius ?? 20) + 22);
        if (!taker) continue;
        taker.energy = Math.min(DATA_ARENA_RELAY.tpMax, taker.energy + 28);
        for (const cid in taker.cooldowns) taker.cooldowns[cid] = Math.max(0, taker.cooldowns[cid] - 1.5);
        state.energyOrbs.splice(i, 1);
        if (remote) tell('o', orb.key);
        emit({ type: "ENERGY_ORB_PICKUP", id: orb.id, side: taker === player ? "player" : "rival", x: orb.x, y: orb.y, tpGain: 28 });
      }
    }
    const rival = state.rivals[0];
    syncMeter(player); syncMeter(rival);
    stepArenaBurst(player, burstOfBody(player), 'player');
    if (bossFight?.state.reserve && rival.hp<=0) {
      if (player.hp<=0 && relay.team.every((m,i)=>i===relay.active || m.hp<=0)) {
        saveRelayPlayer();
        return endRelay('rival','KO');
      }
      bossFight.transform();
      // The combat clock freezes here. The final four-legged hit must not
      // squash the new standing cel when the second health bar opens.
      clearBossAttacks(rival);
      return;
    }
    if (bossFight) bossFight.step(DT);
    else stepArenaBurst(rival, rival.burst, 'rival');
    if (player.hp <= 0) {
      if (relay.playerDownAt === null) { relay.fainted = (relay.fainted ?? 0) + 1; if (pbRules && rival.hp > 0) beginHomeRun(rival, 'rival'); }
      relay.playerDownAt ??= state.time;
      player.cast = player.lunge = player.action = null; removeTelegraph(`cast:${player.id}`);
      if (pbRules) {
        // Trial: the player picks who comes in (the bench keys); after KO_CHOOSE_SECONDS the best matchup goes in.
        const bench = relay.team.map((entry, i) => ({ entry, i })).filter(({ entry, i }) => i !== relay.active && entry.hp > 0);
        const wait = state.time - relay.playerDownAt;
        if (bench.length > 1) {
          if (!relay.choosing) emit({ type: 'RELAY_CHOOSE', slots: bench.map(({ i }) => i), seconds: KO_CHOOSE_SECONDS });
          relay.choosing = { left: Math.max(0, KO_CHOOSE_SECONDS - wait), slots: bench.map(({ i }) => i), autoSlot: relayAutoPickSlot(bench) };
        }
        const picked = relay.chosenSlot ?? null;
        const ready = runnerHome(rival) && wait >= PAIRING_MIN && (bench.length <= 1 || picked !== null || wait >= KO_CHOOSE_SECONDS);
        if (ready && bench.length) {
          const slot = picked ?? relay.choosing?.autoSlot ?? bench[0].i;
          relay.choosing = null; relay.chosenSlot = null;
          switchRelayPlayer(true, slot);
          trialBeginPairing(player);
          beginSwapFilm(player, 'player');
        }
      } else if (state.time - relay.playerDownAt >= DATA_ARENA_RELAY.knockoutSeconds) switchRelayPlayer(true);
    }
    if (rival.hp <= 0) {
      rival.recall = null;
      if (relay.enemyDownAt === null && pbRules && player.hp > 0) beginHomeRun(player, 'player');
      relay.enemyDownAt ??= state.time;
      rival.cast = rival.lunge = rival.action = null; removeTelegraph(`cast:${rival.id}`);
      const nextRivalIdx = remote ? -1 : pbRules ? rivalAutoPickIndex() : relay.rivals.findIndex((r, idx) => idx !== relay.enemyIndex && r.hp > 0);
      if (nextRivalIdx >= 0 && state.time - relay.enemyDownAt >= (pbRules ? PAIRING_MIN : DATA_ARENA_RELAY.knockoutSeconds) && (!pbRules || runnerHome(player))) {
        fieldNextRival(nextRivalIdx);
        // A Journey zone stage offers a three-choice buff between waves; the relay pauses on it.
        if (relayBuffPicks) { state.pendingLevels++; openOffer(); }
      }
    } else if (!bossFight && !remote && !rival.recall?.arriving && burstOfBody(rival)?.phase !== 'EXHAUSTED' && (rival.recall || relay.rivalSwaps < ease().swaps) && relay.rivalSwitchCooldown <= 0 && !rival.cast && !rival.lunge && !(pbRules && (rival.beam || moveInPlay(rival) || rival.air || rival.homeRun || isCaptured(rival)))) {
      // Wave 2 Smart 3v3 AI Switch: evaluates low HP, elemental counter-matchups & ailment bench-cleanse!
      const playerBasicId = RELAY_ACTION_PROFILES[partner.id]?.basic ?? 'relaySlash';
      const playerAtkEl = attackElementOf(player, playerBasicId);
      const benchIdx = rival.recall?.slot ?? evaluateSmartSwitch({
        active: rival,
        bench: relay.rivals,
        activeIdx: relay.enemyIndex,
        incomingMultOf: (cand) => taxonomyMultiplier(playerAtkEl, cand),
        outgoingMultOf: (cand) => taxonomyMultiplier(attackElementOf(cand, cand.basic ?? 'relaySlash'), player),
        difficulty: state.aiDifficulty,
        switchCooldown: relay.rivalSwitchCooldown,
        roundTime: t.roundTime
      });
      if (benchIdx >= 0 && pbRules && !rival.recall) { relay.rivalSwaps++; beginRecall(rival, benchIdx, rivalThreatened(rival)); }
      if (benchIdx >= 0 && (!pbRules || state.time + 1e-9 >= rival.recall.end)) {
        swapRivalIn(benchIdx);
      }
    }
    // Wave 2: Player AUTO mode smart 3v3 tag-out when endangered / countered & reserve is healthy
    if (state.controlMode === "AUTO" && player.hp > 0 && rival && rival.active && rival.hp > 0 && relay.switchCooldown <= 0) {
      const rivalAtkEl = attackElementOf(rival, rival.basic ?? 'relaySlash');
      const autoSlot = evaluateSmartSwitch({
        active: player,
        bench: relay.team,
        activeIdx: relay.active,
        incomingMultOf: (cand) => taxonomyMultiplier(rivalAtkEl, cand),
        outgoingMultOf: (cand) => {
          const bId = RELAY_ACTION_PROFILES[cand.partnerId]?.basic ?? 'relaySlash';
          return taxonomyMultiplier(attackElementOf(cand, bId), rival);
        },
        difficulty: "normal",
        switchCooldown: relay.switchCooldown,
        roundTime: t.roundTime
      });
      if (autoSlot >= 0) switchRelayPlayer(false, autoSlot);
    }
    const mineDead = player.hp <= 0 && relay.team.every((entry, i) => i === relay.active || entry.hp <= 0);
    const theirsDead = relay.rivals.every(r => r.hp <= 0);
    const timedOut = !bossFight && t.roundTime >= DATA_ARENA_RELAY.seconds; // a gatekeeper has no clock (Owner 2026-12-20)
    if (!mineDead && !theirsDead && !timedOut) return;
    saveRelayPlayer();
    const teamCount = relay.team.length || 3;
    const rivalCount = relay.rivals.length || 3;
    const mine = relay.team.reduce((sum, entry) => sum + Math.max(0, entry.hp) / entry.maxHp, 0) / teamCount;
    const enemy = relay.rivals.reduce((sum, r) => sum + Math.max(0, r.hp) / r.maxHp, 0) / rivalCount;
    const winner = bossFight && theirsDead ? 'player' : mineDead && theirsDead ? 'draw' : theirsDead ? 'player' : mineDead ? 'rival' : Math.abs(mine - enemy) < 1e-6 ? 'draw' : mine > enemy ? 'player' : 'rival';
    if (remote) {
      // Online: whose three are down says so, seat 0 calls time, and the room answers both with one result (endRemote).
      if (!remote.claimed && (mineDead || (timedOut && remote.host))) { remote.claimed = true; remote.claim = mineDead ? { reason: 'KO', winner: 'rival' } : { reason: 'TIME', winner }; }
      return;
    }
    endRelay(winner, timedOut ? 'TIME' : 'KO');
  }
  function endRelay(winner, reason) {
    const t = state.tournament;
    t.winner = winner;
    bossFight?.end(winner);
    t.status = 'KO';
    // Real-time opening hit stop, then the existing 0.6x victory clock.
    t.timer = bossFight && winner==='player' ? 2.04 : 1.3;
    player.cast = player.lunge = player.action = null; state.rivals[0].active = false;
    reactions?.clear();
    state.projectiles.length = state.zones.length = state.telegraphs.length = 0;
    for (const beam of state.beams) beam.caster.beam = null;
    state.beams.length = 0;
    if (t.winner === 'player') state.score += 1500;
    emit({ type: 'RELAY_END', winner: t.winner, reason });
  }

  // ------------------------------------------------------------------ pickups / levels
  function xpToNext(level) { return DATA_ARENA_LEVELS.base + DATA_ARENA_LEVELS.step * (level - 1); }

  function updatePickups() {
    const body = player.state === "RIDING" ? mate : player;
    const canCollect = player.state !== "DOWNED" && player.state !== "DEFEATED" && player.state !== "FALLING";
    for (const pickup of state.pickups) {
      pickup.age += DT;
      if (!canCollect) continue;
      const d = distance(pickup.x, pickup.y, body.x, body.y);
      if (d <= DATA_ARENA_PLAYER.pickupRadius) {
        pickup.taken = true;
        state.xp += pickup.value;
        emit({ type: "PICKUP", x: pickup.x, y: pickup.y, value: pickup.value });
      } else if (d <= DATA_ARENA_PLAYER.pickupMagnet && pickup.age > 0.25) {
        const pull = Math.min(d, 640 * DT);
        pickup.x += (body.x - pickup.x) / d * pull; pickup.y += (body.y - pickup.y) / d * pull;
      }
    }
    if (state.pickups.some((p) => p.taken)) state.pickups = state.pickups.filter((p) => !p.taken);
    while (state.level < DATA_ARENA_LEVELS.max && state.xp >= xpToNext(state.level)) {
      state.xp -= xpToNext(state.level);
      state.level++;
      state.pendingLevels++;
      emit({ type: "LEVEL_UP", level: state.level });
    }
    if (state.level >= DATA_ARENA_LEVELS.max) state.xp = Math.min(state.xp, xpToNext(state.level));
  }

  function openOffer() {
    state.offer = drawUpgradeOffer(upgrades, random, 3, mode);
    state.mode = "LEVEL_UP";
    emit({ type: "OFFER", options: [...state.offer] });
  }

  // ------------------------------------------------------------------ result
  function finish(outcome) {
    const timeLeft = relayMode
      ? Math.max(0, DATA_ARENA_RELAY.seconds - (state.tournament?.roundTime ?? state.time))
      : tournamentMode
        ? Math.max(0, DATA_ARENA_TOURNAMENT.roundSeconds - (state.tournament?.roundTime ?? state.time))
        : Math.max(0, DATA_ARENA_TIMELINE.limit - state.time);
    const breakdown = { combat: state.score, victory: 0, time: 0, hp: 0 };
    if (outcome === "VICTORY" && relayMode) {
      breakdown.victory = DATA_ARENA_TOURNAMENT.championScore;
      breakdown.time = Math.round(timeLeft * DATA_ARENA_SCORE.perSecondLeft);
      breakdown.hp = Math.round(player.hp * DATA_ARENA_SCORE.perHp);
    } else if (outcome === "VICTORY" && tournamentMode) {
      breakdown.victory = DATA_ARENA_TOURNAMENT.championScore;
    } else if (outcome === "VICTORY") {
      breakdown.victory = DATA_ARENA_SCORE.victory;
      breakdown.time = Math.round(timeLeft * DATA_ARENA_SCORE.perSecondLeft);
      breakdown.hp = Math.round(player.hp * DATA_ARENA_SCORE.perHp);
    }
    const total = breakdown.combat + breakdown.victory + breakdown.time + breakdown.hp;
    state.result = Object.freeze({ outcome, timeSeconds: Math.round(state.time * 100) / 100, score: total, breakdown: Object.freeze(breakdown),
      kills: state.kills, level: state.level, upgrades: Object.freeze({ ...upgrades }), cheers: state.cheers,
      stats: Object.freeze({ ...state.stats }), partnerId, seed, mode,
      relayFainted: relayMode ? state.relay?.fainted ?? 0 : 0,
      // SURVIVAL: the place the player finished in, of all twelve, and its own knockouts.
      survival: survivalMode ? Object.freeze({ rank: survivalRank({ won: outcome === "VICTORY", othersLeft: survivalOthersLeft() }),
        of: DATA_ARENA_SURVIVAL.tamers + 1, knockouts: state.survival.knockouts, stage: state.survival.stage }) : null,
      tournament: state.tournament && !relayMode ? Object.freeze({ roundsWon: state.stats.roundsWon, rounds: DATA_ARENA_TOURNAMENT.rounds,
        reachedRound: state.tournament.round + 1, results: state.tournament.results.map((r) => ({ ...r })) }) : null });
    state.mode = "ENDED";
    laser.firing = false;
    emit({ type: "RESULT", outcome, score: total });
  }

  // ------------------------------------------------------------------ public
  const FILM_PRESS_SECONDS = 0.4, PRESSES = Object.freeze(['fire', 'dash', 'guard', 'tactical', 'surge', 'ult', 'switchPartner', 'burst', 'overLimit']);
  let heldPress = null;
  /** What was pressed in a step the fight did not take: its next step gets it. */
  function keepPress(input) {
    for (const key of PRESSES) if (input[key]) (heldPress ??= {})[key] = input[key];
    if (Number.isInteger(input.cast)) (heldPress ??= {}).cast = input.cast;
    // A press goes where it was aimed, not where the next step happens to aim.
    if (Number.isInteger(input.cast) || input.ult || input.tactical || input.fire) for (const key of ['aimX', 'aimY', 'autoAim']) if (key in input) heldPress[key] = input[key];
  }
  function step(rawInput = NEUTRAL_INPUT) {
    if (state.mode === "ENDED" || state.mode === "LEVEL_UP") return false;
    if (bossFight?.state.action==='LOCK') {
      if (bossFight.rescueStep(rawInput.fire,rawInput.dash)) finish('VICTORY');
      return true;
    }
    if (bossFight?.state.action==='TRANSFORM') {
      bossFight.transformStep(DT,rawInput.dash);
      return true;
    }
    if (bossFight?.state.action==='DOWN') {
      if (rawInput.dash) state.tournament.timer=0;
      state.time+=DT;
      updateRelay();
      return true;
    }
    if (state.relay?.performance) {
      // A key pressed as a film ends is meant for the fight behind it.
      if (state.relay.performance.duration - state.relay.performance.elapsed <= FILM_PRESS_SECONDS) keepPress(rawInput);
      advanceRelayPerformance(state.relay.performance);
      return true;
    }
    if (state.relay && !clockTick()) { keepPress(rawInput); return true; }
    if (remote) playRemoteEvents(); // only on a step the fight takes: a burst begins inside the step that hears of it
    if (heldPress) { rawInput = { ...rawInput, ...heldPress }; heldPress = null; }
    // Replays store analogue axes to three decimals. Run this encounter at
    // precisely that precision too, before vector normalisation or aiming.
    let input = normalizeInput(bossFight ? bossReplayInput(rawInput) : rawInput);
    // A press in the opening is consumed by the existing countdown. The
    // recorded dash bit also skips this exact step during replay.
    if (bossFight && state.tournament.status==='INTRO' && input.dash) state.tournament.timer=0;
    if (input.controlMode) state.controlMode = input.controlMode;
    if (relayMode && state.tournament.status === 'FIGHT' && input.switchPartner) {
      const targetSlot = Number.isInteger(input.switchPartner) ? input.switchPartner - 1 : null;
      if (pbRules && state.relay.choosing) {
        const pick = Number.isInteger(targetSlot) ? state.relay.team[targetSlot] : null;
        if (pick && pick.hp > 0 && targetSlot !== state.relay.active) state.relay.chosenSlot = targetSlot;
        state.relay.swapAsked = null;
      } else {
        // Between two blows there is often no free step at all: the press is kept for a moment instead of being lost.
        const { team, active, switchCooldown } = state.relay, there = targetSlot === null ? team.some((one, i) => i !== active && one.hp > 0) : targetSlot !== active && team[targetSlot]?.hp > 0;
        const kept = !switchRelayPlayer(false, targetSlot) && there && !player.recall && switchCooldown <= 0.3;
        state.relay.swapAsked = kept ? { slot: targetSlot, until: state.time + SWAP_PRESS_SECONDS } : null;
      }
    } else if (relayMode && state.relay.swapAsked) {
      const asked = state.relay.swapAsked;
      if (state.time > asked.until || state.tournament.status !== 'FIGHT' || player.hp <= 0 || player.recall || state.relay.choosing || switchRelayPlayer(false, asked.slot)) state.relay.swapAsked = null;
    }
    // The player's call for a READY burst.
    if (relayMode && !player.recall && (input.burst || input.overLimit)) { const ready = burstOfBody(player); if (ready?.phase === 'READY') { ready.requested = true; ready.overLimit = input.overLimit; } }
    // An exhausted core cannot move or cast (over-limit burst, AWAKENING_OVERDRIVE_20261109).
    if (relayMode && burstOfBody(player)?.phase === 'EXHAUSTED') input = { ...normalizeInput(NEUTRAL_INPUT), aimX: input.aimX, aimY: input.aimY };
    if (tournamentMode && state.tournament?.status !== "FIGHT") input = { ...normalizeInput(NEUTRAL_INPUT), aimX: input.aimX, aimY: input.aimY };
    const exhausted = relayMode && burstOfBody(player)?.phase === 'EXHAUSTED';
    if (exhausted) { kitBuffer = null; player.approach = null; } // a key pressed just before must not fire either
    if (relayMode && state.controlMode !== "MANUAL" && !player.recall && !exhausted) input = computePlayerAutoInput(input);
    if (bossFight && state.controlMode === 'AUTO' && !exhausted) input = bossFight.assist(input);
    // While a swap waits for the running blow to end, no new one starts.
    if (relayMode && state.relay.swapAsked) { kitBuffer = null; input = { ...input, fire: false, cast: null, ult: false }; }
    if (relayMode && strays(player)) input = { ...input, moveX: -input.moveX, moveY: -input.moveY };
    if (player.recall) {
      input = normalizeInput(NEUTRAL_INPUT);
      kitBuffer = null;
      if (player.hp <= 0 || state.tournament.status !== 'FIGHT') player.recall = null;
    }
    state.time += DT;
    if (state.combo.timer > 0) {
      state.combo.timer = Math.max(0, state.combo.timer - DT);
      if (state.combo.timer <= 0) state.combo.count = 0;
    }
    if (relayMode) {
      state.relay.switchCooldown = Math.max(0, state.relay.switchCooldown - DT);
      if (!player.cast && !player.lunge && player.recovery <= 0 && (input.moveX || input.moveY)) player.facing8 = relayFacing8(Math.atan2(input.moveY, input.moveX));
    }
    if (state.mode === "VICTORY_POSE") {
      updateProjectiles();
      state.endTimer -= DT;
      if (state.endTimer <= 0) finish("VICTORY");
      return true;
    }
    state.cheerTimer = Math.max(0, state.cheerTimer - DT);
    if (state.cheerTimer <= 0 && state.cheerCooldown <= 0 && state.cheers > 0 && state.crowd.cheerEnded !== state.cheers) {
      state.crowd.cheerEnded = state.cheers; state.cheerCooldown = DATA_ARENA_CROWD.cheerCooldown;
      emit({ type: "CHEER_END" });
    } else state.cheerCooldown = Math.max(0, state.cheerCooldown - DT);
    if (!tournamentMode && !survivalMode) updatePhases();
    updatePlayer(input);
    if (player.state === "NORMAL") stepKnock(player); else player.kbx = player.kby = 0;
    playerKitInput(input);
    tickKit(player, pbRules ? profileOf(partner.id).energy * speciesOf(player).tp : 1);
    if (relayMode) rescueFromWalls();
    if (pbRules) tickChains();
    updateLaser(input);
    updateMate(input);
    updateSurges();
    updateEnemies();
    for (const rival of state.rivals) updateRival(rival);
    if (survivalMode) updateSurvival();
    if (bossFight) bossFight.settle();
    else if(relayMode)for(const rival of state.rivals)if(rival.active&&rival.hp>0&&player.hp>0&&!player.lunge&&!rival.lunge&&!player.leapSlam&&!rival.leapSlam&&!player.grabSlam&&!rival.grabSlam&&!(player.vortexHeld>0)&&!(rival.vortexHeld>0)){
      const minSep=Math.max(56,(rival.radius+player.radius)*1.45);
      const dx=rival.x-player.x,dy=rival.y-player.y,d=Math.hypot(dx,dy),overlap=minSep-d;
      if(overlap>0){const nx=d>0?dx/d:1,ny=d>0?dy/d:0;moveBody(player,-nx*overlap*.5,-ny*overlap*.5,movementKind(player));if(!rival.remote)moveBody(rival,nx*overlap*.5,ny*overlap*.5,movementKind(rival));}
    }
    updateBoss();
    updateScans();
    updateRings();
    updateZones();
    updateShockwaves();
    updateGroundSpikes();
    updateSurfacePatches();
    updateProjectiles();
    if (pbRules) updateBeams();
    reactions?.step();
    if (relayMode) relayClash();
    updateTelegraphs();
    const gridEvents = [];
    grid.step(DT, gridEvents);
    for (const event of gridEvents) { event.t = state.time; events.push(event); }
    // A body standing on melted ice drops into the water.
    if (!["RIDING","MOUNTING","DOWNED","DEFEATED","FALLING"].includes(player.state)
      && !player.canSwim && grid.surfaceAt(player.x, player.y) === "WATER") startFall();
    for(const rival of state.rivals)if(rival.active&&rival.hp>0&&!rival.remote&&!rival.canSwim&&grid.surfaceAt(rival.x,rival.y)==="WATER") {
      const bank=grid.nearestSafeCell(rival.x,rival.y);
      if(bank){rival.x=bank.x;rival.y=bank.y;rival.kbx=rival.kby=0;rival.lunge=null;damageRival(rival,12,"WATER");emit({type:"RIVAL_SPLASH",x:rival.x,y:rival.y});}
    }
    if ((player.state === "NORMAL" || player.state === "DASH") && grid.burningAt(player.x, player.y)) {
      // Fire is a damage-over-time zone, never an instant kill.
      if (player.invulnerable <= 0) {
        player.hp -= DATA_ARENA_GRID_RULES.fireDps * DT;
        state.stats.damageTaken += DATA_ARENA_GRID_RULES.fireDps * DT;
        if (player.hp <= 0) hurtPlayer(1, "FIRE", player.x, player.y);
      }
    }
    for (const pod of state.pods) if (pod.respawn > 0) { pod.respawn -= DT; if (pod.respawn <= 0) { pod.hp = DATA_ARENA_GRID_RULES.podHp; emit({ type: "POD_READY", x: pod.x, y: pod.y }); } }
    if (tournamentMode) {
      if (remote) holdRemoteBody();
      updateTournament();
      bossFight?.settle();
      if (remote) { holdRemoteBody(); tellSnapshot(); }
      return true;
    }
    updateCores();
    updateBeacons();
    updatePickups();
    updateSpawner();
    if (state.mode === "PLAY" && state.pendingLevels > 0 && player.state !== "DOWNED" && player.state !== "DEFEATED") openOffer();
    if (state.mode === "PLAY" && state.time >= DATA_ARENA_TIMELINE.limit && !state.result) finish("TIMEOUT");
    return true;
  }

  function normalizeInput(input) {
    let moveX = Number(input.moveX) || 0, moveY = Number(input.moveY) || 0;
    const length = Math.hypot(moveX, moveY);
    if (length > 1) { moveX /= length; moveY /= length; }
    const aim = Number.isFinite(input.aimX) && Number.isFinite(input.aimY);
    const sp = input.switchPartner;
    const switchPartner = Number.isInteger(sp) && sp >= 1 && sp <= 3 ? sp : Boolean(sp);
    return { moveX, moveY, aimX: aim ? input.aimX : null, aimY: aim ? input.aimY : null,
      fire: Boolean(input.fire), dash: Boolean(input.dash), guard: Boolean(input.guard), tactical: Boolean(input.tactical), surge: Boolean(input.surge), ride: Boolean(input.ride),
      cast: Number.isInteger(input.cast) ? input.cast : null, ult: Boolean(input.ult), autoAim: Boolean(input.autoAim), switchPartner,
      burst: Boolean(input.burst), overLimit: Boolean(input.overLimit),
      controlMode: input.controlMode ? normalizeControlMode(input.controlMode) : null };
  }

  function choose(id) {
    if (state.mode !== "LEVEL_UP" || !state.offer?.includes(id)) return false;
    const upgrade = dataArenaUpgrade(id);
    if (!upgrade) return false;
    if (id === "patch") player.hp = Math.min(player.maxHp, player.hp + player.maxHp * upgrade.effect.heal);
    else {
      upgrades[id] = Math.min(upgrade.max, (upgrades[id] ?? 0) + 1);
      if (relayMode) picks[id] = (picks[id] ?? 0) + 1;
      if (upgrade.effect.mateHp) { const before = mate.maxHp; mate.maxHp = stat.mateHp; if (mate.state !== "DOWNED") mate.hp += mate.maxHp - before; }
      if (upgrade.effect.dashCharges) player.dashCharges = Math.min(stat.dashCharges, player.dashCharges + upgrade.effect.dashCharges);
    }
    emit({ type: "UPGRADE_CHOSEN", id, level: upgrades[id] ?? 0 });
    state.pendingLevels--;
    state.offer = null;
    state.mode = "PLAY";
    if (state.pendingLevels > 0) openOffer();
    else if (tournamentMode && state.tournament?.status === "BETWEEN") startRound(state.tournament.round + 1);
    return true;
  }

  function objective() {
    if (relayMode) return { id: 'RELAY', timeLeft: bossFight ? null : Math.max(0, DATA_ARENA_RELAY.seconds - state.tournament.roundTime), elapsed: state.tournament.roundTime,
      status: state.tournament.status, progress: state.relay.rivals ? state.relay.rivals.filter(r => r.hp <= 0).length : state.relay.enemyIndex, goal: bossFight ? 1 : DATA_ARENA_RELAY.teamSize ?? 3, done: state.result?.outcome === 'VICTORY' };
    const id = state.phaseId;
    if (survivalMode) {
      const s = state.survival, circle = s.circle;
      return { id: "SURVIVAL", left: survivalOthersLeft(), total: DATA_ARENA_SURVIVAL.tamers, stage: circle.stage, closing: circle.closing,
        stormIn: circle.nextAt === null ? null : Math.max(0, circle.nextAt - state.time), outside: outsideCircle(circle, player.x, player.y),
        knockouts: s.knockouts, progress: DATA_ARENA_SURVIVAL.tamers - survivalOthersLeft(), goal: DATA_ARENA_SURVIVAL.tamers, done: s.won };
    }
    if (tournamentMode) {
      const t = state.tournament, rival = state.rivals[0];
      return { id: "DUEL", round: t.round + 1, rounds: DATA_ARENA_TOURNAMENT.rounds, status: t.status, timeLeft: Math.max(0, DATA_ARENA_TOURNAMENT.roundSeconds - t.roundTime),
        rivalId: rival?.definitionId ?? null, progress: t.round, goal: DATA_ARENA_TOURNAMENT.rounds, done: false };
    }
    if (id === "WARMUP") return { id, progress: Math.min(state.kills, DATA_ARENA_SPAWN.warmupKills), goal: DATA_ARENA_SPAWN.warmupKills, done: state.warmupDone };
    if (id === "EMBERS") return { id, progress: state.cores.filter((c) => c.out).length, goal: state.cores.length || 3, done: state.cores.length > 0 && state.cores.every((c) => c.out) };
    if (id === "TIDE" || id === "SCAN") return { id, progress: state.beacons.filter((b) => b.captured).length, goal: state.beacons.length, done: state.beacons.every((b) => b.captured) };
    const boss = state.boss;
    return { id, progress: boss ? Math.round((1 - boss.hp / boss.maxHp) * 100) : 0, goal: 100, done: boss?.state === "DOWN",
      shielded: state.beacons.some((b) => !b.captured) };
  }

  if (tournamentMode && !relayMode) {
    const firstTwo = ["tide", "flame"];
    if (random() < 0.5) firstTwo.reverse();
    state.tournament = { round: 0, order: [...firstTwo, "storm"], status: "INTRO", timer: 0, roundTime: 0, winner: null, results: [] };
    startRound(0);
  }

  if (relayMode) {
    // Trial (Owner 2026-11-30): with no campaign rivals, each match drafts a fresh rival team around one style (流派).
    // The screen drafts before the match so the rivals' art can load first; it hands the same draft in.
    rivalDraft = pbRules && !remote && relayRivalDraftResult?.rivals?.length === 3 ? relayRivalDraftResult
      : pbRules && relayRivalDraft !== false && !relayRivals && !remote
      ? draftRivalTeam({ random: createArenaRandom((seed * 2654435761 + 97) >>> 0), difficulty: state.aiDifficulty ?? 'normal',
        playerTeam: relayTeamIds(partnerId, relayReserveId, relayThirdId).map((id) => relayPartner(id)), styleId: relayRivalStyle })
      : null;
    if (bossSpec) {
      const lead = relayRivals?.find(r => r.speciesId === bossSpec.speciesId);
      relayRivals = [lead ?? { id:bossSpec.id, speciesId:bossSpec.speciesId, kit:'boss', hp:bossSpec.hp, radius:bossSpec.radius }];
      rivalDraft = null;
    }
    const allRivals = bossSpec ? [relayRival(0)] : [relayRival(0), relayRival(1), relayRival(2)];
    allRivals.forEach(r => { r.active = false; });
    if (pbRules && relayArenaId) {
      const angle = Math.atan2(allRivals[0].y-player.y, allRivals[0].x-player.x);
      player.facing8 = relayFacing8(angle); laser.angle = angle;
      player.facing = Math.cos(angle) >= 0 ? 1 : -1;
      for (const rival of allRivals) { rival.facing8 = relayFacing8(angle + Math.PI); rival.facing = -player.facing; }
    }
    state.relay = { active: 0, switchCooldown: 0, enemyIndex: 0, defeatedCount: 0, rivalSwitchCooldown: 0, rivalSwaps: 0, playerDownAt: null, enemyDownAt: null,
      rivals: allRivals,
      team: relayTeamIds(partnerId, relayReserveId, relayThirdId).map(id => {
        const p = relayPartner(id), hp = Math.round((pbRules ? trialHp(p.speciesId) * profileOf(id, p.speciesId).life : p.hp * DATA_ARENA_RELAY.playerHpScale) * powerOf(id));
        return { partnerId: id, speciesId: p.speciesId, hp, maxHp: hp, energy: DATA_ARENA_RELAY.tpMax, energySpentAt: -Infinity,
          cooldowns: Object.create(null), ult: 0, burn: 0, slow: 0, slowTimer: 0, root: 0, dashCharges: 1, dashRecharge: 0, healsUsed: 0, decoyUsed: false,
          burst: arenaBurstPlan(p.speciesId, relayBurstPlans[id] ?? null, relayManualBurst) };
      }) };
    if (pbRules && !bossSpec) {
      state.relay.meters = { player: { gauge: 0, fullAt: null, plan: null }, rival: { gauge: 0, fullAt: null, plan: null } };
      // One number, not a copy for each partner: a burst's gauge is its team's meter.
      for (const [meter, entries] of [[state.relay.meters.player, state.relay.team], [state.relay.meters.rival, allRivals]])
        for (const { burst } of entries) if (burst) Object.defineProperty(burst, 'gauge', { enumerable: true, get: () => meter.gauge, set: (value) => { meter.gauge = value; } });
    }
    // Faction resonance (Owner 2026-10-29) from the 3-partner relay squad plus any companions the caller names.
    const resonanceTeam = relayThirdId ? state.relay.team : state.relay.team.slice(0, 2);
    state.relay.resonance = factionResonance([...resonanceTeam.map(e => e.speciesId), ...relayCompanionSpecies].map(id => speciesTaxonomyForId(id)?.faction));
    // Trial (the reference's rules are the same for both sides): the rival team lights its own resonance from its factions.
    state.relay.rivalResonance = pbRules ? factionResonance([...state.relay.rivals.map((r) => r.speciesId), ...(remote?.team.companions ?? [])].map((id) => speciesTaxonomyForId(id)?.faction)) : [];
    state.relay.rivalRegenAt = 0;
    state.relay.regenAt = 0;
    // Trial: the fighter on the floor starts with its own team entry's HP (species and raising), not the body default.
    if (pbRules) { const lead = state.relay.team[state.relay.active]; player.maxHp = player.hp = lead.maxHp; }
    // Trial: no power move in the opening 20 s, either side (review 2026-11-30: 51 of 120 openings began with one,
    // full TP at the start). Benched fighters count the time down too.
    if (pbRules && !state.relay.meters) {
      const hold = (body, ultId) => { if (body && ultId) body.cooldowns[ultId] = Math.max(body.cooldowns[ultId] ?? 0, TRIAL_OPENING_ULT_HOLD); };
      state.relay.team.forEach((entry) => hold(entry, kitFor(entry.partnerId).ultimate));
      hold(player, player.kit?.ultimate);
      state.relay.rivals.forEach((r) => hold(r, r.kit?.ultimate));
    }
    state.tournament = { round: 0, status: 'INTRO', timer: 2, roundTime: 0, results: [], order: ['tide', 'flame', 'storm'] };
    state.rivals = [allRivals[0]];
    relayArena = createRelayArenaEvents({ map, grid, emit, now: () => state.time, bodies: () => [player, state.rivals[0]], superCore: !pbRules, rules: stageMechanicArenaRules(relayMechanic),
      effects: { tpMax: DATA_ARENA_RELAY.tpMax,
        heal: (body, team, amount) => { if (team === 0) healPlayer(amount); else body.hp = Math.min(body.maxHp, body.hp + amount); },
        dashMissing: (body, team) => team === 0 && player.dashCharges < stat.dashCharges,
        refillDash: (body, team) => { if (team === 0) { player.dashCharges = stat.dashCharges; player.dashRecharge = 0; } },
        triLinkRush: (_body, _team, superCore) => triggerTriLinkRush(superCore.x, superCore.y) } });
    state.relay.arena = relayArena.state;
    if (bossSpec) {
      const boss = allRivals[0], hp = Math.round(bossSpec.hp*rivalBoost);
      Object.assign(boss, { hp, maxHp:hp, radius:bossSpec.radius, burst:null, zoneBoss:true });
      bossFight = createBossFight(bossSpec, boss, player, { emit, perfectDodge, facing8:relayFacing8,
        damage:(amount,w,how) => hurtPlayer(amount, 'BOSS_AREA', w.x, w.y, { fixedDamage:amount, ...how }) });
      state.relay.boss = bossFight.state;
    }
    // STAGE_MECHANICS_20261215: a Journey stage's one special field rule (contracts/productCampaign.js).
    stageMechanic = createStageMechanic(relayMechanic, { emit, width: worldWidth, height: worldHeight, portrait: Boolean(map.portrait),
      walkable: (x, y) => grid.surfaceAt(x, y) === 'GROUND', patches: () => state.puddles, spawnPatch: spawnSurfacePatch,
      weather: () => state.weather, hazards: () => state.hazards,
      setWeather: (kind) => { state.weather = { kind, remaining: STAGE_MECHANIC_HOLD_SECONDS, tickTimer: WEATHER_RULES.chipInterval };
        emit({ type: 'WEATHER_START', side: 'field', kind, duration: state.weather.remaining, x: worldWidth / 2, y: worldHeight / 2 }); } });
    state.relay.mechanic = stageMechanic?.state ?? null;
    state.phaseId = 'RELAY';
    emit({ type: 'RELAY_INTRO' });
  }

  return Object.freeze({
    grid,
    map,
    mode,
    step,
    /** Rule hooks for deterministic unit tests; the screen never calls these. */
    internals: Object.freeze({ reactions, spawnEnemy, spawnProjectile, addHype, burstPod, launchSurge, hurtPlayer, hurtMate, enterPhase, beginCast, autoAim,
      damageRival, chooseRivalGoal, endRound, triggerTriLinkRush, tryStartGuard, tryRaiseTempPillar, tryStartTacticalArt, triggerSwitchHazard,
      spawnSurfacePatch, triggerSurfaceReactionAt, tryTransformVortexAt, reactAndShatterWall }),
    choose,
    /** Online 3v3 only (null otherwise): what the other device reported, what this one has to tell, and the verdict. */
    remote: remote ? Object.freeze({
      /** How far this clock has run ahead of the other device's since the start, in seconds. */
      setLead(seconds) { remote.lead = Number(seconds) || 0; },
      setTrip(seconds) { remote.trip = Number(seconds) || 0; },
      apply(list) { for (const event of list) if (Array.isArray(event)) remote.waiting.push(event); },
      drain() { return remote.out.splice(0, remote.out.length); },
      takeClaim() { const claim = remote.claim ?? null; remote.claim = null; return claim; },
      end(winner, reason, { allDown = false } = {}) {
        if (state.mode !== 'PLAY' || state.tournament.status === 'KO') return false;
        // What was heard and not played yet still counts, films skipped: the last blow shows on both screens.
        for (let pass = 0; pass < 16 && remote.waiting.length; pass++) { state.relay.performance = null; playRemoteEvents(); }
        remote.waiting.length = 0; state.relay.performance = null;
        // Won by knock-out: all three of the other side are down, whether or not its last report arrived before the verdict.
        if (allDown && winner !== 'rival') { state.rivals[0].hp = 0; for (const member of state.relay.rivals) member.hp = 0; }
        saveRelayPlayer(); endRelay(winner, reason); return true;
      }
    }) : null,
    setControlMode(nextMode) {
      const next = normalizeControlMode(nextMode);
      if (pbRules && next !== state.controlMode) { if (player.ai) player.ai.calledMove = null; kitBuffer = null; }
      state.controlMode = next;
      emit({ type: "CONTROL_MODE", controlMode: state.controlMode });
      return state.controlMode;
    },
    getControlMode: () => state.controlMode,
    /** Every move a fighter of this relay match can cast: the three partners' kits, their burst forms' kits and the
     *  rivals' kits. Read-only; the screen loads their art before the fight starts (Owner 2026-12-14). */
    relayMoveIds() {
      if (!relayMode || !state.relay) return [];
      const ids = new Set();
      const add = (kit) => { for (const id of [...(kit?.moves ?? []), kit?.ultimate]) if (id && !isOwnSpecial(id)) ids.add(id); }; // the specials: relaySpecials()
      const kitOf = (id) => { try { return kitFor(id); } catch { return null; } };
      add(player.kit);
      for (const entry of state.relay.team) {
        add(kitOf(entry.partnerId));
        const form = Number.isInteger(entry.burst?.form) ? relayPartner(`relay-species-${String(entry.burst.form).padStart(3, '0')}`) : null;
        if (form) add(kitOf(form.id));
      }
      for (const [index, rival] of (state.relay.rivals ?? []).entries()) {
        add(rival.kit);
        if (remote && Number.isInteger(rival.burst?.form)) { // with the moves its player chose for that form
          const formId = `relay-species-${String(rival.burst.form).padStart(3, '0')}`, chosen = remote.team.formMoves?.[index];
          add(chosen?.length ? relayKit(formId, [...chosen], kitSize) : kitOf(formId));
        }
      }
      return [...ids];
    },
    /** Every fighter of this relay match and every form it can burst into, with its own special: {moveId, speciesId}. */
    relaySpecials() {
      if (!pbRules || !state.relay) return [];
      const out = new Map();
      const add = (speciesId) => { const id = withOwnSpecial({ ultimate: null }, speciesId).ultimate; if (id) out.set(speciesId, { moveId: id, speciesId }); };
      for (const entry of [...state.relay.team, ...(bossSpec ? [] : state.relay.rivals)]) {
        add(entry.speciesId);
        if (Number.isInteger(entry.burst?.form)) add(`species-${String(entry.burst.form).padStart(3, '0')}`);
      }
      return [...out.values()];
    },
    setAiDifficulty(level) {
      state.aiDifficulty = normalizeAiDifficulty(level);
      emit({ type: "AI_DIFFICULTY", aiDifficulty: state.aiDifficulty });
      return state.aiDifficulty;
    },
    getAiDifficulty: () => state.aiDifficulty,
    /** Review stage only (loopback move filming): hold every rival still as a training dummy. */
    reviewHoldRivals(on) { state.reviewHoldRivals = Boolean(on); return state.reviewHoldRivals; },
    /** Review and tests only: rivals stop deciding but still play out the moves they are handed (internals.beginCast). */
    reviewPuppetRivals(on) { state.reviewPuppetRivals = Boolean(on); return state.reviewPuppetRivals; },
    setAiSettings(partial) {
      state.aiSettings = normalizeAiSettings({ ...state.aiSettings, ...(partial ?? {}) });
      emit({ type: "AI_SETTINGS", aiSettings: { ...state.aiSettings } });
      return { ...state.aiSettings };
    },
    getAiSettings: () => ({ ...state.aiSettings }),
    setTacticalArt(artId) {
      player.tacticalArt = tacticalArtById(artId).id;
      emit({ type: "TACTICAL_ART_SET", artId: player.tacticalArt });
      return player.tacticalArt;
    },
    drainEvents() { return events.splice(0, events.length); },
    /** A move's rules as this mode plays them (range, type, radius), for the touch aim guide. Read-only. */
    moveInfo(id, ultimate = false) { return moveFor(id, ultimate) ?? null; },
    /** Where auto-aim points now (nearest hostile in range with a clear path). Read-only. */
    autoAimPoint(range = DATA_ARENA_PLAYER.laser.range, { lock = false } = {}) { const aim = autoAim(player, range, lock); return { x: aim.x, y: aim.y, locked: Boolean(aim.target) }; },
    getState: () => state,
    objective,
    stats: stat,
    /** A plain, JSON-safe summary for HUD and QA observation. */
    getSnapshot() {
      const boss = state.boss;
      return {
        mode: state.mode, time: Math.round(state.time * 1000) / 1000, phase: state.phaseId, level: state.level, xp: state.xp,
        xpToNext: xpToNext(state.level), score: state.score, kills: state.kills, hype: Math.round(state.hype), cheer: state.cheerTimer > 0,
        combo: { count: state.combo.count, max: state.combo.max, active: state.combo.timer > 0 && state.combo.count >= 2 },
        player: { partnerId: player.partnerId, formPartnerId: player.formPartnerId ?? null, speciesId: player.speciesId, facing8: player.facing8, action: player.action ? { ...player.action } : null, x: Math.round(player.x), y: Math.round(player.y), hp: Math.round(player.hp), maxHp: player.maxHp, state: player.state,
          dashCharges: player.dashCharges, dashMax: stat.dashCharges, dashRecharge: player.dashRecharge, dashWait: playerDashCooldown(), revives: player.revives,
           surface: grid.surfaceAt(player.x, player.y), canSwim:player.canSwim, invulnerable: player.invulnerable > 0, tagShield: player.tagShield > 0,
           guard: { active: player.guardTimer > 0, remaining: Math.round(player.guardTimer * 100) / 100, cooldown: Math.round(player.guardCooldown * 100) / 100, hitstun: Math.round((player.hitstun ?? 0) * 100) / 100 },
           statStages: { atk: player.atkStage ?? 0, def: player.defStage ?? 0, spd: player.spdStage ?? 0 },
           decoy: player.decoy ? { hp: Math.round(player.decoy.hp), maxHp: player.decoy.maxHp } : null,
           tactical: {
             artId: player.tacticalArt,
             ready: canUseTacticalArt(player),
             spent: tacticalRefusalReason(player) === "SPENT",
             cooldown: Math.round((player.tacticalCooldown ?? 0) * 10) / 10,
             cooldownMax: tacticalArtById(player.tacticalArt).cooldown,
             energy: tacticalArtById(player.tacticalArt).energy,
             buffsUsed: player.buffsUsed ?? 0,
             healsUsed: player.healsUsed ?? 0,
             decoyUsed: Boolean(player.decoyUsed),
             counterActive: (player.counterTimer ?? 0) > 0,
             flurryActive: Boolean(player.flurry),
             approaching: Boolean(player.approach)
           },
           ailments: {
             sleep: Math.round((player.sleep ?? 0) * 10) / 10,
             freeze: Math.round((player.root ?? 0) * 10) / 10,
             paralyze: Math.round((player.paralyze ?? 0) * 10) / 10,
             poison: Math.round((player.poison ?? 0) * 10) / 10,
             poisonStacks: player.poisonStacks ?? 0,
             burn: Math.round((player.burn ?? 0) * 10) / 10,
             slow: Math.round((player.slowTimer ?? 0) * 10) / 10,
             wet: Math.round((player.wet ?? 0) * 10) / 10
           } },
        controlMode: state.controlMode,
        aiDifficulty: state.aiDifficulty,
        moveSystem: state.moveSystem,
        energyOrbs: state.energyOrbs.map((o) => ({ id: o.id, x: Math.round(o.x), y: Math.round(o.y) })),
        aiSettings: { ...state.aiSettings },
        hazards: { ...state.hazards },
        toxicSpikes: { ...state.toxicSpikes },
        weather: { kind: state.weather.kind, remaining: Math.round(state.weather.remaining * 10) / 10 },
        suddenDeath: { active: state.suddenDeath.active, multiplier: state.suddenDeath.multiplier },
        lastHit: state.lastHit ? { ...state.lastHit } : null,
        laser: { firing: laser.firing, heat: laser.heat, heatCapacity: stat.heatCapacity, overheated: laser.overheated, endKind: laser.endKind,
          angle: laser.angle, length: Math.round(Math.hypot(laser.x1 - laser.x0, laser.y1 - laser.y0)) },
        mate: { x: Math.round(mate.x), y: Math.round(mate.y), hp: Math.round(mate.hp), maxHp: Math.round(mate.maxHp), state: mate.state,
          surgeCooldown: mate.surgeCooldown, surgeMax: stat.surgeCooldown, reviveProgress: mate.reviveProgress, swimming: mate.swimming },
        boss: boss ? { hp: Math.round(boss.hp), maxHp: boss.maxHp, state: boss.state, enraged: boss.enraged, x: Math.round(boss.x), y: Math.round(boss.y),
          shielded: state.beacons.some((b) => !b.captured) } : null,
        enemies: state.enemies.length, projectiles: state.projectiles.length, burning: grid.burningCount, ice: grid.iceCount,
        terrainRevision:grid.navRevision,scorchedCells:grid.scorch.reduce((n,v)=>n+(v>0),0),
        props:grid.props.map(p=>({id:p.id,material:p.material,hp:Math.round(p.hp),maxHp:p.maxHp,state:grid.propVisualState(p),destroyed:p.destroyed,rect:[p.col,p.row,p.width,p.height]})),
        objective: objective(), offer: state.offer ? [...state.offer] : null, upgrades: { ...upgrades },
        beacons: state.beacons.map((b) => ({ x: b.x, y: b.y, active: b.active, captured: b.captured, progress: b.progress })),
        cores: state.cores.map((c) => ({ x: c.x, y: c.y, out: c.out })),
        pods: state.pods.map((p) => ({ x: p.x, y: p.y, ready: p.respawn <= 0 })),
        gameMode: mode,
        survival: survivalMode ? { stage: state.survival.circle.stage, closing: state.survival.circle.closing, left: survivalOthersLeft(),
          knockouts: state.survival.knockouts, won: state.survival.won,
          circle: { cx: Math.round(state.survival.circle.cx), cy: Math.round(state.survival.circle.cy), radius: Math.round(state.survival.circle.radius) },
          tamers: state.survival.tamers.map((t) => ({ index: t.index, fate: t.fate, state: t.state, by: t.by })) } : null,
        relay: relayMode ? { active: state.relay.active, switchCooldown: state.relay.switchCooldown, enemyIndex: state.relay.enemyIndex,
          rules: pbRules ? "pb" : "classic",
          online: remote !== null,
          rivalStyle: rivalDraft ? { id: rivalDraft.style.id, en: rivalDraft.style.en, persona: rivalDraft.persona ?? null, stages: rivalDraft.stages ?? null } : null,
          // ARENA_PERSONALITY_20261201: the fighting rival's personality, shown when it steps in.
          rivalPersonality: pbRules && !remote ? (state.rivals.find((r) => r.active && r.hp > 0)?.persona?.id ?? null) : null,
          choosing: state.relay.choosing ? { left: Math.round(state.relay.choosing.left * 10) / 10, slots: [...state.relay.choosing.slots], autoSlot: state.relay.choosing.autoSlot, chosen: state.relay.chosenSlot ?? null } : null,
          moveStates: pbRules ? player.kit.moves.map((id, slot) => moveHudState(id, slot)) : null,
          // The one key that carries the open combo on, or null.
          comboSlot: pbRules && player.chain && state.controlMode !== "AUTO" ? chainLinkChoice(player, true)?.slot ?? null : null,
          beams: state.beams.map((b) => ({ id: b.id, team: b.team, casterId: b.casterId, moveId: b.moveId, x0: Math.round(b.o?.x ?? b.caster.x), y0: Math.round(b.o?.y ?? b.caster.y),
            x1: Math.round((b.o?.x ?? b.caster.x) + b.dirX * b.len), y1: Math.round((b.o?.y ?? b.caster.y) + b.dirY * b.len), width: b.width, clash: Boolean(b.clash), contact: Boolean(b.contact), age: Math.round(b.t * 100) / 100, duration: b.duration })),
          controlMode: state.controlMode,
          suddenDeath: { active: state.suddenDeath.active, multiplier: state.suddenDeath.multiplier },
          matchups: evaluateMoveMatchups({
            body: player,
            foe: state.rivals[0] ?? null,
            relayMode: true,
            moveIds: player.kit.moves,
            basicId: RELAY_ACTION_PROFILES[partner.id]?.basic ?? null,
            ultimateId: player.kit.ultimate,
            moveFor,
            canCast,
            attackElementOf,
            taxonomyMultiplier,
            hasSight
          }),
          ...(bossFight ? { boss:{ ...bossFight.state } } : {}),
          rivalsAlive: state.relay.rivals.filter(r => r.hp > 0).length,
          rivalTeam: state.relay.rivals.map((r, index) => ({ id: r.definitionId, speciesId: r.speciesId, hp: Math.round(r.hp), maxHp: r.maxHp, tp: Math.round(r.energy), active: index === state.relay.enemyIndex && r.hp > 0, defeated: r.hp <= 0 })),
          superCore: state.relay.arena?.superCore ? { phase: state.relay.arena.superCore.phase, remaining: Math.round(state.relay.arena.superCore.remaining * 10) / 10, x: Math.round(state.relay.arena.superCore.x), y: Math.round(state.relay.arena.superCore.y), radius: state.relay.arena.superCore.radius } : null,
          resonance: [...state.relay.resonance],
          meter: state.relay.meters ? { own: Math.floor(state.relay.meters.player.gauge), foe: Math.floor(state.relay.meters.rival.gauge) } : null,
          burst: burstSnapshot(burstOfBody(player)), rivalBurst: burstSnapshot(state.rivals[0]?.burst ?? null),
          team: state.relay.team.map((entry, index) => ({ partnerId: entry.partnerId, speciesId: entry.speciesId, burst: burstSnapshot(entry.burst),
            hp: Math.round(index === state.relay.active ? player.hp : entry.hp), maxHp: entry.maxHp,
            tp: Math.round(index === state.relay.active ? player.energy : entry.energy) })) } : null,
        kit: { moves: player.kit.moves.map((id) => ({ id, cooldown: remainingCooldown(player, id), cooldownMax: (moveFor(id).cooldown ?? 0) * stat.cooldownScale,
          energy: moveFor(id).energy ?? 0, type: moveFor(id).type, ready: canCast(player, id) })),
          powerReady: relayMode && !state.relay.performance && relayPowerReady(),
          // The moment a switch would be a perfect one: the bench keys show it.
          perfectSwitch: pbRules && relayMode && !state.relay.performance && state.tournament.status === 'FIGHT' && player.hp > 0 && !player.recall && !(state.relay.switchCooldown > 0) && isPerfectSwitchWindow(),
          burstReady: relayMode && !state.relay.performance && state.tournament.status === 'FIGHT' && player.hp > 0 && !player.recall && burstOfBody(player)?.phase === 'READY',
          ultimateCooldown: player.cooldowns[player.kit.ultimate] ?? 0, ultimate: player.kit.ultimate, ult: Math.round(player.ult), ultMax: DATA_ARENA_ENERGY.ultMax, energy: Math.round(player.energy), energyMax: DATA_ARENA_ENERGY.max,
          currency: relayMode ? "TP" : "ENERGY", recovery: player.recovery ?? 0, basic: relayMode ? RELAY_ACTION_PROFILES[partner.id].basic : null,
          casting: player.cast ? player.cast.moveId : null, barrier: player.barrier > 0, slowed: player.slow > 0, rooted: player.root > 0 },
        rivals: state.rivals.map((r) => ({ id: r.definitionId, speciesId: r.speciesId, x: Math.round(r.x), y: Math.round(r.y), hp: Math.round(r.hp), maxHp: r.maxHp,
          energy: Math.round(r.energy), casting: r.cast ? r.cast.moveId : null, wantsCover: r.wantsCover, active: r.active, rooted: r.root > 0, slowed: r.slow > 0,
          guard: { active: (r.guardTimer ?? 0) > 0, remaining: Math.round((r.guardTimer ?? 0) * 100) / 100, cooldown: Math.round((r.guardCooldown ?? 0) * 100) / 100 },
          sight: hasSight(r.x, r.y, player.x, player.y) })),
        tournament: state.tournament ? { round: state.tournament.round, status: state.tournament.status, timer: state.tournament.timer,
          roundTime: state.tournament.roundTime, order: [...state.tournament.order], results: state.tournament.results.map((r) => ({ ...r })) } : null,
        zones: state.zones.map((z) => ({ team: z.team, x: z.x, y: z.y, radius: z.radius, left: Math.max(0, z.delay - z.t), evolvedKind: z.evolvedKind ?? null })),
        puddles: state.puddles.map((p) => ({ id: p.id, kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), radius: Math.round(p.radius), ttl: Math.round(p.ttl * 10) / 10 })),
        scans: state.scans.map((scan) => ({ x: scan.x, y: scan.y, angle: scan.angle, spin: scan.spin, active: scan.telegraph <= 0, reach: scan.reach ?? 0 })),
        stats: { ...state.stats }, result: state.result
      };
    }
  });
}
