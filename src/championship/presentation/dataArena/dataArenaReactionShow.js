// How moves that meet are seen (rules: modes/dataArena/dataArenaReactions.js, Owner 2026-12-29). Water against fire boils
// where they meet and the steam rises from there until one of them has won the ground; what burns catches fire in the air,
// turns black and falls as ash; ice in a flame drips away into a puddle; lightning jumps along a jet of water to whoever
// holds it, who stands there twitching, or into a thing of steel that flies on with it; water that meets ice hangs in the air as ice and breaks; the sun boils it away; a pillar of stone takes lightning and leads it down into the floor, and flies apart before a cannon of light. Drawing only, from parts every match has loaded (shared-ink) and from those of the moves that
// met. No words: the picture has to say it. `live(seconds, draw(h, t, dt, g), front)` adds one drawing, `front` over all others. `still`: less motion.
const TAU = Math.PI * 2, PACK = "shared-ink";
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
const STEAM = [0xffffff, 0xe6f1f7, 0xf6fbff, 0xd2e2ec];
const FIRE = [0xffe08a, 0xff9a3c, 0xff6a2a];
/** While two streams hold each other a move's own picture runs on the spot. hold: the second of its script it does not pass
 *  meanwhile. letGo: where it goes on when it has lost, its own way of running dry. A held flame (none here) ends with its beam. */
export const STREAM_CLOCK = Object.freeze({ "pb-138": { hold: 0.74, letGo: 1.1 }, "pb-139": { hold: 0.68, letGo: 0.7 }, "pb-241": { hold: 0.5, letGo: 0.53 }, "pb-309": { hold: 0.58, letGo: 0.6 }, "pb-066": { hold: 0.42, letGo: 0.5 }, "pb-113": { hold: 0.6, letGo: 0.64 } });
/** Sheets a move needs only when it meets another one: the lightning that runs along a jet of water or down a stone. */
export const MEETING_PACKS = Object.freeze({ "pb-080": Object.freeze(["kit-bolt"]), "pb-317": Object.freeze(["kit-bolt"]), "pb-055": Object.freeze(["kit-bolt"]), "pb-252": Object.freeze(["kit-bolt"]) });
/** The clock of one drawing whose move has met another. `now`: "held" while they push, "over" when it lost, "burnt" when it is ash.
 *  at(): how far the stream itself has come; its time stood still in the push, so the picture of the winner goes on from there. */
export function meetClock(h, now, { hold, letGo = null, loop = Math.min(0.55, hold * 0.5), at = null }) {
  if (now !== "held" && h.pushed) { h.pushed = false; h.age = Math.min(h.age, at?.() ?? h.age); }
  if (now === "held") {
    h.pushed = true;
    const top = Math.min((h.met ??= Math.max(h.age, hold * 0.3)) + loop, hold);
    while (h.age > top) h.age -= loop;
  } else if (now === "over" && letGo !== null && !h.beaten) { h.beaten = true; h.age = Math.max(h.age, letGo); }
  else if (now === "burnt" && !h.mute) { h.mute = true; h.age = Math.max(h.age, h.life - 0.045); }
}
/** Takes every brush stroke and shows none: a script that has to run to its end after its move is gone. */
export const NO_INK = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : NO_INK), apply: () => NO_INK });

/** Even, but not in step: the same row of numbers every time. */
const spread = (i, k = 1) => ((i * 0.618034 * k + 0.37 * k) % 1);

/** Green, alight, charred, ash: what is burning, `q` of the way through. */
export function burnTint(q) {
  const steps = [[0, 0xffffff], [0.14, 0xffd9a0], [0.32, 0xff8a3a], [0.5, 0x7a3a26], [0.66, 0x2c2524], [1, 0x231f20]];
  const next = Math.max(1, steps.findIndex(([at]) => at >= q)), [a, from] = steps[next - 1], [b, to] = steps[next], k = clamp((q - a) / (b - a));
  return [16, 8, 0].reduce((sum, bits) => sum | Math.round(mix((from >> bits) & 255, (to >> bits) & 255, k)) << bits, 0);
}

export function createReactionShow(live, { still = false } = {}) {
  // One billow: it swells as it leaves the heat, hangs, and comes apart on its way up.
  const billow = (g, x, y, q, size, i, { rise = 60, drift = 0, alpha = 1 } = {}) => {
    if (q <= 0 || q >= 1) return;
    const up = 1 - (1 - q) ** 1.7, clip = q < 0.22 ? q / 0.22 * 0.4 : q < 0.6 ? 0.4 + (q - 0.22) / 0.38 * 0.09 : 0.5 + (q - 0.6) / 0.4 * 0.49;
    const small = i % 3 === 2;
    g.part?.(PACK, small ? "puff-m" : i % 3 ? "puff-l-b" : "puff-l", clip, x + drift * up + Math.sin(q * 5 + i) * 4, y - rise * up,
      { scale: size * (small ? 1.5 : 1) * (0.72 + 0.42 * up), flip: i % 2 ? -1 : 1, tint: STEAM[i % 4], alpha: alpha * (1 - clamp((q - 0.72) / 0.28) * 0.6) });
  };
  // A tongue of fire standing on what burns.
  const tongue = (g, x, y, size, beat, lean = 0, tint = 0xffffff) => g.part?.(PACK, "flame", beat % 1, x, y,
    { rotation: Math.PI / 2 + lean, scaleX: size * (0.86 + 0.24 * Math.sin(beat * TAU)), scaleY: size * 1.15, tint });
  const ember = (g, x, y, q, i, size = 1.7) => g.part?.(PACK, "mote", clamp(q, 0, 0.999), x, y, { scale: size, tint: FIRE[i % 3] });

  // Flakes of ash: each its own size and way, rocking as they come down.
  const ash = (g, x, y, w, i, wide) => g.part?.(PACK, i % 2 ? "chip-b" : "chip-c", (w * 1.4 + i * 0.2) % 1, x + (spread(i, 3) - 0.5) * wide + Math.sin(w * 7 + i * 2) * 7, y - 16 * spread(i, 5) + (18 + 22 * spread(i, 2)) * w * w,
    { scale: 0.4 + 0.5 * spread(i, 4), rotation: i + w * 3, tint: i % 2 ? 0x4a4240 : 0x2b2627, alpha: 1 - w * 0.7 });
  // A drop of melted ice: it falls from where the ice was, and leaves a wet dot on the floor.
  const drip = (g, d, age) => {
    const fall = age / d.fall;
    if (fall < 1) g.part?.(PACK, "mote", 0.3, d.x + d.vx * age, mix(d.y, d.floor, fall * fall), { scaleX: d.size * 1.1, scaleY: d.size * (1.3 + 0.7 * fall), tint: 0xb4ecff });
    else if (age < d.fall + 0.42) { const q = (age - d.fall) / 0.42; g.part?.(PACK, "pool-s", 0.2 + q * 0.6, d.x + d.vx * d.fall, d.floor, { scale: 0.32 + 0.2 * q, tint: 0x8fdcff, alpha: 1 - q ** 2, layer: "under" }); }
  };
  const puddle = (g, x, floor, size, alpha, age) => alpha > 0 && g.part?.(PACK, "pool-s", (age * 1.2) % 1, x, floor, { scale: size, layer: "under", alpha: 0.72 * alpha, tint: 0x5cc4ee });
  // A splinter of ice, `gone` of it turned to water: it grows thinner and bluer.
  const icicle = (g, x, y, angle, size, gone, i = 0) => gone < 1 && g.part?.(PACK, "ice", (i * 0.25) % 1, x, y, { rotation: angle, scaleX: size * (1 - 0.35 * gone), scaleY: size * (1.15 - 0.75 * gone), tint: gone < 0.35 ? 0xffffff : gone < 0.7 ? 0xb8ecff : 0x7fd2f4 });
  // Lightning between two points, in short legs that lie differently every other frame.
  const GOLD = 0xffd84a;
  function lightning(g, a, b, beat, size = 1, sway = 9) {
    const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy); if (length < 6) return;
    const legs = Math.max(1, Math.round(length / 58)), nx = -dy / length, ny = dx / length;
    const at = (i) => { const off = i === 0 || i === legs ? 0 : (spread(i + beat * 3, 5) - 0.5) * 2 * sway; return { x: a.x + dx * i / legs + nx * off, y: a.y + dy * i / legs + ny * off }; };
    for (let i = 0; i < legs; i++) {
      const p = at(i), q = at(i + 1), o = { rotation: Math.atan2(q.y - p.y, q.x - p.x), scaleX: Math.hypot(q.x - p.x, q.y - p.y) / 46, scaleY: size * ((i + beat) % 2 ? -1 : 1) }, t = spread(i * 3 + beat, 7);
      g.part?.("kit-bolt", "bolt-loop", t, p.x, p.y, { ...o, tint: GOLD }); g.part?.("kit-bolt", "bolt-loop-shine", t, p.x, p.y, o);
    }
  }
  const burning = new Map(); // action -> the leaves of one volley, drawn by one drawing

  /** One leaf or petal: it is carried a little way into the heat, held up by it, and comes down as ash. */
  function leaf(g, one, age) {
    const q = clamp(age / one.life), go = 1 - Math.exp(-age * 11), lift = 1 - (1 - q) ** 2;
    const x = one.x + one.dx * 24 * go - one.dx * 34 * lift * q + Math.sin(age * 9 + one.i) * 3, y = one.y + one.dy * 18 * go - 34 * Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.62) + 26 * clamp((q - 0.6) / 0.4) ** 2;
    const size = one.size * (1 - 0.3 * q);
    if (q < 0.86) {
      const o = { rotation: one.turn + age * (one.i % 2 ? 8 : -7), scale: size, tint: burnTint(q), alpha: 1 - clamp((q - 0.66) / 0.2) };
      if (!g.part?.(one.sheet, one.clip, (age * 3 + one.i * 0.3) % 1, x, y, o)) g.part?.(PACK, "chip-a", (age * 3) % 1, x, y, { ...o, scale: size * 2.4, tint: q < 0.2 ? 0x7fd04a : o.tint });
    }
    if (q > 0.05 && q < 0.6) {
      const heat = Math.sin(clamp((q - 0.05) / 0.55) * Math.PI) * 0.55 + 0.35;
      tongue(g, x, y + 4, heat * 0.62 * one.size, age * 4 + one.i * 0.3, still ? 0 : 0.18 * Math.sin(age * 17 + one.i));
      if (!still) tongue(g, x + (one.i % 2 ? 7 : -7), y + 2, heat * 0.4 * one.size, age * 5 + one.i * 0.7, one.i % 2 ? -0.3 : 0.3);
    }
    if (still) return;
    for (let k = 0; k < 3; k++) { const w = (q - 0.12 - k * 0.1) / 0.5; if (w > 0 && w < 1) ember(g, x + (k - 1) * 9 + Math.sin(w * 7 + k) * 5, y - 8 - 44 * w, w, k + one.i); }
    for (let k = 0; k < 4; k++) {
      const w = clamp((q - 0.52 - k * 0.03) / 0.42); if (w <= 0 || w >= 1) continue;
      ash(g, x, y, w, k + one.i, 22);
    }
  }

  /** A whirl of leaves or petals catches fire from the foot up and falls in on itself. */
  function whirl({ x, floor, petals }) {
    const sheet = petals ? "petals" : "foliage", clip = petals ? "flip" : "willow", count = still ? 10 : 21;
    live(1.15, (h, t, dt, g) => {
      const age = h.age, fall = clamp((age - 0.5) / 0.5);
      if (age < 1) g.part?.(PACK, "scorch", clamp(age * 1.6, 0, 0.999), x, floor, { scale: 1.1, layer: "under", alpha: clamp((1 - age) * 4) });
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count, own = clamp((age - u * 0.2) / 0.72), a = i * TAU * 0.381 + age * 9 * (1 - fall * 0.6), r = (20 + 42 * u) * (1 - 0.25 * own + 0.5 * fall);
        const px = x + Math.cos(a) * r, py = floor - 8 - 116 * u * (1 - 0.18 * fall) + Math.sin(a) * r * 0.26 + 70 * fall * fall * (0.4 + spread(i)), behind = Math.sin(a) < 0;
        if (own < 0.95) g.part?.(sheet, clip, (age * 3 + i * 0.3) % 1, px, py, { rotation: a + 0.6, scale: 1.25 * (1 - 0.3 * own), tint: burnTint(own), alpha: 1 - clamp((own - 0.7) / 0.25), layer: behind ? "under" : "top" });
        if (own > 0.03 && own < 0.6 && i % 2) tongue(g, px, py + 5, 0.46 + 0.4 * Math.sin(own / 0.6 * Math.PI), age * 4 + i * 0.3, still ? 0 : 0.2 * Math.sin(age * 15 + i));
      }
      // The core of the fire climbs inside it.
      for (let i = 0; i < (still ? 2 : 6); i++) {
        const q = (age * 1.7 + i / 6) % 1, heat = clamp(age / 0.1) * clamp((0.66 - age) / 0.24);
        if (heat > 0) tongue(g, x + Math.sin(i * 2.4 + age * 8) * (8 + 18 * q), floor - 6 - 92 * q, (0.95 - 0.35 * q) * heat, age * 4 + i * 0.4, 0.25 * Math.sin(age * 12 + i * 2));
      }
      if (still) return;
      for (let i = 0; i < 9; i++) { const w = (age - 0.1 - spread(i) * 0.5) / 0.55; if (w > 0 && w < 1) ember(g, x + (spread(i, 3) - 0.5) * 84 + Math.sin(w * 8 + i) * 8, floor - 40 - 100 * spread(i, 2) - 52 * w, w, i, 2); }
      for (let i = 0; i < 5; i++) { const w = (age - 0.36 - i * 0.05) / 0.62; if (w > 0 && w < 1) g.part?.(PACK, i % 2 ? "puff-m" : "puff-m-b", 0.2 + w * 0.79, x + (i - 2) * 17, floor - 66 - 44 * w, { scale: 1.35, tint: 0x8d8581, alpha: 0.9 * (1 - w ** 3) }); }
    });
  }

  /** A vine comes up where the fire already is: green, alight along its length, then it crumbles. */
  function vine({ x, y, floor, dx, whip }) {
    live(0.95, (h, t, dt, g) => {
      const age = h.age, up = clamp(age / 0.09), q = clamp((age - 0.05) / 0.8), sink = clamp((q - 0.62) / 0.38), base = whip ? y : floor, side = dx < 0 ? -1 : 1;
      if (!whip) g.part?.(PACK, "scorch", clamp(age * 1.6, 0, 0.999), x, floor + 2, { scale: 0.9, layer: "under", alpha: clamp((0.9 - age) * 5) });
      if (q < 0.97) for (let i = 0; i < (whip ? 2 : 3); i++) {
        // Three coils stand over one another as a clump; a whip is one length on its way.
        const o = whip ? { x: x - side * (10 + 52 * i), y: base + (i ? 4 : -2), rotation: side * (i ? 0.1 : -0.16), sx: 0.95, sy: 0.9 } : { x: x + (i - 1) * 13, y: base - 14 - i * 13, rotation: (i - 1) * 0.5, sx: 0.95 - i * 0.14, sy: 1.25 };
        g.part?.(PACK, q > 0.3 ? "bine" : "vine", 0, o.x, o.y + sink * (whip ? 22 : 16), { rotation: o.rotation, scaleX: o.sx * side, scaleY: o.sy * up * (1 - 0.6 * sink), tint: burnTint(q * 0.92), alpha: 1 - sink * 0.75 });
      }
      for (let i = 0; i < (still ? 2 : 5); i++) {
        const w = clamp((q - i * 0.05) / 0.6); if (w <= 0 || w >= 1) continue;
        tongue(g, whip ? x - side * (i * 19 - 4) : x + (i - 2) * 11, base - (whip ? 2 : 8 + (i % 3) * 13), (0.42 + 0.34 * Math.sin(w * Math.PI)) * (i % 2 ? 0.8 : 1), age * 4 + i * 0.37, 0.2 * Math.sin(age * 14 + i));
      }
      if (still) return;
      for (let i = 0; i < 9; i++) { const w = (age - 0.12 - i * 0.05) / 0.5; if (w > 0 && w < 1) ember(g, x + (spread(i) - 0.5) * 60 - (whip ? side * 26 : 0) + Math.sin(w * 7 + i) * 6, base - 12 - 58 * w, w, i); }
      for (let i = 0; i < 8; i++) { const w = clamp((q - 0.56 - 0.12 * spread(i, 2)) / 0.34); if (w > 0 && w < 1) ash(g, x - (whip ? side * 26 : 0), base - 18, w, i, whip ? 74 : 52); }
    });
  }

  // What stands in for the flame where the sun boils: rays and golden flecks, nothing that burns.
  const glare = (g, x, y, angle, beat, age) => {
    g.part?.(PACK, "burst", 0.1 + 0.25 * (beat % 1), x, y, { scale: 0.95 + 0.16 * Math.sin(age * 43), rotation: beat * 0.6, tint: 0xfff0a0 });
    if (!still) for (let i = 0; i < 5; i++) { const q = (age * 3 + spread(i)) % 1, way = angle + (spread(i, 3) - 0.5) * 2.2, far = 10 + 46 * q; g.part?.(PACK, "mote", q, x + Math.cos(way) * far, y + Math.sin(way) * far * 0.8 - 14 * q, { scale: 2, tint: i % 2 ? 0xffe27a : 0xe6f7a0 }); }
  };
  /** Ice and fire hold each other: splinters grow at the fire and drip away, the drops fall where the ice has been. */
  function meltDuel({ head, sun }) {
    const drips = [], puffs = []; let born = 0, next = 0, last = null, wet = 0;
    live(6, (h, t, dt, g) => {
      const at = head(), age = h.age;
      if (at) last = at;
      if (!last || (!at && !drips.length)) { h.age = h.life; return; }
      while (at && age >= next) {
        const i = born++; next += still ? 0.1 : 0.035;
        drips.push({ at: age, x: at.x + (spread(i) - 0.5) * 34 - at.ax * 10, y: at.y + 4 + spread(i, 2) * 8, floor: at.floor + (spread(i, 3) - 0.5) * 12, vx: (spread(i, 4) - 0.5) * 34, fall: 0.2 + 0.1 * spread(i, 5), size: 1.5 + 0.7 * spread(i, 2) });
        if (i % (sun ? 2 : 4) === 0) puffs.push({ i: i >> 1, at: age, x: at.x + (spread(i) - 0.5) * 26, y: at.y - 10 });
      }
      while (drips.length && age - drips[0].at > 0.75) drips.shift();
      while (puffs.length && age - puffs[0].at > 0.62) puffs.shift();
      for (const d of drips) drip(g, d, age - d.at);
      for (const p of puffs) billow(g, p.x, p.y, (age - p.at) / 0.62, sun ? 0.78 : 0.5, p.i, { rise: sun ? 62 : 46, drift: (p.i % 2 ? 1 : -1) * 14, alpha: 0.85 });
      if (!at) return;
      wet = Math.min(1, wet + dt * 1.6);
      puddle(g, at.x, at.floor, 0.5 + 0.55 * wet, wet, age);
      const shake = still ? 0 : 1, x = at.x + Math.sin(age * 67) * 1.6 * shake, y = at.y + Math.sin(age * 49) * 1.3 * shake, a = Math.atan2(at.ay, at.ax), beat = age * 7;
      if (age < 0.1) g.part?.(PACK, "flash-l", age / 0.1, x, y, { scale: still ? 0.55 : 0.75, tint: 0xf4fbff });
      if (sun) glare(g, x, y, a, beat, age); else for (let i = 0; i < (still ? 1 : 3); i++) g.part?.(PACK, "flame", (beat + i * 0.31) % 1, x + at.ax * 12, y + at.ay * 12, { rotation: a + Math.PI + (i - 1) * 0.72 + 0.16 * Math.sin(age * 23 + i * 2), scaleX: 1 + 0.2 * Math.sin(beat * 3 + i), scaleY: 1.4 });
      // Each splinter shoots out at the fire, stands, and is eaten back from its tip.
      for (let i = 0; i < 5; i++) {
        const q = (age * 2.1 + i * 0.381) % 1, out = clamp(q / 0.16), way = a + (i - 2) * 0.36 + 0.06 * Math.sin(age * 31 + i), size = (0.5 + 0.22 * (i % 2)) * out;
        icicle(g, x - at.ax * 20 + Math.cos(way) * 20 * out, y - at.ay * 20 + Math.sin(way) * 20 * out, way, size, clamp((q - 0.3) / 0.68), i);
      }
      g.part?.(PACK, "burst", 0.12 + 0.2 * (beat % 1), x, y, { scale: 0.42 + 0.1 * Math.sin(age * 47), rotation: beat * 0.7, tint: 0xffffff });
      if (still || sun) return;
      for (let i = 0; i < 4; i++) { const q = (age * 2.4 + spread(i)) % 1, way = a + (spread(i, 3) - 0.5) * 2, far = 10 + 40 * q; ember(g, x + Math.cos(way) * far, y + Math.sin(way) * far * 0.8 - 26 * q, q, i, 1.9); }
    });
  }
  /** The ice has lost, both are spent, or (its foe is down) it stands. */
  function meltOver({ x, y, floor, ax, ay, winner }) {
    const a = Math.atan2(ay, ax), even = !winner, held = winner === "water", drops = still ? 6 : even ? 16 : 13;
    const drips = Array.from({ length: drops }, (_, i) => ({ x: x - ax * 8, y, floor: floor + (spread(i, 3) - 0.5) * 26, vx: (spread(i, 2) - 0.5) * 300, fall: 0.24 + 0.16 * spread(i, 5), size: 1.6 + 0.9 * spread(i, 4) }));
    live(still ? 1.1 : 1.5, (h, t, dt, g) => {
      const age = h.age;
      if (!held) puddle(g, x, floor, 1.15 * clamp(age / 0.2) ** 0.5, clamp((h.life - age) / 0.5), age); else g.part?.(PACK, "frost", clamp(age / 0.2, 0, 0.99), x, floor, { scale: 1.2, layer: "under", alpha: clamp((h.life - age) / 0.5) });
      if (age < 0.12) g.part?.(PACK, "flash-l", age / 0.12, x, y, { scale: even ? 1 : 0.8, tint: 0xf4fbff });
      if (age < 0.5) g.part?.("glacier", "ice-shards", age / 0.5, x, y, { scale: 2.1, rotation: a, tint: 0xcdf3ff });
      if (!held) for (const d of drips) drip(g, d, age);
      for (let i = 0; i < (still ? 2 : even ? 7 : 4); i++) billow(g, x + (i - (even ? 3 : 1.5)) * 15, y - 8 - (i % 3) * 7, (age - i * 0.03) / (0.7 + 0.2 * spread(i)), even ? 0.72 : 0.55, i, { rise: 50 + 26 * spread(i), drift: (i - (even ? 3 : 1.5)) * 8, alpha: 0.9 });
      // The last splinters come down and are water before they lie still.
      for (let i = 0; i < 3; i++) { const q = age / (0.34 + 0.1 * spread(i)); if (q < 1) icicle(g, x + (i - 1) * 34 * q, y - 26 * Math.sin(q * Math.PI * 0.7) + (floor - y) * q * q, a + i + q * 4, 0.6, q, i); }
      if (even && !still) for (let i = 0; i < 3; i++) { const w = (age - 0.05 - i * 0.07) / 0.7; if (w > 0 && w < 1) g.part?.(PACK, "puff-m", 0.2 + w * 0.79, x + ax * 30 + (i - 1) * 13, y - 10 - 44 * w, { scale: 1.2, tint: 0x8d8581, alpha: 0.9 * (1 - w ** 3) }); } // and the flame is out
    });
  }

  return Object.freeze({
    /** Two streams hold each other. `head()` -> { x, y, floor, ax, ay (from the water to the fire), push } while they do, then null. */
    duel({ head, melt = false, sun = false }) {
      if (melt) return meltDuel({ head, sun });
      const puffs = [], every = still ? 0.16 : sun ? 0.03 : 0.05; let born = 0, next = 0, last = null;
      live(6, (h, t, dt, g) => {
        const at = head();
        if (at) last = at;
        if (!last || (!at && !puffs.length)) { h.age = h.life; return; }
        while (at && h.age >= next) {
          const i = born++; next += every;
          puffs.push({ i, at: h.age, x: at.x + (spread(i) - 0.5) * 38, y: at.y - 8 - spread(i, 2) * 12, life: 0.8 + 0.3 * spread(i, 3), size: 0.78 + 0.42 * spread(i, 2), drift: (i % 2 ? 1 : -1) * (12 + 40 * spread(i, 3)), rise: 58 + 52 * spread(i) });
        }
        for (let k = puffs.length - 1; k >= 0; k--) if (h.age - puffs[k].at >= puffs[k].life) puffs.splice(k, 1);
        for (const p of puffs) billow(g, p.x, p.y, (h.age - p.at) / p.life, p.size, p.i, { rise: p.rise, drift: p.drift, alpha: 0.94 });
        if (!at) return;
        const shake = still ? 0 : 1, x = at.x + Math.sin(h.age * 71) * 2 * shake, y = at.y + Math.sin(h.age * 53) * 1.6 * shake, a = Math.atan2(at.ay, at.ax), beat = h.age * 7;
        if (h.age < 0.1) g.part?.(PACK, "flash-l", h.age / 0.1, x, y, { scale: still ? 0.6 : 0.85, tint: 0xf4fbff }); // the instant they touch
        // The water is thrown back on its side and the flame on the other; between them it is white.
        if (sun) glare(g, x, y, a, beat, h.age);
        else for (let i = 0; i < (still ? 1 : 3); i++) {
          const off = (i - 1) * 0.72 + 0.16 * Math.sin(h.age * 23 + i * 2);
          g.part?.(PACK, "flame", (beat + i * 0.31) % 1, x + at.ax * 10, y + at.ay * 10, { rotation: a + Math.PI + off, scaleX: 1.05 + 0.2 * Math.sin(beat * 3 + i), scaleY: 1.5 });
        }
        g.part?.("estuary", "impact-spray", (h.age * 5) % 1, x - at.ax * 6, y - at.ay * 6, { rotation: a - Math.PI / 2, scale: 1.5 });
        for (let i = 0; i < 4; i++) g.part?.(PACK, "puff-m", 0.26 + 0.16 * ((beat * 0.8 + i * 0.27) % 1), x + Math.cos(i * TAU / 4 + beat) * 11, y + Math.sin(i * TAU / 4 + beat) * 9, { scale: 1.2, tint: STEAM[i % 2] });
        g.part?.(PACK, "burst", 0.12 + 0.2 * (beat % 1), x, y, { scale: 0.68 + 0.14 * Math.sin(h.age * 47), rotation: beat * 0.7, tint: 0xffffff });
        if (still) return;
        for (let i = 0; i < 8; i++) {
          const q = (h.age * 2.6 + spread(i)) % 1, wet = i % 2, way = a + (wet ? Math.PI : 0) + (spread(i, 3) - 0.5) * 2.3, far = 12 + 50 * q;
          const px = x + Math.cos(way) * far, py = y + Math.sin(way) * far * 0.8 - 22 * q + 44 * q * q;
          if (wet) g.part?.(PACK, "drop", q, px, py, { scale: 1.5, tint: 0x9fe4ff }); else if (!sun) ember(g, px, py, q, i, 2);
        }
      });
    },
    /** The push is over: the cloud bursts where it ended and hangs there about twice as long as the push itself. */
    over({ x, y, floor, ax, ay, winner, melt = false, sun = false }) {
      if (melt) return meltOver({ x, y, floor, ax, ay, winner });
      const dir = winner === "fire" ? -1 : 1, a = Math.atan2(ay * dir, ax * dir), even = !winner;
      live(still ? 1.3 : 2.1, (h, t, dt, g) => {
        const age = h.age, wetFloor = sun || winner !== "fire", mark = clamp((age - 0.1) / 0.18) * clamp((h.life - age) / 0.5);
        // What is left on the floor, well inside the cloud: a wet patch, or a burnt one if the fire won.
        if (mark > 0) g.part?.(PACK, wetFloor ? "pool-s" : "scorch", wetFloor ? (age * 1.2) % 1 : 0.4, x, floor, { scale: wetFloor ? 1.15 : 1.05, layer: "under", alpha: (wetFloor ? 0.6 : 0.8) * mark, ...(wetFloor ? { tint: 0x49b6e8 } : {}) });
        if (age < 0.12) g.part?.(PACK, "flash-l", age / 0.12, x, y, { scale: even ? 1.3 : 1, tint: 0xf4fbff });
        for (let i = still ? 3 : even ? 13 : 9; i >= 0; i--) {
          const q = age / (0.86 + 0.34 * spread(i)), b = i * TAU * 0.381, out = 1 - (1 - clamp(q * 1.6)) ** 3, r = (even ? 70 : 54) * out * Math.sqrt(i / (even ? 14 : 10));
          billow(g, x + Math.cos(b) * r, y - 6 + Math.sin(b) * r * 0.55, q, (even ? 0.95 : 0.8) * (i < 3 ? 1.15 : 0.7 + 0.4 * spread(i, 3)), i, { rise: 44 + 40 * spread(i) + (i < 3 ? 14 : 0), drift: Math.cos(b) * 18 });
        }
        if (still) return;
        for (let i = 0; i < 6; i++) billow(g, x + (i - 2.5) * 21, y - 24 - 10 * (i % 3), (age - 0.3 - i * 0.04) / 1.2, 0.8, i + 1, { rise: 66 + 9 * i, drift: (i - 2.5) * 9, alpha: 0.72 });
        for (let i = 0; i < 14; i++) {
          const q = age / (0.42 + 0.2 * spread(i)); if (q >= 1) continue;
          const wet = sun || winner === "water" || (even && i % 2), way = even ? i * TAU / 14 : a + (spread(i, 3) - 0.5) * 1.9, far = 86 * (1 - (1 - q) ** 2) * (0.5 + 0.5 * spread(i, 2));
          const px = x + Math.cos(way) * far, py = y + Math.sin(way) * far * 0.8 - 40 * q + 74 * q * q;
          if (wet) g.part?.(PACK, "drop", q, px, py, { scale: 1.9, tint: 0x9fe4ff }); else ember(g, px, py, q, i, 2.4);
        }
      });
    },
    /** A thrown drop or flame that went out against the other kind. */
    steam({ x, y, size = 1 }) {
      live(0.8, (h, t, dt, g) => {
        if (t < 0.12) g.part?.(PACK, "flash-m", t / 0.12, x, y, { scale: 0.8 * size, tint: 0xf4fbff });
        for (let i = 0; i < (still ? 2 : 5); i++) billow(g, x + (i - 2) * 11 * size, y - (i % 2) * 7, h.age / (0.52 + 0.06 * i), 0.55 * size, i, { rise: 34 + 9 * i, drift: (i - 2) * 10 });
      });
    },
    /** A thrown icicle in a flame, or a fireball against ice: it is water before it gets there. */
    melt({ x, y, floor, size = 1, angle = 0 }) {
      const drips = Array.from({ length: still ? 3 : Math.round(8 * size) }, (_, i) => ({ x: x + (spread(i) - 0.5) * 16, y, floor: floor + (spread(i, 3) - 0.5) * 16, vx: (spread(i, 2) - 0.5) * 130, fall: 0.2 + 0.14 * spread(i, 5), size: 1.4 + 0.8 * spread(i, 4) }));
      live(0.95, (h, t, dt, g) => {
        const age = h.age, q = age / 0.3;
        if (age < 0.09) g.part?.(PACK, "flash-m", age / 0.09, x, y, { scale: 0.7 * size, tint: 0xf4fbff });
        if (q < 1) icicle(g, x + Math.cos(angle) * 10 * q, y + 10 * q * q, angle + 0.5 * q, 0.85 * size, q);
        for (const d of drips) drip(g, d, age);
        puddle(g, x, floor, 0.6 * size * clamp((age - 0.16) / 0.2), clamp((0.95 - age) / 0.35), age);
        for (let i = 0; i < (still ? 1 : 3); i++) billow(g, x + (i - 1) * 10 * size, y - 4 - (i % 2) * 6, (age - 0.03 * i) / 0.5, 0.42 * size, i, { rise: 34 + 8 * i, drift: (i - 1) * 9 });
      });
    },
    /** A jet of water stops moving and turns to ice from the ray (x, y) back to its mouth (`to`): the same water, crystals standing
     *  out of it. It hangs there, cracks and comes down in pieces. */
    freeze({ x, y, floor, to, seconds, stand }) {
      const length = Math.hypot(to.x - x, to.y - y) || 1, a = Math.atan2(y - to.y, x - to.x), n = Math.max(3, Math.min(11, Math.ceil(length / 24))), m = Math.max(1, Math.min(4, Math.ceil(length / 86))), end = seconds + stand;
      const nx = -Math.sin(a), ny = Math.cos(a);
      live(end + 0.62, (h, t, dt, g) => {
        const age = h.age, shiver = !still && age > end - 0.09 && age < end ? (Math.floor(age * 40) % 2 ? 1.5 : -1.5) : 0;
        if (age < 0.11) g.part?.(PACK, "flash-m", age / 0.11, x, y, { scale: 1.05, tint: 0xe8fbff });
        if (age < end) for (let i = 0; i < m; i++) g.part?.("estuary", "pressure-stream", 0.3 + 0.21 * i, mix(to.x, x, i / m), mix(to.y, y, i / m) + shiver, { rotation: a, scaleX: length / m / 90, scaleY: 1.5 });
        for (let i = 0; i < n; i++) {
          const place = (i + 0.5) / n, up = clamp((age - place * seconds) / 0.07); if (up <= 0) continue;
          const px = mix(x, to.x, place), py = mix(y, to.y, place), broke = age - end - 0.05 * place, over = i % 2 ? 1 : -1, size = (0.82 + 0.36 * spread(i, 3)) * (0.6 + 0.4 * up), lean = (spread(i) - 0.5) * 0.7;
          if (broke < 0) {
            // One stands up, the next hangs down: its foot is inside the water.
            g.part?.("glacier", "ice-pillar", 0.45, px - nx * over * 6, py - ny * over * 6 + shiver, { scale: size, rotation: a + (over < 0 ? lean : Math.PI + lean) });
            if (age < place * seconds + 0.16) g.part?.(PACK, "spark", (age - place * seconds) / 0.16, px, py + over * 14, { scale: 2, tint: 0xf4fdff });
          } else {
            const q = broke / 0.44; if (q >= 1) continue;
            if (i % 2 === 0) g.part?.("glacier", "ice-shards", q, px, py + 10, { scale: 1.7, tint: 0xd6f6ff });
            for (const half of still ? [0] : [-1, 1]) g.part?.("glacier", half * over < 0 ? "ice-pillar" : "hail-core", 0.45, px + half * (6 + 26 * q), mix(py - 16 * Math.sin(q * Math.PI * 0.8), floor, q * q), { scale: (half * over < 0 ? 0.66 : 0.46) * (1 - 0.35 * q), rotation: lean + half * (1 + 4 * q), alpha: clamp((1 - q) * 4) });
          }
          if (i % 2 === 0) g.part?.(PACK, "frost", clamp((age - place * seconds) * 5, 0, 0.99), px, floor + 4, { scale: 0.9, layer: "under", alpha: clamp((h.life - age) / 0.4) });
        }
      });
    },
    /** Thrown water that ice has caught: a lump that drops and breaks. swept: an icicle too thin for the jet it met. */
    frozen({ x, y, floor, vx = 0, vy = 0, size = 1, swept = false }) {
      const fall = swept ? 0.16 : 0.26;
      live(fall + 0.42, (h, t, dt, g) => {
        const age = h.age, q = Math.min(1, age / fall), px = x + clamp(vx * 0.12, -44, 44) * q, py = mix(y, floor - 6, q * q) + clamp(vy * 0.06, -20, 20) * q;
        if (age < 0.1) g.part?.(PACK, "flash-m", age / 0.1, x, y, { scale: 0.8 * size, tint: 0xe8fbff });
        if (q < 1) { g.part?.("glacier", "hail-core", 0, px, py, { scale: 0.78 * size, rotation: (vx < 0 ? -1 : 1) * age * 5 }); return; }
        const b = (age - fall) / 0.42;
        g.part?.("glacier", "ice-shards", b, px, py, { scale: 2 * size, tint: 0xd6f6ff });
        for (let i = 0; i < (still ? 2 : 5); i++) { const way = -Math.PI * (i + 0.5) / (still ? 2 : 5), far = 34 * size * (1 - (1 - b) ** 2); if (b < 0.8) icicle(g, px + Math.cos(way) * far, py + Math.sin(way) * far * 0.7 + 30 * b * b, way + b * 5, 0.34 * size * (1 - 0.5 * b), 0, i); }
        g.part?.(PACK, "frost", 0.9, px, floor + 2, { scale: 0.8 * size, layer: "under", alpha: 1 - b });
      });
    },
    /** Lightning has jumped to a thing of steel: it crackles on its way. `follow()` -> { x, y, vx, vy }, or null when it is gone.
     *  long: a blade this long, which the lightning runs along. */
    charged({ follow, radius = 20, long = 0 }) {
      const r = clamp(radius * 1.15, 18, 34);
      live(1.6, (h, t, dt, g) => {
        const at = follow(); if (!at) { h.age = h.life; return; }
        const age = h.age, beat = Math.floor(age * 26), speed = Math.hypot(at.vx, at.vy) || 1;
        if (age < 0.12) g.part?.(PACK, "flash-m", age / 0.12, at.x, at.y, { scale: 1, tint: 0xfff3b0 });
        for (let i = 0; i < (still ? 2 : 4); i++) {
          const a = (beat * 0.31 + i / 4) * TAU, b = a + 1.7; if (!still && (beat + i) % 4 === 3) continue;
          if (long) {
            const ux = at.vx / speed, uy = at.vy / speed, side = i % 2 ? 9 : -9, from = long * (i / 4 - 0.35), to = from + long * 0.42;
            lightning(g, { x: at.x + ux * from - uy * side, y: at.y + uy * from + ux * side }, { x: at.x + ux * to + uy * side, y: at.y + uy * to - ux * side }, beat + i, 0.95, 8); continue;
          }
          lightning(g, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }, { x: at.x + Math.cos(b) * r, y: at.y + Math.sin(b) * r }, beat + i, 0.85, 7);
        }
        if (still) return;
        for (let i = 0; i < 5; i++) { const q = (age * 4 + spread(i)) % 1; g.part?.(PACK, "spark", q, at.x - at.vx / speed * (r + 34 * q), at.y - at.vy / speed * (r + 34 * q) + (spread(i, 3) - 0.5) * 30, { scale: 2, rotation: i, tint: i % 2 ? GOLD : 0xffffff }); }
      }, true);
    },
    /** Lightning has touched a jet of water: it is at the other end in a few jumps. `to()` -> the mouth of the jet, or null. */
    conduct({ x, y, to, seconds }) {
      let end = null;
      live(seconds + 0.2, (h, t, dt, g) => {
        const age = h.age; end = to() ?? end; if (!end) return;
        const k = clamp(age / seconds), jump = Math.ceil(k * 4) / 4, beat = Math.floor(age * 30), from = { x, y }, front = { x: mix(x, end.x, jump), y: mix(y, end.y, jump) };
        if (age < 0.1) g.part?.(PACK, "flash-m", age / 0.1, x, y, { scale: 0.95, tint: 0xfff3b0 });
        const after = (age - seconds) / 0.2;
        // Two strands wind along the water, and the one they have reached stays lit.
        if (after < 0) for (const [turn, size] of still ? [[0, 1.2]] : [[0, 1.5], [7, 1]]) lightning(g, from, front, beat + turn, size, 15); else if (still ? after < 0.5 : beat % 2 === 0) lightning(g, { x: mix(x, end.x, after * 0.6), y: mix(y, end.y, after * 0.6) }, end, beat, 1.1 * (1 - after * 0.6), 15);
        if (still) return;
        const length = Math.hypot(end.x - x, end.y - y) || 1, nx = -(end.y - y) / length, ny = (end.x - x) / length;
        for (let i = 0; i < 7; i++) {
          const place = (i + 0.5) / 7; if (place > jump) continue;
          const q = (age * 4.5 + spread(i)) % 1, side = (i % 2 ? 1 : -1) * (10 + 26 * q);
          g.part?.(PACK, "spark", q, mix(x, end.x, place) + nx * side, mix(y, end.y, place) + ny * side, { scale: 2, rotation: Math.atan2(ny * side, nx * side), tint: i % 2 ? GOLD : 0xffffff });
        }
      }, true);
    },
    /** Whoever held the jet is numbed: lightning crawls over the body for a moment. `follow()` -> { x, y, footY } or null. */
    numb({ follow, seconds }) {
      const time = seconds + 0.2;
      live(time, (h, t, dt, g) => {
        const at = follow(); if (!at) { h.age = h.life; return; }
        const age = h.age, beat = Math.floor(age * 24), fade = clamp((time - age) / 0.12), foot = at.footY ?? at.y + 34;
        if (age < 0.3) g.part?.("arc-contact", "contact-splinters", age / 0.3, at.x, at.y, { scale: 1.9 });
        for (let i = 0; i < (still ? 1 : 2); i++) {
          const o = { scaleX: 0.62 - i * 0.14, scaleY: 0.5, alpha: fade }, y = mix(foot - 4, at.y - 20, i), p = (age * 2.4 + i * 0.4) % 1;
          g.part?.("kit-bolt", "spark-ring-loop", p, at.x, y, { ...o, tint: GOLD }); g.part?.("kit-bolt", "spark-ring-loop-shine", p, at.x, y, o);
        }
        for (let i = 0; i < (still ? 1 : 3); i++) {
          const a = (beat * 0.37 + i / 3) * TAU, b = a + 1.9; if ((beat + i) % 3 === 2) continue;
          lightning(g, { x: at.x + Math.cos(a) * 24, y: at.y + Math.sin(a) * 28 }, { x: at.x + Math.cos(b) * 22, y: at.y + Math.sin(b) * 26 }, beat + i, 0.5 * fade, 4);
        }
      }, true);
    },
    /** Lightning struck a standing stone. `from()` -> the body it came from, when it was there at once. held: a beam goes on striking it. */
    grounded({ x, y, floor, angle, from = null, basic = false, held = false }) {
      const time = held ? 0.28 : basic ? 0.3 : 0.5, c = Math.cos(angle), s = Math.sin(angle), size = basic ? 0.6 : 1, foot = { x: x + c * 10, y: floor + 12 };
      live(time, (h, t, dt, g) => {
        const age = h.age, beat = Math.floor(age * 30), last = clamp((time - age) / 0.12);
        if (!basic) g.part?.(PACK, "scorch", clamp(age * 4, 0, 0.999), foot.x, foot.y, { scale: 1.1, layer: "under", alpha: last });
        if (age < 0.12) { g.part?.(PACK, "flash-m", age / 0.12, x, y, { scale: (still ? 0.7 : 1.15) * size, tint: 0xfff3b0 }); g.part?.(PACK, "burst", age / 0.12 * 0.5, x, y, { scale: 0.8 * size, rotation: angle, tint: GOLD }); }
        const start = age < 0.16 ? from?.() : null; if (start) lightning(g, start, { x, y }, beat, 1.4, 13);
        if (!(still && beat % 2)) {
          // Down the face of the stones, then out over the floor in front of them in short legs.
          for (const side of basic || still ? [0] : [-1, 1]) lightning(g, { x, y: y + side * 4 }, { x: foot.x + side * 15, y: foot.y }, beat + (side + 1) * 5, 1.35 * size, 9);
          const out = clamp((age - 0.03) / 0.07), arms = basic ? 2 : still ? 3 : 5;
          for (let i = 0; i < arms; i++) { if ((beat + i) % 4 === 3) continue; const a = Math.PI * (i + 0.5) / arms + (spread(i + beat) - 0.5) * 0.4, far = (44 + 30 * spread(i, 3)) * out * size; lightning(g, foot, { x: foot.x + Math.cos(a) * far, y: foot.y + Math.sin(a) * far * 0.42 }, beat + i * 5, (0.7 + 0.35 * last) * size, 6); }
        }
        if (still) return;
        for (let i = 0; i < (basic ? 3 : 7); i++) {
          const q = age / (0.34 + 0.12 * spread(i)); if (q >= 1) continue;
          const way = angle + Math.PI + (spread(i, 3) - 0.5) * 2.4, far = (22 + 44 * spread(i, 2)) * (1 - (1 - q) ** 2) * size;
          g.part?.(PACK, i % 2 ? "chip-b" : "chip-c", q, x + Math.cos(way) * far, y + Math.sin(way) * far * 0.7 - 34 * q + 66 * q * q, { scale: 1.7 * size, rotation: i + q * 7, tint: 0xcaa273 });
        }
      }, true);
    },
    /** A cannon of light met a row of stone. Every stone in `stones` snaps: its top is thrown along with the light, its foot sinks. */
    shatter({ x, y, floor, angle, stones }) {
      const c = Math.cos(angle), s = Math.sin(angle), first = stones.map(([sx, sy]) => Math.max(0, (sx - x) * c + (sy - floor) * s) / 1500); // the light needs a moment from one to the next
      live(0.95, (h, t, dt, g) => {
        const age = h.age;
        stones.forEach(([sx, sy], i) => {
          const q = (age - first[i]) / 0.62; if (q < 0) return void g.part?.(PACK, "spire-s", 0, sx, sy + 4, { scaleX: 1.3, scaleY: 1.9, tint: 0xffe6bc });
          if (q >= 1) return;
          const sway = spread(i, 3) - 0.5, far = (70 + 60 * spread(i)) * (1 - (1 - q) ** 2), up = 92 * q - 150 * q * q + 30, out = 1 - clamp((q - 0.75) / 0.25);
          if (q < 0.5) g.part?.(PACK, "spire-s", 0, sx, sy + 4, { scaleX: 1.3, scaleY: 0.6 * (1 - q * 2), tint: 0xd6b48c });
          g.part?.(PACK, "spire-s", 0, sx + c * far - s * sway * 40, sy + s * far * 0.8 + c * sway * 30 - up, { scaleX: 1.15, scaleY: 1.05, rotation: (c < 0 ? -1 : 1) * (0.5 + q * (5 + 3 * sway)), tint: 0xffe6bc, alpha: out });
          g.part?.(PACK, i % 2 ? "puff-m" : "puff-m-b", 0.12 + q * 0.87, sx + c * 18 * q, sy - 14 - 26 * q, { scale: 1.5, tint: 0xd9c6a4, alpha: 0.7 * (1 - q) });
          for (let k = 0; k < (still ? 1 : 2); k++) { const way = angle + (spread(i * 3 + k) - 0.5) * 2.2, fly = (46 + 70 * spread(k + i, 2)) * (1 - (1 - q) ** 2); g.part?.(PACK, k % 2 ? "chip-b" : "chip-c", q, sx + Math.cos(way) * fly, sy - 26 + Math.sin(way) * fly * 0.7 - 56 * q + 96 * q * q, { scale: 2, rotation: k + q * 9, tint: k ? 0xcaa273 : 0x9a7a55, alpha: out }); }
        });
        if (age < 0.12) { g.part?.(PACK, "flash-l", age / 0.12, x, y, { scale: still ? 0.7 : 1.15, tint: 0xfffbe8 }); if (!still) g.part?.(PACK, "burst", age / 0.12 * 0.6, x, y, { scale: 1.3, rotation: angle }); }
        if (age < 0.4) g.part?.(PACK, "crack", clamp(age * 6, 0, 0.99), x, floor + 6, { scale: 1.2, layer: "under", alpha: clamp((0.4 - age) * 6) });
      }, true);
    },
    burn({ leaf: kind, whole, x, y, floor, vx, vy, actionId, burstIndex = 0, moveId }) {
      const v = Math.hypot(vx, vy) || 1, dx = vx / v, dy = vy / v;
      if (whole) return whirl({ x, floor, petals: kind === "PETALS" });
      if (kind === "VINE") return vine({ x, y, floor, dx, whip: moveId === "pb-307" });
      const petals = kind === "PETALS", one = { x, y, dx, dy, at: null, i: burstIndex, life: 0.78, size: petals ? 1.3 : 1.5, turn: Math.atan2(dy, dx), sheet: petals ? "petals" : "foliage", clip: petals ? "flip" : ["willow", "ochre", "willow"][burstIndex % 3] };
      const volley = burning.get(actionId);
      if (volley) return void volley.push(one);
      const leaves = [one]; burning.set(actionId, leaves);
      const shown = live(3, (h, t, dt, g) => {
        for (const each of leaves) { each.at ??= h.age; if (h.age - each.at < each.life) leaf(g, each, h.age - each.at); }
        if (leaves.every((each) => h.age - each.at >= each.life)) { burning.delete(actionId); h.age = h.life; }
      });
      if (shown === false) burning.delete(actionId); // no room for it now: the next leaf asks again
    }
  });
}
