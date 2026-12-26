// 曦冕烈焰擊 of the dawn-crown lion (GR18). The ring behind its head rises, grows and catches fire, drops to the floor as a wheel
// of gold taller than the lion, turns faster and faster on the spot and rolls over to the foe; there it opens into a sunrise.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wheel is drawn from the side, aslant and
// from the front (pack `corona-wheel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CORONA_WHEEL = Object.freeze({pack: 'corona-wheel', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const VIEWS = {U: 'front', D: 'front', UR: 'slant', DR: 'slant', R: 'side'}, DROP = 40, GO = 64; // it touches the floor; it rolls off

export function drawCoronaWheel(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CORONA_WHEEL;
  if (!parts.ready(pack) || tick < 0 || since >= CORONA_WHEEL.after) return false;
  const {size, heart, heading, ...way} = layout(show), flip = Math.abs(to.x - from.x) < 1 ? show.side || 1 : way.flip, blown = since ?? Math.min(tick - CORONA_WHEEL.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wheel = `wheel-${VIEWS[heading]}`, up = heading === 'U', down = heading === 'D';
  // Where it stands before it rolls: in front of the lion, or beside it when the foe is straight above or below.
  const head = {x: from.x - flip * 4 * size, y: from.y - from.height * 0.86}, dx = to.x - from.x, dy = to.y - from.y;
  const start = up || down ? {x: from.x + flip * (from.width * 0.5 + 34 * size), y: from.y + (down ? 6 : -4) * size} : {x: from.x + dx * 0.24, y: from.y + dy * 0.24}, tall = 94;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still(wheel, 4, 0, start.x, start.y - tall * size, {layer: down ? 'top' : 'under', alpha}); else still('sunrise', 12, 4, to.x, to.y - 8 * big, {layer: 'under', flip: 1, scale: big, alpha});
    return true;
  }

  const roll = clamp((tick - GO) / (CORONA_WHEEL.strike - GO)), gone = blown >= 0 ? 1 : roll * roll * 0.7 + roll * 0.3;
  // 0-4: the ring leaves its head and grows.
  if (tick >= 12 && tick < DROP) {
    const t = (tick - 12) / (DROP - 12), i = Math.min(4, Math.floor(t * 5)), rise = smooth(t / 0.72), fall = clamp((t - 0.72) / 0.28) ** 2;
    still('halo', 5, i, mix(head.x, start.x, smooth((t - 0.3) / 0.7)), mix(mix(head.y, head.y - 62 * size, rise), start.y - tall * size, fall), {layer: 'under'});
  }
  // On the floor it turns, first on the spot, then away to the foe.
  if (tick >= DROP && blown < 0) {
    const age = tick - DROP, hop = roll ? Math.abs(Math.sin(roll * 9)) * 6 * (1 - roll) : age < 12 ? 9 * Math.sin(Math.PI * age / 12) : tick % 4 < 2 ? 0 : 1.6, pull = roll ? 0 : -10 * smooth((tick - 50) / 12);
    const spin = tick < 52 ? tick / 3 : tick / 1.5, x = mix(start.x + dx / (Math.hypot(dx, dy) || 1) * pull * size, to.x, gone), y = mix(start.y, to.y + 6 * size, gone) - (tall + hop) * mix(size, big, gone);
    still(wheel, 4, Math.floor(spin) % 4, x, y, {layer: since == null && tick >= CORONA_WHEEL.strike ? 'under' : up && gone < 0.7 || !down && gone < 0.12 ? 'under' : 'top', scale: mix(size, big, gone)});
  }
  // The sun: 0-3 comes up behind the foe, 4-6 shines, 7-11 goes out.
  if (blown >= 1 && blown < 46) still('sunrise', 12, blown < 11 ? Math.floor((blown - 1) / 2.5) : blown < 26 ? 4 + Math.floor(blown / 4) % 3 : 7 + Math.floor((blown - 26) / 4), to.x, to.y - 10 * big, {layer: 'under', flip: 1, scale: big * 1.14});
  if (blown >= 0 && blown < 18) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 12; i++) { // fire stays on its track
    const u = i / 12, age = tick - (GO + Math.sqrt(u) * 21), life = 26; if (tick < GO || age < 0 || age >= life || blown > 24) continue;
    still('flame', 5, Math.min(4, Math.floor(age / life * 5)), mix(start.x, to.x, u) + (some(i, 1) - 0.5) * 12 * size, mix(start.y, to.y, u) + (some(i, 2) - 0.5) * 8 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * (0.8 + 0.4 * some(i, 3))});
  }
  for (let i = 0; i < 44; i++) { // sparks from the turning rim, then from the sun
    const early = i < 18, age = early ? tick - 42 - i * 2.4 : blown - some(i, 1) * 14, life = early ? 14 : 26 + 24 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, born = clamp((42 + i * 2.4 - GO) / 22), g = born * born * 0.7 + born * 0.3, clip = !early && i % 5 === 0 ? 'flame' : 'ember', count = clip === 'flame' ? 5 : 4;
    const x = early ? mix(start.x, to.x, g) - flip * (20 + 70 * t * some(i, 3)) * size : to.x + side * (20 + 34 * some(i, 6) + 110 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = early ? mix(start.y, to.y, g) - 60 * some(i, 4) * Math.sin(Math.PI * t) * size : to.y + ((some(i, 5) - 0.5) * 34 - (50 + 140 * some(i, 4)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(clip, count, Math.min(count - 1, Math.floor(t * count)), x, y, {layer: early || i % 3 ? 'top' : 'under', flip: side, scale: early ? size : big});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CORONA_WHEEL, draw: drawCoronaWheel});
