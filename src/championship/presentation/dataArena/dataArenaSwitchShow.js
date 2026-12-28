// The switch as it is seen (Owner 2026-12-29): the partner turns to light where it stands and is called back, a wave breaks
// on that spot, the light flies to the start spot and the next one lands out of it. The fight goes on slowly behind it.
// Drawing only, from parts every match has loaded (shared-ink); all lengths are the fight's own seconds, so the show slows with it.
const TAU = Math.PI * 2, PACK = "shared-ink";
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const GOLD = 0xffd84a, WHITE = 0xffffff;

/** The body while it is away: how lit, how large and how clear it is drawn. */
export function switchBody(recall, time) {
  const u = clamp((time - recall.start) / Math.max(1e-6, recall.end - recall.start));
  if (recall.arriving) {
    const k = clamp((u - .62) / .38);
    return { light: 1 - k * .35, scaleX: .4 + .6 * k, scaleY: 1.5 - .5 * k, alpha: clamp(k * 1.6) };
  }
  const go = clamp((u - .42) / .58) ** 2;
  return { light: clamp(u / .3), scaleX: 1 - .82 * go, scaleY: 1 + .35 * go, alpha: 1 - clamp((u - .82) / .18) };
}

/** `live(seconds, draw(h, t, dt, g))` adds one drawing. `still`: reduced motion, only what tells where and how far. */
export function createSwitchShow(live, { still = false } = {}) {
  // The clip's frames are sizes, small to large: one for the shell, a smaller one for the core.
  const orb = (g, x, y, size, hex, beat) => {
    const swell = 1 + .12 * Math.sin(beat * TAU * 3);
    g.part?.(PACK, "orb", .7, x, y, { scale: size * swell, tint: hex.main });
    g.part?.(PACK, "orb", .35, x, y, { scale: size * swell * 1.15, tint: WHITE });
  };
  return Object.freeze({
    recall({ x, y, seconds, perfect = false, hex }) {
      const tint = perfect ? GOLD : hex.main;
      live(seconds, (h, t, dt, g) => {
        const waist = y - 26;
        if (!still) for (let i = 0; i < 12; i++) {
          const q = (t * 1.9 + i * .381) % 1, a = i * TAU * .381 + .4, r = (1 - q ** 1.7) * (84 + 14 * (i % 3));
          if (q < .05 || r < 8) continue;
          g.part?.(PACK, "streak", .3, x + Math.cos(a) * r, waist + Math.sin(a) * r * .74, { rotation: Math.atan2(-Math.sin(a) * .74, -Math.cos(a)),
            scaleX: .5 + .5 * q, scaleY: 1.5, tint: i % 3 ? tint : WHITE, alpha: clamp(q * 4) });
        }
        if (t > .5) orb(g, x, waist, .5 + 1.1 * (t - .5), { main: tint }, t * 4);
      });
    },
    /** The ground bursts where it was called back and a wall of dust is driven out as far as the rule reaches (Owner 2026-12-29).
     *  Everything lies on the floor in the field's perspective: the near side stands in front of the bodies, the far side behind. */
    wave({ x, y, radius, perfect = false, hex }) {
      const tint = perfect ? GOLD : hex.main, floor = y + 6, flat = .6, count = perfect ? 20 : 15, size = perfect ? 1.35 : 1.05;
      const ring = (g, r, colour, alpha, layer) => {
        if (r > 10) g.part?.(PACK, "ring", clamp((r - 16) / 104, 0, .999), x, floor, { scaleX: Math.max(1, r / 120), scaleY: Math.max(1, r / 120) * flat / .42, tint: colour, alpha, layer });
      };
      live(still ? .16 : .22, (h, t, dt, g) => {
        const out = 1 - (1 - clamp(t / .8)) ** 3, r = radius * out, fade = 1 - clamp((t - .62) / .38);
        g.part?.(PACK, "crack", clamp(t * 3, 0, .999), x, floor, { scale: 1.5 * size, tint: 0x5a4636, layer: "under", alpha: fade });
        ring(g, r * .7, tint, fade, "under");
        ring(g, r * .97, WHITE, fade, "under");
        ring(g, r, tint, fade, "under");
        if (still) return;
        for (let i = 0; i < count; i++) {
          const a = (i + .5) / count * TAU, near = Math.sin(a) > 0, big = 1 + .25 * ((i * 7) % 3 - 1);
          // Small where it is torn up, a full cloud as it is driven out, in pieces at the end of its way.
          g.part?.(PACK, i % 2 ? "puff-l" : "puff-l-b", clamp(.12 + t * .84, 0, .999), x + Math.cos(a) * r * .94, floor + Math.sin(a) * r * .94 * flat - 10 * Math.sin(Math.PI * t),
            { scale: (.55 + .5 * out) * big * size, tint: i % 3 ? 0xf3e6cf : WHITE, layer: near ? "top" : "under" });
        }
        for (let i = 0; i < (perfect ? 14 : 9); i++) {
          const a = i * TAU * .381 + .7, go = (.35 + .5 * ((i * 5) % 4) / 3) * radius * out;
          g.part?.(PACK, ["chip-a", "chip-b", "chip-c"][i % 3], (t * 2 + i * .13) % 1, x + Math.cos(a) * go, floor + Math.sin(a) * go * flat - (46 + 12 * (i % 3)) * Math.sin(Math.PI * clamp(t * 1.15)), { scale: 1.5, alpha: fade });
        }
      });
      live(.05, (h, t, dt, g) => g.part?.(PACK, "burst", perfect ? .99 : .7, x, y - 18, { scale: .7 + .5 * t, tint: perfect ? 0xfff0a8 : WHITE, alpha: 1 - t ** 3 }));
    },
    /** Up from the spot, over the field and straight down on its own end. */
    flight({ from, to, seconds, perfect = false, hex }) {
      const tint = perfect ? GOLD : hex.main, top = Math.min(from.y, to.y) - 26 - clamp(Math.hypot(to.x - from.x, to.y - from.y) * .32, 60, 170);
      const at = q => { const k = q * q * (3 - 2 * q), m = 1 - k; return { x: from.x + (to.x - from.x) * k, y: m * m * (from.y - 26) + 2 * m * k * top + k * k * (to.y - 26) }; };
      live(seconds, (h, t, dt, g) => {
        const q = clamp(t / .8);
        if (!still) for (let i = 9; i > 0; i--) {
          const back = q - i * .028;
          if (back <= 0) continue;
          const p = at(back), n = at(back + .02);
          g.part?.(PACK, "streak", .3, p.x, p.y, { rotation: Math.atan2(n.y - p.y, n.x - p.x), scaleX: 1.2, scaleY: 3.6 - i * .28, tint: i % 3 ? tint : WHITE, alpha: 1 - i / 11 });
        }
        if (t < .84) { const p = at(q); orb(g, p.x, p.y, perfect ? 1.15 : .95, { main: tint }, t * 5); }
      });
    },
    /** A heavy blow met a charge: the light that was gathering flies apart. */
    broken({ x, y, hex }) {
      live(.34, (h, t, dt, g) => {
        const waist = y - 30, out = 1 - (1 - t) ** 3;
        if (h.age < .12) g.part?.(PACK, "flash-l", h.age / .12, x, waist, { scale: 1.25, tint: WHITE });
        for (let i = 0; i < (still ? 6 : 14); i++) {
          const a = i * TAU / 14 + (i % 2) * .2, r = 14 + (62 + 18 * (i % 3)) * out;
          g.part?.(PACK, "streak", .3, x + Math.cos(a) * r, waist + Math.sin(a) * r * .8 + 26 * t * t, { rotation: a, scaleX: 1 - .5 * t, scaleY: 1.9, tint: i % 2 ? hex.main : GOLD, alpha: 1 - t ** 3 });
        }
      });
    },
    /** An armoured charge took a light hit: the shell shows for a moment. */
    held({ x, y }) {
      live(.16, (h, t, dt, g) => {
        for (const side of [0, Math.PI]) g.part?.(PACK, "arc", 0, x + Math.cos(side) * (30 + 6 * t), y - 30, { rotation: side, scaleX: .5, scaleY: .8, tint: GOLD, alpha: 1 - t * t });
      });
    }
  });
}
