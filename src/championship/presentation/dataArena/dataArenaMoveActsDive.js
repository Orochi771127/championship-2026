// Third batch: bodies that leave the floor, go under it, or are suddenly behind the foe. One card a move, three shows of
// its own each; dataArenaMoveActKit.js turns them to the way the caster faces. Presentation only.
import { REAR, TAU, clamp, ease, mix, out, scatter } from "./dataArenaMoveActTools.js";
import { INK, card, spin, squash, step, strike, trail, tumble } from "./dataArenaMoveActKit.js";

const HIDDEN = 0.001, DOWN = Math.PI / 2;
/** Up at the top and down on the foe: the last part of the wait is the fall. */
const fall = (b, from = 0.76) => clamp((b.wait - from) / (1 - from)) ** 2;
const claws = (v, o, tint, scale, turn = 0, b = false) => { const at = v.by(o, 8, 0, o.chest), way = v.c < 0 ? 1 : -1, name = b ? "kit-claw/rake-b" : "kit-claw/rake", look = { rotation: turn * way, scaleX: way * (0.72 + 0.28 * Math.abs(v.c)) }; v.pop(name, at, 0.36, scale, { ...look, tint, from: 0.06 }); v.pop(`${name}-shine`, at, 0.36, scale, { ...look, from: 0.06 }); };

export const DIVE_CARDS = Object.freeze({
  // 彈跳俯衝
  "pb-027": card("rush", { rest: 0.42, arrive: 0.95, packs: ["motion-ink"] }, {
    // One jump out of the picture. The shadow on the foe grows.
    springhigh: {
      body(it, b) { if (b.u < 0) squash(it, 0.34 * ease(b.k)); else if (missed(it, b)) return; else if (!b.met) { const f = fall(b); trail(it, b, ease(b.wait * 1.7)); step(it, b, 46 * ease(b.wait * 1.7), 0, b.tall * mix(2.5 * ease(b.wait * 1.9), 0.25, f)); it.pose = f > 0 ? "melee" : "special"; it.phase = f > 0 ? 0.3 : 0.5; it.tilt = b.sign * 0.7 * Math.min(1, f * 4); } else home(it, b); },
      go(v) { if (!v.met) { v.shade(v.age < 0.3 ? v.me : v.foe, 12 + 20 * clamp((v.age - 0.1) / 0.8)); if (v.once("off")) v.pop("flight/takeoff-dust", v.rec.from, 0.4, 1.3); if (v.age > 0.74) v.p("flight/beak-drill", (v.age * 4) % 1, v.by(v.me, 0, 0, v.me.lift - 6), { rotation: DOWN, scale: 2 }); } },
      hit(v, o) { v.pop("flight/clear-ring", { x: o.x, y: o.y - 6 }, 0.42, 2.2, { layer: "under", grow: 0.5 }); v.pop("flight/cross-hit", v.by(o, 0, 0, o.chest), 0.34, 2.3); v.floorMark("shared-ink/crater-s", o, 0.6, 1.5); v.dustRing(o, 92, { n: 11, scale: 0.9 }); }
    },
    // Three hops on the foe's head, each one higher.
    triplehop: {
      body(it, b) { if (b.u < 0 || missed(it, b)) return; if (!b.met) { const q = b.wait * 3, n = Math.min(2, Math.floor(q)), k = q - n, base = n === 0 ? 0.75 * k : n === 2 && k > 0.5 ? mix(0.75, 0.25, (k - 0.5) * 2) : 0.75; trail(it, b, ease(q)); step(it, b, 46 * ease(q), 0, b.tall * (base + [0.6, 0.8, 1.4][n] * Math.sin(Math.PI * Math.min(1, k)))); it.pose = "special"; it.phase = 0.5; } else home(it, b); },
      go(v) { if (!v.met && v.run >= 1) { v.shade(v.foe, 20); const n = Math.floor(clamp((v.age - 0.15) / 0.78) * 3); if (n < 3 && v.once(`hop${n}`)) v.pop("flight/airfoil", v.by(v.foe, 0, 0, 62), 0.3, 1.2, { rotation: -DOWN }); } },
      hit(v, o) { v.pop("flight/plume-burst", v.by(o, 0, 0, o.chest + 10), 0.44, 1.9); v.dustRing(o, 76, { scale: 0.9 }); v.pop("flight/clear-ring", { x: o.x, y: o.y - 6 }, 0.42, 2, { layer: "under", grow: 0.5 }); v.floorMark("shared-ink/crater-s", o, 0.6, 1.5, { alpha: 0.7 }); }
    },
    // Sails round over the foe in one wide turn and swoops in low.
    glidespiral: {
      body(it, b) { if (b.u < 0 || missed(it, b)) return; if (!b.met) { const go = ease(b.wait / 0.34), q = clamp((b.wait - 0.22) / 0.78), w = q * TAU, r = 58 + 34 * Math.sin(Math.PI * q); trail(it, b, go); step(it, b, 58 - Math.cos(w) * r, Math.sin(w) * r * b.side, b.tall * mix(1.3 * go, 0.25, ease((q - 0.6) / 0.4))); it.heading = b.angle + b.side * (Math.PI / 2 - w) * ease(q * 6); it.pose = "special"; it.phase = 0.5; it.tilt = b.side * 0.24 * ease(q * 4); } else home(it, b, 0); },
      go(v) { if (!v.met && v.run >= 1) { v.shade(v.me, 17); if (v.every(0.05)) v.pop("flight/reed-cut", v.by(v.me, 0, 0, v.me.lift + 24), 0.34, 1.1, { rotation: Math.sin(v.age * 7) * 0.4, alpha: 0.9 }); } },
      hit(v, o) { v.slash(o, { from: 1.6, to: 5, r: 62, up: o.chest, rise: -16 }, { ...INK.wind, w: 4, life: 0.4 }); v.pop("flight/cross-hit", v.by(o, 0, 0, o.chest), 0.34, 2.2, { rotation: v.a }); v.floorMark("shared-ink/crater-s", o, 0.6, 1.4); v.burst("motion-ink/feather", o, { n: 7, r1: 84, up: 66, life: 0.8, scale: 0.9, spin: 3 }); }
    }
  }),

  // 飛天俯衝
  "pb-105": card("rush", { rest: 0.44, arrive: 1.1, packs: ["motion-ink"] }, {
    // Gone into the sun; only feathers come down until it does.
    sunfall: {
      body(it, b) { if (b.u < 0) squash(it, 0.3 * ease(b.k)); else if (missed(it, b)) return; else if (!b.met) { const f = clamp((b.wait - 0.84) / 0.16); trail(it, b, ease(b.wait * 1.6)); step(it, b, 46 * ease(b.wait * 1.6), 0, b.tall * mix(3 * ease(b.wait * 1.8), 0.25, f)); it.alpha = b.wait < 0.8 ? 1 - ease((b.wait - 0.2) / 0.3) : ease((b.wait - 0.8) / 0.06); it.pose = "melee"; it.phase = 0.3; it.tilt = b.sign * (f > 0 ? 1 : -0.4 * ease(b.wait * 5)); } else home(it, b); },
      go(v) { if (!v.met && v.run >= 1) { const q = clamp((v.age - 0.15) / 0.92); v.shade(v.foe, 6 + 26 * q); if (v.age < 0.85 && v.every(0.11)) { const w = scatter(v.marks.n) * TAU, a = v.by(v.foe, Math.cos(w) * 30, Math.sin(w) * 30); v.add(0.62, (t, u) => u.p("motion-ink/feather", t, { x: a.x + 12 * Math.sin(t * 9), y: a.y - 150 * (1 - t) }, { scale: 1.1, rotation: Math.sin(t * 9) * 0.7, alpha: Math.min(1, t * 5) })); } if (v.age > 0.96) { const top = v.by(v.me, 0, 0, v.me.lift + 30); v.ribbon([{ x: top.x, y: top.y - 120 }, { x: top.x, y: top.y - 60 }, top], { ...INK.wind, w: 3 }); } } },
      hit(v, o) { v.pop("flight/plume-burst", v.by(o, 0, 0, o.chest), 0.46, 2.1); v.floorMark("shared-ink/crater-s", o, 0.7, 1.7); v.pop("flight/clear-ring", { x: o.x, y: o.y - 4 }, 0.46, 2.4, { layer: "under", grow: 0.4 }); v.dustRing(o, 100, { n: 12, scale: 0.95 }); }
    },
    // Flies on past, turns in the air and comes back from the other side.
    returnpass: {
      body(it, b) { if (b.u < 0 || missed(it, b)) return; if (!b.met) { const go = ease(b.wait / 0.36), w = clamp((b.wait - 0.2) / 0.78) * Math.PI; trail(it, b, go); step(it, b, 58 - Math.cos(w) * 58 + 62 * Math.sin(w) ** 2, 56 * b.side * Math.sin(w), b.tall * mix(0.9 * go + 0.6 * Math.sin(w), 0.3, ease((b.wait - 0.7) / 0.3))); it.heading = b.angle + b.side * Math.PI * ease((b.wait - 0.36) / 0.4); it.pose = "special"; it.phase = 0.5; it.tilt = 0.2 * b.side * Math.sin(w); } else { const q = ease((b.after - 0.12) / 0.3); step(it, b, 116 * (1 - q), 0, b.tall * (0.3 * (1 - q) + 0.8 * Math.sin(Math.PI * q))); it.heading = b.angle + (q > 0.5 ? 0 : Math.PI); } },
      go(v) { if (!v.met) { v.shade(v.me, 17); if (v.run >= 1 && v.every(0.045)) v.pop("motion-ink/wingtip-wake", v.by(v.me, 0, 0, v.me.lift + 26), 0.34, 1.4, { alpha: 0.9 }); } },
      hit(v, o) { v.slash(o, { from: -1.5, to: 1.7, r: 60, up: o.chest, lean: 0.3 }, { ...INK.wind, w: 4, life: 0.38 }); v.pop("flight/cross-hit", v.by(o, 0, 0, o.chest), 0.34, 2.3, { rotation: v.a + Math.PI }); v.floorMark("shared-ink/crater-s", o, 0.6, 1.4); v.burst("motion-ink/feather", o, { n: 7, aim: Math.PI, wide: 2, r1: 88, up: 54, life: 0.8, scale: 0.9, spin: 3 }); }
    },
    // Stands in the air on great wings and then lets itself drop, feet first.
    talonstoop: {
      body(it, b) { if (b.u < 0 || missed(it, b)) return; if (!b.met) { const f = fall(b, 0.84), up = ease(b.wait * 2); trail(it, b, ease(b.wait * 1.6)); step(it, b, 46 * ease(b.wait * 1.6), 0, b.tall * mix(1.6 * up, 0.25, f) + (f > 0 ? 0 : 5 * up * Math.sin(b.u * 21))); it.pose = "special"; it.phase = 0.5; } else home(it, b); },
      go(v) { if (!v.met && v.run >= 1) { v.shade(v.foe, 22); const beat = 0.25 + 0.75 * Math.abs(Math.sin(v.age * 10.5)); if (v.age < 0.92) for (const w of [-1, 1]) v.p("flight/pinion", (v.age * 3) % 1, { x: v.me.x + w * 34, y: v.me.y - v.me.lift - 36 }, { flip: w, scaleX: 1.6 * beat, scaleY: 1.6, layer: "under" }); else v.p("flight/pressure-ribbon", (v.age * 4) % 1, v.by(v.me, 0, 0, v.me.lift + 90), { rotation: DOWN, scale: 1.6 }); if (v.every(0.15) && v.age < 0.9) v.dustRing(v.foe, 60, { n: 7, scale: 0.7 }); } },
      hit(v, o) { for (const [i, w] of [-15, 15].entries()) v.slash(o, { plane: "chop", from: 2.2, to: -0.9, r: 58, up: o.chest, lean: 0 }, { ...INK.wind, w: 2.6, rows: 1, late: i * 0.04, life: 0.36 }) && v.floorMark("shared-ink/crack", v.by(o, 14, w), 0.7, 1.1, { late: 0.05 }); v.pop("flight/plume-burst", v.by(o, 0, 0, 26), 0.42, 1.9); v.dustRing(o, 78); }
    }
  }),

  // 飛身壓擊
  "pb-106": card("rush", { rest: 0.42 }, {
    // Spread out flat, the whole body lands at once.
    starpress: {
      body(it, b) { if (!b.met) { step(it, b, 46 * b.run, 0, b.tall * 1.5 * Math.sin(Math.PI * Math.min(0.9, b.run))); it.tilt = b.sign * 1.2 * ease(b.run); it.pose = "special"; it.phase = 0.5; } else { const q = ease((b.after - 0.1) / 0.28); it.tilt = b.sign * 1.2 * (1 - q); step(it, b, 46 * (1 - q), 0, b.tall * (0.4 * (1 - q) + 0.4 * Math.sin(Math.PI * q))); squash(it, 0.3 * Math.exp(-b.after * 12)); } },
      hold(v) { v.p("martial/focus-core", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.4), { scale: 0.9 - 0.4 * v.k }); },
      go(v) { if (!v.met) v.shade(v.me, 24); },
      hit(v, o) { v.floorMark("martial/floor-wave", o, 0.46, 1.4); v.pop("martial/break-face", v.by(o, 0, 0, 34), 0.36, 1.15); v.dustRing(o, 92, { n: 12, scale: 1.2 }); }
    },
    // Turns over once in the air first.
    somerpress: {
      body(it, b) { if (!b.met) { tumble(it, b, 1.1 * b.run); step(it, b, 40 * b.run, 0, b.tall * 1.25 * Math.sin(Math.PI * Math.min(0.92, b.run))); it.pose = "melee"; it.phase = 0.24; } else { const q = ease(b.after / 0.3); step(it, b, 40 * (1 - q), 0, b.tall * 0.6 * Math.sin(Math.PI * q)); squash(it, 0.26 * Math.exp(-b.after * 10)); } },
      go(v) { if (!v.met) { v.shade(v.me, 19); v.p("martial/orbit-ribbon", (v.age * 4) % 1, v.by(v.me, 0, 0, v.me.lift + v.H * 0.42), { scale: 0.62, rotation: v.age * 14 * (v.c < 0 ? -1 : 1) }); } },
      hit(v, o) { v.slash(o, { plane: "chop", from: 2.3, to: -0.9, r: 60, up: o.chest }, { ...INK.sun, w: 4.4, life: 0.36 }); v.pop("martial/hit-petals", v.by(o, 0, 0, o.chest), 0.38, 1); v.floorMark("shared-ink/crater-s", o, 0.6, 1.4, { alpha: 0.8 }); v.dustRing(o, 66); }
    },
    // Goes up beside the foe and drops on it with one elbow, from the side.
    elbowdrop: {
      body(it, b) { if (!b.met) { step(it, b, 48 * b.run, 46 * b.side * Math.sin(Math.PI * b.run * 0.8), b.tall * 1.7 * Math.sin(Math.PI * Math.min(0.88, b.run))); it.tilt = b.sign * mix(-0.4, 0.7, b.run); } else { const q = ease((b.after - 0.05) / 0.3); step(it, b, 48 * (1 - q), 46 * b.side * 0.59 * (1 - q), b.tall * 0.5 * (Math.sin(Math.PI * q) + 0.3 * (1 - q))); it.tilt = b.sign * 0.7 * (1 - q); } },
      go(v) { if (!v.met) v.shade(v.me, 18); },
      hit(v, o) { v.pop("martial/charge-column", v.by(o, 0), 0.34, 1, { scaleY: 1.1 }); v.pop("martial/dust-shear", v.by(o, 0, 0, 8), 0.44, 1.25); for (const w of [-0.7, 0.7]) v.floorMark("shared-ink/crack", v.by(o, 20, w * 26), 0.7, 1.3, { rotation: v.a + w }); v.burst("shared-ink/chip-c", o, { n: 8, r1: 84, up: 62, scale: 1.3 }); }
    }
  }),

  // 熱身重壓
  "pb-130": card("rush", { rest: 0.44 }, {
    // Jumps until it glows, then leaves a ring of fire where it lands.
    hotpress: {
      body(it, b) { if (b.u < 0) { const q = b.k * 3 % 1; step(it, b, 0, 0, b.tall * (0.12 + 0.14 * b.k) * Math.sin(Math.PI * q)); squash(it, 0.14 * (1 - Math.sin(Math.PI * q))); } else press(it, b, 1.3); },
      hold: (v) => v.p("forge/ember", (v.age * 3) % 1, v.by(v.me, 0, 0, 6), { scale: 0.6 + 1.1 * v.k, layer: "under" }),
      go(v) { if (!v.met) { v.shade(v.me, 22); v.p("forge/ember", (v.age * 4) % 1, v.by(v.me, 0, 0, v.me.lift + 6), { scale: 1.5, layer: "under" }); } },
      hit(v, o) { v.ring("forge/ember", o, { n: 9, r0: 20, r1: 80, up: 6, out: true, life: 0.5, scale: 1, turn: 0.5, rotation: 0 }); v.floorMark("shared-ink/scorch", o, 0.9, 2.6); v.pop("forge/flare-burst", v.by(o, 0, 0, 30), 0.34, 2.2); }
    },
    // A burning ball in a high bow.
    fireroll: {
      body(it, b) { if (!b.met) { press(it, b, 1.2); tumble(it, b, 1.5 * b.run); it.pose = "melee"; it.phase = 0.24; } else press(it, b, 1.2); },
      hold: (v) => { for (let i = 0; i < 4; i++) { const w = v.age * 9 + i * TAU / 4; v.p("forge/sacred-plume", (v.age * 3 + i / 4) % 1, v.by(v.me, Math.cos(w) * 34 * v.k, Math.sin(w) * 34 * v.k, 8), { scale: 0.5 + 0.4 * v.k }); } },
      go(v) { if (!v.met) { v.shade(v.me, 19); v.p("forge/flare-wheel", (v.age * 4) % 1, v.by(v.me, 0, 0, v.me.lift + v.H * 0.42), { scale: 2, rotation: v.age * 18 * (v.c < 0 ? -1 : 1), layer: "under" }); if (v.every(0.022)) v.pop("forge/flame-wake", v.by(v.me, -10, 0, v.me.lift + v.H * 0.4), 0.34, 1, { drift: -12, rotation: v.a }); } },
      hit(v, o) { v.pop("forge/flare-wheel", v.by(o, 0, 0, o.chest), 0.34, 2, { spin: 6, grow: 0.6 }); v.burst("forge/ember", o, { n: 7, wide: 2.6, r1: 92, up: 46, scale: 0.8, spin: 0 }); v.floorMark("shared-ink/scorch", v.by(o, 14), 0.8, 2.2); }
    },
    // Hangs over the foe with the sun at its back.
    sunpress: {
      body(it, b) { if (!b.met) { const q = Math.min(1, b.run / 0.8); step(it, b, 26 * q, 0, b.tall * (q < 0.58 ? 1.5 * ease(q / 0.58) : mix(1.5, 0.28, ((q - 0.58) / 0.42) ** 1.6))); it.pose = "special"; it.phase = 0.5; } else { const q = ease(b.after / 0.3); step(it, b, 26 * (1 - q), 0, b.tall * (0.28 * (1 - q) + 0.3 * Math.sin(Math.PI * q))); squash(it, 0.3 * Math.exp(-b.after * 11)); } },
      hold: (v) => v.p("forge/sun-crown", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.45), { scale: 0.6 + 1.1 * v.k, layer: "under", rotation: v.age * 2 }),
      go(v) { if (!v.met) { v.shade(v.foe, 26 * v.run); v.p("forge/sun-crown", (v.age * 2) % 1, v.by(v.me, 0, 0, v.me.lift + v.H * 0.45), { scale: 2, layer: "under", rotation: v.age * 3 }); } },
      hit(v, o) { v.pop("forge/sun-crown", { x: o.x, y: o.y - 26 }, 0.4, 2, { grow: 0.5, spin: 1.5 }); v.floorMark("forge/shock-rim", o, 0.44, 3); v.ring("forge/sacred-plume", o, { n: 6, r0: 16, r1: 58, up: 8, out: true, life: 0.5, scale: 1.2, turn: 0, rotation: 0 }); v.floorMark("shared-ink/scorch", o, 0.9, 2.4); }
    }
  }),

  // 鑽地突襲: the whole way is under the floor.
  "pb-054": card("rush", { rest: 0.46, near: 36 }, {
    molerun: {
      body: (it, b) => dig(it, b, 0, 1.15),
      hold: (v) => digging(v),
      go(v) { if (!v.met) { v.p("burrow/mound", (v.age * 4) % 1, v.me, { scale: 1.2 }); if (v.every(0.03)) v.pop("burrow/settling-ridge", v.me, 0.5, 1.4, { layer: "under" }); } },
      hit(v, o) { hole(v, o, 1.15); v.pop("burrow/eruption-clods", { x: o.x, y: o.y + 4 }, 0.6, 1.5); v.floorMark("burrow/dust-ring", o, 0.44, 1.5); }
    },
    // Digs in a bow, circles, and comes out behind the foe.
    molebend: {
      body(it, b) { if (b.met) { const q = ease((b.after - 0.12) / 0.3); step(it, b, 100 * (1 - q), 0); it.heading = b.angle + (q > 0.4 ? 0 : Math.PI); } dig(it, b, 46, 0.7); },
      hold: (v) => digging(v),
      go(v) { if (!v.met) { v.p("burrow/mound", (v.age * 4) % 1, v.me, { scale: 1.1 }); if (v.every(0.024)) v.pop("burrow/settling-ridge", v.me, 0.6, 1.3, { layer: "under" }); } else if (v.after < 0.03 && v.once("swing")) for (let i = 0; i < 4; i++) { const w = Math.PI - (i + 1) * 0.72; v.pop("burrow/settling-ridge", v.by(v.foe, Math.cos(w) * 46, Math.sin(w) * 46 * v.side), 0.44, 1.3, { late: 0.01 * i, layer: "under" }); } },
      hit(v, o) { const back = v.by(o, 40); hole(v, { x: back.x, y: back.floor }, 0.9); v.slash(o, { from: -1.5, to: 1.5, r: 50, up: o.chest }, { ...INK.earth, w: 3.6, life: 0.34 }); v.pop("burrow/eruption-clods", { x: back.x, y: back.floor + 3 }, 0.5, 1.1); v.pop("shared-ink/hit", v.by(o, 6, 0, o.chest), 0.28, 1.5); }
    },
    // The floor cracks open in a line before anybody is there.
    molequake: {
      body: (it, b) => dig(it, b, 0, 1.5, 1),
      hold: (v) => digging(v),
      go(v) { if (!v.met && v.every(0.03)) { const side = v.marks.n % 2 ? 1 : -1; v.floorMark("burrow/ground-cracks", v.by(v.me, 0, side * 5), 0.7, 0.8, { rotation: v.a, flip: side }); v.pop("burrow/dig-clods", v.by(v.me, 0, side * 12), 0.34, 0.9, { flip: side }); } },
      hit(v, o) { v.floorMark("burrow/ground-cracks", o, 0.8, 1.7); hole(v, o, 1.2); for (const [i, w] of [-30, 0, 30].entries()) v.pop("burrow/eruption-clods", v.by(o, i === 1 ? 6 : -4, w), 0.52, i === 1 ? 1.4 : 0.85, { late: i === 1 ? 0 : 0.05 }); v.burst("shared-ink/chip-c", o, { n: 7, r1: 80, up: 82, scale: 1.4, tint: 0xc98f50 }); }
    }
  }),

  // 幽影潛襲: nobody can touch it while it gets ready.
  "pb-201": card("blink", { rest: 0.44, packs: ["kit-claw", "motion-ink"] }, {
    // Sinks into its own shadow; the shadow walks over.
    shadowpool: {
      body(it, b) { if (b.u < 0) { const q = ease((b.k - 0.12) / 0.26); squash(it, 0.42 * q); it.alpha = 1 - q; } else it.alpha = ease(b.u / 0.05); },
      hold(v) { const q = ease((v.k - 0.12) / 0.26), go = ease((v.k - 0.36) / 0.6), at = v.by(v.body, (v.show.far + 46) * go, 26 * v.side * Math.sin(Math.PI * go)); at.y = at.floor = v.body.y + v.s * (v.show.far + 46) * go + v.c * 26 * v.side * Math.sin(Math.PI * go) * 0.5; v.p("shared-ink/pool", (v.age * 2) % 1, at, { scale: 0.9 * q, tint: 0x3a1458, layer: "under", alpha: 0.9 }); v.p("wraith/shadow-seam", (v.age * 2) % 1, at, { scale: 1.1 * q, layer: "under" }); },
      hit(v, o) { const back = v.by(o, 48); v.floorMark("shared-ink/pool", back, 0.5, 1.2, { tint: 0x3a1458 }); claws(v, o, 0xa878e8, 1.45, 0.2); v.pop("wraith/talon", v.by(o, 10, 0, o.chest), 0.34, 2, { rotation: v.a + Math.PI }); v.ring("wraith/shadow-seam", o, { n: 6, r0: 20, r1: 74, up: 20, out: true, life: 0.42, scale: 0.7 }); }
    },
    // The ghost leaves the body and goes straight through the foe.
    wraithpass: {
      body(it, b) { if (b.u < 0) it.alpha = 1 - 0.999 * ease((b.k - 0.3) / 0.4); else { it.alpha = ease(b.u / 0.05); step(it, b, 10 * Math.exp(-b.u * 9)); } },
      hold(v) { const go = ease((v.k - 0.42) / 0.58), far = v.show.far + 44; for (let i = 3; i >= 0; i--) { const q = clamp(go - i * 0.07), at = { x: v.body.x + v.c * far * q, y: v.body.y + v.s * far * q - v.H * 0.46 }; if (v.k > 0.3) v.p("wraith/wraith", (v.age * 2 + i * 0.1) % 1, at, { ...v.look(), scaleX: v.look().scaleX * 1.7, scaleY: 1.7, alpha: (i ? 0.4 : 1) * ease((v.k - 0.3) / 0.15) }); } },
      hit(v, o) { v.slash(o, { from: 1.2, to: -1.6, r: 58, up: o.chest, lean: 0.3 }, { ...INK.moon, w: 3.6, life: 0.36 }); v.slash(o, { from: -1.2, to: 1.6, r: 58, up: o.chest, lean: -0.3 }, { ...INK.moon, w: 2.8, life: 0.34, late: 0.07 }); v.pop("wraith/jaw", v.by(o, 0, 0, o.chest), 0.36, 1.9); }
    },
    // A lantern floats over to the foe. When it goes out, somebody is there.
    lanterncall: {
      body(it, b) { if (b.u < 0) { it.pose = "special"; it.phase = REAR[Math.min(3, Math.floor(b.k * 5))]; it.alpha = 1 - ease((b.k - 0.62) / 0.2); } else it.alpha = ease(b.u / 0.05); },
      hold(v) { const go = ease(v.k / 0.75), at = { x: v.body.x + v.c * v.show.far * go, y: v.body.y + v.s * v.show.far * go - v.H * (0.6 + 0.6 * go) + 5 * Math.sin(v.age * 7) }; if (v.k < 0.9) v.p("wraith/lantern", (v.age * 2) % 1, at, { scale: 1.1 + 0.5 * go }); else if (v.once("dark")) v.pop("motion-ink/vanish-smoke", at, 0.34, 1.4, { tint: 0x7a4ab0 }); v.shade({ x: at.x, y: v.body.y + v.s * v.show.far * go }, 13); },
      hit(v, o) { v.pop("wraith/knuckle", v.by(o, 12, 0, o.chest), 0.34, 2, { rotation: v.a + Math.PI }); claws(v, o, 0xa878e8, 1.2, -0.5, true); v.burst("wraith/curse-nail", o, { n: 5, r1: 72, up: 40, scale: 0.6, spin: 2 }); v.pop("motion-ink/vanish-smoke", v.by(o, 52, 0, 24), 0.4, 1.5, { tint: 0x7a4ab0 }); }
    }
  }),

  // 追擊潛襲
  "pb-217": card("blink", { rest: 0.42, packs: ["kit-claw", "motion-ink"] }, {
    // The moon goes dark over the foe; the cleaver falls out of the dark.
    eclipsestep: {
      body(it, b) { it.alpha = b.u < 0 ? 1 - ease((b.k - 0.5) / 0.35) : ease(b.u / 0.05); if (b.u >= 0) it.lift += b.tall * 0.4 * (1 - ease(b.u / 0.14)); },
      hold(v) { const at = v.by(v.foe, 0, 0, 104); v.p("nocturne/eclipse", (v.age * 2) % 1, at, { scale: 0.5 + 1.2 * ease(v.k) }); v.shade(v.foe, 26 * ease(v.k)); },
      hit(v, o) { v.slash(o, { plane: "chop", from: 0.9, to: 3.9, r: 66, up: o.chest + 6 }, { ...INK.moon, w: 4.4, life: 0.38 }); v.pop("nocturne/cleaver", v.by(o, 6, 0, o.chest), 0.34, 1.7, { rotation: v.c < 0 ? 0.9 : Math.PI - 0.9, late: 0.03 }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.6); }
    },
    // Runs as a row of after-images and overtakes.
    chaserun: {
      body(it, b) { it.alpha = b.u < 0 ? 1 - ease((b.k - 0.55) / 0.2) : ease(b.u / 0.04); if (b.u < 0) it.tilt = b.sign * 0.24 * ease(b.k); },
      hold(v) { const far = v.show.far + 44; for (let i = 0; i < 6; i++) { const q = (i + 0.6) / 6, on = clamp((v.k - 0.4 - q * 0.5) / 0.1); if (on > 0) v.p("nocturne/wave-segment", (v.age * 3) % 1, { x: v.body.x + v.c * far * q - v.s * v.side * 34 * Math.sin(Math.PI * q), y: v.body.y + v.s * far * q + v.c * v.side * 34 * Math.sin(Math.PI * q) * 0.6 - 8 }, { rotation: v.a, scale: 0.9, alpha: on * clamp(1.6 - (v.k - 0.4 - q * 0.5) * 3) }); } },
      hit(v, o) { v.slash(o, { from: 1.4, to: -1.7, r: 56, up: o.chest }, { ...INK.moon, w: 2.6, rows: 3, gap: 16, life: 0.36 }); v.pop("nocturne/impact", v.by(o, 4, 0, o.chest), 0.3, 1.5); v.burst("nocturne/shiver", o, { n: 5, aim: Math.PI, wide: 1.6, r1: 82, up: 30, scale: 0.8, spin: 2 }); }
    },
    // Thorns grow up round the foe so it cannot turn.
    thorntrap: {
      body(it, b) { if (b.u < 0) { squash(it, 0.2 * ease(b.k)); it.alpha = 1 - ease((b.k - 0.68) / 0.24); } else it.alpha = ease(b.u / 0.05); },
      hold(v) { for (let i = 0; i < 6; i++) { const w = Math.PI + (i - 2.5) * 0.6, on = clamp((v.k - 0.3 - i * 0.07) / 0.14); if (on > 0) v.p("nocturne/thorn", 0.3, v.by(v.foe, Math.cos(w) * 44, Math.sin(w) * 44), { scaleX: 0.75 * (i % 2 ? -1 : 1), scaleY: 0.85 * ease(on) }); } },
      hit(v, o) { claws(v, o, 0xd65a8c, 1.4, 0.4); v.add(0.4, (t, u) => { for (let i = 0; i < 6; i++) { const w = Math.PI + (i - 2.5) * 0.6; u.p("nocturne/thorn", 0.3, u.by(o, Math.cos(w) * (44 + 34 * out(t)), Math.sin(w) * (44 + 34 * out(t))), { scaleX: 0.75 * (i % 2 ? -1 : 1), scaleY: 0.85 * (1 - t), alpha: 1 - t * t }); } }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.7); }
    }
  }),

  // 搶先背襲: only when the foe is about to strike.
  "pb-281": card("blink", { rest: 0.4, packs: ["kit-claw", "motion-ink"] }, {
    smokeswap: {
      body(it, b) { it.alpha = b.u < 0 ? 1 - ease(b.k) : ease(b.u / 0.04); },
      hold(v) { if (v.once("puff")) v.pop("motion-ink/vanish-smoke", v.by(v.body, 0, 0, 26), 0.44, 1.9, { tint: 0x9a6ad0 }); },
      hit(v, o) { v.pop("nocturne/hook", v.by(o, 16, 0, o.chest), 0.34, 2.1, { rotation: v.a + Math.PI, spin: -2.4 * v.side }); v.slash(o, { from: -0.6, to: 2.9, r: 54, up: o.chest }, { ...INK.moon, w: 3.4, life: 0.34 }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.6); }
    },
    // A trapdoor of shadow: down here, up there.
    trapdoor: {
      body(it, b) { if (b.u < 0) { squash(it, 0.44 * ease(b.k)); it.alpha = 1 - ease((b.k - 0.4) / 0.5); } else { it.alpha = ease(b.u / 0.04); it.lift += b.tall * 0.6 * Math.sin(Math.PI * clamp(b.u / 0.28)); } },
      hold(v) { v.p("shared-ink/pool", 0.4, v.body, { scale: 1.1 * ease(v.k), tint: 0x3a1458, layer: "under", alpha: 0.95 }); },
      hit(v, o) { const back = v.by(o, 48); v.floorMark("shared-ink/pool", back, 0.5, 1.2, { tint: 0x3a1458 }); v.slash(o, { plane: "chop", from: -0.9, to: 2.6, r: 60, up: o.chest }, { ...INK.moon, w: 2.6, rows: 3, gap: 17, life: 0.36 }); v.pop("nocturne/talons", v.by(o, 8, 0, o.chest + 6), 0.32, 1.6, { rotation: v.a + Math.PI }); }
    },
    // The foe strikes at a grin that hangs in the air.
    grinleft: {
      body(it, b) { it.alpha = b.u < 0 ? 1 - ease(b.k * 1.2) : ease(b.u / 0.04); if (b.u >= 0) spin(it, b, 0.5 * (1 - ease(b.u / 0.1))); if (b.u > 0.1) strike(it, { ...b, since: b.u - 0.1 }); },
      hold(v) { v.p("nocturne/jeer", (v.age * 3) % 1, v.by(v.body, 0, 0, v.H * 0.5), { scale: 0.8 + 0.8 * v.k }); },
      go(v) { if (v.age < 0.34) v.p("nocturne/jeer", (v.age * 3) % 1, { x: v.rec.start?.x ?? v.foe.x - v.c * 115, y: (v.rec.start?.y ?? v.foe.y - v.s * 115) - v.H * 0.5 - 20 * v.age }, { scale: 1.6 * (1 - ease(v.age / 0.34)), rotation: v.age * 3 * v.side }); },
      hit(v, o) { claws(v, o, 0xb48aff, 1.35, 0.3, true); v.pop("nocturne/palm", v.by(o, 14, 0, o.chest), 0.32, 1.6, { rotation: v.a + DOWN, late: 0.04 }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.5, { late: 0.04 }); }
    }
  })
});

/** Nobody was there: one long bow to where the arena has put it. */
function missed(it, b) { if (!b.met || b.wait) return false; const q = ease(b.after / 0.38); trail(it, b, q); step(it, b, 0, 0, b.tall * 1.1 * Math.sin(Math.PI * q)); it.pose = "special"; it.phase = 0.5; return true; }
function home(it, b, from = 46) { const q = ease((b.after - 0.06) / 0.3); step(it, b, from * (1 - q), 0, b.tall * (0.25 * (1 - q) + 0.45 * Math.sin(Math.PI * q))); squash(it, 0.24 * Math.exp(-b.after * 11)); }
function press(it, b, high) { if (!b.met) { step(it, b, 26 * b.run, 0, b.tall * (high * Math.sin(Math.PI * Math.min(1, b.run / 0.8)) + 0.2 * b.run)); it.pose = "special"; it.phase = 0.5; } else { const q = ease(b.after / 0.3); step(it, b, 26 * (1 - q), 0, b.tall * (0.2 * (1 - q) + 0.3 * Math.sin(Math.PI * q))); squash(it, 0.32 * Math.exp(-b.after * 11)); } }
/** Into the floor, along under it, and out again with the blow. */
function dig(it, b, bow, high, turns = 0) {
  if (b.u < 0) { squash(it, 0.4 * ease((b.k - 0.3) / 0.7)); it.alpha = 1 - ease((b.k - 0.72) / 0.28); step(it, b, 0, 0, b.tall * 0.3 * Math.sin(Math.PI * clamp(b.k / 0.4))); return; }
  if (!b.met) { it.alpha = HIDDEN; step(it, b, 0, bow * b.side * Math.sin(Math.PI * b.run)); return; }
  const q = clamp(b.after / 0.42); step(it, b, 0, 0, b.tall * high * Math.sin(Math.PI * q)); if (turns && q < 1) spin(it, b, turns * q);
}
function digging(v) { if (v.k > 0.3) { v.p("burrow/hole-back", v.k * 0.6, v.body, { scale: 0.6 + 0.4 * v.k, layer: "under" }); v.p("burrow/dig-clods", (v.age * 4) % 1, v.by(v.body, -14, 8), { scale: 1 }); v.p("burrow/dig-clods", (v.age * 4 + 0.5) % 1, v.by(v.body, -14, -8), { scale: 1, flip: -1 }); } }
function hole(v, o, scale) { v.pop("burrow/hole-back", { x: o.x, y: o.y }, 0.8, scale, { layer: "under", fade: 0.7 }); v.pop("burrow/hole-front", { x: o.x, y: o.y + 2 }, 0.8, scale, { fade: 0.7 }); }
