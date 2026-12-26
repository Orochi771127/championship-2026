// 煉獄門擺鐮 (the scythe bearer's special). A crack glows under the foe and two pillars of fire rise beside it; a black iron
// beam drops onto them, and from it hangs his own scythe, as tall as the gate. It swings through the foe like a pendulum,
// then the scythe burns away, the beam falls in pieces and the fires sink.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `fire-scythe`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const FIRE_SCYTHE = Object.freeze({pack: 'fire-scythe', strike: 86, latest: 112, ticks: 176, after: 74, leave: 132});

const LONG = 168, HALF = 78; // the scythe's length and half the gate, as drawn
const POSES = 13, FIRST = 4, HIT = 5; // its swing: 13 pictures from 78 degrees back to 78 forward; at the hit the blade is in the foe

export function drawFireScythe(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FIRE_SCYTHE;
  if (!parts.ready(pack) || tick < 0 || since >= FIRE_SCYTHE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FIRE_SCYTHE.strike, -0.01);
  // The gate is as wide as the foe needs, and the blade passes at the height of its heart.
  const big = size * clamp(to.height / (120 * size), 0.85, 1.35), wide = HALF * big, top = heart - (LONG - 18) * big;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (tick >= 14 && blown < (reducedMotion ? 26 : 40)) still('crack', 6, tick < 24 ? 0 : blown < 16 ? 1 : 2 + Math.floor((blown - 16) / 6), to.x, to.y, {layer: 'under'});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 24) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const at of [-1, 1]) still('pillar', 13, 5, to.x + at * wide, to.y, {layer: 'under', alpha});
    still('beam', 9, 3, to.x, top, {layer: 'under', alpha}); still('scythe', 22, FIRST + (blown < 0 ? 0 : POSES - 1), to.x, top, {layer: 'under', flip, alpha});
    if (blown >= 0) still('cut', 6, 2, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  for (const at of [-1, 1]) {
    const age = tick - 22 - (at * flip > 0 ? 5 : 0), sink = blown - 36 - (at * flip > 0 ? 4 : 0);
    if (age >= 0 && sink < 20) still('pillar', 13, sink >= 0 ? 9 + Math.floor(sink / 5) : age < 15 ? Math.floor(age / 3) : 5 + Math.floor(age / 4) % 4, to.x + at * wide, to.y, {layer: 'under', scale: big * 1.12});
  }
  if (tick >= 40 && blown < 50) {
    const drop = tick - 40, fall = blown - 26;
    still('beam', 9, fall >= 0 ? 4 + Math.floor(fall / 24 * 5) : Math.min(3, Math.floor(drop / 3)), to.x, top, {layer: 'under'});
  }
  // It hangs back, creaks a little further, and comes down.
  if (tick >= 50 && blown < 40) {
    const burn = tick - 50, back = blown < -9, gone = blown - 18;
    const i = gone >= 0 ? FIRST + POSES + Math.floor(gone / 22 * 5) : burn < 12 ? Math.floor(burn / 3) : back ? FIRST + (tick < 68 ? 1 : 0) : FIRST + Math.round(blown < 0 ? HIT * smooth((blown + 9) / 9) ** 1.4 : HIT + (POSES - 1 - HIT) * (1 - (1 - clamp(blown / 13)) ** 2));
    // Before the foe only while the blade goes through it.
    still('scythe', 22, i, to.x, top, {layer: blown > -4 && blown < 5 ? 'top' : 'under', flip});
  }
  if (blown >= -3 && blown < 14) still('wind', 5, blown < 0 ? 0 : 1 + Math.floor(blown / 3.6), to.x, top, {layer: 'under', flip});
  if (blown >= 0 && blown < 24) still('cut', 6, Math.floor(blown / 4), to.x, heart, {layer: 'top', flip, scale: big * 1.1});

  // Embers: up from the fires, and out of the cut.
  for (let i = 0; i < 20; i++) {
    const fires = i < 10, age = fires ? (tick - 30 - i * 5) % 42 : blown - some(i, 1) * 3; if (age < 0 || age >= 42 || (fires && (tick < 30 + i * 5 || blown > 30))) continue;
    const t = age / 42, x = fires ? to.x + (i % 2 ? 1 : -1) * wide + (some(i, 2) - 0.5) * 34 * big + Math.sin(age / 6 + i) * 5 * big : to.x + flip * (30 + 96 * some(i, 3)) * big * (1 - (1 - t) ** 2);
    const y = fires ? to.y - (40 + 150 * t) * big : heart + (-46 * some(i, 4) * Math.sin(Math.PI * Math.min(1, t * 1.5)) + 62 * t * t) * big;
    draw('ember', t, x, y, {layer: fires ? 'under' : 'top'});
  }
  return true;
}

/** His own drawings carry the leap and the stroke: nothing moves his body. */
export const show = Object.freeze({...FIRE_SCYTHE, draw: drawFireScythe});
