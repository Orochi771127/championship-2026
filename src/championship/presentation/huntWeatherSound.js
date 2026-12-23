// The sound of a hunt's weather (HUNT_WEATHER_20261223): rain, wind, thunder, made with Web Audio while the hunt runs.
// No sound files. It plays into the effects category, so the player's own volume and mute hold, and it stays under the
// music and the hunt's own sounds. Everything is scheduled on the audio clock; nothing here uses a timer.

// hiss: falling water or grains; wind: a low moving band. [centre Hz, width (Q), level]
const VOICES = Object.freeze({
  RAIN: Object.freeze({ hiss: [3600, 0.45, 0.05], wind: [420, 0.7, 0.02], gust: 0.12 }),
  STORM: Object.freeze({ hiss: [3000, 0.4, 0.07], wind: [300, 0.8, 0.075], gust: 0.21 }),
  FOG: Object.freeze({ wind: [240, 0.9, 0.022], gust: 0.07 }),
  SNOW: Object.freeze({ wind: [520, 1.6, 0.05], gust: 0.17 }),
  SAND: Object.freeze({ hiss: [5200, 0.7, 0.02], wind: [380, 1.1, 0.07], gust: 0.24 }),
  ASH: Object.freeze({ wind: [150, 0.8, 0.06], gust: 0.09 }),
  DUST: Object.freeze({ wind: [210, 0.9, 0.03], gust: 0.08 })
});
export const huntWeatherVoice = id => (Object.hasOwn(VOICES, id ?? '') ? VOICES[id] : null);

const SILENT = Object.freeze({ thunder() {}, dispose() {} });

/** Three seconds of noise whose end runs into its start. */
function noiseBuffer(context, seconds = 3) {
  const rate = context.sampleRate, n = Math.floor(rate * seconds), join = Math.floor(rate * 0.25), buffer = context.createBuffer(1, n, rate), out = buffer.getChannelData(0);
  let s = 20261223; const rnd = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
  const raw = Float32Array.from({ length: n + join }, rnd);
  for (let i = 0; i < n; i++) { const k = i < join ? i / join : 1; out[i] = raw[i] * Math.sqrt(k) + (i < join ? raw[n + i] * Math.sqrt(1 - k) : 0); }
  return buffer;
}

/** `output`: { context, destination } of the effects category (audioBus.output). Returns { thunder, dispose }. */
export function startHuntWeatherSound({ output, weather, doc = globalThis.document }) {
  const voice = huntWeatherVoice(weather), context = output?.context, destination = output?.destination;
  if (!voice || !context?.createBufferSource || !destination) return SILENT;
  const master = context.createGain(), nodes = [], noise = noiseBuffer(context);
  const level = () => (doc?.hidden ? 0 : 1);
  master.gain.value = 0; master.gain.setTargetAtTime(level(), context.currentTime, 0.8); master.connect(destination);
  const band = (type, [hz, q, gain], rate) => {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), amp = context.createGain();
    source.buffer = noise; source.loop = true; source.playbackRate.value = rate; filter.type = type; filter.frequency.value = hz; filter.Q.value = q; amp.gain.value = gain;
    source.connect(filter); filter.connect(amp); amp.connect(master); source.start(); nodes.push(source, filter, amp); return { filter, amp };
  };
  if (voice.hiss) band('bandpass', voice.hiss, 1);
  if (voice.wind) {
    const { filter, amp } = band('bandpass', voice.wind, 0.7);
    // Two slow waves that never meet: the wind rises and falls without a beat.
    for (const [hz, target, depth] of [[voice.gust, amp.gain, voice.wind[2] * 0.55], [voice.gust * 0.37, filter.frequency, voice.wind[0] * 0.35]]) {
      const wave = context.createOscillator(), depthGain = context.createGain(); wave.frequency.value = hz; depthGain.gain.value = depth; wave.connect(depthGain); depthGain.connect(target); wave.start(); nodes.push(wave, depthGain);
    }
  }
  const onHidden = () => master.gain.setTargetAtTime(level(), context.currentTime, 0.15);
  doc?.addEventListener?.('visibilitychange', onHidden);
  let done = false;
  return Object.freeze({
    /** Thunder after a stroke: a short crack, then a long roll that gets lower. strength 0..1; a strong one is nearer. */
    thunder(strength = 0.8) {
      if (done || doc?.hidden) return;
      const at = context.currentTime + 0.25 + (1 - strength) * 2.2, long = 2.6 + (1 - strength) * 1.6;
      for (const [from, to, peak, start, length] of [[1400, 260, 0.16 * strength, 0, 0.5], [190, 52, 0.5 * strength, 0.06, long]]) {
        const source = context.createBufferSource(), filter = context.createBiquadFilter(), amp = context.createGain(), t = at + start;
        source.buffer = noise; source.loop = true; filter.type = 'lowpass'; filter.frequency.setValueAtTime(from, t); filter.frequency.exponentialRampToValueAtTime(to, t + length);
        amp.gain.setValueAtTime(0.0001, t); amp.gain.exponentialRampToValueAtTime(peak, t + 0.05); amp.gain.exponentialRampToValueAtTime(peak * 0.45, t + length * 0.35); amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
        source.connect(filter); filter.connect(amp); amp.connect(master); source.start(t, (strength * 7) % 2); source.stop(t + length + 0.05);
        source.onended = () => { source.disconnect(); filter.disconnect(); amp.disconnect(); };
      }
    },
    dispose() {
      if (done) return; done = true;
      doc?.removeEventListener?.('visibilitychange', onHidden);
      const end = context.currentTime + 0.4;
      master.gain.cancelScheduledValues(context.currentTime); master.gain.setTargetAtTime(0, context.currentTime, 0.1);
      const last = nodes.find(node => typeof node.stop === 'function');
      for (const node of nodes) node.stop?.(end);
      last.onended = () => { for (const node of nodes) node.disconnect(); master.disconnect(); };
    }
  });
}
