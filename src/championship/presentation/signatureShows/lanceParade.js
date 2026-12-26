// 皇曜聖槍砲 of the knight (UL18). A star of light opens on the floor; seven white lances with blue pennants rise in a half
// circle behind the foe, one after the other, like a guard of honour. They light up, and the knight's own lance comes through.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `lance-parade`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LANCE_PARADE = Object.freeze({pack: 'lance-parade', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawLanceParade(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LANCE_PARADE;
  if (!parts.ready(pack) || tick < 0 || since >= LANCE_PARADE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - LANCE_PARADE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const near = to.x - flip * to.width * 0.1, place = k => { const a = Math.PI * (0.02 + 0.96 * k / 6); return {x: to.x - flip * Math.cos(a) * (84 * big + to.width * 0.24), y: to.y - Math.sin(a) * 34 * big + 6 * big}; };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('star', 4, 2, to.x, to.y, {layer: 'under', alpha}); for (let k = 0; k < 7; k++) { const p = place(k); still('lance', 12, 3, p.x, p.y, {layer: 'under', scale: big * 0.8, alpha}); }
    if (blown >= 0) still('great', 10, 2, near, heart, {layer: 'top', flip, alpha});
    return true;
  }

  if (tick >= 8 && blown < 40) still('star', 4, Math.min(3, Math.floor((tick - 8) / 4)), to.x, to.y, {layer: 'under', alpha: clamp((40 - blown) / 12), scale: big * 1.1});
  for (const k of [3, 2, 4, 1, 5, 0, 6]) { // 0-2 comes up, 3-5 stands, 6-7 lit, 8-11 to pieces; the far ones first
    const age = tick - 16 - k * 5, down = blown - 20 - k * 2.4, p = place(k); if (age < 0 || down >= 16) continue;
    still('lance', 12, down >= 0 ? 8 + Math.floor(down / 4) : age < 9 ? Math.floor(age / 3) : tick > 64 ? 6 + Math.floor(tick / 4 + k) % 2 : 3 + Math.floor(tick / 7 + k) % 3, p.x, p.y, {layer: 'under', scale: big * 0.86});
  }
  // 0-1 out of the light, 2-4 whole, 5-9 to pieces: it stops with its point through the foe.
  if (tick >= 66 && blown < 28) {
    const go = blown < -6 ? 0 : clamp((blown + 6) / 6) ** 2, back = 16 * smooth((tick - 72) / 8), i = tick < 74 ? Math.floor((tick - 66) / 4) : blown < 10 ? 2 + Math.floor(tick / 3) % 3 : 5 + Math.floor((blown - 10) / 3.6);
    still('great', 10, i, mix(to.x - flip * (to.width * 0.5 + 62 * big + back * big), near + flip * (to.width * 0.62 + 12 * big), go), heart, {layer: blown < -1 ? 'top' : 'under', flip});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 36; i++) { // sparks up from the star; white and gold pieces after the blow
    const early = i < 12, age = early ? tick - 14 - i * 4 : blown - some(i, 1) * 8, life = early ? 22 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, chip = !early && i % 3 > 0;
    const x = to.x + side * (early ? 30 + 56 * some(i, 3) : 14 + 142 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big + (early ? 0 : flip * 24 * t * big), y = to.y - (early ? 90 * t : (40 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.8 * t))) * big + (some(i, 4) - 0.4) * 42 * big;
    still(chip ? 'chip' : 'spark', 4, chip ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the thrust: nothing moves its body. */
export const show = Object.freeze({...LANCE_PARADE, draw: drawLanceParade});
