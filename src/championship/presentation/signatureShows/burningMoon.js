// 烈月焰彈 of the blazing-moon wolf (MA16, move 185). A spark draws a circle of fire in the air behind the foe; fire rises in
// it, and it is a moon in flames, with a wolf's head in its dark seas and a glare in its eyes. It turns white hot, and all of
// it comes down behind the foe, breaks the floor and flies to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `burning-moon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BURNING_MOON = Object.freeze({pack: 'burning-moon', strike: 86, lands: [107, 96, 0.32], latest: 112, ticks: 168, after: 66, leave: 132});

const FALL = 7; // ticks of its fall

export function drawBurningMoon(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BURNING_MOON;
  if (!parts.ready(pack) || tick < 0 || since >= BURNING_MOON.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BURNING_MOON.strike, -0.01), waits = since == null && tick >= BURNING_MOON.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 184 * big, low = to.y - 84 * big, moon = big * 0.96;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('scorch', 8, blown < 0 ? 1 : 3, to.x, to.y, {layer: 'under', alpha}); still('moon', 14, 1, to.x, blown < 0 ? high : low, {layer: 'under', scale: moon, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The floor: 0-2 glows brighter while the moon hangs over it, 3-4 broken, 5-7 goes out.
  if (tick >= 48 && blown < 46) {
    const i = blown < 0 ? Math.min(2, Math.floor((tick - 48) / 9)) : blown < 22 ? 3 + Math.floor(blown / 5) % 2 : 5 + Math.floor((blown - 22) / 8);
    still('scorch', 8, i, to.x, to.y, {layer: 'under', scale: big * (blown < 0 ? 0.94 + 0.05 * Math.sin(tick / 3) : 1.05)});
  }
  // 0-3 the circle is drawn, 4 closed, 5-7 fire rises in it.
  if (tick >= 13 && tick < 52) still('ring', 8, tick < 33 ? Math.floor((tick - 13) / 5) : tick < 37 ? 4 : 5 + Math.floor((tick - 37) / 5), to.x, high, {layer: 'under', scale: moon});
  // The moon: 0-3 burns, 4-5 white hot, 6-7 cracks, 8-13 its pieces.
  if (tick >= 52 && blown < 32) {
    const i = blown < -14 ? Math.floor(tick / 4) % 4 : blown < 0 ? 4 + Math.floor(tick / 3) % 2 : blown < 5 ? 6 + Math.floor(blown / 2.5) : 8 + Math.floor((blown - 5) / 4.5), down = waits ? 0 : clamp((blown + FALL) / FALL) ** 2;
    const pop = tick < 60 ? 1 + 0.12 * Math.sin(Math.PI * (tick - 52) / 8) : 1, sway = blown > -20 && blown < -FALL || waits ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, back = blown > -FALL && !waits ? 0 : -14 * smooth((blown + 16) / 8) * big;
    for (let j = 0; j < 7; j++) if (down > 0.04 && blown < 0) still('flame', 4, Math.floor(tick / 2 + j) % 3, to.x + (j - 3) * 27 * moon, mix(high, low, down) - (92 - 5 * (j - 3) ** 2 + 60 * down) * moon, {layer: 'under', flip: j % 2 ? 1 : -1, scale: big * 1.5}); // drawn out behind it
    still('moon', 14, i, to.x + sway, mix(high + back, low, down) + (blown < 0 && !down ? 3 * Math.sin(tick / 6) * big : 0), {layer: 'under', scale: moon * pop});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart + 8 * big, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.5 : 1.18)});

  for (let i = 0; i < 46; i++) { // sparks that drip from the circle and the moon; then rock, fire and sparks thrown out
    const early = i < 18, age = early ? (tick - 18 - i * 3.4) % (waits ? 22 : 1e9) : blown - some(i, 1) * 6, life = early ? 26 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || early && blown > -FALL && !waits) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? (i % 3 ? 'ember' : 'flame') : ['lump', 'ember', 'flame', 'lump'][i % 4], a = some(i, 3) * Math.PI * 2, hop = Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t));
    const x = to.x + (early ? Math.cos(a) * 100 : side * (24 + 140 * some(i, 3) * (1 - (1 - t) ** 1.8))) * big, y = early ? high + (Math.sin(a) * 100 + 96 * t * t) * big : clip === 'flame' ? to.y + ((some(i, 4) - 0.5) * 50 - 34 * t) * big : to.y + ((some(i, 4) - 0.45) * 50 - (44 + 120 * some(i, 5)) * hop) * big;
    still(clip, 4, clip === 'lump' ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'lump' ? 1.35 - 0.6 * t : clip === 'flame' ? 0.75 : 1.25), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BURNING_MOON, draw: drawBurningMoon});
