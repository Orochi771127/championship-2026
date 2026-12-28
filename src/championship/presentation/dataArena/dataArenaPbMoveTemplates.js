import { electricOrb, pixelBallTrail, pixelBallImpact } from './dataArenaElectroBallParts.js';
import { chargeFilament as electricBranch, contactCrown, fieldRing, forkStrike, knuckle, magnetPole, netPulse, stormCloud } from './dataArenaElectricPixelArt.js';
import { ink } from './dataArenaPbCombatInk.js';
import { jawParts } from './dataArenaPbOrganicParts.js';
// Data Arena -- Pixel-Snapped Brush Kit & Declarative PB-Rank Move Template Engine (2026-11-27).
//
// Solves two root structural gaps for scaling 324+ moves across 200+ partners at 60fps on 375x812:
//   1. Pixel-Snapped Cel-Shaded Primitives (`createPixelBrushKit`): replaces flat vector circles
//      and skinny wireframe polygons with 2px-grid-snapped 3-tone shaded pixel clouds, filled
//      stepped shock rings, 360-degree tapered slashes, and PB-style white half-hex honeycomb shields.
//   2. 14 Reusable Declarative Choreography Templates (`createPbTemplateEngine`): lets future PB
//      moves author full cast/release/projectile/hit/blocked staging in 6-12 lines of config instead
//      of 60-90 lines of bespoke Graphics code, with full 360-degree rotation and strict particle caps.
//
// Presentation only; pure ASCII; zero setTimeout/setInterval/requestAnimationFrame.

import { voltAura, voltRush, voltRing, voltImpact, voltScorch } from "./dataArenaVoltPixelArt.js";
import { brush as pixelBrush, dust as pixelDust, fracture as pixelFracture } from "./arenaPixelParts.js";
import { PB_MOVE_TUNING } from "../../modes/dataArena/dataArenaPb324Catalog.js";
import { drawTaperedPixelRibbon, drawHoneycombGuardDome } from "./dataArenaPbVfxPrimitives.js";

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap2 = (v) => Math.round(v * 0.5) * 2;

function splitRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function mixHex(hex, factor, lift = 0) {
  const [r, g, b] = splitRgb(hex);
  const cr = clamp(Math.round(r * factor + (255 - r) * lift), 0, 255);
  const cg = clamp(Math.round(g * factor + (255 - g) * lift), 0, 255);
  const cb = clamp(Math.round(b * factor + (255 - b) * lift), 0, 255);
  return (cr << 16) | (cg << 8) | cb;
}

export const PB_TEMPLATE_PALETTES = Object.freeze({
  fire:    Object.freeze({ main: 0xff8424, core: 0xfff6c8, deep: 0xc83212, dust: 0x6b584c, pal: "fire" }),
  water:   Object.freeze({ main: 0x38a6ff, core: 0xeafaff, deep: 0x1858b4, dust: 0x86c8e8, pal: "water" }),
  ice:     Object.freeze({ main: 0x7ce2ff, core: 0xffffff, deep: 0x3284c4, dust: 0xb6e8f8, pal: "ice" }),
  thunder: Object.freeze({ main: 0xffd62e, core: 0xfffff2, deep: 0xc6760c, dust: 0xb89c52, pal: "thunder" }),
  wind:    Object.freeze({ main: 0x76e8d4, core: 0xf0fffb, deep: 0x389496, dust: 0xa4c8c4, pal: "wind" }),
  wood:    Object.freeze({ main: 0x52cc58, core: 0xeaffc8, deep: 0x227834, dust: 0x769462, pal: "wood" }),
  earth:   Object.freeze({ main: 0xc8965c, core: 0xfff0cc, deep: 0x6e4c2e, dust: 0x8e7c68, pal: "earth" }),
  metal:   Object.freeze({ main: 0x9cb4cc, core: 0xffffff, deep: 0x48586c, dust: 0x7c8692, pal: "metal" }),
  sun:     Object.freeze({ main: 0xffca48, core: 0xffffff, deep: 0xc67414, dust: 0xd4b672, pal: "sun" }),
  moon:    Object.freeze({ main: 0xa858f0, core: 0xf8e2ff, deep: 0x421878, dust: 0x645478, pal: "moon" }),
  psychic: Object.freeze({ main: 0xff6ad0, core: 0xfff0fc, deep: 0x9c28a8, dust: 0xb884b4, pal: "psychic" }),
  poison:  Object.freeze({ main: 0xb448e8, core: 0xf4dcff, deep: 0x541878, dust: 0x7a5c88, pal: "poison" }),
  dragon:  Object.freeze({ main: 0xff6e48, core: 0xfff2d8, deep: 0x7a26a8, dust: 0x886478, pal: "dragon" }),
  neutral: Object.freeze({ main: 0xdce6f2, core: 0xffffff, deep: 0x708098, dust: 0x9c9284, pal: "neutral" })
});

export function createPixelBrushKit(api = {}) {
  // `sharedInk` draws the shared pixel parts (dataArenaPbSharedInk.js); each brush keeps its own geometry for a page without them.
  const { spawnP, addHero, addDecal, rand = Math.random, sharedInk = null } = api;

  /** Pixel-stepped filled disc (2px scanline steps, crisp nearest-neighbor silhouette). */
  function pxDisc(g, cx, cy, radius, color, alpha = 1) {
    if (!g || alpha <= 0.02 || radius < 1.5 || sharedInk?.oval(g, false, cx, cy, radius, radius, color, alpha)) return;
    const r = Math.min(48, radius);
    const step = r >= 18 ? 4 : 2;
    const sx = snap2(cx), sy = snap2(cy);
    const lim = Math.floor(r / step) * step;
    for (let dy = -lim; dy <= lim; dy += step) {
      const span = Math.sqrt(Math.max(0, r * r - dy * dy));
      if (span < 1) continue;
      const w = Math.max(step, snap2(span * 2));
      g.rect(snap2(sx - span), sy + dy, w, step);
    }
    // One fill for all rows: the same pixels, one drawing instruction instead of one per row.
    g.fill({ color, alpha });
  }

  /** 3-tone pixel-snapped cloud puff (dark underside -> mid body -> sunlit top highlight). */
  function pxPuff(g, cx, cy, radius, baseHex = 0x8e7e6c, alpha = 0.92) {
    if (!g || alpha <= 0.02 || radius < 2 || sharedInk?.puff(g, cx, cy, radius, baseHex, alpha)) return;
    const r = Math.min(38, radius);
    const dark = mixHex(baseHex, 0.56, 0);
    const hi = mixHex(baseHex, 1, 0.42);
    pxDisc(g, cx + r * 0.16, cy + r * 0.22, r, dark, alpha * 0.9);
    pxDisc(g, cx, cy, r * 0.86, baseHex, alpha);
    pxDisc(g, cx - r * 0.22, cy - r * 0.26, r * 0.48, hi, alpha * 0.95);
  }

  /** Stepped pixel-art ground shock ring (filled flat-elliptical pixel band, zero skinny wireframes). */
  function pxRing(g, cx, cy, radius, mainHex = 0xff9824, coreHex = 0xfff6d4, alpha = 0.92, thickness = 6) {
    if (!g || alpha <= 0.02 || radius < 4 || sharedInk?.ring(g, cx, cy, radius, mainHex, alpha)) return;
    const segs = radius > 56 ? 20 : 14;
    const band = Math.max(3, thickness);
    const darkHex = mixHex(mainHex, 0.52, 0);
    // Three passes (shadow, body, highlight), each one fill for every segment: few drawing instructions.
    const cells = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * TAU;
      const ox = snap2(cx + Math.cos(a) * radius);
      const oy = snap2(cy + Math.sin(a) * radius * 0.44);
      const w = snap2(Math.max(4, (TAU * radius / segs) * 0.95));
      const h = snap2(Math.max(3, band * (0.65 + 0.35 * Math.abs(Math.sin(a)))));
      cells.push([ox, oy, w, h]);
    }
    for (const [ox, oy, w, h] of cells) g.rect(ox - w * 0.5, oy - h * 0.5 + 2, w, h);
    g.fill({ color: darkHex, alpha: alpha * 0.72 });
    for (const [ox, oy, w, h] of cells) g.rect(ox - w * 0.5, oy - h * 0.5, w, h);
    g.fill({ color: mainHex, alpha });
    let core = false;
    for (const [ox, oy, w, h] of cells) if (h >= 4) { g.rect(ox - w * 0.35, oy - h * 0.5, Math.max(2, snap2(w * 0.7)), 2); core = true; }
    if (core) g.fill({ color: coreHex, alpha: alpha * 0.9 });
  }

  /** Stepped pixel starburst (spiky outer rays + hot white pixel core). */
  function pxBurst(g, cx, cy, radius, rays = 10, mainHex = 0xffb830, coreHex = 0xffffff, alpha = 0.96, seed = 0) {
    if (!g || alpha <= 0.02 || radius < 4) return;
    if (sharedInk?.burst(g, cx, cy, radius, mainHex, alpha, seed)) { sharedInk.burst(g, cx, cy, radius * 0.42, coreHex, alpha, seed + 1); return; }
    const pts = [];
    for (let i = 0; i < rays * 2; i++) {
      const a = seed + (i / (rays * 2)) * TAU;
      const r = i % 2 === 0 ? radius * (0.85 + 0.25 * Math.sin(i * 3.1 + seed)) : radius * 0.36;
      pts.push(snap2(cx + Math.cos(a) * r), snap2(cy + Math.sin(a) * r));
    }
    if (typeof g.poly === "function") g.poly(pts).fill({ color: mainHex, alpha });
    pxDisc(g, cx, cy, radius * 0.34, coreHex, alpha);
  }

  /** 360-degree tapered pixel crescent slash (rotates cleanly in all 8 directions). */
  function pxSlash(g, cx, cy, radius, angle = 0, span = 1.25, thickness = 14, mainHex = 0x7ce2ff, coreHex = 0xffffff, alpha = 0.94) {
    if (!g || alpha <= 0.02 || radius < 5) return;
    const segs = 10;
    const outer = [], inner = [], coreO = [], coreI = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = angle - span + span * 2 * f;
      const taper = Math.sin(Math.PI * f);
      const rOut = radius;
      const rIn = Math.max(2, radius - thickness * taper);
      const c = Math.cos(a), s = Math.sin(a);
      outer.push(snap2(cx + c * rOut), snap2(cy + s * rOut * 0.86));
      inner.unshift(snap2(cx + c * rIn), snap2(cy + s * rIn * 0.86));
      const rCo = radius - thickness * 0.14 * taper;
      const rCi = Math.max(2, radius - thickness * 0.54 * taper);
      coreO.push(snap2(cx + c * rCo), snap2(cy + s * rCo * 0.86));
      coreI.unshift(snap2(cx + c * rCi), snap2(cy + s * rCi * 0.86));
    }
    if (typeof g.poly === "function") {
      g.poly([...outer, ...inner]).fill({ color: mainHex, alpha: alpha * 0.9 });
      g.poly([...coreO, ...coreI]).fill({ color: coreHex, alpha });
    }
  }

  /** Stepped pixel crater cracks radiating on the ground plane. */
  function pxCrater(g, cx, cy, radius, darkHex = 0x30261e, rimHex = 0x8e7a64, alpha = 0.88, seed = 1) {
    if (!g || alpha <= 0.02 || radius < 6 || sharedInk?.crater(g, cx, cy, radius, rimHex, alpha)) return;
    const spokes = 7, spokesPts = [];
    for (let i = 0; i < spokes; i++) {
      const a = seed + (i / spokes) * TAU + Math.sin(i * 4.7) * 0.25;
      const len = radius * (0.65 + 0.35 * ((i * 37) % 10) / 10);
      const mx = snap2(cx + Math.cos(a + 0.14) * len * 0.52);
      const my = snap2(cy + Math.sin(a + 0.14) * len * 0.52 * 0.45);
      const ex = snap2(cx + Math.cos(a) * len);
      const ey = snap2(cy + Math.sin(a) * len * 0.45);
      spokesPts.push([mx, my, ex, ey]);
    }
    // Two strokes for all spokes (rim, then dark core) instead of two per spoke.
    for (const [mx, my, ex, ey] of spokesPts) g.moveTo(snap2(cx), snap2(cy)).lineTo(mx, my).lineTo(ex, ey);
    g.stroke({ color: rimHex, width: 4, alpha: alpha * 0.65 });
    for (const [mx, my, ex, ey] of spokesPts) g.moveTo(snap2(cx), snap2(cy)).lineTo(mx, my).lineTo(ex, ey);
    g.stroke({ color: darkHex, width: 2, alpha });
  }

  /** 3D spherical-projected hexagonal honeycomb guard dome facing incoming attack angle. */
  function pxHoneycombShield(g, cx, cy, radius = 46, angle = 0, alpha = 0.94, parry = false, opts = null) {
    drawHoneycombGuardDome(g, cx, cy, radius, Math.cos(angle) >= 0 ? 1 : -1, alpha, { parry, ...(opts ?? {}) });
  }

  /** Standard blocked-hit feedback for any move when hitting an active guard. */
  function pxGuardBlock({ x, y, angle = 0, parry = false }) {
    if (typeof addHero === "function") {
      addHero({
        kind: "PB_SCRIPT",
        life: parry ? 0.44 : 0.36,
        draw(h, t, dt, g) {
          const fade = t < 0.32 ? 1 : 1 - (t - 0.32) / 0.68;
          const r = (parry ? 50 : 45) * (0.90 + 0.18 * Math.min(1, t * 2.8));
          pxHoneycombShield(g.top, x, y, r, angle + Math.PI, fade, parry, { ripple: t, time: h.age, gAdd: g.add });
          if (t < 0.36) pxBurst(g.add, x - Math.cos(angle) * 24, y, 22 * (1 - t * 2.2), 6, parry ? 0xffe46b : 0x8ef5ff, 0xffffff, fade, h.seed);
        }
      });
    }
    if (typeof spawnP === "function") {
      const count = parry ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const a = angle + Math.PI + (rand() - 0.5) * 1.9;
        const spd = (parry ? 230 : 180) + rand() * 110;
        spawnP({
          shape: "streak",
          x: x - Math.cos(angle) * 16,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd * 0.75 - 20,
          size: parry ? 6 : 4.5,
          size1: 1,
          rot: a,
          pal: parry ? "sun" : "white",
          add: true,
          life: 0.2 + rand() * 0.08
        });
      }
    }
  }

  return Object.freeze({
    disc: pxDisc,
    puff: pxPuff,
    ring: pxRing,
    burst: pxBurst,
    slash: pxSlash,
    crater: pxCrater,
    honeycombShield: pxHoneycombShield,
    guardBlock: pxGuardBlock,
    addDecal
  });
}

// 14 Declarative PB Choreography Templates (body defaults + parameterized pixel-snapped VFX).
export const PB_TEMPLATE_NAMES = Object.freeze([
  "DASH_STRIKE",
  "LEAP_SLAM",
  "SKY_DROP",
  "MULTI_JAB_FINISHER",
  "ORB_SHOT",
  "MULTI_ORB_VOLLEY",
  "CRESCENT_WAVE",
  "BEAM_STREAM",
  "GROUND_ERUPT",
  "VORTEX_LIFT",
  "SELF_BUFF_AURA",
  "COUNTER_STANCE",
  "GUARD_BREAK_SMASH",
  "RECOIL_CHARGE"
]);

export function pbTemplateBodyCue(spec) {
  // A body-only entry keeps the move's existing event-driven effects.
  if (!spec?.template) return spec?.body ?? null;
  const pal = PB_TEMPLATE_PALETTES[spec.palette] ?? PB_TEMPLATE_PALETTES.neutral;
  const base = {
    key: spec.key ?? spec.id,
    template: spec.template,
    impactFrame: spec.impactFrame ?? false,
    impactStyle: spec.impactStyle ?? "black"
  };
  switch (spec.template) {
    case "DASH_STRIKE":
      return { ...base, windup: { crouch: 0.14, lean: -0.22 }, dash: { lean: 0.48, afterimage: pal.main }, strike: { lean: 0.34, hold: 0.22 }, after: { hop: 40, time: 0.24 }, ...(spec.body ?? {}) };
    case "LEAP_SLAM":
      return { ...base, windup: { crouch: 0.2, hop: 24 }, dash: { arc: 135, lean: 0.45 }, strike: { squash: 0.32, lean: 0.3, hold: 0.28 }, after: { hop: 36, time: 0.24 }, ...(spec.body ?? {}) };
    case "SKY_DROP":
      return { ...base, windup: { tint: pal.main }, skyDrop: { crouchFrac: 0.35, maxLift: 440, stretch: 0.32, fallAt: 0.72, diveBack: 220, diveLift: 185, diveTilt: 0.36, tint: pal.main }, strike: { lift: 18, hold: 0.24 }, after: { hop: 42, time: 0.24 }, ...(spec.body ?? {}) };
    case "MULTI_JAB_FINISHER":
      return { ...base, windup: { crouch: 0.1 }, dash: { lean: 0.36 }, combo: { jab: 14, lean: 0.22 }, strike: { lean: 0.3, hold: 0.2 }, after: { hop: 52, time: 0.26 }, impactFrame: spec.impactFrame ?? "final", ...(spec.body ?? {}) };
    case "ORB_SHOT":
      return { ...base, windup: { lean: -0.16, shake: 1.0 }, strike: { lean: -0.24, hold: 0.24 }, hideShotShadow: true, ...(spec.body ?? {}) };
    case "MULTI_ORB_VOLLEY":
      return { ...base, windup: { hop: 10 }, strike: { lean: 0.16, hold: 0.18 }, hideShotShadow: true, ...(spec.body ?? {}) };
    case "CRESCENT_WAVE":
      return { ...base, windup: { lean: -0.2, hop: 12 }, strike: { lean: 0.32, hold: 0.18 }, hideShotShadow: true, ...(spec.body ?? {}) };
    case "BEAM_STREAM":
      return { ...base, windup: { lean: -0.18, shake: 1.2 }, strike: { lean: 0.28, low: 0.12, hold: 0.46 }, hideShotShadow: true, ...(spec.body ?? {}) };
    case "GROUND_ERUPT":
      return { ...base, windup: { jump: { crouch: 0.24, height: 140, hang: 0.18, camLift: 80 } }, strike: { low: 0.26, hold: 0.26 }, hideShotShadow: true, ...(spec.body ?? {}) };
    case "VORTEX_LIFT":
      return { ...base, windup: { hop: 36, lean: -0.2 }, strike: { lift: 28, hold: 0.9 }, dim: spec.dim ?? 1.2, hideShotShadow: true, target: { lift: { height: 135, up: 0.65, hang: 0.25, down: 0.25, orbit: { radius: 22, turns: 3, delay: 0 } } }, ...(spec.body ?? {}) };
    case "SELF_BUFF_AURA":
      return { ...base, windup: { pump: { count: 2, amount: 0.28 } }, strike: { tint: pal.core, hold: 0.52 }, ...(spec.body ?? {}) };
    case "COUNTER_STANCE":
      return { ...base, windup: { tint: pal.main, crouch: 0.2, shake: 1.2 }, dash: { tint: pal.main, lean: 0.35 }, strike: { lean: 0.38, hold: 0.26 }, dim: spec.dim ?? 0.65, ...(spec.body ?? {}) };
    case "GUARD_BREAK_SMASH":
      return { ...base, windup: { crouch: 0.26, hop: 32, shake: 1.3 }, dash: { arc: 90, lean: 0.5 }, strike: { low: 0.24, squash: 0.28, hold: 0.32 }, after: { hop: 44, time: 0.26 }, impactFrame: spec.impactFrame ?? true, ...(spec.body ?? {}) };
    case "RECOIL_CHARGE":
      return { ...base, windup: { tint: pal.main, crouch: 0.2, lean: -0.24, shake: 1.4 }, dash: { tint: pal.main, lean: 0.66, afterimage: pal.main }, strike: { tint: pal.main, lean: 0.42, hold: 0.26 }, after: { hop: 48, time: 0.28 }, impactFrame: spec.impactFrame ?? true, ...(spec.body ?? {}) };
    default:
      return null;
  }
}

export function createPbTemplateEngine(api, px) {
  const sharedInk = api.sharedInk ?? null;
  const { spawnP, addHero, addDecal, rand = Math.random } = api;
  const brush = px ?? createPixelBrushKit(api);
  const live = (life, draw, extra = {}) => addHero({ kind: "PB_SCRIPT", life, draw, ...extra });

  function emitDebris(x, y, pal, count, speed = 170) {
    const n = Math.min(16, count);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.5;
      spawnP({
        shape: i % 2 === 0 ? "shard" : "streak",
        x,
        y: y - 4,
        vx: Math.cos(a) * (speed * (0.6 + rand() * 0.8)),
        vy: Math.sin(a) * speed * 0.55,
        vz: 110 + rand() * 110,
        gravity: 420,
        size: 5 + rand() * 3.5,
        size1: 2,
        rot: a,
        vrot: (rand() - 0.5) * 10,
        pal,
        add: i % 2 === 1,
        life: 0.38 + rand() * 0.16
      });
    }
  }

  // Outline the teeth on both sides of each rim; the axle and three spokes rotate over the actor.
  function gearWheel(g, x, y, radius, teeth, angle, charge, small, alpha) {
    const rim = [], metal = charge > 0.6 ? 0x87dfff : 0x98a7b4;
    const deep = charge > 0.6 ? 0x357ba7 : 0x435160;
    for (let i = 0; i < teeth * 4; i++) {
      const a = angle + TAU * i / (teeth * 4);
      const r = radius * (i % 4 === 1 || i % 4 === 2 ? 1 : 0.85);
      rim.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.poly(rim).stroke({ color: deep, width: radius * 0.23, alpha });
    g.poly(rim).stroke({ color: metal, width: radius * 0.10, alpha });
    g.circle(x, y, radius * 0.69).stroke({ color: metal, width: 2, alpha });
    for (let i = 0; i < 3; i++) {
      const a = angle + TAU * i / 3;
      g.moveTo(x + Math.cos(a) * radius * 0.21, y + Math.sin(a) * radius * 0.21)
        .lineTo(x + Math.cos(a) * radius * 0.68, y + Math.sin(a) * radius * 0.68)
        .stroke({ color: deep, width: radius * 0.15, alpha });
    }
    g.circle(x, y, radius * 0.23).stroke({ color: metal, width: 3, alpha });
    if (small) g.circle(x, y, radius * 0.15).fill({ color: charge > 0.75 ? 0xadf6ff : 0xe45938, alpha });
  }

  function shiftWheels(follow, duration, releasing) {
    live(duration, (h, t, dt, g) => {
      const at = follow?.();
      if (!at) return;
      const x = at.waistX ?? at.x, y = (at.waistY ?? at.y) - 10;
      const angle = (releasing ? 3.5 : 0) + (releasing ? 0.8 : 3.5) * t;
      const charge = releasing ? 1 : clamp((t - 0.54) / 0.4, 0, 1);
      const size = releasing ? Math.max(0, 1 - t * 1.65) : Math.min(1, 0.5 + t * 5);
      const fade = releasing ? Math.max(0, 1 - t * 1.6) : 1;
      if (size > 0.04) {
        gearWheel(g.top, x - 8, y, 31 * size, 10, angle, charge, false, fade);
        gearWheel(g.top, x + 26, y - 27 - (releasing ? 14 * t : 0), 17 * size, 6, -angle * 10 / 6, charge, true, fade);
      }
      if (!releasing && t > 0.38) {
        for (let i = 0; i < 4; i++) {
          const p = (t * 8 + i * 0.27) % 1, dx = (i - 1.8) * 9;
          g.top.moveTo(x + 13 + dx * p, y - 17 - 39 * p)
            .lineTo(x + 13 + dx * (p + 0.18), y - 27 - 44 * p)
            .stroke({ color: i % 2 ? 0xffaa3b : 0xffe595, width: 2, alpha: 1 - p });
        }
      }
      const ring = releasing ? 24 + 66 * t : 21 + t * 5;
      if (releasing || t > 0.35) g.under.ellipse(at.x, at.footY + 2, ring, ring * 0.38)
        .stroke({ color: 0x60b8f7, width: releasing ? 4 - 2*t : 2, alpha: releasing ? 1-t : 0.64 });
    });
  }

  function sendSoundWaves(follow, angle, count) {
    const at = follow?.();
    if (!at) return;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const startX = (at.waistX ?? at.x) + dx * 24, startY = (at.waistY ?? at.y) + dy * 24;
    live(1.49, (h, t, dt, g) => {
      for (let i = 0; i < count; i++) {
        const time = h.age - i * 0.105;
        if (time < 0 || time > 0.94) continue;
        const travel = time * 530, height = 11 + travel * 0.18;
        const cx = startX + dx * travel, cy = startY + dy * travel;
        const alpha = clamp((0.94 - time) * 8, 0, 1);
        for (let j = 0; j < 3; j++) {
          const a = -1.15 + j * 0.81;
          for (let k = 0; k <= 6; k++) {
            const phase = a + k * 0.11;
            const forward = height * 0.4 * Math.cos(phase), side = height * Math.sin(phase);
            const x = cx + dx * forward - dy * side, y = cy + dy * forward + dx * side;
            if (!k) g.top.moveTo(x,y);
            else g.top.lineTo(x,y);
          }
        }
        g.top.stroke({color: 0x344553, width: 3, alpha});
        for (let j = 0; j < 3; j++) {
          const a = -0.98 + j * 0.81;
          const ex = cx + dx * height * 0.4 * Math.cos(a) - dy * height * Math.sin(a);
          const ey = cy + dy * height * 0.4 * Math.cos(a) + dx * height * Math.sin(a);
          g.top.moveTo(ex + dx,ey + dy).lineTo(ex + dx - dy * height * 0.21,ey + dy + dx * height * 0.21);
        }
        g.top.stroke({color: 0xeaf4f9, width: 1.7, alpha});
      }
    });
  }

  function crossCut(x, y, groundY, angle) {
    const direction = Math.cos(angle) < 0 ? -1 : 1;
    live(0.48, (h,t,dt,g) => {
      const alpha = 1-t, size = 22 + 5 * Math.min(1,t*5);
      for (const slant of [-1,1]) {
        const w = slant * size * direction;
        g.top.poly([x-w,y-size,x+4,y-4,x+w,y+size,x-4,y+3])
          .fill({color:t < 0.46 ? 0xf6fcff : 0xc2d0db,alpha})
          .stroke({color:0x63778a,width:1.6,alpha});
      }
      g.under.ellipse(x,groundY+3,22+34*t,7+12*t).stroke({color:0xa8b2bb,width:2,alpha});
    });
  }

  function drawJaws(g, x, y, opening, crush, alpha, angle) {
    if (jawParts(g,x,y,angle,opening,crush?1.54:.94,alpha)) return;
    const w = crush ? 43 : 19, n = crush ? 7 : 4;
    if (crush) {
      // The interior follows the lips. Leave the corners and the caster clear of the mask.
      g.top.poly([x-w*0.8,y-opening,x+w*0.78,y-opening,x+w*0.90,y-opening*0.4,
        x+w*0.77,y+opening,x-w*0.76,y+opening,x-w*0.89,y+opening*0.36])
        .fill({color:0x260e29,alpha:alpha*0.94});
    }
    for (const side of [-1, 1]) {
      const edge = y + side * opening, lip = crush ? 12 : 6;
      g.top.poly([x-w,edge, x-w*0.76,edge+side*lip, x-w*0.12,edge+side*(lip+4),
        x+w*0.59,edge+side*lip, x+w,edge+side*3, x+w*0.74,edge-side*2, x-w*0.7,edge-side*2])
        .fill({ color: crush ? 0xb53945 : 0x753290, alpha }).stroke({ color: 0x301037, width: 2, alpha });
      g.top.moveTo(x-w*0.82,edge+side*4).lineTo(x-w*0.14,edge+side*(lip-1)).lineTo(x+w*0.66,edge+side*5)
        .stroke({ color: crush ? 0xff866a : 0xd088fa, width: 3, alpha });
      for (let i = 0; i < n; i++) {
        const tooth = x + w * (-0.75 + 1.5*i/(n-1)), depth = (crush ? 15 : 8) - (i % 2)*3;
        g.top.poly([tooth-3,edge, tooth+3,edge, tooth-1,edge-side*depth])
          .fill({ color: crush ? 0x9fdf56 : 0xffdbf2, alpha });
      }
    }
  }

  // A crystal's lit face, shadow face and ridge share their tip even as it drops or grows.
  function iceShard(g, x, y, w, h, lean, alpha) {
    if (sharedInk?.shard(g, x, y, h, lean, alpha)) return;
    g.poly([x-w,y-h*0.20,x+lean,y-h,x+2,y,x-w,y-h*0.20]).fill({ color: 0x78c7fb, alpha });
    g.poly([x+2,y,x+lean,y-h,x+w,y-h*0.27]).fill({ color: 0x3778bd, alpha });
    g.moveTo(x-w,y-h*0.20).lineTo(x+lean,y-h).lineTo(x+2,y)
      .stroke({ width: 1.6, color: 0xe5fcff, alpha });
  }
  function iceMist(g,x,y,w,alpha) {
    g.ellipse(x,y,w,w*0.21).fill({color:0xc0e5f5,alpha});
    g.ellipse(x+w*0.23,y-3,w*0.65,w*0.14).fill({color:0xe2f6fc,alpha});
  }
  function star(g,x,y,r,alpha) {
    if (sharedInk?.star(g, x, y, r, 0xf1fcff, alpha)) return;
    g.moveTo(x-r,y).lineTo(x+r,y).moveTo(x,y-r*1.35).lineTo(x,y+r*1.35)
      .stroke({color:0xf1fcff,width:2,alpha});
  }
  function iceDart(g,x,y,angle,length,width,alpha) {
    if (sharedInk?.dart(g, x, y, angle, length, alpha)) return;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const tail=[x-dx*length,y-dy*length], tip=[x+dx*length,y+dy*length];
    const left=[x-dy*width,y+dx*width],right=[x+dy*width,y-dx*width];
    g.poly([...tail,...left,...tip,...right]).fill({color:0x63b7eb,alpha})
      .stroke({color:0x27649c,width:2.5,alpha});
    g.poly([...tail,...right,...tip]).fill({color:0xd9f8ff,alpha});
    g.moveTo(...tail).lineTo(...tip).stroke({color:0xf2fdff,width:1.6,alpha});
  }
  function axelBlade(g, x, floor, direction, size, sweep, alpha) {
    const width = size * 0.77, centerY = floor - size * 0.27;
    function ribbon(outer, thickness, color) {
      const edge = [], inner = [];
      for (let k = 0; k <= 20; k++) {
        const t = k / 20, angle = -2.15 + 2.64 * sweep * t;
        const inset = thickness * Math.sin(Math.PI * t * 0.75);
        edge.push(x + direction * width * outer * Math.cos(angle), centerY + size * outer * Math.sin(angle));
        inner.unshift(x + direction * width * (outer - inset) * Math.cos(angle), centerY + size * (outer - inset) * Math.sin(angle));
      }
      g.poly([...edge, ...inner]).fill({color, alpha});
    }
    ribbon(1, 0.28, 0x204e78);
    ribbon(0.97, 0.20, 0x7bc9f0);
    ribbon(0.92, 0.10, 0xf1fcff);
    ribbon(0.78, 0.055, 0xb2edff);
  }
  function axelSpark(g, x, y, radius, alpha) {
    const points = [], core = [];
    for (let j = 0; j < 16; j++) {
      const angle = j * Math.PI / 8;
      const length = j % 2 ? 0.19 : j % 4 ? 0.68 : 1;
      points.push(x + Math.cos(angle) * radius * length, y + Math.sin(angle) * radius * length);
      core.push(x + Math.cos(angle) * radius * length * 0.69, y + Math.sin(angle) * radius * length * 0.69);
    }
    g.poly(points).fill({color:0x82d2f6, alpha}).stroke({color:0x437ca9, width:2, alpha});
    g.poly(core).fill({color:0xf7ffff, alpha});
  }
  function electricCorona(g,x,y,rx,ry,count,age,alpha,color,core) {
    for (let j=0;j<count;j++) {
      const a=j*TAU/count+Math.sin(j*1.7)*0.17, dx=Math.cos(a)*rx,dy=Math.sin(a)*ry;
      const phase=j*2.1+Math.floor(age*18);
      electricBranch(g,x+dx*0.20,y+dy*0.20,x+dx,y+dy,phase,6,color,5,alpha);
      electricBranch(g,x+dx*0.20,y+dy*0.20,x+dx,y+dy,phase,6,core,2.0,alpha);
      electricBranch(g,x+dx*0.54,y+dy*0.54,x+dx*0.82-dy*0.21,y+dy*0.82+dx*0.21,phase+2,4,color,2.2,alpha);
    }
  }
  // Both jaws share a hinge. Their tips close along the actual approach vector.
  function chargedJaws(layer, x, y, angle, gap, alpha) {
    const jaw = pixelBrush(layer, { x, y }, angle, 1.46);
    for (const side of [-1, 1]) {
      jaw.poly([-22,side*2,-16,side*(gap+6),1,side*(gap+8),20,side*(gap+3),
        24,side*gap,8,side*(gap+2),-11,side*gap,-19,side],0xb47525,alpha);
      jaw.poly([-18,side*3,-12,side*(gap+2),6,side*(gap+5),20,side*(gap+2),
        4,side*(gap+2),-12,side*(gap-1)],0xffdb63,alpha);
      for (let i=0; i<4; i++) {
        const root=-10+8*i, size=i===3?10:6;
        jaw.poly([root,side*(gap+1),root+5,side*gap,root+3,side*(gap-size)],0xfff7c8,alpha);
      }
    }
  }

  function footDust(follow, angle) {
    const at=follow?.();
    if (!at) return;
    const origin={x:at.x-13*Math.cos(angle), y:at.footY-4*Math.sin(angle)};
    live(0.36,(h,t,dt,g)=>pixelDust(pixelBrush(g.under,origin,0,0.88),t,4));
  }

  // The existing pixel scripts still own the silhouettes, timing and fallback.
  // These highlights share the contact atlas with Plasma Fists and Thunder Cage.
  function arcPart(g, clip, phase, x, y, rotation, scale, alpha, layer = "top") {
    if (alpha <= 0) return false;
    return g.part?.("arc-contact", clip, phase, x, y, { rotation, scale, alpha, layer });
  }
  function arcContact(x, y, angle, scale, duration) {
    live(duration, (h,t,dt,g) => {
      if (!arcPart(g, "contact-splinters", t, x, y, angle, scale, 1-t*t)) {
        contactCrown(g.top, x, y, 23*scale, angle, h.age, 1-t*t);
      }
    });
  }

  // Both rushes leave their ground traces where the fighter actually passed.
  function chargedRush(wild) {
    const hot=wild?0xf9c533:0xffe67c, light=wild?0xffe879:0xffffdb;
    return {
      cast({windup,follow}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.(); if(!at)return;
          const beat=(1-Math.cos(t*Math.PI*5))*0.5;
          const r=(wild?44:58)+(wild?32:46)*beat;
          const closing=clamp((t-0.83)/0.17,0,1);
          const inner=(r*0.83-16*beat)*(1-0.74*closing);
          if (wild) {
            g.under.ellipse(at.x,at.footY,r,r*0.36).stroke({color:hot,width:4,alpha:0.72+0.26*beat});
            electricCorona(g.top,at.waistX??at.x,at.waistY??at.y,14+31*t,16+34*t,6,h.age,0.18+0.8*t,hot,light);
          } else {
            voltRing(g.under,at.x,at.footY,r,r*0.36,0.72+0.26*beat);
            voltRing(g.under,at.x,at.footY,inner,inner*0.34,0.88);
            voltAura(g.top,at.waistX??at.x,at.waistY??at.y,t,h.age);
          }
        });
      },
      release({follow,angle}) {
        const marks=[];
        if(wild)footDust(follow,angle);
        live(1.90,(h,t,dt,g)=>{
          const at=h.age<0.6 && follow?.();
          if(at) {
            const last=marks.at(-1);
            if(!last || (!wild && Math.hypot(at.x-last.x,at.footY-last.y)>17))marks.push({x:at.x,y:at.footY});
            const x=at.waistX??at.x, y=at.waistY??at.y;
            if(wild) {
              const bend=Math.sin(h.age*26);
              const b=pixelBrush(g.top,{x,y:y+4*bend},angle+bend*0.10,1.64);
              const k=Math.floor(h.age*25)%3;
              for (const [offset,color] of [[4,0xad7525],[1,hot],[-2,light]]) {
                b.poly([-40,offset,-22,offset-7-k,-9,offset-2,2,offset-6,20,offset-2,32,offset-3,
                  20,offset+3,4,offset+1,-8,offset+6,-23,offset-1],color);
              }
              b.poly([20,-6,40,-6,43,-8,24,-8],0xfffbd9);
              b.poly([-29,5,-13,7,-3,0,6,4,17,1,7,7,-3,4,-13,10],0xffed84);
            } else {
              voltRush(g.top,x,y,angle,h.age);
            }
          }
          const alpha=Math.min(0.8,(1-t)*5);
          for(const [i,m] of marks.entries()){
            g.under.rect(m.x-2,m.y+i%2,8+i%3,4).fill({color:0x49372a,alpha});
            if(wild)g.under.rect(m.x-6,m.y+4,3,2).fill({color:0x50463c,alpha});
            else if(h.age<0.38){
              const rise=Math.round(h.age*10)*3;
              const mx=Math.round(m.x/3)*3,my=Math.round(m.y/3)*3;
              g.under.rect(mx-6,my-rise,9,6).rect(mx-3,my-rise-3,6,3).fill({color:0x977c58,alpha:.64});
              g.under.rect(mx-6,my-rise,6,3).fill({color:0xd6b87c,alpha:.78});
            }
          }
        });
        return true;
      },
      hit({x,y,groundY}) {
        live(1.90,(h,t,dt,g)=>{
          const age=h.age, ball=wild?0.48:0.40;
          const fade=clamp((1-t)*7,0,0.94);
          if(!wild)voltScorch(g.under,x,groundY,fade);
          if(!wild && age<ball)voltImpact(g.top,x,y,age);
          if (!wild && age < .23) arcPart(g,"contact-splinters",age/.23,x,y,0,1.52,1-age/.23);
          if(wild && age<ball){
            const reach=91*(0.79+0.21*Math.sin(age*Math.PI/ball));
            const cy=groundY-31;
            for(let j=0;j<6;j++){
              const a=j*TAU/6+0.28;
              const dx=Math.cos(a)*reach, dy=Math.sin(a)*62;
              const phase=j*1.7+Math.floor(age*19);
              for(const [color,width] of [[hot,7],[light,3]]) {
                electricBranch(g.top,x+dx*0.15,cy+dy*0.15,x+dx,cy+dy,phase,13,color,width,0.94);
                electricBranch(g.top,x+dx*.55,cy+dy*.55,x+dx*.86-dy*.3,cy+dy*.86+dx*.2,phase+1,6,color,width*.64,0.92);
              }
            }
          }
          if(age>ball-0.08 && age<ball+0.40){
            const f=(age-ball+0.08)/0.48;
            for(let j=0;j<(wild?3:1);j++){
              const r=(34+106*f)*(1-j*0.22);
              if(wild)g.under.ellipse(x,groundY,r,r*0.38).stroke({color:j===2?0x93b8d8:hot,width:5-2*f,alpha:Math.min(1,(1-f)*2)});
              else voltRing(g.under,x,groundY,r,r*.38,Math.min(1,(1-f)*2));
            }
          }
          if(wild)pixelFracture(pixelBrush(g.under,{x,y:groundY},0,1.25),t,33);
        });
      }
    };
  }

  function heldCurrent() {
    return ({followStart,followEnd,durationSec}) => {
      const tail=.08;
      let lastStart=null, lastEnd=null;
      live(durationSec+tail,(h,t,dt,g)=>{
        if (h.age<=durationSec) {
          const end=followEnd(), start=end && followStart(end);
          if (start) { lastStart={x:start.x,y:start.y}; lastEnd={x:end.x,y:end.y}; }
        }
        if (!lastStart) return;
        const spent=clamp((h.age-durationSec)/tail,0,1);
        const x=lastStart.x+(lastEnd.x-lastStart.x)*spent, y=lastStart.y+(lastEnd.y-lastStart.y)*spent;
        const dx=lastEnd.x-x, dy=lastEnd.y-y, length=Math.hypot(dx,dy);
        if (length<2) return;
        const c=dx/length, s=dy/length, tick=Math.floor(h.age*24), bend=12*Math.min(1,length/80);
        arcPart(g,"split-core",(h.age*5)%1,x,y,Math.atan2(dy,dx),1.12,1-spent);
        arcPart(g,"coil-wake",(h.age*4)%1,x+dx*.62,y+dy*.62,Math.atan2(dy,dx),Math.min(1.45,length/55),.86*(1-spent));
        for(const side of [-1,1]){
          const weave=bend*side*Math.cos(h.age*23);
          const mx=x+dx*.53-s*weave, my=y+dy*.53+c*weave;
          const color=side<0?0xffc249:0x78cce9;
          electricBranch(g.top,x,y,mx,my,tick+side,bend*.65,color,6,.96);
          electricBranch(g.top,mx,my,lastEnd.x,lastEnd.y,tick+side,bend*.55,color,5,.96);
        }
        electricBranch(g.top,x,y,lastEnd.x,lastEnd.y,tick,bend*.52,0xfff3a1,3,1);
        electricBranch(g.top,x,y,lastEnd.x,lastEnd.y,tick,bend*.52,0xf2fff4,2,1);
      });
      return true;
    };
  }

  const electricPerformances = {
    voltTackle: chargedRush(false),
    wildCharge: {
      cast: chargedRush(true).cast,
      beam: heldCurrent(),
      hit({x,y,angle=0,final}) {
        arcContact(x,y,angle,final ? 1.42 : .73,final ? .26 : .09);
      }
    },
    thunderWave: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();
          if(!at) return;
          g.under.ellipse(at.x,at.footY,48-15*t,17-5*t).stroke({color:0xfff5cf,width:2,alpha:0.85});
          electricCorona(g.top,at.waistX??at.x,at.waistY??at.y,12,16,4,h.age,t,0xf1c34e,0xfffab2);
        });
      },
      release({follow,foe}) {
        if (follow) return;
        const placed=foe?.();
        if (!placed) return;
        const {x,y}=placed, span=placed.radius ?? 62;
        live(placed.delay ?? .72,(h,t,dt,g)=>{
          const scale=.7+.3*t;
          fieldRing(g.under,x,y,span*scale,span*.42*scale,h.age,.80+.20*t,0x8ed8f9);
          for(const side of [-1,1]) netPulse(g.under,x+side*span*.34,y,side*.27,h.age,.92+t*.33,.78+t*.22);
          for (const side of [-1,1]) {
            arcPart(g,"split-core",t,x+side*span*.34,y,side*.27,1.58,.88+.12*t,"under");
            // Keep the posts over the placed net, even while a trapped body is lifted.
            const post = x+side*span*.62;
            const rise = 22+46*t;
            electricBranch(g.under,post,y,post-side*9,y-rise,h.age*24,5,0x94e2ff,4,.55+t*.4);
            arcPart(g,"charge-flecks",t,post-side*9,y-rise,side*.4,1.22,.78+t*.22,"under");
          }
        });
      },
      area({x,y,radius}) {
        live(.45,(h,t,dt,g)=>{
          const alpha=1-t*t;
          for(let j=-1;j<=1;j++) netPulse(g.under,x,y+j*radius*.16,j*.17,h.age,1.28,alpha);
          fieldRing(g.under,x,y,radius*(.7+.3*t),radius*(.29+.13*t),h.age,alpha);
          arcPart(g,"contact-splinters",t,x,y,0,2.14,alpha,"under");
        });
        return true;
      },
      projectile({follow,life}) {
        const marks=[];
        live(1.90,(h,t,dt,g)=>{
          const at=h.age<life && follow?.();
          if(at) {
            const x=at.x, y=at.footY;
            const last=marks.at(-1);
            if(!last || Math.hypot(x-last.x,y-last.y)>18) marks.push({x,y});
            const tick=Math.floor(h.age*22);
            const height=9+(tick%3)*4;
            const b=pixelBrush(g.top,{x,y:y-9},at.angle,1.52);
            b.poly([-14,0,-9,-4,-13,-height,0,-6,7,-height-3,5,-3,15,-7,12,1,6,2,2,height-2,-1,3,-10,6],0xfcdb65);
            b.poly([-15,0,-10,-4,-5,-3,-2,-9,2,-6,4,-3,10,-5,15,0,8,3,3,3,0,8,-4,4,-11,5],0xd6a442);
            b.poly([-10,0,-4,-2,0,-6,3,-2,10,0,2,2,-1,5,-4,2],0xffef94);
            b.poly([-10,-1,-3,-3,-6,-height+2,2,-4,5,-height,4,0,9,-2,4,2,1,height-4,0,2,-5,3],0xfffee6);
          }
          for(const [i,m] of marks.entries()) {
            const alpha=clamp((1.90-h.age)*4,0,0.88);
            if(alpha)g.under.rect(m.x-3,m.y+((i*7)%5)-2,5+(i*3)%7,2+i%3).fill({color:0x4f3e30,alpha});
          }
        });
      },
      hit({x,y}) {
        live(0.26,(h,t,dt,g)=>electricCorona(g.top,x,y,24,20,6,h.age,1-t,0xe3b142,0xfff8c8));
      }
    },
    thunderbolt: {
      // Owner 2026-12-23: pure sky-summoned Thunderbolt with no redundant horizontal electric sword:
      // 1) Cast: golden electric ground ring + body crackle + vertical conduction pillar into the sky.
      // 2) Flight: ZERO horizontal electric sword! Overhead storm cloud spark + ground target ring gliding to target.
      // 3) Hit: dramatic 3-layer pixel forkStrike crashing from storm cloud straight down + double electric shock rings.
      projectile({follow,life}) {
        live(life,(h,t,dt,g)=>{
          const p=follow();
          if (!p) {h.age=h.life;return;}
          const x=p.x, y=p.y, fy=(p.footY ?? y + 24) + 2;
          const fade = Math.min(1, h.age * 10);
          // Ground lock-on electric ring tracking smoothly beneath the gathering storm
          fieldRing(g.under ?? g.top, x, fy, 24 + 4 * Math.sin(h.age * 28), 10 + 2 * Math.sin(h.age * 28), h.age, 0.88 * fade, 0xffd838);
          // Overhead storm cloud & crackling pre-strike sky arc (clearly readable from above, NO horizontal sword!)
          stormCloud(g.top, x, fy - 118, h.age, 0.86 * fade);
          contactCrown(g.top, x, fy - 106, 16, 0, h.age, 0.9 * fade);
          electricBranch(g.top, x, fy - 112, x + Math.sin(h.age * 36) * 8, fy - 70, Math.floor(h.age * 26), 6, 0xfff49a, 3, 0.92 * fade);
        });
      },
      hit({x,y,groundY=y,angle=0}) {
        arcContact(x,y,angle,1.5,.28);
        live(0.54,(h,t,dt,g)=>{
          const fade = 1 - t;
          const fy = groundY + 2;
          if (h.age < 0.34) {
            const bf = 1 - h.age / 0.34;
            stormCloud(g.top, x, fy - 144, h.age, Math.min(1, bf * 1.4));
            forkStrike(g.top, x, fy, 152, h.age, bf, 1.48 - 0.35 * (1 - bf));
            contactCrown(g.top, x, y - 6, 46 * (0.8 + 0.35 * (1 - bf)), 0, h.age, bf);
            brush.burst(g.add ?? g.top, x, y - 6, 38 * (0.75 + 0.45 * (1 - bf)), 9, 0xffdc34, 0xffffff, 0.95 * bf, h.seed);
          }
          fieldRing(g.under ?? g.top, x, fy, 22 + 64 * t, 9 + 26 * t, h.age, 0.92 * fade, 0xffd62e);
          brush.ring(g.under ?? g.top, x, fy, 16 + 52 * t, 0xffd62e, 0xfffff2, 0.85 * fade, 6 - 3 * t);
          if (h.age > 0.06 && h.age < 0.46) {
            for (let i = 0; i < 6; i++) {
              const ang = (i / 6) * TAU + h.seed;
              const r = 18 + t * 56;
              sharedInk?.star(g.top, x + Math.cos(ang) * r, fy - 8 + Math.sin(ang) * r * 0.45, 5.2 * fade, i % 2 ? 0xffffff : 0xffdc34, 0.92 * fade);
            }
          }
        });
      },
      cast({follow,windup}) {
        live(Math.max(0.20, windup),(h,t,dt,g)=>{
          const at=follow?.();
          if (!at) return;
          const x=at.waistX??at.x, y=at.waistY??at.y, fy=(at.footY ?? y + 24) + 2;
          fieldRing(g.under ?? g.top, at.x, fy, 44 * (1.1 - 0.32 * t), 18 * (1.1 - 0.32 * t), h.age, 0.84 * Math.min(1, t * 3), 0xffd62e);
          electricCorona(g.top,x,y,18,16,6,h.age,t*0.95,0xffc834,0xfff6b8);
          if (t>0.36) {
            const p = Math.min(1, (t - 0.36) / 0.45);
            electricBranch(g.top,x,y-190*p,x,y,Math.floor(h.age*20),6,0xffdc5a,6,0.95);
            electricBranch(g.add ?? g.top,x,y-190*p,x,y,Math.floor(h.age*20),4,0xfffff0,2.5,0.98);
          }
        });
      },
    },
    thunderFang: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();
          if(!at)return;
          const origin={x:at.waistX??at.x,y:(at.waistY??at.y)+7};
          const b=pixelBrush(g.top,origin,angle);
          for(let i=0;i<6;i++){
            const back=-17-i*5-5*t, lift=Math.sin(t*8+i)*3;
            b.poly([back-7,lift,back-4,lift-5,back+4,lift-6,back+8,lift,back+2,lift+5,back-5,lift+4],0xd9a239,t*(0.52-i*0.045));
          }
        });
      },
      release({follow,foe,angle}) {
        const trail=[];
        live(0.53,(h,t,dt,g)=>{
          const at=follow?.(), target=foe?.();
          if(at && h.age<0.24){
            const x=(at.waistX??at.x)-Math.cos(angle)*18;
            const y=(at.waistY??at.y)-Math.sin(angle)*12+4;
            const previous=trail.at(-1);
            if(!previous || Math.hypot(x-previous.x,y-previous.y)>5)trail.push({x,y,born:h.age});
          }
          for(let i=0;i<trail.length;i++){
            const a=h.age-trail[i].born, opacity=clamp(1-a/0.33,0,1);
            if(!opacity)continue;
            const b=pixelBrush(g.top,trail[i],angle);
            const end=trail[i+1];
            if(end){
              const phase=i*2;
              electricBranch(g.top,trail[i].x,trail[i].y+5,end.x,end.y+6,phase,5,0xffdc72,3,0.88*opacity);
            }
            for(let j=0;j<3;j++){
              const dx=-5-j*7-a*16,dy=4*Math.sin(i*2.3+j)+a*21;
              const r=9-j+a*9;
              b.poly([dx-r,dy,dx-r*.65,dy-r*.7,dx+r*.30,dy-r*.8,dx+r,dy-r*.2,dx+r*.8,dy+r*.4,dx,dy+r*.65,dx-r*.8,dy+r*.4],
                j===0?0xf3ca63:0xc89636,opacity*(0.56-j*.09));
              b.poly([dx-r-7,dy+4,dx-r-2,dy+1,dx-r,dy+4,dx-r-4,dy+6],0xdaa549,opacity*.86);
            }
          }
          if (!at || !target || Math.hypot(at.x-target.x,at.footY-target.footY)>108) return;
          const mx=(at.waistX??at.x)+Math.cos(angle)*20, my=(at.waistY??at.y)-4;
          if (!jawParts(g,(mx+target.x)*0.5,(my+target.y)*0.5,angle,18,1.15,Math.min(1,h.age*18),'arc',h.age)) chargedJaws(g.top,(mx+target.x)*0.5,(my+target.y)*0.5,angle,18,Math.min(1,h.age*18));
        });
        return true;
      },
      hit({x,y,groundY,angle}) {
        const c=Math.cos(angle), s=Math.sin(angle);
        const arcs=[
          [[0,0],[-20,4],[-34,-8],[-51,7],[-72,16],[-85,11],[-117,17]],
          [[-20,4],[-32,16],[-49,27],[-69,24],[-86,17]],
          [[-49,27],[-57,37],[-77,41],[-89,34]],
          [[0,0],[16,7],[33,-12],[49,4],[61,-6],[84,14],[115,5]],
          [[16,7],[31,19],[50,14],[55,35],[63,40]],
          [[49,4],[58,-19],[82,-14],[91,-25]]
        ];
        live(1.9,(h,t,dt,g)=>{
          const age=h.age, glow=clamp((0.74-age)/0.20,0,1);
          const ground=pixelBrush(g.under,{x,y:groundY},angle);
          for(let j=0;j<arcs.length;j++){
            const points=arcs[j];
            const length=clamp((age-(j%3)*0.04)/0.19,0,1)*(points.length-1);
            for(let i=1;i<points.length;i++){
              const k=clamp(length-i+1,0,1);
              if(!k)break;
              const [sx,sy]=points[i-1], [ex,ey]=points[i];
              const ax=sx+(ex-sx)*k, ay=sy+(ey-sy)*k;
              ground.poly([sx,sy-2,ax,ay-2,ax,ay+3,sx,sy+3],0x42352b,clamp((1-t)*5,0,0.94));
              if(glow){
                ground.poly([sx,sy-4,ax,ay-3,ax,ay+2,sx,sy+2],0xf7bb3c,glow);
                ground.poly([sx,sy-2,ax,ay-2,ax,ay,sx,sy],0xffffbf,glow);
              }
            }
          }
          if(!glow)return;
          const by=y-6;
          for(const [dx,dy] of [[-43,9],[36,-5],[26,24],[-29,29]]){
            const ex=x+dx*c-dy*s, ey=groundY+dx*s+dy*c;
            const phase=Math.floor(age*16)+dx;
            electricBranch(g.top,x,by,ex,ey,phase,9,0xf8bf39,6,glow);
            electricBranch(g.top,x,by,ex,ey,phase,9,0xfffee0,2.5,glow);
          }
          const bite=pixelBrush(g.top,{x,y:by},angle);
          const f=0.77+0.23*Math.cos(age*28);
          bite.poly([-16,-3,-4,-5,0,-21,4,-7,14,-12,9,-3,20,0,6,3,3,17,-1,6,-12,9,-7,2],0xfff6a4,glow*f);
          bite.poly([-10,0,-2,-3,1,-13,3,-2,11,-4,6,0,10,3,2,2,0,9,-2,3],0xffffec,glow);
          if (!jawParts(g,x,by,angle,5+8*(1-clamp(age/.11,0,1))+2*f,1.15,glow,'arc',h.age)) chargedJaws(g.top,x,by,angle,5+8*(1-clamp(age/.11,0,1))+2*f,glow);
        });
      }
    },
    thunderPunch: {
      cast({follow,windup,angle}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();
          if(!at)return;
          const x=(at.waistX??at.x)+Math.cos(angle)*(11+5*t);
          const y=(at.waistY??at.y)+1+Math.sin(angle)*9;
          const r=3+t*5;
          arcPart(g,"charge-flecks",t,x,y,angle,1.15,t);
          knuckle(g.top,x,y,angle,.45+r*.12,1);
        });
      },
      release({follow,angle}) { footDust(follow,angle); return true; },
      hit({x,y,groundY,angle=0,hitIndex=0}) {
        const followUp=hitIndex===1, strike=angle+(followUp?-.38:.24), time=followUp ? .27 : .14;
        live(time,(h,t,dt,g)=>{
          const alpha=1-t*t, reach=(1-t)*(followUp?18:12);
          arcPart(g,"knuckle-cuff",t,x,y,strike,followUp ? 1.65 : 1.12,alpha);
          knuckle(g.top,x-Math.cos(strike)*reach,y-Math.sin(strike)*reach,strike,(followUp?1.75:1.15)*(1-t*.3),alpha);
          if (followUp) {
            forkStrike(g.top,x,y,79*(1-.24*t),h.age,alpha,.85);
            contactCrown(g.top,x,y,37,strike,h.age,alpha);
          } else {
            electricBranch(g.top,x-Math.cos(strike)*25,y-Math.sin(strike)*25,x,y,h.age*18,4,0xffdf7c,5,alpha);
          }
        });
        if(followUp) live(.34,(h,t,dt,g)=>fieldRing(g.under,x,groundY,12+28*t,4+10*t,h.age,(1-t)*.7));
      }
    },
    spark: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.(); if(!at)return;
          const bx=at.waistX??at.x,by=at.waistY??at.y;
          const swell=Math.sin(t*Math.PI*0.6);
          g.add.ellipse(bx,by,15+24*swell,13+23*swell).fill({color:0xd2ef43,alpha:0.29*swell});
          electricCorona(g.top,bx,by,18+15*t,16+15*t,5,h.age,0.75*t,0xd1e936,0xffffa6);
          for(let j=0;j<5;j++){
            const a=j*TAU/5+t*3,r=18+6*t, x=(at.waistX??at.x),y=(at.waistY??at.y);
            electricBranch(g.top,x+Math.cos(a)*r,y+Math.sin(a)*r,x+Math.cos(a+0.8)*r,y+Math.sin(a+0.8)*r,
              h.age*29+j,4,0xe8ed5a,2,t);
          }
        });
      },
      release({follow}) {
        const cells=[];
        live(1.10,(h,t,dt,g)=>{
          const at=follow?.(),last=cells.at(-1);
          if(at && h.age < 0.53 && (!last || Math.hypot(at.x-last.x,at.footY-last.y)>6))
            cells.push({x:at.x,y:at.footY,born:h.age});
          if(at && h.age<0.30 && cells.length>1){
            const bx=at.waistX??at.x,by=at.waistY??at.y;
            g.add.ellipse(bx,by,27,17).fill({color:0xdeff3f,alpha:0.30});
            arcPart(g,"coil-wake",(h.age*6)%1,bx,by,Math.atan2(at.footY-cells[0].y,at.x-cells[0].x),1.35,1-h.age/.30);
            electricCorona(g.top,bx,by,26,18,5,h.age,0.88,0xe1ed36,0xffffab);
          }
          for(let i=1;i<cells.length;i++){
            const prev=cells[i-1],p=cells[i],age=h.age-p.born;
            if(age>0.54)continue;
            const a=1-age/0.54;
            electricBranch(g.under,prev.x,prev.y-2,p.x,p.y-2,0,2,0x879b35,5,a*.78);
            electricBranch(g.top,prev.x,prev.y-10,p.x,p.y-10,i,3,0xfff88b,3,a);
          }
        });
        return true;
      },
      hit({x,y,groundY,follow}) {
        arcContact(x,y,0,1.1,.19);
        live(0.63,(h,t,dt,g)=>{
          const at=follow?.()??{x,y},radius=19+25*Math.sin(Math.min(1,t*1.4)*Math.PI/2);
          electricCorona(g.top,at.x,at.y,radius,radius*0.90,8,h.age,clamp((1-t)*2,0,1),0xe1e534,0xfeffa6);
        });
        live(5.8,(h,t,dt,g)=>{
          if(h.age<0.74){
            const p=h.age/0.74,r=23+p*72, vertices=[];
            for(let j=0;j<8;j++)vertices.push(x+Math.cos(j*TAU/8)*r,groundY+Math.sin(j*TAU/8)*r*0.41);
            g.under.poly(vertices).stroke({color:0xf5fa61,width:6*(1-p)+1.5,alpha:Math.min(1,(1-p)*2)});
          }
          for(let j=0;j<7;j++){
            const a=j*2.4;
            electricBranch(g.under,x-7,groundY,x-7+Math.cos(a)*(14+j),groundY+Math.sin(a)*9,
              j,2,0x443b3f,1.6,Math.min(0.8,(1-t)*5));
          }
        });
      }
    },
    electroBall: {
      cast({windup,follow,angle}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();
          if (!at) return;
          const size=(at.gold?28:23)*(0.17+0.83*Math.min(1,t*1.25));
          const send=clamp((t-0.82)/0.18,0,1);
          electricOrb(g, (at.waistX??at.x)+Math.cos(angle)*(-28+50*send),
            (at.waistY??at.y)-32+13*send,at.footY,size,at.gold,h.age,Math.min(1,t*9));
        });
      },
      projectile({follow,life}) {
        live(life,(h,t,dt,g)=>{
          const at=follow?.(); if(!at){h.age=h.life;return;}
          const r=at.gold?28:23, dx=Math.cos(at.angle),dy=Math.sin(at.angle);
          pixelBallTrail(g.top,at.x,at.y,dx,dy,at.gold,h.age);
          electricOrb(g,at.x,at.y,at.footY,r,at.gold,h.age,1);
          arcPart(g,"charge-flecks",(h.age*4)%1,at.x,at.y,at.angle,1.48,.87);
        });
      },
      hit({x,y,groundY,follow}) {
        const gold=Boolean(follow?.()?.gold), rim=gold?0xffbf38:0x459eec;
        live(0.61,(h,t,dt,g)=>{
          const at=follow?.()??{x,y,footY:groundY},rise=Math.min(1,h.age/0.12);
          const r=(gold?50:42)*(0.42+0.58*rise),alpha=clamp((0.61-h.age)/0.24,0,1);
          pixelBallImpact(g.top,at.x,at.y,r,gold,h.age,alpha);
          if(h.age<0.34)electricOrb(g,at.x-7,at.y+5,at.footY,r*(0.37-0.19*t),gold,h.age,alpha);
          g.under.ellipse(x,groundY,19+t*70,6+t*24).stroke({color:rim,width:4*(1-t)+1.5,alpha});
        });
        live(3.5,(h,t,dt,g)=>{
          if (h.age<1.2) for(let j=0;j<7;j++) {
            const a=j*TAU/7,hue=h.age<0.25?0xffec8c:0x76baf3;
            electricBranch(g.under,x,groundY,x+Math.cos(a)*(18+j),groundY+Math.sin(a)*9,
              j+Math.floor(h.age*16),3,hue,2.1,1-h.age/1.2);
          }
          g.under.ellipse(x+4,groundY,5,2.4).fill({color:0x483f43,alpha:Math.min(0.80,(1-t)*5)});
        });
      }
    },
    shockWave: {
      cast({follow, angle, windup}) {
        live(windup, (h,t,dt,g) => {
          const at = follow?.();
          if (!at) return;
          const shoulder = -17 + 31 * clamp((t-0.64)/0.36,0,1);
          const x = (at.waistX ?? at.x) + Math.cos(angle)*shoulder, y = (at.waistY ?? at.y) - 8;
          electricBranch(g.top,x,y,x+Math.cos(angle)*8,y-4,t*12,3,0xffed86,2.5,t);
        });
      },
      hit({x, y, caster}) {
        const at = caster?.();
        if (!at) return;
        const dx = x-at.x, dy = y-(at.waistY ?? at.y), len = Math.hypot(dx,dy) || 1;
        const sx = (at.waistX ?? at.x)+dx/len*19, sy = (at.waistY ?? at.y)+dy/len*19-4;
        live(0.27,(h,t,dt,g) => {
          const fade = clamp((1-t)/0.35,0,1), phase = Math.floor(h.age*40);
          const ex=x,ey=y;
          contactCrown(g.top,ex,ey,35+5*Math.sin(t*Math.PI),Math.atan2(dy,dx),h.age,fade);
          arcPart(g,"split-core",t,ex,ey,Math.atan2(dy,dx),1.68,fade);
          for (const side of [-1,1]) {
            const bend=5+7*Math.sin(h.age*42);
            const mx=(sx+x)*0.5-dy/len*side*bend,my=(sy+y)*0.5+dx/len*side*bend;
            for (const [color,width] of [[0xcf9a22,10],[0xffe779,7],[0xffffe8,3.6]]) {
              electricBranch(g.top,sx,sy,mx,my,phase,7,color,width,fade);
              electricBranch(g.top,mx,my,x,y,phase+1,6,color,width,fade);
            }
          }
        });
      }
    },
    thunder: {
      cast({follow, windup, angle}) {
        live(windup, (h,t,dt,g) => {
          const at = follow?.();
          if (!at) return;
          const x = (at.waistX ?? at.x) + Math.cos(angle) * 14, y = (at.waistY ?? at.y) - 15;
          electricBranch(g.top, x, y, x + 8, y - 14, h.age * 45, 4, 0xffef8a, 2.2, Math.min(1,t*6));
        });
      },
      hit({x,y}) { arcContact(x,y,Math.PI/2,1.68,.25); },
      area({x,y}) {
        live(.51,(h,t,dt,g)=>{
          const alpha=1-t*t;
          forkStrike(g.top,x,y,145,h.age,alpha,1.42-.64*t);
          contactCrown(g.top,x,y-8,48,0,h.age,alpha);
          fieldRing(g.under,x,y,28+65*t,9+25*t,h.age,alpha);
        });
        return true;
      },
      release({foe, follow}) {
        // The placement callback supplies the real fixed zone. The cast release has a moving body follower.
        if (follow) return true;
        const at = foe?.();
        if (!at) return true;
        const x = at.x, ground = at.footY, top = ground - 145;
        live(1.20, (h,t,dt,g) => {
          const age = h.age, opacity = clamp(age / 0.16, 0, 1) * clamp((0.94-age) / 0.18, 0, 1);
          stormCloud(g.top,x,top,h.age,opacity);
          arcPart(g,"charge-flecks",age/1.2,x,top,0,1.6,opacity);
          if(age<0.55){
            const pulse=(0.5+0.5*Math.sin(age*34))*clamp(age/0.42,0,1);
            g.add.ellipse(x,top,31,10).fill({color:0xffdfae,alpha:0.31*pulse});
            electricBranch(g.top,x-17,top+3,x+19,top-4,age*37,4,0xffedaf,3,0.85*pulse);
          }
          if (age < 0.55) {
            const side = Math.floor(age * 12) % 3 - 1;
            electricBranch(g.top, x + side*11, top+2, x+side*20, top+22, age*72,5,0xffe787,2.3,opacity);
            return;
          }
          // Keep the charged cloud anchored while the simulation delivers ZONE_BURST.
          contactCrown(g.top,x,top+3,11,0,h.age,opacity*.75);
        });
        live(8.8, (h,t,dt,g) => {
          if (h.age < 0.56) return;
          const alpha = Math.min(0.91,(1-t)*8);
          g.under.poly([x-32,ground+6,x-24,ground-1,x-6,ground-6,x+4,ground-5,x-7,ground+1,x-17,ground+5])
            .fill({color:0x30262b,alpha});
        });
        return true;
      }
    },
    discharge: {
      cast({follow, windup}) {
        live(windup, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) return;
          const x = at.waistX ?? at.x, y = at.waistY ?? at.y;
          const r = t < 0.73 ? 12 + 25 * t / 0.73 : 37 - (t - 0.73) / 0.27 * 30;
          for (let j = 0; j < 7; j++) {
            const a = j * TAU / 7 + h.age * 3;
            electricBranch(g.top, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72,
              x + Math.cos(a + 0.62) * r, y + Math.sin(a + 0.62) * r * 0.72,
              h.age * 24 + j, 3, t < 0.82 ? 0xffef7a : 0x926b32, 2.5, 0.94);
          }
        });
      },
      release({follow}) {
        const at = follow?.();
        if (!at) return;
        const x = at.x, y = at.footY;
        live(0.46, (h, t, dt, g) => {
          fieldRing(g.under,x,y,116*Math.min(1,.12+t*6),52*Math.min(1,.12+t*6),h.age,Math.min(1,(1-t)*2));
          arcPart(g,"charge-flecks",t,x,y-18,0,2.15,1-t);
          for (let j = 0; j < 10; j++) {
            const a = j * TAU / 10 + 0.14 * Math.cos(j * 4), r = (93 + (j % 4) * 11) * Math.min(1, 0.16 + t * 7);
            const dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.49;
            const color = t < 0.5 ? 0xffdd36 : 0xf18a25, alpha = Math.min(1, (1 - t) * 3);
            electricBranch(g.top, x, y - 18, x + dx, y + dy, j + Math.floor(h.age * 24), 8, color, 4.5, alpha);
            electricBranch(g.top, x + dx * 0.44, y - 10 + dy * 0.44, x + dx * 0.83 - dy * 0.33,
              y + dy * 0.88 + dx * 0.10, j, 4, color, 2.4, alpha);
          }
        });
        live(5.8, (h, t, dt, g) => {
          if (h.age < 0.25) return;
          if (h.age < 1.15) for (let j = 0; j < 10; j++) {
            const a = j * TAU / 10 + 0.14 * Math.cos(j * 4), r = 93 + (j % 4) * 11;
            electricBranch(g.under, x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.49, j, 5,
              0x394454, 1.9, Math.min(0.7, 1.15 - h.age));
          }
          const alpha = Math.min(0.68, (1 - t) * 8);
          g.under.ellipse(x, y, 10, 4).fill({color: 0x4e4141, alpha});
          for (let j = 0; j < 7; j++) g.under.ellipse(x + Math.cos(j * 2.4) * (14 + j * 2),
            y + Math.sin(j * 2.4) * 11, 2.2, 1.4).fill({color: 0x41404a, alpha});
        });
        return true;
      },
      hit({x, y, caster}) {
        arcContact(x,y,0,1.28,.2);
        const at = caster?.();
        if (!at) return;
        live(0.31, (h, t, dt, g) => {
          const sx = at.waistX ?? at.x, sy = at.waistY ?? at.y;
          const phase = Math.floor(h.age * 26);
          electricBranch(g.top, sx, sy, x, y, phase, 13, 0xf4b023, 7, 1 - t);
          electricBranch(g.top, sx, sy, x, y, phase, 13, 0xffffbb, 2.5, 1 - t);
        });
      }
    },
    magnetRise: {
      cast({follow, windup}) {
        live(windup, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) return;
          for (const side of [-1, 1]) {
            const x = at.x + side * 10, y = at.footY;
            magnetPole(g.top,x+side*4,y-7-t*4,side,h.age,.64+.27*t,.58+.4*t);
          }
        });
      },
      release({follow}) {
        live(0.68, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) return;
          const alpha = Math.sin(Math.PI * t);
          fieldRing(g.under,at.x,at.footY,32+22*t,12+8*t,h.age,alpha*.82,0x79caf6);
          fieldRing(g.under,at.x,at.footY-10-19*t,24+18*t,9+7*t,h.age,alpha*.9,0xffe681);
          for (const side of [-1, 1]) {
            const x = (at.waistX ?? at.x) + side * (30 + 8*alpha);
            const y = (at.waistY ?? at.y) - 7 - t * 5;
            magnetPole(g.top,x,y,side,h.age,1.26+alpha*.44,alpha);
            arcPart(g,"charge-flecks",t,x,y,side*.42,1.28,alpha);

          }
        });
        return true;
      }
    }
  };
  const icePerformances = {
    tripleAxel: {
      cast({follow, windup}) {
        live(windup, (h,t,dt,g) => {
          const at = follow?.();
          if (!at) return;
          g.under.ellipse(at.x, at.footY, 14+11*t, 4+3*t).stroke({color:0xbce5f3,width:2,alpha:0.85*t});
          star(g.top, at.x+8, at.footY-3, 8*t, t);
        });
      },
      release({follow, angle}) {
        const at = follow?.();
        if (!at) return;
        const start = {x:at.x, y:at.footY}, c = Math.cos(angle), s = Math.sin(angle);
        let end = start, blade = null;
        live(2.62, (h,t,dt,g) => {
          const cur = follow?.();
          if (cur && !cur.axelIndex && !cur.axelPending && h.age < 0.30) end = {x:cur.x, y:cur.footY};
          const dx = end.x - start.x, dy = end.y - start.y, alpha = Math.min(1,(1-t)*4);
          g.under.moveTo(start.x,start.y)
            .quadraticCurveTo(start.x+dx*0.52-s*33,start.y+dy*0.52+c*33,end.x,end.y)
            .stroke({color:0xa7d8e7,width:3,alpha:0.82*alpha});
          if (dx*dx + dy*dy > 900 && alpha > 0.08) {
            g.under.moveTo(start.x,start.y+2)
              .quadraticCurveTo(start.x+dx*0.58-s*39,start.y+dy*0.58+c*39,end.x,end.y+1)
              .stroke({color:0x6594ac,width:1.6,alpha:0.65*alpha});
          }
          if (cur?.axelLift > 4) {
            const x = cur.waistX ?? cur.x, y = cur.waistY ?? cur.y;
            for (let j=0; j<2; j++) {
              const points = [];
              for (let k=0; k<=12; k++) {
                const a = h.age*18 + k*0.27 + j*Math.PI;
                points.push(x+Math.cos(a)*29, y+Math.sin(a)*10-k*0.7);
              }
              g.top.poly(points,false).stroke({color:j?0xc8f0ff:0x528db7,width:j?2.6:4,alpha:0.91});
            }
          }
          if (cur?.axelAim && cur.axelLeft < 0.18) {
            const last = cur.axelIndex === 2, direction = cur.facing >= 0 ? 1 : -1;
            blade = {x:cur.axelAim.aimX-direction*(last?24:15), y:cur.axelAim.aimY,
              direction, size:last?96:61, sweep:clamp(0.1+(0.18-cur.axelLeft)/0.15,0.1,1), at:h.age};
          }
          if (blade) {
            const fade = clamp(1 - Math.max(0,h.age-blade.at-0.10)/0.21,0,1);
            if (fade>0) axelBlade(g.top, blade.x, blade.y, blade.direction, blade.size, blade.sweep, fade);
          }
        });
      },
      hit({x,y,groundY,angle,follow,hitIndex=0,final=false}) {
        const radius = final ? 58 : hitIndex === 1 ? 38 : 20;
        const duration = final ? 0.59 : hitIndex === 1 ? 0.35 : 0.22;
        live(duration,(h,t,dt,g) => {
          const target = follow?.() ?? {x,y};
          const grow = clamp(h.age/(final?0.25:0.075),0,1);
          const fade = clamp((1-t)/(final?0.36:0.42),0,1);
          axelSpark(g.top, target.x, target.y, radius*(0.15+0.85*grow)*Math.sqrt(fade), fade);
          if (hitIndex === 0) axelBlade(g.top, x-Math.cos(angle)*11, groundY, Math.cos(angle)<0?-1:1, 34, 1, fade);
          iceMist(g.under,x+Math.cos(angle)*8,groundY+2,12+11*t,0.24*fade);
        });
        if (!final) return;
        const c = Math.cos(angle), s = Math.sin(angle);
        const spikes = [[-43,-9,13,63,-18],[-31,8,11,78,-13],[-17,-12,17,48,-16],
          [-4,6,12,88,-7],[11,-11,14,65,8],[25,6,13,81,20],[39,-7,11,59,24],[50,6,9,42,27]];
        live(1.42,(h,t,dt,g) => {
          if (h.age < 0.17) return;
          const surface = clamp((h.age-0.17)/0.15,0,1);
          const fade = clamp((1-t)/0.22,0,1);
          g.under.ellipse(x+c*7,groundY+s*7,65*surface,19*surface)
            .fill({color:0x78aecb,alpha:0.60*fade}).stroke({color:0xc3ebff,width:2,alpha:0.77*fade});
          if (g.part?.('glacier','frost-crack',t,x,groundY,{layer:'under',scale:1.32,alpha:fade})) {
            for (const distance of [-33, 0, 31]) {
              const phase = clamp((h.age-0.17-Math.abs(distance)*0.003)/1.05,0,1);
              g.part('glacier','ice-pillar',phase,x+c*distance,groundY+s*distance,{scale:distance?0.75:1.02,alpha:fade});
            }
            return;
          }
          for (const [d,offset,w,height,lean] of spikes) {
            const rise = clamp((h.age-0.20-Math.abs(d)*0.0014)/0.18,0,1);
            if (rise > 0) iceShard(g.top,x+c*d-s*offset,groundY+s*d+c*offset*0.65,w*rise,height*rise*(0.85+0.15*fade),lean*c*rise,fade);
          }
        });
      }
    },
    iceFang: {
      cast({ follow, angle, windup }) {
        live(windup, (h,t,dt,g) => {
          const at = follow?.();
          if (!at) return;
          const c = Math.cos(angle), x = at.waistX ?? at.x, y = at.waistY ?? at.y;
          g.top.moveTo(x-c*28,y+7).quadraticCurveTo(x-c*22,y-24,x+c*4,y-21)
            .stroke({color:0xa6ecff,width:2.5,alpha:t});
        });
      },
      release({follow,foe,angle=0}) {
        live(0.68,(h,t,dt,g)=>{
          const at=follow?.(), target=foe?.();
          if(!at||!target||Math.hypot(at.x-target.x,at.y-target.y)>113)return;
          h.reachedAt??=h.age;
          const p=clamp((h.age-h.reachedAt)/0.22,0,1), opening=22-17*p;
          if(p>=1 || jawParts(g,target.x,target.y,angle,opening,1,1,'rime',h.age))return;
          for(const side of [-1,1]){
            const y=target.y+side*opening;
            g.top.moveTo(target.x-22,y).quadraticCurveTo(target.x,y+side*4,target.x+22,y)
              .stroke({color:0x82d9ff,width:4,alpha:0.96});
            for(let j=0;j<4;j++){
              const x=target.x-16+j*10;
              g.top.poly([x-4,y,x+4,y,x+1,y-side*(8+j%2*3)]).fill(0xe9fcff).stroke({color:0x548fc1,width:1.2});
            }
          }
        });
      },
      hit({x,y,follow,angle=0}) {
        live(0.53,(h,t,dt,g)=>{
          const at=follow?.()??{x,y};
          if(h.age<0.20) {
            const k=h.age/0.20;
            if(!jawParts(g,at.x,at.y,angle,5+5*k,1.18,1-k,'rime',h.age)) for(const side of [-1,1]) {
              const edge=at.y+side*(9+6*k);
              g.top.moveTo(at.x-28,edge).lineTo(at.x+26,edge).stroke({color:0x65bced,width:4,alpha:1-k});
              for(let j=0;j<4;j++) {
                const tx=at.x-20+j*13;
                g.top.poly([tx-5,edge,tx+6,edge,tx,edge-side*13]).fill({color:0xe4faff,alpha:1-k});
              }
            }
            star(g.top,at.x,at.y,49*(1-k),0.97);
          }
          for(let j=0;j<7;j++){
            const a=j*TAU/7;
            iceShard(g.top,at.x+Math.cos(a)*(16+8*t),at.y+Math.sin(a)*22,6,20+5*(j%3),Math.cos(a)*14,1-t*t);
          }
        });
      }
    },
    icePunch: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const c=Math.cos(angle),s=Math.sin(angle),u=Math.min(1,h.age/windup);
          const x=(at.waistX??at.x)+c*(18+u*16), y=(at.waistY??at.y)+s*17-8;
          if (h.age<windup) {
            g.add.ellipse(x,y,18+10*u,12+7*u).fill({color:0x87dfff,alpha:0.25*u});
            star(g.top,x,y,12+10*u,0.95*u);
          }
          if (g.part?.('glacier','rime-fist',u,x,y,{rotation:angle,scale:0.45+u*0.40})) return;
          for(let j=-2;j<=2;j++){
            const a=angle+j*0.28, dx=Math.cos(a),dy=Math.sin(a),r=11+21*u;
            g.top.poly([x-dy*5,y+dx*5,x+dx*r,y+dy*r,x+dy*5,y-dx*5])
              .fill({color:j%2?0xa0e1ff:0xd3f7ff,alpha:0.93}).stroke({color:0x5285b4,width:1.3});
          }
        });
      },
      release({follow}) {
        let prev=null;const samples=[];
        live(3.15,(h,t,dt,g)=>{
          const at=follow?.();
          if(at&&h.age<0.47&&(!prev||Math.hypot(prev.x-at.x,prev.y-at.footY)>12)){
            prev={x:at.x,y:at.footY};samples.push(prev);
          }
          const a=Math.min(1,(1-t)*7);
          for(const [i,p] of samples.entries()){
            g.under.ellipse(p.x,p.y+2,17,6).fill({color:i%3?0x74b4d5:0x578bb7,alpha:a*0.77});
            g.under.moveTo(p.x-10,p.y+2).lineTo(p.x-1,p.y-3).lineTo(p.x+10,p.y-1)
              .stroke({color:0xc6f4ff,width:1.8,alpha:a*0.80});
          }
        });
      },
      hit({x,y,groundY,angle=0}) {
        live(0.46,(h,t,dt,g)=>{
          if (g.part?.('glacier','ice-impact',t,x,y,{scale:1.12})) {
            g.part('glacier','ice-shards',t,x,groundY,{scale:0.92});
            if (h.age<0.085) {
              const fade=1-h.age/0.085;
              g.part('glacier','rime-fist',1,x-Math.cos(angle)*9,y-Math.sin(angle)*9,
                {rotation:angle,scale:0.47+0.18*fade,alpha:fade});
            }
            return;
          }
          for(let j=0;j<11;j++){
            const a=j*2.4,r=(13+j%3*6)*t;
            iceShard(g.top,x+Math.cos(a)*r,y+Math.sin(a)*r+10*t*t,4,9+j%7,Math.cos(a)*8,1-t);
          }
          star(g.add,x,y,29*(1-t),1-t);
        });
        live(3.05,(h,t,dt,g)=>{
          const fade=Math.min(1,(1-t)*5);
          for(let j=0;j<8;j++){
            const a=j*2.4,flight=Math.min(1,h.age/(0.25+j%4*0.065));
            const cx=x+Math.cos(a)*(12+29*flight), cy=groundY+Math.sin(a)*(5+11*flight);
            iceShard(flight<1?g.top:g.under,cx,cy-Math.sin(flight*Math.PI)*(15+j%3*11),
              6+j%4,11+j%3*4,Math.cos(a)*6,0.90*fade);
          }
        });
      }
    },
    iceShardShot: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=at.waistX??at.x, y=(at.waistY??at.y)-43;
          const turn=Math.max(0,(t-0.64)/0.36);
          const direction=-Math.PI/2+Math.atan2(Math.sin(angle+Math.PI/2),Math.cos(angle+Math.PI/2))*turn;
          if (g.part?.('glacier','lance',t,x+Math.cos(angle)*turn*24,y+turn*(31+Math.sin(angle)*20),{rotation:direction,scale:0.42+0.37*t,alpha:Math.min(1,t*7)})) return;
          iceDart(g.top,x+Math.cos(angle)*turn*10,y,direction,20+13*t,9+3*t,Math.min(1,t*7));
        });
      },
      release({follow,angle}) {
        const at=follow?.();
        if (!at) return;
        const c=Math.cos(angle),s=Math.sin(angle),x=at.waistX??at.x,y=at.waistY??at.y;
        live(0.085,(h,t,dt,g)=>{
          const distance=21+15*t;
          g.part?.('glacier','lance',t,x+c*distance,y+s*distance,{rotation:angle,scale:0.78-0.28*t,alpha:1-t*t});
        });
      },
      projectile({follow,angle,life=0.75}) {
        live(life,(h,t,dt,g)=>{
          const at=follow?.();if(!at){h.age=h.life;return;}
          const fraction=Math.min(1,h.age/0.045);
          const x=at.x,y=at.y-4, a=angle;
          h.pts = (h.pts ?? []).concat([[x, y]]).slice(-6);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0x7ce2ff, coreColor: 0xffffff, deepColor: 0x2a76b8, headWidth: 11, alpha: 0.88, clock: h.age });
          if (!g.part?.('glacier','lance',fraction,x,y,{rotation:a,scale:0.96})) iceDart(g.top,x,y,a,34,11,1);
        });
      },
      hit({x,y,groundY,follow,angle=0}) {
        live(0.77,(h,t,dt,g)=>{
          const at=follow?.()??{x,y};
          if (h.age<0.11) {
            const fade=1-h.age/0.11;
            g.part?.('glacier','lance',1-fade,at.x-Math.cos(angle)*19,at.y-Math.sin(angle)*19,
              {rotation:angle,scale:0.69*fade,alpha:fade});
          }
          if (g.part?.('glacier','ice-impact',Math.min(1,h.age/0.32),x,y,{scale:0.96})) {
            g.part('glacier','ice-shards',t,at.x,at.y,{scale:0.82});
            return;
          }
          if(h.age<0.29){
            const u=h.age/0.29;
            for(let i=0;i<9;i++){
              const a=i*TAU/9, r=(39+i%3*7)*(0.60+0.4*Math.sin(u*Math.PI));
              const c=Math.cos(a),s=Math.sin(a),w=6.5*(1-u)+1;
              g.top.poly([x-s*w,y+c*w,x+c*r,y+s*r,x+s*w,y-c*w]).fill({color:0xd3f5ff,alpha:1-u})
                .stroke({color:0x438dc5,width:1.8,alpha:1-u});
            }
            g.under.ellipse(x,groundY,29+53*u,10+15*u).stroke({color:0x82ccff,width:5-3*u,alpha:1-u});
            g.under.ellipse(x,groundY,26+51*u,8+15*u).stroke({color:0xe6fcff,width:2,alpha:1-u});
          }
          iceShard(g.top,at.x-10,at.y-13,9,21,-6,1-t*t);
        });
      }
    },
    iceSpinner: {
      cast({follow,windup}) {
        const at=follow?.();if(!at)return;
        live(windup+0.23,(h,t,dt,g)=>{
          const fade=Math.min(1,h.age*12,(1-t)*5);
          g.under.ellipse(at.x,at.footY,25+7*t,8+2*t).stroke({color:0xe4fbff,width:2+5*Math.sin(t*Math.PI),alpha:fade});
        });
      },
      release({follow}) {
        const cells=[];let prev=null;
        live(0.85,(h,t,dt,g)=>{
          const at=follow?.();
          if (at && h.age<0.52) {
            g.part?.('glacier','skate-edge',(h.age*3.4)%1,at.x,at.footY,{scale:1.20});
            g.part?.('glacier','skate-edge',(h.age*3.4+0.5)%1,at.x,at.footY-7,{scale:0.91,layer:'under'});
          }
          if(at&&h.age<0.41&&(!prev||Math.hypot(at.x-prev.x,at.footY-prev.y)>9)){
            prev={x:at.x,y:at.footY,born:h.age};cells.push(prev);
          }
          for(const [j,cell] of cells.entries()){
            const age=h.age-cell.born;
            if(age>0.32)continue;
            g.under.ellipse(cell.x,cell.y+(j%3-1)*4,2.8,1.8).fill({color:0xe8fbff,alpha:1-age/0.32});
          }
        });
      },
      hit({x,y,groundY,caster}) {
        const at=caster?.()??{x,footY:groundY};
        live(0.55,(h,t,dt,g)=>{
          if(t<0.48)for(let j=0;j<11;j++){
            const a=j*TAU/11,r=(35+17*t);
            g.top.moveTo(x+Math.cos(a)*r*0.37,y+Math.sin(a)*r*0.37)
              .lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r).stroke({color:0xebfcff,width:3,alpha:1-t});
          }
          for(const mult of [0.55,1])g.under.ellipse(at.x,at.footY,(31+t*45)*mult,(11+t*16)*mult)
            .stroke({color:0xf0fbff,width:3-t,alpha:1-t});
        });
      }
    },
    icicleCrash: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=at.x,y=at.waistY??at.y,alpha=Math.min(1,t*9,(1-t)*6);
          for(const [w,c] of [[20,0x376d9d],[14,0x75c9ff],[5,0xe1faff]]){
            g.top.moveTo(x,y).lineTo(x,y-680).stroke({width:w,color:c,alpha});
          }
          g.under.ellipse(x,at.footY,31,10).stroke({color:0xd9eef2,width:2,alpha});
        });
      },
      release({foe}) {
        const at=foe?.();if(!at)return;
        const x=at.x, y=at.footY??at.y;
        live(1.65,(h,t,dt,g)=>{
          for(const [idx,drop] of [0.22,0.52,0.93].entries()){
            const dx=[-21,23,0][idx], height=idx===2?63:39, w=idx===2?17:10;
            const u=clamp((h.age-drop)/0.14,0,1),landed=u>=1,fade=clamp((1.48-h.age)/0.13,0,1);
            if(!fade)continue;
            const tip=y-143+(143+idx%2*4)*u*u;
            const hgt=landed?height*0.60:height;
            if (g.part?.('glacier','lance',u,x+dx,tip-hgt*0.49,{rotation:Math.PI/2,scale:hgt/70,alpha:fade})) continue;
            g.top.poly([x+dx,tip,x+dx-w,tip-hgt*0.8,x+dx-w*0.55,tip-hgt,x+dx,tip-hgt*0.88,x+dx+w*0.6,tip-hgt,x+dx+w,tip-hgt*0.78])
              .fill({color:0x8acef3,alpha:fade}).stroke({color:0x477da6,width:2,alpha:fade});
            g.top.poly([x+dx,tip,x+dx-2,tip-hgt*0.75,x+dx+w*0.6,tip-hgt]).fill({color:0xe2f6ff,alpha:fade});
          }
        });
      },
      hit({x,y,groundY,hitIndex=0,final=false}) {
        live(final?0.70:0.26,(h,t,dt,g)=>{
          if (g.part?.('glacier','ice-impact',t,x,y,{scale:final?1.24:0.68+0.12*hitIndex})) {
            g.part('glacier','ice-shards',t,x,groundY,{scale:final?1.21:0.65});
            if (final && h.age<0.28) {
              const travel=h.age/0.28;
              for (const side of [-1,1]) {
                const rotation=side>0?-0.43:Math.PI+0.43;
                g.part('glacier','lance',travel,x+side*(19+32*travel),groundY-10-14*Math.sin(travel*Math.PI),
                  {rotation,scale:0.33-0.13*travel,alpha:1-travel*travel});
              }
            }
            return;
          }
          for(let j=0;j<(final?13:7);j++){
            const a=j*2.4,spread=(final?40:20)*(1-t);
            g.top.moveTo(x,y).lineTo(x+Math.cos(a)*spread,y+Math.sin(a)*spread)
              .stroke({color:j%2?0xe8fbff:0x80c8f1,width:1+4*(1-t),alpha:1-t});
          }
          if(final){
            for(let j=0;j<2;j++)g.under.ellipse(x,groundY,(28+55*t)*(1-j*0.26),(10+16*t)*(1-j*0.26)).stroke({color:0xc9effb,width:2.5,alpha:1-t});
            for(let j=0;j<16;j++){
              const a=j*2.4,r=(19+j%4*8)*t;
              iceShard(g.top,x+Math.cos(a)*r,groundY-50*Math.sin(t*Math.PI)+Math.sin(a)*r*0.4,3+j%3,6+j%5,-2,1-t);
            }
          }
        });
        if(final)live(3.7,(h,t,dt,g)=>{
          const fade=Math.min(1,(1-t)*8);
          if (g.part?.('glacier','frost-crack',Math.min(t*3,0.78),x,groundY,{scale:1.16,alpha:fade,layer:'under'})) return;
          g.under.ellipse(x,groundY+2,51,16).fill({color:0x84bed5,alpha:0.50*fade});
          for(let j=0;j<9;j++)iceShard(g.under,x+Math.cos(j*2.4)*(18+3*j),groundY+Math.sin(j*2.4)*12,5,7+j%5,j%3-1,fade*0.86);
        });
      }
    },
    icyWind: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const c=Math.cos(angle),s=Math.sin(angle);
          const x=(at.waistX??at.x)+c*32,y=(at.waistY??at.y)+s*20-8;
          g.add.ellipse(x,y,13+t*10,8+t*6).fill({color:0xa1ecff,alpha:0.24*t});
          for(let i=0;i<7;i++){
            const a=i*TAU/7+h.age*8,r=4+17*(1-t);
            star(g.top,x+r*Math.cos(a),y+r*Math.sin(a)*0.75,3+3*t,0.92);
          }
          star(g.top,x,y,6+11*t,0.96);
        });
      },
      release({follow,foe,angle}) {
        const start=follow?.(), target=foe?.();if(!start||!target)return;
        const c=Math.cos(angle),s=Math.sin(angle);
        const reach=Math.min(485,Math.hypot(target.x-start.x,target.y-start.y)+78);
        live(1.04,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=(at.waistX??at.x)+c*32,y=(at.waistY??at.y)+s*20-8;
          const fade=Math.min(1,h.age*24,(1-t)*6),span=Math.min(reach,h.age*PB_MOVE_TUNING["pb-149"].windCone);
          for (let j=1;j<=6;j++) {
            const u=(j+(h.age*5)%1)/7, along=span*u, drift=Math.sin(j*2.4-h.age*8)*u*27;
            g.add.ellipse(x+c*along-s*drift,y+s*along+c*drift*0.6,10+u*24,4+u*9)
              .fill({color:0xa7e2f3,alpha:(0.18+u*0.08)*fade});
          }
          star(g.add,x,y,10,0.46*fade);
          for(let j=0;j<13;j+=2){
            const side=(j-6)/6,pts=[];
            for(let k=0;k<=10;k++){
              const u=k/10,r=u*span,bend=u*(side*82+Math.sin(u*13-h.age*13+j*0.79)*18);
              pts.push(x+c*r-s*bend,y+s*r+c*bend*0.67+u*u*5);
            }
            g.top.poly(pts,false).stroke({color:j%3?0xd3eff8:0x66aac5,width:3+(j%3)*1.25,alpha:fade*(0.55+0.14*(j%3))});
            const u=(h.age*1.8+j*0.21)%1,bend=u*side*78;
            const bx=x+c*u*span-s*bend, by=y+s*u*span+c*bend*0.67;
            if (g.part?.('glacier','snow-star',(h.age*2+j*0.21)%1,bx,by,{scale:0.36+(j%3)*0.08,rotation:angle,alpha:fade})) continue;
            iceDart(g.top,bx,by,angle+side*0.32,3+j%4,2+j%2,0.93*fade);
          }
        });
        live(2.7,(h,t,dt,g)=>{
          for(let j=-2;j<=2;j++){
            const ax=start.x+c*61-s*j*5,ay=start.footY+s*61+c*j*3;
            const fade=Math.min(1,(1-t)*4)*0.84;
            for(let k=1;k<=5;k++){
              const u=k/6,d=(reach-52)*u,side=(j*5+Math.sin(k*2.4+j)*11)*u;
              if(61+d>32+h.age*PB_MOVE_TUNING["pb-149"].windCone)continue;
              const cx=ax+c*d-s*side,cy=ay+s*d+c*side;
              const bend=Math.sin(k*3.1+j)*10;
              g.under.moveTo(cx-c*(18+3*k)-s*bend,cy-s*(18+3*k)+c*bend*0.6).lineTo(cx,cy)
                .lineTo(cx+c*(9+2*k)-s*(j*5+bend),cy+s*(9+2*k)+c*(j*4+bend))
                .stroke({color:0xc2e8f3,width:2.1,alpha:fade});
              if ((k+j)%3===0) iceShard(g.under,cx,cy,4,5,2,fade);
            }
          }
        });
      },
      hit({x,groundY}) {
        live(3.55,(h,t,dt,g)=>{
          const fade=Math.min(1,(1-t)*6);
          for(let j=0;j<8;j++){const a=j*TAU/8;iceShard(g.under,x+Math.cos(a)*27,groundY+Math.sin(a)*10,3.5,4+j%4,2,0.8*fade);}
        });
      }
    },
    auroraVeil: {
      release({follow}) {
        live(0.88,(h,t,dt,g)=>{
          const at=follow?.(); if(!at)return;
          const colors=[0xc27aff,0x6fdbff,0x89f4a6];
          const rise=Math.min(1,t/0.32), close=Math.max(0,(t-0.34)/0.66);
          for(let i=0;i<3;i++){
            const y=at.footY-4-(37+i*21)*rise*(1-close*close), r=32+54*rise*(1-close);
            const phase=(h.age*1.15+i*0.27)%1, alpha=Math.min(1,t*11,(1-t)*8);
            if (g.part?.('glacier','aurora',phase,at.x-r*0.37,y-5,{scale:r/60,alpha:alpha*0.73,layer:'under'})) {
              g.part('glacier','aurora',(phase+0.46)%1,at.x+r*0.28,y+4,{scale:r/52,alpha,flip:-1});
              continue;
            }
            for(let half=0;half<2;half++){
              const layer=half?g.under:g.top, pts=[];
              for(let edge=0;edge<2;edge++)for(let j=0;j<=12;j++){
                const u=(edge?12-j:j)/12, a=(half+u)*Math.PI;
                const curl=a+t*4.5+i*0.82;
                pts.push(at.x+r*Math.cos(a),y+12*Math.sin(a)+(19-7*close)*Math.sin(curl)+edge*(5+7*Math.sin(t*Math.PI)));
              }
              layer.poly(pts).fill({color:colors[i],alpha:0.91*Math.min(1,t*11,(1-t)*8)});
            }
          }
        });
      }
    },
    avalanche: {
      release({foe}) {
        const at=foe?.(); if(!at)return;
        const x=at.x,y=at.footY??at.y;
        live(0.93,(h,t,dt,g)=>{
          const fallHead=Math.min(1,h.age/0.34), bottom=y-230+230*fallHead*fallHead;
          const density=Math.min(1,h.age*14,Math.max(0,(0.56-h.age)*8));
          if(density>0) {
            for(let row=0;row<6;row++){
              const cy=bottom-row*19, width=35+7*Math.sin(row*2+h.age*11);
              if (g.part?.('glacier','drift',(h.age*3+row*.19)%1,x+4*Math.cos(row),cy,{scale:width/30,alpha:density*(0.90-row*.06)})) continue;
              g.top.ellipse(x+4*Math.cos(row),cy,width,22).fill({color:row%2?0xf3faff:0xe4edf4,alpha:density*(0.83-row*0.06)});
            }
          }
          for(let i=0;i<12;i++){
            const fall=(h.age-i*0.023)/0.32;
            if(fall<0||fall>1)continue;
            const dx=Math.sin(i*13.2)*29;
            const sy=y-185+fall*fall*170;
            iceMist(g.top,x+dx,sy-17,17,0.32);
            iceShard(g.top,x+dx,sy,8+i%7,16+i%16,2+i%4,0.96);
          }
          if(h.age>0.32)iceMist(g.under,x,y+2,39+28*t,0.42*(1-t));
        });
      },
      hit({x,groundY}) {
        live(0.80,(h,t,dt,g)=>{
          g.under.ellipse(x,groundY,24+45*t,8+13*t).stroke({color:0xccecff,width:2,alpha:(1-t)*0.8});
          if (g.part?.('glacier','ice-pillar',t,x,groundY,{scale:1.26})) {
            g.part('glacier','frost-crack',t,x,groundY,{layer:'under',scale:1.32});
            g.part('glacier','ice-shards',t,x,groundY,{scale:1.13});
            return;
          }
          for(let i=0;i<7;i++){
            const a=i*TAU/7, dx=Math.cos(a)*29;
            iceShard(Math.sin(a)<0?g.under:g.top,x+dx,groundY+Math.sin(a)*10,12,(56+23*Math.cos(i))*Math.min(1,t*8),dx*0.36,1-t*t);
          }
        });
      }
    },
    blizzard: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{const at=follow?.();if(at)star(g.add,at.waistX??at.x,at.waistY??at.y,15*Math.sin(t*Math.PI),0.85);});
      },
      release({foe,angle=0}) {
        const at=foe?.(); if(!at)return;
        const x=at.x,y=at.footY??at.y, facing=Math.cos(angle)<0?-1:1;
        live(2.66,(h,t,dt,g)=>{
          const fade=Math.min(1,h.age*8,(1-t)*8);
          if (g.part?.('glacier','drift',(h.age*1.8)%1,x,y+8,{layer:'under',scale:1.04,alpha:0.71*fade})) {
            for (let lane=0;lane<11;lane++) {
              const phase=h.age*(4.3+lane%3*0.28)+lane*2.4;
              const radius=34+(lane%4)*14;
              const sx=x+Math.cos(phase)*radius*facing, sy=y-8-lane*4+Math.sin(phase)*radius*0.36;
              const layer=Math.sin(phase)<0?'under':'top';
              g.part('glacier',lane%3?'snow-star':'drift',(h.age*2+lane*0.17)%1,sx,sy,
                {layer,scale:lane%3?0.72:0.86,alpha:fade*(layer==='top'?0.96:0.84)});
            }
            return;
          }
          for(let i=0;i<8;i++){
            const phase=h.age*(2.2+i%3*0.25)+i*1.8, layer=i%3?g.top:g.under;
            const cy=y-230+i*44+29*Math.sin(phase);
            const ribbon=[];
            for(let edge=0;edge<2;edge++)for(let j=0;j<=28;j++){
              const u=(edge?28-j:j)/28, a=u*14-phase*2.4;
              const width=(9+17*(0.5+0.5*Math.sin(a*0.8+i)))*(0.65+0.35*Math.cos(phase));
              ribbon.push(x+(u-0.5)*2400*facing,cy+19*Math.sin(a)+edge*width);
            }
            layer.poly(ribbon).fill({color:i%2?0xf1faff:0xc3def0,alpha:fade*(0.33+0.19*(1+Math.sin(phase)))});
            for(let j=0;j<4;j++){
              const sx=x+(((phase*115+j*281)%1100)-550)*facing;
              star(layer,sx,cy+21*Math.cos(phase+j),3+j%3,fade*0.85);
            }
          }
        });
        live(5.6,(h,t,dt,g)=>{
          for(let i=0;i<20;i++){
            if(h.age<0.18+i*0.075)break;
            const a=i*2.40, r=22+24*Math.sqrt(i);
            iceMist(g.under,x+Math.cos(a)*r*1.65,y+Math.sin(a)*r*0.68,9+i%7,0.72*Math.min(1,(1-t)*8));
          }
        });
      },
      hit({x,groundY,hitIndex=0}) {
        live(0.50,(h,t,dt,g)=>{
          if(hitIndex===5)g.under.ellipse(x,groundY,26+74*t,8+19*t).stroke({color:0xd5f5ff,width:5*(1-t)+1,alpha:1-t});
          for(let j=0;j<4;j++) iceShard(g.top,x+(j-1.5)*12,groundY-4+(j%2)*5,6,13+hitIndex*6+8*(j%2),(j-1.5)*3,(1-t)*0.87);
        });
      }
    },
    freezeDry: {
      release({follow,foe,angle=0}) {
        const start=follow?.(),end=foe?.();if(!start||!end)return;
        const sx=start.waistX??start.x,sy=start.waistY??start.y,dx=end.x-sx,dy=(end.footY??end.y)-sy;
        const side=Math.cos(angle)<0?-1:1;
        live(3.50,(h,t,dt,g)=>{
          for(let row=0;row<6;row++){
            const u=(row+1)/6, grow=Math.min(1,Math.max(0,(h.age-u*0.47)*8)), fade=Math.min(1,(1-t)*4);
            if(!grow)continue;
            for(let j=-1;j<=1;j++){
              const lateral=j*u*37;
              const x=sx+dx*u-Math.sin(angle)*lateral, y=sy+dy*u+Math.cos(angle)*lateral*0.53;
              const r=(6+u*16)*grow;
              g.under.ellipse(x,y,r,r*0.34).fill({color:0x3c74b4,alpha:0.64*fade});
              iceMist(g.under,x+Math.sin(h.age*4+row)*6,y-3,r*1.24,0.37*fade);
              if (g.part?.('glacier','frost-crack',Math.min(0.74,grow*0.74),x,y,{scale:0.34+u*0.27,alpha:fade*grow,layer:'under'})) {
                if (!j && row%2===1 && h.age<2.16)
                  g.part('glacier','ice-pillar',clamp((h.age-u*0.47)/1.7,0,1),x,y,{scale:0.39+u*0.31});
                continue;
              }
              if(h.age<2.16)g.top.poly([x-r,y-2,x-r*0.68,y-9-r*0.49,x+r*0.48,y-13-r*0.63,x+r*side,y-2])
                .fill({color:0x73c7e8,alpha:0.28*grow}).stroke({color:0xb7e6ef,width:1,alpha:0.40*grow});
            }
          }
        });
      },
      hit({x,y,hitIndex=0}) {
        live(0.32,(h,t,dt,g)=>{
          if (!g.part?.('glacier','ice-shards',t,x,y,{scale:hitIndex?1.10:0.76})) star(g.add,x,y,12*(1-t),1-t);
        });
      }
    },
    hail: {
      cast({follow,windup}) {
        live(windup+0.31,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const up=Math.max(0,(h.age-windup)/0.31), sz=Math.min(1,h.age/0.42)*(1-up*0.65)*24;
          const x=at.x+up*31,y=(at.waistY??at.y)-42-up*up*112;
          if(!up) {
            for(const r of [28,38])g.under.ellipse(at.x,at.footY,r,r*0.31).stroke({color:0xace8fa,width:1.7,alpha:0.55});
          } else {
            g.top.moveTo(at.x,(at.waistY??at.y)-40).quadraticCurveTo(at.x+3,y+12,x,y).stroke({color:0xacf1ff,width:2,alpha:1-up});
            if(up>0.7)for(let i=0;i<10;i++){
              const a=i*TAU/10,r=11+(up-0.7)*92;
              g.add.moveTo(x+Math.cos(a)*r*0.40,y+Math.sin(a)*r*0.40).lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r).stroke({color:0xd2f5ff,width:2,alpha:0.86});
            }
          }
          if (g.part?.('glacier','hail-core',(h.age*1.7)%1,x,y,{scale:sz/19})) return;
          g.top.poly([x,y-sz,x+sz,y-sz*0.38,x,y+sz*0.16,x-sz,y-sz*0.38]).fill(0xc5f3ff);
          g.top.poly([x-sz,y-sz*0.38,x,y+sz*0.16,x,y+sz,x-sz,y+sz*0.45]).fill(0x599edd);
          g.top.poly([x,y+sz*0.16,x+sz,y-sz*0.38,x+sz,y+sz*0.45,x,y+sz]).fill(0x3473b6);
          for(let i=0;i<4;i++) {const a=i*Math.PI/2+h.age*7;star(g.add,x+Math.cos(a)*(sz+7),y+Math.sin(a)*sz*0.64,2.5,1-up);}
        });
      }
    },
    iceBeam: {
      cast({follow,angle=0,windup}) {
        live(Math.max(0.2, windup),(h,t,dt,g)=>{
          const at=follow?.(); if(!at) return;
          const mx=(at.waistX??at.x)+Math.cos(angle)*26, my=(at.waistY??at.y)+Math.sin(angle)*20;
          const fy=(at.footY ?? my + 24) + 2;
          // Frost sigil under caster + converging crystal glints around muzzle!
          brush.ring(g.under ?? g.top, at.x, fy, 40 * (1.15 - 0.38 * t), 0x7ce2ff, 0xffffff, 0.82 * Math.min(1, t * 3), 5);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TAU + t * 3.8;
            const rad = 28 * (1 - t * 0.78);
            star(g.add ?? g.top, mx + Math.cos(a) * rad, my + Math.sin(a) * rad * 0.75, 4 + 4 * t, 0.92);
          }
          brush.disc(g.top, mx, my, 6 + 9 * t, 0x7ce2ff, 0.86);
          star(g.add ?? g.top, mx, my, 8 + 10 * t, 0.98);
        });
      },
      beam({followStart,followEnd,durationSec}) {
        let lastA=null,lastB=null;
        live(durationSec+0.62,(h,t,dt,g)=>{
          const a=followStart(),b=followEnd();
          if(a&&b){lastA=a;lastB=b;}
          if(!lastA||!lastB)return;
          const dx=lastB.x-lastA.x, dy=lastB.y-lastA.y, length=Math.max(1,Math.hypot(dx,dy));
          const ang = Math.atan2(dy, dx), nx = -dy / length, ny = dx / length;
          if(a&&b) {
            // Layered pixel cryo beam: deep icy sheath -> crisp cyan body -> wavy white-hot frost core + pixel glacier lances!
            const pulse = 1 + 0.16 * Math.sin(h.age * 36);
            const segs = Math.max(4, Math.min(14, Math.ceil(length / 44)));
            const leftOuter = [], rightOuter = [], leftInner = [], rightInner = [];
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const px0 = a.x + dx * u, py0 = a.y + dy * u;
              const zig = (i > 0 && i < segs) ? Math.sin(u * 14 - h.age * 28) * 5 : 0;
              const ow = (11 + 3 * Math.sin(u * Math.PI)) * pulse;
              const iw = 4.5 * pulse;
              leftOuter.push(snap2(px0 + nx * (ow + zig)), snap2(py0 + ny * (ow + zig)));
              rightOuter.unshift(snap2(px0 - nx * (ow - zig)), snap2(py0 - ny * (ow - zig)));
              leftInner.push(snap2(px0 + nx * (iw + zig * 0.5)), snap2(py0 + ny * (iw + zig * 0.5)));
              rightInner.unshift(snap2(px0 - nx * (iw - zig * 0.5)), snap2(py0 - ny * (iw - zig * 0.5)));
            }
            g.top.poly([...leftOuter, ...rightOuter]).fill({ color: 0x2674b8, alpha: 0.72 });
            g.top.poly([...leftInner, ...rightInner]).fill({ color: 0x9ceeff, alpha: 0.94 });
            (g.add ?? g.top).poly([...leftInner, ...rightInner]).fill({ color: 0xffffff, alpha: 0.72 });
            // Muzzle frost flare + travelling glacier pixel lances
            brush.burst(g.add ?? g.top, a.x, a.y, 22 * pulse, 8, 0x7ce2ff, 0xffffff, 0.92, h.seed);
            const count=Math.max(2,Math.floor(length/52));
            for (let i=0;i<count;i++) {
              const u=(i+(h.age*5.5)%1)/count;
              g.part?.('glacier','lance',(h.age*5)%1,a.x+dx*u,a.y+dy*u,{rotation:ang,scale:0.46,alpha:0.95});
            }
          }
          for(let i=1;i<=7;i++){
            const u=i/8;iceShard(g.under,lastA.x+(lastB.x-lastA.x)*u,lastA.y+(lastB.y-lastA.y)*u+15+(i%3)*2,3,7+i%4,1,0.78*Math.min(1,(1-t)*2.5));
          }
        });
        return true;
      },
      hit({x,y,groundY=y}) {
        live(0.44,(h,t,dt,g)=>{
          const fade = 1 - t;
          brush.ring(g.under ?? g.top, x, groundY + 2, 18 + 48 * t, 0x7ce2ff, 0xffffff, 0.86 * fade, 6 - 3 * t);
          if (g.part?.('glacier','ice-impact',Math.min(1, h.age / 0.28), x, y, { scale: 1.08, alpha: fade })) {
            g.part('glacier','ice-shards', t, x, y, { scale: 0.92, alpha: fade });
          } else {
            brush.burst(g.top, x, y, 30 * (0.7 + 0.5 * t), 8, 0x7ce2ff, 0xffffff, 0.94 * fade, h.seed);
          }
          star(g.add ?? g.top, x, y - 4, 15 * (1 - t * 0.6), fade);
        });
      }
    }
  };

  function flameColumn(g, x, y, phase, height) {
    const rise = Math.min(1, phase * 7) * Math.min(1, (1 - phase) * 4);
    for (let tier = 0; tier < 10; tier++) {
      const u = tier / 10;
      const width = snap2(5 + (1 - u) * height * 0.17);
      const sx = snap2(x + Math.sin(u * 8 + phase * 14) * u * 8);
      const sy = snap2(y - (tier + 1) * height * rise / 10);
      const band = Math.max(2, snap2(height * rise / 10) + 2);
      g.rect(sx - width, sy, width * 2, band).fill(0xad341d);
      g.rect(sx - width + 2, sy, Math.max(2, width * 1.5), band).fill(0xff9225);
      if (tier < 7) g.rect(sx - 2, sy, Math.max(2, width * 0.55), band).fill(0xffed97);
    }
  }

  function columnHit(height) {
    return ({ x, y, groundY = y }) => live(0.76, (h, t, dt, g) => {
      flameColumn(g.top, x, groundY, t, height);
      brush.ring(g.under, x, groundY, 15 + t * 45, 0xe85b1c, 0xffdc76, 1 - t, 5);
    });
  }

  // Keep the ground trail in world space. Each projectile owns its own trail.
  function scorchedSeam(layers, a, b, index, t) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const side = index % 2 ? 1 : -1;
    const nx = -dy / len * side, ny = dx / len * side;
    const mx = snap2((a.x + b.x) / 2 + nx * 4), my = snap2((a.y + b.y) / 2 + ny * 4);
    const fade = Math.min(1, (1 - t) * 5);
    const draw = (color, width, alpha) => {
      layers.under.moveTo(a.x, a.y).lineTo(mx, my).lineTo(b.x, b.y)
        .moveTo(mx, my).lineTo(snap2(mx + nx * 10), snap2(my + ny * 7))
        .lineTo(snap2(mx + nx * 19 + dx / 4), snap2(my + ny * 12 + dy / 4))
        .stroke({ color, width, alpha });
    };
    draw(0x302128, 7, fade);
    if (t < 0.45) draw(0xff9b28, 3, 1 - t / 0.45);
  }

  function fireProjectile(stamp, groundTrail) {
    return ({ follow, life = 1.2 }) => {
      let previous, columns = 0;
      live(life, (h, t, dt, g) => {
        const p = follow();
        if (!p) { h.age = h.life; return; }
        if (groundTrail && (!previous || Math.hypot(p.x - previous.x, (p.footY ?? p.y) - previous.y) >= 22)) {
          const x = p.x, y = p.footY ?? p.y;
          const height = Math.min(115, 36 + columns++ * 16);
          const origin = previous;
          const end = { x, y };
          const index = columns;
          if (origin) live(2.65, (h, t, dt, layers) => scorchedSeam(layers, origin, end, index, t));
          previous = end;
          live(1.35, (mark, age, step, layers) => {
            layers.part?.('forge', 'coal-scar', age, x, y, { layer: 'under', scale: 0.70, alpha: 1 - age });
            if (age < 0.55) flameColumn(layers.top, x, y, age / 0.55, height);
          });
        }
        g.part?.('forge', stamp, (h.age * 3) % 1, p.x, p.y, { scale: 1.20, rotation: groundTrail ? 0 : p.angle ?? 0 });
      });
    };
  }

  function fireFlare(stamp, life, size) {
    return ({ x, y, angle = 0, follow }) => live(life, (h, phase, dt, g) => {
      const at = follow?.() ?? { x, y };
      g.part?.('forge', stamp, phase, at.x, at.y, { scale: size, rotation: angle, alpha: Math.min(1, (1 - phase) * 5) });
    });
  }

  // A stepped flame silhouette, with the long axis pointing from its base to its tip.
  function flamePetal(g, x, y, dx, dy, width, edge, face, core, alpha = 1) {
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy * width / len, ny = dx * width / len;
    const point = (u, v) => [snap2(x + u * dx + v * nx), snap2(y + u * dy + v * ny)];
    g.poly([...point(0,-0.45),...point(0.17,-1),...point(0.53,-0.82),...point(0.79,-0.34),
      ...point(1,0),...point(0.70,0.23),...point(0.38,0.93),...point(0.12,0.91),...point(0,0.4)])
      .fill({color:edge,alpha});
    g.poly([...point(0.06,0),...point(0.22,-0.69),...point(0.70,-0.38),...point(0.86,-0.05),
      ...point(0.34,0.53),...point(0.11,0.46)]).fill({color:face,alpha});
    g.poly([...point(0.1,-0.13),...point(0.24,-0.4),...point(0.56,-0.24),...point(0.26,0.12)])
      .fill({color:core,alpha});
  }

  function fireRune(g,x,y,radius,alpha) {
    for (const scale of [1,0.68]) {
      const points=[];
      for(let i=0;i<=16;i++) {
        const a=i*TAU/16;
        points.push(snap2(x+Math.cos(a)*radius*scale),snap2(y+Math.sin(a)*radius*0.42*scale));
      }
      g.poly(points).stroke({width:scale===1?3:2,color:scale===1?0x285047:0x5e9573,alpha});
    }
    for(let i=0;i<8;i++) {
      const a=i*TAU/8;
      g.rect(snap2(x+Math.cos(a)*radius*0.83)-2,snap2(y+Math.sin(a)*radius*0.35)-1,4,2)
        .fill({color:0x91c795,alpha});
    }
  }
  let sunlightGeneration = 0;
  function salvoPerformance(pack) {
    const ice = pack === 'ice-salvo';
    return {
      cast() {}, release() {}, hit() {}, area() { return true; },
      salvo({ x, y, salvo, muzzles }) {
        const duration = Math.max(...salvo.map(shot => shot.launch + shot.flight)) + 1.78;
        live(duration, (h, progress, dt, g) => {
          const clock = progress * duration;
          for (let si = 0; si < salvo.length; si++) {
            const shot = salvo[si];
            const age = clock - shot.launch;
            if (age < 0) continue;
            const barrel = muzzles?.length ? muzzles[si % muzzles.length] : null;
            const muzzleX = barrel ? barrel.x : x + Math.cos(shot.bearing) * 13;
            const muzzleY = barrel ? barrel.y : y - 35 + Math.sin(shot.bearing) * 7;
            const rise = 62 + shot.flight * 40;
            const path = u => [muzzleX + (shot.x - muzzleX) * u,
              muzzleY + (shot.y - muzzleY) * u - 4 * rise * u * (1 - u)];
            const part = (clip, phase, px, py, scale, layer = 'top') => {
              g.part?.(pack, clip, phase, px, py, {scale,layer});
            };
            if (age < 0.12) part('muzzle-flash', age / 0.12, muzzleX, muzzleY, 0.62);
            if (age < shot.flight) {
              const u = age / shot.flight;
              for (const gap of [0.20,0.11,0.055]) {
                if (u < gap) continue;
                const [tx,ty] = path(u-gap);
                part('exhaust-puff', 0.25+gap*2.5, tx,ty,0.52+gap);
              }
              const [px,py] = path(u);
              const angle = Math.atan2(shot.y-muzzleY-4*rise*(1-2*u),shot.x-muzzleX);
              const frame = (Math.round(angle * 32 / TAU) + 32) % 32;
              part('missile-direction', (frame+0.5)/32, px,py,0.95);
              continue;
            }
            const since = age - shot.flight;
            const stamp = (clip, start, life, scale, layer) => {
              if (since >= start && since < start + life)
                part(clip,(since-start)/life,shot.x,shot.y,scale,layer);
            };
            if (ice) {
              stamp('frost-crack',0,1.42,0.93,'under');
              stamp('ice-impact',0,0.31,0.87);
              stamp('ice-pillar',0.09,1.36,0.96);
              stamp('ice-shards',0.12,0.49,0.80);
            } else {
              stamp('scorch',0,1.78,0.92,'under');
              stamp('blast-smoke',0.16,0.89,0.91);
              stamp('impact-flash',0,0.24,0.90);
              stamp('fireball',0,0.53,0.94);
              stamp('embers',0.06,0.68,0.85);
            }
          }
        });
      }
    };
  }
  const firePerformances = {
    sacredFire: {
      cast({ follow, windup }) {
        live(windup, (h,t,dt,g) => {
          const p = insectWaist(follow);
          if (!p) return;
          for (const side of [-1,1]) {
            const x = p.x + side * (22 - 11*t);
            flamePetal(g.top, x, p.floor-6, side*(10+6*t), -12-35*t, 4+5*t,
              0x912c26, 0xff9e36, 0xfff0a2);
          }
        });
      },
      release() {},
      meteorDrop({ x,y,durationSec }) {
        live(durationSec ?? 0.38, (h,t,dt,g) => {
          for (let i=-2;i<=2;i++) {
            const u=clamp(t*1.14-Math.abs(i)*0.07,0,1);
            const foot=x+i*14, top=y-115*(1-u*u);
            flamePetal(g.top,foot,top,12+i*3,-38-Math.abs(i)*5,7,
              0x963024,0xff9230,0xffe8a3);
          }
        });
        return true;
      },
      area({x,y}) {
        live(0.7,(h,t,dt,g) => {
          for (let i=-3;i<=3;i++) {
            const u=clamp(t*1.4-Math.abs(i)*0.07,0,1);
            const lift=Math.sin(Math.PI*u);
            if (lift<=0) continue;
            flamePetal(g.top,x+i*(10+8*u),y-Math.abs(i)*2,
              i*(4+4*u),-lift*(58-Math.abs(i)*8),5+8*lift,0x9c3325,0xff982c,0xffef98);
          }
          g.part?.('forge','coal-scar',t,x,y,{layer:'under',scale:0.85,alpha:1-t});
        });
        return true;
      },
      hit() {}
    },
    mysticalFire: {
      cast({follow,foe,windup}) {
        live(windup+0.14,(h,t,dt,g)=>{
          const p=follow?.(); if (!p) return;
          const dest=foe?.();
          fireRune(g.under,p.x,p.footY??p.y,35+6*t,Math.min(1,0.4+t*5));
          for(let i=0;i<7;i++) {
            const a=i*TAU/7;
            const u=clamp((t-i*0.032)/0.56,0,1);
            const tx=dest?.x??p.x,ty=(dest?.footY??p.y)-5;
            const x=p.x+(tx-p.x)*u+Math.cos(a)*22*(1-u);
            const y=p.y+(ty-p.y)*u+Math.sin(a)*18*(1-u)+(i-3)*14*Math.sin(Math.PI*u);
            flamePetal(g.top,x,y,9*Math.cos(a)-4,-16+Math.sin(a)*5,6,
              0x792549,0xe9568b,0xffa8c3,0.95);
          }
          if(t>0.45 && dest) {
            const bx=dest.x,by=dest.footY??dest.y;
            fireRune(g.under,bx,by,41,Math.min(1,(t-0.45)*6));
            for(const side of [-1,1,0]) flamePetal(g.top,bx+side*10,by,side*7,-25,11,0x682446,0xe6448c,0xffa6d0);
          }
        });
      },
      projectile() {},
      hit({x,y,groundY=y,follow}) {
        let last={x,y:groundY};
        live(1.95,(h,t,dt,g)=>{
          if(h.age<1.03) {
            const target=follow?.();
            if(target) last={x:target.x,y:target.footY??groundY};
          }
          const bx=last.x, by=last.y;
          const fade=Math.min(1,(1-t)*4);
          fireRune(g.under,bx,by,41,fade);
          if(h.age>1.20) {
            for(let i=0;i<8;i++) {
              const a=i*TAU/8;
              g.under.rect(snap2(bx+Math.cos(a)*25),snap2(by+Math.sin(a)*9),5,3).fill({color:0xd94a7b,alpha:fade});
            }
            return;
          }
          const open=clamp(0.34+h.age/0.20,0,1);
          const bloomFade=Math.min(1,(1.20-h.age)*4);
          for(const i of [-3,3,-2,2,-1,1,0]) {
            const spread=i/3;
            const dx=spread*(18+39*open);
            const dy=-(21+open*(85-Math.abs(spread)*55));
            flamePetal(g.top,bx+spread*8,by-3,dx,dy,9+5*open,0x682446,0xe6448c,0xffa6d0,bloomFade);
          }
          if(open>0 && h.age<0.85) brush.ring(g.under,bx,by,29+open*33,0xb33472,0xff9cc8,bloomFade,4);
        });
      }
    },
    overheat: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          brush.ring(g.under,p.x,p.footY??p.y,14+18*t,0xdf7728,0xffe999,t,4);
          for(let i=-1;i<=1;i++) flamePetal(g.top,p.x+i*10,p.y+6,i*5,-(16+21*t),8,
            0x963521,0xf68228,0xffdf86,t*0.86);
        });
      },
      release({x,y,follow,foe,angle}) {
        const p=follow?.()??{x,y};
        const cx=p.x,cy=p.y,ground=p.footY??cy;
        const dest=foe?.();
        const distance=dest?Math.hypot(dest.x-cx,dest.y-cy):150;
        live(1.12,(h,t,dt,g)=>{
          const radius=25+Math.min(h.age/0.105,1)*(distance-25)+Math.max(0,h.age-0.105)*305;
          const fade=Math.min(1,(1-t)*5), band=[];
          for(const row of [0,1]) {
            for(let i=0;i<=16;i++) {
              const a=angle+((row?16-i:i)/16-0.5)*1.83;
              const r=radius-row*(29+radius*0.04);
              band.push(snap2(cx+Math.cos(a)*r),snap2(cy+Math.sin(a)*r*0.78));
            }
          }
          g.top.poly(band).fill({color:0x9e361e,alpha:fade});
          for(let row=0;row<3;row++) {
            const count=7+row*3;
            for(let i=0;i<count;i++) {
              const a=angle+((i/(count-1))-0.5)*1.79;
              const r=radius-row*11;
              const fx=cx+Math.cos(a)*r,fy=cy+Math.sin(a)*r*0.78;
              flamePetal(g.top,fx,fy,Math.cos(a)*8,-21-row*4+Math.sin(a)*3,10+row+radius*0.014,
                0x853122,0xed6923,0xffc04e,fade);
            }
          }
          if(h.age<0.7) flamePetal(g.top,cx,ground-4,4,-42,13,0xb84219,0xf88922,0xffec9c,1-h.age);
        });
        live(2.25,(h,t,dt,g)=>{
          const extent=Math.min(410,24+Math.min(h.age/0.105,1)*(distance-24)+Math.max(0,h.age-0.105)*305);
          const floor=[cx,ground];
          for(let i=0;i<=16;i++) {
            const a=angle+(i/16-0.5)*1.78, r=extent*(i%2?0.97:1);
            floor.push(snap2(cx+Math.cos(a)*r),snap2(ground+Math.sin(a)*r*0.78));
          }
          g.under.poly(floor).fill({color:0x3f332d,alpha:0.46*(1-t*t)});
          for(let i=0;i<15;i++) {
            const dist=19+Math.floor(i/3)*47, a=angle+((i%3)-1)*0.43;
            if(h.age<(dist-12)/375) continue;
            const sx=cx+Math.cos(a)*dist,sy=ground+Math.sin(a)*dist*0.78;
            g.part?.('forge','coal-scar',t,sx,sy,{layer:'under',scale:0.87+i%3*0.15,alpha:(1-t)*0.83});
          }
        });
      },
      projectile() {},
      hit: fireFlare('ember',0.20,0.9)
    },
    sunnyDay: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          const y=p.y-18;
          for(let i=0;i<7;i++) {
            const a=i*TAU/7+h.age*2, r=29*(1-t)+8;
            g.top.rect(snap2(p.x+r*Math.cos(a)),snap2(y+r*Math.sin(a)),4,4).fill(0xffdd6b);
          }
          brush.burst(g.top,p.x,y,6+12*t,8,0xf9b82a,0xffffb5,t,0);
        });
      },
      release({x,y,follow}) {
        const p=follow?.()??{x,y};
        const ground=p.footY??p.y, top=p.y-20;
        const generation=++sunlightGeneration;
        live(15.8,(h,t,dt,g)=>{
          if(generation!==sunlightGeneration) { h.age=h.life; return; }
          const age=h.age;
          const rise=clamp((age-0.13)/0.44,0,1);
          const sy=top-93*rise;
          if(age<0.61) {
            flamePetal(g.top,p.x,sy,0,11+36*rise,7,0xffae25,0xffdc53,0xffff9a);
            brush.burst(g.top,p.x,sy,23+9*Math.sin(age*11),9,0xffbe29,0xfff8a6,1,age);
            g.top.rect(snap2(p.x-7),snap2(sy-7),14,14).fill(0xffffc9);
          }
          if(age>=0.73 && age<1.45) {
            const u=(age-0.73)/0.72, width=50*Math.min(1,(1-u)*2.7);
            const flash=Math.max(0,1-u*2.4)*(api.flashPeak??(api.reducedMotion?0:1));
            if(flash>0) g.top.rect(p.x-1250,ground-1000,2500,2000).fill({color:0xfff4bd,alpha:0.70*flash});
            for(const [w,color] of [[width,0xf9ae28],[width*0.72,0xffe963],[width*0.35,0xffffc8]]) {
              g.top.rect(snap2(p.x-w/2),ground-300,Math.max(2,snap2(w)),300).fill({color,alpha:0.73});
            }
            brush.ring(g.under,p.x,ground,16+40*u,0xf0b534,0xffffb3,1-u,4);
          }
          if(age<0.73) return;
          const alpha=Math.min(1,(age-0.72)*10,(1-t)*9);
          g.under.rect(p.x-1200,ground-900,2400,1800).fill({color:0xffedbc,alpha:alpha*0.13});
          for(let i=0;i<12;i++) {
            const ox=(i-7)*148+(api.reducedMotion?0:Math.sin(age*0.6+i)*12), width=11+(i%4)*14;
            g.under.poly([p.x+555+i*6,ground-730,p.x+558+i*6,ground-730,
              p.x+ox+width,ground+570,p.x+ox-width,ground+570]).fill({color:0xffefb0,alpha:alpha*(0.11+i%3*0.04)});
          }
        });
      }
    },
    willOWisp: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.();
          if(!p) return;
          for(let i=0;i<3;i++) {
            const a=i*TAU/3+t*1.8;
            flamePetal(g.top,p.x+Math.cos(a)*23,p.y+Math.sin(a)*16,
              5,-23,9,0x332344,0xa27bea,0xeee2ff,Math.min(1,t*4));
          }
        });
      },
      release({follow,foe,zone}) {
        const start=follow?.();
        if(!start || !zone) return;
        const facing=Math.sign(zone.x-start.x) || 1;
        const spacing=0.22;
        let burstAge=null, trackRecipient=false;
        live(zone.delay+1.45,(h,t,dt,g)=>{
          const target=foe?.();
          const inZone=target && Math.hypot(target.x-zone.x,target.footY-zone.y)<zone.radius;
          if(zone.done && burstAge===null) {
            burstAge=h.age;
            trackRecipient=Boolean(inZone);
          }
          const after=burstAge===null?0:h.age-burstAge;
          if(after>=0.88) return;
          const tracked=burstAge===null?inZone:trackRecipient && target;
          const endX=tracked?target.x:zone.x, endY=tracked?target.y:zone.y-15;
          // All three use the same curved track. Keep the two trailing heads in flight at contact.
          const lead=burstAge===null?clamp(zone.t/zone.delay,0,1):1+after*1.35;
          const fade=1-clamp((after-0.68)/0.20,0,1);
          const trace=(u,i)=>{
            const nest=clamp((u-0.78)/0.22,0,1);
            const arc=Math.sin(Math.PI*u);
            const x=start.x+(endX-start.x)*u;
            const y=start.y+(endY-start.y)*u+arc*(14-8*u);
            return [x+facing*((i-1)*6*nest+arc*4),y+Math.sin(i*TAU/3)*8*(1-u)-Math.abs(i-1)*4*nest];
          };
          for(let i=2;i>=0;i--) {
            const u=clamp(lead-i*spacing,0,1);
            if(u===0 && i>0 && lead<i*spacing) continue;
            for(let k=9;k>=1;k--) {
              const back=lead-i*spacing-k*0.019;
              if(back<=0 || back>=1) continue;
              const [x,y]=trace(back,i), size=14-k*0.75;
              g.top.rect(snap2(x-size/2),snap2(y-size/2),snap2(size),snap2(size))
                .fill({color:k<5?0x795792:0x4d395e,alpha:(0.92-0.045*k)*fade});
            }
            const [bx,by]=trace(u,i);
            const flare=1+0.32*Math.sin(Math.PI*clamp((after-0.28)/0.43,0,1));
            flamePetal(g.top,bx,by+5,-facing*(5+i),-(25-i*2)*flare*fade,10*flare*fade,
              0x302044,0xa07bea,0xf3e8ff,fade);
          }
          // One shared flare only after the third head arrives.
          if(after>0.32) {
            const shine=Math.sin(Math.PI*clamp((after-0.32)/0.55,0,1));
            star(g.top,endX,endY-4,14*shine,shine);
          }
        });
      },
      hit() {}
    },
    fireSpin: {
      release({ follow, foe }) {
        live(0.52, (h,t,dt,g) => {
          const mouth = follow?.(), target = foe?.();
          if (!mouth || !target) return;
          const reach = Math.min(1, t * 3.6);
          const tail = Math.max(0, (t - 0.62) / 0.38);
          for (let i = 0; i <= 36; i++) {
            const u = tail + (reach - tail) * i / 36;
            const x = mouth.x + (target.x - mouth.x) * u;
            const y = mouth.y + (target.y - mouth.y) * u + 10 * Math.sin(15*u-h.age*19)*Math.sin(Math.PI*u);
            g.top.rect(snap2(x),snap2(y)-4,9,9).fill(0xe34f16);
            g.top.rect(snap2(x),snap2(y)-2,8,4).fill(i%6 < 3 ? 0xffac32 : 0xffe480);
          }
        });
      },
      vortex({ x, y, radius, durationSec }) {
        live(durationSec + 1.28, (h,t,dt,g) => {
          if (h.age < 0.16) return;
          const burn = h.age - 0.16;
          const remain = h.life - h.age;
          const phase = burn < 0.18 ? burn / 0.18 : remain < 0.32 ? 1 - remain / 0.32 : burn % 1;
          const stage = burn < 0.18 ? 'start' : remain < 0.32 ? 'end' : 'loop';
          const size = clamp(radius / 95, 0.76, 1.15);
          g.part?.('forge','funnel-rear-'+stage,phase,x,y,{layer:'under',scale:size*0.61});
          for (let i=0;i<7;i++) {
            const a=i*TAU/7+burn*1.3;
            const dx=26*Math.cos(a), dy=11*Math.sin(a);
            flameColumn(dy<0 ? g.under : g.top,x+dx,y+dy,0.24+(burn*1.6+i/7)%0.54,
              Math.min(1,burn*8,remain*4)*(21+8*Math.cos(2*a)));
          }
          g.part?.('forge','funnel-front-'+stage,phase,x,y,{scale:size*0.61,alpha:0.64});
        });
        return true;
      }
    },
    flareBlitz: {
      cast({follow, windup}) {
        const origin = follow?.();
        if (!origin) return;
        live(windup, (h,t,dt,g) => {
          const p = follow() ?? origin;
          g.part?.('forge','coal-scar',t,origin.x,origin.footY ?? origin.y,{layer:'under',scale:1+t*0.3});
          brush.ring(g.under,origin.x,origin.footY ?? origin.y,12+t*22,0xe4601b,0xffce59,1-t,4);
          for (const side of [-1,1]) g.part?.('forge','sacred-plume',t,p.x+side*15,p.y+6,
            {scale:0.56+t*0.6,flip:side});
          for (const side of [-1,1]) flameColumn(g.top,p.x+side*15,p.y+10,0.18+t*0.57,30+38*t);
        });
      },
      release({follow,angle}) {
        live(0.65, (h,t,dt,g) => {
          const p=follow?.();
          if (!p) return;
          const envelope = Math.min(1,(1-t)*4);
          flameColumn(g.top,p.x,p.y+8,0.26+t*0.44,44*envelope);
          for (let i=1;i<=4;i++) {
            const dist=i*17*Math.min(1,h.age*13);
            g.part?.('forge','flame-wake',(h.age*3+i*0.14)%1,p.x-Math.cos(angle)*dist,p.y-Math.sin(angle)*dist,
              {rotation:angle,scale:1.65-i*0.23,alpha:(1-t*t)*(1-i*0.10)});
          }
        });
      },
      hit({ x,y,groundY=y,angle }) {
        const timing = PB_DECLARATIVE_MOVES['pb-101'].body.strike.contactHold;
        const cy=groundY-20;
        live(timing.hold+0.28,(h,t,dt,g)=>{
          const age=h.age;
          if (age<timing.burstAt) {
            const u=age/timing.burstAt;
            flameColumn(g.top,x-Math.cos(angle)*11,groundY,0.28+0.38*u,49-18*u);
            g.part?.('forge','cinder-orb',u,x,cy,{scale:0.87-0.25*u});
            return;
          }
          const u=Math.min(1,(age-timing.burstAt)/0.34);
          if (u<1) {
            const size=0.70+1.66*Math.sin(Math.PI*u);
            g.part?.('forge','flare-burst',u,x,cy,{scale:size});
            brush.burst(g.top,x,cy,14+53*(1-(1-u)**3),9,0xe96919,0xffdc76,1-u*u,angle);
          }
          for (let i=0;i<7;i++) {
            const drift=(age-timing.burstAt)*(i-3)*12;
            const size=7+2*(i%3);
            g.top.rect(snap2(x+drift),snap2(cy-28*u+5*(i%3)),size,size-2)
              .fill({color:i%2?0x87523b:0x544142,alpha:u*(1-t)*1.25});
          }
        });
      }
    },
    heatCrash: {
      cast: fireFlare('ember',0.20,0.64),
      release({follow}) {
        const at=follow?.();
        if (at) live(0.70,(h,t,dt,g)=>g.part?.('forge','coal-scar',t,at.x,at.footY ?? at.y,
          {layer:'under',scale:1.1,alpha:1-t}));
      },
      hit({x,y,groundY=y}) {
        live(0.82,(h,t,dt,g)=>{
          const radius=17+32*Math.min(1,t*3);
          g.part?.('forge','fault',t,x,groundY,{layer:'under',scale:1.48,alpha:1-t*t});
          for (let i=0;i<6;i++) {
            const a=i*TAU/6;
            const dx=Math.cos(a), dy=Math.sin(a)*0.5;
            g.under.moveTo(snap2(x+dx*8),snap2(groundY+dy*8))
              .lineTo(snap2(x+dx*22-dy*3),snap2(groundY+dy*22))
              .lineTo(snap2(x+dx*44),snap2(groundY+dy*44))
              .stroke({color:0xff6b27,width:3,alpha:1-t});
          }
          if (t<0.56) {
            for (let i=0;i<7;i++) {
              const a=i*TAU/7;
              const dx=Math.cos(a)*radius, dy=Math.sin(a)*radius*0.41;
              g.part?.('forge','fault-slab',t*1.78,x+dx,groundY+dy-25*Math.sin(t/0.56*Math.PI),
                {scale:0.51,rotation:a*0.23,alpha:1-t});
            }
            for (const side of [-1,1]) flameColumn(g.top,x+side*(12+26*t),groundY,t/0.56,84);
          }
        });
      }
    },
    heatWave: {
      cast({follow,foe,windup,angle}) {
        live(windup+0.95,(h,t,dt,g)=>{
          const origin=follow?.(), target=foe?.();
          if (!origin) return;
          const distance=target ? Math.hypot(target.x-origin.x,target.y-origin.y) : 180;
          for (let i=0;i<3;i++) {
            const phase=(h.age-windup+0.12-i*0.27)/0.41;
            if (phase<0 || phase>=1) continue;
            const radius=19+phase*91;
            const travel=phase*(distance-14)/0.66-radius;
            const x=origin.x+Math.cos(angle)*travel, y=origin.y+Math.sin(angle)*travel;
            const fade=Math.min(1,(1-phase)*5);
            brush.slash(g.top,x,y,radius,angle,2.45,16,0xd94b16,0xffc13f,fade);
            brush.slash(g.top,x,y,radius+3,angle,1.96,5,0xffa122,0xfff19b,fade);
            brush.slash(g.top,x-12*Math.cos(angle),y-12*Math.sin(angle),radius*0.9,angle,2.15,5,0xe96b19,0xffab36,0.85*fade);
            if (phase<0.38) g.part?.('forge','dust',phase/0.38,origin.x,origin.footY??origin.y,
              {layer:'under',scale:0.9,alpha:0.66*(1-phase)});
          }
        });
      },
      projectile() {},
      hit: fireFlare('ember',0.19,0.76)
    },
    lavaPlume: {
      release({follow,foe}) {
        const p=follow?.();
        if (!p) return;
        const target=foe?.() ?? p;
        const ground=p.footY ?? p.y;
        live(1.20,(h,t,dt,g)=>{
          const radius=18+56*Math.min(1,t*2.4);
          for (let i=0;i<12;i++) {
            const a=i*TAU/12;
            g.part?.('forge','ember',(t+i/12)%1,p.x+radius*Math.cos(a),ground+radius*0.43*Math.sin(a),
              {layer:'under',scale:0.68,alpha:Math.min(1,(1-t)*2.4)});
          }
          if (h.age<0.16) return;
          for (let i=0;i<9;i++) {
            const rise=(h.age*0.93+i*0.118)%1;
            const x=snap2(p.x+Math.sin(2.1*i+rise*4)*(5+rise*14));
            const y=snap2(p.y-19-rise*50);
            const size=snap2(5+rise*8);
            const alpha=Math.min(0.82,(1-t)*2)*(1-rise*0.6);
            g.top.rect(x,y,size,size-2).fill({color:0x44373b,alpha});
            g.top.rect(x+2,y-2,size-4,4).fill({color:0x665152,alpha});
          }
        });
        live(1.27,(h,t,dt,g)=>{
          brush.ring(g.under,p.x,ground,10+t*37,0xc9491e,0xffbb52,1-t,5);
          if (h.age<0.54) g.part?.('forge','sacred-plume',h.age/0.54,p.x,p.y-4,{scale:1.6,alpha:1-h.age/0.54});
          for (let i=0;i<5;i++) {
            const head=(h.age-i*0.095)/0.63;
            for (let k=6;k>=0;k--) {
              const u=head-k*0.066;
              if (u<=0 || u>=1) continue;
              const x=p.x+(target.x-p.x)*u+(i-2)*8*u;
              const y=p.y+(target.y-p.y)*u-(70+9*i)*Math.sin(u*Math.PI);
              if (!k) {
                g.part?.('forge','lava-bomb',u,x,y,{rotation:u*2+i,scale:0.69+i*0.06});
              } else {
                const size=5+k;
                g.top.rect(snap2(x-size/2),snap2(y-size/2-k),size,size-2)
                  .fill({color:k===1?0xae532f:k<4?0x594344:0x352e34,alpha:0.9-k*0.068});
              }
            }
          }
        });
      },
      meteorDrop() { return true; },
      area({x,y}) {
        live(0.40,(h,t,dt,g)=>g.part?.('forge','flare-burst',t,x,y,{scale:1.04,alpha:1-t*t}));
        return true;
      },
      hit: columnHit(47)
    },
    blastBurn: {
      cast({follow, windup}) {
        live(windup, (h,t,dt,g) => {
          const p = follow?.();
          if (!p) return;
          for (let i = 0; i < 3; i++) {
            const a = t * 8 + i * TAU / 3;
            const x = (p.waistX ?? p.x) + Math.cos(a) * 24;
            const y = (p.waistY ?? p.y) + Math.sin(a) * 14;
            g.part?.('forge','flame-wake',(h.age*2+i/3)%1,x,y,{scale:0.8+t*0.5,rotation:-Math.PI/2});
          }
        });
      },
      release: fireFlare('sacred-plume', 0.24, 0.85),
      projectile: fireProjectile('ember', true),
      hit: columnHit(140)
    },
    blazeKick: {
      cast({follow,windup,angle}) {
        live(windup,(h,t,dt,g) => {
          const p = follow?.();
          if (!p || t < 0.12) return;
          const x=p.waistX??p.x, y=p.waistY??p.y;
          const turn=Math.min(1,(t-0.12)/0.64);
          const radius=16+turn*12;
          brush.slash(g.top,x,y,radius,angle+turn*Math.PI,0.48+turn*1.25,7,0xcd3920,0xffc456,0.95);
          if (turn>0.55) brush.slash(g.top,x,y,radius-3,angle+(1+turn)*Math.PI,turn*1.4,6,0xe45b20,0xffe088,0.90);
        });
      },
      release({ follow, angle }) {
        live(0.50, (h,t,dt,g) => {
          const p = follow?.();
          if (!p) return;
          const x = p.waistX ?? p.x, y = p.waistY ?? p.y;
          for (let i = 0; i < 3; i++) {
            const turn = angle + h.age*15 + i*TAU/3;
            brush.slash(g.top,x,y,32,turn,1.70,10,0xcf4025,0xffdb64,1-t*t);
            g.part?.('forge','heel-arc',t,x+Math.cos(turn)*16,y+Math.sin(turn)*16,
              {rotation:turn,scale:0.62,alpha:1-t*t});
          }
        });
      },
      hit({x,y,groundY=y}) {
        live(0.48,(h,t,dt,g) => {
          if (h.age < 0.22) {
            for (let i=0;i<2;i++) brush.slash(g.top,x,y,31,h.age*12+i*Math.PI,1.48,10,0xcf4025,0xffdc69,0.96);
          } else {
            const fade=(h.age-0.22)/0.26;
            brush.burst(g.top,x,y,53-17*fade,9,0xff7022,0xffffbb,1-fade,2);
          }
          g.part?.('forge','coal-scar',t,x,groundY,{layer:'under',scale:0.7,alpha:1-t});
        });
      }
    },
    eruption: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g) => { const p=follow?.(); if(p) flameColumn(g.top,p.x,p.y,t,95); });
      },
      release({x,y,foe,follow}) {
        const a=follow?.(), b=foe?.();
        if (!b) return;
        const ax=a?.x??x, ay=a?.footY??y, bx=b.x, by=b.footY??b.y;
        live(0.42,(h,t,dt,g) => {
          const n=Math.ceil(16*t);
          for(let i=0;i<n;i++){
            const u=i/16;
            g.under.rect(snap2(ax+(bx-ax)*u),snap2(ay+(by-ay)*u),Math.max(4,Math.ceil(Math.abs(bx-ax)/16)),4)
              .fill({color:i+1===n?0xfff1ab:0xf77628,alpha:1-t*0.3});
          }
        });
      },
      meteorDrop({ x, y }) {
        live(0.4, (h, t, dt, g) => {
          g.part?.('forge', 'coal-scar', t, x, y, { scale: 0.5 + t, layer: 'under' });
          brush.ring(g.under,x,y,8+12*t,0xffb339,0xfff9c8,0.2+0.6*t,4);
        });
        return true;
      },
      area(args) { columnHit(118)(args); return true; },
      hit: columnHit(118)
    },
    fieryDance: {
      cast: fireFlare('flare-wheel', 0.30, 0.9),
      projectile({follow,life=0.65}) {
        live(life,(h,t,dt,g)=>{
          const at=follow?.(); if(!at){h.age=h.life;return;}
          const wob = Math.sin(h.age * 24) * 10;
          const px0 = at.x, py0 = at.y - 6 + wob;
          h.pts = (h.pts ?? []).concat([[px0, py0]]).slice(-7);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0xff7c20, coreColor: 0xfff5c0, deepColor: 0xb82c10, headWidth: 14, alpha: 0.92, clock: h.age });
          if (!g.part?.('forge','ember',(h.age*6)%1,px0,py0,{scale:1.25,rotation:h.age*8,alpha:0.98})) {
            brush.disc(g.top, px0, py0, 11, 0xff8424, 0.94);
            brush.disc(g.add ?? g.top, px0, py0, 6, 0xfff6c8, 0.98);
          }
          for (let k = 0; k < 2; k++) {
            const oa = h.age * 16 + k * Math.PI;
            sharedInk?.star(g.add ?? g.top, px0 + Math.cos(oa) * 14, py0 + Math.sin(oa) * 9, 4.5, 0xffe488, 0.9);
          }
        });
      },
      hit({x,y,groundY=y,follow,caster}) {
        // The same confirmed contact drives the lashes and the delayed ground burst.
        const lashTime=0.84, burstAt=lashTime+0.08, end=burstAt+0.46;
        let foot=null;
        live(end,(h,t,dt,g) => {
          const foe=follow?.(), hand=caster?.();
          const bx=foe?.x??x, by=foe?.y??y;
          if (h.age<lashTime) {
            if (!hand) return;
            const count=h.age/(lashTime/3);
            const beat=Math.floor(count), phase=count-beat;
            // Leave the first and last samples of each beat empty: a lash must disappear before the next side starts.
            if (phase < 0.14 || phase >= 0.87) return;
            const side=beat%2 ? -1 : 1;
            const contact=phase >= 0.45 && phase <= 0.66;
            const extension=Math.min(1,(phase-0.14)/0.31,(0.87-phase)/0.21);
            const ax=hand.x, ay=hand.y, tipY=by+12;
            const reach=beat===2 ? 50 : 39;
            const cx=(ax+bx)/2+side*reach*2, cy=tipY+reach*0.68;
            for (const [thick,color] of [[contact?10:7,0xcc401a],[contact?5:3,0xffce54]]) {
              g.top.moveTo(snap2(ax),snap2(ay));
              for(let k=1;k<=10;k++) {
                const u=k/10*extension, v=1-u;
                g.top.lineTo(snap2(v*v*ax+2*v*u*cx+u*u*bx),snap2(v*v*ay+2*v*u*cy+u*u*tipY));
              }
              g.top.stroke({width:thick,color,alpha:0.96});
            }
            if (contact) brush.burst(g.top,bx,tipY,beat===2?19:15,6,0xff9027,0xfff4bc,1,side);
            return;
          }
          if (h.age<burstAt) return;
          foot??={x:bx,y:foe?.footY??groundY};
          const u=(h.age-burstAt)/(end-burstAt);
          // Ignite at the footprint, then lift the expanding front of fire away from the ground.
          const front=Math.min(1,u/0.38);
          const spread=1-(1-front)**2;
          const fade=Math.min(1,(1-u)/0.34);
          const radius=9+spread*52;
          brush.ring(g.under,foot.x,foot.y,radius,0xe95c16,0xffdb65,fade,8-3*u);
          for (const side of [-1,1]) {
            const x=foot.x+side*spread*32;
            const y=foot.y-4-spread*(side<0?12:6)-u*9;
            g.part?.('forge','flare-burst',u,x,y,{scale:0.65+0.36*spread,flip:side,alpha:fade});
          }
          g.part?.('forge','flare-burst',u,foot.x,foot.y-6-spread*22-u*10,
            {scale:1.08+0.31*spread,alpha:fade});
          if (u<0.61) {
            const hot=1-u/0.61;
            brush.burst(g.top,foot.x,foot.y-5,17+hot*15,7,0xffa825,0xfffbd3,hot,0.4);
          }
          for (let i=0;i<7;i++) {
            const angle=i*TAU/7;
            const x=snap2(foot.x+Math.cos(angle)*(14+u*69));
            const y=snap2(foot.y+Math.sin(angle)*(8+u*21)-Math.sin(Math.PI*u)*(12+i%3*8));
            g.top.rect(x,y,4,4).fill({color:i%2?0xffbe3e:0xffef9f,alpha:fade});
          }
        });
      }
    },
    fireBlast: {
      cast({follow,windup,angle}) {
        live(windup,(h,t,dt,g) => {
          const p=follow?.(); if(!p)return;
          const r=8+23*Math.min(1,t/0.74), x=p.x+Math.cos(angle)*(r+10), y=p.y+Math.sin(angle)*(r+10);
          brush.burst(g.top,x,y,r,9,0xdb521d,0xffce4b,1,1);
          brush.disc(g.top,x,y,r*0.35,0xfff3b8,1);
        });
      },
      projectile({follow,angle,life}) {
        live(life,(h,t,dt,g)=>{
          const p=follow();
          if(!p){h.age=h.life;return;}
          const dx=Math.cos(angle), dy=Math.sin(angle);
          for(let i=3;i>=1;i--) {
            g.part?.('forge','flame-wake',(h.age*4+i/3)%1,p.x-dx*i*14,p.y-dy*i*14,
              {rotation:angle,scale:1.3-i*0.15,alpha:1-i*0.12});
          }
          brush.burst(g.top,p.x,p.y,35,9,0xdb521d,0xffce4b,1,1);
          brush.disc(g.top,p.x,p.y,11,0xfff3b8,1);
        });
      },
      hit({ x, y, angle = 0 }) {
        columnHit(108)({x,y,groundY:y+10});
        live(0.54, (h, t, dt, g) => {
          const reach = 62 * (1 - (1 - t) ** 3);
          brush.ring(g.under,x,y+12,reach+12,0xc34322,0xffc350,1-t*t,8);
          if (t>0.18) flameColumn(g.top,x-20,y+8,(t-0.18)/0.82,76);
          for (let arm = 0; arm < 5; arm++) {
            const a = angle + arm * TAU / 5;
            g.part?.('forge', 'flame-wake', t, x + reach * Math.cos(a), y + reach * Math.sin(a),
              { rotation: a, scale: 1.15, alpha: 1 - t * t });
          }
        });
      }
    },
    firePunch: {
      cast: fireFlare('ember', 0.26, 1.15),
      release({follow,angle}) {
        live(0.44,(h,t,dt,g) => {
          const p=follow?.(); if(!p)return;
          const x=p.waistX??p.x, y=p.waistY??p.y;
          g.part?.('forge','blaze-fist',t,x+Math.cos(angle)*25,y+Math.sin(angle)*25,
            {scale:0.75,rotation:angle,alpha:1-t*t});
          brush.slash(g.top,x,y,26,angle,0.85,7,0xdb5122,0xffda60,1-t*t);
        });
      },
      hit({x,y,groundY=y}) {
        live(0.26,(h,t,dt,g)=>brush.burst(g.top,x,y,24*(1-t*0.5),7,0xff9028,0xffedad,1-t,2));
        live(0.8,(h,t,dt,g)=>g.part?.('forge','coal-scar',t,x,groundY,{layer:'under',scale:0.72,alpha:1-t}));
      }
    }
  };

  // Stepped, translucent wing pairs on each of the four sound pulses.
  function buzzWing(g,x,y,angle,size,opacity) {
    const b=pixelBrush(g,{x,y},angle,size);
    for(const side of [-1,1]) {
      const wing=(coords,color,alpha)=>b.poly(coords.map((v,i)=>i%2?v*side:v),color,alpha*opacity);
      wing([0,0,6,-13,17,-25,23,-24,22,-15,17,-7,8,-3,2,-2],0x486827,0.96);
      wing([2,-3,7,-13,18,-22,20,-21,18,-15,13,-9],0xd6ed8b,0.94);
      wing([-1,-1,-11,-4,-19,-14,-18,-20,-12,-22,-4,-17,0,-9,3,-4],0x45662b,0.97);
      wing([-1,-3,-9,-7,-15,-15,-14,-18,-9,-17,-3,-10],0xb4df61,0.95);
      wing([0,-4,-8,-10,-11,-17,-4,-12,4,-7,9,-8,5,-5],0xe5f4a5,0.90);
    }
    b.poly([-4,-2,6,-2,9,0,5,2,-5,2],0x46652e,opacity);
  }

  function insectPoint(g,x,y,angle,length,width,edge,face,core,alpha=1) {
    const b=pixelBrush(g,{x,y},angle,1);
    b.poly([0,-width,length*0.51,-width*0.52,length,0,length*0.54,width*0.5,0,width],edge,alpha);
    b.poly([0,-width*0.62,length*0.54,-width*0.27,length*0.89,0,length*0.46,width*0.27,1,width*0.47],face,alpha);
    b.poly([1,-2,length*0.74,0,1,2],core,alpha);
  }

  // The trail records screen-facing stamps at successive world positions, including the turn back.
  function insectRush(follow,angle,color,style,seconds) {
    const position=()=>{
      const p=follow?.();
      if(!p || style!=='cone') return p;
      return {...p,x:p.waistX??p.x,y:p.waistY??p.y};
    };
    const origin=position();
    if(!origin) return;
    const track=[];
    live(seconds+0.32,(h,t,dt,g)=>{
      const p=position();
      if(p && h.age<seconds && (!track.length || Math.hypot(track.at(-1).x-p.x,track.at(-1).y-p.y)>10)) {
        track.push({x:p.x,y:p.y,foot:p.footY,born:h.age});
      }
      const last=track.at(-1);
      if(!last) return;
      for(let i=1;i<track.length;i++) {
        const a=track[i-1],b=track[i],fade=1-clamp((h.age-b.born)/0.32,0,1);
        if(fade<=0) continue;
        const width=(style==='cone'?10:15)*fade;
        g.top.poly([snap2(a.x),snap2(a.y-width*0.4),snap2(b.x),snap2(b.y-width),
          snap2(b.x),snap2(b.y+width),snap2(a.x),snap2(a.y+width*0.35)]).fill({color,alpha:0.32*fade});
      }
      if(p && h.age<0.29 && style==='cone') {
        const len=Math.min(125,Math.hypot(p.x-origin.x,p.y-origin.y));
        if(len>4) insectPoint(g.top,p.x+Math.cos(angle)*4,p.y+Math.sin(angle)*4,angle+Math.PI,len,22,0x74aa42,0xbce659,0xf3ffba);
      }
      if(style==='tracks') {
        for(let i=0;i<track.length;i+=2) {
          const a=track[i],b=pixelBrush(g.under,{x:a.x,y:a.foot},angle);
          b.poly([-9,-4,7,-4,3,-2,-9,-1],0x493c36,0.55*(1-t));
          b.poly([-8,4,6,4,3,6,-8,7],0x413d39,0.46*(1-t));
        }
      }
    });
  }

  function pollenCluster(g, x, y, r, alpha = 1) {
    const grain = pixelBrush(g, {x,y}, 0, r / 16);
    grain.poly([-17,-4,-13,-6,-13,-12,-7,-12,-4,-16,1,-14,6,-17,10,-12,15,-10,14,-5,18,-1,15,3,15,9,10,10,7,15,3,14,-2,17,-6,13,-12,13,-13,7,-17,6],0x99501f,alpha);
    grain.poly([-13,-5,-9,-10,-3,-11,2,-13,7,-10,11,-9,12,-4,14,0,10,6,6,11,-2,12,-8,9,-11,5],0xee9a22,alpha);
    grain.poly([-10,-5,-5,-9,2,-10,6,-7,2,-3,-2,-3,-5,1,-10,0],0xffdc64,alpha);
    grain.poly([2,2,6,1,8,4,5,7,2,6],0xce741e,alpha);
    grain.poly([-10,3,-7,1,-5,4,-8,6],0xffef97,alpha);
  }

  function danceWings(g,x,y,opening,alpha) {
    for (const side of [-1,1]) {
      const wing = pixelBrush(g,{x,y});
      const tile = (coords,color) => wing.poly(coords.map((v,i)=>i%2?v:v*opening*side),color,alpha);
      tile([1,0,7,-22,21,-43,37,-50,50,-48,56,-40,55,-27,45,-10,27,1,11,3],0x9c326e);
      tile([5,-2,11,-22,25,-40,40,-45,49,-41,50,-30,40,-14,24,-4],0xf56ba2);
      tile([9,-4,19,-27,30,-38,40,-40,43,-34,35,-25,28,-23,20,-10],0x75d8ed);
      tile([7,-2,13,-17,26,-30,33,-28,26,-17,19,-15,14,-6],0xffd653);
      tile([25,-13,33,-22,41,-24,43,-18,38,-13,29,-10],0xffb2c8);
      tile([2,1,20,-1,36,5,40,13,33,23,21,27,9,21,5,11],0xa03576);
      tile([7,3,19,2,32,7,33,14,25,21,17,20,12,14],0x78cfca);
      tile([9,4,20,4,25,8,20,15,14,15],0xffce5c);
    }
  }

  function insectWaist(follow) {
    const p=follow?.();
    return p && {x:p.waistX??p.x, y:p.waistY??p.y, floor:p.footY??p.y};
  }

  function flightTrace(follow,angle,tint,seconds,scissor) {
    const trail=[];
    live(seconds,(h,t,dt,g)=>{
      const p=insectWaist(follow);
      if(p && (!trail.length || Math.hypot(trail.at(-1).x-p.x,trail.at(-1).y-p.y)>5)) trail.push({...p,born:h.age});
      while(trail.length && h.age-trail[0].born>0.21) trail.shift();
      for(let i=1;i<trail.length;i++){
        const a=trail[i-1],b=trail[i],fade=1-(h.age-a.born)/0.21;
        for(const side of scissor?[-1,1]:[0]) {
          const offset=side*8, w=scissor?2:4;
          g.top.poly([snap2(a.x),snap2(a.y+offset),snap2(b.x),snap2(b.y+offset-w),snap2(b.x),snap2(b.y+offset+w)]).fill({color:tint,alpha:fade});
        }
      }
      if(p && tint===0xc6fa55 && t<0.90){
        for(const side of [-1,1]) brush.slash(g.top,p.x,p.y,24,angle+side*1.59,0.80,4,0x76b845,0xd2fc5f,0.73);
      }
    });
  }

  function scaleChips(g,x,y,age,fade) {
    for(let i=0;i<9;i++){
      const side=Math.cos(i*2.4), bx=x+side*(15+age*(31+i*4)), by=y-10-Math.sin(i+1)*13-32*Math.sin(age*3.6)+age*45;
      const b=pixelBrush(g,{x:bx,y:by},side*(0.5+age*2));
      b.poly([-5,-5,2,-6,7,-2,3,5,-3,7,-6,1],0x926332,fade);
      b.poly([-3,-4,2,-5,4,-2,0,2,-4,3],0xffce62,fade);
    }
  }

  function dragonCore(g,x,y,r,edge,face,opacity=1) {
    const b=pixelBrush(g,{x,y},0,r/15);
    b.poly([-15,-4,-10,-12,-3,-15,5,-14,12,-10,15,-2,12,8,6,13,-4,14,-12,8],edge,opacity);
    b.poly([-11,-3,-7,-9,0,-12,8,-8,11,-2,8,5,2,10,-6,9,-10,4],face,opacity);
    b.poly([-6,-4,-2,-8,4,-7,7,-3,4,2,-2,4,-6,1],0xffffed,opacity);
  }

  function gatherCore(follow,angle,windup,edge,face,reach,up) {
    live(windup,(h,t,dt,g)=>{
      const p=insectWaist(follow);if(!p)return;
      const x=p.x+Math.cos(angle)*reach,y=p.y+Math.sin(angle)*reach-up;
      for(let i=0;i<9;i++){
        const u=(i/9+h.age*1.85)%1, a=i*2.4+u*0.43;
        const rad=(1-u)*48+8,sz=3+i%3;
        g.top.rect(snap2(x+Math.cos(a)*rad),snap2(y+Math.sin(a)*rad),sz,sz).fill({color:i%2?face:0xffffe9,alpha:0.75});
      }
      dragonCore(g.top,x,y,5+15*t,edge,face);
    });
  }

  function lanceColumn(g,x,y,height,width,edge,face,alpha) {
    const b=pixelBrush(g,{x,y});
    for(const [scale,color] of [[1,edge],[0.70,face],[0.32,0xffffeb]]){
      const w=width*scale;
      b.poly([-w,0,-w*0.80,-height*0.42,-w*0.48,-height,w*0.36,-height,w*0.73,-height*0.42,w,0],color,alpha);
    }
  }

  function dragonDart(g,x,y,a,size) {
    const b=pixelBrush(g,{x,y},a,size);
    b.poly([-78,2,-48,-4,-24,-6,-8,-3,1,-8,5,-12,9,-7,15,-5,20,0,13,5,2,7,-12,4,-38,1,-66,4],0x354474);
    b.poly([-69,2,-43,-2,-21,-4,-7,0,-14,2,-37,0],0x8199ec);
    b.poly([-7,-3,0,-6,5,-10,7,-5,13,-4,17,0,9,3,-1,5,-9,2],0x63c6ae);
    b.poly([0,-4,6,-7,7,-3,13,-2,6,0,-3,1],0xcdffd8);
    b.poly([9,-2,12,-1,10,1,8,0],0x403563);
  }

  // Use short pixel segments so a curved band keeps a stepped edge when rotated.
  function band(g, points, width, color, alpha=1) {
    if (points.length<2 || alpha<=0 || width<=0) return;
    const left=[], right=[];
    for (let i=0;i<points.length;i++){
      const [x,y]=points[i], a=points[Math.max(0,i-1)], b=points[Math.min(i+1,points.length-1)];
      const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      const dx=(a[1]-b[1])*width/len,dy=(b[0]-a[0])*width/len;
      left.push(snap2(x+dx),snap2(y+dy));right.unshift(snap2(x-dx),snap2(y-dy));
    }
    g.poly(left.concat(right)).fill({color,alpha});
  }
  function fleck(g,x,y,size,color,alpha=1){
    g.rect(snap2(x),snap2(y),size,size).fill({color,alpha});
  }
  function cinders(g,p,t,fade,strength=1){
    for(let i=0;i<17;i++){
      const u=(i/17+t*(0.75+i%3*0.1))%1,a=i*2.40, r=12+(i%5)*3+18*u;
      const x=p.x+Math.cos(a)*r*strength,y=p.y+Math.sin(a)*r*0.66-u*25;
      const b=pixelBrush(g,{x,y},a+u,0.55+(1-u)*0.5);
      b.poly([-6,1,-5,-4,-1,-9,4,-5,7,0,4,6,-3,6],i%3?0xfb833a:0xb7442c,fade*(1-u*0.6));
      b.poly([-3,1,0,-5,4,-2,4,1,0,4],0xffdf75,fade);
    }
  }
  function soot(g,x,y,k,opacity){
    const b=pixelBrush(g,{x,y},0,k);
    b.poly([-20,1,-15,-4,-6,-6,0,-4,8,-5,17,-2,21,2,9,5,1,4,-9,6,-16,4],0x513c40,opacity);
    b.poly([-14,1,-7,-2,6,-3,12,0,6,2,-8,3],0x352d34,opacity);
  }
  function riotFlames(layer, center, age, radius, flash, opacity=1) {
    // The staggered lobes rotate around the sprite, then fold into a white-hot centre.
    for (let i=0; i<9; i++) {
      const phase=i*TAU/9+age*4;
      const x=center.x+Math.cos(phase)*radius*0.60;
      const y=center.y+Math.sin(phase)*radius*0.45;
      const brush=pixelBrush(layer,{x,y},Math.sin(phase)*0.52,radius/35);
      brush.poly([-14,9,-18,2,-14,-10,-8,-13,-6,-24,1,-15,6,-19,7,-10,14,-9,17,1,12,10,3,14,-7,14],0xd04b2c,opacity);
      brush.poly([-11,6,-13,0,-8,-7,-5,-15,-1,-8,5,-11,10,-4,12,2,7,9,-3,11],0xff9736,opacity);
      brush.poly([-7,5,-7,-1,-3,-9,1,-4,5,-7,7,1,5,6,-1,8],flash?0xfff8cd:0xffda69,opacity);
    }
    if (flash) {
      const core=pixelBrush(layer,center,age*1.5,radius/30);
      core.poly([-19,-3,-12,-6,-18,-17,-5,-11,0,-23,6,-9,16,-13,12,-2,26,2,12,6,15,17,3,12,-4,22,-8,11,-21,14,-14,4],0xfff2a4,opacity);
      core.poly([-13,-3,-6,-5,-5,-12,2,-7,7,-13,7,-4,16,0,8,5,10,10,1,7,-6,14,-7,6,-16,5],0xfffff2,opacity);
    }
  }
  function shadeMist(layer,x,y,age,radius,alpha=1) {
    for(let i=0;i<9;i++){
      const a=i*2.40+age*0.8, r=radius*(0.35+0.12*(i%4));
      const b=pixelBrush(layer,{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*0.74-age*8},a*0.15,radius/34);
      b.poly([-12,-3,-9,-10,-2,-13,7,-11,13,-4,12,4,7,11,-2,13,-10,8],0x4b315f,alpha);
      b.poly([-8,-4,-4,-9,3,-9,9,-3,6,3,-2,6,-8,1],i%3?0x80509b:0xac79bd,alpha);
    }
  }
  function wraithGate(layer,x,y,size,age,spiked=false) {
    if(size<0.03)return;
    const rim=[];
    for(let i=0;i<=32;i++){
      const a=i*TAU/32, r=spiked&&i%2?1.50:1;
      rim.push([snap2(x+Math.cos(a)*17*size*r),snap2(y+Math.sin(a)*28*size*r)]);
    }
    layer.poly(rim.flat()).fill({color:0x291634,alpha:0.93});
    band(layer,rim,2,0x9954c4);
    const spiral=[];
    for(let i=0;i<=38;i++){const u=i/38,a=u*TAU*2+age*7;
      spiral.push([x+Math.cos(a)*15*u*size,y+Math.sin(a)*24*u*size]);}
    band(layer,spiral,2,0xbb72d6);
  }
  function rakingClaw(layer,x,y,angle,scale,alpha=1) {
    const b=pixelBrush(layer,{x,y},angle,scale);
    b.poly([-18,-6,-9,-14,5,-14,19,-7,17,5,8,12,-7,12,-17,5],0x34223f,alpha);
    b.poly([-12,-5,-6,-10,6,-10,13,-5,9,5,-4,8,-11,3],0x995bbe,alpha);
    for(let k=-1;k<=1;k++){
      const y0=k*7,tip=41+(1-Math.abs(k))*10;
      b.poly([6,y0-3,20,y0-7,tip,y0+k*10-7,27,y0+k*6,14,y0+5,4,y0+4],0x462356,alpha);
      b.poly([9,y0,23,y0-4,tip-4,y0+k*10-6,20,y0+1],0xc589dc,alpha);
    }
  }
  // The leading jaws arrive before the carrier. Measure the gap to the defender
  // every frame so the hinge cannot run through the target on short casts.
  function venomDash(follow, foe, angle, bite) {
    const origin = insectWaist(follow);
    if (!origin) return;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let last = origin;
    live(bite ? 2.65 : 3.05, (h, t, dt, g) => {
      const caster = insectWaist(follow), target = insectWaist(foe);
      if (!caster) return;
      if (h.age < 0.32 && (caster.x-last.x)*dx+(caster.floor-last.floor)*dy > 0) last=caster;
      const span = Math.hypot(last.x-origin.x,last.floor-origin.floor);
      const fade = Math.min(1,(1-t)*7);
      if (span > 8) {
        if (bite) {
          for (let i=0;i<3;i++) {
            const offset=(i-1)*5, tail=i===1?0.04:0.20;
            band(g.under,[[origin.x+dx*span*tail,origin.floor+dy*span*tail+offset],[last.x,last.floor+offset]],i===1?2:3,
              i===1?0x9f64b2:0xc086db,(i===1?0.58:Math.max(0,1-h.age/0.62))*fade);
          }
        } else {
          for(let i=1;i<=10;i++) {
            const u=i/11, x=origin.x+(last.x-origin.x)*u, y=origin.floor+(last.floor-origin.floor)*u+(i%3-1)*3;
            g.under.rect(snap2(x),snap2(y),i%3===0?5:3,3).fill({color:0x9863a7,alpha:0.72*fade});
            if(h.age<0.48) {
              const mist=pixelBrush(g.under,{x,y:y-11},angle,0.55+u*0.44);
              mist.poly([-15,-2,-9,-7,5,-6,16,-1,11,3,-6,4],0xab83c5,Math.max(0,1-h.age/0.48)*0.40);
            }
          }
        }
      }
      if (!target || h.age>0.29) return;
      const gap=Math.hypot(target.x-caster.x,target.y-caster.y);
      if (bite && gap>65) {
        const ahead=Math.min(67,gap-12);
        venomMandibles(g.top,caster.x+dx*ahead,caster.y+dy*ahead,angle,14,1);
      } else if (!bite && gap>38) {
        insectPoint(g.top,caster.x+dx*11,caster.y+dy*11,angle,Math.min(43,gap-13),8,0x57326f,0xb47bce,0xead0ed,1);
      }
    });
  }

  function venomMandibles(layer,x,y,angle,gap,alpha) {
    const jaw=pixelBrush(layer,{x,y},angle,1.24);
    for (const side of [-1,1]) {
      jaw.poly([-21,0,-14,side*(gap+7),6,side*(gap+9),22,side*(gap+2),10,side*(gap+3),-11,side*gap,-17,side],0x542666,alpha);
      jaw.poly([-15,side*(gap+3),-9,side*(gap+6),7,side*(gap+6),19,side*(gap+2),0,side*(gap+3)],0xbf77de,alpha);
      for(let i=0;i<4;i++){
        const root=-10+i*8;
        jaw.poly([root,side*(gap+1),root+5,side*gap,root+2,side*(gap-(i===3?9:6))],0xffefff,alpha);
      }
    }
  }

  function venomFlecks(g,x,y,t) {
    for(let i=0;i<11;i++){
      const angle=i*2.40,travel=(24+i%4*5)*t;
      const px=x+Math.cos(angle)*travel,py=y+Math.sin(angle)*travel-28*Math.sin(Math.PI*t);
      g.rect(snap2(px),snap2(py),4,5).fill({color:i%3?0x9848ae:0xe4aafa,alpha:1-t});
    }
  }

  const venomContactPerformances = {
    venomBite:{
      cast({follow,windup,angle}){gatherCore(follow,angle,windup,0x85359c,0xf0b6f2,6,5);},
      release({follow,foe,angle}){venomDash(follow,foe,angle,true);},
      hit({x,y,groundY,angle,follow}){
        live(2.65,(h,t,dt,g)=>{
          const p=insectWaist(follow)??{x,y};
          if(h.age<0.33)venomMandibles(g.top,p.x,p.y,angle,3+12*Math.max(0,1-h.age/0.11),Math.min(1,(0.33-h.age)*12));
          if(h.age<0.12)brush.burst(g.top,x,y,14,6,0xc998db,0xfff4ff,1-h.age/0.12);
          if(h.age<0.40)venomFlecks(g.top,x,y,h.age/0.40);
          if(h.age<0.22)brush.ring(g.under,x,groundY,18+90*h.age,0xbc71ce,0xe4badf,1-h.age/0.22,3);
          const puddle=pixelBrush(g.under,{x:x-Math.cos(angle)*14,y:groundY},0,Math.min(1,h.age/0.38));
          puddle.poly([-19,-1,-13,-5,-3,-6,3,-4,11,-5,17,-2,19,2,11,5,-3,4,-11,5,-18,2],0x572a65,Math.min(1,(1-t)*9));
        });
      }
    },
    venomThrust:{
      cast({follow,windup,angle}){gatherCore(follow,angle,windup,0x9e57bd,0xffeafa,5,4);},
      release({follow,foe,angle}){venomDash(follow,foe,angle,false);},
      hit({x,y,angle,caster}){
        live(0.39,(h,t,dt,g)=>{
          const p=insectWaist(caster);
          if(p && h.age<0.29)insectPoint(g.top,p.x,p.y+5,angle,Math.min(56,Math.hypot(x-p.x,y-p.y)),8,0x633679,0xba76cc,0xf5c8ee,1-h.age);
          if(h.age<0.10)brush.burst(g.top,x,y,21,7,0xcc86db,0xfff4ff,1-h.age/0.10);
          venomFlecks(g.top,x,y,t);
        });
      }
    }
  };


  // The two throws share wet material, with different mass, height and landing silhouettes.
  function sludgeShape(layer, x, y, sx, sy, points, color, alpha=1, angle=0) {
    const xy=[], cos=Math.cos(angle), sin=Math.sin(angle);
    for(let i=0;i<points.length;i+=2) {
      const dx=points[i]*sx, dy=points[i+1]*sy;
      xy.push(snap2(x+dx*cos-dy*sin),snap2(y+dx*sin+dy*cos));
    }
    layer.poly(xy).fill({color,alpha});
  }
  function sludgeClot(layer,x,y,radius,angle=0,pulse=0) {
    const wide=radius*(1+0.12*Math.sin(pulse)), tall=radius*(1-0.15*Math.sin(pulse));
    function tile(shape,color) { sludgeShape(layer,x,y,wide,tall,shape,color,1,angle); }
    tile([-1,-0.30,-0.76,-0.75,-0.51,-0.76,-0.42,-1.05,0.06,-0.88,0.42,-0.96,0.54,-0.74,0.90,-0.58,0.86,-0.24,1.04,0.08,0.78,0.42,0.68,0.79,0.26,0.83,0.03,1.02,-0.32,0.73,-0.76,0.65,-0.79,0.39,-1.05,0.12],0x49225f);
    tile([-0.88,-0.29,-0.56,-0.68,-0.29,-0.65,-0.26,-0.88,0.12,-0.73,0.41,-0.77,0.5,-0.56,0.77,-0.48,0.69,0.05,0.87,0.16,0.52,0.48,0.18,0.40,-0.03,0.69,-0.35,0.48,-0.61,0.52,-0.65,0.19,-0.86,0.11],0x9656b0);
    tile([-0.70,-0.31,-0.50,-0.55,-0.18,-0.53,-0.07,-0.68,0.22,-0.55,0.34,-0.23,0.10,-0.08,-0.16,-0.20,-0.38,0.04,-0.59,-0.04],0xc391d4);
    tile([0.37,-0.33,0.51,-0.37,0.62,-0.22,0.55,-0.12,0.39,-0.16],0xd5dc64);
    tile([-0.62,0.27,-0.47,0.23,-0.43,0.37,-0.56,0.41],0xc9cf48);
  }
  function sludgePool(layer,x,y,w,h,alpha,time) {
    const rim=[-1,-0.08,-0.86,-0.49,-0.52,-0.65,-0.33,-0.88,-0.04,-0.80,0.22,-0.98,0.51,-0.77,0.80,-0.62,0.85,-0.28,1,0,0.93,0.39,0.61,0.68,0.39,0.72,0.14,0.95,-0.13,0.80,-0.42,0.93,-0.65,0.66,-0.90,0.55];
    sludgeShape(layer,x,y,w,h,rim,0x412048,alpha);
    sludgeShape(layer,x,y-2,w*0.93,h*0.86,rim,0x73318b,alpha);
    sludgeShape(layer,x-1,y-1,w*0.79,h*0.75,rim,0x59236b,alpha);
    sludgeShape(layer,x,y,w,h,[-0.73,-0.33,-0.56,-0.53,-0.30,-0.53,-0.22,-0.64,-0.04,-0.62,-0.12,-0.42,-0.45,-0.37,-0.58,-0.23],0xa863ad,alpha);
    fleck(layer,x+w*0.32,y-h*0.12,4,0xc9cf58,alpha*(0.8+0.15*Math.sin(time*6)));
  }
  function sludgePitch(heavy) {
    const radius=heavy?24:17, life=heavy?5.30:5.15;
    const hand=follow=>{
      const p=insectWaist(follow);
      return p && {x:p.x,y:p.y-(heavy?39:34)};
    };
    return {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=hand(follow);
          if(p)sludgeClot(g.top,p.x,p.y-8*t,radius*(0.18+0.82*t),-0.26+0.52*t,t*5);
        });
      },
      release({follow,zone}) {
        const p=hand(follow);
        if(!zone||!p)return;
        const x=zone.x,y=zone.y,flight=zone.delay;
        const dx=x-p.x,dy=y-p.y+8,sign=dx>=0?1:-1;
        const point=u=>({x:p.x+dx*u,y:p.y-8+dy*u-(heavy?115:78)*4*u*(1-u)});
        live(flight+life,(h,t,dt,g)=>{
          const age=h.age, elapsed=age-flight, u=clamp(age/flight,0,1);
          // Drops detach, hang briefly, then fall instead of following the missile through impact.
          for(let i=1;i<=(heavy?8:6);i++) {
            const born=i/9, after=age-born*flight;
            if(after<0 || after>0.46)continue;
            const q=point(born);
            const fade=1-after/0.46;
            const xx=q.x+sign*Math.sin(i*3)*5, yy=q.y+8+135*after*after;
            sludgeShape(g.top,xx,yy,3+i%3,5+i%3,[-1,-0.1,0,-1.4,0.8,-0.40,1,0.48,0.25,1,-0.8,0.64],0x71378a,fade);
            fleck(g.top,xx-1,yy-2,2,0xb47ac5,fade);
          }
          if(elapsed<0) {
            const q=point(u);
            sludgeClot(g.top,q.x,q.y,radius,sign*(-0.16+u*2.9),u*8.5);
            return;
          }
          const settle=clamp(elapsed/0.47,0,1), fade=clamp((life-elapsed)/0.8,0,1);
          sludgePool(g.under,x,y+2,(heavy?43:34)*(0.55+0.45*settle),(heavy?15:12)*(0.68+0.32*settle),fade,elapsed);
          if(elapsed<0.47) {
            const peak=1-settle*settle;
            const mound=[-1,0,-0.82,-0.27,-0.76,-0.53,-0.58,-0.40,-0.53,-0.93,-0.34,-0.74,-0.18,-0.94,-0.02,-0.69,0.18,-1.13,0.34,-0.83,0.58,-0.86,0.67,-0.47,0.81,-0.69,0.90,-0.28,1,0];
            sludgeShape(g.top,x,y,heavy?30:32,46*peak,mound,0x52265f,peak);
            sludgeShape(g.top,x-2,y-2,heavy?25:27,40*peak,mound,0x9c58b0,peak);
          }
          if(elapsed<0.43) {
            const k=elapsed/0.43,count=heavy?8:13;
            for(let i=0;i<count;i++){
              const a=i*2.399, d=(26+i%5*8)*k;
              const xx=x+Math.cos(a)*d,yy=y-12+Math.sin(a)*d*0.43-(26+i%4*9)*4*k*(1-k);
              sludgeShape(g.top,xx,yy,3+i%3,5+i%5,[-1,-0.2,-0.22,-1.3,0.68,-0.6,1,0.4,0.08,1,-0.74,0.68],0x79398e,1-k,a*0.32);
              fleck(g.top,xx-1,yy-3,3,0xd5a4d9,1-k);
            }
            if(heavy) {
              const ring=[];
              for(let i=0;i<=32;i++){const a=i*TAU/32;ring.push([x+Math.cos(a)*(28+38*k),y+Math.sin(a)*(9+15*k)]);}
              band(g.under,ring,2,0xc69fd5,1-k);
            }
          }
          if(!heavy && elapsed>0.28) {
            const curl=[];
            for(let i=0;i<=13;i++){const f=i/13;curl.push([x-17+7*Math.sin(5*f+elapsed*4)*f,y-4-f*23]);}
            band(g.top,curl,1.35,0xe3cfe7,fade*0.81);
          }
        });
      },
      hit({x,y}) {
        live(heavy?0.60:0.20,(h,t,dt,g)=>{
          if(t<0.25)brush.burst(g.top,x,y,27+4*t,7,0xb079c4,0xfff1ff,1-t*4);
          if(heavy)for(let i=-1;i<=1;i++) {
            const xx=x+i*8;
            band(g.top,[[xx,y-14],[xx+1,y-5],[xx-1,y+3+t*9]],2,0xb477c0,0.45*(1-t));
          }
        });
      }
    };
  }
  const sludgePerformances = {
    gunkPitch:sludgePitch(true),
    sludgePitch:sludgePitch(false),
    sludgeSurge:{
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow);
          if(!p)return;
          const grow=clamp(t/0.72,0,1),close=clamp((t-0.72)/0.13,0,1);
          if(close<1)sludgePool(g.under,p.x,p.floor,18+31*grow,7+10*grow,1-close,h.age);
          if(close>0)sludgeClot(g.top,p.x,p.y-6,31*close,-0.12,h.age*7);
        });
      },
      release({follow}) {
        const wave=follow?.()?.groundWave;
        if(!wave)return;
        live(wave.duration,(h,t,dt,g)=>{
          const r=wave.radius,wall=16+Math.min(20,r*0.11);
          const thick=Math.min(35,0.27*r), alpha=0.90-0.45*clamp((r-160)/410,0,1);
          function rim(depth,lift){
            const points=[];
            for(let i=0;i<=72;i++){
              const a=i*TAU/72, variation=Math.sin(5*a+0.3)*3+Math.cos(9*a-0.4)*2;
              const edge=r+depth+variation;
              points.push([wave.x+Math.cos(a)*edge,wave.y+Math.sin(a)*edge-lift]);
            }
            return points;
          }
          // The wall is hollow. Its leading lip keeps up with the simulated collision band.
          const ridgeline=rim(20,wall);
          band(g.under,rim(15,5),thick+4,0x4f2068,alpha);
          band(g.under,rim(12,10),thick,0x8f449e,alpha);
          band(g.under,ridgeline,Math.max(5,thick*0.58),0xaf6ac1,alpha);
          band(g.under,rim(7,wall-5),Math.max(3,thick*0.22),0x6c3486,alpha);
          for(let i=0;i<35;i++){
            const j=(i*2)%72,q=ridgeline[j];
            fleck(g.under,q[0]+Math.cos(j)*3,q[1]-4,3+i%4,i%3?0xb8ba52:0xe2dc80,alpha);
          }
        });
      },
      hit({x,y}) {
        live(0.25,(h,t,dt,g)=>brush.burst(g.top,x,y,23+7*t,7,0xc1add0,0xfff8d6,1-t));
      }
    }
  };

  function spectralOrb(layer,x,y,size,glow) {
    const b=pixelBrush(layer,{x,y},0,size);
    b.poly([-13,-4,-10,-10,-10,-18,-4,-11,3,-12,8,-20,9,-9,14,-4,14,4,8,12,-3,14,-12,7],0x799bdf,glow);
    b.poly([-10,-3,-7,-8,-8,-13,-3,-8,3,-9,7,-14,6,-6,10,-2,10,5,4,11,-4,10,-9,5],0xe5f7ff,glow);
    b.poly([-6,-3,-2,-7,4,-5,7,-2,5,5,0,8,-5,4],0x5169b4,glow);
    b.poly([-4,-4,1,-5,2,-2,-3,0],0xffffff,glow);
  }
  function spectralCurl(layer,x,y,scale,spin,alpha) {
    const path=[];
    for(let i=0;i<=14;i++){
      const u=i/14,a=spin+u*TAU*1.2;
      path.push([x+Math.cos(a)*(7-6*u)*scale,y+Math.sin(a)*(9-8*u)*scale]);
    }
    band(layer,path,2.7*scale,0x839fe1,alpha);
    band(layer,path,1.3*scale,0xf3fbff,alpha);
  }
  function spectralClaw(layer,x,y,angle,scale) {
    const b=pixelBrush(layer,{x,y},angle,scale);
    b.poly([-10,1,-8,-5,-2,-7,2,-16,7,-16,4,-6,11,-13,16,-11,8,-2,18,-6,21,-3,11,3,18,2,17,6,6,10,-2,9,-8,5],0x321d46);
    b.poly([-6,0,-3,-4,0,-3,4,-11,3,-3,10,-8,6,0,14,-2,7,4,1,6,-5,4],0x78468d);
    b.poly([1,0,4,-1,6,1,3,4,0,3],0xff8dc8);
  }
  function spectralCoffin(layer,origin,open,flash) {
    const b=pixelBrush(layer,origin,0,1.18);
    const shell=[-17,19,-20,-11,-12,-26,8,-28,18,-13,15,20,8,27,-9,28];
    b.poly(shell,0x281a37);
    b.poly([-13,17,-16,-10,-10,-22,5,-24,13,-11,11,17,6,23,-8,24],open||flash?0xf6c65b:0x623c79);
    if(!open) {
      for(const y of [-12,-2,9]) b.poly([-12,y,10,y-3,11,y+2,-12,y+6],flash?0x408c86:0x9e71ae);
      return;
    }
    b.poly([-26,19,-30,-13,-24,-24,-17,-22,-14,19,-20,28],0x644145);
    b.poly([-24,17,-27,-12,-23,-18,-20,-17,-18,15],0xbc834b);
    b.poly([-10,16,-12,-8,-7,-18,4,-19,9,-8,8,15,3,19,-5,20],0x39294e);
  }
  function floatingShade(layer,x,y,age,alpha) {
    const b=pixelBrush(layer,{x,y:y+Math.sin(age*6)*3},0,0.85);
    b.poly([-13,16,-14,-10,-10,-20,-3,-24,5,-23,13,-16,15,-8,11,16,6,22,0,17,-8,23],0x533264,alpha);
    b.poly([-10,14,-10,-9,-6,-17,0,-20,7,-17,10,-10,9,11,5,17,0,13,-6,18],0x9355a9,alpha);
    b.poly([-8,-8,-1,-5,-3,-1,-8,-4,2,-5,8,-9,7,-4,3,-1],0x542544,alpha);
    b.poly([-2,4,3,3,5,6,3,10,-2,9],0x452438,alpha);
  }
  const spectralPerformances={
    wanderingWisp:{
      cast({follow,foe,windup}){
        const p=insectWaist(follow),dest=insectWaist(foe),id=follow?.()?.actionId;
        if(!p||!dest)return;
        const flight=windup+0.85;
        live(flight+1.65,(h,t,dt,g)=>{
          const actual=foe?.(),age=h.age,origin=insectWaist(follow)??p,end=insectWaist(foe)??dest;
          if(age<windup){
            for(let i=0;i<6;i++){
              const a=i*TAU/6+age*3,r=32-9*age/windup;
              const x=origin.x+Math.cos(a)*r,y=origin.y-6+Math.sin(a)*r*0.65;
              fleck(g.top,x,y,4,0xe3f9ff);
              band(g.top,[[x-2,y+4],[x+1,y],[x+5,y-1]],1.3,0x91b4ed);
            }
          }else if(age<flight){
            const u=(age-windup)/0.85,travel=clamp((u-0.18)/0.70,0,1);
            const x=origin.x+(end.x-origin.x)*travel;
            const y=origin.y+(end.y-origin.y)*travel-16-24*clamp(u/0.18,0,1)
              -13*Math.sin(Math.PI*travel)+14*clamp((u-0.88)/0.12,0,1);
            spectralOrb(g.top,x,y,0.96,1);
          }else if(actual?.confuseAction===id && actual.confused) {
            const contact=age-flight;
            for(let i=0;i<6;i++){
              const a=i*TAU/6+contact*5;
              spectralCurl(g.top,end.x+Math.cos(a)*21,end.y-31+Math.sin(a)*8,0.72,a,0.94);
            }
            if(contact<0.10) brush.ring(g.top,end.x,end.y-26,13+120*contact,0x8daaf1,0xf4faff,1-contact*10,3);
          }
        });
      },release(){},hit(){}
    },
    sealedCasket:{
      cast({follow,foe,windup,angle}){
        const start=insectWaist(follow),initial=insectWaist(foe),id=follow?.()?.actionId;
        if(!start||!initial)return;
        const dir=Math.cos(angle)>=0?1:-1;
        let draggedFrom=null;
        live(windup+5.85,(h,t,dt,g)=>{
          const p=insectWaist(follow)??start,end=insectWaist(foe)??initial,victim=foe?.(),age=h.age;
          const cast=age-windup,held=victim?.coffinAction===id && victim.coffinHeld;
          if(held&&!draggedFrom)draggedFrom={...end};
          if(draggedFrom && cast>=0.70) {
            const u=clamp((cast-0.70)/0.25,0,1);
            band(g.under,[[draggedFrom.x,draggedFrom.floor],[draggedFrom.x+(start.x-draggedFrom.x)*u,draggedFrom.floor+(start.floor-draggedFrom.floor)*u]],1.6,0x393242,clamp((1-t)*5,0,0.75));
          }
          if(cast<0.1 || (held && cast<0.96)){
            const reach=clamp(cast/0.10,0,1);
            for(let i=0;i<6;i++){
              const a=i*TAU/6+0.4, f=clamp(age/0.17,0,1),w=(i-2.5)*4;
              const cx=p.x+Math.cos(a)*35*f,cy=p.y+Math.sin(a)*30*f;
              const x=cx+(end.x+Math.cos(a)*13-cx)*reach,y=cy+(end.y+Math.sin(a)*14-cy)*reach;
              const path=[[p.x,p.y],[p.x+(x-p.x)*0.40+Math.cos(a)*8,p.y+(y-p.y)*0.40+w],
                [p.x+(x-p.x)*0.74,p.y+(y-p.y)*0.74+w*Math.sin(age*6+i)*0.8],[x,y]];
              band(g.top,path,3.6,0x311936);band(g.top,path,1.7,0x9863b7);
              spectralClaw(g.top,x,y,reach>0.6?angle:a,0.72);
            }
          }
          if(!draggedFrom || cast<0.70 || (!held && cast<3.25) || cast>3.57)return;
          const at={x:start.x,y:start.floor-28};
          const open=cast<1.22||cast>3.18;
          spectralCoffin(g.top,at,open,cast<0.83||cast>3.47);
          if(open) spectralCurl(g.top,at.x,at.y,1.55,-age*7,0.98);
          if(cast>1.32 && cast<3.15) {
            const alpha=Math.min(1,(cast-1.32)*4,(3.15-cast)*7);
            for(const sign of [-1,1]) floatingShade(g.top,at.x+sign*16,at.y-40,age+sign,alpha);
          }
        });
      },release(){},
      hit({x,y,groundY,final,angle}){
        live(final?0.45:0.17,(h,t,dt,g)=>{
          brush.burst(g.top,x,y,final?44:22,final?11:6,0x994dc2,0xfff1ff,1-t);
          if(!final)return;
          for(let i=0;i<9;i++){
            const a=i*2.4,dx=Math.cos(a)*(10+42*t)+Math.cos(angle)*14*t;
            const b=pixelBrush(g.top,{x:x+dx,y:y+Math.sin(a)*(7+20*t)-24*t},0,0.70*(1-t));
            b.poly([-7,-2,-4,-7,3,-7,8,-1,6,5,-1,8,-7,4],0x823e9c,1-t);
          }
          brush.ring(g.under,x,groundY,18+65*t,0x9364b2,0xdbc7ea,1-t,4);
        });
      }
    }
  };


  function venomMouth(at,angle) {
    return {x:(at.waistX ?? at.x)+Math.cos(angle)*16,
      y:(at.waistY ?? at.y)-8+Math.sin(angle)*12};
  }

  function venomBead(layer,x,y,r,alpha=1) {
    const b=pixelBrush(layer,{x,y},0,r/8);
    b.poly([-8,-3,-5,-7,2,-8,7,-4,8,2,4,7,-3,8,-8,3],0x51255f,alpha);
    b.poly([-6,-3,-3,-6,3,-5,5,-2,4,4,-1,6,-5,3],0xc859cf,alpha);
    b.poly([-4,-3,-2,-5,1,-5,1,-3,-2,-2],0xf4c6ed,alpha);
  }

  function gasCurl(layer,x,y,rx,ry,phase,alpha) {
    const points=[];
    for(let i=0;i<=24;i++){
      const u=i/24,a=phase+u*TAU*1.35;
      points.push([x+Math.cos(a)*rx*(1-u*0.82),y+Math.sin(a)*ry*(1-u*0.82)]);
    }
    band(layer,points,Math.max(2,rx*0.19),0x703378,alpha);
    band(layer,points,Math.max(1,rx*0.095),0xdd8fdd,alpha);
  }

  const venomStatusPerformances = {
    coilingPoisonGas:{
      cast({follow,angle,windup}){
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const m=venomMouth(at,angle);
          gasCurl(g.top,m.x,m.y,3+7*t,3+5*t,-1,0.8);
        });
      },
      release({follow,foe,zone,angle}){
        const from=follow?.(), target=foe?.();
        if(!from || !zone)return;
        const start=venomMouth(from,angle);
        const end={x:zone.x,y:zone.y-(target?target.footY-target.y:28)};
        live(1.02,(h,t,dt,g)=>{
          const at=follow?.(),mouth=at?venomMouth(at,angle):start;
          const head=clamp(h.age/0.1,0,1),tail=clamp((h.age-0.72)/0.31,0,1);
          const ink=clamp(h.age*7,0.18,1)*(1-tail*0.68);
          const pos=u=>[mouth.x+(end.x-mouth.x)*u,mouth.y+(end.y-mouth.y)*u+Math.sin(u*8-h.age*7)*5*Math.sin(Math.PI*u)];
          const points=[];
          for(let i=0;i<=32;i++)points.push(pos(tail+(head-tail)*i/32));
          band(g.top,points,6,0x743778,ink);
          band(g.top,points,3.3,0xc16ac6,ink);
          const roll=clamp((h.age-0.12)/0.29,0,1);
          for(let i=1;i<=7;i++){
            const u=i/8;if(u<tail||u>head||roll<0.1)continue;
            const [x,y]=pos(u), sign=i%2?1:-1;
            gasCurl(g.top,x,y+sign*5,roll*(5+i%3),roll*(4+i%3),sign*(1.4+0.5*h.age),ink);
          }
          const cloud=clamp((h.age-0.18)*4.7,0,1),fade=1-clamp((h.age-0.73)/0.28,0,1);
          if(cloud>0)for(let i=0;i<3;i++)gasCurl(g.top,end.x+4*Math.sin(i),end.y+6-i*9,
            (21-i*3)*cloud,(10-i)*cloud,0.4*i-0.6*h.age,fade);
        });
      }
    },
    toxicSpittle:{
      cast({follow,angle,windup}){
        live(windup,(h,t,dt,g)=>{const at=follow?.();if(at){const p=venomMouth(at,angle);venomBead(g.top,p.x,p.y,4+4*t);}});
      },
      release({follow,foe,zone,angle}){
        const at=follow?.(),target=foe?.();if(!at||!zone)return;
        const m=venomMouth(at,angle),endY=zone.y-(target?target.footY-target.y:25);
        live(zone.delay+0.59,(h,t,dt,g)=>{
          if(h.age<zone.delay){
            for(let i=3;i>=0;i--){
              const u=clamp((h.age-i*0.024)/zone.delay,0,1);
              if(i&&u===0)continue;
              venomBead(g.top,m.x+(zone.x-m.x)*u,m.y+(endY-m.y)*u-68*4*u*(1-u),
                i?4.7-i*0.7:9,i?0.72:1);
            }
          }else if(zone.affected){
            const u=clamp((h.age-zone.delay)/0.59,0,1);
            for(let i=0;i<14;i++){
              const a=i*2.40,r=(13+(i%5)*7)*u;
              fleck(g.top,zone.x+Math.cos(a)*r,endY+Math.sin(a)*r*0.67-u*18,3+(i%3)*2,
                i%3===0?0xe58fe6:0x9a43bd,1-u);
            }
          }
        });
      }
    },
    castToxicSpikes:{
      cast({follow,windup}){
        live(windup,(h,t,dt,g)=>{
          const p=follow?.();if(!p)return;
          for(let i=0;i<5;i++){
            const a=i*2.40+t*1.2,r=3+4*t;
            fleck(g.top,p.x+Math.cos(a)*r,p.y-23+Math.sin(a)*r,4,i%2?0xe483e6:0xffd6fb,t);
          }
        });
      },
      release({follow,zone}){
        const p=follow?.();if(!p||!zone)return;
        const ax=p.x,ay=p.y-24;
        live(zone.delay,(h,t,dt,g)=>{
          const gather=Math.min(1,h.age/0.15);
          const k=clamp((h.age-0.15)/(zone.delay-0.15),0,1);
          for(const [i,tip] of zone.spikes.entries()){
            const sx=ax+(zone.x-ax)*0.31*gather,sy=ay+(zone.y-48-ay)*0.31*gather;
            const x=sx+(tip.x-sx)*k+Math.cos(i*2.40)*7*(1-k);
            const y=sy+(tip.y-sy)*k-30*Math.sin(Math.PI*gather/2)*(1-k)-29*Math.sin(Math.PI*k)+Math.sin(i)*5*(1-k);
            const b=pixelBrush(g.top,{x,y},i*0.46*(1-k),0.7+0.25*k);
            b.poly([-6,1,-2,-2,-1,-8,1,-8,2,-2,6,2,1,4,-4,3],0xa751be);
            b.poly([-3,0,0,-6,1,-3,0,1],0xffccfc);
          }
        });
      }
    }
  };
  const refreshPerformance = {
    cast({follow,windup}) {
      live(windup,(h,t,dt,g)=>{
        const p=insectWaist(follow);
        if(!p)return;
        const x=snap2(p.x+13), y=snap2(p.y-12), alpha=Math.sin(t*Math.PI);
        g.top.rect(x-5,y-1,10,2).rect(x-1,y-6,2,12).fill({color:0xf2a9cd,alpha});
        g.top.rect(x-2,y-2,4,4).fill({color:0xfff8fa,alpha});
      });
    },
    release(){},
    hit({x,y}){
      // The two ribbon halves peel away from the caster as the ailment clears.
      live(0.66,(h,t,dt,g)=>{
        const fade=Math.min(1,(1-t)*4);
        for(const side of [-1,1]){
          const pts=[];
          for(let i=0;i<=9;i++){
            const u=i/9, a=u*1.92+0.2+t*0.82;
            pts.push([snap2(x+side*(Math.sin(a)*(13+t*16)+8*t)),snap2(y+14-u*23-16*t)]);
          }
          band(g.top,pts,4,0xa1c4a9,fade);
          band(g.top,pts.slice(4,9),2,0xe9ffe7,fade);
          const tip=pts[9];
          g.top.rect(tip[0]-2,tip[1]-4,4,6).fill({color:0xffd6ec,alpha:fade});
        }
      });
    }
  };
  // Chains are drawn as open, stepped links so both silhouettes stay legible at close range.
  function drawFateChain(layer, hand, chest, sag, reach, alpha) {
    const dx = chest.x - hand.x, dy = chest.y - hand.y;
    const count = Math.max(2, Math.ceil(Math.hypot(dx, dy) / 9));
    for (let i = 0; i <= count * reach; i++) {
      const u = i / count, x = hand.x + dx * u;
      const y = hand.y + dy * u + sag * 4 * u * (1 - u);
      const angle = Math.atan2(dy + sag * 4 * (1 - 2 * u), dx);
      const b = pixelBrush(layer, {x, y}, angle, 1);
      if (i % 2) {
        b.poly([-6,-1,-2,-3,4,-3,6,-1,4,1,-3,1], 0x472361, alpha);
        b.poly([-4,-2,3,-2,4,0,-3,0], 0xcb7cf6, alpha);
      } else {
        b.poly([-6,-1,-3,-5,3,-5,6,-1,3,-2,-2,-2,-4,0], 0xe5a3ff, alpha);
        b.poly([-6,-1,-3,3,3,3,6,-1,6,1,3,5,-3,5,-6,1], 0x713697, alpha);
      }
    }
  }
  const fateBondPerformance = {
    cast({follow,windup}) {
      live(windup, (h,t,dt,g) => {
        const p = insectWaist(follow);
        if (!p) return;
        if (h.age < 0.23) {
          const u = h.age / 0.23;
          for (let i = 0; i < 6; i++) {
            const x = snap2(p.x + (i - 2.5) * 7);
            const y = snap2(p.floor - 13 - u * 37 - (i % 3) * 5);
            g.top.rect(x, y, 2, 12 + 2 * (i % 3)).fill({color:i % 2 ? 0x7439a2 : 0x4a236d,alpha:1 - u * 0.4});
          }
        }
        const u = clamp((h.age - windup + 0.30) / 0.30, 0, 1);
        if (u <= 0) return;
        for (let i = 0; i < 7; i++) {
          const angle = i * Math.PI * 2 / 7 - 0.23;
          const radius = (26 + u * 64) * (i % 2 ? 0.84 : 1);
          const b = pixelBrush(g.top, p, angle, 1);
          const bend = i % 2 ? -8 : 8;
          b.poly([4,-4,radius*0.47,bend-5,radius*0.74,-3,radius,0,radius*0.75,3,radius*0.48,bend+6,4,4],0x492661,0.91);
          b.poly([7,-4,radius*0.47,bend-6,radius*0.74,-4,radius,0,radius*0.74,-2,radius*0.47,bend-3],0xb677dc,0.94);
        }
      });
    },
    release({follow,foe,angle}) {
      live(2, (h,t,dt,g) => {
        const owner = follow?.(), target = foe?.();
        if (!owner?.bondActive || !target) return;
        const p = {x:(owner.waistX ?? owner.x) + Math.cos(angle) * 13, y:(owner.waistY ?? owner.y) + Math.sin(angle) * 7};
        const fade = Math.min(1,(2-h.age)/0.11), reach = Math.min(1,h.age/0.14);
        if (h.age < 0.42) {
          const extra = Math.min(1,(0.42-h.age)/0.16);
          for (const side of [-1,1]) {
            drawFateChain(g.top, p, {x:target.x + Math.cos(angle)*10,y:target.y + side*9}, side*14, reach, extra*0.9);
          }
        }
        drawFateChain(g.top, p, target, 8, reach, fade);
      });
    },
    hit({x,y,angle=0}) {
      // The confirmed mutual knockout pulls the links tight and breaks them outward at each body.
      live(0.38, (h,t,dt,g) => {
        for (let i=0;i<7;i++) {
          const a = angle + i*Math.PI*2/7;
          const radius = 9 + 26*t;
          const tip = {x:x+Math.cos(a)*radius,y:y+Math.sin(a)*radius*0.72};
          const b = pixelBrush(g.top,tip,a,1);
          b.poly([-6,-2,-3,-4,4,-4,5,-2,-2,-2,-4,0],0xe2acff,1-t);
        }
      });
    }
  };
  // Screen-space pixel steps give the spheres a dark edge and one deliberately off-centre glint.
  function mindPearl(layer,x,y,r,edge,core,light,alpha=1) {
    const a=Math.max(2,Math.round(r*.44)), b=Math.max(3,Math.round(r*.79));
    x=snap2(x); y=snap2(y); r=Math.max(3,Math.round(r));
    layer.poly([x-a,y-r,x+a,y-r,x+a,y-b,x+b,y-b,x+b,y-a,x+r,y-a,x+r,y+a,
      x+b,y+a,x+b,y+b,x+a,y+b,x+a,y+r,x-a,y+r,x-a,y+b,x-b,y+b,x-b,y+a,x-r,y+a,
      x-r,y-a,x-b,y-a,x-b,y-b,x-a,y-b]).fill({color:edge,alpha});
    layer.rect(x-b+1,y-a,b*2-2,a*2).rect(x-a,y-b+1,a*2,b*2-2).fill({color:core,alpha});
    layer.rect(x-a,y-b+2,Math.max(2,a),Math.max(2,Math.floor(a/2))).fill({color:light,alpha});
  }

  // Only the rims of the jaws / wells cover the subject. The centre remains readable at contact.
  function mindArc(layer,x,y,rx,ry,phase,sweep,color,width,alpha=1) {
    const count=Math.max(5,Math.ceil(sweep*4.5));
    layer.moveTo(snap2(x+Math.cos(phase)*rx),snap2(y+Math.sin(phase)*ry));
    for(let i=1;i<=count;i++){
      const a=phase+sweep*i/count;
      layer.lineTo(snap2(x+Math.cos(a)*rx),snap2(y+Math.sin(a)*ry));
    }
    layer.stroke({color,width,alpha});
  }

  function crownPearlPosition(p,index,time) {
    const a=index*Math.PI/2 + time*2.8;
    return {x:p.x+Math.cos(a)*41, y:p.y-22+Math.sin(a)*15, near:Math.sin(a)>0};
  }

  const mindPerformances = {
    nightWell:{
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow); if(!p)return;
          for(let i=0;i<3;i++){
            const a=t*4+i*TAU/3, r=33-t*22;
            mindPearl(g.top,p.x+Math.cos(a)*r,p.y-8+Math.sin(a)*r*.58,3+2*t,0x33234d,0x875ba9,0xf1c9ff);
          }
        });
      },
      release({foe}) {
        const mark=foe?.();if(!mark)return;
        const {x}=mark, y=mark.footY??mark.y;
        live(.84,(h,t,dt,g)=>{
          const u=Math.min(1,h.age/.28), dim=clamp((.84-h.age)/.47,0,1);
          const r=(22+u*48)*dim;
          if(r<2)return;
          g.under.ellipse(snap2(x),snap2(y),r,r*.42).fill({color:0x251d39,alpha:.86*dim});
          for(let i=0;i<3;i++){
            const a=i*TAU/3+h.age*7;
            mindArc(g.under,x,y,r,r*.43,a,1.48,0x4f3569,7,dim);
            mindArc(g.top,x,y-3,r*.86,r*.35,a+.4,1.14,0xc097f2,3,dim);
            const rr=(1-u)*28+r*.76;
            mindPearl(g.top,x+Math.cos(a)*rr,y+Math.sin(a)*rr*.43-6,4,0x452c64,0xa67ccb,0xf5d9ff,dim);
          }
        });
      }
    },
    dreamSiphon:{
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow);if(!p)return;
          const dx=Math.cos(angle),dy=Math.sin(angle);
          const x=p.x+dx*15,y=p.y+dy*9;
          for(const side of [-1,1]){
            mindArc(g.top,x,y+side*(10-6*t),13+5*t,7,side<0?Math.PI:0,Math.PI,0xc881ce,3);
          }
        });
      },
      release({follow,foe}) {
        const from=insectWaist(follow), to=foe?.();if(!from||!to)return;
        live(.26,(h,t,dt,g)=>{
          for(let i=0;i<3;i++){
            const u=clamp((t-i*.15)/(1-i*.15),0,1);
            const x=from.x+(to.x-from.x)*u,y=from.y+(to.y-from.y)*u+Math.sin(u*Math.PI)*(i-1)*22;
            const a=Math.atan2(to.y-from.y,to.x-from.x);
            brush.slash(g.top,x,y,12+i*2,a,.4,4,0x64317e,0xffbcf2,1-u*.4);
          }
        });
      },
      hit({x,y,follow,caster}) {
        const hit=follow?.()??{x,y};const home=caster?.();if(!home)return;
        live(.72,(h,t,dt,g)=>{
          if(h.age<.20){
            const u=h.age/.20;
            for(const side of [-1,1])mindArc(g.top,hit.x,hit.y+side*(16*(1-u)),25-7*u,11,
              side<0?Math.PI:0,Math.PI,side<0?0xeaa5e9:0x80569a,5,1-u*.7);
          }
          const p=caster?.()??home;
          for(let i=0;i<5;i++){
            const u=(h.age-.06-i*.038)/.47;if(u<0||u>1)continue;
            const nx=hit.x+(p.x-hit.x)*u,ny=hit.y+(p.y-hit.y)*u-Math.sin(u*Math.PI)*(18+5*i);
            mindPearl(g.top,nx,ny,5+i%2,0x476c6e,0x8ee1bc,0xf4ffdd);
          }
          if(t>.73)mindArc(g.top,p.x,p.y,14+(t-.73)*56,10+(t-.73)*18,0,TAU,0xd0ffd5,3,(1-t)/.27);
        });
      }
    },
    crownCrush:{
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow);if(!p)return;
          for(let i=0;i<4;i++){
            const v=crownPearlPosition(p,i,h.age-windup);
            mindPearl(v.near?g.top:g.under,v.x,v.y,4+7*Math.min(1,t*2),0x693d79,0xd388c8,0xffe9a5);
          }
        });
      },
      release({follow,foe}) {
        const from=insectWaist(follow),to=foe?.();if(!from||!to)return;
        live(1.02,(h,t,dt,g)=>{
          const target=foe?.()??to, p=insectWaist(follow)??from;
          for(let i=0;i<4;i++){
            const launch=.17*i,u=clamp((h.age-launch)/.19,0,1);
            if(u>=1)continue;
            const v=crownPearlPosition(p,i,Math.min(h.age,launch)), bend=Math.sin(u*Math.PI)*(i%2?14:-15);
            const x=v.x+(target.x-v.x)*u,y=v.y+(target.y-v.y)*u+bend;
            if(u>0)brush.slash(g.top,x,y,23,Math.atan2(target.y-v.y,target.x-v.x),.5,5,0xda89d6,0xffe9a5,.85);
            mindPearl(v.near||u>0?g.top:g.under,x,y,11-3*u,0x623a76,0xe890d7,0xffecaa);
          }
          if(h.age>=.67){
            const u=clamp((h.age-.67)/.33,0,1),r=58-30*u;
            for(let i=0;i<3;i++)mindArc(g.top,target.x,target.y,r,r*(.72+.2*u),
              i*TAU/3+u*1.8,1.05+u*.82,0xffc6ef,5);
          }
        });
      },
      hit({x,y,follow,angle,final}) {
        const p=follow?.()??{x,y};
        live(final?.46:.17,(h,t,dt,g)=>{
          if(!final){brush.burst(g.top,p.x,p.y,16+12*t,5,0xc46cbd,0xffedbf,1-t);return;}
          for(let i=0;i<4;i++){
            const phase=i*Math.PI/2+t*.28,r=25+20*t;
            mindArc(g.top,p.x,p.y,r,r*.84,phase,1.12,0xcf84d1,5,1-t);
            const b=pixelBrush(g.top,{x:p.x+Math.cos(phase)*r,y:p.y+Math.sin(phase)*r},phase,1);
            b.poly([-3,-4,10,-2,14,0,3,3],0xffeeb6,1-t);
          }
        });
      }
    }
  };
  const shadePerformances = {
    sleepTalk:{
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow);
          if(!p)return;
          for(let i=0;i<2;i++){
            const u=(t-i*0.25)/(1-i*0.25);
            if(u<0)continue;
            const size=i===0?3:2;
            const x=Math.round(p.x+9+13*u+i*8), y=Math.round(p.y-21-19*u-i*2);
            const alpha=Math.min(1,u*7,(1-u)*8);
            // Stepped silhouettes stay legible against both the floor and the caster.
            for(const [dx,dy,w] of [[0,0,3],[1,1,1],[0,2,3]]){
              g.top.rect(x+dx*size-1,y+dy*size-1,w*size+2,size+2).fill({color:0x55486f,alpha});
              g.top.rect(x+dx*size,y+dy*size,w*size,size).fill({color:0xe7dbff,alpha});
            }
          }
        });
      }
    },
    ...mindPerformances,
    ...sludgePerformances,
    ...spectralPerformances,
    encoreClaps:{
      cast({follow,windup}) {
        live(windup, (h,t,dt,g) => {
          const p = insectWaist(follow);
          const age = h.age - 0.135;
          if (!p || age < 0 || age >= 0.60) return;
          const within = age % 0.15;
          if (within >= 0.078) return;
          const reach = within < 0.032 ? 8 : 5;
          const x = Math.round(p.x + (Math.floor(age / 0.15) % 2 ? 3 : -3));
          const y = Math.round(p.y - Math.max(18, (p.floor - p.y) * 0.92) - 5);
          g.top.rect(x-2,y-reach,4,reach*2).rect(x-reach,y-2,reach*2,4).fill(0xaf792b);
          g.top.rect(x-1,y-reach,2,reach*2-1).rect(x-reach,y-1,reach*2-1,2).fill(0xffdd68);
          g.top.rect(x-2,y-2,4,4).fill(0xfff7c5);
        });
      }
    },
    spiritFracture:{
      release({follow,angle}) {flightTrace(follow,angle,0xef77b6,0.31,false);},
      hit({x,y,groundY,caster,follow,angle,hitIndex,final}){
        live(final?1.70:0.45,(h,t,dt,g)=>{
          if(!final){
            const u=clamp(h.age/0.20,0,1);
            brush.slash(g.top,x,y,41,angle+(hitIndex?1:-1)*(0.7+u*0.8),1.9,8,0xcc458a,0xffe9fb,1-u);
            if(hitIndex===1&&h.age>0.19){const p=insectWaist(caster);if(p){const b=pixelBrush(g.top,p,angle);b.poly([10,-15,24,-18,25,9,12,13],0xf69cd8,0.8);}}
            return;
          }
          if(h.age<0.45){const u=h.age/0.45;
            brush.burst(g.top,x,y,43+25*u,9,0xdb4387,0xfff3ff,1-u);
            for(let i=0;i<13;i++){const a=angle+(i-6)*0.19,r=24+u*53;const b=pixelBrush(g.top,{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*0.66},a,1);
              b.poly([-14,-4,-4,-7,19,0,2,4,-9,3],i%2?0xf277b7:0xffb6de,1-u);}
          }
          const at=insectWaist(follow)??{x,y,floor:groundY};
          const wave=clamp((h.age-0.035)/0.52,0,1);
          if(wave<1){
            const rim=[],inner=[],opacity=clamp((1-wave)*4,0,1);
            for(let i=0;i<=40;i++){
              const a=i*TAU/40, ripple=1+0.08*Math.sin(a*7+wave*3), radius=25+67*wave;
              rim.push([at.x+Math.cos(a)*radius*ripple,at.floor-5+Math.sin(a)*radius*0.43*ripple]);
              inner.push([at.x+Math.cos(a)*radius*0.83,at.floor-7+Math.sin(a)*radius*0.34]);
            }
            band(g.top,rim,6,0xaf3370,opacity);band(g.top,rim,3,0xff7bb9,opacity);band(g.top,inner,2,0xffc1e1,opacity);
          }
          brush.crater(g.under,at.x,at.floor,50,0x403240,0x876a70,clamp((1-t)*3,0,1),3);
          for(let i=0;i<11;i++){
            const a=i*2.4,r=22+i%4*10,u=Math.min(1,h.age/0.4);
            const b=pixelBrush(g.under,{x:at.x+Math.cos(a)*r*u,y:at.floor+Math.sin(a)*r*0.46*u-Math.sin(u*Math.PI)*(10+i%5*4)},a,0.7+i%3*0.16);
            b.poly([-5,1,-4,-5,1,-7,7,-2,5,4,-1,5],0x5e4d5c,clamp((1-t)*4,0,1));
          }
        });
      }
    },
    curseWisps:{
      cast({follow,windup}){
        live(windup+1.25,(h,t,dt,g)=>{
          const p=insectWaist(follow);if(!p)return;
          const fade=clamp(h.age/0.16,0,1)*clamp((1-t)*6,0,1);
          soot(g.under,p.x,p.floor,1.48,fade*0.72);
          for(let i=0;i<4;i++){
            const u=(i/4+h.age*0.7)%1,x=p.x+Math.sin(i*2.8+u*5)*9,y=p.y-16-u*44;
            const b=pixelBrush(g.top,{x,y},0,0.7+0.4*u);
            b.poly([-12,0,-5,-3,5,-4,13,-2,7,1,-5,3,-11,2],i%2?0x453649:0x59485d,fade*(1-u*0.45));
          }
        });
      },release(){}
    },
    shadeTongue:{
      cast({follow,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(p)soot(g.under,p.x,p.floor,0.8+t,0.74*t);});},
      release({follow}){const trail=[];live(0.58,(h,t,dt,g)=>{
        const p=insectWaist(follow);if(!p)return;
        if(!trail.length||Math.hypot(trail.at(-1).x-p.x,trail.at(-1).y-p.floor)>10)trail.push({x:p.x,y:p.floor,at:h.age});
        for(const q of trail){const u=(h.age-q.at)/0.28;if(u<1){const b=pixelBrush(g.under,q,0,1);
          b.poly([-17,0,-11,-6,2,-7,15,-4,19,1,10,6,-6,7],0x683e78,(1-u)*(1-t));}}
      });},
      hit({x,y,follow,caster,hitIndex}){live(0.43,(h,t,dt,g)=>{
        const a=insectWaist(caster),b=insectWaist(follow)??{x,y};if(!a)return;
        const reach=clamp(Math.sin(Math.PI*t)*1.85,0,1),pts=[];
        for(let i=0;i<=22;i++){const u=i/22,span=u*reach;
          pts.push([a.x+(b.x-a.x)*span,a.y+(b.y-a.y)*span-(hitIndex?-1:1)*Math.sin(u*Math.PI)*23*reach]);}
        band(g.top,pts,8,0x8b416a);band(g.top,pts,6,0xff91b9);band(g.top,pts,2,0xffcce1);
        if(t<0.5)shadeMist(g.top,b.x,b.y+6,t,22,0.60*(1-2*t));
      });}
    },
    shadeGrasp:{
      cast({follow,foe,windup,angle}){const origin=insectWaist(follow),target=insectWaist(foe);if(!origin||!target)return;
        live(windup+2.02,(h,t,dt,g)=>{
          const p=insectWaist(follow)??origin, end=target, age=h.age, post=age-windup;
          const fade=clamp((1-t)*6,0,1),dir=Math.cos(angle)>=0?1:-1;
          dragonCore(g.top,p.x+dir*11,p.y-7,7,0x8a354a,0xff7074,fade);
          if(post<0)return;
          const reach=clamp(post/0.28,0,1)*clamp((1-t)*8,0,1),rim=[],far=[];
          for(let j=0;j<=24;j++){const u=j/24*reach,x=p.x+(end.x-p.x)*u,y=p.floor+(end.floor-p.floor)*u;
            const w=(7+21*u)*(0.80+0.20*Math.sin(15*u-age*4));
            const dx=end.x-p.x,dy=end.floor-p.floor,len=Math.hypot(dx,dy)||1;
            rim.push(snap2(x+dy*w/len),snap2(y-dx*w/len));far.unshift(snap2(x-dy*w/len),snap2(y+dx*w/len));}
          g.under.poly(rim.concat(far)).fill({color:0x291e36,alpha:fade});
          const rise=clamp((post-0.27)/0.33,0,1);if(!rise)return;
          const b=pixelBrush(g.top,{x:end.x+dir*48,y:end.floor-48*rise},0,rise*1.52);
          b.poly([-29,25,-35,12,-31,-4,-34,-17,-22,-22,-17,-38,-7,-32,2,-45,10,-35,20,-38,21,-25,30,-20,26,-9,33,2,27,22,15,29,-9,32],0x39203f,fade);
          const squeeze=clamp((post-0.75)/0.35,0,1),gap=62-39*squeeze;
          for(const side of [-1,1]){
            const wrist={x:end.x+side*gap,y:end.y+3+6*(1-squeeze)};
            const hand=pixelBrush(g.top,wrist,side<0?-0.20:Math.PI+0.20,1.12);
            hand.poly([-22,3,-15,-8,-5,-9,0,-20,6,-22,4,-9,18,-18,23,-18,12,-5,26,-11,28,-7,15,3,26,1,23,7,8,12,-4,14,-17,12],0x51265f,fade);
            hand.poly([-14,3,-9,-4,-2,-4,2,-12,3,-6,15,-12,7,-1,18,-4,10,5,-1,9,-12,8],0xc47ad9,fade);
          }
        });
      },release(){},
      hit({x,y,follow}){live(0.53,(h,t,dt,g)=>{
        const p=insectWaist(follow)??{x,y},b=pixelBrush(g.top,p,0.13,1.22-0.28*t),f=clamp((1-t)*3,0,1);
        b.poly([-31,0,-10,-6,-17,-24,-4,-12,3,-35,8,-11,24,-20,12,-4,34,1,12,7,22,24,5,12,-2,34,-9,11,-26,18,-13,4],0xc8314c,f);
        b.poly([-19,0,-5,-5,0,-22,5,-6,23,0,6,5,0,21,-5,6],0xffd9cc,f);
        b.poly([-7,0,0,-8,8,0,0,8],0xfffff2,f);
      });}
    },

    wraithTransit:{
      cast({follow,foe,windup}){
        const a=insectWaist(follow);if(!a)return;
        live(windup,(h,t,dt,g)=>{
          const b=insectWaist(foe);if(!b)return;
          if(t<0.48)wraithGate(g.top,a.x,a.y,Math.max(0.02,Math.sin(t/0.48*Math.PI))*1.1,h.age,true);
          const u=clamp((t-0.35)/0.65,0,1),x=a.x+(b.x-a.x)*u,y=a.floor+(b.floor-a.floor)*u-12;
          brush.ring(g.top,x,y,14,0x6b698f,0xfff9ff,0.98,3);
        });
      },
      release({follow}){const p=insectWaist(follow);if(p)live(0.44,(h,t,dt,g)=>wraithGate(g.top,p.x,p.y,1.5*(1-t),h.age,true));},
      hit({x,y,angle}){live(0.46,(h,t,dt,g)=>{const p=pixelBrush(g.top,{x,y},angle);p.poly([-30,-4,-13,-8,-7,-20,0,-8,26,-17,10,-2,25,6,5,7,-3,21,-7,8,-28,10],0x854baa,1-t);
        brush.burst(g.top,x,y,48,12,0x744199,0xffedff,1-t);});}
    },
    hauntedRubble:{
      cast({follow,windup}){live(windup+1.1,(h,t,dt,g)=>{const p=insectWaist(follow);if(p)brush.slash(g.top,p.x,p.y,29,1.4+h.age,2.9,4,0x854aaf,0xdda3f3,0.8*(1-t));});},
      release({foe,zone}){
        const target=insectWaist(foe);if(!target)return;
        const x=zone?.x??target.x,y=zone?.y??target.floor;
        const beats=[0.40,0.52,0.64,0.76,0.88,1.09];
        live(4.8,(h,t,dt,g)=>{
          for(let i=0;i<beats.length;i++){
            const a=(-2.9+i*0.92),rad=i===5?84:57+i%3*6;
            const gx=x+Math.cos(a)*rad,gy=y+Math.sin(a)*rad*0.55;
            if(h.age<i*0.027)continue;
            soot(g.under,gx,gy,0.60,clamp((1-t)*4,0,1)*0.85);
            if(h.age>beats[i])continue;
            const rise=clamp((h.age-i*0.027)/0.24,0,1),u=clamp((h.age-beats[i]+0.14)/0.14,0,1);
            const bx=gx+(x-gx)*u,by=gy-(32+i%3*13)*rise+(y-22-gy+(32+i%3*13)*rise)*u;
            const b=pixelBrush(g.top,{x:bx,y:by},-0.1+i*0.09,(i===5?1.3:0.83)*rise);
            b.poly([-16,-3,-10,-13,2,-15,15,-7,17,3,9,13,-7,13,-15,6],0x635a70);
            b.poly([-13,-3,-8,-10,3,-12,12,-6,10,1,-4,5],0xc5c0ce);
            b.poly([-10,-9,-12,-17,-7,-14,-4,-29,0,-20,5,-27,6,-16,11,-18,8,-9],0x8b4ab0);
            b.poly([-6,-11,-4,-19,0,-16,4,-21,4,-12],0xda9ff2);
          }
        });
      },
      hit({x,y,groundY,final}){live(final?0.60:0.16,(h,t,dt,g)=>{
        brush.burst(g.top,x,y,(final?55:26)*(1+t*0.25),final?13:6,0x9c6fbc,0xfff4ff,1-t);
        if(final)brush.ring(g.under,x,groundY,24+64*t,0x695474,0xbcb0be,1-t,9);
      });}
    },
    shadowPearl:{
      cast({follow,angle,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        dragonCore(g.top,p.x+Math.cos(angle)*15,p.y-32,5+15*t,0x43305d,0x965cb2);
      });},
      projectile({follow,angle,life}){const trail=[];live(life,(h,t,dt,g)=>{
        const p=follow();if(!p)return;
        if(!trail.length||Math.hypot(trail.at(-1).x-p.x,trail.at(-1).y-p.y)>12)trail.push({...p,at:h.age});
        while(trail.length&&h.age-trail[0].at>0.25)trail.shift();
        for(const q of trail){const u=(h.age-q.at)/0.25;dragonCore(g.top,q.x,q.y-12-u*9,14-6*u,0x54355e,0x976aa9,(1-u)*0.9);}
        dragonCore(g.top,p.x,p.y-10,18,0x432151,0x8b4bab);
      });},
      hit({x,y}){live(0.60,(h,t,dt,g)=>{shadeMist(g.top,x,y,h.age,28+23*t,1-t);if(t<0.38)brush.burst(g.top,x,y,38,10,0xbc7ace,0xfff1ff,1-t/0.38);});}
    },
    rakingShadow:{
      cast({follow,foe,windup,angle}){live(windup+0.25,(h,t,dt,g)=>{
        const p=insectWaist(follow),q=insectWaist(foe);if(!p||!q)return;
        const size=clamp(h.age/0.21,0,1),swing=clamp((h.age-windup)/0.15,0,1),dir=Math.cos(angle)>=0?1:-1;
        const reach=Math.min(88,Math.hypot(q.x-p.x,q.y-p.y)*0.72);
        rakingClaw(g.top,p.x+dir*(4+reach*swing),p.y-18-14*size+17*swing,-Math.PI/2+dir*swing*1.9,1.65*size);
        g.under.poly([p.x-9,p.floor+5,p.x+6,p.floor-8,q.x,q.floor+5,p.x+6,p.floor+12]).fill({color:0x39223e,alpha:0.75*size});
      });},release(){},
      hit({x,y,groundY,angle}){live(0.82,(h,t,dt,g)=>{if(t<0.22)brush.burst(g.top,x,y,43,10,0x96609d,0xffeeff,1-t/0.22);
        for(let i=0;i<4;i++){const b=pixelBrush(g.under,{x,y:groundY+i*5-7},angle+0.40);b.poly([-52,-2,-32,-5,-12,-4,12,0,-9,2,-33,0],0x4b2e5c,clamp((1-t)*4,0,1));}
      });}
    },
    gateFist:{
      cast({follow,angle,windup}){live(windup+0.19,(h,t,dt,g)=>{
        const p=insectWaist(follow);if(!p)return;
        const x=p.x+Math.cos(angle)*28,y=p.y+Math.sin(angle)*20;
        wraithGate(g.top,x,y,clamp(h.age/0.16,0,1)*clamp((1-t)*4,0,1),h.age);
        if(h.age>windup&&h.age<windup+0.09)brush.burst(g.top,x,y,20,7,0xe99858,0xffe8a2,1);
      });},
      release(){},
      hit({x,y,hitIndex,final,angle}){const dir=Math.cos(angle)>=0?1:-1,offset=[-25,26,0][hitIndex??0]??0;
        live(final?0.54:0.23,(h,t,dt,g)=>{
          const u=clamp(h.age/0.20,0,1),gx=x-dir*40,gy=y+offset;
          if(u<1){
            wraithGate(g.top,gx,gy,1.06*(1-0.30*u),h.age);
            const a=Math.atan2(y-gy,x-gx),r=18+24*Math.sin(u*Math.PI);
            const b=pixelBrush(g.top,{x:gx+Math.cos(a)*r,y:gy+Math.sin(a)*r},a,1.18);
            b.poly([-22,-10,-8,-13,-4,-18,3,-18,6,-14,11,-16,16,-12,19,-8,18,6,12,15,-3,16,-9,10,-22,9],0x512b73);
            b.poly([-17,-7,-5,-9,-2,-13,3,-13,5,-8,11,-11,14,-7,15,4,9,10,-1,11,-6,5,-17,5],0xa96ad8);
            for(let i=0;i<3;i++)fleck(g.top,x+dir*(i*4-6),y-6,4,0xe2b0ec,1-u);
            brush.burst(g.top,x,y,22,6,0xae72d7,0xffedff,1-u);
          }
          if(final&&h.age>0.14)shadeMist(g.top,x,y,h.age,24+t*18,1-t);
        });
      }
    },
    venomCross:{
      cast({follow,windup,angle}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(p)brush.slash(g.top,p.x,p.y,26,angle-1,1.9,5,0xda8bc4,0xffe9fa,t);});},
      release({follow}){const trail=[];live(1.22,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        if(!trail.length||Math.hypot(p.x-trail.at(-1).x,p.y-trail.at(-1).y)>10)trail.push({...p,at:h.age});
        while(trail.length&&h.age-trail[0].at>0.26)trail.shift();
        for(const q of trail){const u=(h.age-q.at)/0.26;shadeMist(g.under,q.x,q.y+8,u,13+u*5,0.36*(1-u));}
      });},
      hit({x,y,follow,final}){live(final?0.40:0.67,(h,t,dt,g)=>{const p=insectWaist(follow)??{x,y},f=clamp((1-t)*6,0,1);
        if(final)brush.burst(g.top,p.x,p.y,36,9,0xce70b7,0xffe4f7,1-t);
        for(const a of [-0.80,0.80]){
          const b=pixelBrush(g.top,{x:p.x,y:p.y-5},a,final?0.85:1.18);
          b.poly([-29,0,-12,-5,6,-5,31,-1,16,4,-6,6],0x9b427d,f);
          b.poly([-29,0,-9,-3,10,-3,30,-1,9,3,-10,3],0xff93ca,f);
          b.poly([-23,0,-3,-2,23,-1,3,2],0xfff1fb,f);
        }
      });}
    }
  };

  const stagedDragonFairy = {
    spiralBreath:{
      cast({follow,angle,windup}){
        gatherCore(follow,angle,windup,0x6176be,0xc1e9ff,14,3);
        live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(p)brush.ring(g.top,p.x,p.y,18+8*t,0x7195d9,0xe5f7ff,0.55*t,3);});
      },
      beam({followStart,followEnd,durationSec}){
        let last;
        live(durationSec+0.17,(h,t,dt,g)=>{
          const m=followStart(),end=followEnd();
          if(m&&end)last={m,end,at:h.age};
          if(!last)return;
          const {m:a,end:b,at}=last,cut=clamp((h.age-at)/0.16,0,1);
          const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<2)return;
          const nx=-dy/len,ny=dx/len;
          for(let coil=0;coil<2;coil++){
            const points=[];
            for(let j=0;j<=34;j++){
              const u=cut+(1-cut)*j/34,phase=len*u/14-h.age*18+coil*Math.PI;
              const w=Math.sin(phase)*(4+u*8);
              points.push([a.x+dx*u+nx*w,a.y+dy*u+ny*w]);
            }
            band(g.top,points,5,coil?0x526caa:0xbd582e,1-cut);
            band(g.top,points,3,coil?0xa9d8ff:0xffb754,1-cut);
            band(g.top,points,1,coil?0xf3fcff:0xffecaa,1-cut);
          }
        });return true;
      },
      hit({x,y,groundY,follow}){
        live(1.02,(h,t,dt,g)=>{const p=follow?.()??{x,y};
          if(h.age<0.22)brush.burst(g.top,p.x,p.y,37,9,0x7887c7,0xffffea,1-h.age/0.22);
          for(let i=0;i<8;i++){const u=(i/8+h.age*1.5)%1;
            const a=i*2.4,b=pixelBrush(g.top,{x:p.x+Math.cos(a)*15,y:p.y+10-u*20},0,0.55+u*0.5);
            b.poly([-4,4,-6,-1,-2,-8,1,-14,3,-5,6,0,3,4],i%2?0xfb9239:0x82b7ff,1-t);}
          soot(g.under,x,groundY,0.62,0.45*(1-t));
        });
      }
    },
    azureRam:{
      cast({follow,angle,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        for(const side of [-1,1])brush.slash(g.top,p.x,p.y,23+t*9,angle+side*1.5-0.3*t,1.25,4,0x5c86c2,0xebffff,0.45+t*0.45);
      });},
      release({follow,angle}){
        let prev;const dots=[];
        live(0.92,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
          if(!prev||Math.hypot(prev.x-p.x,prev.y-p.y)>8){dots.push({...p,at:h.age});prev=p;}
          for(const d of dots){const u=(h.age-d.at)/0.57;if(u>=1)continue;
            fleck(g.top,d.x,d.y,7,0xb4e1ff,1-u);fleck(g.under,d.x,d.floor+2,5,0x927858,(1-u)*0.8);}
          if(h.age<0.45){
            const b=pixelBrush(g.top,p,angle);
            b.poly([-37,-11,-6,-8,10,-16,30,-4,44,0,28,5,9,16,-3,8,-37,11,-21,1],0x75b7ef,0.68);
            b.poly([-22,-4,7,-8,35,0,4,8,-23,5,-8,0],0xe8ffff,0.85);
          }
        });
      },
      hit({x,y,groundY,follow}){
        live(0.73,(h,t,dt,g)=>{const p=follow?.()??{x,y};
          if(h.age<0.36)dragonCore(g.top,p.x,p.y,18+11*Math.sin(t*Math.PI),0x91bff6,0xecffff,0.88);
          else{const u=(h.age-0.36)/0.37;brush.burst(g.top,p.x,p.y,39+24*u,11,0x8aaedf,0xfffff4,1-u);brush.ring(g.under,x,groundY,19+44*u,0xb8a489,0xf3e0b7,1-u,3);}
        });
      }
    },
    emberRiot:{
      cast({follow,windup}){
        const p=insectWaist(follow);if(!p)return;
        live(windup+4.6,(h,t,dt,g)=>{if(h.age<windup){
          const b=insectWaist(follow);if(b){riotFlames(g.top,b,h.age,26+23*Math.min(h.age/0.28,1),false);cinders(g.top,b,h.age,0.98,1.7);}
          brush.ring(g.under,p.x,p.floor,33,0xd66d37,0xffcc79,0.8,4);
        }else soot(g.under,p.x,p.floor,1.25,clamp((1-t)*5,0,1)*0.74);});
      },
      release({follow,angle}){const tail=[];live(2.55,(h,t,dt,g)=>{
        const p=insectWaist(follow);if(!p)return;
        if(!tail.length||Math.hypot(tail.at(-1).x-p.x,tail.at(-1).y-p.y)>9)tail.push({...p,born:h.age});
        while(tail.length&&h.age-tail[0].born>0.45)tail.shift();
        for(let i=0;i<tail.length;i++){const q=tail[i],f=1-(h.age-q.born)/0.45;fleck(g.top,q.x,q.y+(i%3-1)*9,4+i%4,i%2?0xed6332:0xffc363,f);}
        riotFlames(g.top,p,h.age,25+5*Math.sin(h.age*13),false,clamp((1-t)*6,0,1));
        cinders(g.top,p,h.age,clamp((1-t)*6,0,1),1.35);});},
      hit({x,y,groundY,follow,caster,angle,final}){
        live(final?0.93:0.26,(h,t,dt,g)=>{const p=follow?.()??{x,y};
          const pulse=final?0.40:0.21;
          if(h.age<pulse){
            const u=h.age/pulse;
            riotFlames(g.top,p,h.age,(final?68:31)*(0.73+0.37*Math.sin(Math.PI*u)),true,clamp((1-u)*5,0,1));
          }
          if(final&&h.age>0.20&&h.age<0.45)brush.burst(g.top,p.x,p.y,92+90*(h.age-0.20),15,0xe45f32,0xffffe0,clamp((0.45-h.age)*8,0,1));
          if(!final||h.age<0.39)brush.burst(g.top,p.x,p.y,(final?64:31)*(1+t*0.24),final?13:8,0xf76932,0xffef9e,clamp(1-h.age/(final?0.39:0.26),0,1));
          if(final){brush.ring(g.under,x,groundY,22+t*48,0xae7958,0xf3c787,1-t,4);
            const c=caster?.();if(c&&h.age>0.26){for(let i=0;i<3;i++){const a=i*TAU/3+h.age*7;fleck(g.top,c.x+Math.cos(a)*15,c.y-33+Math.sin(a)*5,5,0xe3a0e7,1-t*0.7);}}}
        });
      }
    },

    scorchFan:{
      cast({follow,angle,windup}){gatherCore(follow,angle,windup,0xd36c35,0xffbd66,15,4);},
      beam({followStart,followEnd,durationSec}){
        const marks=[];let lastTip;
        live(durationSec+4.9,(h,t,dt,g)=>{
          const a=followStart(),b=followEnd();
          if(a&&b){
            const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),ang=Math.atan2(dy,dx);
            if(len>4){
              const line=[[a.x,a.y],[b.x,b.y]];
              for(const [w,c] of [[13,0xbe522c],[10,0xff933c],[6,0xffcd63],[3,0xffffcf]])band(g.top,line,w,c);
              dragonCore(g.top,b.x,b.y,15,0xed7736,0xffdc73);
              if(!lastTip||Math.hypot(b.x-lastTip.x,b.y-lastTip.y)>19){
                for(let i=1;i<=7;i++){const u=i/8;marks.push({x:a.x+u*dx,y:a.y+u*dy+26,angle:ang,seed:marks.length});}lastTip={...b,at:h.age};
              }
            }
          }
          const fade=clamp((1-t)*7,0,1);
          for(const m of marks){const x=m.x+Math.sin(m.seed*7)*8,y=m.y+Math.cos(m.seed*3)*5;
            fleck(g.under,x,y,3+m.seed%4,0x4d3b38,fade*(0.65+0.1*(m.seed%3)));}
          if(!a&&lastTip){const age=h.age-lastTip.at;
            if(age<1){for(let i=0;i<6;i++)soot(g.top,lastTip.x+Math.sin(i*3+age)*8,lastTip.y-i*5-age*24,(1-i*0.10)*(0.7+age*0.35),0.78*(1-age));}}
        });return true;
      },
      hit({x,y,groundY}){live(0.46,(h,t,dt,g)=>{brush.burst(g.top,x,y,43+22*t,10,0xff973e,0xfff2ae,1-t);brush.ring(g.under,x,groundY,18+49*t,0xaf835b,0xffdfad,1-t,4);});}
    },
    prismCorona:{
      cast({follow,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        for(let i=0;i<8;i++){const a=i*2.4+h.age*2.8;fleck(g.top,p.x+Math.cos(a)*(16-8*t),p.y+Math.sin(a)*14,4,i%2?0xffb6dd:0xcce8fc,t);}});},
      release({follow,foe}){
        const origin=insectWaist(follow),end=foe?.();if(!origin)return;
        const reach=end?Math.max(85,Math.hypot(end.x-origin.x,end.y-origin.y)):260;
        live(0.68,(h,t,dt,g)=>{const radius=14+(reach+34)*Math.min(1,t*1.34),alpha=clamp((1-t)*2.3,0,1);
          const rim=[];for(let i=0;i<=40;i++){const a=i*TAU/40;rim.push([origin.x+Math.cos(a)*radius,origin.y+Math.sin(a)*radius*0.76]);}
          band(g.top,rim,2,0xfbe8ff,alpha);
          for(let i=0;i<22;i++){const a=i*TAU/22;band(g.top,[[origin.x+Math.cos(a)*radius*0.34,origin.y+Math.sin(a)*radius*0.26],[origin.x+Math.cos(a)*radius*1.08,origin.y+Math.sin(a)*radius*0.81]],i%3?1:2,i%3?0xfefde5:0xf6bce2,alpha);}
        });
      },projectile(){},
      hit({x,y,groundY}){live(0.5,(h,t,dt,g)=>{brush.burst(g.top,x,y,49*(1-0.35*t),14,0xedc6ef,0xffffed,1-t);brush.ring(g.under,x,groundY,21+31*t,0xc6afa4,0xfef2cc,1-t,4);});}
    },
    kissRibbon:{
      projectile({follow,angle,life}){const p0=follow();if(!p0)return;
        live(life,(h,t,dt,g)=>{const p=follow();if(!p)return;const b=pixelBrush(g.top,p,angle);
          b.poly([-34,4,-4,-1,-7,1],0xf2bfdc,0.85);
          b.poly([-15,0,-7,-6,0,-3,4,-7,15,-2,10,3,2,6,-7,5],0xa33a6c);
          b.poly([-12,0,-6,-3,0,-1,4,-4,12,-1,3,2,-6,2],0xff91b8);b.poly([-7,3,8,1,3,4,-3,5],0xee568c);
        });},
      hit({x,y,follow,caster}){live(1.05,(h,t,dt,g)=>{
        const end=follow?.()??{x,y},start=caster?.();if(!start)return;
        if(h.age<0.25)brush.burst(g.top,end.x,end.y,32,8,0xe57aa9,0xffe1f0,1-h.age/0.25);
        const reach=clamp((h.age-0.07)/0.18,0,1),pts=[];
        for(let i=0;i<=26;i++){const u=i/26*reach;
          pts.push([end.x+(start.x-end.x)*u,end.y+(start.y-end.y)*u-Math.sin(u*Math.PI)*(36+5*Math.sin(t*8))]);}
        const fade=clamp((1-t)*4,0,1);band(g.top,pts,5,0xc95c93,fade);band(g.top,pts,2,0xffc9e3,fade);
        if(h.age>0.37)brush.slash(g.top,start.x,start.y,22,1.5+t,2.7,4,0xf689bd,0xffe3f1,fade);
      });}
    },
    petalCradle:{
      cast({follow,windup}){
        const p=insectWaist(follow);if(!p)return;
        live(windup+4.3,(h,t,dt,g)=>{
          const age=h.age,post=age-windup;
          if(post<0){const size=clamp(age/0.24,0,1);
            for(let i=0;i<8;i++){const a=i*TAU/8, b=pixelBrush(g.under,{x:p.x+Math.cos(a)*15*size,y:p.floor+Math.sin(a)*6*size},a,size);
              b.poly([-4,0,3,-9,17,-9,26,-3,28,1,18,8,4,8],0xa14b73);b.poly([0,0,6,-6,18,-6,24,0,15,5,4,5],0xff9ec7);}
            if(age>0.38)for(let k=0;k<2;k++){const pts=[];
              for(let j=0;j<=22;j++){const u=j/22*clamp((age-0.38)/0.38,0,1),a=k*Math.PI+u*6;
                pts.push([p.x+Math.cos(a)*21,p.floor-u*58+Math.sin(a)*5]);}
              band(g.top,pts,3,0x5f9752);for(let j=4;j<pts.length;j+=5)fleck(g.top,pts[j][0],pts[j][1],5,0xa9da78);}
          }else{
            if(post<0.38){lanceColumn(g.top,p.x,p.floor,240,17*(1-post/0.38),0xee8fb5,0xffe6ed,1-post/0.38);
              brush.ring(g.under,p.x,p.floor,24+post*120,0xbd799a,0xffbdcf,1-post/0.4,4);}
            const fade=clamp((4.25-post)/0.85,0,1);
            for(let i=0;i<20;i++){const a=i*2.4,r=(22+i%5*4)*clamp(post/0.30,0,1);
              const b=pixelBrush(g.under,{x:p.x+Math.cos(a)*r,y:p.floor+Math.sin(a)*r*0.48},a,1);
              b.poly([-5,0,-2,-3,3,-3,6,0,2,3,-2,3],0xf2a0bf,fade);b.poly([-3,0,0,-1,3,0,0,2],0xffe3db,fade);}
          }
        });
      },release(){}
    },
    lunarDrop:{
      cast({follow,foe,windup}){
        const o=insectWaist(follow);if(!o)return;
        live(windup+1.12,(h,t,dt,g)=>{const p=insectWaist(follow)??o,age=h.age,f=clamp((1-t)*4,0,1);
          const mx=o.x-27,my=o.y-83;
          band(g.top,[[mx,my],[p.x,p.y]],3,0xc4b2e9,0.3*f);dragonCore(g.top,mx,my,14,0x77608a,0xe0d2f7,f);
          const q=foe?.();if(!q||age>windup)return;
          dragonCore(g.top,q.x,(q.footY??q.y)-92,3+30*clamp(age/0.4,0,1),0x665079,0xc79edb);
        });
      },
      release({foe,zone}){const p=foe?.();if(!p)return;const x=zone?.x??p.x,y=zone?.y??p.footY??p.y;
        live(0.47,(h,t,dt,g)=>{const v=clamp((t-0.36)/0.64,0,1);dragonCore(g.top,x,y-92+v*v*67,33,0x685179,0xc99cde);
          brush.ring(g.under,x,y,14+11*t,0x7f6786,0xd9c0e5,0.5,3);});},
      hit({x,y,groundY}){live(2.6,(h,t,dt,g)=>{
        if(h.age<0.62){const u=h.age/0.62;brush.ring(g.under,x,groundY,21+38*u,0x74577e,0xe6baf4,1-u,8);brush.burst(g.top,x,y,38,8,0xba8ad0,0xffefff,1-u);}
        for(let i=0;i<14;i++)fleck(g.under,x-57+i*5,groundY+Math.sin(i*4)*5,3+i%3,0x645369,clamp((1-t)*3,0,1));
      });}
    },
    crescentRest:{
      cast({follow,windup}){const p=insectWaist(follow);if(!p)return;
        live(windup+0.52,(h,t,dt,g)=>{
          const f=clamp(h.age/0.16,0,1)*clamp((1-t)*4,0,1),x=p.x+6,y=p.y-74;
          const b=pixelBrush(g.top,{x,y});
          b.poly([-22,-9,-13,-17,-2,-20,10,-17,19,-10,24,0,23,10,16,19,6,24,11,14,12,5,9,-4,2,-10,-9,-13],0x746993,f);
          b.poly([-18,-10,-9,-16,0,-17,11,-13,18,-6,20,2,18,11,11,18,15,7,13,-2,7,-9,-3,-13],0xfff1ff,f);
          g.under.poly([x-5,y+16,x+8,y+16,p.x+34,p.floor,p.x-34,p.floor]).fill({color:0xcac6f6,alpha:0.14*f});
          for(let i=0;i<11;i++){const u=(i/11+h.age*0.68)%1;fleck(g.top,x+Math.sin(i*4)*(6+u*16),y+17+65*u,3,0xfff4ff,f*(1-u/2));}
          brush.ring(g.under,p.x,p.floor,28+3*Math.sin(t*8),0x8581ac,0xdad7fe,0.7*f,3);
        });
      },release(){}
    },
    dustScrap:{
      release({follow,angle}){flightTrace(follow,angle,0xffc6df,0.34,false);},
      hit({x,y,groundY,hitIndex,final,caster}){
        const actor=caster?.();
        const cx=actor?(actor.x+x)*0.5:x;
        const cy=actor?(actor.y+y)*0.5:y;
        const time=final?0.67:0.46;
        const traces=[];
        live(time,(h,t,dt,g)=>{
          for(let i=0;i<9;i++){
            const a=i*2.4+(hitIndex??0)*0.48+t*0.73,r=31+5*Math.sin(t*8+i);
            const scatter=final?Math.max(0,(t-0.44)/0.56):0;
            const px=cx+Math.cos(a)*r*(1.22+scatter),py=cy+Math.sin(a)*r*(0.68+scatter)-8*t;
            const b=pixelBrush(g.top,{x:px,y:py},a*0.15,(final?2.42:2.12)*(0.92+i%3*0.12));
            const f=clamp((1-t)*3,0,1);
            b.poly([-13,-2,-10,-10,-3,-13,4,-12,12,-7,15,1,11,8,4,12,-6,11,-13,6],final&&t>0.46?0xb4a89a:0x86674f,f);
            b.poly([-10,-3,-6,-10,2,-9,9,-6,12,0,7,7,0,9,-6,6],final&&t>0.46?0xe0dcd1:t<0.23?0xe9a9b1:i%3?0xc9a983:0xdfbd95,f);
          }
          if(t<0.48)brush.burst(g.top,cx,cy,48*(1-t),9,0xff92bc,0xffffde,1-t*2);
          if(final&&caster&&t>0.27){
            const p=caster();
            if(p&&(!traces.length||Math.hypot(traces.at(-1).x-p.x,traces.at(-1).y-p.y)>6))traces.push({x:p.x,y:p.footY??groundY,at:h.age});
            for(const q of traces){const u=(h.age-q.at)/0.28;if(u<1)soot(g.under,q.x,q.y,0.65,0.55*(1-u));}
          }
          if(final)brush.ring(g.under,x,groundY,20+40*t,0xac927b,0xecd0b5,1-t,3);
        });
      }
    }
  };


  const dragonPerformances = {
    scaleChime:{
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
          for(let i=0;i<6;i++){const a=i*TAU/6+h.age*3; insectPoint(g.top,p.x+Math.cos(a)*22,p.y+Math.sin(a)*20,a,6+7*t,3,0xa97221,0xf4c34f,0xfff9b5,t);}
        });
      },
      projectile({follow,angle,life}) {
        let tip,headAge=0;
        live(life,(h,t,dt,g)=>{
          const p=follow?.();if(p){tip=p;headAge=h.age;}if(!tip)return;
          const tailAge=h.age-headAge;if(tailAge>0.40)return;
          const b=pixelBrush(g.top,{x:tip.x+Math.cos(angle)*tailAge*890,y:tip.y-26+Math.sin(angle)*tailAge*890},angle);
          for(let i=0;i<5;i++){
            const age=h.age-i*0.055;if(age<0)continue;
            const rad=23+Math.min(116,age*245), back=i*47,fade=clamp((0.40-tailAge)/0.15,0,1);
            for(const [width,color] of [[8,0xa37229],[5,0xf8bf49],[2,0xffefa7]]){
              const a=[],c=[];
              for(let j=0;j<=18;j++){const th=-1.04+j*2.08/18;const x=(Math.cos(th)-1)*rad-back,y=Math.sin(th)*rad;a.push(x-width,y);c.unshift(x,y);}
              b.poly(a.concat(c),color,fade);
            }
          }
        });
      },
      release({follow}){
        const p=insectWaist(follow);if(!p)return;
        live(0.32,(h,t,dt,g)=>brush.ring(g.under,p.x,p.floor,22+t*32,0xe8b337,0xfff3b6,1-t,4));
      },
      hit({x,y,follow,caster}){
        live(1.08,(h,t,dt,g)=>{const p=follow?.()??{x,y},s=caster?.();
          if(h.age<0.28)brush.burst(g.top,p.x,p.y,43*(1-h.age/0.38),9,0xffcd4a,0xffffd6,1-h.age/0.30);
          if(s && h.age>0.30)scaleChips(g.top,s.x,s.y,h.age-0.30,1-t*t);
        });
      }
    },
    scaleRitual:{
      cast({follow,windup}){
        const start=insectWaist(follow);if(!start)return;
        live(windup+1.45,(h,t,dt,g)=>{const p=insectWaist(follow)??start,post=h.age-windup;
          if(post<0){
            brush.ring(g.under,start.x,start.floor,30+4*Math.sin(h.age*24),0xaaa78b,0xffedb6,0.80,4);
            for(let i=0;i<6;i++)dragonCore(g.top,p.x+Math.sin(i*2.4+h.age*6)*26,p.y-14-(h.age*56+i*9)%40,2+i%3,0xebbb5b,0xffed9f);
            return;
          }
          if(post<0.74){
            const fade=clamp((0.74-post)/0.23,0,1);
            lanceColumn(g.top,p.x,p.y+9,390,23*fade,0xe7a73b,0xffec98,fade);
            brush.ring(g.under,start.x,start.floor,35+post*76,0xcd9830,0xffffc4,fade,5);
            if(post<0.17)brush.burst(g.top,p.x,p.y,66,14,0xffc84d,0xffffdf,1-post/0.18);
          }
          if(post<1.15)for(let i=0;i<8;i++){
            const x=p.x-29+i*8,y=p.y-32-((post*55+i%3*6)%32);
            pixelBrush(g.top,{x,y}).poly([-4,2,0,-5,4,2,1,2,1,6,-1,6,-1,2],[0xe88f62,0x88c6fd,0xc5ea79,0xe39ad1][i%4],clamp((1.15-post)/0.3,0,1));
          }
        });
      },
      release({x,y,follow}){
        const p=insectWaist(follow)??{x,y,floor:y};
        live(5.8,(h,t,dt,g)=>pixelFracture(pixelBrush(g.under,{x:p.x-16,y:p.floor},0,0.66),t,19));
      }
    },
    skyMeteors:{
      cast({follow,angle,windup}){gatherCore(follow,angle,windup,0xd47d38,0xffcc82,13,8);},
      release({follow,foe,zone}){
        const p=insectWaist(follow),dest=foe?.();if(!p||!dest)return;
        const x=zone?.x??dest.x,y=zone?.y??dest.footY??dest.y;
        live(2.24,(h,t,dt,g)=>{
          const age=h.age;
          if(age<0.25){
            lanceColumn(g.top,p.x,p.y-9,295,12,0xff9144,0xffdfb1,1-age/0.25);
            brush.ring(g.under,p.x,p.floor,24+age*93,0xe4ad9b,0xffe5c0,1-age/0.25,4);
          }
          if(age>0.18 && age<0.60){
            const u=(age-0.18)/0.42,bx=(x+p.x)/2,by=Math.min(p.y,y)-138;
            brush.burst(g.top,bx,by,45+u*39,14,0xffc991,0xffffed,1-u);
            dragonCore(g.top,bx,by,21+u*15,0xe79a62,0xffedc1,1-u);
          }
          for(let i=0;i<14;i++){
            const due=i===13?1.96:0.54+0.09*i, left=due-age;
            const a=i*2.4, radius=i===13?0:20+(i%4)*16;
            const ex=x+Math.cos(a)*radius,ey=y+Math.sin(a)*radius*0.57;
            const fallTime=i===13?0.44:0.28;
            if(left>0 && left<fallTime){
              const u=left/fallTime, bx=ex+u*111,by=ey-19-u*174;
              insectPoint(g.top,bx,by,-0.99,i===13?132:52,i===13?25:5,0xcb7946,0xffbf75,0xffffdf,1-u*0.5);
              dragonCore(g.top,bx,by,i===13?32:7,0xa86d4b,0xffbd6e,1-u*0.4);
            } else if(left<=0 && left>-0.22){
              brush.burst(g.top,ex,ey-13,i===13?63:24,7,0xe9954f,0xffecc5,1+left/0.22);
            }
          }
        });
      },
      hit({x,y,groundY,final}){
        live(final?1.08:0.31,(h,t,dt,g)=>{
          if(h.age<0.28) brush.burst(g.top,x,y,final?66:27,9,0xf1a05b,0xfff2d9,1-h.age/0.28);
          if(final){
            const age=h.age;
            for(let k=0;k<8;k++){
              const a=k*2.40,r=18+k%3*12;
              const sx=x+Math.cos(a)*r*(1+0.65*t),sy=groundY-8-Math.sin(a)*9-age*(19+k%3*9);
              const b=pixelBrush(g.under,{x:sx,y:sy},0,(0.5+Math.sin(Math.PI*t)*0.75)*(0.9+k%2*0.2));
              b.poly([-23,-4,-17,-13,-7,-15,-3,-22,9,-19,15,-12,21,-9,23,3,14,12,-3,13,-18,8],0x3c3337,(1-t)*0.86);
              b.poly([-15,-6,-7,-13,4,-14,10,-8,9,-3,1,0,-8,0],0x75625b,(1-t)*0.8);
            }
            brush.ring(g.under,x,groundY,22+Math.min(1,age/0.51)*79,0xb98b61,0xffe6ae,1-t,7);
            if(age<0.46){
              const flash=Math.sin(Math.PI*Math.min(1,(age+0.08)/0.52));
              dragonCore(g.top,x,groundY-19,13+flash*43,0xe28d39,0xffe89f,1-age/0.49);
              brush.burst(g.top,x,groundY-20,48+flash*51,12,0xffbc52,0xffffe8,1-age/0.46);
            }
          }
        });
      }
    },
    dragonBreath:{
      cast({follow,angle,windup}){
        gatherCore(follow,angle,windup,0x566ca0,0x79e4ea,18,4);
      },
      beam({followStart,followEnd,durationSec}){
        live(durationSec,(h,t,dt,g)=>{
          const mouth=followStart(), tip=followEnd();
          if(!mouth || !tip)return;
          const ox=mouth.x,oy=mouth.y,age=h.age;
          const a=Math.atan2(tip.y-oy,tip.x-ox),extent=Math.hypot(tip.x-ox,tip.y-oy);
          if(extent<2)return;
          const b=pixelBrush(g.top,{x:ox,y:oy},a);
          const taper=clamp((1.02-age)/0.18,0,1);
          if(taper<=0)return;
          for(const [w,color] of [[1,0x495284],[0.76,0x49bea9],[0.40,0xa3f5da]]){
            const top=[],bottom=[];
            for(let k=0;k<=22;k++){const u=k/22,cy=4*u*Math.sin(7*u-age*17),rad=(4+11*u)*w*taper;
              top.push(extent*u,cy-rad);bottom.unshift(extent*u,cy+rad);}
            b.poly(top.concat(bottom),color,0.95);
          }
          const [hx,hy]=b.point(extent,0);dragonDart(g.top,hx,hy,a,0.8*taper);
          const pulse=0.5+0.5*Math.cos(age*31);
          dragonCore(g.top,hx,hy,(6+pulse*10)*taper,0x469a99,0xafffe7);

          for(let i=0;i<13;i++){const u=(i/13+age*0.84)%1;const [xx,yy]=b.point(u*extent,Math.sin(i*4+age*9)*5);g.top.rect(snap2(xx),snap2(yy),4,3).fill({color:0xe1fff0,alpha:taper});}
        });
      },
      projectile(){},
      hit({x,y,follow,final}){
        live(final?0.29:0.13,(h,t,dt,g)=>{const p=follow?.()??{x,y};brush.burst(g.top,p.x,p.y,final?43:18,7,0x75e0d2,0xffffe9,1-t);});
      }
    },
    dragonClaws:{
      cast({follow,angle,windup}){gatherCore(follow,angle,windup,0xbb86ce,0xf3d0f5,21,2);},
      release({follow,angle}){flightTrace(follow,angle,0xbb90d7,0.94,false);},
      hit({x,y,groundY,angle,follow,hitIndex,final}){
        live(0.30,(h,t,dt,g)=>{const p=follow?.()??{x,y},dir=(hitIndex??0)%2?-1:1;
          for(let i=0;i<3;i++)brush.slash(g.top,p.x+i*6-6,p.y,33+i*4,angle+dir*(0.84+0.49*t),1.80,5,final?0xcd637d:0xb785cc,0xffebe8,1-t);
          brush.burst(g.top,p.x,p.y,final?37:25,7,0xb895dc,0xfff6ff,1-t);
        });
        if(final)live(4,(h,t,dt,g)=>{const b=pixelBrush(g.under,{x,y:groundY},angle);for(let i=0;i<3;i++)b.poly([-28+i*10,8,-12+i*10,-10,-9+i*10,-11,-22+i*10,8],0x55424c,1-t);});
      }
    },
    dragonDance:{
      cast({follow,windup}){
        const start=insectWaist(follow);if(!start)return;
        live(windup+0.50,(h,t,dt,g)=>{const p=insectWaist(follow)??start,post=h.age-windup;
          const height=84*clamp(h.age/0.72,0.03,1);
          const fade=post<0?1:clamp(1-post/0.38,0,1);
          brush.ring(g.under,start.x,start.floor,38,0x684787,0xdfa8ee,fade,4);
          for(let strand=0;strand<2;strand++){
            for(let i=0;i<26;i++){
              const u=i/26,v=(i+1)/26;
              const a=u*TAU*1.7+h.age*9+strand*Math.PI,c=v*TAU*1.7+h.age*9+strand*Math.PI;
              const x0=p.x+Math.cos(a)*23,x1=p.x+Math.cos(c)*23,y0=start.floor-height*u+Math.sin(a)*5,y1=start.floor-height*v+Math.sin(c)*5;
              const layer=Math.sin(a)>0?g.top:g.under;
              for(const [w,color] of [[4,strand?0x955735:0x553475],[2,strand?0xffaa53:0xc591ed]]){
                layer.poly([snap2(x0),snap2(y0-w),snap2(x1),snap2(y1-w),snap2(x1),snap2(y1+w),snap2(x0),snap2(y0+w)]).fill({color,alpha:fade});
              }
            }
          }
        });
      }
    },
    dragonDarts:{
      cast({follow,angle,windup}){gatherCore(follow,angle,windup,0x6da4bf,0xd6f8ff,8,22);},
      projectile({follow,angle,life}){
        let prev=null;
        live(life,(h,t,dt,g)=>{const p=follow?.();if(!p)return;
          const a=prev&&Math.hypot(p.x-prev.x,p.y-prev.y)>1?Math.atan2(p.y-prev.y,p.x-prev.x):angle;
          h.pts=(h.pts??[]).concat([[p.x,p.y-28]]).slice(-7);
          drawTaperedPixelRibbon({g,sharedInk,pts:h.pts,mainColor:0x5cc4c0,coreColor:0xe8ffff,deepColor:0x225a68,headWidth:12,alpha:0.88,clock:h.age});
          dragonDart(g.top,p.x,p.y-28,a,1.10);prev=p;
        });
      },
      hit({x,y,follow,caster,angle,final}){
        const p=follow?.()??{x,y};
        live(0.54,(h,t,dt,g)=>{const s=caster?.();if(!s)return;
          if(h.age<0.13)brush.burst(g.top,p.x,p.y,final?38:25,7,0x7fcac0,0xe8ffff,1-h.age/0.13);
          const u=clamp((h.age-0.07)/0.46,0,1);
          const ex=s.x+Math.cos(angle)*7,ey=s.y-20;
          dragonDart(g.top,p.x+(ex-p.x)*u,p.y+(ey-p.y)*u,Math.atan2(ey-p.y,ex-p.x),0.92*(1-u*0.62));
        });
      }
    },
    dragonPulse:{
      cast({follow,windup,angle}){gatherCore(follow,angle,windup,0xa181c8,0xe2d6ff,24,4);},
      projectile({follow,angle,life}){
        live(life,(h,t,dt,g)=>{const p=follow?.();if(!p)return;const a=p.angle??angle;
          h.pts=(h.pts??[]).concat([[p.x,p.y-27]]).slice(-8);
          drawTaperedPixelRibbon({g,sharedInk,pts:h.pts,mainColor:0x9b7be0,coreColor:0xf5ebff,deepColor:0x4b2a78,headWidth:18,alpha:0.9,clock:h.age});
          insectPoint(g.top,p.x,p.y-27,a+Math.PI,74,12,0x9e86cd,0xd3c6f1,0xffffff);
          dragonCore(g.top,p.x,p.y-27,12,0xb599dc,0xf1e4ff);
          brush.ring(g.top,p.x-35*Math.cos(a),p.y-27-35*Math.sin(a),17,0x9c8ad1,0xe4d9fc,0.85,3);
        });
      },
      hit({x,y,groundY,follow}){
        const p=follow?.()??{x,y};
        live(0.68,(h,t,dt,g)=>{
          brush.burst(g.top,p.x,p.y,48*(1-t*0.6),11,0xcdb1ef,0xffffff,1-t);
          for(let i=0;i<3;i++)brush.ring(g.top,p.x,p.y,12+t*(56+12*i),0xc4addc,0xffedff,1-t,3);
          if(t<0.5)brush.ring(g.under,x,groundY,26+t*82,0xbba5cd,0xf7e5fc,1-t*2,4);
        });
      }
    }
  };



  const insectPerformances = {
    bankingReturn:{
      cast({follow,angle,windup}){
        live(windup,(h,t,dt,g)=>{const p=insectWaist(follow); if(!p)return;
          for(const side of [-1,1]) brush.slash(g.top,p.x,p.y,22+t*8,angle+side*1.64,0.90,4,0x7eab34,0xe5ff81,t);
        });
      },
      release({follow,angle}){flightTrace(follow,angle,0xc6fa55,1.34,false);},
      hit({x,y,groundY,follow,angle}){
        live(1.22,(h,t,dt,g)=>{const p=follow?.()??{x,y};
          if(h.age<0.31) brush.burst(g.top,p.x,p.y,42*(1-h.age/0.38),10,0x86cf37,0xf6ffe1,1-h.age/0.36);
          if(h.age<0.30) brush.ring(g.under,x,groundY,20+h.age*69,0x92937e,0xc6c9a9,1-h.age/0.30,3);
          pixelBrush(g.under,{x,y:groundY},angle).poly([-16,4,-6,4,3,-1,9,0,3,3,-7,7,-16,7],0x4c5541,1-t);
        });
      }
    },
    scissorDive:{
      release({follow,angle}){flightTrace(follow,angle,0xffffea,0.73,true);},
      hit({x,y,groundY,follow,angle}){
        const p=follow?.()??{x,y};
        live(2.60,(h,t,dt,g)=>{
          if(h.age<0.29) brush.burst(g.top,p.x,p.y,57*(1-h.age/0.39),13,0xb8e650,0xffffe9,1-h.age/0.33);
          if(h.age>0.09 && h.age<0.53){
            for(const side of [-1,1]){
              const a=angle+side*0.83;
              insectPoint(g.top,p.x-59*Math.cos(a),p.y-59*Math.sin(a),a,118,6,0x8ec146,0xe9fa79,0xfffff1,clamp((0.53-h.age)/0.19,0,1));
            }
            brush.ring(g.under,x,groundY,37+98*(h.age-0.09),0xa3b889,0xffffe1,clamp((0.53-h.age)/0.25,0,1),5);
          }
          pixelFracture(pixelBrush(g.under,{x,y:groundY},angle,0.78),t,14);
          if(h.age<0.45) for(let i=0;i<12;i++){
            const a=i*2.4,r=20+h.age*(62+8*(i%5));
            g.top.rect(snap2(p.x+Math.cos(a)*r),snap2(p.y+Math.sin(a)*r),5,3).fill({color:i%4?0xb5d84e:0x80603e,alpha:1-h.age/0.45});
          }
        });
      }
    },
    pinMissile: {
      cast({follow,angle,windup}) {
        live(windup+1.70,(h,t,dt,g)=>{
          const p=insectWaist(follow); if(!p) return;
          const interval=0.68;
          const wave=Math.min(2,Math.floor(h.age/interval));
          const phase=h.age-wave*interval;
          const hot=clamp(1-Math.abs(phase-windup)/0.23,0,1);
          if(!hot) return;
          for(let k=0;k<5;k++) {
            const a=angle+(k-2)*0.21+(wave===1?0.18:-0.12);
            insectPoint(g.top,p.x+Math.cos(a)*16,p.y+Math.sin(a)*16,a,13+hot*26,3,0xb77b22,0xffcf48,0xfff6b7,hot);
          }
          brush.ring(g.under,p.x,p.floor,17+hot*13,0xf4c853,0xffe499,hot*0.7,3);
        });
      },
      projectile({follow,angle,life}) {
        let previous;
        live(life,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          const heading=previous && Math.hypot(p.x-previous.x,p.y-previous.y)>1
            ? Math.atan2(p.y-previous.y,p.x-previous.x) : angle;
          const dx=Math.cos(heading),dy=Math.sin(heading);
          h.pts=(h.pts??[]).concat([[p.x,p.y-28]]).slice(-6);
          drawTaperedPixelRibbon({g,sharedInk,pts:h.pts,mainColor:0xffcf36,coreColor:0xffffd6,deepColor:0x9c681c,headWidth:10,alpha:0.88,clock:h.age});
          insectPoint(g.top,p.x-36*dx,p.y-28-36*dy,heading,51,4.7,0xae7628,0xffcf36,0xffffc4);
          previous=p;
        });
      },
      hit({x,y,angle,groundY,follow,final}) {
        live(final?0.88:0.14,(h,t,dt,g)=>{
          const p=follow?.()??{x,y};
          if(h.age<0.14) brush.burst(g.top,p.x,p.y,final?34:15,6,0xffc542,0xffffd8,1-h.age/0.15);
          if(final){
            for(let i=0;i<5;i++) {
              const a=angle+(i-2)*0.37;
              insectPoint(g.top,p.x-Math.cos(a)*39,p.y-Math.sin(a)*39,a,35,4.0,0xa16a23,0xffcb44,0xffef9b,1-t*t);
            }
            if(h.age<0.48) brush.ring(g.under,x,groundY,17+118*h.age,0xce982d,0xffe7a0,1-h.age/0.48,4);
          }
        });
      }
    },
    pollenPuff: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=insectWaist(follow); if(!p) return;
          pollenCluster(g.top,p.x,p.y-32-Math.sin(t*Math.PI)*7,16+11*t);
          brush.ring(g.under,p.x,p.floor,24+3*t,0x929291,0xc1c2ac,0.72,3);
        });
      },
      projectile({follow,angle,life}) {
        const trail=[];
        live(life+0.38,(h,t,dt,g)=>{
          const p=follow?.();
          if(p){
            const u=clamp(h.age/0.40,0,1);
            const y=p.y-25-(1-u)*37-Math.sin(u*Math.PI)*56;
            if(!trail.length || Math.abs(trail.at(-1).age-h.age)>0.025) trail.push({x:p.x,y,age:h.age});
            pollenCluster(g.top,p.x,y,25);
          }
          for(const m of trail) {
            const age=h.age-m.age;
            if(age>0.02 && age<0.32) brush.disc(g.top,m.x,m.y,3+4*(1-age/0.32),0xffbd45,1-age/0.32);
          }
        });
      },
      hit({x,y,groundY,follow}) {
        const at=follow?.()??{x,y};
        live(1.03,(h,t,dt,g)=>{
          if(h.age<0.22) brush.burst(g.top,at.x,at.y,56,12,0xc7812c,0xffffe1,1-h.age/0.24);
          const grow=clamp(h.age/0.22,0,1), fade=clamp((1-t)*4,0,1);
          const cluster=[[-28,1,20],[20,2,23],[-13,-21,23],[12,-27,22],[-3,-3,29]];
          for(const [dx,dy,r] of cluster) pollenCluster(g.top,at.x+dx*grow,at.y+dy*grow,Math.max(2,r*grow),fade);
          for(let i=0;i<6;i++) brush.disc(g.top,at.x+Math.sin(i*2.4)*38,at.y+10+(i*13+h.age*45)%30,3+i%3,0xf4b13c,fade*grow);
          if(t<0.5) brush.ring(g.under,x,groundY,25+t*90,0xdab77a,0xffe9a9,1-t*2,5);
        });
      }
    },
    quiverDance: {
      cast({follow,windup}) {
        live(windup+0.83,(h,t,dt,g)=>{
          const p=insectWaist(follow); if(!p) return;
          const age=h.age, post=age-windup;
          const fold=clamp((windup-age)/0.19,0.06,1);
          const opening=post<0?(0.72+0.27*Math.cos(age*TAU/0.32))*fold:1.33*clamp(post/0.065,0.055,1);
          const fade=post<0?clamp(age/0.14,0,1):clamp((0.51-post)/0.19,0,1);
          const rad=51+Math.max(0,post)*75;
          brush.ring(g.under,p.x,p.floor,rad,0xc44389,0xff9aca,fade,5);
          brush.ring(g.under,p.x,p.floor,rad-7,0x64bda6,0xffe9ad,fade,4);
          danceWings(g.under,p.x,p.y+1,opening,fade);
          if(post>=0 && post<0.19) brush.burst(g.top,p.x,p.y,45,10,0xff91bc,0xffffd2,1-post/0.19);
          if(post>0) for(let i=0;i<11;i++) {
            const a=i*2.40, x=p.x+Math.cos(a)*(27+post*20), y=p.y+13-(post*79+i*11)%63;
            pixelBrush(g.top,{x,y}).poly([-5,4,-1,-4,1,-4,6,4,2,4,0,1,-2,4],[0x63ecab,0x74cffa,0xff91cb][i%3],clamp((0.83-post)/0.22,0,1));
          }
        });
      }
    },
    silverWind: {
      cast({follow,angle,windup}) {
        live(windup+1.18,(h,t,dt,g)=>{
          const p=insectWaist(follow); if(!p) return;
          const post=h.age-windup;
          if(post<0){
            for(let i=0;i<3;i++) brush.slash(g.top,p.x,p.y,30+i*3,angle+h.age*11+i*2.1,1.15,3,0x9ccac8,0xfaffef,0.9);
            return;
          }
          const b=pixelBrush(g.top,p,angle);
          const length=520*clamp(post/0.09,0,1);
          const fade=clamp((0.97-post)/0.12,0,1);
          if(fade>0) for(let j=0;j<4;j++) {
            const upper=[],lower=[];
            for(let k=0;k<=42;k++){
              const x=k*length/42, width=2+0.8*Math.sin(k*0.27);
              const y=Math.round(Math.sin(x*0.031-post*9+j*1.58)*(6+15*Math.min(x/120,1))/2)*2;
              upper.push(x,y-width);lower.unshift(x,y+width);
            }
            b.poly(upper.concat(lower),j%2?0xeaf7ee:0xc1e0df,fade*(j%2?0.94:0.83));
          }
          for(let i=0;i<38;i++) {
            const u=(i*0.618+post*0.81)%1, x=221*u*u;
            if(x>length) continue;
            const y=Math.sin(i*5.19+post*7)*(11+14*u);
            const r=2+(i%4===0?3:0);
            b.poly([x-r,y,x,y-r,x+r,y,x,y+r],i%3?0xffffff:0xcde2d7,clamp((1.18-post)/0.20,0,1)*(1-u*0.49));
          }
        });
      },
      projectile() {},
      hit({x,y,follow}) {
        live(0.12,(h,t,dt,g)=>{const p=follow?.()??{x,y};brush.burst(g.top,p.x,p.y,17,5,0xb7d8c9,0xffffff,1-t);});
      }
    },
    bugBuzz: {
      cast({follow,windup,angle}) {
        live(windup+0.88,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          const glow=(1+Math.cos(h.age*TAU/0.245))*0.5;
          buzzWing(g.top,(p.waistX??p.x)-10*Math.cos(angle),(p.waistY??p.y)-5,angle,0.80+glow*0.40,(1-t)*0.84);
        });
      },
      projectile({follow,life,angle}) {
        const marks=[];
        live(life+0.55,(h,t,dt,g)=>{
          const p=h.age<life && follow?.();
          if(p) {
            const dir=p.angle??angle, dx=Math.cos(dir),dy=Math.sin(dir);
            const grow=1.18+1.26*clamp(h.age/0.17,0,1);
            for(let i=2;i>=0;i--) {
              const gap=i*Math.min(h.age*490,48);
              buzzWing(g.top,p.x-dx*gap,p.y-26-dy*gap,dir,grow*(1-0.18*i),0.95-i*0.19);
            }
            if(!marks.length || Math.hypot(p.x-marks.at(-1).x,p.footY-marks.at(-1).y)>20)
              marks.push({x:p.x,y:p.footY,born:h.age});
          }
          for(const m of marks) {
            const fade=1-(h.age-m.born)/0.45;
            if(fade>0) pixelBrush(g.under,m,angle).poly([-3,-2,5,0,-3,3,0,0],0x85b644,0.64*fade);
          }
        });
      },
      hit({x,y,groundY,final,follow,angle}) {
        live(final?0.64:0.17,(h,t,dt,g)=>{
          const p=follow?.()??{x,y};
          if(final) buzzWing(g.top,p.x,p.y,angle,2.15+t*0.72,1-t*t);
          brush.burst(g.top,p.x,p.y,34*(1-t),8,0x92cf4c,0xf9ffcf,1-t);
          if(final) pixelDust(pixelBrush(g.under,{x,y:groundY},0,0.85),t,4);
        });
      }
    },
    firstImpression: {
      cast({follow,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          for(const side of [-1,1]) insectPoint(g.top,p.x+side*9,p.y,side<0?-2.45:-0.69,12+t*19,5,0x719851,0xc5ee87,0xf6ffdb,t);
        });
      },
      release({follow,angle}) { insectRush(follow,angle,0xb3e57f,'tracks',1.25); },
      hit({x,y,groundY,angle,follow}) {
        live(1.72,(h,t,dt,g)=>{
          const p=follow?.()??{x,y};
          for(let i=0;i<2;i++) {
            const age=h.age-i*0.13;
            if(age<0 || age>0.71) continue;
            const a=angle+(i?0.82:-0.82),reach=48;
            const opacity=clamp((0.71-age)/0.30,0,1);
            insectPoint(g.top,p.x-reach*Math.cos(a),p.y-reach*Math.sin(a),a,
              2*reach*clamp(age/0.11,0,1),7,0x589845,0xb3e964,0xffffdc,opacity);
          }
          if(h.age>0.19 && h.age<0.81) brush.ring(g.under,x,groundY,22+(h.age-0.19)*125,0x83af47,0xdcdf80,1-(h.age-0.19)/0.62,6);
          pixelFracture(pixelBrush(g.under,{x,y:groundY},angle,0.84),t,7);
        });
      }
    },
    furyCutter: {
      cast({follow,windup,angle}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.(); if(p) brush.slash(g.top,p.x+Math.cos(angle)*16,p.y,24,angle-1.10,1.4,6,0x9ad959,0xf5ffc9,t);
        });
      },
      release({follow,angle}) { insectRush(follow,angle,0x95ef7f,'mist',0.93); },
      hit({x,y,groundY,angle,hitIndex=0,final,follow}) {
        live(0.23,(h,t,dt,g)=>{
          const side=hitIndex%2?-1:1, a=angle+side*(0.78+t*0.58);
          const p=follow?.()??{x,y};
          brush.slash(g.top,p.x,p.y,39+hitIndex*6,a,2.32,12,0x76cb3c,0xf2ffbf,1-t);
          if(hitIndex>0) brush.burst(g.top,x,y,13+5*hitIndex,5,0xb4e75a,0xffffff,(1-t)*0.83);
        });
        if(final && hitIndex>=3) live(1.36,(h,t,dt,g)=>insectPoint(g.under,x,groundY,angle,52,4,0x594630,0x826b4d,0x9b815e,1-t));
      }
    },
    leechLife: {
      release({follow,angle}) { insectRush(follow,angle,0xd990a8,'tracks',1.32); },
      hit({x,y,groundY,angle,follow,caster,hitIndex,final}) {
        live(final?0.65:0.47,(h,t,dt,g)=>{
          const mouth=caster?.(),p=follow?.()??{x,y};
          if(final) {
            if(h.age<0.27) brush.burst(g.top,p.x,p.y,37*(1-t),8,0xe44766,0xfff0e9,1-t);
            if(h.age>0.10 && h.age<0.40) brush.ring(g.under,x,groundY,20+95*(h.age-0.10),0xb19b7b,0xe6d6a8,1-t,5);
            if(mouth && h.age>0.25) brush.burst(g.top,mouth.x,mouth.y,23,6,0xb6df89,0xf3ffc2,Math.sin(Math.PI*(h.age-0.25)/0.40));
            pixelFracture(pixelBrush(g.under,{x,y:groundY},angle,0.60),Math.min(1,h.age*8),1-t);
          } else {
            const gap=8+4*Math.cos(t*Math.PI);
            for(const side of [-1,1]) brush.slash(g.top,p.x,p.y+side*gap,19,angle+side*1.35,1.65,7,0xbe4465,0xffb4c3,1-t*0.45);
            if(mouth) for(let i=0;i<3;i++) {
              const u=(t+i/3)%1;
              g.top.rect(snap2(p.x+(mouth.x-p.x)*u),snap2(p.y+(mouth.y-p.y)*u-5*Math.sin(u*Math.PI)),5,4).fill(i%2?0xffe4de:0xfa7291);
            }
            if(hitIndex===0 && h.age<0.08) star(g.top,p.x,p.y,20,0.9);
          }
        });
      }
    },
    pounce: {
      release({follow,angle}) {
        footDust(follow,angle);
        insectRush(follow,angle,0xb3d977,'cone',0.62);
      },
      hit({x,y,angle,caster,follow,groundY}) {
        live(0.94,(h,t,dt,g)=>{
          const target=follow?.()??{x,y};
          if(h.age<0.42) brush.burst(g.top,target.x,target.y,48+19*Math.sin(h.age*Math.PI/0.42),12,0x99c637,0xf8ffd8,1-h.age/0.48);
          const p=caster?.();
          if(p && h.age>=0.30) for(let i=0;i<9;i++) {
            const a=-Math.PI*0.92+i*Math.PI*0.84/8;
            insectPoint(g.top,p.x+Math.cos(a)*25,p.y-8+Math.sin(a)*21,a,25*(1-t)+13,5,0xb87693,0xffdce2,0xffffff,1-t*t);
          }
          for(let i=0;i<4;i++) g.under.rect(snap2(x+Math.cos(angle+i*1.8)*22),snap2(groundY+Math.sin(i*1.8)*7),5,3).fill({color:0x77787c,alpha:1-t});
        });
      }
    },
    megahorn: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          const a=angle-(Math.cos(angle)>=0?1:-1)*(0.56-0.45*t);
          insectPoint(g.top,p.x+Math.cos(angle)*11,p.y-8,a,15+25*t,7,0x638238,0xbbea61,0xf4ffb9,t);
        });
      },
      release({follow,angle}) {
        insectRush(follow,angle,0x94c285,'tracks',0.59);
        live(0.63,(h,t,dt,g)=>{
          const p=follow?.(); if(!p) return;
          const lift=clamp((h.age-0.17)/0.13,0,1);
          const a=angle-(Math.cos(angle)>=0?1:-1)*lift*0.94;
          insectPoint(g.top,p.x+Math.cos(angle)*12,p.y-8,a,45-9*t,8,0x597d32,0xaeda55,0xeeffc5,Math.min(1,(1-t)*4));
        });
      },
      hit({x,y,groundY,angle,follow}) {
        live(0.99,(h,t,dt,g)=>{
          if(h.age<0.12) brush.burst(g.top,x,y,24,7,0xb6de6c,0xffffe6,1-t);
          if(h.age<0.34) brush.slash(g.top,x,y,31,angle+0.9-h.age*5,2.4,11,0x97ca50,0xf6ffd6,1-h.age/0.35);
          pixelFracture(pixelBrush(g.under,{x,y:groundY},angle,0.43),Math.min(1,h.age*8),1-t);
          if(h.age>0.64) {
            const p=follow?.();
            pixelDust(pixelBrush(g.under,{x:p?.x??x,y:p?.footY??groundY},angle,0.82),(h.age-0.64)/0.35,3);
          }
        });
      }
    }
  };

  // The disembodied hand has a wrist, four articulated fingers and an opposing thumb.
  // The palm is open at the centre so the fighter remains visible inside the grasp.
  function forceHand(g, x, y, direction, close, alpha) {
    const b=pixelBrush(g,{x,y},direction,1);
    b.poly([-51,11,-29,7,-18,15,2,16,9,24,-20,29,-32,23,-49,26],0x34384f,alpha);
    b.poly([-49,13,-30,10,-19,17,7,19,4,22,-19,23,-31,17,-47,22],0xb1bada,alpha);
    for(let i=0;i<4;i++){
      const z=i*8-14, extension=32-close*20, tip=-37+i*3+close*19;
      const pts=[[z,20-i*2],[z+extension*0.48,7-i*2],[z+extension,-14-i*3],[z+extension-9-close*9,tip]];
      band(g,pts,7,0x424766,alpha);
      band(g,pts,4,i%2?0xb0bddc:0x899abb,alpha);
      band(g,pts.slice(2),2,0xf9f4de,alpha);
    }
    const thumb=[[-22,16],[-26,-1],[-17,-15],[-4+6*close,-14+7*close]];
    band(g,thumb,7,0x465370,alpha);band(g,thumb,3,0xe3e6ec,alpha);
  }
  const powerPerformances={
    ironForceGrip:{
      cast({follow,angle,windup}){live(windup,(h,t,dt,g)=>{
        const p=insectWaist(follow);if(!p)return;
        const b=pixelBrush(g.top,p,angle,0.58+t*0.24);
        for(let i=0;i<3;i++)b.poly([8,-10+i*7,18+12*t,-14+i*7,24+9*t,-12+i*7,12,-7+i*7],0xc8d0df,t);
      });},
      release({follow,angle}){if(!follow)return;
        const first=follow();if(!first?.gripLift)return;
        live(0.56,(h,t,dt,g)=>{const p=follow();if(!p)return;
          forceHand(g.top,p.x,p.y,angle,clamp((h.age-0.26)/0.22,0,1),Math.min(1,(1-t)*8));
        });
      },
      hit({x,y,groundY}){live(0.37,(h,t,dt,g)=>{
        brush.ring(g.under,x,groundY,15+39*t,0x807188,0xd3c7ae,1-t,3);
        for(let i=0;i<8;i++){const a=i*2.41,r=12+34*t;
          fleck(g.top,x+Math.cos(a)*r,y+Math.sin(a)*r*0.6-12*Math.sin(t*Math.PI),4-i%3, i%2?0xc7ccd5:0x5e6984,1-t);}
      });}
    },
    absoluteIceShot:{
      cast({follow,angle,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        const b=pixelBrush(g.top,{x:p.x+16*Math.cos(angle),y:p.y+10*Math.sin(angle)-6},angle,0.36+0.75*t);
        for(let i=0;i<4;i++){const a=i*Math.PI/2+h.age*2,r=34*(1-t)+8;
          const cx=Math.cos(a)*r,cy=Math.sin(a)*r;b.poly([cx-7,cy,cx,cy-4,cx+6,cy,cx,cy+4],0xb2f4ff,1);}
        b.poly([-16,0,-6,-9,7,-10,18,0,6,10,-7,8],0x387eab,1);b.poly([-7,-3,1,-8,16,0,0,3],0xf4ffff,1);
      });},
      projectile({follow,angle,life}){live(life,(h,t,dt,g)=>{const p=follow();if(!p)return;
        h.pts=(h.pts??[]).concat([[p.x,p.y]]).slice(-7);
        drawTaperedPixelRibbon({g,sharedInk,pts:h.pts,mainColor:0x70d9ec,coreColor:0xf3ffff,deepColor:0x244965,headWidth:15,alpha:0.9,clock:h.age});
        const b=pixelBrush(g.top,p,angle,1);
        b.poly([-45,-2,-20,-6,-5,-4,9,0,-9,5,-28,4],0x609bb7,0.72);
        b.poly([-19,0,-11,-13,7,-15,23,-4,27,0,11,13,-6,14],0x244965,1);
        b.poly([-15,-1,-8,-10,6,-12,22,-1,6,3,-5,9],0x70d9ec,1);
        b.poly([-9,-9,4,-11,20,-2,3,-3,-3,1],0xf3ffff,1);
        for(let i=0;i<3;i++)b.poly([-26-i*9,4+i%2*3,-22-i*9,1+i%2*3,-18-i*9,4+i%2*3,-21-i*9,6+i%2*3],0xb3f7ff,0.8);
      });return true;},
      hit({x,y,groundY}){live(0.60,(h,t,dt,g)=>{for(let i=0;i<7;i++){const a=i*2*Math.PI/7,r=12+t*32;
        const b=pixelBrush(g.top,{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*0.75},a,1);
        b.poly([-4,-4,8,-6,20+5*(i%3),0,7,5,-5,4],0x459ab8,1-t);
        b.poly([0,-2,8,-4,18+5*(i%3),0,5,0],0xedffff,1-t);}
        brush.ring(g.under,x,groundY,15+t*29,0x4f9db3,0xb7f7ff,1-t,3);
      });}
    },
    moltenSteelBeam:{
      cast({follow,angle,windup}){live(windup,(h,t,dt,g)=>{const p=insectWaist(follow);if(!p)return;
        const b=pixelBrush(g.top,p,angle,1);
        for(let i=0;i<6;i++){const u=(i/6+t*1.6)%1,side=i%2?1:-1;
          const x=-25+u*43,y=side*(1-u)*(10+i%3*4);
          b.poly([x-8,y+1,x-2,y-3,x+7,y-1,x+11,y+2,x,y+3],i%2?0xffb162:0xd7dae2,0.85);}
        b.poly([10,-5,16,-10,24,-8,31,0,21,7,13,6],0xffb05b,t);
        b.poly([17,-4,24,-5,28,0,21,3,16,1],0xfff4c5,t);
      });},
      beam({followStart,followEnd,durationSec}){live(durationSec,(h,t,dt,g)=>{const a=followStart(),b=followEnd();if(!a||!b)return;
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<4)return;
        const axis=Math.atan2(dy,dx),s=pixelBrush(g.top,a,axis,1),w=Math.min(13,4+len*0.07);
        s.poly([0,-4,10,-w,len*0.78,-w+2,len,-5,len,5,len*0.78,w-2,10,w,0,4],0x535c74,1);
        s.poly([2,-3,12,-w+3,len-4,-4,len,0,len-5,4,10,w-4],0xffa755,1);
        s.poly([4,-2,18,-4,len-2,-2,len,2,12,3],0xfff2bf,1);
        for(let i=0;i<9;i++){const u=(h.age*1.7+i/9)%1,x=u*len,k=w*(1-u*.4);
          s.poly([x-4,-k,x+4,-k+1,x+12,-k+5,x+5,-k+5],0xe4e8f0,1);
          s.poly([x-6,k-4,x+6,k-5,x+4,k-1,x-4,k],0xabbad1,1);}
      });return true;},
      hit({x,y,angle,groundY}){live(0.32,(h,t,dt,g)=>{for(let i=0;i<7;i++){const a=angle+(i-3)*0.5;
        const r=11+t*(34+i%3*9);const b=pixelBrush(g.top,{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r},a,1);
        b.poly([-7,-2,3,-3,12,0,2,3,-6,2],i%2?0xf9af6c:0xe3ebf4,1-t);}
      });}
    }
  };


  const aeroPressure = {
    cast({x,y,angle=0,follow,windup}) {
      live(windup,(h,t,dt,g)=>{
        const at=follow?.() ?? {x,y}, cx=(at.waistX??at.x)+Math.cos(angle)*27, cy=(at.waistY??at.y)+Math.sin(angle)*27;
        const scale=1.65-t*0.92;
        if (!g.part?.('flight','clear-ring',t,cx,cy,{scale,rotation:angle,alpha:0.94})) {
          const b=pixelBrush(g.top,{x:cx,y:cy},angle,scale);
          b.poly([-9,-17,-1,-21,6,-16,1,-16,-5,-13,-8,-5,-11,-5],0xb8fff3);
          b.poly([9,17,1,21,-6,16,-1,16,5,13,8,5,11,5],0x68ded3);
        }
      });
    },
    projectile({follow,angle=0,life=0.8}) {
      live(life,(h,t,dt,g)=>{
        const p=follow?.(); if(!p){h.age=h.life;return;}
        const a=p.angle??angle;
        if(!g.part?.('flight','pressure-ribbon',(h.age*5)%1,p.x,p.y,{rotation:a+Math.PI,scale:1.08})){
          const b=pixelBrush(g.top,p,a);
          for(const side of [-1,1]){
            const s=side*Math.cos(h.age*28);
            b.poly([-65,-8*s,-43,-14*s,-21,3*s,-1,-2*s,9,0,-19,9*s,-43,-7*s,-61,-3*s],side<0?0x69cbce:0xcaffee);
          }
        }
      });
    },
    hit({x,y,angle=0}) {
      live(0.27,(h,t,dt,g)=>{
        if(!g.part?.('flight','cross-hit',t,x,y,{rotation:angle,scale:1.65,alpha:1-t})){
          const b=pixelBrush(g.top,{x,y},angle,1.0+t);b.poly([-23,-4,-4,-6,7,-21,5,-5,23,1,5,5,-6,21,-5,5],0xc8fff1,1-t);
        }
      });
    }
  };
  function prismChip(b,x,y,length,width,edge,face,alpha=1) {
    b.poly([x-length,y,x-2,y-width,x+length,y,x+1,y+width],edge,alpha);
    b.poly([x-length+3,y,x-1,y-width+2,x+length-4,y,x+1,y+2],face,alpha);
  }
  const lusterPrism = {
    cast({x,y,angle=0,windup,follow}) {
      live(windup,(h,t,dt,g)=>{
        const at=follow?.()??{x,y}, b=pixelBrush(g.top,{x:at.waistX??at.x,y:at.waistY??at.y},angle);
        for(let i=0;i<5;i++){
          const a=i*TAU/5+1.4*t, r=37*(1-t)+7;
          prismChip(b,21+Math.cos(a)*r,Math.sin(a)*r,4,2,0xe1a233,0xfff4b1);
        }
        prismChip(b,21,0,5+11*t,3+7*t,0x925da4,0xffed9a);
      });
    },
    projectile({follow,angle=0,life=1}) {
      live(life,(h,t,dt,g)=>{
        const p=follow?.();if(!p){h.age=h.life;return;}
        const b=pixelBrush(g.top,p,p.angle??angle),pulsing=Math.cos(h.age*24);
        for(const side of [-1,1]) b.poly([-48,side*9,-34,side*7,-19,side*(11+2*pulsing),-9,side*4,-19,side*6,-35,side*4],side<0?0xcf91ed:0xffbf75,0.78);
        prismChip(b,0,0,22,11,0xc08be2,0xffe390);prismChip(b,2,-2,12,4,0xffe08e,0xfffdf1);
      });
    },
    hit({x,y,angle=0}) {
      live(0.37,(h,t,dt,g)=>{
        for(let i=0;i<6;i++){
          const a=angle+i*TAU/6, r=9+38*t;
          prismChip(pixelBrush(g.top,{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r},a),0,0,15*(1-t)+2,5*(1-t)+1,i%2?0xae6bd8:0xebaf4e,0xfff6cd,1-t);
        }
      });
    }
  };
  const driveBreech = {
    cast({x,y,angle=0,windup,follow}) {
      live(windup,(h,t,dt,g)=>{
        const p=follow?.()??{x,y},b=pixelBrush(g.top,{x:p.waistX??p.x,y:p.waistY??p.y},angle);
        const reach=8+19*t;
        for(const side of [-1,1]){
          const gap=11-6*t;
          b.poly([-6,side*(gap+7),reach,side*(gap+7),reach+7,side*(gap+3),reach+7,side*gap,-6,side*gap],0x495366);
          b.poly([-2,side*(gap+4),reach,side*(gap+4),reach+3,side*(gap+1),-2,side*(gap+1)],0xa5d8e8);
        }
        for(let i=0;i<3;i++)if(t>(i+1)/4)b.poly([i*7-1,-1,i*7+3,-3,i*7+6,0,i*7+1,2],0xf8f7d4);
      });
    },
    projectile({follow,angle=0,life=1}) {
      live(life,(h,t,dt,g)=>{
        const p=follow?.();if(!p){h.age=h.life;return;}
        const b=pixelBrush(g.top,p,p.angle??angle);
        b.poly([-71,0,-38,-4,-18,-3,-8,-6,11,0,-18,6,-35,4],0x72acce);
        b.poly([-48,0,-24,-2,-12,-1,9,0,-16,2],0xd6f8ff);
        b.poly([-18,-9,4,-9,18,-3,22,0,18,3,4,9,-18,9,-12,0],0x596776);
        b.poly([-12,-6,3,-6,17,0,2,5,-12,5,-8,0],0xc6e0eb);
        b.poly([-3,-3,5,-3,15,0,3,2,-4,2],0xfff8cc);
      });
    },
    hit({x,y,angle=0}) {
      live(0.31,(h,t,dt,g)=>{
        const b=pixelBrush(g.top,{x,y},angle);
        for(const side of [-1,1]){
          const r=9+32*t;
          b.poly([r-12,side*r,r-7,side*(r-10),r+12,side*(r+5),r+1,side*(r+1)],0xb8ddeb,1-t);
          b.poly([-12,side*(r+5),-2,side*r,-8,side*(r+15)],0x788da2,1-t);
        }
        prismChip(b,0,0,22*(1-t),9*(1-t),0xbac4da,0xffffe6,1-t);
      });
    }
  };


  function buildScript(spec) {
    if (spec.key === 'iceSalvo') return salvoPerformance('ice-salvo');
    if (spec.key === 'fireSalvo') return salvoPerformance('fire-salvo');
    if (spec.key === 'aeroPressure') return aeroPressure;
    if (spec.key === 'lusterPrism') return lusterPrism;
    if (spec.key === 'driveBreech') return driveBreech;
    const pal = PB_TEMPLATE_PALETTES[spec.palette] ?? PB_TEMPLATE_PALETTES.neutral;
    const performance = venomContactPerformances[spec.key] ?? venomStatusPerformances[spec.key] ?? shadePerformances[spec.key] ?? stagedDragonFairy[spec.key] ?? dragonPerformances[spec.key] ?? insectPerformances[spec.key] ?? firePerformances[spec.key] ?? icePerformances[spec.key] ?? electricPerformances[spec.key];
    if (powerPerformances[spec.key]) return powerPerformances[spec.key];
    if (spec.key === 'refreshAilments') return refreshPerformance;
    if (spec.key === 'fateBond') return fateBondPerformance;
    if (performance) return performance;
    const sc = clamp(spec.scale ?? 1, 0.7, 1.5);
    const tmpl = spec.template;

    const standardBlocked = ({ x, y, angle = 0, parry = false }) => {
      brush.guardBlock({ x, y, angle, parry });
    };

    return Object.freeze({
      cast({ follow, angle = 0, windup = 0.32 }) {
        if (spec.shadowStrike) {
          const at=follow?.();
          if (at && spec.shadowStrike==="slash") live(windup+0.32,(h,t,dt,g)=>{
            if(h.age<windup*0.46)return;
            const k=(h.age-windup*0.46)/(windup*0.54+0.32);
            if(ink(g,'vanish-smoke',k,at.x,at.y,0x998aba,1.45,0,1-k))return;
              for(let i=0;i<6;i++){
              const a=i*2.4, x=at.x+Math.cos(a)*(5+9*k), y=at.y+Math.sin(a)*7-8*k;
              g.top.ellipse(x,y,5+5*k,6+5*k).fill({color:i%2?0x66516a:0x493849,alpha:0.77*(1-k)});
            }
          });
          return;
        }
        if (spec.jaw) {
          if (spec.jaw === "crush") live(windup, (h,t,dt,g) => {
            const at = follow?.();
            if (!at) return;
            for (let i = 0; i < 3; i++) {
              const p = (t+i/3)%1, x = (at.waistX ?? at.x) + Math.cos(angle)*(19+i*3), y = (at.waistY ?? at.y)+p*24;
              g.top.poly([x,y-7,x+3,y+1,x,y+4,x-2,y+1]).fill({color:0x753c89,alpha:1-p*0.6});
            }
          });
          return;
        }
        if (spec.soundWaves) return sendSoundWaves(follow, angle, spec.soundWaves);
        if (spec.wingCut) {
          const at = follow?.();
          if (at) live(0.8,(h,t,dt,g) => {
            g.under.ellipse(at.x,at.footY + 2,12 + 5*t,4 + 3*t).fill({color:0xac865a,alpha:0.54*(1-t)});
          });
          return;
        }
        if (spec.gearPair) return shiftWheels(follow, windup, false);
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.();
          if (!at) return;
          const fy = at.footY ?? at.y + 24;
          if (tmpl === "SELF_BUFF_AURA") {
            brush.ring(g.top, at.x, fy + 3, (24 + 26 * t) * sc, pal.main, pal.core, 0.85 * (1 - t * 0.35), 5);
            for (let i = -1; i <= 1; i++) {
              const px0 = snap2(at.x + i * 16), ph = snap2((34 + 48 * t) * sc);
              g.add.rect(px0 - 4, snap2(fy - ph), 8, ph).fill({ color: pal.main, alpha: 0.48 * t });
            }
            return;
          }
          brush.ring(g.top, at.x, fy + 3, (18 + 20 * t) * sc, pal.main, pal.core, 0.82, 4);
          if (tmpl === "ORB_SHOT" || tmpl === "BEAM_STREAM") {
            const ox = at.x + Math.cos(angle) * 20, oy = at.y - 4 + Math.sin(angle) * 12;
            brush.disc(g.top, ox, oy, (7 + 11 * t) * sc, pal.main, 0.92);
            brush.disc(g.add, ox, oy, (4 + 6 * t) * sc, pal.core, 0.96);
          } else if (tmpl === "MULTI_ORB_VOLLEY") {
            if (spec.castStyle === "pits") {
              const cnt = spec.orbCount ?? 3;
              for (let i = 0; i < cnt; i++) {
                const a = -0.9 + (cnt > 1 ? (i / (cnt - 1)) * 1.8 : 0);
                const px0 = at.x + Math.cos(angle + a) * 34 * sc;
                const py0 = fy + 2 + Math.sin(angle + a) * 14 * sc;
                brush.ring(g.top, px0, py0, (12 + 12 * t) * sc, pal.deep, pal.main, 0.85 * (1 - t * 0.25), 4);
                brush.puff(g.top, px0, py0 - 6 * t, (8 + 6 * t) * sc, pal.dust, 0.78 * (1 - t * 0.35));
              }
            } else {
              const cnt = spec.orbCount ?? 5;
              for (let i = 0; i < cnt; i++) {
                const a = h.age * 5 + (i / cnt) * TAU;
                brush.disc(g.top, at.x + Math.cos(a) * 28 * sc, at.y - 8 + Math.sin(a) * 14 * sc, 6 * sc, pal.main, 0.94);
                brush.disc(g.add, at.x + Math.cos(a) * 28 * sc, at.y - 8 + Math.sin(a) * 14 * sc, 3 * sc, pal.core, 0.96);
              }
            }
          } else if (tmpl === "COUNTER_STANCE") {
            brush.burst(g.add, at.x, at.y - 6, 22 * sc * t, 6, pal.main, pal.core, 0.85, h.age * 8);
          } else {
            const ox = at.x - Math.cos(angle) * 12;
            brush.puff(g.top, ox, fy - 4, (8 + 8 * t) * sc, pal.dust, 0.72 * (1 - t * 0.4));
          }
        });
      },

      release({ follow, foe, angle = 0 }) {
        if (spec.shadowStrike) {
          const arrival=follow?.();
          if(arrival && spec.shadowStrike==='slash')live(.27,(h,t,dt,g)=>ink(g,'vanish-smoke',t,arrival.x,arrival.y,0xc9a2eb,.87,angle,1-t));
          return;
        }
        if (spec.jaw) {
          const crush = spec.jaw === "crush";
          live(crush ? 0.66 : 0.46, (h,t,dt,g) => {
            const at = follow?.(), target = foe?.();
            if (!at || !target || Math.hypot(at.x-target.x, at.y-target.y) > 125) return;
            drawJaws(g,target.x,target.y-4,crush ? 26 : 14,crush,Math.min(1,h.age*14),angle);
          });
          return;
        }
        if (spec.soundWaves) return;
        if (spec.wingCut) {
          const dx = Math.cos(angle), dy = Math.sin(angle);
          live(0.58,(h,t,dt,g) => {
            const at = follow?.();
            if (!at) return;
            const fade = 1 - t;
            for (const side of [-1,1]) {
              const x = (at.waistX ?? at.x) - dx * 20 - dy * side * 12;
              const y = (at.waistY ?? at.y) - dy * 20 + dx * side * 12;
              if (!g.part?.('motion-ink','wingtip-wake',t,x,y,{rotation:angle,scale:0.75,alpha:0.84*fade})) {
                brush.puff(g.top, x - dx * 10 * t, y - dy * 10 * t, 9 * (0.7 + 0.5 * t), 0xd8f4ff, 0.72 * fade);
              }
            }
          });
          return;
        }
        if (spec.gearPair) return shiftWheels(follow, 0.54, true);
        if (tmpl === "SELF_BUFF_AURA") {
          live(0.55, (h, t, dt, g) => {
            const at = follow?.();
            if (!at) return;
            const fade = 1 - t;
            const fy = at.footY ?? at.y + 24;
            brush.ring(g.top, at.x, fy + 3, (26 + 68 * t) * sc, pal.main, pal.core, 0.9 * fade, 6 - 3 * t);
            brush.burst(g.add, at.x, at.y - 10, (34 + 24 * t) * sc, 8, pal.main, pal.core, 0.82 * fade, h.seed);
          });
          return;
        }
        const c = Math.cos(angle), s = Math.sin(angle);
        live(tmpl === "SKY_DROP" ? 0.9 : 0.52, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (at.alpha !== undefined && at.alpha <= 0.4) return;
          if (tmpl === "DASH_STRIKE" || tmpl === "RECOIL_CHARGE" || tmpl === "SKY_DROP" || tmpl === "GUARD_BREAK_SMASH") {
            brush.slash(g.add, at.x + c * 18, at.y + s * 12, 34 * sc, angle, 0.95, 11 * sc, pal.main, pal.core, 0.88);
            h.acc = (h.acc ?? 0) + dt;
            while (h.acc >= 0.025) {
              h.acc -= 0.025;
              spawnP({
                shape: "streak",
                x: at.x - c * 14 + (rand() - 0.5) * 18,
                y: at.y - s * 14 + (rand() - 0.5) * 18,
                vx: -c * 140,
                vy: -s * 140,
                size: 7 * sc,
                size1: 1.5,
                rot: angle + Math.PI,
                pal: pal.pal,
                add: true,
                life: 0.18
              });
            }
          } else if (tmpl === "CRESCENT_WAVE" || tmpl === "BEAM_STREAM") {
            brush.slash(g.add, at.x + c * 22, at.y + s * 14, 42 * sc, angle, 1.15, 12 * sc, pal.main, pal.core, 0.92 * (1 - t));
          }
        });
      },

      projectile({ follow, angle = 0, life = 1.0 }) {
        const trailPts = [];
        live(life, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (tmpl === "CRESCENT_WAVE") {
            brush.slash(g.top, at.x, at.y, 34 * sc, angle, 1.1, 13 * sc, pal.main, pal.core, 0.96);
          } else if (tmpl === "VORTEX_LIFT") {
            for (let k = 0; k < 4; k++) {
              const fy = at.y + 16 - k * 20 * sc;
              const rw = (16 + k * 11) * sc;
              brush.ring(g.top, at.x + Math.sin(h.age * 16 + k) * 6, fy, rw, pal.main, pal.core, 0.82, 5);
            }
          } else if (spec.arcHeight) {
            const arcDur = spec.arcDur ?? 0.42;
            const u = clamp(h.age / arcDur, 0, 1);
            const lift = Math.sin(u * Math.PI) * spec.arcHeight;
            const fy = at.footY ?? (at.y + 22);
            const bx = at.x, by = at.y - 6 - lift;
            const sr = Math.max(8, (18 - lift * 0.05) * sc);
            g.top.ellipse(snap2(bx), snap2(fy + 4), snap2(sr), snap2(sr * 0.42)).fill({ color: 0x24201c, alpha: 0.42 });
            trailPts.push({ x: bx, y: by, born: h.age });
            while (trailPts.length > 0 && h.age - trailPts[0].born > 0.2) trailPts.shift();
            if (spec.blobDrops) {
              for (let i = 0; i < trailPts.length; i += 2) {
                const ta = Math.max(0, 1 - (h.age - trailPts[i].born) / 0.2);
                brush.disc(g.top, trailPts[i].x, trailPts[i].y, Math.max(2, 4.5 * ta * sc), pal.deep, 0.85 * ta);
              }
              brush.disc(g.top, bx, by, 17 * sc, mixHex(pal.deep, 0.48, 0), 0.98);
              brush.disc(g.top, bx, by, 14 * sc, pal.deep, 0.98);
              brush.disc(g.top, bx + 4 * sc, by + 2 * sc, 9 * sc, pal.deep, 0.96);
              brush.disc(g.top, bx - 4 * sc, by - 4 * sc, 8 * sc, pal.main, 0.96);
              brush.disc(g.top, bx - 5 * sc, by - 5 * sc, 3.5 * sc, pal.core, 0.92);
            } else {
              for (let i = 1; i < trailPts.length; i++) {
                const ta = Math.max(0, 1 - (h.age - trailPts[i].born) / 0.16);
                g.top.moveTo(snap2(trailPts[i - 1].x), snap2(trailPts[i - 1].y))
                  .lineTo(snap2(trailPts[i].x), snap2(trailPts[i].y))
                  .stroke({ color: pal.dust, width: 5 * ta, alpha: 0.65 * ta });
              }
              brush.disc(g.top, bx, by, 18 * sc, mixHex(pal.deep, 0.52, 0), 0.98);
              brush.disc(g.top, bx, by, 15 * sc, pal.dust, 0.98);
              brush.disc(g.top, bx - 4 * sc, by - 4 * sc, 9 * sc, pal.main, 0.96);
              brush.disc(g.top, bx - 5 * sc, by - 5 * sc, 4 * sc, pal.core, 0.94);
            }
          } else {
            brush.disc(g.top, at.x, at.y, 16 * sc, pal.deep, 0.94);
            brush.disc(g.top, at.x, at.y, 12 * sc, pal.main, 0.98);
            brush.disc(g.add, at.x + 2, at.y - 2, 6 * sc, pal.core, 0.98);
          }
        });
      },

      hit({ x, y, groundY = y, angle = 0, heavy = false }) {
        if(spec.shadowStrike){
          const slash=spec.shadowStrike==="slash",dx=Math.cos(angle),dy=Math.sin(angle);
          if(slash) live(1.90,(h,t,dt,g)=>{
            for(let i=0;i<4;i++) g.under.moveTo(x+i*7-12,groundY+4).lineTo(x+i*7-6,groundY-5-i%2*4)
              .stroke({color:0x332a3c,width:3,alpha:Math.min(1,(1-t)*6)});
          });
          live(0.49,(h,t,dt,g)=>{
            if(h.age<0.16)brush.burst(g.top,x,y,46,10,0xd1adc9,0xfffdf4,1-h.age/0.16,angle);
            if(slash){
              if(ink(g,'back-cut',t,x+dx*8,y-4,0xd0a3f7,1.65,angle+.56,1-t)){
                if(t<.42)ink(g,'hit-spark',t/.42,x,y,0xf4c7ff,1.03,angle,1-t/.42);return;
              }
              brush.slash(g.top,x+dx*17,y+dy*17,39,angle,1.65,8,0x633679,0xe4b6eb,1-t);

            }else{
              const emerge=Math.min(1,Math.max(0,(h.age-0.09)/0.25));
              brush.slash(g.top,x-dx*(8+19*emerge),y-6-dy*19*emerge,33,angle+Math.PI,1.4,8,0x48275e,0xcca2df,1-t);
              if(h.age>0.13)for(let i=0;i<3;i++){
                const px=x+(i-1)*10, py=y-28-10*Math.sin(Math.PI*t)-4*(i%2);
                g.top.moveTo(px,py).lineTo(px+(i-1)*3,py-6).stroke({color:0xb9e4ed,width:3,alpha:1-t});
              }
              for(let i=0;i<6;i++){
                const d=i-2.5,bx=x-dx*8+d*7, by=y-4;
                g.top.poly([bx-3,by,bx+d*3,by-(30+9*Math.cos(d))*Math.min(1,(1-t)*3),bx+4,by])
                  .fill({color:i%2?0x52225f:0x78327f,alpha:1-t});
              }
            }
          });
          return;
        }
        if (spec.jaw) {
          const crush = spec.jaw === "crush";
          live(crush ? 0.67 : 0.43, (h,t,dt,g) => {
            const open = Math.max(0,1-h.age/0.075), alpha = Math.min(1,(1-t)*4);
            drawJaws(g,x,y-4,(crush ? 24 : 12)*open+(crush ? 8 : 4),crush,alpha,angle);
            if (crush && t > 0.42) {
              const k = (t-0.42)/0.58;
              g.under.ellipse(x,groundY+2,24+58*k,9+23*k).stroke({color:0x9b5551,width:5-2*k,alpha});
              brush.crater(g.under,x,groundY+2,24+13*k,0x51434a,0x9e806a,alpha*0.78,2);
              for(let i=0;i<6;i++) {
                const a=i*2.4, dx=Math.cos(a)*(12+31*k), dy=Math.sin(a)*9*k-22*Math.sin(k*Math.PI);
                g.top.rect(x+dx,groundY+dy,7+i%4,6).fill({color:0x725147,alpha});
              }
            } else if (!crush && t < 0.34) brush.burst(g.top,x,y,17,7,0x893caf,0xe9bcf8,1-t/0.34,0);
          });
          return;
        }
        if (spec.wingCut) return crossCut(x,y,groundY,angle);
        const big = heavy || tmpl === "LEAP_SLAM" || tmpl === "SKY_DROP" || tmpl === "GUARD_BREAK_SMASH" || tmpl === "RECOIL_CHARGE" || tmpl === "GROUND_ERUPT";
        const dustPuffs = Array.from({ length: big ? 7 : 5 }, (_, i) => {
          const a = (i / (big ? 7 : 5)) * TAU + 0.35;
          return { ox: Math.cos(a) * (24 + (i % 2) * 16) * sc, oy: Math.sin(a) * 14 * sc - 10, r: (14 + (i % 3) * 5) * sc };
        });
        live(big ? 0.62 : 0.44, (h, t, dt, g) => {
          const fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
          if (t < 0.45) {
            const bf = 1 - t / 0.45;
            brush.burst(g.top, x, y - 4, (big ? 54 : 42) * sc * (0.8 + 0.3 * t), big ? 10 : 8, pal.main, pal.core, 0.96 * bf, h.seed);
            if (tmpl === "DASH_STRIKE" || tmpl === "CRESCENT_WAVE" || tmpl === "COUNTER_STANCE" || tmpl === "MULTI_JAB_FINISHER") {
              brush.slash(g.add, x, y - 4, (big ? 52 : 38) * sc, angle, 1.2, (big ? 15 : 11) * sc, pal.main, pal.core, 0.96 * bf);
            }
          }
          brush.ring(g.top, x, groundY + 4, (24 + (big ? 84 : 56) * t) * sc, pal.main, pal.core, 0.92 * fade, (big ? 7 : 5) * (1 - t * 0.45));
          if ((big || spec.hitMound) && t >= 0.1) {
            const ck = clamp((t - 0.1) / 0.62, 0, 1);
            const cf = ck < 0.25 ? ck / 0.25 : 1 - (ck - 0.25) / 0.75;
            for (const pf of dustPuffs) {
              brush.puff(g.top, x + pf.ox * (0.6 + 0.55 * ck), groundY + pf.oy * (0.6 + 0.55 * ck), pf.r * (0.72 + 0.3 * ck), pal.dust, 0.84 * cf);
            }
          }
          if (tmpl === "GROUND_ERUPT" && t < 0.75) {
            // A pit is a floor mark: below the bodies standing in it, 2026-12-13.
            brush.crater(g.under ?? g.top, x, groundY + 6, 48 * sc, pal.deep, pal.main, 0.9 * fade, h.seed);
          }
        });
        if (spec.hitMound) {
          const ox = (rand() - 0.5) * 32;
          const oy = (rand() - 0.5) * 12;
          live(4.5, (h, t, dt, g) => {
            const mf = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
            const mx = x + ox, my = groundY + 4 + oy;
            brush.disc(g.top, mx - 8 * sc, my, 9 * sc, mixHex(pal.deep, 0.55, 0), 0.9 * mf);
            brush.disc(g.top, mx + 7 * sc, my + 1, 8 * sc, mixHex(pal.deep, 0.65, 0), 0.9 * mf);
            brush.disc(g.top, mx, my - 5 * sc, 10 * sc, pal.dust, 0.94 * mf);
            brush.disc(g.top, mx - 2 * sc, my - 7 * sc, 4 * sc, pal.main, 0.88 * mf);
          });
        }
        if (spec.hitSplatter) {
          // Spray 20 mud/sludge droplets outward + linger a splattered glob on target & ground smear!
          for (let i = 0; i < 20; i++) {
            const a = -Math.PI * 0.5 + (rand() - 0.5) * TAU;
            const spd = 95 + rand() * 175;
            spawnP({
              shape: "px",
              x: x + (rand() - 0.5) * 14,
              y: y - 6 + (rand() - 0.5) * 10,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd * 0.7 - 30,
              vz: 110 + rand() * 120,
              gravity: 440,
              size: 5 + rand() * 3.5,
              size1: 3,
              stops: [[0, splitRgb(pal.deep), 0.98], [0.7, splitRgb(pal.main), 0.9], [1, splitRgb(pal.deep), 0]],
              add: false,
              life: 0.42 + rand() * 0.14
            });
          }
          live(1.45, (h, t, dt, g) => {
            const gf = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
            brush.disc(g.top, x, y - 6, 15 * sc, mixHex(pal.deep, 0.5, 0), 0.92 * gf);
            brush.disc(g.top, x - 3, y - 8, 11 * sc, pal.deep, 0.96 * gf);
            brush.disc(g.top, x + 7, y - 3, 7 * sc, pal.deep, 0.92 * gf);
            brush.disc(g.top, x - 5, y - 10, 5 * sc, pal.main, 0.9 * gf);
          });
          live(4.2, (h, t, dt, g) => {
            const mf = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
            g.top.ellipse(snap2(x - 10), snap2(groundY + 5), snap2(28 * sc), snap2(11 * sc)).fill({ color: mixHex(pal.deep, 0.65, 0), alpha: 0.78 * mf });
            g.top.ellipse(snap2(x + 8), snap2(groundY + 7), snap2(16 * sc), snap2(7 * sc)).fill({ color: pal.deep, alpha: 0.72 * mf });
          });
        }
        emitDebris(x, groundY, pal.pal, big || spec.hitMound ? 12 : 7, big ? 190 : 145);
        if ((big || spec.hitMound || spec.hitSplatter) && typeof addDecal === "function") {
          addDecal({ x, y: groundY + 6, kind: pal.pal === "ice" ? "frost" : pal.pal === "fire" ? "scorch" : "crack", radius: (spec.hitMound ? 38 : 44) * sc, pal: pal.pal, life: 4.5 });
        }
      },

      blocked: standardBlocked
    });
  }

  function compileAll(declarativeMap = {}) {
    const out = Object.create(null);
    for (const [id, spec] of Object.entries(declarativeMap)) {
      if (!spec || !spec.template) continue;
      out[spec.key ?? id] = buildScript({ id, ...spec });
    }
    return out;
  }

  return Object.freeze({ buildScript, compileAll, templates: PB_TEMPLATE_NAMES });
}

// Registry for compact declarative PB moves (6-12 lines per move; future batches add entries here).
export const PB_DECLARATIVE_MOVES = Object.freeze({
  'pb-325': {
    key: 'iceSalvo', template: 'GROUND_ERUPT', palette: 'ice',
    body: { stationaryPose: true, attachToSprite: true, ownsZoneFx: true,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.92 },
      windup: { back: 8, crouch: 0.22, lean: -0.20 },
      strike: { free: true, hold: 1.08, path: [
        {t:0,ox:3,oy:-9}, {t:0.09,ox:-8,oy:-18}, {t:0.21,ox:4,oy:-8},
        {t:0.32,ox:-9,oy:-16}, {t:0.43,ox:5,oy:-7}, {t:0.55,ox:-9,oy:-14},
        {t:0.66,ox:5,oy:-6}, {t:0.78,ox:-11,oy:-16}, {t:0.91,ox:-6,oy:2}, {t:1.08,ox:0,oy:0}
      ] }, after: {time:0.20} }
  },
  'pb-326': {
    key: 'fireSalvo', template: 'GROUND_ERUPT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true, ownsZoneFx: true,
      pose: { windup: 'charge', release: 'special', holdKey: 0.92 },
      windup: { back: 10, crouch: 0.25, lean: -0.24 },
      strike: { free: true, hold: 1.08, path: [
        {t:0,ox:12,oy:-3}, {t:0.09,ox:-10,oy:-7}, {t:0.21,ox:9,oy:1},
        {t:0.32,ox:-11,oy:-6}, {t:0.43,ox:10,oy:1}, {t:0.55,ox:-12,oy:-7},
        {t:0.66,ox:11,oy:1}, {t:0.78,ox:-16,oy:-10}, {t:0.92,ox:-9,oy:3}, {t:1.08,ox:0,oy:0}
      ] }, after: {time:0.24} }
  },
  'pb-004': {
    key:'aeroPressure', template:'ORB_SHOT', palette:'wind',
    body:{attachToSprite:true, hideShotShadow:true, pose:{windup:'charge',release:'ranged',holdKey:0.27},
      windup:{hop:26,back:10,lean:-0.20},strike:{free:true,lean:0.33,hold:0.38,path:[{t:0,ox:8,oy:-22},{t:0.10,ox:-9,oy:-26},{t:0.25,ox:-5,oy:-12},{t:0.38,ox:0,oy:0}]},after:{time:0.22}}
  },
  'pb-169': {
    key:'lusterPrism', template:'ORB_SHOT', palette:'sun',
    body:{attachToSprite:true,hideShotShadow:true,pose:{windup:'charge',release:'ranged',holdKey:0.28},
      windup:{hop:18,back:4,lean:-0.16},strike:{free:true,lean:0.26,hold:0.38,path:[{t:0,ox:0,oy:-20},{t:0.10,ox:13,oy:-23},{t:0.22,ox:12,oy:-15},{t:0.38,ox:0,oy:0}]},after:{time:0.18}}
  },
  'pb-293': {
    key:'driveBreech', template:'ORB_SHOT', palette:'metal',
    body:{attachToSprite:true,hideShotShadow:true,pose:{windup:'charge',release:'ranged',holdKey:0.52},
      windup:{back:13,low:0.22,lean:-0.26},strike:{free:true,squash:0.24,lean:0.19,hold:0.56,path:[{t:0,ox:7,oy:0},{t:0.07,ox:-16,oy:4},{t:0.40,ox:-12,oy:3},{t:0.56,ox:0,oy:0}]},after:{time:0.22}}
  },
  'pb-205': {
    key:'venomBite', template:'DASH_STRIKE', palette:'moon', impactFrame:'once', impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.31},
      windup:{low:0.23,back:6,lean:0.15},dash:{solid:true,squash:0.22,lean:0.52},
      strike:{free:true,squash:0.19,lean:0.42,hold:0.29},after:{time:0.20}}
  },
  'pb-207': {
    key:'venomThrust', template:'DASH_STRIKE', palette:'moon', impactFrame:'once', impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.33},
      windup:{hop:7,lean:-0.15,back:4},dash:{solid:true,squash:0.58,lean:0.46},
      strike:{free:true,squash:0.50,lean:0.33,hold:0.34,path:[{t:0,ox:15,oy:1},{t:0.26,ox:15,oy:1},{t:0.34,ox:4,oy:0}]},after:{time:0.17}}
  },
  'pb-123': {
    key:'gunkPitch', template:'GROUND_ERUPT', palette:'moon', impactFrame:'once', impactStyle:'white',
    body:{stationaryPose:true, attachToSprite:true, ownsZoneFx:true, zoneFlight:true,
      pose:{windup:'charge', release:'ranged', holdKey:0.16},
      windup:{crouch:-0.40, sway:{every:0.31, tilt:0.055, shift:2}},
      strike:{free:true, squash:0.54, lean:0.13, hold:0.11}, after:{time:0.18}}
  },
  'pb-263': {
    key:'sludgePitch', template:'GROUND_ERUPT', palette:'moon',
    body:{stationaryPose:true, attachToSprite:true, ownsZoneFx:true, zoneFlight:true, localImpact:true,
      pose:{windup:'charge', release:'ranged', holdKey:0.19},
      windup:{crouch:-0.32, lean:-0.12},
      strike:{free:true, squash:0.44, offX:-9, lean:-0.20, hold:0.12}, after:{time:0.18}}
  },
  'pb-264': {
    key:'sludgeSurge', template:'SELF_BUFF_AURA', palette:'moon', impactFrame:'once', impactStyle:'black',
    body:{stationaryPose:true, attachToSprite:true, tracksGroundWave:true,
      pose:{windup:'charge', release:'special', holdKey:0.25},
      windup:{preloadSquash:0.39,crouch:-0.29,tintTo:0xe5d3fa},
      strike:{free:true, squash:0.26, hold:0.13}, after:{time:0.20}}
  },
  'pb-038': {
    key:'wanderingWisp', template:'GROUND_ERUPT', palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,pose:{windup:'charge',release:'ranged',holdKey:0.24},
      windup:{lean:0.13,squash:0.13,shiftY:4},strike:{free:true,hold:0.50,path:[{t:0,ox:-2,oy:-6},{t:0.18,ox:2,oy:-2},{t:0.50,ox:0,oy:0}]}}
  },
  'pb-133': {
    key:'sealedCasket', template:'GROUND_ERUPT', palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,pose:{windup:'charge',release:'special',holdKey:0.65},
      windup:{back:3,squash:0.21,lean:-0.08},strike:{free:true,hold:0.55,path:[{t:0,ox:9,oy:4},{t:0.17,ox:4,oy:2},{t:0.55,ox:0,oy:0}]}}
  },
  'pb-206': {
    key:'coilingPoisonGas',template:'BEAM_STREAM',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.70},windup:{squash:0.09,lean:0.12},
      strike:{free:true,hold:0.80,path:[{t:0,ox:7,oy:1},{t:0.20,ox:11,oy:2},{t:0.64,ox:10,oy:2},{t:0.80,ox:0,oy:0}]}}
  },
  'pb-302': {
    key:'toxicSpittle',template:'ORB_SHOT',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.16},windup:{lean:0.20,shiftX:4},
      strike:{free:true,low:0.47,hold:0.19,path:[{t:0,ox:-16,oy:6},{t:0.07,ox:-18,oy:6},{t:0.13,ox:2,oy:-3},{t:0.19,ox:0,oy:0}]}}
  },
  'pb-303': {
    key:'castToxicSpikes',template:'GROUND_ERUPT',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.29},windup:{lean:-0.22,shiftY:-8},
      strike:{free:true,hold:0.37,path:[{t:0,ox:8,oy:-9},{t:0.09,ox:14,oy:-5},{t:0.23,ox:5,oy:0},{t:0.37,ox:0,oy:0}]}}
  },
  'pb-227': {
    key:'refreshAilments', template:'SELF_BUFF_AURA', palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,localImpact:true,pose:{windup:'idle',release:'idle',holdKey:0.72},
      windup:{squash:0.025},strike:{free:true,hold:0.72}}
  },
  'pb-050': {
    key:'nightWell',template:'VORTEX_LIFT',palette:'moon',
    body:{attachToSprite:true,ownsZoneFx:true,pose:{windup:'charge',release:'shoot',holdKey:0.35},
      windup:{squash:0.34,back:9,lean:-0.29},strike:{free:true,hold:0.52,
        path:[{t:0,ox:0,oy:-5},{t:0.24,ox:15,oy:3},{t:0.57,ox:13,oy:5},{t:1,ox:0,oy:0}]}}
  },
  'pb-071': {
    key:'dreamSiphon',template:'MULTI_ORB_VOLLEY',palette:'moon',
    body:{attachToSprite:true,contactAtWaist:true,ownsZoneFx:true,pose:{windup:'charge',release:'shoot',holdKey:0.5},
      windup:{squash:0.20,back:10,lean:-0.27},strike:{free:true,hold:0.82,
        path:[{t:0,ox:0,oy:0},{t:0.16,ox:20,oy:-6},{t:0.40,ox:19,oy:-7},{t:0.71,ox:-9,oy:0},{t:1,ox:0,oy:0}]}}
  },
  'pb-216': {
    key:'crownCrush',template:'MULTI_JAB_FINISHER',palette:'sun',impactFrame:'final',impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,ownsZoneFx:true,pose:{windup:'charge',release:'shoot',holdKey:0.8},
      windup:{hop:50,lean:-0.17},strike:{free:true,hold:1.26,path:[
        {t:0,ox:0,oy:-49},{t:0.55,ox:6,oy:-43},{t:0.76,ox:13,oy:-53},{t:0.9,ox:15,oy:2},{t:1,ox:0,oy:0}]}}
  },
  'pb-262': {
    key:'sleepTalk',template:'SELF_BUFF_AURA',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,pose:{windup:'idle',release:'idle'},
      windup:{squash:0.40,lean:-0.17},strike:{free:true}}
  },
  'pb-081': {
    key:'encoreClaps', template:'SELF_BUFF_AURA', palette:'neutral',
    body:{stationaryPose:true, attachToSprite:true, clapInterval:0.15,
      pose:{windup:'melee',release:'idle',holdKey:0.44},
      windup:{},strike:{free:true,hold:0.44}}
  },
  'pb-053': {
    key:'fateBond',template:'SELF_BUFF_AURA',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,localImpact:true,
      pose:{windup:'idle',release:'shoot',holdKey:1.48},windup:{lean:0.05},strike:{free:true,lean:0.11,hold:1.48}}
  },
  'pb-271': {
    key:'spiritFracture',template:'MULTI_JAB_FINISHER',palette:'moon',impactFrame:'final',impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'melee',release:'melee',holdKey:0.24},windup:{back:8,lean:-0.24},
      dash:{lean:0.64,afterimage:0xeb6dab},combo:{brawl:true,jab:25,lean:0.43,low:0.14},strike:{lean:0.60,hold:0.12},after:{hop:19,time:0.32}}
  },
  'pb-047': {
    key:'curseWisps',template:'SELF_BUFF_AURA',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,pose:{windup:'idle',release:'idle'},windup:{squash:0.035},strike:{free:true,low:0.04,hold:0.45}}
  },
  'pb-163': {
    key:'shadeTongue',template:'MULTI_JAB_FINISHER',palette:'moon',impactFrame:'final',impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.52},windup:{squash:0.74,vanishStart:0.55,vanish:1.2,tintTo:0xac89c2},
      dash:{hide:true},combo:{jab:15,lean:0.20},strike:{free:true,hold:0.14,lean:0.22},after:{hop:14,time:0.28}}
  },
  'pb-191': {
    key:'shadeGrasp',template:'GROUND_ERUPT',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,dim:2.44,pose:{windup:'charge',release:'ranged',holdKey:1.18},
      windup:{lean:0.16,shiftX:4},strike:{free:true,lean:0.33,hold:1.34}}
  },
  'pb-201': {
    key:'wraithTransit',template:'DASH_STRIKE',palette:'moon',impactFrame:'once',impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,dim:1.35,pose:{windup:'charge',release:'melee',holdKey:0.31},windup:{vanishStart:0.04,vanish:2,squash:0.17},
      strike:{emergeFromTarget:48,lean:0.49,hold:0.29},after:{hop:11,time:0.21}}
  },
  'pb-209': {
    key:'hauntedRubble',template:'GROUND_ERUPT',palette:'moon',impactFrame:'final',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,pose:{windup:'charge',release:'special',holdKey:0.92},
      windup:{back:4,lean:-0.12,tintTo:0xc2a4ee},strike:{free:true,hold:1.18,path:[{t:0,ox:-4,oy:-4},{t:0.30,ox:5,oy:-7},{t:0.86,ox:3,oy:-2},{t:1.18,ox:0,oy:0}]}}
  },
  'pb-245': {
    key:'shadowPearl',template:'ORB_SHOT',palette:'moon',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,hideShotShadow:true,pose:{windup:'charge',release:'ranged',holdKey:0.37},
      windup:{lean:-0.20,back:7},strike:{free:true,hold:0.49,path:[{t:0,ox:10,oy:-5},{t:0.19,ox:4,oy:0},{t:0.49,ox:0,oy:0}]}}
  },
  'pb-246': {
    key:'rakingShadow',template:'GROUND_ERUPT',palette:'moon',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,pose:{windup:'charge',release:'melee',holdKey:0.32},
      windup:{back:5,lean:-0.19,hop:12},strike:{free:true,hold:0.42,path:[{t:0,ox:7,oy:-8},{t:0.15,ox:23,oy:8},{t:0.42,ox:0,oy:0}]}}
  },
  'pb-247': {
    key:'gateFist',template:'GROUND_ERUPT',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,ownsZoneFx:true,zoneFlight:true,localImpact:true,pose:{windup:'charge',release:'melee',holdKey:0.22},
      windup:{back:10,lean:-0.29},strike:{free:true,hold:0.43,path:[{t:0,ox:18,oy:-3},{t:0.16,ox:6,oy:0},{t:0.43,ox:0,oy:0}]}}
  },
  'pb-043': {
    key:'venomCross',template:'DASH_STRIKE',palette:'moon',
    body:{attachToSprite:true,axelCross:true,contactAtWaist:true,localImpact:true,pose:{windup:'charge',release:'melee',holdKey:0.22},
      windup:{hop:12,lean:-0.24,tintTo:0xf7c6f9},dash:{arc:17,lean:0.50},combo:{brawl:true,lean:0.45,jab:12},after:{hop:16,time:0.28}}
  },
  'pb-067': {
    key:'spiralBreath',template:'BEAM_STREAM',palette:'ice',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.72},windup:{hop:11,back:8,lean:-0.21,tintTo:0xb8ddff},
      strike:{free:true,hold:0.82,path:[{t:0,ox:14,oy:4},{t:0.27,ox:10,oy:-2},{t:0.55,ox:14,oy:1},{t:0.82,ox:0,oy:0}]}}
  },
  'pb-068': {
    key:'azureRam',template:'DASH_STRIKE',palette:'ice',impactFrame:'once',impactStyle:'black',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.55},
      windup:{squash:0.22,back:9,lean:-0.20,tintTo:0xc5eaff},dash:{lean:0.66,glide:6,tint:0xc9efff},
      strike:{free:true,hold:0.56,path:[{t:0,ox:11,oy:0},{t:0.32,ox:11,oy:1},{t:0.56,ox:0,oy:0}]}}
  },
  'pb-193': {
    key:'emberRiot',template:'MULTI_JAB_FINISHER',palette:'fire',
    body:{attachToSprite:true,contactAtWaist:true,localImpact:true,dim:3.05,pose:{windup:'charge',release:'melee',holdKey:0.52},
      windup:{squash:0.26,shake:4,hop:10,tintTo:0xffa052},dash:{arc:26,lean:0.50},combo:{brawl:true,jab:24,lean:0.55},
      target:{onFinal:true,lift:{height:87,up:0.19,hang:0.13,down:0.34}},after:{hop:13,time:0.3}}
  },
  'pb-046': {
    key:'ironForceGrip',template:'GROUND_ERUPT',palette:'metal',
    body:{attachToSprite:true,stationaryPose:true,ownsZoneFx:true,contactAtWaist:true,localImpact:true,
      pose:{windup:'charge',release:'melee',holdKey:0.61},windup:{squash:0.20,back:9,lean:-0.23},
      strike:{free:true,hold:0.79,path:[{t:0,ox:15,oy:-3},{t:0.16,ox:6,oy:-22},{t:0.39,ox:3,oy:-27},{t:0.54,ox:21,oy:8},{t:0.67,ox:9,oy:6},{t:0.79,ox:0,oy:0}]}}
  },
  'pb-249': {
    key:'absoluteIceShot',template:'ORB_SHOT',palette:'ice',
    body:{attachToSprite:true,stationaryPose:true,hideShotShadow:true,contactAtWaist:true,localImpact:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.35},windup:{squash:0.16,hop:14,back:8,lean:-0.16,tintTo:0xa8e7ff},
      strike:{free:true,hold:0.53,path:[{t:0,ox:12,oy:-11},{t:0.10,ox:-13,oy:-6},{t:0.29,ox:-8,oy:2},{t:0.53,ox:0,oy:0}]}}
  },
  'pb-276': {
    key:'moltenSteelBeam',template:'BEAM_STREAM',palette:'metal',
    body:{attachToSprite:true,stationaryPose:true,localImpact:true,contactAtWaist:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.85},windup:{squash:0.24,lean:-0.29,back:12,tintTo:0xfbc49a},
      strike:{free:true,hold:1.06,path:[{t:0,ox:17,oy:-7},{t:0.11,ox:-15,oy:4},{t:0.42,ox:-17,oy:6},{t:0.73,ox:-11,oy:7},{t:0.88,ox:3,oy:7},{t:1.06,ox:0,oy:0}]}}
  },



  'pb-140': {
    key:'scorchFan',template:'BEAM_STREAM',palette:'fire',
    body:{attachToSprite:true,stationaryPose:true,localImpact:true,contactAtWaist:true,dim:1.7,
      pose:{windup:'charge',release:'ranged',holdKey:1},windup:{squash:0.18,back:10,lean:-0.22},
      strike:{free:true,hold:1.12,path:[{t:0,ox:9,oy:7},{t:0.19,ox:-8,oy:2},{t:0.67,ox:-4,oy:-5},{t:0.93,ox:5,oy:-9},{t:1.12,ox:0,oy:0}]}}
  },
  'pb-051': {
    key:'prismCorona',template:'SELF_BUFF_AURA',palette:'light',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,hideShotShadow:true,pose:{windup:'charge',release:'special',holdKey:0.47},
      windup:{crouch:0.13,sheen:0.65},strike:{free:true,hold:0.55,path:[{t:0,ox:0,oy:-10},{t:0.24,ox:0,oy:-6},{t:0.55,ox:0,oy:0}]}}
  },
  'pb-070': {
    key:'kissRibbon',template:'ORB_SHOT',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,pose:{windup:'charge',release:'ranged',holdKey:0.44},
      windup:{lean:-0.14},strike:{free:true,hold:0.75,path:[{t:0,ox:10,oy:-3},{t:0.15,ox:2,oy:0},{t:0.5,ox:-3,oy:-4},{t:0.75,ox:0,oy:0}]}}
  },
  'pb-104': {
    key:'petalCradle',template:'SELF_BUFF_AURA',palette:'nature',
    body:{stationaryPose:true,attachToSprite:true,pose:{windup:'charge',release:'special',holdKey:0.36},
      windup:{crouch:0.13,hop:8,lean:-0.09},strike:{free:true,hold:0.55,lift:13,lean:0.15}}
  },
  'pb-182': {
    key:'lunarDrop',template:'GROUND_ERUPT',palette:'moon',impactFrame:'once',impactStyle:'black',
    body:{stationaryPose:true,attachToSprite:true,zoneFlight:true,ownsZoneFx:true,dim:1.55,
      pose:{windup:'charge',release:'special',holdKey:0.63},windup:{hop:9,lean:-0.25},strike:{free:true,hold:0.63,path:[{t:0,ox:7,oy:-8},{t:0.34,ox:11,oy:2},{t:0.63,ox:0,oy:0}]}}
  },
  'pb-183': {
    key:'crescentRest',template:'SELF_BUFF_AURA',palette:'moon',
    body:{stationaryPose:true,attachToSprite:true,dim:1.38,pose:{windup:'charge',release:'special',holdKey:0.28},
      windup:{squash:0.045,tintTo:0xe1dafa},strike:{free:true,hold:0.33,lift:2}}
  },
  'pb-204': {
    key:'dustScrap',template:'MULTI_JAB_FINISHER',palette:'earth',
    body:{attachToSprite:true,contactAtWaist:true,localImpact:true,pose:{windup:'charge',release:'melee',holdKey:0.28},
      windup:{back:7,crouch:0.23},dash:{arc:31,lean:0.63},combo:{cross:{over:48,rise:21},recoverAfter:0.18},strike:{free:true,hold:0.05},after:{hop:43,time:0.40}}
  },
  'pb-035': {
    key:'scaleChime',template:'CRESCENT_WAVE',palette:'fire',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.34},windup:{shake:4,sheen:1,tint:0xffdf66,lean:-0.12},
      strike:{free:true,hold:0.38,path:[{t:0,ox:10,oy:-7},{t:0.12,ox:-5,oy:1},{t:0.38,ox:0,oy:0}]}}
  },
  'pb-036': {
    key:'scaleRitual',template:'SELF_BUFF_AURA',palette:'fire',
    body:{stationaryPose:true,attachToSprite:true,impactFrame:false,
      pose:{windup:'charge',release:'special',holdKey:0.72},windup:{shake:5,sway:{every:0.18,tilt:0.23,shift:5},sheen:1,tintTo:0xffdf67,crouch:0.20},
      strike:{free:true,hold:0.66,path:[{t:0,ox:0,oy:4},{t:0.06,ox:0,oy:-13},{t:0.41,ox:0,oy:-9},{t:0.66,ox:0,oy:0}]}}
  },
  'pb-060': {
    key:'skyMeteors',template:'GROUND_ERUPT',palette:'fire',
    body:{stationaryPose:true,attachToSprite:true,zoneFlight:true,ownsZoneFx:true,dim:2.9,localImpact:true,impactFrame:false,
      target:{onFinal:true,lift:{up:0.19,hang:0.16,down:0.38,height:96,shiftX:-20}},
      pose:{windup:'charge',release:'ranged',holdKey:0.38},windup:{crouch:0.14,lean:0.23},
      strike:{free:true,lean:-0.46,hold:0.47,path:[{t:0,ox:-9,oy:-10},{t:0.16,ox:-13,oy:-7},{t:0.47,ox:0,oy:0}]}}
  },
  'pb-061': {
    key:'dragonBreath',template:'BEAM_STREAM',palette:'ice',impactFrame:'final',impactStyle:'black',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,sustainVolley:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.95},windup:{back:8,lean:-0.18},
      strike:{free:true,hold:0.99,path:[{t:0,ox:14,oy:3},{t:0.13,ox:3,oy:0},{t:0.26,ox:13,oy:3},{t:0.40,ox:2,oy:0},{t:0.55,ox:14,oy:3},{t:0.81,ox:8,oy:2},{t:0.99,ox:0,oy:0}]}}
  },
  'pb-062': {
    key:'dragonClaws',template:'MULTI_JAB_FINISHER',palette:'shadow',impactFrame:'first',impactStyle:'black',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.46},
      windup:{hop:42,back:9,lean:-0.34},dash:{swoop:12,lean:0.56,glide:13,afterimage:0xb68bcd},
      combo:{jab:25,lean:0.45},strike:{free:true,hold:0.18,lean:-0.18},after:{hop:12,time:0.21}}
  },
  'pb-063': {
    key:'dragonDance',template:'SELF_BUFF_AURA',palette:'fire',
    body:{stationaryPose:true,attachToSprite:true,impactFrame:false,pose:{windup:'charge',release:'special',holdKey:0.44},
      windup:{yawCycles:2,sway:{every:0.50,tilt:0.15,shift:3}},strike:{free:true,hold:0.38,lift:7}}
  },
  'pb-064': {
    key:'dragonDarts',template:'MULTI_ORB_VOLLEY',palette:'ice',impactFrame:'final',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,sustainVolley:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.65},windup:{lean:-0.13,sheen:0.45},
      strike:{free:true,hold:0.72,path:[{t:0,ox:9,oy:4},{t:0.14,ox:-3,oy:0},{t:0.35,ox:11,oy:4},{t:0.43,ox:-13,oy:-4},{t:0.72,ox:0,oy:0}]}}
  },
  'pb-066': {
    key:'dragonPulse',template:'ORB_SHOT',palette:'shadow',impactFrame:'once',impactStyle:'black',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.48},windup:{hop:13,lean:0.30,tintTo:0xcbd8ff},
      strike:{free:true,hold:0.50,path:[{t:0,ox:13,oy:-7},{t:0.12,ox:-12,oy:-10},{t:0.38,ox:-3,oy:-6},{t:0.50,ox:0,oy:0}]}}
  },
  'pb-306': {
    key:'bankingReturn',template:'DASH_STRIKE',palette:'wood',
    body:{attachToSprite:true,contactAtWaist:true,impactFrame:false,pose:{windup:'charge',release:'melee',holdKey:0.74},
      windup:{hop:34,lean:-0.69,back:9},dash:{glide:25,swoop:13,lean:0.60,afterimage:0x93d648},
      strike:{free:true,hold:0.19,lift:19},target:{topple:0.17}}
  },
  'pb-322': {
    key:'scissorDive',template:'DASH_STRIKE',palette:'wood',impactFrame:'once',impactStyle:'white',
    body:{attachToSprite:true,contactAtWaist:true,pose:{windup:'charge',release:'melee',holdKey:0.42},
      windup:{crouch:0.32,lean:-0.26,tint:0xd6f49f},dash:{arc:128,lean:0.77,afterimage:0xc9eaa8},
      strike:{free:true,hold:0.38,lean:0.37},after:{time:0.20},target:{topple:0.48}}
  },
  'pb-202': {
    key:'pinMissile', template:'MULTI_ORB_VOLLEY', palette:'wood',
    body:{ stationaryPose:true, contactAtWaist:true, attachToSprite:true, hideShotShadow:true, sustainVolley:true, impactFrame:false,
      pose:{windup:'charge',release:'ranged',holdKey:1.74}, windup:{back:7,lean:-0.19,sheen:0.7},
      strike:{free:true,hold:1.72,path:[
        {t:0,ox:13,oy:-4},{t:0.14,ox:0,oy:0},{t:0.54,ox:-8,oy:1},{t:0.68,ox:13,oy:-4},
        {t:0.84,ox:0,oy:0},{t:1.22,ox:-8,oy:1},{t:1.36,ox:14,oy:-4},{t:1.70,ox:0,oy:0}]}}
  },
  'pb-208': {
    key:'pollenPuff',template:'ORB_SHOT',palette:'wood',impactFrame:'once',impactStyle:'white',
    body:{stationaryPose:true,attachToSprite:true,contactAtWaist:true,hideShotShadow:true,
      pose:{windup:'charge',release:'ranged',holdKey:0.36}, windup:{hop:32,lean:-0.18},
      strike:{free:true,hold:0.37,path:[{t:0,ox:-3,oy:-27},{t:0.10,ox:9,oy:5},{t:0.20,ox:5,oy:2},{t:0.37,ox:0,oy:0}]},target:{topple:0.46}}
  },
  'pb-219': {
    key:'quiverDance',template:'SELF_BUFF_AURA',palette:'wood',
    body:{stationaryPose:true,attachToSprite:true,impactFrame:false,pose:{windup:'charge',release:'special',holdKey:0.48},
      windup:{hop:37,sway:{every:1.15,shift:33,tilt:0.24}},strike:{free:true,hold:0.52,path:[
        {t:0,ox:0,oy:-10},{t:0.10,ox:0,oy:-23},{t:0.34,ox:0,oy:-15},{t:0.52,ox:0,oy:0}]}}
  },
  'pb-253': {
    key:'silverWind',template:'BEAM_STREAM',palette:'wood',
    body:{stationaryPose:true,attachToSprite:true,hideShotShadow:true,impactFrame:false,pose:{windup:'charge',release:'ranged',holdKey:1.03},
      windup:{hop:12},strike:{free:true,hold:1.04,path:[
        {t:0,ox:0,oy:-11},{t:0.26,ox:1,oy:-17},{t:0.52,ox:0,oy:-9},{t:0.77,ox:1,oy:-16},{t:1.04,ox:0,oy:0}]}}
  },
  'pb-030': {
    key: 'bugBuzz', template: 'MULTI_ORB_VOLLEY', palette: 'wood', impactFrame: 'final', impactStyle: 'white',
    body: { stationaryPose: true, contactAtWaist:true, attachToSprite: true, sustainVolley: true,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.94 }, windup: { hop: 16, lean: -0.12 },
      strike: { free: true, lift: 16, hold: 0.95, path: [
        {t:0,ox:0,oy:0}, {t:0.06,ox:10,oy:-3}, {t:0.18,ox:0,oy:0}, {t:0.30,ox:10,oy:-3},
        {t:0.42,ox:0,oy:0}, {t:0.54,ox:10,oy:-3}, {t:0.66,ox:0,oy:0}, {t:0.79,ox:12,oy:-3}, {t:0.94,ox:0,oy:0}
      ] }, after: { time: 0.14 } }
  },
  'pb-097': {
    key: 'firstImpression', template: 'DASH_STRIKE', palette: 'wood', impactFrame: 'once', impactStyle: ['white','black'],
    body: { contactAtWaist:true, attachToSprite: true, pose: {windup:'charge',release:'melee',holdKey:0.42},
      windup: { crouch:0.30, lean:-0.16, back:8 }, dash: { lean:0.46, afterimage:0xa9e784 },
      strike: { hold:0.41, lean:0.46, low:0.12 }, after:{time:0.23}, target:{topple:0.42} }
  },
  'pb-117': {
    key: 'furyCutter', template: 'MULTI_JAB_FINISHER', palette: 'wood',
    body: { contactAtWaist:true, attachToSprite:true, impactFrame:false, pose:{windup:'charge',release:'melee',holdKey:0.32},
      windup:{back:5,lean:-0.18}, dash:{lean:0.41,afterimage:0x9fe975},
      combo:{sideCut:97}, strike:{free:true,lean:-0.15,hold:0.09}, after:{hop:3,time:0.17} }
  },
  'pb-161': {
    key: 'leechLife', template: 'MULTI_JAB_FINISHER', palette:'wood', impactFrame:'final', impactStyle:'white',
    body:{ attachToSprite:true, pose:{windup:'charge',release:'melee',holdKey:1.08},
      windup:{crouch:0.17,lean:-0.12,tint:0xffafaf}, dash:{lean:0.36,afterimage:0xed97b1},
      combo:{jab:8,lean:0.27}, strike:{hold:0.20,lift:11,tint:0xffc8d5}, after:{time:0.19} }
  },
  'pb-168': {
    key:'pounce', template:'DASH_STRIKE', palette:'wood', impactFrame:'once',impactStyle:['white','black'],
    body:{ contactAtWaist:true, attachToSprite:true, pose:{windup:'charge',release:'melee',holdKey:0.70},
      windup:{back:18,crouch:0.26,lean:-0.32}, dash:{lean:0.52,tint:0xcbf762,afterimage:0xb8eb6c},
      strike:{hold:0.66,path:[{t:0,ox:14,oy:4},{t:0.22,ox:11,oy:3},{t:0.40,ox:1,oy:-11},{t:0.66,ox:0,oy:-4}]},
      after:{time:0.15},target:{topple:0.38} }
  },
  'pb-174': {
    key:'megahorn', template:'DASH_STRIKE', palette:'wood', impactFrame:'once',impactStyle:'black',
    body:{ attachToSprite:true, pose:{windup:'charge',release:'melee',holdKey:0.59},
      windup:{back:6,crouch:0.20,lean:0.27}, dash:{lean:0.55,afterimage:0x94d175},
      strike:{hold:0.60,path:[{t:0,ox:12,oy:6},{t:0.12,ox:6,oy:-18},{t:0.37,ox:3,oy:-15},{t:0.60,ox:0,oy:0}]},
      after:{time:0.17},target:{lift:{height:83,up:0.26,hang:0.08,down:0.30,shiftX:-12}} }
  },
  'pb-188': {
    key: 'mysticalFire', template: 'ORB_SHOT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true, dim: 1.50,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.54 },
      windup: { crouch: 0.12, hop: 16, lean: -0.21 },
      strike: { free: true, hold: 0.56, path: [
        { t: 0, ox: -2, oy: -10 }, { t: 0.09, ox: 14, oy: -6 },
        { t: 0.32, ox: 11, oy: -6 }, { t: 0.56, ox: 0, oy: 0 }
      ] }, after: { time: 0.17 } }
  },
  'pb-194': {
    key: 'overheat', template: 'ORB_SHOT', palette: 'fire', impactFrame: 'once', impactStyle: 'black',
    body: { stationaryPose: true, attachToSprite: true, dim: 1.4,
      pose: { windup: 'charge', release: 'special', holdKey: 0.64 },
      windup: { crouch: 0.24, lean: -0.23, tint: 0xffb453 },
      strike: { free: true, lean: 0.27, hold: 0.70, path: [
        { t: 0, ox: 0, oy: 4 }, { t: 0.08, ox: 13, oy: -5 },
        { t: 0.20, ox: -7, oy: -2 }, { t: 0.43, ox: -4, oy: 0 },
        { t: 0.70, ox: 0, oy: 0 }
      ] }, after: { time: 0.24 } }
  },
  'pb-282': {
    key: 'sunnyDay', template: 'SELF_BUFF_AURA', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'special', holdKey: 0.76 },
      windup: { crouch: 0.18, lean: -0.10, tint: 0xffdd79 },
      strike: { free: true, hold: 0.77, path: [
        { t: 0, ox: 0, oy: 3 }, { t: 0.14, ox: 0, oy: -14 },
        { t: 0.48, ox: 0, oy: -12 }, { t: 0.65, ox: 0, oy: 2 },
        { t: 0.77, ox: 0, oy: 0 }
      ] }, after: { time: 0.19 } }
  },
  'pb-318': {
    key: 'willOWisp', template: 'ORB_SHOT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true, ownsZoneFx: true, zoneFlight: true, dim: 1.40,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.45 },
      windup: { back: 6, lean: -0.21, crouch: 0.12 },
      strike: { free: true, lean: 0.19, hold: 0.50, path: [
        { t: 0, ox: -3, oy: -6 }, { t: 0.12, ox: 11, oy: -4 },
        { t: 0.30, ox: 8, oy: -2 }, { t: 0.50, ox: 0, oy: 0 }
      ] }, after: { time: 0.23 } }
  },
  'pb-096': {
    key: 'fireSpin', template: 'BEAM_STREAM', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.46 },
      windup: { lean: -0.24, back: 6, crouch: 0.16 },
      strike: { free: true, lean: 0.26, hold: 0.56, path: [
        { t: 0, ox: -3, oy: 0 }, { t: 0.09, ox: 13, oy: 2 },
        { t: 0.35, ox: 9, oy: 2 }, { t: 0.56, ox: -4, oy: -1 }
      ] }, after: { time: 0.20 } }
  },
  'pb-100': { body: {
    key: 'flamethrower', stationaryPose: true, attachToSprite: true,
    pose: { windup: 'charge', release: 'ranged', holdKey: 0.82 },
    windup: { crouch: 0.21, lean: -0.20 },
    strike: { free: true, lean: 0.30, low: 0.12, hold: 0.88, path: [
      { t: 0, ox: 8, oy: -3 }, { t: 0.09, ox: -6, oy: 1 },
      { t: 0.22, ox: 1, oy: 0 }, { t: 0.73, ox: 3, oy: 0 }, { t: 0.88, ox: -2, oy: 0 }
    ] }, after: { time: 0.20 } }
  },
  'pb-101': {
    key: 'flareBlitz', template: 'RECOIL_CHARGE', palette: 'fire', impactFrame: 'once', impactStyle: 'black',
    body: { attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.38 },
      windup: { crouch: 0.27, hop: 14, back: 10, tint: 0xffaa63 },
      dash: { solid: true, glide: 14, lean: 0.52, afterimage: 0xfa731d },
      strike: { free: true, lean: 0.32, hold: 0.76,
        contactHold: { burstAt: 0.49, hold: 0.78, returnTime: 0.27, recoilTime: 0.30 } },
      after: { time: 0.27 } }
  },
  'pb-130': {
    key: 'heatCrash', template: 'LEAP_SLAM', palette: 'fire', impactFrame: true, impactStyle: 'white',
    body: { attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.38 },
      windup: { crouch: 0.33, lean: -0.19, back: 4, tint: 0xffae70 },
      dash: { arc: 139, solid: true, lean: 0.19 }, strike: { squash: 0.32, low: 0.28, hold: 0.31 },
      after: { hop: 18, time: 0.27 } }
  },
  'pb-131': {
    key: 'heatWave', template: 'CRESCENT_WAVE', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: 'charge', release: 'special', holdKey: 0.72 },
      windup: { lean: -0.18, hop: 13 }, strike: { free: true, hold: 0.79, path: [
        { t: 0, ox: -4, oy: -10 }, { t: 0.08, ox: 9, oy: 4 }, { t: 0.23, ox: -5, oy: -13 },
        { t: 0.35, ox: 11, oy: 4 }, { t: 0.51, ox: -5, oy: -15 },
        { t: 0.62, ox: 13, oy: 5 }, { t: 0.79, ox: 0, oy: 0 }
      ] }, after: { time: 0.18 } }
  },
  'pb-158': {
    key: 'lavaPlume', template: 'GROUND_ERUPT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'special', holdKey: 0.46 },
      windup: { crouch: 0.31, shake: 0.55 }, strike: { free: true, hold: 0.50, path: [
        { t: 0, ox: 0, oy: 5 }, { t: 0.10, ox: -2, oy: -24 },
        { t: 0.28, ox: -2, oy: -19 }, { t: 0.43, ox: 0, oy: 3 }, { t: 0.50, ox: 0, oy: 0 }
      ] }, after: { time: 0.18 } }
  },
  'pb-020': {
    key: 'blastBurn', template: 'GROUND_ERUPT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true, landingFlash: 'black',
      pose: { windup: 'charge', release: 'melee', holdKey: 0.40 },
      windup: { lean: -0.16, jump: { height: 58, hang: 0.18 }, tint: 0xffab60 },
      strike: { squash: 0.31, low: 0.29, lean: 0.32, hold: 0.60 },
      after: { time: 0.30 } }
  },
  'pb-021': {
    key: 'blazeKick', template: 'GUARD_BREAK_SMASH', palette: 'fire', impactFrame: true, impactStyle: 'black',
    body: { attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.18 },
      windup: { back: 8, crouch: 0.16, hop: 36, flip: { start: 0.12, full: 0.76, turns: 0.5 } },
      dash: { arc: 46, flip: 0.5, afterimage: 0xf28a31 },
      strike: { lean: 0.43, free: true, hold: 0.31, path: [
        { t: 0, ox: 13, oy: -4 }, { t: 0.11, ox: 14, oy: -3 },
        { t: 0.22, ox: -16, oy: -17 }, { t: 0.31, ox: -25, oy: -3 }
      ] }, after: { time: 0.18 } }
  },
  'pb-238': {
    key: 'sacredFire', template: 'GROUND_ERUPT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'special', holdKey: 0.34 },
      windup: { crouch: 0.16, lean: -0.13, tint: 0xffd28f },
      strike: { free: true, hold: 0.48, path: [
        { t: 0, ox: -5, oy: 3 }, { t: 0.12, ox: 6, oy: -22 },
        { t: 0.24, ox: 12, oy: -17 }, { t: 0.33, ox: 14, oy: 2 },
        { t: 0.48, ox: 0, oy: 0 }
      ] }, after: { time: 0.18 } }
  },
  'pb-084': {
    key: 'eruption', template: 'GROUND_ERUPT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'special', holdKey: 0.34 },
      windup: { crouch: 0.16, shake: 1.5, tint: 0xffcb73 },
      strike: { free: true, hold: 0.38, path: [
        { t: 0, ox: 0, oy: 3 }, { t: 0.07, ox: 0, oy: -12 },
        { t: 0.18, ox: -3, oy: -5 }, { t: 0.38, ox: 0, oy: 0 }
      ] }, after: { time: 0.15 } }
  },
  'pb-091': {
    key: 'fieryDance', template: 'ORB_SHOT', palette: 'fire',
    body: { attachToSprite: true, pose: { windup: 'charge', release: 'special', holdKey: 0.41 },
      windup: { hop: 16, lean: -0.12 },
      strike: { free: true, hoverTarget: { travel: 0.14, height: 66, orbit: 22, orbitUntil: 1 }, hold: 1.58 },
      after: { time: 0.25 } }
  },
  'pb-093': {
    key: 'fireBlast', template: 'ORB_SHOT', palette: 'fire',
    body: { stationaryPose: true, attachToSprite: true,
      pose: { windup: 'charge', release: 'ranged', holdKey: 0.26 },
      windup: { crouch: 0.23, lean: 0.20 },
      strike: { free: true, hold: 0.31, path: [
        { t: 0, ox: 0, oy: 2 }, { t: 0.05, ox: 9, oy: -4 },
        { t: 0.12, ox: -6, oy: -2 }, { t: 0.31, ox: 0, oy: 0 }
      ] }, after: { time: 0.19 } }
  },
  'pb-095': {
    key: 'firePunch', template: 'DASH_STRIKE', palette: 'fire',
    body: { attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.25 },
      windup: { lean: -0.28, back: 11, hop: 34, tint: 0xffab67 },
      dash: { solid: true, lean: 0.65, glide: 25, arc: 11, tint: 0xffb67a },
      strike: { free: true, lean: 0.34, hold: 0.34, path: [
        { t: 0, ox: 4, oy: 0 }, { t: 0.05, ox: 21, oy: 0 },
        { t: 0.19, ox: 21, oy: 1 }, { t: 0.26, ox: 0, oy: 0 },
        { t: 0.34, ox: -8, oy: -2 }
      ] }, after: { hop: 32, time: 0.31 } }
  },
  'pb-248': { body: { key: 'shadowSneakInk', pose: {windup:'charge', release:'melee'} } },
  // Plasma Fists: load the rear shoulder, drive through the contact and pull the fist back to guard.
  'pb-203': { body: {
    key: 'plasmaFists', attachToSprite: true,
    pose: { windup: 'charge', release: 'melee', holdKey: 0.22 },
    windup: { back: 14, crouch: 0.26, lean: 0.22 },
    dash: { low: 0.14, lean: 0.36 }, ready: { low: 0.13, lean: 0.19 },
    strike: { lean: 0.31, free: true, hold: 0.28, path: [
      { t: 0, ox: 4, oy: 0 }, { t: 0.05, ox: 21, oy: -6 }, { t: 0.13, ox: 21, oy: -6 },
      { t: 0.23, ox: -9, oy: 1 }, { t: 0.28, ox: -6, oy: 0 }
    ] }, after: { time: 0.16 }
  } },
  // Thunder Cage uses the existing piercing conduit. Brace low, lift to sight the shot,
  // then absorb the discharge and hold the firing pose while the conduit is active.
  'pb-296': { body: {
    key: 'thunderCage', attachToSprite: true,
    pose: { windup: 'charge', release: 'ranged', holdKey: 0.42 },
    windup: { crouch: 0.20, back: 9, lean: 0.14 },
    strike: { free: true, hold: 0.46, path: [
      { t: 0, ox: 5, oy: -5 }, { t: 0.07, ox: -16, oy: -9 }, { t: 0.15, ox: -13, oy: -6 },
      { t: 0.29, ox: 2, oy: -3 }, { t: 0.46, ox: 2, oy: -3 }
    ] }, after: { time: 0.20 }
  } },
  "pb-014": Object.freeze({
    key: "auroraVeil", template: "SELF_BUFF_AURA", palette: "ice",
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 0.32 },
      windup: { lean: -0.26, pump: { count: 1, amount: 0.25 } }, strike: { lean: 0.41, squash: 0.30, low: 0.22, hold: 0.45 }, after: { time: 0.18 } }
  }),
  "pb-016": Object.freeze({
    key: "avalanche", template: "GROUND_ERUPT", palette: "ice", impactFrame: true, impactStyle: "white",
    body: { ownsZoneFx: true, stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 0.32 },
      windup: { lean: -0.14, crouch: 0.08 }, strike: { lean: 0.18, low: 0.10, hold: 0.44 }, after: { time: 0.18 } }
  }),
  "pb-022": Object.freeze({
    key: "blizzard", template: "GROUND_ERUPT", palette: "ice",
    body: { ownsZoneFx: true, weatherFinisher: true, dim: 2.55, stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 1.05 },
      windup: { lean: -0.18, hop: 13, crouch: 0.18 }, strike: { lean: 0.19, low: 0.13, hold: 1.05 }, after: { time: 0.18 } }
  }),
  "pb-113": Object.freeze({
    key: "freezeDry", template: "BEAM_STREAM", palette: "ice", impactFrame: "first", impactStyle: ["white","black"],
    body: { ownsZoneFx: true, stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 1.7 },
      windup: { lean: -0.09, crouch: 0.17 }, strike: { lean: 0.39, low: 0.25, hold: 1.75 }, after: { time: 0.18 } }
  }),
  "pb-125": Object.freeze({
    key: "hail", template: "SELF_BUFF_AURA", palette: "ice",
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 0.32 },
      windup: { crouch: 0.30, lean: 0.20 }, strike: { lean: -0.36, lift: 9, hold: 0.26 }, after: { time: 0.18 } }
  }),
  "pb-308": Object.freeze({
    key: "voltTackle", template: "RECOIL_CHARGE", palette: "thunder", impactFrame: true, impactStyle: ["white","black"],
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.24 },
      windup: { crouch: 0.24, shake: 0.75 }, dash: { low: 0.14, lean: 0.34 },
      strike: { lean: -0.34, free: true, hold: 0.25 }, after: { time: 0.23 } }
  }),
  "pb-317": Object.freeze({
    key: "wildCharge", template: "RECOIL_CHARGE", palette: "thunder", impactFrame: true, impactStyle: "white",
    body: { attachToSprite: true, dim: 0.15, pose: { windup: "charge", release: "melee", holdKey: 0.27 },
      windup: { crouch: 0.19, shake: 1.05 }, dash: { hide: true }, strike: { free: true, hiddenFor: 0.28, hold: 0.40 },
      after: { time: 0.16 }, target: { lift: { height: 18, up: 0.10, hang: 0.09, down: 0.17 } } }
  }),
  "pb-299": Object.freeze({
    key: "thunderWave", template: "ORB_SHOT", palette: "thunder",
    body: { attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.46 },
      windup: { crouch: 0.12 }, strike: { lean: 0.22, low: 0.07, hold: 0.15 }, after: { time: 0.16 } }
  }),
  "pb-300": Object.freeze({
    key: "thunderbolt", template: "GROUND_ERUPT", palette: "thunder",
    body: { attachToSprite: true, scriptedGround: true, dim: 1.57,
      pose: { windup: "charge", release: "special", holdKey: 0.72 }, windup: { lean: -0.05, shake: 0.6 },
      strike: { lean: -0.04, hold: 0.69 }, after: { time: 0.20 } }
  }),
  "pb-297": Object.freeze({
    key: "thunderFang", template: "DASH_STRIKE", palette: "thunder",
    body: { plantFeet: "leap", attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.32 },
      windup: { crouch: 0.27, lean: -0.12, back: 8 }, dash: { arc: 62, lean: 0.09 },
      ready: { hop: 12, lean: 0.32 }, strike: { lift: 10, lean: 0.41, low: 0.12, hold: 0.44 }, after: { time: 0.18 } }
  }),
  "pb-298": Object.freeze({
    key: "thunderPunch", template: "DASH_STRIKE", palette: "thunder", impactFrame: true, impactStyle: ["white","black"],
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.36 },
      windup: { crouch: 0.17, lean: -0.24, shiftX: 5 }, dash: { low: 0.22, lean: 0.46 },
      ready: { low: 0.15, lean: 0.39 }, strike: { low: 0.23, lean: 0.49, hold: 0.38 }, after: { time: 0.19 } }
  }),
  "pb-268": Object.freeze({
    key: "spark", template: "DASH_STRIKE", palette: "thunder", impactFrame: true, impactStyle: ["white","black"],
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.19 },
      windup: { crouch: 0.26, lean: -0.18 }, dash: { low: 0.17, lean: 0.42 },
      strike: { lean: 0.25, hold: 0.14 }, after: { time: 0.21 } }
  }),
  "pb-080": Object.freeze({
    key: "electroBall", template: "ORB_SHOT", palette: "thunder", impactFrame: true, impactStyle: "white",
    body: { attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.42 },
      windup: { lean: -0.24, crouch: 0.12 }, strike: { lean: 0.36, low: 0.17, hold: 0.21 }, after: { time: 0.23 } }
  }),
  "pb-252": Object.freeze({
    key: "shockWave", template: "BEAM_STREAM", palette: "thunder", impactFrame: true, impactStyle: "white",
    body: { attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.28 },
      windup: { lean: -0.32, crouch: 0.16 }, strike: { lean: 0.42, low: 0.15, hold: 0.20 }, after: { time: 0.18 } }
  }),
  "pb-295": Object.freeze({
    key: "thunder", template: "GROUND_ERUPT", palette: "thunder", impactFrame: true, impactStyle: ["white","black"],
    body: { scriptedGround: true, weatherFinisher: true, dim: 0.77, attachToSprite: true,
      pose: { windup: "charge", release: "special", holdKey: 0.94 }, windup: { lean: -0.17, crouch: 0.08 },
      strike: { lean: -0.10, hold: 0.68 }, after: { time: 0.20 } }
  }),
  "pb-055": Object.freeze({
    key: "discharge", template: "SELF_BUFF_AURA", palette: "thunder", impactFrame: true, impactStyle: "black",
    body: { attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 0.46 },
      windup: { crouch: 0.22, lean: -0.09, tint: 0xffe68a }, strike: { lean: 0.20, hold: 0.19 }, after: { time: 0.22 } }
  }),
  "pb-172": Object.freeze({
    key: "magnetRise", template: "SELF_BUFF_AURA", palette: "thunder",
    body: { attachToSprite: true, pose: { windup: "charge", release: "special", holdKey: 0.68 },
      windup: { crouch: 0.12 }, strike: { lean: -0.08, hold: 0.18 }, after: { time: 0.14 } }
  }),
  "pb-305": Object.freeze({
    key:"tripleAxel",template:"DASH_STRIKE",palette:"ice",impactFrame:"final",impactStyle:"white",
    body:{axelCross:true,plantFeet:true,attachToSprite:true,pose:{windup:"charge",release:"melee",holdKey:0.20},
      windup:{crouch:0.015,lean:-0.045},dash:{low:0.10,lean:0.12},combo:{jab:6,lean:0.21},
      strike:{hold:0.15},after:{time:0.14}}
  }),
  "pb-144": Object.freeze({
    key: "iceFang", template: "DASH_STRIKE", palette: "ice", impactFrame: true, impactStyle: "white",
    body: { plantFeet: true, attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.24 },
      windup: { lean: -0.13, tint: 0xc2efff }, dash: { low: 0.09, lean: 0.12 },
      strike: { lean: 0.13, hold: 0.23, free: true }, after: { time: 0.19 } }
  }),
  "pb-145": Object.freeze({
    key: "icePunch", template: "DASH_STRIKE", palette: "ice", impactFrame: true, impactStyle: ["white","black"],
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.22 },
      windup: { crouch: 0.18, lean: -0.28 }, dash: { low: 0.13, lean: 0.38 },
      strike: { lean: 0.44, hold: 0.18 }, after: { time: 0.34 } }
  }),
  "pb-146": Object.freeze({
    key: "iceShardShot", template: "ORB_SHOT", palette: "ice",
    body: { plantFeet: true, attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.24 },
      windup: { lean: -0.29, lift: 6 }, strike: { lean: 0.25, low: 0.23, hold: 0.19 }, after: { time: 0.14 } }
  }),
  "pb-147": Object.freeze({
    key: "iceSpinner", template: "DASH_STRIKE", palette: "ice", impactFrame: true, impactStyle: "white",
    body: { axialTurnHz: 4.5, attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.23 },
      windup: { crouch: 0.17 }, dash: { low: 0.13, lean: 0.13 },
      strike: { lean: 0.20, hold: 0.19 }, after: { time: 0.19 } }
  }),
  "pb-148": Object.freeze({
    key: "icicleCrash", template: "GROUND_ERUPT", palette: "ice", impactFrame: "final", impactStyle: "black",
    body: { ownsZoneFx: true, dim: 1.22, stationaryPose: true, pose: { windup: "charge", release: "special", holdKey: 0.52 },
      windup: { crouch: 0.12, lean: -0.14 }, strike: { lean: -0.18, hold: 0.56 }, after: { time: 0.16 } }
  }),
  "pb-149": Object.freeze({
    key: "icyWind", template: "BEAM_STREAM", palette: "ice",
    body: { plantFeet: true, attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.80 },
      windup: { crouch: 0.22 }, strike: { lean: 0.33, hold: 0.81 }, after: { time: 0.23 } }
  }),
  "pb-143": Object.freeze({
    key: "iceBeam", template: "BEAM_STREAM", palette: "ice",
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: "charge", release: "ranged", holdKey: 0.65 },
      windup: { lean: -0.21, crouch: 0.12 }, strike: { lean: 0.32, low: 0.14, hold: 0.70 }, after: { time: 0.18 } }
  }),
  "pb-192": Object.freeze({
    key: "nightSlash", template: "DASH_STRIKE", palette: "moon", shadowStrike: "slash",
    body: { attachToSprite: true, pose: { windup: "idle", release: "melee", holdKey: 0.26 },
      windup: { fadeOut: 0.68 }, strike: { lean: 0.26, hold: 0.28 }, after: { time: 0.13 } }
  }),
  "pb-217": Object.freeze({
    key: "pursuit", template: "DASH_STRIKE", palette: "moon", shadowStrike: "claws",
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.23 },
      windup: { squash: 0.55, lean: -0.46, tintTo: 0x493455, vanishStart: 0.52, vanish: 1.1 },
      strike: { low: 0.16, lean: 0.18, emergeFromTarget: 38, hold: 0.29 }, after: { time: 0.12 } }
  }),
  "pb-019": Object.freeze({
    key: "bite", template: "DASH_STRIKE", palette: "moon", jaw: "nip", impactFrame: true, impactStyle: ["white","black"],
    body: { attachToSprite: true, pose: { windup: "idle", release: "melee", holdKey: 0.16 },
      windup: { lean: -0.08 }, dash: { arc: 11, lean: 0.29, afterimage: 0x8242b8 },
      ready: { low: 0.13, lean: 0.26 }, strike: { lean: 0.29, low: 0.10, hold: 0.29 }, after: { hop: 15, time: 0.20 } }
  }),
  "pb-044": Object.freeze({
    key: "crunch", template: "DASH_STRIKE", palette: "dragon", jaw: "crush",
    body: { attachToSprite: true, pose: { windup: "charge", release: "melee", holdKey: 0.25 },
      windup: { hop: 39, lean: -0.12 }, dash: { glide: 38, lean: 0.30, afterimage: 0xd37c57 },
      ready: { hop: 25, lean: 0.16 }, strike: { lift: 29, lean: 0.25, hold: 0.40 }, after: { hop: 29, time: 0.28 },
      target: { lift: { height: 16, up: 0.12, hang: 0.06, down: 0.17 } } }
  }),
  "pb-177": Object.freeze({
    key: "metalSound", template: "CRESCENT_WAVE", palette: "metal", soundWaves: 6,
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: "idle", release: "idle", holdKey: 0.12 },
      windup: { shake: 0.95 }, strike: { lean: 0.025, hold: 0.30 } }
  }),
  "pb-277": Object.freeze({
    key: "steelWing", template: "DASH_STRIKE", palette: "metal", wingCut: true, impactFrame: true, impactStyle: "black",
    body: { attachToSprite: true, pose: { windup: "idle", release: "melee", holdKey: 0.14 },
      windup: { back: 8, hop: 35, silverWing: true }, dash: { silverWing: true, afterimage: 0xe77842, lean: 0.19, glide: 18, bob: { count: 2, height: 5 }},
      strike: { lift: 40, lean: 0.12, hold: 0.24 }, after: { hop: 16, time: 0.22 } }
  }),
  "pb-251": Object.freeze({
    key: "shiftGear", template: "SELF_BUFF_AURA", palette: "metal", gearPair: true,
    body: { stationaryPose: true, attachToSprite: true, pose: { windup: "idle", release: "idle", holdKey: 0.22 },
      windup: { shake: 1.2, lean: -0.035 }, strike: { tint: 0xc9f3ff, hold: 0.22 } }
  }),
  "pb-132": Object.freeze({
    key: "apexLeap", template: "LEAP_SLAM", palette: "metal", scale: 1.22,
    impactFrame: true, impactStyle: "black",
    body: { pose: { windup: "charge", release: "melee", holdKey: 0.21 }, windup: { hop: 25, crouch: 0.26 },
      dash: { arc: 180, lean: 0.32 }, strike: { squash: 0.32, hold: 0.21 }, after: { hop: 9, time: 0.16 } }
  }),
  // ---- Batch 6A: Ground (declarative lobbed mud glob)
  // Mud Bomb: stationary head-toss lobs a shaded brown mud ball in a low arc with droplet trail -> black impact -> 20+ mud droplets + lingering mud glob & ground smear.
  "pb-185": Object.freeze({
    key: "mudBomb",
    template: "ORB_SHOT",
    palette: "earth",
    scale: 1.04,
    arcHeight: 72,
    arcDur: 0.48,
    blobDrops: true,
    hitSplatter: true,
    impactFrame: true,
    impactStyle: "black",
    body: Object.freeze({ windup: Object.freeze({ hop: 10, lean: -0.12 }), strike: Object.freeze({ lean: 0.14, hold: 0.2 }) })
  })
});
