// 星盤刻時擊 (the star bird's special). A clock face of the night sky opens on the floor round the foe; its hands run
// backwards, faster and faster, and stop; the bird strikes the floor, and the twelve hours go off one after the other, each
// a pillar of light with a star. Then the dial goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `star-dial`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const STAR_DIAL = Object.freeze({pack: 'star-dial', strike: 86, latest: 88, ticks: 176, after: 86, settles: 68, leave: 132});

// The battle throws the foe up at tick 88 and takes its health at 128: the first hour strikes with the throw, the last with the blow.
const HOUR = 3.5; // ticks from one hour to the next

export function drawStarDial(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STAR_DIAL;
  if (!parts.ready(pack) || tick < 0 || since >= STAR_DIAL.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - STAR_DIAL.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.2) * 0.86;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const last = blown - 11 * HOUR, alpha = Math.min(clamp((tick - 16) / 12), last < 0 ? 1 : 1 - last / 26); if (alpha <= 0) return true;
    still('dial', 24, blown < 0 ? 3 : 16, to.x, to.y, {layer: 'under', alpha});
    if (last >= 0) still('toll', 5, 1, to.x, to.y, {layer: 'under', alpha});
    return true;
  }

  // 0-3 opens, 4-15 the hands at each hour, 16-17 stopped and lit, 18-23 goes to pieces.
  if (tick >= 18 && blown < 70) {
    const turned = Math.floor((clamp((tick - 34) / 38) ** 1.7) * 36), i = tick < 34 ? Math.floor((tick - 18) / 4) : tick < 72 ? 4 + (36 - turned) % 12 : blown < 46 ? 16 + Math.floor(tick / 3) % 2 : 18 + Math.floor((blown - 46) / 4);
    if (i < 24) still('dial', 24, i, to.x, to.y, {layer: 'under'});
  }
  for (const first of [0, 11 * HOUR]) if (blown >= first && blown < first + 18) still('toll', 5, Math.floor((blown - first) / 3.6), to.x, to.y, {layer: 'under'});
  for (let h = 0; h < 12; h++) { // the hours, from twelve on, on the very marks of the dial
    const age = blown - h * HOUR, a = (h * 30 - 90) * Math.PI / 180; if (age < 0 || age >= 19) continue;
    still('strike', 7, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 3), to.x + Math.cos(a) * 123 * big, to.y + Math.sin(a) * 123 * 0.46 * big, {layer: Math.sin(a) > 0.1 ? 'top' : 'under', scale: big * (h % 3 ? 0.82 : 1)});
  }
  for (let i = 0; i < 26; i++) {
    const early = i < 12, age = blown - (early ? i * HOUR + 2 : 41 + some(i, 1) * 8), life = 26 + 16 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = early ? (i * 30 - 90) * Math.PI / 180 : some(i, 3) * Math.PI * 2, r = (early ? 123 - 60 * t : 40 + 100 * some(i, 4)) * big, up = (early ? 120 + 26 * t : 90 * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.5 + some(i, 5))) * big;
    still(i % 3 === 2 ? 'cog' : 'star', 4, Math.floor(age / 4 + i) % 4, to.x + Math.cos(a) * r, Math.min(to.y + Math.sin(a) * r * 0.46 - up, heart + 80 * big), {layer: Math.sin(a) > 0 ? 'top' : 'under', alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  return true;
}

/** Its own drawings carry the slap: nothing moves its body. */
export const show = Object.freeze({...STAR_DIAL, draw: drawStarDial});
