// Third batch: what leaves the body and flies. One card a move, three shows of its own each; dataArenaMoveActKit.js turns
// them to the way the caster faces and lays them along the way the arena's own shot takes. Presentation only.
import { CHARGE, DRAW, REAR, TAU, THROW, clamp, ease, mix, out, scatter } from "./dataArenaMoveActTools.js";
import { INK, ball, bed, bend, card, gather, head, lob, low, rise, spin, squash, stand, step, stream, thunder, tumble } from "./dataArenaMoveActKit.js";

const CH = [-1, "charge", CHARGE], RR = [-1, "special", REAR], DR = [-0.24, "ranged", DRAW], TH = [0, "ranged", THROW], SW = [-0.34, "melee", [0.24]];
const MUD = 0x8a5a34, VIOLET = 0xb48cff, FROST = 0x9fe4ff, HOT = 0xff9a3c;
/** A floor stain in the colour of what was spilt. */
const stain = (v, at, tint, scale = 1, life = 0.8) => v.floorMark("shared-ink/pool-s", at, life, scale, { tint, alpha: 0.85, grow: 0.25 });
/** What was taken from the foe comes home in a bow. */
const drink = (v, o, name, { n = 6, scale = 1, wide = 34, life = 0.62 } = {}) => v.add(life, (t, u) => { for (let i = 0; i < n; i++) { const q = clamp(t * 1.7 - i * 0.1); if (q <= 0 || q >= 1) continue; const e = ease(q), side = (i % 2 ? 1 : -1) * wide * Math.sin(Math.PI * q), to = u.me ?? u.body; u.p(name, (t * 3 + i / n) % 1, { x: mix(o.x, to.x, e) - u.s * side, y: mix(o.y - o.chest, to.y - u.H * 0.45, e) + u.c * side * 0.6 - 26 * Math.sin(Math.PI * q) }, { scale: scale * (1.1 - 0.5 * q) }); } }, 0.08);
/** Where a stream the arena holds touches the floor. */
const foot = (to) => ({ x: to.x, y: to.footY ?? to.y + 34 });
const missed = (v, to, age) => age > 0.24 && !v.rec.hits && v.once("nobody") && foot(to);

/** A powder that reached the foe settles on it, not at the edge where its shot ended. */
const onFoe = (v, at) => { const foe = v.rec.spot; return foe && Math.hypot(foe.x - at.x, foe.y - at.y) < 90 ? { x: foe.x, y: foe.y } : at; };

/** The big wave of mud, from its side: it stands on the floor and leans the way it runs. */
const mudWave = (v, at, size, tall = size, alpha = 1) => { const o = v.look(); v.p("turning-tides/mud-wave", (v.clock * 1.9 + 9) % 1, { x: at.x, y: at.floor ?? at.y }, { rotation: o.rotation * 0.4, scaleX: o.scaleX * size, scaleY: tall, alpha }); };
/** It rolls over the foe, from before it to behind it, and sinks into the floor. */
const mudCrash = (v, o) => v.add(0.5, (t, u) => mudWave(u, u.by(o, mix(-34, 46, out(t))), 1.05 + 0.25 * t, 1.08 * (1 - ease((t - 0.3) / 0.7) * 0.86), clamp((1 - t) * 5))).burst("shared-ink/drop", o, { n: 12, wide: 2.2, r1: 110, z: 60, up: 40, scale: 2.4, tint: 0xc49a6a, late: 0.1 });

export const SHOT_CARDS = Object.freeze({
  // 風刃彈
  "pb-006": card("shot", { land(v, at) { v.floorMark("blades/floor-trace", at, 0.5, 3); v.pop("blades/cast-curls", { x: at.x, y: at.y - 8 }, 0.36, 1.1); v.dust(at, 0.8, 0xcfe9e4); } }, {
    // Lies flat and comes in from the side.
    windsickle: {
      frames: [CH, SW, TH],
      body(it, b) { if (b.u < 0) it.heading -= b.side * 0.5 * ease(b.k); else it.heading += b.side * 0.45 * Math.exp(-b.u * 6); },
      hold(v) { v.p("blades/rotor", (v.age * 5) % 1, v.by(v.me, -4, v.side * 28, v.H * 0.5), { scaleX: 0.3 + 0.8 * v.k, scaleY: (0.3 + 0.8 * v.k) * 0.7, rotation: v.age * 15 * v.side }); },
      fly(v) { const c = v.course(bend(80)); v.tail(c, 0.5, { ...INK.wind, w: 2.4 }); v.p("blades/rotor", (v.age * 8) % 1, c, { rotation: v.age * 28 * v.side, scaleX: 1.3, scaleY: 0.85 }); },
      hit(v, o) { v.slash(o, { from: 4.6, to: 1.1, r: 54, up: o.chest, lean: 0.2 }, { ...INK.wind, w: 3, life: 0.34 }); v.pop("blades/wind-shards", v.by(o, 0, 0, o.chest), 0.34, 1.5); v.pop("blades/cut-flash", v.by(o, 0, 0, o.chest), 0.26, 1.1, { rotation: v.side }); }
    },
    // Two blades part and cross in the foe.
    windcross: {
      frames: [RR, TH],
      hold(v) { for (const w of [-1, 1]) stand(v, "blades/crescent", 0.2, v.by(v.me, 10, w * 30, v.H * 0.45), 0.35 + 0.6 * v.k); },
      fly(v) { for (const w of [-1, 1]) { const c = v.course((q, u) => [w * 58 * Math.cos(Math.PI * q / 2), mix(34, u.chest, q)]); v.tail(c, 0.34, { ...INK.wind, w: 1.6 }); head(v, "blades/crescent", v.age * 4, c, 1.05); } },
      hit(v, o) { for (const w of [-1, 1]) v.slash(o, { plane: "side", from: 2.5, to: 5.9, r: 46, up: o.chest, side: w }, { ...INK.wind, w: 2.6, life: 0.32, late: w > 0 ? 0.04 : 0 }); v.pop("blades/cut-flash", v.by(o, 0, 0, o.chest), 0.28, 1.4, { late: 0.05 }); v.ring("blades/cast-curls", o, { n: 5, r0: 18, r1: 78, up: 20, out: true, life: 0.4 }); }
    },
    // Runs over the floor like a fin and cuts upwards.
    windfin: {
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); },
      hold(v) { v.p("blades/floor-trace", 0.3, { x: v.me.x, y: v.body.y }, { scale: 1.5 + 3 * v.k, layer: "under" }); gather(v, "blades/wake", { n: 4, r: 66, up: 8, scale: 0.8 }); },
      fly(v) { const at = v.sp(0, 22); stand(v, "blades/crescent", v.age * 4, at, 1.25, { tilt: 0.2 }); if (v.every(0.022)) { v.floorMark("blades/floor-trace", v.sp(), 0.4, 2.4, { rotation: v.a }); v.pop("blades/wake", v.sp((scatter(v.marks.n) - 0.5) * 20, 12), 0.24, 0.7); } },
      hit(v, o) { v.slash(o, { plane: "chop", from: -1.7, to: 1.9, r: 62, up: o.chest + 8 }, { ...INK.wind, w: 3.6, life: 0.38 }); v.pop("blades/cast-curls", v.by(o, 0, 0, 20), 0.42, 1.6, { drift: 58 }); v.pop("blades/wind-shards", v.by(o, 0, 0, o.chest + 18), 0.36, 1.4, { late: 0.05 }); }
    }
  }),

  // 鱗響火球: a ball of fire and the scales that ring round it.
  "pb-035": card("shot", { land(v, at) { v.pop("forge/ember", at, 0.44, 1.5); v.floorMark("dragon-sigil/ground-ring", at, 0.42, 1.2, { grow: 0.6 }); v.burst("dragon-sigil/chime-scale", at, { n: 4, r1: 54, up: 34, scale: 0.4 }); } }, {
    scalechime: {
      frames: [RR, TH],
      hold(v) { const at = v.by(v.me, 26, 0, v.H * 0.44); ball(v, "forge/cinder-orb", at, 0.4 + 1.3 * v.k); gather(v, "dragon-sigil/chime-scale", { n: 5, r: 88, up: v.H * 0.44, along: 26, scale: 0.55 }); },
      fly(v) { const c = v.course(low()); ball(v, "forge/cinder-orb", c, 1.95); for (let i = 0; i < 4; i++) { const w = v.age * 17 + i * TAU / 4; v.p("dragon-sigil/chime-scale", (v.age * 4 + i / 4) % 1, { x: c.x - v.s * Math.cos(w) * 46, y: c.y + v.c * Math.cos(w) * 32 - Math.sin(w) * 40, behind: Math.cos(w) < 0 }, { scale: 0.6, rotation: w }); } },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.4, 2); v.ring("dragon-sigil/chime-scale", o, { n: 7, r0: 20, r1: 88, up: o.chest, out: true, scale: 0.7, life: 0.46 }); for (const late of [0, 0.1, 0.2]) v.floorMark("dragon-sigil/ground-ring", o, 0.4, 1.1 + late * 4, { late, grow: 0.7 }); }
    },
    // The scales fan out like a peacock's tail and meet with the ball.
    scalefan: {
      hold(v) { for (let i = -2; i <= 2; i++) { const w = i * 0.52 * ease(v.k * 1.3); v.p("dragon-sigil/chime-scale", (v.age * 2 + i * 0.2 + 1) % 1, v.by(v.me, -16, Math.sin(w) * 50, v.H * 0.4 + Math.cos(w) * 50 * v.k), { scale: 0.4 + 0.5 * v.k, rotation: w * (v.c < 0 ? -1 : 1) }); } },
      fly(v) { for (let i = -2; i <= 2; i++) { const c = v.course((q, u) => [i * 38 * Math.sin(Math.PI * Math.min(1, q + 0.08)), mix(60, u.chest, q)]); head(v, "dragon-sigil/chime-scale", v.age * 5 + i, c, 0.75); } const c = v.course(low()); v.tail(c, 0.4, { ...INK.fire, w: 2.2 }); ball(v, "forge/flare-wheel", c, 1.6); },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.42, 2.1); v.burst("dragon-sigil/chime-scale", o, { n: 5, wide: 2, r1: 100, z: o.chest, up: 40, scale: 0.6 }); v.pop("forge/shock-rim", o, 0.4, 1.6, { layer: "under", grow: 0.5 }); }
    },
    // Skips over the floor; every hop rings.
    scaleskip: {
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.2 * ease(b.k); else it.tilt = b.sign * 0.24 * Math.exp(-b.u * 7); },
      hold(v) { ball(v, "forge/cinder-orb", v.by(v.me, -14, 0, v.H * 0.5), 0.4 + 1.2 * v.k); },
      fly(v) { const c = v.course((q) => [0, 16 + 58 * Math.abs(Math.sin(TAU * q))]); v.tail(c, 0.3, { ...INK.fire, w: 1.9 }); ball(v, "forge/cinder-orb", c, 1.8); v.shade(c, 14); if (v.q > 0.47 && v.once("hop")) { v.floorMark("dragon-sigil/ground-ring", v.sp(), 0.4, 1.2, { grow: 0.6 }); v.ring("dragon-sigil/chime-scale", { ...v.sp() }, { n: 4, r0: 6, r1: 42, up: 10, rise: 40, out: true, scale: 0.5 }); } },
      hit(v, o) { v.pop("forge/sacred-plume", o, 0.5, 2.1); v.ring("dragon-sigil/chime-scale", o, { n: 6, r0: 34, r1: 44, up: 8, rise: 84, turn: 5, scale: 0.6, life: 0.5, out: true }); v.floorMark("dragon-sigil/ground-ring", o, 0.4, 1.6, { grow: 0.6 }); }
    }
  }),

  // 烈焰巨砲: three streams in a fan, held by the arena.
  "pb-065": card("shot", { packs: ["kit-beam"], stay: 0.95, land(v, at) { v.floorMark("shared-ink/scorch", at, 0.7, 1.4); v.pop("forge/ember", at, 0.4, 1.1); } }, {
    // A small sun is drawn up in front of the body, then it lets go.
    cannonsun: {
      frames: [CH, TH],
      body(it, b) { if (b.u < 0) { squash(it, 0.2 * ease(b.k)); step(it, b, Math.sin(b.u * 70) * 1.6 * b.k); } else step(it, b, -22 * ease(b.u / 0.16) * (1 - ease((b.u - 0.62) / 0.3))); },
      hold(v) { const at = v.by(v.me, 30, 0, v.H * 0.44); gather(v, "forge/ember", { n: 6, r: 96, up: v.H * 0.44, along: 30, scale: 0.5 }); v.p("forge/sun-crown", (v.age * 3) % 1, at, { scale: 0.3 + 1.5 * ease(v.k), rotation: v.age * 3 }); },
      stay(v) { if (v.u < 0.7) v.p("forge/sun-crown", (v.age * 4) % 1, v.by(v.me, 32, 0, v.H * 0.44), { scale: 1.8 - v.u, rotation: v.age * 6 }); },
      beam(v, { from, to, dying, age = v.age, full }) { stream(v, from, to, 1.05 * full, HOT, { dying }); if (age < 0.68 && v.every(0.07, `s${to.x > from.x}${Math.round(to.y)}`)) v.pop("forge/flare-burst", { x: to.x, y: to.y - 4 }, 0.34, 1.1); },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.5, 2.1); v.floorMark("forge/shock-rim", o, 0.5, 2, { grow: 0.6 }); v.burst("forge/ember", o, { n: 6, r1: 96, up: 60, scale: 0.7, spin: 0 }); }
    },
    // Fires ball after ball.
    cannonsalvo: {
      frames: [RR, [0, "ranged", THROW]],
      body(it, b) { if (b.u >= 0 && b.u < 0.6) step(it, b, -12 * Math.abs(Math.sin(b.u * 18))); },
      hold(v) { for (let i = 0; i < 3; i++) { const w = v.age * 6 + i * TAU / 3; ball(v, "forge/lava-bomb", v.by(v.me, Math.cos(w) * 44, Math.sin(w) * 44, v.H * 0.5 + 10 * Math.sin(w * 2)), 0.3 + v.k); } },
      beam(v, { from, to, last }) { for (let i = 0; i < 5; i++) { const q = (v.age - i * 0.13) / 0.13; if (q < 0 || q > 1 || i * 0.13 > last) continue; const at = { x: mix(from.x, to.x, q), y: mix(from.y, to.y, q) - 14 * Math.sin(Math.PI * q), turn: Math.atan2(to.y - from.y, to.x - from.x) }; head(v, "forge/flame-wake", v.age * 6, { ...at, x: at.x - Math.cos(at.turn) * 22, y: at.y - Math.sin(at.turn) * 22 }, 1.5); ball(v, "forge/lava-bomb", at, 1.5); if (q > 0.86 && v.once(`b${i}${Math.round(to.y)}`)) v.pop("forge/flare-burst", to, 0.36, 1.35); } },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.4, 1.7); v.burst("forge/lava-bomb", o, { n: 7, r1: 84, up: 70, scale: 0.5 }); v.floorMark("shared-ink/scorch", o, 0.8, 2.2); }
    },
    // The fire takes the shape of a dragon's head and bites.
    cannondragon: {
      frames: [CH, [-0.4, "special", REAR], TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.22 * ease((b.k - 0.5) * 2)); else step(it, b, 0, 0, b.tall * 0.22 * (1 - ease(b.u / 0.5))); },
      hold(v) { const at = v.by(v.me, -8, 0, v.H * 0.95); head(v, "dragon-sigil/horned-core", v.age * 2, { ...at, turn: v.a }, 0.5 + 1.1 * v.k, { alpha: 0.35 + 0.6 * v.k }); gather(v, "forge/flame-wake", { n: 4, r: 80, up: v.H * 0.5, scale: 0.7 }); },
      beam(v, { from, to, dying }) { const q = clamp(v.age / 0.12), turn = Math.atan2(to.y - from.y, to.x - from.x), at = { x: mix(from.x, to.x, q), y: mix(from.y, to.y, q), turn }; stream(v, from, at, 0.62, 0xff6a2a, { dying }); for (let i = 0; i < 3; i++) { const k = (v.age * 2.4 + i / 3) % 1; if (k < q && !dying) v.p("forge/flare-wheel", (v.age * 4) % 1, { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) }, { scaleX: 0.7, scaleY: 1.2, rotation: turn }); } if (!dying) head(v, "dragon-sigil/horned-core", v.age * 5, at, 2 + 0.2 * Math.sin(v.age * 30)); },
      hit(v, o) { v.pop("dragon-sigil/hit-spark", v.by(o, 0, 0, o.chest), 0.34, 1.7, { tint: 0xffd08a }); v.burst("dragon-sigil/ground-splinter", o, { n: 5, r1: 70, up: 40, spin: 0 }); v.pop("forge/sacred-plume", o, 0.6, 2.3, { late: 0.1 }); }
    }
  }),

  // 怒焰球: the arena holds a stream for it; the picture is one angry ball.
  "pb-067": card("shot", { stay: 0.85 }, {
    // Grinds on at the foe before it bursts.
    ragegrind: {
      grip: { hold: 0.42, loop: 1 / 6, marks: { end: false } },
      body(it, b) { if (b.u < 0) { squash(it, 0.16 * b.k); step(it, b, Math.sin(b.u * 60) * 2 * b.k); } else if (b.u < 0.6) step(it, b, 7 + Math.sin(b.u * 70) * 1.4); },
      hold(v) { ball(v, "forge/cinder-orb", v.by(v.me, 26, 0, v.H * 0.5), 0.4 + 1.3 * ease(v.k), 14); gather(v, "forge/ember", { n: 5, r: 84, up: v.H * 0.4, along: 26, scale: 0.6 }); },
      beam(v, { from, to }) { const q = clamp(v.age / 0.16), turn = Math.atan2(to.y - from.y, to.x - from.x), held = v.age > 0.16; if (v.age < 0.5) { const at = { x: mix(from.x, to.x, q) + (held ? Math.sin(v.age * 80) * 2 : 0), y: mix(from.y, to.y, q) - 4, turn }; head(v, "forge/flame-wake", v.age * 6, { ...at, x: at.x - Math.cos(turn) * 34, y: at.y - Math.sin(turn) * 34 }, held ? 1.3 : 2.1); ball(v, "forge/cinder-orb", at, 1.8 + (held ? (v.age - 0.16) * 1.6 : 0), 22); if (held && v.every(0.05)) v.pop("shared-ink/spark", { x: at.x + (scatter(v.marks.n) - 0.5) * 50, y: at.y - 10 }, 0.24, 2.4, { tint: 0xffd98a, drift: 26 }); } else if (v.once("end")) { v.pop("forge/flare-burst", to, 0.5, 2.5); v.floorMark("shared-ink/scorch", foot(to), 0.8, 2.6); v.burst("forge/ember", foot(to), { n: 7, r1: 104, up: 54, spin: 0, scale: 0.7 }); } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.28, 1.6, { tint: 0xffc06a }); v.dustRing(o, 58, { tint: 0xe0a070 }); }
    },
    // Two flames chase each other round the way and wring the foe.
    ragetwist: {
      grip: { hold: 0.42, loop: Math.PI / 16, marks: { nobody: true } },
      frames: [RR, TH],
      body(it, b) { if (b.u >= 0 && b.u < 0.5) it.heading += 0.3 * Math.sin(b.u * 26); },
      hold(v) { for (const w of [0, Math.PI]) { const a = v.age * 9 + w; v.p("forge/sacred-plume", (v.age * 3 + w) % 1, v.by(v.me, Math.cos(a) * 34, Math.sin(a) * 34, 16), { scale: 0.4 + 0.7 * v.k }); } },
      beam(v, { from, to, dying }) { const q = clamp(v.age / 0.16), tail = clamp((v.age - 0.42) / 0.36), n = 12; if (q - tail > 0.04) for (const w of [0, Math.PI]) { const pts = Array.from({ length: n + 1 }, (_, i) => { const k = mix(tail, q, i / n), a = k * 11 - v.age * 16 + w, r = 20 * Math.sin(Math.PI * clamp(k * 0.9 + 0.08)); return { x: mix(from.x, to.x, k) - v.s * Math.cos(a) * r, y: mix(from.y, to.y, k) + v.c * Math.cos(a) * r * 0.6 - Math.sin(a) * r, behind: Math.cos(a) < 0 }; }); v.ribbon(pts, { ...INK.fire, w: 2.5 * (1 - dying) }); const tip = pts.at(-1); if (q < 1) ball(v, "forge/lava-bomb", tip, 1); } const at = missed(v, to, v.age); if (at) v.pop("forge/sacred-plume", at, 0.5, 1.8); },
      hit(v, o) { for (const [up, late] of [[16, 0], [44, 0.1], [72, 0.2]]) v.slash(o, { from: 0, to: 6.2, r: 40, up }, { ...INK.fire, w: 2.6, life: 0.36, late }); v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.44, 1.8, { late: 0.32 }); }
    },
    // Held overhead with both arms, then slammed down on the foe.
    rageslam: {
      grip: { hold: 0.148, loop: 0.012, marks: { down: false } },
      frames: [RR, [0, "melee", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) step(it, b, -6 * b.k, 0, b.tall * 0.1 * b.k); else step(it, b, 10 * Math.exp(-b.u * 5), 0, b.tall * 0.4 * Math.sin(Math.PI * clamp(b.u / 0.2))); },
      hold(v) { ball(v, "forge/lava-bomb", v.by(v.me, 0, 0, v.H * 1.15 + 18 * v.k), 0.5 + 2 * ease(v.k), 5); if (v.every(0.06)) v.pop("forge/ember", v.by(v.me, 0, 0, v.H * 1.3), 0.3, 0.6, { drift: 22 }); },
      beam(v, { to }) { const q = v.age / 0.16, floor = foot(to); if (q < 1) { const from = v.by(v.me, 0, 0, v.H * 1.4), at = { x: mix(from.x, to.x, q), y: mix(from.y, to.y, q) - 74 * Math.sin(Math.PI * q) }; v.shade({ x: mix(v.me.x, floor.x, q), y: mix(v.me.y, floor.y, q) }, 16 + 10 * q); ball(v, "forge/lava-bomb", at, 2.5, 7); } else if (v.once("down")) { v.pop("forge/funnel-rear-loop", floor, 0.55, 0.95, { layer: "under", fade: 0.5 }); v.pop("forge/funnel-front-loop", floor, 0.55, 0.95, { fade: 0.5 }); v.floorMark("shared-ink/crater", floor, 0.8, 1.1, { tint: 0xd8794a }); v.burst("forge/lava-bomb", floor, { n: 8, r1: 96, up: 74, scale: 0.55 }); } },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.4, 1.9); }
    }
  }),

  // 光吻吸取: what it takes comes home.
  "pb-070": card("shot", { land(v, at) { v.pop("fae-prism/spark", { x: at.x, y: at.y - 8 }, 0.34, 0.9); v.burst("fae-prism/petal", at, { n: 5, r1: 46, up: 26 }); v.floorMark("shared-ink/pool-s", at, 0.5, 0.9, { tint: 0xffb3cf }); } }, {
    kissblow: {
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.12 * b.k; else it.tilt = b.sign * 0.16 * Math.exp(-b.u * 5); },
      hold(v) { v.p("fae-prism/heart", (v.age * 3) % 1, v.by(v.me, 28, 0, v.H * 0.6), { scale: 0.2 + 0.7 * v.k + 0.08 * Math.sin(v.age * 24) }); },
      fly(v) { const c = v.course(lob(24, 44)); v.p("fae-prism/heart", (v.age * 4) % 1, c, { scale: 1.15, rotation: 0.3 * Math.sin(v.age * 40) }); if (v.every(0.03)) v.pop("fae-prism/glint", c, 0.26, 0.7); },
      hit(v, o) { v.pop("fae-prism/heart", v.by(o, 0, 0, o.chest), 0.34, 1.5, { grow: 0.7 }); v.pop("fae-prism/shards", v.by(o, 0, 0, o.chest), 0.4, 1.3); drink(v, o, "fae-prism/heart", { scale: 0.55 }); }
    },
    // Two breaths of petals close round the foe.
    kissring: {
      frames: [RR, TH],
      hold(v) { gather(v, "fae-prism/petal", { n: 8, r: 58, up: v.H * 0.5, scale: 1.1, turn: 9 }); },
      fly(v) { for (const w of [-1, 1]) { const c = v.course((q, u) => [w * 46 * Math.sin(Math.PI * q), mix(40, u.chest, q)]); head(v, w < 0 ? "fae-prism/left" : "fae-prism/right", v.age * 5, c, 0.95); } },
      hit(v, o) { v.ring("fae-prism/heart", o, { n: 6, r0: 74, r1: 14, up: o.chest, turn: 4, scale: 0.6, life: 0.34 }); v.ring("fae-prism/petal", o, { n: 8, r0: 30, r1: 60, up: 8, rise: 50, out: true, life: 0.46 }); drink(v, o, "fae-prism/glint", { n: 7, wide: 14 }); }
    },
    // A flower opens behind the foe and closes on it.
    kissbloom: {
      frames: [CH, SW, TH],
      body(it, b) { if (b.u < 0) it.heading -= b.side * 0.6 * ease(b.k); },
      hold(v) { v.p("fae-prism/flower", (v.age * 2) % 1, v.by(v.me, 24, 0, v.H * 0.5), { scale: 0.2 + 0.7 * v.k, rotation: v.age * 7 }); },
      fly(v) { const c = v.course(bend(44, 36)); v.p("fae-prism/flower", (v.age * 4) % 1, c, { scaleX: 1.1, scaleY: 0.6, rotation: v.age * 20 }); if (v.every(0.025)) v.pop("fae-prism/petal", c, 0.34, 1, { spin: 3 }); },
      hit(v, o) { v.add(0.56, (t, u) => { const open = t < 0.5 ? out(t / 0.3) : 1 - ease((t - 0.5) / 0.5); u.p("fae-prism/flower", (t * 2) % 1, u.by(o, -6, 0, o.chest), { scale: 0.5 + 1.9 * open, rotation: t * 1.4, layer: "under" }); }); v.pop("fae-prism/spark", v.by(o, 0, 0, o.chest), 0.3, 1.1); drink(v, o, "fae-prism/petal", { n: 8, scale: 1.2, wide: 50 }); }
    }
  }),

  // 擂鼓衝擊
  "pb-074": card("shot", { land(v, at) { v.floorMark("normal-ink/rim", at, 0.4, 1.5, { grow: 0.5 }); v.dust(at, 1); v.pop("undergrowth/briar-s", at, 0.5, 0.9); } }, {
    // Three beats, three fronts of sound.
    drumroll: {
      frames: [RR, SW, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.16 * Math.abs(Math.sin(b.k * TAU * 1.5))); },
      hold(v) { const beat = Math.abs(Math.sin(v.k * TAU * 1.5)); v.p("normal-ink/drum", (v.age * 4) % 1, v.by(v.me, 32, 0, 14), { scaleX: 1.2 + 0.25 * (1 - beat), scaleY: 1.2 - 0.3 * (1 - beat) }); },
      stay(v) { if (v.u < 0.4) v.p("normal-ink/drum", (v.age * 4) % 1, v.by(v.me, 32, 0, 14), { scaleX: 1.2, scaleY: 1.2 + 0.2 * Math.sin(v.u * 40) * (1 - v.u / 0.4) }); },
      fly(v) { const c = v.course(low(26)); for (let i = 0; i < 3; i++) { const q = v.q - i * 0.24; if (q > 0) head(v, "motion-ink/sound-front", v.age * 3 + i * 0.3, { ...c.at(q), turn: c.turn }, 1.35 - i * 0.2, { alpha: 1 - i * 0.2 }); } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.5); for (let i = 0; i < 3; i++) { const at = v.by(o, 10 + i * 24, 0, o.chest); v.pop("motion-ink/sound-front", { ...at, behind: false }, 0.34, 1.4 + i * 0.25, { late: i * 0.06, rotation: v.a, scaleY: v.c < 0 ? -1 : 1 }); } }
    },
    // Stands on the drum and stamps: the beat runs through the floor and roots shoot up.
    drumstamp: {
      frames: [RR, [0, "special", [0.36]], [0.12, "special", REAR]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, 20 + b.tall * 0.7 * Math.sin(Math.PI * clamp((b.k - 0.35) / 0.65))); else { step(it, b, 0, 0, 20 * (1 - ease((b.u - 0.4) / 0.3))); squash(it, 0.26 * Math.exp(-b.u * 12)); } },
      hold(v) { v.p("normal-ink/drum", (v.age * 4) % 1, { x: v.body.x, y: v.body.y - 8 }, { scale: 1.5, layer: "under" }); },
      stay(v) { if (v.u < 0.62) v.p("normal-ink/drum", (v.age * 4) % 1, { x: v.body.x, y: v.body.y - 8 }, { scaleX: 1.5 + 0.4 * Math.exp(-v.u * 9), scaleY: 1.5 - 0.5 * Math.exp(-v.u * 9), layer: "under", alpha: clamp((0.62 - v.u) * 6) }); if (v.once("ring")) v.floorMark("normal-ink/sonic-pressure-wave", v.body, 0.42, 1); },
      fly(v) { if (v.every(0.03)) v.pop("undergrowth/runner", v.sp((scatter(v.marks.n) - 0.5) * 14), 0.5, 1, { layer: "under", rotation: v.a }); stand(v, "undergrowth/briar-s", 0.3 + 0.3 * ((v.age * 6) % 1), v.sp(), 1.05); },
      hit(v, o) { v.pop("undergrowth/briar-l", o, 0.6, 1.25); v.floorMark("normal-ink/rim", o, 0.4, 2, { grow: 0.4 }); v.dustRing(o, 60); }
    },
    // The drums stand round the foe and beat it from all sides.
    drumcircle: {
      hold(v) { for (let i = 0; i < 4; i++) { const w = i * TAU / 4 + v.age * 5; v.p("normal-ink/drum", (v.age * 4 + i / 4) % 1, v.by(v.me, Math.cos(w) * 44, Math.sin(w) * 44, v.H * 0.5), { scale: 0.3 + 0.5 * v.k }); } },
      stay(v) { if (v.u > 0.6) return; const q = out(v.u / 0.16), from = v.by(v.me, 20, 0, v.H * 0.5); for (let i = 0; i < 4; i++) { const w = (i + 0.5) * TAU / 4, to = v.by(v.foe, Math.cos(w) * 64, Math.sin(w) * 64, 14), beat = v.u > 0.16 ? Math.abs(Math.sin((v.u - 0.16) * 24)) : 1; v.p("normal-ink/drum", (v.age * 4) % 1, { x: mix(from.x, to.x, q), y: mix(from.y, to.y, q) - 40 * Math.sin(Math.PI * q), behind: to.behind }, { scaleX: 1.15 - 0.2 * beat, scaleY: 0.85 + 0.25 * beat, alpha: clamp((0.6 - v.u) * 8) }); } },
      fly(v) { if (v.every(0.05)) v.pop("normal-ink/note", v.course(low(40)), 0.32, 0.7, { drift: 20 }); },
      hit(v, o) { for (let i = 0; i < 4; i++) { const w = (i + 0.5) * TAU / 4, at = v.by(o, Math.cos(w) * 34, Math.sin(w) * 34, o.chest * 0.8), turn = Math.atan2(o.y - o.chest * 0.8 - at.y, o.x - at.x); for (const late of [0, 0.13]) v.pop("motion-ink/sound-front", at, 0.26, 0.95, { rotation: turn, scaleY: Math.cos(turn) < 0 ? -1 : 1, late }); } v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.6); }
    }
  }),

  // 地力震波
  "pb-077": card("shot", { packs: ["burrow"], land(v, at) { v.pop("terrain/fault", at, 0.5, 1.6, { layer: "under" }); rise(v, "terrain/fault-slab", at, 0.5, 1); v.dust(at, 1.1); } }, {
    // One pillar after the other.
    powerline: {
      frames: [RR, [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.3 * Math.sin(Math.PI * clamp((b.k - 0.3) / 0.7))); else squash(it, 0.24 * Math.exp(-b.u * 10)); },
      hold(v) { v.p("shared-ink/crack", 0.8 * v.k, v.body, { layer: "under", scale: 1.3, tint: 0xb98a5a }); },
      fly(v) { if (v.every(0.042)) { const at = v.sp((v.marks.n % 2 ? 1 : -1) * 9); rise(v, "granite/strata-pillar", at, 0.46, 0.44 + 0.3 * v.q); v.dust(at, 0.7); } },
      hit(v, o) { rise(v, "granite/strata-pillar", v.by(o, 10), 0.62, 1.1); for (const w of [-1, 1]) rise(v, "granite/strata-pillar", v.by(o, -6, w * 34), 0.5, 0.7, 0.04); v.pop("granite/shale-spray", v.by(o, 0, 0, o.chest), 0.36, 1); v.dustRing(o, 72); }
    },
    // Only a swelling runs through the floor; under the foe it blows out.
    powerswell: {
      body(it, b) { if (b.u < 0) squash(it, 0.28 * ease(b.k)); },
      hold(v) { v.p("burrow/ground-cracks", 0.9 * v.k, v.body, { layer: "under", scale: 1.2 }); if (v.every(0.05)) v.pop("shared-ink/chip-b", v.by(v.body, (scatter(v.marks.n) - 0.5) * 70, (scatter(v.marks.n + 9) - 0.5) * 60, 4), 0.34, 1.4, { drift: 34, tint: 0xc99a62 }); },
      fly(v) { v.p("burrow/mound", (v.age * 5) % 1, v.sp(), { scale: 0.9 + 0.4 * v.q, layer: "under" }); if (v.every(0.05)) v.floorMark("burrow/settling-ridge", v.sp(), 0.5, 1.2, { rotation: v.a }); },
      hit(v, o) { v.pop("granite/sand-column", o, 0.56, 1.15, { fade: 0.5 }); v.burst("terrain/stratum", o, { n: 7, r0: 6, r1: 52, up: 116, life: 0.6, scale: 0.8 }); v.floorMark("shared-ink/crater", o, 0.8, 0.9, { tint: 0xb98a5a }); v.pop("burrow/eruption-clods", o, 0.5, 1); }
    },
    // Two rifts bend out and in again, and two slabs clap together.
    powerfork: {
      frames: [CH, [-0.3, "special", REAR], [0, "ranged", [0.46, 0.55]]],
      hold(v) { for (const w of [-1, 1]) v.p("terrain/fault-slab", 0, v.by(v.me, 6, w * 36, 8 + 26 * ease(v.k) + 3 * Math.sin(v.age * 12 + w)), { scale: 0.5 + 0.6 * v.k }); },
      fly(v) { if (v.every(0.026)) for (const w of [-1, 1]) { const at = v.sp(w * 58 * Math.sin(Math.PI * clamp(v.q))); v.floorMark("terrain/fault", at, 0.6, 1.5); v.pop("shared-ink/chip-c", { x: at.x, y: at.y - 6 }, 0.36, 1.6, { tint: 0xc99a62, drift: 24 }); } },
      hit(v, o) { v.add(0.5, (t, u) => { const shut = ease(t / 0.16); for (const w of [-1, 1]) u.p("terrain/fault-slab", 0, u.by(o, 0, w * mix(70, 19, shut), 24), { scale: 1.7, alpha: clamp((1 - t) * 5), rotation: w * 0.3 * (1 - shut) }); }); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.6, { late: 0.06, tint: 0xffe2b0 }); v.burst("shared-ink/chip-c", o, { n: 9, r1: 82, up: 54, scale: 2, tint: 0xc99a62, late: 0.06 }); }
    }
  }),

  // 自然能量砲
  "pb-083": card("shot", { land(v, at) { v.pop("grove/turf", at, 0.6, 1.2); v.burst("grove/sap", at, { n: 5, r1: 48, up: 30, face: true, scale: 0.7 }); } }, {
    // Leaves come together to a bud; it opens in the foe.
    naturebud: {
      hold(v) { gather(v, "grove/sap", { n: 7, r: 96, up: v.H * 0.44, along: 26, scale: 0.8 }); v.p("grove/bud-core", (v.age * 3) % 1, v.by(v.me, 26, 0, v.H * 0.44), { scale: 0.3 + 1.7 * ease(v.k) }); },
      fly(v) { const c = v.course(low()); v.tail(c, 0.55, { ...INK.wood, w: 3.4 }); ball(v, "grove/bud-core", c, 2.1, 12); v.p("shared-ink/ring", (v.age * 4) % 1, c, { scale: 0.62, tint: 0xa8f06a }); },
      hit(v, o) { v.pop("grove/leaf-crown", o, 0.6, 2.6); v.burst("grove/sap", o, { n: 10, r1: 92, z: o.chest, up: 26, face: true }); v.pop("shared-ink/ring", v.by(o, 0, 0, o.chest), 0.36, 0.9, { tint: 0xa8f06a }); }
    },
    // Two lights wind round each other.
    naturetwine: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.12 * ease(b.k)); },
      hold(v) { for (const w of [0, Math.PI]) { const a = v.age * 8 + w; v.p("grove/bud-core", (v.age * 3) % 1, v.by(v.me, Math.cos(a) * 38, Math.sin(a) * 38, 18 + 34 * v.k), { scale: 0.3 + 0.9 * v.k }); } },
      fly(v) { for (const w of [-1, 1]) { const c = v.course((q, u) => [w * 36 * Math.sin(q * TAU), mix(34, u.chest, q) + w * 16 * Math.cos(q * TAU) * (1 - q)]); v.tail(c, 0.6, { ...INK.wood, w: 2.6 }, 12); ball(v, "grove/bud-core", c, 1.3, 12); } },
      hit(v, o) { v.slash(o, { from: 0.4, to: 6.4, r: 44, up: 22 }, { ...INK.wood, w: 2.4, life: 0.4 }); v.slash(o, { from: 3.5, to: 9.5, r: 38, up: 54 }, { ...INK.wood, w: 2, life: 0.4, late: 0.05 }); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.6, { tint: 0xdcff9a }); v.burst("shared-ink/twinkle", o, { n: 8, r1: 70, up: 70, scale: 1.6, tint: 0xc8ff8a }); }
    },
    // Rolls, and where it rolled there is grass.
    naturemeadow: {
      body(it, b) { if (b.u < 0) squash(it, 0.22 * ease(b.k)); },
      hold(v) { ball(v, "grove/bud-core", v.by(v.body, 28, 0, 6 + 12 * v.k), 0.4 + 1.5 * v.k, 5); v.p("grove/turf", 0.7 * v.k, v.body, { scale: 1.1, layer: "under" }); },
      fly(v) { ball(v, "grove/bud-core", v.sp(0, 26), 2, 16); v.shade(v.floor, 18); if (v.every(0.032)) { const at = v.sp((scatter(v.marks.n) - 0.5) * 26, 0, 16); v.pop("grove/turf", at, 0.75, 0.7 + 0.4 * scatter(v.marks.n + 5), { fade: 0.75 }); } },
      hit(v, o) { v.ring("grove/turf", o, { n: 7, r0: 14, r1: 62, up: 0, out: true, turn: 0.4, life: 0.66, speed: 1, rotation: 0 }); ball(v, "grove/bud-core", v.by(o, 0, 0, 34), 1.9, 16); v.pop("grove/leaf-crown", v.by(o, 0, 0, 6), 0.56, 2.2, { drift: 20 }); v.pop("shared-ink/flash-m", v.by(o, 0, 0, o.chest), 0.3, 1.4, { tint: 0xcaff7a }); }
    }
  }),

  // 火舞彈: the dance is the wind-up.
  "pb-091": card("shot", { land(v, at) { v.pop("forge/ember", at, 0.46, 1.6); v.floorMark("shared-ink/scorch", at, 0.7, 1.3); } }, {
    // Turns with four flames round it and lets them all go.
    danceturn: {
      body(it, b) { if (b.u < 0) spin(it, b, 2 * ease(b.k)); },
      hold(v) { for (let i = 0; i < 4; i++) { const w = v.side * (TAU * 2 * ease(v.k) + i * TAU / 4), at = v.by(v.me, Math.cos(w) * 46, Math.sin(w) * 46, v.H * 0.42), next = v.by(v.me, Math.cos(w + 0.1 * v.side) * 46, Math.sin(w + 0.1 * v.side) * 46, v.H * 0.42); head(v, "forge/flame-wake", v.age * 5, { ...at, turn: Math.atan2(next.y - at.y, next.x - at.x) }, 0.4 + 0.7 * v.k); } },
      fly(v) { for (const w of [-1.5, -0.5, 0.5, 1.5]) { const c = v.course((q, u) => [w * 44 * Math.sin(Math.PI * q), mix(34, u.chest, q) + 14 * (1.5 - Math.abs(w)) * Math.sin(Math.PI * q)]); head(v, "forge/flame-wake", v.age * 5 + w, c, 1.25); } },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.42, 1.8); v.ring("forge/ember", o, { n: 6, r0: 14, r1: 74, up: 6, out: true, scale: 0.8, rotation: 0, life: 0.46 }); }
    },
    // A snake of fire winds along and coils up round the foe.
    dancesnake: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 14 * b.side * Math.sin(b.k * TAU * 1.5) * b.k); },
      hold(v) { const w = v.age * 7; v.ribbon(Array.from({ length: 11 }, (_, i) => v.by(v.me, Math.cos(w - i * 0.36) * 42, Math.sin(w - i * 0.36) * 42 * v.side, 10 + i * 0.4 + 46 * v.k)), { ...INK.fire, w: 2.4 * v.k + 0.4 }); },
      fly(v) { const c = v.course((q, u) => [48 * v.side * Math.sin(q * TAU * 1.25) * (1 - 0.55 * q) * (q < 0.96 ? 1 : 0.6), mix(30, u.chest, q)]); v.tail(c, 0.62, { ...INK.fire, w: 3.2 }, 14); head(v, "forge/flame-wake", v.age * 5, c, 1.7); },
      hit(v, o) { v.add(0.56, (t, u) => { const at = 11 * ease(t / 0.75); u.ribbon(Array.from({ length: 13 }, (_, i) => { const w = at - i * 0.34; return u.by(o, Math.cos(w) * 38, Math.sin(w) * 38 * u.side, 8 + clamp((at - i * 0.34) / 11) * 78); }), { ...INK.fire, w: 3 * (1 - t * 0.5) }); }); v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.34, 1.2); v.pop("forge/sacred-plume", o, 0.5, 2, { late: 0.3 }); }
    },
    // Steps left and right; flames answer each step all the way over.
    dancesteps: {
      frames: [CH, [-0.7, "special", REAR], [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) { const w = b.k * TAU * 1.5; step(it, b, 0, 18 * b.side * Math.sin(w), b.tall * 0.24 * Math.abs(Math.sin(w * 2))); } },
      hold(v) { if (v.every(0.13)) v.pop("forge/ember", { x: v.me.x, y: v.body.y }, 0.4, 0.8); },
      fly(v) { if (v.every(0.04)) { const w = v.marks.n % 2 ? 1 : -1; v.pop("forge/sacred-plume", v.sp(w * v.side * (30 - 20 * clamp(v.q))), 0.48, 0.8 + 0.5 * v.q); } },
      hit(v, o) { v.pop("forge/sacred-plume", o, 0.56, 2.5); for (const w of [-1, 1]) v.pop("forge/sacred-plume", v.by(o, -8, w * 38), 0.46, 1.5, { late: w * v.side > 0 ? 0.06 : 0.14 }); v.floorMark("forge/shock-rim", o, 0.4, 1.8, { grow: 0.4 }); }
    }
  }),

  // 預知念砸: it was seen before it falls.
  "pb-118": card("shot", { land(v, at) { v.pop("psion/shock", { x: at.x, y: at.y - 14 }, 0.4, 1); v.floorMark("psion/seal", at, 0.5, 1.4); } }, {
    // An eye opens over the foe; the comet falls out of it.
    foreseeeye: {
      frames: [RR, TH],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.14 * (b.u < 0 ? ease(b.k) : 1 - ease(b.u / 0.5))); },
      hold(v) { const at = v.by(v.foe, 0, 0, 158); v.p("psion/eye", 0.8 * v.k, at, { scaleX: 1.5, scaleY: 0.2 + 1.2 * ease(v.k) }); v.p("psion/seal", (v.age * 2) % 1, v.foe, { scale: 0.6 + 0.8 * v.k, layer: "under", alpha: 0.8 }); },
      stay(v) { if (v.u < 0.4) v.p("psion/eye", 0.6, v.by(v.foe, 0, 0, 158), { scaleX: 1.5, scaleY: 1.4 * (1 - ease(v.u / 0.4)) }); },
      fly(v) { const q = clamp(v.q), at = v.by(v.foe, 0, 0, mix(156, v.chest, q * q)); v.ribbon([v.by(v.foe, 0, 0, 156), at], { ...INK.moon, w: 1.8 }); head(v, "psion/comet", v.age * 4, { ...at, turn: Math.PI / 2 }, 1.5); },
      hit(v, o) { v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.42, 1.9); v.floorMark("shared-ink/crater-s", o, 0.7, 1.7, { tint: 0xa58ae0 }); v.dustRing(o, 66, { tint: 0xcdbbf5 }); }
    },
    // Three of them out of three sides, at the same moment.
    foreseethree: {
      hold(v) { v.p("psion/lens", (v.age * 2) % 1, v.by(v.foe, 0, 0, 34), { scale: 2.8 - 1.5 * ease(v.k), rotation: v.age * 2 }); v.p("psion/lumen", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 1.05), { scale: 0.4 + 0.6 * v.k }); },
      fly(v) { const q = clamp(v.q); for (let i = 0; i < 3; i++) { const w = i * TAU / 3 + 0.5, r = 118 * (1 - q), at = v.by(v.foe, Math.cos(w) * r, Math.sin(w) * r, mix(118, v.chest, q)), to = v.by(v.foe, 0, 0, v.chest); head(v, "psion/comet", v.age * 4 + i / 3, { ...at, turn: Math.atan2(to.y - at.y, to.x - at.x) }, 1); } },
      hit(v, o) { v.pop("psion/nova-star", v.by(o, 0, 0, o.chest), 0.42, 1.8, { spin: 1 }); for (let i = 0; i < 3; i++) v.pop("psion/shock", v.by(o, Math.cos(i * TAU / 3 + 0.5) * 26, Math.sin(i * TAU / 3 + 0.5) * 26, o.chest), 0.36, 0.9, { late: i * 0.03 }); }
    },
    // Thrown into one mirror, out of the other behind the foe.
    foreseemirror: {
      frames: [CH, DR, TH],
      hold(v) { stand(v, "psion/mirror", (v.age * 2) % 1, v.by(v.me, 46, 0, v.H * 0.42), 0.3 + 0.8 * v.k); stand(v, "psion/mirror", (v.age * 2) % 1, v.by(v.foe, 74, 0, 46), 0.3 + 0.9 * v.k, { alpha: v.k }); },
      stay(v) { if (v.u > 0.5) return; const alpha = clamp((0.5 - v.u) * 5); stand(v, "psion/mirror", (v.age * 2) % 1, v.by(v.me, 46, 0, v.H * 0.42), 1.1, { alpha }); stand(v, "psion/mirror", (v.age * 2) % 1, v.by(v.foe, 74, 0, 46), 1.2, { alpha }); },
      fly(v) { if (v.q < 0.36) head(v, "psion/comet", v.age * 4, { ...v.by(v.me, 46 * v.q / 0.36, 0, v.H * 0.42), turn: v.a }, 1.1); else { const q = clamp((v.q - 0.36) / 0.64), at = v.by(v.foe, mix(74, 0, q), 0, mix(46, v.chest, q)); head(v, "psion/comet", v.age * 4, { ...at, behind: false, turn: v.a + Math.PI }, 1.4); } },
      hit(v, o) { v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.4, 1.6); v.burst("psion/star", o, { n: 6, aim: Math.PI, wide: 2.2, r1: 92, z: o.chest, up: 22, scale: 0.5 }); v.pop("psion/pulse", v.by(o, -14, 0, o.chest), 0.34, 1.3, { rotation: v.a + Math.PI }); }
    }
  }),

  // 熱浪
  "pb-131": card("shot", { land(v, at) { v.pop("forge/sacred-plume", at, 0.5, 1.5); v.floorMark("forge/coal-scar", at, 0.8, 2); } }, {
    // A wall of fire as wide as the way.
    heatwall: {
      frames: [RR, TH],
      hold(v) { v.wall("forge/ember", (v.age * 3) % 1, v.body, 34, { n: 3, gap: 26, scale: 0.3 + 0.6 * v.k }); },
      fly(v) { v.wall("forge/sacred-plume", (v.age * 4) % 1, v.floor, 0, { n: v.q > 0.5 ? 5 : 3, gap: 27, scale: 0.9 + 0.6 * v.q }); if (v.every(0.06)) v.floorMark("shared-ink/scorch", v.sp((scatter(v.marks.n) - 0.5) * 60), 0.7, 1.3); },
      hit(v, o) { v.add(0.4, (t, u) => u.wall("forge/sacred-plume", (t * 2) % 1, o, mix(4, 66, out(t)), { n: 5, gap: 30, scale: 1.6 * (1 - 0.3 * t), alpha: clamp((1 - t) * 3) })); v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.4, 1.6); }
    },
    // Breath one can hardly see: waves of hot air, wider and wider.
    heatbreath: {
      body(it, b) { if (b.u < 0) { const e = ease(b.k); it.scaleX *= 1 + 0.2 * e; it.scaleY *= 1 + 0.08 * e; it.tilt = -b.sign * 0.14 * e; } else it.tilt = b.sign * 0.14 * (1 - ease(b.u / 0.5)); },
      hold(v) { gather(v, "shared-ink/puff-s", { n: 7, r: 110, up: v.H * 0.5, along: 20, scale: 1.4, tint: 0xffb066, turn: 2 }); },
      fly(v) { const c = v.course(low(38)); for (let i = 0; i < 4; i++) { const q = v.q - i * 0.17; if (q <= 0.02) continue; const o = v.on(q), r = 16 + 46 * q; v.ribbon(Array.from({ length: 9 }, (_, n) => { const w = (n / 8 - 0.5) * 2.2; return { ...v.by(o, Math.cos(w) * r - r * 0.6, Math.sin(w) * r, 34 + 5 * Math.sin(n * 1.6 + v.age * 30)), behind: false }; }), { ...INK.fire, w: 1.9, alpha: 0.95 - i * 0.16 }); } if (v.every(0.03)) v.pop("forge/ember", { x: c.x, y: c.y + 14 }, 0.32, 0.6, { drift: 20 }); },
      hit(v, o) { for (let i = 0; i < 3; i++) v.add(0.34, (t, u) => { const r = 40 + 34 * out(t) + i * 6; u.ribbon(Array.from({ length: 9 }, (_, n) => { const w = (n / 8 - 0.5) * 2.2; return { ...u.by(o, Math.cos(w) * r - 20, Math.sin(w) * r, 18 + i * 22), behind: false }; }), { ...INK.fire, w: 2 * (1 - t) + 0.4 }); }, i * 0.05); v.pop("forge/ember", v.by(o, 0, 0, 16), 0.5, 2); }
    },
    // The floor itself begins to glow and boils over.
    heatfloor: {
      frames: [CH, [0, "ranged", [0.46, 0.55]], [0.2, "special", REAR]],
      body(it, b) { if (b.u < 0) squash(it, 0.2 * ease(b.k)); else squash(it, 0.24 * Math.exp(-b.u * 9)); },
      hold(v) { v.p("forge/coal-scar", 0.9 * v.k, v.body, { layer: "under", scale: 1 + 2 * v.k }); },
      fly(v) { if (v.every(0.04)) { const at = v.sp((scatter(v.marks.n) - 0.5) * 46); v.floorMark("forge/coal-scar", at, 0.8, 1.7); v.pop("forge/ember", at, 0.4, 0.9 + 0.4 * v.q, { late: 0.05 }); } },
      hit(v, o) { v.pop("forge/funnel-rear-loop", o, 0.56, 1, { layer: "under", fade: 0.55 }); v.pop("forge/funnel-front-loop", o, 0.56, 1, { fade: 0.55 }); v.floorMark("forge/coal-scar", o, 0.9, 3); v.burst("forge/lava-bomb", o, { n: 5, r1: 60, up: 88, scale: 0.5 }); }
    }
  }),

  // 泥巴彈
  "pb-185": card("shot", { land(v, at) { v.pop("terrain/mud-splat", at, 0.6, 1.4, { layer: "under", from: 0.3 }); v.burst("terrain/clay-clod", at, { n: 5, r1: 44, up: 26, scale: 0.4 }); stain(v, at, MUD, 0.9); } }, {
    mudlob: {
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.22 * ease(b.k); else it.tilt = b.sign * 0.26 * Math.exp(-b.u * 6); },
      hold(v) { ball(v, "terrain/clay-clod", v.by(v.me, -18, 0, v.H * 0.62), 0.4 + 1.1 * v.k, 4); },
      fly(v) { const c = v.course(lob(66, 44)); v.shade({ x: c.x, y: c.floor }, 14); ball(v, "terrain/clay-clod", c, 1.7, 10); if (v.every(0.03)) v.pop("shared-ink/drop", c, 0.3, 1.6, { tint: MUD, drift: -26 }); },
      hit(v, o) { v.pop("terrain/mud-splat", v.by(o, 0, 0, o.chest), 0.5, 2, { from: 0.25 }); v.burst("terrain/clay-clod", o, { n: 8, r1: 78, z: o.chest, up: 34, scale: 0.55 }); stain(v, o, MUD, 1.4); }
    },
    // Rolls and picks up more on the way.
    mudroll: {
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); },
      hold(v) { ball(v, "terrain/clay-clod", v.by(v.body, 26, 0, 8), 0.4 + 0.6 * v.k, 6); },
      fly(v) { const size = 0.9 + 1.4 * clamp(v.q); ball(v, "terrain/clay-clod", v.sp(0, 9 * size), size, 18); v.shade(v.floor, 9 * size); if (v.every(0.028)) stain(v, v.sp(0, 0, 8), MUD, 0.4 + 0.4 * v.q, 0.6); },
      hit(v, o) { v.pop("shared-ink/puff-l", v.by(o, 0, 0, 26), 0.44, 1.1, { tint: 0xa8744a }); v.burst("terrain/mud-dart", o, { n: 9, r1: 92, up: 40, face: true, scale: 0.8 }); v.ring("terrain/clay-clod", o, { n: 6, r0: 12, r1: 60, up: 8, out: true, scale: 0.8 }); stain(v, o, MUD, 1.8, 0.9); }
    },
    // A whole mouthful; it sticks and runs down.
    mudspray: {
      body(it, b) { if (b.u < 0) { it.scaleX *= 1 + 0.18 * ease(b.k); step(it, b, -20 * ease(b.k), 0, b.tall * 0.14 * Math.abs(Math.sin(b.k * 7))); } else if (b.u < 0.4) step(it, b, -20 * (1 - b.u / 0.4), 10 * b.side * Math.sin(b.u * 34) * (1 - b.u / 0.4)); },
      hold(v) { gather(v, "shared-ink/drop", { n: 6, r: 60, up: v.H * 0.5, along: 20, scale: 2, tint: MUD }); },
      fly(v) { for (let i = 0; i < 5; i++) { const w = i - 2, c = v.course((q, u) => [w * 19 * Math.sin(Math.PI * Math.min(1, q * 0.9 + 0.1)), mix(38, u.chest + (i % 2 ? 12 : -10), q) + 12 * Math.sin(Math.PI * q)]); head(v, "terrain/mud-dart", v.age * 4 + i, i % 2 ? { ...c.at(v.q - 0.08), turn: c.turn } : c, 0.95); } },
      hit(v, o) { v.add(0.7, (t, u) => { for (let i = 0; i < 5; i++) { const k = scatter(i + 3); u.p("terrain/mud-splat", 0.45, { ...u.by(o, 4, (i - 2) * 9, mix(24 + k * 44, 4, ease(t * (0.6 + 0.5 * k)))), behind: false }, { scaleX: 0.6 + 0.3 * k, scaleY: 0.6 + 0.6 * t, alpha: clamp((1 - t) * 4) }); } }); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.28, 1.3, { tint: 0xe0b080 }); stain(v, o, MUD, 1.2, 0.9); }
    }
  }),

  // 泥水巨浪
  "pb-187": card("shot", { packs: ["turning-tides"], land(v, at) { v.add(0.34, (t, u) => mudWave(u, at, 0.9, 0.8 * (1 - t), clamp((1 - t) * 4))); v.pop("estuary/mud-bed", at, 0.7, 1.5, { layer: "under" }); v.pop("estuary/impact-spray", at, 0.4, 1.2, { tint: 0xc49a6a }); } }, {
    // One front, as wide as the way.
    muddyfront: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, -10 * ease(b.k), 0, b.tall * 0.14 * b.k); },
      hold(v) { mudWave(v, { x: v.body.x, y: v.body.floor ?? v.body.y }, 0.12 + 0.4 * ease(v.k)); },
      fly(v) { mudWave(v, v.floor, 0.72 + 0.33 * v.q); if (v.every(0.05)) stain(v, v.sp((scatter(v.marks.n) - 0.5) * 60), 0xa87c4c, 0.9, 0.6); },
      hit(v, o) { mudCrash(v, o); v.pop("estuary/impact-spray", v.by(o, 0, 0, 24), 0.4, 2.3, { tint: 0xe2c296 }); stain(v, o, 0xa87c4c, 1.8, 0.9); }
    },
    // Swings out and takes the foe in the side.
    muddyflank: {
      body(it, b) { if (b.u < 0) it.heading -= b.side * 0.5 * ease(b.k); else it.heading += b.side * 0.4 * Math.exp(-b.u * 5); },
      hold(v) { v.p("estuary/mud-bed", 0, v.by(v.body, 0, v.side * 34), { scale: 0.4 + v.k, layer: "under" }); gather(v, "shared-ink/drop", { n: 5, r: 54, up: 12, scale: 1.8, tint: 0xb98a58 }); },
      fly(v) { const c = v.course((q) => [96 * v.side * Math.sin(Math.PI * Math.min(1, q * 0.94 + 0.06)), 0]); v.tail({ ...c, at: (q) => { const p = c.at(q); return { ...p, y: p.y - 8 }; } }, 0.55, { ...INK.earth, w: 3.4 }); mudWave(v, { x: c.x - v.c * 30, y: c.floor }, 0.7 + 0.3 * v.q); },
      hit(v, o) { v.slash(o, { from: 2.3, to: -1.6, r: 56, up: 20, lean: 0.1 }, { ...INK.earth, w: 4, life: 0.42 }); mudCrash(v, o); v.burst("shared-ink/drop", o, { n: 10, aim: -v.side * 1.3, wide: 1.6, r1: 110, up: 40, scale: 2.2, tint: 0xc49a6a }); v.pop("estuary/break-foam", v.by(o, 0, -v.side * 18, 14), 0.42, 1.8, { tint: 0xe2c296 }); }
    },
    // Creeps up as a puddle and closes over the foe.
    muddyclose: {
      frames: [CH, [0, "ranged", [0.46, 0.55]], [0.26, "special", REAR]],
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); },
      hold(v) { v.p("estuary/mud-bed", 0, v.body, { scale: 0.5 + 1.1 * v.k, layer: "under" }); },
      fly(v) { v.p("estuary/mud-bed", 0, v.sp(), { scaleX: 0.9 + 0.8 * v.q, scaleY: 0.9 + 0.5 * v.q, layer: "under" }); if (v.every(0.04)) v.pop("shared-ink/drop", v.sp((scatter(v.marks.n) - 0.5) * 40, 6), 0.3, 2, { tint: 0xb98a58, drift: 18 }); },
      hit(v, o) { v.floorMark("estuary/mud-bed", o, 0.8, 2.1); v.add(0.56, (t, u) => { const up = t < 0.3 ? out(t / 0.3) : 1 - ease((t - 0.45) / 0.55); for (const w of [-1, 1]) { const tall = 0.08 + 0.8 * up; u.p("turning-tides/mud-wave", (t * 3) % 1, { x: o.x + w * mix(110, 66, up), y: o.y + (w < 0 ? -3 : 5) }, { scaleX: -w * 0.72, scaleY: tall, layer: w < 0 ? "under" : "top" }); } }); v.pop("estuary/impact-spray", v.by(o, 0, 0, o.chest + 16), 0.4, 2, { late: 0.1, tint: 0xe2c296 }); }
    }
  }),

  // 神秘火球
  "pb-188": card("shot", { packs: ["psion", "dragon-sigil"], land(v, at) { v.pop("forge/wisp", at, 0.46, 1.5); v.pop("shared-ink/twinkle", { x: at.x, y: at.y - 10 }, 0.4, 2, { tint: VIOLET, drift: 24 }); } }, {
    mysticorbit: {
      frames: [RR, TH],
      hold(v) { for (let i = 0; i < 3; i++) { const w = v.age * 7 * v.side + i * TAU / 3; v.p("forge/wisp", (v.age * 3 + i / 3) % 1, v.by(v.me, Math.cos(w) * 42, Math.sin(w) * 42, 20 + 20 * v.k), { scale: 0.3 + 0.55 * v.k }); } },
      fly(v) { const c = v.course(low(36)); for (let i = 0; i < 3; i++) { const w = i * TAU / 3 + v.q * 8, r = 34 * (1 - 0.8 * clamp(v.q)); v.p("forge/wisp", (v.age * 4 + i / 3) % 1, { x: c.x - v.s * Math.cos(w) * r, y: c.y + 8 + v.c * Math.cos(w) * r * 0.6 - Math.sin(w) * r, behind: Math.cos(w) < 0 }, { scale: 0.95 }); } },
      hit(v, o) { v.pop("forge/wisp", v.by(o, 0, 0, 12), 0.52, 2.5); v.ring("shared-ink/twinkle", o, { n: 8, r0: 16, r1: 72, up: o.chest, out: true, scale: 1.8, tint: VIOLET }); }
    },
    // Is gone half way over and comes back beside the foe.
    mysticblink: {
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.1 * Math.sin(b.k * 9) * b.k); },
      hold(v) { v.p("forge/wisp", (v.age * 3) % 1, v.by(v.me, 26, 0, v.H * 0.34), { scale: 0.3 + 0.9 * v.k, alpha: 0.5 + 0.5 * Math.abs(Math.sin(v.age * 7)) }); },
      fly(v) { const c = v.course(low(36)); if (v.q < 0.42) head(v, "forge/wisp", v.age * 4, { ...c, turn: 0 }, 1.25); else if (v.once("gone")) { v.pop("psion/shock", c, 0.3, 0.7); v.pop("psion/shock", v.by(v.foe, 0, v.side * 78, 40), 0.3, 0.7); } if (v.q > 0.62) { const q = clamp((v.q - 0.62) / 0.38), at = v.by(v.foe, 0, v.side * mix(78, 0, q), 34); v.ribbon([v.by(v.foe, 0, v.side * 78, 38), { ...at, y: at.y - 4 }], { ...INK.moon, w: 1.8 }); v.p("forge/wisp", (v.age * 4) % 1, at, { scale: 1.4 }); } },
      hit(v, o) { v.pop("forge/wisp", v.by(o, 0, 0, 14), 0.46, 2); v.burst("shared-ink/twinkle", o, { n: 9, aim: -v.side * 1.5, wide: 1.8, r1: 96, z: o.chest, up: 18, scale: 1.8, tint: VIOLET }); v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.34, 1.3); }
    },
    // Goes through a ring, comes out as two, and the ring follows.
    mysticring: {
      frames: [CH, DR, TH],
      hold(v) { stand(v, "dragon-sigil/fume-coil", v.age * 3, v.by(v.me, 44, 0, v.H * 0.46), 0.5 + 1.5 * v.k); v.p("forge/wisp", (v.age * 3) % 1, v.by(v.me, 14, 0, v.H * 0.36), { scale: 0.2 + 0.6 * v.k }); },
      stay(v) { if (v.u < 0.24) { const q = v.u / 0.24, a = v.by(v.me, 44, 0, v.H * 0.46), b = v.by(v.foe, 0, 0, 36); stand(v, "dragon-sigil/fume-coil", v.age * 3, { x: mix(a.x, b.x, ease(q)), y: mix(a.y, b.y, ease(q)) }, 2 - 0.2 * q); } },
      fly(v) { for (const w of [-1, 1]) { const c = v.course((q, u) => [w * 44 * Math.sin(Math.PI * clamp((q - 0.12) / 0.88)), mix(34, u.chest, q)]); v.tail(c, 0.3, { ...INK.moon, w: 1.5 }); v.p("forge/wisp", (v.age * 4) % 1, { ...c, y: c.y + 10 }, { scale: 0.95 }); } },
      hit(v, o) { for (const w of [-1, 1]) v.pop("forge/wisp", v.by(o, 0, w * 16, 10), 0.48, 1.7, { late: w > 0 ? 0.05 : 0 }); v.add(0.44, (t, u) => { u.p("dragon-sigil/fume-coil", (t * 3) % 1, u.by(o, 0, 0, o.chest), { scaleX: mix(2.6, 1.1, ease(t * 1.6)), scaleY: mix(1.2, 0.5, ease(t * 1.6)), alpha: clamp((1 - t) * 4) }); }); }
    }
  }),

  // 過熱火球
  "pb-194": card("shot", { packs: ["estuary"], land(v, at) { v.pop("forge/flare-burst", { x: at.x, y: at.y - 10 }, 0.4, 1.3); v.floorMark("shared-ink/scorch", at, 0.8, 1.8); } }, {
    // Swells on its way until it bursts.
    overheatswell: {
      body(it, b) { if (b.u < 0) step(it, b, Math.sin(b.u * 64) * 1.8 * b.k); else step(it, b, -16 * Math.sin(Math.PI * clamp(b.u / 0.5))); },
      hold(v) { ball(v, "forge/cinder-orb", v.by(v.me, 26, 0, v.H * 0.44), 0.3 + 0.4 * v.k + 0.1 * Math.sin(v.age * 40) * v.k, 12); },
      fly(v) { const c = v.course(low()), size = 0.7 + 1.7 * clamp(v.q) ** 1.4; v.tail(c, 0.36, { ...INK.fire, w: 1.4 + 1.4 * v.q }); ball(v, "forge/cinder-orb", c, size + 0.1 * Math.sin(v.age * 70), 14); },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.5, 2.5); v.floorMark("forge/shock-rim", o, 0.44, 2.2, { grow: 0.6 }); v.dustRing(o, 78, { tint: 0xf0a070, n: 11 }); }
    },
    // White hot: the body steams, the ball drips.
    overheatdrip: {
      frames: [CH, [-0.5, "special", REAR], TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.1 * ease(b.k)); else squash(it, 0.12 * Math.sin(Math.PI * clamp(b.u / 0.6))); },
      hold(v) { if (v.every(0.07)) v.pop("estuary/steam", v.by(v.me, (scatter(v.marks.n) - 0.5) * 34, 0, v.H * 0.8), 0.44, 0.9, { drift: 34 }); v.p("forge/lava-bomb", (v.age * 3) % 1, v.by(v.me, 26, 0, v.H * 0.48), { scale: 0.4 + 1.2 * v.k }); },
      stay(v) { if (v.u < 0.6 && v.every(0.07, "s")) v.pop("estuary/steam", v.by(v.me, (scatter(v.marks.s) - 0.5) * 40, 0, v.H * 0.75), 0.46, 1.1, { drift: 38 }); },
      fly(v) { const c = v.course(lob(14)); v.p("forge/lava-bomb", (v.age * 4) % 1, c, { scale: 1.75, tint: 0xfff0b0 }); if (v.every(0.028)) { const from = { x: c.x, y: c.y + 8 }, floor = c.floor; v.add(0.4, (t, u) => { if (t < 0.4) u.p("shared-ink/drop", 0.3, { x: from.x, y: mix(from.y, floor, (t / 0.4) ** 2) }, { scale: 2.2, tint: 0xffb13a }); else u.p("forge/coal-scar", 0.6, { x: from.x, y: floor }, { layer: "under", scale: 0.9, alpha: clamp((1 - t) * 3) }); }); } },
      hit(v, o) { v.burst("forge/lava-bomb", o, { n: 9, r1: 88, z: o.chest, up: 52, scale: 0.6, life: 0.56 }); v.pop("shared-ink/puff-l", v.by(o, 0, 0, o.chest), 0.5, 1.2, { tint: 0xffe6cf, drift: 26 }); v.floorMark("forge/coal-scar", o, 0.9, 2.8); }
    },
    // Cannot hold it any more: it goes off three times, the last time in the foe.
    overheatchain: {
      body(it, b) { if (b.u >= 0 && b.u < 0.6) step(it, b, -8 * Math.abs(Math.sin(b.u * 14)) * (1 - b.u / 0.6)); },
      hold(v) { ball(v, "forge/flare-wheel", v.by(v.me, 26, 0, v.H * 0.44), 0.4 + 0.7 * v.k, 24); },
      fly(v) { const c = v.course((q, u) => [0, mix(34, u.chest, q) + 34 * Math.abs(Math.sin(Math.PI * 3 * q))]); ball(v, "forge/flare-wheel", c, 1.05, 26); for (const [n, q] of [[0, 0.33], [1, 0.67]]) if (v.q > q && v.once(`c${n}`)) { v.pop("forge/flare-burst", c, 0.4, 1.1 + n * 0.3); v.floorMark("shared-ink/scorch", v.sp(), 0.7, 1.4); } },
      hit(v, o) { v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.46, 1.9); v.pop("forge/flare-burst", v.by(o, 16, v.side * 18, o.chest + 24), 0.36, 1.2, { late: 0.1 }); v.pop("forge/stone-impact", v.by(o, 0, 0, o.chest), 0.3, 1.5, { tint: 0xffd49a }); }
    }
  }),

  // 碎岩拳
  "pb-233": card("shot", { packs: ["granite"], land(v, at) { v.floorMark("shared-ink/crack", at, 0.6, 1.2, { tint: 0x8d7355 }); v.burst("martial/stone", at, { n: 5, r1: 54, up: 34, scale: 0.26 }); v.dust(at, 1); } }, {
    // The fist itself flies.
    smashrocket: {
      frames: [CH, SW, [0, "melee", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) step(it, b, -12 * ease(b.k)); },
      hold(v) { head(v, "martial/drive", v.age * 3, { ...v.by(v.me, -8, v.side * 14, v.H * 0.45), turn: v.a }, 0.4 + 0.7 * v.k); gather(v, "martial/stone", { n: 4, r: 74, up: v.H * 0.4, scale: 0.2 }); },
      fly(v) { const c = v.course(low()); head(v, "martial/drive", v.age * 5, c, 1.4); if (v.every(0.03)) v.pop("shared-ink/chip-c", { x: c.x - v.c * 30, y: c.y - v.s * 30 }, 0.32, 1.7, { tint: 0xb99f7a, drift: -20 }); },
      hit(v, o) { v.pop("martial/break-face", v.by(o, 0, 0, o.chest), 0.42, 1.15); v.burst("martial/stone", o, { n: 7, wide: 2.4, r1: 100, z: o.chest, up: 36, scale: 0.3 }); v.dustRing(o, 58); }
    },
    // Lifts a rock out of the floor, knocks it to pieces and the pieces fly.
    smashrock: {
      frames: [RR, [-0.2, "melee", [0.24]], [0, "melee", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) it.heading -= b.side * 0.3 * ease(b.k); else step(it, b, 12 * Math.exp(-b.u * 7)); },
      hold(v) { v.p("granite/moss-boulder", 0, v.by(v.me, 40, 0, 8 + 26 * ease(v.k)), { scale: 0.72 * clamp(v.k * 3), rotation: 0.1 * Math.sin(v.age * 16) }); if (v.k < 0.4) v.p("shared-ink/puff-m", v.k * 2.4, v.by(v.body, 40, 0, 6), { scale: 1.3, tint: 0xd9cbb2 }); },
      stay(v) { if (v.once("blow")) { v.pop("shared-ink/hit", v.by(v.me, 34, 0, 34), 0.24, 1.6); v.pop("shared-ink/puff-l", v.by(v.me, 46, 0, 24), 0.4, 0.9, { tint: 0xd9cbb2 }); } },
      fly(v) { for (let i = 0; i < 6; i++) { const k = scatter(i + 2), w = i - 2.5, c = v.course((q, u) => [w * 15 * Math.sin(Math.PI * Math.min(1, q * 0.85 + 0.15)), mix(34, u.chest + (k - 0.5) * 34, q) + 16 * k * Math.sin(Math.PI * q)]); v.p(i % 2 ? "martial/stone" : "granite/basalt-core", 0, c.at(v.q - k * 0.12), { scale: 0.3 + 0.16 * k, rotation: v.age * (14 + 8 * k) }); } },
      hit(v, o) { v.pop("granite/shale-spray", v.by(o, 0, 0, o.chest), 0.4, 1.15); v.burst("granite/basalt-core", o, { n: 6, r1: 84, z: o.chest, up: 44, scale: 0.26 }); v.pop("granite/salt-dust", v.by(o, 0, 0, 12), 0.44, 1); }
    },
    // Strikes the floor; the crack runs over and a fist of stone comes up.
    smashfloor: {
      frames: [RR, [0, "melee", [0.55]], [0.2, "special", REAR]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.5 * Math.sin(Math.PI * clamp((b.k - 0.3) / 0.7))); else squash(it, 0.3 * Math.exp(-b.u * 9)); },
      hold(v) { v.p("martial/focus-lines", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.4), { scale: 0.7 * v.k, alpha: 0.7 }); },
      stay(v) { if (v.once("pound")) { v.floorMark("shared-ink/crater-s", v.body, 0.6, 1.5); v.dustRing(v.body, 50); } },
      fly(v) { if (v.every(0.034)) { v.floorMark("shared-ink/crack", v.sp((scatter(v.marks.n) - 0.5) * 12), 0.6, 1.1, { tint: 0x8d7355, rotation: v.a }); v.pop("martial/stone", v.sp((scatter(v.marks.n + 4) - 0.5) * 26, 6), 0.34, 0.24, { drift: 34, spin: 3 }); } },
      hit(v, o) { rise(v, "granite/strata-pillar", o, 0.56, 1.05); v.pop("martial/break-face", v.by(o, 0, 0, o.chest + 10), 0.36, 0.95); v.floorMark("shared-ink/crater", o, 0.7, 0.9); v.burst("martial/stone", o, { n: 6, r1: 58, up: 74, scale: 0.28 }); }
    }
  }),

  // 極寒冰彈
  "pb-249": card("shot", { packs: ["kit-frost"], land(v, at) { v.pop("glacier/ice-impact", { x: at.x, y: at.y - 6 }, 0.4, 1.9); v.floorMark("glacier/frost-crack", at, 0.8, 2.4); bed(v, "kit-frost/bed-18", at, 0.7); } }, {
    frostcore: {
      hold(v) { gather(v, "glacier/snow-star", { n: 6, r: 88, up: v.H * 0.44, along: 26, scale: 0.8 }); ball(v, "glacier/hail-core", v.by(v.me, 26, 0, v.H * 0.44), 0.2 + 0.9 * v.k, 4); },
      fly(v) { const c = v.course(low()); v.tail(c, 0.44, { ...INK.ice, w: 2.2 }); ball(v, "glacier/hail-core", c, 1.25, 12); if (v.every(0.03)) v.pop("glacier/snow-star", { x: c.x - v.c * 26, y: c.y - v.s * 26 }, 0.36, 0.8, { drift: -16, spin: 3 }); },
      hit(v, o) { v.pop("ice-salvo/ice-impact", v.by(o, 0, 0, o.chest), 0.46, 1.9); bed(v, "kit-frost/bed-32", o, 0.85, 1.15); v.burst("glacier/ice-shards", o, { n: 4, r1: 60, z: o.chest, up: 24, spin: 1 }); }
    },
    // Slides over the floor and leaves ice behind.
    frostslide: {
      frames: [CH, [-0.3, "ranged", DRAW], [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); },
      hold(v) { v.p("glacier/drift", (v.age * 2) % 1, v.body, { scale: 0.6 + v.k, layer: "under" }); v.p("glacier/hail-core", 0, v.by(v.body, 30, 0, 12), { scale: 0.3 + 0.7 * v.k }); },
      fly(v) { v.p("glacier/hail-core", (v.age * 2) % 1, v.sp(0, 16), { scale: 1.2, rotation: 0.24 * Math.sin(v.age * 34) }); head(v, "glacier/skate-edge", v.age * 4, { ...v.sp(v.side * 10, 4, 24), turn: v.a }, 1.1); if (v.every(0.032)) { const at = v.sp((scatter(v.marks.n) - 0.5) * 12); v.floorMark("glacier/frost-crack", at, 0.8, 2); v.pop("glacier/ice-pillar", v.sp((v.marks.n % 2 ? 1 : -1) * 18), 0.6, 0.5 + 0.3 * v.q, { late: 0.03 }); } },
      hit(v, o) { v.ring("glacier/ice-pillar", o, { n: 7, r0: 28, r1: 54, up: 0, out: true, turn: 0.3, scale: 1.15, speed: 1, rotation: 0, life: 0.66 }); v.pop("ice-salvo/ice-shards", v.by(o, 0, 0, 30), 0.5, 1.9, { late: 0.06 }); v.pop("glacier/ice-impact", v.by(o, 0, 0, o.chest), 0.36, 2.4); }
    },
    // Five needles, one block of ice, and it breaks.
    frostlock: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.12 * ease(b.k)); },
      hold(v) { for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + v.age * 2; head(v, "glacier/lance", 0.2, { ...v.by(v.me, 6, Math.cos(w) * 36, v.H * 0.55 + Math.sin(w) * 34), turn: v.a }, 0.2 + 0.6 * v.k); } },
      fly(v) { for (let i = 0; i < 5; i++) { const w = i * TAU / 5, c = v.course((q, u) => [Math.cos(w) * 36 * (1 - q), mix(42, u.chest, q) + Math.sin(w) * 34 * (1 - q)]); head(v, "glacier/lance", 0.2, c, 0.95); } },
      hit(v, o) { v.add(0.36, (t, u) => { u.p("glacier/ice-pillar", 0.42, { x: o.x, y: o.y + 8 }, { scaleX: 2.5, scaleY: 2.1 * out(t / 0.2), alpha: 0.86 }); u.p("glacier/ice-pillar", 0.42, { x: o.x - 18, y: o.y + 10 }, { scaleX: 1.2, scaleY: 1.2 * out(t / 0.3) }); }); v.pop("ice-salvo/ice-shards", v.by(o, 0, 0, o.chest), 0.5, 2.6, { late: 0.34 }); v.burst("glacier/lance", o, { n: 7, r1: 96, z: o.chest, up: 20, face: true, scale: 0.6, late: 0.34 }); bed(v, "kit-frost/bed-18", o, 0.6, 1.3, 0.3); }
    }
  }),

  // 催眠花粉: a sleep powder; the fight reports no blow for it, so what it does is told where it ends.
  "pb-261": card("shot", { packs: ["psion", "fae-prism"], stay: 0.6 }, {
    pollensac: {
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.18 * ease(b.k); else it.tilt = b.sign * 0.2 * Math.exp(-b.u * 6); },
      hold(v) { v.p("spores/amber-sac", 0.8 * v.k, v.by(v.me, 10, 0, v.H * 0.9), { scale: 0.4 + 0.8 * v.k }); },
      fly(v) { const c = v.course(lob(48, 50)); v.p("spores/amber-sac", (v.age * 4) % 1, c, { scale: 1.3, rotation: v.age * 9 }); if (v.every(0.03)) v.pop("spores/amber-specks", c, 0.36, 1.2, { drift: -14 }); },
      land(v, spot) { const at = onFoe(v, spot); for (let i = 0; i < 4; i++) v.pop("spores/amber-cloud", { x: at.x + (i - 1.5) * 20, y: at.y - 18 - (i % 2) * 28 }, 0.9, 1.5, { late: i * 0.07, drift: 14 }); v.floorMark("shared-ink/pool-s", at, 0.8, 1.5, { tint: 0xe6cf7a }); v.pop("psion/drowse", { x: at.x, y: at.y - 84 }, 0.8, 0.6, { drift: 16, late: 0.16 }); },
      hit(v, o) { this.land(v, o); }
    },
    // Winds round the foe like a scarf.
    pollenscarf: {
      frames: [RR, TH],
      body(it, b) { if (b.u >= 0 && b.u < 0.4) it.heading += b.side * 0.35 * Math.sin(Math.PI * b.u / 0.4); },
      hold(v) { gather(v, "spores/amber-specks", { n: 7, r: 60, up: v.H * 0.5, scale: 1.4 }); },
      fly(v) { const c = v.course((q, u) => [30 * v.side * Math.sin(q * TAU), mix(38, u.chest, q)]); for (let i = 0; i < 8; i++) { const q = v.q - i * 0.06; if (q > 0) v.p("spores/amber-specks", (v.age * 3 + i / 8) % 1, c.at(q), { scale: 1.8 - i * 0.1 }); } },
      land(v, spot) { const at = onFoe(v, spot); v.add(0.9, (t, u) => { for (let i = 0; i < 12; i++) { const w = t * 9 * u.side - i * 0.3, r = 40 - 10 * t; u.p("spores/amber-specks", (t * 2 + i / 12) % 1, u.by(at, Math.cos(w) * r, Math.sin(w) * r, 8 + (i / 12) * 66), { scale: 1.7, alpha: clamp((1 - t) * 3) }); } }); v.ring("psion/drowse", at, { n: 3, r0: 30, r1: 34, up: 84, rise: 10, turn: 4, scale: 0.34, life: 0.9, rotation: 0 }); },
      hit(v, o) { this.land(v, o); }
    },
    // A flower hangs over the foe and lets it snow.
    pollensnow: {
      frames: [RR, TH],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.5 * (b.u < 0 ? ease(b.k) : 1 - ease(b.u / 0.34))); },
      hold(v) { v.p("fae-prism/flower", (v.age * 2) % 1, v.by(v.me, 20, 0, v.H * 0.7), { scale: 0.2 + 0.6 * v.k, rotation: v.age * 5, tint: 0xffe9a0 }); },
      fly(v) { const c = v.course((q, u) => [0, mix(80, u.chest + 8, q) + 34 * Math.sin(Math.PI * q)]); v.p("fae-prism/flower", (v.age * 4) % 1, c, { scale: 0.9, rotation: v.age * 14, tint: 0xffe9a0 }); if (v.every(0.04)) v.pop("spores/amber-specks", c, 0.4, 1.2, { drift: -24 }); },
      land(v, spot) { const at = onFoe(v, spot); v.pop("spores/amber-cloud", { x: at.x, y: at.y - 36 }, 0.5, 1.4); v.add(1, (t, u) => { const top = at.y - 112; u.p("fae-prism/flower", (t * 2) % 1, { x: at.x, y: mix(at.y - 40, top, out(t / 0.16)) }, { scaleX: 1.7 * out(t / 0.2) * clamp((1 - t) * 4), scaleY: 0.9 * out(t / 0.2) * clamp((1 - t) * 4), tint: 0xffe9a0, rotation: 0.2 * Math.sin(t * 9) }); for (let i = 0; i < 14; i++) { const k = scatter(i + 7), q = (t * 1.7 + k) % 1; if (t < 0.08 || (t > 0.7 && q < 0.3)) continue; u.p("spores/amber-specks", q, { x: at.x + (k - 0.5) * 84 + 7 * Math.sin(t * 9 + i), y: mix(top + 10, at.y, q) }, { scale: 1.5, alpha: clamp((1 - q) * 4) }); } }); v.floorMark("shared-ink/pool-s", at, 1, 1.4, { tint: 0xe6cf7a, late: 0.2 }); v.pop("psion/drowse", { x: at.x + 26, y: at.y - 70 }, 0.7, 0.5, { late: 0.24, drift: 18 }); },
      hit(v, o) { this.land(v, o); }
    }
  }),

  // 狙擊水箭: gone in three frames; the aim and what it leaves are the show.
  "pb-265": card("shot", { packs: ["normal-ink", "tidal"], land(v, at) { v.pop("estuary/impact-spray", at, 0.36, 1.5); v.floorMark("shared-ink/pool-s", at, 0.6, 0.9, { tint: 0x7fd4f2 }); } }, {
    snipemark: {
      body(it, b) { if (b.u < 0) squash(it, 0.16 * ease(b.k)); else step(it, b, -18 * Math.exp(-b.u * 7)); },
      hold(v) { v.p("normal-ink/target", (v.age * 2) % 1, v.by(v.foe, 0, 0, 36), { scale: 2.6 - 1.7 * ease(v.k), rotation: v.age * 2.4, alpha: 0.5 + 0.5 * v.k }); v.p("tidal/globule", 0, v.by(v.me, 26, 0, v.H * 0.46), { scale: 1.2 - 0.6 * v.k }); },
      fly(v) { const c = v.course(low()); v.tail(c, 1, { ...INK.water, w: 2.8, even: true }); head(v, "estuary/water-drill", v.age * 8, { ...c, x: c.x - v.c * 50, y: c.y - v.s * 50 }, 1.6); },
      hit(v, o) { const from = v.by(v.me, 28, 0, v.H * 0.44), to = v.by(o, 0, 0, o.chest); v.add(0.24, (t, u) => u.ribbon([from, to], { ...INK.water, w: 2.8 * (1 - t), even: true })); v.burst("shared-ink/drop", o, { n: 12, wide: 0.9, r1: 136, z: o.chest, up: 14, scale: 2.4, tint: 0x8fe4fb, face: true }); v.pop("estuary/impact-spray", v.by(o, 8, 0, o.chest), 0.34, 2.5, { rotation: v.a + (v.c < 0 ? -1 : 1) * 1.1 }); }
    },
    // A bow of water, drawn all the way back.
    snipebow: {
      frames: [CH, [-0.7, "ranged", DRAW], TH],
      body(it, b) { if (b.u < 0) step(it, b, -12 * ease(b.k)); },
      hold(v) { const pull = 8 + 30 * ease(v.k), bow = Array.from({ length: 11 }, (_, i) => { const w = (i / 10 - 0.5) * 2.3; return { ...v.by(v.me, 26 - 10 * v.k + Math.cos(w) * 20, Math.sin(w) * 46 * (1 - Math.abs(v.s) * 0.2), v.H * 0.5 + Math.sin(w) * 14), behind: false }; }); v.ribbon(bow, { ...INK.water, w: 2.4 * clamp(v.k * 2) }); const nock = v.by(v.me, 26 - pull, 0, v.H * 0.5); v.ribbon([bow[0], nock, bow.at(-1)], { tint: 0xeafcff, core: null, edge: null, w: 0.4, even: true }); head(v, "estuary/water-cut", v.age * 3, { ...v.by(v.me, 40 - pull, 0, v.H * 0.5), turn: v.a }, 0.4 + 0.7 * v.k); },
      fly(v) { const c = v.course(low(38)); head(v, "estuary/bow-spray", v.age * 8, c, 1.8); v.tail(c, 0.7, { ...INK.water, w: 2.2 }); },
      hit(v, o) { v.slash(o, { plane: "side", from: 1.3, to: -1.7, r: 48, up: o.chest }, { ...INK.water, w: 2.4, life: 0.32 }); v.slash(o, { plane: "side", from: 1.9, to: 4.8, r: 48, up: o.chest }, { ...INK.water, w: 2.4, life: 0.32 }); v.pop("estuary/bow-spray", v.by(o, 30, 0, o.chest), 0.34, 2.1, { rotation: v.a, scaleY: v.c < 0 ? -1 : 1 }); v.pop("estuary/break-foam", v.by(o, 0, 0, 10), 0.4, 1.6); }
    },
    // Off the floor and up into the foe.
    snipebounce: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, -4 * b.k, 0, b.tall * 0.26 * ease(b.k)); else step(it, b, 0, 0, b.tall * 0.26 * (1 - ease(b.u / 0.24))); },
      hold(v) { const at = { x: mix(v.me.x, v.foe.x, 0.62), y: mix(v.body.y, v.foe.y, 0.62) }; v.p("tidal/foam-ring", (v.age * 2) % 1, at, { scale: 1.6 - 0.9 * ease(v.k), layer: "under", alpha: v.k }); v.p("tidal/globule", 0, v.by(v.me, 24, 0, v.H * 0.6), { scale: 0.4 + 0.5 * v.k }); },
      fly(v) { const c = v.course((q, u) => [0, q < 0.6 ? mix(48, 2, q / 0.6) : mix(2, u.chest, (q - 0.6) / 0.4)]); v.tail(c, 1, { ...INK.water, w: 2.8, even: true }, 10); v.p("tidal/globule", 0, c, { scale: 1.3 }); },
      hit(v, o) { const a = v.by(v.me, 26, 0, v.H * 0.6), m = { x: mix(v.body.x, o.x, 0.62), y: mix(v.body.y, o.y, 0.62) - 2 }, b = v.by(o, 0, 0, o.chest); v.add(0.26, (t, u) => u.ribbon([a, m, b], { ...INK.water, w: 2.8 * (1 - t), even: true })); v.pop("estuary/impact-spray", m, 0.4, 1.9); v.floorMark("tidal/foam-ring", m, 0.44, 1, { grow: 0.8 }); v.burst("shared-ink/drop", o, { n: 9, r0: 4, r1: 46, z: o.chest, up: 86, scale: 2.4, tint: 0x8fe4fb }); v.pop("shared-ink/hit", b, 0.26, 1.4, { tint: 0xc9f3ff }); }
    }
  }),

  // 吐氣彈
  "pb-272": card("shot", { land(v, at) { v.pop("normal-ink/dust", { x: at.x, y: at.y - 8 }, 0.44, 1); v.floorMark("normal-ink/rim", at, 0.4, 1.2, { grow: 0.5 }); } }, {
    // Blows itself up and lets one big bubble go.
    puffbubble: {
      body(it, b) { if (b.u < 0) { const e = ease(b.k); it.scaleX *= 1 + 0.3 * e; it.scaleY *= 1 + 0.12 * e; } else { const e = Math.exp(-b.u * 9); it.scaleX *= 1 - 0.14 * e; it.scaleY *= 1 + 0.08 * e; } },
      hold(v) { v.p("normal-ink/bubble", (v.age * 2) % 1, v.by(v.me, 30, 0, v.H * 0.5), { scale: 0.3 + 1.9 * ease((v.k - 0.3) / 0.7) }); },
      fly(v) { const c = v.course(lob(30)); v.p("normal-ink/bubble", (v.age * 3) % 1, c, { scaleX: 2.6 + 0.2 * Math.sin(v.age * 40), scaleY: 2.6 - 0.2 * Math.sin(v.age * 40) }); v.shade({ x: c.x, y: c.floor }, 18, 0.16); },
      hit(v, o) { v.pop("normal-ink/burst", v.by(o, 0, 0, o.chest), 0.42, 2.2); v.burst("normal-ink/bubble", o, { n: 6, r1: 84, z: o.chest, up: 40, scale: 0.6, spin: 0 }); v.floorMark("normal-ink/rim", o, 0.4, 1.8, { grow: 0.6 }); }
    },
    // Three gusts, one after the other.
    puffgusts: {
      frames: [CH, [-0.5, "special", REAR], TH],
      body(it, b) { if (b.u < 0) { it.tilt = -b.sign * 0.2 * ease(b.k); it.scaleX *= 1 + 0.16 * b.k; } else it.tilt = b.sign * 0.18 * (1 - ease(b.u / 0.45)); },
      hold(v) { gather(v, "normal-ink/speed-wake", { n: 6, r: 104, up: v.H * 0.5, along: 20, scale: 1.2, turn: 1 }); },
      fly(v) { for (let i = 0; i < 3; i++) { const c = v.course((q, u) => [(i - 1) * v.side * 24 * Math.sin(Math.PI * Math.min(1, q + 0.1)), mix(40, u.chest, q)]), q = v.q - i * 0.16; if (q > 0) head(v, "normal-ink/gust", v.age * 4 + i / 3, { ...c.at(q), turn: c.turn }, 2 - 0.16 * i); } },
      hit(v, o) { v.slash(o, { from: 4.5, to: -0.6, r: 48, up: 24 }, { ...INK.wind, tint: 0xd8e2ea, w: 2.4, life: 0.36 }); v.slash(o, { from: 1.4, to: 6.5, r: 42, up: 58 }, { ...INK.wind, tint: 0xd8e2ea, w: 2, life: 0.36, late: 0.05 }); v.pop("normal-ink/sonic-pressure-wave", o, 0.44, 0.9, { layer: "under" }); v.pop("shared-ink/puff-l", v.by(o, 6, 0, o.chest), 0.4, 1.5); }
    },
    // A burp full of stars; they go round the foe's head.
    puffstars: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) { const hop = Math.max(0, Math.sin(b.k * TAU * 2)); step(it, b, 0, 0, b.tall * 0.12 * hop); } },
      hold(v) { if (v.every(0.12)) v.pop("normal-ink/star", v.by(v.me, 16, (scatter(v.marks.n) - 0.5) * 30, v.H * 0.8), 0.4, 0.4, { drift: 30, spin: 4 }); v.p("normal-ink/star", (v.age * 3) % 1, v.by(v.me, 28, 0, v.H * 0.5), { scale: 0.3 + 1.2 * v.k, rotation: v.age * 8 }); },
      fly(v) { for (let i = 0; i < 5; i++) { const c = v.course((q, u) => [(i - 2) * 16 * Math.sin(Math.PI * q), mix(38, u.chest + 14, q) + 20 * Math.sin(q * 9 + i)]); v.p("normal-ink/star", (v.age * 4 + i / 5) % 1, c.at(v.q - (i % 2) * 0.1), { scale: 1.15, rotation: v.age * 16 + i }); } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.7); v.ring("normal-ink/star", o, { n: 5, r0: 34, r1: 34, up: o.chest + 38, turn: 9, scale: 0.8, life: 0.8 }); v.burst("normal-ink/star", o, { n: 5, r1: 86, z: o.chest, up: 28, scale: 0.6 }); }
    }
  }),

  // 孢子漩渦
  "pb-274": card("shot", { land(v, at) { v.pop("spores/mint-cloud", { x: at.x, y: at.y - 16 }, 0.6, 1.5); v.floorMark("shared-ink/pool-s", at, 0.6, 1.2, { tint: 0x9be0c0 }); } }, {
    // A whirl lying on its side, wider and wider.
    sporewhirl: {
      body(it, b) { if (b.u < 0) it.heading += 0.4 * b.side * Math.sin(b.k * 7) * b.k; },
      hold(v) { gather(v, "spores/mint-specks", { n: 9, r: 64, up: v.H * 0.48, along: 20, scale: 1.3, turn: 12 }); },
      fly(v) { const c = v.course(low()); for (let i = 0; i < 12; i++) { const q = v.q - i * 0.035; if (q <= 0) continue; const w = q * 16 + i * 0.5, r = 8 + 30 * clamp(q), at = c.at(q); v.p(i % 3 ? "spores/mint-specks" : "spores/mint-cloud", (v.age * 3 + i / 12) % 1, { x: at.x - v.s * Math.cos(w) * r, y: at.y + v.c * Math.cos(w) * r * 0.6 - Math.sin(w) * r, behind: Math.cos(w) < 0 }, { scale: i % 3 ? 1.6 : 0.6 }); } },
      hit(v, o) { for (const [up, late, r] of [[14, 0, 52], [40, 0.06, 42], [66, 0.12, 32]]) v.ring("spores/mint-specks", o, { n: 7, r0: r, r1: r * 0.7, up, turn: 8, scale: 1.7, life: 0.56, late }); v.pop("spores/mint-cloud", v.by(o, 0, 0, o.chest), 0.5, 1.9); }
    },
    // Sacs hop out and pop one by one.
    sporepops: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.14 * Math.abs(Math.sin(b.k * 6))); },
      hold(v) { for (let i = 0; i < 3; i++) v.p("spores/mint-sac", clamp(v.k * 1.2 - i * 0.1), v.by(v.me, -6, (i - 1) * 26, v.H * 0.8 + (i === 1 ? 12 : 0)), { scale: 0.3 + 0.5 * v.k }); },
      fly(v) { const c = v.course((q) => [0, 22 + 40 * Math.abs(Math.sin(q * TAU * 1.5))]); v.p("spores/mint-sac", (v.age * 5) % 1, c, { scale: 1 }); if (v.every(0.045)) v.pop("spores/mint-cloud", { x: c.x, y: c.y }, 0.5, 1, { drift: 12 }); },
      hit(v, o) { v.add(0.3, (t, u) => u.p("spores/mint-sac", 0.3 + 0.3 * t, u.by(o, 0, 0, o.chest), { scale: 1 + 1.5 * out(t) })); v.pop("spores/mint-cloud", v.by(o, 0, 0, o.chest), 0.6, 2.5, { late: 0.26 }); v.burst("spores/mint-specks", o, { n: 9, r1: 84, z: o.chest, up: 34, scale: 1.6, late: 0.26 }); }
    },
    // Two clouds from both sides rise together as one column.
    sporecolumn: {
      frames: [CH, [-0.5, "special", REAR], [0, "ranged", THROW], [0.2, "special", REAR]],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.26 * (b.u < 0 ? ease((b.k - 0.4) / 0.6) : 1 - ease((b.u - 0.2) / 0.4))); },
      hold(v) { for (const w of [-1, 1]) v.p("spores/mint-cloud", (v.age * 2) % 1, v.by(v.me, 0, w * (10 + 30 * v.k), v.H * 0.4), { scale: 0.4 + 0.8 * v.k }); },
      fly(v) { for (const w of [-1, 1]) { const c = v.course((q) => [w * 62 * Math.sin(Math.PI * Math.min(1, q * 0.92 + 0.08)), 20]); v.tail(c, 0.5, { tint: 0x7fd8b4, core: 0xe6fff2, edge: 0x1f5a4a, w: 1.4 }); v.p("spores/mint-cloud", (v.age * 3) % 1, c, { scale: 1, rotation: v.age * 9 * w }); } },
      hit(v, o) { v.add(0.7, (t, u) => { for (let i = 0; i < 14; i++) { const k = i / 14, w = k * 9 + t * 10 * u.side, up = k * 118 * out(t * 1.6); u.p("spores/mint-specks", (t * 2 + k) % 1, u.by(o, Math.cos(w) * (18 + 14 * k), Math.sin(w) * (18 + 14 * k), 6 + up), { scale: 1.8, alpha: clamp((1 - t) * 3) }); } }); v.pop("spores/mint-cloud", v.by(o, 0, 0, 14), 0.6, 1.7, { drift: 60 }); }
    }
  }),

  // 雷籠光束
  "pb-296": card("shot", { land(v, at) { v.pop("kit-bolt/spark-ring-end", at, 0.4, 0.8, { tint: 0xffc94a, layer: "under" }); thunder(v, at, 0.7); } }, {
    // Bars of lightning come down all round.
    cagebars: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, Math.sin(b.u * 80) * 1.5 * b.k, 0, b.tall * 0.12 * ease(b.k)); },
      hold(v) { v.p("arc-contact/charge-flecks", (v.age * 3) % 1, v.by(v.me, 0, 0, v.H * 0.5), { scale: 0.8 + 0.8 * v.k }); },
      fly(v) { const c = v.course(low(40)); v.bolt(v.by(v.me, 26, 0, v.H * 0.5), c, 0.7); head(v, "arc-contact/lance-head", v.age * 6, c, 1.2); },
      hit(v, o) { v.add(0.6, (t, u) => { const down = out(t / 0.14), n = 6; for (let i = 0; i < n; i++) { const w = i * TAU / n + 0.4, foot = u.by(o, Math.cos(w) * 46, Math.sin(w) * 46, 0), top = { ...foot, y: foot.y - 112 }; if (t < 0.86) u.bolt(top, { ...foot, y: mix(top.y, foot.y, down) }, 0.42, { layer: foot.behind ? "under" : "top" }); } u.p("kit-bolt/spark-ring-loop", (t * 3) % 1, { x: o.x, y: o.y - 112 }, { scale: 0.86, tint: 0xffc94a, alpha: clamp((1 - t) * 4) }); }); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.34, 1.9); }
    },
    // Rings of sparks close round the foe from head to foot.
    cagerings: {
      hold(v) { v.p("kit-bolt/spark-ring-loop", (v.age * 2) % 1, { x: v.me.x, y: v.body.y - 6 }, { scale: 0.3 + 0.6 * v.k, tint: 0xffc94a, layer: "under" }); v.p("arc-contact/knuckle-cuff", (v.age * 3) % 1, v.by(v.me, 24, 0, v.H * 0.5), { scale: 0.6 + 1.2 * v.k }); },
      fly(v) { const c = v.course(low(38)); for (let i = 0; i < 3; i++) { const q = v.q - i * 0.2; if (q > 0) v.p("kit-bolt/spark-ring-loop", (v.age * 3 + i / 3) % 1, c.at(q), { scaleX: 0.3 + 0.24 * q, scaleY: 1.1 + 0.3 * q, rotation: c.turn, tint: 0xffc94a }); } },
      hit(v, o) { [[92, 0], [52, 0.07], [12, 0.14]].forEach(([up, late]) => v.add(0.5, (t, u) => u.p("kit-bolt/spark-ring-loop", (t * 4) % 1, { x: o.x, y: o.y - up }, { scale: mix(1.35, 0.55, ease(t * 1.8)), tint: 0xffc94a, alpha: clamp((1 - t) * 4) }), late)); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.36, 2.1, { late: 0.24 }); v.pop("arc-contact/charge-flecks", v.by(o, 0, 0, o.chest), 0.5, 1.7); }
    },
    // A ball stops over the foe and pins it down with five legs of lightning.
    cagespider: {
      frames: [CH, DR, TH],
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.14 * ease(b.k); },
      hold(v) { v.p("arc-contact/split-core", (v.age * 3) % 1, v.by(v.me, 24, 0, v.H * 0.7), { scale: 0.5 + 1.5 * v.k }); if (v.every(0.08)) v.pop("kit-bolt/bolt-start", v.by(v.me, 24, 0, v.H * 0.7), 0.16, 0.7, { rotation: scatter(v.marks.n) * TAU, tint: 0xffc94a }); },
      fly(v) { const c = v.course((q) => [0, mix(50, 104, ease(q))]); v.p("arc-contact/split-core", (v.age * 4) % 1, c, { scale: 2.1, rotation: v.age * 9 }); v.bolt(c, { x: c.x - v.c * 14, y: c.floor }, 0.4); },
      hit(v, o) { v.add(0.58, (t, u) => { const top = { x: o.x, y: o.y - 104 }; u.p("arc-contact/split-core", (t * 5) % 1, top, { scale: 2.3 * clamp((1 - t) * 5), rotation: t * 6 }); if (t < 0.84) for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + 0.3, foot = u.by(o, Math.cos(w) * 54, Math.sin(w) * 54, 0), q = out(t / 0.12); u.bolt(top, { x: mix(top.x, foot.x, q), y: mix(top.y, foot.y, q) }, 0.46, { layer: foot.behind ? "under" : "top" }); } }); v.floorMark("kit-bolt/spark-ring-loop", o, 0.5, 1, { tint: 0xffc94a, late: 0.06 }); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.34, 1.7); }
    }
  }),

  // 雷擊光束
  "pb-300": card("shot", { packs: ["estuary"], land(v, at) { thunder(v, at, 0.8); v.floorMark("shared-ink/scorch", at, 0.6, 1.4); } }, {
    boltlance: {
      body(it, b) { if (b.u < 0) step(it, b, -10 * ease(b.k) + Math.sin(b.u * 90) * 1.4 * b.k); else step(it, b, 16 * Math.exp(-b.u * 6)); },
      hold(v) { const at = v.by(v.me, 26, 0, v.H * 0.48); v.p("arc-contact/charge-flecks", (v.age * 3) % 1, at, { scale: 1.5 - 0.7 * v.k }); head(v, "arc-contact/lance-head", v.age * 4, { ...at, turn: v.a }, 0.3 + v.k); },
      fly(v) { const c = v.course(low(36)), from = v.by(v.me, 28, 0, v.H * 0.48); v.bolt(from, c, 1.3); head(v, "arc-contact/lance-head", v.age * 6, c, 1.9); },
      hit(v, o) { const from = v.by(v.me, 28, 0, v.H * 0.48), to = v.by(o, 0, 0, o.chest); v.add(0.26, (t, u) => u.bolt(from, to, 1.4 * (1 - t))); v.pop("arc-contact/contact-splinters", to, 0.4, 2.3); thunder(v, o, 0.85); }
    },
    // Up into the clouds and down on the foe.
    boltsky: {
      frames: [RR, [0, "special", REAR]],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.18 * (b.u < 0 ? ease(b.k) : 1 - ease(b.u / 0.5))); },
      hold(v) { v.p("estuary/storm-cloud", (v.age * 1.5) % 1, v.by(v.foe, 0, 0, 172), { scaleX: 0.5 + 1.1 * v.k, scaleY: 0.4 + 0.9 * v.k, alpha: 0.4 + 0.6 * v.k }); if (v.k > 0.3) v.bolt(v.by(v.me, 0, 0, v.H * 0.9), v.by(v.me, 8 * Math.sin(v.age * 40), 0, v.H * (1 + v.k)), 0.4); },
      stay(v) { if (v.u < 0.55) v.p("estuary/storm-cloud", (v.age * 1.5) % 1, v.by(v.foe, 0, 0, 172), { scaleX: 1.6, scaleY: 1.3, alpha: clamp((0.55 - v.u) * 5) }); if (v.u < 0.12) v.bolt(v.by(v.me, 0, 0, v.H * 0.9), v.by(v.me, 40, 0, v.H * 0.9 + 190), 0.9); },
      fly(v) { if (v.q > 0.45) { const top = v.by(v.foe, 0, 0, 166), q = clamp((v.q - 0.45) / 0.5); v.bolt(top, { x: top.x + 14 * Math.sin(v.age * 60) * (1 - q), y: mix(top.y, v.foe.y - v.chest, q) }, 0.9); } },
      hit(v, o) { thunder(v, o, 1.3); thunder(v, v.by(o, -16, v.side * 34), 0.8, 0.12); v.floorMark("kit-bolt/spark-ring-end", o, 0.46, 1.1, { tint: 0xffc94a, grow: 0.5 }); v.floorMark("shared-ink/scorch", o, 0.8, 2.2); }
    },
    // Three branches that find each other again in the foe.
    boltbranch: {
      frames: [CH, [-0.5, "special", REAR], TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 16 * b.side * Math.sin(b.k * TAU) * b.k, b.tall * 0.2 * ease((b.k - 0.5) * 2)); else step(it, b, 0, 0, b.tall * 0.2 * (1 - ease(b.u / 0.3))); },
      hold(v) { for (const w of [-1, 0, 1]) v.p("arc-contact/split-core", (v.age * 3 + w + 1) % 1, v.by(v.me, 16, w * 30 * v.k, v.H * 0.5), { scale: 0.5 + 0.7 * v.k }); },
      fly(v) { for (const w of [-1, 0, 1]) { const c = v.course((q, u) => [w * 54 * Math.min(q * 2, 2 - q * 2), mix(38, u.chest, q)]), half = c.at(Math.min(0.5, v.q)); v.bolt(v.by(v.me, 24, w * 10, v.H * 0.48), half, 0.7); if (v.q > 0.5) v.bolt(half, c, 0.7); v.p("arc-contact/split-core", (v.age * 5) % 1, c, { scale: 0.9, rotation: c.turn }); } },
      hit(v, o) { v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.4, 2); v.add(0.34, (t, u) => { for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + 0.2, r = 20 + 56 * out(t), k = Math.max(4, r - 34); u.bolt(u.by(o, Math.cos(w) * k, Math.sin(w) * k, 8), u.by(o, Math.cos(w) * r, Math.sin(w) * r, 4), 0.4 * (1 - t) + 0.1); } }); v.pop("kit-bolt/spark-ring-end", v.by(o, 0, 0, o.chest), 0.4, 0.9, { tint: 0xffc94a }); thunder(v, o, 0.75, 0.05); }
    }
  }),

  // 誓約水柱
  "pb-310": card("shot", { land(v, at) { rise(v, "tidal/fountain", at, 0.5, 0.7); v.floorMark("tidal/foam-ring", at, 0.5, 1.2, { grow: 0.5 }); } }, {
    // Column after column comes nearer.
    pledgemarch: {
      frames: [RR, [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.3 * Math.sin(Math.PI * clamp((b.k - 0.3) / 0.7))); else squash(it, 0.24 * Math.exp(-b.u * 10)); },
      hold(v) { v.p("tidal/foam-ring", (v.age * 2) % 1, v.body, { scale: 0.6 + 0.8 * v.k, layer: "under" }); },
      fly(v) { if (v.every(0.042)) { const at = v.sp((v.marks.n % 2 ? 1 : -1) * 12); rise(v, "tidal/fountain", at, 0.44, 0.45 + 0.35 * v.q); v.floorMark("tidal/foam-ring", at, 0.4, 0.8, { grow: 0.4 }); } },
      hit(v, o) { rise(v, "tidal/fountain", o, 0.62, 1.35); v.pop("tidal/crown", o, 0.5, 1.2); v.burst("tidal/globule", o, { n: 7, r1: 78, up: 96, scale: 0.6, spin: 0 }); }
    },
    // Five columns round the foe that close to one.
    pledgecircle: {
      hold(v) { for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + v.age * 5 * v.side; v.p("tidal/globule", (v.age * 2) % 1, v.by(v.me, Math.cos(w) * 44, Math.sin(w) * 44, 16 + 26 * v.k), { scale: 0.4 + 0.4 * v.k }); } },
      stay(v) { if (v.u > 0.5) return; const up = out(v.u / 0.14), shut = ease((v.u - 0.1) / 0.3), end = clamp((0.5 - v.u) * 8); for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + v.u * 5 * v.side, at = v.by(v.foe, Math.cos(w) * mix(70, 20, shut), Math.sin(w) * mix(70, 20, shut), 0); v.p("tidal/fountain", (v.age * 3 + i / 5) % 1, at, { scaleX: 0.7, scaleY: 0.9 * up * end }); } },
      fly(v) { if (v.every(0.04)) v.floorMark("tidal/foam-ring", v.sp(), 0.36, 0.8, { grow: 0.6 }); v.p("tidal/undertow", (v.age * 3) % 1, v.sp(), { scale: 0.5, layer: "under" }); },
      hit(v, o) { v.pop("tidal/undertow", o, 0.6, 1.1, { layer: "under" }); v.pop("tidal/crown", v.by(o, 0, 0, 20), 0.5, 1.35, { late: 0.1 }); v.ring("tidal/globule", o, { n: 7, r0: 12, r1: 80, up: o.chest, rise: -20, out: true, scale: 0.55, late: 0.16 }); }
    },
    // An oath with the fist on the floor: one whirl slides over and shoots up.
    pledgefist: {
      frames: [CH, SW, [0, "melee", [0.55]], [0.22, "special", REAR]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.5 * Math.sin(Math.PI * clamp((b.k - 0.4) / 0.6))); else squash(it, 0.28 * Math.exp(-b.u * 9)); },
      hold(v) { v.p("tidal/undertow", (v.age * 2) % 1, v.body, { scale: 0.2 + 0.6 * v.k, layer: "under" }); },
      stay(v) { if (v.once("pound")) v.pop("tidal/crown", v.by(v.body, 14), 0.4, 0.7); },
      fly(v) { v.p("tidal/undertow", (v.age * 4) % 1, v.sp(), { scale: 0.6 + 0.6 * v.q, layer: "under" }); v.p("tidal/crown", 0.2 + 0.2 * Math.sin(v.age * 20), v.sp(), { scale: 0.45 + 0.3 * v.q }); },
      hit(v, o) { v.floorMark("tidal/undertow", o, 0.7, 1.35); for (const w of [-1, 1]) rise(v, "tidal/fountain", { x: o.x + w * 15, y: o.y + w * 3 }, 0.6, 1.15, w > 0 ? 0.05 : 0); v.slash(o, { from: 0, to: 6.2, r: 44, up: 30, rise: 64 }, { ...INK.water, w: 2.6, life: 0.5 }); }
    }
  }),

  // 水波彈
  "pb-311": card("shot", { packs: ["estuary"], land(v, at) { v.pop("tidal/crown", at, 0.42, 0.8); v.floorMark("tidal/foam-ring", at, 0.5, 1.1, { grow: 0.6 }); } }, {
    // Rings stay hanging where it passed.
    pulsehoops: {
      hold(v) { const at = v.by(v.me, 28, 0, v.H * 0.46); v.p("tidal/globule", (v.age * 3) % 1, at, { scale: 0.3 + 1.1 * v.k }); stand(v, "tidal/pulse-hoop", v.age * 2, at, 0.5 + 0.8 * ((v.age * 2.4) % 1), { alpha: 0.8 }); },
      fly(v) { const c = v.course(low()); v.p("tidal/globule", (v.age * 4) % 1, c, { scale: 1.5 }); if (v.every(0.05)) v.pop("tidal/pulse-hoop", c, 0.42, 0.7 + 0.3 * v.q, { rotation: c.turn, grow: 0.8 }); },
      hit(v, o) { for (let i = 0; i < 3; i++) v.pop("tidal/pulse-hoop", { ...v.by(o, i * 20, 0, o.chest), behind: false }, 0.42, 1.1 + 0.2 * i, { rotation: v.a, grow: 0.5, late: i * 0.05 }); v.pop("tidal/crown", o, 0.46, 0.95); }
    },
    // The floor answers: ripples run along below it.
    pulseripple: {
      frames: [RR, TH],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.14 * Math.sin(b.k * 8) ** 2); },
      hold(v) { v.p("tidal/foam-ring", (v.age * 2) % 1, v.body, { scale: 0.6 + 0.9 * ((v.age * 2) % 1), layer: "under" }); v.p("tidal/globule", (v.age * 3) % 1, v.by(v.me, 0, 0, v.H * 1.1), { scale: 0.4 + v.k }); },
      fly(v) { const c = v.course(lob(34, 62)); v.shade({ x: c.x, y: c.floor }, 14); v.p("tidal/globule", (v.age * 4) % 1, c, { scaleX: 1.6, scaleY: 1.35 }); if (v.every(0.04)) { v.floorMark("tidal/foam-ring", v.sp(), 0.5, 0.7 + 0.5 * v.q, { grow: 0.6 }); v.pop("shared-ink/drop", c, 0.28, 2, { tint: 0x8fe4fb, drift: -40 }); } },
      hit(v, o) { for (const late of [0, 0.09, 0.18]) v.floorMark("tidal/foam-ring", o, 0.5, 1 + late * 4, { grow: 1, late }); v.pop("estuary/impact-spray", v.by(o, 0, 0, o.chest), 0.38, 2.4); v.burst("shared-ink/drop", o, { n: 10, r1: 84, z: o.chest, up: 40, scale: 2.4, tint: 0x8fe4fb }); }
    },
    // A star of water, thrown round the corner.
    pulsestar: {
      frames: [CH, SW, TH],
      body(it, b) { if (b.u < 0) it.heading -= b.side * 0.5 * ease(b.k); else it.heading += b.side * 0.4 * Math.exp(-b.u * 6); },
      hold(v) { v.p("tidal/water-star", (v.age * 3) % 1, v.by(v.me, -2, v.side * 28, v.H * 0.55), { scale: 0.3 + 0.8 * v.k, rotation: v.age * 13 * v.side }); },
      fly(v) { const c = v.course(bend(68, 40)); v.tail(c, 0.46, { ...INK.water, w: 1.9 }); v.p("tidal/water-star", (v.age * 4) % 1, c, { scaleX: 1.35, scaleY: 1, rotation: v.age * 26 * v.side }); },
      hit(v, o) { v.slash(o, { from: 4.4, to: 0.6, r: 52, up: o.chest, lean: 0.2 }, { ...INK.water, w: 2.8, life: 0.34 }); v.pop("tidal/water-star", v.by(o, 0, 0, o.chest), 0.36, 1.5, { spin: 7 * v.side, grow: 0.5 }); v.burst("tidal/globule", o, { n: 6, r1: 88, z: o.chest, up: 26, scale: 0.5, spin: 0 }); }
    }
  })
});
