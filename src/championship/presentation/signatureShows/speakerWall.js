// 狂奏音波 of the purple ape (AW05, move 328). Square loudspeaker boxes with golden rims drop out of the air and stack up to a wall
// behind the caster, its own golden brow on top. The cones jump row by row; with each beat a row of sound, bars that dance
// along an arc, rolls over the floor to the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wall turns to the foe and the sound
// rolls in any direction (pack `speaker-wall`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const SPEAKER_WALL = Object.freeze({pack: 'speaker-wall', strike: 86, lands: [85, 64, 0.49], latest: 112, ticks: 168, after: 66, leave: 132});

const FLIGHT = 22, BEAT = 8, STEP = {D: [60, 0], R: [40.1, -26.8], UR: [-40.1, -26.8]}; // a row's way to the foe; between rows; from box to box

export function drawSpeakerWall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SPEAKER_WALL;
  if (!parts.ready(pack) || tick < 0 || since >= SPEAKER_WALL.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - SPEAKER_WALL.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The wall stands behind him; where the foe is away from the viewer it is seen from behind and stands beside him.
  const way = heading === 'D' ? 'D' : heading[0] === 'U' ? 'UR' : 'R', [sx, sy] = STEP[way];
  const wall = {x: from.x - flip * (way === 'D' ? 0 : heading === 'U' ? 128 : 112) * size, y: from.y + (way === 'D' ? -34 : way === 'R' ? -6 : 16) * size};
  const spot = (col, row) => ({x: wall.x + flip * sx * (col - 1.5) * size, y: wall.y + (sy * (col - 1.5) - row * 56.4) * size}), kind = (col, row) => way === 'UR' ? 'back' : `${(col + row) % 2 ? 'two' : 'one'}-${way}`, boxes = way === 'UR' ? 5 : 7;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let col = 3; col >= 0; col--) for (let row = 0; row < 3; row++) { const at = spot(col, row); still(kind(col, row), boxes, blown < 0 ? 0 : way === 'UR' ? 1 : 3, at.x, at.y, {layer: 'under', flip, alpha}); }
    const top = spot(1.5, 3); still(`crest-${way}`, 4, blown < 0 ? 0 : 1, top.x, top.y, {layer: 'under', flip, alpha});
    for (const k of [0.4, 0.75]) still(`wave-${heading}`, 4, 1, mix(from.x, to.x, k), mix(from.y, to.y, k), {layer: 'under', flip, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big, alpha});
    return true;
  }

  // Row by row it beats: in, out and lit, out, still.
  const beat = row => { const age = tick - 62 - row * 2; return age < -2 || blown > 18 ? 0 : age < 0 ? 1 : age % BEAT < 4 ? 3 : age % BEAT < 6 ? 2 : 0; };
  for (let col = 3; col >= 0; col--) for (let row = 0; row < 3; row++) {
    const n = row * 4 + (col * 3) % 4, land = 18 + n * 2.8, age = tick - land, over = blown - 24 - (2 - row) * 3 - some(n, 1) * 5; if (age < -8 || over >= 13.5) continue;
    const at = spot(col, row), b = beat(row), drop = age < 0 ? (age / 8) ** 2 * 170 : age < 5 ? -Math.sin(age / 5 * Math.PI) * -5 : 0, jump = b === 3 ? 3 + row * 1.5 : 0;
    const i = over >= 0 ? boxes - 3 + Math.floor(over / 4.5) : way === 'UR' ? (b > 1 ? 1 : 0) : b;
    still(kind(col, row), boxes, i, at.x, at.y - (drop + jump) * size + Math.max(0, over) ** 2 * 0.3 * size, {layer: 'under', flip});
  }
  if (tick >= 46 && blown < 33) { // the brow on top
    const at = spot(1.5, 3), age = tick - 54, lit = beat(2) > 1; still(`crest-${way}`, 4, blown >= 22 ? 2 + Math.floor((blown - 22) / 5.5) : lit ? 1 : 0, at.x, at.y - ((age < 0 ? (age / 8) ** 2 * 150 : 0) + (lit ? 8 : 0)) * size, {layer: 'under', flip});
  }

  for (let r = 0; r < 9; r++) { // the rows of sound
    const start = SPEAKER_WALL.strike - FLIGHT + r * BEAT, age = tick - start; if (age < 0 || since != null && start - tick + since > 3) continue;
    const t = age / FLIGHT; if (t >= 1.3) continue;
    const grow = mix(1, 1.55, Math.min(1, t)); still(`wave-${heading}`, 4, Math.floor(tick / 3 + r) % 4, mix(from.x, to.x, t), mix(from.y, to.y, t) + 4 * size, {layer: 'under', flip, scale: mix(size, big, Math.min(1, t)) * grow, alpha: t > 1.1 ? (1.3 - t) / 0.2 : 1});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.25 : 1)});

  for (let i = 0; i < 46; i++) { // knocks where a box lands; sparks that hop out of the cones; then all of it as sparks
    const kindOf = i < 12 ? 0 : i < 24 ? 1 : 2, age = kindOf === 0 ? tick - 18 - i * 2.8 : kindOf === 1 ? tick - 62 - (i - 12) * 2 : blown - some(i, 1) * 9 - (i % 4 ? 0 : 20), life = [10, 18, 20 + 18 * some(i, 2)][kindOf]; if (age < 0 || age >= life || kindOf < 2 && blown > 6) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (kindOf < 2) {
      const at = spot(kindOf ? (i * 7) % 4 : [0, 3, 2, 1][i % 4], kindOf ? i % 3 : Math.floor(i / 4)), out = kindOf ? 20 + 46 * t : 0;
      still('note', 4, Math.floor(t * 4), at.x + (kindOf ? flip * out * (way === 'D' ? 0.3 * side : 1) : side * (30 + 16 * t)) * size, at.y - (kindOf ? 30 + 22 * Math.sin(Math.PI * t) - (way === 'D' ? 40 * t : 0) : 5 + 14 * t) * size, {layer: 'under', scale: size * 1.1}); continue;
    }
    const near = i % 4 === 0, a = some(i, 3) * Math.PI * 2, r = (60 + 90 * some(i, 4)) * (0.55 + 0.6 * (1 - (1 - t) ** 2)) * big;
    still('note', 4, Math.floor(t * 4), near ? wall.x + (some(i, 5) - 0.5) * 230 * size : to.x + Math.cos(a) * r, near ? wall.y - (20 + 150 * some(i, 6) - 50 * t * t) * size : heart + (Math.sin(a) * r * 0.75 - 26 * Math.sin(Math.PI * t) * big), {layer: i % 3 ? 'top' : 'under', scale: big * 1.35});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SPEAKER_WALL, draw: drawSpeakerWall});
