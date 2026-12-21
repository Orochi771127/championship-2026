// Data Arena -- Remastered Broadcast-Mastered Procedural 666-Move & Combat SFX Engine (2026-11-22).
//
// Powered by `combatMoveAudioEngine.js` (dual-stage Compressor + Brickwall Limiter +
// High-Shelf ear-fatigue EQ + WaveShaper warmth + Stereo Pan + White/Pink/Brown/Crackle
// noise banks + true 2-operator FM synthesis + Sqrt concurrent-voice auto-ducking).
// Zero external audio files; routes through settings.audio's shared "sfx" category.

import { createCombatMoveAudioEngine } from "../combatMoveAudioEngine.js";
import { isMartialMove } from "./dataArenaPbPartLibrary.js";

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
  let player, rival;
  for (const e of events) {
    if (e.type === "PLAYER_HIT" || e.type === "RIVAL_HIT") {
      if (e.type === "PLAYER_HIT") player = e;
      else rival = e;
      if (e.contact) contacts.add(e.contact);
    } else if (e.type === "EFFECTIVE") {
      const hit = e.target === "player" ? player : rival;
      if (hit && hit.t === e.t && !hit.guarded) {
        modifiers.set(hit, e.mult > 1 ? "super" : "resist");
      }
      if (e.target === "player") player = null;
      else rival = null;
    }
  }
  return { contacts, modifiers };
}

// Use the simulation's final flag, never the attacker's running combo count.
export function playRelayImpact(audio, event, options) {
  const contact = event.contact;
  const id = contact?.moveId;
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

// Only replace the ground burst if the matching impact voice actually started.
export function meteorHasImpact(burst, contact) {
  return burst.moveId === "pb-060" && burst.instanceId != null &&
    contact?.instanceId === burst.instanceId && contact.actionId === burst.actionId;
}

export function createDataArenaAudio({ bus, bossStage = false } = {}) {
  const output = bus?.output?.("sfx") ?? null;
  if (!output) return NOOP_AUDIO;
  return createCombatMoveAudioEngine({
    getOutput: () => output,
    sampleEnvelope,
    // Each leaf also triggers the charge layer, seven times in about half a second.
    beamReleaseGain: id => id === "pb-223" ? 0.16 : id === "pb-102" ? 0.35 : id === "pb-119" ? 0.50 : 1,
    // Fists and feet share the metal palette. Trim stacked clangs without softening Sacred Sword.
    // The gatekeeper's unnamed metal strikes also carry a dedicated impact.
    // Trim the ringing sample, leaving partner move IDs and 3v3 untouched.
    metalAccentGain: id => bossStage && id == null ? .12 : Object.hasOwn(METAL_ACCENT, id) ? METAL_ACCENT[id] : (isMartialMove(id) && id !== "pb-239" ? 0.24 : 1)
  });
}
