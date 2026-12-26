// 狼爵幻爪 of the wolf count (UL32). A silver crescent with a rose window rises behind the foe; three shades of the count come
// at it out of three sides, strike one after the other and go out like light; then the real cuts show, and the moon is cut too.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `silver-moon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SILVER_MOON = Object.freeze({pack: 'silver-moon', strike: 86, lands: [109], latest: 112, ticks: 168, after: 66, leave: 132});

// Where each shade comes from (across, down the floor) and when it strikes.
const SHADES = Object.freeze([[-1, 0.12, 54], [1, 0.2, 66], [-0.9, -0.3, 78]]);

export function drawSilverMoon(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SILVER_MOON;
  if (!parts.ready(pack) || tick < 0 || since >= SILVER_MOON.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SILVER_MOON.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('moon', 12, blown < 0 ? 4 : 6, to.x, to.y, {layer: 'under', alpha}); if (blown >= 0) still('slash', 7, 2, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  if (tick >= 10 && blown < 30) still('veil', 7, tick < 22 ? Math.floor((tick - 10) / 4) : blown < 14 ? 3 : 4 + Math.floor((blown - 14) / 5.4), to.x, to.y, {layer: 'under'});
  // 0-3 comes, 4 stands, 5 the light of the cut, 6 cut in three, 7-11 falls.
  if (tick >= 16 && blown < 34) {
    const i = tick < 32 ? Math.floor((tick - 16) / 4) : blown < 0 ? 4 : blown < 3 ? 5 : blown < 12 ? 6 : 7 + Math.floor((blown - 12) / 4.5), up = smooth((tick - 16) / 20);
    still('moon', 12, i, to.x - 8 * big, to.y + (22 * (1 - up) + (blown > 12 ? 0.05 * (blown - 12) ** 2 : 0)) * big, {layer: 'under'});
  }
  for (const [across, down, hits] of SHADES) {
    const age = tick - (hits - 14); if (age < 0 || age >= 27) continue;
    const way = Math.sign(across), far = 170 * big + to.width * 0.3, near = 62 * size + to.width * 0.4, runs = clamp(age / 14) ** 1.4;
    const x = to.x + across * mix(far, near, runs), y = to.y + down * mix(110, 46, runs) * big, i = age < 13 ? 0 : age < 19 ? 4 : 5 + Math.floor((age - 19) / 2.7);
    still('shade', 8, i, x, y, {layer: down > 0 ? 'top' : 'under', scale: size * 0.84, flip: way > 0 ? 1 : -1, alpha: age < 5 ? age / 5 : i > 4 ? 0.8 : 1});
    if (age >= 14 && age < 25) still('slash', 7, 2 + Math.floor((age - 14) / 2.2), to.x - way * 6 * big, heart, {layer: 'top', scale: big * 0.5, flip: -way});
  }
  if (blown >= 0 && blown < 30) still('slash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * 1.1});

  for (let i = 0; i < 34; i++) { // lights that rise to the moon; slivers of it afterwards
    const early = i < 12, age = early ? tick - 26 - i * 4 : blown - 8 - some(i, 1) * 10, life = early ? 30 : 26 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, sliver = !early && i % 3 > 0, clip = sliver ? 'sliver' : 'glint';
    const x = to.x + side * (early ? 30 + 66 * some(i, 3) : 16 + 124 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = early ? to.y - (10 + 120 * t) * big : mix(to.y - (50 + 140 * some(i, 4)) * big, to.y + (some(i, 5) - 0.4) * 40 * big, t * t);
    still(clip, 4, sliver ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the leap: nothing moves its body. */
export const show = Object.freeze({...SILVER_MOON, draw: drawSilverMoon});
