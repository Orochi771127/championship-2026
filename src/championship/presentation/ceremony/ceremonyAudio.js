// Cues for the ceremony layer (2026-10-15; layered recordings since LAYERED_SFX_R3, 2026-12-23).
//
// A cue plays its recording from the sample bank; the oscillator voices below are the
// stand-in for one that could not load. Both play through the product audio bus's sfx
// category so mute, master and sfx volume apply. A cue that cannot play (no
// Web Audio, the context not yet allowed by a gesture, volume at zero) is
// silent rather than queued; nothing waits on a sound.
//
// One small graph per cue. Every voice is scheduled on the audio clock at
// start, so a cue needs no timer of its own, and stop() fades all of them in
// 15 ms (a skipped ceremony never leaves a chord ringing).

import { playGameSfxSample, primeGameSfxGroup } from "../gameSfxSampleBank.js";

const N = Object.freeze({
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, C7: 2093
});

/**
 * Each cue is a list of voices: [startSeconds, type, freq, toFreq|null, duration, peak].
 * "noise" voices are a band-passed burst; the frequency is the band centre.
 * Kept short and in one key (C major) so cues that follow each other agree.
 */
export const CEREMONY_CUES = Object.freeze({
  // A gate opening: a rising air sweep under a soft open fifth.
  gate: Object.freeze([
    [0, "noise", 900, 3200, 0.55, 0.22],
    [0.08, "sine", N.C5, null, 0.7, 0.16],
    [0.08, "sine", N.G5, null, 0.7, 0.12],
    [0.42, "triangle", N.C6, null, 0.45, 0.14]
  ]),
  // The catch lands on the card: a quick bright arpeggio and a sparkle.
  capture: Object.freeze([
    [0, "triangle", N.C6, null, 0.16, 0.34],
    [0.07, "triangle", N.E6, null, 0.16, 0.32],
    [0.14, "triangle", N.G6, null, 0.34, 0.34],
    [0.14, "noise", 6000, 9000, 0.22, 0.08]
  ]),
  // The reveal of what came home: two chimes and a held third.
  reward: Object.freeze([
    [0, "sine", N.G5, null, 0.5, 0.26],
    [0.12, "sine", N.C6, null, 0.6, 0.26],
    [0.12, "triangle", N.E6, null, 0.9, 0.12],
    [0.3, "noise", 5200, 8000, 0.3, 0.05]
  ]),
  // A title won: a short fanfare, a triad on a held octave.
  medal: Object.freeze([
    [0, "sawtooth", N.C5, null, 0.18, 0.12],
    [0.16, "sawtooth", N.E5, null, 0.18, 0.12],
    [0.32, "sawtooth", N.G5, null, 0.62, 0.13],
    [0.32, "triangle", N.C6, null, 1.1, 0.22],
    [0.32, "triangle", N.E6, null, 1.1, 0.12],
    [0.34, "noise", 4800, 8800, 0.5, 0.06]
  ]),
  // The tamer's rank rises: four steps up the ladder, then the top note rings over an open fifth.
  rankup: Object.freeze([
    [0, "triangle", N.C5, null, 0.14, 0.26],
    [0.11, "triangle", N.E5, null, 0.14, 0.26],
    [0.22, "triangle", N.G5, null, 0.14, 0.28],
    [0.33, "triangle", N.C6, null, 1.0, 0.3],
    [0.33, "sine", N.G5, null, 1.0, 0.14],
    [0.33, "sawtooth", N.C5, null, 0.5, 0.08],
    [0.36, "noise", 5200, 9200, 0.45, 0.06]
  ]),
  // A new form: a swell that resolves on a bell.
  evolve: Object.freeze([
    [0, "sine", N.C5, N.C6, 0.6, 0.16],
    [0.55, "triangle", N.E6, null, 0.9, 0.24],
    [0.55, "sine", N.C7, null, 1.2, 0.08],
    [0.55, "noise", 5600, 8000, 0.35, 0.06]
  ]),
  // Battle opening: a low hit and an upward slide.
  versus: Object.freeze([
    [0, "noise", 300, 120, 0.3, 0.3],
    [0, "square", 130.81, 98, 0.32, 0.12],
    [0.18, "sawtooth", N.G5, N.D6, 0.26, 0.1]
  ]),
  // Arcade evolution (2026-10-28; retimed 2026-12-19): four quickening notes, then the shell breaks on
  // a bright chord at 0.74 s -- the beat of the recorded sample, so either one lands on the burst
  // (cyberMorphEvolutionRunner.js CYBER_MORPH_SOUND starts the cue that much earlier).
  morph: Object.freeze([
    [0.2, "triangle", N.C5, null, 0.2, 0.2],
    [0.35, "triangle", N.E5, null, 0.18, 0.2],
    [0.5, "triangle", N.G5, null, 0.16, 0.2],
    [0.6, "triangle", N.C6, null, 0.14, 0.22],
    [0.74, "noise", 2400, 9000, 0.4, 0.14],
    [0.74, "sine", N.C6, null, 1.1, 0.2],
    [0.74, "triangle", N.G6, null, 1.1, 0.14]
  ]),
  // The light gathers before the form breaks: 1.74 s of rising air that ends on the burst.
  rise: Object.freeze([
    [0, "noise", 500, 4200, 1.45, 0.12],
    [0.1, "sine", 130.81, 523.25, 1.4, 0.16],
    [0.6, "triangle", N.C5, N.C6, 1.1, 0.08]
  ]),
  // Back to an egg: soft falling bells over a shimmer.
  revert: Object.freeze([
    [0, "noise", 5200, 7600, 1.2, 0.04],
    [0.1, "sine", N.G6, null, 0.8, 0.12],
    [0.45, "sine", N.E6, null, 0.8, 0.12],
    [0.8, "sine", N.C6, null, 1.0, 0.14],
    [1.2, "triangle", N.G5, null, 1.4, 0.16]
  ]),
  // A special's cut-in strip: an air whoosh and a metal hit.
  cutin: Object.freeze([
    [0, "noise", 800, 5200, 0.24, 0.18],
    [0.12, "square", 196, 147, 0.16, 0.1],
    [0.12, "triangle", N.G5, null, 0.3, 0.14]
  ]),
  // The tactile awakening cocoon (AWAKENING_OVERDRIVE_20261109): a low resonance thump on the first crack, a
  // rising sweep as the cracks spread and the light pillars burst out, then the shell shatters on a bright chord.
  cocoonCrack: Object.freeze([
    [0, "noise", 260, 90, 0.34, 0.34],
    [0, "sine", 65.41, 55, 0.7, 0.3],
    [0.04, "triangle", 130.81, null, 0.5, 0.12]
  ]),
  cocoonSpread: Object.freeze([
    [0, "sawtooth", 196, 880, 0.55, 0.12],
    [0, "noise", 900, 4200, 0.45, 0.14],
    [0.32, "triangle", N.G5, N.C6, 0.4, 0.16],
    [0.32, "sine", 98, 82.41, 0.6, 0.22]
  ]),
  cocoonShatter: Object.freeze([
    [0, "noise", 1800, 9800, 0.7, 0.36],
    [0, "square", 98, 49, 0.4, 0.18],
    [0.06, "triangle", N.C6, null, 1.1, 0.24],
    [0.06, "triangle", N.G6, null, 1.1, 0.16],
    [0.06, "sine", N.C7, null, 1.4, 0.08]
  ]),
  // A showcase hit on the training dummy.
  impact: Object.freeze([
    [0, "noise", 900, 180, 0.22, 0.32],
    [0, "square", 110, 70, 0.18, 0.14]
  ])
});

// The portrait strip shares its attack with the ultimate and launch; the training dummy is hit again and again.
const SAMPLE_GAIN = Object.freeze({ cutin: 0.8, impact: 0.8, rise: 0.9 });
// The big moments: the music steps back for them.
const ducksMusic = (name) => ['medal', 'evolve', 'versus', 'rankup'].includes(name);

/**
 * Play one cue through the bus output, or return null when it cannot.
 * @param {{context: AudioContext, destination: AudioNode}|null} output
 */
export function playCeremonyCue(name, output, { gain = 0.5, cues = CEREMONY_CUES, sampleGroup = null } = {}) {
  // `cues`: another table of the same shape (the story mode's cues, story/storyVnAudio.js).
  const voices = cues[name];
  const context = output?.context;
  if (!voices || !context || !output.destination || !(gain > 0)) return null;
  if (context.state !== "running") {
    // A gesture unlocks the shared context; this cue is not worth queueing.
    void context.resume?.().catch?.(() => {});
    return null;
  }
  const group = sampleGroup ?? (cues === CEREMONY_CUES ? "ceremony" : null);
  if (group) {
    let restoreMusic = null, standIn = null;
    const handle = playGameSfxSample(group, name, output, {
      // The recordings carry their own loudness; `gain` is the synthesized voices' level.
      gain: group === "ceremony" ? SAMPLE_GAIN[name] ?? 1 : 1,
      late: true,
      onStart: (ms) => { if (group === "ceremony" && ducksMusic(name)) restoreMusic = output.duckMusic?.({ seconds: ms / 1000 }) ?? null; },
      // The recording did not come in time: the synthesized voice answers.
      onMiss: () => { if (context.state === "running") standIn = synthesizeCue(name, voices, output, gain); },
      onStop: () => { if (typeof restoreMusic === "function") { const fn = restoreMusic; restoreMusic = null; fn(); } }
    });
    // The rest of the group after the one that is wanted now.
    primeGameSfxGroup(group, output);
    if (handle) return Object.freeze({ durationMs: handle.durationMs, stop() { (standIn ?? handle).stop(); } });
  }
  return synthesizeCue(name, voices, output, gain);
}

function synthesizeCue(name, voices, output, gain) {
  const context = output.context;
  const master = context.createGain();
  master.gain.value = gain;
  master.connect(output.destination);
  const nodes = new Set();
  const t0 = context.currentTime + 0.01;
  let end = t0;
  let tail = null;
  for (const [at, type, freq, to, duration, peak] of voices) {
    const start = t0 + at;
    const stop = start + duration;
    const latest = stop >= end;
    end = Math.max(end, stop);
    const amp = context.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + Math.min(0.02, duration / 4));
    amp.gain.exponentialRampToValueAtTime(0.0001, stop);
    amp.connect(master);
    let source;
    if (type === "noise") {
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      source = context.createBufferSource();
      source.buffer = buffer;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 1.4;
      band.frequency.setValueAtTime(freq, start);
      if (to) band.frequency.exponentialRampToValueAtTime(to, stop);
      source.connect(band);
      band.connect(amp);
      nodes.add(band);
    } else {
      source = context.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(freq, start);
      if (to) source.frequency.exponentialRampToValueAtTime(to, stop);
      source.connect(amp);
    }
    if (latest) tail = source;
    nodes.add(source);
    nodes.add(amp);
    source.start(start);
    source.stop(stop + 0.02);
  }
  let stopped = false;
  // Existing major presentation cues are the event boundary. Keep this small
  // and optional so sample fixtures and non-product callers retain their graph.
  const restoreMusic = ducksMusic(name)
    ? output.duckMusic?.({ seconds: end - context.currentTime }) : null;
  const release = () => {
    if (typeof restoreMusic === 'function') restoreMusic();
    for (const node of nodes) { try { node.disconnect(); } catch { /* already gone */ } }
    nodes.clear();
    try { master.disconnect(); } catch { /* already gone */ }
  };
  // The graph frees itself once the last voice is past; no timer is kept.
  tail.onended = () => { stopped = true; release(); };
  return Object.freeze({
    durationMs: Math.round((end - t0) * 1000),
    stop() {
      if (stopped) return;
      stopped = true;
      const now = context.currentTime;
      try { master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now); master.gain.linearRampToValueAtTime(0, now + 0.015); } catch { /* closed */ }
      for (const node of nodes) { if (typeof node.stop === "function") { try { node.stop(now + 0.02); } catch { /* not started or done */ } } }
      // Disconnect after the fade, on the audio clock's terms.
      tail.onended = release;
    }
  });
}
