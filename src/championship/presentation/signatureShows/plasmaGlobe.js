// 轟雷核爆 of the thunder-ball core (MA31, move 210). A metal foot with its own lenses rises under the foe, and round it a
// plasma globe closes from below, three orbs of its master on the rim. Threads of lightning run from the middle to the glass and
// chase the foe from all sides. The globe turns white hot, shrinks, and bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `plasma-globe`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const PLASMA_GLOBE = Object.freeze({pack: 'plasma-globe', strike: 86, lands: [85, 75, 0.4], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawPlasmaGlobe(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PLASMA_GLOBE;
  if (!parts.ready(pack) || tick < 0 || since >= PLASMA_GLOBE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - PLASMA_GLOBE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('foot', 10, 3, to.x, to.y + 4 * big, {layer: 'under', alpha}); still('glass', 12, blown < 0 ? 4 : 7, to.x, to.y - 92 * big, {layer: 'under', alpha}); still('plasma', 9, 3, to.x, to.y - 92 * big, {layer: 'under', alpha});
    still('shine', 3, 0, to.x, to.y - 92 * big, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The foot: 0-2 comes up, 3-4 hums, 5 overcharged, 6-9 to pieces.
  if (tick >= 12 && blown < 38) {
    const i = tick < 24 ? Math.floor((tick - 12) / 4) : blown < -10 ? 3 + Math.floor(tick / 5) % 2 : blown < 14 ? 5 : 6 + Math.floor((blown - 14) / 6);
    still('foot', 10, i, to.x + (tick < 24 || blown > -10 && blown < 10 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0), to.y + 4 * big, {layer: 'under'});
  }
  // The globe stands on the foot and stays there while it shrinks: 0-3 closes, 4-5 stands, 6 white hot, 7 cracked, 8-11 to pieces.
  const pull = smooth((blown + 13) / 11), wide = blown < 0 ? 1 - 0.24 * pull : 0.76 + 0.36 * smooth(blown / 5) + 0.1 * smooth((blown - 5) / 16), globe = big * wide, y = to.y + (20 - 112 * wide) * big;
  const thrill = pull > 0 && blown < 3 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
  if (tick >= 24 && blown < 22) {
    const i = tick < 44 ? Math.floor((tick - 24) / 5) : blown < -13 ? 4 + Math.floor(tick / 7) % 2 : blown < -3 ? 6 : blown < 3 ? 7 : 8 + Math.floor((blown - 3) / 4.8);
    still('glass', 12, i, to.x + thrill, y, {layer: 'under', scale: globe});
    if (tick >= 40 && blown < 0) still('shine', 3, tick < 48 ? 0 : [0, 1, 0, 2][Math.floor(tick / 8) % 4], to.x + thrill, y, {layer: 'top', scale: globe});
  }
  // The threads: 0-1 few, 2-5 many, 6-8 wild; and those at the front that chase the foe.
  if (tick >= 44 && blown < 2) {
    const i = tick < 52 ? Math.floor(tick / 4) % 2 : blown < -13 ? 2 + Math.floor(tick / 4) % 4 : 6 + Math.floor(tick / 2) % 3;
    still('plasma', 9, i, to.x + thrill, y, {layer: 'under', scale: globe});
    const step = blown < -13 ? 6 : 3, turn = Math.floor(tick / step);
    if (tick >= 54) for (let k = 0; k < (blown < -13 ? 2 : 3); k++) if (tick % step < step - 1) still('thread', 8, (turn * 3 + k * 3) % 8, to.x + thrill, y, {layer: 'top', scale: globe});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.14});

  for (let i = 0; i < 46; i++) { // sparks about the foot; then glass and sparks
    const early = i < 12, glass = !early && i % 2 === 0, age = early ? tick - 16 - i * 3 : blown - 1 - some(i, 1) * 9, life = early ? 14 : 24 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 4 < 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.8;
    const x = to.x + (early ? side * (84 + 26 * t) : Math.cos(a) * (44 + 130 * some(i, 4) * out)) * big, py = early ? to.y + (16 + 14 * some(i, 4) - 34 * Math.sin(Math.PI * t)) * big : heart + (Math.sin(a) * (40 + 84 * some(i, 4) * out) - 24 * Math.sin(Math.PI * t) + 90 * t * t) * big;
    still(glass ? 'shard' : 'spark', 4, Math.floor(age / 3 + i) % 4, x, py, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (glass ? 0.7 + 0.6 * some(i, 5) : 0.9), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the charge: nothing moves its body. */
export const show = Object.freeze({...PLASMA_GLOBE, draw: drawPlasmaGlobe});
