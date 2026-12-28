// Data Arena -- 326-Move x 192-Partner Sprite-Action & Procedural Motion Choreography Engine.
//
// Pairs EVERY partner's 8-direction hand-drawn arena clips (charge 10f, melee 13f, ranged 12f,
// special 12f -- 100% present across all 192 RELAY partners in chibi-pixel-20261123) with
// synchronized procedural motion (crouch, lean, lift, recoil, squash/stretch) using the exact
// phase-scrubbed `frontGesture` mechanism that makes the Chapter Bosses feel fluid and alive.
//
// Presentation only: never alters simulation damage, hitboxes, cooldowns, or timing.
import { PB324_BODY_NEEDS, pb324BodyTraits, pb324Move, pbMoveMatchTime } from "../../modes/dataArena/dataArenaPb324Catalog.js";
import { relayAnimPlan } from "../../modes/dataArena/dataArenaRelay.js";
import { reviewedDirection } from "../reviewedCharacterAnimation.js";
import { arenaMoveBlow } from "./dataArenaMoveBlows.js";
import { MOVE_SHOWS, moveShow, sampleShowBody } from "./dataArenaMoveVariants.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeOutCubic = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeInOut = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

export const CHOREOGRAPHY_ARCHETYPES = Object.freeze([
  "CANNON_SALVO",
  "COMBO_FLURRY",
  "HEAVY_SLAM",
  "RUSH_STRIKE",
  "RANGED_VOLLEY",
  "GRAND_SPECIAL",
  "TACTICAL_STANCE"
]);

export const BODY_MOTION_STYLES = Object.freeze([
  "CANNON",
  "WEAPON",
  "WINGED",
  "QUADRUPED",
  "HEAVY",
  "CUTE",
  "BIPED"
]);

const CANNON_BEAM_IDS = new Set([
  "pb-004", "pb-065", "pb-066", "pb-102", "pb-113", "pb-138", "pb-139",
  "pb-140", "pb-143", "pb-146", "pb-169", "pb-182", "pb-249", "pb-265",
  "pb-266", "pb-276", "pb-293", "pb-296", "pb-300", "pb-309", "pb-317",
  "pb-325", "pb-326"
]);

// Moves whose `stationaryPose: true` flag should still display an active firing/casting sprite clip
// via frontGesture instead of freezing on `idle` (e.g., #212 冰砲狼 firing 冰全彈發射).
export const UNLOCKED_STATIONARY_MOVES = new Set(["pb-325", "pb-326"]);

// Blows and throws whose power comes out of the ground, the air or a shadow, so the body stays where it is. They still
// are blows: the body winds up and strikes in its own drawing (Owner 2026-12-28), where it used to stand there idle.
// null: the release drawing the cue names; otherwise the one to show in its place.
export const ACTED_STANDING_MOVES = Object.freeze({
  "pb-046": null, "pb-064": null, "pb-123": null, "pb-133": "melee", "pb-191": "melee", "pb-202": null,
  "pb-209": null, "pb-238": null, "pb-246": null, "pb-247": null, "pb-289": null, "pb-291": null
});

const SHOT_TYPES = new Set(["BOLT", "SPREAD", "LANCE", "WAVE"]);
/** The release drawing a move shows: the cue's own, or the one its standing blow is acted with. */
export const standingRelease = (moveId, release) => ACTED_STANDING_MOVES[moveId] ?? release;

/** Does this standing move keep the body idle? A blow, a throw and a shot that names its own pose do not: every partner has them drawn. */
export const holdsIdle = (moveId, cue) => Boolean(cue?.stationaryPose) && !UNLOCKED_STATIONARY_MOVES.has(moveId) && !Object.hasOwn(ACTED_STANDING_MOVES, moveId)
  && !(cue.pose && SHOT_TYPES.has(pb324Move(moveId)?.type));

/** Extract numeric speciesIndex from either number or "species-NNN" / "relay-species-NNN". */
function speciesIndexOf(speciesIdOrIndex) {
  if (typeof speciesIdOrIndex === "number" && Number.isFinite(speciesIdOrIndex)) return Math.trunc(speciesIdOrIndex);
  const m = /(\d+)$/.exec(String(speciesIdOrIndex ?? ""));
  return m ? Number(m[1]) : null;
}

/**
 * Classify a partner's visual body motion style from its audited traits so every species moves
 * according to its real silhouette (cannons brace & kick back, winged partners hover-bob,
 * quadrupeds crouch-pounce, weapon wielders wind up wide & cleave, cute species pop-hop).
 */
export function resolveBodyMotionStyle(speciesIdOrIndex, explicitTraits = null) {
  const idx = speciesIndexOf(speciesIdOrIndex);
  const traits = explicitTraits ?? (idx != null ? pb324BodyTraits(idx) : null) ?? "";
  if (traits.includes("G")) return "CANNON";
  if (traits.includes("S")) return "WEAPON";
  if (traits.includes("W")) return "WINGED";
  if (traits.includes("D") || traits.includes("P")) return "HEAVY";
  if (!traits.includes("A") && traits.includes("L") && traits.includes("T")) return "QUADRUPED";
  if (traits === "" || traits === "L" || traits === "N" || traits === "TN") return "CUTE";
  return "BIPED";
}

/**
 * Classify any of the 326 PB moves into one of 7 rhythmic sprite-action choreography archetypes.
 */
export function resolveMoveChoreographyArchetype(moveId, { move = null, bodyStyle = "BIPED", ultimate = false } = {}) {
  const pb = move ?? (moveId ? pb324Move(moveId) : null);
  const arch = pb?.archetype ?? "";
  const type = pb?.type ?? "";
  const isUlt = Boolean(ultimate || pb?.ultimate);

  if (CANNON_BEAM_IDS.has(moveId) || arch === "STREAM_BEAM" || (bodyStyle === "CANNON" && (type === "BOLT" || type === "SPREAD" || type === "LANCE"))) {
    return "CANNON_SALVO";
  }
  if (arch === "SELF_BUFF" || arch === "PROTECT_COUNTER" || type === "BARRIER" || (pb && pb.power <= 0 && type === "NOVA")) {
    return "TACTICAL_STANCE";
  }
  if (arch === "FLURRY_COMBO" || (pb?.hitFeel?.multi ?? 1) >= 2 && type === "LUNGE") {
    return "COMBO_FLURRY";
  }
  if (arch === "GUARD_BREAK_SLAM" || arch === "LEAP_SLAM" || arch === "GRAB_SLAM") {
    return "HEAVY_SLAM";
  }
  if (type === "LUNGE" || type === "BLINK" || arch === "MULTI_DASH" || arch === "BURROW_AMBUSH" || arch === "SHADOW_BACKSTAB") {
    return "RUSH_STRIKE";
  }
  if (isUlt || type === "ZONE" || type === "NOVA" || arch === "METEOR_RAIN" || arch === "VORTEX_PULL" || arch === "TELEKINESIS_SLAM" || arch === "SHOCKWAVE_RING" || arch === "GROUND_SPIKES") {
    return "GRAND_SPECIAL";
  }
  return "RANGED_VOLLEY";
}

/**
 * The arena drops an action within a tenth of a second of its last blow, long before a show has brought the body home.
 * Returns the action a body should still act out: its own, or the one it had last while the show runs on. A body that is
 * struck, falls or walks off lets it go.
 */
export function actionToFinish(body, held, { speed = 0, stopped = false } = {}) {
  if (body.action?.moveId) return body.action;
  const shows = held && held.releasedAt != null ? MOVE_SHOWS[held.moveId] : null;
  if (!shows || stopped || !(body.hp > 0) || body.cast) return null;
  const busy = (body.playOut ?? 0) > 0 || (body.followThrough ?? 0) > 0 || Boolean(body.beam);
  return busy || (speed < 12 && (shows.kind === "rush" || shows.kind === "blink")) ? held : null;
}

/**
 * Is the shooting drawing on screen when this event's shot leaves the body? Only then does the shot start at the drawn
 * muzzle. An event is read before the body is sampled again, so its pose is worked out here; `shown` is the last sample.
 */
export function showsShooting(event, { body, time, speciesId, stagedCue = null, reducedMotion = false, shown = null } = {}) {
  if (!event?.moveId) return true;
  if (!pb324Move(event.moveId)) return relayAnimPlan(event.moveId, event.ultimate === true || event.type === "ULT_CAST")?.release === "ranged";
  const action = body?.action?.moveId === event.moveId ? body.action : null;
  if (!action) return shown === "ranged";
  const pose = samplePbMoveChoreography({ action: { ...action, releasedAt: action.releasedAt ?? time }, body, time, speciesId, stagedCue, reducedMotion })?.frontGesture?.pose;
  return (pose ?? stagedCue?.aimGesture?.pose ?? null) === "ranged";
}

/**
 * Compute per-archetype × per-species-style sprite pose (`frontGesture`) AND additive procedural
 * body motion deltas (`dx, dy, lift, scaleX, scaleY, tilt`) locked 1:1 to the active move clock.
 *
 * Returns `null` when no active PB move is playing (idle/walk/hurt/ko keep normal playback).
 */
export function samplePbMoveChoreography({
  action,
  body,
  time,
  speciesId,
  traits = null,
  stagedCue = null,
  comboBeat = null,
  tailPaced = false, // a long ending is told faster (3v3, not against a gatekeeper)
  reducedMotion = false
} = {}) {
  if (!action?.moveId || !Number.isFinite(time)) return null;
  const pb = pb324Move(action.moveId);
  if (!pb) return null;

  // Respect moves that intentionally freeze on an authored stationary pose (except unlocked cannon salvos!).
  if (holdsIdle(action.moveId, stagedCue) && (reducedMotion || !MOVE_SHOWS[action.moveId])) return null;

  const bodyStyle = resolveBodyMotionStyle(speciesId, traits);
  const archetype = resolveMoveChoreographyArchetype(action.moveId, { move: pb, bodyStyle, ultimate: action.ultimate });
  const plan = relayAnimPlan(action.moveId, Boolean(action.ultimate));
  const authoredPose = stagedCue?.pose ?? null;

  // Determine release clip ('melee' | 'ranged' | 'special') respecting stagedCue.pose first, then archetype.
  let releasePose = standingRelease(action.moveId, authoredPose?.release);
  if (!["melee", "ranged", "special"].includes(releasePose)) {
    if (archetype === "CANNON_SALVO" || archetype === "RANGED_VOLLEY") releasePose = "ranged";
    else if (archetype === "RUSH_STRIKE" || archetype === "COMBO_FLURRY" || archetype === "HEAVY_SLAM") releasePose = "melee";
    else if (archetype === "GRAND_SPECIAL" || archetype === "TACTICAL_STANCE") releasePose = "special";
    else releasePose = plan?.release ?? "ranged";
  }
  // Weapon/horn/claw melee moves always swing 'melee'; cannon salvos always brace in 'ranged'.
  const need = PB324_BODY_NEEDS[action.moveId];
  if (UNLOCKED_STATIONARY_MOVES.has(action.moveId)) releasePose = "ranged";
  else if (need === "S" && pb.type === "LUNGE") releasePose = "melee";
  // A contact move names its own blow (punch, kick, throw ...); the playback uses it when the partner has it drawn.
  const blow = releasePose === "melee" ? arenaMoveBlow(action.moveId) : null;

  const angle = body?.cast?.angle ?? body?.lunge?.angle ?? action.angle ?? ((body?.facing ?? 1) >= 0 ? 0 : Math.PI);
  const cosA = Math.cos(angle), sinA = Math.sin(angle);
  const dirSign = cosA >= 0 ? 1 : -1;
  const direction = reviewedDirection(cosA, sinA, (body?.facing ?? 1) >= 0 ? "R" : "L");

  // A move with several shows cuts this cast's own body action together from the same clips.
  const show = reducedMotion ? null : moveShow(action.moveId, body?.id, action.id);
  const acted = show && sampleShowBody(show, { action, time, speciesId, angle, anticipation: action.anticipation, body });
  if (acted) return { archetype, bodyStyle, motion: acted.motion, show: show.name,
    frontGesture: { actionId: action.id, pose: acted.pose, phase: acted.phase, direction: acted.direction, ...(blow ? { blow } : {}) } };

  const windupDur = Math.max(0.06, action.windup ?? pb.windup ?? 0.2);
  const recoveryDur = Math.max(0.18, action.recovery ?? pb.recovery ?? 0.28);
  const isWindup = action.releasedAt === null;

  // Compute synchronized sprite clip (`pose`, `phase` in 0..1) and procedural body polish.
  let pose = releasePose;
  let phase = 0;
  let dx = 0, dy = 0, lift = 0, scaleX = 1, scaleY = 1, tilt = 0;

  // Species-style amplitude scalars (subtle & readable; halved automatically if stagedCue already moves body).
  const procGain = stagedCue ? 0.35 : 1.0;
  const recoilGain = bodyStyle === "CANNON" ? 1.35 : bodyStyle === "HEAVY" ? 1.15 : 1.0;
  const leanGain = bodyStyle === "WEAPON" ? 1.25 : bodyStyle === "QUADRUPED" ? 1.15 : 1.0;
  const wingHover = bodyStyle === "WINGED" ? 12 : 0;
  const cutePop = bodyStyle === "CUTE" ? 13 : 0;

  if (isWindup) {
    const p = clamp(Math.max(action.anticipation ?? 0, (time - action.startedAt) / windupDur), 0, 1);
    const e = easeInOut(p);
    // Beat 1: Hand-drawn `charge` clip plays smoothly through EVERY windup (even fast <0.2s windups!).
    pose = authoredPose?.windup === "idle" ? "charge" : (authoredPose?.windup ?? "charge");
    if (!["charge", "melee", "ranged", "special"].includes(pose)) pose = "charge";
    const maxWindupPhase = archetype === "GRAND_SPECIAL" || archetype === "HEAVY_SLAM" ? 0.96
      : archetype === "CANNON_SALVO" ? 0.88 : 0.78;
    phase = reducedMotion ? 0.35 : clamp(e * maxWindupPhase, 0, 1);

    // Synchronized procedural anticipation (pull back, crouch/coil, wing hover lift)
    const pull = (archetype === "HEAVY_SLAM" ? -12 : archetype === "GRAND_SPECIAL" ? -11 : -8) * e * procGain;
    dx = cosA * pull;
    dy = sinA * pull * 0.5;
    lift = (wingHover + (archetype === "HEAVY_SLAM" ? 10 : archetype === "GRAND_SPECIAL" ? 6 : 0)) * e * procGain;
    const crouch = (bodyStyle === "QUADRUPED" ? 0.13 : bodyStyle === "HEAVY" ? 0.14 : 0.10) * e * procGain;
    scaleX = 1 + crouch * 0.85;
    scaleY = 1 - crouch;
    tilt = -dirSign * (archetype === "HEAVY_SLAM" ? 0.24 : 0.14) * e * leanGain * procGain;
  } else {
    const relAge = Math.max(0, time - action.releasedAt);
    const activeBeam = Boolean(body?.beam);
    const activeLunge = Boolean(body?.lunge);
    const salvoHold = UNLOCKED_STATIONARY_MOVES.has(action.moveId) ? 1.15 : 0;
    const holdDur = Math.max(recoveryDur, tailPaced ? pbMoveMatchTime(action.moveId, authoredPose?.holdKey ?? 0) : authoredPose?.holdKey ?? 0, salvoHold);
    const p = clamp(relAge / Math.max(0.18, holdDur), 0, 1);
    const snap = Math.exp(-relAge * 13);

    pose = releasePose;

    if (archetype === "CANNON_SALVO") {
      if (salvoHold > 0 && relAge < salvoHold) {
        // Rhythmic 4-wave cannon salvo recoil (230ms per wave): oscillates firing key 0.24..0.56!
        const waveCycle = (relAge % 0.23) / 0.23;
        const kick = Math.exp(-waveCycle * 5.5);
        phase = reducedMotion ? 0.36 : clamp(0.26 + (1 - kick) * 0.28, 0.22, 0.58);
        dx = -cosA * 7.5 * kick * recoilGain * procGain;
        dy = -sinA * 4.0 * kick * recoilGain * procGain;
        scaleX = 1 - 0.06 * kick * procGain;
        scaleY = 1 + 0.05 * kick * procGain;
        tilt = -dirSign * 0.12 * kick * recoilGain * procGain;
      } else if (activeBeam) {
        // Sustained laser/beam: hold aimed firing key with high-frequency energy tremor.
        const tremor = reducedMotion ? 0 : Math.sin(relAge * 42) * 0.05;
        phase = clamp(0.36 + tremor, 0.25, 0.52);
        dx = -cosA * (6 + (reducedMotion ? 0 : Math.sin(relAge * 68) * 1.8)) * recoilGain * procGain;
        dy = -sinA * 3.2 * recoilGain * procGain;
        tilt = -dirSign * 0.10 * recoilGain * procGain;
      } else {
        // Cannon blast + crisp recoil kickback -> settle
        phase = reducedMotion ? 0.40 : clamp(0.24 + easeOutCubic(p) * 0.74, 0.22, 0.98);
        const kick = Math.sin(Math.PI * clamp(p * 1.3, 0, 1)) * 9 * recoilGain * procGain;
        dx = -cosA * kick;
        dy = -sinA * kick * 0.5;
        scaleX = 1 + 0.10 * snap * procGain;
        scaleY = 1 - 0.08 * snap * procGain;
        tilt = -dirSign * 0.16 * Math.sin(Math.PI * p) * recoilGain * procGain;
      }
    } else if (archetype === "COMBO_FLURRY") {
      // Multi-hit flurry: re-pulse active strike arc on every combo beat!
      const beatAge = comboBeat && comboBeat.actionId === action.id ? Math.max(0, time - comboBeat.t) : relAge;
      const beatIdx = comboBeat?.hitIndex ?? Math.floor(relAge / 0.16);
      const beatP = clamp(beatAge / 0.18, 0, 1);
      const isFinal = Boolean(comboBeat?.final);
      const startKey = isFinal ? 0.34 : (beatIdx % 2 === 0 ? 0.22 : 0.32);
      const endKey = isFinal ? 0.96 : 0.72;
      phase = reducedMotion ? 0.45 : clamp(startKey + easeOutCubic(beatP) * (endKey - startKey), 0.2, 0.98);
      const jab = Math.sin(Math.PI * beatP) * (isFinal ? 13 : 8) * procGain;
      dx = cosA * jab;
      dy = sinA * jab * 0.55;
      tilt = dirSign * (isFinal ? 0.28 : 0.18) * Math.sin(Math.PI * beatP) * leanGain * procGain;
      scaleX = 1 + 0.12 * Math.exp(-beatAge * 18) * procGain;
      scaleY = 1 - 0.10 * Math.exp(-beatAge * 18) * procGain;
    } else if (archetype === "HEAVY_SLAM") {
      if (activeLunge) {
        // Mid-leap overhead hold before impact
        phase = reducedMotion ? 0.25 : clamp(0.16 + p * 0.18, 0.14, 0.34);
        lift = Math.sin(Math.PI * clamp(p, 0, 1)) * (26 + wingHover) * procGain;
        tilt = -dirSign * 0.16 * leanGain * procGain;
      } else {
        // Crushing smash follow-through
        phase = reducedMotion ? 0.55 : clamp(0.34 + easeOutCubic(p) * 0.64, 0.32, 0.98);
        const smash = Math.exp(-relAge * 11);
        dx = cosA * 10 * smash * procGain;
        dy = sinA * 6 * smash * procGain;
        scaleX = 1 + 0.18 * smash * procGain;
        scaleY = 1 - 0.16 * smash * procGain;
        tilt = dirSign * 0.32 * smash * leanGain * procGain;
      }
    } else if (archetype === "RUSH_STRIKE") {
      if (activeLunge) {
        // Coiled strike-ready frame through dash travel
        phase = reducedMotion ? 0.24 : clamp(0.18 + Math.min(0.14, relAge * 0.6), 0.18, 0.32);
        tilt = dirSign * 0.22 * leanGain * procGain;
        scaleX = 1 + 0.10 * procGain;
        scaleY = 1 - 0.08 * procGain;
      } else {
        // Full swing through contact -> crisp recovery
        phase = reducedMotion ? 0.50 : clamp(0.28 + easeOutCubic(p) * 0.70, 0.26, 0.98);
        const arc = Math.sin(Math.PI * p);
        dx = cosA * 9 * arc * procGain;
        dy = sinA * 5 * arc * procGain;
        tilt = dirSign * 0.26 * arc * leanGain * procGain;
        scaleX = 1 + 0.14 * snap * procGain;
        scaleY = 1 - 0.11 * snap * procGain;
      }
    } else if (archetype === "GRAND_SPECIAL") {
      // Dramatic hold at special peak (0.38..0.55) before easing to 0.98
      const peakPhase = p < 0.45 ? 0.18 + easeOutCubic(p / 0.45) * 0.34 : 0.52 + ((p - 0.45) / 0.55) * 0.46;
      phase = reducedMotion ? 0.48 : clamp(peakPhase, 0.16, 0.98);
      const swell = Math.sin(Math.PI * p);
      lift = (wingHover + cutePop + 10) * swell * procGain;
      scaleX = 1 + 0.12 * snap * procGain;
      scaleY = 1 + 0.12 * swell * procGain;
      tilt = dirSign * 0.14 * swell * procGain;
    } else if (archetype === "TACTICAL_STANCE") {
      phase = reducedMotion ? 0.42 : clamp(0.20 + easeOutCubic(p) * 0.72, 0.18, 0.94);
      const pulse = Math.sin(Math.PI * p);
      lift = (wingHover * 0.6 + cutePop * 0.7) * pulse * procGain;
      scaleX = 1 + 0.07 * pulse * procGain;
      scaleY = 1 + 0.08 * pulse * procGain;
    } else {
      // RANGED_VOLLEY: crisp release snap + follow-through
      phase = reducedMotion ? 0.42 : clamp(0.22 + easeOutCubic(p) * 0.74, 0.20, 0.96);
      const thrust = (12 * snap - 5 * Math.sin(Math.PI * p)) * procGain;
      dx = cosA * thrust;
      dy = sinA * thrust * 0.5;
      lift = (wingHover * 0.5 + cutePop) * Math.sin(Math.PI * p) * procGain;
      scaleX = 1 + 0.12 * snap * procGain;
      scaleY = 1 - 0.09 * snap * procGain;
      tilt = dirSign * 0.18 * snap * leanGain * procGain;
    }
  }

  return {
    archetype,
    bodyStyle,
    frontGesture: {
      actionId: action.id,
      pose,
      phase: clamp(phase, 0, 1),
      direction,
      ...(blow ? { blow } : {})
    },
    motion: { dx, dy, lift, scaleX, scaleY, tilt }
  };
}
