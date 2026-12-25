// Third batch: bodies that run in - fists, horns, waves, ice and lightning. One card a move, three shows of its own each;
// dataArenaMoveActKit.js turns them to the way the caster faces. Presentation only.
import { CHARGE, REAR, TAU, clamp, ease, mix, out, scatter } from "./dataArenaMoveActTools.js";
import { INK, card, roundFoe, spin, squash, step, tumble } from "./dataArenaMoveActKit.js";

const WIND = [-1, "charge", CHARGE], BRACE = [-1, "special", REAR];
const STEEL = 0xc9d6e6, FROST = 0x9fe4ff;
/** A drawn fist as big as wanted: it flies the way the blow goes, whichever way that is. */
const fist = (v, at, scale, { tint = 0xffffff, turn = v.a, life = 0.32, late = 0, from = 0.1 } = {}) => { const flip = Math.cos(turn) < 0 ? -1 : 1, look = { rotation: turn, scaleY: flip }; v.pop("kit-fist/punch", at, life, scale, { ...look, tint, late, from }); v.pop("kit-fist/punch-shine", at, life, scale, { ...look, late, from }); };
const held = (v, t, at, scale, tint, turn = v.a) => { const flip = Math.cos(turn) < 0 ? -1 : 1, look = { rotation: turn, scaleX: scale, scaleY: scale * flip }; v.p("kit-fist/fist-loop", t % 1, at, { ...look, tint }); v.p("kit-fist/fist-loop-shine", t % 1, at, look); };
const palm = (v, at, scale, turn, { life = 0.4, late = 0, tint = 0xffe9b8, from = 0.08 } = {}) => { const flip = Math.cos(turn) < 0 ? -1 : 1, look = { rotation: turn, scaleY: flip }; v.pop("kit-hand/palm", at, life, scale, { ...look, tint, late, from }); v.pop("kit-hand/palm-shine", at, life, scale, { ...look, late, from }); };
const DOWN = Math.PI / 2;
/** The same view, but what it draws fades out over the last quarter. */
const fading = (v, t) => ({ a: v.a, p: (name, k, at, look) => v.p(name, k, at, { ...look, alpha: clamp((1 - t) * 4) }) });

/** A baked wave (pack great-wave) running the way `turn`: the nearest of its five ways, mirrored to the left. It stands on the floor at `at`. */
const water = (v, clip, t, at, scale, { turn = v.a, ...more } = {}) => {
  const c = Math.cos(turn), tilt = Math.atan2(Math.sin(turn), Math.abs(c)) * 180 / Math.PI, way = tilt > 67.5 ? "d" : tilt > 22.5 ? "dr" : tilt > -22.5 ? "r" : tilt > -67.5 ? "ur" : "u";
  return v.p(`great-wave/${clip}-${way}`, t, { x: at.x, y: at.floor ?? at.y, behind: at.behind }, { scaleX: c < -0.01 ? -scale : scale, scaleY: scale, ...more });
};
/** The wave on its way: gets up during the first steps, then rolls. */
const surge = (v, at, scale, { late = 0, beat = 0, ...more } = {}) => { const up = (v.u - late) / 0.14; if (up < 1) water(v, "rise", 0.4 + 0.6 * clamp(up), at, scale, more); else water(v, "roll", (v.u * 2.6 + beat) % 1, at, scale, more); };
/** The wave falls over, runs on a little and dries. Once it lies flat the fighters stand in it. */
const topple = (v, at, scale, { run = 36, late = 0, turn = v.a, wait = false, life = 0.85 } = {}) => {
  const from = { x: at.x, y: at.floor ?? at.y, behind: at.behind }, c = Math.cos(turn), s = Math.sin(turn) * FLOOR;
  if (wait && late) v.add(late, (t, u, sec) => water(u, "roll", (sec * 2.6) % 1, from, scale, { turn }));
  v.add(life, (t, u) => { const far = run * out(t / 0.4); water(u, "crash", t, { x: from.x + c * far, y: from.y + s * far, behind: from.behind || t > 0.3 }, scale, { turn }); }, late);
};
/** Where the water meets the foe: a ring of it jumps up round its feet. */
const splash = (v, o, scale, late = 0) => { v.pop("shared-ink/crown", { x: o.x, y: o.y + 4 }, 0.46, scale, { late }); v.burst("shared-ink/drop", o, { n: 8, wide: 2.4, r1: 104, up: 58, scale: 1.6, spin: 2, late }); };
/** A show whose wave breaks once: on the blow, or where the body stops when it hits nobody. The world map tells the blow as the rush starts: there the wave runs first and breaks when the body arrives. */
const breaker = ({ go, hit, land, ...show }) => ({ ...show,
  go(v) { if (v.marks.owed && (v.met || v.run >= 1) && v.once("broke")) hit(v, v.marks.owed); if (!v.marks.broke) go(v); },
  hit(v, o, blow) { if (blow?.ahead) v.marks.owed ??= o; else if (v.once("broke")) hit(v, o); },
  land(v, at) { if (v.once("broke")) land(v, at); } });
const FLOOR = 0.5, far2near = (v) => v.c >= 0 ? [-1, 1] : [1, -1];

/** How high the arena's picture of a thrown foe is, t seconds after the grab (its own lift: up .34, stays .66, down .15). */
const aloft = (t) => 192 * (t < 0.34 ? out(t / 0.34) : t < 1 ? 1 : Math.max(0, 1 - ((t - 1) / 0.15) ** 2));
const crash = (v, o) => { v.floorMark("shared-ink/crater", o, 0.9, 1.1, { alpha: 0.85 }); v.dustRing(o, 98, { n: 13, scale: 1.3 }); v.burst("martial/stone", o, { n: 7, r1: 84, up: 58, scale: 0.26 }); v.pop("shared-ink/hit", v.by(o, 0, 0, 30), 0.3, 1.8); };

export const RUSH_CARDS = Object.freeze({
  // 過肩摔: the arena takes the foe two storeys up and down again; the shows say who brings it there.
  "pb-243": card("rush", { packs: ["granite"], rest: 0.42, combo: 1.3 }, {
    // Goes up with it, turning, and rides it down.
    throwspiral: {
      body(it, b) { if (b.met && !b.show.last) { const t = b.since; step(it, b, 20 * ease(t / 0.3), 0, aloft(t) * 0.86); if (t > 0.1 && t < 1) spin(it, b, 2 * ease((t - 0.1) / 0.9)); else { it.pose = "melee"; it.phase = 0.46; } } else if (b.met) { const q = clamp(b.since / 0.32); step(it, b, 20 * (1 - ease(q)), 0, b.tall * 0.5 * Math.sin(Math.PI * q)); squash(it, 0.24 * Math.exp(-b.since * 12)); } },
      go(v) { if (v.met && !v.show.last) { const t = v.since, up = aloft(t); v.shade(v.foe, 22); if (t < 1) v.ribbon(Array.from({ length: 12 }, (_, i) => { const w = t * 15 * v.side - i * 0.42; return v.by(v.foe, Math.cos(w) * (26 + i), Math.sin(w) * (26 + i), Math.max(3, up + 40 - i * 13)); }), { ...INK.sun, w: 2 }); else if (v.every(0.02)) v.pop("shared-ink/streak", v.by(v.foe, (scatter(v.marks.n) - 0.5) * 40, 0, up + 60), 0.16, 1, { rotation: Math.PI / 2 }); } },
      hit(v, o, { final }) { if (!final) return bump(v, o); crash(v, o); v.pop("martial/charge-column", o, 0.4, 1.3); }
    },
    // Kicks it up, waits below and jumps up only to fetch it.
    throwfetch: {
      body(it, b) { if (b.met && !b.show.last) { const t = b.since, q = clamp((t - 0.62) / 0.36); if (t < 0.24) { it.pose = "melee"; it.phase = 0.3 + t * 2; } else if (t < 0.62) { it.pose = "charge"; it.phase = CHARGE[Math.floor(b.time / 0.07) % 5]; squash(it, 0.2 * ease((t - 0.24) / 0.3)); } else { it.pose = t < 1 ? "special" : "melee"; it.phase = t < 1 ? 0.5 : 0.46; } step(it, b, 28 * ease(q), 0, t < 1 ? 205 * out(q) : aloft(t) * 1.06); } else if (b.met) { const q = clamp(b.since / 0.34); if (q < 1) tumble(it, b, -ease(q), b.tall * 0.5 * Math.sin(Math.PI * q)); step(it, b, 28 * (1 - ease(q))); } },
      go(v) { if (v.met && !v.show.last) { v.shade(v.foe, 14 + 8 * Math.sin(v.since * 9) ** 2); if (v.since > 0.24 && v.since < 0.62) { v.p("martial/corner", (v.age * 2) % 1, { x: v.me.x, y: v.body.y - 2 }, { layer: "under", scale: 0.8 }); } if (v.since > 0.62 && v.once("off")) v.dustRing(v.body, 46, { n: 7 }); } },
      hit(v, o, { final }) { if (!final) { v.slash(o, { plane: "chop", from: -2, to: 1.5, r: 54, up: 40 }, { ...INK.sun, w: 3 }); return bump(v, o); } crash(v, o); v.pop("martial/break-face", v.by(o, 0, 0, o.chest * 0.6), 0.4, 1.15); }
    },
    // Stays on the floor and swings it round overhead: the whirl itself carries it.
    throwwhirl: {
      body(it, b) { if (b.met && !b.show.last) { const t = b.since; if (t < 1) spin(it, b, 3 * ease(t)); else { it.pose = "melee"; it.phase = 0.46; it.tilt = b.sign * 0.34; } } else if (b.met) squash(it, 0.2 * Math.exp(-b.since * 9)); },
      hold(v) { v.p("granite/roll-rim", (v.age * 2) % 1, { x: v.me.x, y: v.body.y - 4 }, { scaleX: 0.4 + 0.5 * v.k, scaleY: (0.4 + 0.5 * v.k) * 0.5, layer: "under" }); },
      go(v) { if (v.met && !v.show.last) { v.shade(v.foe, 20); const full = clamp(v.since / 0.3) * clamp((1.05 - v.since) * 6), at = v.by(v.me, 26); if (full > 0) v.p("granite/sand-column", (v.age * 2) % 1, at, { scaleX: 0.8 + 0.4 * full, scaleY: 1.75 * full, alpha: 0.92 }); if (v.every(0.06)) v.dust(v.by(at, Math.cos(v.age * 12) * 34, Math.sin(v.age * 12) * 34), 0.9); } },
      hit(v, o, { final }) { if (!final) return bump(v, o); crash(v, o); v.burst("granite/basalt-core", o, { n: 6, r1: 92, up: 60, scale: 0.3, life: 0.6 }); }
    }
  }),

  // 鋼身衝壓: the body is the weight.
  "pb-023": card("rush", { packs: ["alloy-mill"] }, {
    ironplate: {
      body(it, b) { if (!b.met) { squash(it, 0.1); it.tilt = b.sign * 0.24; } },
      hold(v) { const at = v.by(v.me, 22, 0, v.H * 0.4); v.p("alloy-mill/ram-face", 0, at, { ...v.look(), scaleX: v.look().scaleX * 1.5 * v.k, scaleY: 1.5 * v.k }); },
      go(v) { if (v.after < 0.12) v.p("alloy-mill/ram-face", 0, v.by(v.me, 26, 0, v.H * 0.4), { ...v.look(), scaleX: v.look().scaleX * 1.7, scaleY: 1.7 }); if (!v.met && v.every(0.02)) v.pop("shared-ink/spark", v.by(v.me, 6, (scatter(v.marks.n) - 0.5) * 34, 5), 0.24, 2.2, { tint: 0xffd98a }); },
      hit(v, o) { v.pop("martial/break-face", v.by(o, 0, 0, o.chest), 0.4, 1.1); v.burst("alloy-mill/rivet", o, { n: 6, wide: 2, r1: 96, up: 34, scale: 0.7 }); v.dustRing(o, 64); }
    },
    // Rolls itself up into a ball of steel.
    ironroll: {
      body(it, b) { if (!b.met) { tumble(it, b, 1.6 * b.run + b.u * 1.5); it.pose = "melee"; it.phase = 0.24; } else { const q = clamp(b.after / 0.3); if (q < 1) { tumble(it, b, -q); step(it, b, -26 * Math.sin(Math.PI * q), 0, b.tall * 0.35 * Math.sin(Math.PI * q)); } } },
      go(v) { if (!v.met) { v.p("alloy-mill/flywheel", (v.age * 5) % 1, v.by(v.me, 0, 0, v.H * 0.4), { rotation: v.age * 24 * (v.c < 0 ? -1 : 1), scale: 1.25 }); if (v.every(0.025)) v.dust(v.by(v.me, -16), 0.9); } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.28, 1.7); v.pop("martial/dust-shear", v.by(o, 0, 0, 10), 0.4, 1.1, { ...v.look() }); v.ring("alloy-mill/shock-chip", o, { n: 8, r0: 16, r1: 90, up: 12, out: true, life: 0.42, turn: 0.8 }); }
    },
    // Up, and down flat on top of the foe.
    ironpress: {
      body(it, b) { if (!b.met) { step(it, b, 34 * b.run, 0, b.tall * 1.5 * Math.sin(Math.PI * Math.min(0.86, b.run))); it.tilt = b.sign * 0.9 * b.run; } else { const q = clamp(b.after / 0.3); step(it, b, 34 * (1 - q), 0, b.tall * 0.5 * Math.sin(Math.PI * q)); squash(it, 0.38 * Math.exp(-b.after * 12)); it.tilt = b.sign * 0.9 * (1 - ease(q)); } },
      go(v) { if (!v.met) v.shade(v.me, 22); },
      hit(v, o) { v.floorMark("martial/floor-wave", o, 0.44, 1.25); v.floorMark("shared-ink/crater-s", o, 0.6, 1.4, { alpha: 0.8 }); v.dustRing(o, 84, { n: 12, scale: 1.2 }); v.pop("martial/break-face", v.by(o, 0, 0, 34), 0.34, 0.9); }
    }
  }),

  // 架勢反擊: the stance comes first, the answer grows out of it.
  "pb-040": card("rush", { rest: 0.4 }, {
    stancebreak: {
      frames: [BRACE, [0, "melee", [0.24]]],
      hold(v) { v.p("martial/corner", (v.age * 1.4) % 1, { x: v.me.x, y: v.body.y - 2 }, { layer: "under", scale: 0.5 + 0.6 * v.k }); v.p("martial/focus-core", (v.age * 2) % 1, v.by(v.me, 20, 0, v.H * 0.42), { scale: 0.75 - 0.35 * v.k }); },
      hit(v, o) { v.pop("martial/palm-pulse", v.by(o, -14, 0, o.chest), 0.34, 1.1, { rotation: v.a }); v.pop("martial/thrust-flare", v.by(o, 14, 0, o.chest), 0.36, 1.15, { rotation: v.a }); v.pop("martial/floor-wave", v.by(o, 20), 0.4, 0.9, { layer: "under", rotation: 0 }); }
    },
    // Lets the foe's blow run past, turns round it and strikes its open side.
    stanceflow: {
      rest: 0.46, frames: [BRACE, [0, "melee", [0.24]]],
      body(it, b) { if (b.u < 0) { step(it, b, -10 * ease(b.k), 14 * b.side * ease(b.k)); return; } if (!b.met) { step(it, b, 0, 14 * b.side * (1 - b.run) + 40 * b.side * Math.sin(Math.PI * b.run)); return; } const w = 1.7 * ease(b.after / 0.14) * (1 - ease((b.after - 0.28) / 0.18)); roundFoe(it, b, w); },
      hold(v) { v.p("martial/orbit-ribbon", (v.age * 1.6) % 1, v.by(v.me, 0, 0, v.H * 0.36), { scale: 0.45 + 0.35 * v.k }); },
      go(v) { if (!v.met && v.every(0.03)) v.dust(v.me, 0.6); },
      hit(v, o) { v.slash(o, { from: 4.7, to: 1.3, r: 54, up: o.chest, lean: 0.25 }, { ...INK.sun, w: 3.2, life: 0.34 }); v.pop("martial/knife-hand", v.by(o, 0, v.side * 26, o.chest), 0.36, 1, { rotation: v.a - v.side * 1.5, late: 0.05 }); v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest), 0.28, 1.4, { late: 0.08 }); }
    },
    // Sinks into the floor and comes up heel first.
    stancerise: {
      frames: [BRACE, [0, "melee", [0.24]]],
      body(it, b) { if (b.u < 0) squash(it, 0.3 * ease(b.k)); else if (!b.met) squash(it, 0.3 * (1 - b.run)); else { const q = clamp(b.after / 0.36); if (q < 1) tumble(it, b, -ease(q), b.tall * 0.9 * Math.sin(Math.PI * q)); } },
      hold(v) { v.p("martial/charge-column", (v.age * 1.5) % 1, v.body, { scale: 0.45 + 0.4 * v.k, alpha: 0.85 }); },
      hit(v, o) { v.slash(o, { plane: "chop", from: -2.2, to: 1.7, r: 62, up: o.chest + 6 }, { ...INK.sun, w: 3.6, life: 0.38 }); v.pop("martial/ascent", v.by(o, 4, 0, 44), 0.42, 1.05, { drift: 26 }); v.dustRing(o, 56); }
    }
  }),

  // 雙夾重擊: two claws as big as the foe.
  "pb-041": card("rush", { rest: 0.42 }, {
    scissor: {
      hold(v) { for (const w of [-1, 1]) v.p("estuary/pincer", 0, v.by(v.me, 14, w * (20 + 20 * v.k), v.H * 0.45), { rotation: v.a + w * 0.9, scale: 0.3 + 0.55 * v.k, flip: w }); },
      go(v) { if (!v.met) for (const w of [-1, 1]) v.p("estuary/pincer", 0, v.by(v.me, 30, w * 42, v.H * 0.42), { rotation: v.a + w * 0.9, scale: 0.95, flip: w }); },
      hit(v, o) { v.add(0.42, (t, u) => { const shut = ease(t / 0.26); for (const w of [-1, 1]) u.p("estuary/pincer", 0, { ...u.by(o, -14 + 12 * shut, w * mix(62, 17, shut), o.chest), behind: false }, { rotation: u.a + w * mix(1.1, 0.1, shut), scale: 1.25, flip: w, alpha: clamp((1 - t) * 4) }); }); v.pop("estuary/impact-spray", v.by(o, 0, 0, o.chest - 10), 0.34, 2.2, { late: 0.08 }); v.ring("estuary/break-foam", o, { n: 8, r0: 14, r1: 82, up: 6, out: true, life: 0.42, late: 0.08 }); }
    },
    // One claw lifts from below, the other comes down on it.
    anvilclaw: {
      body(it, b) { if (!b.met) squash(it, 0.16); else step(it, b, 0, 0, b.tall * 0.4 * Math.sin(Math.PI * clamp(b.after / 0.3))); },
      hold(v) { v.p("estuary/pincer", 0, v.by(v.me, 12, 0, v.H * (0.5 + 0.8 * v.k)), { rotation: DOWN * (v.c < 0 ? -1 : 1), scale: 0.4 + 0.6 * v.k, flip: v.c < 0 ? -1 : 1 }); },
      go(v) { if (!v.met && v.every(0.025)) v.pop("estuary/break-foam", v.me, 0.3, 0.9); },
      hit(v, o) { v.add(0.46, (t, u) => { const down = clamp(t / 0.24) ** 2, flip = u.c < 0 ? -1 : 1, fade = clamp((1 - t) * 4); u.p("estuary/pincer", 0, u.by(o, 2, 0, mix(136, 58, down)), { rotation: DOWN * flip, scale: 1.35, flip, alpha: fade }); u.p("estuary/pincer", 0, u.by(o, 2, 0, mix(-6, 22, down)), { rotation: -DOWN * flip, scale: 1.1, flip, alpha: fade }); }); v.pop("shared-ink/crown", { x: o.x, y: o.y }, 0.46, 1.5, { late: 0.08 }); v.floorMark("shared-ink/crack", v.by(o, 10), 0.6, 1.3, { late: 0.08 }); }
    },
    clawmill: {
      body(it, b) { if (!b.met) spin(it, b, b.run * 0.8 + b.u); else if (b.after < 0.24) spin(it, b, 0.8 + b.after * 4); },
      go(v) { if (v.after < 0.24) for (const w of [0, Math.PI]) { const q = v.age * 22 * v.side + w, at = v.by(v.me, Math.cos(q) * 46, Math.sin(q) * 46, v.H * 0.4); v.p("estuary/pincer", 0, at, { rotation: Math.atan2(at.y - v.me.y + v.H * 0.4, at.x - v.me.x), scale: 0.85 }); } if (!v.met && v.every(0.03)) v.pop("estuary/break-foam", v.me, 0.34, 1); },
      hit(v, o) { v.slash(o, { from: 1, to: 1 + TAU * 0.95, r: 60, up: o.chest - 4 }, { ...INK.water, w: 3.4, life: 0.4 }); v.pop("estuary/impact-spray", v.by(o, -10, 0, o.chest - 12), 0.32, 2); v.burst("estuary/tail-scale", o, { n: 5, r1: 78, up: 40, scale: 0.55 }); }
    }
  }),

  // 先手拍擊: too quick to think.
  "pb-089": card("rush", { packs: ["kit-hand"], rest: 0.38 }, {
    clapfront: {
      go(v) { if (v.run >= 1 && !v.met) for (const w of [-1, 1]) v.p("kit-hand/palm", 0.1, v.by(v.foe, -12, w * 58, 40), { rotation: v.a - w * 1.4, scale: 0.7, tint: 0xffe9b8, flip: 1 }); },
      hit(v, o) { v.add(0.36, (t, u) => { const shut = ease(t / 0.22); for (const w of [-1, 1]) { const at = { ...u.by(o, -10, w * mix(56, 12, shut), o.chest + 4), behind: false }, look = { rotation: u.a - w * 1.4, scaleX: 0.8, scaleY: 0.8 * w, alpha: clamp((1 - t) * 4) }; u.p("kit-hand/palm", 0.3, at, { ...look, tint: 0xffe9b8 }); u.p("kit-hand/palm-shine", 0.3, at, look); } }); v.add(0.4, (t, u) => { for (let i = 0; i < 3; i++) u.p("normal-ink/sonic-impact", (t * 2) % 1, u.by(o, -10, 0, o.chest + 4), { scale: (1.6 + 5 * out(t)) * (1 - i * 0.25), alpha: 1 - t }); }, 0.06); v.pop("shared-ink/hit", v.by(o, -8, 0, o.chest + 4), 0.28, 1.6, { late: 0.05 }); }
    },
    // A flat hand on top of the head.
    tapdown: {
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * (0.5 * Math.sin(Math.PI * b.run) + (b.run >= 1 ? 0.4 * ease(b.wait * 2) : 0))); else step(it, b, 0, 0, b.tall * 0.4 * (1 - ease(b.after / 0.1))); },
      go(v) { if (v.run >= 1 && !v.met) { const q = clamp((v.age - 0.2) / 0.19); v.p("kit-hand/palm", 0.3, v.by(v.foe, 0, 0, 96 + 26 * q), { rotation: DOWN, scale: 0.5 + 0.5 * q, tint: 0xffe9b8 }); } },
      hit(v, o) { v.add(0.38, (t, u) => { const at = u.by(o, 0, 0, mix(118, 66, clamp(t / 0.16) ** 2)), look = { rotation: DOWN, scale: 1.05, alpha: clamp((1 - t) * 4) }; u.p("kit-hand/palm", 0.4, at, { ...look, tint: 0xffe9b8 }); u.p("kit-hand/palm-shine", 0.4, at, look); }); v.pop("normal-ink/burst", v.by(o, 0, 0, 62), 0.3, 1.5, { late: 0.05 }); v.dustRing(o, 58, { late: 0.05 }); }
    },
    backhand: {
      body(it, b) { if (!b.met) step(it, b, 0, 22 * b.side * ease(b.run)); else step(it, b, 0, 22 * b.side * Math.cos(Math.PI * clamp(b.after / 0.2)) * Math.exp(-b.after * 5)); },
      hit(v, o) { v.slash(o, { from: 1.9, to: 4.7, r: 58, up: o.chest + 2 }, { ...INK.sun, w: 3, life: 0.32 }); v.add(0.34, (t, u) => { const w = mix(1.9, 4.6, out(t / 0.6)), at = u.by(o, Math.cos(w) * 46, Math.sin(w) * 46 * u.side, o.chest + 2), look = { rotation: u.a + (w + 0.9) * u.side, scale: 0.8, alpha: clamp((1 - t) * 4) }; u.p("kit-hand/palm", 0.3, at, { ...look, tint: 0xffe9b8 }); u.p("kit-hand/palm-shine", 0.3, at, look); }); v.pop("shared-ink/hit", v.by(o, -10, 0, o.chest), 0.28, 1.5, { late: 0.04 }); v.burst("normal-ink/star", o, { n: 4, aim: -v.side * 1.2, wide: 1.2, r1: 74, up: 44, scale: 0.5 }); }
    }
  }),

  // 鋼鐵巨擊: a fist of steel bigger than its owner.
  "pb-121": card("rush", { packs: ["kit-fist", "alloy-mill"], rest: 0.44 }, {
    // It hangs over the foe while the caster is still winding up.
    steelstamp: {
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * 0.35 * Math.sin(Math.PI * b.run)); else squash(it, 0.24 * Math.exp(-b.after * 8)); },
      hold(v) { const q = ease(v.k); v.shade(v.foe, 10 + 18 * q); held(v, v.age * 2, v.by(v.foe, 0, 0, 150 + 20 * q), 0.5 + 0.9 * q, STEEL, DOWN); },
      go(v) { if (!v.met) held(v, v.age * 2, v.by(v.foe, 0, 0, 170), 1.45, STEEL, DOWN); },
      hit(v, o) { v.add(0.5, (t, u) => held(fading(u, t), 0.3, u.by(o, 0, 0, mix(168, 62, clamp(t / 0.12) ** 2)), 1.6, STEEL, DOWN)); v.floorMark("shared-ink/crater", o, 0.9, 1, { late: 0.05, alpha: 0.85 }); v.dustRing(o, 96, { n: 12, scale: 1.25, late: 0.05 }); v.burst("alloy-mill/shock-chip", o, { n: 7, r1: 92, up: 44, late: 0.05 }); }
    },
    // A piston: drawn back on its spring, then straight through.
    pistonfist: {
      body(it, b) { if (b.u < 0) step(it, b, -16 * ease(b.k)); },
      hold(v) { const back = -10 - 30 * ease(v.k); v.p("alloy-mill/recoil-spring", 0, v.by(v.me, back + 16, 0, v.H * 0.42), { rotation: v.a, scaleX: 1.7 - 0.9 * v.k, scaleY: 1.3 }); held(v, v.age * 3, v.by(v.me, back, 0, v.H * 0.42), 0.55 + 0.6 * v.k, STEEL); if (v.k > 0.4 && v.every(0.08)) v.pop("shared-ink/puff-s", v.by(v.me, back - 12, 0, v.H * 0.42), 0.3, 1.5); },
      go(v) { if (!v.met) held(v, v.age * 3, v.by(v.me, 34, 0, v.H * 0.42), 1.3, STEEL); },
      hit(v, o) { fist(v, v.by(o, -34, 0, o.chest), 1.7, { tint: STEEL, life: 0.4 }); v.pop("alloy-mill/muzzle-iris", v.by(o, 6, 0, o.chest), 0.34, 2); v.add(0.4, (t, u) => { for (let i = 0; i < 3; i++) u.p("alloy-mill/sound-ridge", (t * 2) % 1, u.by(o, 24 + i * 22 + 40 * out(t), 0, o.chest), { rotation: u.a, scale: 1 + i * 0.25, alpha: 1 - t }); }); }
    },
    // Swung once all the way round on an outstretched arm.
    steelswing: {
      body(it, b) { if (!b.met) spin(it, b, b.run * 0.9); },
      hold(v) { const w = Math.PI + 0.5 * v.k; held(v, v.age * 2, v.by(v.me, Math.cos(w) * 40, Math.sin(w) * 40 * v.side, v.H * 0.45), 0.5 + 0.7 * v.k, STEEL, v.a + Math.PI); v.p("alloy-mill/flywheel", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.4), { scale: 0.5 + 0.7 * v.k, rotation: v.age * 5 }); },
      go(v) { if (!v.met) { const w = Math.PI + 0.5 + v.run * (TAU - 1.6), at = v.by(v.me, Math.cos(w) * 50, Math.sin(w) * 50 * v.side, v.H * 0.45); held(v, 0.3, at, 1.25, STEEL, v.a + (w + 1.5) * v.side); } },
      hit(v, o) { v.slash(o, { from: 1.4, to: 5, r: 66, up: o.chest }, { ...INK.metal, w: 4.4, life: 0.4 }); v.add(0.38, (t, u) => { const w = mix(1.5, 4.7, out(t / 0.55)); held(fading(u, t), 0.3, u.by(o, Math.cos(w) * 52, Math.sin(w) * 52 * u.side, o.chest), 1.35, STEEL, u.a + (w + 1.5) * u.side); }); v.pop("shared-ink/hit", v.by(o, -6, 0, o.chest), 0.3, 1.9); v.burst("alloy-mill/rivet", o, { n: 6, aim: -v.side * 1.2, wide: 1.6, r1: 98, up: 40, scale: 0.7 }); }
    }
  }),

  // 冰拳
  "pb-145": card("rush", { packs: ["kit-fist"] }, {
    // Straight on, and the cold flies out of the foe's back.
    frostjab: {
      hold(v) { held(v, v.age * 2, v.by(v.me, 18, 0, v.H * 0.42), 0.3 + 0.55 * v.k, FROST); v.p("glacier/snow-star", (v.age * 2) % 1, v.by(v.me, 22, 0, v.H * 0.42), { scale: 1.4 * v.k, rotation: v.age * 4 }); },
      go(v) { if (!v.met) { held(v, v.age * 3, v.by(v.me, 30, 0, v.H * 0.42), 0.9, FROST); if (v.every(0.025)) v.pop("glacier/drift", v.by(v.me, -10, 0, 8), 0.36, 0.8); } },
      hit(v, o) { fist(v, v.by(o, -26, 0, o.chest), 1.2, { tint: FROST }); v.burst("glacier/ice-shards", v.by(o, 10), { n: 7, wide: 1.1, r1: 116, z: 32, up: 18, face: true, scale: 1.3, life: 0.46 }); v.pop("glacier/ice-impact", v.by(o, 6, 0, o.chest), 0.34, 2.2, { rotation: v.a }); v.floorMark("shared-ink/frost", v.by(o, 26), 0.8, 2.4); }
    },
    // From the floor up: a pillar of ice follows the fist.
    frostrise: {
      body(it, b) { if (!b.met) squash(it, 0.24); else { step(it, b, 0, 0, b.tall * 0.8 * Math.sin(Math.PI * clamp(b.after / 0.34))); it.tilt = -b.sign * 0.24 * Math.sin(Math.PI * clamp(b.after / 0.34)); } },
      hold(v) { v.p("shared-ink/frost", 0.4, v.body, { scale: 1 + 1.4 * v.k, layer: "under" }); },
      go(v) { if (!v.met && v.every(0.028)) v.pop("glacier/ice-pillar", v.by(v.me, 4, (v.marks.n % 2 ? 1 : -1) * 13), 0.5, 0.5); },
      hit(v, o) { fist(v, v.by(o, -4, 0, o.chest + 8), 1.1, { tint: FROST, turn: -DOWN }); for (const [i, w] of [-26, 0, 26].entries()) v.pop("glacier/ice-pillar", v.by(o, i === 1 ? 14 : -2, w), 0.62, i === 1 ? 2 : 1.35, { late: i === 1 ? 0 : 0.05, fade: 0.75 }); v.burst("glacier/ice-shards", o, { n: 6, r1: 62, up: 74, scale: 1, life: 0.6 }); }
    },
    // Slides in on a sheet of ice in a bow and hooks round from the side.
    frostskate: {
      body(it, b) { if (!b.met) { step(it, b, 0, 50 * b.side * Math.sin(Math.PI * b.run)); it.tilt = b.side * 0.22 * (b.c < 0 ? -1 : 1); } else step(it, b, 0, 26 * b.side * Math.exp(-b.after * 9) * Math.sin(b.after * 20)); },
      go(v) { if (!v.met && v.every(0.012)) v.floorMark("glacier/skate-edge", v.me, 0.7, 1.1, { rotation: v.a }); },
      hit(v, o) { v.slash(o, { from: 1.4, to: 4.6, r: 54, up: o.chest }, { ...INK.ice, w: 3.2, life: 0.34 }); v.add(0.32, (t, u) => { const w = mix(1.4, 3.7, out(t / 0.5)); held(fading(u, t), 0.4, u.by(o, Math.cos(w) * 40, Math.sin(w) * 40 * u.side, o.chest), 0.95, FROST, u.a + (w + 1.5) * u.side); }); v.ring("glacier/snow-star", o, { n: 7, r0: 18, r1: 86, up: 30, rise: 14, out: true, life: 0.5, scale: 1.2, turn: 2 }); v.floorMark("shared-ink/frost", o, 0.8, 2.6); }
    }
  }),

  // 冰陀螺
  "pb-147": card("rush", { rest: 0.4 }, {
    // A jump with a turn in it, and the edge comes down.
    iceaxel: {
      body(it, b) { if (!b.met) { spin(it, b, 1.5 * b.run); step(it, b, 0, 0, b.tall * 1.1 * Math.sin(Math.PI * Math.min(0.9, b.run))); } else if (b.after < 0.2) spin(it, b, 1.5 + b.after * 3); },
      go(v) { if (!v.met) { v.shade(v.me, 16); if (v.every(0.03)) v.pop("glacier/snow-star", v.by(v.me, 0, 0, v.me.lift + 24), 0.4, 0.9, { drift: -20, spin: 3 }); } },
      hit(v, o) { v.slash(o, { plane: "chop", from: 2.4, to: -0.7, r: 60, up: o.chest }, { ...INK.ice, w: 3.4 }); v.pop("glacier/ice-impact", v.by(o, 0, 0, o.chest), 0.34, 2.4); v.ring("glacier/ice-shards", o, { n: 7, r0: 14, r1: 84, up: 8, out: true, scale: 1.1, face: true, life: 0.46 }); v.floorMark("glacier/frost-crack", o, 0.7, 2.2); }
    },
    // A top on the floor, throwing splinters off its rim.
    icetop: {
      body(it, b) { if (!b.met) { spin(it, b, b.run * 1.4 + b.u * 2); squash(it, 0.12); } else if (b.after < 0.3) spin(it, b, 1.4 + b.after * 5); },
      go(v) { if (v.after < 0.3) { for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + v.age * 26 * v.side, at = v.by(v.me, Math.cos(w) * 36, Math.sin(w) * 36, 12); v.p("glacier/ice-shards", (v.age * 4 + i / 6) % 1, at, { rotation: w + v.a, scale: 1.15 }); } if (!v.met && v.every(0.02)) v.floorMark("glacier/skate-edge", v.by(v.me, 0, 14 * Math.sin(v.age * 40)), 0.6, 1, { rotation: v.a }); } },
      hit(v, o) { v.slash(o, { from: 0.8, to: 0.8 + TAU * 0.95, r: 56, up: 22 }, { ...INK.ice, w: 3, life: 0.38 }); v.burst("glacier/ice-shards", o, { n: 9, r1: 98, up: 26, scale: 1.1, face: true }); v.pop("glacier/hail-core", v.by(o, 0, 0, o.chest), 0.34, 1.3, { spin: 7, grow: 0.4 }); }
    },
    // Comes in on a spiral and closes it round the foe.
    icespiral: {
      rest: 0.46,
      body(it, b) { if (!b.met) { step(it, b, 0, 44 * b.side * Math.sin(b.run * Math.PI)); spin(it, b, b.run); } else { const w = TAU * ease(b.after / 0.3); if (w < TAU) roundFoe(it, b, w); if (b.after < 0.3) { it.pose = "melee"; it.phase = 0.24; } } },
      go(v) { if (v.after < 0.32 && v.every(0.012)) v.floorMark("glacier/skate-edge", v.me, 0.62, 1.1, { rotation: v.a + v.age * 9 }); },
      hit(v, o) { v.pop("glacier/ice-impact", v.by(o, -8, 0, o.chest), 0.3, 1.9); for (let i = 0; i < 6; i++) { const w = Math.PI - i * TAU / 6; v.pop("glacier/ice-pillar", v.by(o, Math.cos(w) * 40, Math.sin(w) * 40 * v.side), 0.5, 0.95, { late: 0.03 + i * 0.045 }); } v.pop("glacier/snow-star", v.by(o, 0, 0, o.chest), 0.5, 2.4, { late: 0.26, spin: 3 }); }
    }
  }),

  // 水擊撞
  "pb-165": card("rush", {}, {
    // Wrapped in a whirl of water the whole way.
    whirlram: {
      hold(v) { v.p("tidal/undertow", (v.age * 2) % 1, v.body, { scale: 0.35 + 0.5 * v.k, layer: "under" }); },
      go(v) { if (!v.met) { v.p("tidal/undertow", (v.age * 4) % 1, v.by(v.me, 0, 0, 8), { scale: 0.95, layer: "under" }); for (let i = 0; i < 4; i++) { const w = v.age * 22 * v.side + i * TAU / 4; v.p("tidal/globule", (v.age * 3) % 1, v.by(v.me, Math.cos(w) * 34, Math.sin(w) * 34, 18 + i * 9), { scale: 0.75 }); } } },
      hit(v, o) { v.pop("tidal/crown", { x: o.x, y: o.y + 6 }, 0.46, 1.25); v.pop("tidal/water-star", v.by(o, 0, 0, o.chest), 0.32, 1.5); v.pop("tidal/fountain", v.by(o, 26), 0.5, 0.9, { late: 0.06 }); }
    },
    // Melts into the floor; only a bulge of water runs; it bursts up under the foe.
    undertowrun: {
      body(it, b) { if (b.u < 0) squash(it, 0.36 * ease(b.k)); else if (!b.met) { it.alpha = 0.001; } else { step(it, b, 0, 0, b.tall * 0.9 * Math.sin(Math.PI * clamp(b.after / 0.36))); } },
      go(v) { if (!v.met) { v.p("tidal/undertow", (v.age * 4) % 1, v.me, { scale: 1, layer: "under" }); v.p("shared-ink/crown", (v.age * 5) % 1, v.by(v.me, 6), { scale: 0.75 }); if (v.every(0.03)) v.floorMark("tidal/foam-ring", v.me, 0.5, 0.8); } },
      hit(v, o) { v.floorMark("tidal/undertow", o, 0.6, 1.1); v.pop("tidal/fountain", { x: o.x, y: o.y + 2 }, 0.56, 1.5); for (const w of [-1, 1]) v.pop("tidal/fountain", v.by(o, 0, w * 30), 0.44, 0.8, { late: 0.06 }); v.burst("tidal/globule", o, { n: 7, r1: 74, up: 84, scale: 0.6, spin: 0, life: 0.6 }); }
    },
    // Jumps from hoop to hoop.
    hoopleap: {
      body(it, b) { if (!b.met) { step(it, b, 0, 0, b.tall * 0.7 * Math.abs(Math.sin(b.run * Math.PI * 1.5))); it.tilt = b.sign * 0.4 * Math.cos(b.run * Math.PI * 1.5); } },
      go(v) { if (!v.met && v.every(0.045)) { const at = v.by(v.me, 0, 0, v.H * 0.42 + v.me.lift); v.add(0.4, (t, u) => u.p("tidal/pulse-hoop", (t * 2) % 1, at, { rotation: u.a, scale: 1.1 + 0.9 * out(t), alpha: 1 - t })); } },
      hit(v, o) { v.add(0.42, (t, u) => { for (let i = 0; i < 3; i++) u.p("tidal/pulse-hoop", (t * 2) % 1, u.by(o, -10 + i * 26 + 30 * out(t), 0, o.chest), { rotation: u.a, scale: 1.6 - i * 0.3, alpha: 1 - t }); }); v.pop("tidal/water-star", v.by(o, 0, 0, o.chest), 0.34, 1.9); v.pop("tidal/crown", { x: o.x, y: o.y + 6 }, 0.4, 0.9, { late: 0.05 }); }
    }
  }),

  // 狂花光束: five blows in a storm of petals.
  "pb-200": card("rush", { rest: 0.36 }, {
    // Dances once round the foe.
    petalwaltz: {
      body(it, b) { if (!b.met) spin(it, b, b.run); else { const w = (b.hit + ease(b.since / 0.1) - 1) * TAU / 4; if (b.show.last) roundFoe(it, b, mix(TAU * 0.75, TAU, ease(b.since / 0.16))); else roundFoe(it, b, Math.max(0, w)); it.lift += 10 * Math.sin(Math.PI * clamp(b.since / 0.1)); } },
      go(v) { if (v.every(0.018)) { const k = scatter(v.marks.n); v.pop("petals/flip", v.by(v.me, 0, (k - 0.5) * 34, 10 + 44 * k), 0.5, 1.2, { drift: -18, spin: 4 }); } },
      hit(v, o, { n, final }) { const w = Math.PI - n * TAU / 4; v.slash(o, { from: w - 1.4, to: w + 1.4, r: 48, up: o.chest, rise: n % 2 ? 20 : -20 }, { tint: 0xff8fc0, core: 0xffffff, edge: 0x8a2a5a, w: 2.2, life: 0.28 }); if (final) petals(v, o, 14, 96, 40); }
    },
    // Petals gather into lances and stab from five sides.
    petallance: {
      hold(v) { for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.6; v.p("petals/flip", (v.age * 2 + i / 5) % 1, v.by(v.me, -8 + 6 * v.k, Math.sin(w) * 44 * v.k, v.H * 0.5 + Math.cos(w) * 34 * v.k), { scale: 1.6 * v.k }); } },
      hit(v, o, { n, final }) { const w = Math.PI + (n % 2 ? 1 : -1) * (0.3 + n * 0.32), a = v.by(o, Math.cos(w) * 96, Math.sin(w) * 96, o.chest + 26 + n * 6), b = v.by(o, -Math.cos(w) * 26, -Math.sin(w) * 26, o.chest - 8); v.add(0.26, (t, u) => { const head = out(t / 0.4), tail = ease((t - 0.3) / 0.7), at = (q) => ({ x: mix(a.x, b.x, q), y: mix(a.y, b.y, q) }); if (head - tail > 0.04) u.ribbon([at(tail), at(mix(tail, head, 0.5)), at(head)], { tint: 0xff7fb8, core: 0xffffff, edge: 0x8a2a5a, w: 2 }); for (let i = 0; i < 3; i++) u.p("petals/flip", (t * 3 + i / 3) % 1, at(clamp(head - i * 0.13)), { scale: 1.4 }); }); petals(v, o, final ? 14 : 4, final ? 100 : 54, 34); }
    },
    // The ring closes a little with every blow, then flies apart.
    petalring: {
      body(it, b) { if (b.met && !b.show.last) it.heading += 0.42 * (b.hit % 2 ? 1 : -1) * Math.exp(-b.since * 14); },
      go(v) { if (!v.met || !v.show.last) { const r = v.met ? mix(82, 40, clamp(v.after / 0.4)) : 84; for (let i = 0; i < 12; i++) { const w = i * TAU / 12 + v.age * 8 * v.side; v.p("petals/flip", (v.age * 3 + i / 12) % 1, v.by(v.foe, Math.cos(w) * r, Math.sin(w) * r, 14 + 26 * (0.5 + 0.5 * Math.sin(w * 3 + v.age * 7))), { scale: 1.5 }); } v.p("petals/ring-back", (v.age * 2) % 1, v.by(v.foe, 0, 0, 24), { scale: r / 52, layer: "under" }); v.p("petals/ring-front", (v.age * 2) % 1, v.by(v.foe, 0, 0, 24), { scale: r / 52 }); } },
      hit(v, o, { n, final }) { v.pop("shared-ink/hit", v.by(o, -6, (n % 2 ? 1 : -1) * 12, o.chest + (n % 3) * 8 - 8), 0.22, final ? 1.7 : 1, { tint: 0xffc2de }); if (final) petals(v, o, 18, 116, 60); }
    }
  }),

  // 鐵頭猛衝: long to wind up, short to happen.
  "pb-255": card("rush", { packs: ["alloy-mill"], rest: 0.4 }, {
    bullhead: {
      body(it, b) { if (b.u < 0) { step(it, b, -18 * ease(b.k) + 3 * Math.sin(b.u * 40) * b.k); it.tilt = b.sign * 0.3 * ease(b.k); } else if (!b.met) it.tilt = b.sign * 0.4; },
      hold(v) { v.p("normal-ink/horn", 0.3, v.by(v.me, 24, 0, v.H * 0.5), { rotation: v.a, scale: 0.7 + 0.9 * v.k, flip: 1 }); if (v.every(0.12)) v.dust(v.by(v.me, -22), 0.8); },
      go(v) { if (!v.met) { v.p("normal-ink/horn", 0.3, v.by(v.me, 30, 0, v.H * 0.42), { rotation: v.a, scale: 1.7 }); if (v.every(0.02)) v.dust(v.by(v.me, -18), 1); } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, -6, 0, o.chest), 0.32, 2.2); v.burst("normal-ink/star", o, { n: 6, r1: 88, up: 52, scale: 0.6 }); v.pop("normal-ink/sonic-pressure-wave", v.by(o, 18, 0, 6), 0.4, 1.3, { layer: "under" }); }
    },
    // Up in a bow, and the skull comes down first.
    skullhop: {
      body(it, b) { if (b.u < 0) squash(it, 0.3 * ease(b.k)); else if (!b.met) { step(it, b, 16 * b.run, 0, b.tall * 1.35 * Math.sin(Math.PI * Math.min(0.84, b.run))); it.tilt = b.sign * (0.2 + 1.1 * b.run); } else { const q = clamp(b.after / 0.28); it.tilt = b.sign * 1.3 * (1 - ease(q)); step(it, b, 16 * (1 - q), 0, b.tall * (0.42 * (1 - q) + 0.3 * Math.sin(Math.PI * q))); } },
      go(v) { if (!v.met) v.shade(v.me, 19); },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, 62), 0.32, 2); v.floorMark("shared-ink/crack", v.by(o, 12, -14), 0.7, 1.2); v.floorMark("shared-ink/crack", v.by(o, 6, 16), 0.7, 1.1, { flip: -1 }); v.dustRing(o, 76); v.ring("normal-ink/star", { x: o.x, y: o.y - 58 }, { n: 5, r0: 30, r1: 34, up: 8, turn: 6, life: 0.7, scale: 0.45 }); }
    },
    // An iron bell of air in front of the head: it rings when it meets the foe.
    ironbell: {
      hold(v) { v.p("alloy-mill/crowned-guard", 0, v.by(v.me, 10, 0, v.H * (0.5 + 0.06 * Math.sin(v.age * 18))), { ...v.look(), scaleX: v.look().scaleX * (0.4 + 0.9 * v.k), scaleY: 0.4 + 0.9 * v.k }); },
      go(v) { if (!v.met) { v.p("alloy-mill/crowned-guard", 0, v.by(v.me, 24, 0, v.H * 0.42), { ...v.look(), scaleX: v.look().scaleX * 1.4, scaleY: 1.4 }); v.p("normal-ink/speed-breaker", (v.age * 5) % 1, v.by(v.me, 40, 0, v.H * 0.4), { rotation: v.a, scale: 1.5 }); } },
      hit(v, o) { v.add(0.5, (t, u) => { for (let i = 0; i < 4; i++) { const q = t * 1.5 - i * 0.16; if (q > 0 && q < 1) u.p("normal-ink/sound", q, u.by(o, -20 - 70 * q, 0, o.chest), { rotation: u.a + Math.PI, scale: 1 + 1.4 * q, alpha: 1 - q }); if (q > 0 && q < 1) u.p("normal-ink/sound", q, u.by(o, 20 + 70 * q, 0, o.chest), { rotation: u.a, scale: 1 + 1.4 * q, alpha: 1 - q }); } }); v.pop("normal-ink/burst", v.by(o, -8, 0, o.chest), 0.3, 2); v.burst("alloy-mill/rivet", o, { n: 5, r1: 78, up: 40, scale: 0.65 }); }
    }
  }),

  // 衝天上勾拳
  "pb-257": card("rush", { packs: ["kit-fist"], rest: 0.46 }, {
    // The body goes up with the fist.
    skyhook: {
      body(it, b) { if (!b.met) squash(it, 0.28); else { step(it, b, 8 * Math.sin(Math.PI * clamp(b.after / 0.44)), 0, b.tall * 1.35 * Math.sin(Math.PI * clamp(b.after / 0.44))); if (b.after > 0.2) { it.pose = "special"; it.phase = 0.5; } } },
      hit(v, o) { v.add(0.36, (t, u) => held(fading(u, t), 0.4, u.by(o, 0, 0, mix(18, 128, out(t))), 1.15, 0xffd9a0, -DOWN)); v.pop("martial/ascent", { x: o.x, y: o.y - 34 }, 0.46, 1.15, { drift: 40 }); v.pop("martial/dust-shear", v.by(o, 0, 0, 8), 0.4, 1); }
    },
    // Winds itself up like a screw.
    cyclonehook: {
      body(it, b) { if (!b.met) { squash(it, 0.2); it.heading -= b.side * 0.8 * b.run; } else { const q = clamp(b.after / 0.42); if (q < 1) spin(it, b, 2 * q); step(it, b, 0, 0, b.tall * 1.1 * Math.sin(Math.PI * q)); } },
      hit(v, o) { v.add(0.46, (t, u) => { const high = 128 * out(t); for (const w of [0, Math.PI]) u.ribbon(Array.from({ length: 13 }, (_, i) => { const q = i / 12, z = high * q, a = q * 7 + t * 9 + w, r = 16 + 30 * q; return u.by(o, Math.cos(a) * r, Math.sin(a) * r * u.side, z); }), { ...INK.sun, w: 2.3 * (1 - t * 0.6) }); }); v.pop("martial/hit-petals", v.by(o, 0, 0, o.chest), 0.4, 1); }
    },
    // The knuckles plough the floor on the way in.
    groundhook: {
      body(it, b) { if (!b.met) { squash(it, 0.2); it.tilt = b.sign * 0.34; } else { it.tilt = -b.sign * 0.3 * Math.sin(Math.PI * clamp(b.after / 0.4)); step(it, b, 0, 0, b.tall * 0.55 * Math.sin(Math.PI * clamp(b.after / 0.4))); } },
      go(v) { if (!v.met) { held(v, v.age * 4, v.by(v.me, 24, v.side * 12, 12), 0.75, 0xffc98a); if (v.every(0.016)) { v.pop("shared-ink/spark", v.by(v.me, 10, v.side * 12, 6), 0.26, 2.6, { tint: 0xffb648, drift: 18 }); v.floorMark("shared-ink/crack", v.by(v.me, 4, v.side * 12), 0.5, 0.6); } } },
      hit(v, o) { v.slash(o, { plane: "chop", from: -2.5, to: 1.5, r: 62, up: o.chest + 10 }, { ...INK.fire, w: 4, life: 0.38 }); fist(v, v.by(o, 2, 0, o.chest + 24), 1.15, { tint: 0xffc98a, turn: v.c < 0 ? -Math.PI + 1.1 : -1.1, late: 0.04 }); v.burst("shared-ink/chip-c", v.by(o, -10), { n: 8, wide: 1.8, r1: 74, up: 86, scale: 1.3, life: 0.6 }); }
    }
  }),

  // 電火花衝撞: the way in is a zigzag; the lightning keeps its corners.
  "pb-268": card("rush", { packs: ["kit-bolt"], rest: 0.34 }, {
    // A bolt hangs between the last places the body stood.
    sparktrail: {
      hold(v) { v.p("arc-contact/charge-flecks", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 0.4), { scale: 0.7 + 0.8 * v.k }); },
      go(v) { const spots = v.rec.spots ??= []; if (!v.met && v.every(0.035)) spots.push({ ...v.by(v.me, 0, 0, 16), born: v.age }); const live = spots.filter((p) => v.age - p.born < 0.34); for (let i = 1; i < live.length; i++) v.bolt(live[i - 1], live[i], 0.75); if (live.length && !v.met) v.bolt(live.at(-1), v.by(v.me, 0, 0, 24), 0.85); if (!v.met) v.p("arc-contact/plasma-knuckles", (v.age * 4) % 1, v.by(v.me, 26, 0, v.H * 0.4), { rotation: v.a, scale: 1.4 }); },
      hit(v, o) { v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.34, 2.4); v.add(0.3, (t, u) => { for (let i = 0; i < 4; i++) { const w = i * TAU / 4 + 0.5 + Math.floor(t * 4); u.bolt(u.by(o, 0, 0, o.chest), u.by(o, Math.cos(w) * 70, Math.sin(w) * 70, 8), 0.55); } }); }
    },
    // A cage of charge round the body, opened by the blow.
    sparkshell: {
      body(it, b) { if (!b.met) { tumble(it, b, b.run * 1.2); it.pose = "melee"; it.phase = 0.24; } },
      go(v) { if (!v.met) { for (let i = 0; i < 5; i++) { const w = v.age * 24 * v.side + i * TAU / 5; v.p("arc-contact/coil-wake", (v.age * 4) % 1, v.by(v.me, Math.cos(w) * 34, Math.sin(w) * 34, v.H * 0.38 + 16 * Math.sin(w * 2)), { rotation: w + v.a + 1.5, scale: 1.4 }); } v.p("kit-bolt/spark-ring-loop", (v.age * 2) % 1, v.me, { scale: 0.7, tint: 0xffd84a, layer: "under" }); } },
      hit(v, o) { v.ring("arc-contact/coil-wake", o, { n: 8, r0: 24, r1: 92, up: 26, turn: 2.4, life: 0.4, scale: 1.6, out: true }); v.floorMark("kit-bolt/spark-ring-end", o, 0.4, 1, { tint: 0xffd84a }); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, o.chest), 0.32, 2); }
    },
    // Jumps the corners; the last landing calls the sky down.
    sparkleap: {
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * 0.65 * Math.abs(Math.sin(b.run * Math.PI * 2))); },
      go(v) { if (!v.met) { v.shade(v.me, 15); if (v.me.lift < 9 && v.every(0.06)) v.floorMark("arc-contact/contact-splinters", v.me, 0.3, 1.3); } },
      hit(v, o) { v.add(0.34, (t, u) => { const at = { x: o.x, y: o.y + 4 }, look = { scaleX: 0.9, scaleY: 1.15, alpha: clamp((1 - t) * 3) }; u.p("kit-bolt/strike-loop", (t * 2) % 1, at, { ...look, tint: 0xffd84a }); u.p("kit-bolt/strike-loop-shine", (t * 2) % 1, at, look); }); v.floorMark("kit-bolt/spark-ring-start", o, 0.4, 1.3, { tint: 0xffd84a }); v.pop("arc-contact/charge-flecks", v.by(o, 0, 0, 30), 0.4, 1.7, { late: 0.05 }); }
    }
  }),

  // 怪力衝撞: a bump to stop the foe, then the strength.
  "pb-279": card("rush", { packs: ["kit-aura", "martial", "granite"], rest: 0.42, combo: 1.3 }, {
    // Lifts a boulder out of nowhere and brings it down.
    boulderlift: {
      body(it, b) { if (b.met && !b.show.last) { it.pose = "special"; it.phase = REAR[Math.min(3, Math.floor(b.since * 9))]; squash(it, 0.12 * Math.sin(b.since * 22) * clamp(b.since * 2)); } },
      hold: (v) => aura(v, v.k),
      go(v) { if (v.met && !v.show.last) { const q = ease(v.since / 0.4), down = clamp((v.since - 0.82) / 0.12) ** 2, at = v.by(v.me, mix(14, 40, down), 0, mix(10, v.H * 1.55, q) - v.H * 0.8 * down); aura(v, 1); v.shade(v.foe, 26 * q); v.p("granite/moss-boulder", 0.2, at, { scale: 0.4 + 0.6 * q, rotation: 0.06 * Math.sin(v.since * 26) }); if (v.since < 0.3 && v.every(0.05)) v.dust(v.by(v.me, 16), 1); } },
      hit(v, o, { final }) { if (!final) return bump(v, o); v.burst("granite/trap-flint", o, { n: 6, r1: 98, up: 66, scale: 0.42, life: 0.6 }); v.pop("granite/shale-spray", v.by(o, 0, 0, 30), 0.44, 1.35); v.floorMark("shared-ink/crater", o, 0.9, 1.05, { alpha: 0.85 }); v.dustRing(o, 96, { n: 12, scale: 1.3 }); }
    },
    // Walks back, burns, and runs in a second time.
    ragebarge: {
      body(it, b) { if (b.met && !b.show.last) { const back = 74 * ease(b.since / 0.34) * (1 - clamp((b.since - 0.78) / 0.14) ** 2); step(it, b, -back); if (b.since < 0.78) { it.pose = "special"; it.phase = REAR[Math.floor(b.time / 0.08) % 4]; } /* the blow is out: no wind-up pose */ else { it.pose = "melee"; it.phase = 0.24; it.tilt = b.sign * 0.26; } } },
      hold: (v) => aura(v, v.k),
      go(v) { if (v.met && !v.show.last) { aura(v, 1.15); if (v.since > 0.78 && v.every(0.02)) v.dust(v.by(v.me, -16), 1.1); } },
      hit(v, o, { final }) { if (!final) return bump(v, o); v.pop("martial/hit-petals", v.by(o, 0, 0, o.chest), 0.45, 1.35); v.pop("martial/thrust-flare", v.by(o, 20, 0, o.chest), 0.4, 1.5, { rotation: v.a }); v.floorMark("martial/floor-wave", v.by(o, 24), 0.46, 1.3); }
    },
    // Goes straight up out of the picture and comes back down.
    skydrop: {
      body(it, b) { if (b.met && !b.show.last) { const q = clamp((b.since - 0.2) / 0.72), up = Math.sin(Math.PI * q ** 0.8); if (b.since < 0.2) squash(it, 0.34 * ease(b.since / 0.2)); step(it, b, 46 * ease(q) * (q < 1 ? 1 : 0), 0, b.tall * 2.4 * Math.max(0, up)); it.pose = q > 0.5 ? "melee" : "special"; it.phase = q > 0.5 ? 0.3 : 0.5; } else if (b.met) { const q = ease(b.since / 0.3); step(it, b, 46 * (1 - q), 0, b.tall * 0.5 * Math.sin(Math.PI * q)); } },
      hold: (v) => aura(v, v.k),
      go(v) { if (v.met && !v.show.last) { if (v.since < 0.2) aura(v, 1); v.shade(v.me, clamp(30 - v.me.lift * 0.08, 12, 30)); } },
      hit(v, o, { final }) { if (!final) return bump(v, o); v.floorMark("martial/floor-wave", o, 0.46, 1.5); v.pop("martial/aura-burst", v.by(o, 0, 0, 32), 0.44, 1.4); v.floorMark("shared-ink/crater", o, 0.9, 1.1, { alpha: 0.85 }); v.dustRing(o, 104, { n: 13, scale: 1.3 }); }
    }
  }),

  // 巨浪推進: goes right through the foe. One breaking wave, baked for five ways it can run (scripts/vfx/water).
  "pb-285": card("rush", { packs: ["great-wave"], rest: 0.5 }, {
    // Rides on the back of the wave; at the foe the crest comes down on it.
    wavecrest: breaker({
      body(it, b) { it.lift += b.tall * 0.5 * (b.u < 0 ? 0 : b.met ? 1 - ease(b.after / 0.4) : ease(b.u / 0.12)); if (b.u >= 0 && b.after < 0.3) { it.pose = "special"; it.phase = 0.46; it.tilt = -b.sign * 0.1; } },
      hold(v) { water(v, "rise", 0.4 * v.k, v.by(v.body, 26), 0.9); },
      go(v) { surge(v, v.by(v.me, 26), 0.95); },
      hit(v, o) { topple(v, v.by(o, -6), 1, { run: 40 }); splash(v, o, 1.5, 0.08); },
      land(v, at) { topple(v, at, 0.9, { run: 30 }); }
    }),
    // Two walls of water stand up on both sides and lean over the alley; behind the body they fall in.
    waterlane: breaker({
      body(it, b) { if (!b.met) { it.tilt = b.sign * 0.3; squash(it, 0.12); } },
      hold(v) { for (const w of far2near(v)) water(v, "rise", 0.4 * v.k, v.by(v.body, 6, w * 72), 0.66, { turn: v.a - w * Math.PI / 2 }); },
      go(v) { for (const w of far2near(v)) surge(v, v.by(v.me, -8, w * 72), 0.7, { turn: v.a - w * Math.PI / 2 }); },
      hit(v, o) { splash(v, o, 1.7); for (const w of far2near(v)) topple(v, v.by(o, -14, w * 66), 0.74, { turn: v.a - w * Math.PI / 2, run: 46 }); },
      land(v, at) { for (const w of far2near(v)) topple(v, v.by(at, -14, w * 66), 0.7, { turn: v.a - w * Math.PI / 2, run: 30 }); }
    }),
    // Three waves, each one higher than the last, the body in the last; they break one after another.
    waveset: breaker({
      hold(v) { water(v, "rise", 0.4 * v.k, v.by(v.body, 40), 0.5); },
      go(v) { for (const i of v.s < 0 ? [0, 1, 2] : [2, 1, 0]) surge(v, v.by(v.me, 92 - i * 44), 0.5 + 0.2 * i, { late: i * 0.05, beat: i * 0.3 }); },
      hit(v, o) { for (let i = 0; i < 3; i++) topple(v, v.by(o, 26 - i * 22), 0.55 + 0.2 * i, { run: 30, late: i * 0.09, wait: true }); splash(v, o, 1.2); splash(v, v.by(o, 14), 1.6, 0.18); },
      land(v, at) { for (let i = 0; i < 3; i++) topple(v, v.by(at, 26 - i * 22), 0.5 + 0.18 * i, { run: 24, late: i * 0.09, wait: true }); }
    })
  }),

  // 雷鳴踢: two kicks and the thunder behind them.
  "pb-301": card("rush", { packs: ["kit-bolt", "arc-contact"], rest: 0.4 }, {
    // Up, and down again with the sky behind it.
    axekick: {
      body(it, b) { if (b.met && !b.show.last) { step(it, b, 0, 0, b.tall * 0.95 * Math.sin(Math.PI * clamp(b.since / 0.26))); it.tilt = -b.sign * 0.5 * Math.sin(Math.PI * clamp(b.since / 0.26)); } else if (b.met) squash(it, 0.22 * Math.exp(-b.since * 9)); },
      hit(v, o, { final }) { if (!final) { v.slash(o, { plane: "chop", from: -2.1, to: 1.6, r: 60, up: 40 }, { ...INK.bolt, w: 3 }); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, 62), 0.28, 1.7); return; } v.slash(o, { plane: "chop", from: 1.9, to: -1.1, r: 66, up: 40 }, { ...INK.bolt, w: 4 }); thunder(v, o, 1.15); }
    },
    // Round once low, round once high.
    roundhouse: {
      body(it, b) { if (b.met) { const q = clamp(b.since / 0.2); if (q < 1) spin(it, b, q); step(it, b, 0, 0, b.show.last ? b.tall * 0.55 * Math.sin(Math.PI * q) : 0); } },
      hit(v, o, { final }) { v.slash(o, { from: 1.2, to: 1.2 + TAU * 0.86, r: final ? 62 : 54, up: final ? 60 : 22, lean: final ? 0.2 : -0.1 }, { ...INK.bolt, w: final ? 4 : 2.8, life: 0.36 }); v.add(0.32, (t, u) => { for (let i = 0; i < 3; i++) { const w = 1.2 + TAU * 0.86 * out(t / 0.6) - i * 0.5, a = u.by(o, Math.cos(w) * 60, Math.sin(w) * 60 * u.side, final ? 60 : 22), b = u.by(o, Math.cos(w) * 84, Math.sin(w) * 84 * u.side, 4); u.bolt(a, b, 0.45); } }); v.pop("arc-contact/contact-splinters", v.by(o, -8, 0, final ? 60 : 24), 0.3, final ? 2.3 : 1.5); }
    },
    // Steps up on the foe, kicks off it and leaves the lightning there.
    springkick: {
      rest: 0.46,
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * 0.5 * Math.sin(Math.PI * b.run * 0.5)); else if (!b.show.last) step(it, b, 4, 0, b.tall * (0.5 + 0.35 * Math.sin(Math.PI * clamp(b.since / 0.23)))); else { const q = clamp(b.since / 0.4); if (q < 1) tumble(it, b, -ease(q), b.tall * (0.5 * (1 - q) + 0.7 * Math.sin(Math.PI * q))); step(it, b, -44 * Math.sin(Math.PI * q)); } },
      go(v) { if (!v.met || v.since < 0.3) v.shade(v.me, 15); },
      hit(v, o, { final }) { v.pop("martial/heel", v.by(o, -22, 0, final ? 66 : 52), 0.28, final ? 1.05 : 0.8, v.look()); v.pop("arc-contact/contact-splinters", v.by(o, 0, 0, final ? 66 : 50), 0.28, final ? 2.2 : 1.5); if (final) { v.add(0.36, (t, u) => { for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + 0.3; u.bolt(u.by(o, 0, 0, 64), u.by(o, Math.cos(w) * 62, Math.sin(w) * 62, 3), 0.55); } }); v.floorMark("kit-bolt/spark-ring-end", o, 0.42, 1, { tint: 0xffd84a, late: 0.04 }); } }
    }
  }),

  // 浪頭猛撞
  "pb-315": card("rush", { rest: 0.42 }, {
    // The wave breaks over the body and throws it on.
    crestram: {
      hold(v) { v.wall("surf-breaker/breaking-lip", v.age * 1.5, v.body, -26, { gap: 26, scale: 0.3 + 0.55 * v.k }); },
      go(v) { if (v.after < 0.26) { const q = 1 - ease(v.after / 0.26); v.wall("surf-breaker/breaking-lip", v.age * 2, v.me, -20 + 30 * (1 - q), { gap: 28, scale: 1 * (0.4 + 0.6 * q), alpha: clamp(q * 3) }); if (v.every(0.03)) v.floorMark("surf-breaker/wash", v.by(v.me, -24), 0.5, 0.6, { rotation: v.a }); } },
      hit(v, o) { v.pop("shared-ink/crown", { x: o.x, y: o.y + 4 }, 0.5, 1.9); v.pop("shared-ink/hit", v.by(o, -4, 0, o.chest), 0.28, 1.6, { tint: 0xcdf4ff }); v.burst("shared-ink/drop", o, { n: 9, wide: 2, r1: 102, up: 50, scale: 1.7, spin: 2 }); }
    },
    // Skips over the tops of three little waves.
    surfhop: {
      body(it, b) { if (!b.met) { step(it, b, 0, 0, b.tall * 0.62 * Math.abs(Math.sin(b.run * Math.PI * 2))); it.tilt = b.sign * 0.3 * Math.cos(b.run * Math.PI * 4); } },
      go(v) { if (!v.met) { v.shade(v.me, 15); for (const [i, q] of [0.02, 0.5, 0.97].entries()) if (v.run >= q && v.once(`w${i}`)) { const at = v.by(v.me, 6); v.add(0.42, (t, u) => u.p("surf-breaker/wave-face", t, at, { scaleX: 0.55 * (u.c < 0 ? -1 : 1), scaleY: 0.6 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.8)), alpha: clamp((1 - t) * 3) })); } } },
      hit(v, o) { v.pop("shared-ink/hit", v.by(o, 0, 0, o.chest + 8), 0.3, 1.8, { tint: 0xcdf4ff }); v.add(0.46, (t, u) => u.wall("surf-breaker/wave-face", t, o, 20, { scale: 0.8 * Math.sin(Math.PI * Math.min(1, 0.35 + t * 0.7)), alpha: clamp((1 - t) * 3) })); v.pop("shared-ink/crown", { x: o.x, y: o.y + 4 }, 0.42, 1.3, { late: 0.05 }); }
    },
    // Turns its back at the last step: the tail throws the water.
    tailwave: {
      body(it, b) { if (b.met) { const q = clamp(b.after / 0.3); if (q < 1) spin(it, b, q); step(it, b, 0, 0, b.tall * 0.22 * Math.sin(Math.PI * q)); } },
      go(v) { if (!v.met && v.every(0.028)) v.floorMark("surf-breaker/wash", v.me, 0.5, 0.55, { rotation: v.a }); },
      hit(v, o) { v.slash(o, { from: 1.1, to: 5.3, r: 64, up: 26, rise: 14 }, { ...INK.water, w: 5, life: 0.4 }); v.slash(o, { from: 0.9, to: 4.9, r: 52, up: 12 }, { ...INK.water, core: 0x9fe6ff, w: 3, life: 0.38, late: 0.04 }); v.burst("shared-ink/drop", o, { n: 10, aim: -v.side * 1, wide: 2, r1: 104, up: 44, scale: 1.8, spin: 2 }); v.pop("shared-ink/crown", { x: o.x, y: o.y + 4 }, 0.42, 1.2, { late: 0.05 }); }
    }
  })
});

function petals(v, o, n, r, up) { v.burst("petals/flip", o, { n, r1: r, up, scale: 1.4, life: 0.6, spin: 5, seed: n }); }
function bump(v, o) { v.pop("shared-ink/hit", v.by(o, -8, 0, o.chest), 0.26, 1.3); v.dustRing(o, 46, { n: 6 }); }
function aura(v, k) { const at = { x: v.me.x, y: v.me.y }; for (const [name, layer] of [["halo", "under"], ["rear", "under"], ["front", "top"]]) v.p(`kit-aura/${name}-loop`, (v.clock * 1.4) % 1, at, { scale: 0.45 + 0.6 * k, tint: 0xff9a42, layer }); }
function thunder(v, o, scale) { v.add(0.36, (t, u) => { const at = { x: o.x, y: o.y + 4 }, look = { scaleX: 0.85 * scale, scaleY: 1.1 * scale, alpha: clamp((1 - t) * 3) }; u.p("kit-bolt/strike-loop", (t * 2) % 1, at, { ...look, tint: 0xffd84a }); u.p("kit-bolt/strike-loop-shine", (t * 2) % 1, at, look); }); v.floorMark("kit-bolt/spark-ring-start", o, 0.4, 1.2 * scale, { tint: 0xffd84a }); }
