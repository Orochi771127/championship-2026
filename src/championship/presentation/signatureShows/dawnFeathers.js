// 曉歌火羽 of the dawn-song chick (GR30, move 116). Behind the foe half a sun comes up with feathers for rays; five glowing lines
// with a clef stretch out before it. Burning feathers fall on them as notes, row above row, each with a little star; the last
// one, tall as a house, is the blow. Then notes, staff and sun burn up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `dawn-feathers`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const DAWN_FEATHERS = Object.freeze({pack: 'dawn-feathers', strike: 86, lands: [85, 80, 0.33], latest: 112, ticks: 166, after: 64, leave: 132});

const WAVES = [0, 0, 0, 0, 0.5, 1, 0.5, 0, 0, 0, 0, 0]; // how the staff stands in each picture
const lineY = (n, x, i) => (n - 2) * 23 + 9 * Math.sin(x / 62 + WAVES[i]) * (0.4 + 0.6 * Math.abs(x) / 190) - 0.0007 * x * x;
const NOTES = [[-92, 4], [-50, 4], [-70, 3], [-12, 3], [-34, 2], [28, 2], [8, 1], [70, 1], [52, 0], [112, 0]]; // place along the staff, line (0 on top)

export function drawDawnFeathers(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = DAWN_FEATHERS;
  if (!parts.ready(pack) || tick < 0 || since >= DAWN_FEATHERS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - DAWN_FEATHERS.strike, -0.01), wait = struck == null ? Math.max(0, tick - DAWN_FEATHERS.strike) : 0, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const sun = to.y - 104 * big, staff = to.y - 168 * big; // the pivots

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('sun', 13, 5, to.x, sun, {layer: 'under', alpha}); still('staff', 12, 3, to.x, staff, {layer: 'under', alpha});
    for (const [x, n] of NOTES.slice(0, 10)) still(n % 2 ? 'gold' : 'note', 8, 2, to.x + x * big, staff + lineY(n, x, 3) * big, {layer: 'under', alpha});
    if (blown >= 0) { still('plume', 7, 3, to.x, to.y - 92 * big, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The sun: 0-4 rises, 5-7 glows, 8 white, 9-12 out.
  if (tick >= 10 && blown < 44) still('sun', 13, tick < 40 ? Math.floor((tick - 10) / 6) : blown < 0 ? 5 + [0, 1, 2, 1][Math.floor(tick / 6) % 4] : blown < 6 ? 8 : blown < 22 ? 5 + Math.floor(blown / 6) % 3 : 9 + Math.floor((blown - 22) / 5.6), to.x, sun, {layer: 'under', scale: big * (blown >= 0 && blown < 6 ? 1.05 : 1)});
  // The staff: 0-3 stretches out, 4-6 waves, 7 blazes, 8-11 breaks.
  const s = tick < 46 ? Math.floor((tick - 30) / 4) : blown < 0 ? 3 + [0, 1, 2, 3][Math.floor(tick / 5) % 4] : blown < 9 ? 7 : blown < 18 ? 3 : 8 + Math.floor((blown - 18) / 5), jolt = blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 3 : -3) * big : 0;
  if (tick >= 30 && s < 12) still('staff', 12, s, to.x, staff + jolt, {layer: 'under'});
  // The notes: 0-1 fall, 2-3 stand and burn, 4-7 burn up from the tip.
  NOTES.forEach(([x, n], k) => {
    const lands = 47 + k * 3.1, age = tick - lands, fade = 7 + k * 1.4; if (age < -11 || blown >= fade + 16) return;
    const fall = clamp(-age / 11), i = age < 0 ? (tick >> 2) % 2 : blown < fade ? 2 + (tick >> 2) % 2 : 4 + Math.floor((blown - fade) / 4), hop = age >= 0 && age < 9 ? 7 * Math.sin(age / 9 * Math.PI) : 0;
    const px = to.x + (x + 22 * Math.sin(fall * 4) * fall) * big, py = staff + jolt + (lineY(n, x, clamp(s, 0, 11)) - hop - 190 * fall ** 1.2) * big;
    still(k % 2 ? 'gold' : 'note', 8, i, px, py, {layer: 'under', scale: big * 0.94});
    if (age >= 0 && age < 15) still('twinkle', 5, Math.floor(age / 3), to.x + x * big, staff + lineY(n, x, clamp(s, 0, 11)) * big, {layer: 'under', scale: big * 0.9});
  });
  // The last one comes down on the foe itself; if it must wait it hangs in the air.
  if (tick >= 69 && blown < 34) {
    const near = clamp((blown + 9) / 9) ** 1.8, hang = mix(200, 0, near) + 84 * smooth(wait / 6), sway = blown < 0 ? Math.sin(tick / 6) * (1 - near) * 14 : 0, i = blown < 0 ? (tick >> 2) % 2 : blown < 5 ? 2 : blown < 14 ? (tick >> 2) % 2 : 3 + Math.floor((blown - 14) / 5);
    still('plume', 7, i, to.x + sway * big, to.y - (92 + 40 * (blown < 0 ? 1 : 0) + hang) * big + jolt, {layer: blown < 0 ? 'top' : 'under', alpha: clamp((tick - 67) / 5)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.min(1, Math.floor(blown)) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 40; i++) { // sparks from the rising sun, then feathers and sparks
    const early = i < 12, age = early ? tick - 16 - i * 4 : blown - some(i, 1) * 8, life = early ? 26 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 3 === 0 ? 'ember' : 'down';
    const x = to.x + side * (early ? 30 + 100 * some(i, 3) : 16 + 136 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big + Math.sin(age / 5 + i) * 5 * big, y = to.y + (some(i, 4) - 0.5) * 36 * big - (early ? 10 + 90 * t : (50 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.8 * t))) * big;
    still(clip, 4, clip === 'down' ? Math.floor(age / 5 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...DAWN_FEATHERS, draw: drawDawnFeathers});
