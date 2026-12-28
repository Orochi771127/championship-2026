// Third batch: volleys, stones and water that come shot after shot, or out of the floor. One card a move, three shows of its
// own each; dataArenaMoveActKit.js turns them to the way the caster faces. A volley counts its own shots (v.i) and its own
// blows (n), so every shot of it looks a little different and the last one ends it. Presentation only.
import { CHARGE, DRAW, REAR, TAU, THROW, clamp, ease, mix, out, scatter } from "./dataArenaMoveActTools.js";
import { INK, ball, bend, card, gather, head, lob, low, rise, spin, squash, stand, step } from "./dataArenaMoveActKit.js";

const CH = [-1, "charge", CHARGE], RR = [-1, "special", REAR], TH = [0, "ranged", THROW], FIRE = [0, "ranged", [0.27, 0.46, 0.55, 0.46]];
const EARTH = 0xc99a62, SPRAY = 0x8fe4fb, PINK = Object.freeze({ tint: 0xff8fb8, core: 0xfff0f6, edge: 0x7a2448 });
const swing = (i) => (i % 2 ? 1 : -1);
/** A push back with every shot that leaves. */
const recoil = (it, b, n, apart, push = 9) => { if (b.u >= 0 && b.u < n * apart) step(it, b, -push * Math.exp(-(b.u % apart) * 16)); };
/** A place between the caster and the foe, for what the arena reports only when it lands. */
const between = (v, q, aside = 0, up = 0) => ({ x: mix(v.body.x, v.foe.x, q) - v.s * aside, y: mix(v.body.y, v.foe.y, q) + v.c * aside * 0.72 - up });
const chips = (v, o, n = 6, more = {}) => v.burst("shared-ink/chip-c", o, { n, r1: 66, up: 38, scale: 1.8, tint: EARTH, ...more });

/** The whirlpool that holds the foe while the four blows of 大漩渦 fall: a funnel in the floor and its edge before the feet. */
const maelstrom = (v, o) => { for (const [clip, layer] of [["whirlpool", "under"], ["whirlpool-lip", "top"]]) v.pop(`turning-tides/${clip}`, { x: o.x, y: o.y + 2 }, 1.2, 0.94, { layer, fade: 0.92 }); };

export const GROUND_CARDS = Object.freeze({
  // 原石彈: six of them.
  "pb-009": card("shot", { stay: 1.35, land(v, at) { v.pop("granite/shale-spray", { x: at.x, y: at.y - 8 }, 0.32, 0.6); v.dust(at, 0.8); v.floorMark("shared-ink/crater-s", at, 0.5, 0.7); } }, {
    // They circle the body; one after the other breaks away.
    orbcircle: {
      frames: [RR, FIRE],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.14 * ease(b.k)); recoil(it, b, 6, 0.2, 7); },
      hold(v) { for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + v.age * 4; v.p(i % 2 ? "granite/basalt-core" : "granite/moss-boulder", 0, v.by(v.me, Math.cos(w) * 50, Math.sin(w) * 50, mix(-4, v.H * 0.55, ease(v.k * 1.4 - i * 0.06))), { scale: 0.5 * clamp(v.k * 3), rotation: w }); } },
      stay(v) { for (let i = v.rec.fired; i < 6; i++) { const w = i * TAU / 6 + v.clock * 5; v.p(i % 2 ? "granite/basalt-core" : "granite/moss-boulder", 0, v.by(v.me, Math.cos(w) * 50, Math.sin(w) * 50, v.H * 0.55), { scale: 0.5, rotation: w }); } },
      fly(v) { const c = v.course((q, u) => [swing(u.i) * 40 * Math.sin(Math.PI * q), mix(40, u.chest, q)]); v.p(v.i % 2 ? "granite/basalt-core" : "granite/moss-boulder", 0, c, { scale: 0.7, rotation: v.age * 16 * swing(v.i) }); head(v, "granite/grit-wake", v.age * 5, { ...c, x: c.x - v.c * 34, y: c.y - v.s * 34 }, 0.55); },
      hit(v, o, { n }) { v.pop("granite/shale-spray", v.by(o, 0, swing(n) * 10, o.chest), 0.3, 1 + n * 0.08); chips(v, o, 4, { seed: n, z: o.chest }); if (n === 5) { v.dustRing(o, 70); v.floorMark("shared-ink/crater-s", o, 0.6, 1.3); } }
    },
    // Rough stones; there is a gem in each, and it shows when they break.
    orbgems: {
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.14 * ease(b.k); recoil(it, b, 6, 0.2, 5); if (b.u >= 0) it.heading += 0.16 * Math.sin(b.u * 15); },
      hold(v) { for (let i = 0; i < 6; i++) { const w = (i - 2.5) * 0.46 * ease(v.k * 1.2); v.p("granite/basalt-core", 0, v.by(v.me, -12, Math.sin(w) * 54, v.H * 0.5 + Math.cos(w) * 54), { scale: 0.46 * ease(v.k * 2 - i * 0.12) }); } },
      stay(v) { for (let i = v.rec.fired; i < 6; i++) { const w = (i - 2.5) * 0.46; v.p("granite/basalt-core", 0, v.by(v.me, -12, Math.sin(w) * 54, v.H * 0.5 + Math.cos(w) * 54 + 3 * Math.sin(v.clock * 9 + i)), { scale: 0.46 }); } },
      fly(v) { const c = v.course((q, u) => [(u.i - 2.5) * 13 * (1 - q), mix(66, u.chest, q)]); v.tail(c, 0.3, { tint: 0xb9a6d8, core: 0xf4ecff, edge: 0x3a2c52, w: 1.5 }); v.p("granite/basalt-core", 0, c, { scale: 0.66, rotation: v.age * 13 }); },
      hit(v, o, { n }) { v.pop("granite/prism-flash", v.by(o, 0, (n - 2.5) * 6, o.chest), 0.34, 0.9 + n * 0.1); chips(v, o, 3, { seed: n, z: o.chest }); if (n === 5) v.burst("granite/basalt-core", o, { n: 7, r1: 88, z: o.chest, up: 46, scale: 0.26 }); }
    },
    // Thrown high; they come down on the foe like a rockfall.
    orbfall: {
      frames: [CH, [-0.3, "special", REAR], [0, "special", [0.46, 0.64]]],
      body(it, b) { if (b.u < 0) squash(it, 0.22 * ease(b.k)); else if (b.u < 1.2) step(it, b, 0, 0, b.tall * 0.12 * Math.abs(Math.sin(b.u * Math.PI / 0.2))); },
      hold(v) { v.p("shared-ink/crack", 0.8 * v.k, v.body, { layer: "under", scale: 1.1, tint: 0xb98a5a }); for (let i = 0; i < 3; i++) v.p("granite/moss-boulder", 0, v.by(v.body, 18, (i - 1) * 30, 4 + 12 * ease(v.k)), { scale: 0.46 * v.k, rotation: i }); },
      fly(v) { const w = (v.i - 2.5) * 12, c = v.course((q, u) => [w * Math.sin(Math.PI * q), mix(40, u.chest + 14, q) + 128 * Math.sin(Math.PI * q)]); v.shade({ x: c.x, y: c.floor }, 8 + 10 * v.q); v.p("granite/moss-boulder", 0, c, { scale: 0.74, rotation: v.age * 11 * swing(v.i) }); },
      hit(v, o, { n }) { const at = v.by(o, 0, (n - 2.5) * 8); v.pop("granite/salt-dust", { ...at, y: at.y - 8 }, 0.34, 1.1); v.floorMark("shared-ink/crater-s", at, 0.6, 1.1); v.burst("granite/moss-boulder", at, { n: 3, r1: 50, z: o.chest, up: 22, scale: 0.16, seed: n }); if (n === 5) rise(v, "granite/strata-pillar", v.by(o, 14), 0.5, 0.8); }
    }
  }),

  // 狂藤亂射
  "pb-115": card("shot", { stay: 0.95, land(v, at) { v.pop("undergrowth/briar-s", at, 0.5, 0.9); v.burst("foliage/willow", at, { n: 3, r1: 36, up: 26, seed: v.i }); } }, {
    // Every shot is an arm of vine that stays tied to the body.
    vinelash: {
      frames: [CH, FIRE],
      body(it, b) { recoil(it, b, 5, 0.13, 8); if (b.u >= 0 && b.u < 0.65) it.heading += 0.3 * swing(Math.floor(b.u / 0.13)); },
      hold(v) { for (const w of [-1, 1]) v.ribbon(Array.from({ length: 7 }, (_, i) => v.by(v.me, -6 - i * 5 * v.k, w * (8 + i * 6 * v.k), v.H * 0.4 + i * 6 * v.k + 4 * Math.sin(v.age * 16 + i))), { ...INK.wood, w: 1.5 * v.k + 0.2 }); },
      fly(v) { const c = v.course((q, u) => [swing(u.i) * (26 + 8 * u.i) * Math.sin(Math.PI * q), mix(34, u.chest, q) + 10 * Math.sin(q * 9 + u.i)]); v.tail(c, 1, { ...INK.wood, w: 1.5 }, 11); head(v, "foliage/whip-tip", v.age * 5, c, 1.5); },
      hit(v, o, { n, final }) { const from = v.by(v.me, 26, 0, v.H * 0.42), to = v.by(o, 0, 0, o.chest), w = swing(n) * (26 + 8 * n); v.add(0.2, (t, u) => u.ribbon(Array.from({ length: 8 }, (_, i) => { const q = (i / 7) * (1 - ease(t)); return { x: mix(from.x, to.x, q) - u.s * w * Math.sin(Math.PI * q), y: mix(from.y, to.y, q) + u.c * w * 0.7 * Math.sin(Math.PI * q) }; }), { ...INK.wood, w: 1.4 * (1 - t) })); v.pop("foliage/incision", to, 0.26, 1.6, { rotation: n * 1.3 }); if (final) { v.pop("foliage/bark-snap", to, 0.36, 2); v.burst("foliage/willow", o, { n: 8, r1: 80, z: o.chest, up: 30, scale: 1.2 }); } }
    },
    // Below the floor, and up where the foe stands; the bush grows with every hit.
    vineroot: {
      frames: [RR, [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); else squash(it, 0.18 * Math.exp(-(b.u % 0.13) * 14) * (b.u < 0.65 ? 1 : 0)); },
      hold(v) { v.p("undergrowth/runner-s", 0.7 * v.k, v.body, { layer: "under", scale: 1.6 }); },
      fly(v) { if (v.every(0.03, `r${v.i}`)) v.pop("undergrowth/runner", v.sp(swing(v.i) * 34 * Math.sin(Math.PI * clamp(v.q))), 0.42, 0.85, { layer: "under", rotation: v.a }); },
      hit(v, o, { n, final }) { const at = v.by(o, -4, [0, -24, 24, -12, 0][n] ?? 0); v.pop(final ? "undergrowth/briar-l" : n > 1 ? "undergrowth/briar-m" : "undergrowth/briar-s", at, final ? 0.6 : 0.4, final ? 1.4 : 1.1); v.dust(at, 0.7); }
    },
    // Up in high bows and down again, wild; at the end they tie the foe in.
    vinearch: {
      frames: [CH, [-0.5, "special", REAR], [0, "special", [0.46, 0.55]]],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.2 * (b.u < 0 ? ease(b.k) : 1 - ease((b.u - 0.5) / 0.3))); recoil(it, b, 5, 0.13, 5); },
      hold(v) { gather(v, "foliage/willow", { n: 7, r: 70, up: v.H * 0.4, scale: 1.1 }); },
      fly(v) { const c = v.course((q, u) => [(u.i - 2) * 20 * Math.sin(Math.PI * q), mix(40, u.chest, q) + (64 + 12 * u.i) * Math.sin(Math.PI * q)]); v.tail(c, 0.7, { ...INK.wood, w: 1.7 }, 11); head(v, "foliage/whip-tip", v.age * 5, c, 1.6); v.shade({ x: c.x, y: c.floor }, 9); },
      hit(v, o, { n, final }) { if (!final) { v.pop("foliage/bark-snap", v.by(o, 0, (n - 1.5) * 12, o.chest + 10), 0.28, 1.2); v.burst("foliage/thorn", o, { n: 4, r1: 54, z: o.chest, up: 18, scale: 1.4, seed: n }); return; } for (const [up, late] of [[12, 0], [34, 0.05], [56, 0.1]]) v.slash(o, { from: 0, to: 6.2, r: 34, up }, { ...INK.wood, w: 2, life: 0.6, late }); v.pop("undergrowth/briar-m", o, 0.6, 1.3, { late: 0.1 }); }
    }
  }),

  // 花瓣捲摔
  "pb-199": card("shot", { stay: 0.95, land(v, at) { v.burst("petals/flip", at, { n: 5, r1: 44, up: 24, scale: 1.1, seed: v.i }); v.dust(at, 0.6, 0xffd6e4); } }, {
    // Blades of petals, thrown like cards.
    petalcards: {
      frames: [CH, FIRE],
      body(it, b) { recoil(it, b, 5, 0.09, 6); if (b.u >= 0 && b.u < 0.5) it.heading += 0.26 * Math.sin(b.u * 34); },
      hold(v) { for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.34 * v.k; v.p("petals/flip", (v.age * 2 + i / 5) % 1, v.by(v.me, 24, Math.sin(w) * 40, v.H * 0.4 + Math.cos(w) * 26), { scale: 1.6 * v.k, rotation: w + 1.2 }); } },
      fly(v) { const c = v.course((q, u) => [(u.i - 2) * 22 * Math.sin(Math.PI * q), mix(40, u.chest + (u.i - 2) * 5, q)]); v.tail(c, 0.3, { ...PINK, w: 1 }); for (let j = 0; j < 3; j++) { const w = v.age * 26 + j * TAU / 3; v.p("petals/flip", (v.age * 6 + j / 3) % 1, { x: c.x + Math.cos(w) * 8, y: c.y + Math.sin(w) * 8 }, { scale: 1.5, rotation: w }); } },
      hit(v, o, { n, final }) { v.slash(o, { plane: "side", from: 1 + n * 1.2, to: 3.6 + n * 1.2, r: 34, up: o.chest }, { ...PINK, w: 1.9, life: 0.24 }); if (final) { v.burst("petals/flip", o, { n: 14, r1: 96, z: o.chest, up: 36, scale: 1.5, life: 0.6 }); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.7, { tint: 0xffd6e4 }); } }
    },
    // The petals gather to a whirl round the foe and then let it fall.
    petalwhirl: {
      frames: [RR, [0, "special", REAR], [0.6, "ranged", THROW]],
      body(it, b) { if (b.u >= 0 && b.u < 0.55) spin(it, b, 1.6 * ease(b.u / 0.55)); },
      hold(v) { v.p("petals/ring-back", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.3), { scale: 0.5 + 0.5 * v.k, layer: "under" }); v.p("petals/ring-front", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.3), { scale: 0.5 + 0.5 * v.k }); },
      fly(v) { const c = v.course(bend(swing(v.i) * 50)); for (let j = 0; j < 4; j++) { const q = v.q - j * 0.07; if (q > 0) v.p("petals/flip", (v.age * 5 + j / 4) % 1, c.at(q), { scale: 1.5, rotation: v.age * 14 + j }); } },
      hit(v, o, { n, final }) { const up = 8 + n * 17; v.add(final ? 0.5 : 0.62 - n * 0.06, (t, u) => { const at = { x: o.x, y: o.y - up }, look = { scale: 0.75 + n * 0.09 + (final ? 0.7 * out(t) : 0), alpha: clamp((1 - t) * 3) }; u.p("petals/ring-back", (t * 3) % 1, at, { ...look, layer: "under" }); u.p("petals/ring-front", (t * 3) % 1, at, look); }); if (final) { v.dustRing(o, 72, { tint: 0xffe0ea }); v.burst("petals/flip", o, { n: 12, r1: 104, up: 70, scale: 1.4, life: 0.6 }); } }
    },
    // One long sash: it winds round the foe and pulls it off its feet.
    petalsash: {
      frames: [CH, TH, [0.45, "melee", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) it.heading -= 0.4 * b.side * ease(b.k); else if (b.u > 0.42) step(it, b, -16 * Math.sin(Math.PI * clamp((b.u - 0.42) / 0.4))); },
      hold(v) { v.ribbon(Array.from({ length: 9 }, (_, i) => v.by(v.me, Math.cos(v.age * 8 - i * 0.4) * 34, Math.sin(v.age * 8 - i * 0.4) * 34 * v.side, v.H * 0.3 + i * 4)), { ...PINK, w: 1.8 * v.k + 0.2 }); },
      fly(v) { const c = v.course((q, u) => [14 * Math.sin(q * 8 + u.i), mix(36, u.chest, q) + 8 * Math.sin(q * 11 + u.i * 2)]); if (v.i % 2 === 0) v.tail(c, 1, { ...PINK, w: 1.7 }, 11); v.p("petals/flip", (v.age * 5) % 1, c, { scale: 1.9, rotation: c.turn }); },
      hit(v, o, { n, final }) { if (!final) { v.slash(o, { from: n * 1.4, to: n * 1.4 + 5.6, r: 36, up: 14 + n * 14 }, { ...PINK, w: 2.1, life: 0.56 }); v.pop("petals/flip", v.by(o, 0, 0, o.chest), 0.3, 2, { spin: 4 }); return; } const from = v.by(v.me, 24, 0, v.H * 0.4), to = v.by(o, 0, 0, 20); v.add(0.26, (t, u) => u.ribbon([from, { x: mix(from.x, to.x, 0.5), y: mix(from.y, to.y, 0.5) - 12 * (1 - t) }, to], { ...PINK, w: 1.8 * (1 - t), even: true })); v.pop("shared-ink/puff-l", v.by(o, 0, 0, 14), 0.42, 1.1, { tint: 0xffe6ee }); v.floorMark("shared-ink/crack", o, 0.6, 1.1, { tint: 0x9b6d7d }); v.burst("petals/flip", o, { n: 12, r1: 90, up: 34, scale: 1.4 }); }
    }
  }),

  // 岩封突進: the arena reports only the blow; the way there is drawn between the two of them.
  "pb-234": card("shot", { stay: 0.95 }, {
    // Two slabs run along both sides and shut.
    sealslabs: {
      frames: [RR, [0, "ranged", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.34 * Math.sin(Math.PI * clamp((b.k - 0.4) / 0.6))); else squash(it, 0.26 * Math.exp(-b.u * 9)); },
      hold(v) { for (const w of [-1, 1]) v.p("granite/strata-pillar", 0, v.by(v.body, 8, w * 42), { scaleX: 0.5, scaleY: 0.55 * ease(v.k), layer: w * v.c < 0 ? "under" : "top" }); },
      stay(v) { if (v.u < 0.2) { const q = clamp(v.u / 0.18); for (const w of [-1, 1]) v.p("granite/strata-pillar", 0, between(v, q, w * mix(42, 52, q)), { scale: 0.55 + 0.25 * q, layer: w * v.c < 0 ? "under" : "top" }); if (v.every(0.03)) for (const w of [-1, 1]) v.dust(between(v, q, w * 48), 0.8); } else if (v.u > 0.26 && !v.rec.hits && v.once("nobody")) { rise(v, "granite/strata-pillar", between(v, 1), 0.5, 0.8); v.dust(v.foe, 1); } },
      hit(v, o) { v.add(0.7, (t, u) => { const shut = ease(t / 0.12), end = t > 0.72 ? 1 - ease((t - 0.72) / 0.28) : 1; for (const w of [-1, 1]) u.p("granite/strata-pillar", 0, u.by(o, 0, w * mix(58, 17, shut)), { scaleX: 0.95, scaleY: 0.95 * end, rotation: w * 0.12 * (1 - shut) }); }); v.pop("granite/shale-spray", v.by(o, 0, 0, o.chest), 0.34, 1, { late: 0.06 }); v.dustRing(o, 64); }
    },
    // Stones run over and stand in a ring: the foe is locked in.
    sealring: {
      body(it, b) { if (b.u < 0) squash(it, 0.24 * ease(b.k)); else step(it, b, 10 * Math.exp(-b.u * 6)); },
      hold(v) { v.p("granite/ripple", (v.age * 2) % 1, v.body, { scale: 0.4 + 0.5 * v.k, layer: "under" }); gather(v, "granite/basalt-core", { n: 5, r: 80, up: 6, scale: 0.24 }); },
      stay(v) { if (v.u < 0.2 && v.every(0.022)) rise(v, "granite/trap-flint", between(v, clamp(v.u / 0.18), swing(v.marks.n) * 14), 0.36, 0.5 + v.u * 2); if (v.u > 0.26 && !v.rec.hits && v.once("nobody")) v.dustRing(v.foe, 50); },
      hit(v, o) { for (let i = 0; i < 7; i++) { const w = i * TAU / 7 + 0.2; rise(v, "granite/trap-flint", v.by(o, Math.cos(w) * 40, Math.sin(w) * 40), 0.72, 0.85, i * 0.012); } v.floorMark("granite/ripple", o, 0.5, 1.2); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.5, { tint: 0xffe2b0 }); }
    },
    // Out of the sky, flat on the foe.
    sealdrop: {
      frames: [RR, [0, "melee", [0.46, 0.55]]],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.24 * (b.u < 0 ? ease(b.k) : 1 - ease(b.u / 0.14))); },
      hold(v) { v.shade(v.foe, 8 + 26 * v.k, 0.3); v.p("granite/basalt-core", 0, { x: v.foe.x, y: v.foe.y - 190 + 6 * Math.sin(v.age * 20) }, { scale: 1.05 * ease(v.k * 1.4), alpha: ease(v.k * 1.6) }); },
      stay(v) { if (v.u < 0.19) { const q = clamp(v.u / 0.18) ** 2; v.shade(v.foe, 34, 0.34); v.p("granite/basalt-core", 0, { x: v.foe.x, y: v.foe.y - mix(190, 40, q) }, { scale: 1.1 }); } else if (v.u > 0.26 && !v.rec.hits && v.once("nobody")) { v.pop("granite/basalt-core", { x: v.foe.x, y: v.foe.y - 26 }, 0.5, 1, { fade: 0.5 }); v.dustRing(v.foe, 70); } },
      hit(v, o) { v.add(0.5, (t, u) => u.p("granite/basalt-core", 0, { x: o.x, y: o.y - 40 + 14 * out(t / 0.2) }, { scaleX: 1.15 + 0.2 * Math.exp(-t * 9), scaleY: 1.1 - 0.3 * Math.exp(-t * 9), alpha: clamp((1 - t) * 4) })); v.floorMark("shared-ink/crater", o, 0.8, 1.05, { tint: 0xa58a6a }); v.dustRing(o, 96, { n: 12, scale: 1.2 }); chips(v, o, 8, { r1: 100, late: 0.02 }); }
    }
  }),

  // 巨岩破: one rock, as big as it gets.
  "pb-235": card("shot", { land(v, at) { v.pop("granite/salt-dust", { x: at.x, y: at.y - 10 }, 0.44, 1); v.burst("granite/basalt-core", at, { n: 5, r1: 64, up: 36, scale: 0.24 }); v.floorMark("shared-ink/crater-s", at, 0.7, 1.4); } }, {
    // Rolls over everything.
    cleaveroll: {
      body(it, b) { if (b.u < 0) step(it, b, -12 * ease(b.k)); else step(it, b, 20 * Math.exp(-b.u * 6)); },
      hold(v) { v.p("granite/basalt-core", 0, v.by(v.body, 44, 0, 8 + 26 * ease(v.k)), { scale: 0.3 + 0.7 * ease(v.k), rotation: v.age * 1.5 }); if (v.every(0.08)) v.dust(v.by(v.body, 44, (scatter(v.marks.n) - 0.5) * 50), 0.8); },
      fly(v) { v.shade(v.floor, 34, 0.3); v.p("granite/basalt-core", 0, v.sp(0, 36), { scale: 1.1, rotation: v.age * 13 * (v.c < 0 ? -1 : 1) }); if (v.every(0.03)) { v.dust(v.sp((scatter(v.marks.n) - 0.5) * 50, 0, 20), 1); v.floorMark("shared-ink/crack", v.sp(), 0.5, 0.9, { tint: 0x8d7355, rotation: v.a }); } },
      hit(v, o) { v.burst("granite/basalt-core", o, { n: 8, r1: 104, z: 40, up: 50, scale: 0.4, life: 0.6 }); v.pop("granite/shale-spray", v.by(o, 0, 0, o.chest), 0.4, 1.3); v.dustRing(o, 90, { n: 12, scale: 1.2 }); }
    },
    // Splits the floor; the last wedge of stone goes up through the foe.
    cleavesplit: {
      frames: [RR, [0, "melee", [0.46, 0.55]], [0.24, "special", REAR]],
      body(it, b) { if (b.u < 0) step(it, b, 0, 0, b.tall * 0.55 * Math.sin(Math.PI * clamp((b.k - 0.45) / 0.55))); else squash(it, 0.3 * Math.exp(-b.u * 8)); },
      hold(v) { v.p("granite/shield-brow", 0, v.by(v.me, 6, 0, v.H * 0.98), { ...v.look(-0.9 * ease(v.k)), scaleY: 0.7 }); },
      stay(v) { if (v.once("pound")) { v.floorMark("shared-ink/crater-s", v.by(v.body, 26), 0.6, 1.3); v.dustRing(v.by(v.body, 26), 40, { n: 7 }); } },
      fly(v) { if (v.every(0.026)) { const at = v.sp((scatter(v.marks.n) - 0.5) * 8); v.floorMark("shared-ink/crack", at, 0.8, 1.2, { tint: 0x6d543a, rotation: v.a }); rise(v, "granite/trap-flint", at, 0.4, 0.4 + 0.5 * v.q); chips(v, at, 2, { r1: 34, up: 28, seed: v.marks.n }); } },
      hit(v, o) { rise(v, "granite/trap-flint", v.by(o, 8), 0.64, 1.8); rise(v, "granite/trap-flint", v.by(o, -8, 26), 0.5, 1.1, 0.05); rise(v, "granite/trap-flint", v.by(o, -8, -26), 0.5, 1.1, 0.08); v.pop("granite/shale-spray", v.by(o, 0, 0, o.chest + 16), 0.36, 1.1); v.dustRing(o, 70); }
    },
    // Held over the head with both arms, then thrown.
    cleaveheave: {
      frames: [RR, [0, "melee", [0.46, 0.55]]],
      body(it, b) { if (b.u < 0) { squash(it, 0.16 * ease(b.k)); step(it, b, Math.sin(b.u * 60) * 1.6 * b.k); } else it.tilt = b.sign * 0.3 * Math.exp(-b.u * 6); },
      hold(v) { v.shade(v.me, 30 * v.k, 0.26); v.p("granite/moss-boulder", 0, v.by(v.me, mix(34, 0, ease(v.k * 1.4)), 0, mix(10, v.H * 1.42, ease(v.k * 1.4))), { scale: 1.05 * clamp(v.k * 4), rotation: 0.05 * Math.sin(v.age * 30) }); },
      fly(v) { const c = v.course((q, u) => [0, mix(100, u.chest, q) + 46 * Math.sin(Math.PI * q)]); v.shade({ x: c.x, y: c.floor }, 32, 0.3); v.p("granite/moss-boulder", 0, c, { scale: 1.1, rotation: v.age * 7 * (v.c < 0 ? -1 : 1) }); },
      hit(v, o) { v.floorMark("shared-ink/crater", o, 0.9, 1.15, { tint: 0xa58a6a }); v.burst("granite/moss-boulder", o, { n: 7, r1: 96, z: 34, up: 66, scale: 0.36, life: 0.62 }); v.pop("granite/salt-dust", v.by(o, 0, 0, 14), 0.5, 1.4); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.8, { tint: 0xffe2b0 }); }
    }
  }),

  // 種子炸擊
  "pb-242": card("shot", { stay: 0.95, land(v, at) { v.pop("seeds/soil-sprout", at, 0.7, 1.2, { fade: 0.8 }); v.dust(at, 0.7); } }, {
    // They hop over like crickets and go off.
    seedhop: {
      frames: [CH, FIRE],
      body(it, b) { recoil(it, b, 4, 0.17, 7); if (b.u >= 0 && b.u < 0.68) step(it, b, 0, 0, b.tall * 0.1 * Math.abs(Math.sin(b.u * Math.PI / 0.17))); },
      hold(v) { for (let i = 0; i < 4; i++) v.p("seeds/seed", (v.age * 2) % 1, v.by(v.body, 22, (i - 1.5) * 20, 4 + 14 * Math.abs(Math.sin(v.age * 9 + i))), { scale: 0.8 * clamp(v.k * 4 - i * 0.6) }); },
      fly(v) { const c = v.course((q, u) => [swing(u.i) * 20 * Math.sin(Math.PI * q), 8 + 42 * Math.abs(Math.sin(Math.PI * 1.5 * q))]); v.shade({ x: c.x, y: c.floor }, 9); v.p("seeds/seed", (v.age * 5) % 1, c, { scale: 1.15, rotation: v.age * 18 * swing(v.i) }); },
      hit(v, o, { n, final }) { const at = v.by(o, 0, (n - 1.5) * 12); v.pop("seeds/split-pod", { ...at, y: at.y - 26 }, 0.24, 1.7, { rotation: n }); v.pop("shared-ink/flash-m", { ...at, y: at.y - 28 }, 0.26, 1.1 + 0.2 * n, { tint: 0xeaff9a }); v.burst("shared-ink/chip-b", at, { n: 6, r1: 60, up: 40, scale: 1.8, tint: 0xa9774a, seed: n }); if (final) { v.dustRing(o, 72, { tint: 0xd8e0a8 }); v.pop("shared-ink/puff-l", v.by(o, 0, 0, 30), 0.44, 1.2, { tint: 0xe6efb4 }); } }
    },
    // They stick on the foe; the last one sets all of them off.
    seedstick: {
      frames: [RR, FIRE],
      body(it, b) { recoil(it, b, 4, 0.17, 10); if (b.u < 0) it.tilt = -b.sign * 0.12 * b.k; },
      hold(v) { gather(v, "seeds/seed", { n: 4, r: 66, up: v.H * 0.5, along: 16, scale: 0.8, turn: 7 }); },
      fly(v) { const c = v.course((q, u) => [0, mix(36, u.chest + (u.i - 1.5) * 14, q)]); v.tail(c, 0.34, { ...INK.wood, w: 1.1 }); head(v, "seeds/seed", 0.2, c, 1.1); },
      hit(v, o, { n, final }) { if (!final) { v.add(0.52 - n * 0.16, (t, u) => u.p("seeds/seed", 0.3, { ...u.by(u.foe ?? o, -10, (n - 1) * 12, 26 + n * 15), behind: false }, { scale: 0.9 + 0.3 * Math.abs(Math.sin(t * 14)), rotation: n })); v.pop("shared-ink/hit", v.by(o, -8, 0, o.chest), 0.2, 0.9, { tint: 0xf2ffc8 }); return; } for (let i = 0; i < 4; i++) { const at = v.by(o, -8, (i - 1.5) * 14, 22 + i * 14); v.pop("seeds/split-pod", at, 0.26, 1.5, { rotation: i * 1.4, late: i * 0.03 }); v.pop("shared-ink/flash-m", at, 0.28, 1.2, { tint: 0xeaff9a, late: i * 0.03 }); } v.burst("seeds/seed", o, { n: 6, r1: 88, z: o.chest, up: 30, scale: 0.5 }); }
    },
    // Lobbed in; where they fall shoots come up and hold the foe.
    seedgrow: {
      frames: [CH, [-0.3, "special", REAR], [0, "ranged", [0.36, 0.46, 0.55]]],
      body(it, b) { if (b.u < 0) squash(it, 0.18 * ease(b.k)); else if (b.u < 0.68) it.tilt = b.sign * 0.2 * Math.exp(-(b.u % 0.17) * 12); },
      hold(v) { v.p("seeds/soil-sprout", 0.9 * v.k, v.by(v.body, 26), { scale: 1.3 }); },
      fly(v) { const c = v.course((q, u) => [(u.i - 1.5) * 26 * q, mix(40, 6, q) + 74 * Math.sin(Math.PI * q)]); v.shade({ x: c.x, y: c.floor }, 9); v.p("seeds/seed", (v.age * 4) % 1, c, { scale: 1.2, rotation: v.age * 13 }); },
      hit(v, o, { n, final }) { const w = (n - 1.5) * 26, at = v.by(o, 0, w); v.pop("seeds/soil-sprout", at, 0.6, 1.5, { fade: 0.75 }); v.pop("seeds/creeping-root", { ...at }, 0.4, 1, { layer: "under" }); v.pop("shared-ink/hit", v.by(o, 0, w * 0.4, o.chest), 0.22, 1, { tint: 0xf2ffc8 }); if (final) { v.add(0.6, (t, u) => { u.p("seeds/coil-back", clamp(t * 1.8), { x: o.x, y: o.y }, { scale: 2, layer: "under", alpha: clamp((1 - t) * 4) }); u.p("seeds/coil-front", clamp(t * 1.8), { x: o.x, y: o.y }, { scale: 2, alpha: clamp((1 - t) * 4) }); }); v.burst("shared-ink/chip-b", o, { n: 8, r1: 74, up: 56, scale: 1.8, tint: 0xa9774a }); } }
    }
  }),

  // 水柱天降: five of them, out of the sky.
  "pb-313": card("shot", { packs: ["estuary"], stay: 1.05, land(v, at) { v.pop("tidal/crown", at, 0.4, 0.7); v.floorMark("tidal/foam-ring", at, 0.44, 0.9, { grow: 0.6 }); } }, {
    // Straight down on the foe, each from a little further round.
    skypour: {
      frames: [RR, [0, "special", REAR]],
      body(it, b) { step(it, b, 0, 0, b.tall * 0.16 * (b.u < 0 ? ease(b.k) : 1 - ease((b.u - 0.6) / 0.3))); if (b.u >= 0 && b.u < 0.75) squash(it, 0.1 * Math.exp(-(b.u % 0.15) * 14)); },
      hold(v) { v.p("tidal/foam-ring", (v.age * 2) % 1, v.foe, { scale: 1.9 - 1.1 * ease(v.k), layer: "under", alpha: v.k }); gather(v, "shared-ink/drop", { n: 6, r: 70, up: v.H * 0.9, scale: 2, tint: SPRAY }); },
      fly(v) { const w = v.i * 2.4, at = v.by(v.foe, Math.cos(w) * 12, Math.sin(w) * 14, 0), q = clamp(v.q), top = 230; v.shade(at, 10 + 12 * q); v.p("tidal/fountain", (v.age * 5) % 1, { x: at.x, y: at.y - mix(top + 40, 118, q) }, { scaleX: 0.8, scaleY: -(0.6 + 0.5 * q), layer: "top" }); v.p("tidal/globule", (v.age * 4) % 1, { x: at.x, y: at.y - mix(top - 60, 24, q) }, { scaleX: 1.3, scaleY: 1.7 }); },
      hit(v, o, { n, final }) { const w = n * 2.4, at = v.by(o, Math.cos(w) * 12, Math.sin(w) * 14); v.add(0.3, (t, u) => u.p("tidal/fountain", (t * 3) % 1, { x: at.x, y: at.y - 118 }, { scaleX: 0.9 * (1 - t), scaleY: -1.12, layer: at.behind ? "under" : "top" })); v.pop("tidal/crown", at, 0.4, final ? 1.35 : 0.8); v.floorMark("tidal/foam-ring", at, 0.42, final ? 1.6 : 0.9, { grow: 0.5 }); if (final) v.burst("tidal/globule", o, { n: 8, r1: 90, up: 60, scale: 0.55, spin: 0 }); }
    },
    // The columns walk over and stop on the foe.
    skywalk: {
      frames: [CH, FIRE],
      body(it, b) { recoil(it, b, 5, 0.15, 6); if (b.u >= 0 && b.u < 0.75) it.heading += 0.2 * swing(Math.floor(b.u / 0.15)); },
      hold(v) { v.p("tidal/globule", (v.age * 3) % 1, v.by(v.me, 22, 0, v.H * 0.5), { scale: 0.3 + 0.9 * v.k }); if (v.every(0.09)) v.pop("shared-ink/drop", v.by(v.me, 22, (scatter(v.marks.n) - 0.5) * 40, v.H * 1.6), 0.3, 2, { tint: SPRAY, drift: -70 }); },
      fly(v) { if (v.every(0.05, `w${v.i}`)) { const at = v.sp(swing(v.i + (v.marks[`w${v.i}`] ?? 0)) * 26 * (1 - clamp(v.q))); v.add(0.26, (t, u) => u.p("tidal/fountain", (t * 3) % 1, { x: at.x, y: at.y - 112 - 60 * (1 - out(t / 0.3)) }, { scaleX: 0.62 * (1 - ease((t - 0.5) * 2)), scaleY: -1.04 })); v.pop("tidal/crown", at, 0.34, 0.5, { late: 0.07 }); } },
      hit(v, o, { n, final }) { v.pop("estuary/impact-spray", v.by(o, 0, (n - 2) * 10, o.chest), 0.32, 1.6); v.floorMark("tidal/foam-ring", o, 0.4, 0.9 + n * 0.16, { grow: 0.4 }); if (final) { v.add(0.5, (t, u) => u.p("tidal/fountain", (t * 4) % 1, { x: o.x, y: o.y - 150 }, { scaleX: 1.6 * (1 - ease((t - 0.5) * 2)), scaleY: -1.45 })); v.pop("tidal/crown", o, 0.5, 1.4); } }
    },
    // A cloud over the foe drops ball after ball.
    skycloud: {
      frames: [RR, [0, "special", [0.46, 0.64]]],
      body(it, b) { if (b.u < 0) it.tilt = -b.sign * 0.14 * ease(b.k); else if (b.u < 0.75) step(it, b, 0, 0, b.tall * 0.14 * Math.abs(Math.sin(b.u * Math.PI / 0.15))); },
      hold(v) { v.p("estuary/storm-cloud", (v.age * 1.5) % 1, { x: v.foe.x, y: v.foe.y - 176 }, { scale: 0.3 + 1.2 * ease(v.k), alpha: ease(v.k * 1.5) }); },
      stay(v) { if (v.u < 0.95) v.p("estuary/storm-cloud", (v.age * 1.5) % 1, { x: v.foe.x, y: v.foe.y - 176 - 3 * Math.abs(Math.sin(v.u * Math.PI / 0.15)) }, { scale: 1.5, alpha: clamp((0.95 - v.u) * 6) }); if (v.u < 0.8 && v.every(0.03, "r")) { const k = scatter(v.marks.r), x = v.foe.x + (k - 0.5) * 100, y = v.foe.y + (scatter(v.marks.r + 40) - 0.5) * 30; v.add(0.2, (t, u) => u.p("estuary/rain", 0, { x: x - 8 * (1 - t), y: y - 160 * (1 - t) }, { scale: 1.7 })); } },
      fly(v) { const q = clamp(v.q) ** 1.3, x = v.foe.x + (v.i - 2) * 12; v.shade({ x, y: v.foe.y }, 8 + 8 * q); v.p("tidal/globule", (v.age * 4) % 1, { x, y: v.foe.y - mix(160, 40, q) }, { scaleX: 1.2 - 0.2 * q, scaleY: 1.2 + 0.5 * q }); },
      hit(v, o, { n, final }) { const at = { x: o.x + (n - 2) * 12, y: o.y }; v.pop("estuary/impact-spray", { x: at.x, y: at.y - 34 }, 0.32, 1.5); v.pop("estuary/break-foam", { x: at.x, y: at.y - 4 }, 0.36, 1.1); if (final) { v.ring("estuary/break-foam", o, { n: 8, r0: 12, r1: 82, up: 4, out: true, scale: 1.2, rotation: 0, life: 0.46 }); v.pop("tidal/crown", o, 0.46, 1.2); } }
    }
  }),

  // 大漩渦
  "pb-316": card("shot", { packs: ["estuary", "turning-tides"], stay: 1.15, land(v, at) { v.pop("turning-tides/whirlpool", at, 0.6, 0.7, { layer: "under" }); v.pop("estuary/break-foam", at, 0.4, 1.2); } }, {
    // Small whirls slide in from both sides and make the one under the foe bigger.
    maelpool: {
      frames: [RR, FIRE],
      body(it, b) { recoil(it, b, 4, 0.23, 8); if (b.u < 0) squash(it, 0.2 * ease(b.k)); },
      hold(v) { v.p("tidal/undertow", (v.age * 2) % 1, v.body, { scale: 0.2 + 0.7 * v.k, layer: "under" }); },
      fly(v) { const c = v.course((q, u) => [swing(u.i) * 64 * Math.sin(Math.PI * q), 0]); v.p("turning-tides/whirlpool", 0.25 + (v.age * 2) % 0.5, { x: c.x, y: c.floor }, { scale: 0.42, layer: "under" }); v.p("estuary/break-foam", (v.age * 4) % 1, { x: c.x, y: c.floor - 4 }, { scale: 0.9 }); },
      hit(v, o, { n, final }) { if (!n) maelstrom(v, o); v.slash(o, { from: n * 1.5, to: n * 1.5 + 5.4, r: 34 + n * 7, up: 10 }, { ...INK.water, w: 2, life: 0.36 }); v.pop("estuary/impact-spray", v.by(o, 0, 0, o.chest + 14), 0.32, 1.5); if (final) { rise(v, "tidal/fountain", o, 0.6, 1.3); v.ring("tidal/globule", o, { n: 7, r0: 20, r1: 84, up: 20, rise: 50, out: true, turn: 4, scale: 0.6 }); } }
    },
    // Lies on its side like a drill and goes in four times.
    maeldrill: {
      frames: [CH, TH, [0.7, "ranged", THROW]],
      body(it, b) { if (b.u < 0) step(it, b, -10 * ease(b.k)); recoil(it, b, 4, 0.23, 12); },
      hold(v) { for (let i = 0; i < 3; i++) stand(v, "tidal/pulse-hoop", v.age * 3 + i / 3, v.by(v.me, 22 + i * 12, 0, v.H * 0.46), (0.3 + 0.3 * i) * v.k * 1.4); },
      fly(v) { const c = v.course(low()); for (let i = 0; i < 4; i++) { const q = v.q - i * 0.09; if (q > 0) v.p("tidal/pulse-hoop", (v.age * 5 + i / 4) % 1, c.at(q), { rotation: c.turn, scaleX: 0.9, scaleY: 0.6 + 0.24 * i }); } head(v, "estuary/water-drill", v.age * 7, { ...c, x: c.x - v.c * 30, y: c.y - v.s * 30 }, 1); },
      hit(v, o, { n, final }) { if (!n) maelstrom(v, o); v.pop("tidal/pulse-hoop", { ...v.by(o, 0, 0, o.chest), behind: false }, 0.34, 1.2 + n * 0.15, { rotation: v.a, grow: 0.5 }); v.burst("shared-ink/drop", o, { n: 7, wide: 1.4, r1: 84 + n * 8, z: o.chest, up: 16, scale: 2.2, tint: SPRAY, face: true, seed: n }); if (final) { v.pop("tidal/crown", v.by(o, 10, 0, 10), 0.46, 1.3); v.pop("estuary/bow-spray", v.by(o, 34, 0, o.chest), 0.36, 1.6, { rotation: v.a, scaleY: v.c < 0 ? -1 : 1 }); } }
    },
    // A waterspout: every blow takes it a storey higher.
    maelspout: {
      frames: [RR, [0, "special", REAR]],
      body(it, b) { if (b.u >= 0 && b.u < 0.9) spin(it, b, 2 * ease(b.u / 0.9)); },
      hold(v) { const n = 9, w = v.age * 9; v.ribbon(Array.from({ length: n }, (_, i) => v.by(v.me, Math.cos(w - i * 0.6) * (16 + i * 3), Math.sin(w - i * 0.6) * (16 + i * 3), i * 9 * v.k)), { ...INK.water, w: 1.8 * v.k + 0.2 }); },
      fly(v) { const c = v.course(bend(swing(v.i) * 30, 8)); v.ribbon(Array.from({ length: 8 }, (_, i) => { const w = v.age * 24 - i * 0.7, r = 8 + i * 2.4; return { x: c.x + Math.cos(w) * r, y: c.floor - i * 7 + Math.sin(w) * r * 0.4, behind: Math.sin(w) < 0 }; }), { ...INK.water, w: 1.7 }); v.shade({ x: c.x, y: c.floor }, 12); },
      hit(v, o, { n, final }) { if (!n) maelstrom(v, o); const tall = 40 + n * 28; v.add(final ? 0.62 : 0.34, (t, u) => { u.ribbon(Array.from({ length: 16 }, (_, i) => { const k = i / 15, w = t * 15 * u.side + k * 11, r = 20 + 22 * k; return u.by(o, Math.cos(w) * r, Math.sin(w) * r, 4 + k * tall); }), { ...INK.water, w: 2.5 * (1 - t * 0.5), alpha: clamp((1 - t) * 3) }); }); v.pop("estuary/break-foam", o, 0.34, 1.5); v.pop("estuary/impact-spray", v.by(o, 0, 0, o.chest + 10), 0.3, 1.4); if (final) { v.pop("tidal/crown", v.by(o, 0, 0, tall - 24), 0.46, 1.2, { late: 0.1 }); v.burst("shared-ink/drop", o, { n: 12, r1: 96, z: tall * 0.7, up: 30, scale: 2.4, tint: SPRAY, late: 0.12 }); } }
    }
  })
});
