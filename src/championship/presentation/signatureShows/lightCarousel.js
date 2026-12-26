// 曙刃光珠 of the dawn-blade steed (MA58, move 265). Lights run round on the floor, and out of them rises a carousel of light,
// the foe in its middle: a striped roof with a golden horn, winged unicorns on golden poles. It turns faster and brighter; then
// one of the unicorns leaps off, grows as big as its master, and thrusts its horn into the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `light-carousel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LIGHT_CAROUSEL = Object.freeze({pack: 'light-carousel', strike: 86, lands: [85, 74, 0.38], latest: 112, ticks: 168, after: 66, leave: 132});

const RISE = 22, LEAP = -20; // the carousel comes up; the unicorn leaps off it, seen from the blow

export function drawLightCarousel(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LIGHT_CAROUSEL;
  if (!parts.ready(pack) || tick < 0 || since >= LIGHT_CAROUSEL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - LIGHT_CAROUSEL.strike, -0.01), waits = since == null && tick >= LIGHT_CAROUSEL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 104 * big; // the carousel's pivot is 100 above its floor
  const round = (i, shake = 0, alpha = 1) => { still('back', 15, i, to.x + shake, mid, {layer: 'under', flip, alpha}); still('front', 15, i, to.x + shake, mid, {layer: 'top', flip, alpha}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    round(5, 0, alpha); if (blown >= 0) { still('horse', 9, 5, to.x - flip * 118 * big, heart - 16 * big, {layer: 'top', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // 0-2 comes up, 3-8 turns, faster and faster, 9-11 bright, 12-14 to pieces.
  if (tick >= RISE && blown < 27) {
    const age = tick - RISE - 12, turned = age * 0.2 + age * age * 0.0042, bright = blown > -17, i = age < 0 ? Math.floor((tick - RISE) / 4) : blown >= 9 ? 12 + Math.floor((blown - 9) / 6) : bright ? 9 + Math.floor(tick / 2) % 3 : 3 + Math.floor(turned) % 6;
    round(i, bright && blown < 9 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0);
  }
  // The unicorn: off its pole at the back, out in a high bow, and with its horn into the foe. It turns to light where it stands.
  if (blown >= LEAP && blown < 24) {
    const t = clamp((blown - LEAP) / -LEAP), out = smooth(t / 0.6), dive = clamp((t - 0.66) / 0.34) ** 1.7;
    const x = mix(mix(-70, -196, out), -112, dive) + (blown >= 0 ? 7 * Math.exp(-blown / 5) : waits ? -14 + 5 * Math.sin(tick / 3) : 0), y = mix(mix(-94, -190, Math.sin(out * Math.PI / 2)), -66, dive);
    const i = waits ? 3 + Math.floor(tick / 5) % 2 : blown >= 6 ? 6 + Math.min(2, Math.floor((blown - 6) / 6)) : blown >= 0 ? 5 : t < 0.3 ? 0 : t < 0.55 ? 1 : t < 0.68 ? 2 : t < 0.86 ? 3 : 4;
    still('horse', 9, i, to.x + x * flip * big, to.y + y * big, {layer: t < 0.35 ? 'under' : 'top', flip, scale: big * mix(0.42, 1, smooth(t / 0.5))});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.4 : 1.08)});

  for (let i = 0; i < 16; i++) { // the lights on the floor that run round, before it rises and while it turns
    const t = tick - 8 - i * 0.7; if (t < 0 || blown > 0) continue;
    const a = i / 16 * Math.PI * 2 + tick * 0.05 + Math.max(0, tick - 40) ** 2 * 0.0008, r = (tick < RISE ? 60 + 66 * smooth(t / 14) : 134) * big;
    still('star', 4, (Math.floor(tick / 3) + i) % 3, to.x + Math.cos(a) * r * flip, to.y + 2 * big + Math.sin(a) * r * 0.34, {layer: Math.sin(a) < 0 ? 'under' : 'top', scale: big * 0.8});
  }
  for (let i = 0; i < 44; i++) { // light behind the leaping one; then feathers and stars from the blow and from the roof
    const early = i < 10, age = early ? tick - LIGHT_CAROUSEL.strike - LEAP - 2 - i * 1.6 : blown - some(i, 1) * 12, life = early ? 14 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || early && (waits || blown > 6)) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = !early && i % 3 ? 'feather' : 'star', high = i % 4 === 0, q = i / 10, out = 1 - (1 - t) ** 1.8;
    const x = early ? to.x - flip * (76 + 120 * Math.sin(q * Math.PI / 2) + 10 * some(i, 3)) * big : to.x + side * (44 + 116 * some(i, 3) * out) * big;
    const y = early ? to.y - (96 + 96 * Math.sin(q * Math.PI * 0.6) - 26 * t) * big : high ? mid - (90 - 150 * t + 40 * some(i, 5)) * big : heart + ((some(i, 4) - 0.5) * 60 - (40 + 70 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.8 * t)) + 40 * t * t) * big;
    still(clip, 4, clip === 'feather' ? Math.floor(age / 5 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 4 === 1 ? 'under' : 'top', flip: side, scale: big * (clip === 'feather' ? 1.1 : 1.25), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LIGHT_CAROUSEL, draw: drawLightCarousel});
