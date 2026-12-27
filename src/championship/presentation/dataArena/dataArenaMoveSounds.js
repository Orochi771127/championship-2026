// The 326 PB moves' own sounds (Owner approved them by ear, 2026-12-23): wind-up, travel, one sound for every blow.
//
// A sound answers the rule's own event, never a clock: the picture holds for a moment on every hit, so a fixed
// time would drift. Only a blow that the rules do not count but the picture shows follows the counted blow before
// it by its drawn distance. Each call answers false when it has nothing loaded; the caller then plays the engine's voice.
import { createGameSfxSampleBank } from "../gameSfxSampleBank.js";
import { MOVE_SOUNDS } from "./dataArenaMoveSoundTable.js";
import { basicSoundOf } from "./dataArenaBasicSounds.js";
import { battleMoveSound, battleSoundPath } from "../battleFx/battleMoveSounds.js";
import { ownSpecialRecord } from "../../modes/dataArena/dataArenaSignature.js";

const ROOT = "assets/production/original-move-sfx-r3/";
// The bank of one fight; it goes with the fight. Two takes of everything the two partners on the field can
// play are about 15 MB, very seldom more than 23 (48 kHz stereo is about 0.37 MB a second). Phones end a page that grows.
export const MOVE_SFX_CACHE_BYTES = 23 * 1024 * 1024;
// Two contacts of one cast closer than this are one blow (several bodies, or a hit and its burst).
const SAME_BLOW_SECONDS = 0.07;
const MAX_VOICES = 14;
const KEEP_CASTS = 24;
const GAIN = 0.7;
// A basic attack is over before the next one: the longest of the borrowed blows rings for more than a second.
const BASIC_TAIL_SECONDS = 0.5;
// Its wind-up and travel stay under the blow, also where the borrowed blow is a quiet one. dB.
const BASIC_LEAD_TRIM = -4;
// The stroke of the approved wing moves, for a winged fighter that leaves or meets the ground.
const WING_STROKE = "cast/wind-wing-20";

const pathOf = (key, take = 0) => key.startsWith("a/") ? battleSoundPath(key, take) : `${ROOT}${key}_${"abc"[take]}.mp3`;
// A partner's own special sounds as in the normal battle: from this mode's set ("m/...") or from that battle's ("a/...").
const SPECIAL_EXTRA_BLOWS = 3, SPECIAL_BLOW_GAP = 10 / 60; // of many hits: the smaller blows its show plays after the first
const specialSound = (moveId) => { const record = ownSpecialRecord(moveId); return record === null ? null : battleMoveSound(record); };
const specialKey = (key) => key.replace(/^m\//, "");
/** Two of the three takes for one fight, so that they stay in the cache together; the second one changes from fight to fight. */
export function fightTakes(random = Math.random) {
  const chosen = new Map();
  return (path) => {
    if (!chosen.has(path)) chosen.set(path, Object.freeze([path, path.replace(/_a\.mp3$/, random() < 0.5 || path.includes("/original-auto-sfx-r3/") ? "_b.mp3" : "_c.mp3")]));
    return chosen.get(path);
  };
}

/** The files of a move, most needed first. */
export function moveSoundKeys(moveId) {
  const special = specialSound(moveId);
  if (special) return [...new Set([special.hit, special.cast])].map(specialKey);
  const row = Object.hasOwn(MOVE_SOUNDS, moveId) ? MOVE_SOUNDS[moveId] : null;
  if (!row) return [];
  const blows = row.strikes.length;
  return [
    blows ? `hit/${moveId}` : `main/${moveId}`,
    ...(blows > 1 ? [`last/${moveId}`] : []),
    `cast/${row.cast}`,
    ...(row.fly ? [`fly/${row.fly}`] : []),
    ...(row.fall ? [`land/${row.weight}`] : [])
  ];
}

/** The files of a basic attack of a fighter of this element, most needed first. */
export function basicSoundKeys(moveId, element) {
  const basic = basicSoundOf(moveId, element);
  if (!basic) return [];
  const row = MOVE_SOUNDS[basic[0]];
  return [`hit/${basic[0]}`, `cast/${row.cast}`, ...(row.fly ? [`fly/${row.fly}`] : [])];
}

export function createMoveSounds({ output, bank = null } = {}) {
  if (!output?.context) return null;
  const sounds = bank ?? createGameSfxSampleBank({ cacheBytes: MOVE_SFX_CACHE_BYTES, resolvePath: (_group, key) => pathOf(key), takesOf: fightTakes() });
  const casts = new Map();
  const voices = new Set();
  const stats = { cast: 0, travel: 0, blow: 0, support: 0, land: 0, missed: 0 };
  let supportAt = -10, spokeAt = -10;
  // Hushed: a scene that wants silence. Pace: how fast the fight is shown (a replay or a watched fight at 2x).
  let hushed = false, pace = 1, fielded = [];

  const ready = (key) => sounds.isReady(output.context, "moves", key);
  const clock = () => Number(output.context.currentTime) || 0;
  const rowOf = (moveId) => (moveId != null && Object.hasOwn(MOVE_SOUNDS, moveId) ? MOVE_SOUNDS[moveId] : null);
  function stateOf(moveId, actionId) {
    const key = actionId ?? moveId;
    let state = casts.get(key);
    if (!state || state.moveId !== moveId) {
      state = { moveId, basic: null, wind: null, fly: null, released: false, counted: 0, at: -10, done: false };
      casts.set(key, state);
      if (casts.size > KEEP_CASTS) casts.delete(casts.keys().next().value);
    }
    return state;
  }

  function start(key, { pan = 0, gain = 1, delay = 0, from = 0 } = {}) {
    if (hushed || voices.size >= MAX_VOICES) return null;
    const context = output.context;
    const side = Math.max(-0.55, Math.min(0.55, Number(pan) || 0));
    let panner = null;
    if (Math.abs(side) > 0.02 && typeof context.createStereoPanner === "function") {
      panner = context.createStereoPanner();
      panner.pan.value = side;
      panner.connect(output.destination);
    }
    // Many voices at once: each steps back a little, so a crowd of blows is not one wall of noise.
    const duck = 1 / Math.sqrt(1 + 0.18 * voices.size);
    let handle = null;
    handle = sounds.play("moves", key, output, {
      gain: GAIN * gain * duck, delay: delay / pace, from, destination: panner ?? output.destination,
      onStop() { voices.delete(handle); panner?.disconnect?.(); }
    });
    if (handle) voices.add(handle);
    else { panner?.disconnect?.(); stats.missed += 1; }
    return handle;
  }

  /** One part of a basic attack: at its own level, and cut short, for the next one follows in half a second. */
  function light(key, trim, { gain = 1, last = BASIC_TAIL_SECONDS, ...options }) {
    const handle = start(key, { ...options, gain: gain * 10 ** (trim / 20) });
    handle?.stop({ after: (options.delay ?? 0) / pace + last, fade: 0.12 });
    return handle;
  }

  /** The closing blow falls back to the plain one while its own file is on its way. */
  function strike(closing, moveId, options) {
    const own = closing && ready(`last/${moveId}`);
    if (closing && !own) void sounds.primeSample("moves", `last/${moveId}`, output);
    return start(`${own ? "last" : "hit"}/${moveId}`, options);
  }

  return Object.freeze({
    /** Load the first take of everything these moves ([basic attack, element] for the light ones) can ask for; the other takes follow once a sound was used. */
    prime(moveIds) {
      const lists = [...new Set(moveIds)].map((id) => (Array.isArray(id) ? basicSoundKeys(...id) : moveSoundKeys(id)));
      const keys = new Set();
      for (let i = 0; i < 5; i += 1) for (const list of lists) if (list[i]) keys.add(list[i]);
      return Promise.all([...keys].filter((key) => !ready(key)).map((key) => sounds.primeSample("moves", key, output)));
    },
    /** `basics`: their two [basic attack, element]. Only the moves of the two on the field are kept decoded; a switch, a new form or the next rival loads theirs. */
    primeField(state, basics = []) {
      const kits = [state?.player?.kit, (state?.rivals?.find((rival) => rival.active) ?? state?.rivals?.[0])?.kit];
      const now = [...kits, ...basics.flat()];
      if (now.length === fielded.length && now.every((one, i) => one === fielded[i])) return;
      fielded = now;
      void sounds.primeSample("moves", WING_STROKE, output);
      void this.prime([...kits.flatMap((kit) => [...(kit?.moves ?? []), kit?.ultimate]).filter(Boolean), ...basics]);
    },
    /** True for a move that has its own sounds and whose main sound is here; for a basic attack, when one of those just thrown has. */
    covers(moveId) {
      if (rowOf(moveId) || specialSound(moveId)) return ready(moveSoundKeys(moveId)[0]);
      return [...casts.values()].some((state) => state.moveId === moveId && state.basic && ready(`hit/${state.basic[0]}`));
    },
    isSupport: (moveId) => rowOf(moveId)?.strikes.length === 0,
    setPace(value) { pace = Number(value) > 0 ? Number(value) : 1; },
    hush(on) { if (on && !hushed) this.stop(); hushed = Boolean(on); },
    wing: ({ pan = 0 } = {}) => ready(WING_STROKE) && Boolean(light(WING_STROKE, -5, { pan })),
    /** A support move has just sounded: the events it sets off (weather, a decoy, a stance) stay quiet. */
    supportNow: () => clock() - supportAt < 0.12,
    /** Any move with its own sounds has just gone out or struck: the weather it brings adds nothing. */
    spokeNow: () => clock() - spokeAt < 0.12,
    /** The wind-up: it ends on the release, whatever the length of this cast. */
    cast({ moveId, actionId, windup = 0.2, pan = 0, element = null }) {
      const basic = basicSoundOf(moveId, element);
      if (basic) {
        casts.delete(actionId ?? moveId);
        void this.prime([[moveId, element]]);
        // Its blow is not here yet: the engine answers for the whole attack.
        if (!ready(`hit/${basic[0]}`)) return false;
        const state = stateOf(moveId, actionId), { cast, lead } = MOVE_SOUNDS[basic[0]];
        state.basic = basic;
        state.wind = light(`cast/${cast}`, Math.min(basic[1], BASIC_LEAD_TRIM), { gain: 0.6, pan, from: Math.max(0, lead - windup / pace), delay: Math.max(0, windup - lead * pace), last: Math.min(lead, windup / pace) });
        if (state.wind) stats.cast += 1;
        return true;
      }
      const special = specialSound(moveId);
      if (special) {
        casts.delete(actionId ?? moveId);
        void this.prime([moveId]);
        const state = stateOf(moveId, actionId);
        state.wind = start(specialKey(special.cast), { pan, from: Math.max(0, special.lead - windup / pace), delay: Math.max(0, windup - special.lead * pace) });
        if (state.wind) stats.cast += 1;
        return Boolean(state.wind);
      }
      const row = rowOf(moveId);
      if (!row) return false;
      // A new match counts its actions from the start again.
      casts.delete(actionId ?? moveId);
      const state = stateOf(moveId, actionId), lead = windup / pace;
      // What the cache dropped comes back during the wind-up, before the blow needs it.
      void this.prime([moveId]);
      state.wind = start(`cast/${row.cast}`, { pan, from: Math.max(0, row.lead - lead), delay: Math.max(0, windup - row.lead * pace) });
      if (state.wind) stats.cast += 1;
      return Boolean(state.wind);
    },
    release({ moveId, actionId, pan = 0 }) {
      const { basic } = casts.get(actionId ?? moveId) ?? {};
      if (basic) {
        const state = stateOf(moveId, actionId), { fly } = MOVE_SOUNDS[basic[0]];
        if (fly && !state.released && !state.counted) state.fly = light(`fly/${fly}`, Math.min(basic[1], BASIC_LEAD_TRIM), { gain: 0.6, pan, last: 0.25 });
        if (state.fly) stats.travel += 1;
        state.released = true;
        return true;
      }
      if (specialSound(moveId)) return this.covers(moveId); // the blow itself is the next sound
      const row = rowOf(moveId);
      if (!row) return false;
      const state = stateOf(moveId, actionId);
      if (state.released) return true;
      if (!row.strikes.length) {
        state.released = Boolean(start(`main/${moveId}`, { pan }));
        if (state.released) { stats.support += 1; supportAt = clock(); }
        return state.released;
      }
      // A blow at arm's length has no travel: the blow itself is the next sound.
      if (!row.fly || state.counted) { state.released = true; if (!this.covers(moveId)) return false; spokeAt = clock(); return true; }
      state.fly = start(`fly/${row.fly}`, { pan, from: row.after ? 0 : Math.max(0, row.flyLength - row.travel / pace) });
      state.released = Boolean(state.fly);
      if (state.fly) { stats.travel += 1; spokeAt = clock(); }
      return state.released;
    },
    /** A contact, or the burst of a shot that met nobody. `silent`: a guard answers with its own sound.
     *  `open`: more blows follow for sure (a beam that still burns), however many the table counts. */
    blow({ moveId, actionId, final = false, pan = 0, gain = 1, silent = false, open = false, at = null }) {
      const { basic } = casts.get(actionId ?? moveId) ?? {};
      if (basic) {
        // On the clock of the ear: the picture holds on every pellet of a breath, so three contacts of one instant of the rules are seen, and heard, apart.
        const state = stateOf(moveId, actionId), when = clock();
        const same = Math.abs(when - state.at) < SAME_BLOW_SECONDS;
        // Dropped from the cache while the shot was in the air: the engine answers.
        if (!silent && !ready(`hit/${basic[0]}`)) return false;
        if (!same) { state.counted += 1; state.at = when; state.fly?.stop(); state.fly = null; }
        if (!same && !silent && light(`hit/${basic[0]}`, basic[1], { pan, gain })) stats.blow += 1;
        return true;
      }
      const special = specialSound(moveId);
      if (special) {
        const state = stateOf(moveId, actionId), here = silent || this.covers(moveId);
        // The damage and the burst of the blow are one sound; a special strikes once.
        if (state.done || silent || !here) return here;
        state.done = true; spokeAt = clock();
        if (start(specialKey(special.hit), { pan, gain })) stats.blow += 1;
        if (special.blows > 1) for (let i = 1; i <= SPECIAL_EXTRA_BLOWS; i += 1) start(specialKey(special.hit), { pan, gain: gain * 0.6, delay: i * SPECIAL_BLOW_GAP });
        return true;
      }
      const row = rowOf(moveId);
      if (!row) return false;
      const here = silent || this.covers(moveId);
      if (!row.strikes.length) return here;
      const state = stateOf(moveId, actionId), when = Number.isFinite(at) ? at : clock();
      const same = Math.abs(when - state.at) < SAME_BLOW_SECONDS;
      const rules = row.strikes.flatMap((time, index) => (time >= 0 ? [index] : []));
      const rule = Math.min(state.counted, rules.length - 1), extra = state.counted >= rules.length;
      const closing = !state.done && (final || (!same && !open && state.counted >= rules.length - 1));
      if (!same) { state.counted += 1; state.at = when; }
      if (closing) state.done = true;
      if (state.fly && !same && !row.held || closing) {
        state.fly?.stop(row.after && !silent ? { after: row.after / pace, fade: 0.12 } : undefined);
        state.fly = null;
      }
      if (same || silent || !here) return here;
      spokeAt = clock();
      // The blows only the picture shows after this one. A final contact that comes early closes the move at once.
      const first = rules[rule], base = row.strikes[first], early = closing && rule < rules.length - 1;
      const drawn = early || extra ? [] : row.strikes.slice(first + 1, rules[rule + 1] ?? row.strikes.length);
      const heavy = closing && row.strikes.length > 1;
      if (strike(heavy && !drawn.length, moveId, { pan, gain })) stats.blow += 1;
      drawn.forEach((time, index) => {
        const end = heavy && index === drawn.length - 1;
        strike(end, moveId, { pan, gain: gain * (end ? 1 : 0.75), delay: -time - base });
      });
      if (closing && row.fall && start(`land/${row.weight}`, { pan, delay: (drawn.length ? -drawn.at(-1) - base : 0) + row.fall })) stats.land += 1;
      return true;
    },
    /** The cast was broken: its wind-up and travel stop with it. */
    interrupt({ moveId, actionId }) {
      const state = casts.get(actionId ?? moveId);
      state?.wind?.stop();
      state?.fly?.stop();
      if (state) state.wind = state.fly = null;
    },
    stop() {
      for (const voice of [...voices]) voice.stop();
      voices.clear();
      casts.clear();
      fielded = [];
    },
    getDiagnostics: () => ({ ...stats, voices: voices.size, casts: casts.size })
  });
}
