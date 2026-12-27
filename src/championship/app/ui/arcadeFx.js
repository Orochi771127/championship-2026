// Arcade UI motion and sound (Owner 2026-10-26): every press, card, sheet and result
// gets the arcade rebuild's synthesized sound and screen-space juice.
//
// Sound: the rebuild's SoundEngine voices (cyber-partner-arcade src/core/sound.js),
// synthesized from oscillators and a noise burst, played through the product audio
// bus's sfx category so mute, master and sfx volume apply. Nothing is decoded from a
// file; a cue that cannot play is silent rather than queued.
//
// Juice: one fixed, click-through canvas of pixel particles, floating numbers,
// stepped shake, toasts, squash-and-stretch and 3D card tilt. Particles animate in a
// requestAnimationFrame loop that runs only while particles are alive; it is
// presentation-only and never touches simulation, input or the Pixi ticker.
//
// Screens ask for a result effect with one DOM event, so no game module imports this:
//   target.dispatchEvent(new CustomEvent("cm-fx", { bubbles: true, detail: { kind, text } }))
// kinds: purchase · denied · snap · unsnap · open · close · toggle · sparkle · levelup · shutter
// Cyber Gachapon kinds (a real pull, smelt or item use behind each): gacha-crank (detail.ticks),
// gacha-tumble · gacha-drop (detail.ticks) · gacha-rattle · gacha-crack (detail.rarity) ·
// gacha-card (detail.rarity) · gacha-smelt · gacha-slot · gacha-use

import { FIRST_PRESS_KEYS, GACHA_PREWARM_KEYS, TITLE_PAGE_KEYS, UI_PREWARM_KEYS, fetchGameSfxAhead, playGameSfxSample, primeGameSfxGroup, resolveGameSfxPath } from "../../presentation/gameSfxSampleBank.js";

const INK = "#14141f";

// The synthesized voice that stands in for a recording that could not load.
const VOICE_FOR = Object.freeze({
  tap: "click", purchase: "coin", damage: "hit", open: "whoosh", close: "back", notice: "sparkle", danger: "denied", curse: "denied",
  gachaJackpot: "gachaCrack"
});

const UI_PITCH_VARIED = new Set(["tap", "click", "damage", "hit", "snap", "unsnap", "toggle", "gachaRatchet", "card", "gachaCard"]);

// ---------------------------------------------------------------- sound

// The r3 recordings carry their own loudness: a key sits a few dB over the scene music, a prize well over it.
// Only sounds that pile up are lowered here. A pull layers the crank over the tumble and can reveal ten cards
// 55 ms apart; a world fight lands several hits a second.
const SAMPLE_GAIN = Object.freeze({
  gachaRatchet: 0.6, gachaClunk: 0.9, gachaDrop: 0.8, gachaRattle: 0.8, gachaRise: 0.85, gachaCrack: 0.85, gachaJackpot: 0.9,
  gachaCard: 0.6, gachaShine: 0.55, card: 0.9, sparkle: 0.9, hit: 0.7, damage: 0.7, danger: 0.9, curse: 0.9
});
// Heard soon after the first press, each at a moment that cannot wait for a download.
const CEREMONY_PREWARM = Object.freeze(["gate", "capture", "reward", "versus", "cutin"]);

export class ArcadeSound {
  constructor(getOutput) {
    this.getOutput = getOutput;
    this.noiseBuffers = new WeakMap();
    this.lastHoverAt = -Infinity;
    this.warmed = new WeakSet();
    this.awake = false;
    /** Counts what was played, so a plain button knows whether its action already answered. */
    this.played = 0;
  }
  /** The bus output when it can play right now, else null. */
  out() {
    const output = this.getOutput?.();
    const context = output?.context;
    return context && output.destination && context.state === "running" ? output : null;
  }
  noiseBuffer(context) {
    let buffer = this.noiseBuffers.get(context);
    if (!buffer) {
      buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate)), context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffers.set(context, buffer);
    }
    return buffer;
  }
  tone(o, { type = "square", f0, f1 = f0, dur, gain = 0.2, delay = 0, attack = 0.002, sweep = "exp" }) {
    const ctx = o.context, t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) {
      if (sweep === "exp") osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      else osc.frequency.linearRampToValueAtTime(f1, t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(o.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }
  /** A tone through a low-pass filter with a soft attack and an exponential tail (no raw square buzz). */
  softTone(o, { type = "triangle", f0, f1 = f0, dur, gain = 0.15, delay = 0, attack = 0.015, cutoff = 2400, q = 0.7 }) {
    const ctx = o.context, t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + dur);
    filter.type = "lowpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    osc.connect(filter).connect(g).connect(o.destination);
    osc.start(t);
    osc.stop(t + attack + dur + 0.03);
  }
  noise(o, { dur, gain = 0.2, delay = 0, filter = "bandpass", f0 = 1200, f1 = f0, q = 1 }) {
    const ctx = o.context, t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const biq = ctx.createBiquadFilter();
    biq.type = filter;
    biq.Q.value = q;
    biq.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) biq.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(biq).connect(g).connect(o.destination);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }
  /** Before the first press there is no context to decode for: only the files come. That press asks for what is still missing. */
  fetchAhead(keys) { if (!this.awake) void fetchGameSfxAhead("ui", keys); }
  /** Ask once per context for the sounds every screen needs. Decoding works before the page may be heard. */
  warm(output) {
    if (this.warmed.has(output.context)) return;
    this.warmed.add(output.context);
    this.awake = true;
    void primeGameSfxGroup("ui", output, { keys: UI_PREWARM_KEYS });
    void primeGameSfxGroup("ceremony", output, { keys: CEREMONY_PREWARM });
  }
  /** The page's first press unlocks the sound a moment later: that press answers then. */
  wake(name, arg) {
    const output = this.getOutput?.(), context = output?.context;
    if (!output?.destination || context?.state !== "suspended" || typeof context.resume !== "function") return;
    this.warm(output);
    const pressed = Date.now();
    void context.resume().then(() => { if (Date.now() - pressed < 300) this.play(name, arg); }).catch(() => {});
  }
  /** Play one named cue; false when it could not play. */
  play(name, arg) {
    const o = this.out();
    const voice = ARCADE_CUES[name] ?? ARCADE_CUES[VOICE_FOR[name]];
    const hasSample = Boolean(resolveGameSfxPath("ui", name));
    if (!o || (!voice && !hasSample)) return false;
    if (name === "hover") {
      const now = globalThis.performance?.now?.() ?? Date.now();
      if (now - this.lastHoverAt < 45) return false;
      this.lastHoverAt = now;
    }
    this.played += 1;
    this.warm(o);
    if (hasSample) {
      const delay = name === "gachaDrop" ? Number(arg?.delay) || 0 : /^gacha/.test(name) ? Number(arg) || 0 : 0;
      const trim = name === "gachaDrop" ? Number(arg?.gain) || 1 : 1;
      // Two title partners, two voices; a key switched off answers lower.
      const rate = name === "chirp" ? Number(arg) || 1 : name === "toggle" && arg === false ? 0.92 : 1;
      if (playGameSfxSample("ui", name, o, {
        gain: (SAMPLE_GAIN[name] ?? 1) * trim, delay, playbackRate: rate, late: true,
        pitchVariance: UI_PITCH_VARIED.has(name) ? 0.03 : 0,
        // The file did not come in time: the voice answers after what is left of the wait.
        onMiss: (left) => { if (voice && this.out()) voice(this, o, delay > 0 ? (name === "gachaDrop" ? { ...arg, delay: left } : left) : arg); }
      })) return true;
    }
    if (!voice) return false;
    voice(this, o, arg);
    return true;
  }
}

/** The rebuild's voices, unchanged in pitch, length and gain. */
export const ARCADE_CUES = Object.freeze({
  hover: (s, o) => s.tone(o, { type: "triangle", f0: 900, f1: 1300, dur: 0.025, gain: 0.16, attack: 0.001 }),
  click: (s, o) => {
    s.tone(o, { type: "square", f0: 320, f1: 90, dur: 0.075, gain: 0.13 });
    s.tone(o, { type: "triangle", f0: 320, f1: 90, dur: 0.075, gain: 0.3 });
    s.noise(o, { dur: 0.018, gain: 0.12, filter: "highpass", f0: 3000 });
  },
  snap: (s, o) => {
    s.tone(o, { type: "square", f0: 220, f1: 200, dur: 0.042, gain: 0.16 });
    s.tone(o, { type: "triangle", f0: 220, dur: 0.042, gain: 0.22 });
    s.tone(o, { type: "square", f0: 440, f1: 430, dur: 0.048, gain: 0.14, delay: 0.042 });
    s.tone(o, { type: "triangle", f0: 440, dur: 0.048, gain: 0.2, delay: 0.042 });
    s.noise(o, { dur: 0.03, gain: 0.18, filter: "bandpass", f0: 2400, q: 2 });
    s.noise(o, { dur: 0.05, gain: 0.12, filter: "lowpass", f0: 500, delay: 0.04 });
  },
  unsnap: (s, o) => {
    s.tone(o, { type: "square", f0: 440, f1: 380, dur: 0.04, gain: 0.12 });
    s.tone(o, { type: "triangle", f0: 220, f1: 150, dur: 0.06, gain: 0.22, delay: 0.04 });
    s.noise(o, { dur: 0.08, gain: 0.16, filter: "lowpass", f0: 900, f1: 200 });
  },
  burst: (s, o, delay = 0) => {
    s.noise(o, { dur: 0.7, gain: 0.45, filter: "lowpass", f0: 6000, f1: 120, delay });
    s.tone(o, { type: "sine", f0: 140, f1: 38, dur: 0.6, gain: 0.55, delay });
    for (const f of [1047, 1319, 1568, 2093]) s.tone(o, { type: "triangle", f0: f, dur: 0.9, gain: 0.07, delay: delay + 0.02 });
  },
  hit: (s, o) => {
    s.noise(o, { dur: 0.11, gain: 0.4, filter: "lowpass", f0: 2600, f1: 300 });
    s.tone(o, { type: "square", f0: 190, f1: 55, dur: 0.12, gain: 0.2 });
  },
  crit: (s, o) => {
    ARCADE_CUES.hit(s, o);
    s.noise(o, { dur: 0.25, gain: 0.3, filter: "bandpass", f0: 4000, f1: 800, q: 1.4, delay: 0.02 });
    s.tone(o, { type: "square", f0: 1568, f1: 2093, dur: 0.12, gain: 0.09, delay: 0.05 });
    s.tone(o, { type: "sine", f0: 90, f1: 32, dur: 0.35, gain: 0.5 });
  },
  chirp: (s, o, pitch = 1) => {
    const p = pitch * (0.94 + Math.random() * 0.12);
    s.tone(o, { type: "triangle", f0: 620 * p, f1: 1180 * p, dur: 0.09, gain: 0.22 });
    s.tone(o, { type: "square", f0: 1180 * p, f1: 760 * p, dur: 0.11, gain: 0.07, delay: 0.085 });
    s.tone(o, { type: "sine", f0: 900 * p, f1: 1400 * p, dur: 0.07, gain: 0.15, delay: 0.17 });
  },
  whoosh: (s, o) => s.noise(o, { dur: 0.16, gain: 0.2, filter: "bandpass", f0: 600, f1: 3200, q: 1.5 }),
  sparkle: (s, o) => [2093, 2637, 3136].forEach((f, i) => s.tone(o, { type: "triangle", f0: f, dur: 0.12, gain: 0.08, delay: i * 0.05 })),
  levelup: (s, o) => [523, 659, 784, 1047].forEach((f, i) => {
    s.tone(o, { type: "square", f0: f, dur: 0.1, gain: 0.08, delay: i * 0.07 });
    s.tone(o, { type: "triangle", f0: f, dur: 0.14, gain: 0.14, delay: i * 0.07 });
  }),
  card: (s, o) => {
    s.noise(o, { dur: 0.09, gain: 0.14, filter: "highpass", f0: 2500 });
    s.tone(o, { type: "triangle", f0: 1200, f1: 1800, dur: 0.06, gain: 0.1 });
  },
  toggle: (s, o, on = true) => {
    s.noise(o, { dur: 0.03, gain: 0.3, filter: "bandpass", f0: on ? 2600 : 1600, q: 3 });
    s.tone(o, { type: "square", f0: on ? 600 : 300, f1: on ? 900 : 200, dur: 0.05, gain: 0.12, delay: 0.02 });
  },
  coin: (s, o) => {
    s.tone(o, { type: "square", f0: 988, dur: 0.07, gain: 0.1 });
    s.tone(o, { type: "square", f0: 1319, dur: 0.22, gain: 0.1, delay: 0.07 });
    s.tone(o, { type: "triangle", f0: 2637, dur: 0.18, gain: 0.06, delay: 0.07 });
  },
  back: (s, o) => {
    s.tone(o, { type: "triangle", f0: 520, f1: 300, dur: 0.07, gain: 0.22 });
    s.tone(o, { type: "square", f0: 260, f1: 180, dur: 0.05, gain: 0.06, delay: 0.03 });
  },
  denied: (s, o) => {
    s.tone(o, { type: "square", f0: 200, dur: 0.08, gain: 0.12 });
    s.tone(o, { type: "square", f0: 150, dur: 0.1, gain: 0.12, delay: 0.09 });
  },
  // Owner 2026-10-29: the brag card's camera shutter: a bright click, the
  // mirror's slap and a short film-advance whirr.
  shutter: (s, o) => {
    s.noise(o, { dur: 0.025, gain: 0.32, filter: "highpass", f0: 4200 });
    s.tone(o, { type: "square", f0: 1900, f1: 900, dur: 0.03, gain: 0.08 });
    s.noise(o, { dur: 0.06, gain: 0.22, filter: "bandpass", f0: 1400, f1: 600, q: 1.8, delay: 0.045 });
    s.tone(o, { type: "triangle", f0: 240, f1: 110, dur: 0.07, gain: 0.18, delay: 0.05 });
    s.noise(o, { dur: 0.12, gain: 0.08, filter: "bandpass", f0: 2600, f1: 3400, q: 4, delay: 0.12 });
  },
  // Cyber Gachapon (Owner 2026-10-29): warm and mechanical. Every voice is band- or
  // low-passed; there is no unfiltered square or saw anywhere in the machine.
  // One 18 ms ratchet tooth: a woody band-passed knock with a tiny falling tick.
  gachaRatchet: (s, o, delay = 0) => {
    const pitch = 0.94 + Math.random() * 0.12;
    s.noise(o, { dur: 0.018, gain: 0.34, filter: "bandpass", f0: 1050 * pitch, f1: 640 * pitch, q: 4.5, delay });
    s.softTone(o, { type: "triangle", f0: 1180 * pitch, f1: 560 * pitch, dur: 0.018, gain: 0.07, attack: 0.001, cutoff: 3000, delay });
  },
  // Plastic shells knocking around the dome over the air jet's low rumble.
  gachaTumble: (s, o) => {
    s.noise(o, { dur: 0.62, gain: 0.07, filter: "lowpass", f0: 420, f1: 160 });
    for (let i = 0; i < 9; i += 1) {
      const pitch = 0.85 + Math.random() * 0.35;
      s.softTone(o, { type: "triangle", f0: 280 * pitch, f1: 110 * pitch, dur: 0.065, gain: 0.07 + Math.random() * 0.06,
        attack: 0.002, cutoff: 900, delay: 0.04 + i * 0.065 + Math.random() * 0.03 });
    }
  },
  // The capsule landing in the tray: a round, damped thud.
  gachaDrop: (s, o, { delay = 0, gain = 1 } = {}) => {
    s.softTone(o, { type: "sine", f0: 190, f1: 70, dur: 0.12, gain: 0.32 * gain, attack: 0.002, cutoff: 700, delay });
    s.softTone(o, { type: "triangle", f0: 300, f1: 120, dur: 0.065, gain: 0.12 * gain, attack: 0.002, cutoff: 1000, delay });
    s.noise(o, { dur: 0.05, gain: 0.1 * gain, filter: "lowpass", f0: 600, f1: 200, delay });
  },
  gachaRattle: (s, o, delay = 0) => {
    for (let i = 0; i < 4; i += 1) {
      s.softTone(o, { type: "triangle", f0: 360 + (i % 2) * 60, f1: 180, dur: 0.05, gain: 0.07, attack: 0.002, cutoff: 1100, delay: delay + i * 0.095 });
    }
  },
  gachaCrack: (s, o, rarity = null) => {
    s.noise(o, { dur: 0.03, gain: 0.3, filter: "highpass", f0: 2600 });
    s.noise(o, { dur: 0.16, gain: 0.18, filter: "bandpass", f0: 2400, f1: 900, q: 1.2, delay: 0.01 });
    s.softTone(o, { type: "sine", f0: 620, f1: 180, dur: 0.09, gain: 0.22, attack: 0.002, cutoff: 1800 });
    if (rarity) ARCADE_CUES.gachaReveal(s, o, rarity);
  },
  // The reveal: a plucked major-seventh arpeggio (C5 E5 G5 B5 C6, 45 ms apart), 15 ms attack,
  // 350 ms tail, low-passed at 2.4 kHz. Rarer capsules ring longer, add a sub boom and sparkle.
  gachaReveal: (s, o, rarity = "R") => {
    const rank = { R: 0, SR: 1, SSR: 2, UR: 3 }[rarity] ?? 0;
    [523.25, 659.25, 783.99, 987.77, 1046.5].slice(0, 3 + Math.min(2, rank)).forEach((f, i) => {
      s.softTone(o, { type: "triangle", f0: f, dur: 0.35 + rank * 0.08, gain: 0.11, attack: 0.015, cutoff: 2400, delay: 0.06 + i * 0.045 });
      s.softTone(o, { type: "sine", f0: f / 2, dur: 0.3, gain: 0.05, attack: 0.015, cutoff: 1200, delay: 0.06 + i * 0.045 });
    });
    if (rank >= 2) {
      s.softTone(o, { type: "sine", f0: 110, f1: 55, dur: 0.5, gain: 0.3, attack: 0.01, cutoff: 600 });
      [1318.5, 1568, 2093].forEach((f, i) => s.softTone(o, { type: "sine", f0: f, dur: 0.4, gain: 0.04, attack: 0.02, cutoff: 3200, delay: 0.32 + i * 0.06 }));
    }
    if (rank >= 3) [2637, 3136].forEach((f, i) => s.softTone(o, { type: "sine", f0: f, dur: 0.6, gain: 0.03, attack: 0.03, cutoff: 3600, delay: 0.5 + i * 0.07 }));
  },
  // A card slapping onto the table; SSR and UR add a bright chime.
  gachaCard: (s, o, rarity = "R") => {
    s.noise(o, { dur: 0.04, gain: 0.12, filter: "lowpass", f0: 900, f1: 300 });
    s.softTone(o, { type: "sine", f0: 230, f1: 120, dur: 0.05, gain: 0.12, attack: 0.002, cutoff: 900 });
    if (rarity === "SSR" || rarity === "UR") {
      [1568, 2093].forEach((f, i) => s.softTone(o, { type: "triangle", f0: f, dur: 0.28, gain: 0.06, attack: 0.008, cutoff: 3000, delay: i * 0.04 }));
    }
  },
  // The furnace: a low whoomph that opens up as the chips melt.
  gachaSmelt: (s, o) => {
    s.noise(o, { dur: 0.6, gain: 0.16, filter: "lowpass", f0: 220, f1: 1400 });
    s.softTone(o, { type: "sine", f0: 70, f1: 110, dur: 0.55, gain: 0.26, attack: 0.04, cutoff: 500 });
  },
  gachaSlot: (s, o) => {
    s.softTone(o, { type: "triangle", f0: 520, f1: 360, dur: 0.04, gain: 0.14, attack: 0.002, cutoff: 1600 });
    s.noise(o, { dur: 0.02, gain: 0.12, filter: "bandpass", f0: 1500, q: 3 });
  },
  gachaUse: (s, o) => [659.25, 783.99, 1046.5].forEach((f, i) =>
    s.softTone(o, { type: "triangle", f0: f, dur: 0.3, gain: 0.1, attack: 0.012, cutoff: 2400, delay: i * 0.05 }))
});

// ---------------------------------------------------------------- what each press sounds like

// Every pressable the arcade sheets turn into a physical key or card.
export const ARCADE_KEY_SELECTOR = [
  ".cm-title__login", ".cm-title__actions .cm-button", ".cm-title__film-watch", ".cm-title__settings", ".cm-vs2-action", ".cm-screen-primary", ".cm-screen-back", ".cm-vs5-action", ".cm-choice",
  ".cm-toolbar__tool-done", ".cm-settings__close", ".cm-settings__back", ".cm-settings__category", ".cm-hexworld__zoom",
  ".cm-hexworld__buy-land", ".cm-hexworld__cell", ".cm-dialog button", ".cm-toolbar__quick-entry", ".cm-toolbar__entry",
  ".cm-toolbar__cell", ".cm-vs2-shop__row", ".cm-vs2-shop__tab", ".cm-vs2-database__row", ".cm-vs2-database__chip",
  ".cm-vs2-gate", ".cm-vs5-cube__face", ".cm-vs5-match", ".cm-hunt-tools .cm-vs2-action", ".cm-ranch-zoom", ".cm-status-bar__matches", ".cm-arcade-key"
].join(",");
// Cards deal, tilt and squash; their press is a card flick, not a key hit.
export const ARCADE_CARD_SELECTOR = ".cm-vs2-shop__row, .cm-vs2-database__row, .cm-vs2-gate, .cm-vs5-match, .cm-vs5-match__enter, .cm-toolbar__quick-entry";
const TOGGLE_SELECTOR = ".cm-toolbar__cell, .cm-vs2-shop__tab, .cm-vs2-database__chip, .cm-vs5-cube__face, .cm-settings__category";
const BACK_SELECTOR = ".cm-screen-back, .cm-vs2-shop__close, .cm-vs2-database__close, .cm-settings__close, .cm-settings__back, [data-sfx='back']";

/** The cue a press makes: denied · back · toggle · card · click. */
export function pressCue(key) {
  if (!key) return null;
  if (key.disabled || key.getAttribute?.("aria-disabled") === "true") return "denied";
  if (key.dataset?.sfx === "silent") return null;
  if (key.matches(BACK_SELECTOR) || /^(返回|BACK|RETURN)/i.test((key.textContent ?? "").trim())) return "back";
  if (key.matches(TOGGLE_SELECTOR)) return "toggle";
  if (key.matches(ARCADE_CARD_SELECTOR)) return "card";
  return key.getAttribute?.("role") === "tab" ? "toggle" : "click";
}

// Menus built from plain buttons (journey, friends, backpack, titles, arena set-up ...) press like the keys above.
const PLAIN_KEY_SELECTOR = "button, summary, [role='button'], [role='tab'], [role='option'], [role='switch'], input[type='checkbox'], input[type='radio']";
// These answer for themselves: the opening and the story have their own sounds, a running fight its own keys.
const OWN_SOUND_SELECTOR = ".cm-opening, .cm-opening-story, .cm-story-vn, .wm-hud, .cm-cocoon-key, [data-state='PLAY']";

/** The cue of a plain button (null: a styled key, or a place with its own sounds). */
export function plainPressCue(target) {
  const key = target && typeof target.closest === "function" ? target.closest(PLAIN_KEY_SELECTOR) : null;
  if (!key || key.dataset?.sfx === "silent" || key.closest(ARCADE_KEY_SELECTOR) || key.closest(OWN_SOUND_SELECTOR)) return null;
  const cue = pressCue(key);
  return cue !== "click" ? cue
    : /^(tab|option|switch)$/.test(key.getAttribute("role") ?? "") || key.hasAttribute("aria-pressed") || key.matches("input, summary") ? "toggle" : "click";
}

// ---------------------------------------------------------------- juice

function reducedMotion(doc) {
  return doc?.documentElement?.dataset?.motion === "reduced";
}
const rand = (a, b) => a + Math.random() * (b - a);

export function createArcadeJuice({ doc = globalThis.document, view = globalThis } = {}) {
  let canvas = null, ctx = null, layer = null, toasts = null, frame = 0, last = 0, dpr = 1;
  const particles = [];
  function ensure() {
    if (canvas || !doc?.body) return Boolean(canvas);
    canvas = doc.createElement("canvas");
    canvas.className = "cm-arcade-fx";
    canvas.setAttribute("aria-hidden", "true");
    layer = doc.createElement("div");
    layer.className = "cm-arcade-float";
    layer.setAttribute("aria-hidden", "true");
    toasts = doc.createElement("div");
    toasts.className = "cm-arcade-toasts";
    toasts.setAttribute("role", "status");
    doc.body.append(canvas, layer, toasts);
    ctx = canvas.getContext?.("2d") ?? null;
    return true;
  }
  function size() {
    dpr = Math.min(2, view.devicePixelRatio || 1);
    canvas.width = Math.round(view.innerWidth * dpr);
    canvas.height = Math.round(view.innerHeight * dpr);
    if (ctx) ctx.imageSmoothingEnabled = false;
  }
  function step(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.innerWidth, view.innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.vx *= 1 - p.drag * dt;
      p.vy *= 1 - p.drag * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.life / p.max, s = Math.max(1, Math.round(p.size * (0.35 + 0.65 * k)));
      const x = Math.round(p.x), y = Math.round(p.y);
      ctx.globalAlpha = Math.min(1, k * 2.2);
      if (p.shape === "star") {
        ctx.fillStyle = p.color;
        ctx.fillRect(x - s, y, s * 3, s);
        ctx.fillRect(x, y - s, s, s * 3);
      } else {
        ctx.fillStyle = INK;
        ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.globalAlpha = 1;
    // The loop lives only while something is moving.
    frame = particles.length ? view.requestAnimationFrame(step) : 0;
    if (!frame) { last = 0; ctx.clearRect(0, 0, view.innerWidth, view.innerHeight); }
  }
  function burst(x, y, o = {}) {
    if (!ensure() || !ctx) return;
    const { count = 6, colors = ["#ffffff", "#ffd23f"], speed = [120, 260], gravity = 520, size: sz = [4, 7],
      life = [0.45, 0.8], spread = Math.PI * 2, angle = -Math.PI / 2, shape = "mix", drag = 1.5 } = o;
    const n = reducedMotion(doc) ? Math.ceil(count / 3) : count;
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * spread, v = rand(speed[0], speed[1]), l = rand(life[0], life[1]);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity, drag, size: rand(sz[0], sz[1]),
        color: colors[i % colors.length], life: l, max: l, shape: shape === "mix" ? (i % 2 ? "star" : "square") : shape });
    }
    if (!frame) { size(); frame = view.requestAnimationFrame(step); }
  }
  function dustRing(x, y) {
    const n = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      burst(x + side * rand(18, 40), y + rand(-6, 6), { count: 1, colors: [i % 3 === 0 ? "#fff6c2" : "#d8c39a"], speed: [90, 170],
        angle: side > 0 ? -0.5 : Math.PI + 0.5, spread: 0.9, gravity: 420, size: [4, 6], life: [0.35, 0.6], shape: i % 3 === 0 ? "star" : "square" });
    }
  }
  function floatText(x, y, text, { kind = "info", dir = 1 } = {}) {
    if (!ensure() || !layer) return;
    const el = doc.createElement("div");
    el.className = `cm-arcade-float__num is-${kind}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    layer.append(el);
    if (!el.animate) { setTimeout(() => el.remove(), 900); return; }
    if (reducedMotion(doc)) {
      el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 900 }).onfinish = () => el.remove();
      return;
    }
    const big = kind === "crit", dx = dir * rand(40, 90), peak = big ? -120 : rand(-80, -60), frames = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, s = i === 0 ? 0.4 : i === 1 ? (big ? 1.7 : 1.35) : i === 2 ? (big ? 1.25 : 1) : 1;
      frames.push({ transform: `translate(-50%, -50%) translate(${dx * t}px, ${peak * 4 * t * (1 - t) + 50 * t * t}px) scale(${s}) rotate(${dir * t * (big ? 8 : 14)}deg)`, opacity: t > 0.8 ? (1 - t) * 5 : 1 });
    }
    el.animate(frames, { duration: big ? 1100 : 850, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" }).onfinish = () => el.remove();
  }
  /** The numbers live on their own layer: the battle page calls its last ones back when it closes. */
  function clearNumbers() { layer?.replaceChildren(); }
  function shake(el, strength = 10, duration = 320) {
    if (!el?.animate || reducedMotion(doc)) return;
    const frames = [];
    for (let i = 0; i < 8; i++) {
      const k = 1 - i / 8;
      frames.push({ transform: `translate(${rand(-1, 1) * strength * k}px, ${rand(-1, 1) * strength * k}px) rotate(${rand(-0.6, 0.6) * k}deg)` });
    }
    frames.push({ transform: "translate(0, 0)" });
    el.animate(frames, { duration, easing: `steps(${frames.length}, end)` });
  }
  function jelly(el) {
    if (!el?.animate || reducedMotion(doc)) return;
    el.animate([{ scale: "1 1" }, { scale: "1.12 0.88" }, { scale: "0.94 1.08" }, { scale: "1.03 0.98" }, { scale: "1 1" }],
      { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  }
  function toast(text, tone = "info") {
    if (!ensure() || !toasts || !text) return;
    const el = doc.createElement("div");
    el.className = `cm-arcade-toast is-${tone}`;
    el.textContent = text;
    toasts.append(el);
    setTimeout(() => { el.classList.add("is-leaving"); setTimeout(() => el.remove(), 260); }, 1800);
  }
  function dispose() {
    if (frame) view.cancelAnimationFrame?.(frame);
    frame = 0;
    particles.length = 0;
    canvas?.remove(); layer?.remove(); toasts?.remove();
    canvas = ctx = layer = toasts = null;
  }
  return Object.freeze({ burst, dustRing, floatText, clearNumbers, shake, jelly, toast, dispose, particleCount: () => particles.length });
}

const centerOf = (el) => {
  const r = el?.getBoundingClientRect?.();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: 0 };
};

/**
 * Install once on the document: press and hover sounds by delegation, card tilt,
 * and the `cm-fx` result effects. Returns a disposer.
 */
export function installArcadeFx({ doc = globalThis.document, view = globalThis, getOutput, sound = new ArcadeSound(getOutput), juice = createArcadeJuice({ doc, view }) } = {}) {
  if (!doc?.addEventListener) return () => {};
  const keyOf = (target) => (target && typeof target.closest === "function" ? target.closest(ARCADE_KEY_SELECTOR) : null);
  let hovered = null, tilted = null;
  function onPointerOver(event) {
    if (event.pointerType === "touch") return;
    const key = keyOf(event.target);
    if (key && key !== hovered && !key.disabled) sound.play("hover");
    hovered = key;
  }
  // A key that closes its window has sounded when it was pressed; the window's own sound would repeat it.
  let backAt = -Infinity;
  const clock = () => globalThis.performance?.now?.() ?? Date.now();
  function onPointerDown(event) {
    backAt = -Infinity;
    // Title partners answer a tap like the rebuild's parade.
    if (unprimed.size) for (const kind of [...unprimed]) prime(kind);
    const partner = event.target?.closest?.(".cm-title__partner, .cm-title__walker");
    if (partner) {
      sound.play("chirp", partner.classList.contains("cm-title__partner--cloud") ? 1.25 : 0.85);
      juice.jelly(partner);
      const at = centerOf(partner);
      juice.burst(at.x, at.y - 40, { count: 6, colors: ["#ff6fb5", "#ffffff", "#ffd23f"], shape: "star", gravity: 300 });
      return;
    }
    const key = keyOf(event.target);
    const cue = pressCue(key);
    if (!cue) return;
    const on = cue === "toggle" ? key.getAttribute("aria-pressed") !== "true" && key.getAttribute("aria-selected") !== "true" : undefined;
    if (!sound.play(cue, on)) sound.wake?.(cue, on);
    if (cue === "back") backAt = clock();
    if (cue === "card") juice.jelly(key);
    if (cue === "denied") juice.shake(key, 6, 260);
  }
  // Keyboard activation (Enter / Space) is a click with detail 0.
  function onClick(event) {
    if (event.detail === 0) {
      const cue = pressCue(keyOf(event.target));
      if (cue) { sound.play(cue); backAt = cue === "back" ? clock() : -Infinity; return; }
    }
    // A plain button clicks after its own handler ran, and only when that handler made no sound.
    const plain = plainPressCue(event.target);
    if (!plain) return;
    const before = sound.played;
    setTimeout(() => { if (sound.played === before) sound.play(plain); }, 0);
  }
  function onPointerMove(event) {
    if (event.pointerType !== "mouse" || reducedMotion(doc)) return;
    const card = event.target?.closest?.(ARCADE_CARD_SELECTOR) ?? null;
    if (tilted && tilted !== card) resetTilt(tilted);
    tilted = card;
    if (!card) return;
    const r = card.getBoundingClientRect(), px = (event.clientX - r.left) / r.width, py = (event.clientY - r.top) / r.height;
    card.style.setProperty("--rx", `${(0.5 - py) * 14}deg`);
    card.style.setProperty("--ry", `${(px - 0.5) * 16}deg`);
    card.style.setProperty("--gx", `${px * 100}%`);
    card.style.setProperty("--gy", `${py * 100}%`);
    card.dataset.tilting = "true";
  }
  function resetTilt(card) {
    delete card.dataset.tilting;
    card.style.removeProperty("--rx");
    card.style.removeProperty("--ry");
  }
  // Field outcomes are audio only. Their Pixi scene owns every visual.
  // Keep one audible response for simultaneous residents. Only the named
  // material is gated, so a bite can still follow a landing immediately.
  const lastField = new Map();
  const fieldLevels = { feed: .8, protein: .7, stroke: .85, sleep: .65, training: .55, bite: .4, crunch: .42, sweep: .8, "egg-tap": .5, hatch: .8,
    treatment: .85, bandage: .8, bait: .85, arm: .85, trap: .8, lasso: .85, pull: .8, shot: .75, struck: .8, snapped: .9, hurry: .8 };
  // Two ticks closer than this are one sound (seconds). A shot and what it strikes are two.
  const fieldGaps = { bite: .36, crunch: .36, training: .32, hurry: .7 };
  // CAGE_PROPS_20261222: the cage furniture has recordings of its own material, quiet enough for a room lived in all day.
  const propSounds = { "bag-hit": ["bag", .9], "bag-tap": ["bag", .35, .9], drink: ["drink", .35], "dummy-hit": ["dummy", .4], "straw-hit": ["straw", .65],
    "drum-hit": ["drum", 1], "drum-tap": ["drum", .6, 1.12], "belt-step": ["step", .28, 1.12], "bike-turn": ["wheel", .45, 1.3], "wheel-step": ["wheel", .6, .9],
    switch: ["switch", 1], press: ["press", .9], valve: ["valve", .55], look: ["sparkle", .42, .9, "ui"], charge: ["charge", .95],
    "ball-throw": ["throw", .6], "ball-kick": ["ball", .85, .92], "ball-tap": ["ball", .3, 1.1], "bat-hit": ["bat", .9], bell: ["bell", 1], "run-step": ["step", .25],
    hop: ["throw", .4, 1.25], slide: ["slide", .45], rope: ["rope", .3],
    // Care rooms and hot spring: bed linen, a soft scan, the pad's light, the scale's ratchet, water, bamboo on stone.
    bed: ["bed", .42], scan: ["scan", .4], heal: ["heal", .5], weigh: ["valve", .3, 1.2], bathe: ["water", .7], knock: ["bamboo", .4] };
  // A scene that opens before the first gesture is asked for again at the next press.
  const unprimed = new Set();
  function prime(kind) {
    const output = sound.out?.();
    if (!output) { unprimed.add(kind); return; }
    unprimed.delete(kind);
    if (kind === "gacha-prime") {
      void primeGameSfxGroup("ui", output, { keys: GACHA_PREWARM_KEYS });
      // One turn of the crank is sixteen teeth.
      void primeGameSfxGroup("ui", output, { keys: ["gachaRatchet", "gachaDrop"], everyTake: true });
    }
    else if (kind === "hunt-prime") void primeGameSfxGroup("hunt", output);
    else {
      void primeGameSfxGroup("ranch", output);
      void primeGameSfxGroup("props", output);
      void primeGameSfxGroup("ceremony", output, { keys: ["cocoonCrack", "cocoonSpread", "cocoonShatter"] });
    }
  }
  function onFx(event) {
    const { kind, text } = event.detail ?? {};
    if (kind === "blocked" || kind === "care-failed") { sound.play("denied"); return; }
    if (kind === "hunt-prime" || kind === "ranch-prime" || kind === "gacha-prime") { prime(kind); return; }
    if (kind === "battle-over") { juice.clearNumbers?.(); return; }
    if (Object.hasOwn(propSounds, kind)) {
      const output = sound.out?.();
      if (!output || output.context.currentTime - (lastField.get(kind) ?? -1) < .12) return;
      lastField.set(kind, output.context.currentTime);
      const [key, gain, playbackRate = 1, bank = "props"] = propSounds[kind];
      playGameSfxSample(bank, key, output, { gain, playbackRate, pitchVariance: .04 });
      return;
    }
    const group = resolveGameSfxPath("ranch", kind) ? "ranch" : resolveGameSfxPath("hunt", kind) ? "hunt" : null;
    if (group) {
      if (kind === "snapped") juice.shake(event.target, 8, 300);
      const output = sound.out?.();
      if (!output) return;
      const time = output.context.currentTime;
      const chewing = kind === "bite" || kind === "crunch";
      const channel = chewing ? "chew" : kind;
      if (time - (lastField.get(channel) ?? -1) < (fieldGaps[kind] ?? .085)) return;
      if (chewing && time - (lastField.get("sweep") ?? -1) < .26) return;
      lastField.set(channel, time);
      // What the shot strikes answers a moment after the shot.
      const standIn = () => { if (kind !== "hurry") sound.play(kind === "detonate" || kind === "struck" || kind === "shot" ? "damage" : kind === "snapped" ? "denied"
        : kind === "hatch" || kind === "treatment" ? "sparkle" : "tap"); };
      if (!playGameSfxSample(group, kind, output, { gain: fieldLevels[kind] ?? 1, pitchVariance: .03, late: true, delay: kind === "struck" ? .05 : 0, onMiss: standIn })) standIn();
      return;
    }
    const at = centerOf(event.target);
    switch (kind) {
      case "purchase":
        sound.play("coin");
        juice.jelly(event.target);
        juice.burst(at.x, at.y, { count: 14, colors: ["#ffd23f", "#fff1a8", "#ffffff"], speed: [160, 340], shape: "mix" });
        if (text) juice.floatText(at.x, at.y - 20, text, { kind: "stat" });
        break;
      case "denied":
        sound.play("denied");
        juice.shake(event.target, 8, 300);
        if (text) juice.toast(text, "warn");
        break;
      case "snap":
        sound.play("snap");
        juice.jelly(event.target);
        juice.dustRing(at.x, at.y);
        break;
      case "unsnap":
        sound.play("unsnap");
        juice.burst(at.x, at.y, { count: 6, colors: ["#d8c39a", "#fff6c2"], speed: [80, 180], gravity: 380 });
        break;
      case "world-strike": sound.play("hit"); break;
      case "world-danger": sound.play("danger"); break;
      case "collapse-alert": {
        const now = clock();
        if (now - (lastField.get("collapse-alert") ?? -Infinity) >= 1800) {
          lastField.set("collapse-alert", now);
          sound.play("danger");
        }
        break;
      }
      case "world-burst": sound.play("burst"); break;
      case "world-hurt": sound.play("damage"); break;
      case "world-curse": sound.play("curse"); break;
      case "damage":
        // Battle plays its own hit sounds; the HUD only answers with the number and a flash.
        if (text) juice.floatText(at.x, at.y - 10, text, { kind: "dmg", dir: Math.random() < 0.5 ? -1 : 1 });
        // The struck side's plate gives a small jolt (Owner 2026-10-28).
        juice.shake(event.target?.closest?.(".cm-vs5-fighter") ?? event.target, 3, 200);
        break;
      // The brag card's photo (Owner 2026-10-29); the flash itself is the card module's.
      case "shutter": sound.play("shutter"); break;
      case "open": sound.play("whoosh"); break;
      case "close": if (clock() - backAt > 1000) sound.play("back"); backAt = -Infinity; break;
      case "toggle": sound.play("toggle", true); break;
      case "sparkle":
        sound.play("sparkle");
        juice.burst(at.x, at.y, { count: 8, colors: ["#ffffff", "#7fe9ff", "#ffd23f"], shape: "star", gravity: 120 });
        break;
      // Cyber Gachapon: the machine's own filtered voices, timed by the view.
      case "gacha-crank": for (const ms of event.detail?.ticks ?? []) sound.play("gachaRatchet", ms / 1000);
        // The crank stops against its peg just after the last tooth.
        if (event.detail?.ticks?.length) sound.play("gachaClunk", (Math.max(...event.detail.ticks) + 45) / 1000);
        break;
      case "gacha-tumble": sound.play("gachaTumble"); break;
      case "gacha-drop": (event.detail?.ticks ?? [0]).forEach((ms, i) => sound.play("gachaDrop", { delay: ms / 1000, gain: 1 / (1 + i * 0.8) })); break;
      // One shudder, or two (380 ms each) with the light building up behind a rare capsule.
      case "gacha-rattle":
        sound.play("gachaRattle");
        if (event.detail?.count === 2) { sound.play("gachaRattle", 0.38); sound.play("gachaRise"); }
        break;
      case "gacha-crack": sound.play(isTopPrize(event.detail?.rarity) ? "gachaJackpot" : "gachaCrack", event.detail?.rarity ?? "R"); break;
      case "gacha-card":
        sound.play("gachaCard", event.detail?.rarity);
        if (isTopPrize(event.detail?.rarity)) sound.play("gachaShine");
        break;
      case "gacha-smelt": sound.play("gachaSmelt"); break;
      case "gacha-slot": sound.play("gachaSlot"); juice.jelly(event.target); break;
      case "gacha-use":
        sound.play("gachaUse");
        juice.burst(at.x, at.y, { count: 12, colors: ["#2fd8ff", "#ffd23f", "#ffffff"], speed: [140, 300], shape: "star", gravity: 160 });
        if (text) juice.floatText(at.x, at.y - 24, text, { kind: "heal" });
        break;
      // GOAL_CHAIN_20261211: one line of good news or guidance, with no refusal in it.
      case "notice":
        sound.play("notice");
        if (text) juice.toast(text, "good");
        break;
      case "levelup":
        sound.play("levelup");
        juice.burst(at.x, at.y, { count: 16, colors: ["#3ddc84", "#ffd23f", "#ffffff"], speed: [180, 360] });
        if (text) juice.floatText(at.x, at.y - 24, text, { kind: "heal" });
        break;
      default: break;
    }
  }
  const onLoaded = () => sound.fetchAhead?.(TITLE_PAGE_KEYS);
  sound.fetchAhead?.(FIRST_PRESS_KEYS);
  if (doc.readyState === "complete") onLoaded(); else view.addEventListener?.("load", onLoaded, { once: true });
  doc.addEventListener("pointerover", onPointerOver, { passive: true });
  doc.addEventListener("pointerdown", onPointerDown, { passive: true });
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("pointermove", onPointerMove, { passive: true });
  doc.addEventListener("cm-fx", onFx);
  return () => {
    view.removeEventListener?.("load", onLoaded);
    doc.removeEventListener("pointerover", onPointerOver);
    doc.removeEventListener("pointerdown", onPointerDown);
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("pointermove", onPointerMove);
    doc.removeEventListener("cm-fx", onFx);
    juice.dispose();
  };
}

const isTopPrize = (rarity) => rarity === "SSR" || rarity === "UR";

/** Ask for a result effect on an element (no import of this module needed elsewhere). */
export function requestArcadeFx(target, kind, text) {
  const Event = target?.ownerDocument?.defaultView?.CustomEvent ?? globalThis.CustomEvent;
  if (!target?.dispatchEvent || typeof Event !== "function") return;
  try { target.dispatchEvent(new Event("cm-fx", { bubbles: true, detail: { kind, text } })); } catch { /* no effects */ }
}
