// 深潮光珠 of the sea serpent (UL07). The tide draws rings on the floor; a shell as big as a house comes up with the foe on its
// lip and opens; a pearl full of the light of the deep rises out of it, shines, and falls on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `tide-pearl`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TIDE_PEARL = Object.freeze({pack: 'tide-pearl', strike: 86, lands: [87, 80, 0.43], latest: 112, ticks: 168, after: 66, echo: 24, leave: 132});

export function drawTidePearl(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = TIDE_PEARL;
  if (!parts.ready(pack) || tick < 0 || since >= TIDE_PEARL.after && !again.length) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - TIDE_PEARL.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = Math.min(to.y - 158 * big, to.y - to.height - 40 * big);

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.66, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // the tide comes back: a ring on the floor and a smaller splash for each further hit
    if (age < 24) still('wave', 7, Math.floor(age / 3.5), to.x, to.y, {layer: 'under', scale: big * 0.9});
    if (age < 20) still('burst', 7, 2 + Math.floor(age / 4), to.x, heart, {layer: 'top', scale: big * 0.62});
  }
  if (since >= TIDE_PEARL.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 13, 7, to.x, to.y - 4 * big, {layer: 'under', alpha}); if (blown < 0) still('pearl', 12, 4, to.x, high, {layer: 'under', alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  for (const born of [8, 20, 60]) { const age = tick - born; if (age >= 0 && age < 28 && blown < 0) still('wave', 7, Math.floor(age / 4), to.x, to.y, {layer: 'under'}); }
  if (blown >= 0 && blown < 30) still('wave', 7, Math.floor(blown / 4.3), to.x, to.y, {layer: 'under', scale: big * 1.2});
  const shake = blown >= 0 && blown < 10 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 10) * big : 0;
  // 0-2 comes up, 3-6 opens, 7 stands, 8-12 to pieces.
  if (tick >= 18 && blown < 32) still('back', 13, tick < 32 ? Math.floor((tick - 18) / 5) : tick < 50 ? 3 + Math.floor((tick - 32) / 4.5) : blown < 12 ? 7 : 8 + Math.floor((blown - 12) / 4), to.x + shake, to.y - 4 * big, {layer: 'under'});
  if (tick >= 18 && blown < 28) still('front', 8, tick < 32 ? Math.floor((tick - 18) / 5) : blown < 12 ? 3 : 4 + Math.floor((blown - 12) / 4), to.x + shake, to.y + 13 * big, {layer: 'top'});
  // 0-2 grows, 3-6 shines, 7 gives way, 8-11 breaks.
  if (tick >= 40 && blown < 14) {
    const i = tick < 55 ? Math.floor((tick - 40) / 5) : blown < -3 ? 3 + Math.floor(tick / 5) % 4 : blown < 2 ? 7 : 8 + Math.floor((blown - 2) / 3), down = clamp((blown + 5) / 5) ** 2;
    const y = blown < -5 ? mix(heart, high, smooth((tick - 40) / 20)) - 12 * smooth((tick - 74) / 7) * big : mix(high - 12 * big, heart, down);
    if (tick >= 56 && blown < -3) still('beam', 4, Math.floor(tick / 4) % 4, to.x, y, {layer: 'under', scale: big * (0.8 + 0.2 * smooth((tick - 56) / 14))});
    still('pearl', 12, i, to.x, y, {layer: 'under', scale: big * 1.05});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 42; i++) { // bubbles from the shell, then spray and bubbles
    const early = i < 16, age = early ? tick - 24 - i * 3.4 : blown - some(i, 1) * 7, life = early ? 30 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, bubble = early || i % 3 === 0, x = to.x + side * (early ? 26 + 74 * some(i, 3) + 5 * Math.sin(age / 4) : 14 + 136 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big;
    const y = to.y + (early ? -10 - 120 * t : bubble ? -20 - 130 * some(i, 5) * t : (some(i, 4) - 0.4) * 46 - (60 + 100 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.86 * t))) * big;
    still(bubble ? 'bubble' : 'drop', bubble ? 5 : 4, bubble ? (t > 0.9 ? 4 : Math.min(3, Math.floor(t * 4 + some(i, 6)))) : Math.min(3, Math.floor(t * 4)), x, y, {layer: early && i % 3 || i % 4 === 0 ? 'under' : 'top', flip: side});
  }
  return true;
}

/** Its own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...TIDE_PEARL, draw: drawTidePearl});
