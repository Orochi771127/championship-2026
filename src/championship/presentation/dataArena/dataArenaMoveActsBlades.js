// Third batch, first part: claws, bites, palms and blows from behind. Each card is one move with three shows of its own;
// dataArenaMoveActKit.js turns them to the way the caster faces. Presentation only.
import { CHARGE, REAR, TAU, clamp, ease, mix, out, scatter } from "./dataArenaMoveActTools.js";
import { INK, card, roundFoe, spin, squash, step, strike, tumble } from "./dataArenaMoveActKit.js";

const RUN = [0, "melee", [0.24]], WIND = [-1, "charge", CHARGE];
/** The three drawn claw marks over the foe, turned to the way the blow goes. */
const rake = (v, o, tint, scale, turn = 0, b = false, life = 0.34) => { const at = v.by(o, 0, 0, o.chest), way = v.c < 0 ? -1 : 1, name = b ? "kit-claw/rake-b" : "kit-claw/rake", look = { rotation: turn * way + 0.5 * v.s * way, scaleX: way * (0.72 + 0.28 * Math.abs(v.c)) }; v.pop(name, at, life, scale, { ...look, tint, from: 0.06 }); v.pop(`${name}-shine`, at, life, scale, { ...look, from: 0.06 }); };

export const BLADE_CARDS = Object.freeze({
  // 水刃突進: runs in and cuts four times with blades of water.
  "pb-010": card("rush", { rest: 0.34 }, {
    // Left, right, up and down: every cut lies another way through the room.
    crisscross: {
      body(it, b) { if (b.met) { it.heading += b.side * (b.hit % 2 ? 0.45 : -0.45) * Math.exp(-b.since * 9); it.lift += b.hit > 1 ? b.tall * 0.2 * Math.sin(Math.PI * clamp(b.since / 0.2)) : 0; } },
      hold(v) { for (const w of [-1, 1]) v.p("estuary/water-cut", (v.age * 2) % 1, v.by(v.me, 4, w * 26, v.H * 0.45), { rotation: v.a + w * 0.7, scale: 0.35 + 0.55 * v.k }); },
      go(v) { if (!v.met) { v.p("estuary/bow-spray", (v.age * 3) % 1, v.by(v.me, 20, 0, v.H * 0.36), { rotation: v.a, scale: 1.3 }); if (v.every(0.025)) v.pop("estuary/break-foam", v.by(v.me, -6, 0, 5), 0.3, 0.8); } },
      hit(v, o, { n, final }) {
        const cut = [{ from: 1.5, to: 4.8, up: o.chest, lean: 0.35 }, { from: 4.8, to: 1.5, up: o.chest - 6, lean: -0.35 }, { plane: "chop", from: -2.5, to: 1.3, up: o.chest, r: 52 }, { plane: "chop", from: 2.5, to: -0.9, up: o.chest, r: 60 }][n % 4];
        v.slash(o, cut, { ...INK.water, w: final ? 2.6 : 1.9, life: 0.32 }); v.pop("estuary/impact-spray", v.by(o, -8, 0, o.chest - 12), 0.3, final ? 2 : 1.3); if (final) v.pop("shared-ink/crown", { x: o.x, y: o.y }, 0.5, 1.5);
      }
    },
    // Goes round the foe, one cut from each side.
    carousel: {
      rest: 0.4,
      body(it, b) { if (!b.met) return; const w = (b.hit + ease(b.since / 0.11) - 1) * TAU / 4, home = ease((b.since - 0.2) / 0.16); roundFoe(it, b, b.hit === 3 ? mix(w, TAU, home) : Math.max(0, w)); strike(it, b, 0.3, 0.2); it.lift += 9 * Math.sin(Math.PI * clamp(b.since / 0.11)); },
      hold(v) { v.p("estuary/water-cut", (v.age * 2) % 1, v.by(v.me, Math.cos(v.age * 9) * 34, Math.sin(v.age * 9) * 34 * v.side, v.H * 0.3), { rotation: v.age * 9 * v.side, scale: 0.4 + 0.5 * v.k }); },
      go(v) { if (v.every(0.03)) { const at = v.by(v.me, 0, 0, 4); v.pop("estuary/break-foam", at, 0.42, 1); v.floorMark("shared-ink/pool-s", v.me, 0.5, 0.8, { tint: 0x49b6e8, alpha: 0.6 }); } },
      hit(v, o, { n, final }) { const w = Math.PI - n * TAU / 4; v.slash(o, { from: w - 1.5, to: w + 1.5, r: 46, up: o.chest, rise: n % 2 ? 26 : -26 }, { ...INK.water, w: 2, life: 0.3 }); v.pop("estuary/impact-spray", v.by(o, Math.cos(w) * 24, Math.sin(w) * 24 * v.side, o.chest - 14), 0.3, 1.4); if (final) v.ring("estuary/break-foam", o, { n: 9, r0: 20, r1: 84, up: 8, out: true, life: 0.42, scale: 1.2 }); }
    },
    // The blades come up out of the wet floor under the foe.
    upwell: {
      frames: [WIND, RUN], body(it, b) { if (!b.met) { squash(it, 0.22); return; } it.pose = "special"; it.phase = REAR[Math.min(3, Math.floor(b.since * 30))]; it.lift += b.tall * 0.24 * Math.sin(Math.PI * clamp(b.since / 0.16)); },
      hold(v) { v.p("shared-ink/pool-s", (v.age * 2) % 1, { x: v.me.x, y: v.body.y }, { scale: 0.6 + v.k, tint: 0x49b6e8, layer: "under", alpha: 0.8 }); },
      go(v) { if (!v.met && v.every(0.02)) { v.floorMark("shared-ink/pool-s", v.me, 0.55, 1.1, { tint: 0x49b6e8, alpha: 0.75 }); v.pop("estuary/break-foam", v.by(v.me, 14, 0, 6), 0.28, 1); } },
      hit(v, o, { n, final }) {
        const w = n * 2.3 + 0.6, foot = v.by(o, final ? 0 : Math.cos(w) * 34, final ? 0 : Math.sin(w) * 34 * v.side); v.floorMark("shared-ink/pool", foot, 0.5, final ? 1.3 : 0.7, { tint: 0x49b6e8, alpha: 0.7 });
        v.add(0.34, (t, u) => { const up = out(t / 0.4), high = (final ? 150 : 104) * up; for (const side of final ? [-1, 0, 1] : [0]) u.ribbon(Array.from({ length: 9 }, (_, i) => { const q = i / 8; return { ...u.by({ x: foot.x, y: foot.floor }, Math.sin(q * 2.4) * 16, side * 26 * (1 - q * 0.6), high * q - 90 * ease((t - 0.5) * 2) * q), behind: foot.behind }; }), { ...INK.water, w: final ? 3 : 2.4, alpha: clamp((1 - t) * 3) }); });
        v.pop("shared-ink/crown", { x: foot.x, y: foot.floor + 3, behind: foot.behind }, 0.42, final ? 1.7 : 1);
      }
    }
  }),

  // 碎甲爪: claws that take armour off in plates.
  "pb-045": card("rush", { packs: ["kit-claw", "alloy-mill"] }, {
    peel: {
      body(it, b) { if (!b.met) { step(it, b, 0, 0, b.tall * 0.55 * Math.sin(Math.PI * b.run)); it.tilt = -b.sign * 0.2 + b.sign * 0.5 * b.run; } },
      hold(v) { for (let i = -1; i < 2; i++) v.p("alloy-mill/feather-blade", 0, v.by(v.me, -8, i * 12, v.H * (0.7 + 0.25 * v.k)), { rotation: v.c < 0 ? -2.2 : -0.9, scale: 0.4 + 0.5 * v.k }); },
      hit(v, o) { v.slash(o, { plane: "chop", from: 2.4, to: -0.8, r: 62, up: o.chest }, { ...INK.metal, w: 2.2, rows: 3, gap: 19, life: 0.34 }); v.pop("normal-ink/hit", v.by(o, 0, 0, o.chest), 0.26, 1.5); v.burst("alloy-mill/armor-scale", o, { n: 5, aim: 0, wide: 1.9, r0: 26, r1: 104, up: 50, scale: 0.6, late: 0.05, life: 0.6 }); }
    },
    crosscut: {
      body(it, b) { if (!b.met) step(it, b, 0, 26 * b.side * Math.sin(Math.PI * b.run)); else it.heading += b.side * 0.5 * Math.cos(clamp(b.after / 0.24) * Math.PI) * Math.exp(-b.after * 4); },
      hold(v) { for (const w of [-1, 1]) v.p("alloy-mill/feather-blade", 0, v.by(v.me, 6, w * (30 - 10 * v.k), v.H * 0.5), { rotation: v.a - w * 0.9, scale: 0.4 + 0.45 * v.k }); },
      hit(v, o) { const lean = 0.75; v.slash(o, { from: 1.4, to: 4.9, up: o.chest, r: 54, lean }, { ...INK.metal, w: 2, rows: 3, gap: 17 }); v.slash(o, { from: 4.9, to: 1.4, up: o.chest, r: 54, lean: -lean }, { ...INK.metal, w: 2, rows: 3, gap: 17, late: 0.09 }); v.pop("normal-ink/hit", v.by(o, 0, 0, o.chest), 0.3, 1.7, { late: 0.08 }); v.ring("alloy-mill/armor-scale", o, { n: 5, r0: 34, r1: 96, up: 34, rise: -26, turn: 1.4, life: 0.55, out: true, scale: 0.6, late: 0.1 }); }
    },
    pryup: {
      body(it, b) { if (!b.met) { squash(it, 0.3); return; } step(it, b, 0, 0, b.tall * 0.8 * Math.sin(Math.PI * clamp(b.after / 0.34))); it.tilt = -b.sign * 0.4 * Math.sin(Math.PI * clamp(b.after / 0.34)); },
      go(v) { if (!v.met && v.every(0.02)) { v.dust(v.by(v.me, -14), 0.7); v.pop("shared-ink/spark", v.by(v.me, 18, (scatter(v.marks.n) - 0.5) * 26, 6), 0.2, 2, { tint: 0xffd98a }); } },
      hit(v, o) { v.slash(o, { plane: "chop", from: -2.6, to: 1.35, r: 60, up: o.chest + 4 }, { ...INK.metal, w: 2.2, rows: 3, gap: 19, life: 0.36 }); v.pop("normal-ink/hit", v.by(o, 0, 0, o.chest), 0.26, 1.4); v.burst("alloy-mill/armor-scale", o, { n: 5, r0: 14, r1: 58, up: 124, life: 0.72, scale: 0.65, spin: 9 }); v.dustRing(o, 58); }
    }
  }),

  // 燃爪連擊: the burning marks the Owner approved stay as they are; what changes is the way in and the way they lie.
  "pb-062": card("rush", { rest: 0.34, packs: ["forge", "kit-claw"] }, Object.fromEntries([
    ["emberstep", { body(it, b) { if (b.met) it.heading += b.side * (b.hit % 2 ? 0.6 : -0.6) * Math.exp(-b.since * 9); }, trail(v) { v.p("forge/flame-wake", (v.age * 4) % 1, v.by(v.me, -8, 0, v.H * 0.35), { rotation: v.a, scale: 1.8 }); } }],
    ["emberweave", { body(it, b) { step(it, b, 0, b.met ? 24 * b.side * (b.hit % 2 ? -1 : 1) * Math.exp(-b.since * 10) : 44 * b.side * Math.sin(b.run * TAU)); }, trail(v) { if (v.every(0.016)) v.pop("forge/sacred-plume", v.by(v.me, 0, 0, 6), 0.4, 0.9); } }],
    ["emberhop", { body(it, b) { step(it, b, 0, 0, b.tall * (b.met ? 0.3 * Math.sin(Math.PI * clamp(b.since / 0.14)) : 0.8 * Math.sin(Math.PI * b.run))); }, trail(v) { if (v.every(0.02)) v.pop("forge/ember", v.by(v.me, 0, 0, v.me.lift + v.H * 0.4), 0.34, 0.9, { drift: -26 }); } }]
  ].map(([name, { body, trail }]) => [name, {
    body, hold(v) { for (const w of [-1, 1]) v.p("forge/ember", (v.age * 4 + w) % 1, v.by(v.me, 12, w * 16, v.H * 0.36), { scale: 0.3 + 0.6 * v.k }); },
    go(v) { if (!v.met) trail(v); },
    hit(v, o, { n, final }) { rake(v, o, 0xff8a3a, 1.05, n % 2 ? -0.5 : n === 2 ? 0.9 : 0.35, n % 2 === 1); v.pop("forge/flare-burst", v.by(o, 0, 0, o.chest), 0.3, final ? 1.5 : 1); v.pop("forge/ember", v.by(o, 0, 0, 8), 0.4, final ? 1.7 : 1.2); if (final) v.burst("forge/ember", o, { n: 6, wide: 2.2, r1: 80, up: 36, scale: 0.7, spin: 0 }); }
  }]))),

  // 佯攻破防: a trick first, then the cut nobody saw.
  "pb-090": card("rush", { packs: ["kit-claw"], rest: 0.36 }, {
    // Leans hard to one side, the guard follows it, the claws come from the other.
    fakeside: {
      body(it, b) { if (b.u < 0) step(it, b, 0, 30 * b.side * ease(b.k)); else if (!b.met) step(it, b, 0, b.side * (30 * (1 - b.run) + 26 * Math.sin(Math.PI * b.run) - (b.run >= 1 ? 34 * Math.sin(Math.PI * clamp((b.u - 0.2) / 0.22)) : 0))); },
      go(v) { if (!v.met) { if (v.age < 0.34) v.p("normal-ink/guard", 0, v.by(v.foe, -20, v.side * 26 * ease(v.age / 0.16), 40), { scale: 1.5 }); if (v.every(0.03)) v.dust(v.me, 0.7); } },
      hit(v, o) { v.slash(o, { from: 5.4, to: 1.2, up: o.chest, r: 56, lean: 0.4 }, { ...INK.sun, w: 2.1, rows: 3, gap: 17, life: 0.34 }); v.pop("normal-ink/hit", v.by(o, 0, 0, o.chest), 0.28, 1.7); v.burst("normal-ink/chip", v.by(o, -14, v.side * 20), { n: 7, r1: 66, up: 40, tint: 0x8fd6f0 }); }
    },
    // Jumps as if to strike from above, drops short and slides through under the guard.
    fakehigh: {
      body(it, b) { if (!b.met) { const q = clamp(b.u / 0.13); if (q < 1) step(it, b, 0, 0, b.tall * 1.1 * Math.sin(Math.PI * q)); else squash(it, 0.34); } },
      go(v) { if (!v.met) { const q = ease(v.age / 0.1); if (v.age < 0.36) v.p("normal-ink/guard", 0, v.by(v.foe, -14, 0, 44 + 44 * q), { scale: 1.5, rotation: -0.2 * v.c }); v.shade(v.me, 18); if (v.age > 0.13 && v.every(0.025)) v.dust(v.me, 0.9); } },
      hit(v, o) { v.slash(o, { from: 2, to: 6, up: 15, r: 58, lean: 0.1 }, { ...INK.sun, w: 2, rows: 2, gap: 13, life: 0.34 }); v.pop("normal-ink/hit", v.by(o, 0, 0, 22), 0.28, 1.6); v.dustRing(o, 62); v.pop("normal-ink/guard", v.by(o, -14, 0, 88), 0.4, 1.5, { spin: 3 * v.side, drift: -44 }); }
    },
    // Stops dead before the foe, and is suddenly past it: the line of the cut comes after.
    fakestop: {
      body(it, b) { if (!b.met) { it.alpha = b.u > 0.04 && b.u < 0.16 ? 0.25 : 1; it.pose = b.run >= 1 ? "special" : it.pose; it.phase = b.run >= 1 ? 0.46 : it.phase; if (b.run >= 1) it.heading = b.angle; } else it.heading = b.angle; },
      go(v) { if (!v.met && v.age > 0.06) { const q = clamp((v.age - 0.06) / 0.1), a = v.by(v.foe, -74, 0, 34), b = v.by(v.foe, mix(-74, 82, q), 0, 34); v.ribbon([a, { x: mix(a.x, b.x, 0.5), y: mix(a.y, b.y, 0.5) }, b], { ...INK.sun, w: 0.7 }); v.p("shared-ink/twinkle", clamp(v.age * 3), v.by(v.foe, 0, 0, 40), { scale: 2 + 3 * q }); } },
      hit(v, o) { for (const w of [-1, 1]) v.add(0.42, (t, u) => { const at = u.by(o, 0, w * 30 * out(t), 40 - 20 * t); u.p("normal-ink/guard", 0, at, { scaleX: 0.8, scaleY: 1.6, rotation: w * u.side * 0.6 * t, alpha: 1 - t }); }); rake(v, o, 0xfff0c4, 1.25, 0.2); v.slash(o, { plane: "chop", from: 2.6, to: -0.4, r: 66, up: o.chest - 8 }, { ...INK.sun, w: 1.7 }); }
    }
  }),

  // 欺詐背襲: while the foe looks at the mask, the claws come from behind.
  "pb-112": card("rush", { packs: ["kit-claw"], rest: 0.42 }, {
    masquerade: {
      body(it, b) { if (b.run >= 1 && !b.met) it.alpha = 1 - ease(b.wait / 0.2) + ease((b.wait - 0.72) / 0.2); if (b.wait > 0.5 || b.met) { if (b.after < 0.26) roundFoe(it, b, Math.PI); if (b.after > 0.2) it.alpha = b.after < 0.26 ? 1 - ease((b.after - 0.2) / 0.05) : ease((b.after - 0.26) / 0.08); } },
      hold(v) { v.p("nocturne/scheme", (v.age * 2) % 1, v.by(v.me, 16, 0, v.H * 0.5), { scale: 0.5 + 0.7 * v.k }); },
      go(v) { if (v.after > 0.24) return; const at = v.run < 1 ? v.by(v.me, 16, 0, v.H * 0.5) : v.by(v.foe, -46 + 6 * Math.sin(v.age * 12), 0, 42 + 4 * Math.sin(v.age * 17)); if (!v.met) v.p("nocturne/scheme", (v.age * 2) % 1, at, { scale: 1.35, rotation: 0.16 * Math.sin(v.age * 20) }); if (v.run >= 1 && v.once("poof")) v.pop("motion-ink/vanish-smoke", v.by(v.body, 0, 0, 24), 0.4, 1.6, { tint: 0xa26bd0 }); },
      hit(v, o) { v.slash(o, { from: -1.6, to: 1.6, up: o.chest, r: 52, lean: 0.4 }, { ...INK.moon, w: 2.1, rows: 3, gap: 17, life: 0.36 }); v.pop("nocturne/impact", v.by(o, 8, 0, o.chest), 0.3, 1.6); v.pop("nocturne/scheme", v.by(o, -46, 0, 42), 0.4, 1.35, { spin: -2 * v.side, drift: -30 }); v.pop("motion-ink/vanish-smoke", v.by(o, 58, 0, 26), 0.4, 1.5, { tint: 0xa26bd0, late: 0.22 }); }
    },
    // A shadow walks round the foe in a half circle; the hook catches it from the back.
    slybend: {
      body(it, b) { if (b.run >= 1) roundFoe(it, b, b.met ? Math.PI * (1 - ease((b.after - 0.16) / 0.24)) : Math.PI * ease(b.wait * 1.1), 60); if (!b.met && b.run >= 1) it.alpha = 0.55; },
      go(v) { if (v.every(0.02) && v.after < 0.3) v.pop("nocturne/wave-segment", v.by(v.me, 0, 0, 5), 0.4, 0.9, { layer: "under", rotation: v.a }); },
      hit(v, o) { v.pop("nocturne/hook", v.by(o, 20, 0, o.chest), 0.34, 2, { rotation: v.a + Math.PI, spin: 2.6 * v.side }); v.slash(o, { from: 0.9 , to: 4.2, up: o.chest, r: 48, rise: 18 }, { ...INK.moon, w: 2.4 }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.5); }
    },
    // Over the foe's head, upside down, and a palm between its shoulders.
    overturn: {
      body(it, b) { if (b.run < 1) return; if (!b.met) { const q = ease(b.wait); step(it, b, 116 * q, 0, b.tall * 1.55 * Math.sin(Math.PI * q)); it.tilt = b.sign * TAU * 0.98 * q; it.pose = "special"; it.phase = 0.5; } else { const q = ease((b.after - 0.2) / 0.2); step(it, b, 116 * (1 - q), 0, b.tall * 1.1 * Math.sin(Math.PI * q)); if (q <= 0) it.heading = b.angle + Math.PI; } },
      go(v) { if (!v.met && v.run >= 1) { v.shade(v.me, 16); if (v.every(0.03)) v.pop("shared-ink/puff-s", v.by(v.me, 0, 0, v.me.lift + 30), 0.3, 1.6, { tint: 0xa26bd0 }); } },
      hit(v, o) { v.pop("nocturne/palm", v.by(o, 16, 0, o.chest), 0.36, 1.9, { rotation: v.a - Math.PI / 2 + Math.PI, grow: 0.2 }); v.pop("nocturne/impact", v.by(o, 0, 0, o.chest), 0.3, 1.8); v.add(0.3, (t, u) => { for (let i = 0; i < 3; i++) u.p("nocturne/pulse", (t * 2) % 1, u.by(o, -20 - 60 * out(t) - i * 16, 0, o.chest), { rotation: u.a + Math.PI, scale: 1 - i * 0.2, alpha: 1 - t }); }); }
    }
  }),

  // 鋼爪撕擊: steel that tears.
  "pb-176": card("rush", { packs: ["kit-claw"] }, {
    sawpass: {
      body(it, b) { if (!b.met) squash(it, 0.12); else spin(it, b, clamp(b.after / 0.3)); },
      hold(v) { for (const w of [-1, 1]) v.p("alloy-mill/toothed-wheel", (v.age * 4) % 1, v.by(v.me, 6, w * 34, 18), { rotation: v.age * 14, scale: 0.3 + 0.6 * v.k }); },
      go(v) { if (!v.met) for (const w of [-1, 1]) { const at = v.by(v.me, 12, w * 34, 16); v.shade(v.by(v.me, 12, w * 34), 12); v.p("alloy-mill/toothed-wheel", (v.age * 5) % 1, at, { rotation: v.age * 26, scale: 0.95 }); if (v.every(0.02, w)) v.pop("shared-ink/spark", v.by(v.me, -8, w * 34, 5), 0.24, 2.4, { tint: 0xffcf6a, rotation: v.a + Math.PI }); } },
      hit(v, o) { v.slash(o, { from: 1.2, to: 1.2 + TAU, up: o.chest + 10, r: 54, lean: 0.25 }, { ...INK.metal, w: 1.9, life: 0.4 }); v.slash(o, { from: 4.3, to: 4.3 + TAU, up: o.chest - 14, r: 50, lean: -0.25 }, { ...INK.metal, w: 1.9, life: 0.4, late: 0.05 }); v.ring("alloy-mill/toothed-wheel", o, { n: 2, r0: 54, r1: 84, up: 26, turn: 7, life: 0.4, scale: 0.95, out: true }); v.pop("motion-ink/hit-spark", v.by(o, 0, 0, o.chest), 0.3, 1.5); }
    },
    shredfall: {
      body(it, b) { if (!b.met) { step(it, b, 0, 0, b.tall * 1.1 * Math.sin(Math.PI * Math.min(1, b.run / 0.85))); it.tilt = b.sign * mix(-0.35, 0.5, b.run); } },
      hold(v) { for (let i = -1; i < 2; i++) v.p("alloy-mill/vent-shard", 0, v.by(v.me, -4, i * 18, v.H * 0.95 + 6 * Math.sin(v.age * 9 + i)), { rotation: -Math.PI / 2, scale: 0.3 + 0.7 * v.k }); },
      go(v) { if (!v.met) v.shade(v.me, 17); },
      hit(v, o) { for (let i = -1; i < 2; i++) { v.add(0.42, (t, u) => { const q = clamp((t - (i + 1) * 0.1) / 0.26), at = u.by(o, 26 * q - 14, i * 26, mix(150, 6, q ** 1.6)); if (q > 0) u.p("alloy-mill/vent-shard", 0, at, { rotation: Math.PI / 2 - 0.3 * u.c, scale: 1.5, alpha: clamp((1 - t) * 4) }); }); v.floorMark("shared-ink/crack", v.by(o, 14, i * 26), 0.6, 0.8, { late: 0.1 + i * 0.03 }); } v.slash(o, { plane: "chop", from: 2.1, to: -0.7, r: 64, up: o.chest }, { ...INK.metal, w: 2, rows: 3, gap: 24 }); v.burst("alloy-mill/shock-chip", o, { n: 5, r1: 70, up: 30, late: 0.12 }); }
    },
    // The whole body bores through, its claws leaving a screw in the air.
    clawtwist: {
      body(it, b) { if (!b.met) { it.tilt = b.sign * TAU * 1.5 * b.run; it.lift += b.tall * 0.3; it.scaleY *= 0.84; it.scaleX *= 0.9; } else step(it, b, 0, 0, b.tall * 0.4 * Math.sin(Math.PI * clamp(b.after / 0.3))); },
      go(v) { const far = v.met ? clamp(v.after / 0.26) : 0; if (v.after < 0.26) for (const w of [0, Math.PI]) { const pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, back = mix(-86, 26 + 70 * far, q), r = 25 * (0.5 + 0.5 * q); pts.push(v.by(v.me, back, Math.cos(q * 9 + v.age * 34 + w) * r, v.H * 0.42 + Math.sin(q * 9 + v.age * 34 + w) * r)); } v.ribbon(pts, { ...INK.metal, w: 1.3, alpha: 1 - far }); } },
      hit(v, o) { rake(v, o, 0xc4d6e4, 1.45, 0.3); v.pop("alloy-mill/muzzle-iris", v.by(o, 0, 0, o.chest), 0.34, 1.9, { spin: 3 }); v.burst("alloy-mill/vent-shard", o, { n: 6, wide: 1.4, r1: 104, up: 22, scale: 0.7, face: true }); }
    }
  }),

  // 利爪斬: nothing but claws, so the line of the cut is the whole show.
  "pb-260": card("rush", { packs: ["kit-claw"], rest: 0.4 }, {
    zcut: {
      body(it, b) { if (b.met) { const n = Math.min(2, Math.floor(b.after / 0.08)), q = b.after / 0.08 - n; if (b.after < 0.24) { it.heading += b.side * (n % 2 ? 0.42 : -0.42); it.pose = "melee"; it.phase = 0.34 + 0.4 * clamp(q); step(it, b, 0, (n % 2 ? 12 : -12) * b.side); } } },
      hit(v, o) { for (const [n, spec] of [{ from: 1.7, to: 4.6, up: o.chest + 26 }, { from: 4.6, to: 1.7, up: o.chest, lean: 0.9 }, { from: 1.7, to: 4.6, up: o.chest - 24 }].entries()) { v.slash(o, { r: 52, ...spec }, { ...INK.metal, w: 2.1, life: 0.3, late: n * 0.075 }); v.pop("normal-ink/hit", v.by(o, -10, 0, spec.up), 0.22, 1, { late: 0.05 + n * 0.075 }); } }
    },
    // One claw as wide as the moon, all the way round.
    mooncut: {
      body(it, b) { if (!b.met) spin(it, b, -0.3 * b.run); else spin(it, b, -0.3 + 1.3 * out(b.after / 0.26)); },
      hold(v) { v.p("normal-ink/claw", 0.3, v.by(v.me, -18, v.side * 24, v.H * 0.4), { rotation: v.a, scale: 0.4 + 0.6 * v.k, layer: "under" }); },
      hit(v, o) { v.slash(o, { from: 0.6, to: 6.4, up: o.chest, r: 74, lean: 0.12 }, { ...INK.metal, w: 4.2, life: 0.42 }); v.slash(o, { from: 0.3, to: 5.9, up: o.chest, r: 60, lean: 0.12 }, { tint: 0x9fb4d0, core: null, edge: null, w: 2.4, life: 0.4, late: 0.03 }); v.pop("normal-ink/hit", v.by(o, -14, 0, o.chest), 0.3, 1.7); v.dustRing(o, 90, { late: 0.05 }); }
    },
    // From above, and on past the foe through the floor.
    groundscratch: {
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * 0.95 * Math.sin(Math.PI * Math.min(0.97, b.run))); else squash(it, 0.24 * Math.exp(-b.after * 7)); },
      go(v) { if (!v.met) v.shade(v.me, 16); },
      hit(v, o) {
        v.slash(o, { plane: "chop", from: 2.3, to: -0.5, r: 66, up: o.chest - 4 }, { ...INK.metal, w: 2.2, rows: 3, gap: 20 }); v.pop("normal-ink/hit", v.by(o, 0, 0, o.chest), 0.26, 1.5);
        v.add(0.62, (t, u) => { for (let i = -1; i < 2; i++) { const end = 96 * out(t / 0.35) - Math.abs(i) * 14; if (end > 6) u.ribbon([0, 0.3, 0.6, 1].map((q) => ({ ...u.by(o, 12 + end * q, i * 20, 1), behind: true })), { tint: 0x6b5540, core: 0x2c2118, edge: null, w: 1.7, alpha: clamp((1 - t) * 2), even: true }); } }, 0.06);
        v.burst("normal-ink/chip", v.by(o, 40), { n: 6, wide: 1, r1: 70, up: 34, scale: 0.7, late: 0.08 });
      }
    }
  }),

  // 毒牙咬
  "pb-205": card("rush", { packs: ["kit-jaws"] }, {
    // Sways like a snake, then is there.
    viperstrike: {
      body(it, b) { if (b.u < 0) step(it, b, 0, 9 * Math.sin(b.u * 14)); else if (!b.met) step(it, b, 0, 34 * b.side * Math.sin(b.run * TAU) * (1 - b.run)); },
      hold(v) { jaws(v, v.by(v.me, 34, 9 * Math.sin(v.u * 14), v.H * 0.48), 0.4 + 0.6 * v.k, 0.6 + 0.4 * v.k, VENOM); },
      go(v) { if (!v.met) { jaws(v, v.by(v.me, 36, 0, v.H * 0.46), 1.05, 1.1, VENOM); if (v.every(0.03)) v.pop("venom-mire/vapor", v.by(v.me, -6, 0, 24), 0.4, 0.8); } },
      hit(v, o) { snap(v, v.by(o, 0, 0, o.chest), 1.2, VENOM); v.pop("venom-mire/mire-splash", v.by(o, 0, 0, o.chest), 0.4, 1.7); v.burst("venom-mire/mire-splash", o, { n: 5, r1: 62, up: 34, scale: 0.45 }); }
    },
    // The great jaws open under the foe and over it, and shut upward.
    pitjaws: {
      body(it, b) { if (!b.met) squash(it, 0.2); else step(it, b, 0, 0, b.tall * 0.3 * Math.sin(Math.PI * clamp(b.after / 0.26))); },
      hold(v) { v.p("venom-mire/seep", (v.age * 2) % 1, v.body, { scale: 0.7 + 0.6 * v.k, layer: "under" }); },
      go(v) { if (!v.met && v.every(0.025)) v.floorMark("venom-mire/seep", v.me, 0.5, 0.9); },
      hit(v, o) { v.floorMark("shared-ink/pool", o, 0.6, 1.1, { tint: 0x5a2a7a, alpha: 0.85 }); v.add(0.5, (t, u) => { const shut = clamp(t / 0.22) ** 2, w = 1.25, fade = clamp((1 - t) * 3.4); u.p("kit-jaws/jaws-snap-upper", 0.1, u.by(o, 0, 0, mix(150, 52, shut)), { scaleX: w, scaleY: w, tint: VENOM, alpha: fade }); u.p("kit-jaws/jaws-snap-lower", 0.1, u.by(o, 0, 0, mix(-16, 36, shut)), { scaleX: w, scaleY: w, tint: VENOM, alpha: fade }); }); v.pop("venom-mire/contact", v.by(o, 0, 0, o.chest), 0.3, 1.4, { late: 0.1, tint: 0xe0a8ff }); v.burst("venom-mire/mire-splash", o, { n: 7, r1: 74, up: 58, scale: 0.55, late: 0.1 }); }
    },
    // Bites from one side, wrenches round and bites from the other.
    doublebite: {
      body(it, b) { if (b.met) { const side = b.after < 0.15 ? -1 : 1, q = b.after < 0.15 ? b.after / 0.15 : clamp((b.after - 0.15) / 0.2); step(it, b, 6, side * 30 * b.side * Math.sin(Math.PI * q)); it.heading += -side * 0.7 * b.side * Math.sin(Math.PI * q); strike(it, { ...b, since: q * 0.2 }); } },
      go(v) { if (!v.met) jaws(v, v.by(v.me, 34, 0, v.H * 0.46), 0.95, 1.1, VENOM); },
      hit(v, o) { for (const [n, w] of [[0, -1], [1, 1]]) { const at = v.by(o, -6, w * 20 * v.side, o.chest); snap(v, at, 0.95, VENOM, n * 0.14); v.pop("venom-mire/mire-splash", at, 0.36, 1.2, { late: 0.04 + n * 0.14 }); } v.burst("venom-mire/mire-splash", o, { n: 6, r1: 70, up: 30, scale: 0.5, late: 0.16 }); }
    }
  }),

  // 念力牙
  "pb-213": card("rush", { packs: ["kit-jaws"] }, {
    // The jaws fly ahead of the body; it only follows.
    farbite: {
      body(it, b) { if (b.u >= 0 && !b.met) { it.pose = "ranged"; it.phase = 0.5; } else if (b.met) { it.pose = "ranged"; it.phase = 0.5; step(it, b, -10 * Math.exp(-b.after * 6)); } },
      hold(v) { jaws(v, v.by(v.me, 40 + 10 * v.k, 0, v.H * 0.5), 0.3 + 0.7 * v.k, 1.2 * v.k, PSY); v.p("psion/lens", (v.age * 2) % 1, v.by(v.me, 40 + 10 * v.k, 0, v.H * 0.5), { rotation: v.age * 3, scale: 1.6 * v.k }); },
      go(v) { if (!v.met) { const at = v.by(v.foe, mix(-0.8 * v.show.far, -14, ease(v.age / 0.17)), 0, 34); at.y = mix(v.me.y, v.foe.y, ease(v.age / 0.17)) - 34; jaws(v, at, 1.2, 1.25, PSY); if (v.every(0.02)) v.pop("psion/spindle", at, 0.24, 0.8, { rotation: v.a }); } },
      hit(v, o) { snap(v, v.by(o, 0, 0, o.chest), 1.45, PSY); v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.34, 1.7); v.ring("psion/lens", o, { n: 1, r0: 0, r1: 0, up: o.chest, scale: 2.4, life: 0.34 }); }
    },
    // Teeth of thought stand round the foe in a ring and close.
    mindcage: {
      body(it, b) { if (b.met) { it.pose = "special"; it.phase = 0.55; it.lift += b.tall * 0.12; } },
      hold(v) { for (let i = 0; i < 6; i++) { const w = i * TAU / 6 + v.age * 4; v.p("psion/spindle", 0, v.by(v.me, Math.cos(w) * 34 * v.k, Math.sin(w) * 34 * v.k, v.H * 0.5), { rotation: -Math.PI / 2, scale: 0.3 + 0.5 * v.k }); } },
      go(v) { if (!v.met) for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + v.age * 7 * v.side, r = mix(88, 44, v.run), at = v.by(v.foe, Math.cos(w) * r, Math.sin(w) * r, 20); v.p("psion/spindle", 0, at, { rotation: -Math.PI / 2, scale: 0.9 }); } },
      hit(v, o) { v.add(0.42, (t, u) => { const shut = ease(t / 0.3); for (let i = 0; i < 9; i++) { const w = i * TAU / 9 + 0.6 * t, r = mix(46, 12, shut), up = i % 2 ? mix(8, 34, shut) : mix(92, 46, shut); u.p("psion/spindle", 0, u.by(o, Math.cos(w) * r, Math.sin(w) * r, up), { rotation: i % 2 ? -Math.PI / 2 : Math.PI / 2, scale: 1.1, alpha: clamp((1 - t) * 4) }); } }); snap(v, v.by(o, 0, 0, o.chest), 1.1, PSY, 0.08); v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.36, 2, { late: 0.1 }); }
    },
    // An eye opens over the caster, looks, and what it looks at is bitten.
    eyebite: {
      body(it, b) { if (!b.met) step(it, b, 0, 0, b.tall * 0.35 * Math.sin(Math.PI * b.run)); },
      hold(v) { v.p("psion/eye", (v.age * 2) % 1, v.by(v.me, 0, 0, v.H * 1.25), { scaleX: 0.5 + 0.9 * v.k, scaleY: (0.5 + 0.9 * v.k) * ease(v.k * 1.4) }); },
      go(v) { if (!v.met) { const eye = v.by(v.me, 0, 0, v.H * 1.25 + v.me.lift), foe = v.by(v.foe, 0, 0, 34); v.p("psion/eye", (v.age * 4) % 1, eye, { scale: 1.4 }); v.ribbon([eye, { x: mix(eye.x, foe.x, 0.5), y: mix(eye.y, foe.y, 0.5) }, foe], { tint: 0xc48aff, core: 0xffffff, edge: null, w: 0.6 }); v.p("psion/lens", (v.age * 3) % 1, foe, { scale: 2, rotation: v.age * 8 }); } },
      hit(v, o) { v.add(0.44, (t, u) => { const shut = clamp(t / 0.24) ** 2; for (const w of [-1, 1]) u.p(w < 0 ? "kit-jaws/jaws-snap-upper" : "kit-jaws/jaws-snap-lower", 0.1, u.by(o, 0, w * mix(74, 14, shut), o.chest), { rotation: (w < 0 ? Math.PI / 2 : -Math.PI / 2) * -1, scale: 0.95, tint: PSY, alpha: clamp((1 - t) * 3.4) }); }); v.pop("psion/shock", v.by(o, 0, 0, o.chest), 0.34, 1.8, { late: 0.08 }); }
    }
  })
});

const VENOM = 0xc06ae2, PSY = 0xb77cff;
function jaws(v, at, scale, gape, tint) { for (const [name, w] of [["kit-jaws/jaws-start-upper", -1], ["kit-jaws/jaws-start-lower", 1]]) { const o = { scaleX: scale * (v.c < 0 ? -1 : 1), scaleY: scale, rotation: v.s * 0.5 * (v.c < 0 ? -1 : 1), layer: v.s < -0.4 ? "under" : "top" }, p = { x: at.x, y: at.y + w * 12 * gape * scale }; v.p(name, 0.99, p, { ...o, tint }); v.p(`${name}-shine`, 0.99, p, o); } }
function snap(v, at, scale, tint, late = 0) { v.add(0.4, (t, u) => { const shut = clamp(t / 0.22) ** 2, fade = clamp((1 - t) * 3.4); for (const [name, w] of [["kit-jaws/jaws-snap-upper", -1], ["kit-jaws/jaws-snap-lower", 1]]) { const o = { scaleX: scale * (u.c < 0 ? -1 : 1), scaleY: scale, alpha: fade }, p = { x: at.x, y: at.y + w * mix(54, 7, shut) * scale }; u.p(name, 0.1, p, { ...o, tint }); u.p(`${name}-shine`, 0.1, p, o); } }, late); }
