// Flight made out of drawings that already exist (WING_FLIGHT_20261223, Owner 2026-12-23: 「可以用這些圖來另外幫他們串成
// 新的動作，起飛的、降落的，只要動作是類似的就可以再把它東湊西湊變成一個新的動作」). No new art: each partner's own
// crouching, wing-beating and settling drawings, whatever they were drawn for, strung together again. The clips they come
// from keep their own use and are not changed.
//
// One row a partner: 3v3 take-off | 3v3 wing beat (loops) | 3v3 landing | ranch and hunt take-off | wing beat | landing.
// 3v3 drawings are the same pose in all eight headings: mv move, id idle, ch charge, me melee, ra ranged, sp special, then
// the drawing's place in its clip (`me2-8` a run, `mv*` the whole clip). Ranch and hunt: `clip.drawing` of the main set.
// MA17 has no ranch drawing with open wings, so there it walks.
import { wingedPartner } from '../contracts/wingedPartners.js';

const ROWS = Object.freeze({
  AW01: 'me1|me2-5|me11-13|12.1 14.1|14.1 21.1|22.1',
  AW04: 'me0 me1|me1-4|me11-13|24.1 21.1|11.0 11.1|22.1',
  AW06: 'me1|me2-8|me9|7.0 7.1|9.1 9.2|36.0',
  AW09: 'me3 me4|me5-10|me11-13|36.0 4.0|7.0 5.0|36.0',
  AW12: 'id0 mv0|mv0-5|id0|12.1 7.0|20.0 21.0|12.1',
  AW14: 'me1 me2|ch0 ch1 ra2 ra3 ch4 ch5 ra4 ra5|me13|12.1 2.1|20.0 21.1|12.1',
  AW19: 'me13 id0|mv0-5|me13|14.1 2.1|2.1 35.0|12.1',
  AW23: 'me0 me1|mv0-4|me2|14.1 2.1|2.0 2.1|12.1',
  AW27: 'ra0|mv0-7|id0|2.1|2.0 2.1|0.1',
  AW33: 'ra1 ra2 ra3|ra4-10|me11|36.0 7.0|4.0 11.1|36.0',
  AW39: 'me3 me4|ra7-10|me3|12.1 1.1|4.0 20.0|12.1',
  AW40: 'me3|sp3-10|me3|36.0 12.0|4.0 20.0|36.0',
  AW41: 'me1 me2|sp2-8|me2|36.0 12.0|4.0 21.0|36.0',
  AW42: 'me11|me4-10|me11|36.0 12.1|20.0 4.0|36.0',
  AW44: 'me3 me0|mv0-5|me3|12.1 7.1|4.0 21.0 20.0 21.0|11.1',
  AW47: 'ra0|mv0-7|id0|2.1|2.0 2.1|0.1',
  AW48: 'me1|me2-8|me9|12.1 7.0|27.0 7.1|12.1',
  GR20: 'me4 me5|ch0-9|me13|7.0 7.1|8.0 8.1|2.1',
  GR22: 'id0 mv0|mv*|id0|0.1 7.0|7.0 24.1|0.1',
  GR27: 'mv0 mv1 mv3|mv3 mv4|mv5 mv6|9.1 12.1|20.0 18.1|9.1',
  GR29: 'me4 me5|ch0-9|me13|2.1 0.1|2.0 2.1|12.1',
  GR30: 'me1 me3|ra1-8|me12 me13|8.1 7.1|4.0 33.1|8.1',
  GR31: 'me1 me3|ra1-8|me12 me13|12.0 7.1|4.0 7.0 7.1 7.0|9.1',
  MA01: 'me4 me5|ch0-9|me13|24.1 8.1|20.0 21.0|28.1',
  MA03: 'id0 mv0|mv0-5|id0|7.0 14.1|11.0 7.1|7.0',
  MA08: 'ra0 ra1|sp0-6|sp0|8.1 8.0|11.0 11.1|14.1',
  MA09: 'me1 me2|ch0-9|me0|5.0 4.0|11.0 20.0|5.0',
  MA17: 'id0 mv0|mv0-5|id0|||',
  MA23: 'id0 mv0|mv*|id0|12.1 5.0|20.0 7.0|12.1',
  MA28: 'me1 ra1 ra2|mv0-2|id0|14.1 9.1|20.0 4.0|12.1',
  MA29: 'me4 me5|ch0-9|me13|8.1 9.1|7.0 20.0|9.1',
  MA30: 'me1 me3|ra1-8|me12 me13|8.0 8.1|33.1 11.0|8.1',
  MA37: 'me1 me3|ra1-8|me12 me13|14.1 12.1|2.0 2.1|12.0',
  MA40: 'me4 me5|ch0-9|me13|7.1 11.1|4.0 20.0|11.1',
  MA43: 'me4 me5|me7-12|me13|12.1 2.1|20.0 4.0|12.1',
  MA44: 'me4 me5|ch0-9|me13|8.1 2.0|11.0 2.0|8.1',
  MA48: 'me1 me3|ra1-8|me12 me13|14.1 12.1|2.0 2.1|12.0',
  MA51: 'me4 me5|me7-12|me13|8.1 12.0|4.0 11.1|12.0',
  MA53: 'me1 me3|ra1-8|me12 me13|12.1 24.0|7.1 9.1|24.1',
  MA58: 'me0 me1|me2-4|mv0|14.1 7.0|4.0 11.1|14.1',
  UL02: 'me4 me1|me1 me2 me3 me2|me12|9.0 30.1|26.0 11.1|9.0',
  UL03: 'me2 me4|ch0-9|me10|7.1 8.0|29.1 30.1|32.0',
  UL05: 'me2 me5|me5-10|me11|14.1 29.1|4.0 11.1|32.0',
  UL06: 'sp0 sp1|sp2-9|sp10|31.0 12.0|33.1 4.0|12.0',
  UL09: 'me0 me1|mv2 mv3 mv4 mv3|me2|7.0 33.0|11.0 2.1|28.1',
  UL10: 'me2 me3 me4 me5|me6-11|sp3 sp4|7.1 5.0|33.1 33.0|32.0',
  UL12: 'me4 me1|me1 me2 me3 me2|me12|12.1 33.1|10.1 11.1|12.1',
  UL15: 'me0 me1|ra6-12|me9|7.0 30.1|4.0 8.1|7.0',
  UL26: 'ra0 ra1|ra2-9|ra10|12.0 27.0|33.1 4.0|12.0',
  UL31: 'ra4 sp1|mv0-4|ra4|12.1 26.0|2.0 2.1|12.1'
});
const ACTIONS = Object.freeze({ mv: 'move', id: 'idle', ch: 'charge', me: 'melee', ra: 'ranged', sp: 'special' });
const BEAT = Object.freeze([70, 140]), PAIR_BEAT = 150; // ms a drawing; two drawings alone beat slower

/** The drawings named by one cell, or null when any of them is missing (that partner then keeps walking). */
function arenaFrames(document, direction, cell) {
  const frames = [];
  for (const part of cell.split(' ').filter(Boolean)) {
    const [, short, first, last, all] = /^([a-z]{2})(?:(\d+)(?:-(\d+))?|(\*))$/.exec(part) ?? [];
    const clip = document.clips.find((c) => c.mode === 'arena' && c.action === ACTIONS[short] && c.direction === direction);
    if (!clip) return null;
    const from = all ? 0 : Number(first), to = all ? clip.frames.length - 1 : Number(last ?? first);
    for (let i = from; i <= to; i++) { if (!clip.frames[i]) return null; frames.push(clip.frames[i]); }
  }
  return frames.length ? frames : null;
}
/** Redrawn sets (2026-12-24) carry their own flight as three 3v3 clips, because the cells above name drawings of the old attacks. */
const OWN_FLIGHT = Object.freeze(['fly-up', 'fly', 'fly-down']);
function ownArenaFlight(document, direction) {
  const clips = OWN_FLIGHT.map((action) => document.clips.find((c) => c.mode === 'arena' && c.action === action && c.direction === direction));
  return clips.every((clip) => clip?.frames.length) ? clips.map((clip) => clip.frames) : null;
}
function fieldFrames(document, cell) {
  const frames = [];
  for (const part of cell.split(' ').filter(Boolean)) {
    const [clipId, index] = part.split('.').map(Number), frame = document.clips.find((c) => c.mode === 'main' && c.id === `main:${clipId}`)?.frames[index];
    if (!frame) return null;
    // Some of these drawings come from being hit; the red or black flash of that stays behind.
    const { effect, ...plain } = frame;
    frames.push(plain);
  }
  return frames.length ? frames : null;
}
const beatOf = (frames) => frames.length <= 2 ? frames.map(() => PAIR_BEAT)
  : frames.map((f) => Math.min(BEAT[1], Math.max(BEAT[0], Number(f.durationMs) || 90)));
/**
 * Attack drawings lean out over the spot the body stands on, each by its own amount. Strung together they would slide
 * back and forth, so every flight drawing is moved until its middle is where the walking body's middle is, and stands as
 * high above the ground line: gathering and settling drawings one by one, the wing beat as a whole (it keeps its own
 * rise and fall, up to BEAT_RISE of the body's height: a leaping blow would bounce). `offset` is in the drawing's own pixels, as the loader reads it.
 */
const BEAT_RISE = .15;
function steady(document, walk, up, fly, down) {
  // The published file lists its drawings; the loader keys them by name.
  const art = Array.isArray(document.frames) ? (id) => document.frames.find((a) => a.id === id) : (id) => document.frames[id];
  const box = (frame, own = [0, 0]) => {
    const a = art(frame.assetId);
    if (!a?.density) return null;
    const [x, y, w, h] = a.trim ?? [0, 0, ...a.sourceSize], turn = a.mirrorX === true ? -1 : 1;
    return { middle: turn * (x + w / 2 - a.origin[0] + own[0]) / a.density, foot: (y + h - a.origin[1] + own[1]) / a.density, tall: h / a.density, density: a.density, turn };
  };
  const mean = (list, key) => list.reduce((sum, item) => sum + item[key], 0) / list.length;
  const boxes = [walk?.map((frame) => box(frame, frame.offset)), ...[up, fly, down].map((frames) => frames.map((frame) => box(frame)))];
  if (boxes.some((list) => !list?.length || list.includes(null))) return [up, fly, down];
  const middle = mean(boxes[0], 'middle'), foot = mean(boxes[0], 'foot'), beatFoot = mean(boxes[2], 'foot'), most = BEAT_RISE * mean(boxes[0], 'tall');
  return [up, fly, down].map((frames, part) => frames.map((frame, i) => {
    const own = boxes[part + 1][i], rise = part === 1 ? Math.max(-most, Math.min(most, own.foot - beatFoot)) : 0, dy = foot + rise - own.foot;
    return Object.freeze({ ...frame, offset: Object.freeze([own.turn * (middle - own.middle) * own.density, dy * own.density]) });
  }));
}
function build(document, walk, cells) {
  if (cells.some((frames) => !frames)) return null;
  const [up, fly, down] = steady(document, walk, ...cells);
  const beat = beatOf(fly);
  return Object.freeze({ up, fly, down, beat, cycle: beat.reduce((sum, ms) => sum + ms, 0) });
}
const pick = (frames, share) => Math.min(frames.length - 1, Math.max(0, Math.floor(share * frames.length)));

/**
 * The drawing for a moment of a flight. `t`: seconds into the phase. `beatMs`: how long the wings have been beating since
 * the take-off, so the beat never restarts between phases. Timing: gather on the ground, open the wings, beat, fold.
 */
export function sampleWingFlight(set, style, phase, t, beatMs) {
  const loop = () => {
    let rest = beatMs % set.cycle, i = 0;
    while (i < set.beat.length - 1 && rest >= set.beat[i]) rest -= set.beat[i++];
    return { frame: set.fly[i], part: 'fly', index: i };
  };
  if (phase === 'TAKEOFF') {
    const share = t / (CROUCH + style.up * 0.5);
    if (share < 1) { const i = pick(set.up, share); return { frame: set.up[i], part: 'up', index: i }; }
    return loop();
  }
  if (phase === 'LAND') {
    const from = style.down * 0.55, share = (t - from) / (style.down - from + TOUCH);
    if (share < 0) return loop();
    const i = pick(set.down, share); return { frame: set.down[i], part: 'down', index: i };
  }
  if (phase === 'FALL') return { frame: set.down[0], part: 'down', index: 0 };
  return loop();
}
const CROUCH = 0.12, TOUCH = 0.12; // the ground part of a take-off and of a landing (dataArenaFlight.js uses the same)

/** 3v3: every heading's flight of one character document, built when it is first asked for. Null: it has no wings. */
export function createArenaFlightArt(document) {
  const winged = wingedPartner(document?.speciesId), row = winged && ROWS[winged.code];
  if (!row || winged.code !== document.displayCode) return null;
  const cells = row.split('|'), sets = new Map();
  const setOf = (direction) => {
    if (!sets.has(direction)) sets.set(direction, build(document, arenaFrames(document, direction, 'mv*'), ownArenaFlight(document, direction) ?? cells.slice(0, 3).map((cell) => arenaFrames(document, direction, cell))));
    return sets.get(direction);
  };
  let beatMs = 0, last = null;
  return Object.freeze({
    setOf,
    reset() { beatMs = 0; last = null; },
    sample({ phase, t }, direction, time, reducedMotion = false) {
      const set = setOf(direction);
      if (!set || !phase || phase === 'GROUND') { last = null; return null; }
      if (last === null || phase === 'TAKEOFF' && t < 0.05) beatMs = 0; else beatMs += Math.max(0, time - last) * 1000;
      last = time;
      const found = sampleWingFlight(set, winged.style, phase, t, reducedMotion ? 0 : beatMs);
      return { ...found.frame, frameIndex: found.index, clipId: `flight:${found.part}:${direction}`, complete: false, action: 'fly', phase: `FLIGHT_${phase}`,
        beat: phase === 'FLY' && !reducedMotion ? beatMs % set.cycle / set.cycle : null };
    }
  });
}

// ---------------------------------------------------------------- ranch and hunt: a way of getting about, never an attack
export const FIELD_FLIGHT = Object.freeze({ walkFirst: 0.9, stopAfter: 0.18, airShare: 0.75, restWalk: 2.6, dropSpeed: 90 });
/**
 * A partner that keeps walking takes off, flies on while it travels, and comes down when it stops or tires; then it walks
 * a while before it flies again. `step(travelling, time)` returns null on the ground or {frame data, lift in native px}.
 */
export function createFieldFlight(document, { reducedMotion = false } = {}) {
  const winged = wingedPartner(document?.speciesId), row = winged && ROWS[winged.code];
  if (!row || winged.code !== document.displayCode || reducedMotion) return null;
  const walk = document.clips.find((c) => c.mode === 'main' && c.id === 'main:2')?.frames;
  const set = build(document, walk, row.split('|').slice(3).map((cell) => fieldFrames(document, cell)));
  if (!set) return null;
  const { style } = winged;
  let phase = 'GROUND', t = 0, walked = 0, still = 0, lift = 0, from = 0, beatMs = 0, last = null, restWalk = FIELD_FLIGHT.walkFirst;
  const enter = (next) => { phase = next; t = 0; from = lift; };
  const smooth = (v) => { const q = Math.min(1, Math.max(0, v)); return q * q * (3 - 2 * q); };
  const ground = () => { phase = 'GROUND'; t = walked = still = lift = beatMs = 0; };
  let dropAt = null;
  return Object.freeze({
    get phase() { return phase; },
    get lift() { return lift; },
    /** Caught, picked up, hurt, eating, on a prop: its own drawing for that, and down in a blink. Returns the height left. */
    drop(time) {
      if (phase !== 'GROUND') { phase = 'GROUND'; t = walked = still = beatMs = 0; dropAt = time; }
      last = null; walked = 0;
      lift = lift > 0 ? Math.max(0, lift - FIELD_FLIGHT.dropSpeed * Math.min(0.1, Math.max(0, time - dropAt))) : 0;
      dropAt = time;
      return lift;
    },
    step(travelling, time) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, time - last)); last = time;
      t += dt;
      if (travelling) { walked += dt; still = 0; } else { still += dt; if (still > FIELD_FLIGHT.stopAfter) walked = 0; }
      if (phase === 'GROUND') {
        // A short stroke or bump can end before it is all the way down: it finishes coming down here.
        if (lift > 0) lift = Math.max(0, lift - FIELD_FLIGHT.dropSpeed * dt);
        if (walked < restWalk) return null;
        beatMs = 0; enter('TAKEOFF');
      }
      beatMs += dt * 1000;
      if (phase === 'TAKEOFF') {
        lift = style.field * smooth((t - CROUCH) / style.up);
        if (t >= CROUCH + style.up) enter('FLY');
      } else if (phase === 'FLY') {
        const bob = Math.sin(beatMs / set.cycle * Math.PI * 2) * style.field * 0.06;
        lift = style.field + bob;
        if (still > FIELD_FLIGHT.stopAfter || t > style.air * FIELD_FLIGHT.airShare) enter('LAND');
      } else if (phase === 'LAND') {
        lift = from * (1 - smooth(t / style.down));
        if (t >= style.down + TOUCH) { ground(); restWalk = FIELD_FLIGHT.restWalk; return null; }
      }
      const found = sampleWingFlight(set, style, phase, t, beatMs);
      return { assetId: found.frame.assetId, ...found.frame, frameIndex: found.index, clipId: `flight:${found.part}`, complete: false, lift, flightPhase: phase };
    }
  });
}
export const WING_FLIGHT_CODES = Object.freeze(Object.keys(ROWS));
