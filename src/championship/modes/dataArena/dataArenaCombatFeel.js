// Data Arena MOBA x 2D Brawler Combat Feel System (2026-12-23).
//
// Single source of truth for top-down brawler frame data (LoL / Battlerite /
// Hades cadence), Counter-Hit / Whiff-Punish / Parry-Empower combat loops,
// humanized AI reaction windows, and per-body class profiles across all 326
// PB moves and 192 playable RELAY partners.
//
// Pure and deterministic: zero DOM, zero Pixi, zero wall-clock reads.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round2 = (v) => Math.round(v * 100) / 100;

export const BRAWLER_ROLES = Object.freeze([
  "JAB_POKE",
  "SKILLSHOT",
  "DASH_STRIKE",
  "HEAVY_ZONE",
  "BEAM_SNIPE",
  "SUPPORT_ULT"
]);

/**
 * Target frame-data envelopes (seconds, world px/s) grounded in top-down
 * brawler & MOBA design (human visual reaction ~220-260ms, dodgeable flight
 * windows ~0.45-0.85s over 320-500px engagement distance, distinct whiff
 * punish openings on heavy commitments).
 */
export const BRAWLER_ROLE_ENVELOPES = Object.freeze({
  JAB_POKE: Object.freeze({
    windup: [0.16, 0.24],
    recovery: [0.22, 0.28],
    whiffWindow: 0.28,
    speed: [560, 720],
    cooldown: [1.8, 3.8],
    zoneDelay: [0.42, 0.56]
  }),
  SKILLSHOT: Object.freeze({
    windup: [0.30, 0.42],
    recovery: [0.34, 0.44],
    whiffWindow: 0.48,
    speed: [520, 680],
    cooldown: [3.8, 6.4],
    zoneDelay: [0.50, 0.68]
  }),
  DASH_STRIKE: Object.freeze({
    windup: [0.28, 0.40],
    recovery: [0.38, 0.50],
    whiffWindow: 0.56,
    speed: [640, 860],
    cooldown: [4.8, 7.6],
    zoneDelay: [0.48, 0.64]
  }),
  HEAVY_ZONE: Object.freeze({
    windup: [0.44, 0.62],
    recovery: [0.50, 0.66],
    whiffWindow: 0.72,
    speed: [520, 660],
    cooldown: [6.8, 10.5],
    zoneDelay: [0.58, 0.80]
  }),
  BEAM_SNIPE: Object.freeze({
    windup: [0.42, 0.56],
    recovery: [0.46, 0.58],
    whiffWindow: 0.62,
    speed: [800, 960],
    cooldown: [6.2, 9.2],
    zoneDelay: [0.54, 0.72]
  }),
  SUPPORT: Object.freeze({
    windup: [0.22, 0.32],
    recovery: [0.26, 0.34],
    whiffWindow: 0.34,
    speed: [520, 680],
    cooldown: [6.0, 10.0],
    zoneDelay: [0.45, 0.65]
  }),
  ULTIMATE: Object.freeze({
    windup: [0.52, 0.68],
    recovery: [0.54, 0.68],
    whiffWindow: 0.78,
    speed: [620, 820],
    cooldown: [12.0, 14.0],
    zoneDelay: [0.64, 0.85]
  })
});

export const BRAWLER_COMBAT_RULES = Object.freeze({
  // Counter-Hit: interrupting an opponent during their cast windup.
  counterHit: Object.freeze({
    damageMult: 1.20,
    tpGain: 10,
    extraHitstun: 0.14,
    minWindupElapsed: 0.04
  }),
  // Owner 2026-12-29: a long, heavy charge has armour (a light hit neither stops, delays nor moves it, but hurts in full);
  // a heavy blow, a launch, a throw or a guard break stops any charge. 0.55 s leaves time to see it and answer.
  armour: Object.freeze({
    windup: 0.55,
    damage: 30,
    breakerDamage: 40,
    brokenCooldown: 4,
    brokenStun: 0.33,
    again: 3
  }),
  // Whiff-Punish: punishing an opponent during post-whiff recovery frames.
  whiffPunish: Object.freeze({
    damageMult: 1.25,
    tpGain: 12,
    knockbackMult: 1.25,
    minRecoveryLeft: 0.06
  }),
  // Perfect Guard Parry Empower: catching a hit in MANUAL Guard empowers next strike.
  parryEmpower: Object.freeze({
    duration: 1.8,
    damageMult: 1.25,
    tpGain: 15
  }),
  // RELAY Dash: one, the same as the rival has (Owner 2026-12-29), so when to spend it is a choice and the upgrade
  // card that adds one is worth taking. The gatekeepers' fights were tuned with two and keep them.
  dash: Object.freeze({
    relayCharges: 1,
    gatekeeperCharges: 2,
    rechargeSeconds: 1.65
  }),
  // Tighten melee auto-approach leash from 230 px -> 95 px to restore footsies/spacing.
  autoApproachMax: 95
});

export const BRAWLER_AI_FEEL = Object.freeze({
  easy: Object.freeze({
    reactionSeconds: 0.34,
    dodgeCap: 0.18,
    guardCap: 0.16,
    dashCooldown: 3.5
  }),
  normal: Object.freeze({
    reactionSeconds: 0.24,
    dodgeCap: 0.34,
    guardCap: 0.26,
    dashCooldown: 2.8
  }),
  hard: Object.freeze({
    reactionSeconds: 0.16,
    dodgeCap: 0.48,
    guardCap: 0.38,
    dashCooldown: 2.2
  })
});

export function brawlerAiProfile(difficulty = "normal") {
  return BRAWLER_AI_FEEL[difficulty] ?? BRAWLER_AI_FEEL.normal;
}

/**
 * Distinct MOBA/brawler class silhouettes across all 9 RELAY body types
 * (replaces the old 2-bucket heavy/light split across 192 playable species).
 */
export const BRAWLER_BODY_PROFILES = Object.freeze({
  wing:      Object.freeze({ classTag: "ASSASSIN",   hp: 114, speed: 286 }),
  quadruped: Object.freeze({ classTag: "STRIKER",    hp: 118, speed: 282 }),
  weapon:    Object.freeze({ classTag: "DUELIST",    hp: 124, speed: 270 }),
  tail:      Object.freeze({ classTag: "SKIRMISHER", hp: 126, speed: 266 }),
  jaw:       Object.freeze({ classTag: "BRUISER",    hp: 130, speed: 262 }),
  fist:      Object.freeze({ classTag: "BRAWLER",    hp: 142, speed: 248 }),
  body:      Object.freeze({ classTag: "JUGGERNAUT", hp: 146, speed: 242 }),
  core:      Object.freeze({ classTag: "MAGE",       hp: 118, speed: 258 }),
  cannon:    Object.freeze({ classTag: "ARTILLERY",  hp: 128, speed: 246 })
});

const SUPPORT_ARCHS = new Set(["SELF_BUFF", "PROTECT_COUNTER", "RECOVERY_SUPPORT"]);
const HEAVY_ARCHS = new Set(["LEAP_SLAM", "GUARD_BREAK_SLAM", "SHOCKWAVE_RING", "METEOR_RAIN", "VORTEX_PULL", "TELEKINESIS_SLAM"]);
const BEAM_ARCHS = new Set(["STREAM_BEAM"]);
const DASH_ARCHS = new Set(["MULTI_DASH", "BURROW_AMBUSH", "SHADOW_BACKSTAB", "GRAB_SLAM"]);
const JAB_ARCHS = new Set(["FLURRY_COMBO", "UTURN_STRIKE"]);

/**
 * Classify any RELAY / PB324 move into its canonical brawler tactical role.
 */
export function classifyBrawlerRole(moveId, move, v2Archetype = null, { ultimate = false } = {}) {
  if (!move) return "JAB_POKE";
  if (ultimate || move.ultimate) return "SUPPORT_ULT";
  if (move.selfBuff || move.selfHeal || move.support || move.type === "BARRIER" || SUPPORT_ARCHS.has(v2Archetype)) {
    return "SUPPORT_ULT";
  }
  if (BEAM_ARCHS.has(v2Archetype) || move.type === "LANCE" || move.beam) {
    return "BEAM_SNIPE";
  }
  const dmg = move.damage ?? 0;
  if (HEAVY_ARCHS.has(v2Archetype) || move.type === "ZONE" || (move.type === "NOVA" && dmg >= 28) || dmg >= 38) {
    return "HEAVY_ZONE";
  }
  if (DASH_ARCHS.has(v2Archetype) || move.type === "LUNGE" || move.type === "BLINK") {
    if (JAB_ARCHS.has(v2Archetype) && dmg <= 24) return "JAB_POKE";
    return "DASH_STRIKE";
  }
  if (JAB_ARCHS.has(v2Archetype) || (move.energy ?? 0) <= 0 || (dmg > 0 && dmg <= 20)) {
    return "JAB_POKE";
  }
  return "SKILLSHOT";
}

function envelopeKey(role, move, ultimate) {
  if (role === "SUPPORT_ULT") return (ultimate || move?.ultimate) ? "ULTIMATE" : "SUPPORT";
  return role;
}

export function brawlerWhiffWindow(role, { ultimate = false } = {}) {
  const key = role === "SUPPORT_ULT" ? (ultimate ? "ULTIMATE" : "SUPPORT") : (role ?? "SKILLSHOT");
  return BRAWLER_ROLE_ENVELOPES[key]?.whiffWindow ?? 0.48;
}

/**
 * Runtime cast windup floor for RELAY offensive skills: lifts sub-human (<220 ms)
 * windups (e.g. 0.08-0.18 s) into a crisp 0.22-0.25 s telegraph window so players
 * can genuinely read, dash, guard-parry, or counter-hit every attack across all 326 moves,
 * while preserving fast chain links, second-slashes, support moves, and firstFrameRelease poses.
 */
export function brawlerCastWindup(move, rawWindup, { relayMode = false, linking = false, secondSlash = false } = {}) {
  if (!relayMode || linking || secondSlash || !move) return rawWindup;
  if (move.firstFrameRelease || move.instantRelease || move.selfBuff || move.selfHeal || move.support) return rawWindup;
  if ((move.energy ?? 0) <= 0 || (move.damage ?? 0) <= 0) return rawWindup;
  if (rawWindup > 0 && rawWindup < 0.22) {
    return round2(0.22 + (rawWindup / 0.22) * 0.03);
  }
  return rawWindup;
}

/**
 * Runtime projectile speed moderation for RELAY skillshots: gently tempers
 * ultra-fast bolts (>820 px/s) into dodgeable LoL/Battlerite skillshot bands
 * (700-820 px/s) while preserving beams, electro-ball variants, and air chains.
 */
export function brawlerProjectileSpeed(move, { relayMode = false, chainActive = false } = {}) {
  const raw = move?.speed ?? 0;
  if (!relayMode || raw <= 820) return raw;
  if (move.beam || move.type === "LANCE" || move.brawlerRole === "BEAM_SNIPE" || move.electroBall || move.keepRawSpeed || chainActive) {
    return raw;
  }
  const excess = clamp((raw - 820) / 1400, 0, 1);
  return Math.round(700 + excess * 120);
}

/**
 * Runtime lunge speed moderation for RELAY dash-strikes: compresses teleport-fast
 * lunges (1200-3200 px/s) into crisp, readable 840-980 px/s brawler gap-closers
 * so faster moves still outpace heavier ones without skipping reaction frames.
 */
export function brawlerLungeSpeed(move, { relayMode = false } = {}) {
  const raw = move?.speed ?? 0;
  if (!relayMode || raw <= 980) return raw;
  if (move.keepRawSpeed) return raw;
  const excess = clamp((raw - 980) / 2200, 0, 1);
  return Math.round(840 + excess * 140);
}

/**
 * Normalized front-loaded ease-out velocity multiplier over progress u in [0, 1].
 * Integral over [0, 1] is identically 1.000, so Dash and Lunge cover the exact
 * authored distance while exploding out of anticipation and braking cleanly.
 */
export function brawlerEaseOutVelocity(progress, frontLoad = 0.44) {
  const u = clamp(progress, 0, 1);
  const f = clamp(frontLoad, 0, 0.65);
  return (1 + f) - 2 * f * u;
}

/**
 * Perceptual screen-shake trauma curve across all 326 PB moves.
 * Because camera displacement scales with trauma^2, taking sqrt of normalized
 * pbShake keeps low/mid shake values readable instead of collapsing sub-pixel,
 * and ensures the 45 offensive moves with pbShake=0 still carry tiered impact weight.
 */
export function brawlerHitShake(pbShake, { critical = false, finisher = false, heavy = false, medium = false, light = false } = {}) {
  const tierFloor = (critical || finisher) ? 0.72 : heavy ? 0.54 : medium ? 0.36 : light ? 0.24 : 0;
  const raw = Number.isFinite(pbShake) && pbShake > 0 ? pbShake : 0;
  const mapped = raw > 0 ? Math.min(0.85, Math.sqrt(clamp(raw / 1.4, 0, 1)) * 0.68) : 0;
  return Math.max(tierFloor, mapped);
}

/**
 * Curated Full-Screen / Arena-Wide Signature Skills (Owner 2026-12-23:
 * 「招式距離就照你說的去做，只是還是可以有全屏技能」).
 * Preserves dramatic screen-spanning ultimates / waves while normalizing normal
 * melee & ranged cast distances to crisp, readable brawler tiers.
 */
export const BRAWLER_FULL_SCREEN_MOVES = Object.freeze({
  "pb-022": Object.freeze({ kind: "ZONE", range: 460, radius: 480 }), // 暴雪漩渦 (ICE Ultimate full-screen blizzard)
  "pb-190": Object.freeze({ kind: "NOVA", range: 620, radius: 620 }), // 暗夜衝擊波 (MOON full-screen shockwave, trimmed from 1260 off-map)
  "pb-264": Object.freeze({ kind: "NOVA", range: 560, radius: 560 })  // 毒泥浪 (MOON full-screen toxic tide)
});

const SNIPER_LONG_OVERRIDES = Object.freeze({
  "pb-004": 580, // 氣旋砲 (was 871)
  "pb-065": 620, // 烈焰巨砲 Ultimate LANCE (was 697)
  "pb-118": 580, // 預知念砸 Ultimate (was 680)
  "pb-138": 580, // 水砲巨轟 Ultimate (was 680)
  "pb-140": 580, // 狂嵐光砲 Ultimate (was 630)
  "pb-265": 580, // 狙擊水箭 Sniper specialist (was 680)
  "pb-276": 580  // 鋼鐵光束 Ultimate (was 630)
});

function mapBand(raw, rawMin, rawMax, outMin, outMax) {
  const span = Math.max(1, rawMax - rawMin);
  const u = clamp((raw - rawMin) / span, 0, 1);
  return Math.round(outMin + (outMax - outMin) * u);
}

/**
 * The tiers only ever shorten a move (Owner 2026-12-23: some moves reach too far). These moves already reached less than
 * their tier in the 3v3, so they keep that reach, in every mode.
 */
const KEPT_REACH = Object.freeze({
  "pb-006": 366, "pb-007": 215, "pb-009": 323, "pb-013": 559, "pb-020": 473, "pb-021": 258, "pb-029": 172, "pb-033": 366,
  "pb-037": 151, "pb-042": 258, "pb-051": 323, "pb-057": 258, "pb-062": 172, "pb-065": 516, "pb-069": 260, "pb-074": 409,
  "pb-075": 300, "pb-076": 237, "pb-083": 409, "pb-084": 269, "pb-091": 398, "pb-093": 237, "pb-094": 194, "pb-095": 237,
  "pb-096": 323, "pb-099": 247, "pb-100": 183, "pb-107": 516, "pb-109": 237, "pb-111": 290, "pb-115": 409, "pb-120": 344,
  "pb-131": 430, "pb-133": 245, "pb-137": 495, "pb-141": 409, "pb-154": 194, "pb-158": 344, "pb-160": 344, "pb-167": 215,
  "pb-169": 559, "pb-170": 280, "pb-171": 473, "pb-179": 344, "pb-181": 387, "pb-188": 344, "pb-194": 473, "pb-196": 323,
  "pb-199": 409, "pb-203": 258, "pb-210": 247, "pb-212": 280, "pb-223": 269, "pb-224": 366, "pb-230": 260, "pb-233": 323,
  "pb-234": 430, "pb-235": 366, "pb-236": 340, "pb-239": 237, "pb-252": 510, "pb-267": 409, "pb-272": 366, "pb-286": 301,
  "pb-293": 366, "pb-296": 430, "pb-297": 215, "pb-298": 215, "pb-299": 280, "pb-300": 301, "pb-304": 366, "pb-308": 323,
  "pb-317": 473, "pb-318": 473, "pb-319": 300, "pb-325": 300, "pb-326": 300
});

// How often a move may be used, from its reference: a rare one waits a little longer, a common one a little less.
const RARE_MOVES = new Set([
  "pb-004", "pb-009", "pb-027", "pb-035", "pb-037", "pb-042", "pb-046", "pb-076", "pb-082", "pb-087", "pb-093", "pb-107",
  "pb-124", "pb-127", "pb-139", "pb-169", "pb-229", "pb-235", "pb-238", "pb-249", "pb-253", "pb-256", "pb-278", "pb-281",
  "pb-283", "pb-293"
]);
const COMMON_MOVES = new Set([
  "pb-001", "pb-003", "pb-006", "pb-010", "pb-011", "pb-013", "pb-019", "pb-032", "pb-033", "pb-040", "pb-043", "pb-048",
  "pb-057", "pb-061", "pb-072", "pb-086", "pb-088", "pb-098", "pb-099", "pb-103", "pb-109", "pb-113", "pb-116", "pb-117",
  "pb-122", "pb-136", "pb-146", "pb-154", "pb-156", "pb-163", "pb-167", "pb-170", "pb-171", "pb-173", "pb-176", "pb-180",
  "pb-181", "pb-196", "pb-202", "pb-207", "pb-210", "pb-214", "pb-217", "pb-218", "pb-222", "pb-223", "pb-231", "pb-236",
  "pb-243", "pb-247", "pb-248", "pb-252", "pb-259", "pb-260", "pb-267", "pb-268", "pb-277", "pb-286", "pb-289", "pb-291",
  "pb-306", "pb-307", "pb-309", "pb-311", "pb-312", "pb-319"
]);

/**
 * The shortest cooldown of a skill that is both strong and far (Owner 2026-12-23: a move that hits hard from far away
 * waits longer). Up to 320 px, or under power 60, there is none. The base is what near moves of that power already wait
 * (60: 2.5 s, 80: 3.2 s, 100: 4.5 s, 120: 5.8 s); distance adds up to 60 % at 540 px, and nothing waits over 9 s for it.
 */
export function brawlerCooldownFloor(moveId, power, reach) {
  if (reach <= 320 || power < 60) return 0;
  const strength = Math.min(power, 120);
  const base = 2.5 + (strength - 60) * 0.035 + Math.max(0, strength - 80) * 0.03;
  const far = 1 + clamp((reach - 300) / 240, 0, 1) * 0.6;
  const use = RARE_MOVES.has(moveId) ? 1.1 : COMMON_MOVES.has(moveId) ? 0.9 : 1;
  return Math.min(9, Math.round(base * far * use * 10) / 10);
}

function reachOf(move) {
  if (move.type === "LUNGE") return (move.distance ?? 240) + 40;
  if (move.type === "BLINK") return (move.distance ?? 220) + 160;
  if (move.type === "NOVA" && !move.soundCone && !move.windCone) return (move.radius ?? 140) + 18;
  return move.range ?? 380;
}

/** Raises a skill's cooldown to its floor; never lowers one. Ultimates (TP and 12 s), support moves and harmless moves stay as they are. */
export function calibrateBrawlerCooldown(moveId, move, pb324 = null, { ultimate = false } = {}) {
  if (!move || ultimate || (move.damage ?? 0) <= 0 || move.support || !(pb324?.power > 0)) return move;
  const floor = brawlerCooldownFloor(moveId, pb324.power, reachOf(move));
  return (move.cooldown ?? 0) >= floor ? move : { ...move, cooldown: floor };
}

/**
 * Normalize cast distance / attack range / AoE radius across all 326 PB moves
 * into intentional footsies tiers (close melee 180-260, mid dash 280-360,
 * long charge 380-440, mid bolt 380-450, long bolt 480-560, sniper/beam up to 620)
 * while explicitly preserving curated Full-Screen skills (`BRAWLER_FULL_SCREEN_MOVES`).
 * Never mutates `windup`, `speed`, or `stagedTuning` object identity.
 */
function tierBrawlerRange(moveId, move, pb324 = null, { ultimate = false } = {}) {
  if (!move || !moveId || !String(moveId).startsWith("pb-")) return move;
  const meta = pb324 ?? move.pb324 ?? null;
  const isUlt = Boolean(ultimate || move.ultimate || meta?.ultimate);
  const reach = meta?.reach ?? "mid";
  const raw = Number.isFinite(meta?.range) && meta.range > 0 ? meta.range : (move.distance ?? move.range ?? 300);

  // 1. Curated Full-Screen signature skills
  const full = BRAWLER_FULL_SCREEN_MOVES[moveId];
  if (full) {
    return {
      ...move,
      range: full.range,
      radius: full.radius,
      fullScreen: true
    };
  }

  // 2. Preserve sound/wind cones (e.g. pb-177 Metal Sound = 490) and non-damaging self NOVAs
  if (move.soundCone || move.windCone) return move;
  if (move.type === "NOVA" && reach === "self" && (move.damage ?? 0) <= 0) return move;

  const next = { ...move };

  // 3. Dedicated sniper / ultimate beam reach overrides
  if (SNIPER_LONG_OVERRIDES[moveId] != null) {
    next.range = SNIPER_LONG_OVERRIDES[moveId];
    return next;
  }

  if (next.type === "LUNGE") {
    const baseDist = next.distance ?? raw;
    if (baseDist <= 40) return next; // Preserve stationary in-place strike
    let dist;
    if (reach === "close" || reach === "self") {
      dist = mapBand(raw, 130, 260, 180, 260);
    } else if (reach === "mid") {
      dist = mapBand(raw, 220, 440, isUlt ? 300 : 280, isUlt ? 380 : 360);
    } else {
      dist = mapBand(raw, 340, 560, isUlt ? 400 : 380, isUlt ? 460 : 440);
    }
    next.distance = dist;
    if (typeof next.range === "number" && next.range > dist + 40) next.range = dist + 40;
    return next;
  }

  if (next.type === "BLINK") {
    const dist = reach === "close" ? 320
      : reach === "mid" ? 380
      : Math.min(next.distance ?? 430, 430);
    next.distance = dist;
    next.range = dist;
    return next;
  }

  if (next.type === "LANCE") {
    next.range = mapBand(raw, 380, 620, isUlt ? 540 : 500, isUlt ? 620 : 580);
    return next;
  }

  if (next.type === "BOLT" || next.type === "SPREAD" || next.type === "WAVE") {
    if (reach === "self") {
      next.range = 420; // e.g. pb-180 Mirror Coat counter-beam (was 680)
    } else if (reach === "close") {
      next.range = mapBand(raw, 160, 260, 300, 360);
    } else if (reach === "mid") {
      next.range = mapBand(raw, 260, 440, isUlt ? 400 : 380, isUlt ? 480 : 450);
    } else {
      next.range = mapBand(raw, 380, 560, isUlt ? 520 : 480, isUlt ? 600 : 560);
    }
    return next;
  }

  if (next.type === "ZONE") {
    if (reach === "close") {
      next.range = mapBand(raw, 160, 260, 220, 320);
    } else if (reach === "self") {
      next.range = clamp(next.range ?? 360, 320, 400);
    } else if (reach === "mid") {
      next.range = mapBand(raw, 240, 400, isUlt ? 380 : 360, isUlt ? 480 : 440);
    } else {
      next.range = mapBand(raw, 380, 560, isUlt ? 480 : 460, isUlt ? 560 : 540);
    }
    if (typeof next.radius === "number" && next.radius > 0) {
      next.radius = Math.min(next.radius, isUlt ? 220 : 180);
    }
    return next;
  }

  if (next.type === "NOVA") {
    if (typeof next.radius === "number" && next.radius > 0) {
      next.radius = Math.min(next.radius, isUlt ? 300 : 240);
    }
    if (typeof next.range === "number" && (next.damage ?? 0) > 0) {
      next.range = Math.min(next.range, Math.max((next.radius ?? 145) + 40, 260));
    }
    return next;
  }

  return next;
}

/** The tier of a move, or the shorter reach it already had. */
export function calibrateBrawlerRange(moveId, move, pb324 = null, options = {}) {
  const next = tierBrawlerRange(moveId, move, pb324, options), kept = KEPT_REACH[moveId];
  if (!next || kept === undefined) return next;
  if (next.type === "LUNGE" || next.type === "BLINK") return { ...next, distance: kept };
  return next.type === "NOVA" ? { ...next, radius: kept } : { ...next, range: kept };
}

/**
 * Enrich a calibrated move with its canonical brawler tactical role,
 * normalized tiered cast range, and post-whiff punish window without overwriting
 * pinned V2 archetype expectations or per-move stagedTuning references.
 */
export function calibrateBrawlerMove(moveId, move, v2Archetype = null, { ultimate = false } = {}) {
  if (!move || (move.energy ?? 0) <= 0) return move;
  const role = classifyBrawlerRole(moveId, move, v2Archetype, { ultimate });
  const env = BRAWLER_ROLE_ENVELOPES[envelopeKey(role, move, ultimate)];
  const ranged = calibrateBrawlerRange(moveId, move, move.pb324 ?? null, { ultimate });
  const next = {
    ...ranged,
    brawlerRole: role,
    whiffWindow: env.whiffWindow
  };

  // Preserve staged per-move references verbatim (windup, recovery, speed, delay, cooldown).
  if (move.stagedTuning) return next;

  // For un-staged non-support moves, ensure ground ZONE delays give a readable dodge window
  // without breaking V2 archetype windup/recovery/speed contracts or walk-lock parity.
  if (next.type === "ZONE" && typeof next.delay === "number" && next.delay > 0 && !move.selfBuff && !move.selfHeal && !move.support) {
    const [dMin] = env.zoneDelay;
    if (next.delay < dMin) next.delay = round2(dMin);
  }

  return next;
}
