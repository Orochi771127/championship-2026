// The stage the third batch of shows plays on (Owner 2026-12-24: 「最需要先改的有 67 招都做好」, 「看到其中一面他就是八個方向都會是正確的」).
//
// A show is written once, in the room of the cast: along the line to the foe, aside of it, up from the floor. This file
// turns that room to whatever way the caster faces. One card = one move; a card's shows say what the wind-up shows
// (hold), what the body does (body), what flies (fly) or runs (go), what the blow does (hit), what a miss leaves (land).
//
// Presentation only: the arena decides damage, contact and timing. No random numbers, no timers: both devices of an
// online match draw the same. Everything a cast leaves behind lives in one effect, so a crowded fight drops none of it.
import { reviewedDirection } from "../reviewedCharacterAnimation.js";
import { meetClock } from "./dataArenaReactionShow.js";
import { CHARGE, DRAW, REAR, TAU, THROW, bolt, clamp, ease, mix, move, out, scatter, shade } from "./dataArenaMoveActTools.js";

/** Local shapes round a body lie on a floor seen from above at a slant; the way to the foe is the fight's own ground. */
const FLAT = 0.5, WAY = 0.72, CELL = 2;

/** The colours a stroke takes per element: its body, its light and its dark rim. */
const ink = (tint, core, edge) => Object.freeze({ tint, core, edge });
export const INK = Object.freeze({
  water: ink(0x37bfe6, 0xeafcff, 0x0b3a6e), metal: ink(0xc3d0e2, 0xffffff, 0x2a3346), fire: ink(0xff7a22, 0xffe9a0, 0x74160e), moon: ink(0xa04fd6, 0xf3d6ff, 0x260f3a),
  sun: ink(0xffd25e, 0xfffbe4, 0x7a4312), ice: ink(0x78d6f6, 0xf4fdff, 0x1b4a7a), wind: ink(0x8fe9dc, 0xf6fffd, 0x1c5a5e), earth: ink(0xc98f50, 0xffe2b0, 0x45280f), wood: ink(0x86d943, 0xf2ffc8, 0x1a5420), bolt: ink(0xffc93a, 0xfffde6, 0x7a4600)
});

/** card(kind, more, shows): kind "rush" = the body crosses the gap, "shot" = something leaves it, "blink" = it is gone and stands behind the foe.
 * more: packs, near (how far from the foe the arena's shot counts), rest (seconds the body acts on after the last blow). */
export const card = (kind, more, shows) => Object.freeze({ kind, rest: 0.36, near: 36, packs: [], ...more, shows: Object.freeze(shows), act: move(Object.keys(shows), { own: true, ownHit: true, near: more.near ?? 36, packs: Object.freeze(more.packs ?? []), card: true, kind }) });

// ---------------------------------------------------------------- the view a show draws through
class View {
  constructor(rec) { this.rec = rec; this.show = rec.show; this.side = rec.show.side; this.bits = []; this.marks = {}; }
  turn(angle) { this.a = angle; this.c = Math.cos(angle); this.s = Math.sin(angle); return this; }
  /** A point near o: along the line to the foe, aside of it, up from the floor. */
  by(o, along, aside = 0, up = 0) { const deep = this.s * along + this.c * aside; return { x: o.x + this.c * along - this.s * aside, y: o.y + deep * FLAT - up, floor: o.y + deep * FLAT, behind: deep < -5 }; }
  /** A point on the way: q of the way from the caster to the foe. */
  on(q, aside = 0, up = 0) { const far = this.reach * q; return { x: this.start.x + this.c * far - this.s * aside, y: this.start.y + this.s * far + this.c * aside * WAY - up, floor: this.start.y + this.s * far + this.c * aside * WAY }; }
  /** Beside the shot where it is now. */
  sp(aside = 0, up = 0, back = 0) { return { x: this.floor.x - this.c * back - this.s * aside, y: this.floor.y - this.s * back + this.c * aside * WAY - up, floor: this.floor.y - this.s * back + this.c * aside * WAY }; }
  p(name, t, at, o = {}) { const cut = name.indexOf("/"); return this.g.part?.(name.slice(0, cut), name.slice(cut + 1), clamp(t, 0, 0.999), at.x, at.y, at.behind && !o.layer ? { ...o, layer: "under" } : o); }
  /** A shot's own path: way(q) gives how far aside and how high it is at q of the way. The trail lies on the same path. */
  course(way) { const at = (q) => { const k = clamp(q), [aside, up] = way(k, this); return this.on(q, aside, up); }; const now = at(this.q), next = at(this.q + 0.03), last = at(this.q - 0.03); return { ...now, at, turn: Math.atan2(next.y - last.y, next.x - last.x) }; }
  /** The path behind a shot as a stroke. */
  tail(course, length, look, n = 9) { const from = Math.max(0, this.q - length); if (this.q - from > 0.02) this.ribbon(Array.from({ length: n + 1 }, (_, i) => course.at(mix(from, this.q, i / n))), look); }
  shade(at, w, alpha) { shade(this.g, at.x, at.floor ?? at.y, w, alpha); }
  bolt(a, b, thick = 0.6, o = {}) { bolt(this.g, this.age + a.x, a, b, thick, { gold: this.show.gold ?? true, ...o }); }
  /** Something that goes on by itself for `life` seconds: draw(t 0..1, view, seconds). */
  add(life, draw, late = 0) { this.bits.push({ born: this.clock + late, life, draw }); return this; }
  /** True once every `gap` seconds. */
  every(gap, key = "n") { const n = Math.floor(this.age / gap); if (this.marks[key] === n) return false; this.marks[key] = n; return true; }
  once(key) { if (this.marks[key]) return false; this.marks[key] = true; return true; }

  /** A stroke along points in whole pixels: thin at its tail, full at its head, a light core and a dark rim. */
  ribbon(pts, { tint = 0xffffff, core = 0xffffff, edge = 0x16202e, w = 1, alpha = 1, even = false } = {}) {
    if (pts.length < 2 || alpha <= 0.02) return;
    const cells = [new Map(), new Map()], total = pts.length - 1;
    const stamp = (x, y, r, behind) => {
      const rows = cells[behind ? 1 : 0], reach = Math.ceil(r / CELL) + 1, cx = Math.round(x / CELL), cy = Math.round(y / CELL), rim = r + CELL * 0.95, heart = r * 0.46;
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
        const d = Math.hypot((cx + i) * CELL - x, (cy + j) * CELL - y), tone = core != null && d <= heart ? 3 : d <= r ? 2 : edge != null && d <= rim ? 1 : 0; if (!tone) continue;
        const row = rows.get(cy + j) ?? rows.set(cy + j, new Map()).get(cy + j); if ((row.get(cx + i) ?? 0) < tone) row.set(cx + i, tone);
      }
    };
    for (let n = 1; n <= total; n++) {
      const a = pts[n - 1], b = pts[n], length = Math.hypot(b.x - a.x, b.y - a.y), steps = Math.max(1, Math.ceil(length / 2.5));
      for (let i = 0; i < steps; i++) { const q = (n - 1 + i / steps) / total, k = i / steps, thick = even ? 1 : Math.sin(Math.PI * (q < 0.72 ? q / 0.72 * 0.5 : 0.5 + (q - 0.72) / 0.28 * 0.46)); const r = w * 2.7 * thick; if (r > 0.7) stamp(mix(a.x, b.x, k), mix(a.y, b.y, k), r, b.behind); }
    }
    const paint = [null, edge, tint, core];
    for (const [side, rows] of cells.entries()) { const g = side ? this.g.under : this.g.top; if (!g?.rect) continue; const runs = [null, [], [], []]; for (const [y, row] of rows) {
      const xs = [...row.keys()].sort((p, q) => p - q);
      for (let i = 0; i < xs.length;) { const from = i, tone = row.get(xs[i]); while (i + 1 < xs.length && xs[i + 1] === xs[i] + 1 && row.get(xs[i + 1]) === tone) i++; runs[tone].push(xs[from] * CELL, y * CELL, (xs[i] - xs[from] + 1) * CELL); i++; }
    }
    // One fill for all pixels of a tone: a fill of its own for every run was up to 1,000 drawing orders a frame.
    for (let tone = 1; tone <= 3; tone++) { const all = runs[tone]; if (!all.length) continue; let path = g; for (let i = 0; i < all.length; i += 3) path = path.rect(all[i], all[i + 1], all[i + 2], CELL); path.fill({ color: paint[tone], alpha: tone === 1 ? alpha * 0.85 : alpha }); } }
  }
  /** The path of a blade through the room round o. plane "flat" = lying round the body, "chop" = standing on the line to the foe, "side" = standing across it. */
  arc(o, { plane = "flat", from = 1.7, to = 4.6, r = 50, up = 34, lean = 0, rise = 0, side = this.side }, q0, q1, row = 0) {
    const pts = [], n = 11;
    for (let i = 0; i <= n; i++) {
      const q = mix(q0, q1, i / n), w = mix(from, to, q), cw = Math.cos(w), sw = Math.sin(w);
      pts.push(plane === "flat" ? this.by(o, cw * r, sw * r * side, up + row + lean * sw * r + rise * q)
        : plane === "chop" ? this.by(o, cw * r, row + lean * side * sw * r, up + sw * r + rise * q)
          : this.by(o, row, cw * r * side, up + sw * r + rise * q));
    }
    return pts;
  }
  /** A cut: runs along its arc and closes behind itself. rows = claws side by side. */
  slash(o, spec, { life = 0.3, late = 0, rows = 1, gap = 13, ...look } = {}) {
    return this.add(life, (t, v) => { const head = out(t / 0.42), tail = ease((t - 0.28) / 0.72); if (head - tail < 0.03) return; for (let i = 0; i < rows; i++) v.ribbon(v.arc(o, spec, tail, head, (i - (rows - 1) / 2) * gap), { ...look, w: (look.w ?? 1) * (1 - 0.55 * t) }); }, late);
  }
  /** One drawn clip, played through once. */
  pop(name, at, life, scale, { late = 0, grow = 0, spin = 0, drift = 0, fade = 0.6, from = 0, ...o } = {}) {
    return this.add(life, (t, v) => { const size = scale * (1 + grow * out(t)); v.p(name, from + t * (1 - from), { ...at, y: at.y - drift * out(t) }, { ...o, scaleX: size * (o.scaleX ?? 1), scaleY: size * (o.scaleY ?? 1), rotation: (o.rotation ?? 0) + spin * t, alpha: (o.alpha ?? 1) * (t < fade ? 1 : clamp((1 - t) / (1 - fade))) }); }, late);
  }
  /** Pieces thrown out from a place on the floor, up and down again. aim = the way they go (0 = on past the foe), wide = how far to the sides. */
  burst(name, o, { n = 7, r0 = 8, r1 = 78, z = 26, up = 44, life = 0.5, scale = 1, spin = 6, aim = 0, wide = TAU, speed = 1.6, late = 0, tint, seed = 0, face = false, end = 0.35 } = {}) {
    return this.add(life, (t, v) => {
      for (let i = 0; i < n; i++) {
        const k = scatter(i + seed * 13), w = aim + (wide >= TAU ? i * TAU / n + k * 0.7 : (n > 1 ? i / (n - 1) - 0.5 : 0) * wide), r = r0 + (r1 - r0) * out(t) * (0.65 + 0.35 * k), h = z * (1 - t) + up * (0.6 + 0.6 * k) * Math.sin(Math.PI * Math.min(1, t * 1.08)), at = v.by(o, Math.cos(w) * r, Math.sin(w) * r, Math.max(2, h));
        v.p(name, face || spin === 0 ? (t * speed + k) % 1 : (t * speed + k) % 1, at, { rotation: face ? Math.atan2(at.y - o.y + z, at.x - o.x) : spin * t * (k > 0.5 ? 1 : -1) + k * 3, scale: scale * (0.8 + 0.4 * k) * (1 - end * t), alpha: clamp((1 - t) * 4), ...(tint != null ? { tint } : {}) });
      }
    }, late);
  }
  /** Things that turn round a place and close in on it (or open, r1 > r0). */
  ring(name, o, { n = 6, r0 = 80, r1 = 12, up = 34, rise = 0, turn = 3, life = 0.4, scale = 1, speed = 2, late = 0, face = false, out: open = false, ...rest } = {}) {
    return this.add(life, (t, v) => { for (let i = 0; i < n; i++) { const w = i * TAU / n + turn * t * v.side, r = mix(r0, r1, open ? out(t) : ease(t)), at = v.by(o, Math.cos(w) * r, Math.sin(w) * r, up + rise * t); v.p(name, (t * speed + i / n) % 1, at, { scale, rotation: face ? Math.atan2(o.y - up - at.y, o.x - at.x) : w, alpha: clamp((1 - t) * 4), ...rest }); } }, late);
  }
  /** How a thing drawn facing right stands when the cast faces another way: mirrored, narrower, a little turned. */
  look(turn = 0, tilt = 0.5) { const side = this.c < 0 ? -1 : 1; return { rotation: turn * side + tilt * this.s * side, scaleX: side * (0.7 + 0.3 * Math.abs(this.c)) }; }
  /** A standing thing as wide as the way is: pieces side by side across it, the far ones behind. */
  wall(name, t, o, along, { n = 3, gap = 30, up = 0, scale = 1, wave = 0, alpha = 1, ...rest } = {}) {
    const side = this.c < 0 ? -1 : 1, order = Array.from({ length: n }, (_, i) => i - (n - 1) / 2).sort((p, q) => this.c * (p - q));
    for (const i of order) { const at = this.by(o, along - Math.abs(i) * 6, i * gap, up + wave * Math.sin(i * 2 + this.clock * 9)); this.p(name, (t + Math.abs(i) * 0.12) % 1, { ...at, behind: false }, { scaleX: side * scale * (0.6 + 0.4 * Math.abs(this.c)) * (1 - Math.abs(i) * 0.12), scaleY: scale * (1 - Math.abs(i) * 0.12), alpha, layer: at.y < o.y - 14 ? "under" : "top", ...rest }); }
  }
  floorMark(name, at, life, scale, o = {}) { return this.pop(name, { x: at.x, y: at.floor ?? at.y }, life, scale, { layer: "under", ...o }); }
  dust(at, size = 1, tint = 0xd9cbb2, life = 0.38) { return this.pop("shared-ink/puff-m", { x: at.x, y: (at.floor ?? at.y) - 5 }, life, size, { tint, drift: 7, alpha: 0.9 }); }
  /** Dust in a ring, thrown flat over the floor. */
  dustRing(o, r = 60, { n = 9, scale = 1, tint = 0xd9cbb2, life = 0.42, late = 0 } = {}) { return this.add(life, (t, v) => { for (let i = 0; i < n; i++) { const w = i * TAU / n + 0.3, d = r * (0.3 + 0.7 * out(t)); v.p(i % 2 ? "shared-ink/puff-m" : "shared-ink/puff-m-b", t, v.by(o, Math.cos(w) * d, Math.sin(w) * d, 4), { scale: scale * (0.7 + 0.5 * scatter(i)), tint, alpha: 0.9 * (1 - t * t) }); } }, late); }
}

// ---------------------------------------------------------------- the body
/** What a body can do on its way, in the room of the cast. */
export const step = (it, b, along, aside = 0, up = 0) => { it.dx += b.c * along - b.s * aside; it.dy += b.s * along + b.c * aside * WAY; it.lift += up; };
/** The arena sets some bodies down at the foe at once and lets them wait there: the picture takes its time on the way, q 0..1. */
export const trail = (it, b, q) => step(it, b, -b.moved * (1 - clamp(q)));
/** Behind the foe and back: q 0..1 along a half circle round it, from in front of it to its back. */
export const roundFoe = (it, b, w, r = 58) => { step(it, b, 58 + Math.cos(Math.PI - w) * r, Math.sin(Math.PI - w) * r * b.side); it.heading = b.angle - b.side * w; };
export const squash = (it, amount) => { it.scaleY *= 1 - amount; it.scaleX *= 1 + amount * 0.6; };
export const tumble = (it, b, turns, up = 0) => { const turn = b.sign * TAU * turns; it.tilt += turn; it.lift += up + b.tall * 0.42 * (1 - Math.cos(turn)); it.dx -= Math.sin(turn) * b.tall * 0.42; it.scaleX *= 0.92; it.scaleY *= 0.92; };
/** Turns on the spot. The drawn strike steps forward, so a turning body holds the frame before that step. */
export const spin = (it, b, turns) => { it.heading += b.side * TAU * turns; it.pose = "melee"; it.phase = 0.24; };
/** The drawn strike, from its swing to its rest; again with every blow. */
export const strike = (it, b, from = 0.32, over = 0.3) => { it.pose = "melee"; it.phase = clamp(from + out(b.since / over) * (0.94 - from), 0, 0.96); };
const HOLD = { rush: [[-1, "charge", CHARGE], [0, "melee", [0.24]]], shot: [[-1, "charge", CHARGE], [-0.22, "ranged", DRAW], [0, "ranged", THROW]], blink: [[-1, "charge", CHARGE], [0, "melee", [0.24]]] };

/** How long a body acts on after a blow: up to the next one while more are to come. */
const restOf = (it, play, show) => show.last === false ? Math.max(play.rest ?? it.rest, it.combo ?? 0.34) : play.rest ?? it.rest;

export function sampleCardBody(cards, show, { action, time, angle, anticipation = 0, body = null }) {
  const it0 = cards[show.moveId], play = it0.shows[show.name], windup = Math.max(0.06, action.windup ?? 0.3), released = action.releasedAt != null;
  show.windup = windup;
  // An ultimate's cut-in runs before its wind-up and plays the first part of it.
  const led = clamp(anticipation) * 0.46, wound = clamp((time - action.startedAt) / windup), u = released ? Math.max(0, time - action.releasedAt) : -1 + led + (1 - led) * wound;
  show.clock = u;
  // Most bodies run at the foe; one is thrown over in a bow by the arena itself (leapSlam), which lifts it as well.
  const leap = released ? body?.leapSlam : null, lunge = body?.lunge ?? leap, pending = released ? lunge?.pending : null;
  if (Number.isFinite(body?.x) && u < 0.02) show.origin = { x: body.x, y: body.y };
  const goal = Math.max(24, (show.far ?? 200) - 58), gone = show.origin && Number.isFinite(body?.x) ? Math.hypot(body.x - show.origin.x, body.y - show.origin.y) / goal : u / 0.2;
  if (it0.kind === "rush" && released) { if (pending) show.reached ??= u; if (!lunge) show.landed ??= u; }
  show.run = leap ? clamp(leap.t / Math.max(0.01, leap.duration)) : null;
  const met = show.struck ?? show.landed ?? null, last = show.beat ?? met, rest = restOf(it0, play, show);
  if (it0.kind === "shot" ? u > (play.rest ?? it0.stay ?? 0.75) : it0.kind === "blink" ? u > rest : met != null && u - last > rest) { show.at = null; return null; }
  if (u > 3) { show.at = null; return null; }
  const c = Math.cos(angle), s = Math.sin(angle), tall = show.tall ?? 72;
  const b = { show, u, k: clamp(u + 1), c, s, angle, side: show.side, sign: c >= 0 ? 1 : -1, tall, far: show.far ?? 200, run: u < 0 ? 0 : met != null || show.reached != null ? 1 : show.run ?? clamp(gone), air: leap ? body.airZ ?? 0 : 0, wait: pending ? clamp(1 - pending.timer / Math.max(0.01, pending.total)) : show.reached != null ? 1 : 0, met: met != null, after: met == null ? -1 : u - met, since: last == null ? 0 : u - last, hit: Math.max(0, (show.hits ?? 1) - 1), time, moved: it0.kind === "rush" && released && show.origin && Number.isFinite(body?.x) ? Math.hypot(body.x - show.origin.x, body.y - show.origin.y) : 0 };
  const frames = play.frames ?? HOLD[it0.kind];
  let held = frames[0]; for (const key of frames) if (key[0] <= u) held = key;
  const it = { pose: held[1], phase: held[2][Math.floor(time / 0.08) % held[2].length], heading: angle, lift: (held[3] ?? 0) * tall, tilt: 0, scaleX: 1, scaleY: 1, dx: 0, dy: 0, alpha: 1 };
  if (u < 0) { const e = ease(b.k); if (it0.kind === "rush") { squash(it, 0.14 * e); step(it, b, -8 * e); } }
  else if (it0.kind === "rush") {
    if (b.met) { strike(it, b); const back = Math.sin(Math.PI * clamp(b.since / rest)); step(it, b, -7 * back); } else { it.tilt = b.sign * 0.16; it.scaleY = 0.93; it.scaleX = 1.06; }
  } else if (it0.kind === "blink") { strike(it, b); it.heading = angle + Math.PI; }
  else step(it, b, 9 * Math.exp(-u * 11));
  play.body?.(it, b);
  it.lift = Math.max(it.lift, 0) - b.air; // the arena's own lift is already in the picture
  show.at = { dx: it.dx, dy: it.dy, lift: it.lift + b.air, alpha: it.alpha };
  return { pose: it.pose, phase: clamp(it.phase, 0, 0.99), direction: reviewedDirection(Math.cos(it.heading), Math.sin(it.heading)), motion: { dx: it.dx, dy: it.dy, lift: b.air ? it.lift : Math.max(0, it.lift), scaleX: it.scaleX, scaleY: it.scaleY, tilt: it.tilt, alpha: it.alpha } };
}

// ---------------------------------------------------------------- shots
/** The way a shot goes, for View.course: straight, thrown high, or round by the side. `from` = how high it leaves the body. */
export const low = (from = 32) => (q, v) => [0, mix(from, v.chest, q)];
export const lob = (high, from = 32) => (q, v) => [0, mix(from, v.chest, q) + high * Math.sin(Math.PI * q)];
export const bend = (wide, from = 32) => (q, v) => [wide * v.side * Math.sin(Math.PI * q), mix(from, v.chest, q)];
/** A thing drawn facing right that points the way it goes; never on its back. */
export const head = (v, name, t, at, scale, more = {}) => { const turn = at.turn ?? v.a; return v.p(name, ((t % 1) + 1) % 1, at, { rotation: turn, scaleX: scale, scaleY: Math.cos(turn) < 0 ? -scale : scale, ...more }); };
/** A round thing that turns as it goes. */
export const ball = (v, name, at, scale, turns = 9, more = {}) => v.p(name, (v.age * 6) % 1, at, { scale, rotation: v.age * turns * (v.c < 0 ? -1 : 1), ...more });
/** A thing drawn from the side that stays upright and faces the foe. */
export const stand = (v, name, t, at, scale, { turn = 0, tilt = 0.3, ...more } = {}) => { const look = v.look(turn, tilt); return v.p(name, ((t % 1) + 1) % 1, at, { ...look, scaleX: look.scaleX * scale, scaleY: scale, ...more }); };
/** What comes together at the body while it winds up. */
export const gather = (v, name, { n = 6, r = 80, up = 32, along = 0, scale = 1, turn = 5, ...rest } = {}) => { const far = r * (1 - 0.86 * ease(v.k)); for (let i = 0; i < n; i++) { const w = i * TAU / n + v.age * turn * v.side; v.p(name, (v.age * 2 + i / n) % 1, v.by(v.me, along + Math.cos(w) * far, Math.sin(w) * far, up), { scale, rotation: w, alpha: clamp(v.k * 4), ...rest }); } };
/** Shoots up out of the floor, stands and sinks back. */
export const rise = (v, name, at, life, scale, late = 0) => v.add(life, (t, u) => { const up = t < 0.24 ? out(t / 0.24) : 1 - ease((t - 0.62) / 0.38); if (up > 0.03) u.p(name, (t * 2) % 1, { x: at.x, y: at.floor ?? at.y, behind: at.behind }, { scaleX: scale * (0.8 + 0.2 * up), scaleY: scale * up }); }, late);
/** A bed of frost: grows, stands, breaks. */
export const bed = (v, name, at, life, scale = 1, late = 0) => v.add(life, (t, u) => { const [part, k] = t < 0.34 ? ["start", t / 0.34] : t < 0.7 ? ["loop", (t - 0.34) / 0.36] : ["end", (t - 0.7) / 0.3]; u.p(`${name}-${part}`, k, { x: at.x, y: at.floor ?? at.y }, { scale }); }, late);
/** Lightning out of the sky. */
export const thunder = (v, at, scale, late = 0) => { const look = { tint: v.show.gold === false ? 0x7fe0ff : 0xffc94a }, o = { x: at.x, y: at.floor ?? at.y }; v.pop("kit-bolt/strike-start", o, 0.2, scale, { ...look, late, fade: 1 }); v.pop("kit-bolt/strike-start-shine", o, 0.2, scale, { late, fade: 1 }); v.pop("kit-bolt/strike-end", o, 0.3, scale, { ...look, late: late + 0.2 }); v.pop("kit-bolt/strike-end-shine", o, 0.3, scale, { late: late + 0.2 }); };
/** A stream the arena holds, from a to b. dying 0..1 = it breaks off. */
export const stream = (v, a, b, wide, tint, { dying = 0 } = {}) => {
  const length = Math.hypot(b.x - a.x, b.y - a.y); if (length < 8) return; const n = Math.max(1, Math.round(length / 64)), turn = Math.atan2(b.y - a.y, b.x - a.x), look = { rotation: turn, scaleX: length / n / 64 * 1.03, scaleY: wide }, name = dying ? "kit-beam/body-end" : "kit-beam/body-loop", t = dying || (v.age * 3) % 1;
  for (let i = 0; i < n; i++) { const at = { x: mix(a.x, b.x, i / n), y: mix(a.y, b.y, i / n) }; v.p(name, t, at, { ...look, tint }); v.p(`${name}-shine`, t, at, look); }
  if (!dying) for (const [clip, at] of [["muzzle", a], ["impact", b]]) { v.p(`kit-beam/${clip}-loop`, t, at, { rotation: turn, scale: wide * 1.1, tint }); v.p(`kit-beam/${clip}-loop-shine`, t, at, { rotation: turn, scale: wide * 1.1 }); }
};

// ---------------------------------------------------------------- the effect
const bodyOf = (at) => { if (!at) return null; const foot = at.footY ?? at.y + 34; return { x: at.x, y: foot, height: clamp((foot - at.y) / 0.42, 56, 150) }; };

export function createCardScripts({ live, moveShow, cards }) {
  const scripts = {};
  for (const [moveId, it] of Object.entries(cards)) {
    let casts = [], unnamed = 0;
    const open = (event) => {
      const at = event.follow?.(), body = bodyOf(at); if (!body) return null;
      const named = at.casterId != null && at.actionId != null, show = moveShow(moveId, at.casterId ?? "map", named ? at.actionId : `map${++unnamed}`), foe = bodyOf(event.foe?.());
      show.tall ??= body.height; show.gold = at.gold ?? true; show.far = foe ? clamp(Math.hypot(foe.x - body.x, foe.y - body.y), 60, 520) : 240;
      const rec = { show, named, owner: at.casterId, follow: event.follow, foe: event.foe, angle: event.angle ?? 0, windup: Math.max(0.06, event.windup ?? 0.3), body, spot: foe, shots: [], fired: 0, hits: 0, released: null, over: false };
      casts = casts.filter((other) => !named || other.owner !== at.casterId).slice(-5); casts.push(rec);
      stage(rec);
      return rec;
    };
    // The newest cast that is still being shown comes first: the same partner may have thrown this move before.
    const nearest = (x, y, reach, place = (rec) => rec.body) => { let best = null, gap = Infinity; for (const rec of casts) { const p = place(rec); if (!p) continue; const d = Math.hypot(p.x - x, p.y - y) + (rec.over ? 1000 : 0); if (Math.hypot(p.x - x, p.y - y) < reach && d <= gap + 0.5) { gap = d; best = rec; } } return best; };
    // One effect for the whole cast: it draws the wind-up, whatever is under way, and all that was left behind.
    const stage = (rec) => {
      const v = rec.view = new View(rec), play = it.shows[rec.show.name]; v.clock = 0; v.age = 0; v.turn(rec.angle);
      live(9, (h, t, dt, g) => {
        h.keep = true; v.g = g; v.clock = h.age;
        const body = bodyOf(rec.follow?.()), foe = bodyOf(rec.foe?.());
        if (body) { body.height = rec.show.tall; rec.body = body; } if (foe) rec.spot = foe;
        v.turn(rec.angle);
        const off = rec.show.at; v.body = rec.body; v.H = rec.show.tall; v.me = off && body ? { x: body.x + off.dx, y: body.y + off.dy, lift: off.lift } : { ...rec.body, lift: 0 };
        v.foe = rec.spot ?? { ...v.by(rec.body, rec.show.far), height: 74 }; if (!rec.spot) v.foe.y = rec.body.y + v.s * rec.show.far;
        if (rec.released == null && it.kind === "shot" && rec.named && (rec.show.clock ?? h.age - rec.windup) >= 0) let_go(rec, rec.body); // some moves do not report their release
        if (rec.released == null) {
          v.age = h.age; v.u = Math.min(-0.001, rec.show.clock ?? -1 + h.age / rec.windup); v.k = clamp(v.u + 1);
          if (!body || h.age > rec.windup * 1.5 + 1.2) rec.over = true; else play.hold?.(v);
        } else {
          const past = h.age - rec.released; v.age = past; v.u = past; v.k = 1;
          if (it.kind === "rush" && !rec.over) {
            const show = rec.show, far = Math.max(24, show.far - 58), gone = Math.hypot(rec.body.x - rec.from.x, rec.body.y - rec.from.y) / far, met = show.struck ?? show.landed ?? ((rec.named && show.clock != null) || past < (rec.named && it.arrive || 0.45) ? null : past); // nobody acts the show (reduced motion, the world map): it arrives by itself
            v.met = met != null; v.run = v.met || show.reached != null ? 1 : show.run ?? clamp(gone); v.after = v.met ? past - (rec.met ??= past) : -1;
            if (v.met && !rec.hits && v.after > 0.05 && v.once("miss")) (play.land ?? it.land)?.(v, v.by(v.body, 40));
            v.since = v.met ? past - (rec.beat ?? rec.met) : 0; v.hit = Math.max(0, rec.hits - 1); if (body || !v.met) play.go?.(v);
            if ((v.met && v.since > restOf(it, play, show)) || past > 3) rec.over = true;
          } else if (it.kind === "blink" && !rec.over) { v.after = past; play.go?.(v); if (past > it.rest) rec.over = true; }
          else if (it.kind === "shot") {
            play.stay?.(v);
            for (const shot of rec.shots) if (!shot.done) flight(rec, v, play, shot, h.age);
            if (past > (it.stay ?? 0.75) && rec.shots.every((shot) => shot.done)) rec.over = true;
          }
        }
        v.age = h.age;
        for (let i = 0; i < v.bits.length; i++) { const bit = v.bits[i], q = (h.age - bit.born) / bit.life; if (q >= 1) { v.bits.splice(i--, 1); continue; } if (q >= 0) bit.draw(clamp(q, 0, 0.999), v, h.age - bit.born); }
        if (rec.over && !v.bits.length) h.age = h.life;
      });
    };
    const flight = (rec, v, play, shot, now) => {
      const p = shot.follow?.();
      v.shot = shot; v.i = shot.index; v.age = now - shot.born; v.start = shot.start; v.reach = shot.reach; v.chest = shot.chest;
      if (!p) {
        // Gone without a blow to anybody (a miss, a wall, the end of its range): it comes down where it was.
        shot.lost ??= now;
        if (rec.hits > shot.hits) shot.done = true; else if (now - shot.lost > 0.03) { shot.done = true; if (shot.floor && !shot.down && !shot.taken?.()) (play.land ?? it.land)?.(v, shot.floor); }
        return;
      }
      const floor = { x: p.x, y: p.footY ?? p.y + 26 };
      if (!shot.start) {
        shot.angle = p.angle ?? shot.angle; v.turn(shot.angle); v.start = shot.start = floor;
        const foe = rec.spot, along = foe ? (foe.x - floor.x) * v.c + (foe.y - floor.y) * v.s : 0;
        v.reach = shot.reach = Math.max(24, (along > 20 ? along : 240) - it.near); v.chest = shot.chest = foe ? foe.height * 0.42 : 30;
      }
      v.turn(shot.angle);
      const k = Math.hypot(floor.x - shot.start.x, floor.y - shot.start.y) / shot.reach;
      shot.floor = floor; shot.hits = rec.hits; v.floor = floor; v.q = k;
      // Nobody was there: it comes down on the floor, and only its last pieces run on.
      if (k > 1.22) { if (!shot.down) { shot.down = true; (play.land ?? it.land)?.(v, floor); } return; }
      if (k > 1) v.chest = shot.chest * clamp((1.22 - k) / 0.22);
      play.fly?.(v);
    };
    const script = {
      plus: [],
      cast(event) { open(event); },
      release(event) {
        const at = bodyOf(event.follow?.()); if (!at) return;
        let rec = nearest(at.x, at.y, 260); if (!rec || (rec.released != null && it.kind !== "shot")) rec = open(event); if (!rec || rec.released != null) return;
        rec.follow = event.follow; rec.angle = event.angle ?? rec.angle; rec.foe = event.foe ?? rec.foe; let_go(rec, at);
      },
      projectile({ follow, angle = 0, taken = null }) {
        const at = follow?.(), floor = at && { x: at.x, y: at.footY ?? at.y + 26 }; if (!floor) return;
        let rec = nearest(floor.x, floor.y, 170) ?? open({ follow: () => ({ x: floor.x, y: floor.y - 32, footY: floor.y }), angle }); if (!rec) return;
        rec.show.gold = at.gold ?? rec.show.gold; if (rec.released == null) let_go(rec, rec.body);
        rec.shots.push({ follow, angle, taken, index: at.burstIndex ?? rec.fired, born: rec.view.clock, start: null, hits: rec.hits, done: false }); rec.fired++;
      },
      beam(event) {
        // A stream the arena holds: from the caster to where it reaches.
        const to = event.followEnd?.(), from = to && event.followStart?.(to); if (!from) return true;
        const rec = nearest(from.x, from.y + 26, 170); if (!rec) return true;
        if (rec.released == null) let_go(rec, rec.body);
        const play = it.shows[rec.show.name], n = rec.beams = (rec.beams ?? 0) + 1, last = event.durationSec ?? 0.6; let ends = { from, to };
        // Held against a jet of water it stays at its `grip` and goes on from there; what marks its end is still to come.
        const v0 = rec.view, bit = v0.bits.length, clock = { age: 0, life: last }, grip = play.grip && event.meet && { ...event.meet, ...play.grip };
        if (play.beam) v0.add(last + 0.22, (t, v, age) => {
          if (grip) { const now = event.meet.now(); clock.age = age; meetClock(clock, now, grip); own.born += age - clock.age; age = clock.age; if (now === "held") Object.assign(v.marks, grip.marks); }
          const tip = age <= last ? event.followEnd?.() : null, root = tip && event.followStart?.(tip); if (root) ends = { from: root, to: tip }; v.age = age; play.beam(v, { ...ends, n: n - 1, last, dying: clamp((age - last) / 0.22), full: clamp(age / 0.1) });
        });
        const own = v0.bits[bit];
        return true;
      },
      hit({ x, y, groundY = y + 38, angle = null, final = null, caster = null }) {
        const at = bodyOf(caster?.()), rec = (at ? nearest(at.x, at.y, 260) : nearest(x, groundY, 90, (one) => one.spot)) ?? casts.at(-1); if (!rec) return;
        if (rec.hits && rec.view.clock - rec.struckAt < 0.03) return; // the same blow, told twice
        rec.struckAt = rec.view.clock; rec.hits++; const show = rec.show; if (it.kind === "rush" && (show.clock != null || !rec.named)) { show.struck ??= show.clock; show.beat = show.clock; show.last = final !== false; } show.hits = rec.hits;
        if (rec.released == null) let_go(rec, rec.body); rec.beat = rec.view.clock - rec.released;
        if (it.kind === "rush" && show.clock == null && rec.named) { show.struck ??= rec.beat; show.beat = rec.beat; show.last = final !== false; } // on the world map the blow falls with the start: there the rush plays on
        const v = rec.view; if (rec.over && !v.bits.length) stage(rec), rec.view.bits = v.bits; const w = rec.view; w.turn(rec.angle);
        if (!w.body) { w.body = rec.body; w.me = { ...rec.body, lift: 0 }; w.H = show.tall; w.foe = rec.spot ?? { x, y: groundY, height: 74 }; w.g ??= {}; }
        it.shows[show.name].hit?.(w, { x, y: groundY, height: rec.spot?.height ?? 74, chest: groundY - y }, { n: rec.hits - 1, final: final !== false, ahead: it.kind === "rush" && !rec.named && !w.met });
      }
    };
    const let_go = (rec, at) => { rec.released = rec.view.clock; rec.from = { ...at }; const foe = bodyOf(rec.foe?.()); if (foe) { rec.spot = foe; rec.show.far = clamp(Math.hypot(foe.x - at.x, foe.y - at.y), 60, 520); } rec.show.landed = rec.show.struck = rec.show.reached = rec.show.beat = rec.show.last = null; rec.show.hits = 0; };
    scripts[moveId] = Object.freeze(script);
  }
  return scripts;
}
