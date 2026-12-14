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

// Keep a gap between the six closely spaced meteors and between the four
// rushes. The confirmed finisher gets a longer tail even on a fresh combo.
const METEOR = Object.freeze({ gain: 0.88, seconds: 0.15 });
const RUSH = Object.freeze({ gain: 0.75, seconds: 0.23 });
const FINISH = Object.freeze({ gain: 1, seconds: 0.46 });
function fireEnvelope(id, final) {
  if (id === "pb-060") return final ? FINISH : METEOR;
  if (id === "pb-193") return final ? FINISH : RUSH;
  return null;
}

// Use the simulation's final flag, never the attacker's running combo count.
export function playRelayImpact(audio, event, options) {
  const contact = event.contact;
  const id = contact?.moveId;
  if (id !== "pb-060" && id !== "pb-193") {
    audio?.playImpact(options);
    return null;
  }
  const final = contact.final === true;
  const played = audio?.playImpact({ ...options, moveId: id, element: "fire", final,
    tier: final ? "heavy" : null });
  return played && !options.guarded && id === "pb-060" ? contact : null;
}

// Only replace the ground burst if the matching impact voice actually started.
export function meteorHasImpact(burst, contact) {
  return burst.moveId === "pb-060" && burst.instanceId != null &&
    contact?.instanceId === burst.instanceId && contact.actionId === burst.actionId;
}

export function createDataArenaAudio({ bus } = {}) {
  const output = bus?.output?.("sfx") ?? null;
  if (!output) return NOOP_AUDIO;
  return createCombatMoveAudioEngine({
    getOutput: () => output,
    fireEnvelope,
    // The charge sample retriggers for every bolt, including the second gear.
    beamReleaseGain: id => id === "pb-102" ? 0.35 : id === "pb-119" ? 0.50 : 1,
    // Fists and feet share the metal palette. Trim stacked clangs without softening Sacred Sword.
    metalAccentGain: id => Object.hasOwn(METAL_ACCENT, id) ? METAL_ACCENT[id] : (isMartialMove(id) && id !== "pb-239" ? 0.24 : 1)
  });
}
