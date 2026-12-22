// Drawn pixel parts behind the painters many PB moves share: dust, chips, drops, sparks, flashes, ground rings,
// impact stars, orbs, pools, craters and ground marks.
//
// Owner 2026-12-22: 「把那123招和77招都補成像素特效」. The moves keep their own scripts, timing and body motion. Only the
// brush changes: a painter first asks for the drawn part and keeps its old geometry for a page whose pack is missing.
//
// The pack is a grey ramp, tinted per move. A radius picks the frame drawn for that size (`ring`, `burst`, `orb`), so
// pixels stay the same size on screen instead of being stretched.
export const SHARED_INK_PACK = "shared-ink";

const RING = [16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 104, 112, 120];
const BURST = [10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 70, 76];
const ORB = [6, 9, 13, 16, 20, 23, 27, 30];
const POOLS = [["pool-s", 28], ["pool", 46], ["pool-l", 67]];
const CRATERS = [["crater-s", 28], ["crater", 50]];
// Growing frames of the three dust sizes, by drawn half width: a puff of any radius has a frame of about its size.
const PUFFS = [["puff-s", 1, 4], ["puff-s", 2, 6.5], ["puff-s", 3, 7.5], ["puff-m", 1, 11.5], ["puff-m", 2, 15.5], ["puff-m", 3, 18.5],
  ["puff-l", 1, 20], ["puff-l", 2, 29], ["puff-l", 3, 36]];
const STREAKS = [[5, 20], [0, 22], [4, 32], [1, 34], [3, 41], [2, 42]];
const FRAMES = { "puff-s": 8, "puff-m": 8, "puff-l": 8 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const nearest = (list, value, of = (row) => row) => {
  let best = 0;
  for (let i = 1; i < list.length; i++) if (Math.abs(of(list[i]) - value) < Math.abs(of(list[best]) - value)) best = i;
  return best;
};
const cell = (index, count) => (index + 0.5) / count;
/** Lift a colour towards white: the ramp's top tone is the tint itself, so the light side needs a lighter tint. */
export function liftTint(hex, lift = 0.24) {
  const up = (c) => Math.round(c + (255 - c) * lift);
  return (up((hex >> 16) & 255) << 16) | (up((hex >> 8) & 255) << 8) | up(hex & 255);
}

/** `draw`, `ready` come from the part library; `under` and `top` list the Graphics (raw and pixel-brushed) of each side
 *  of the fighters, so a painter that is handed a Graphics lands its part on the same side. */
export function createPbSharedInk({ draw, ready, under = [], top = [] }) {
  const sides = new Map();
  for (const g of under) if (g) sides.set(g, "under");
  for (const g of top) if (g) sides.set(g, "top");
  let clock = 0, serial = 0;
  const on = () => ready(SHARED_INK_PACK);
  const put = (g, clip, phase, x, y, options) => draw(SHARED_INK_PACK, clip, phase, Math.round(x), Math.round(y), { layer: sides.get(g) ?? "top", ...options });
  const has = (g, alpha) => sides.has(g) && on() && alpha > 0.02;

  function puff(g, x, y, radius, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    const [clip, frame] = PUFFS[nearest(PUFFS, radius, (row) => row[2])];
    // A cloud goes by breaking up, frame by frame. Only its last frames also turn clear.
    const late = alpha < 0.62 ? Math.min(3, Math.ceil((0.62 - alpha) * 6)) : 0;
    const biggest = frame === 3 ? late : 0;
    return put(g, clip, cell(frame + biggest, FRAMES[clip]), x, y, { tint: liftTint(hex), alpha: Math.min(1, alpha * 1.5) });
  }
  function ring(g, x, y, radius, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    if (radius < 10) return true;
    const i = nearest(RING, radius);
    return put(g, "ring", cell(i, RING.length), x, y, { tint: liftTint(hex, 0.16), alpha, scale: radius > 126 ? radius / 120 : 1 });
  }
  function burst(g, x, y, radius, hex, alpha = 1, seed = 0) {
    if (!has(g, alpha)) return false;
    if (radius < 5) return put(g, "mote", 0.5, x, y, { tint: hex, alpha });
    // A blow of any size has a solid heart. It goes by breaking into its rays, not by turning clear.
    if (radius >= 13) return put(g, "hit", cell(alpha > 0.68 ? 0 : alpha > 0.5 ? 1 : alpha > 0.34 ? 2 : alpha > 0.18 ? 3 : 4, 8), x, y, { tint: liftTint(hex, 0.1), alpha: Math.min(1, alpha * 1.6), flip: Math.floor(seed) % 2 ? -1 : 1, scale: clamp(radius / 31, 0.55, 2.2) });
    return rays(g, x, y, radius, hex, alpha, seed);
  }
  /** Thin rays thrown out round a blast. */
  function rays(g, x, y, radius, hex, alpha = 1, seed = 0) {
    if (!has(g, alpha)) return false;
    const i = nearest(BURST, radius);
    return put(g, "burst", cell(i, BURST.length), x, y, { tint: liftTint(hex, 0.1), alpha, flip: Math.floor(seed) % 2 ? -1 : 1, scale: radius > 84 ? radius / 76 : 1 });
  }
  // A tint can only darken, so a wet or glassy part has its white gleam as a second drawing on top.
  const lit = (g, clip, phase, x, y, options) => put(g, clip, phase, x, y, options) && (put(g, clip + "-shine", phase, x, y, { ...options, tint: 0xffffff }), true);
  function orb(g, x, y, radius, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    return lit(g, "orb", cell(nearest(ORB, radius), ORB.length), x, y, { tint: liftTint(hex, 0.06), alpha, scale: radius > 33 ? radius / 30 : 1 });
  }
  function pool(g, x, y, radius, hex, alpha = 1, seed = 0) {
    if (!has(g, alpha)) return false;
    const [clip, half] = POOLS[nearest(POOLS, radius, (row) => row[1])];
    return lit(g, clip, (clock * 0.9 + seed * 0.37) % 1, x, y, { tint: liftTint(hex, 0.06), alpha, scale: clamp(radius / half, 0.8, 1.6), flip: Math.floor(seed) % 2 ? -1 : 1 });
  }
  function crater(g, x, y, radius, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    const [clip, half] = CRATERS[nearest(CRATERS, radius, (row) => row[1])];
    return put(g, clip, 0.5, x, y, { tint: liftTint(hex, 0.12), alpha, scale: clamp(radius / half, 0.8, 1.4) });
  }
  function star(g, x, y, radius, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    if (radius > 9) return burst(g, x, y, radius, hex, alpha);
    return put(g, "twinkle", cell(radius < 3 ? 1 : 2 + Math.floor(clock * 9 + x * 0.02) % 3, 7), x, y, { tint: hex, alpha });
  }

  /** A stone spike standing on (x, baseY). */
  function spire(g, x, baseY, w, h, lean = 0, alpha = 1) {
    if (!has(g, alpha)) return false;
    return put(g, "spire-s", 0.5, x, baseY + 2, { tint: 0xffe6bc, alpha, scaleX: clamp((w + 8) / 26, 0.6, 1.6), scaleY: clamp(h / 35, 0.3, 3), rotation: Math.atan2(lean, h) * 0.6 });
  }
  /** An ice crystal from its foot (x, y) to its tip. Splinters of a few pixels are loose chips. */
  function shard(g, x, y, h, lean, alpha = 1) {
    if (!has(g, alpha)) return false;
    if (h < 15) return put(g, h < 9 ? "chip-a" : "chip-b", ((Math.abs(x * 7 + lean) | 0) % 8 + 0.5) / 8, x, y - h / 2, { tint: 0xc4efff, alpha });
    return put(g, "ice", 0.4, x + lean / 2, y - h / 2, { alpha, rotation: Math.atan2(-h, lean), scale: clamp(h / 62, 0.4, 1.5) });
  }
  function dart(g, x, y, angle, length, alpha = 1) {
    if (!has(g, alpha) || length < 9) return false;
    return put(g, "ice", (clock * 3) % 1, x, y, { alpha, rotation: angle, scale: clamp(length * 2 / 71, 0.4, 1.5) });
  }
  /** A crown of water thrown up round (x, y), `w` wide and `h` high. */
  function crown(g, x, y, w, h, alpha = 1) {
    if (!has(g, alpha)) return false;
    // drops, splash, twin curls, one breaking wave, full spout: the height the move asks for picks the drawing
    const frame = h < 22 ? 0 : h < 40 ? 1 : h < 58 ? 2 : h < 74 ? 3 : 4;
    return put(g, "crown", (frame + 0.5) / 5, x, y, { alpha, scale: clamp((w / 84 + Math.max(h, 40) / 62) / 2, 0.6, 1.9) });
  }

  /** A curved blade `tall` high, bulging towards `dir`. */
  function crescent(g, x, y, tall, dir, hex, alpha = 1) {
    if (!has(g, alpha)) return false;
    return put(g, "arc", 0.5, x + dir * tall * 0.14, y, { tint: liftTint(hex, 0.3), alpha, flip: dir < 0 ? -1 : 1, scale: clamp(tall / 59, 0.5, 2.2) });
  }
  /** One tongue of fire standing on (x, baseY). The drawing has its own yellow heart, so a painter's inner tongue is left out. */
  function flame(g, x, baseY, height, hex, alpha = 1, lean = 0) {
    if (!has(g, alpha)) return false;
    if (((hex >> 8) & 255) > 190) return true;
    const cold = (hex & 255) > ((hex >> 8) & 255) + 8;
    return put(g, "flame", (clock * 2.2 + Math.abs(x) * 0.037) % 1, x, baseY, { tint: cold ? 0xff7a92 : 0xffffff, alpha, scale: clamp(height / 40, 0.35, 1.8), rotation: Math.PI / 2 + Math.atan2(lean, height) });
  }
  /** A thorny vine (`vine`, green) or a woody one (`bine`) laid along the points of a line, tail to tip. */
  function limb(g, points, scale, { wood = false, alpha = 1 } = {}) {
    if (!has(g, alpha) || points.length < 2) return false;
    const at = [0];
    for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const total = at.at(-1), width = 66 * scale, step = width * 0.7;
    if (total < 6) return true;
    // A line shorter than one drawing takes a shortened one; a longer one is laid from its root, the last piece ending at the tip.
    const starts = [];
    for (let d = width / 2; d < total - width / 2; d += step) starts.push(d);
    starts.push(Math.max(total / 2, total - width / 2));
    const point = (d) => {
      let i = 1; while (i < at.length - 1 && at[i] < d) i++;
      const u = clamp((d - at[i - 1]) / Math.max(0.01, at[i] - at[i - 1]), 0, 1);
      return [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * u, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * u];
    };
    const reach = Math.min(width, total) * 0.32;
    let drawn = false;
    starts.forEach((d, i) => {
      const [ax, ay] = point(Math.max(0, d - reach)), [bx, by] = point(Math.min(total, d + reach)), [x, y] = point(d);
      drawn = put(g, wood ? "bine" : "vine", 0.5, x, y, { alpha, tint: wood ? 0xd2b496 : 0xffffff, rotation: Math.atan2(by - ay, bx - ax), scaleX: Math.min(scale, total / 66), scaleY: i % 2 ? -scale : scale }) || drawn;
    });
    return drawn;
  }

  /** A circle or ellipse a move draws for itself. Returns false for the ones that are not a glow, ball, ring or pool:
   *  dots of a few pixels, dark shadows and upright outlines keep their stepped edge. */
  function oval(g, line, x, y, rx, ry, hex, alpha = 1) {
    if (!has(g, alpha) || rx < 5) return false;
    const flat = ry / rx, light = Math.max((hex >> 16) & 255, (hex >> 8) & 255, hex & 255);
    if (line) return flat > 0.26 && flat < 0.6 && rx >= 13 ? ring(g, x, y, rx, hex, alpha) : false;
    if (flat < 0.24 || light < 84) return false;
    if (flat < 0.62) return rx >= 14 ? pool(g, x, y, rx, hex, alpha, Math.floor(rx)) : false;
    const r = (rx + ry) / 2;
    if (alpha >= 0.6) return r <= 40 ? orb(g, x, y, r, hex, alpha) : burst(g, x, y, r, hex, alpha);
    // A pale disc laid over a body was a stand-in for light: small rays that turn over, clear of the body's middle.
    if (r < 11) return put(g, "twinkle", cell(2 + Math.floor(clock * 9) % 3, 7), x, y, { tint: liftTint(hex), alpha: Math.min(1, alpha * 2) });
    return put(g, "flash-m", cell(2 + Math.floor(clock * 12 + r) % 3, 8), x, y, { tint: liftTint(hex, 0.2), alpha: Math.min(1, alpha * 1.8), scale: clamp(r / 29, 0.6, 2.2) });
  }
  /** The cloud blast several move shapes share: a hot heart, smoke that rolls out and rays at its rim. */
  function blast(g, over, h, t, radius, hex, hot, main) {
    if (!has(g, 1)) return false;
    const fade = 1 - t * t;
    rays(g, h.x, h.y + 2, Math.max(12, radius), hex, fade, h.seed);
    for (let c = 0; c < 6; c++) {
      const a = (c / 6) * Math.PI * 2 + h.seed * 1.7, far = radius * (0.34 + 0.2 * Math.abs(Math.sin(h.seed + c * 3.3)));
      puff(g, h.x + Math.cos(a) * far, h.y + Math.sin(a) * far * 0.56 - t * 14, clamp(h.radius * 0.13, 7, 17) * (1.1 - t * 0.4), c % 2 ? hex : hot, fade);
    }
    if (t < 0.48) burst(over ?? g, h.x, h.y, clamp(radius * 0.7, 15, 58), main, 1 - t / 0.6, h.seed);
    return true;
  }

  /** One particle of the effect layer. `g` is its Graphics, `hex` its colour now, `size` its size now. */
  function particle(g, p, x, y, hex, alpha, size) {
    if (!has(g, alpha)) return false;
    const age = clamp(p.age / p.life, 0, 0.999), id = p.inkId ??= serial++;
    if (p.shape === "pxpuff") {
      const [clip] = PUFFS[nearest(PUFFS.filter((row) => row[1] === 3), Math.max(p.size, p.size1), (row) => row[2]) * 3 + 2];
      return put(g, id % 2 ? clip : clip + "-b", 0.12 + age * 0.88, x, y, { tint: liftTint(hex), alpha: Math.min(1, alpha * 1.8) });
    }
    if (p.shape === "px") {
      const red = (hex >> 16) & 255, blue = hex & 255;
      if (p.add) return put(g, size > 5 ? "spark" : "mote", age, x, y, { tint: liftTint(hex, 0.12), alpha, flip: p.vx < 0 ? -1 : 1 });
      if (blue > red + 40 || (blue > 200 && p.gravity > 0)) return put(g, "drop", age, x, y, { tint: liftTint(hex, 0.12), alpha });
      if (size < 3) return put(g, "mote", 0.5, x, y, { tint: hex, alpha });
      const moving = Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vz) > 8;
      return put(g, size < 4.6 ? "chip-a" : size < 7 ? "chip-b" : "chip-c", ((moving ? p.age * 2.4 : 0) + id * 0.375) % 1, x, y, { tint: liftTint(hex), alpha });
    }
    if (p.shape === "pxball") return orb(g, x, y, size, hex, alpha);
    if (p.shape === "star") return star(g, x, y, Math.max(size, p.size * 0.6), hex, alpha);
    if (p.shape === "streak") {
      const speed = Math.hypot(p.vx, p.vy - p.vz) || 1, c = p.vx / speed, s = (p.vy - p.vz) / speed;
      const long = Math.max(size * 1.8, Math.min(54, speed * 0.048 * p.stretch)), [frame, length] = STREAKS[nearest(STREAKS, long * 1.42, (row) => row[1])];
      return put(g, "streak", cell(frame, 6), x + c * long * 0.42, y + s * long * 0.42, { rotation: Math.atan2(s, c), tint: liftTint(hex, 0.12), alpha, scaleX: clamp(long * 1.42 / length, 0.7, 1.7), scaleY: size > 9 ? 2 : 1 });
    }
    if (p.shape === "glow") {
      const reach = Math.max(p.size, p.size1) * 1.5;
      if (reach < 13) return put(g, "twinkle", age, x, y, { tint: liftTint(hex, 0.2), alpha });
      return put(g, reach < 42 ? "flash-m" : "flash-l", age, x, y, { tint: liftTint(hex, 0.2), alpha: Math.min(1, alpha * 1.4), flip: id % 2 ? -1 : 1 });
    }
    return false;
  }
  /** A mark left on the ground: cracks, frost, or a scorch with loose chips for the other elements. */
  function decal(g, d, alpha) {
    if (!has(g, alpha)) return false;
    const grow = clamp(d.age / 0.16, 0, 0.999), flip = Math.floor(d.seed) % 2 ? -1 : 1;
    if (d.kind === "crack") return put(g, "crack", grow, d.x, d.y, { alpha: Math.min(1, alpha * 1.8), flip, scale: clamp(d.radius / 30, 0.8, 1.6) });
    if (d.kind === "frost") return put(g, "frost", grow, d.x, d.y, { alpha: Math.min(1, alpha * 1.8), flip, scale: clamp(d.radius / 14, 1, 2) });
    if (d.pal === "water") return pool(g, d.x, d.y, d.radius * 0.8, 0x2e78ac, alpha, d.seed);
    if (d.pal === "poison") return pool(g, d.x, d.y, d.radius * 0.8, 0x7a35a0, alpha, d.seed);
    return put(g, "scorch", cell(d.pal === "fire" || d.pal === "sun" ? (d.age < 0.7 ? 0 : 1) : 2, 3), d.x, d.y, { alpha: Math.min(1, alpha * 1.6), flip, scale: clamp(d.radius / 17, 1, 2) });
  }
  return Object.freeze({ on, puff, ring, burst, rays, orb, oval, blast, pool, crater, star, spire, shard, dart, crown, crescent, flame, limb, particle, decal, tick(dt) { clock += dt; } });
}
