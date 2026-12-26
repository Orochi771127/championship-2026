// 音刃亂打 of the punk fox (AW35, move 400). Three hoops of black metal jump open in the air, one after the other on the way to
// the foe, and beat like the bars of an equaliser. On the last beat they let go of their bars: these stand round the foe, long
// and short, as blades of green lamps, and stab at it one after the other.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The hoops stand across the way in any
// direction; each later hit in `again` is a burst of sound of its own (pack `sonic-rings`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SONIC_RINGS = Object.freeze({pack: 'sonic-rings', strike: 86, lands: [76], latest: 112, ticks: 166, after: 70, echo: 18, leave: 132});

const LOOSE = 58, STABS = [0, 6, 9, 13, 15, 16, 22, 26, 29, 31, 38, 39, 45, 47, 52]; // when the hoops let go; when each blade stabs
const PLACE = [-45, -150, -90, 0, -180, -120, -30, -105, -165, -60, 15, -135, -75, 165, -15]; // where the blades stand, round the foe

export function drawSonicRings(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = SONIC_RINGS;
  if (!parts.ready(pack) || tick < 0 || since >= SONIC_RINGS.after && !again.length) return false;
  const {size, heart, chest, flip, heading} = layout(show), blown = since ?? Math.min(tick - SONIC_RINGS.strike, -0.01), waits = since == null && tick >= SONIC_RINGS.strike, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const spot = n => { const k = 0.36 + n * 0.25; return {x: mix(from.x, to.x, k), y: mix(chest, heart, k) - 16 * size}; };
  // A blade with its point `off` px (at scale 1) before the middle of the foe, on the side `deg` of it.
  const blade = (deg, off, i, look) => {
    const a = deg * Math.PI / 180, right = Math.cos(a) > 0.01, way = right ? 0 - deg : (deg + 720) % 360 - 180;
    still(`blade-${way}`, 3, i, to.x + Math.cos(a) * off * big, heart + Math.sin(a) * off * big, {flip: right ? -1 : 1, ...look});
  };

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.62, alpha: 1 - age / 26});
    if (since >= SONIC_RINGS.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let n = 0; n < 3; n++) still(`ring-${heading}`, 5, 1, spot(n).x, spot(n).y, {layer: 'under', flip, scale: size * (0.6 + n * 0.15), alpha});
    if (blown >= 0) for (const deg of [-150, -90, -30]) blade(deg, 40, 0, {layer: 'under', alpha});
    return true;
  }

  for (const age of again) { // each later hit: the wave form runs out behind the foe, then round it
    const k = Math.round(blown - age), a = some(k, 1) * Math.PI * 2;
    if (age < 17) still('burst', 7, age < 4 ? 1 : 2 + Math.floor((age - 4) / 2.7), to.x + Math.cos(a) * 14 * big, heart + Math.sin(a) * 12 * big, {layer: 'under', flip: some(k, 2) > 0.5 ? 1 : -1, scale: big * 0.68});
    if (age < 18) for (let i = 0; i < 3; i++) { const t = age / 18, b = a + i * 2.1, r = (30 + 86 * (1 - (1 - t) ** 2)) * big; still('bit', 4, (i + k) % 4, to.x + Math.cos(b) * r, heart + Math.sin(b) * r * 0.86 + 30 * t * t * big, {layer: 'top', flip: i % 2 ? 1 : -1, scale: big}); }
  }
  if (since >= SONIC_RINGS.after) return true;

  // The hoops: 0 opens, 1-2 beat, 3 lets go of its bars, 4 falls apart.
  const beat = tick % 12 < 4 ? 1.07 : 1;
  for (let n = 0; n < 3; n++) {
    const born = 14 + n * 9, gone = tick - LOOSE - n * 3; if (tick < born || gone >= 9) continue;
    const i = tick < born + 4 ? 0 : gone >= 5 ? 4 : gone >= 0 ? 3 : 1 + Math.floor(tick / 6 + n) % 2, at = spot(n);
    still(`ring-${heading}`, 5, i, at.x, at.y - (i ? 0 : 6) * size, {layer: 'under', flip, scale: size * (0.6 + n * 0.15) * (i === 1 || i === 2 ? beat : 1)});
  }

  if (blown >= 0 && blown < 26) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.5), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.05});
  // The blades: they fly to their places, beat there long and short, draw back, stab, stay for a moment and go to pieces.
  STABS.forEach((time, i) => {
    const deg = PLACE[i], n = i % 3, age = blown - time, born = LOOSE + n * 3 + Math.floor(i / 3) * 1.6; if (tick < born || age >= 15) return;
    const come = smooth((tick - born) / 13), long = Math.sin(tick / 6 * 1.57 + i * 2.3) > 0 || age > -8 && !waits ? 0 : 1;
    const draws = waits ? 0 : age < -3 ? 20 * smooth((age + 11) / 7) : 20 * (1 - clamp((age + 3) / 3)), rest = 62 + 9 * Math.sin(tick / 4 + i * 1.9);
    const off = age >= 0 ? 16 - 7 * Math.exp(-age / 2) + (age > 9 ? (age - 9) * 2 : 0) : mix(rest, 9, waits ? 0 : clamp((age + 3) / 3) ** 1.5) + draws, look = {layer: age >= -2 && age < 2 && !waits ? 'top' : 'under', scale: big * mix(0.4, i % 2 ? 0.86 : 1, come)};
    if (come < 1) { const a = deg * Math.PI / 180, at = spot(n); look.x = mix(at.x, to.x + Math.cos(a) * off * big, come); look.y = mix(at.y, heart + Math.sin(a) * off * big, come) - 40 * Math.sin(Math.PI * come) * big; }
    blade(deg, off, age >= 9 ? 2 : long, look);
  });

  for (let i = 0; i < 38; i++) { // lamps that jump off the hoops on each beat; lamps thrown out by the blow; the last blades
    const kind = i < 14 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? tick - 18 - i * 3.2 : kind === 1 ? blown - some(i, 1) * 4 : blown - 50 - some(i, 1) * 4, life = kind === 1 ? 24 + 10 * some(i, 2) : 15; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.8, at = kind === 0 ? spot(i % 3) : {x: to.x, y: heart}, r = (kind === 0 ? 70 + 40 * out : 36 + 110 * some(i, 4) * out + 20 * out) * (kind ? big : size);
    still('bit', 4, (i + Math.floor(age / 5)) % 4, at.x + Math.cos(a) * r, at.y + (Math.sin(a) * r * 0.86) + (kind ? 60 * t * t * big : 0), {layer: i % 3 ? 'top' : 'under', flip: side, scale: (kind ? big : size) * (t > 0.7 ? 0.7 : 1.1)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SONIC_RINGS, draw: drawSonicRings});
