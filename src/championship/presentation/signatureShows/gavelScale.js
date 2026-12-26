// 耀裁聖判 of the white and gold angel lancer (AW33, move 398). Golden scales with white wings stand up behind the foe, a blue stone on
// one pan; feathers fall on the other, one by one, until it sinks. A giant golden gavel appears above, waits, and strikes the
// floor beside the foe: judgement is given. A ring of light runs out over the floor and feathers of light burst round the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The feathers come from its own side, the gavel
// stands on the other (pack `gavel-scale`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const GAVEL_SCALE = Object.freeze({pack: 'gavel-scale', strike: 86, lands: [164, 161, 0.1], latest: 112, ticks: 166, after: 64, leave: 132});

const FALLS = 8, BEAT = 4.6, FIRST = 25; // so many feathers; ticks between two; when the first lies on the pan
const PAN = [-20, -20, -20, -10, 0, 10, 19, 28, 19, 19, 19, 19]; // how much lower the pan hangs, picture by picture, from its middle

export function drawGavelScale(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = GAVEL_SCALE;
  if (!parts.ready(pack) || tick < 0 || since >= GAVEL_SCALE.after) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - GAVEL_SCALE.strike, -0.01), waits = since == null && tick >= GAVEL_SCALE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 88) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const body = to.y - 104 * big, hit = {x: to.x + flip * 104 * big, y: to.y + 6 * big}, grip = {x: hit.x + flip * 134 * big, y: hit.y - 50 * big}; // where the gavel strikes, and the end of its handle

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('scale', 12, blown < 0 ? 5 : 8, to.x, body, {layer: 'under', flip, alpha}); still('gavel', 10, blown < 0 ? 0 : 6, grip.x, grip.y - (blown < 0 ? 66 : 0) * big, {layer: 'top', flip, alpha});
    if (blown >= 0) { still('ring', 5, 2, hit.x, hit.y, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The scales: 0-1 rise, 2 level, 3-6 one step lower with every second feather, 7 swings on, 8 lies still and lit, 9-11 to pieces.
  const lain = Math.floor((tick - FIRST) / BEAT) + 1, down = FIRST + (FALLS - 1) * BEAT;
  if (tick >= 11 && blown < 34) {
    const i = tick < 15 ? 0 : tick < 19 ? 1 : lain < 1 ? 2 : tick < down ? 3 + Math.min(3, lain >> 1) : blown >= 17 ? 9 + Math.floor((blown - 17) / 5.7) : tick < down + 5 || blown >= 0 && blown < 6 ? 7 : blown > -8 || waits ? 8 : 6;
    const shake = tick < 19 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0, hop = blown >= 0 && blown < 8 ? -9 * Math.sin(blown / 8 * Math.PI) * big : 0;
    still('scale', 12, i, to.x + shake, body + hop + 14 * big, {layer: 'under', flip});
  }
  // The feathers: from over its master to the pan, swinging as they fall.
  for (let i = 0; i < FALLS; i++) {
    const land = FIRST + i * BEAT, age = tick - land + 22; if (age < 0 || age >= 22) continue;
    const t = age / 22, i4 = Math.min(6, 2 + (i + 3 >> 1)), x = mix(mix(from.x, to.x - flip * 112 * big, 0.55), to.x - flip * 110 * big, smooth(t * 1.3)) + 22 * Math.sin(t * 9 + i) * (1 - t) * big, y = mix(Math.min(chest, body) - 130 * size, body + (14 + PAN[i4]) * big, t);
    still('feather', 4, Math.floor(t * 9 + i) % 4, x, y, {layer: 'top', flip: i % 2 ? 1 : -1, scale: big * 0.95, alpha: clamp(age / 4)});
  }

  // The gavel: 0 raised, 1 drawn back, 2-4 swings, 5 strikes, 6 lies, 7-9 to pieces.
  const born = 48;
  if (tick >= born && blown < 33) {
    const i = blown >= 15 ? 7 + Math.floor((blown - 15) / 6) : blown >= 5 ? 6 : blown >= 0 ? 5 : waits || blown < -7 ? (tick < 68 ? 0 : 1) : blown < -4.5 ? 2 : blown < -2 ? 3 : 4;
    const come = smooth((tick - born) / 10), lift = blown >= 0 ? 0 : waits ? 76 : 66 + 10 * smooth((tick - 66) / 8) - 76 * clamp((blown + 7) / 7) ** 1.5, bounce = blown >= 5 && blown < 12 ? -7 * Math.sin((blown - 5) / 7 * Math.PI) : 0;
    const inward = blown >= 0 ? 0 : 74 * (1 - (waits ? 0 : clamp((blown + 7) / 7))); // raised it hangs nearer to the foe
    const shake = i === 1 || blown >= 0 && blown < 5 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0, bob = i === 0 ? 3 * Math.sin(tick / 5) : 0;
    still('gavel', 10, i, grip.x + (shake - flip * inward) * big, grip.y - (lift + bob - bounce) * big, {layer: 'top', flip, scale: big * mix(0.4, 1, come), alpha: come});
  }
  if (blown >= 0 && blown < 25) for (const late of [0, 7]) { // the ring of light, and a second one after it
    const age = blown - late; if (age < 0 || age >= 18) continue;
    still('ring', 5, Math.floor(age / 3.6), hit.x, hit.y, {layer: 'under', scale: big * (1.1 + age * 0.03) * (late ? 0.8 : 1)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.4 : 1.12)});

  for (let i = 0; i < 48; i++) { // light that gathers to the gavel; then splinters of the floor, feathers and drops of light
    const early = i < 14, age = early ? tick - born + 8 - i * 1.3 : blown - some(i, 1) * 7 - (i > 38 ? 14 : 0), life = early ? 14 : 24 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.9;
    if (early) { const r = 100 * (1 - t) * big; still('spark', 4, Math.floor(t * 3), grip.x - flip * 86 * big + Math.cos(a) * r, grip.y - 190 * big + Math.sin(a) * r * 0.9, {layer: 'top', scale: big * 1.3}); continue; }
    const kind = ['chip', 'feather', 'spark'][i % 3], home = i % 3 === 0 ? hit.x : to.x, x = home + side * (30 + 110 * some(i, 4) * out) * big;
    const y = to.y - (kind === 'feather' ? 50 + 120 * some(i, 5) + 40 * out - 60 * t * t : 14 + 60 * some(i, 5) + 80 * Math.sin(Math.PI * Math.min(1, t * 1.1)) - 60 * t * t) * big;
    still(kind, 4, kind === 'chip' ? Math.floor(age / 3 + i) % 4 : kind === 'feather' ? Math.floor(age / 6 + i) % 4 : Math.min(3, Math.floor(t * 4)), x + (kind === 'feather' ? 10 * Math.sin(age / 5 + i) * big : 0), y, {layer: Math.abs(x - to.x) > 44 * big || kind === 'spark' ? 'top' : 'under', flip: side, scale: big * (kind === 'feather' ? 0.75 : 1.25), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...GAVEL_SCALE, draw: drawGavelScale});
