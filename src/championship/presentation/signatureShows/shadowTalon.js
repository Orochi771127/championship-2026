// 曦闇裂爪 of the dark-plume dawn dragon (MA37, move 307). The shadow of a huge bird leaves the caster and sweeps over the floor
// to the foe; there it spreads into a black pool with burning edges. A giant bird's foot of black scales reaches up out of it
// behind the foe, on pink and golden fire, opens its talons of gold, bends over and closes on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `shadow-talon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SHADOW_TALON = Object.freeze({pack: 'shadow-talon', strike: 86, lands: [164], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawShadowTalon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHADOW_TALON;
  if (!parts.ready(pack) || tick < 0 || since >= SHADOW_TALON.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - SHADOW_TALON.strike, -0.01), waits = since == null && tick >= SHADOW_TALON.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 90 * big; // the claw's pivot is 90 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pit', 9, 4, to.x, to.y, {layer: 'under', alpha}); still('claw', 15, blown < 0 ? 5 : 9, to.x, mid, {layer: 'under', alpha}); if (blown >= 0) still('tips', 8, 2, to.x, mid, {layer: 'top', alpha});
    return true;
  }

  // The shadow: out from under the caster, two beats of its wings, and down on the foe.
  if (tick >= 8 && tick < 48) {
    const t = smooth((tick - 8) / 34), beat = [0, 1, 2, 1][Math.floor(tick / 5) % 4], bow = 24 * Math.sin(Math.PI * t) * size;
    still(`shade-${heading}`, 3, tick > 38 ? 0 : beat, mix(from.x, to.x, t) - flip * bow * 0.3, mix(from.y, to.y, t) - bow * 0.4, {layer: 'under', flip, scale: big * (0.5 + 0.72 * t)});
  }
  // 0-2 spreads, 3-5 lies, 6-8 goes.
  if (tick >= 42 && blown < 46) still('pit', 9, tick < 54 ? Math.floor((tick - 42) / 4) : blown < 31 ? 3 + Math.floor(tick / 5) % 3 : 6 + Math.floor((blown - 31) / 5), to.x, to.y + 2 * big, {layer: 'under', scale: big * 1.04});
  // 0-2 comes up, 3-4 opens, 5-6 stands, 7-8 bends over, 9-10 shut, 11-14 to pieces.
  if (tick >= 51 && blown < 36) {
    const i = tick < 63 ? Math.floor((tick - 51) / 4) : tick < 69 ? 3 + Math.floor((tick - 63) / 3) : blown < -7 || waits ? 5 + Math.floor(tick / 4) % 2 : blown < -3 ? 7 : blown < 0 ? 8 : blown < 18 ? 9 + Math.floor(tick / 3) % 2 : 11 + Math.floor((blown - 18) / 4.5);
    const shake = tick < 63 ? 1.4 : blown >= 0 && blown < 11 ? 2.8 * (1 - blown / 11) : waits || blown > -14 && blown < -7 ? 1 : 0, back = blown > -14 && blown < -7 && !waits ? -7 * smooth((blown + 14) / 6) : 0;
    const x = to.x + (tick % 4 < 2 ? shake : -shake) * big, y = mid + (back + (blown >= 0 && blown < 4 ? 5 : 0)) * big;
    still('claw', 15, i, x, y, {layer: 'under'}); if (i > 6) still('tips', 8, i - 7, x, y, {layer: 'top'});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 2.1 : 1.08)});

  for (let i = 0; i < 48; i++) { // feathers that fall behind the shadow, fire that rises from the pool; then all of it thrown out
    const kind = i < 10 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - 13 - i * 2.7 : kind === 1 ? (tick - 46 - (i - 10) * 2.1 < 0 ? -1 : (tick - 46 - (i - 10) * 2.1) % 30) : blown - some(i, 1) * 7, life = kind === 0 ? 24 : kind === 1 ? 26 : 28 + 24 * some(i, 2);
    if (age < 0 || age >= life || kind === 1 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 || kind === 2 && i % 2 ? 'plume' : 'ember', a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.9, way = smooth((5 + i * 2.7) / 34);
    const x = kind === 0 ? mix(from.x, to.x, way) + ((some(i, 4) - 0.5) * 60 + 8 * Math.sin(age / 4 + i)) * big : to.x + Math.cos(a) * (kind === 1 ? 104 : 34 + 126 * some(i, 4) * out) * big;
    const y = kind === 0 ? mix(from.y, to.y, way) + ((some(i, 5) - 0.5) * 40 - 34 * (1 - t)) * big : kind === 1 ? to.y + (Math.sin(a) * 42 - 84 * t) * big : heart + (Math.sin(a) * (30 + 92 * some(i, 5)) * out - 30 * Math.sin(Math.PI * t) + 66 * t * t) * big;
    still(clip, 4, clip === 'ember' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind === 0 || kind === 1 && Math.sin(a) < 0 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'plume' ? 1.2 - 0.4 * t : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHADOW_TALON, draw: drawShadowTalon});
