// 闇巡飛彈 of the shadow beast (UL37). A black moon with a burning eye flies out of a hole in the floor and hunts: once round the
// foe with a pack of little ones behind it, straight through, out and back from the other side, and it breaks on the way home.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `dark-glaive`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const DARK_GLAIVE = Object.freeze({pack: 'dark-glaive', strike: 86, lands: [85, 72, 0.41], latest: 112, ticks: 176, after: 74, echo: 24, leave: 132});

export function drawDarkGlaive(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = DARK_GLAIVE;
  if (!parts.ready(pack) || tick < 0 || since >= DARK_GLAIVE.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - DARK_GLAIVE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) for (const age of again) if (age < 26) still('slash', 6, 2, to.x, heart - 10 * big, {layer: 'top', scale: big * 0.74, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) if (age < 22) still('slash', 6, Math.floor(age / 3.7), to.x, heart - 10 * big, {layer: 'top', flip: Math.round(since - age) % 2 ? 1 : -1, scale: big * 0.74}); // each of the others: a cut
  if (since >= DARK_GLAIVE.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('glaive', 12, 0, to.x, heart, {layer: 'under', flip, alpha}); if (blown >= 0) still('slash', 6, 2, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  const wide = 112 * big + to.width * 0.3, start = {x: from.x + flip * 24 * size, y: from.y - 30 * size};
  // Its way: out of the hole, round the foe, through it at the blow, out to the far side, back through, home.
  const way = (t, b) => {
    if (b < 0) {
      if (t < 34) { const k = smooth((t - 18) / 16); return {x: mix(start.x, to.x - flip * wide, k), y: mix(start.y, heart, k) - 46 * Math.sin(Math.PI * k) * big, front: true}; }
      if (t < 80) { const a = Math.PI * (1 + 2 * (t - 34) / 46); return {x: to.x + flip * Math.cos(a) * wide, y: heart + Math.sin(a) * 36 * big, front: Math.sin(a) > 0}; }
      const k = clamp((t - 80) / 6) ** 2; return {x: mix(to.x - flip * wide, to.x, k), y: heart, front: k < 0.8};
    }
    if (b < 26) { const k = Math.sin(Math.PI * b / 26); return {x: to.x + flip * k * wide * 1.15, y: heart - 34 * Math.sin(Math.PI * 2 * b / 26) * big, front: false}; }
    const k = clamp((b - 26) / 26); return {x: to.x - flip * wide * k * 1.05, y: heart - 40 * k * big, front: k > 0.2};
  };
  if (tick >= 8 && tick < 46) still('gate', 5, Math.floor((tick - 8) / 4) < 3 ? Math.floor((tick - 8) / 4) : 3 + Math.floor(tick / 5) % 2, start.x, from.y, {layer: 'under', scale: size * 0.8, alpha: clamp((46 - tick) / 8)});
  if (tick >= 18) for (let k = 5; k >= 1 && blown < 24; k--) { // the pack behind it
    const lag = k * 4.4, late = blown < 0 ? tick - lag : blown - lag, p = blown < 0 || late < 0 ? way(blown < 0 ? late : DARK_GLAIVE.strike + late, -1) : way(0, late); if (blown < 0 && late < 18) continue;
    still('small', 8, Math.floor(tick / 2 + k) % 8, p.x, p.y + (k % 2 ? 13 : -13) * big, {layer: p.front ? 'top' : 'under', flip, scale: big * (1.06 - k * 0.09)});
  }
  if (tick >= 18 && blown < 56) { // 0-7 turns, 8-11 to pieces
    const p = way(tick, blown); still('glaive', 12, blown < 40 ? Math.floor(tick / 2) % 8 : 8 + Math.floor((blown - 40) / 4), p.x, p.y, {layer: p.front ? 'top' : 'under', flip, scale: big * mix(0.4, 1, smooth((tick - 18) / 14))});
  }
  for (const [at, side] of [[0, 1], [25, -1]]) if (blown >= at && blown < at + 24) still('slash', 6, Math.floor((blown - at) / 4), to.x, heart - 6 * big, {layer: blown - at < 4 ? 'under' : 'top', flip: flip * side, scale: big * 1.06});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.02});

  for (let i = 0; i < 36; i++) { // sparks behind it; splinters after both cuts
    const early = i < 12, age = early ? tick - 24 - i * 4.6 : blown - (i % 2 ? 0 : 25) - some(i, 1) * 5, life = early ? 14 : 22 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 4 < 2 ? 1 : -1, shard = !early && i % 3 > 0, p = early ? way(24 + i * 4.6, -1) : {x: to.x, y: to.y};
    const x = p.x + side * (early ? 14 * t : 14 + 138 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = p.y + (early ? 20 * t * big : (some(i, 4) - 0.4) * 42 * big - (40 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.8 * t)) * big);
    still(shard ? 'shard' : 'spark', 4, shard ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the throw: nothing moves its body. */
export const show = Object.freeze({...DARK_GLAIVE, draw: drawDarkGlaive});
