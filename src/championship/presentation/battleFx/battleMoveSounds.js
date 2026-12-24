// The auto battle's own layered sounds (Owner approved them by ear, 2026-12-24: 「都可以，可是自走棋技能音效，你也是要確認打擊點」).
//
// A blow is heard in the very frame its HIT event is drawn, never by a clock: the flash, the knock, the number and
// the sound answer the same event. Only the wind-up before it is planned: the table knows after how many rule frames
// a move leaves its caster and how long it flies over the way to its target (measured over 10,000 casts in real
// battles), so the wind-up ends on the blow at every playback speed, and the plan is set right again in the frame the
// move really leaves. Whatever holds the caster still (an evolution, the pause of a hit, a hit it takes itself,
// someone else's ultimate) holds the plan too: a wind-up that already runs fades and comes again right before its
// blow. A caster that falls takes its wind-up away.
//
// `observe` answers with the events it has sounded. For any other event the caller plays the engine's older voice, so
// a file that is not here yet never leaves a blow silent and never comes late.
import { createGameSfxSampleBank } from "../gameSfxSampleBank.js";
import { MOVE_SOUNDS } from "../dataArena/dataArenaMoveSoundTable.js";
import { FIGHT_SOUNDS } from "../dataArena/dataArenaFightSounds.js";
import { burstShowMarks } from "../../contracts/burstEvolutionTimeline.js";
import { BATTLE_MOVE_SOUNDS } from "./battleMoveSoundTable.js";
import { statusAilmentLook } from "./battleStatusAilmentFx.js";

const ROOT = "assets/production/original-";
const SETS = Object.freeze({ m: "move-sfx-r3/", a: "auto-sfx-r3/", f: "fight-sfx-r3/" });
// Six fighters' moves, calls and ailments are about 20 MB decoded (48 kHz stereo is 0.37 MB a second), 31 MB for the
// heaviest six there are. The older sample layer (8 MB) is no longer loaded beside them. The bank goes with the battle;
// what is unused for longest leaves first and comes back from the browser's own cache.
export const BATTLE_SFX_CACHE_BYTES = 32 * 1024 * 1024;
export const BATTLE_RULE_FPS = 59.826;
/** Contacts of one move closer than this are one blow. The table counts blows by the same rule. */
export const SAME_BLOW_FRAMES = 4;
/** Every special skill (records 1 to 30) takes effect this long after its launch. */
const SUPPORT_FRAMES = 38;
/** Combatant state 0x17: thrown back by a hit. A move that has not left yet waits until its caster stands again. */
const REACTING = 23;
/** The native field in pixels: `stand` counts in parts of it. */
const FIELD = Object.freeze([416, 272]);
const GAIN = 0.7, MAX_VOICES = 18, MAX_SIDE_VOICES = 13;
const WEIGHT_GAIN = Object.freeze([0.6, 0.8, 1]);
// A caster held for longer than this: its wind-up would be over well before the blow.
const STALL_SECONDS = 0.12;

/** Special skills 1 to 30: the 3v3 support move each sounds like. */
const SUPPORT = Object.freeze("292 129 184 225 280 288 125 227 227 036 031 151 164 005 290 034 039 282 282 221 221 172 172 017 017 047 047 320 320 036".split(" "));
const supportWindup = (support) => `m/cast/${MOVE_SOUNDS[`pb-${support}`].cast}`;
/** No view tells who carries which special skill: their wind-ups are all here (3 MB), a skill itself loads as it is launched. */
const SUPPORT_WINDUPS = Object.freeze([...new Set(SUPPORT.map(supportWindup))]);
const AILMENTS = Object.freeze({
  stunned: "f/paralyze", electrified: "f/paralyze", frozen: "f/freeze", slowed: "f/slow", poisoned: "f/poison", sleep: "f/sleep", burning: "f/burn",
  charmed: "a/more/charm", rage: "a/more/rage", confused: "a/more/confuse", petrified: "a/more/stone", cursed: "a/more/curse", bleeding: "a/more/bleed"
});
/** The common attack: the rivals of the ranks strike with it too, though it stands in no list but one species'. */
const COMMON_MOVE = 31;
/** The rules' own sound for a blow that takes nothing: they report such a blow in no other way. */
const RULE_BLOCKED = 0x211;
/** Asked for in every battle, most needed first. */
const START_KEYS = Object.freeze(["f/ultimate", "f/ultimatefoe", "a/more/crit", "f/ko", "f/down", "m/land/1", "a/more/card", "f/paralyze", "f/burn", "m/main/pb-129", "f/wallslam", "f/block", "f/burstgo", "f/burstfoe"]);
/** What every battle loads after its fighters' own. */
export const BATTLE_COMMON_KEYS = Object.freeze([...START_KEYS, ...SUPPORT_WINDUPS]);
/** The descent of a second-tier evolution: asked for as its shell closes. */
const HALO_KEYS = Object.freeze(["f/halo1", "f/halo2", "f/halo3", "f/halo4", "f/halo5", "f/pillar"]);

const own = (table, key) => (key != null && Object.hasOwn(table, key) ? table[key] : null);
const isPb = (sound) => /^\d{3}$/.test(sound);
const lengthOf = (windup) => Number(/-(\d+)$/.exec(windup)?.[1] ?? 35) / 100;

/** What one move sounds like: its blows, its wind-up and the frames of its way. Null for a move without a row. */
export function battleMoveSound(moveId) {
  const row = own(BATTLE_MOVE_SOUNDS, moveId);
  if (!row) return null;
  const [sound, weight, windup, release, blows = 1, flight = 0, reach = 0, slope = 0] = row;
  const pb = isPb(sound) ? own(MOVE_SOUNDS, `pb-${sound}`) : null;
  const strikes = pb?.strikes.length ?? 0;
  const cast = windup === 0 ? `m/cast/${pb.cast}` : windup[0] === "=" ? `m/cast/${windup.slice(1)}` : `a/cast/${windup}`;
  const hit = pb ? (strikes ? `m/hit/pb-${sound}` : `m/main/pb-${sound}`) : `a/hit/${sound}`;
  return {
    weight, release, blows, flight, reach, slope, hit, cast, lead: lengthOf(cast),
    last: strikes > 1 ? `m/last/pb-${sound}` : hit,
    // The shots of the 3v3 set whose way has a sound of its own.
    fly: windup === 0 && pb.fly && !pb.after && (slope > 0 || flight > 12) ? `m/fly/${pb.fly}` : null, flyLength: pb?.flyLength ?? 0
  };
}

/** Rule frames a move needs from its caster to its first blow, `distance` native pixels away. */
export function battleFlightFrames(move, distance = null) {
  if (!move.slope || !Number.isFinite(distance)) return move.flight;
  return Math.max(move.flight, Math.round(move.slope * (Math.min(distance, 320) - move.reach)));
}
/** Native pixels between two combatants of a battle view. */
export function battleDistance(from, to) {
  return from?.stand && to?.stand ? Math.hypot((from.stand.x - to.stand.x) * FIELD[0], (from.stand.y - to.stand.y) * FIELD[1]) : null;
}

const takesOnDisk = (key) => (key[0] === "f" ? own(FIGHT_SOUNDS, key.slice(2))?.[0] ?? 1 : key === "a/more/card" ? 1 : key === "a/more/crit" || key[0] === "m" ? 3 : 2);
export const battleSoundPath = (key, take = 0) => `${ROOT}${SETS[key[0]]}${key.slice(2)}_${"abcd"[take]}.mp3`;
/** The files of one battle: a blow has two takes that change off, everything else one; the next battle draws others. */
export function drawBattleTakes(random = Math.random) {
  const drawn = new Map(), byFirst = new Map();
  return {
    pathOf(key) {
      if (!drawn.has(key)) {
        const count = takesOnDisk(key), used = Math.min(count, /^(?:[am]\/(?:hit|last)\/|f\/paralyze|f\/burn)/.test(key) ? 2 : 1);
        const first = Math.min(count - 1, Math.floor(random() * count));
        const paths = Object.freeze(Array.from({ length: used }, (_, i) => battleSoundPath(key, (first + i) % count)));
        drawn.set(key, paths);
        byFirst.set(paths[0], paths);
      }
      return drawn.get(key)[0];
    },
    takesOf: (path) => byFirst.get(path)
  };
}

const NONE = new Set(), LONG_PAUSE = 12;

/**
 * @param output  the product's sfx bus: `{context, destination}`
 * @param movesOf species number -> its move record numbers
 * @param pace    how fast the battle is shown (0.5 to 2)
 */
export function createBattleMoveSounds({ output, movesOf = () => [], pace = () => 1, bank = null, random = Math.random } = {}) {
  if (!output?.context) return null;
  const takes = drawBattleTakes(random);
  const sounds = bank ?? createGameSfxSampleBank({ cacheBytes: BATTLE_SFX_CACHE_BYTES, resolvePath: (_group, key) => takes.pathOf(key), takesOf: takes.takesOf });
  const voices = new Set(), windups = new Set(), casts = new Map(), heard = new Map(), fielded = new Map(), shows = new Map();
  const stats = { cast: 0, blow: 0, closing: 0, support: 0, other: 0, missed: 0, stalled: 0, blocked: 0 };
  // `ruled`: how many sounds the rules had reported by the last look.
  let supported = -1000, disposed = false, ruled = null;
  // The view before this one: what it holds still decides which frames count for a planned blow.
  let past = { frame: null, pause: 0, slowdown: 0, locked: false }, launcher = null, flow = { frame: 0, at: -10, pace: 1, share: 1, last: 0, moved: -10, usual: 0.02, odd: 0 };

  const clock = () => Number(output.context.currentTime) || 0;
  const ready = (key) => sounds.isReady(output.context, "battle", key);
  const load = (keys) => Promise.all([...new Set(keys)].filter((key) => key && !ready(key)).map((key) => sounds.primeSample("battle", key, output)));
  const speed = () => Math.max(0.25, Math.min(4, Number(pace()) || 1));
  const keysOf = (moveId) => { const move = battleMoveSound(moveId); return move ? [move.last, move.cast, move.hit, move.fly].filter(Boolean) : []; };

  function start(key, { pan = 0, gain = 1, delay = 0, from = 0, side = true, onMiss = null } = {}) {
    if (disposed || voices.size >= (side ? MAX_SIDE_VOICES : MAX_VOICES)) return null;
    const context = output.context, nodes = [];
    let destination = output.destination;
    if (Math.abs(pan) > 0.02 && typeof context.createStereoPanner === "function") {
      const panner = context.createStereoPanner();
      panner.pan.value = Math.max(-0.5, Math.min(0.5, pan));
      panner.connect(destination);
      nodes.push(destination = panner);
    }
    // A recording entered in its middle comes in over a few hundredths, without a click.
    if (from > 0.01 && typeof context.createGain === "function") {
      const door = context.createGain(), at = clock() + delay;
      door.gain.setValueAtTime?.(0, at);
      door.gain.linearRampToValueAtTime?.(1, at + 0.03);
      door.connect(destination);
      nodes.push(destination = door);
    }
    let handle = null, over = false;
    handle = sounds.play("battle", key, output, {
      // Many voices at once: each steps back a little, as in the 3v3 fight.
      gain: GAIN * gain / Math.sqrt(1 + 0.18 * voices.size), delay, from, destination, late: Boolean(onMiss), onMiss,
      onStop() { over = true; voices.delete(handle); for (const node of nodes) node.disconnect?.(); }
    });
    if (!handle) { for (const node of nodes) node.disconnect?.(); stats.missed += 1; return null; }
    if (!over) voices.add(handle);
    return handle;
  }
  /** A call, an ailment, a knock-out: once in `gap` seconds. True when it is heard (or was, just now). */
  function call(key, { gap = 0.08, ...options } = {}) {
    if (clock() - (heard.get(key) ?? -10) < gap) return true;
    if (!ready(key)) { void load([key]); return false; }
    if (!start(key, options)) return voices.size >= MAX_SIDE_VOICES;
    heard.set(key, clock());
    stats.other += 1;
    return true;
  }

  /** Plan a sound that ends on a rule frame; `tick` starts it. */
  const plan = (row) => { windups.add(row); return row; };
  const drop = (row, fade = 0.06) => { row.handle?.stop({ fade }); windups.delete(row); };
  const dropOf = (cast, fade) => { for (const row of [...windups]) if (row.cast === cast) drop(row, fade); };
  /** Frames since `from` in which the rules did not run this caster's move. */
  function heldFrames(slot, from, frame) {
    // An ultimate locks the field: only its own caster goes on (nobody else may launch, so it is the last who did).
    if (past.locked && slot !== launcher) return frame - from;
    let held = 0;
    for (let i = from - past.frame + 1; i <= frame - past.frame; i += 1) if (past.pause - i > 0 || Math.max(0, past.slowdown - i) % 8 !== 0) held += 1;
    return held;
  }
  /** Seconds until `frames` more frames count for a caster, over the pause of a hit that is running now. */
  function secondsFor(frames, timing, rate) {
    const pause = timing?.pause | 0, slowdown = timing?.slowdown | 0;
    let time = 0, i = 0;
    // The scene plays a long knock-out freeze three frames at a time (battleFxFreezePace).
    for (let left = frames; left > 0 && i < 400; i += 1) {
      const counts = pause - i - 1 <= 0 && Math.max(0, slowdown - i - 1) % 8 === 0;
      time += (counts ? Math.min(1, left) : 1) / (pause - i > LONG_PAUSE ? 3 : 1);
      if (counts) left -= 1;
    }
    return time / rate;
  }
  /** Has this cast left its caster? The rules' own phase says so; null while they show no such cast. */
  function leftCaster(view, { slot, moveId }) {
    let seen = null;
    for (const run of view?.nativeLifecycle?.active ?? []) if (run.ownerSlot === slot && run.moveId === moveId) { if (run.phase === "PRELUDE") return false; seen = true; }
    return seen;
  }
  /** The rules fall behind the clock on a slow device: measure how fast they really run, a quarter of a second at a time. */
  function measure(frame) {
    const now = clock(), pace = speed(), time = now - flow.at, moved = frame > flow.last;
    // The opening and an evolution stop the rules on purpose; a new speed starts a new measure.
    if (pace !== flow.pace || frame < flow.last || (!moved && now - flow.moved > 0.06) || time > 1) flow = { ...flow, frame, at: now, pace, last: frame, moved: now };
    else {
      if (moved) {
        // One long drawn frame (a cut-in is made ready) loses rule frames once: that time is over and says nothing about the next.
        // Two at once, then one a second: a device that stumbles all the time is a slow one.
        const gap = now - flow.moved, steps = frame - flow.last;
        flow.odd = Math.max(0, flow.odd - gap);
        if (gap > 2.5 * flow.usual && steps < gap * BATTLE_RULE_FPS * pace - 1.5 && flow.odd < 1.5) { flow.at += gap; flow.frame += steps; flow.odd += 1; }
        flow.usual += (gap - flow.usual) / 4;
        flow.last = frame; flow.moved = now;
      }
      const span = now - flow.at;
      if (span >= 0.25 && moved) {
        flow.share = (flow.share + Math.max(0.5, Math.min(1, (frame - flow.frame) / (span * BATTLE_RULE_FPS * pace)))) / 2;
        flow.frame = frame; flow.at = now;
      }
    }
    return BATTLE_RULE_FPS * pace * (flow.share > 0.97 ? 1 : flow.share);
  }
  function tick(view, frame, down) {
    const fighters = view?.combatants ?? [], rate = measure(frame);
    const standing = new Set(fighters.filter((fighter) => fighter?.present && !fighter.down).map((fighter) => fighter.team));
    for (const row of [...windups]) {
      // Its caster fell, or there is nobody left to hit.
      if (down(row.cast.slot) || standing.size < 2) { drop(row, 0.12); continue; }
      const from = Math.max(row.born, past.frame ?? frame), waits = row.way && !row.cast.left, reacts = waits && fighters[row.cast.slot]?.state === REACTING;
      const held = frame > from ? (reacts ? frame - from : heldFrames(row.cast.slot, from, frame)) : 0;
      row.end += held;
      // It leaves in this very frame: from here on only its way counts.
      if (waits && leftCaster(view, row.cast)) row.end = frame + row.way(view);
      const still = past.frame === frame || (row.born < frame && frame - from <= held), left = secondsFor(row.end - frame, view?.nativeLifecycle?.timing, rate);
      if (row.handle) {
        if (left <= 0) windups.delete(row);
        else if (left - (row.endsAt - clock()) > STALL_SECONDS) { stats.stalled += 1; row.handle.stop({ fade: 0.15 }); row.handle = null; }
      } else if (left <= 0.03) { if (!ready(row.key)) stats.missed += 1; windups.delete(row); }
      // A file that comes late joins in its middle: it still ends on the blow.
      else if (!still && left <= row.lead + 0.02 && ready(row.key)) {
        row.handle = start(row.key, { pan: row.pan, gain: row.gain, from: Math.max(0, row.lead - left), delay: Math.max(0, left - row.lead) });
        if (row.handle) { row.endsAt = clock() + left; stats.cast += 1; } else windups.delete(row);
      }
    }
    for (const cast of casts.values()) if (!cast.left && leftCaster(view, cast)) cast.left = true;
  }

  /** Load what the fighters on the field can play; a new form or the next wave loads its own. */
  function field(view) {
    const wanted = [];
    let halo = [];
    for (const fighter of view?.combatants ?? []) {
      if (!fighter?.present) continue;
      const wrapping = fighter.burst?.phase === "WRAP" && Number.isInteger(fighter.burst.form);
      const species = wrapping ? fighter.burst.form : Number(/(\d+)$/.exec(String(fighter.speciesId ?? ""))?.[1] ?? NaN);
      if (!Number.isInteger(species) || fielded.get(fighter.slot) === species) continue;
      fielded.set(fighter.slot, species);
      let moves = [];
      try { moves = movesOf(species) ?? []; } catch { moves = []; }
      wanted.push(...moves.map((moveId) => ({ basic: battleMoveSound(moveId)?.weight === 0, keys: keysOf(moveId) })));
      if (wrapping) wanted.push({ basic: true, keys: [fighter.team === view.localTeam ? "f/burstgo" : "f/burstfoe", "f/burstboom"] });
      if (wrapping && fighter.burst.tier === 2) halo = HALO_KEYS;
    }
    if (!wanted.length) return null;
    wanted.push({ basic: true, keys: keysOf(COMMON_MOVE) });
    // The basic attacks open a battle: theirs first. Of each lot the blows, then the wind-ups, then the rest.
    const keys = [];
    for (const basic of [true, false]) for (let i = 0; i < 4; i += 1) for (const row of wanted) if (row.basic === basic && row.keys[i]) keys.push(row.keys[i]);
    return [...keys, ...halo];
  }

  function blow(group, view, ctx) {
    const { attackerSlot: slot, moveId, frame } = group, move = battleMoveSound(moveId);
    if (!move) return false;
    const key = `${slot}:${moveId}`;
    let cast = casts.get(key);
    if (!cast) casts.set(key, cast = { slot, moveId, count: 0, at: -1000 });
    if (frame - cast.at < SAME_BLOW_FRAMES) return cast.heard === true;
    cast.count += 1; cast.at = frame;
    const over = cast.count > move.blows, closing = !over && (cast.count === move.blows || group.fell);
    let file = closing ? move.last : move.hit;
    if (!ready(file)) { void load([file]); file = [move.last, move.hit].find(ready) ?? null; }
    cast.heard = false;
    if (!file) { stats.missed += 1; return false; }
    // The wind-up ends here, also when the blow came sooner than planned.
    if (cast.count === 1) for (const row of [...windups]) if (row.cast === cast && (!row.handle || row.endsAt - clock() > 0.06)) drop(row, 0.05);
    const pan = (group.team === ctx.localTeam ? -1 : 1) * 0.28;
    const strength = group.ratio >= 0.15 ? 1.12 : group.ratio >= 0.06 ? 1 : 0.86;
    const gain = Math.min(1.3, strength * (1 + 0.08 * (group.bodies - 1))) * (move.blows === 1 || closing ? 1 : 0.75);
    cast.heard = Boolean(start(file, { pan, gain, side: false })) || voices.size >= MAX_VOICES;
    stats.blow += 1; if (closing) stats.closing += 1;
    if (group.critical) call("a/more/crit", { pan, gain: 0.8, side: false });
    return cast.heard;
  }

  /** The blows of this frame that took nothing: heard as blocked, unless the same move also hurt somebody or was drunk in. */
  function blockedBlows(view, events, blows, sideOf) {
    const rules = view?.nativeLifecycle?.sound, from = ruled;
    if (!rules) return;
    ruled = rules.emitted ?? 0;
    // The first look at a battle, or a new count: what was reported before is over.
    if (from === null || ruled < from || events.some((event) => event.type === "HEAL")) return;
    for (const { id, soundId, moveId } of rules.events ?? []) {
      if (id <= from || soundId !== RULE_BLOCKED || !battleMoveSound(moveId) || [...blows.values()].some((group) => group.moveId === moveId)) continue;
      const own = [...casts.values()].filter((cast) => cast.moveId === moveId), cast = own.length === 1 ? own[0] : null;
      if (cast?.count === 0) for (const row of [...windups]) if (row.cast === cast && (!row.handle || row.endsAt - clock() > 0.06)) drop(row, 0.05);
      if (call("f/block", { pan: cast ? -0.24 * sideOf(cast.slot) : 0, gain: 0.85 })) stats.blocked += 1;
    }
  }

  function afresh() {
    ruled = 0;
    for (const row of [...windups]) drop(row);
    casts.clear(); shows.clear();
    supported = -1000; launcher = null;
    past = { frame: null, pause: 0, slowdown: 0, locked: false };
  }
  /** Once a drawn frame, before the pictures of the same events. Returns the events that have their sound. */
  function observe(events, { view = null, localTeam = 0 } = {}) {
    if (disposed) return NONE;
    const frame = view?.animationFrame ?? view?.clock?.frames ?? 0;
    const fighters = view?.combatants ?? [], teamOf = (slot) => fighters[slot]?.team ?? (slot > 2 ? 1 : 0);
    const down = (slot) => !fighters[slot]?.present || fighters[slot].down === true;
    const sideOf = (slot) => (teamOf(slot) === localTeam ? -1 : 1), ctx = { localTeam };
    // The next wave counts its frames from the start again.
    if (past.frame !== null && frame < past.frame) afresh();
    const keys = field(view && { combatants: fighters, localTeam });
    if (keys) void load(keys);
    const covered = new Set(), blows = new Map();
    for (const event of events) {
      if (event.type === "LAUNCH") {
        launcher = event.slot;
        const { slot, moveId } = event, pan = 0.22 * sideOf(slot), support = moveId >= 1 && moveId <= 30 ? SUPPORT[moveId - 1] : null;
        const cast = { slot, moveId, count: 0, at: -1000 };
        for (const [key, old] of casts) if (old.slot === slot) { dropOf(old, 0.08); if (key === `${slot}:${moveId}`) casts.delete(key); }
        casts.set(`${slot}:${moveId}`, cast);
        if (support) {
          const windup = supportWindup(support);
          void load([`m/main/pb-${support}`, windup]);
          // The older voice answers a launch whose wind-up is not here yet.
          if (!ready(windup)) continue;
          plan({ cast, born: frame, key: windup, lead: lengthOf(windup), end: frame + SUPPORT_FRAMES, pan, gain: 0.7 });
          covered.add(event);
          continue;
        }
        const move = battleMoveSound(moveId);
        if (!move) continue;
        void load(keysOf(moveId));
        // Its wind-up and, for an ultimate, the call: both are heard, or the older voice answers the launch.
        if (!ready(move.cast) || (move.weight === 2 && !call(teamOf(slot) === localTeam ? "f/ultimate" : "f/ultimatefoe", { pan: pan / 2 }))) continue;
        covered.add(event);
        const target = view?.nativeLifecycle?.normalFlow?.slots?.[slot]?.targetSlot, gain = WEIGHT_GAIN[move.weight];
        const flight = (now) => battleFlightFrames(move, battleDistance(now?.combatants?.[slot], now?.combatants?.[target]));
        const leaves = frame + move.release, lands = leaves + flight(view);
        // A shot whose way takes a while: the wind-up ends as it leaves, and the sound of its way ends on the blow.
        const flies = move.fly && (lands - leaves) / (BATTLE_RULE_FPS * speed()) > 0.2;
        plan({ cast, born: frame, key: move.cast, lead: move.lead, end: flies ? leaves : lands, way: flies ? () => 0 : flight, pan, gain });
        if (flies) plan({ cast, born: frame, key: move.fly, lead: move.flyLength, end: lands, way: flight, pan: 0, gain });
      } else if (event.type === "HIT") {
        // A heal in the same tick hides whose blow it was: the contact still says so.
        const strikes = Number.isInteger(event.moveId) ? [event] : events.filter(({ type, contact }) => type === "MOVE_CONTACT" && contact?.targetSlot === event.slot && battleMoveSound(contact.moveId))
          .map(({ contact }) => ({ frame: contact.frame, attackerSlot: contact.slot, moveId: contact.moveId, critical: contact.critical }));
        if (!strikes.length) {
          // The field itself hurts (a hazard, a mark): no move, a plain knock.
          if (event.sound !== false && call("f/wallslam", { pan: 0.2 * sideOf(event.slot), gain: 0.65 })) covered.add(event);
          continue;
        }
        for (const strike of strikes) {
          const key = `${strike.frame}:${strike.attackerSlot}:${strike.moveId}`;
          const group = blows.get(key) ?? { frame: strike.frame, attackerSlot: strike.attackerSlot, moveId: strike.moveId, team: teamOf(event.slot), ratio: 0, critical: false, fell: false, targets: new Set(), bodies: 0, events: [] };
          group.events.push(event); group.targets.add(event.slot); group.bodies = group.targets.size;
          group.ratio = Math.max(group.ratio, event.ratio ?? 0);
          group.critical ||= strike.critical === true;
          group.fell ||= event.hpAfter === 0;
          blows.set(key, group);
        }
      } else if (event.type === "SUPPORT" || event.type === "NEUTRAL_RELEASE") {
        const moveId = event.receipt?.moveId ?? event.moveId ?? null, support = moveId >= 1 && moveId <= 30 ? SUPPORT[moveId - 1] : null;
        const pan = 0.2 * sideOf(event.slot);
        // One skill over a whole team is one sound.
        if (frame - supported < 20) covered.add(event);
        else if (support ? call(`m/main/pb-${support}`, { pan, gain: 0.9, side: false }) : event.type === "SUPPORT" && call("m/main/pb-151", { pan, gain: 0.8 })) {
          supported = frame; stats.support += 1; covered.add(event);
        }
      } else if (event.type === "STATUS" || event.type === "STATUS_SOUND") {
        // A taunt has the sound of its own skill.
        const key = event.tauntId ? null : own(AILMENTS, statusAilmentLook(event.code));
        if (event.tauntId ? frame - supported < 60 : key && call(key, { pan: 0.2 * sideOf(event.slot), gap: 0.14 })) covered.add(event);
      } else if (event.type === "KO") {
        if (call(teamOf(event.slot) === localTeam ? "f/down" : "f/ko", { pan: 0.24 * sideOf(event.slot), side: false })) covered.add(event);
      } else if (event.type === "LANDED") {
        if (call("m/land/1", { pan: 0.24 * sideOf(event.slot), gain: 0.8 })) covered.add(event);
      }
    }
    for (const event of events) if (event.type === "HEAL" && (frame - supported < 20 || call("m/main/pb-129", { pan: 0.2 * sideOf(event.slot), gain: 0.8 }))) covered.add(event);
    for (const group of blows.values()) if (blow(group, view, ctx)) for (const event of group.events) covered.add(event);
    blockedBlows(view, events, blows, sideOf);
    evolutions(fighters, localTeam);
    tick(view, frame, down);
    const timing = view?.nativeLifecycle?.timing;
    past = { frame, pause: timing?.pause | 0, slowdown: timing?.slowdown | 0, locked: fighters.some((fighter) => fighter?.engaged === true) };
    return covered;
  }

  /** The evolution show has the 3v3 fight's two sounds: the shell closes, the new form breaks out. */
  function evolutions(fighters, localTeam) {
    for (const fighter of fighters) {
      const burst = fighter?.burst;
      if (!burst) continue;
      const before = shows.get(fighter.slot) ?? 0;
      let now = 0;
      if (burst.phase === "WRAP") now = (burst.wrapFrame ?? 0) >= burstShowMarks({ chained: burst.via !== null && burst.via !== undefined }).reveal ? 2 : 1;
      if (now === before) continue;
      shows.set(fighter.slot, now);
      if (now === 1) call(fighter.team === localTeam ? "f/burstgo" : "f/burstfoe", { side: false });
      else if (now === 2) call("f/burstboom", { side: false });
    }
  }

  return Object.freeze({
    /** Load the start of a battle. True once the first blows are here; false: they cannot be had (no network, no decoder). */
    async prime(view) {
      const keys = [...new Set(field(view) ?? [])], first = keys.slice(0, 6);
      const loaded = await load(first.length ? first : START_KEYS.slice(0, 2));
      if (disposed) return false;
      void load([...keys, ...BATTLE_COMMON_KEYS]);
      return loaded.length === 0 || loaded.some(Boolean);
    },
    observe,
    /** The sounds that answer the player's hand or the shell: a skill card, a drop, the halo's five hoops and its pillar. */
    card: () => call("a/more/card"),
    pick: () => call("f/pickup"),
    halo: (step, pan = 0) => call(step === "pillar" ? "f/pillar" : `f/halo${Math.max(0, Math.min(4, step | 0)) + 1}`, { pan, gap: 0.05 }),
    stop() { for (const voice of [...voices]) voice.stop(); voices.clear(); windups.clear(); casts.clear(); },
    dispose() { this.stop(); disposed = true; },
    getDiagnostics: () => ({ ...stats, voices: voices.size, windups: windups.size, casts: casts.size })
  });
}
