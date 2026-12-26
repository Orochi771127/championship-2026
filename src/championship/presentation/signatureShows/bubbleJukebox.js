// 泡歌迴旋 of the bubble-song tadpole (GR05, move 68). A record of water turns under the foe; bubbles with music in them circle
// it and pop one by one to the beat, each pop blows up the last one behind it: a bubble in a gold ring, its notes as big as
// he is. It lights up, drops on the foe and bursts into a splash full of notes.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `bubble-jukebox`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const BUBBLE_JUKEBOX = Object.freeze({pack: 'bubble-jukebox', strike: 86, lands: [85, 82, 0.3], latest: 112, ticks: 166, after: 64, leave: 132});

const BEATS = [50, 57, 64, 71, 78], TUNES = ['tune-a', 'tune-b', 'tune-c', 'tune-b', 'tune-a']; // the tick each bubble pops

export function drawBubbleJukebox(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BUBBLE_JUKEBOX;
  if (!parts.ready(pack) || tick < 0 || since >= BUBBLE_JUKEBOX.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BUBBLE_JUKEBOX.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = Math.min(heart - 62 * big, to.y - to.height - 4 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('record', 11, 3, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) { still('great', 12, 5, to.x, high, {layer: 'under', alpha}); for (const side of [-1, 1]) still(side < 0 ? 'tune-a' : 'tune-c', 8, 3, to.x + side * 100 * big, to.y - 40 * big, {layer: 'under', alpha}); } else still('splash', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The record: 0-2 comes, 3-6 turns, 7-10 breaks.
  if (tick >= 10 && blown < 24) still('record', 11, tick < 22 ? Math.floor((tick - 10) / 4) : blown < 6 ? 3 + Math.floor(tick / 4) % 4 : 7 + Math.floor((blown - 6) / 4.6), to.x, to.y + 2 * big, {layer: 'under'});
  const hop = BEATS.reduce((most, beat) => Math.max(most, tick >= beat ? 1 - (tick - beat) / 7 : 0), 0);
  // The last bubble: 0-3 blown up with each pop, 4-6 wobbles, 7 lit, 8-11 pops. It drops on the foe just before the blow.
  if (tick >= 44 && blown < 13) {
    const i = tick < 57 ? (tick < 50 ? 0 : 1) : tick < 71 ? (tick < 64 ? 2 : 3) : blown < -4 ? 4 + Math.floor(tick / 5) % 3 : blown < 1 ? 7 : 8 + Math.floor((blown - 1) / 3), down = clamp((blown + 5) / 5) ** 2, lift = 10 * smooth((blown + 14) / 8) * (1 - down) * big;
    still('great', 12, i, to.x, high + (heart - 10 * big - high) * down - lift + Math.sin(tick / 7) * 3 * big * (1 - down), {layer: 'under', flip: 1, scale: big * (1 + 0.07 * hop + (blown >= 1 ? 0.06 : 0))});
  }
  for (let i = 0; i < 5; i++) { // the small ones: 0-1 blown up, 2-4 wobble, 5-7 pop
    const born = 18 + i * 4, beat = BEATS[i]; if (tick < born || tick >= beat + 9 || blown >= 0) continue;
    const turn = flip * (Math.min(tick, beat) * 0.052 + i * Math.PI * 0.8) - 0.4, deep = Math.sin(turn), pop = tick >= beat;
    still(TUNES[i], 8, pop ? 5 + Math.floor((tick - beat) / 3) : tick < born + 8 ? Math.floor((tick - born) / 4) : 2 + Math.floor((tick + i * 3) / 6) % 3, to.x + Math.cos(turn) * Math.max(112 * big, to.width * 0.6 + 30 * big), to.y + (deep * 40 - 50 + Math.sin(tick / 8 + i * 2) * 5) * big, {layer: deep > 0.1 ? 'top' : 'under', scale: big * (0.98 + 0.14 * deep)});
  }
  if (blown >= 0 && blown < 30) still('splash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.08});

  for (let i = 0; i < 44; i++) { // a note out of every pop; notes, water and beads out of the last
    const early = i < 10, age = early ? tick - BEATS[i % 5] - 1 : blown - 1 - some(i, 1) * 8, life = early ? 24 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 4 === 0 ? 'note' : i % 4 === 1 ? 'bead' : 'drop', out = 1 - (1 - t) ** 1.8; let x, y;
    if (early) { const n = i % 5, turn = flip * (BEATS[n] * 0.052 + n * Math.PI * 0.8) - 0.4; x = to.x + (Math.cos(turn) * 112 + side * (6 + 16 * t)) * big; y = to.y + (Math.sin(turn) * 40 - 54 - 62 * out) * big; }
    else { const turn = some(i, 3) * Math.PI * 2, far = 46 + (clip === 'note' ? 116 : 60 + 90 * some(i, 4)) * out; x = to.x + Math.cos(turn) * far * big; y = heart + (Math.sin(turn) * far * 0.8 + (clip === 'drop' ? 90 * t * t - 24 * Math.sin(Math.PI * t) : -34 * t)) * big; }
    still(clip, 4, clip === 'note' ? (early ? i : i >> 2) % 4 : clip === 'bead' ? (t > 0.88 ? 3 : Math.min(2, Math.floor(t * 4))) : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 3 ? 'top' : 'under', scale: big * (clip === 'note' && !early ? 1.25 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** He acts with his ordinary attack: nothing moves his body. */
export const show = Object.freeze({...BUBBLE_JUKEBOX, draw: drawBubbleJukebox});
