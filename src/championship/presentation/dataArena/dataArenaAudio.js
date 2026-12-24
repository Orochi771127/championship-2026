// Data Arena -- Remastered Broadcast-Mastered Procedural 666-Move & Combat SFX Engine (2026-11-22).
//
// Powered by `combatMoveAudioEngine.js` (dual-stage Compressor + Brickwall Limiter +
// High-Shelf ear-fatigue EQ + WaveShaper warmth + Stereo Pan + White/Pink/Brown/Crackle
// noise banks + true 2-operator FM synthesis + Sqrt concurrent-voice auto-ducking).
// Zero external audio files; routes through settings.audio's shared "sfx" category.

import { playGameSfxSample, primeGameSfxGroup } from '../gameSfxSampleBank.js';
import { createCombatMoveAudioEngine } from "../combatMoveAudioEngine.js";
import { isMartialMove } from "./dataArenaPbPartLibrary.js";
import { createMoveSounds } from "./dataArenaMoveSounds.js";
import { createFightSounds } from "./dataArenaFightSounds.js";
import { createBossSounds } from "./dataArenaBossSounds.js";

// Multi-hit PB moves also use non-martial sprite packs. Attenuate only their
// metallic overtone, leaving each attack's punch, noise transient and timing intact.
const METAL_ACCENT = Object.freeze({
  "pb-032": 0.16, "pb-037": 0.14, "pb-087": 0.12, "pb-116": 0.15,
  // These volleys play the accent on each launch as well as each contact.
  "pb-102": 0.09, "pb-196": 0.11,
  "pb-057": 0.20, "pb-119": 0.14, "pb-229": 0.19,
  "pb-276": 0.38, "pb-293": 0.36
});

const NOOP_AUDIO = Object.freeze({
  play() {},
  playWindup() {},
  playMove() {},
  playImpact() {},
  setLaser() {},
  suspend() {},
  getDiagnostics() {
    return { available: false, voices: 0, played: 0, movesPlayed: 0, impactsPlayed: 0, windupsPlayed: 0 };
  },
  dispose() {},
  available: false
});

// Only the listed Arena chains use shortened sample tails. The shared
// engine still plays the complete samples for other modes and moves.
function chain(element, gain, seconds, finishSeconds) {
  return Object.freeze({
    element,
    strike: Object.freeze({ gain, seconds }),
    finish: Object.freeze({ gain: 1, seconds: finishSeconds })
  });
}
const CHAINS = Object.freeze({
  "pb-060": chain("fire", 0.88, 0.15, 0.46),
  "pb-193": chain("fire", 0.75, 0.23, 0.46),
  "pb-049": chain("moon", 0.64, 0.105, 0.34),
  "pb-209": chain("moon", 0.68, 0.090, 0.39),
  "pb-010": chain("water", 0.69, 0.085, 0.31),
  "pb-312": chain("water", 0.74, 0.115, 0.37),
  "pb-223": chain("wood", 0.59, 0.068, 0.26)
});
function chainFor(id) {
  return Object.hasOwn(CHAINS, id) ? CHAINS[id] : null;
}
function sampleEnvelope(id, final) {
  const profile = chainFor(id);
  return final ? profile?.finish : profile?.strike;
}

// One damage receipt and its projectile confirmation share the same contact.
// EFFECTIVE follows the damage receipt, within the same simulation step.
export function relayAudioFrame(events) {
  const contacts = new Set();
  const modifiers = new Map();
  // A burst that carries no contact of its own (a nova, a plain zone): its damage receipts come just before it.
  const owners = new Map();
  let loose = [];
  let player, rival;
  for (const e of events) {
    if (e.type === "PLAYER_HIT" || e.type === "RIVAL_HIT") {
      if (e.type === "PLAYER_HIT") player = e;
      else rival = e;
      if (e.contact) contacts.add(e.contact);
      else loose.push(e);
    } else if (e.type === "EFFECTIVE") {
      const hit = e.target === "player" ? player : rival;
      if (hit && hit.t === e.t && !hit.guarded) {
        modifiers.set(hit, e.mult > 1 ? "super" : "resist");
      }
      if (e.target === "player") player = null;
      else rival = null;
    } else if ((e.type === "NOVA" || e.type === "ZONE_BURST") && e.moveId) {
      const struck = e.team === "player" ? "RIVAL_HIT" : "PLAYER_HIT";
      for (const hit of loose) if (hit.t === e.t && hit.type === struck) owners.set(hit, { moveId: e.moveId, actionId: e.actionId });
      loose = loose.filter((hit) => !owners.has(hit));
    } else if (e.type === "SKILL_HIT" && e.moveId && !e.contact && loose.at(-1)?.t === e.t) {
      // A shot that took no health (a powder, a shield in the way) follows its own receipt.
      owners.set(loose.pop(), { moveId: e.moveId, actionId: e.actionId });
    }
  }
  return { contacts, modifiers, owners };
}

// The wall a body is thrown against (WALL_SLAM), a partner landing on the field (RELAY_TAG_BURST), a reaction of the ground:
// the same step of the rules has that event too. A filmed send-in sounds as its partner lands, with the shockwave the player sees.
const HEARD_AS_CAUSE = new Set(["SLAM", "TAG_BURST", "SURFACE_REACT"]);

// Use the simulation's final flag, never the attacker's running combo count.
export function playRelayImpact(audio, event, options) {
  const contact = event.contact;
  const id = contact?.moveId;
  // Damage without a move whose cause has a sound of its own in the 3v3: that sound is the whole hit.
  if (!(contact ?? options.owner)?.moveId && !options.guarded && audio?.fight && HEARD_AS_CAUSE.has(event.source ?? event.cause)) return null;
  // A move with its own sounds: one for each blow. A guard keeps its answer, and so does a parry.
  // The few support moves that hurt later (a field that bursts) have no blow of their own: the engine's answers.
  const lateHurt = options.amount > 0 && audio?.moves?.isSupport((contact ?? options.owner)?.moveId) && !audio.moves.supportNow();
  if (!lateHurt && playMoveBlow(audio, event, options) && !options.guarded) return contact ?? null;
  // The guard's own answer (3v3); the rule's GUARD_BLOCK of the same instant and this receipt are one sound.
  if (options.guarded && audio?.fight?.play("block", { pan: options.pan, fallback: () => audio.playImpact(options) })) return null;
  const profile = chainFor(id);
  if (!profile) {
    audio?.playImpact(options);
    return null;
  }
  const final = contact.final === true;
  const played = audio?.playImpact({ ...options, moveId: id, element: profile.element, final,
    tier: final ? "heavy" : null });
  return played && !options.guarded && id === "pb-060" ? contact : null;
}

/** `beam`: "more" or "last" for a beam that strikes as long as somebody stands in it.
 *  The move's own blow for a damage receipt. False: the engine's voice answers. */
export function playMoveBlow(audio, event, { pan = 0, guarded = false, effectiveness = null, beam = null, owner = null } = {}) {
  const contact = event.contact ?? owner;
  return audio?.moves?.blow({ moveId: contact?.moveId, actionId: contact?.actionId, final: contact?.final === true || beam === "last", open: beam === "more", at: event.t, pan,
    silent: Boolean(guarded), gain: effectiveness === "super" ? 1.15 : effectiveness === "resist" ? 0.7 : 1 }) ?? false;
}

// Only replace the ground burst if the matching impact voice actually started.
export function meteorHasImpact(burst, contact) {
  return burst.moveId === "pb-060" && burst.instanceId != null &&
    contact?.instanceId === burst.instanceId && contact.actionId === burst.actionId;
}

/** `bossId`: the gatekeeper of this stage (campaign.mechanic.id); its own sounds load behind the start. */
export function createDataArenaAudio({ bus, bossStage = false, relay = false, bossId = null } = {}) {
  const output = bus?.output?.("sfx") ?? null;
  if (!output) return NOOP_AUDIO;
  const engine = createCombatMoveAudioEngine({
    getOutput: () => output,
    sampleEnvelope,
    // Each leaf also triggers the charge layer, seven times in about half a second.
    beamReleaseGain: id => id === "pb-223" ? 0.16 : id === "pb-102" ? 0.35 : id === "pb-119" ? 0.50 : 1,
    // Fists and feet share the metal palette. Trim stacked clangs without softening Sacred Sword.
    // The gatekeeper's unnamed metal strikes also carry a dedicated impact.
    // Trim the ringing sample, leaving partner move IDs and 3v3 untouched.
    metalAccentGain: id => bossStage && id == null ? .12 : Object.hasOwn(METAL_ACCENT, id) ? METAL_ACCENT[id] : (isMartialMove(id) && id !== "pb-239" ? 0.24 : 1)
  });
  // The 326 moves' own sounds. They stop with the engine: a pause, the end of a match, a new screen.
  const moves = createMoveSounds({ output });
  // ...and the 3v3 fight's: guard, dash, swap, burst, calls, ailments. Other modes keep the engine's.
  const fight = relay ? createFightSounds({ output }) : null;
  const mix = Object.freeze({ ...engine, moves, fight,
    quiet(...args) { moves?.hush(args[0] != null); fight?.hush(args[0] != null); return engine.quiet(...args); },
    suspend(...args) { moves?.stop(); fight?.stop(); return engine.suspend(...args); },
    dispose() { moves?.stop(); fight?.stop(); return engine.dispose(); },
    getDiagnostics: () => ({ ...engine.getDiagnostics(), moves: moves?.getDiagnostics() ?? null, fight: fight?.getDiagnostics() ?? null })
  });
  if (!bossStage) return mix;
  // Preload alongside the existing combat mix. No delayed callbacks own a beat.
  void primeGameSfxGroup('arena',output);
  // The gatekeeper's own layered sounds; the foley below and the engine answer for a file that is not here.
  const boss=createBossSounds({output,mechanicId:bossId});
  void boss?.prime();
  const voices=new Set();
  let release, duck;
  function stop() {
    boss?.stop();
    for(const handle of voices) handle.stop();
    voices.clear();
    release?.(); release=null;
    duck?.(); duck=null;
    engine.quiet(null);
  }
  /** What a beat does to everything else that sounds. */
  function clear(name) {
    if (name==='SKIP' || name==='BREAK') stop();
    if (name==='SKIP') mix.suspend(true);
    // A breath before the burst: the music dips for a tenth of a second and is back whole as its first full hit lands.
    if (name==='DUCK') duck=output.duckMusic?.({seconds:.1,db:6,recovery:.06});
    if (name==='VOICE' || name==='ENDING' || name==='HOLD') release??=output.holdMusicLow?.();
    if (name==='EXPEL') { release?.(); release=null; }
  }
  function cue(name,level=1) {
    clear(name);
    for (const [key,playbackRate,gain,fadeBy,delay=0] of BOSS_FOLEY[name]??[]) {
      const handle=playGameSfxSample('arena',key,output,{gain:gain*level,playbackRate,delay,fadeBy,pitchVariance:0,onStop:()=>voices.delete(handle)});
      if(handle) voices.add(handle);
    }
  }
  function playLamp(distance=0) {
    if (!boss?.tap(.82**distance)) cue('TAP',.82**distance);
    return engine.playLamp(distance);
  }
  return Object.freeze({...mix, cue, playLamp,
    /** One beat of the gatekeeper's fight (BOSS_BEAT). False: the older voices answer it (bossSound). */
    bossBeat(event,pan=0) {
      if (!boss?.answers(event)) return false;
      clear(event.beat);
      boss.beat(event,{pan});
      // The lantern's own flame goes on beside the sound of its going out.
      if (boss.zone()==='b6' && (event.beat==='KNEEL' || event.beat==='LAMP' && event.move!=='snuff')) playLamp();
      return true;
    },
    /** The gatekeeper stands before the team. False, or `older` a moment later: its file is not here. */
    bossEnter: (older=null)=>boss?.enter(older)??false,
    playBossStroke(stroke) {
      const older=()=>mix.playBossStroke?.(stroke)??false;
      // The new warnings lead up to the blow by themselves; the body that is hit has the knock of the 3v3 fight.
      if (stroke.release) return Boolean(boss?.warns()) || older();
      return 'shape' in stroke && mix.fight?.play('wallslam',{pan:stroke.pan,gain:.8,fallback:older}) || older();
    },
    suspend(){ stop(); mix.suspend(true); },
    dispose(){ stop(); boss?.dispose(); mix.dispose(); },
    getDiagnostics(){return {...mix.getDiagnostics(),foley:voices.size,boss:boss?.getDiagnostics()??null};}
  });
}

// CC0 samples from gameSfxSampleBank. Rate, gain, cut, optional tail offset.
export const BOSS_FOLEY={
  LOCK:[['METAL',.68,.47,.47],['guard_break',1.12,.48,.28]],
  SEIZE:[['WIND',.58,.58,.76],['beam_charge',.68,.34,.94]],
  KNOCK:[['WOOD',1.04,.48,.122]], ANSWER:[['WOOD',1.36,.52,.13],['METAL',1.62,.11,.17]],
  WILL:[['EARTH',.64,.38,.56]],
  // The burst and the expel land on the music's first full hit: their foley sits about 4 dB lower so the hit carries them.
  EXPEL:[['guard_break',.85,.32,.42],['heavy_slam',.74,.34,.65],['WIND',1.27,.26,.62,.08],['METAL',1.44,.16,.46,.15]],
  TAP:[['WOOD',1.65,.135,.069]], CLINK:[['WOOD',1.28,.13,.077]],
  WICK:[['METAL',1.6,.095,.068],['WOOD',1.53,.17,.078]], LEAVE:[['WOOD',1.5,.33,.14]], RETURN:[['FIRE',1.55,.44,.17]],
  INHALE:[['WIND',.91,.53,.43]], ASH:[['EARTH',.77,.61,.24],['WOOD',1.12,.24,.11]],
  OUT:[['dash',1.18,.26,.15]], BREAK:[['guard_break',.78,.74,.36]],
  RISE:[['EARTH',.65,.32,.43],['WOOD',.72,.27,.21,.27]],
  DRAW:[['WIND',.66,.46,.91],['beam_charge',.86,.29,1.14]],
  CLOSE:[['WATER',.86,.36,.53],['WIND',1.24,.22,.43]],
  PULSE0:[['METAL',.87,.27,.16],['WOOD',1.08,.43,.11]],
  PULSE1:[['METAL',1.15,.29,.14],['WOOD',1.36,.46,.1]],
  PULSE2:[['METAL',1.49,.32,.13],['WOOD',1.7,.49,.09]],
  UNFOLD:[['dash',.67,.63,.44],['WIND',1.15,.43,.48]],
  STAND:[['heavy_slam',.78,.38,.58],['guard_break',1.12,.21,.35],['WIND',.83,.24,.66,.08]],
  HIGH:[['METAL',1.3,.105,.15],['WOOD',1.55,.28,.13]], LOW:[['METAL',.9,.09,.18],['WOOD',1.08,.29,.15]],
  ARM:[['METAL',.64,.14,.27],['WOOD',.75,.38,.21]], CHARGE:[['beam_charge',.75,.61,.89]],
  SWISH:[['dash',1.22,.51,.27]], DROP:[['WIND',.76,.57,.34]],
  LEFT:[['WIND',1.22,.62,.33],['WOOD',1.14,.54,.21]],
  RIGHT:[['WIND',.8,.67,.41],['WOOD',.79,.66,.26]],
  FIRE:[['WIND',1.5,.65,.28],['dash',.91,.46,.29]],
  GUST:[['WIND',.68,.73,.48],['heavy_slam',1.32,.52,.26]],
  STOMP:[['heavy_slam',.65,.88,.56],['guard_break',.85,.44,.31],['FIRE',1.45,.36,.21,.08]],
  KNEE:[['heavy_slam',.85,.62,.37]], BREATH:[['WIND',.66,.38,.39]],
  DUEL:[['WOOD',.66,.75,.68],['EARTH',.82,.48,.55]],
  TIDE:[['WATER',.64,.78,.86],['WIND',.85,.38,.46]],
  FOOT:[['EARTH',.62,.8,.62],['FIRE',.75,.52,.52]],
  SHIELD:[['METAL',.61,.18,.45],['ICE',.93,.49,.36],['WOOD',.68,.51,.3]],
  FARSIGHT:[['WIND',.67,.75,.71],['WOOD',1.05,.52,.34]],
  LAMP:[['heavy_slam',.66,.82,.62],['WIND',.75,.5,.49]]
};
