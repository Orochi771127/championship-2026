// 赤冠邪瞳 of the red-crested wind bird (MA03, move 305). Its crest opens behind it into a wheel of red feathers, twice as high as
// itself, a shut eye at the end of each. The eyes open from the middle outwards, turn to the foe, and their looks fly there as
// slits of fire; where they meet the floor opens, and the foe stands in flames as high as the wheel.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The eyes look and the slits fly in any
// direction (pack `hundred-eyes`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const HUNDRED_EYES = Object.freeze({pack: 'hundred-eyes', strike: 86, lands: [85, 83, 0.1], latest: 112, ticks: 164, after: 62, leave: 132});

const FLIGHT = 14, BEAT = 7; // how long a look is on its way, and how often each eye sends one

export function drawHundredEyes(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = HUNDRED_EYES;
  if (!parts.ready(pack) || tick < 0 || since >= HUNDRED_EYES.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - HUNDRED_EYES.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hub = {x: from.x - flip * 10 * size, y: from.y - 34 * size}; // the middle of the wheel
  const wheel = (clip, count, i, look) => still(clip, count, i, hub.x, hub.y - 96 * (look?.scale ?? size), {layer: 'under', flip, scale: size, ...look});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    wheel(`fan-${heading}`, 2, blown < 0 ? 0 : 1, {alpha}); still('mark', 7, 3, to.x, to.y, {layer: 'under', alpha});
    if (blown >= 0) { still('blaze', 9, 3, to.x, to.y - 100 * big, {layer: 'under', alpha}); still('lick', 6, 2, to.x, to.y + 4 * big, {layer: 'top', alpha}); }
    return true;
  }

  // The wheel: 0-4 opens, 5-6 its eyes open; then they look, and flare each time they send a look; 7-9 it burns away.
  if (tick >= 14 && blown < 24) {
    const beat = tick - 50, flare = beat >= 0 && beat % BEAT < 3 || blown >= 0;
    const puff = tick >= 30 && tick < 38 ? 0.05 * Math.sin((tick - 30) / 8 * Math.PI) : flare ? 0.02 : 0, look = {scale: size * (1.04 + puff)};
    if (tick < 44) wheel('fan', 10, tick < 34 ? Math.floor((tick - 14) / 4) : tick < 39 ? 5 : 6, look); else if (blown < 9) wheel(`fan-${heading}`, 2, flare ? 1 : 0, look); else wheel('fan', 10, 7 + Math.floor((blown - 9) / 5), look);
  }
  // The slit in the floor opens where the looks meet.
  if (tick >= 52 && blown < 44) { const i = tick < 67 ? Math.floor((tick - 52) / 5) : blown < 34 ? 3 + Math.floor(tick / 5) % 2 : 5 + Math.floor((blown - 34) / 5); still('mark', 7, i, to.x, to.y - 2 * big, {layer: 'under'}); }
  if (blown >= 0 && blown < 42) still('blaze', 9, blown < 5 ? Math.floor(blown / 2.5) : blown < 22 ? 2 + Math.floor((blown - 5) / 3) % 3 : 5 + Math.floor((blown - 22) / 5), to.x, to.y - 96 * big, {layer: 'under', scale: big * 1.06});
  if (tick >= 66 && blown < 40) { const low = blown < 0 ? 0.6 : 1; still('lick', 6, blown < 0 ? (tick < 71 ? 0 : 1 + Math.floor(tick / 4) % 3) : blown < 30 ? 1 + Math.floor(tick / 3) % 3 : 4 + Math.floor((blown - 30) / 5), to.x, to.y + 6 * big, {layer: 'top', scale: big * (low + 0.06)}); }
  if (blown >= 0 && blown < 23) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.14});

  if (tick >= 50 && blown < 0) for (let k = 0; k < 21; k++) { // every eye sends its looks, the outer ones a little later
    const outer = k < 11, a = ((outer ? k : k - 10.5) / 10 - 0.5) * Math.PI, r = (outer ? 175 : 122) * size, x0 = hub.x + Math.sin(a) * r, y0 = hub.y - Math.cos(a) * r;
    for (let v = Math.max(0, Math.floor((tick - 50) / BEAT) - 2); v * BEAT <= tick - 50; v++) {
      const age = tick - 50 - v * BEAT - some(k, 3) * 5; if ((k + v) % (outer ? 2 : 3) || age < 0 || age >= FLIGHT) continue;
      const t = age / FLIGHT, on = t * (0.55 + 0.45 * t), x1 = to.x + (some(k, 4) - 0.5) * 30 * big, y1 = heart + (some(k, 5) - 0.5) * 36 * big, dx = x1 - x0, dy = y1 - y0;
      const turn = clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 12 / Math.PI), -6, 6) * 15;
      draw(`glance-${turn}`, 0.5, mix(x0, x1, on), mix(y0, y1, on), {layer: t > 0.75 ? 'under' : 'top', flip: dx < 0 ? -1 : 1, scale: mix(size, big, t) * (outer ? 0.9 : 0.7) * (t < 0.2 ? 0.5 + 2.5 * t : 1)});
    }
  }
  for (let i = 0; i < 42; i++) { // feathers and sparks from the wheel; sparks where the looks meet; then all that the fire throws up
    const kind = i < 8 ? 0 : i < 14 ? 1 : 2, age = kind === 0 ? tick - 26 - i * 5 : kind === 1 ? (tick - 62 - (i - 8) * 2) % 12 : blown - some(i, 1) * 20, life = [30, 12, 24 + 18 * some(i, 2)][kind]; if (age < 0 || kind === 1 && tick < 62 + (i - 8) * 2 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = some(i, 7) > 0.5 ? 1 : -1, clip = kind === 2 && i % 4 === 0 || kind === 0 && i % 2 ? 'plume' : 'ember', i4 = clip === 'ember' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 5 + i) % 4, a = some(i, 3) * Math.PI * 2;
    if (kind === 0) still(clip, 4, i4, hub.x + side * (60 + 110 * some(i, 4)) * size + 8 * Math.sin(age / 5) * size, hub.y - (100 * some(i, 5) + 30 * t * (clip === 'ember' ? 1 : -1.4)) * size, {layer: i % 3 ? 'under' : 'top', flip: side, scale: size});
    else if (kind === 1) still(clip, 4, i4, to.x + Math.cos(a) * (20 + 44 * t) * big, heart + Math.sin(a) * (20 + 40 * t) * big, {layer: 'top', flip: side, scale: big});
    else still(clip, 4, i4, to.x + side * (42 + 84 * some(i, 4) * (0.5 + 0.5 * t)) * big + 7 * Math.sin(age / 4 + i) * big, to.y - (10 + 60 * some(i, 5) + (110 + 60 * some(i, 6)) * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.2});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HUNDRED_EYES, draw: drawHundredEyes});
