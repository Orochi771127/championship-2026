// 星界誘心彈 of the space invader (AW32, move 391). A flying saucer, black and white with magenta lamps, glides from its master over the
// foe. A cone of light falls behind the foe, and hearts on crooked wires rise in it like lures. The light goes out, a hatch
// opens, and a giant heart in black bands, a lamp on its breast, drops down behind the foe and goes up in the shape of a heart.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The saucer comes from any direction (pack
// `saucer-beam`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SAUCER_BEAM = Object.freeze({pack: 'saucer-beam', strike: 86, lands: [85, 71, 0.42], latest: 112, ticks: 166, after: 64, leave: 132});

const HIGH = 206, OUT = 72, DROP = 12; // the saucer over the floor; when the light goes out; ticks of the fall

export function drawSaucerBeam(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SAUCER_BEAM;
  if (!parts.ready(pack) || tick < 0 || since >= SAUCER_BEAM.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SAUCER_BEAM.strike, -0.01), waits = since == null && tick >= SAUCER_BEAM.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const above = to.y - Math.max(HIGH * big, to.height + 96 * big), light = to.y - 85 * big, rest = heart - 14 * big; // the light's pivot is 85 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('cone', 6, 3, to.x, light, {layer: 'under', alpha}); still('rim', 2, 0, to.x, to.y, {layer: 'top', alpha}); for (const side of [-1, 1]) still('lure', 4, 1, to.x + side * 58 * big, heart - (side > 0 ? 40 : 10) * big, {layer: 'under', alpha}); }
    still('saucer', 10, blown < 0 ? 4 : 6, to.x, above, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 1.1, alpha});
    return true;
  }

  // The cone: 0-1 opens, 2-4 rises, 5 goes out.
  if (tick >= 36 && tick < OUT + 3) {
    const i = tick < 39 ? 0 : tick < 42 ? 1 : tick < OUT ? 2 + Math.floor(tick / 3) % 3 : 5;
    still('cone', 6, i, to.x, light, {layer: 'under'}); if (i > 1 && i < 5) still('rim', 2, Math.floor(tick / 4) % 2, to.x, to.y, {layer: 'top'});
  }
  for (let i = 0; i < 9; i++) { // the lures, one after the other; when the light goes out they go out too
    const age = tick - 42 - i * 3, t = age / 24; if (age < 0 || t >= 1 || tick >= OUT + 6) continue;
    const side = i % 2 ? 1 : -1, wide = (30 + 50 * some(i, 1)) * mix(1.1, 0.4, t), out = tick >= OUT || t > 0.9;
    still('lure', 4, out ? 3 : [0, 1, 2, 1][Math.floor(tick / 4 + i) % 4], to.x + side * wide * big, to.y - (6 + 150 * t) * big, {layer: i % 4 === 1 && t < 0.5 ? 'top' : 'under', flip: side, scale: big * (0.62 + 0.3 * some(i, 2)) * mix(1, 0.75, t)});
  }

  // The heart, that comes out from behind the saucer: 0-1 blinks, 2 flat as it lands, 3 white-hot. While the hit is not there it hangs over the foe and blinks.
  if (tick >= SAUCER_BEAM.strike - DROP && blown < 3) {
    const t = waits ? 0.62 : clamp((blown + DROP) / DROP), y = mix(above + 24 * big, rest, t * t), i = blown >= 0 ? 3 : blown > -1.6 && !waits ? 2 : Math.floor(tick / 2) % 2;
    still('bomb', 4, i, to.x + (waits ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0), y, {layer: 'under', scale: big * mix(0.6, 1.18, clamp(t * 1.8)) * (blown >= 0 ? 1.12 : 1)});
  }

  // The saucer: 0-3 the lamps run, 4-5 it shines, 6 the hatch is open, 7-9 to pieces.
  if (tick >= 8 && blown < 34) {
    const come = smooth((tick - 8) / 24), i = blown >= 18 ? 7 + Math.floor((blown - 18) / 5.4) : tick >= OUT && blown < 6 ? 6 : tick >= 36 && tick < OUT ? 4 + Math.floor(tick / 5) % 2 : Math.floor(tick / 4) % 4;
    const x = mix(from.x - flip * 60 * size, to.x, come), y = mix(from.y - 230 * size, above, come) + 34 * Math.sin(Math.PI * come) * size + 3 * Math.sin(tick / 6) * big;
    const kick = tick >= OUT + 2 && tick < OUT + 9 ? -7 * Math.sin((tick - OUT - 2) / 7 * Math.PI) : blown >= 2 ? -20 * smooth((blown - 2) / 7) + 16 * smooth((blown - 10) / 12) : 0, shake = blown >= 2 && blown < 18 || waits ? (tick % 4 < 2 ? 2 : -2) : 0;
    still('saucer', 10, i, x + shake * big, y + kick * big, {layer: 'under', flip, scale: big * mix(0.7, 1.04, come), alpha: clamp((tick - 7) / 5)});
  }
  if (blown >= 0 && blown < 31) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.5), to.x, heart - 2 * big, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.55 : 1.24)});

  for (let i = 0; i < 44; i++) { // drops of light behind the saucer; then splinters, hearts and drops
    const early = i < 10, late = i > 35, age = early ? tick - 11 - i * 2.2 : blown - some(i, 1) * 7 - (late ? 18 : 0), life = early ? 16 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.9;
    if (early) { const k = smooth((3 + i * 2.2) / 24); still('spark', 4, Math.floor(t * 4), mix(from.x - flip * 60 * size, to.x, k) + side * 40 * some(i, 3) * size, mix(from.y - 230 * size, above, k) + (34 * Math.sin(Math.PI * k) + 24 + 40 * t) * size, {layer: 'top', scale: size * 1.5}); continue; }
    const kind = late ? 'chip' : ['chip', 'spark', 'lure'][i % 3], x = to.x + side * (late ? 20 + 100 * some(i, 3) : 34 + 116 * some(i, 3) * out) * big;
    const y = late ? above + (some(i, 4) * 30 - 10 + 190 * t * t) * big : to.y - (26 + 96 * some(i, 4) + (kind === 'lure' ? 80 * out : 54 * Math.sin(Math.PI * t) - 96 * t * t)) * big;
    still(kind, 4, kind === 'chip' ? Math.floor(age / 3 + i) % 4 : kind === 'lure' ? (t > 0.8 ? 3 : Math.floor(age / 5 + i) % 3) : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 && Math.abs(x - to.x) > 40 * big || kind === 'spark' ? 'top' : 'under', flip: side, scale: big * (kind === 'lure' ? 0.66 : kind === 'chip' ? 1.2 : 1.4), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SAUCER_BEAM, draw: drawSaucerBeam});
