// 霜洋焰流 of the sea dragon. Water spreads under the foe and a breaker as high as a house rears up behind it and curls over
// its head; at its highest it freezes from foot to claws, cold flames on it; a stroke of the tail, and all the ice comes down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ice-wave`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const ICE_WAVE = Object.freeze({pack: 'ice-wave', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

export function drawIceWave(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ICE_WAVE;
  if (!parts.ready(pack) || tick < 0 || since >= ICE_WAVE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ICE_WAVE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = {x: to.x - flip * 12 * big, y: to.y - 8 * big}; // its claws hang over the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('sea', 11, 6, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('wave', 20, 12, foot.x, foot.y, {layer: 'under', flip, alpha}); else still('burst', 7, 2, to.x, to.y, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 14 && blown < 34) still('sea', 11, tick < 26 ? Math.floor((tick - 14) / 4) : tick < 60 ? 3 + Math.floor(tick / 5) % 3 : blown < 14 ? 6 + Math.floor(tick / 6) % 2 : 8 + Math.floor((blown - 14) / 6.7), to.x, to.y, {layer: 'under', flip});
  // 0-4 rises, 5-7 rolls, 8-11 freezes, 12-13 ice, 14-15 cracks, 16-19 falls to pieces.
  if (tick >= 24 && blown < 16) {
    const i = tick < 44 ? Math.floor((tick - 24) / 4) : tick < 54 ? 5 + Math.floor((tick - 44) / 3.4) : tick < 66 ? 8 + Math.floor((tick - 54) / 3) : tick < 78 ? 12 : blown < 0 ? 14 + Math.min(1, Math.floor((tick - 78) / 4)) : 16 + Math.floor(blown / 4);
    const shake = i === 14 || i === 15 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, fall = blown > 0 ? (blown / 16) ** 2 * 90 * big : 0;
    still('wave', 20, i, foot.x + shake, foot.y + fall, {layer: 'under', flip});
  }
  if (tick >= 60 && blown < 6) for (let i = 0; i < 5; i++) { // cold flames on the ice
    const age = tick - 60 - i * 3; if (age < 0) continue;
    const u = i / 4; still('flame', 6, age < 6 ? Math.floor(age / 3) : 2 + Math.floor(age / 4 + i) % 3, foot.x + flip * (-104 + 150 * u) * big, foot.y - (112 + 56 * Math.sin(Math.PI * (0.18 + 0.62 * u))) * big, {layer: 'under', scale: big * (0.8 + 0.25 * some(i, 1))});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, to.y + 10 * big, {layer: 'top', scale: big * 1.05});

  for (let i = 0; i < 38; i++) { // spray while it rears up; blocks, splinters and drops when it comes down
    const early = i < 10, age = early ? tick - 28 - i * 2.4 : blown - some(i, 1) * 9, life = early ? 22 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, way = some(i, 3) * 2 - 1;
    if (early) { still('drop', 4, Math.floor(t * 4), foot.x + flip * (-110 + 120 * t + 60 * some(i, 4)) * big, foot.y - (60 + 110 * Math.sin(Math.PI * t * 0.8) * (0.6 + 0.5 * some(i, 5))) * big, {layer: i % 2 ? 'top' : 'under'}); continue; }
    const kind = i % 3 === 0 ? 'chunk' : i % 3 === 1 ? 'splinter' : 'drop', count = kind === 'chunk' ? 6 : 4, high = i % 2 ? 150 : 40, floor = to.y + (some(i, 6) - 0.4) * 44 * big;
    const y = t < 0.7 ? to.y - high * big + (floor - to.y + high * big) * (t / 0.7) ** 2 - (i % 2 ? 10 : 90) * big * Math.sin(Math.PI * t / 0.7) : floor - 12 * big * Math.sin(Math.PI * (t - 0.7) / 0.3);
    still(kind, count, kind === 'drop' ? Math.floor(t * 4) : Math.floor(age / 3 + i) % count, to.x + way * (40 + 110 * t) * big, y, {layer: i % 3 ? 'top' : 'under', flip: way < 0 ? -1 : 1, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the stroke of the tail: nothing moves its body. */
export const show = Object.freeze({...ICE_WAVE, draw: drawIceWave});
