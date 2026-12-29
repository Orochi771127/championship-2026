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
  // What a mind holds and throws back: [sheet, clip, size, tint, spin], in the plain form everyone knows it by.
  const THINGS = { NEEDLE: [PACK, "ice", 0.75, 0xe2caff, 0], LEAF: ["foliage", "willow", 1.6, 0xffffff, 0.6], SEED: [PACK, "chip-b", 2.2, 0xc99a5a, 6], POLLEN: [PACK, "orb", 0.8, 0xf6e27a, 0], COIN: [PACK, "orb", 0.62, 0xffd44a, 0], STEEL: [PACK, "orb", 0.75, 0xc9d3e0, 0],
    STONE: [PACK, "chip-c", 3, 0xc9a680, 5], MUD: [PACK, "orb", 0.8, 0xa37248, 0], GEM: [PACK, "ice", 0.7, 0xaef0ff, 5], STAR: [PACK, "twinkle", 2.6, 0xffe97a, 5], BLADE: [PACK, "arc", 0.8, 0xc8fff0, 0], FIRE: [PACK, "flame", 1.1, 0xffffff, 0], DROP: [PACK, "drop", 2.4, WATER, 0], ICE: [PACK, "ice", 0.75, 0xffffff, 0], ORB: [PACK, "orb", 0.75, 0xffffff, 0] };
  const GLOW = { light: 0xffe97a, shadow: 0xb98cf0, nature: 0x9be86a, frost: 0xbdf0ff, water: WATER, fire: 0xff9a3c };
  function thing(g, look, element, x, y, angle, age) {
    const [sheet, clip, scale, tint, spin] = THINGS[look] ?? THINGS.ORB, beat = clip === "ice" ? 0 : (age * 5) % 1, o = { rotation: angle + (clip === "flame" ? Math.PI : 0) + age * spin, scale, tint: look === "ORB" ? GLOW[element] ?? tint : tint };
    if (!g.part?.(sheet, clip, beat, x, y, o)) g.part?.(PACK, "chip-a", beat, x, y, { ...o, scale: 3, tint: 0x7fd04a });
  }
  const blownLeaves = new Map(); // action -> the leaves of one volley, drawn by one drawing

  /** Something light on its way out: it turns over and over, rises on the wind and sinks where the wind lets go of it; swept up by water it stays low. */
  function tumble(g, one, age) {
    const q = clamp(age / one.life), go = one.far * (1 - (1 - q) ** 1.6), side = Math.sin(age * 9 + one.i * 2.1) * 13 * q + one.side * q, up = one.wet ? -one.drop * q * q : 40 * Math.sin(q * Math.PI * 0.8) * one.rise;
    const x = one.x + one.dx * go - one.dy * side, y = one.y + one.dy * go * 0.9 + one.dx * side * 0.5 - up, alpha = 1 - clamp((q - 0.74) / 0.26);
    if (one.kind === "SPORE") { for (let k = 0; k < (still || one.many ? 2 : 5); k++) g.part?.(PACK, "mote", (age * 2 + k * 0.2) % 1, x + (spread(k + one.i) - 0.5) * 44 * (0.4 + q), y + (spread(k + one.i, 3) - 0.5) * 34 * (0.4 + q), { scale: 2.2 - 0.8 * q, tint: k % 2 ? 0xe9e27a : 0xb8d86a, alpha }); return; }
    const petals = one.kind === "PETALS", o = { rotation: one.turn + age * (one.i % 2 ? 13 : -12), scale: (petals ? 1.6 : 1.9) * (1 - 0.18 * q), tint: one.wet ? 0xc9ecff : 0xffffff, alpha };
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
      const one = (i, ox = 0, oy = 0) => ({ kind: leaf === "STORM" ? "LEAF" : leaf, x: x + ox, y: y + oy, dx, dy, wet, i, at: null, life: (wet ? 0.7 : 0.85) + 0.2 * spread(i, 3), far: (wet ? 120 : 190) + 90 * spread(i, 2), side: (spread(i, 5) - 0.5) * (whole ? 90 : 40), rise: 0.5 + spread(i, 4), drop: Math.max(12, floor - y), turn: a + i, many: whole });
      const add = whole ? Array.from({ length: still ? 8 : 20 }, (_, i) => { const b = i * TAU * 0.381, r = 12 + 34 * spread(i, 2); return one(i, Math.cos(b) * r, Math.sin(b) * r - 40 * spread(i, 3)); }) : [0, 1, 2].slice(0, still ? 1 : 3).map((k) => one(burstIndex * 3 + k, (k - 1) * 9, (k % 2) * -10));
      const volley = blownLeaves.get(actionId);
      if (volley) return void volley.push(...add);
      blownLeaves.set(actionId, add);
      const shown = live(3, (h, t, dt, g) => {
        for (const each of add) { each.at ??= h.age; if (h.age - each.at < each.life) tumble(g, each, h.age - each.at); }
        if (!wet) for (let i = 0; i < (still ? 2 : whole ? 8 : 4); i++) { const q = (h.age - i * 0.06) / 0.42; breath(g, x + dx * 170 * q - dy * (spread(i) - 0.5) * 80, y + dy * 170 * q + dx * (spread(i) - 0.5) * 56, a, q, i, whole ? 1.3 : 1); }
        else for (let i = 0; i < (still ? 2 : 6); i++) { const q = (h.age - i * 0.04) / 0.36; if (q > 0 && q < 1) g.part?.(PACK, "drop", q, x + dx * 100 * q - dy * (spread(i) - 0.5) * 60, y + dy * 100 * q + dx * (spread(i) - 0.5) * 40 - 30 * q + 60 * q * q, { scale: 1.8, tint: WATER }); }
        if (add.every((each) => h.age - each.at >= each.life)) { blownLeaves.delete(actionId); h.age = h.life; }
      });
      if (shown === false) blownLeaves.delete(actionId); // no room for it now: the next leaf asks again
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
    /** Too strong a wind: the flame is laid flat and goes out, a stream of it from where the gust came in back to the mouth, and its smoke is carried off. */
    snuffed({ x, y, dirX: dx, dirY: dy, basic = false, mouth = null }) {
      const a = Math.atan2(dy, dx), size = basic ? 0.6 : 1, to = mouth ?? { x: x + dx * 60, y: y + dy * 60 }, long = Math.hypot(to.x - x, to.y - y), n = still ? 3 : Math.max(4, Math.min(9, Math.round(long / 22)));
      live(still ? 0.7 : 1.05, (h, t, dt, g) => {
        const age = h.age;
        for (let i = 0; i < n; i++) {
          const k = (i + 0.5) / n, px = mix(x, to.x, k), py = mix(y, to.y, k), q = clamp((age - k * 0.2) / 0.2), s = (age - 0.05 - k * 0.2) / 0.62;
          if (q < 1) g.part?.(PACK, "flame", (age * 5 + i * 0.21) % 1, px + dx * 34 * q, py + dy * 34 * q + (i % 2 ? 6 : -6) * (1 - q), { rotation: a + Math.PI, scaleX: (1.5 + 0.8 * q) * size, scaleY: 1.35 * (1 - q) * size, tint: q > 0.5 ? 0xc9683a : i % 2 ? 0xffb45a : 0xffffff });
          for (let m = 0; m < (still ? 1 : 2); m++) { const w = s - m * 0.12; if (w > 0 && w < 1) g.part?.(PACK, (i + m) % 2 ? "puff-m" : "puff-l", 0.12 + w * 0.86, px + dx * 70 * w + (spread(i + m, 3) - 0.5) * 20, py + dy * 60 * w - 46 * w - 6 * m, { scale: ((i + m) % 2 ? 1.5 : 0.75) * (0.8 + 0.5 * w) * size, tint: i % 3 ? 0x8d8581 : 0xb9b1ab, alpha: 0.9 * (1 - w) }); }
        }
        for (let i = 0; i < (still ? 1 : 6); i++) { const q = (age - i * 0.035) / 0.4; breath(g, x - dx * 40 + dx * (110 + long) * q - dy * (i - 2.5) * 13, y - dy * 40 + dy * (110 + long) * q + dx * (i - 2.5) * 10, a, q, i, 1.5 * size); }
        if (!still) for (let i = 0; i < 8; i++) { const q = (age - 0.03 * i) / 0.45; if (q > 0 && q < 1) g.part?.(PACK, "mote", q, x + dx * (60 + long) * q - dy * (spread(i) - 0.5) * 50, y + dy * (60 + long) * q + dx * (spread(i) - 0.5) * 34 - 26 * q, { scale: 2, tint: FIRE[i % 3] }); }
      });
    },
    /** It hangs in the air, in the grip of the mind, until `follow()` finds it no more. */
    seized({ x, y, follow, look, element, angle = 0 }) {
      live(3, (h, t, dt, g) => {
        const at = follow(), age = h.age; if (!at) { h.age = h.life; return; }
        const shake = still ? 0 : 1.6, x1 = at.x + Math.sin(age * 71) * shake, y1 = at.y + Math.sin(age * 57 + 1) * shake;
        if (age < 0.14) g.part?.(PACK, "ring", 0.3, at.x, at.y, { scale: 0.9 - 0.45 * age / 0.14, tint: 0xffffff }); // it closes round it
        g.part?.(PACK, "orb", (age * 2) % 1, at.x, at.y, { scale: 1.15 + (still ? 0 : 0.1 * Math.sin(age * 26)), tint: MIND, alpha: 0.45, layer: "under" });
        thing(g, look, element, x1, y1, angle, still ? 0 : age * 0.12);
        g.part?.(PACK, "ring", 0.3, at.x, at.y, { scale: 0.42 + 0.03 * Math.sin(age * 19), tint: MIND, alpha: 0.9 });
        for (let i = 0; i < (still ? 1 : 3); i++) { const b = age * 7 + i * TAU / 3; g.part?.(PACK, "twinkle", (age * 3 + i / 3) % 1, at.x + Math.cos(b) * 21, at.y + Math.sin(b) * 13, { scale: 1.4, tint: i ? MIND : 0xffffff, layer: Math.sin(b) < 0 ? "under" : "top" }); }
      }, true);
    },
    /** Let go: a snap, and it is on its way back with a streak behind it. */
    returned({ x, y, angle, delay = 0, follow, look, element }) {
      let gone = null, last = { x, y };
      live(2, (h, t, dt, g) => {
        const age = h.age - delay, at = follow(); if (at) last = at; else gone ??= h.age;
        if (gone != null && h.age - gone > 0.12 && age > 0.2) { h.age = h.life; return; }
        if (gone == null) {
          const c = Math.cos(angle), s = Math.sin(angle), far = Math.min(74, Math.hypot(last.x - x, last.y - y));
          if (age > 0) for (let i = 0; i < (still ? 1 : 3); i++) g.part?.(PACK, "streak", 0.35, last.x - c * (18 + far * 0.4) - s * (i - 1) * 6, last.y - s * (18 + far * 0.4) + c * (i - 1) * 6, { rotation: angle, scaleX: far / 74 * (i === 1 ? 2.8 : 1.8), scaleY: i === 1 ? 1.5 : 1, tint: i === 1 ? 0xffffff : MIND });
          thing(g, look, element, last.x, last.y, angle, Math.max(0, age));
        }
        if (age >= 0 && age < 0.14) { g.part?.(PACK, "burst", age / 0.14 * 0.6, x, y, { scale: 0.8, rotation: angle, tint: 0xffffff }); g.part?.(PACK, "ring", 0.3, x, y, { scale: 0.4 + age * 3, tint: MIND, alpha: 1 - age / 0.14 }); }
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
        g.part?.(PACK, "ring", clamp(age / 0.3, 0, 0.99), at.x, at.y, { scale: 0.5 + age, tint: SAP[1], alpha: 1 - clamp(age / 0.3) });
        // Fresh leaves break out all over it.
        for (let i = 0; i < (still ? 4 : log ? 10 : 8); i++) {
          const q = clamp((age - 0.04 - i * 0.02) / 0.14); if (q <= 0) continue;
          const b = i * TAU * 0.381, r = (log ? 34 : 24) * q, fall = end * 26, o = { rotation: b, scale: (log ? 1.5 : 1.25) * q, alpha };
          if (!g.part?.("foliage", "willow", (0.2 + i * 0.3) % 1, at.x + Math.cos(b) * r, at.y + Math.sin(b) * r * 0.7 + fall, o)) g.part?.(PACK, "chip-a", (i * 0.3) % 1, at.x + Math.cos(b) * r, at.y + Math.sin(b) * r * 0.7 + fall, { ...o, scale: 3.2 * q, tint: SAP[i % 3] });
        }
        if (age < 0.8) g.part?.(PACK, "pool-s", (age * 1.2) % 1, x, floor, { scale: 0.5, layer: "under", tint: 0x5cc4ee, alpha: 0.6 * clamp((0.8 - age) / 0.4) });
      }, true);
    }
  });
}
