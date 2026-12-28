// The four beats every beam, water column and breath of fire is told in (Owner 2026-12-29: 「蓄力、爆發、持續、消散」).
// A move keeps its own picture; this lays the beats round it: energy drawn in to the caster, a wave of air thrown back
// by the recoil, fronts of pressure running along the stream to the foe, and embers left hanging on its line when it is over.
// Drawing only, from parts every match has loaded (shared-ink): contact, range, time and damage stay the arena's.
const TAU = Math.PI * 2, PACK = "shared-ink";
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
/** `hot`: the light near the core. `tint`: the shell. `w`: how thick the stream is. `mote`: what it leaves in the air.
 *  `lift`: how the remains drift (px/s, up). `orb`: the move's own wind-up has no light in the hand, so one grows here.
 *  `rings`: pressure runs along the stream (light and force; water and fire have a current of their own).
 *  `up`: how far above the waist the stream leaves the body. */
const row = (tint, hot, w, mote, lift, extra) => Object.freeze({ tint, hot, w, mote, lift, orb: 0, rings: 1, up: 0, ...extra });
const WATER = (w, extra) => row(0x54c8ea, 0xd8fbff, w, "drop", -46, { rings: 0, ...extra }), FIRE = (w, extra) => row(0xff8a3a, 0xffe08a, w, "mote", 58, { rings: 0, ...extra });
const STEEL = (w) => row(0xb9cbe0, 0xffffff, w, "spark", 34), ICE = (w, extra) => row(0x9fe6ff, 0xffffff, w, "twinkle", -18, extra);
export const BEAM_DRESS = Object.freeze({
  "pb-061": FIRE(1), "pb-065": FIRE(1.5, { orb: 1 }), "pb-066": FIRE(1.2), "pb-100": FIRE(1, { orb: 1 }),
  "pb-102": STEEL(1), "pb-107": row(0x8fd0ff, 0xffffff, 1.1, "mote", 40), "pb-113": ICE(1.1),
  "pb-114": row(0xb77bff, 0xf0dcff, 1, "twinkle", 30, { up: 80 }), "pb-138": WATER(1.5), "pb-139": WATER(1.3),
  "pb-140": row(0x9fc4ff, 0xffffff, 1.4, "mote", 46, { orb: 1 }), "pb-143": ICE(1.5, { orb: 1 }), "pb-146": ICE(.8),
  "pb-182": row(0xcdb8ff, 0xffffff, 1.2, "twinkle", 26, { up: 76 }), "pb-241": WATER(1.1), "pb-265": WATER(.7),
  "pb-266": row(0xc8f060, 0xfffcd0, 1.5, "mote", 44), "pb-276": STEEL(1.6), "pb-293": row(0xff9ac8, 0xffffff, 1.3, "twinkle", 40, { orb: 1 }),
  "pb-309": WATER(1), "pb-310": WATER(1.1), "pb-317": row(0xffe45a, 0xffffff, .9, "spark", 30, { orb: 1 })
});

// A front of pressure stands across its way and bulges the way it goes: the solid crescent, which still reads at phone size.
const front = (g, x, y, angle, size, tint, alpha) => g.part?.(PACK, "arc", 0, x, y, { rotation: angle, scaleX: size, scaleY: size, tint, alpha });

/** Fronts of pressure along the stream while it lasts, and its embers afterwards. `line()` -> { from, to } as it is drawn on
 *  this frame, or null once the stream has ended. */
export function followStream(live, look, line, seconds) {
  let last = null, over = null;
  live(seconds + .6, (h, t, dt, g) => {
    const now = over === null && h.age < seconds ? line() : null;
    if (now) last = now;
    else if (over === null) { if (!last) { if (h.age > seconds) h.age = h.life; return; } over = h.age; }
    const { from, to } = last, dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
    if (length < 30) { if (over !== null) h.age = h.life; return; }
    const angle = Math.atan2(dy, dx), ux = dx / length, uy = dy / length;
    if (over === null) {
      const count = look.rings ? Math.min(4, 1 + Math.floor(length / 95)) : 0;
      for (let i = 0; i < count; i++) {
        const q = (h.age * 760 / length + i / count) % 1;
        if (q > .06 && q < .94) front(g, from.x + dx * q, from.y + dy * q, angle, (.3 + .12 * q) * look.w, i % 2 ? look.tint : look.hot, .92);
      }
      return;
    }
    const u = (h.age - over) / .6;
    if (u >= 1) { h.age = h.life; return; }
    // The core is gone; its light breaks into pieces along the line, drifts, and goes out from the caster's end.
    for (let i = 0; i < 12; i++) {
      const q = (i + .5) / 12, own = clamp(u * 1.5 - q * .5), side = (i % 2 ? 1 : -1) * (4 + (i * 7) % 11) * look.w;
      if (own >= 1) continue;
      g.part?.(PACK, i % 4 ? look.mote : "twinkle", own, from.x + dx * q - uy * side + ux * 14 * own, from.y + dy * q + ux * side * .7 - look.lift * own * .6,
        { scale: (2.7 - 1.1 * own) * (.8 + .2 * look.w), rotation: look.mote === "spark" ? angle : 0, tint: i % 3 ? look.tint : look.hot, alpha: 1 - own ** 3 });
    }
  });
}

/** `live(seconds, draw(h, t, dt, g))` adds one drawing, as for every other move script. */
export function createBeamDress(live) {
  const waist = (p) => p && { x: p.waistX ?? p.x, y: p.waistY ?? p.y };
  function gather(look, { follow, x, y, angle = 0, windup = .3 }) {
    const time = Math.max(.12, windup);
    live(time + .02, (h, t, dt, g) => {
      const at = waist(follow ? follow() : { x, y });
      if (!at) return;
      const k = clamp(h.age / time), mx = at.x + Math.cos(angle) * 16, my = at.y - 4 - look.up + Math.sin(angle) * 14;
      // Slow at first, then everything is swallowed at once: the breath before the shot.
      for (let i = 0; i < 9; i++) {
        const q = (k * 2.6 + i * .381) % 1, a = i * TAU * .381 + .5, r = (1 - q ** 1.8) * (92 + 18 * (i % 3)) * (.55 + .3 * look.w);
        if (q < .06 || r < 8) continue;
        g.part?.(PACK, "streak", .3, mx + Math.cos(a) * r, my + Math.sin(a) * r * .74, { rotation: Math.atan2(-Math.sin(a) * .74, -Math.cos(a)),
          scaleX: .5 + .55 * q, scaleY: 1.1 + .5 * look.w, tint: i % 3 ? look.tint : look.hot, alpha: clamp(q * 4) });
      }
      if (!look.orb) return;
      const squeeze = k > .86 ? 1 - (k - .86) / .14 * .45 : 1, size = (.24 + .5 * k) * look.w * squeeze;
      g.part?.(PACK, "orb", (h.age * 3) % 1, mx, my, { scale: size, tint: look.tint });
      g.part?.(PACK, "orb", (h.age * 3 + .5) % 1, mx, my, { scale: size * .58, tint: look.hot });
    });
  }

  function recoil(look, at, angle) {
    const back = angle + Math.PI, c = Math.cos(back), s = Math.sin(back);
    live(.34, (h, t, dt, g) => {
      const out = 1 - (1 - t) ** 3;
      if (h.age < .1) g.part?.(PACK, "flash-l", h.age / .1, at.x + Math.cos(angle) * 18, at.y - 4 + Math.sin(angle) * 14, { scale: .75 * look.w, tint: look.hot });
      for (const [late, size, tint] of [[0, 1, look.hot], [.18, .72, look.tint]]) {
        const u = (t - late) / (1 - late), go = 1 - (1 - clamp(u)) ** 3;
        if (u > 0) front(g, at.x + c * (12 + 44 * go), at.y - 2 + s * (12 + 36 * go), back, (.34 + .3 * go) * size * look.w, tint, 1 - u ** 3);
      }
      for (const side of [-1, 1]) g.part?.(PACK, "puff-s", t, at.x + c * (14 + 46 * out) - s * side * (8 + 22 * out), at.y + look.up + 16 + s * (10 + 30 * out) + c * side * (4 + 12 * out),
        { scale: 1.1 + .5 * look.w, layer: "under", alpha: 1 - t * t });
    });
  }

  return Object.freeze(Object.fromEntries(Object.entries(BEAM_DRESS).map(([id, look]) => [id, Object.freeze({
    cast: (event) => gather(look, event),
    release: ({ follow, x, y, angle = 0 }) => { const at = waist(follow ? follow() : null) ?? { x, y }; if (Number.isFinite(at.x)) recoil(look, { x: at.x, y: at.y - look.up }, angle); },
    /** A held beam: both ends are the arena's own. */
    beam: ({ followStart, followEnd, durationSec }) => followStream(live, look, () => { const to = followEnd(), from = to && followStart(to); return from ? { from, to } : null; }, durationSec)
  })])));
}
