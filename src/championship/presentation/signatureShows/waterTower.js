// 廢都毒雨 of the red barrel robot (AW08, move 341). A rusty city water tower with a crown on its roof comes up out of the floor
// behind the foe. The golden cog on its tank turns, poison shines through its seams, and a wide curtain of green rain pours
// out of the holes under the tank and stands in puddles; then its legs give way, and the cog rolls off.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `water-tower`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const WATER_TOWER = Object.freeze({pack: 'water-tower', strike: 86, lands: [85, 81, 0.24], latest: 112, ticks: 170, after: 68, leave: 132});

const POURS = 27; // ticks of rain after the blow

export function drawWaterTower(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WATER_TOWER;
  if (!parts.ready(pack) || tick < 0 || since >= WATER_TOWER.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WATER_TOWER.strike, -0.01), waits = since == null && tick >= WATER_TOWER.strike, big = size * clamp(Math.max(to.height / 94, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 10 * big, body = foot - 112 * big, cog = body - 38 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown >= 0) still('puddle', 9, 4, to.x, to.y - 2 * big, {layer: 'under', alpha});
    still('tower', 13, blown < 0 ? 4 : 6, to.x, body, {layer: 'under', flip, alpha}); still('wheel', 6, 0, to.x, cog, {layer: 'under', alpha});
    if (blown >= 0) { still('rain', 9, 3, to.x, body, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  const wet = [[0, 0, 1.25], [-1, 7, 0.62], [1, -9, 0.7]]; // the puddles: 0-2 spreads, 3-5 bubbles, 6-8 dries
  for (const [n, [side, low, much]] of wet.entries()) {
    const age = blown - n * 4; if (age < 0 || blown >= 62) continue;
    still('puddle', 9, blown >= 48 ? 6 + Math.min(2, Math.floor((blown - 48) / 4.7)) : age < 9 ? Math.floor(age / 3) : 3 + Math.floor(tick / 7 + n) % 3, to.x + side * 112 * big, to.y + (low - 2) * big, {layer: 'under', flip: side || 1, scale: big * much});
  }

  // 0-2 comes up, 3-4 stands, 5-6 the poison shines in it, 7-8 its legs give way, 9-12 falls to pieces.
  if (tick >= 20 && blown < 54) {
    const i = tick < 38 ? Math.floor((tick - 20) / 6) : blown >= 38 ? 9 + Math.floor((blown - 38) / 4) : blown >= 33 ? 8 : blown >= 28 ? 7 : tick >= 68 && blown < POURS ? 5 + Math.floor(tick / 5) % 2 : 3 + Math.floor(tick / 9) % 2;
    const shake = tick < 41 ? 2 : tick >= 66 && blown < 0 ? 0.8 + clamp((tick - 66) / 16) : blown >= 0 && blown < 30 ? 1.3 : 0;
    still('tower', 13, i, to.x + (tick % 4 < 2 ? shake : -shake) * big, body + (tick >= 38 && tick < 42 ? -3 : 0) * big, {layer: 'under', flip});
  }
  // The cog: it is screwed on, turns faster and faster, and rolls away when the tower falls.
  if (tick >= 38 && blown < 63) {
    const off = Math.max(0, blown - 28), turned = tick < 50 ? 0 : off ? off / 2 : (tick - 50) ** 1.55 / 11, fall = Math.min(1, off / 11), hop = off > 11 ? Math.abs(Math.sin((off - 11) / 5)) * 20 * (1 - off / 36) : 0;
    still('wheel', 6, Math.floor(turned) % 6, to.x + flip * off * 3.4 * big, cog + (fall ** 2 * 122 - hop) * big, {layer: 'under', scale: big * (1.12 * smooth((tick - 36) / 7) + 0.02), alpha: off > 30 ? clamp((35 - off) / 5) : 1});
  }

  // The rain: 0-1 starts, 2-5 falls, 6-8 ends.
  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart + 8 * big, {layer: 'under', scale: big * 0.92});
  if (blown >= -11 && blown < POURS + 9) still('rain', 9, waits || blown >= -4 ? (blown < POURS ? 2 + Math.floor(tick / 2) % 4 : 6 + Math.floor((blown - POURS) / 3)) : blown < -7 ? 0 : 1, to.x, body, {layer: 'under', flip, scale: big * 1.06});
  if (blown >= 4 && blown < 28) still('burst', 7, 2 + Math.floor((blown - 4) / 4.9), to.x, heart + 8 * big, {layer: 'top', scale: big * 0.84});

  for (let i = 0; i < 66; i++) { // the floor breaks; leaks; thin rain before the foe and its splashes; then the tower as scrap and smoke
    const kind = i < 10 ? 0 : i < 20 ? 1 : i < 40 ? 2 : 3, side = i % 2 ? 1 : -1;
    const age = [tick - 12 - i * 2, (tick - 52 - (i - 10) * 3.4) % (waits ? 30 : 1e9), blown + 3 - (i - 20) * 1.25, blown - 30 - some(i, 1) * 14][kind], life = [18, 17, 13, 22][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0 || since > 66) continue;
    const t = age / life;
    if (kind === 0) still(i % 3 ? 'scrap' : 'fume', 5, i % 3 ? 1 + Math.floor(age / 4 + i) % 2 : Math.floor(t * 5), to.x + side * (30 + 82 * some(i, 3)) * (0.7 + 0.4 * t) * big, foot - (4 + 46 * Math.sin(Math.PI * t) * (0.5 + some(i, 4))) * big, {layer: 'under', flip: side});
    else if (kind === 1) still('drop', 3, i % 3, to.x + (some(i, 3) - 0.5) * 132 * big, body + (12 + 98 * t * t) * big, {layer: 'under'});
    else if (kind === 2) {
      const x = to.x + (some(i, 3) * 2 - 1) * 92 * big, land = to.y + (some(i, 4) * 26 - 8) * big, down = clamp(age / 6);
      if (down < 1) still('drop', 3, i % 3, x, land - 104 * (1 - down) * big, {layer: i % 3 ? 'under' : 'top', scale: big * 1.2}); else still('splash', 5, Math.min(4, Math.floor((age - 6) / 1.4)), x, land, {layer: 'under', scale: big * 0.9});
    } else {
      const smoke = i % 5 === 0, way = smoke ? (i % 2 ? 1 : -1) * 0.8 : side;
      still(smoke ? 'fume' : 'scrap', 5, smoke ? Math.floor(t * 5) : Math.floor(age / 4 + i) % 5, to.x + (way * (16 + 84 * some(i, 3)) * (0.7 + 0.8 * t)) * big, foot - (smoke ? 20 + 80 * some(i, 5) + 34 * t : 20 + 120 * some(i, 5) * (1 - t * t) + 26 * Math.sin(Math.PI * t)) * big, {layer: i % 3 ? 'under' : 'top', flip: side, scale: big * (smoke ? 0.95 : 1.1)});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WATER_TOWER, draw: drawWaterTower});
