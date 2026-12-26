// 飛龍天墜 (the sky dragon's special). A small mark on the floor under the foe grows and grows; then his spear, taller than a
// house, comes out of the sky and stands in it. Plumes of air open round the point, feathers sink, and the spear goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sky-spear`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const SKY_SPEAR = Object.freeze({pack: 'sky-spear', strike: 86, lands: [123], latest: 112, ticks: 176, after: 74, leave: 132});

const FALL = 9; // ticks from the edge of the sky to the floor

export function drawSkySpear(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SKY_SPEAR;
  if (!parts.ready(pack) || tick < 0 || since >= SKY_SPEAR.after) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - SKY_SPEAR.strike, -0.01), big = size * clamp(to.height / (120 * size), 0.85, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It comes down just behind the middle of the foe, so the foe is seen before it.
  const point = {x: to.x - flip * 4 * big, y: to.y - 3 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('shadow', 6, 4, to.x, to.y, {layer: 'under', alpha});
    if (blown >= 0) { still('spear', 10, 3, point.x, point.y, {layer: 'under', scale: big * 1.25, alpha}); still('crown', 7, 3, to.x, to.y, {layer: 'under', alpha}); }
    return true;
  }

  if (tick >= 22 && blown < 6) still('shadow', 6, Math.min(5, Math.floor((tick - 22) / 60 * 6)), to.x, to.y, {layer: 'under', scale: big * (blown > -FALL ? 1.08 : 1)});
  if (blown >= -FALL && blown < 44) {
    const drop = blown < 0 ? (1 - ((blown + FALL) / FALL) ** 1.5) * 420 * big : 0, hum = blown >= 0 && blown < 14 ? Math.floor(blown / 2) % 2 : 0;
    const i = blown < 0 ? Math.floor(tick / 2) % 3 : blown < 24 ? 3 + hum : 5 + Math.floor((blown - 24) / 4);
    if (blown < 0) still('wind', 3, Math.floor(tick / 2) % 3, point.x, point.y - drop, {layer: 'top', scale: big * 1.25});
    still('spear', 10, i, point.x, point.y - drop, {layer: blown < -2 ? 'top' : 'under', scale: big * 1.25});
  }
  // The back half of the crown is behind the foe with the spear; it opens so wide that the foe stands free in it.
  if (blown >= 0 && blown < 30) still('crown', 7, blown < 3 ? 0 : 1 + Math.floor((blown - 3) / 4.6), to.x, to.y, {layer: 'under', scale: big * 1.15});

  for (let i = 0; i < 26; i++) {
    const age = blown - 2 - some(i, 1) * 6, life = 44 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, r = (30 + 100 * some(i, 4)) * big * (1 - (1 - t) ** 3), up = (60 + 110 * some(i, 5)) * big * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.94)) ** 0.8;
    still(i % 3 ? 'feather-a' : 'feather-b', 6, Math.floor(age / 6 + i) % 6, to.x + Math.cos(a) * r + Math.sin(age / 9 + i) * 9 * big, to.y + Math.sin(a) * r * 0.4 - up, {layer: Math.sin(a) > 0 ? 'top' : 'under', flip: i % 2 ? 1 : -1, alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** Before the fall he is off the field, up in the sky, and he comes down with his spear. */
export function skySpearBody(show) {
  const {from, at = from, to, side, tick, reducedMotion = false, leave = SKY_SPEAR.leave} = show; // `at`: where the battle has him now
  if (reducedMotion || tick < 34) return null;
  const back = clamp((tick - leave) / (leave < SKY_SPEAR.leave ? 12 : 22)); if (back >= 1) return null;
  const up = smooth((tick - 34) / 16), down = clamp((tick - 77) / 9) ** 1.5, gone = smooth((tick - 52) / 14), k = gone * (1 - smooth(back));
  const land = {x: to.x - side * (to.width * 0.35 + from.width * 0.55), y: to.y + 1};
  return {offsetX: (land.x - at.x) * k, offsetY: (land.y - at.y) * k, lift: from.height * (4.2 * up * (1 - down) + Math.sin(Math.PI * back) * 0.2), squashX: 1, squashY: 1};
}

export const show = Object.freeze({...SKY_SPEAR, draw: drawSkySpear, body: skySpearBody});
