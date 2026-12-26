// 黃銅妖音 (the golden lion's special). A frame is put up before him and a brass gong, taller than he is, hangs in it; his two
// fists strike it, and three rings of sound roll over to the foe, shut in on it and burst. The gong shakes and goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The gong is drawn from the side, aslant and
// from the front, the sound for each 15 degrees (pack `brass-gong`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const BRASS_GONG = Object.freeze({pack: 'brass-gong', strike: 86, lands: [85, 73, 0.36], latest: 112, ticks: 170, after: 68, leave: 132});

const FLIGHT = 10; // ticks from the gong to the foe
const VIEWS = {U: 'front', D: 'front', UR: 'slant', DR: 'slant', R: 'side'};

export function drawBrassGong(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BRASS_GONG;
  if (!parts.ready(pack) || tick < 0 || since >= BRASS_GONG.after) return false;
  const {size, chest, heart, flip, far, ux, uy, angle, heading} = layout(show), blown = since ?? Math.min(tick - BRASS_GONG.strike, -0.01), rung = blown + FLIGHT;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const gong = `gong-${VIEWS[heading]}`, big = size * 0.92, away = Math.min(far * 0.42, from.width * 0.4 + 30 * size);
  // It stands on the floor before him, but at his back when the foe is below: there it would hide him. Its middle is 96 px of
  // the picture above its feet.
  const behind = heading === 'D', stand = {x: from.x + (behind ? 0 : ux * away), y: from.y + (behind ? -14 * size : (to.y - from.y) / far * away) - 96 * big}, layer = uy > 0.25 && !behind ? 'top' : 'under';
  const near = clamp(to.height / (120 * size), 0.85, 1.35) * size;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(gong, 13, 3, stand.x, stand.y, {layer, scale: big, alpha});
    if (blown >= 0) still('ring', 8, 4, to.x, heart, {layer: 'top', flip: 1, scale: near, alpha});
    return true;
  }

  // 0-2 put up, 3 hangs, 4 struck, 5-7 shakes, 8-12 goes to pieces.
  if (tick >= 26 && blown < 42) {
    const i = tick < 41 ? Math.floor((tick - 26) / 5) : rung < 0 ? 3 : rung < 3 ? 4 : blown < 20 ? 5 + Math.floor(rung / 3) % 3 : 8 + Math.floor((blown - 20) / 4.4);
    if (i < 13) still(gong, 13, i, stand.x, stand.y, {layer, scale: big});
  }
  if (rung >= 0 && rung < 12) still('dent', 4, Math.floor(rung / 3), stand.x, stand.y, {layer: 'top'});

  // Three rings, one after the other; each is as large as the gong when it leaves and as large as the foe when it is there.
  for (let n = 0; n < 3; n++) {
    const t = (rung - n * 6) / FLIGHT; if (t < 0 || t >= 1) continue;
    still(`wave-${angle}`, 3, Math.floor(tick / 2) % 3, mix(stand.x, to.x, t), mix(mix(stand.y, chest, 0.4), heart, t), {layer: 'top', scale: mix(size * 1.05, near, t)});
  }
  for (let n = 0; n < 3; n++) { // each shuts in on the foe and bursts, the last one widest
    const age = blown + 4 - n * 6; if (age < 0 || age >= 26) continue;
    still('ring', 8, age < 4.5 ? Math.floor(age / 1.5) : 3 + Math.floor((age - 4.5) / 4.4), to.x, heart, {layer: 'top', flip: 1, scale: near * (0.82 + 0.16 * n)});
  }

  for (let i = 0; i < 20; i++) { // brass splinters, first from the foe, then from the gong
    const own = i % 2, age = blown - (own ? 20 + some(i, 1) * 9 : 2 + some(i, 1) * 12), life = 26 + 18 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, r = (34 + 74 * some(i, 4)) * size * (1 - (1 - t) ** 3), spot = own ? stand : {x: to.x, y: heart};
    still(i % 4 < 2 ? 'note-a' : 'note-b', 4, Math.floor(age / 3 + i) % 4, spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r * 0.6 + (84 * t * t - 30 * Math.sin(Math.PI * t)) * size, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** His own drawings carry the blow: nothing moves his body. */
export const show = Object.freeze({...BRASS_GONG, draw: drawBrassGong});
