// Second set of shows (Owner 2026-12-24: 「好 繼續」): a tornado, a quake, a vine, gems, a wheel of fire, a shadow ball, an
// avalanche and a thunder charge. Same room and same promises as dataArenaMoveActs.js, which plays them: three shows a move,
// none a copy of another, the picture is at the foe when the blow counts, and what meets nobody ends on the floor.
import { CHARGE, DRAW, REAR, TAU, THROW, bolt, clamp, ease, keep, mix, move, out, scatter, shade } from "./dataArenaMoveActTools.js";

export const ELEMENT_ACTS = Object.freeze({
  "pb-016": move(["slide", "snowball", "jaws"], { own: true, ownHit: true }),
  "pb-078": move(["ridge", "fling", "rift"], { own: true, ownHit: true, near: 52, packs: Object.freeze(["granite"]) }),
  "pb-099": move(["roll", "tumble", "drift"], { own: true, ownHit: true, dash: 940 }),
  "pb-137": move(["weave", "twins", "brew"], { own: true, near: 62 }),
  "pb-210": move(["orbit", "shatter", "rack"], { own: true, near: 40, linger: 0.36, packs: Object.freeze(["granite", "fae-prism"]) }),
  "pb-245": move(["sink", "behind", "haunt"], { own: true, ownHit: true }),
  "pb-307": move(["lash", "lasso", "burrow"], { own: true, ownHit: true }),
  "pb-308": move(["zigzag", "strike", "thunder"], { own: true, dash: 940, packs: Object.freeze(["kit-bolt"]) })
});

// [from when, clip, its frames, lift in body heights]
export const ELEMENT_BODY = Object.freeze({
  slide: [[-1, "charge", CHARGE, 0], [-0.3, "ranged", DRAW, 0], [0, "ranged", THROW, 0]],
  snowball: [[-1, "special", REAR, 0.05], [0.12, "ranged", THROW, 0]],
  jaws: [[-1, "charge", CHARGE, 0], [-0.2, "special", REAR, 0.08], [0.3, "ranged", THROW, 0]],
  ridge: [[-1, "special", REAR, 0], [0, "ranged", THROW, 0], [0.2, "special", REAR, 0], [0.38, "ranged", THROW, 0]],
  fling: [[-1, "special", REAR, 0], [0, "ranged", THROW, 0], [0.14, "special", REAR, 0], [0.38, "ranged", THROW, 0]],
  rift: [[-1, "charge", CHARGE, 0], [0, "ranged", [0.46, 0.55], 0], [0.22, "special", REAR, 0.04], [0.38, "ranged", [0.46, 0.55], 0]],
  roll: [[-1, "charge", CHARGE, 0], [0, "special", REAR, 0]],
  tumble: [[-1, "charge", CHARGE, 0], [0, "special", [0.55], 0]],
  drift: [[-1, "charge", CHARGE, 0], [-0.3, "ranged", DRAW, 0], [0, "special", REAR, 0]],
  weave: [[-1, "charge", CHARGE, 0], [-0.4, "special", REAR, 0.06], [0, "ranged", THROW, 0], [0.4, "special", REAR, 0]],
  twins: [[-1, "special", REAR, 0.08], [0, "ranged", THROW, 0], [0.3, "special", REAR, 0.05]],
  brew: [[-1, "charge", CHARGE, 0], [0, "ranged", THROW, 0], [0.35, "special", REAR, 0]],
  orbit: [[-1, "special", REAR, 0.04], [0, "ranged", THROW, 0]],
  shatter: [[-1, "special", REAR, 0.04], [0.02, "ranged", THROW, 0]],
  rack: [[-1, "charge", CHARGE, 0], [-0.2, "special", REAR, 0], [0, "ranged", [0.46, 0.55], 0]],
  sink: [[-1, "charge", CHARGE, 0], [0, "ranged", [0.46, 0.55], 0], [0.2, "special", REAR, 0]],
  behind: [[-1, "charge", CHARGE, 0], [0, "ranged", THROW, 0], [0.16, "special", REAR, 0]],
  haunt: [[-1, "special", REAR, 0.03], [0, "ranged", THROW, 0]],
  lash: [[-1, "special", REAR, 0], [0, "ranged", THROW, 0], [0.16, "special", REAR, 0.04], [0.26, "ranged", THROW, 0]],
  lasso: [[-1, "special", REAR, 0], [0, "ranged", THROW, 0]],
  burrow: [[-1, "charge", CHARGE, 0], [0, "ranged", [0.46, 0.55], 0], [0.18, "special", REAR, 0], [0.26, "ranged", [0.46, 0.55], 0]],
  zigzag: [[-1, "charge", CHARGE, 0], [0, "melee", [0.24], 0]],
  strike: [[-1, "charge", CHARGE, 0], [-0.4, "special", REAR, 0], [0, "melee", [0.24], 0]],
  thunder: [[-1, "charge", CHARGE, 0], [0, "melee", [0.24], 0]]
});

/** Side step of the zigzag at each corner, in shares of its width. */
const ZIG = [[0, 0], [0.3, 1], [0.66, -1], [1, 0]];
const zig = (run) => { let i = 1; while (i < 3 && ZIG[i][0] < run) i++; const [a, p] = ZIG[i - 1], [b, q] = ZIG[i]; return mix(p, q, clamp((run - a) / (b - a))); };
const ZIG_WIDE = 58;

/** What a move's body does beyond its frames. Changes `it`; false = the show is over. */
export function elementBody(show, it, { u, angle, sign, tall, run, after }) {
  const c = Math.cos(angle), s = Math.sin(angle), name = show.name;
  const stomp = (at, high) => { // up before the beat, down on it, a squash as it lands
    const t = u - at, up = clamp(1 + t / 0.2), hit = t >= 0 ? Math.exp(-t * 13) : 0;
    if (t < 0 && t > -0.2) it.lift += Math.sin(Math.PI * Math.min(1, up * 0.94)) * tall * high;
    it.scaleY *= 1 - 0.24 * hit; it.scaleX *= 1 + 0.18 * hit;
  };
  if (after != null) {
    // Bounces off the foe with its own drawn frames, and is back where the fight has it.
    if (after > 0.36) return false;
    const k = after / 0.36, back = Math.sin(Math.PI * k);
    it.pose = name === "strike" && after < 0.12 ? "melee" : "special"; it.phase = it.pose === "melee" ? 0.5 : REAR[Math.min(3, Math.floor(k * 4))];
    it.dx = -c * 20 * back; it.dy = -s * 14 * back; it.lift = tall * (name === "strike" ? 1.5 * (1 - clamp(after / 0.07)) : 0) + 0.42 * tall * back; it.tilt = -sign * 0.16 * back;
    return true;
  }
  if (show.moveId === "pb-099") {
    if (u < 0) { const e = ease(u + 1); it.scaleY = 1 - 0.2 * e; it.scaleX = 1 + 0.12 * e; it.dx = -c * 9 * e; if (name === "tumble") it.tilt = -sign * 0.3 * e; return true; }
    if (name === "tumble") { const turn = sign * TAU * run; it.tilt = turn; it.lift = tall * (Math.sin(Math.PI * clamp(run * 0.96)) * 0.95 + 0.42 * (1 - Math.cos(turn))); it.dx = -Math.sin(turn) * tall * 0.42; it.scaleX = it.scaleY = 0.88; } else it.alpha = 0;
    return true;
  }
  if (show.moveId === "pb-308") {
    if (u < 0) {
      const e = ease(u + 1); it.scaleY = 1 - 0.18 * e; it.scaleX = 1 + 0.1 * e; it.dx = Math.sin(u * 60) * 1.8 * e;
      if (name === "strike") { const up = clamp((u + 0.3) / 0.3); it.lift = tall * 1.7 * up * up; it.scaleY = 1 + 0.4 * up; it.scaleX = 1 - 0.3 * up; it.alpha = 1 - ease((up - 0.4) / 0.6); }
      return true;
    }
    if (name === "strike") { it.alpha = 0; it.lift = tall * 1.5; return true; }
    it.scaleY = 0.86; it.scaleX = 1.12;
    if (name === "zigzag") { const now = zig(run) * show.side, next = zig(Math.min(1, run + 0.05)) * show.side; it.dx = -s * now * ZIG_WIDE; it.dy = c * now * ZIG_WIDE * 0.72; it.heading = angle + Math.atan2((next - now) * ZIG_WIDE, 0.05 * Math.max(60, (show.far ?? 200) - 58)); }
    return true;
  }
  if (name === "ridge") { stomp(0, 0.3); stomp(0.38, 0.4); }
  else if (name === "fling") { stomp(0, 0.75); stomp(0.38, 1.05); }
  else if (name === "rift") { const press = Math.max(u < 0 ? ease(u + 1) : 0, Math.exp(-Math.abs(u) * 9), Math.exp(-Math.abs(u - 0.38) * 9)); it.scaleY *= 1 - 0.22 * press; it.scaleX *= 1 + 0.14 * press; it.tilt = sign * 0.2 * press; }
  else if (name === "brew") {
    // Spins inside its own whirlwind until the wind leaves without it.
    const e = u < 0 ? ease(u + 1) : Math.exp(-u * 9); if (u < 0) it.heading = angle + show.side * TAU * 2 * (e - 1) * (e + 0.5); it.lift = tall * 0.34 * e;
  } else if (name === "lasso") { if (u < 0.36) it.heading = angle + show.side * (u < 0 ? Math.PI * 1.5 * u : u > 0.12 && u < 0.26 ? -2.4 * Math.sin(Math.PI * (u - 0.12) / 0.14) : 0); }
  else if (name === "burrow" || name === "sink") { const low = Math.exp(-Math.max(0, u) * 7) * (u < 0 ? ease(u + 1) : 1); it.scaleY = 1 - 0.2 * low; it.scaleX = 1 + 0.12 * low; it.tilt = sign * 0.16 * low; }
  if (u >= 0) it.dx += c * 9 * Math.exp(-u * 11) + (show.moveId === "pb-210" ? c * -5 * Math.exp(-(u % 0.11) * 30) * (u < 0.36 ? 1 : 0) : 0);
  return true;
}

export function createElementKits({ live, dust }) {
  const ink = (g, clip, t, x, y, o) => g.part?.("shared-ink", clip, clamp(t, 0, 0.999), x, y, o);
  const forge = (g, clip, t, x, y, o) => g.part?.("forge", clip, clamp(t, 0, 0.999), x, y, o);
  const ice = (g, clip, t, x, y, o) => g.part?.("glacier", clip, clamp(t, 0, 0.999), x, y, o);
  const stone = (g, clip, t, x, y, o) => g.part?.("granite", clip, clamp(t, 0, 0.999), x, y, o);
  const rock = (g, clip, t, x, y, o) => g.part?.("rocks", clip, clamp(t, 0, 0.999), x, y, o);
  const ghost = (g, clip, t, x, y, o) => g.part?.("wraith", clip, clamp(t, 0, 0.999), x, y, o);
  const smoke = (g, t, x, y, scale, o = {}) => g.part?.("motion-ink", "vanish-smoke", clamp(t, 0, 0.999), x, y, { scale, tint: 0x9a6fd0, alpha: 0.85 * (1 - t * t), ...o });
  const wind = (g, clip, t, x, y, o) => g.part?.("wind", clip, clamp(t, 0, 0.999), x, y, o);
  const step = (h, key, value) => { if (h[key] === value) return false; h[key] = value; return true; };

  // ---- tornado: foot on the floor, the far half behind whatever stands in it
  const funnel = (g, age, x, y, scale, { wide = 1, alpha = 1, rotation = 0, turn = 1, grown = 1 } = {}) => {
    const kind = grown < 1 ? "start" : "loop", t = grown < 1 ? grown : (age * 1.6) % 1, o = { scaleX: 2 * scale * wide * turn, scaleY: 2 * scale, alpha, rotation };
    for (const [clip, layer] of [["ground-shadow", "under"], ["ground-dust", "under"], ["rear-ribbons", "under"], ["vortex-core", "top"], ["front-ribbons", "top"], ["air-debris", "top"]]) wind(g, `${clip}-${kind}`, t, x, y, { ...o, layer });
  };
  const gone = (x, y, scale, o = {}) => live(0.42, (h, t, dt, g) => wind(g, "tornado-end", t, x, y, { scale: 2 * scale, alpha: 1 - t * t, ...o }));

  // ---- a vine along a line of points
  const vine = (g, pts, size = 0.62, alpha = 1) => {
    let gap = 0; const every = 66 * size * 0.62;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], length = Math.hypot(b.x - a.x, b.y - a.y), way = Math.atan2(b.y - a.y, b.x - a.x);
      for (gap += length; gap >= every; gap -= every) { const q = clamp(1 - (gap - every) / Math.max(1, length)), thin = 1 - 0.35 * i / pts.length; ink(g, "vine", 0, mix(a.x, b.x, q), mix(a.y, b.y, q), { rotation: way, scaleX: size, scaleY: size * thin * (i % 2 ? 1 : -1), alpha, layer: b.behind ? "under" : "top" }); }
    }
    const tip = pts.at(-1), was = pts.at(-2); g.part?.("foliage", "whip-tip", 0, tip.x, tip.y, { rotation: Math.atan2(tip.y - was.y, tip.x - was.x), scale: 1.3, alpha });
  };

  const GEMS = [0xffffff, 0xffdf9d, 0xdab1ff, 0xa9ecff];
  const gem = (g, i, age, x, y, scale, o = {}) => g.part?.("fae-prism", "prism", (age * 2.4 + i * 0.27) % 1, x, y, { scale: scale * 1.35, tint: GEMS[i % 4], ...o });

  // ---- a ball of shadow with a slow shine and smoke round it
  const murk = (g, age, x, y, scale, o = {}) => {
    for (let i = 0; i < 3; i++) { const w = age * 6 + i * TAU / 3; smoke(g, (age * 1.8 + i / 3) % 1 * 0.6, x + Math.cos(w) * 11 * scale, y + 6 + Math.sin(w) * 8 * scale, 0.62 * scale, o); }
    ink(g, "orb", 0.99, x, y, { scale: 0.66 * scale, tint: 0x6b2fa8, ...o }); ink(g, "orb", 0.99, x + 1, y + 1, { scale: 0.46 * scale, tint: 0x24103d, ...o });
    ink(g, "orb-shine", (age * 1.7) % 1, x, y, { scale: 0.62 * scale, tint: 0xe3b7ff, ...o });
  };
  const snow = (g, i, age, x, y, scale, o) => ice(g, "drift", (age * 3 + i * 0.19) % 1, x, y, { scaleX: scale * (i % 2 ? -1 : 1), scaleY: scale, ...o });
  const WHITE = 0xf1f9ff, BLUE = 0xb9dcf5;
  /** A heap of snow: round white lumps with a blue shaded foot, chunks of ice showing through. `roll` turns the lumps over. */
  const heap = (g, x, y, wide, high, { age = 0, seed = 0, alpha = 1, roll = 0, layer = "top" } = {}) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2, across = row === 0 ? (i - 1.5) / 1.5 : row === 1 ? (i - 5) * 0.62 : (i - 7.5) * 0.6, r = scatter(i + seed * 7), w = roll * age * 9 + i * 1.7 + seed;
      const px = x + across * wide * 0.5 + (r - 0.5) * wide * 0.1 + Math.cos(w) * 4 * roll, py = y - high * (0.16 + row * 0.33) + Math.sin(w) * 4 * roll, size = wide / 92 * (1.25 + 0.4 * r) * (1 - row * 0.12);
      if (!row) ink(g, "puff-m", 0.42, px, py + 5 * size, { scaleX: size * 1.12, scaleY: size * 0.9, tint: BLUE, alpha, layer });
      ink(g, i % 2 ? "puff-m" : "puff-m-b", 0.4 + 0.1 * Math.sin(w), px, py, { scale: size, tint: WHITE, alpha, layer });
    }
    for (let i = 0; i < 3; i++) { const w = roll * age * 11 + i * 2.1 + seed; ice(g, "hail-core", (age * 2 + i * 0.3) % 1, x + (i - 1) * wide * 0.3 + Math.cos(w) * 5 * roll, y - high * (0.3 + 0.28 * scatter(i + seed)) + Math.sin(w) * 5 * roll, { rotation: w, scale: wide / 230 * (0.8 + 0.5 * scatter(i + 3)), alpha, layer }); }
  };
  const flakes = (x, y, count, wide, life = 0.7) => live(life, (h, t, dt, g) => { for (let i = 0; i < count; i++) { const a = i * 2.399, r = wide * out(t) * (0.5 + 0.5 * scatter(i)); ice(g, "snow-star", (h.age * 2 + i * 0.2) % 1, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.45 - 60 * Math.sin(Math.PI * t) * scatter(i + 7), { scale: 0.6 + 0.5 * scatter(i + 3), alpha: 1 - t * t }); } });

  return {
    "pb-137": {
      hold({ show, g, age, u, body }) {
        const k = u + 1, x = body.x, y = body.y;
        if (show.name === "brew") return funnel(g, age, x, y + 4, 0.3 + 0.62 * ease(k), { wide: 0.86, grown: clamp(k * 1.8), turn: show.side });
        if (show.name === "twins") { for (const side of [-1, 1]) funnel(g, age + side, x + side * 50 * ease(k * 1.6), y + 2, 0.18 + 0.3 * k, { grown: clamp(k * 1.5), turn: side }); return; }
        wind(g, "ground-dust-loop", (age * 1.6) % 1, x, y + 2, { scale: 1.1 + k, layer: "under" });
        for (let i = 0; i < 3; i++) { const w = age * 11 + i * TAU / 3; wind(g, "front-ribbons-start", 0.5 + 0.4 * k, x + Math.cos(w) * 6, y + 2, { scaleX: (0.7 + 0.35 * k) * (i % 2 ? -1 : 1), scaleY: 0.5 + 0.5 * k, alpha: 0.6 }); }
      },
      fly({ show, h, g, age, k, floor, a }) {
        const c = Math.cos(a), s = Math.sin(a), q = Math.min(1, k), spot = (side) => ({ x: floor.x - s * side, y: floor.y + c * side * 0.72 });
        if (show.name === "twins") {
          for (const side of [-1, 1]) { const wide = side * 86 * Math.sin(Math.PI * q) + side * 14 * (1 - q), p = spot(wide); funnel(g, age + side, p.x, p.y, mix(0.5, 0.7, q), { turn: side, rotation: side * 0.1 * Math.cos(Math.PI * q) }); }
        } else if (show.name === "brew") {
          funnel(g, age, floor.x, floor.y, mix(0.92, 1.12, q), { wide: 0.86 + 0.2 * q, rotation: Math.sign(c || 1) * 0.16 * Math.exp(-age * 5), turn: show.side });
        } else {
          const w = q * Math.PI * 2, p = spot(66 * Math.sin(w) * show.side * (1 - 0.2 * q));
          funnel(g, age, p.x, p.y, mix(0.4, 1.02, out(q)), { rotation: 0.2 * Math.cos(w) * -show.side * s + 0.14 * Math.sin(w + 1) });
          if (step(h, "puff", Math.floor(age / 0.045))) { const lift = scatter(h.puff); keep(h, 0.5, (t, w2) => ink(w2, "puff-m", t, p.x, p.y - 12 * t * lift, { scale: 0.9 + 0.5 * lift, tint: 0xcfc6b4, alpha: 0.8 * (1 - t), layer: "under" })); }
        }
      },
      land(show, x, y) { gone(x, y, show.name === "twins" ? 0.7 : 0.95); dust(x, y - 4, 0.8, "ink"); },
      blow(show, { x, floor }) {
        // The older whirl holds the foe up; each show closes in on it in its own way first.
        if (show.name === "twins") live(0.6, (h, t, dt, g) => { for (const side of [-1, 1]) { const w = h.age * 15 * side, r = 58 * (1 - ease(t)); funnel(g, h.age + side, x + Math.cos(w + (side > 0 ? 0 : Math.PI)) * r, floor + Math.sin(w) * r * 0.42, 0.7 - 0.2 * t, { turn: side, alpha: 1 - t ** 3 }); } });
        else if (show.name === "brew") live(0.5, (h, t, dt, g) => { for (let i = 0; i < 3; i++) { const q = clamp(t * 1.4 - i * 0.18); if (q > 0 && q < 1) wind(g, "front-ribbons-end", q, x, floor - 34 * i * q, { scaleX: 2.3 + q, scaleY: 1.8, alpha: 1 - q }); } });
        else live(0.9, (h, t, dt, g) => { for (let i = 0; i < 7; i++) { const w = h.age * 9 + i * TAU / 7, r = 74 - 30 * t; ink(g, "puff-m", (t + i * 0.13) % 1, x + Math.cos(w) * r, floor + Math.sin(w) * r * 0.42, { scale: 1.2, tint: 0xcfc6b4, alpha: 0.75 * (1 - t), layer: Math.sin(w) < 0 ? "under" : "top" }); } });
      }
    },

    "pb-078": {
      hold({ show, g, u, body }) { const k = u + 1; if (show.name !== "fling") stone(g, "ripple", k, body.x, body.y, { scale: 0.5 + 0.5 * k, layer: "under" }); else shade(g, body.x, body.y, 22 - 8 * k); },
      fly({ show, h, g, age, k, floor, a, index, start, reach }) {
        const c = Math.cos(a), s = Math.sin(a), second = index % 2, gap = show.name === "fling" ? 34 : show.name === "rift" ? 25 : 21, n = Math.floor(Math.min(1.12, k) * reach / gap);
        while ((h.step ?? -1) < n) {
          const i = h.step = (h.step ?? -1) + 1, q = clamp(i * gap / reach), lean = scatter(i + index * 11) - 0.5, at = (side) => ({ x: start.x + c * i * gap - s * side, y: start.y + s * i * gap + c * side * 0.72 });
          if (show.name === "ridge") {
            // Spires of rock break out of the floor one after another and sink back behind the front.
            const size = mix(0.42, 0.82, q) * (second ? 1.22 : 1), p = at((i % 2 ? 1 : -1) * (5 + 7 * second));
            keep(h, 0.6, (t, w) => { const up = t < 0.14 ? out(t / 0.14) : t < 0.5 ? 1 : 1 - ease((t - 0.5) / 0.5); if (t < 0.5) stone(w, "salt-dust", t * 1.8, p.x, p.y, { scale: 0.42 * size + 0.15, layer: "under" }); stone(w, "strata-pillar", scatter(i), p.x, p.y + 3, { scaleX: size * (i % 2 ? 1 : -1), scaleY: size * Math.max(0.04, up) * (1 + 0.3 * lean), rotation: lean * 0.5 + c * 0.16 }); });
          } else if (show.name === "fling") {
            // The floor jumps: loose rocks are thrown up as the shock passes under them.
            const size = mix(0.8, 1.35, q) * (second ? 1.3 : 1), p = at(lean * 34), high = (34 + 34 * q) * (second ? 1.35 : 1);
            keep(h, 0.52, (t, w) => { const z = high * Math.sin(Math.PI * Math.min(1, t * 1.25)), x = p.x + lean * 26 * t; shade(w, x, p.y, 13 * size, 0.24 * (1 - t)); if (t < 0.8) rock(w, "boulder", (t * 1.3 + scatter(i)) % 1, x, p.y - 12 * size - z, { scale: size }); else rock(w, "bounce", (t - 0.8) / 0.2, x, p.y - 4, { scale: size }); stone(w, "salt-dust", t, p.x, p.y, { scale: 0.45 * size, alpha: 1 - t, layer: "under" }); });
          } else {
            // Two rows of stone teeth open along a dark gap; the second wave snaps them shut.
            for (const row of [-1, 1]) { const p = at(row * (second ? 31 : 19)), size = mix(0.72, 1.12, q); keep(h, 0.55, (t, w) => { const up = t < 0.16 ? out(t / 0.16) : t < 0.55 ? 1 : 1 - ease((t - 0.55) / 0.45), shut = second ? ease(t / 0.3) : -ease(t / 0.35), dx = s * row * 15 * shut, dy = -c * row * 11 * shut; stone(w, "trap-flint", scatter(i + row), p.x + dx, p.y + dy - 15 * size * up, { scaleX: size * (lean > 0 ? 1 : -1), scaleY: size * Math.max(0.05, up), rotation: c * 0.24 + lean * 0.3, layer: row * c < 0 ? "under" : "top" }); }); }
            const p = at(0); keep(h, 0.5, (t, w) => ink(w, "crater-s", 0, p.x, p.y, { rotation: a, scaleX: 0.8, scaleY: 1.1 * Math.sin(Math.PI * clamp(t * 0.8 + 0.2)), alpha: 1 - t * t, layer: "under" }));
          }
        }
        if (k < 1.1 && show.name !== "fling") { stone(g, "ripple", (age * 3) % 1, floor.x, floor.y, { scale: 0.75 + 0.25 * second, layer: "under" }); stone(g, "salt-dust", 0.1 + (age * 2.5) % 0.4, floor.x - c * 10, floor.y - s * 10, { scale: 0.5 }); }
      },
      land(show, x, y) { live(0.5, (h, t, dt, g) => { stone(g, "salt-dust", t, x, y, { scale: 0.8, alpha: 1 - t * t }); rock(g, "bounce", t, x, y - 4, { scale: 1.3, alpha: 1 - t * t }); }); },
      blow(show, { x, y, floor, angle, count, final }) {
        const big = final || count > 1 ? 1.25 : 0.9;
        if (show.name === "ridge") live(0.62, (h, t, dt, g) => { for (let i = 0; i < 7; i++) { const w = i * TAU / 7 + angle, late = clamp((t - 0.03 * i) / 0.12), up = t < 0.55 ? out(late) : 1 - ease((t - 0.55) / 0.45), size = (0.5 + 0.22 * scatter(i)) * big; stone(g, "strata-pillar", scatter(i), x + Math.cos(w) * 42 * big, floor + Math.sin(w) * 18 * big, { scaleX: size, scaleY: size * Math.max(0.04, up), rotation: Math.cos(w) * 0.4, layer: Math.sin(w) < 0 ? "under" : "top" }); } stone(g, "salt-dust", t, x, floor, { scale: big, alpha: 1 - t * t, layer: "under" }); });
        else if (show.name === "fling") live(0.6, (h, t, dt, g) => { for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + 0.4, r = 52 * out(t) * big, z = (56 + 30 * scatter(i)) * Math.sin(Math.PI * Math.min(1, t * 1.15)) * big; rock(g, i % 2 ? "boulder" : "shale", (t * 1.6 + i * 0.17) % 1, x + Math.cos(w) * r, floor + Math.sin(w) * r * 0.42 - z - 8, { scale: (i % 2 ? 0.9 : 1.2) * big, alpha: clamp((1 - t) * 4) }); } stone(g, "salt-dust", t, x, floor, { scale: 1.1 * big, alpha: 1 - t * t, layer: "under" }); });
        else live(0.5, (h, t, dt, g) => { const shut = out(t / 0.2), fade = clamp((1 - t) * 3); for (const side of [-1, 1]) for (const row of [0, 1]) stone(g, "trap-flint", 0.2 + row * 0.3, x + side * mix(62, 21 + row * 13, shut), floor - 20 - 5 * row, { scaleX: -side * 0.78 * big, scaleY: 0.9 * big, rotation: -side * 0.5 * shut, alpha: fade, layer: row ? "under" : "top" }); stone(g, "shale-spray", t * 1.3, x, y, { scale: 0.85 * big, alpha: 1 - t * t }); });
      }
    },

    "pb-307": {
      hold({ show, g, age, u, body, angle, c, s }) {
        const k = ease(u + 1), H = body.height, hand = { x: body.x + c * 12, y: body.y + s * 8 - H * 0.5 };
        if (show.name === "burrow") return vine(g, this.dive(hand, body, c, s, k), 0.6);
        const T = -(1 - k) * 0.12;
        vine(g, show.name === "lash" ? this.arc(hand, c, s, 2.5 * k + 0.5, 1.1 * k, 78 * k + 22) : this.loop(hand, angle, show.side, -7.4 - age * 9, 62 * k + 20, 1), 0.6 + 0 * T);
      },
      dive: (hand, body, c, s, k) => Array.from({ length: 11 }, (_, i) => { const q = i / 10 * k; return { x: hand.x + c * 44 * q, y: mix(hand.y, body.y + s * 32, q ** 1.6) - 46 * Math.sin(Math.PI * q) }; }),
      // Standing up on its line to the foe: the tip hangs behind the hand and comes over last.
      arc(hand, c, s, lift, lag, length) {
        const pts = [{ ...hand }], n = 14; let x = hand.x, y = hand.y;
        for (let i = 1; i <= n; i++) { const w = lift * (0.45 + 0.55 * i / n) + lag * i / n * 0.4, l = length / n; x += c * Math.cos(w) * l; y += s * Math.cos(w) * l - Math.sin(w) * l; pts.push({ x, y }); }
        return pts;
      },
      // Lying flat round the body: the tip trails the hand.
      loop(hand, angle, side, turn, length, lag) {
        const pts = [{ ...hand }], n = 16; let x = hand.x, y = hand.y;
        for (let i = 1; i <= n; i++) { const w = angle + side * (turn - lag * 1.5 * i / n), l = length / n, flat = mix(1, 0.6, clamp(lag)); x += Math.cos(w) * l; y += Math.sin(w) * l * flat; pts.push({ x, y, behind: Math.sin(w) < -0.2 && lag > 0.2 }); }
        return pts;
      },
      whole({ show, h, g, age, body, foe, angle }) {
        const c = Math.cos(angle), s = Math.sin(angle), H = body.height, hand = { x: body.x + c * 12, y: body.y + s * 8 - H * 0.5 }, mark = { x: foe.x - c * 8, y: foe.y - s * 6 - foe.height * 0.42 };
        if (age > 0.62) { h.over = true; return; }
        const second = age >= 0.26, t = age - (second ? 0.26 : 0), go = clamp(t / 0.12), far = Math.hypot(mark.x - hand.x, mark.y - hand.y), way = Math.atan2(mark.y - hand.y, mark.x - hand.x), home = second ? ease((t - 0.18) / 0.18) : ease((t - 0.15) / 0.11);
        const reach = (second ? 1 - home : mix(1, 0.42, home)) * far;
        if (show.name === "burrow") {
          // Down through the floor, a bulge that runs to the foe, and out from under it.
          if (reach > 20) vine(g, this.dive(hand, body, c, s, second ? 1 - home : 1), 0.6);
          if (go < 1 && step(h, "bulge", Math.floor(age / 0.016))) { const x = mix(body.x + c * 44, foe.x, go), y = mix(body.y + s * 32, foe.y, go); keep(h, 0.4, (q, w) => { ink(w, "puff-m", q, x, y - 5, { scale: 1.3, tint: 0xa98a62, alpha: 1 - q * q }); ink(w, "crater-s", 0, x, y, { scale: 0.5, alpha: 0.8 * (1 - q), layer: "under" }); }); }
          if (go > 0.8) { const rise = Math.min(out((t - 0.095) / 0.05), 1 - home), count = second ? 5 : 3; for (let i = 0; i < count; i++) { const w = i * TAU / count + (second ? 0.5 : 0), bx = foe.x + Math.cos(w) * 42, by = foe.y + Math.sin(w) * 16, top = (second ? 128 : 96) * rise; if (top > 8) vine(g, Array.from({ length: 9 }, (_, j) => { const q = j / 8; return { x: bx - Math.cos(w) * 40 * q * q + Math.sin(q * 7 + age * 20) * 5, y: by - top * q, behind: Math.sin(w) < -0.1 }; }), 0.8); } }
          return;
        }
        if (show.name === "lash") {
          const lift = go < 1 ? mix(2.9, 0, go ** 1.7) : (second ? 0 : 2.6 * home), pts = this.arc(hand, c, s, lift, go < 1 ? 1 - go : 0, reach * mix(0.8, 1, go));
          // Straight at the foe when it arrives, whatever the heights.
          if (go >= 1 && !home) pts.forEach((p, i) => { const q = i / 14; p.x = mix(hand.x, mark.x, q); p.y = mix(hand.y, mark.y, q) - Math.sin(Math.PI * q) * 12 * Math.cos(t * 60); });
          if (reach > 14) vine(g, pts, 0.68);
          if (go < 1) for (let i = 1; i < 3; i++) { const q = Math.max(0, go - i * 0.12); vine(g, this.arc(hand, c, s, mix(2.9, 0, q ** 1.7), 1 - q, far * mix(0.8, 1, q)), 0.6, 0.28 - i * 0.08); }
          return;
        }
        const side = show.side * (second ? -1 : 1), turn = go < 1 ? mix(-Math.PI * 1.5, 0, go ** 1.4) : 0, lag = 1 - go;
        if (reach > 14) vine(g, this.loop(hand, mix(angle, way, go), side, turn, reach * mix(0.72, 1, go), lag), 0.68);
        if (go < 1) vine(g, this.loop(hand, angle, side, turn - 0.35, reach * 0.8, lag), 0.6, 0.25);
      },
      blow(show, { x, y, floor, angle, final }) {
        const cut = show.name === "lash" ? 1.35 : show.name === "lasso" ? angle + 1.57 : -1.57;
        live(0.32, (h, t, dt, g) => { g.part?.("foliage", "bark-snap", t, x, y, { scale: final ? 1.9 : 1.3, alpha: 1 - t * t }); g.part?.("foliage", "incision", Math.min(0.99, t * 1.5), x, y, { rotation: cut, scale: final ? 2 : 1.5, alpha: 1 - t * t });
          for (let i = 0; i < (final ? 8 : 4); i++) { const w = i * 2.4 + 1, r = 46 * out(t); g.part?.("foliage", i % 3 ? "willow" : "thorn", (t + i * 0.2) % 1, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.6 + 30 * t * t, { rotation: w + t * 6, scale: 0.9, alpha: 1 - t }); } });
        if (show.name === "burrow") dust(x, floor - 2, 0.9, "ink");
      }
    },

    "pb-210": {
      hold({ show, rec, g, age, u, body, c, s }) {
        const k = Math.min(1, u + 1), H = body.height, spots = show.spots ??= [], left = u > 0 ? rec.fired : 0;
        if (show.name === "shatter") {
          const z = H * mix(0.7, 1.95, ease(k)), x = body.x + c * 16 * k, y = body.y + s * 10 * k;
          for (let i = 0; i < 4; i++) spots[i] = { x: x + (i % 2 ? 9 : -9), y, z: z + (i < 2 ? 9 : -9) };
          if (u >= 0) { if (u < 0.2) stone(g, "prism-flash", u / 0.2, x, y - z, { scale: 1.5, alpha: 1 - u * 3 }); return; }
          shade(g, x, y, 9 + 12 * k); gem(g, 0, age, x, y - z, 0.3 + 1.05 * ease(k), { rotation: 0.16 * Math.sin(age * 9), scaleX: 1.35 * (0.3 + 1.05 * ease(k)) * (0.8 + 0.2 * Math.cos(age * 12)) });
          for (let i = 0; i < 4; i++) ink(g, "twinkle", (age * 3 + i * 0.25) % 1, x + Math.cos(i * 1.7 + age * 3) * 40 * k, y - z + Math.sin(i * 1.7 + age * 3) * 34 * k, { scale: 2, tint: GEMS[i] });
          return;
        }
        for (let i = 0; i < 4; i++) {
          let p, depth = 1, size = 0.5;
          if (show.name === "orbit") { const w = age * 8 * show.side + i * TAU / 4, r = 50 * ease(k * 1.8); depth = Math.sin(w); p = { x: body.x + Math.cos(w) * r, y: body.y + depth * r * 0.42, z: H * 0.5 }; size = 0.44 + 0.08 * depth; }
          else { const born = clamp((k - i * 0.17) * 5), n = i - 1.5; p = { x: body.x + n * 34 - c * 14, y: body.y - s * 8, z: H * 1.62 + 14 - Math.abs(n) * 10 + 3 * Math.sin(age * 7 + i) }; size = 0.5 * out(born); if (born > 0 && born < 1) ink(g, "twinkle", born, p.x, p.y - p.z, { scale: 4, tint: GEMS[i] }); }
          spots[i] = p;
          if (i >= left && size > 0.05) gem(g, i, age, p.x, p.y - p.z, size, { layer: depth < 0 ? "under" : "top" });
        }
      },
      fly({ show, h, g, age, k, floor, chest, a, index }) {
        const from = h.from ??= show.spots?.[index % 4] ?? { x: floor.x, y: floor.y, z: chest }, c = Math.cos(a), s = Math.sin(a), name = show.name, was = h.was;
        const on = name === "shatter" ? ease(k * 1.05) : ease(k * (name === "rack" ? 3 : 1.5)), swing = name === "orbit" ? 40 * show.side * Math.sin(Math.PI * clamp(k)) * (index % 2 ? 1 : -1) : 0;
        const x = mix(from.x, floor.x, name === "shatter" ? Math.sqrt(clamp(on)) : on) - s * swing, y = mix(from.y, floor.y, on) + c * swing * 0.72, z = name === "shatter" ? mix(from.z, chest, clamp(k) ** 1.7) : mix(from.z, chest, on), now = { x, y: y - z };
        const way = was && Math.hypot(now.x - was.x, now.y - was.y) > 0.5 ? Math.atan2(now.y - was.y, now.x - was.x) : a; h.was = now;
        shade(g, x, y, 10, 0.2);
        if (name === "rack") for (const [size, tint] of [[1.5, GEMS[index % 4]], [0.8, 0xffffff]]) ink(g, "streak", 0.4, x - Math.cos(way) * 26, y - z - Math.sin(way) * 26, { rotation: way, scaleX: 1.9, scaleY: size * 1.6, tint });
        else if (step(h, "glint", Math.floor(age / 0.025))) { const n = h.glint; keep(h, 0.24, (t, w) => ink(w, "twinkle", t, now.x + (scatter(n) - 0.5) * 12, now.y + (scatter(n + 4) - 0.5) * 12, { scale: 2.4, tint: GEMS[index % 4] })); }
        gem(g, index, age, x, y - z, name === "rack" ? 0.56 : 0.62, { rotation: name === "rack" ? way + Math.PI / 2 * -1 : age * 11 * show.side });
      },
      // It bounces once, lies there glinting, and is gone.
      land(show, x, y, a) { const n = Math.round(x) % 4; live(0.8, (h, t, dt, g) => { const z = 20 * Math.abs(Math.sin(Math.min(1, t * 2) * Math.PI)) * (1 - t); shade(g, x, y, 11, 0.24 * (1 - t)); gem(g, Math.abs(n), h.age, x + Math.cos(a) * 16 * Math.min(1, t * 2), y - 9 - z, 0.46, { rotation: 1.2 * Math.min(1, t * 2), alpha: clamp((1 - t) * 3) }); ink(g, "twinkle", (h.age * 3) % 1, x + 8, y - 18 - z, { scale: 2.4, alpha: 1 - t }); }); },
      blow(show, { x, y, count }) { live(0.3, (h, t, dt, g) => { for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + count, r = 10 + 44 * out(t); gem(g, count + i, h.age, x + Math.cos(w) * r, y + Math.sin(w) * r * 0.8 + 26 * t * t, 0.2, { rotation: w + t * 7, alpha: 1 - t * t }); } }); }
    },

    "pb-099": {
      hold({ show, g, age, u, body, c, s }) {
        const k = u + 1, H = body.height, y = body.y - H * 0.42;
        if (show.name === "tumble") for (const way of [0, Math.PI]) forge(g, "heel-arc", (age * 3) % 1, body.x, y, { rotation: age * 13 + way, scale: 0.7 + 0.7 * k, alpha: k });
        else if (show.name === "drift") for (let i = 0; i < 5; i++) { const q = (age * 3 + i / 5) % 1; forge(g, "ember", q, body.x - c * (14 + 34 * q), body.y - 6 - s * 20 * q - 12 * q, { scale: (0.4 + 0.5 * k) * (1 - q * 0.6), alpha: 1 - q }); }
        else forge(g, "flare-wheel", (age * 2) % 1, body.x, y, { rotation: age * 16, scale: 0.4 + 1.4 * ease(k), alpha: 0.5 + 0.5 * k });
      },
      whole({ show, rec, h, g, age, foe, angle }) {
        const c = Math.cos(angle), s = Math.sin(angle), T = show.dash ?? 0.2, way = Math.max(20, show.far - 58), run = age / T, spin = age * 24 * (c < 0 ? -1 : 1), H = show.tall ?? 72;
        if (show.landed != null || rec.hits || run > 1.55) { h.end ??= age; if (age - h.end < 0.05) return; if (!rec.hits) this.land(show, h.x, h.y); h.over = true; return; }
        let x = rec.from.x + c * way * run, y = rec.from.y + s * way * run, z = 34, side = 0;
        const burn = (size, life) => { const bx = x, by = y; keep(h, life, (t, w) => { forge(w, "coal-scar", t, bx, by, { layer: "under", scale: 1.7 * size, alpha: 0.8 * (1 - t * t) }); if (t < 0.8) forge(w, "sacred-plume", (t * 3 + scatter(Math.round(bx))) % 1, bx, by - 4, { scaleX: size, scaleY: size * (1.3 - t), alpha: 1 - t * t }); }); };
        if (show.name === "drift") { side = 92 * Math.sin(Math.PI * Math.min(1, run)) * show.side; x -= s * side; y += c * side * 0.72; }
        h.x = x; h.y = y;
        const fresh = step(h, "mark", Math.floor(age / 0.016));
        if (show.name === "tumble") {
          z = H * 0.5 + Math.sin(Math.PI * clamp(run * 0.96)) * H * 0.95; shade(g, x, y, 20);
          for (const turn of [0, 2.1, 4.2]) forge(g, "heel-arc", (age * 4 + turn) % 1, x, y - z, { rotation: spin + turn, scale: 1.55 });
          if (fresh) { const bx = x, by = y - z; keep(h, 0.3, (t, w) => forge(w, "ember", t, bx, by + 20 * t, { scale: 0.9 * (1 - t), alpha: 1 - t })); }
          return;
        }
        const size = show.name === "roll" ? mix(1.4, 2.5, Math.min(1, run)) : 1.7;
        z = 17 * size + (show.name === "roll" ? 13 * Math.abs(Math.sin(run * Math.PI * 1.5)) : 0);
        shade(g, x, y, 15 * size, 0.3);
        for (let i = 2; i > 0; i--) forge(g, "flare-wheel", (age * 3) % 1, x - c * 17 * i, y - s * 17 * i - z, { rotation: spin - i * 0.5, scaleX: size, scaleY: size * (show.name === "drift" ? 0.8 : 1), alpha: 0.42 - i * 0.12 });
        forge(g, "flare-wheel", (age * 3) % 1, x, y - z, { rotation: spin, scaleX: size, scaleY: size * (show.name === "drift" ? 0.8 : 1) });
        if (fresh) burn(show.name === "drift" ? 1.05 : 0.7 + 0.5 * run, show.name === "drift" ? 0.9 : 0.6);
      },
      land(show, x, y) { live(0.45, (h, t, dt, g) => { forge(g, "flare-burst", t, x, y - 14, { scale: 1.7, alpha: 1 - t * t }); forge(g, "coal-scar", t, x, y, { layer: "under", scale: 2, alpha: 1 - t * t }); }); },
      blow(show, { x, y, floor, angle }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        if (show.name === "roll") live(0.5, (h, t, dt, g) => { if (t < 0.4) forge(g, "flare-burst", t * 1.5, x, y, { scale: 2.1, alpha: 1 - t * 2 }); for (let i = 0; i < 7; i++) { const w = angle + (i - 3) * 0.32, r = 24 + 104 * out(t); forge(g, "flame-wake", (t * 3 + i * 0.2) % 1, x + Math.cos(w) * r, floor - 6 + Math.sin(w) * r * 0.6 - 20 * Math.sin(Math.PI * t), { rotation: Math.atan2(Math.sin(w) * 0.6, Math.cos(w)), scale: 1.2 * (1 - t * 0.6), alpha: 1 - t * t }); } });
        else if (show.name === "tumble") live(0.42, (h, t, dt, g) => { forge(g, "heel-arc", t, x - c * 8, y - 40 + 46 * out(t * 2), { rotation: c < 0 ? Math.PI + 0.7 - t * 2 : -0.7 + t * 2, scaleX: 2.7, scaleY: c < 0 ? -2.7 : 2.7, alpha: 1 - t * t }); forge(g, "shock-rim", t, x, floor, { scale: 1 + 2.4 * out(t), alpha: 1 - t * t, layer: "under" }); for (let i = 0; i < 6; i++) { const w = i * TAU / 6, r = 20 + 52 * out(t); forge(g, "ember", (t * 2 + i * 0.1) % 1, x + Math.cos(w) * r, floor + Math.sin(w) * r * 0.42 - 8, { scale: 1 - t * 0.7, alpha: 1 - t }); } });
        // The skid closes into a ring of fire round the foe.
        else live(0.72, (h, t, dt, g) => { for (let i = 0; i < 11; i++) { const q = (t * 2.6 - i / 11); if (q < 0) continue; const w = angle + show.side * (Math.PI + i * TAU / 11), far = 50; forge(g, "sacred-plume", (h.age * 4 + i * 0.3) % 1, x + Math.cos(w) * far, floor + Math.sin(w) * far * 0.42, { scaleX: 1.05, scaleY: 1.5 * Math.min(1, q * 5), alpha: clamp((1 - t) * 3), layer: Math.sin(w) < 0 ? "under" : "top" }); } forge(g, "flare-burst", t * 2, x - s, y, { scale: 1.6, alpha: clamp(1 - t * 2) }); });
      }
    },

    "pb-245": {
      hold({ show, g, age, u, body, c, s }) {
        const k = ease(u + 1), H = body.height, x = body.x + c * H * 0.34, y = body.y + s * H * 0.24 - H * 0.44;
        if (show.name === "haunt") for (let i = 0; i < 3; i++) { const w = age * 5 * show.side + i * TAU / 3, depth = Math.sin(w), px = body.x + Math.cos(w) * 46 * k, left = -Math.sin(w) * show.side < 0; ghost(g, "wraith", (age * 2 + i / 3) % 1, px, body.y - H * 0.55 + depth * 18 - 6 * Math.sin(age * 9 + i), { scaleX: (left ? -1 : 1) * (0.5 + 0.45 * k), scaleY: 0.5 + 0.45 * k, layer: depth < 0 ? "under" : "top", alpha: k }); }
        else if (show.name === "sink") { ink(g, "pool-s", (age * 2) % 1, body.x, body.y, { scaleX: 0.5 + 1.2 * k, scaleY: 0.5 + k, tint: 0x3a1a5c, layer: "under", alpha: 0.9 }); murk(g, age, x, y, 0.4 + 0.7 * k); }
        else { for (let i = 0; i < 4; i++) { const q = (age * 2.4 + i / 4) % 1, w = i * 1.8 + 0.4; smoke(g, 0.7 * q, x + Math.cos(w) * 44 * (1 - q), y + Math.sin(w) * 36 * (1 - q), 0.6, { alpha: q * 0.8 }); } murk(g, age, x, y, 0.4 + 0.75 * k); }
      },
      fly({ show, h, g, age, k, floor, chest, a, start, reach }) {
        const c = Math.cos(a), s = Math.sin(a), q = Math.min(1, k);
        if (show.name === "sink") {
          // Drops into the floor, slips along it as a shadow with one eye, and jumps out at the foe's feet.
          const z = k < 0.2 ? chest * (1 - (k / 0.2) ** 2) : k > 0.8 ? chest * out((k - 0.8) / 0.2) : 0, low = k >= 0.2 && k <= 0.8;
          ink(g, "pool-s", (age * 2.5) % 1, floor.x, floor.y, { rotation: 0, scaleX: low ? 1.35 : 0.9, scaleY: low ? 1.2 : 0.8, tint: 0x3a1a5c, layer: "under" });
          if (low) { ghost(g, "lantern", (age * 3) % 1, floor.x, floor.y - 3, { scaleX: 0.8, scaleY: 0.5, layer: "under" }); if (step(h, "seam", Math.floor(age / 0.03))) { const { x, y } = floor; keep(h, 0.36, (t, w) => { ghost(w, "shadow-seam", t, x, y, { rotation: a, scaleX: 1.1, scaleY: 1.2 * (1 - t), layer: "under", alpha: 1 - t }); smoke(w, t, x, y - 4, 0.5); }); } }
          else murk(g, age, floor.x, floor.y - z, 1.05);
          if (k > 0.8 && !h.out) { h.out = true; const { x, y } = floor; keep(h, 0.34, (t, w) => smoke(w, t, x, y - 8, 1.3)); }
          return;
        }
        if (show.name === "behind") {
          // Gone on the way, and back from the far side.
          const puffAt = (x, y, size) => keep(h, 0.36, (t, w) => smoke(w, t, x, y, size));
          if (k < 0.36) { murk(g, age, floor.x, floor.y - chest, 1.05); shade(g, floor.x, floor.y, 14); return; }
          if (!h.left) { h.left = true; puffAt(floor.x, floor.y - chest + 8, 1.35); }
          const p = clamp((k - 0.52) / 0.48), beyond = (108) * (1 - p) + 10, x = start.x + c * (reach + 36 + beyond), y = start.y + s * (reach + 36 + beyond), z = mix(chest + 44, chest, ease(p));
          if (k < 0.52) { if (Math.floor(age * 40) % 2) ghost(g, "lantern", 0.3, x, y - z, { scale: 0.7, alpha: 0.7 }); return; }
          if (!h.back) { h.back = true; puffAt(x, y - z + 8, 1.35); }
          shade(g, x, y, 14); murk(g, age, x, y - z, 1.15); return;
        }
        // Three spirits on a winding way, the big one in front.
        const at = (t) => { const v = clamp(t), side = 40 * Math.sin(v * Math.PI * 2.6) * (1 - v) * show.side, up = chest + 24 * Math.sin(v * Math.PI * 2 + 0.6) * (1 - v); return { x: start.x + c * reach * v - s * side, y: start.y + s * reach * v + c * side * 0.72, z: up }; };
        for (const [i, size] of [[2, 0.62], [1, 0.8], [0, 1.35]]) { const v = q - i * 0.13; if (v < 0) continue; const p = at(v), n = at(v + 0.03), way = v > 0.96 ? a : Math.atan2(n.y - n.z - p.y + p.z, n.x - p.x); if (!i) shade(g, p.x, p.y, 15); ghost(g, "wraith", (age * 4 + i * 0.3) % 1, p.x, p.y - p.z, { rotation: way, scaleX: size, scaleY: Math.cos(way) < 0 ? -size : size }); }
        if (step(h, "mist", Math.floor(age / 0.03))) { const p = at(q - 0.05); keep(h, 0.4, (t, w) => smoke(w, t, p.x, p.y - p.z + 8, 0.7)); }
      },
      land(show, x, y) { live(0.55, (h, t, dt, g) => { ink(g, "pool-s", (h.age * 2) % 1, x, y, { scaleX: 1.3 * (1 - t), scaleY: 1.1 * (1 - t), tint: 0x3a1a5c, layer: "under" }); smoke(g, t, x, y - 6, 1.1); }); },
      blow(show, { x, y, floor, angle }) {
        const c = Math.cos(angle);
        if (show.name === "sink") live(0.6, (h, t, dt, g) => { ink(g, "pool-s", (h.age * 2) % 1, x, floor, { scaleX: 2.2 * Math.sin(Math.PI * clamp(t * 0.8 + 0.2)), scaleY: 1.5 * Math.sin(Math.PI * clamp(t * 0.8 + 0.2)), tint: 0x3a1a5c, layer: "under" }); for (let i = 0; i < 5; i++) { const q = clamp(t * 1.5 - i * 0.09); if (q > 0 && q < 1) smoke(g, q, x + (i - 2) * 15, floor - 14 - 70 * q, 1.05); } });
        else if (show.name === "behind") live(0.42, (h, t, dt, g) => { smoke(g, t, x, y + 12, 1.8); ghost(g, "talon", 0.3, x + c * 26 * (1 - out(t * 2)), y, { scaleX: c < 0 ? 1.7 : -1.7, scaleY: 1.7, alpha: 1 - t * t }); });
        // The spirit bites.
        else live(0.46, (h, t, dt, g) => { const shut = t < 0.32 ? 1.9 - 1.1 * out(t / 0.32) : 0.8 + 0.12 * Math.sin(t * 40) * (1 - t); ghost(g, "jaw", (h.age * 3) % 1, x, y, { scaleX: 1.9, scaleY: 1.9 * shut, alpha: clamp((1 - t) * 3) }); smoke(g, t, x, y + 14, 1.7); });
        live(0.24, (h, t, dt, g) => g.part?.("motion-ink", "hit-spark", t, x, y, { scale: 1.5, tint: 0xe3b7ff, alpha: 1 - t * t }));
      }
    },

    "pb-016": {
      hold({ show, g, age, u, body, c, s }) {
        const k = ease(u + 1), H = body.height;
        for (let i = 0; i < 6; i++) { const w = age * 5 + i * TAU / 6, r = 46 - 14 * k, depth = Math.sin(w); ice(g, "snow-star", (age * 2 + i * 0.17) % 1, body.x + Math.cos(w) * r, body.y - H * (0.2 + 0.6 * k) + depth * r * 0.42, { scale: 0.5 + 0.35 * k, layer: depth < 0 ? "under" : "top" }); }
        if (show.name === "snowball") heap(g, body.x + c * 8, body.y + s * 6 - H * 1.3 - 26 * k, 18 + 54 * k, 14 + 40 * k, { age, roll: 1 });
        else if (show.name === "slide") { heap(g, body.x - c * 30, body.y - s * 22 - 6, 40 + 50 * k, 12 + 44 * k, { age, roll: k, layer: "under" }); heap(g, body.x + c * 10, body.y + s * 8 + 8, 30 + 34 * k, 8 + 12 * k, { age, seed: 2, roll: k }); }
        else ice(g, "frost-crack", 0.5 * k, body.x, body.y, { scale: 1 + 1.6 * k, layer: "under" });
      },
      whole({ show, rec, h, g, age, foe }) {
        const at = rec.spot ?? foe, from = rec.from, T = 0.34, q = clamp(age / T), after = age - T, c = Math.cos(rec.angle), s = Math.sin(rec.angle);
        if (after > 0.7) { h.over = true; return; }
        const sink = after < 0.25 ? 1 : 1 - ease((after - 0.25) / 0.45), fade = clamp((0.7 - after) * 4);
        if (show.name === "slide") {
          // It starts behind the caster, runs past it and is higher than the foe when it breaks over it.
          const front = ease(q * 0.98 + 0.02), big = mix(0.62, 1.15, front), run = Math.hypot(at.x - from.x, at.y - from.y), fx = mix(from.x, at.x + c * 6, front), fy = mix(from.y, at.y + s * 6, front), moving = after <= 0 ? 1 : 0;
          if (after <= 0) for (const [back, side, size] of [[58, 0, 0.72], [34, -26, 0.8], [34, 26, 0.8]]) if (front * run > back * 0.5) heap(g, fx - c * back * big - s * side * big, fy - s * back * big + c * side * big * 0.62, 104 * big * size, 62 * big * size, { age, seed: back + side, roll: 1, layer: side * c > 0 ? "top" : "under" });
          heap(g, fx, fy + 10, (after > 0 ? 138 : 122) * big, (after > 0 ? 58 * sink : 92) * big, { age: moving ? age : 0, seed: 1, roll: moving, alpha: fade });
          if (moving) for (let i = 0; i < 5; i++) { const w = age * 13 + i * 1.7, side = (i - 2) * 24 * big; ice(g, "hail-core", (age * 3 + i * 0.2) % 1, fx - s * side + c * (30 + 8 * Math.sin(w)), fy + c * side * 0.62 - 12 - 40 * big * Math.abs(Math.sin(w)), { rotation: w, scale: 0.44 * big }); }
          if (moving && step(h, "spray", Math.floor(age / 0.03))) { const x = fx - c * 50, y = fy - s * 50, n = h.spray; keep(h, 0.42, (t, w) => ink(w, "puff-m", t, x - s * (scatter(n) - 0.5) * 90, y + c * (scatter(n) - 0.5) * 60 - 46 * t, { scale: 1.6, tint: WHITE, alpha: 0.9 * (1 - t) })); }
        } else if (show.name === "snowball") {
          const z = mix(250, 46, q * q), size = mix(0.8, 1.35, q), x = mix(at.x - c * 120, at.x, q), y = mix(at.y - s * 90, at.y, q);
          if (after <= 0) {
            shade(g, at.x, at.y, 16 + 36 * q, 0.12 + 0.24 * q);
            for (let i = 0; i < 9; i++) { const w = i * 2.4 + age * 10, r = i ? (i < 4 ? 19 : 31) * size : 0, blue = Math.sin(w) > 0.35 && i > 3; ink(g, i % 2 ? "puff-m" : "puff-m-b", 0.42, x + Math.cos(w) * r, y - z + Math.sin(w) * r, { scale: size * 1.35, tint: blue ? BLUE : WHITE }); }
            for (let i = 0; i < 4; i++) { const w = i * 1.57 + age * 12; ice(g, "hail-core", (age * 3 + i * 0.2) % 1, x + Math.cos(w) * 24 * size, y - z + Math.sin(w) * 24 * size, { rotation: w, scale: 0.4 * size }); }
            if (step(h, "shed", Math.floor(age / 0.03))) { const px = x, py = y - z; keep(h, 0.34, (t, w) => ink(w, "puff-m", t, px, py - 14, { scale: 1.6, tint: WHITE, alpha: 0.9 * (1 - t) })); }
          } else for (let i = 0; i < 7; i++) { const w = i * TAU / 7 + 0.4, r = 34 + 44 * out(after / 0.2); heap(g, at.x + Math.cos(w) * r, at.y + Math.sin(w) * r * 0.42 + 6, 46, 22 * sink, { seed: i, alpha: fade, layer: Math.sin(w) < 0 ? "under" : "top" }); }
        } else {
          // Two banks rise left and right of the foe, lean over it and slam together.
          const rise = out(age / 0.2), shut = after > 0 ? 1 : clamp((age - 0.2) / 0.14) ** 2, gap = mix(112, 30, shut), tall = 96 * rise * (after > 0 ? 0.45 + 0.55 * sink : 1);
          for (const side of [-1, 1]) {
            for (let i = 0; i < 3; i++) ice(g, "ice-pillar", 0.45, at.x + side * (gap + 34 - i * 22), at.y + 2 + i * 3, { scaleX: -side * (1.1 + 0.2 * i), scaleY: Math.max(0.05, (1.9 - 0.45 * i) * tall / 96), rotation: -side * (0.16 + 0.2 * i), alpha: fade, layer: i ? "top" : "under" });
            heap(g, at.x + side * (gap + 12), at.y + 8, 84, tall * 0.8, { age, seed: side + 2, roll: after > 0 ? 0 : 0.5, alpha: fade });
          }
          if (after <= 0 && step(h, "spray", Math.floor(age / 0.04))) { const wide = gap; keep(h, 0.36, (t, w) => { for (const side of [-1, 1]) ink(w, "puff-m", t, at.x + side * (wide + 40), at.y - 4, { scale: 1.3, tint: WHITE, alpha: 1 - t }); }); }
        }
      },
      blow(show, { x, y, floor }) {
        if (show.name === "jaws") live(0.75, (h, t, dt, g) => { ice(g, "ice-pillar", 0.2 + 0.75 * t, x, floor + 2, { scale: 2.2 }); ice(g, "ice-shards", t, x, floor - 20, { scale: 2.3 }); ice(g, "frost-crack", t, x, floor, { scale: 2.6, layer: "under" }); });
        else if (show.name === "snowball") { live(0.5, (h, t, dt, g) => { ice(g, "ice-shards", t, x, floor - 10, { scale: 2.6 }); ink(g, "ring", t, x, floor, { scale: 0.4 + 0.7 * out(t), tint: 0xdff1ff, alpha: 1 - t * t, layer: "under" }); for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + 0.3, r = 90 * out(t); ink(g, "puff-m", 0.2 + 0.7 * t, x + Math.cos(w) * r, floor + Math.sin(w) * r * 0.42 - 36 * Math.sin(Math.PI * t) * scatter(i), { scale: 1.7 * (1 - t * 0.4), tint: 0xe9f6ff, alpha: 1 - t * t }); } }); flakes(x, floor - 20, 9, 90); }
        else { live(0.42, (h, t, dt, g) => { for (let i = 0; i < 7; i++) { const n = (i - 3) * 17; ink(g, "puff-m", 0.15 + 0.8 * t, x + n * (1 + t), floor - 20 - (60 - Math.abs(n) * 0.6) * out(t), { scale: 1.9, tint: 0xe9f6ff, alpha: 1 - t * t }); } }); flakes(x, floor - 34, 7, 70, 0.8); }
        live(0.24, (h, t, dt, g) => ice(g, "ice-impact", t, x, y, { scale: 2.6 }));
      }
    },

    "pb-308": {
      hold({ show, g, age, u, body, c, s }) {
        const k = u + 1, H = body.height, x = body.x, y = body.y - H * 0.45;
        g.part?.("kit-bolt", "spark-ring-loop", (age * 3) % 1, x, body.y, { scaleX: 0.5 + 0.5 * k, scaleY: 0.4 + 0.5 * k, tint: 0xffd65a, layer: "under" });
        for (let i = 0; i < 3; i++) if ((age * 6 + i * 0.33) % 1 < 0.3 + 0.3 * k) { const w = i * 2.1 + Math.floor(age * 6) * 1.3; bolt(g, age + i, { x: x + Math.cos(w) * 66, y: body.y + Math.sin(w) * 22 - (i === 2 ? 90 : 0) }, { x, y }, 0.5 + 0.3 * k, { gold: i !== 1 }); }
        if (show.name === "thunder") g.part?.("arc-contact", "lance-head", (age * 3) % 1, x + c * 34 * k, y + s * 26 * k, { rotation: Math.atan2(s, c), scale: 0.5 + 1.5 * ease(k) });
        else if (show.name === "strike") { const up = clamp((u + 0.3) / 0.3); if (up > 0.35) { g.part?.("kit-bolt", "strike-loop", (age * 4) % 1, x, body.y, { scaleX: 1.1, scaleY: 1.7, tint: 0xffe07a, alpha: up }); g.part?.("kit-bolt", "strike-loop-shine", (age * 4) % 1, x, body.y, { scaleX: 1.1, scaleY: 1.7, alpha: up }); } }
        else for (const way of [0, Math.PI]) g.part?.("arc-contact", "coil-wake", (age * 4) % 1, x + Math.cos(age * 14 + way) * 30, y + Math.sin(age * 14 + way) * 22, { rotation: age * 14 + way + 1.57, scale: 0.8 + 0.5 * k });
      },
      whole({ show, rec, h, g, age, foe, angle }) {
        const c = Math.cos(angle), s = Math.sin(angle), T = show.dash ?? 0.2, way = Math.max(20, show.far - 58), H = show.tall ?? 72, up = H * 0.45, struck = show.landed != null || rec.hits > 0 || age > T * 1.7;
        if (struck) { h.end ??= age; h.stop ??= Math.min(age / T, 1.7); }
        const run = h.stop ?? age / T, at = (r, side = 0) => ({ x: rec.from.x + c * way * r - s * side, y: rec.from.y + s * way * r + c * side * 0.72 });
        const rest = h.end == null ? 0 : age - h.end;
        if (rest > (show.name === "thunder" ? 0.5 : 0.3)) { h.over = true; return; }
        if (show.name === "zigzag") {
          // The lightning it leaves is the way it took.
          const fade = 1 - rest / 0.3, corners = ZIG.filter(([r]) => r < run).map(([r, side]) => at(r, side * ZIG_WIDE * show.side)), now = at(Math.min(run, 1), zig(Math.min(1, run)) * ZIG_WIDE * show.side); corners.push(now);
          for (let i = 1; i < corners.length; i++) { const a = corners[i - 1], b = corners[i]; bolt(g, age + i, { x: a.x, y: a.y - up }, { x: b.x, y: b.y - up }, 1.25 * fade + 0.1, { gold: true, alpha: fade }); bolt(g, age + i + 3, { x: a.x, y: a.y - up + 5 }, { x: b.x, y: b.y - up - 3 }, 0.6 * fade + 0.1, { alpha: fade }); }
          if (corners.length > (h.turns ?? 1)) { const p = corners.at(-2); if (h.turns) keep(h, 0.3, (t, w) => { w.part?.("arc-contact", "contact-splinters", t, p.x, p.y - up, { scale: 2.3, alpha: 1 - t * t }); w.part?.("kit-bolt", "spark-ring-loop", t, p.x, p.y, { scaleX: 0.5 + 0.5 * t, scaleY: 0.4 + 0.4 * t, tint: 0xffd65a, alpha: 1 - t, layer: "under" }); }); h.turns = corners.length; }
          if (!rest) { shade(g, now.x, now.y, 18); g.part?.("arc-contact", "charge-flecks", (age * 6) % 1, now.x, now.y - up, { scale: 1.9 }); }
        } else if (show.name === "strike") {
          // It went up as lightning and comes down as lightning.
          if (!rest) { for (let i = 0; i < 3; i++) { const p = ((age * 7 + i / 3) % 1); g.part?.("kit-bolt", "spark-ring-loop", (age * 3 + i * 0.3) % 1, foe.x, foe.y, { scaleX: 1.4 - p, scaleY: 1.2 - 0.9 * p, tint: 0xffd65a, alpha: p, layer: "under" }); } if (run > 0.55) bolt(g, age, { x: foe.x + 10, y: foe.y - 230 }, { x: foe.x, y: foe.y - 230 + 200 * (run - 0.55) / 0.45 }, 1.1, { gold: true }); }
          else if (rec.hits) { const p = (age * 4) % 1, fade = clamp((0.3 - rest) * 8), o = { scaleX: 1.5, scaleY: 1.85, alpha: fade }; g.part?.("kit-bolt", "strike-loop", p, foe.x, foe.y, { ...o, tint: 0xffe07a }); g.part?.("kit-bolt", "strike-loop-shine", p, foe.x, foe.y, o); for (const side of [-1, 1]) bolt(g, age + side, { x: foe.x, y: foe.y - 4 }, { x: foe.x + side * (40 + 90 * out(rest / 0.2)), y: foe.y + side * 8 }, 0.7, { gold: true, alpha: fade }); }
        } else {
          // A straight charge, and the thunder that follows it down its own path.
          const p = at(run);
          if (!rest) { shade(g, p.x, p.y, 20); for (let i = 5; i > 0; i--) g.part?.("arc-contact", "coil-wake", (age * 5 + i * 0.2) % 1, p.x - c * (14 + i * 25), p.y - s * (14 + i * 25) - up, { rotation: angle, scaleX: 1.2, scaleY: 1.9 - i * 0.22, alpha: 1 - i * 0.14 }); g.part?.("arc-contact", "lance-head", (age * 4) % 1, p.x + c * 24, p.y + s * 24 - up, { rotation: angle, scale: 2.4 }); }
          for (let i = 0; i < 5; i++) { const born = 0.09 + i * 0.075, q = (age - born) / 0.2; if (q <= 0 || q >= 1 || (i + 0.4) / 5 > run) continue; const b = at((i + 0.4) / 5, (i % 2 ? 1 : -1) * 16), o = { scaleX: 0.85, scaleY: 1.15, alpha: clamp((1 - q) * 3) }; g.part?.("kit-bolt", "strike-loop", (q + i * 0.3) % 1, b.x, b.y, { ...o, tint: i % 2 ? 0x9fe6ff : 0xffe07a }); g.part?.("kit-bolt", "strike-loop-shine", (q + i * 0.3) % 1, b.x, b.y, o); }
        }
      },
      blow(show, { x, y, floor, count }) { if (count === 1) live(0.34, (h, t, dt, g) => { g.part?.("arc-contact", "contact-splinters", t, x, y, { scale: 3.6, alpha: 1 - t * t }); g.part?.("kit-bolt", "spark-ring-loop", (h.age * 3) % 1, x, floor, { scaleX: 0.6 + 1.3 * out(t), scaleY: 0.5 + 1.1 * out(t), tint: 0xffd65a, alpha: 1 - t * t, layer: "under" }); }); }
    }
  };
}
