// What the shows of dataArenaMoveActs.js and dataArenaMoveActsElements.js share: sums, a shadow, lightning, and small things
// that are left on the way. Presentation only; no random numbers, both devices of an online match draw the same.
export const TAU = Math.PI * 2;
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = (k) => { const n = clamp(k); return n * n * (3 - 2 * n); };
export const out = (k) => 1 - (1 - clamp(k)) ** 2;
export const scatter = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** One move's entry. `press` = how the move's older body cue squeezes the drawing after the release (width, height); taken
 * back while a show plays. `own` = the older body cue stays out from the start, the show plays the whole body action.
 * `dash` = the speed the body crosses the gap with, `wait` = how long it then stands at the foe before the blow counts.
 * `ownHit` = the older contact picture is left out: it would end every show with the same blow. `packs` = drawn parts used
 * on top of the move's own. `near` = how far from the foe the arena's shot counts as a blow. `linger` = seconds the wind-up
 * picture goes on after the release (for shots that leave one by one). */
export const move = (shows, more = {}) => Object.freeze({ shows: Object.freeze(shows), packs: Object.freeze([]), press: null, own: false, dash: 0, wait: 0, near: 36, linger: 0, ...more });

/** The partner's own frames, as shares of each clip. */
export const CHARGE = [0, 0.22, 0.44, 0.67, 0.9], THROW = [0.36, 0.46, 0.55], DRAW = [0.18, 0.27], REAR = [0.36, 0.46, 0.55, 0.64];

export const shade = (g, x, y, w = 15, alpha = 0.24) => { g.under?.ellipse(Math.round(x), Math.round(y), w, w * 0.4).fill({ color: 0x0b1420, alpha }); };
export const spark = (gold) => (gold ? 0xffc94a : 0x7fe0ff);
/** Lightning from a to b, from the drawn bolt. */
export function bolt(g, age, a, b, thick = 0.7, { gold = false, ...o } = {}) {
  const length = Math.hypot(b.x - a.x, b.y - a.y); if (length < 5) return;
  const at = { rotation: Math.atan2(b.y - a.y, b.x - a.x), scaleX: length / 48, scaleY: thick, ...o }, t = (Math.max(0, age) * 2.5 + scatter(Math.round(length))) % 1;
  g.part?.("kit-bolt", "bolt-loop", t, a.x, a.y, { ...at, tint: spark(gold) }); g.part?.("kit-bolt", "bolt-loop-shine", t, a.x, a.y, at);
}

/** Small things left on the way (dust, sparks) live inside the effect that sheds them: the arena keeps a limited number of
 * effects, and a rush that made a new one for every puff pushed its own arm out. */
export const keep = (h, life, draw) => { (h.bits ??= []).push({ born: h.age, life, draw }); };
export const shed = (h, g) => { if (h.bits) h.bits = h.bits.filter((bit) => { const t = (h.age - bit.born) / bit.life; if (t < 1) bit.draw(clamp(t), g); return t < 1; }); return Boolean(h.bits?.length); };
