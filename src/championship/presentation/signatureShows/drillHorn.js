// 裂地重裝衝 of the rock dinosaur (UL28). Something digs along under the floor, from the dinosaur to the foe and once round it;
// the ground cracks, and a horn of stone as high as a tower turns its way out behind the foe and throws it up, again and again.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `drill-horn`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const DRILL_HORN = Object.freeze({pack: 'drill-horn', strike: 86, lands: [94], latest: 164, ticks: 186, after: 86, echo: 26, leave: 132});

export function drawDrillHorn(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = DRILL_HORN;
  if (!parts.ready(pack) || tick < 0 || since >= DRILL_HORN.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - DRILL_HORN.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.62, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // it hits on while it turns: stones for each time
    const n = Math.round(since - age) % 97; // which hit it is, the same as long as it is seen
    if (age < 20) still('burst', 7, 2 + Math.floor(age / 4), to.x, heart, {layer: 'top', scale: big * 0.62});
    for (let i = 0; i < 9; i++) { const t = (age - some(i, 7 + n) * 4) / 22; if (t > 0 && t < 1) still('rock', 4, Math.floor(age / 4 + i) % 4, to.x + (some(i, 8 + n) * 2 - 1) * 110 * t * big, to.y - (60 + 80 * some(i, 6)) * Math.sin(Math.PI * t) * big, {layer: i % 3 ? 'top' : 'under', scale: big * 0.8}); }
  }
  if (since >= DRILL_HORN.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('crack', 4, 3, to.x, to.y, {layer: 'under', alpha}); if (blown >= 0) still('drill', 12, 3, to.x, to.y - 8 * big, {layer: 'under', alpha});
    return true;
  }

  // The way of the mound: straight to the foe, then round it until it strikes (the battle takes its time here: tick 94 to 170).
  const way = t => { if (t < 0.6) { const k = t / 0.6; return {x: mix(from.x + flip * 20 * size, to.x - flip * 78 * big, k), y: mix(from.y, to.y, k) + 5 * Math.sin(k * 9) * big}; } const a = Math.PI * (1 - (t - 0.6) / 0.4 * 1.5); return {x: to.x + flip * Math.cos(a) * 78 * big, y: to.y + Math.sin(a) * 26 * big}; };
  const run = Math.max(0, (tick - 14) / 60), gone = clamp(1 - blown / 8);
  if (tick >= 14 && blown < 8) for (let k = 5; k >= 0; k--) { // the head and what it leaves behind
    const t = run - k * 0.045; if (t < 0) continue;
    const p = way(t); still('mound', 4, Math.floor(tick / 4 + k) % 4, p.x, p.y, {layer: p.y > to.y + 2 ? 'top' : 'under', scale: big * (0.86 - k * 0.11) * gone, flip: k % 2 ? 1 : -1});
  }
  if (tick >= 60 && blown < 78) still('crack', 4, tick < 72 ? Math.floor((tick - 60) / 6) : 2 + Math.floor(tick / 5) % 2, to.x, to.y + 2 * big, {layer: 'under', scale: big * 1.12, alpha: clamp((78 - blown) / 14)});
  // 0-2 comes up, 3-6 turns, 7-11 to pieces.
  if (blown >= 0 && blown < 74) { still('drill', 12, blown < 4 ? Math.floor(blown / 1.34) : blown < 54 ? 3 + Math.floor(tick / 2.5) % 4 : 7 + Math.floor((blown - 54) / 4), to.x + (blown > 0 && blown < 54 ? (tick % 4 < 2 ? 1 : -1) * big : 0), to.y - 8 * big, {layer: 'under', scale: big * 1.02}); }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.04});

  for (let i = 0; i < 40; i++) { // earth off the mound; stones and embers after the blow, and once more when the horn breaks
    const early = i < 14, late = i >= 28, age = early ? tick - 18 - i * 3.6 : blown - (late ? 52 : 0) - some(i, 1) * 7, life = early ? 16 : late ? 24 : 28 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, rock = early ? i % 2 : i % 3 > 0, p = early ? way(clamp((18 + i * 3.6 - 14) / 60)) : to;
    const x = p.x + side * (early ? 26 * t : 16 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = p.y + (early ? 0 : (some(i, 4) - 0.4) * 44 * big) - (early ? 34 : 70 + 100 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)) * big;
    still(rock ? 'rock' : 'ember', 4, rock ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', scale: big * (early ? 0.55 : 1), flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the charge: nothing moves its body. */
export const show = Object.freeze({...DRILL_HORN, draw: drawDrillHorn});
