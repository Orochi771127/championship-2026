// How wind, a gathered mind and thirsty wood are seen when they meet other moves (rules: modes/dataArena/dataArenaAirReactions.js,
// Owner 2026-12-29): what is light tumbles away along the wind; a flame swells in a breeze or lies down and smokes in a gale;
// small things hang trembling in the air until the mind throws them back; a vine drinks the water and grows thick.
// Drawing only, from the parts every match has loaded, like dataArenaReactionShow.js. No words. `still`: less motion.
const TAU = Math.PI * 2, PACK = "shared-ink";
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
const spread = (i, k = 1) => ((i * 0.618034 * k + 0.37 * k) % 1);
const AIR = [0xffffff, 0xdff6ee, 0xc8efe6], FIRE = [0xffe08a, 0xff9a3c, 0xff6a2a], MIND = 0xf2a8ff, SAP = [0x6fd04a, 0x93e05f, 0x4fae3c], WATER = 0x9fe4ff;
const GASES = { "pb-206": 0xb27ae0, "pb-302": 0x9a5fd0 };

export function createAirShow(live, { still = false } = {}) {
  const tongue = (g, x, y, size, beat, lean = 0, tint = 0xffffff, alpha = 1) => g.part?.(PACK, "flame", beat % 1, x, y,
    { rotation: Math.PI / 2 + lean, scaleX: size * (0.86 + 0.24 * Math.sin(beat * TAU)), scaleY: size * 1.15, tint, alpha });
  // One stroke of moving air: it runs ahead of what it carries, a little bent.
  const breath = (g, x, y, a, q, i, size = 1) => q > 0 && q < 1 && g.part?.(PACK, "streak", q, x, y, { rotation: a + 0.12 * Math.sin(q * 6 + i), scaleX: 2.4 * size * Math.sin(q * Math.PI), scaleY: 1.1 * size, tint: AIR[i % 3], alpha: 0.85 * Math.sin(q * Math.PI) });
  const blownLeaves = new Map(); // action -> the leaves of one volley, drawn by one drawing

  /** Something light on its way out: it turns over and over, rises on the wind and sinks where the wind lets go of it; swept up by water it stays low. */
  function tumble(g, one, age) {
    const q = clamp(age / one.life), go = one.far * (1 - (1 - q) ** 1.6), side = Math.sin(age * 9 + one.i * 2.1) * 13 * q + one.side * q, up = one.wet ? -one.drop * q * q : 40 * Math.sin(q * Math.PI * 0.8) * one.rise;
    const x = one.x + one.dx * go - one.dy * side, y = one.y + one.dy * go * 0.9 + one.dx * side * 0.5 - up, alpha = 1 - clamp((q - 0.74) / 0.26);
    if (one.kind === "SPORE") { for (let k = 0; k < (still ? 2 : 5); k++) g.part?.(PACK, "mote", (age * 2 + k * 0.2) % 1, x + (spread(k + one.i) - 0.5) * 44 * (0.4 + q), y + (spread(k + one.i, 3) - 0.5) * 34 * (0.4 + q), { scale: 2.2 - 0.8 * q, tint: k % 2 ? 0xe9e27a : 0xb8d86a, alpha }); return; }
    const petals = one.kind === "PETALS", o = { rotation: one.turn + age * (one.i % 2 ? 13 : -12), scale: (petals ? 1.3 : 1.5) * (1 - 0.18 * q), tint: one.wet ? 0xc9ecff : 0xffffff, alpha };
    if (!g.part?.(petals ? "petals" : "foliage", petals ? "flip" : one.i % 3 === 1 ? "ochre" : "willow", (age * 3 + one.i * 0.3) % 1, x, y, o)) g.part?.(PACK, "chip-a", (age * 3) % 1, x, y, { ...o, scale: 3, tint: petals ? 0xffa9c8 : 0x7fd04a });
    if (one.wet && !still) for (let k = 0; k < 2; k++) { const w = (age * 3 + k * 0.5 + spread(one.i)) % 1; g.part?.(PACK, "drop", w, x - one.dx * 16 * w + (k ? 6 : -6), y + 14 * w, { scale: 1.3, tint: WATER, alpha }); }
  }

  return Object.freeze({
    blown({ leaf, whole, wet, x, y, floor, dirX: dx, dirY: dy, radius = 40, moveId, actionId, burstIndex = 0 }) {
      const a = Math.atan2(dy, dx);
      if (leaf === "GAS") {
        // The cloud is torn into rags, each drawn out along the wind, thinner and thinner.
        const tint = GASES[moveId] ?? 0xa86cd8, rags = still ? 4 : 11;
        live(0.95, (h, t, dt, g) => {
          for (let i = 0; i < rags; i++) {
            const q = clamp((h.age - 0.025 * i) / 0.72), b = i * TAU * 0.381, r = radius * Math.sqrt((i + 0.5) / rags), far = (120 + 110 * spread(i, 3)) * q ** 1.4;
            if (q > 0 && q < 1) g.part?.(PACK, i % 2 ? "puff-m" : "puff-l", 0.1 + q * 0.85, x + Math.cos(b) * r + dx * far, y + Math.sin(b) * r * 0.5 + dy * far - 16 * q, { rotation: a, scaleX: 0.9 + 1.1 * q, scaleY: 0.85 - 0.45 * q, tint: i % 3 ? tint : 0xd9b4f2, alpha: 0.85 * (1 - q) });
          }
          for (let i = 0; i < (still ? 2 : 7); i++) { const q = (h.age - i * 0.05) / 0.4; breath(g, x - dx * 40 + dx * 190 * q - dy * (spread(i) - 0.5) * radius * 1.7, y - dy * 40 + dy * 190 * q + dx * (spread(i) - 0.5) * radius * 1.1, a, q, i, 1.2); }
        });
        return;
      }
      const one = (i, ox = 0, oy = 0) => ({ kind: leaf === "STORM" ? "LEAF" : leaf, x: x + ox, y: y + oy, dx, dy, wet, i, at: null, life: (wet ? 0.7 : 0.85) + 0.2 * spread(i, 3), far: (wet ? 120 : 190) + 90 * spread(i, 2), side: (spread(i, 5) - 0.5) * (whole ? 90 : 40), rise: 0.5 + spread(i, 4), drop: Math.max(12, floor - y), turn: a + i });
      const add = whole ? Array.from({ length: still ? 8 : 20 }, (_, i) => { const b = i * TAU * 0.381, r = 12 + 34 * spread(i, 2); return one(i, Math.cos(b) * r, Math.sin(b) * r - 40 * spread(i, 3)); }) : [one(burstIndex)];
      const volley = blownLeaves.get(actionId);
      if (volley) return void volley.push(...add);
      blownLeaves.set(actionId, add);
      live(3, (h, t, dt, g) => {
        for (const each of add) { each.at ??= h.age; if (h.age - each.at < each.life) tumble(g, each, h.age - each.at); }
        if (!wet) for (let i = 0; i < (still ? 2 : whole ? 8 : 4); i++) { const q = (h.age - i * 0.06) / 0.42; breath(g, x + dx * 170 * q - dy * (spread(i) - 0.5) * 80, y + dy * 170 * q + dx * (spread(i) - 0.5) * 56, a, q, i, whole ? 1.3 : 1); }
        else for (let i = 0; i < (still ? 2 : 6); i++) { const q = (h.age - i * 0.04) / 0.36; if (q > 0 && q < 1) g.part?.(PACK, "drop", q, x + dx * 100 * q - dy * (spread(i) - 0.5) * 60, y + dy * 100 * q + dx * (spread(i) - 0.5) * 40 - 30 * q + 60 * q * q, { scale: 1.8, tint: WATER }); }
        if (add.every((each) => h.age - each.at >= each.life)) { blownLeaves.delete(actionId); h.age = h.life; }
      });
    },
    /** The breeze goes into the fire: the strokes of air wind in, the flame leaps up and stays large for a moment. `follow()` -> where the flame is now, or null. */
    fanned({ x, y, follow = null, basic = false, ax = 1, ay = 0 }) {
      const size = basic ? 0.7 : 1; let at = { x, y };
      live(0.75, (h, t, dt, g) => {
        const age = h.age, swell = Math.sin(clamp(age / 0.62) ** 0.6 * Math.PI); at = follow?.() ?? at;
        for (let i = 0; i < (still ? 1 : 4); i++) { const q = (age - i * 0.03) / 0.26, b = i * TAU / 4 + q * 3, r = 74 * (1 - q); breath(g, at.x + Math.cos(b) * r, at.y + Math.sin(b) * r * 0.7, b + Math.PI * 0.62, q, i, 1.1); }
        if (age < 0.12) g.part?.(PACK, "flash-m", age / 0.12, at.x, at.y, { scale: 1.1 * size, tint: 0xffe7a8 });
        // A stream leaps the way it blows; a thrown flame trails its tongues behind it.
        const a = Math.atan2(ay, ax);
        for (let i = 0; i < (still ? 2 : 6); i++) {
          const off = (i - 2.5) * 0.24 + 0.12 * Math.sin(age * 21 + i * 2), len = (1.5 + 0.7 * spread(i)) * swell * size;
          g.part?.(PACK, "flame", (age * 5 + i * 0.23) % 1, at.x - ax * 8, at.y - ay * 8, { rotation: a + Math.PI + off, scaleX: len, scaleY: 1.25 * swell * size, tint: i % 3 ? 0xffffff : 0xffc86a });
        }
        if (still) return;
        for (let i = 0; i < 9; i++) { const q = (age - 0.05 - i * 0.03) / 0.44; if (q > 0 && q < 1) g.part?.(PACK, "mote", q, at.x + (spread(i) - 0.5) * 70 + ax * 50 * q + Math.sin(q * 8 + i) * 7, at.y + (spread(i, 3) - 0.5) * 26 - 56 * q, { scale: 2.2, tint: FIRE[i % 3] }); }
      }, true);
    },
    /** Too strong a wind: the flame lies down flat, goes out from its root, and its smoke is carried off. */
    snuffed({ x, y, dirX: dx, dirY: dy, basic = false }) {
      const a = Math.atan2(dy, dx), size = basic ? 0.6 : 1;
      live(still ? 0.6 : 0.9, (h, t, dt, g) => {
        const age = h.age, flat = clamp(age / 0.24);
        if (flat < 1) for (let i = 0; i < (still ? 2 : 5); i++) g.part?.(PACK, "flame", (age * 5 + i * 0.21) % 1, x + dx * (14 + 60 * flat) - dy * (i - 2) * 11, y + dy * (14 + 60 * flat) + dx * (i - 2) * 8, { rotation: a + Math.PI + (i - 2) * 0.1, scaleX: 1.6 * (1 - 0.5 * flat) * size, scaleY: 1.1 * (1 - flat) * size, tint: i % 2 ? 0xffb45a : 0xffffff });
        for (let i = 0; i < (still ? 2 : 8); i++) { const q = (age - 0.08 - i * 0.03) / 0.62; if (q > 0 && q < 1) g.part?.(PACK, i % 2 ? "puff-m" : "puff-m-b", 0.12 + q * 0.86, x + dx * (30 + 130 * q * (0.5 + 0.6 * spread(i))) - dy * (spread(i, 3) - 0.5) * 46, y + dy * (30 + 130 * q * (0.5 + 0.6 * spread(i))) + dx * (spread(i, 3) - 0.5) * 30 - 30 * q, { rotation: a * 0.2, scaleX: (1.4 + 0.7 * q) * size, scaleY: 1.2 * size, tint: i % 3 ? 0x8d8581 : 0xb9b1ab, alpha: 0.8 * (1 - q) }); }
        for (let i = 0; i < (still ? 1 : 5); i++) { const q = (age - i * 0.03) / 0.34; breath(g, x - dx * 30 + dx * 200 * q - dy * (i - 2) * 17, y - dy * 30 + dy * 200 * q + dx * (i - 2) * 12, a, q, i, 1.2 * size); }
        if (!still) for (let i = 0; i < 6; i++) { const q = (age - 0.03 * i) / 0.4; if (q > 0 && q < 1) g.part?.(PACK, "mote", q, x + dx * 150 * q - dy * (spread(i) - 0.5) * 50, y + dy * 150 * q + dx * (spread(i) - 0.5) * 34 - 22 * q, { scale: 1.8, tint: FIRE[i % 3] }); }
      });
    },
    /** It hangs in the air, in the grip of the mind, until `follow()` finds it no more. */
    seized({ x, y, follow }) {
      live(3, (h, t, dt, g) => {
        const at = follow(), age = h.age; if (!at) { h.age = h.life; return; }
        if (age < 0.16) g.part?.(PACK, "ring", age / 0.16, at.x, at.y, { scale: 1.5 - 0.7 * age / 0.16, tint: 0xffffff }); // it closes round it
        g.part?.(PACK, "orb", (age * 2) % 1, at.x, at.y, { scale: 1.5 + (still ? 0 : 0.12 * Math.sin(age * 26)), tint: MIND, alpha: 0.42, layer: "under" });
        g.part?.(PACK, "ring", 0.42 + 0.12 * Math.sin(age * 11), at.x, at.y, { scale: 0.86 + 0.05 * Math.sin(age * 19), tint: MIND, alpha: 0.9 });
        for (let i = 0; i < (still ? 1 : 3); i++) { const b = age * 7 + i * TAU / 3; g.part?.(PACK, "twinkle", (age * 3 + i / 3) % 1, at.x + Math.cos(b) * 21, at.y + Math.sin(b) * 13, { scale: 1.4, tint: i ? MIND : 0xffffff, layer: Math.sin(b) < 0 ? "under" : "top" }); }
      }, true);
    },
    /** Let go: a snap, and it is on its way back with a streak behind it. */
    returned({ x, y, angle, delay = 0 }) {
      const c = Math.cos(angle), s = Math.sin(angle);
      live(delay + 0.34, (h, t, dt, g) => {
        const age = h.age - delay; if (age < 0) return;
        if (age < 0.14) { g.part?.(PACK, "burst", age / 0.14 * 0.6, x, y, { scale: 0.85, rotation: angle, tint: 0xffffff }); g.part?.(PACK, "ring", age / 0.14, x, y, { scale: 0.8 + age * 5, tint: MIND }); }
        for (let i = 0; i < (still ? 1 : 3); i++) { const q = (age - i * 0.03) / 0.26; if (q > 0 && q < 1) g.part?.(PACK, "streak", q, x + c * 150 * q - s * (i - 1) * 9, y + s * 150 * q + c * (i - 1) * 9, { rotation: angle, scaleX: 2.6 * (1 - q), scaleY: 1.2, tint: i === 1 ? 0xffffff : MIND }); }
      }, true);
    },
    /** The mind was struck: what it held falls. */
    dropped({ x, y, floor }) {
      live(0.45, (h, t, dt, g) => {
        const q = h.age / 0.45; g.part?.(PACK, "ring", clamp(q * 2, 0, 0.99), x, y, { scale: 0.9, tint: MIND, alpha: 1 - clamp(q * 2) });
        for (let i = 0; i < 3; i++) g.part?.(PACK, i % 2 ? "chip-b" : "chip-c", q, x + (i - 1) * 13 * q, mix(y, floor, q * q), { scale: 1.3, rotation: q * 6 + i, tint: 0xe3cfe8, alpha: 1 - clamp((q - 0.7) / 0.3) });
      });
    },
    /** The jet runs into the wood and is gone; the wood swells with it, from where it drank to its tip. `follow()` -> where the wood is now, or null. */
    drink({ x, y, floor, mouth, follow, log = false }) {
      const dx = mouth.x - x, dy = mouth.y - y, long = Math.hypot(dx, dy) || 1, ux = dx / long, uy = dy / long, a = Math.atan2(uy, ux); let at = { x, y }, gone = null;
      live(1.5, (h, t, dt, g) => {
        const age = h.age, now = follow?.(); if (now) at = now; else gone ??= age;
        const end = gone == null ? 0 : clamp((age - Math.max(gone, 0.55)) / 0.35); if (end >= 1) { h.age = h.life; return; }
        // The last of the water is sucked in: drops race to the wood and vanish there.
        if (age < 0.5) for (let i = 0; i < (still ? 4 : 12); i++) { const q = (age * 2.6 + spread(i)) % 1, far = long * 0.75 * (1 - q) * (1 - age); g.part?.(PACK, i % 3 ? "drop" : "mote", q, at.x + ux * far - uy * (spread(i, 3) - 0.5) * 34 * (1 - q), at.y + uy * far + ux * (spread(i, 3) - 0.5) * 24 * (1 - q), { scale: 1.9 - q, rotation: a, tint: i % 2 ? WATER : 0xffffff }); }
        if (age < 0.14) g.part?.(PACK, "flash-m", age / 0.14, at.x, at.y, { scale: 0.9, tint: 0xd8ffe0 });
        const grow = clamp(age / 0.26), over = grow < 1 ? 1.25 * grow - 0.25 * grow ** 3 : 1 + 0.06 * Math.sin((age - 0.26) * 16) * Math.exp(-(age - 0.26) * 4), alpha = 1 - end;
        if (!log) for (let i = 0; i < (still ? 2 : 4); i++) {
          // Fat coils, one behind the other along its way, the front one the thickest.
          const back = i * 27, wave = still ? 0 : Math.sin(age * 12 + i * 1.3) * 5;
          g.part?.(PACK, "vine", 0, at.x - ux * back - uy * wave, at.y - uy * back + ux * wave, { rotation: a + (i % 2 ? 0.22 : -0.22), scaleX: (1.5 - i * 0.17) * over, scaleY: (1.55 - i * 0.14) * over * (i % 2 ? -1 : 1), tint: SAP[i % 3], alpha });
        }
        g.part?.(PACK, "ring", clamp(age / 0.3, 0, 0.99), at.x, at.y, { scale: 0.8 + age * 2, tint: SAP[1], alpha: 1 - clamp(age / 0.3) });
        // Fresh leaves break out all over it.
        for (let i = 0; i < (still ? 4 : log ? 10 : 8); i++) {
          const q = clamp((age - 0.12 - i * 0.035) / 0.2); if (q <= 0) continue;
          const b = i * TAU * 0.381, r = (log ? 34 : 24) * q, fall = end * 26, o = { rotation: b, scale: (log ? 1.5 : 1.25) * q, alpha };
          if (!g.part?.("foliage", "willow", (0.2 + i * 0.3) % 1, at.x + Math.cos(b) * r, at.y + Math.sin(b) * r * 0.7 + fall, o)) g.part?.(PACK, "chip-a", (i * 0.3) % 1, at.x + Math.cos(b) * r, at.y + Math.sin(b) * r * 0.7 + fall, { ...o, scale: 3.2 * q, tint: SAP[i % 3] });
        }
        if (age < 0.8) g.part?.(PACK, "pool-s", (age * 1.2) % 1, x, floor, { scale: 0.5, layer: "under", tint: 0x5cc4ee, alpha: 0.6 * clamp((0.8 - age) / 0.4) });
      }, true);
    }
  });
}
