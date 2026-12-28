// One move, several shows (Owner 2026-12-23: 「不會每一次放同一招，都是同樣的一個動作」).
//
// A move listed in MOVE_SHOWS plays one of its shows each time, never the same one twice running. A show drives two
// things from one clock: the partner's own drawn frames, cut together from its charge / ranged / special / melee clips,
// and where the jet points. The jet is water in a 3D room (x, y on the floor, z above it): every drop keeps the way it
// left with, so a turning head bends the stream, a lowered head sprays the floor and a raised head pulls it up.
//
// Presentation only. The arena decides damage, contact and timing; a show is written so its water reaches the target
// at the moments the arena's shots do (release, and the second shot `beat` seconds later).
//
// Both devices of an online match must pick the same show, so the choice comes from the count of casts, not from a
// random number.
import { noise, showTurn } from "../../modes/dataArena/dataArenaReactions.js";
import { reviewedDirection } from "../reviewedCharacterAnimation.js";
import { MOVE_ACTS, createMoveActEffects, sampleActBody } from "./dataArenaMoveActs.js";
import { createCardScripts, sampleCardBody } from "./dataArenaMoveActKit.js";
import { BLADE_CARDS } from "./dataArenaMoveActsBlades.js";
import { RUSH_CARDS } from "./dataArenaMoveActsRush.js";
import { DIVE_CARDS } from "./dataArenaMoveActsDive.js";
import { SHOT_CARDS } from "./dataArenaMoveActsShots.js";
import { GROUND_CARDS } from "./dataArenaMoveActsGround.js";

const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
/** The third batch: one card a move, played on the stage of dataArenaMoveActKit.js. */
export const MOVE_CARDS = Object.freeze({ ...BLADE_CARDS, ...RUSH_CARDS, ...DIVE_CARDS, ...SHOT_CARDS, ...GROUND_CARDS });

/** Shows per move. `beat` = seconds between the arena's two shots. `pressed` = how flat the move's older body cue squeezes the
 * whole drawing, in the wind-up and after it: taken back here, the frames themselves crouch and rear up. */
export const MOVE_SHOWS = Object.freeze({
  "pb-138": Object.freeze({ shows: Object.freeze(["raise", "swing", "focus"]), beat: 0.58, speed: 758, range: 473, pressed: Object.freeze([0.34, 0.28]) }),
  ...MOVE_ACTS,
  ...Object.fromEntries(Object.entries(MOVE_CARDS).map(([id, card]) => [id, card.act]))
});

// ---------------------------------------------------------------- which show
const counts = new Map(), playing = new Map(), turns = new Map();
let nextShow = null, seatOf = null, toldShow = null;

/** The show number `count` of a move picks: any but the one before it. */
export function showAt(moveId, count) {
  const total = MOVE_SHOWS[moveId]?.shows.length ?? 0;
  if (!total) return null;
  return MOVE_SHOWS[moveId].shows[showTurn(moveId, total, count)];
}

/** The show of this cast. The body and the jet both ask with the same cast, whichever comes first. */
export function moveShow(moveId, casterId, actionId) {
  if (!MOVE_SHOWS[moveId] || actionId == null) return null;
  const key = `${casterId}:${actionId}:${moveId}`, held = playing.get(key);
  if (held) return held;
  const who = `${seatOf?.(casterId) ?? casterId}:${moveId}`, count = (counts.get(who) ?? -1) + 1;
  counts.set(who, count);
  const show = { moveId, name: nextShow ?? toldShow?.(actionId) ?? showAt(moveId, count), side: noise(`${moveId}/${count}`) % 2 ? 1 : -1, windup: null, clock: null, speciesId: null, casterId: null, speed: null, tall: null, ended: null, shiftX: 0, shiftY: 0, x: 0, y: 0 };
  nextShow = null;
  playing.set(key, show);
  if (playing.size > 12) playing.delete(playing.keys().next().value);
  return show;
}
/** For a move whose own script tells it in `total` ways, one after the other: which one this cast is (0 first). Counted like
 *  the shows, so both devices of an online match agree. Without a named cast it is the first. */
/** The names the rules use for those ways, in the same order. */
export const TURN_NAMES = Object.freeze({ "pb-266": Object.freeze(["sweep", "pour"]) });
export function castTurn(moveId, casterId, actionId, total = 2) {
  if (casterId == null || actionId == null) return 0;
  const key = `${casterId}:${actionId}:${moveId}`;
  if (turns.has(key)) return turns.get(key);
  const said = TURN_NAMES[moveId]?.indexOf(toldShow?.(actionId)) ?? -1;
  if (said >= 0) { turns.set(key, said); return said; }
  const who = `turn:${seatOf?.(casterId) ?? casterId}:${moveId}`, count = (counts.get(who) ?? -1) + 1;
  counts.set(who, count); turns.set(key, count % total);
  if (turns.size > 12) turns.delete(turns.keys().next().value);
  return count % total;
}
/** Who moves the body of a move with shows: 'own' = the show alone, 'after' = the older body cue helps until the cast closes. */
export function showsOwnBody(moveId) { const it = MOVE_SHOWS[moveId]; return it ? (it.own ? "own" : "after") : null; }
/** Review and tests: name the show of the next cast. */
export function setNextMoveShow(name) { nextShow = name; }
export function resetMoveShows() { counts.clear(); playing.clear(); turns.clear(); nextShow = seatOf = toldShow = null; }
/** A new match: every count starts at 0. `seat(casterId)` names a fighter in words both devices of an online match share: on
 *  its own device all three partners of a player have one id, on the other one three. `told(actionId)`: the show the rules
 *  have chosen for this cast, where it matters to them how a move travels (dataArenaReactions.js), else null. */
export function openMoveShows(seat = null, told = null) { resetMoveShows(); seatOf = seat; toldShow = told; }

// ---------------------------------------------------------------- the partner's own frames
// A look = frames of one clip (looped while it lasts) and where the water leaves the body then:
// f = ahead of the feet, h = above the floor, both in body heights.
// step = how far these frames were drawn ahead of the feet (a melee frame rushes at its foe): [sideways, up and down the
// field]. A partner that stands and sprays is held back by as much.
const look = (clip, count, frames, f, h, step = [0, 0]) => Object.freeze({ clip, phases: Object.freeze(frames.map((i) => i / (count - 1))), f, h, step: Object.freeze(step) });
const COMMON_LOOKS = Object.freeze({
  gather: look("charge", 10, [0, 2, 4, 6, 8], 0.36, 0.5),
  low: look("ranged", 12, [5, 6], 0.42, 0.34),
  level: look("ranged", 12, [5, 6, 7], 0.44, 0.48),
  lift: look("special", 12, [4, 5], 0.38, 0.62),
  high: look("special", 12, [5, 6, 7], 0.3, 0.76)
});
// Measured on the partner's own sheets.
const LOOKS = Object.freeze({
  // 潮鳴蛙: "ranged" opens the mouth down at the floor, "special" rears up with the mouth to the sky.
  "species-090": Object.freeze({
    gather: look("charge", 10, [0, 2, 4, 6, 8], 0.44, 0.42),
    low: look("ranged", 12, [5, 7, 9], 0.44, 0.27, [0.27, 0.18]),
    level: look("ranged", 12, [4, 6], 0.44, 0.36, [0.27, 0.18]),
    lift: look("special", 10, [4, 6], 0.38, 0.66, [-0.14, 0]),
    high: look("special", 10, [5, 7], 0.32, 0.8, [-0.14, 0])
  }),
  // 鋼城守衛: the arm is the cannon. "melee" braces with it low, "ranged" holds it level and swings it overhead.
  "species-084": Object.freeze({
    gather: look("charge", 10, [0, 2, 4, 6, 8], 0.32, 0.4),
    low: look("melee", 13, [7, 8, 9], 0.44, 0.36, [0.78, 0.61]),
    level: look("ranged", 12, [5, 6, 7], 0.52, 0.5, [0.07, 0.1]),
    lift: look("ranged", 12, [3], 0.4, 0.68),
    high: look("ranged", 12, [2], 0.26, 0.86)
  })
});
const lookOf = (show, name) => (LOOKS[show.speciesId] ?? COMMON_LOOKS)[name];

// ---------------------------------------------------------------- the shows
// Time: below 0 in wind-ups before the release (-1 = the cast begins), from 0 in seconds after it.
// The two shots count at about 0.24 and 1.0: the first blow holds the fight for 0.13 while the water runs on.
// aim: [time, turn in degrees, reach as a share of the way to the target, height of the point aimed at in body heights].
// A negative reach is a fixed distance in body heights: the floor before the feet.
const SHOWS = Object.freeze({
  // 低頭再抬頭: head down, water hits the floor at the feet, runs out to the target, then the head pulls it up.
  raise: Object.freeze({
    pose: [[-1, "gather"], [-0.62, "low"], [0.36, "level"], [0.52, "lift"], [0.7, "high"], [1.14, "level"]],
    aim: [[-0.6, 0, -0.62, 0], [-0.34, 0, -0.8, 0], [-0.02, 0, 1, 0.34], [0.14, 0, 0.96, 0.2], [0.26, 0, 0.62, 0], [0.38, 0, 0.72, 0], [0.56, 0, 1, 0.42],
      // The head only comes all the way up once the second shot has met the body.
      [0.72, 0, 1, 0.6], [0.88, 0, 1, 0.72], [0.99, 0, 0.94, 1.6], [1.12, 0, 0.8, 2.5]],
    width: [[-0.6, 0.7], [0, 1], [0.3, 0.9], [0.6, 1.2], [1.12, 0.9]], emit: [-0.6, 1.12],
    lean: [[-1, 0], [-0.6, 0.16], [0.3, 0.12], [0.7, -0.2], [1.06, -0.24], [1.38, 0]]
  }),
  // 左右甩: thrown from one side through the target to the other and back.
  swing: Object.freeze({
    pose: [[-1, "gather"], [-0.66, "low"], [-0.12, "level"], [0.2, "low"], [0.5, "level"], [0.8, "low"], [1.12, "level"]],
    aim: [[-0.62, -62, 0.6, 0], [-0.34, -56, 0.8, 0], [0.03, 0, 1, 0.42], [0.21, 46, 0.95, 0], [0.36, 54, 0.8, 0], [0.56, 44, 0.85, 0], [0.77, 0, 1, 0.42],
      [0.95, -46, 0.95, 0], [1.12, -58, 0.6, 0]],
    width: [[-0.62, 0.75], [0, 1.05], [0.3, 0.9], [0.77, 1.15], [1.12, 0.7]], emit: [-0.62, 1.12],
    lean: [[-1, 0], [-0.6, 0.1], [0, 0.04], [0.3, 0.1], [0.58, 0], [0.9, 0.1], [1.3, 0]]
  }),
  // 由散變細再爆開: a loose spray closes to one hard thread, stops for a breath, then bursts out thick.
  focus: Object.freeze({
    pose: [[-1, "gather"], [-0.66, "level"], [0.4, "gather"], [0.52, "lift"], [0.66, "level"], [1.12, "low"]],
    aim: [[-0.62, 0, 0.45, 0], [0, 0, 1, 0.4], [0.3, 0, 1, 0.4], [0.5, 0, 1, 0.5], [0.62, 0, 1, 0.42], [1.08, 0, 1.05, 0.1]],
    spread: [[-0.62, 30], [-0.36, 24], [-0.02, 0]],
    width: [[-0.62, 0.42], [-0.05, 0.5], [0.05, 0.66], [0.38, 0.5], [0.5, 1.5], [0.64, 2.1], [1.08, 1.3]], emit: [-0.62, 1.08], pause: [0.4, 0.52],
    lean: [[-1, 0], [-0.5, 0.06], [0.36, 0.14], [0.5, 0.18], [0.6, -0.22], [1.1, -0.06], [1.38, 0]]
  })
});

const track = (keys, u, column = 1) => {
  if (u <= keys[0][0]) return keys[0][column];
  for (let i = 1; i < keys.length; i++) if (u < keys[i][0]) {
    const a = keys[i - 1], b = keys[i];
    return mix(a[column], b[column], ease((u - a[0]) / (b[0] - a[0])));
  }
  return keys.at(-1)[column];
};
const facingOf = (heading) => reviewedDirection(Math.cos(heading), Math.sin(heading));
// Up and down the field the arena leaves the shadow where a rushing frame lands, so a frame that rushes far is only held
// back sideways; the other ways take the level frames.
const lookFor = (show, name, facing) => { const own = lookOf(show, name); return own.step[1] > 0.3 && /[UD]/.test(facing) ? lookOf(show, "level") : own; };
const poseAt = (show, u, facing) => {
  let held = SHOWS[show.name].pose[0], next = null;
  for (const key of SHOWS[show.name].pose) if (key[0] <= u) held = key; else { next = key; break; }
  const now = lookFor(show, held[1], facing), then = next ? lookFor(show, next[1], facing) : now;
  // The spout glides over the last twelfth of a second before the frame changes.
  const lead = next ? (next[0] < 0 ? 0.25 : 0.12) : 1, k = next ? ease(clamp(1 - (next[0] - u) / lead)) : 0;
  let f = mix(now.f, then.f, k), h = mix(now.h, then.h, k);
  // The arena closes the cast before the water is out; the body then holds the older cue's level frame, pressed flat.
  if (show.ended != null && u > show.ended) {
    const level = lookOf(show, "level"), away = ease(clamp((u - show.ended) / 0.1));
    f = mix(f, level.f + level.step[0], away); h = mix(h, level.h * (1 - MOVE_SHOWS[show.moveId].pressed[1]), away);
  }
  return { look: now, f, h };
};

/** The body at this moment: the drawn frame, the way it faces and a small lean. Null when the show is over. */
export function sampleShowBody(show, { action, time, speciesId, angle, anticipation = 0, body = null }) {
  if (MOVE_CARDS[show.moveId]) return sampleCardBody(MOVE_CARDS, show, { action, time, angle, anticipation, body });
  if (MOVE_ACTS[show.moveId]) return sampleActBody(show, { action, time, angle, anticipation, body });
  show.speciesId = speciesId ?? show.speciesId;
  show.windup = Math.max(0.06, action.windup ?? 0.45);
  // An ultimate's cut-in runs before the wind-up (`anticipation` goes to 1 in it): it plays the drawing-in and the first
  // water at the feet, the wind-up itself plays the rest.
  const led = clamp(anticipation) * 0.46, wound = clamp((time - action.startedAt) / show.windup);
  const u = action.releasedAt == null ? -1 + led + (1 - led) * wound : Math.max(0, time - action.releasedAt);
  show.clock = u; show.ended = null;
  const script = SHOWS[show.name];
  if (u > 1.38) return null;
  const turn = track(script.aim, u) * show.side * Math.PI / 180, heading = angle + turn, facing = facingOf(heading);
  const { look: now } = poseAt(show, u, facing), frame = now.phases[Math.floor(time / 0.075) % now.phases.length];
  const lean = track(script.lean, u), sign = Math.cos(angle) >= 0 ? 1 : -1, press = Math.abs(lean);
  const tall = show.tall ?? 72, [before, after] = MOVE_SHOWS[show.moveId].pressed;
  const pressed = action.releasedAt == null ? before * ease(Math.max(clamp(anticipation), wound)) : after;
  show.shiftX = -(facing.includes("R") ? 1 : facing.includes("L") ? -1 : 0) * now.step[0] * tall;
  show.shiftY = -(facing.includes("D") ? 1 : facing.includes("U") ? -1 : 0) * now.step[1] * tall;
  const kick = u >= 0 ? Math.exp(-u * 12) + (u >= 0.58 ? Math.exp(-(u - 0.58) * 9) * (show.name === "focus" ? 1.7 : 1) : 0) : 0;
  return {
    pose: now.clip, phase: frame, direction: facing,
    motion: { dx: show.shiftX - Math.cos(heading) * 7 * kick, dy: show.shiftY - Math.sin(heading) * 4 * kick, lift: 0,
      scaleX: (1 + press * 0.22) / (1 + pressed * 0.5), scaleY: (1 - Math.max(0, lean) * 0.4 + Math.max(0, -lean) * 0.2) / (1 - pressed), tilt: sign * lean * 0.55 }
  };
}

// ---------------------------------------------------------------- the water
const TILE = 90, HALF = 8.5;       // the drawn stream piece: usable length and half its height

/** Where the stream is `age` after release (negative before). Points run from the mouth to where the water ends. */
export function jetPath({ show, u, body, foe = null, angle, speed, turn = 0, reachMax = 473, struck = true }) {
  const script = SHOWS[show.name], W = show.windup ?? 0.45, H = body.height;
  const seconds = (v) => (v < 0 ? v * W : v), back = (s) => (s < 0 ? s / W : s), now = seconds(u);
  const [first, last] = script.emit.map(seconds), gap = script.pause?.map(seconds);
  // The shot flies straight along `angle`. A foe that stepped aside is not aimed at; the water falls on the floor.
  const c0 = Math.cos(angle), s0 = Math.sin(angle), fx = foe ? foe.x - body.x : 0, fy = foe ? foe.y - body.y : 0;
  const along = fx * c0 + fy * s0, aside = Math.abs(fx * s0 - fy * c0), met = Boolean(foe) && along > 20 && along < reachMax + 50 && aside < 46;
  const target = met ? along : Math.min(reachMax, 400), points = [];
  let end = "air";
  for (let d = 0; d <= 760; d += 12) {
    const left = now - d / speed;
    if (left < first) break;
    if (left > last || (gap && left > gap[0] && left < gap[1])) { if (points.length) break; continue; }
    const v = back(left), yaw = angle + (track(script.aim, v, 1) * show.side + turn) * Math.PI / 180, reachKey = track(script.aim, v, 2);
    const spout = poseAt(show, v, facingOf(yaw)), cy = Math.cos(yaw), sy = Math.sin(yaw), ahead = spout.f * H;
    const reach = Math.max(24, reachKey < 0 ? -reachKey * H - ahead : reachKey * target - ahead), k = d / reach;
    const high = track(script.aim, v, 3) * H * (met || track(script.aim, v, 3) > 1 ? 1 : 0), arch = Math.min(34, reach * 0.05) + high * 0.12;
    const x = body.x + cy * (ahead + d), y = body.y + sy * (ahead * 0.6 + d);
    let z = spout.h * H + (high - spout.h * H) * k + 4 * arch * k * (1 - k);
    if (z <= 0) { z = 0; points.push({ x, y, z, d }); end = "floor"; break; }
    points.push({ x, y, z, d });
    if (met && struck && Math.abs(x - foe.x) < foe.height * 0.2 + 8 && Math.abs(y - foe.y) < 24 && z < foe.height * 0.95) { end = "foe"; break; }
  }
  return { points, end, met, target };
}

// Whole pieces on the straight, shorter ones round a bend, so the drawn pixels are squeezed only where it turns.
function drawPath(g, points, half, age, { under = 0, alpha = 1 } = {}) {
  let i = 0, piece = 0;
  while (i < points.length - 1) {
    const a = points[i], grow = 0.72 + 0.5 * clamp(a.d / 320), scale = Math.max(0.35, half * grow / HALF);
    const way = (p, q) => Math.atan2(q.y - q.z - p.y + p.z, q.x - p.x), start = way(a, points[i + 1]);
    let j = i + 1;
    while (j < points.length - 1) {
      const n = points[j + 1], bend = way(points[j], n) - start;
      if (Math.hypot(n.x - a.x, n.y - n.z - a.y + a.z) > TILE * scale * 0.72 || Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend))) > 0.2) break;
      j++;
    }
    const b = points[j], length = Math.hypot(b.x - a.x, b.y - b.z - a.y + a.z);
    if (length > 1) g.part?.("estuary", "pressure-stream", (age * 4 + piece * 0.19) % 1, a.x, a.y - a.z,
      { rotation: way(a, b), scaleX: Math.max(0.12, length / TILE * 1.3), scaleY: scale, alpha, layer: a.d < under ? "under" : "top" });
    i = j; piece++;
  }
}
function drawShadow(g, points) {
  for (let i = 2; i < points.length; i += 3) {
    const p = points[i]; if (p.z < 6) continue;
    g.under?.ellipse(Math.round(p.x), Math.round(p.y), 13, 5).fill({ color: 0x0b1a2c, alpha: 0.2 * clamp(1 - p.z / 260, 0.25, 1) });
  }
}
const part = (g, clip, phase, x, y, o) => g.part?.("estuary", clip, clamp(phase, 0, 0.999), x, y, o);

export function createMoveShowEffects(live) {
  // The arena gives the chest, 42 % of the way up the drawn body.
  const bodyOf = (at) => at && { x: at.x, y: at.footY ?? at.y + 34, height: clamp(((at.footY ?? at.y + 34) - at.y) / 0.42, 48, 170) };
  // One picture for the whole move: the wind-up and the release each draw their own share of the same clock.
  function play({ show, follow, foe, angle, life, clock }) {
    const base = MOVE_SHOWS[show.moveId], wet = [];
    let before = null, still = 0;
    live(life, (h, t, dt, g) => {
      const at = follow?.(), body = bodyOf(at); if (!body) return;
      // The body as it stood when the cast began: its height while a frame crouches or rears is in the frame's own numbers.
      body.height = show.tall ??= clamp(body.height, 56, 150);
      show.x = body.x; show.y = body.y;
      const u = clock(h.age);
      // The body stops asking for frames when the arena closes the cast (a blow that lands only holds it for about eight).
      still = show.clock === before ? still + 1 : 0; before = show.clock;
      if (u > 0 && show.clock != null && show.ended == null && still > 10) { show.ended = u; show.shiftX = show.shiftY = 0; }
      body.x -= show.shiftX;
      const rival = bodyOf(foe?.()), script = SHOWS[show.name];
      const yaw = angle + track(script.aim, u) * show.side * Math.PI / 180, spout = poseAt(show, u, facingOf(yaw));
      const mx = body.x + Math.cos(yaw) * spout.f * body.height, my = body.y + Math.sin(yaw) * spout.f * body.height * 0.6 - spout.h * body.height;
      const behind = Math.sin(yaw) < -0.35 ? body.height * 0.5 : 0;
      // Water drawn in before the jet starts, and again in the breath before the burst.
      const drawIn = u < script.emit[0] ? (u + 1) / (script.emit[0] + 1) : script.pause && u > script.pause[0] && u < script.pause[1] ? (u - script.pause[0]) / (script.pause[1] - script.pause[0]) : null;
      if (drawIn != null) {
        for (let i = 0; i < 7; i++) {
          const q = (drawIn * 1.6 + i / 7) % 1, a = i * 2.4 + drawIn * 3, r = body.height * 0.62 * (1 - q);
          part(g, "break-foam", q, mx + Math.cos(a) * r, my + Math.sin(a) * r * 0.7, { scale: 0.35 + 0.35 * q, layer: behind ? "under" : "top" });
        }
        part(g, "break-foam", drawIn, mx, my, { scale: 0.6 + drawIn * 0.7, layer: behind ? "under" : "top" });
      }
      // The arena's shot starts and ends at the edge of the bodies: this much faster, the drawn water arrives with it.
      const gap = rival ? Math.hypot(rival.x - body.x, rival.y - body.y) : base.range, speed = show.speed ?? clamp(base.speed * gap / Math.max(60, gap - 98), base.speed, 2400);
      const spread = script.spread ? track(script.spread, u) : 0, half = 15 * track(script.width, u);
      const loose = spread > 1.5 ? [-1, -0.5, 0, 0.5, 1] : [0];
      let main = null;
      for (const lane of loose) {
        const path = jetPath({ show, u, body, foe: rival, angle, speed, turn: lane * spread, reachMax: base.range, struck: u > 0 });
        if (path.points.length < 2) continue;
        if (lane === 0) main = path;
        drawShadow(g, path.points);
        drawPath(g, path.points, half, h.age + lane, { under: behind });
        const tip = path.points.at(-1), size = half / 15;
        if (path.end === "floor") {
          // The floor throws it up: a crown where it lands and foam that stays behind on the way it ran.
          part(g, "impact-spray", (h.age * 3.2 + lane) % 1, tip.x, tip.y, { scale: 1.6 * size + 0.4, flip: Math.cos(yaw) < 0 ? -1 : 1 });
          part(g, "impact-spray", (h.age * 3.2 + lane + 0.5) % 1, tip.x, tip.y + 2, { scale: 1.2 * size + 0.3, flip: Math.cos(yaw) < 0 ? 1 : -1 });
          const lastWet = wet.at(-1);
          if (!lastWet || Math.hypot(tip.x - lastWet.x, tip.y - lastWet.y) > 20) wet.push({ x: tip.x, y: tip.y, born: h.age, size });
        } else if (path.end === "foe") {
          part(g, "impact-spray", (h.age * 4) % 1, tip.x, tip.y - tip.z + 14, { scale: 2.4 * size + 0.6, flip: Math.cos(yaw) < 0 ? 1 : -1 });
          part(g, "break-foam", (h.age * 3) % 1, tip.x, tip.y - tip.z, { scale: 1.3 * size + 0.4 });
        } else part(g, "break-foam", (h.age * 4) % 1, tip.x, tip.y - tip.z, { scale: 1.1 * size + 0.3 });
      }
      // A little foam at the mouth hides where the first piece begins.
      if (main) part(g, "break-foam", (h.age * 5) % 1, mx, my, { scale: 0.55 + half / 30, layer: behind ? "under" : "top" });
      for (let i = wet.length - 1; i >= 0; i--) {
        const w = wet[i], q = (h.age - w.born) / 0.75;
        if (q >= 1) { wet.splice(i, 1); continue; }
        g.under?.ellipse(Math.round(w.x), Math.round(w.y), 20 * w.size + 8, 8 * w.size + 3).fill({ color: 0x2b86b8, alpha: 0.3 * (1 - q) });
        if (q < 0.55) part(g, "break-foam", q / 0.55, w.x, w.y, { scale: (0.9 + 0.5 * w.size) * (1 - q * 0.5), layer: "under" });
      }
    });
  }
  return Object.freeze({ ...createMoveActEffects(live, moveShow), ...createCardScripts({ live, moveShow, cards: MOVE_CARDS }), ...Object.fromEntries(Object.keys(MOVE_SHOWS).filter((moveId) => !MOVE_ACTS[moveId] && !MOVE_CARDS[moveId]).map((moveId) => {
    let waiting = [], unnamed = 0;
    // The world map does not say whose cast it is, and its bodies do not act the show: the water plays all the same.
    const showOf = (at) => moveShow(moveId, at.casterId ?? "map", at.casterId != null && at.actionId != null ? at.actionId : ++unnamed);
    return [moveId, Object.freeze({
      cast({ follow, foe = null, angle = 0, windup = 0.45 }) {
        const at = follow?.(), show = at && showOf(at); if (!show) return;
        show.windup = Math.max(0.06, windup); show.casterId = at.casterId; show.x = at.x; show.y = at.footY ?? at.y;
        waiting = waiting.filter((other) => at.casterId == null || other.casterId !== at.casterId).slice(-5); waiting.push(show);
        play({ show, follow, foe, angle, life: Math.max(0.24, windup) + 0.02, clock: (age) => Math.min(-0.001, show.clock ?? -1 + age / show.windup) });
      },
      // The arena reports each of the two shots; one picture covers both.
      release({ follow, foe = null, angle = 0 }) {
        const at = follow?.(); if (!at || !waiting.length) return;
        const near = (other) => Math.hypot(other.x - at.x, other.y - (at.footY ?? at.y)), show = waiting.reduce((a, b) => (near(b) < near(a) ? b : a));
        if (near(show) > 90) return;
        waiting = waiting.filter((other) => other !== show);
        const aimed = foe?.();
        if (aimed?.flight > 0.02) show.speed = clamp(Math.hypot(aimed.x - at.x, (aimed.footY ?? aimed.y) - (at.footY ?? at.y)) / aimed.flight, 600, 2600);
        play({ show, follow, foe, angle, life: 1.38, clock: (age) => age });
      },
      projectile() {}
    })];
  })) });
}
