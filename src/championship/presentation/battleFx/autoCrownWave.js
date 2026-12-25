// 潮冠巨浪 (battle record 394, the whale's ultimate) in the normal battle.
//
// The whale sinks, the water swells in front of it, its weight comes down and the swell stands up as a crown of five
// spikes, runs at the foe and breaks over it. The art is one 3D wave baked to pixels (pack crown-wave,
// scripts/vfx/water). Presentation only: the battle keeps its own launch, flight and contact. The wave starts with the
// last moments of the special's prelude, runs while the launch is under way and breaks on the contact the battle reports.
// It runs in the battle's own time: while that stands still (another special, a held room battle) it rolls on the spot.
import {createBattleTime} from './battleTime.js';

export const CROWN_WAVE_MOVE = 394;
export const CROWN_WAVE_PACK = 'crown-wave';

const LEAD_TICKS = 26, RISE_MS = 700, RUN_MS = 980, BREAK_MS = 980, CROSS_MS = 170, SPRING_MS = 260, LOST_MS = 260, LONGEST_MS = 4000;
const CREST = 104, STANDS = 1.35; // art pixels from the floor to the highest spike; how many bodies high the wave stands
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function createCrownWaves({parts, reducedMotion = false}) {
  const waves = new Map(); // caster slot -> its wave
  const spent = new Map(); // caster slot -> the launch whose wave has broken: one cast, one wave
  const ticks = createBattleTime('ticks'), clock = createBattleTime('clock');

  /** Where the wave is going: what the battle's own flight aims at, else the nearest foe. */
  function goalOf(wave, view, bodies, rect, scale) {
    if (wave.targetSlot != null) return bodies.get(wave.targetSlot) ?? null;
    const actor = view.nativeLifecycle?.effectActors?.find(a => a.origin?.slot === wave.slot && a.origin.moveId === CROWN_WAVE_MOVE && a.point);
    const at = actor ? {x: rect.x + actor.point[0] / 4096 * scale, groundY: rect.y + actor.point[1] / 4096 * scale} : wave.from;
    let best = null, gap = Infinity;
    for (const body of bodies.values()) if (body.team !== wave.team && !body.down && body.width > 0) {
      const far = Math.hypot(body.x - at.x, body.groundY - at.groundY); if (far < gap) { gap = far; best = body; }
    }
    return best;
  }

  function update(view, bodies, dt, rect, scale) {
    const active = (view.nativeLifecycle?.active ?? []).filter(a => a.moveId === CROWN_WAVE_MOVE && a.phase !== 'DONE');
    const cue = view.specialPrelude, ticked = ticks(view, dt), fought = clock(view, dt);
    for (const [slot, object] of spent) if (!active.some(a => a.ownerSlot === slot && a.object === object)) spent.delete(slot);
    for (const launch of active) {
      const slot = launch.ownerSlot, body = bodies?.get(slot);
      let wave = waves.get(slot);
      const waiting = launch.phase === 'PRELUDE', left = waiting && cue?.slot === slot ? cue.endFrame - cue.frame : 0;
      if (wave && wave.object !== launch.object && wave.broken != null) wave = null;
      if (!wave) {
        if (spent.get(slot) === launch.object || !(body?.width > 0) || body.down || (waiting && (!cue || left > LEAD_TICKS)) || !parts.ready(CROWN_WAVE_PACK)) continue;
        wave = {slot, team: body.team, object: launch.object, side: Math.sign(body.facing) || 1, age: 0, rolled: 0, sprung: null, broken: null, lost: 0,
          from: {x: body.x, groundY: body.groundY}, size: body.height * STANDS / CREST};
        waves.set(slot, wave);
      }
      if (!waiting && wave.sprung == null) wave.sprung = 0;
    }
    for (const [slot, wave] of waves) {
      const body = bodies?.get(slot);
      const gone = dt > 0 ? cue?.slot === slot ? ticked : fought : 0; // the fight's clock rests while its own special is shown
      wave.age += gone;
      if (wave.age >= RISE_MS) wave.rolled += dt;
      if (wave.sprung != null) wave.sprung += gone;
      if (wave.broken == null) {
        const goal = goalOf(wave, view, bodies, rect, scale);
        if (goal && wave.sprung == null) wave.side = Math.sign(goal.x - wave.from.x) || wave.side;
        // It swells where the whale is, not where the whale was when it began to sink.
        if (body && wave.sprung == null) wave.from = {x: body.x, groundY: body.groundY};
        const start = {x: wave.from.x + wave.side * (body?.width ?? 0) * 0.42, y: wave.from.groundY + (body?.height ?? 0) * 0.06};
        // Slowly at first, then faster, up to the near side of the foe. The battle's own hit falls 0.1 to 1.2 s after the
        // release: a wave that is still on its way then crosses the rest while it breaks.
        const end = goal ? {x: goal.x - wave.side * goal.width * 0.5, y: goal.groundY + goal.height * 0.06} : start;
        const run = clamp(((wave.sprung ?? 0) - 140) / RUN_MS) ** 1.7;
        wave.at = {x: mix(start.x, end.x, run), y: mix(start.y, end.y, run)};
        const alive = active.some(a => a.ownerSlot === slot && a.object === wave.object);
        wave.lost = alive ? 0 : wave.lost + dt;
        if (wave.lost > LOST_MS || wave.age > LONGEST_MS) wave.broken = 0; // nobody was there: it breaks where it is
      } else wave.broken += dt;
      if (wave.broken != null) spent.set(slot, wave.object);
      if (wave.broken >= BREAK_MS || !wave.at) { waves.delete(slot); continue; }
      draw(wave);
    }
  }

  function draw(wave) {
    const {at, side, size} = wave, look = {scale: size, flip: side};
    if (reducedMotion) return parts.draw(CROWN_WAVE_PACK, wave.broken == null ? 'roll' : 'crash', wave.broken == null ? 0 : clamp(wave.broken / BREAK_MS, 0, 0.99), at.x, at.y, {...look, alpha: 0.85});
    if (wave.broken != null) {
      const t = clamp(wave.broken / BREAK_MS, 0, 0.99), cross = 1 - (1 - clamp(wave.broken / CROSS_MS)) ** 2, end = wave.end ?? at;
      // Once it lies flat the fighters stand in the foam, not behind it.
      return parts.draw(CROWN_WAVE_PACK, 'crash', t, mix(at.x, end.x, cross), mix(at.y, end.y, cross), {...look, layer: t > 0.34 ? 'under' : 'top'});
    }
    if (wave.age < RISE_MS) return parts.draw(CROWN_WAVE_PACK, 'rise', clamp(wave.age / RISE_MS, 0, 0.99), at.x, at.y, look);
    return parts.draw(CROWN_WAVE_PACK, 'roll', (wave.rolled / 480) % 1, at.x, at.y, look);
  }

  return {
    update,
    /** The battle's own hit: the crest comes down on whoever was struck. */
    contact(c, bodies) {
      const wave = waves.get(c.slot);
      if (c.moveId !== CROWN_WAVE_MOVE || !wave?.at) return false;
      if (wave.broken == null) {
        const body = bodies?.get(c.targetSlot);
        wave.targetSlot = c.targetSlot; wave.broken = 0;
        // The crest lies ahead of the foot it is drawn from, so the foot stops short of the foe.
        if (body) wave.end = {x: body.x - wave.side * body.width * 0.22, y: body.groundY + body.height * 0.06};
      }
      return true;
    },
    /** True for the battle's plain effect sprites of a cast that has, or had, its wave. */
    owns: origin => origin?.moveId === CROWN_WAVE_MOVE && (waves.has(origin.slot) || spent.has(origin.slot)),
    /** How the whale's body goes with it: down with the swell, up with the blow. */
    body(slot) {
      const wave = waves.get(slot);
      if (!wave || reducedMotion || (wave.sprung ?? 0) >= SPRING_MS) return null;
      const down = smooth(wave.age / (LEAD_TICKS / 60 * 1000)), k = wave.sprung == null ? down : down * Math.cos(clamp(wave.sprung / SPRING_MS) * Math.PI * 1.5) * (1 - clamp(wave.sprung / SPRING_MS));
      return {squashX: 1 + 0.12 * k, squashY: 1 - 0.24 * k};
    },
    size: () => waves.size,
    clear: () => { waves.clear(); spent.clear(); }
  };
}
