// How moves that meet are seen (rules: modes/dataArena/dataArenaReactions.js, Owner 2026-12-29). Water against fire boils
// where they meet and the steam rises from there until one of them has won the ground; what burns catches fire in the air,
// turns black and falls as ash. Drawing only, from parts every match has loaded (shared-ink) and from those of the moves that
// met. No words: the picture has to say it. `live(seconds, draw(h, t, dt, g))` adds one drawing. `still`: less motion.
const TAU = Math.PI * 2, PACK = "shared-ink";
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
const STEAM = [0xffffff, 0xe6f1f7, 0xf6fbff, 0xd2e2ec];
const FIRE = [0xffe08a, 0xff9a3c, 0xff6a2a];
/** While two streams hold each other a move's own picture runs on the spot. hold: the second of its script it does not pass
 *  meanwhile. letGo: where it goes on when it has lost, its own way of running dry. A held flame (none here) ends with its beam. */
export const STREAM_CLOCK = Object.freeze({ "pb-138": { hold: 0.74, letGo: 1.1 }, "pb-139": { hold: 0.68, letGo: 0.7 }, "pb-241": { hold: 0.5, letGo: 0.53 }, "pb-309": { hold: 0.58, letGo: 0.6 }, "pb-066": { hold: 0.42, letGo: 0.5 } });
/** The clock of one drawing whose move has met another. `now`: "held" while they push, "over" when it lost, "burnt" when it is ash. */
export function meetClock(h, now, { hold, letGo = null }) {
  if (now === "held") {
    const loop = Math.min(0.55, hold * 0.5), top = Math.min((h.met ??= Math.max(h.age, hold * 0.3)) + loop, hold);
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
        const u = (i + 0.5) / count, own = clamp((age - u * 0.2) / 0.72), a = i * TAU * 0.381 + age * 9 * (1 - fall * 0.6), r = (15 + 36 * u) * (1 - 0.25 * own + 0.55 * fall);
        const px = x + Math.cos(a) * r, py = floor - 8 - 116 * u * (1 - 0.18 * fall) + Math.sin(a) * r * 0.26 + 70 * fall * fall * (0.4 + spread(i)), behind = Math.sin(a) < 0;
        if (own < 0.95) g.part?.(sheet, clip, (age * 3 + i * 0.3) % 1, px, py, { rotation: a + 0.6, scale: (petals ? 0.95 : 0.85) * (1 - 0.3 * own), tint: burnTint(own), alpha: 1 - clamp((own - 0.7) / 0.25), layer: behind ? "under" : "top" });
        if (own > 0.03 && own < 0.6 && i % 2) tongue(g, px, py + 5, 0.34 + 0.3 * Math.sin(own / 0.6 * Math.PI), age * 4 + i * 0.3, still ? 0 : 0.2 * Math.sin(age * 15 + i));
      }
      // The core of the fire climbs inside it.
      for (let i = 0; i < (still ? 2 : 6); i++) {
        const q = (age * 1.7 + i / 6) % 1, heat = clamp(age / 0.1) * clamp((0.66 - age) / 0.24);
        if (heat > 0) tongue(g, x + Math.sin(i * 2.4 + age * 8) * (8 + 18 * q), floor - 6 - 92 * q, (0.95 - 0.35 * q) * heat, age * 4 + i * 0.4, 0.25 * Math.sin(age * 12 + i * 2));
      }
      if (still) return;
      for (let i = 0; i < 9; i++) { const w = (age - 0.1 - spread(i) * 0.5) / 0.55; if (w > 0 && w < 1) ember(g, x + (spread(i, 3) - 0.5) * 84 + Math.sin(w * 8 + i) * 8, floor - 40 - 100 * spread(i, 2) - 52 * w, w, i, 2); }
      for (let i = 0; i < 5; i++) { const w = (age - 0.36 - i * 0.05) / 0.62; if (w > 0 && w < 1) g.part?.(PACK, i % 2 ? "puff-m" : "puff-m-b", 0.2 + w * 0.79, x + (i - 2) * 17, floor - 66 - 44 * w, { scale: 1.5, tint: 0x6a625e, alpha: 0.5 * (1 - w) }); }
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

  return Object.freeze({
    /** Two streams hold each other. `head()` -> { x, y, floor, ax, ay (from the water to the fire), push } while they do, then null. */
    duel({ head }) {
      const puffs = [], every = still ? 0.16 : 0.05; let born = 0, next = 0, last = null;
      live(6, (h, t, dt, g) => {
        const at = head();
        if (at) last = at;
        if (!last || (!at && !puffs.length)) { h.age = h.life; return; }
        while (at && h.age >= next) {
          const i = born++; next += every;
          puffs.push({ i, at: h.age, x: at.x + (spread(i) - 0.5) * 26, y: at.y - 4 - spread(i, 2) * 10, life: 0.72 + 0.3 * spread(i, 3), size: 0.5 + 0.34 * spread(i, 2), drift: (i % 2 ? 1 : -1) * (12 + 40 * spread(i, 3)), rise: 58 + 52 * spread(i) });
        }
        for (let k = puffs.length - 1; k >= 0; k--) if (h.age - puffs[k].at >= puffs[k].life) puffs.splice(k, 1);
        for (const p of puffs) billow(g, p.x, p.y, (h.age - p.at) / p.life, p.size, p.i, { rise: p.rise, drift: p.drift, alpha: 0.94 });
        if (!at) return;
        const shake = still ? 0 : 1, x = at.x + Math.sin(h.age * 71) * 2 * shake, y = at.y + Math.sin(h.age * 53) * 1.6 * shake, a = Math.atan2(at.ay, at.ax), beat = h.age * 7;
        if (h.age < 0.1) g.part?.(PACK, "flash-l", h.age / 0.1, x, y, { scale: still ? 0.6 : 0.85, tint: 0xf4fbff }); // the instant they touch
        // The water is thrown back on its side and the flame on the other; between them it is white.
        for (let i = 0; i < (still ? 1 : 3); i++) {
          const off = (i - 1) * 0.85 + 0.16 * Math.sin(h.age * 23 + i * 2);
          g.part?.(PACK, "flame", (beat + i * 0.31) % 1, x + at.ax * 6, y + at.ay * 6, { rotation: a + Math.PI + off, scaleX: 0.62 + 0.14 * Math.sin(beat * 3 + i), scaleY: 0.95 });
        }
        g.part?.("estuary", "impact-spray", (h.age * 5) % 1, x - at.ax * 4, y - at.ay * 4, { rotation: a - Math.PI / 2, scale: 1.2 });
        for (let i = 0; i < 4; i++) g.part?.(PACK, "puff-m", 0.26 + 0.16 * ((beat * 0.8 + i * 0.27) % 1), x + Math.cos(i * TAU / 4 + beat) * 9, y + Math.sin(i * TAU / 4 + beat) * 7, { scale: 0.95, tint: STEAM[i % 2] });
        g.part?.(PACK, "burst", 0.12 + 0.2 * (beat % 1), x, y, { scale: 0.5 + 0.12 * Math.sin(h.age * 47), rotation: beat * 0.7, tint: 0xffffff });
        if (still) return;
        for (let i = 0; i < 8; i++) {
          const q = (h.age * 2.6 + spread(i)) % 1, wet = i % 2, way = a + (wet ? Math.PI : 0) + (spread(i, 3) - 0.5) * 2.3, far = 12 + 50 * q;
          const px = x + Math.cos(way) * far, py = y + Math.sin(way) * far * 0.8 - 22 * q + 44 * q * q;
          if (wet) g.part?.(PACK, "drop", q, px, py, { scale: 1.5, tint: 0x9fe4ff }); else ember(g, px, py, q, i, 2);
        }
      });
    },
    /** The push is over: the cloud bursts where it ended and hangs there about twice as long as the push itself. */
    over({ x, y, floor, ax, ay, winner }) {
      const dir = winner === "fire" ? -1 : 1, a = Math.atan2(ay * dir, ax * dir), even = !winner;
      live(still ? 1.3 : 2.1, (h, t, dt, g) => {
        const age = h.age, wetFloor = winner !== "fire", mark = clamp((age - 0.1) / 0.18) * clamp((h.life - age) / 0.5);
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
          const wet = winner === "water" || (even && i % 2), way = even ? i * TAU / 14 : a + (spread(i, 3) - 0.5) * 1.9, far = 86 * (1 - (1 - q) ** 2) * (0.5 + 0.5 * spread(i, 2));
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
    burn({ leaf: kind, whole, x, y, floor, vx, vy, actionId, burstIndex = 0, moveId }) {
      const v = Math.hypot(vx, vy) || 1, dx = vx / v, dy = vy / v;
      if (whole) return whirl({ x, floor, petals: kind === "PETALS" });
      if (kind === "VINE") return vine({ x, y, floor, dx, whip: moveId === "pb-307" });
      const petals = kind === "PETALS", one = { x, y, dx, dy, at: null, i: burstIndex, life: 0.78, size: petals ? 1.3 : 1.5, turn: Math.atan2(dy, dx), sheet: petals ? "petals" : "foliage", clip: petals ? "flip" : ["willow", "ochre", "willow"][burstIndex % 3] };
      const volley = burning.get(actionId);
      if (volley) return void volley.push(one);
      const leaves = [one]; burning.set(actionId, leaves);
      live(3, (h, t, dt, g) => {
        for (const each of leaves) { each.at ??= h.age; if (h.age - each.at < each.life) leaf(g, each, h.age - each.at); }
        if (leaves.every((each) => h.age - each.at >= each.life)) { burning.delete(actionId); h.age = h.life; }
      });
    }
  });
}
