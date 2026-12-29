// Shows of their own for moves that are not jets (Owner 2026-12-24: 「其他招式…也可以做類似的更新，但是不一樣，不是照抄」).
//
// Each move here has three ways to be performed, made from what the move is: a fire ball is thrown sky-high, skips along
// the floor or comes as three; a hammer blow spins, leaps or drags; leaves make a ring, a rain or a snake. The drawing
// lives in the same 3D room as the jets of dataArenaMoveVariants.js: x and y on the floor, z above it, a shadow below.
//
// Presentation only. The arena's own shot says where a thing is along its way and when it lands; a show only adds height,
// a way round and what is left behind, and all of that is back at the target when the shot gets there. A shot that found
// nobody comes down on the floor where the foe had been. No random numbers: both devices of an online match draw the same.
import { drawFireJet } from "./dataArenaPixelJets.js";
import { reviewedDirection } from "../reviewedCharacterAnimation.js";
import { electricOrb } from "./dataArenaElectroBallParts.js";
import { CHARGE, DRAW, REAR, TAU, THROW, bolt, clamp, ease, keep, mix, move, out, scatter, shade, shed, spark } from "./dataArenaMoveActTools.js";
import { ELEMENT_ACTS, ELEMENT_BODY, createElementKits, elementBody } from "./dataArenaMoveActsElements.js";

export const MOVE_ACTS = Object.freeze({
  "pb-007": move(["pincer", "skim", "cross"]),
  "pb-020": move(["sky", "skip", "trio"], { press: Object.freeze([1.48, 0.49]) }),
  "pb-080": move(["grow", "blink", "triad"], { press: Object.freeze([1.08, 0.83]), packs: Object.freeze(["kit-bolt"]) }),
  "pb-100": move(["ground", "coil", "puffs"], { press: Object.freeze([1.06, 0.88]) }),
  "pb-126": move(["whirl", "leap", "drag"], { dash: 480, wait: 0.6, ownHit: true, press: Object.freeze([1.12, 0.75]) }),
  "pb-160": move(["ring", "rain", "snake"]),
  ...ELEMENT_ACTS
});

// ---------------------------------------------------------------- the partner's own frames
// [from when, clip, its frames as shares of the clip, lift in body heights]. Time as in dataArenaMoveVariants.js: -1..0 the
// wind-up, then seconds after the release.
const BODY = Object.freeze({
  sky: [[-1, "charge", CHARGE, 0], [-0.55, "special", REAR, 0.16], [0.02, "ranged", THROW, 0]],
  skip: [[-1, "charge", CHARGE, 0], [-0.3, "ranged", DRAW, 0], [0, "ranged", THROW, 0]],
  trio: [[-1, "special", REAR, 0.06], [0, "ranged", THROW, 0]],
  grow: [[-1, "special", REAR, 0.04], [-0.2, "charge", CHARGE, 0], [0, "ranged", THROW, 0]],
  blink: [[-1, "charge", CHARGE, 0], [0, "special", REAR, 0.1]],
  triad: [[-1, "charge", CHARGE, 0], [-0.5, "special", REAR, 0.12], [0.06, "ranged", THROW, 0]],
  ground: [[-1, "charge", CHARGE, 0], [0, "ranged", [0.46, 0.55], 0]],
  coil: [[-1, "charge", CHARGE, 0], [0, "ranged", THROW, 0], [0.4, "special", REAR, 0]],
  puffs: [[-1, "charge", CHARGE, 0], [0, "ranged", THROW, 0], [0.09, "ranged", DRAW, 0], [0.17, "ranged", THROW, 0], [0.26, "ranged", DRAW, 0], [0.34, "special", REAR, 0.05]],
  pincer: [[-1, "charge", CHARGE, 0.1], [0, "special", REAR, 0.22], [0.24, "ranged", THROW, 0.12], [0.5, "special", REAR, 0.2]],
  skim: [[-1, "charge", CHARGE, 0], [0, "ranged", THROW, 0]],
  cross: [[-1, "special", REAR, 0.2], [0, "ranged", THROW, 0.28], [0.3, "special", REAR, 0.16], [0.56, "ranged", THROW, 0.24]],
  ring: [[-1, "charge", CHARGE, 0], [0, "special", REAR, 0.08]],
  rain: [[-1, "special", REAR, 0.12], [0.2, "ranged", DRAW, 0]],
  snake: [[-1, "charge", CHARGE, 0], [-0.25, "ranged", THROW, 0], [0.3, "special", REAR, 0.06]],
  whirl: [[-1, "charge", CHARGE, 0]],
  leap: [[-1, "charge", CHARGE, 0], [0, "special", REAR, 0]],
  drag: [[-1, "charge", CHARGE, 0], [0, "charge", [0.9], 0]],
  ...ELEMENT_BODY
});
/** Where a rushing body is in its act: `run` 0..1 across the gap, `wait` 0..1 at the foe until the blow counts. */
const rush = (show, u) => {
  const T = show.dash ?? 0.34, arrived = show.reached ?? T;
  return { run: show.pend != null ? 1 : clamp(u / T), wait: show.pend ?? clamp((u - arrived) / (MOVE_ACTS[show.moveId].wait || 0.01)) };
};
/** How far the hammer has turned round the body: half a turn in the wind-up, one on the way, then faster and faster. It points at the foe when the blow counts. */
const turned = (show, u) => { const { run, wait } = rush(show, u); return show.side * TAU * (u < 0 ? 0.5 * ease((u + 1) * 1.1) - 0.5 : run + 2 * wait ** 1.35); };

/** The leap over the foe, in body heights: up fast, a hang, down faster. */
const height = (k) => 1.75 * (k < 0.42 ? out(k / 0.42) : k < 0.76 ? 1 : 1 - ((k - 0.76) / 0.24) ** 2);

/** The body at this moment of a show, or null when the show is over. */
export function sampleActBody(show, { action, time, angle, anticipation = 0, body = null }) {
  const act = MOVE_ACTS[show.moveId], windup = Math.max(0.06, action.windup ?? 0.3), released = action.releasedAt != null;
  show.windup = windup;
  // An ultimate's cut-in runs before its wind-up and plays the first part of it.
  const led = clamp(anticipation) * 0.46, wound = clamp((time - action.startedAt) / windup);
  const u = released ? Math.max(0, time - action.releasedAt) : -1 + led + (1 - led) * wound;
  show.clock = u;
  if (u > (act.dash ? 1.7 : 1.1)) return null;
  const tall = show.tall ?? 72, sign = Math.cos(angle) >= 0 ? 1 : -1;
  let held = BODY[show.name][0];
  for (const key of BODY[show.name]) if (key[0] <= u) held = key;
  let [, pose, frames, up] = held, heading = angle, lift = up * tall, tilt = 0, scaleX = 1, scaleY = 1, dx = 0;
  let phase = frames[Math.floor(time / 0.08) % frames.length];
  if (act.own) {
    if (act.dash && released && !body?.lunge) show.landed ??= u;
    const it = { pose, phase, heading, lift, tilt, scaleX, scaleY, dx, dy: 0, alpha: 1 };
    if (elementBody(show, it, { u, angle, sign, tall, run: act.dash && u > 0 ? clamp(u / (show.dash ?? 0.2)) : 0, after: show.landed == null ? null : u - show.landed }) === false) return null;
    return { pose: it.pose, phase: it.phase, direction: reviewedDirection(Math.cos(it.heading), Math.sin(it.heading)), motion: { dx: it.dx, dy: it.dy, lift: it.lift, scaleX: it.scaleX, scaleY: it.scaleY, tilt: it.tilt, alpha: it.alpha } };
  }
  if (act.dash) {
    const pending = released ? body?.lunge?.pending : null;
    if (pending) { show.reached ??= u; show.pend = clamp(1 - pending.timer / Math.max(0.01, pending.total)); }
    if (released && !body?.lunge) show.landed ??= u;
    const { run, wait } = rush(show, u), after = show.landed == null ? null : u - show.landed;
    if (after != null) {
      // The blow itself: the drawn strike, from its swing to its rest.
      pose = "melee"; phase = clamp(0.32 + out(after / 0.34) * 0.62, 0, 0.96); lift = 0;
      const back = 1 - ease((after - 0.24) / 0.14); scaleX = mix(1, 1 / act.press[0], back); scaleY = mix(1, 1 / act.press[1], back);
      if (show.name === "drag") lift = Math.sin(Math.PI * clamp(after / 0.4)) * tall * 0.7;
      if (show.name === "leap") { const hit = Math.exp(-after * 12); scaleX *= 1 + 0.2 * hit; scaleY *= 1 - 0.2 * hit; }
      if (after > 0.42) return null;
    } else if (show.name === "whirl") { heading = angle + turned(show, u); lift = 7 * Math.abs(Math.sin(wait * Math.PI * 4)); }
    else if (show.name === "leap") {
      // Runs up, leaps off the floor in front of the foe, hangs above its head, comes down with the hammer.
      if (u < 0) scaleY = 1 - 0.16 * ease(u + 1);
      else if (wait <= 0) { pose = "charge"; phase = 0.9; tilt = sign * 0.18; scaleY = 0.92; }
      else { lift = height(wait) * tall; tilt = sign * mix(-0.4, 0.34, ease((wait - 0.4) / 0.5)); if (wait > 0.78) { pose = "melee"; phase = 0.24; } }
    } else { tilt = sign * mix(0.2, -0.16, ease(wait * 2)); scaleY = mix(0.86, 0.74, ease(wait * 1.6)); scaleX = mix(1.08, 1.14, wait); dx = wait > 0 ? Math.sin(u * 95) * 1.6 * wait : 0; }
  } else if (u >= 0) {
    // Thrown with the whole body: a short lunge into it, then back.
    dx = Math.cos(angle) * 9 * Math.exp(-u * 11);
    if (act.press) { const back = 1 - ease((u - 0.3) / 0.2); scaleX = mix(1, 1 / act.press[0], back); scaleY = mix(1, 1 / act.press[1], back); }
  }
  const facing = reviewedDirection(Math.cos(heading), Math.sin(heading));
  return { pose, phase, direction: facing, motion: { dx, dy: 0, lift, scaleX, scaleY, tilt } };
}

// ---------------------------------------------------------------- drawing helpers
const forge = (g, clip, t, x, y, o) => g.part?.("forge", clip, clamp(t, 0, 0.999), x, y, o);
const blade = (g, clip, t, x, y, o) => g.part?.("blades", clip, clamp(t, 0, 0.999), x, y, o);
const fist = (g, clip, t, x, y, o) => g.part?.("martial", clip, clamp(t, 0, 0.999), x, y, o);
const LEAVES = ["willow", "willow", "ochre", "willow", "copper"];
const leaf = (g, i, age, x, y, rotation, scale, o = {}) => g.part?.("foliage", LEAVES[i % 5], (age * 2.6 + scatter(i)) % 1, x, y, { rotation, scale, ...o });
/** The move's own blue ball with its broken charge loops; `floor` is where its shadow lies. */
function ball(g, age, x, y, floor, scale, gold, layer = "top") {
  electricOrb({ under: g.under, top: layer === "under" ? g.under : g.top }, x, y, floor, (gold ? 27 : 23) * scale, Boolean(gold), age, 1);
  g.part?.("arc-contact", "charge-flecks", (age * 4) % 1, x, y, { scale: scale * 1.4, layer });
}
/** The giant arm of the hammer blow from its elbow: `reach` shortens it where it points toward or away from the viewer. */
const arm = (g, x, y, heading, scale, { reach = 1, ...o } = {}) => fist(g, "fist-arm", 0.4, x + Math.cos(heading) * 88 * scale * reach, y + Math.sin(heading) * 88 * scale * reach, { rotation: heading, scaleX: 1.18 * scale * reach, scaleY: 1.75 * scale, ...o });

export function createMoveActEffects(live, moveShow) {
  const bodyOf = (at) => { if (!at) return null; const foot = at.footY ?? at.y + 34; return { x: at.x, y: foot, height: clamp((foot - at.y) / 0.42, 56, 150) }; };
  const burning = (x, y, size = 1, life = 0.62) => live(life, (h, t, dt, g) => {
    forge(g, "coal-scar", t, x, y, { layer: "under", scale: 1.7 * size, alpha: 0.8 * (1 - t * t) });
    if (t < 0.75) forge(g, "sacred-plume", (h.age * 3.2) % 1, x, y - 5, { scaleX: size * (1 - t * 0.5), scaleY: size * (1.25 - t), alpha: 1 - t * t });
  });
  // Dust from the move's own parts: a move may only draw from the packs it lists.
  const puff = (g, t, x, y, size, pack) => { const o = { scale: size, alpha: 1 - t * t };
    if (pack === "martial") fist(g, "dust-shear", t, x, y, o); else if (pack === "forge") forge(g, "dust", t, x, y, o); else g.part?.("shared-ink", "puff-m", clamp(t, 0, 0.999), x, y, { ...o, scale: size * 2.4, tint: 0xd9cbb2 }); };
  const dust = (x, y, size = 1, pack = "martial") => live(0.36, (h, t, dt, g) => puff(g, t, x, y, size, pack));
  const trailDust = (h, x, y, size = 1, pack = "martial") => keep(h, 0.36, (t, g) => puff(g, t, x, y, size, pack));

  // ---- each move: hold(what the wind-up shows), fly(a shot on its way), blow(on contact)
  const kits = {
    "pb-020": {
      hold({ show, g, age, u, body, c, s }) {
        const k = u + 1, H = body.height;
        if (show.name === "trio") {
          for (let i = 0; i < 3; i++) {
            const a = age * 6.5 + i * TAU / 3, depth = Math.sin(a), r = 40 * ease(k * 2);
            forge(g, "cinder-orb", (age * 3 + i / 3) % 1, body.x + Math.cos(a) * r, body.y - H * 0.5 + depth * r * 0.42, { scale: (0.5 + 0.35 * k) * (1 + depth * 0.18), layer: depth < 0 ? "under" : "top" });
          }
        } else if (show.name === "sky" && u > -0.5) {
          const q = (u + 0.5) / 0.5, x = body.x + c * show.far * 0.3 * q, y = body.y + s * show.far * 0.3 * q, z = mix(H * 0.9, 205, out(q));
          shade(g, x, y, 12);
          forge(g, "flame-wake", (age * 4) % 1, x, y - z + 20, { rotation: -Math.PI / 2, scale: 1.25 });
          forge(g, "cinder-orb", (age * 3) % 1, x, y - z, { scale: 1.45 });
        } else {
          const high = show.name === "sky" ? 0.9 : 0.34, ahead = show.name === "sky" ? 0.08 : 0.42;
          forge(g, "cinder-orb", (age * 3) % 1, body.x + c * H * ahead, body.y + s * H * ahead * 0.6 - H * high, { scale: 0.45 + 0.95 * k, layer: s < -0.4 ? "under" : "top" });
        }
      },
      fly({ show, h, g, age, k, floor, chest, a, trail, start, angle, reach }) {
        const c = Math.cos(a), s = Math.sin(a);
        if (show.name === "sky") {
          const way = reach * mix(0.3, 1, Math.min(1, k)), x = start.x + Math.cos(angle) * way, y = start.y + Math.sin(angle) * way, z = mix(205, chest, Math.min(1, k) ** 1.5);
          const lean = Math.atan2(150 * k + 30, 90 * c);
          shade(g, start.x + Math.cos(angle) * reach, start.y + Math.sin(angle) * reach, 10 + 20 * k, 0.16 + 0.2 * k);
          for (let i = 3; i > 0; i--) forge(g, "flame-wake", (age * 4 + i * 0.2) % 1, x - Math.cos(lean) * i * 19, y - z - Math.sin(lean) * i * 19, { rotation: lean, scale: 1.7 - i * 0.24 });
          forge(g, "cinder-orb", (age * 3) % 1, x, y - z, { scale: 1.6 + 0.5 * k });
          return { x, y, z };
        }
        if (show.name === "skip") {
          const legs = [0, 0.3, 0.64, 1], leg = k < 0.3 ? 0 : k < 0.64 ? 1 : 2, q = clamp((k - legs[leg]) / (legs[leg + 1] - legs[leg]));
          const z = leg === 2 ? 8 + chest * Math.sin(q * Math.PI / 2) : 8 + (leg ? 34 : 48) * Math.sin(q * Math.PI);
          if (leg !== h.leg) { if (h.leg != null) { burning(floor.x, floor.y, 1.15, 0.7); dust(floor.x, floor.y - 4, 0.9, "forge"); } h.leg = leg; }
          const low = clamp(1 - z / 24);
          shade(g, floor.x, floor.y, 18);
          forge(g, "flame-wake", (age * 4) % 1, floor.x - c * 15, floor.y - s * 15 - z, { rotation: a, scale: 1.2 });
          forge(g, "cinder-orb", (age * 5) % 1, floor.x, floor.y - z, { scaleX: 1.55 * (1 + low * 0.3), scaleY: 1.55 * (1 - low * 0.28), rotation: 0 });
          if (Math.floor(age / 0.035) !== h.drop) { h.drop = Math.floor(age / 0.035); trail.push({ x: floor.x, y: floor.y - z, born: age }); }
          return { x: floor.x, y: floor.y, z };
        }
        const close = clamp((0.86 - k) / 0.86), r = 40 * close ** 0.7;
        shade(g, floor.x, floor.y, 14 + r * 0.4);
        const orbs = [0, 1, 2].map((i) => { const q = age * 17 + i * TAU / 3; return { i, depth: Math.sin(q), side: Math.cos(q) * r, up: Math.sin(q) * r * 0.62 }; }).sort((p, q) => p.depth - q.depth);
        if (k < 0.86) for (const { i, depth, side, up } of orbs) {
          const x = floor.x - s * side, y = floor.y + c * side * 0.72 - chest - up;
          forge(g, "flame-wake", (age * 4 + i / 3) % 1, x - c * 13, y - s * 13, { rotation: a, scale: 0.95 });
          forge(g, "cinder-orb", (age * 3 + i / 3) % 1, x, y, { scale: 0.95 + depth * 0.2 });
        } else {
          forge(g, "flame-wake", (age * 4) % 1, floor.x - c * 22, floor.y - s * 22 - chest, { rotation: a, scale: 2 });
          forge(g, "cinder-orb", (age * 3) % 1, floor.x, floor.y - chest, { scale: 2.2 });
        }
        return { x: floor.x, y: floor.y, z: chest };
      },
      land(show, x, y) { burning(x, y, 1.5, 0.8); live(0.4, (h, t, dt, g) => forge(g, "flare-burst", t, x, y - 10, { scale: 2, alpha: 1 - t * t })); },
      blow(show, { x, y, floor }) {
        if (show.name === "sky") live(0.5, (h, t, dt, g) => { for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, r = 18 + 62 * out(t); forge(g, "sacred-plume", (t * 1.6 + i * 0.1) % 1, x + Math.cos(a) * r, floor + Math.sin(a) * r * 0.45, { scale: 1.3 * (1 - t * 0.7), alpha: 1 - t * t, layer: Math.sin(a) < 0 ? "under" : "top" }); } });
        else if (show.name === "skip") live(0.55, (h, t, dt, g) => forge(g, "sacred-plume", (h.age * 4) % 1, x, floor - 4, { scaleX: 1.9 * (1 - t * 0.6), scaleY: 4.2 * Math.sin(Math.PI * clamp(t * 0.9 + 0.12)), alpha: 1 - t ** 3 }));
        else live(0.52, (h, t, dt, g) => { for (let i = 0; i < 3; i++) { const q = (h.age - i * 0.08) / 0.32; if (q > 0 && q < 1) forge(g, "flare-burst", q, x + Math.cos(i * TAU / 3 - 1.2) * 30, y + Math.sin(i * TAU / 3 - 1.2) * 24, { scale: 1.7, alpha: 1 - q * q }); } });
      }
    },

    "pb-080": {
      hold({ show, g, age, u, body, c, s }) {
        const k = u + 1, H = body.height, gold = show.gold;
        if (show.name === "triad") {
          const at = [0, 1, 2].map((i) => { const a = age * 4 + i * TAU / 3; return { x: body.x + Math.cos(a) * 42 * ease(k * 1.6), y: body.y - H * 0.55 + Math.sin(a) * 17, depth: Math.sin(a) }; });
          for (let i = 0; i < 3; i++) { const p = at[i], layer = p.depth < 0 ? "under" : "top"; if (k > 0.45) bolt(g, age + i, p, at[(i + 1) % 3], 0.4, { layer, gold }); ball(g, age + i, p.x, p.y, body.y, 0.3 + 0.35 * k, gold, layer); }
        } else if (show.name === "blink") {
          const spots = [[0.5, 0.5], [-0.55, 0.85], [0.1, 1.25], [0.6, 0.95], [-0.4, 0.4]], n = Math.floor(age / 0.16), [f, up] = spots[n % 5], [f0, up0] = spots[(n + 4) % 5];
          const p = { x: body.x + H * f, y: body.y - H * up }, q = { x: body.x + H * f0, y: body.y - H * up0 };
          if (age % 0.16 < 0.07 && n) bolt(g, age, q, p, 0.55, { gold });
          ball(g, age, p.x, p.y, body.y, 0.4 + 0.5 * k, gold);
        } else {
          const x = body.x + c * H * 0.1, y = body.y + s * 5 - H * mix(0.6, 0.98, ease(k * 1.5));
          for (let i = 0; i < 3; i++) if ((age * 7 + i * 0.33) % 1 < 0.45) bolt(g, age + i, { x, y }, { x: body.x + (i - 1) * 40, y: body.y - 4 }, 0.42, { gold });
          ball(g, age, x, y, body.y, 0.3 + 0.7 * k, gold);
        }
      },
      fly({ show, h, g, age, k, floor, chest, a, start, angle, reach }) {
        const c = Math.cos(a), s = Math.sin(a), gold = show.gold;
        if (show.name === "grow") {
          const size = mix(0.8, 1.8, Math.min(1, k)), z = mix(chest, 26 * size, ease(k * 3));
          for (let i = 0; i < 4; i++) { const side = i % 2 ? 1 : -1, r = 26 + 22 * k + 10 * scatter(i + Math.floor(age * 14)); if (scatter(i * 7 + Math.floor(age * 16)) > 0.35) bolt(g, age + i, { x: floor.x, y: floor.y - z }, { x: floor.x - s * side * r - c * (i - 1) * 14, y: floor.y + c * side * r * 0.72 + 3 }, 0.5, { gold }); }
          ball(g, age, floor.x, floor.y - z, floor.y, size, gold);
          if (Math.floor(k * 7) !== h.step) { h.step = Math.floor(k * 7); const { x, y } = floor; keep(h, 0.3, (t, q) => q.part?.("kit-bolt", "spark-ring-loop", t, x, y, { scaleX: 0.5 * size, scaleY: 0.42 * size, tint: spark(gold), alpha: 1 - t, layer: "under" })); }
          return { x: floor.x, y: floor.y, z };
        }
        const on = (q, side, up) => ({ x: start.x + Math.cos(angle) * reach * q - Math.sin(angle) * side, y: start.y + Math.sin(angle) * reach * q + Math.cos(angle) * side * 0.72 - up });
        if (show.name === "blink") {
          const stops = [[0, 0, chest], [0.3, 52, 24], [0.52, -56, 70], [0.76, 44, 96], [1, 0, chest]], n = Math.min(4, k < 0.2 ? 0 : k < 0.42 ? 1 : k < 0.64 ? 2 : k < 0.88 ? 3 : 4);
          const at = (i) => on(stops[i][0], stops[i][1] * show.side, stops[i][2]), p = at(n);
          if (n !== h.stop) { h.stop = n; h.since = age; keep(h, 0.24, (t, q) => q.part?.("arc-contact", "contact-splinters", t, p.x, p.y, { scale: 2.2, alpha: 1 - t * t })); }
          const since = age - h.since, ground = on(stops[n][0], stops[n][1] * show.side, 0);
          if (n && since < 0.075) bolt(g, age, at(n - 1), p, 1, { gold });
          ball(g, age, p.x, p.y, ground.y, 1 + 0.35 * Math.exp(-since * 22), gold);
          return { x: ground.x, y: ground.y, z: stops[n][2] };
        }
        // Three balls turning round one another like a thrown snare: wide on the way, drawn in at the foe.
        const wide = 62 * Math.sin(Math.PI * clamp(k * 0.84 + 0.14)), balls = [0, 1, 2].map((i) => { const w = age * 9 * show.side + i * TAU / 3; return { i, x: floor.x + Math.cos(w) * wide, floor: floor.y + Math.sin(w) * wide * 0.5, z: chest + 12 * Math.sin(w * 2), depth: Math.sin(w) }; });
        for (let i = 0; i < 3; i++) { const p = balls[i], n = balls[(i + 1) % 3]; bolt(g, age + i, { x: p.x, y: p.floor - p.z }, { x: n.x, y: n.floor - n.z }, 0.6, { gold }); }
        for (const p of balls.sort((m, n) => m.depth - n.depth)) ball(g, age + p.i, p.x, p.floor - p.z, p.floor, 0.72 + 0.1 * p.depth, gold);
        return { x: floor.x, y: floor.y, z: chest };
      },
      land(show, x, y) { live(0.36, (h, t, dt, g) => { g.part?.("arc-contact", "contact-splinters", t, x, y - 6, { scale: 3, alpha: 1 - t * t }); g.part?.("kit-bolt", "spark-ring-loop", (h.age * 3) % 1, x, y, { scaleX: 0.6 + t, scaleY: 0.5 + 0.7 * t, tint: spark(show.gold), alpha: 1 - t, layer: "under" }); }); },
      blow(show, { x, y, floor }) {
        if (show.name === "blink") live(0.34, (h, t, dt, g) => { const p = (h.age * 3) % 1, o = { scaleX: 1.25, scaleY: 1.5, alpha: t < 0.7 ? 1 : (1 - t) / 0.3 }; g.part?.("kit-bolt", "strike-loop", p, x, floor, { ...o, tint: spark(show.gold) }); g.part?.("kit-bolt", "strike-loop-shine", p, x, floor, o); });
        else if (show.name === "grow") live(0.42, (h, t, dt, g) => { for (const [size, late] of [[1.5, 0], [1, 0.12]]) { const q = clamp((h.age - late) / 0.3); if (q > 0 && q < 1) g.part?.("kit-bolt", "spark-ring-loop", (h.age * 3) % 1, x, floor, { scaleX: size * (0.4 + q), scaleY: size * (0.4 + q), tint: spark(show.gold), alpha: 1 - q * q }); } g.part?.("arc-contact", "contact-splinters", t, x, y, { scale: 3.4, alpha: 1 - t * t }); });
        else live(0.34, (h, t, dt, g) => { const at = [0, 1, 2].map((i) => ({ x: x + Math.cos(i * TAU / 3 - 1.57 + t * 2) * 44 * (1 - t), y: y + Math.sin(i * TAU / 3 - 1.57 + t * 2) * 38 * (1 - t) })); for (let i = 0; i < 3; i++) bolt(g, h.age + i, at[i], at[(i + 1) % 3], 0.8, { gold: show.gold }); g.part?.("arc-contact", "contact-splinters", t, x, y, { scale: 2.6, alpha: 1 - t * t }); });
      }
    },

    "pb-007": {
      hold({ show, g, age, u, body }) {
        const k = u + 1, H = body.height;
        for (const side of [-1, 1]) blade(g, "cast-curls", k, body.x + side * 18, body.y - H * 0.5, { scaleX: 1.3 * side, scaleY: 1.3, tint: 0xbdf4ff });
      },
      fly({ show, h, g, age, k, floor, chest, a, index, last }) {
        const c = Math.cos(a), s = Math.sin(a), q = Math.min(1, k);
        const spot = (side, up) => ({ x: floor.x - s * side, y: floor.y + c * side * 0.72 - up });
        if (show.name === "skim") {
          // A wheel of wind lying flat on the floor; it stands up as it jumps at the foe.
          const jump = ease((k - 0.58) / 0.42), z = mix(7, chest, jump), side = Math.sin(q * Math.PI) * 26 * (index % 2 ? -1 : 1), p = spot(side, z), low = spot(side, 0);
          shade(g, low.x, low.y, 17);
          blade(g, "rotor", (age * 4.5) % 1, p.x, p.y, { scaleX: 1.55, scaleY: mix(0.6, 1.5, jump), tint: 0xd8fbff });
          if (Math.floor(age / 0.03) !== h.drop && jump < 0.4) { h.drop = Math.floor(age / 0.03); keep(h, 0.4, (t, w) => { blade(w, "floor-trace", t, low.x, low.y, { layer: "under", scale: 2.2, rotation: a, alpha: 1 - t }); w.part?.("shared-ink", "puff-m", t, low.x - c * 8, low.y - 6 * t, { scale: 1.3, tint: 0xd9cbb2, alpha: 0.8 * (1 - t) }); }); }
          return { x: low.x, y: low.y, z };
        }
        const draw = (side, up, turn = 0, size = 1.3) => {
          const p = spot(side, up), key = `${side > 0}${up > chest}`, was = last[key]; last[key] = p;
          const way = was && Math.hypot(p.x - was.x, p.y - was.y) > 0.6 ? Math.atan2(p.y - was.y, p.x - was.x) : a;
          const low = spot(side, 0); shade(g, low.x, low.y, 13, 0.2);
          blade(g, "wake", (age * 4) % 1, p.x - Math.cos(way) * 13, p.y - Math.sin(way) * 13, { rotation: way, scale: 1.25 });
          blade(g, "crescent", (age * 3) % 1, p.x, p.y, { rotation: way + turn, scale: size });
        };
        if (show.name === "pincer") {
          const kind = index % 3;
          if (kind === 2) draw(0, chest + 96 * (1 - q) ** 1.2, 0.2, 1.5); else draw((kind ? -1 : 1) * show.side * 74 * Math.sin(Math.PI * q), chest);
        } else { const gap = 62 * (1 - q), turn = 0.35 + 0.5 * (1 - q); draw(6, chest + gap + 1, turn, 1.2); draw(-6, Math.max(6, chest - gap), -turn, 1.2); }
        return { x: floor.x, y: floor.y, z: chest };
      },
      land(show, x, y, a) { live(0.4, (h, t, dt, g) => { blade(g, "wind-shards", t, x, y - 8, { scale: 2.2, alpha: 1 - t * t }); blade(g, "crescent", 0, x, y - 6 + 8 * t, { rotation: a + 0.5, scaleX: 1.1, scaleY: 1.1 * (1 - t), alpha: 1 - t * t }); }); dust(x, y - 4, 0.55, "ink"); },
      blow(show, { x, y, angle }) {
        if (show.name === "cross") live(0.26, (h, t, dt, g) => { for (const side of [-1, 1]) blade(g, "cut-flash", t, x, y, { rotation: angle + side * 0.75 + 0.6, scale: 3, alpha: 1 - t * t }); });
        else live(0.28, (h, t, dt, g) => blade(g, "wind-shards", t, x, y, { scale: 2.8, alpha: 1 - t * t }));
      }
    },

    "pb-160": {
      hold({ show, g, age, u, body }) {
        const k = u + 1, H = body.height;
        for (let i = 0; i < 26; i++) {
          if (show.name === "rain") {
            const q = (age * 1.7 + scatter(i)) % 1, a = i * 2.4 + age * 5; if (q > k * 1.7) continue;
            leaf(g, i, age, body.x + Math.cos(a) * 20 * (1 - q * 0.4), body.y - 10 - q * 215 + Math.sin(a) * 7, -Math.PI / 2 + Math.cos(a) * 0.5, 1.35, { alpha: clamp((1 - q) * 5) });
          } else {
            const a = i * 2.399 + age * 8 * show.side, depth = Math.sin(a), r = (show.name === "ring" ? 44 : 30) * ease(k * 2);
            const up = show.name === "ring" ? 0.42 + (scatter(i) - 0.5) * 0.24 : scatter(i) * 1.05 * k;
            leaf(g, i, age, body.x + Math.cos(a) * r, body.y - H * up + depth * r * 0.42, a + 1.57, 1.3 + depth * 0.2, { layer: depth < 0 ? "under" : "top" });
          }
        }
      },
      // The leaves are one body of many parts: drawn once for the whole move, not per shot.
      whole({ show, rec, h, g, age, body, foe, angle }) {
        const fin = rec.fin == null ? null : age - rec.fin, H = foe.height, from = rec.from, go = 0.27;
        if (fin != null) {
          const t = fin / 0.42; if (t >= 1) { h.over = true; return; }
          for (let i = 0; i < 34; i++) { const a = i * 2.399, r = 24 + 96 * out(t) * (0.55 + 0.45 * scatter(i)), z = H * (0.2 + 0.9 * scatter(i + 9)) + 40 * Math.sin(Math.PI * t) - 34 * t * t; leaf(g, i, age, foe.x + Math.cos(a) * r, foe.y + Math.sin(a) * r * 0.5 - Math.max(0, z), a + t * 7, 1.6, { alpha: 1 - t ** 3 }); }
          for (let i = 0; i < 6; i++) g.part?.("foliage", "incision", clamp(t * 1.4), foe.x, foe.y - H * 0.5, { rotation: i * TAU / 6 + 0.3, scale: 1.6 * (1 + t), alpha: clamp(1 - t * 1.6) });
          return;
        }
        if (show.name === "ring") {
          const q = ease(age / go), x = mix(from.x, foe.x, q), y = mix(from.y, foe.y, q), tight = 1 - 0.32 * ease((age - go) / 0.5), r = mix(44, 46, q) * tight;
          shade(g, x, y, r * 0.8, 0.16);
          for (let i = 0; i < 40; i++) {
            const hoop = i % 2, a = i * 2.399 + age * (hoop ? 13 : -11) * show.side, depth = Math.sin(a), rise = H * (hoop ? 0.62 : 0.3) + Math.sin(age * 9 + hoop * 2) * 9;
            leaf(g, i, age, x + Math.cos(a) * r, y + depth * r * 0.4 - rise + Math.cos(a) * (hoop ? 9 : -9), a + 1.57, 1.45 + depth * 0.25, { layer: depth < 0 ? "under" : "top" });
          }
        } else if (show.name === "rain") {
          for (let i = 0; i < 44; i++) {
            const every = 0.42, late = scatter(i * 3) * every; if (age < late) continue;
            const round = Math.floor((age - late) / every), q = (age - late - round * every) / 0.2, n = i + round * 44, a = scatter(n) * TAU, r = 46 * Math.sqrt(scatter(n + 5));
            const x = foe.x + Math.cos(a) * r, y = foe.y + Math.sin(a) * r * 0.5, back = Math.cos(angle) * 74;
            if (q < 1) { const z = 220 * (1 - q), px = x - back * (1 - q), way = Math.atan2(220, back); g.part?.("foliage", "racing-edge", 0, px, y - z, { rotation: way, scale: 1.1, alpha: 0.75 }); leaf(g, i, age, px, y - z, way, 1.6); }
            else leaf(g, i, 0.1, x, y, a, 1.35, { layer: "under", alpha: clamp((2.1 - q) * 2) });
          }
        } else {
          const count = 46;
          for (let i = count - 1; i >= 0; i--) {
            const t = age - i * 0.0085; if (t < 0) continue;
            let x, y, z, depth = 1, way;
            const place = (v) => {
              if (v < go) { const q = v / go, side = Math.sin(q * Math.PI * 2.4) * 34 * Math.sin(Math.PI * q) * show.side; return [mix(from.x, foe.x, q) - Math.sin(angle) * side - Math.cos(angle) * 34 * q, mix(from.y, foe.y, q) + Math.cos(angle) * side * 0.72, 18 + 12 * Math.sin(q * 9), 1]; }
              const w = v - go, a = angle + Math.PI + w * 12 * show.side; return [foe.x + Math.cos(a) * 36, foe.y + Math.sin(a) * 15, 14 + (w * 150) % (H * 1.35), Math.sin(a)];
            };
            [x, y, z, depth] = place(t); const next = place(t + 0.012); way = Math.atan2(next[1] - next[2] - y + z, next[0] - x);
            const size = i < 3 ? 2.1 : mix(1.75, 0.9, i / count);
            if (i % 4 === 0) shade(g, x, y, 10, 0.14);
            leaf(g, i, age, x, y - z + (i % 3 - 1) * 5, way + (i % 3 - 1) * 0.4, size, { layer: depth < 0 ? "under" : "top" });
          }
        }
      },
      blow(show, { x, y, angle }) { live(0.2, (h, t, dt, g) => { g.part?.("foliage", "incision", t, x, y, { rotation: angle + (scatter(Math.round(x + y)) - 0.5) * 2.4, scale: 1.7, alpha: 1 - t * t }); g.part?.("foliage", "bark-snap", t, x, y, { scale: 0.9, alpha: 1 - t }); }); }
    },

    "pb-126": {
      hold({ show, g, u, age, body, c, s, angle }) {
        const k = u + 1, H = body.height;
        if (show.name === "whirl") return this.swing(g, show, u, body, angle, 0.12 + 0.38 * ease(k));
        if (show.name === "drag") return this.trail(g, show, age, body, angle, 0.12 + 0.4 * ease(k), 0);
        fist(g, "focus-lines", k, body.x, body.y - H * 0.4, { scale: 1.1 - 0.5 * k });
        arm(g, body.x, body.y - H * 0.5, -Math.PI / 2, 0.1 + 0.42 * ease(k));
      },
      // Round the body on a flat circle: it is short where it points at the viewer or away, and passes behind the body.
      swing(g, show, u, body, angle, scale) {
        const now = angle + turned(show, u), step = show.side * (u > 0 ? 0.34 : 0.14);
        for (let i = 3; i >= 0; i--) {
          const a = now - i * step, c = Math.cos(a), s = Math.sin(a) * 0.45;
          arm(g, body.x, body.y - body.height * 0.42, Math.atan2(s, c), scale * (1 + s * 0.22), { reach: Math.max(0.5, Math.hypot(c, s)), alpha: i ? 0.4 - i * 0.1 : 1, layer: s < -0.05 ? "under" : "top" });
        }
      },
      // Behind the body with the fist on the floor; at the very end it swings through under the body.
      trail(g, show, age, body, angle, scale, wait) {
        const c = Math.cos(angle), s = Math.sin(angle), through = ease((wait - 0.8) / 0.2), left = c < 0, rest = Math.atan2(-s * 0.45 + 0.12, -c);
        const heading = through > 0 ? mix(left ? 0.1 : Math.PI - 0.1, left ? Math.PI - 0.3 : 0.3, through) : rest;
        arm(g, body.x, body.y - 16, heading, scale, { reach: Math.max(0.6, Math.hypot(Math.cos(heading), Math.sin(heading) * 0.8)), layer: s > 0.4 && !through ? "under" : "top" });
        return { x: body.x + Math.cos(heading) * 120 * scale, y: body.y - 8 + Math.sin(heading) * 60 * scale };
      },
      // The body itself is what flies.
      whole({ show, h, g, age, body, foe, angle }) {
        const c = Math.cos(angle), s = Math.sin(angle), H = body.height, { run, wait } = rush(show, age), last = (show.reached ?? show.dash ?? 0.34) + MOVE_ACTS["pb-126"].wait;
        if (show.landed != null || age > last + 0.1) {
          // It ran past everybody: the hammer meets the floor instead.
          if (show.landed != null && show.reached == null) { const x = body.x + c * H * 0.9, y = body.y + s * H * 0.6; this.blow(show, { x, y: y - 24, floor: y, angle, quiet: true }); }
          h.over = true; return;
        }
        const every = (gap) => { const n = Math.floor(age / gap); if (n === h.step) return false; h.step = n; return true; };
        if (show.name === "whirl") {
          this.swing(g, show, age, body, angle, 0.5 + 0.36 * wait);
          fist(g, "orbit-ribbon", (age * 4) % 1, body.x, body.y - H * 0.4, { scale: 1.3 + 0.9 * wait, alpha: 0.3 + 0.5 * wait, layer: "under" });
          if (every(0.08)) trailDust(h, body.x + Math.cos(age * 20) * 46 * wait, body.y + Math.sin(age * 20) * 20 * wait, 0.5);
        } else if (show.name === "leap") {
          if (wait > 0 && !h.leapt) { h.leapt = true; trailDust(h, body.x, body.y, 0.95); }
          if (wait <= 0 && every(0.09)) trailDust(h, body.x - c * 16, body.y - 3, 0.45);
          const up = wait > 0 ? height(wait) * H : 0, down = ease((wait - 0.74) / 0.24);
          arm(g, body.x, body.y - up - H * 0.5, mix(-Math.PI / 2, c < 0 ? -Math.PI - 0.6 : 0.6, down), 0.52 + 0.36 * clamp(wait * 2));
          if (wait > 0) shade(g, foe.x, foe.y, 14 + 26 * wait, 0.12 + 0.18 * wait);
        } else {
          const tip = this.trail(g, show, age, body, angle, 0.52 + 0.3 * ease(wait * 1.5), wait);
          if (every(run < 1 ? 0.035 : 0.075)) {
            if (run < 1) trailDust(h, tip.x, tip.y + 2, 0.62);
            const power = 1 + wait * 0.7;
            keep(h, 0.3, (t, w) => { for (let i = 0; i < 4; i++) w.part?.("shared-ink", "streak", t, tip.x - c * 34 * t * power - s * (i - 1.5) * 12, tip.y - 32 * power * Math.sin(Math.PI * t) * (0.4 + i * 0.3), { rotation: angle + Math.PI - 0.5 * c, scale: 1.2, tint: 0xffc65a, alpha: 1 - t }); });
          }
        }
      },
      // The giant arm meets the foe from where this show swung it: from the side, from above, from below.
      blow(show, { x, y, floor, angle, quiet = false }) {
        const c = Math.cos(angle), s = Math.sin(angle), left = c < 0, fade = (t) => clamp((1 - t) * 4);
        live(0.5, (h, t, dt, g) => {
          g.part?.("shared-ink", "crater", 0, x, floor + 2, { scale: 1.1, alpha: 0.7 * fade(t), layer: "under" });
          fist(g, "floor-wave", t, x, floor, { scale: 0.5 + (show.name === "leap" ? 1.6 : 0.8) * out(t), alpha: 1 - t * t, layer: "under" });
          if (show.name === "whirl") {
            for (let i = 3; i >= 0; i--) { const a = angle + show.side * mix(-0.9, 0.85, out(clamp(t * 2.4 - i * 0.09))), cx = Math.cos(a), sy = Math.sin(a) * 0.6; arm(g, x - c * 118, y - s * 90, Math.atan2(sy, cx), 0.95, { reach: Math.max(0.55, Math.hypot(cx, sy)), alpha: (i ? 0.36 - i * 0.09 : 1) * fade(t) }); }
          } else if (show.name === "leap") {
            const drop = Math.exp(-h.age * 26), bounce = 7 * Math.sin(Math.min(1, h.age / 0.16) * Math.PI);
            arm(g, x - c * 10, floor - 176 - 70 * drop - bounce, Math.PI / 2, 1, { alpha: fade(t) });
          } else {
            const rise = out(t * 1.6), lean = -Math.PI / 2 + (left ? -0.3 : 0.3);
            arm(g, x - c * 46, floor + 34 - 104 * rise, lean, 0.95, { alpha: fade(t) });
            fist(g, "ascent", t, x, floor - 30 - 60 * rise, { scaleX: 1.1, scaleY: 1.2 + 0.6 * t, alpha: 1 - t * t, layer: "under" });
          }
        });
        if (!quiet) live(0.26, (h, t, dt, g) => fist(g, "aura-burst", t, x, y, { scale: 1.1 + 0.5 * t, alpha: 1 - t * t, tint: 0xffb45a }));
        const count = show.name === "leap" ? 6 : 3;
        for (let i = 0; i < count; i++) { const a = i * TAU / count + 0.3; dust(x + Math.cos(a) * 48, floor + Math.sin(a) * 20, 0.8); }
      }
    },

    "pb-100": {
      hold({ g, age, u, body, c, s }) {
        const H = body.height, k = u + 1;
        forge(g, "ember", (age * 5) % 1, body.x + c * H * 0.4, body.y + s * H * 0.25 - H * 0.4, { scale: 0.4 + 0.6 * k });
      },
      // A held breath: from the mouth to where the arena's flame reaches, for as long as it burns.
      breath({ show, g, age, last, from, to, floorFrom, floorTo }) {
        const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy), a = Math.atan2(dy, dx), dying = clamp((age - last) / 0.26), full = clamp(age / 0.13);
        if (show.name === "ground") {
          const count = Math.max(3, Math.round(length / 19)), land = 0.24;
          if (!dying) for (let i = 0; i < 6; i++) { const q = (age * 4 + i / 6) % 1, x = mix(from.x, mix(floorFrom.x, floorTo.x, land), q), y = mix(from.y, mix(floorFrom.y, floorTo.y, land) - 5, q); forge(g, "flame-wake", (age * 4 + i * 0.3) % 1, x, y, { rotation: Math.atan2(mix(floorFrom.y, floorTo.y, land) - from.y, mix(floorFrom.x, floorTo.x, land) - from.x), scale: 0.5 + 0.55 * q }); }
          for (let i = 0; i <= count; i++) {
            const q = mix(land, 1, i / count); if (q > full + 0.02 || (dying && q < land + dying * 0.9)) continue;
            const x = mix(floorFrom.x, floorTo.x, q) + Math.sin(i * 2.1 + age * 6) * 3, y = mix(floorFrom.y, floorTo.y, q), flick = 0.86 + 0.24 * Math.sin(age * 23 + i * 1.9), size = mix(0.85, 1.5, q);
            forge(g, "coal-scar", 0.5, x, y, { layer: "under", scale: 1.5, alpha: 0.7 * (1 - dying) });
            forge(g, "sacred-plume", (age * 3.4 + i * 0.23) % 1, x, y - 6, { scaleX: size * 0.9, scaleY: size * flick * (i === count ? 2.1 : 1.15) });
          }
        } else if (show.name === "coil") {
          const beads = [], n = Math.max(6, Math.round(length / 11));
          for (let strand = 0; strand < 2; strand++) for (let j = 0; j <= n; j++) {
            const q = j / n; if (q > full || (dying && q < dying)) continue;
            const w = q * 7 - age * 15 + strand * Math.PI, r = 3 + 22 * Math.sin(Math.min(1, q * 1.5) * Math.PI / 2), side = Math.cos(w) * r;
            beads.push({ x: mix(from.x, to.x, q) - Math.sin(a) * side, y: mix(from.y, to.y, q) + Math.cos(a) * side, depth: Math.sin(w), q, j, turn: Math.atan(-Math.sin(w) * r * 7 / Math.max(60, length)) });
          }
          for (let j = 0; j <= n; j += 2) { const q = j / n; if (q <= full && q >= dying) forge(g, "ember", (age * 5 + j * 0.17) % 1, mix(from.x, to.x, q), mix(from.y, to.y, q), { scale: 0.35 + 0.3 * q, rotation: a }); }
          for (const b of beads.sort((p, q) => p.depth - q.depth)) forge(g, "flame-wake", (age * 4 + b.j * 0.13) % 1, b.x, b.y, { rotation: a + b.turn, scale: (0.46 + 0.4 * b.q) * (1 + b.depth * 0.26), tint: b.depth < -0.2 ? 0xd98a7a : 0xffffff });
        } else {
          // One flame from the mouth to the foe the whole time (Owner 2026-12-29: 「從施放者開始一路噴到打到的人」); the balls roll along it.
          if (dying < 1) drawFireJet(g.top, { x: mix(from.x, to.x, dying), y: mix(from.y, to.y, dying) }, { x: mix(from.x, to.x, full), y: mix(from.y, to.y, full) }, age, g.part);
          // Three breaths, each bigger, there when the flame's burns count (0.12 to 0.54 s after it starts).
          for (const [n, born, way] of [[0, 0, 0.13], [1, 0.17, 0.17], [2, 0.34, 0.2]]) {
            const q = (age - born) / way; if (q < 0 || q > 2.4) continue;
            const big = 1 + n * 0.28, x = mix(from.x, to.x, Math.min(1, q)), y = mix(from.y, to.y, Math.min(1, q));
            if (q < 1) {
              for (let i = 0; i < 5; i++) { const w = i * TAU / 5 + age * 9, r = 14 * q * big; forge(g, "ember", (age * 4 + i * 0.2) % 1, x + Math.cos(w) * r - Math.cos(a) * 8, y + Math.sin(w) * r, { scale: (0.45 + 0.5 * q) * big }); }
              forge(g, "flare-burst", q * 0.42, x, y, { scale: (0.7 + 1.1 * q) * big });
            } else forge(g, "flare-burst", 0.42 + (q - 1) * 0.4, x, y, { scale: 1.8 * big, alpha: clamp((2.4 - q) * 1.6) });
          }
          if (full === 1 && !dying) forge(g, "ember", (age * 4) % 1, to.x, floorTo.y - 6, { scale: 1.2 });
        }
      }
    }
  };

  Object.assign(kits, createElementKits({ live, dust }));
  const scripts = {};
  for (const [moveId, act] of Object.entries(MOVE_ACTS)) {
    const kit = kits[moveId];
    let casts = [], unnamed = 0, shots = 0;
    const note = ({ follow, foe = null, angle = 0, windup = 0.3 }) => {
      const at = follow?.(), body = bodyOf(at); if (!body) return null;
      const named = at.casterId != null && at.actionId != null, show = moveShow(moveId, at.casterId ?? "map", named ? at.actionId : `map${++unnamed}`);
      const rival = bodyOf(foe?.());
      show.tall ??= body.height; show.gold = at.gold;
      show.far = rival ? clamp(Math.hypot(rival.x - body.x, rival.y - body.y), 60, 520) : 240;
      if (act.dash) { show.dash = clamp((show.far - 58) / act.dash, 0.12, 0.6); show.landed = null; show.reached = null; show.pend = null; }
      const rec = { show, follow, foe, angle, windup, from: body, fin: null, whole: false, fired: 0, hits: 0 };
      casts = casts.filter((other) => !named || other.owner !== at.casterId).slice(-5); rec.owner = at.casterId; casts.push(rec);
      return rec;
    };
    // The cast a release, a shot or a hit belongs to: the one whose body stands nearest, the newest of two from one body
    // (an older one without a name stays in the list; taking it left every later storm of leaves undrawn).
    const nearest = (x, y, reach) => { let best = null, gap = reach; for (const rec of casts) { const at = bodyOf(rec.follow?.()) ?? rec.from, d = Math.hypot(at.x - x, at.y - y); if (best ? d <= gap : d < gap) { gap = d; best = rec; } } return best; };
    const script = {
      plus: act.ownHit ? [] : ["hit"],
      cast(event) {
        const rec = note(event); if (!rec) return;
        const { show } = rec, windup = Math.max(0.06, event.windup ?? 0.3), life = Math.max(0.12, windup), linger = act.linger || (act.own ? 0.04 : 0);
        live(life + 0.2 + linger, (h, t, dt, g) => {
          const body = bodyOf(event.follow?.()); if (!body) return;
          body.height = show.tall; rec.from = body;
          const past = show.clock >= 0 || (show.clock == null && h.age > life), u = past ? Math.max(0, show.clock ?? h.age - life) : Math.min(-0.001, show.clock ?? -1 + h.age / life);
          if (past && !(linger && u < linger)) return;
          kit.hold?.({ show, rec, g, age: h.age, u, body, angle: rec.angle, c: Math.cos(rec.angle), s: Math.sin(rec.angle) });
        });
      },
      release(event) {
        const at = bodyOf(event.follow?.()); if (!at) return;
        let rec = nearest(at.x, at.y, 110);
        if (!rec || (act.dash && rec.whole)) rec = note(event); if (!rec) return;
        rec.angle = event.angle ?? rec.angle; rec.foe = event.foe ?? rec.foe; rec.follow = event.follow;
        if (!kit.whole || rec.whole) return;
        rec.whole = true; rec.from = at; rec.spot = bodyOf(rec.foe?.());
        let seen = null, last = at;
        live(2, (h, t, dt, g) => {
          if (!shed(h, g) && h.over) { h.age = h.life; return; }
          if (h.over) return;
          const now = bodyOf(event.follow?.()), body = now ?? (act.own ? last : act.dash ? null : rec.from), foe = bodyOf(rec.foe?.()) ?? seen; if (!body) { h.over = true; return; }
          seen = foe; last = body; body.height = rec.show.tall;
          rec.age = h.age;
          kit.whole({ show: rec.show, rec, h, g, age: h.age, body, gone: !now, foe: foe ?? { x: rec.from.x + Math.cos(rec.angle) * 240, y: rec.from.y + Math.sin(rec.angle) * 240, height: 74 }, angle: rec.angle });
        });
      },
      projectile({ follow, angle = 0, life = 1.2, taken = null }) {
        if (kit.whole) return;
        let rec = null, start = null, reach = 0, index = 0, chest = 30, down = false, floorAt = null, hitsSeen = 0; const trail = [], last = {};
        live(life + 0.4, (h, t, dt, g) => {
          const p = h.over ? null : follow?.(), busy = shed(h, g);
          if (!p) {
            // Gone without a blow to anybody (a miss, a wall, the end of its range): it comes down where it was.
            h.lost ??= h.age; h.over = true;
            if (!down && floorAt && rec.hits === hitsSeen && h.age - h.lost > 0.03) { down = true; if (!taken?.()) kit.land?.(rec.show, floorAt.x, floorAt.y, angle); }
            if (!busy && h.age - h.lost > 0.05) h.age = h.life;
            return;
          }
          const a = p.angle ?? angle, floor = { x: p.x, y: p.footY ?? p.y + 26 };
          if (!start) {
            rec = nearest(floor.x, floor.y, 150) ?? note({ follow: () => ({ x: floor.x, y: floor.y - 32, footY: floor.y }), angle: a });
            start = floor; rec.show.gold = p.gold; index = p.burstIndex ?? rec.fired; rec.fired++; shots++;
            const foe = bodyOf(rec.foe?.()), along = foe ? (foe.x - floor.x) * Math.cos(a) + (foe.y - floor.y) * Math.sin(a) : 0;
            reach = Math.max(50, (along > 30 ? along : 240) - act.near); chest = foe ? foe.height * 0.42 : 30;
          }
          const k = Math.hypot(floor.x - start.x, floor.y - start.y) / reach;
          floorAt = floor; hitsSeen = rec.hits;
          // Nobody was there: it comes down on the floor, and only its last sparks run on.
          if (k > 1.22) { if (!down) { down = true; kit.land?.(rec.show, floor.x, floor.y, a); } return; }
          kit.fly?.({ show: rec.show, rec, h, g, age: h.age, k, floor, chest: k > 1 ? chest * clamp((1.22 - k) / 0.22) : chest, a, angle: a, start, reach, index, trail, last });
          for (let i = trail.length - 1; i >= 0; i--) { const q = (h.age - trail[i].born) / 0.26; if (q >= 1) trail.splice(i, 1); else forge(g, "ember", q, trail[i].x, trail[i].y, { scale: 0.7 * (1 - q) }); }
        });
      },
      hit({ x, y, groundY = y + 26, angle = 0, final = null, caster = null }) {
        const at = bodyOf(caster?.()), rec = at ? nearest(at.x, at.y, 160) : casts.at(-1); if (!rec) return;
        rec.hits++;
        if (final && kit.whole && rec.whole) rec.fin ??= rec.age ?? 0;
        kit.blow?.(rec.show, { x, y, floor: groundY, angle, count: rec.hits, final: final !== false });
      }
    };
    if (kit.breath) {
      script.projectile = undefined; script.release = undefined;
      script.beam = ({ followStart, followEnd, durationSec }) => {
        let ends = null, rec = null;
        live(durationSec + 0.26, (h, t, dt, g) => {
          const to = h.age <= durationSec ? followEnd?.() : null, from = to && followStart?.(to);
          if (from) ends = { from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } };
          if (!ends) return;
          rec ??= nearest(ends.from.x, ends.from.y + 26, 120) ?? note({ follow: () => ({ x: ends.from.x, y: ends.from.y, footY: ends.from.y + 26 }), angle: Math.atan2(ends.to.y - ends.from.y, ends.to.x - ends.from.x) });
          const body = bodyOf(rec.follow?.()) ?? rec.from, foe = bodyOf(rec.foe?.()), near = foe && Math.hypot(foe.x - ends.to.x, foe.y - 30 - ends.to.y) < 60;
          kit.breath({ show: rec.show, g, age: h.age, last: durationSec, from: ends.from, to: ends.to, floorFrom: { x: ends.from.x, y: body.y }, floorTo: { x: ends.to.x, y: near ? foe.y : ends.to.y + 28 } });
        });
        return true;
      };
    }
    for (const key of Object.keys(script)) if (script[key] === undefined) delete script[key];
    scripts[moveId] = Object.freeze(script);
  }
  return scripts;
}
