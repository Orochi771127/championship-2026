// The 3v3 fight's own sounds beside the 326 moves (Owner approved them by ear, 2026-12-24): guard, dash, clash,
// swap, burst, ultimate call, warnings, knock-outs, ailments and element reactions.
//
// One event of the rules is one sound. A sound whose file is not here in time leaves the moment to the engine's
// older voice (the caller's fallback), so nothing goes silent. Bosses' own strikes and the auto battle are not here.
import { createGameSfxSampleBank } from "../gameSfxSampleBank.js";

const ROOT = "assets/production/original-fight-sfx-r3/";
// The bank of one fight goes with the fight and never holds more than this. A fight asks for about as much (48 kHz
// stereo is 0.37 MB a second); what is unused for longest leaves first and comes back from the browser's own cache.
// 15 MB since the power moves are ordinary ones (2026-12-28), 16 since a switch has its own sounds (2026-12-29): below that it fetched some twice.
export const FIGHT_SFX_CACHE_BYTES = 16 * 1024 * 1024;
const MAX_VOICES = 12;
const GAIN = 0.7;

/** name: [takes on disk, takes used in one fight, seconds before it may sound again]. */
export const FIGHT_SOUNDS = Object.freeze({
  // Guard and dodge.
  guard: [3, 3, 0.08], block: [4, 4, 0.08], parry: [3, 2, 0.08], guardbreak: [3, 1, 0.08], riposte: [3, 2, 0.08], dash: [4, 4, 0.075], perfect: [3, 2, 0.08],
  // Bodies and walls.
  clash: [3, 2, 0.08], wallslam: [3, 2, 0.08], wallbreak: [3, 1, 0.08], chain2: [2, 2, 0.08], chain3: [2, 2, 0.08], chain4: [2, 2, 0.08], ko: [3, 1, 0.08], down: [2, 1, 0.08],
  // Swap, burst, second-tier burst.
  recall: [3, 1, 0.08], slowin: [2, 1, 0.3], perfectswitch: [3, 1, 0.08], chargebreak: [3, 1, 0.08],
  throwin: [3, 2, 0.08], landin: [3, 2, 0.15], rivalnew: [2, 1, 0.08], choose: [2, 1, 0.08], burstready: [2, 1, 0.08], burstgo: [2, 1, 0.08], burstfoe: [2, 1, 0.08], burstboom: [2, 1, 0.08],
  halo1: [1, 1, 0.05], halo2: [1, 1, 0.05], halo3: [1, 1, 0.05], halo4: [1, 1, 0.05], halo5: [1, 1, 0.05], pillar: [1, 1, 0.08],
  // Calls.
  ready: [2, 1, 0.08], ultimate: [3, 2, 0.08], ultimatefoe: [3, 2, 0.08], fight: [2, 1, 0.08], warn: [2, 1, 0.4], sudden: [1, 1, 0.08], refused: [3, 2, 0.08], pickup: [3, 2, 0.08], cheer: [4, 1, 1.2],
  // Ailments: heard often, so short and soft.
  burn: [3, 3, 0.35], poison: [3, 2, 0.18], paralyze: [4, 4, 0.14], sleep: [2, 1, 0.2], freeze: [3, 2, 0.12], root: [3, 2, 0.12], slow: [4, 4, 1.6], wake: [3, 1, 0.08],
  // Field and element reactions.
  boom: [3, 1, 0.08], shock: [3, 1, 0.08], steam: [3, 2, 0.08], twister: [3, 1, 0.08], icecrack: [3, 1, 0.08], splash: [3, 1, 0.08]
});

/** Loaded behind the start, most needed first. The burst's own come when a burst is near, the rest when first asked for. */
export const FIGHT_START_KEYS = Object.freeze(["fight", "dash", "chain2", "slow", "ultimate", "ultimatefoe", "guard", "block", "burn", "paralyze", "perfect", "chain3", "cheer",
  "ready", "recall", "slowin", "perfectswitch", "chargebreak", "throwin", "landin", "clash", "ko", "down", "choose", "rivalnew", "pickup", "refused", "warn", "wallslam", "chain4", "burstready", "parry", "poison", "freeze", "steam"]);
/** The second tier's own beats: they follow the shell, more than a second after the burst begins. */
export const FIGHT_HALO_KEYS = Object.freeze(["halo1", "halo2", "halo3", "halo4", "halo5", "pillar"]);

/** What an element reaction sounds like; every kind not named here is steam. */
const REACTIONS = Object.freeze({
  TOXIC_BLAST: "boom", POISON_IGNITE: "boom", WILDFIRE_IGNITE: "boom", WOOD_BURN: "boom", ECLIPSE_BURST: "boom",
  FLASH_FREEZE: "freeze", SHATTER_CRIT: "freeze", WATER_FREEZE: "freeze", TOXIC_FROST: "freeze",
  ELECTRO_CHARGE: "shock", CONDUCT: "shock", WATER_ELECTRIFY: "shock",
  ICE_TORNADO: "twister", FIRE_TORNADO: "twister", STEAM_TORNADO: "twister", STORM_TORNADO: "twister", MOON_TORNADO: "twister", FIRE_FAN: "twister", POISON_SPREAD: "twister",
  OVERGROW: "root", VINE_SHRED: "root", ROOT_CRACK: "root", MUD_BOG: "splash", WAKE_SLAP: "wake", WALL_SHATTER: "wallbreak"
});
const AILMENTS = Object.freeze({ SLEEP: "sleep", POISON: "poison", PARALYZE: "paralyze", FREEZE: "freeze", ROOT: "root", BURN: "burn", SLOW: "slow" });
const EVENTS = Object.freeze({
  GUARD_START: "guard", GUARD_BLOCK: "block", GUARD_PARRY: "parry", GUARD_BROKEN: "guardbreak", DECOY_BREAK: "guardbreak", COUNTER_RIPOSTE: "riposte",
  DASH: "dash", PERFECT_DODGE: "perfect", RELAY_PERFECT_SWITCH: "perfectswitch", WALL_SLAM: "wallslam", SLAM: "wallslam", WALL_SHATTER: "wallbreak",
  RIVAL_KO: "ko", PLAYER_DOWN: "down", RELAY_RECALL: "recall", RELAY_SWITCH: "landin", RELAY_TAG_BURST: "wallslam", RELAY_ARRIVE: "throwin", RELAY_LANDED: "landin", CHARGE_BREAK: "chargebreak", RELAY_RIVAL: "rivalnew", RELAY_CHOOSE: "choose",
  ULT_READY: "ready", SUPER_CORE_ACTIVE: "ready", ROUND_START: "fight", TRI_LINK_RUSH: "fight", SUDDEN_DEATH: "sudden",
  ARENA_WARNING: "warn", SUPER_CORE_WARNING: "warn", ROUND_INTRO: "warn", STAGE_MECHANIC: "warn", TACTICAL_REFUSED: "refused", CAST_REFUSED: "refused",
  PICKUP: "pickup", ENERGY_ORB_PICKUP: "pickup", ARENA_CLAIM: "pickup", CHEER: "cheer", CROWD: "cheer",
  PARALYZE_TWITCH: "paralyze", FIRE_IGNITE: "burn", FIRE_OUT: "splash", FELL_IN_WATER: "splash", ICE_CRACK_WARN: "icecrack"
});
// A call to the player comes from the middle; everything else from where it happens.
const CENTRED = new Set(["ready", "choose", "sudden", "fight", "warn", "rivalnew", "cheer", "refused", "burstready"]);

/** The sound of an event of the rules, or null. */
export function fightSoundOf(event) {
  switch (event?.type) {
    case "CHAIN": return `chain${Math.max(2, Math.min(4, Math.floor(event.count ?? 2)))}`;
    case "ULT_CAST": return event.team === "player" ? "ultimate" : "ultimatefoe";
    case "BURST_READY": return event.side === "player" ? "burstready" : null;
    case "BURST": return event.side === "player" ? "burstgo" : "burstfoe";
    case "STATUS": return AILMENTS[event.status] ?? null;
    // Moves that met in the air: steam while water holds fire and when it bursts, fire where leaves burn.
    // Ice hisses when the flame touches it and splashes when it is water; lightning in a jet crackles once, at its end.
    case "REACTION":
      if (event.kind === "LEAF_BURN") return event.whole ? "boom" : "burn";
      if (event.kind === "NUMB") return "paralyze";
      if (event.kind === "CONDUCT") return null;
      if (event.kind === "SHATTER") return "wallbreak";
      if (event.kind === "FREEZE" || event.kind === "FROZEN") return "freeze";
      if (event.kind === "CHARGED") return "shock";
      if (event.kind === "GROUNDED") return event.held ? null : event.basic ? "paralyze" : "shock"; // it cracks into the stone
      if (event.kind === "BLOWN") return event.wet ? "splash" : event.whole || !(event.burstIndex % 3) ? "twister" : null;
      if (event.kind === "FANNED") return "burn";
      if (event.kind === "SEIZED" || event.kind === "DROPPED") return null; // the hush before it comes back
      if (event.kind === "RETURNED") return event.order ? null : "riposte";
      if (event.kind === "DRINK") return "root";
      return event.melt && event.kind !== "DUEL_START" ? "splash" : "steam";
    case "CLASH": return event.kind === "STEAM_CLASH" ? "steam" : "clash";
    case "STATUS_REACT": case "SURFACE_REACT": case "WALL_REACT": case "ZONE_TRANSFORM": return REACTIONS[event.kind] ?? "steam";
    default: return EVENTS[event?.type] ?? null;
  }
}
/** The scene's own beats: a thrown partner and its landing, the burst shell, the second tier's five hoops and pillar. */
export function sceneSoundOf(cue) {
  if (cue === "surge") return "throwin";
  if (cue === "capture") return "landin";
  if (cue === "burst") return "burstboom";
  if (cue === "haloPillar") return "pillar";
  const hoop = /^haloRing([0-4])$/.exec(cue ?? "");
  return hoop ? `halo${Number(hoop[1]) + 1}` : null;
}

const pathOf = (name, take = 0) => `${ROOT}${name}_${"abcd"[take]}.mp3`;
/** Which takes this fight uses: they stay in the cache together, and the next fight draws others. */
export function drawFightTakes(random = Math.random) {
  const drawn = new Map();
  for (const [name, [onDisk, used]] of Object.entries(FIGHT_SOUNDS)) {
    const first = Math.min(onDisk - 1, Math.floor(random() * onDisk));
    drawn.set(name, Object.freeze(Array.from({ length: used }, (_, i) => pathOf(name, (first + i) % onDisk))));
  }
  return drawn;
}

export function createFightSounds({ output, bank = null, random = Math.random } = {}) {
  if (!output?.context) return null;
  const drawn = drawFightTakes(random), byFirst = new Map([...drawn.values()].map((paths) => [paths[0], paths]));
  const sounds = bank ?? createGameSfxSampleBank({ cacheBytes: FIGHT_SFX_CACHE_BYTES, resolvePath: (_group, name) => drawn.get(name)?.[0] ?? null, takesOf: (path) => byFirst.get(path) });
  const voices = new Map(), last = new Map(), stats = { played: 0, missed: 0 };
  let hushed = false;
  const clock = () => Number(output.context.currentTime) || 0;
  const cut = (...names) => { for (const [handle, name] of voices) if (names.includes(name)) handle.stop({ fade: 0.06 }); };
  const prime = (names) => Promise.all(names.map((name) => sounds.primeSample("fight", name, output)));

  /** True: this moment has its sound (or had it just now). False: the caller's older voice answers. `fallback` is
   *  that voice for a file that is on its way and comes too late. */
  function play(name, { pan = 0, gain = 1, fallback = null } = {}) {
    const row = Object.hasOwn(FIGHT_SOUNDS, name) ? FIGHT_SOUNDS[name] : null;
    if (!row) return false;
    const now = clock(), context = output.context;
    if (hushed || voices.size >= MAX_VOICES || now - (last.get(name) ?? -10) < row[2]) return true;
    // Its file is still on the way for the ask before this one: both would start in the same instant.
    if (sounds.isReady?.(context, "fight", name) === false && [...voices.values()].includes(name)) return true;
    const side = CENTRED.has(name) ? 0 : Math.max(-0.48, Math.min(0.48, Number(pan) || 0));
    let panner = null;
    if (Math.abs(side) > 0.02 && typeof context.createStereoPanner === "function") {
      panner = context.createStereoPanner();
      panner.pan.value = side;
      panner.connect(output.destination);
    }
    // The shell opens however fast the fight is shown: the wrap before it does not run on under the blast.
    if (name === "burstboom") cut("burstgo", "burstfoe");
    let handle = null, over = false;
    handle = sounds.play("fight", name, output, {
      // Many voices at once: each steps back a little, as the moves' own do.
      gain: GAIN * gain / Math.sqrt(1 + 0.18 * voices.size), destination: panner ?? output.destination, late: true,
      onStop() { over = true; voices.delete(handle); panner?.disconnect?.(); },
      onMiss() { stats.missed += 1; if (!hushed) fallback?.(); }
    });
    if (!handle) { panner?.disconnect?.(); stats.missed += 1; return false; }
    last.set(name, now);
    if (!over) voices.set(handle, name);
    stats.played += 1;
    return true;
  }

  function stop() {
    for (const handle of [...voices.keys()]) handle.stop();
    voices.clear();
  }
  return Object.freeze({
    /** Load the first take of what every fight asks for. */
    prime: () => prime(FIGHT_START_KEYS),
    play,
    /** The sound of a rule's event at its place on the field. */
    answer(event, pan = 0, fallback = null) {
      const name = fightSoundOf(event);
      if (!name) return false;
      if (event.type === "BURST_READY") void prime(["burstgo", "burstboom"]);
      if (event.type === "BURST") void prime(["burstboom", ...(event.tier === 2 ? FIGHT_HALO_KEYS : [])]);
      return play(name, { pan, fallback, gain: event.type === "PARALYZE_TWITCH" ? 0.7 : 1 });
    },
    /** The rival is about to burst: its sound has to be here on the beat. */
    rivalBurstNear: () => void prime(["burstfoe", "burstboom"]),
    hush(on) { if (on && !hushed) stop(); hushed = Boolean(on); },
    stop,
    getDiagnostics: () => ({ ...stats, voices: voices.size })
  });
}
