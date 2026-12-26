// 迅風連擊 of the swift-wind wolf (MA11, move 174). The ribbons of its ears wind round the amber of its collar into a giant
// pinwheel over its head. It spins until it throws streaks of light, flies low at the foe and cuts it in passing; it turns in the
// air, comes back through it, and once more. At the end the ribbons let go and flutter away.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wheel flies in any direction; each later
// hit in `again` is a cut of its own, chosen by when it comes (pack `wind-mill`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WIND_MILL = Object.freeze({pack: 'wind-mill', strike: 86, latest: 112, ticks: 170, after: 70, echo: 24, leave: 132});

const CUTS = ['R', 'DR', 'D', 'UR'], FLIES = 66, TURNS = [20, 38]; // when it sets off, and when it has come back

export function drawWindMill(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = WIND_MILL;
  if (!parts.ready(pack) || tick < 0 || since >= WIND_MILL.after && !again.length) return false;
  const {size, heart, flip, angle} = layout(show), blown = since ?? Math.min(tick - WIND_MILL.strike, -0.01), waits = since == null && tick >= WIND_MILL.strike, big = size * clamp(Math.max(to.height / 108, to.width / 108) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const way = Math.abs(angle) > 65 ? 2 : angle > 20 ? 1 : angle < -20 ? 3 : 0;

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 6, 3, to.x, heart, {layer: 'top', scale: big * 0.7, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // each later pass: a cut across the last one, and a small whirl
    if (age >= 20) continue;
    const turn = Math.round(blown - age), other = CUTS[(way + (turn < 30 ? 1 : 3)) % 4], side = turn < 30 ? -flip : flip;
    if (age < 16) still(`cut-${other}`, 4, Math.floor(age / 4), to.x, heart, {layer: 'top', flip: side, scale: big * 0.86});
    still('burst', 6, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 4), to.x, heart, {layer: age < 4 ? 'under' : 'top', flip: side, scale: big * 0.7});
  }
  if (since >= WIND_MILL.after) return true;

  // Its way: it hangs over its master, draws back a little, flies through the foe, and loops round it.
  const start = {x: from.x, y: from.y - 150 * size}, goal = {x: to.x, y: to.y - 58 * big}, dx = goal.x - start.x, dy = goal.y - start.y, far = Math.hypot(dx, dy), ux = far > 1 ? dx / far : flip, uy = far > 1 ? dy / far : 0;
  const at = when => {
    if (when < 0) { const k = clamp((when + WIND_MILL.strike - FLIES) / (WIND_MILL.strike - FLIES)), back = 26 * size * smooth((when + WIND_MILL.strike - 54) / 10) * (1 - smooth(k * 3)); return {x: mix(start.x, goal.x, k ** 1.7) - ux * back, y: mix(start.y, goal.y, k ** 1.7) - uy * back - 10 * Math.sin(k * Math.PI) * big}; }
    const [a, b] = TURNS, out = when < a ? Math.sin(when / a * Math.PI) : when < b ? -0.86 * Math.sin((when - a) / (b - a) * Math.PI) : 0.5 * smooth((when - b) / 12), side = when < b ? 26 * Math.sin(when / (when < a ? a : b - a) * Math.PI * 2) * big : 0;
    return {x: goal.x + (ux * out * 138 - uy * side / big) * big, y: goal.y + (uy * out * 104 + ux * side / big * 0.7) * big - (when > b ? 34 * smooth((when - b) / 26) * big : 0)};
  };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    const spot = blown < 0 ? start : goal; still('wheel', 8, 0, spot.x, spot.y, {layer: 'under', flip, alpha}); if (blown >= 0) still(`cut-${CUTS[way]}`, 4, 1, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  const when = waits ? (tick - WIND_MILL.strike) % TURNS[1] : blown, here = at(when);
  if (tick >= FLIES + 3 && blown < 34) { // wind behind it
    const last = at(when - 4), age = (tick - FLIES) % 8; if (when < 0) still(`gust-${CUTS[way]}`, 4, Math.floor(age / 2), last.x - ux * 40 * big, last.y + (34 - uy * 30) * big, {layer: 'under', flip, scale: big * 0.95});
  }
  if (tick >= 14 && blown < 62) {
    const grow = clamp((tick - 14) / 30), bob = tick < 54 ? 3 * Math.sin(tick / 5) * size : 0;
    const [clip, count, i] = tick < 38 ? ['form', 6, Math.floor((tick - 14) / 4)] : blown >= 40 ? ['apart', 5, Math.floor((blown - 40) / 4.4)] : tick < 58 ? ['wheel', 8, Math.floor((tick - 38) / (tick < 48 ? 2 : 1.4)) % 8] : ['fast', 4, Math.floor(tick / 1.5) % 4];
    still(clip, count, i, here.x, here.y + bob, {layer: 'under', flip, scale: mix(size, big, clamp((tick - FLIES) / 16)) * (0.86 + 0.22 * grow)});
  }
  if (blown >= 0 && blown < 24) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.3 : 1.04)});
  if (blown >= -2 && blown < 16 && !waits) still(`cut-${CUTS[way]}`, 4, Math.max(0, Math.floor(blown / 4)), to.x, heart, {layer: blown < 0 ? 'top' : 'under', flip, scale: big * 1.08});

  for (let i = 0; i < 44; i++) { // lights drawn into the wheel; scraps it leaves on its way; scraps and lights at the foe and at the end
    const kind = i < 12 ? 0 : i < 20 ? 1 : i < 34 ? 2 : 3, age = [tick - 10 - i * 3.6, tick - FLIES - 3 - (i - 12) * 2.2, blown - some(i, 1) * 5 - (i % 3) * TURNS[0] * 0.95, blown - 40 - some(i, 1) * 5][kind], life = [22, 24, 24, 24][kind]; if (age < 0 || age >= life || kind < 2 && blown > 6) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, clip = kind === 0 ? 'spark' : i % 3 ? 'scrap' : 'spark', count = clip === 'scrap' ? 6 : 4;
    const born = kind === 1 ? at(FLIES + 3 + (i - 12) * 2.2 - WIND_MILL.strike) : kind === 3 ? here : kind === 0 ? start : goal, r = kind === 0 ? 120 * (1 - t) * size : (24 + (kind === 1 ? 50 : 112) * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, turn = a + (kind === 0 ? 2.4 * t : 0.9 * t);
    still(clip, count, clip === 'scrap' ? Math.floor(age / 3 + i) % 6 : Math.min(3, Math.floor(t * 4)), born.x + Math.cos(turn) * r, born.y + Math.sin(turn) * r * 0.76 + (kind ? 40 * t * t * big : 0), {layer: kind === 0 || i % 3 === 0 ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: big * (clip === 'scrap' ? 1.05 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WIND_MILL, draw: drawWindMill});
