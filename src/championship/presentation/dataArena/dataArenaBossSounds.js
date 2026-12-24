// The six gatekeepers' own layered sounds (Owner approved them by ear, 2026-12-24): every warning, blow, step, guard,
// rest and phase of their fights, the entrances, and the beats of the 6-6 transformation and the true ending.
//
// One beat of the rules is one sound, in the frame the rule reports it. A warning is planned: it ends on its own blow,
// whatever the tier's countdown. `play` answers false when the file is not here; the caller's older voice then speaks.
import { createGameSfxSampleBank } from "../gameSfxSampleBank.js";

const ROOT = "assets/production/original-boss-sfx-r3/";
// One gatekeeper is 9 to 13 MB decoded; the last one with its transformation 23.
export const bossCacheBytes = (zone) => (zone === "b6" ? 23 : 14) * 1024 * 1024;
const MAX_VOICES = 14;

/** name: takes on disk. b1 to b6: one gatekeeper each; c: the last fight's own beats. */
const FILES = Object.freeze({
  b1: "branch-land:2 branch-warn:1 canopy-land:2 canopy-warn:1 enter:1 kneel:1 overgrowth-land:1 overgrowth-warn:1 phase:1 rest:1 rings-land:2 rings-warn:1 roots-land:2 roots-warn:1 step:2 uproot-land:2 uproot-warn:1",
  b2: "breach-land:2 breach-warn:1 chain-land:3 chain-last:1 chain-warn:1 column-land:3 column-warn:1 enter:1 kneel:1 maelstrom-land:1 maelstrom-warn:1 phase:1 rest:1 step:2 sweep-land:2 sweep-warn:1 undertow-land:2 undertow-warn:1",
  b3: "breath-land:3 breath-warn:1 enter:1 eruption-land:1 eruption-warn:1 kneel:1 leap-land:2 leap-warn:1 phase:1 rest:1 rocks-land:2 rocks-warn:1 step:2 stomp-land:2 stomp-left:2 stomp-warn:1 wave-land0:1 wave-land1:1 wave-land2:1 wave-warn:1",
  b4: "bash-land:2 bash-warn:1 block:3 enter:1 kneel:1 phase:1 rest:1 rush-land:2 rush-warn:1 slam-land:2 slam-rays:2 slam-warn:1 step:2 wall-land:2 wall-warn:1 whiteout-land:1 whiteout-warn:1",
  b5: "block:3 dive-land:2 dive-warn:1 downdraft-land:2 downdraft-warn:1 enter:1 javelin-land:2 javelin-warn:1 kneel:1 phase:1 rest:1 spearfall-land:1 spearfall-warn:1 step:2 storm-land0:1 storm-land1:1 storm-land2:1 storm-land3:1 storm-warn:1 volley-land:2 volley-warn:1",
  b6: "block:3 enter:1 feet-land:2 feet-left:2 feet-warn:1 goodnight-land:1 kneel:1 phase:1 rest:1 root-land:2 root-warn:1 shield-land:3 shield-warn:1 spears-land:2 spears-warn:1 step:2 tide-land:2 tide-warn:1",
  c: "answer:1 arm:1 ash:1 break:1 breath:1 charge:1 clink:1 close:1 draw:1 drop:1 expel:1 fire:1 gust:1 high:1 inhale:1 knee:1 knock:1 leave:1 left:1 lock:1 low:1 out:1 pulse0:1 pulse1:1 pulse2:1 return:1 right:1 rise:1 seize:1 stand:1 stomp:1 swish:1 tap:1 unfold:1 wick:1 will:1"
});
export const BOSS_SOUNDS = Object.freeze(Object.fromEntries(Object.entries(FILES).flatMap(([set, list]) =>
  list.split(" ").map((entry) => { const [name, takes] = entry.split(":"); return [`${set}-${name}`, Number(takes)]; }))));

/** The entrance cue names the gatekeeper (campaign.mechanic.id). */
const ZONES = Object.freeze({ DUEL: "b1", TIDE: "b2", FOOT: "b3", SHIELD: "b4", FARSIGHT: "b5", LAMP: "b6" });
export const bossZoneOf = (mechanicId) => (Object.hasOwn(ZONES, mechanicId) ? ZONES[mechanicId] : null);

/** Blows whose parts differ. */
const PARTS = Object.freeze({
  stomp: (part) => (part === 1 ? "b3-stomp-left" : "b3-stomp-land"),
  feet: (part) => (part === 1 ? "b6-feet-left" : "b6-feet-land"),
  wave: (part) => `b3-wave-land${Math.min(2, part)}`,
  storm: (part) => `b5-storm-land${Math.min(3, part)}`,
  slam: (part) => (part === 1 ? "b4-slam-rays" : "b4-slam-land"),
  chain: (part) => (part === 7 ? "b2-chain-last" : "b2-chain-land"),
  wings: (part) => (part ? "c-right" : "c-left"),
  cannons: () => "c-gust",
  snuff: () => "c-stomp"
});
// Beats that stay without a sound of their own: held music, a line that is spoken, a tap that skips.
const SILENT = new Set(["DUCK", "READY", "VOICE", "SKIP", "HOLD"]);
/** What the lantern does from the first second on. */
const FLAME = new Set(["c-tap", "c-wick", "c-out", "c-leave", "c-return", "c-inhale", "c-ash"]);
/** Beats that end the running warning. */
const ENDS_WARNING = new Set(["LAND", "KNEEL", "PHASE", "REST"]);
/** Wicks come in quick series: the same one again only after this long. */
const GAPS = Object.freeze({ "c-leave": 0.4, "c-return": 0.4, "c-wick": 0.15 });

/** The file of one beat. null: nothing is meant to be heard; undefined: this set has no file for it. */
export function bossSoundOf({ beat, move = null, part = 0 }, zone) {
  if (SILENT.has(beat) || !zone) return null;
  let name;
  switch (beat) {
    case "ENTER": case "PHASE": case "REST": case "KNEEL": case "STEP": name = `${zone}-${beat.toLowerCase()}`; break;
    case "BLOCK": name = `${zone}-block`; break;
    // The pillow's own dark and the wings' beat announce themselves on screen only.
    case "WARN": if (move === "goodnight" || move === "wings") return null;
      name = move === "cannons" ? "c-charge" : move === "snuff" ? "c-arm" : `${zone}-${move}-warn`; break;
    case "LAND": name = Object.hasOwn(PARTS, move) ? PARTS[move](part ?? 0) : `${zone}-${move}-land`; break;
    case "RELEASE": name = move === "wings" ? "c-swish" : move === "cannons" ? "c-fire" : "c-drop"; break;
    case "PULSE": name = `c-pulse${part ?? 0}`; break;
    case "LAMP": if (move === "snuff") return null; name = "c-out"; break;
    default: name = `c-${String(beat).toLowerCase()}`;
  }
  return Object.hasOwn(BOSS_SOUNDS, name) ? name : undefined;
}

const pathOf = (name, take) => `${ROOT}${name}_${"abcd"[take]}.mp3`;

export function createBossSounds({ output, mechanicId = null, bank = null, random = Math.random } = {}) {
  if (!output?.context) return null;
  // Every take of one fight is drawn once, so that the cache holds the same files from beginning to end.
  const drawn = new Map(), byFirst = new Map();
  for (const [name, takes] of Object.entries(BOSS_SOUNDS)) {
    const first = Math.min(takes - 1, Math.floor(random() * takes));
    const paths = Object.freeze(Array.from({ length: Math.min(2, takes) }, (_, i) => pathOf(name, (first + i) % takes)));
    drawn.set(name, paths); byFirst.set(paths[0], paths);
  }
  const sounds = bank ?? createGameSfxSampleBank({ cacheBytes: bossCacheBytes(bossZoneOf(mechanicId)), resolvePath: (_group, name) => drawn.get(name)?.[0] ?? null, takesOf: (path) => byFirst.get(path) });
  const voices = new Set(), last = new Map(), stats = { played: 0, missed: 0 };
  let zone = bossZoneOf(mechanicId), warning = null, disposed = false;
  const clock = () => Number(output.context.currentTime) || 0;
  const load = (names) => Promise.all(names.map((name) => sounds.primeSample("boss", name, output)));
  const endWarning = (fade = 0.05) => { warning?.stop({ fade }); warning = null; };

  function start(name, { pan = 0, from = 0, playbackRate = 1, gain = 1, onMiss = null } = {}) {
    if (disposed || voices.size >= MAX_VOICES) return null;
    const context = output.context, side = Math.max(-0.45, Math.min(0.45, (Number(pan) || 0) * 0.6)), nodes = [];
    let destination = output.destination, handle = null, over = false;
    if (Math.abs(side) > 0.02 && typeof context.createStereoPanner === "function") {
      const panner = context.createStereoPanner();
      panner.pan.value = side;
      panner.connect(destination);
      nodes.push(destination = panner);
    }
    if (from > 0.01 && typeof context.createGain === "function") {
      const door = context.createGain();
      door.gain.setValueAtTime?.(0, clock());
      door.gain.linearRampToValueAtTime?.(1, clock() + 0.03);
      door.connect(destination);
      nodes.push(destination = door);
    }
    handle = sounds.play("boss", name, output, {
      gain: 0.9 * gain / Math.sqrt(1 + 0.12 * voices.size), from, playbackRate, destination, late: Boolean(onMiss), onMiss,
      onStop() { over = true; voices.delete(handle); for (const node of nodes) node.disconnect?.(); }
    });
    if (!handle) { for (const node of nodes) node.disconnect?.(); return null; }
    if (!over) voices.add(handle);
    stats.played += 1;
    return handle;
  }

  return Object.freeze({
    /** Load the files of this gatekeeper, its entrance and first warnings before the rest. */
    prime() {
      if (!zone) return Promise.resolve([]);
      const names = Object.keys(BOSS_SOUNDS).filter((name) => name.startsWith(`${zone}-`) || (zone === "b6" && FLAME.has(name)));
      const rank = (name) => (/-enter$/.test(name) ? 0 : FLAME.has(name) ? 1 : /-warn$/.test(name) ? 2 : /-land|-step|-block|-left|-last|-rays/.test(name) ? 3 : 4);
      const [entrance, ...rest] = names.sort((a, b) => rank(a) - rank(b));
      // It lands within a second of the start: alone on the line first.
      const first = load([entrance]);
      return first.then(async (here) => (disposed ? here : [...here, ...await load(rest)]));
    },
    zone: () => zone,
    /** True: this beat has its sound here, or is meant to be silent. False: the older voice answers it. */
    answers(event) {
      const name = zone ? bossSoundOf(event, zone) : undefined;
      if (ENDS_WARNING.has(event.beat)) endWarning();
      // The last fight's transformation comes after its first change of stance: its sounds load there.
      if (zone === "b6" && event.beat === "PHASE") void load(Object.keys(BOSS_SOUNDS).filter((key) => key.startsWith("c-")));
      if (name === null) return true;
      if (name === undefined) return false;
      if (sounds.isReady(output.context, "boss", name)) return true;
      stats.missed += 1;
      void load([name]);
      return false;
    },
    beat(event, { pan = 0 } = {}) {
      if (!zone) return false;
      const name = bossSoundOf(event, zone);
      if (ENDS_WARNING.has(event.beat)) endWarning();
      if (name === null) return true;
      if (name === undefined) return false;
      if (!sounds.isReady(output.context, "boss", name)) { void load([name]); return false; }
      const now = clock();
      if (now - (last.get(name) ?? -10) < (GAPS[name] ?? 0.05)) return true;
      last.set(name, now);
      if (event.beat !== "WARN" || !(event.windup > 0)) return Boolean(start(name, { pan })) || voices.size >= MAX_VOICES;
      // The warning ends on its blow: a longer file is entered later, and played up to a third faster.
      const have = (Number(sounds.getBuffer(output.context, "boss", name)?.duration) || event.windup) - 0.02;
      const playbackRate = Math.max(1, Math.min(1.35, Math.sqrt(have / event.windup)));
      endWarning();
      warning = start(name, { pan, playbackRate, from: Math.max(0, have - event.windup * playbackRate) });
      return Boolean(warning) || voices.size >= MAX_VOICES;
    },
    /** The landing at the start. A file still on its way may be a moment late; after that `older` answers. */
    enter(older = null) {
      return Boolean(zone && start(`${zone}-enter`, { onMiss: older }));
    },
    /** A warning is sounding: it leads up to its blow by itself. */
    warns: () => warning !== null && voices.has(warning),
    tap: (gain = 1) => Boolean(zone === "b6" && sounds.isReady(output.context, "boss", "c-tap") && start("c-tap", { gain })),
    stop() { for (const voice of [...voices]) voice.stop(); voices.clear(); warning = null; },
    dispose() { this.stop(); disposed = true; },
    getDiagnostics: () => ({ ...stats, zone, voices: voices.size })
  });
}
