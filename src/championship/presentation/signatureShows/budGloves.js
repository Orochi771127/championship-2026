// 花刺落英 of the thorn-flower queen (MA46, move 238). Two thorny vines come out of the floor left and right of the foe, each
// with a closed bud for a fist, golden thorns for knuckles. They keep their guard and strike by turns; the last bud opens
// as it hits: a full flower with thorns stands behind the foe, holds it in its petals, and is blown away petal by petal.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `bud-gloves`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BUD_GLOVES = Object.freeze({pack: 'bud-gloves', strike: 86, lands: [85, 81, 0.18], latest: 112, ticks: 170, after: 68, leave: 132});

const TAPS = [[50, 1], [59, -1], [68, 1]]; // light hits before the blow: tick, side (-1: from the caster's side)

export function drawBudGloves(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BUD_GLOVES;
  if (!parts.ready(pack) || tick < 0 || since >= BUD_GLOVES.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BUD_GLOVES.strike, -0.01), waits = since == null && tick >= BUD_GLOVES.strike, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const half = Math.min(to.width * 0.3, 46 * big), foot = half + 134 * big, bloom = heart - 6 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) for (const side of [-1, 1]) still('arm', 12, 3, to.x + side * foot, to.y + 4 * big, {layer: 'under', flip: -side, scale: big * 1.12, alpha});
    else { still('flower', 11, 4, to.x, bloom, {layer: 'under', alpha}); still('lip', 7, 2, to.x, to.y + 4 * big, {layer: 'top', alpha}); }
    return true;
  }

  // The two fists. 0-2 grows, 3-4 guard, 5 drawn back, 6 shoots forward, 7 hits, 8-11 withers.
  for (const own of [-1, 1]) {
    const side = own * flip, last = own < 0, born = last ? 12 : 18, out = blown - (last ? 3 : 7); if (tick < born || out >= 16) continue;
    const tap = TAPS.filter(([, s]) => s === own).map(([at]) => tick - at).find(age => age >= -7 && age < 10) ?? 99;
    const i = out >= 0 ? 8 + Math.floor(out / 4) : tick < born + 12 ? Math.floor((tick - born) / 4) : last && (waits || blown > -13) ? waits || blown < -3 ? 5 : blown < 0 ? 6 : 7 : tap < -2 ? 5 : tap < 0 ? 6 : tap < 4 ? 7 : 3 + Math.floor((tick + own * 3) / 6) % 2;
    const pull = last && (waits || blown > -13) ? waits || blown < -3 ? -10 - 2 * Math.sin(tick / 2) : 8 : tap < -2 ? -5 : tap < 4 ? 6 : 0, strong = last && blown > -3 && !waits;
    still('arm', 12, i, to.x + side * (foot - pull * big), to.y + 4 * big, {layer: 'under', flip: -side, scale: big * (strong ? 1.22 : 1.12)});
  }
  for (const [at, own] of TAPS) { const age = tick - at; if (age >= 0 && age < 15 && blown < 0) still('pow', 7, age < 3 ? Math.floor(age / 1.5) : 2 + Math.floor((age - 3) / 2.6), to.x + own * flip * half * 0.7, heart, {layer: age < 3 ? 'under' : 'top', flip: own * flip, scale: big * 0.56}); }

  // The flower. 0-1 opens, 2-3 shines, 4-5 stands, 6-10 its petals leave.
  if (blown >= 0 && blown < 62) {
    const i = blown < 3 ? 0 : blown < 6 ? 1 : blown < 9 ? 2 : blown < 14 ? 3 : blown < 34 ? 4 + Math.floor(blown / 7) % 2 : 6 + Math.floor((blown - 34) / 5.6), swell = blown > 5 && blown < 14 ? 1 + 0.09 * Math.sin((blown - 5) / 9 * Math.PI) : 1;
    still('flower', 11, i, to.x, bloom, {layer: 'under', flip, scale: big * 1.1 * swell});
    if (blown >= 3 && blown < 52) still('lip', 7, blown < 6 ? 0 : blown < 9 ? 1 : blown < 36 ? 2 + Math.floor(blown / 7) % 2 : 4 + Math.floor((blown - 36) / 5.4), to.x, to.y + 6 * big, {layer: 'top', flip, scale: big * 1.05});
  }
  if (blown >= 0 && blown < 26) still('pow', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.4), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.35 : 1.32)});

  for (let i = 0; i < 46; i++) { // petals from each light hit; out of the blow, with thorns; and a rain of petals at the end
    const kind = i < 12 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? tick - TAPS[i % 3][0] - i % 4 : kind === 1 ? blown - some(i, 1) * 5 : blown - 12 - (i - 28) * 1.7, life = [22, 24 + 14 * some(i, 2), 24][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, thorn = kind === 1 && i % 3 === 0, far = kind === 1 ? 44 + (30 + 90 * some(i, 4)) * (1 - (1 - t) ** 2) : 0;
    const x = to.x + (kind === 0 ? TAPS[i % 3][1] * flip * half + side * (12 + 50 * some(i, 4)) * t * big : kind === 1 ? Math.cos(a) * far * big : ((some(i, 4) - 0.5) * 250 + 12 * Math.sin(age / 4 + i)) * big);
    const y = kind === 0 ? heart + (-40 * Math.sin(t * Math.PI * 0.7) + 50 * t * t + (some(i, 5) - 0.5) * 40) * big : kind === 1 ? heart + (Math.sin(a) * far * 0.8 + 26 * t * t) * big : mix(heart - (70 + 60 * some(i, 5)) * big, to.y + 12 * big, smooth(t) * 0.9);
    still(thorn ? 'thorn' : 'petal', thorn ? 4 : 6, Math.floor(age / 4 + i) % (thorn ? 4 : 6), x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (1.15 - 0.35 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BUD_GLOVES, draw: drawBudGloves});
