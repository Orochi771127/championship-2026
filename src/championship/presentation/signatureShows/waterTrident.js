// 潮鰭長槍 of the sea dragon (AW24, move 376). Three whirls of water open on the floor round the foe and a waterspout stands up
// out of each. They run together behind the foe and wind themselves to one giant trident with fins like its master's; it sinks
// to gather way, shoots up out of the floor, breaks at the top and comes down as rain.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `water-trident`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WATER_TRIDENT = Object.freeze({pack: 'water-trident', strike: 86, lands: [85, 79, 0.24], latest: 112, ticks: 166, after: 64, leave: 132});

const MEET = 62; // the three waterspouts are one

export function drawWaterTrident(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WATER_TRIDENT;
  if (!parts.ready(pack) || tick < 0 || since >= WATER_TRIDENT.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - WATER_TRIDENT.strike, -0.01), waits = since == null && tick >= WATER_TRIDENT.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const back = to.y - 16 * big, turning = 3 + Math.floor(tick / 4) % 4;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('whirl', 9, 4, to.x, back, {layer: 'under', alpha}); still('trident', 11, blown < 0 ? 2 : 5, to.x, back - (blown < 0 ? 72 : 158) * big, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'under', alpha});
    return true;
  }

  // The whirls and their spouts: 210, 330 and 90 degrees round the foe; they turn round it as they close in on the place behind it.
  const close = smooth((tick - 44) / (MEET - 44)), spots = [168, 12, 270].map((deg, i) => {
    const a = mix(deg, i === 1 ? -90 : 270, close) * Math.PI / 180, r = i === 2 ? 1 : 1 - 0.86 * close; return {i, x: to.x + Math.cos(a) * 104 * r * big, y: mix(to.y + 8 * big, back, close) + Math.sin(a) * (i === 2 ? 22 * (1 - close) : 34 * (1 - close)) * big};
  }).sort((a, b) => a.y - b.y);
  if (tick >= MEET - 8 && blown < 46) { // the great whirl behind the foe
    const j = tick < MEET ? Math.floor((tick - MEET + 8) / 2.7) : blown < 34 ? turning : 7 + Math.floor((blown - 34) / 6); still('whirl', 9, j, to.x, back, {layer: 'under'});
  }
  for (const {i, x, y} of spots) if (tick < MEET + 2) {
    const born = 12 + i * 4, up = tick - born - 12; if (tick < born) continue;
    const front = y > to.y ? 'top' : 'under';
    if (tick < MEET - 6) still('pool', 9, tick < born + 9 ? Math.floor((tick - born) / 3) : turning, x, y, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * 0.86});
    if (up >= 0) still('column', 7, up < 4 ? 0 : up < 8 ? 1 : 2 + Math.floor(tick / 3 + i) % 4, x, y, {layer: front, scale: big * mix(0.84, 0.94, close)});
  }

  // The trident: 0 its head, 1-3 out to the shaft, 4-6 whole, 7 white, 8-10 to pieces. It sinks, and shoots up at the blow.
  if (tick >= MEET && blown < 34) {
    const rise = smooth((tick - MEET - 4) / 7), sink = waits ? 1 : smooth((blown + 13) / 9), flow = Math.floor(tick / 3) % 3, shake = (blown > -8 && blown < 0 || waits || blown >= 0 && blown < 8) ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    if (blown < 0) {
      const i = tick < MEET + 4 ? 0 : 1 + flow, y = tick < MEET + 4 ? back + 52 * big : back - 74 * big; // its cut stands on the floor
      still('trident', 11, i, to.x + shake, y + (tick < MEET + 4 ? 0 : 26 * (1 - rise) + 24 * sink) * big, {layer: 'under'});
    } else {
      const fly = 1 - (1 - clamp((blown + 1) / 9)) ** 2.6, i = blown < 5 ? 7 : blown < 19 ? 4 + flow : 8 + Math.floor((blown - 19) / 5);
      still('column', 7, blown < 20 ? 2 + flow : 6, to.x, back + 4 * big, {layer: 'under', scale: big * mix(0.7, 1.25, fly), alpha: blown < 26 ? 1 : 0});
      still('trident', 11, i, to.x + shake, back - (50 + 126 * fly - 14 * clamp((blown - 9) / 12) ** 2) * big, {layer: 'under', scale: big * 1.02});
    }
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 7 ? 'under' : 'top', scale: big * 1.04});

  for (let i = 0; i < 58; i++) { // foam thrown off by the whirls; water of the blow; then the rain and its rings on the floor
    const kind = i < 10 ? 0 : i < 26 ? 1 : 2, age = kind === 0 ? (tick - 20 - i * 4) % (waits ? 26 : 1e9) : kind === 1 ? blown - some(i, 1) * 4 : blown - 13 - (i - 26) * 0.92; if (age < 0 || !kind && blown >= 0) continue;
    const side = i % 2 ? 1 : -1;
    if (kind === 0) { const t = age / 20; if (t >= 1) continue; const from = tick < MEET ? spots[i % 3] : {x: to.x, y: back}; still('foam', 4, Math.floor(t * 4), from.x + side * (16 + 40 * t) * big, from.y - (10 + 46 * Math.sin(Math.PI * t * 0.85)) * big, {layer: 'under'}); }
    else if (kind === 1) { const t = age / (24 + 12 * some(i, 2)); if (t >= 1) continue; const a = some(i, 3) * Math.PI * 2, r = 48 + 96 * some(i, 4) * (1 - (1 - t) ** 2); still(i % 3 ? 'foam' : 'drop', 4, i % 3 ? Math.floor(t * 4) : i % 4, to.x + Math.cos(a) * r * big, heart + (Math.sin(a) * r * 0.7 - 40 * Math.sin(Math.PI * t * 0.8) + 50 * t * t) * big, {layer: i % 4 ? 'under' : 'top', scale: big * 1.25}); }
    else { // each drop falls 13 ticks, its ring lasts 11
      const x = to.x + (some(i, 3) * 2 - 1) * 146 * big, y = to.y + (some(i, 4) * 74 - 40) * big, near = y > to.y && Math.abs(x - to.x) > 40 * big ? 'top' : 'under';
      if (age < 13) still('drop', 4, i % 3, x, y - (240 * (1 - age / 13) + 10) * big, {layer: near, alpha: clamp(age / 3), scale: big * 1.2}); else if (age < 24) still('ripple', 4, Math.min(3, Math.floor((age - 13) / 2.8)), x, y, {layer: near, scale: big});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WATER_TRIDENT, draw: drawWaterTrident});
