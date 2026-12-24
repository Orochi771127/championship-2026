// Remastered Procedural Battle & 666-Move Foley Synthesizer (Web Audio API, 2026-11-22).
//
// Powered by `combatMoveAudioEngine.js` (dual-stage Compressor + Brickwall Limiter +
// High-Shelf EQ + WaveShaper warmth + Stereo Pan + White/Pink/Brown/Crackle noise banks
// + 2-operator FM synthesis + canonical 10-element acoustic timbres).
// Zero ROM samples, zero external audio assets, zero extra AudioContexts: plugs directly
// into the shared product SFX bus (`settings.audio.output('sfx')`).
//
// LAYERED_SFX_R3_20261224: `begin` puts the battle's own layered recordings in front (battleMoveSounds.js). They
// answer the events in `observe`; this engine is the voice of whatever has no file, or whose file is not here yet.

import { statusAilmentLook } from "./battleStatusAilmentFx.js";
import { createBattleMoveSounds } from "./battleMoveSounds.js";
import { createCombatMoveAudioEngine } from "../combatMoveAudioEngine.js";
import { resolveMoveSpecV2 } from "../../modes/dataArena/dataArenaMoveCatalogV2.js";

function normalizeTurnMoveId(moveId) {
  if (typeof moveId === "number" && Number.isInteger(moveId) && moveId >= 31) return `own-${moveId}`;
  return moveId ?? null;
}

const STATUS_SOUNDS = Object.freeze({
  stunned: "paralyze", charmed: "support", frozen: "freezeSnap", rage: "roar",
  confused: "refused", slowed: "slow", poisoned: "poison", bleeding: "claw",
  sleep: "sleep", electrified: "shockArc", petrified: "crack", cursed: "shatter", burning: "burn"
});

export function statusCueFor(status) {
  if (typeof status === "number") return STATUS_SOUNDS[statusAilmentLook(status)] ?? null;
  const name = String(status ?? "").toLowerCase();
  if (/^\d+$/.test(name)) return statusCueFor(Number(name));
  if (Object.hasOwn(STATUS_SOUNDS, name)) return STATUS_SOUNDS[name];
  if (/^(slp|hypno)$/.test(name)) return "sleep";
  if (/^(freeze|frz|root|ice)$/.test(name)) return "freezeSnap";
  if (/^(paralyze|para|par|stun|shock)$/.test(name)) return "paralyze";
  if (/^(poison|psn|tox|venom)$/.test(name)) return "poison";
  if (/^(burn|brn|fire)$/.test(name)) return "burn";
  return name === "slow" ? "slow" : null;
}

export function createBattleImpactAudio({ getOutput, now = () => Date.now() } = {}) {
  const engine = createCombatMoveAudioEngine({ getOutput, now });
  let sounds = null, disposed = false;

  /** Load this battle's recordings. Resolves false when they cannot be had: the older sample layer then plays on. */
  function begin({ view, movesOf, pace, bank = null } = {}) {
    if (disposed) return Promise.resolve(false);
    sounds?.dispose();
    const own = sounds = createBattleMoveSounds({ output: getOutput?.() ?? null, movesOf, pace, bank });
    if (!own) return Promise.resolve(false);
    // The older layer hears every event itself: once it is asked for, these recordings must not come back beside it.
    return own.prime(view).then((here) => { if (!here && sounds === own) { own.dispose(); sounds = null; } return here; });
  }

  function playMove({ moveId = null, element = null, archetype = null, ultimate = false, pan = 0 } = {}) {
    const normId = normalizeTurnMoveId(moveId);
    const spec = normId != null ? resolveMoveSpecV2(normId) : null;
    return engine.playMove({
      archetype: archetype ?? spec?.v2Archetype ?? "HOMING_ORB",
      element: element ?? spec?.paletteKey ?? null,
      moveId: normId,
      phase: "release",
      ultimate: Boolean(ultimate),
      pan
    });
  }

  function playHit({ tier = "light", critical = false, combo = 1, element = null, moveId = null, effectiveness = "neutral", guarded = false, pan = 0 } = {}) {
    const normId = normalizeTurnMoveId(moveId);
    const spec = normId != null ? resolveMoveSpecV2(normId) : null;
    return engine.playImpact({
      archetype: spec?.v2Archetype,
      tier: critical ? "crit" : tier,
      critical: Boolean(critical),
      combo,
      element: element ?? spec?.paletteKey ?? null,
      moveId: normId,
      effectiveness,
      guarded: Boolean(guarded),
      pan
    });
  }

  function playStatus({ status = null, pan = 0 } = {}) {
    const cue = statusCueFor(status);
    return cue ? engine.playCue(cue, { pan }) : false;
  }

  function playKo({ pan = 0 } = {}) {
    return engine.playCue("ko", { pan });
  }

  function playUltimate({ element = null, moveId = null, pan = 0 } = {}) {
    const normId = normalizeTurnMoveId(moveId);
    const ok = engine.playCue("ultimate", { pan });
    if (ok && (element || normId)) {
      const spec = normId != null ? resolveMoveSpecV2(normId) : null;
      engine.playMove({
        archetype: spec?.v2Archetype ?? "STREAM_BEAM",
        element: element ?? spec?.paletteKey ?? null,
        moveId: normId,
        ultimate: true,
        pan
      });
    }
    return ok;
  }

  function playSupport(kind = "support", { pan = 0 } = {}) {
    if (kind === "skillCard" && sounds?.card()) return true;
    const cue = kind === "skillCard" ? "skillCard" : kind === "heal" ? "heal" : "support";
    return engine.playCue(cue, { pan });
  }

  function playDropPick() {
    return sounds?.pick() || engine.playDropPick();
  }

  /** Tier-2 burst halo descent: ring 0..4 lands (a chime climbing a step each time) or the light pillar rises. */
  function playBurstHalo(step = 0, { pan = 0 } = {}) {
    return sounds?.halo(step, pan) || engine.playCue(step === 'pillar' ? 'haloPillar' : `haloRing${Math.max(0, Math.min(4, step | 0))}`, { pan });
  }

  return Object.freeze({
    begin,
    /** One drawn frame's events: the ones answered here must not be played again. */
    observe: (events, frame) => sounds?.observe(events, frame) ?? null,
    playMove,
    playHit,
    playStatus,
    playKo,
    playUltimate,
    playSupport,
    playDropPick,
    playBurstHalo,
    getDiagnostics: () => engine.getDiagnostics(),
    getLayeredDiagnostics: () => sounds?.getDiagnostics() ?? null,
    dispose() { disposed = true; sounds?.dispose(); sounds = null; return engine.dispose(); }
  });
}
