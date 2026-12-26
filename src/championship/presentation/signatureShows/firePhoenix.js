// 烈鳳天翔擊 of the phoenix priest (AW09, move 337). A golden ring of the sun, jewels in it, is drawn in fire over the caster. A
// phoenix flies up out of it, once round over the field with a trail of flames, and stoops on the foe from the caster's side;
// behind the foe it throws its wings open, white hot, and burns away to feathers.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The way it flies and stoops follows from the
// two places, in any direction (pack `fire-phoenix`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FIRE_PHOENIX = Object.freeze({pack: 'fire-phoenix', strike: 86, lands: [106], latest: 112, ticks: 164, after: 62, leave: 132});

const OUT = 36, STOOP = 72; // the tick it leaves the ring, and the tick it turns down on the foe

export function drawFirePhoenix(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FIRE_PHOENIX;
  if (!parts.ready(pack) || tick < 0 || since >= FIRE_PHOENIX.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FIRE_PHOENIX.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const gate = {x: from.x, y: from.y - from.height - 58 * size}, perch = {x: to.x, y: heart - 42 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ring', 9, 4, gate.x, gate.y, {layer: 'under', scale: size, alpha}); still('open', 8, blown < 0 ? 1 : 3, perch.x, perch.y, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-3 is drawn, 4-5 burns, 6 flares as it lets the bird out, 7-8 scatters.
  if (tick >= 10 && tick < 56) still('ring', 9, tick < 30 ? Math.floor((tick - 10) / 5) : tick < OUT - 1 ? 4 + Math.floor(tick / 4) % 2 : tick < OUT + 8 ? 6 : 7 + Math.floor((tick - OUT - 8) / 6), gate.x, gate.y, {layer: 'top', scale: size});

  // Its way: up out of the ring, a round over the field (a loop on the floor, seen from above), then down on the foe.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy), fx = floor > 1 ? dx / floor : flip, fy = floor > 1 ? dy / floor : 0, half = Math.max(floor / 2 + 10 * size, 96 * size), turn = fx < 0 ? -1 : 1;
  const way = t => {
    const k = clamp((t - OUT) / (STOOP - OUT + 4)), a = k * Math.PI * 2 * 0.94, on = half * (1 - Math.cos(a)), off = -half * 0.8 * Math.sin(a) * turn, down = smooth((t - STOOP + 6) / 18);
    const x = gate.x + fx * on - fy * off, y = gate.y + (fy * on + fx * off) * 0.6 - 26 * size * Math.sin(Math.PI * k);
    return {x: mix(x, perch.x, down), y: mix(y, perch.y, down)};
  };
  if (tick >= OUT && blown < 34) {
    const open = blown > -5;
    if (!open || since == null && tick >= OUT && tick < FIRE_PHOENIX.strike - 5) {
      const here = way(tick), next = way(tick + 1.5), last = way(tick - 1.5), go = Math.atan2(next.y - last.y, Math.abs(next.x - last.x)) * 180 / Math.PI, side = next.x < last.x ? -1 : 1, come = clamp((tick - OUT + 3) / 9);
      for (let i = 9; i > 0; i--) { // the fire it leaves behind
        const t = tick - 1 - i * 1.7; if (t < OUT) continue;
        const p = way(t); still('flame', 5, Math.min(4, 1 + (i >> 1)), p.x + (some(Math.round(t), 1) - 0.5) * 22 * size, p.y + (some(Math.round(t), 2) - 0.5) * 16 * size + 6 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * (2.1 - i * 0.12)});
      }
      still(`bird${clamp(Math.round(go / 30), -3, 3) * 30}`, 3, tick > STOOP + 2 ? 0 : [0, 1, 2, 1][Math.floor(tick / 3.4) % 4], here.x, here.y, {layer: tick > STOOP + 4 || tick > 52 && here.y > perch.y - 100 * big ? 'under' : 'top', flip: side, scale: mix(size, big, clamp((tick - OUT) / 40)) * mix(0.5, 1.12, come)});
    } else { // 0 brakes, 1-2 beats its wings behind the foe, 3 white, 4-7 burns away
      const i = blown < -2.5 ? 0 : blown < 0 ? (since == null && tick >= FIRE_PHOENIX.strike ? 1 + Math.floor(tick / 5) % 2 : 1) : blown < 9 ? 3 : 4 + Math.floor((blown - 9) / 6.3);
      still('open', 8, i, perch.x, perch.y - (blown < 0 ? 4 * Math.sin(tick / 4) : blown * 0.5) * big, {layer: 'under', scale: big * (blown >= 0 && blown < 5 ? 1.12 : 1.05)});
    }
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.08});

  for (let i = 0; i < 40; i++) { // sparks that fall from the ring; then feathers and embers that sail down
    const early = i < 12, age = early ? tick - 14 - i * 2.6 : blown - some(i, 1) * 10, life = early ? 20 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && tick > 62) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? 'ember' : ['plume', 'ember', 'plume', 'flame'][i % 4], count = clip === 'flame' ? 5 : 4, a = -Math.PI / 2 + (i + 1) / 12 * Math.PI * 2;
    const x = early ? gate.x + Math.cos(a) * (74 + 10 * t) * size : to.x + side * (12 + 150 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big + (clip === 'plume' ? 8 * Math.sin(age / 5 + i) * big : 0);
    const y = early ? gate.y + (Math.sin(a) * 42 + 46 * t * t) * size : to.y + ((some(i, 4) - 0.5) * 40 - (60 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, count, clip === 'plume' ? Math.floor(age / 5 + i) % 4 : Math.min(count - 1, Math.floor(t * count)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: (early ? size : big) * (clip === 'plume' ? 1.1 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FIRE_PHOENIX, draw: drawFirePhoenix});
