// 時鋼終刻 (the clock knight's special). Wheelwork comes down over the foe with a pendulum of steel; it swings to one side and
// to the other, and each swing lights a part of the ring on the floor; at the third it stops over the foe, the blade is let
// go, and a beam stands where it fell. The blade goes to pieces and the wheelwork is drawn up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `steel-pendulum`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const STEEL_PENDULUM = Object.freeze({pack: 'steel-pendulum', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const START = 26, SWING = 17, FALL = 7; // it starts, one way across, and the fall of the blade (ticks)
const MID = START + SWING * 2.5; // it stops over the foe

export function drawSteelPendulum(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STEEL_PENDULUM;
  if (!parts.ready(pack) || tick < 0 || since >= STEEL_PENDULUM.after) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - STEEL_PENDULUM.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const edge = to.y - to.height * 1.04, axle = edge - 172 * big; // at rest the edge is just over its head

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('count', 7, 3, to.x, to.y, {layer: 'under', alpha});
    if (blown < 0) { still('swing', 11, 5, to.x, axle + 176 * big, {layer: 'top', alpha}); still('hanger', 8, 3, to.x, axle, {layer: 'top', alpha}); } else still('blade', 9, 2, to.x, to.y + 2 * big, {layer: 'under', alpha});
    return true;
  }

  if (tick >= 20 && blown < 14) { // a part of the ring for each swing
    const lit = tick < START + SWING ? 0 : tick < START + SWING * 2 ? 1 : tick < MID ? 2 : 3;
    still('count', 7, blown < 2 ? lit : 4 + Math.floor((blown - 2) / 4), to.x, to.y, {layer: 'under'});
  }
  if (tick >= 14 && blown < 22) still('hanger', 8, tick < START ? Math.floor((tick - 14) / 4) : blown < 10 ? 3 + Math.floor(tick / 4) % 2 : 5 + Math.floor((blown - 10) / 4), to.x, axle, {layer: 'top'});
  if (tick >= START - 4 && blown < -FALL) {
    const deg = tick < START ? 60 : tick < MID ? 60 * Math.cos(Math.PI * (tick - START) / SWING) : 0;
    still('swing', 11, Math.round((60 - deg) / 12), to.x, axle + 176 * big, {layer: 'top', flip});
  }
  if (blown >= -FALL && blown < 36) { // it falls before the foe and stands behind it
    const t = clamp((blown + FALL) / FALL) ** 2, floor = to.y + 3 * big, i = blown < 0 ? Math.floor(tick / 2) % 2 : blown < 16 ? 2 + (blown < 9 ? Math.floor(blown / 2) % 2 : 0) : 4 + Math.floor((blown - 16) / 4);
    still('blade', 9, i, to.x, edge + (floor - edge) * t, {layer: blown < 2 ? 'top' : 'under', scale: big * 1.08});
  }
  if (blown >= 0 && blown < 22) still('beam', 6, blown < 3 ? Math.floor(blown / 1.5) : 2 + Math.floor((blown - 3) / 4.8), to.x, to.y + 6 * big, {layer: 'top'});

  for (let i = 0; i < 22; i++) {
    const age = blown - (i < 12 ? 1 : 16) - some(i, 1) * 5, life = 28 + 18 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, way = (i % 2 ? 1 : -1) * (26 + 100 * some(i, 3)) * big * (1 - (1 - t) ** 3), up = (40 + 90 * some(i, 4)) * big * Math.sin(Math.PI * Math.min(1, t * 1.15)) ;
    still(i % 3 ? 'chip' : 'bolt', 4, Math.floor(age / 4 + i) % 4, to.x + way, to.y - 8 * big + (some(i, 5) - 0.5) * 26 * big - up, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** His own drawings carry the signal and the stroke: nothing moves his body. */
export const show = Object.freeze({...STEEL_PENDULUM, draw: drawSteelPendulum});
