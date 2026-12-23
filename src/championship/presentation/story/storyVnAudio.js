// Story mode sound cues (OWNER_APPROVED_ADAPTATION 2026-11-11). Recordings
// from the sample bank's "story" group, with the ceremony synth
// (ceremony/ceremonyAudio.js) as the stand-in. They play through the product audio bus's
// sfx output, so mute, master and sfx volume apply; a cue that cannot play is
// silent, and nothing waits on a sound.

import { playCeremonyCue } from "../ceremony/ceremonyAudio.js";

import { ceremonyAudioOutput } from "../ceremony/ceremonyRunner.js";
import { playGameSfxSample, primeGameSfxSample } from "../gameSfxSampleBank.js";
import { STAGE_MUSIC } from "../../data/storyVnStageLanguage.js";

const N = Object.freeze({ G4: 392, C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.51, G6: 1567.98 });

/** [startSeconds, type, freq, toFreq|null, duration, peak] per voice, as the ceremony cues. */
export const STORY_VN_CUES = Object.freeze({
  // Someone answers when spoken to: two soft blips.
  talk: Object.freeze([[0, "triangle", N.E5, null, 0.08, 0.18], [0.09, "triangle", N.G5, null, 0.1, 0.16]]),
  // A clue: a small glint.
  discover: Object.freeze([[0, "sine", N.C6, N.G6, 0.18, 0.18], [0.05, "noise", 6200, 9000, 0.14, 0.05]]),
  // Through an exit: a soft step of air.
  step: Object.freeze([[0, "noise", 700, 1800, 0.22, 0.12]]),
  // A choice or the request board opens: a pluck.
  choice: Object.freeze([[0, "triangle", N.A5, null, 0.12, 0.16], [0.06, "sine", N.E6, null, 0.16, 0.08]]),
  // A bond moment: a warm open chord and a sparkle.
  bond: Object.freeze([[0, "sine", N.C5, null, 0.7, 0.14], [0, "sine", N.G5, null, 0.7, 0.1], [0.12, "triangle", N.E6, null, 0.5, 0.14], [0.2, "noise", 5600, 8400, 0.3, 0.05]]),
  // The warning card: a low two-tone.
  warning: Object.freeze([[0, "square", N.G4, null, 0.16, 0.08], [0.2, "square", N.G4, null, 0.16, 0.08]]),
  // A chapter cleared: a bright little arpeggio.
  clear: Object.freeze([[0, "triangle", N.C6, null, 0.14, 0.22], [0.08, "triangle", N.E6, null, 0.14, 0.2], [0.16, "triangle", N.G6, null, 0.4, 0.22]])
});

const VOICE_ARCHETYPES = Object.freeze({
  aichan: { type: "sine", base: 698.46, step: 1.12, dur: 0.065, gain: 0.12 },
  partner: { type: "triangle", base: 587.33, step: 1.1, dur: 0.06, gain: 0.12 },
  lord: { type: "sine", base: 207.65, step: 0.94, dur: 0.11, gain: 0.13 },
  saku: { type: "sine", base: 246.94, step: 0.96, dur: 0.1, gain: 0.12 },
  boss: { type: "triangle", base: 293.66, step: 0.96, dur: 0.085, gain: 0.11 },
  tamer: { type: "triangle", base: 440.0, step: 1.05, dur: 0.055, gain: 0.1 },
  creature: { type: "triangle", base: 523.25, step: 1.07, dur: 0.055, gain: 0.1 }
});
const BOSS_SPEAKERS = new Set(["tree", "sea", "lava", "hawk", "abyss", "emperor"]);
const TAMER_SPEAKERS = new Set(["hush", "rival", "envoy", "caretaker", "registrar", "mechanic", "subaru", "victor", "host", "charlotte"]);
const PITCH_JITTER = [0.96, 1.03, 0.985, 1.045, 0.97, 1.015];

function voiceArchetype(speaker) {
  if (speaker === "aichan") return VOICE_ARCHETYPES.aichan;
  if (speaker === "partner") return VOICE_ARCHETYPES.partner;
  if (speaker === "lord") return VOICE_ARCHETYPES.lord;
  if (speaker === "saku") return VOICE_ARCHETYPES.saku;
  if (BOSS_SPEAKERS.has(speaker)) return VOICE_ARCHETYPES.boss;
  if (TAMER_SPEAKERS.has(speaker)) return VOICE_ARCHETYPES.tamer;
  return VOICE_ARCHETYPES.creature;
}

/** Play a story cue on an audio output ({ context, destination }); returns the cue's handle or null. */
export function playStoryVnCue(name, output, { gain = 0.32 } = {}) {
  if (!STORY_VN_CUES[name]) return null;
  return playCeremonyCue(name, output, { gain, cues: STORY_VN_CUES, sampleGroup: "story" });
}

// Use the host's transport. Never open a second music player or AudioContext.
export function createStorySound({ doc, music, cue, output = ceremonyAudioOutput }) {
  const voices = new Set();
  let serial = 0, voiceIndex = 0, duck = null, disposed = false, previous, changed = false, crowd = null;
  function stop() {
    serial++;
    for (const v of voices) v.stop?.();
    voices.clear(); crowd = null; duck?.(); duck = null;
  }
  function track(v) {
    if (!v?.stop) return;
    if (voices.size >= 12) {
      const first = voices.values().next().value;
      first.stop(); voices.delete(first);
    }
    voices.add(v);
  }
  function sample(key, options = {}) {
    const out = output();
    if (!out || disposed || doc.hidden) return;
    const id = serial, asked = Date.now();
    const start = () => {
      // The scenes set these levels against the first recordings; the r3 ones are 2 dB louder.
      const voice = playGameSfxSample("opening", key, out, { ...options, gain: (options.gain ?? 0.85) * 0.8, lazyLoad: false,
        onStop: () => voices.delete(voice) });
      track(voice);
      if (voice && key.startsWith("crowd-")) crowd = voice;
      return voice;
    };
    if (!start()) void primeGameSfxSample("opening", key, out).then(() => {
      if (!disposed && !doc.hidden && serial === id && Date.now() - asked < 180) start();
    }).catch(() => {});
  }
  function score(key) {
    if (!music || disposed) return;
    if (!changed) { previous = music.inspect?.(); changed = true; }
    music.setScene(STAGE_MUSIC[key]);
  }
  return {
    sample, stop, score,
    prime(keys) {
      const out = output();
      if (out) for (const key of keys) void primeGameSfxSample("opening", key, out).catch(() => {});
    },
    cue(key) {
      if (disposed || doc.hidden) return;
      try { track(cue(key)); } catch { /* silent */ }
    },
    voice(speaker, mood = "calm") {
      const out = output();
      if (!out?.context || !out?.destination || disposed || doc.hidden || !speaker || speaker === "narrator") return;
      const profile = voiceArchetype(speaker);
      const jitter = PITCH_JITTER[voiceIndex++ % PITCH_JITTER.length];
      const moodShift = mood === "happy" || mood === "shock" ? 1.08 : mood === "sad" ? 0.9 : mood === "angry" ? 0.96 : 1;
      const f1 = profile.base * jitter * moodShift;
      const f2 = f1 * (mood === "sad" ? 0.92 : profile.step);
      try {
        const ctx = out.context, now = ctx.currentTime;
        const osc = ctx.createOscillator(), env = ctx.createGain();
        osc.type = mood === "angry" ? "triangle" : profile.type;
        osc.frequency.setValueAtTime(f1, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(80, f2), now + profile.dur);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(profile.gain, now + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, now + profile.dur + 0.03);
        osc.connect(env); env.connect(out.destination);
        osc.start(now); osc.stop(now + profile.dur + 0.04);
        const handle = { stop() { try { env.gain.cancelScheduledValues(ctx.currentTime); env.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.015); osc.stop(ctx.currentTime + 0.02); } catch {} } };
        osc.onended = () => voices.delete(handle);
        track(handle);
      } catch { /* silent */ }
    },
    hush() {
      stop(); score("off");
      duck = output()?.duckMusic?.({ seconds: 1.6 });
    },
    crowd(mood) {
      crowd?.stop(); crowd = null; serial++;
      if (mood === "cheer") sample("crowd-win", { gain: .44 });
      if (mood === "flat") sample("crowd-chant", { gain: .4 });
    },
    dispose() {
      stop(); disposed = true;
      if (changed) music.setScene(previous?.requestedCue ?? previous?.cue ?? null, null, previous?.scene);
    }
  };
}
