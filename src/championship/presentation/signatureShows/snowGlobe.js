// 霜祈風雪 of the frost-prayer mage (MA38, move 303). Snow gathers on the floor as a star; a carved foot, white, blue and gold like
// its robe, comes up under the foe, and glass closes over it: it stands in a giant snow globe, with a cottage, firs and a
// winter's night. The globe is shaken, the snow gets thicker and thicker, frost creeps over the glass until all is white; then
// it cracks and bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `snow-globe`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SNOW_GLOBE = Object.freeze({pack: 'snow-globe', strike: 86, lands: [118], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSnowGlobe(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SNOW_GLOBE;
  if (!parts.ready(pack) || tick < 0 || since >= SNOW_GLOBE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - SNOW_GLOBE.strike, -0.01), waits = since == null && tick >= SNOW_GLOBE.strike, big = size * clamp(Math.max(to.height / 122, to.width / 128) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 78 * big, R = 118; // the middle of the glass is 78 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 16, blown < 0 ? 5 : 12, to.x, mid, {layer: 'under', alpha}); if (blown < 0) still('front', 10, 3, to.x, mid, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const snow = tick < 25 ? Math.floor((tick - 10) / 5) : blown < 28 ? 3 + Math.floor(tick / 7) % 2 : 5 + Math.floor((blown - 28) / 5);
  if (tick >= 10 && snow < 8) still('drift', 8, snow, to.x, to.y + 34 * big, {layer: 'under', scale: big * 1.05});

  // Shaken twice, from side to side, with a hop each time; then it trembles.
  const swing = tick >= 48 && tick < 74 || waits ? Math.sin((tick - 48) * 0.72) * (waits ? 3 : 9 * Math.sin(Math.PI * clamp((tick - 48) / 26))) : blown > -12 && blown < 0 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0;
  const x = to.x + swing * big, y = mid - Math.abs(swing) * 0.5 * big;
  // 0-1 the foot, 2-4 the glass closes, 5-7 stands, 8-10 storm, 11 white (behind the foe only: the frost in front keeps its hole), 12-15 to pieces.
  if (tick >= 18 && blown < 22) {
    const i = tick < 28 ? Math.floor((tick - 18) / 5) : tick < 40 ? 2 + Math.floor((tick - 28) / 4) : tick < 60 ? 5 + Math.floor(tick / 5) % 3 : waits ? 9 + Math.floor(tick / 6) % 2 : tick < 81 ? 8 + Math.floor((tick - 60) / 7) : blown < 0 ? 11 : 12 + Math.floor(blown / 5.5);
    still('back', 16, i, x, y, {layer: 'under'}); if (i > 1 && i < 12) still('front', 10, Math.min(i, 10) - 2, x, y, {layer: 'top'});
  }
  // The snow in it: it falls, is whirled about, and drives; never outside the glass.
  if (tick >= 38 && (blown < -5 || waits)) {
    const wild = waits ? 1 : clamp((tick - 46) / 26), count = 16 + Math.round(21 * wild);
    for (let i = 0; i < count; i++) {
      const pace = 0.6 + 0.5 * some(i, 1), k = (tick * pace * (1 + 0.4 * wild) + 240 * some(i, 2)) % 200 - 100, turn = tick * 0.11 * pace + i * 2.4, calm = (some(i, 3) - 0.5) * 200 + 7 * Math.sin(tick / 9 + i), r = R * (0.35 + 0.6 * some(i, 4));
      const px = (1 - wild) * calm + wild * r * Math.cos(turn), py = (1 - wild) * k + wild * (r * 0.8 * Math.sin(turn) - 8); if (Math.hypot(px, py) > R - 8 || py > 84) continue;
      still('flake', 4, i % 9 === 0 ? 0 : i % 4 === 0 ? 1 : 2 + i % 2, x + px * big, y + py * big, {layer: i % 3 && !(Math.abs(px) < 34 && py > -20) ? 'top' : 'under', scale: big * (0.9 + 0.4 * some(i, 5))});
    }
    for (let i = 0; i < 7; i++) { // streaks of driven snow
      if (wild < 0.3 + i * 0.09) continue;
      const t = ((tick * 2.6 + i * 47) % 120) / 120, h = -78 + i * 24, w = Math.sqrt(Math.max(0, R * R - h * h)) - 56, side = i % 2 ? 1 : -1; if (w < 0) continue;
      still('gust', 4, (Math.floor(tick / 4) + i) % 4, x + side * (2 * t - 1) * w * big, y + h * big, {layer: i % 2 && Math.abs(h) > 30 ? 'top' : 'under', flip: side});
    }
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 2 : 1.15)});

  for (let i = 0; i < 48; i++) { // snow that flies to the place; then glass and snow burst out, and the snow falls for a while
    const early = i < 12, age = early ? tick - 8 - i * 1.6 : blown - some(i, 1) * 5, life = early ? 20 : 30 + 28 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, glass = !early && i % 2 === 0, out = 1 - (1 - t) ** 2.1, far = early ? 170 * (1 - t) : 60 + 120 * some(i, 4) * out;
    const px = to.x + (Math.cos(a) * far + (glass ? 0 : 10 * Math.sin(age / 6 + i))) * big, py = early ? to.y + (34 + Math.sin(a) * far * 0.4 - 30 * Math.sin(Math.PI * t)) * big : mid + (Math.sin(a) * far * 0.86 + (glass ? 120 : 46) * t * t) * big;
    still(glass ? 'shard' : 'flake', 4, glass ? Math.floor(age / 4 + i) % 4 : i % 5 === 0 ? 0 : 1 + i % 3, px, py, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (glass ? 1.3 - 0.7 * t : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SNOW_GLOBE, draw: drawSnowGlobe});
