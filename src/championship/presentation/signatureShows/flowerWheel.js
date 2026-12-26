// 靈環月斬 of the flower fairy (AW27, move 386). Flowers open on the floor, and behind the foe a ferris wheel unfolds like a fan:
// silver moons and flower lanterns hang on it. They light up in turn while it turns faster and faster; then its cars become
// crescent blades, it leaves its stand, takes a run and rolls right over the foe, and falls apart into petals.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. It rolls away from the caster (pack
// `flower-wheel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FLOWER_WHEEL = Object.freeze({pack: 'flower-wheel', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const OPEN = 26, FULL = 36, BLADES = 71; // it unfolds; it is whole; its cars are blades

export function drawFlowerWheel(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FLOWER_WHEEL;
  if (!parts.ready(pack) || tick < 0 || since >= FLOWER_WHEEL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FLOWER_WHEEL.strike, -0.01), waits = since == null && tick >= FLOWER_WHEEL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const axle = to.y - 142 * big; // the stand is on the floor behind the foe
  /** The wheel on its stand with `turn` steps of 7.5 degrees; `hang(j)`: what car j looks like, 0-2, or -1 for none. */
  const ferris = (i, turn, hang, look) => {
    still('wheel', 10, i, to.x, axle, {layer: 'under', flip, ...look});
    for (let j = 0; j < 8; j++) { const car = hang(j); if (car < 0) continue; const a = (turn * 7.5 + j * 45 - 90) * Math.PI / 180; still(j % 2 ? 'lantern' : 'moon', 3, car, to.x + flip * Math.cos(a) * 91 * big, axle + Math.sin(a) * 91 * big, {layer: 'under', scale: big * 1.08, ...look}); }
  };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('stand', 4, 1, to.x, axle, {layer: 'under', alpha}); ferris(3, 0, () => blown < 0 ? 1 : 2, {alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'under', alpha});
    return true;
  }

  for (let i = 0; i < 9; i++) { // the flowers on the floor, from the middle outwards
    const age = tick - 11 - Math.abs(i - 4) * 2.6, over = blown - 28 - some(i, 1) * 14; if (age < 0 || over >= 8) continue;
    const a = (i - 4) / 4 * 1.75, x = to.x + Math.sin(a) * 124 * big, y = to.y - Math.cos(a) * 34 * big;
    still('bloom', 4, over >= 0 ? 3 : age < 4 ? 0 : age < 9 ? 1 : 2, x, y + 2 * big, {layer: y > to.y ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * (over >= 0 ? 1 - over / 10 : 0.92 + 0.14 * some(i, 2)), alpha: over >= 0 ? 1 - over / 8 : 1});
  }

  // On its stand: 0-2 unfolds, 3-8 turns, 9 white. The lamps light in turn.
  if (tick >= 20 && blown < 14) still('stand', 4, tick < 26 ? 0 : blown < 4 ? 1 : 2 + Math.floor((blown - 4) / 5), to.x, axle, {layer: 'under'});
  const age = Math.max(0, tick - FULL), turn = Math.floor(age * 0.16 + age * age * 0.017);
  if (tick >= OPEN && tick < BLADES) {
    const i = tick < FULL ? Math.min(2, Math.floor((tick - OPEN) / 3.4)) : tick >= BLADES - 3 ? 9 : 3 + turn % 6;
    ferris(i, turn, j => { const born = FULL - 1 + j * 1.4, lit = 47 + j * 2.5; return tick < born ? -1 : tick < born + 3 ? 0 : tick < lit ? 1 : 2; });
  }
  // Loose, with blades: it hops off to the caster's side, takes a run on the floor and rolls over the foe to the other side.
  if (tick >= BLADES && blown < 32) {
    const off = smooth((tick - BLADES) / 9), run = blown < 0 ? 0 : 1 - (1 - clamp(blown / 17)) ** 2, back = waits ? 5 * Math.sin(tick / 3) : 0;
    const x = blown < 0 ? mix(0, -138, off) + 34 * clamp((blown + 5) / 5) + back : mix(-104, 158, run), y = mix(axle, to.y - 119 * big, off) - (Math.sin(Math.PI * off) * 34 + (blown >= 0 && blown < 17 ? 16 * Math.sin(Math.PI * blown / 17) : 0)) * big;
    const spin = Math.floor((tick - BLADES) * 1.5) % 4, i = blown < 17 ? spin : 4 + Math.min(2, Math.floor((blown - 17) / 5));
    still('saw', 7, i, to.x + flip * x * big, y, {layer: blown >= 1 && blown < 3 ? 'top' : 'under', flip, scale: big * 0.96});
  }
  if (blown >= 1 && blown < 29) still('burst', 7, blown < 5 ? Math.floor((blown - 1) / 2) : 2 + Math.floor((blown - 5) / 4.9), to.x, heart, {layer: blown < 9 ? 'under' : 'top', flip, scale: big * 1.06});

  for (let i = 0; i < 56; i++) { // petals that rise from the flowers; light on the turning wheel; petals and light off its way
    const kind = i < 12 ? 0 : i < 22 ? 1 : 2, own = kind === 0 ? (tick - 18 - i * 3.2) % (waits ? 30 : 1e9) : kind === 1 ? tick - 46 - (i - 12) * 2.5 : blown - (i % 3 ? 0 : 15) - some(i, 1) * 9, life = [30, 12, 26 + 16 * some(i, 2)][kind]; if (own < 0 || own >= life || kind < 2 && blown > 0) continue;
    const t = own / life, side = i % 2 ? 1 : -1, alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (kind === 0) { const a = i * 2.4 + t * 2.6; still('petal', 4, Math.floor(own / 6 + i) % 4, to.x + Math.sin(a) * (128 - 20 * t) * big, to.y + (Math.cos(a) * 30 - 150 * t) * big, {layer: Math.cos(a) > 0 && Math.abs(Math.sin(a)) > 0.5 ? 'top' : 'under', flip: side, alpha}); }
    else if (kind === 1) { const a = i * 2.1 + t * 1.8, r = 91 + 30 * t; still('glint', 4, Math.floor(t * 4), to.x + flip * Math.cos(a) * r * big, axle + Math.sin(a) * r * big, {layer: 'under'}); }
    else {
      const late = i % 3 === 0, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2, r = 44 + 96 * some(i, 4) * out, cx = to.x + (late ? flip * 158 * big : 0), cy = late ? to.y - 118 * big : heart;
      still(i % 4 ? 'petal' : 'glint', 4, i % 4 ? Math.floor(own / 5 + i) % 4 : Math.min(3, Math.floor(t * 4)), cx + (Math.cos(a) * r + 9 * Math.sin(own / 6)) * big, cy + (Math.sin(a) * r * 0.8 - 24 * Math.sin(Math.PI * t) + 66 * t * t) * big, {layer: i % 4 ? 'under' : 'top', flip: Math.floor(own / 9) % 2 ? side : -side, alpha, scale: big * 1.12});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FLOWER_WHEEL, draw: drawFlowerWheel});
