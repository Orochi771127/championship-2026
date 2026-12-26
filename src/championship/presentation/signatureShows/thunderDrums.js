// 蒼電連擊 of the blue-lightning dragon (MA51, move 313). A dragon's back with horns and claws of gold grows out of the floor and
// bends to an arch behind the foe; five big drums come up on it. Two sticks with gold claws charge them one by one and strike
// the middle one; every further hit strikes another drum, and a bolt falls each time. At the end all five sound together.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Which drum a later hit in `again` strikes
// follows from when it comes (pack `thunder-drums`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const THUNDER_DRUMS = Object.freeze({pack: 'thunder-drums', strike: 86, lands: [73], latest: 112, ticks: 170, after: 72, echo: 20, leave: 132});

const TOGETHER = 33, TURNS = [168, 129, 90, 51, 12], ORDER = [0, 1, 4, 3]; // all five sound; where they sit; whose turn it is

export function drawThunderDrums(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = THUNDER_DRUMS;
  if (!parts.ready(pack) || tick < 0 || since >= THUNDER_DRUMS.after && !again.length) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - THUNDER_DRUMS.strike, -0.01), waits = since == null && tick >= THUNDER_DRUMS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3), over = since >= THUNDER_DRUMS.after;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y - 6 * big, seat = TURNS.map(turn => { const a = turn * Math.PI / 180; return {x: to.x + 122 * Math.cos(a) * big, y: floor - (22 + 128 * Math.sin(a)) * big, flip: turn > 90 ? 1 : -1}; });

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.6, alpha: 1 - age / 26});
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (over || alpha <= 0) return true;
    still('arch', 5, 2, to.x, floor, {layer: 'under', alpha}); seat.forEach((at, n) => still('drum', 6, blown < 0 ? 0 : 3, at.x, at.y, {layer: 'under', flip: at.flip, scale: big * (n === 2 ? 1.2 : 0.88), alpha}));
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The hits: [ticks since it, its drum, how strong].
  const hits = again.map(age => { const k = Math.round(blown - age); return [age, ORDER[((Math.floor((k - 2) / 6) % 4) + 4) % 4], 0.66]; });
  if (blown >= 0 && blown < 30) hits.push([blown, 2, 1]);
  const all = blown - TOGETHER, ripe = n => 32 + [2, 1, 0, 1, 2][n] * 4 + n * 0.5, touch = n => 56 + [0, 1, 4, 3, 2][n] * 3.6; // comes up; is charged

  if (tick >= 6 && tick < 30) for (let n = 0; n < 8; n++) { // current that runs along the floor to both feet
    const age = tick - 6 - n * 1.3; if (age < 0 || age >= 14) continue;
    still('spark', 4, Math.floor(age / 2 + n) % 3, to.x + (n % 2 ? 1 : -1) * mix(14, 122, age / 14) * big, floor + (4 + 8 * some(n, 1)) * big, {layer: 'under', flip: n % 4 < 2 ? 1 : -1, scale: big * 1.25});
  }
  // 0-1 grows, 2 stands, 3-4 to pieces; the drums go with it.
  if (tick >= 16 && all < 25) {
    const i = tick < 23 ? 0 : tick < 30 ? 1 : all < 13 ? 2 : 3 + Math.floor((all - 13) / 6), shake = hits.some(([age]) => age < 5) || all >= 0 && all < 7 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('arch', 5, i, to.x + shake, floor, {layer: 'under'});
    for (const n of [0, 4, 1, 3, 2]) {
      const age = tick - ripe(n); if (age < 0) continue;
      const own = Math.min(99, all >= 0 ? all : 99, ...hits.filter(([, d]) => d === n).map(([a]) => a)), at = seat[n], charged = tick >= touch(n) && blown < 0;
      const j = all >= 13 ? 4 + Math.floor((all - 13) / 6) : own < 4 ? 2 : own < 10 ? 3 : charged || waits ? (n === 2 && blown > -9 || Math.floor(tick / 4 + n) % 3 ? 1 : 0) : 0, pop = age < 9 ? 1.25 * Math.sin(Math.min(1, age / 6) * Math.PI / 2) - 0.25 * smooth((age - 4) / 5) : 1;
      still('drum', 6, j, at.x + shake, at.y + (own < 6 ? 5 * Math.sin(own / 6 * Math.PI) : 0) * big, {layer: 'under', flip: at.flip, scale: big * Math.max(0.2, pop) * (n === 2 ? 1.2 : 0.88) * (own < 3 ? 1.12 : 1)});
    }
  }
  // The two sticks: they tap a drum each in turn, are raised, strike, and strike all at the end.
  for (const side of [-1, 1]) {
    if (tick < 46 || all >= 9) continue;
    const mine = hits.filter(([, d]) => side < 0 ? d < 3 : d > 1).sort((p, q) => p[0] - q[0])[0], tap = side < 0 ? [0, 1, 4] : [4, 3, 2];
    let n = side < 0 ? 1 : 3, up = 1; // the drum it is at, and how far it is raised from the skin
    if (all >= -7) { n = side < 0 ? 1 : 3; up = all < 0 ? smooth((all + 7) / 5) * (all > -2 ? 0.4 : 1) : all < 4 ? 0 : (all - 4) / 5; }
    else if (blown < 0) { if (blown > -16) { n = 2; up = waits ? 0.8 + 0.2 * Math.sin(tick / 2.4 + side) : blown < -3 ? smooth((blown + 16) / 9) : -blown / 3; } else { n = tap[clamp(Math.floor((tick - 54) / 7.2), 0, 1)]; up = Math.abs(Math.cos((tick - 54) / 7.2 * Math.PI)); } }
    else if (mine) { n = mine[1]; up = mine[0] < 3 ? 0 : smooth((mine[0] - 3) / 7); }
    const come = smooth((tick - 46) / 8), at = seat[n], here = clamp(up);
    still('stick', 2, here < 0.3 ? 1 : 0, at.x + side * (8 + 26 * here + 60 * (1 - come)) * big, at.y - (2 + 34 * here) * big, {layer: 'under', flip: side, scale: big * (n === 2 ? 1.15 : 0.95) * mix(0.6, 1, come), alpha: all > 4 ? 1 - (all - 4) / 5 : come});
  }

  for (const [age, n, strong] of hits) { // the sound, the bolt, the blow
    if (age < 14 && !over) still('wave', 5, Math.floor(age / 2.8), seat[n].x, seat[n].y, {layer: 'under', scale: big * (n === 2 ? 1.35 : 1.05)});
    const drift = strong < 1 ? (some(Math.round(blown - age), 1) - 0.5) * 50 * big : 0;
    if (age < 13) still('bolt', 5, age < 1.5 ? 0 : age < 6 ? 1 + Math.floor(age / 2) % 2 : age < 9.5 ? 3 : 4, to.x + drift, to.y - 4 * big, {layer: age < 6 && strong === 1 ? 'under' : 'top', flip: drift > 0 ? -1 : 1, scale: big * (strong === 1 ? 1.12 : 0.92)});
    const life = strong === 1 ? 30 : 20; if (age < life) still('burst', 7, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / (life - 4) * 5), to.x + drift * 0.4, heart, {layer: age < 4 || strong < 1 ? 'under' : 'top', scale: big * (strong === 1 ? 1.12 : 0.86)});
  }
  if (all >= 0 && all < 26 && !over) {
    for (let n = 0; n < 5; n++) if (all < 14) still('wave', 5, Math.floor(all / 2.8), seat[n].x, seat[n].y, {layer: 'under', scale: big * 1.2});
    still('burst', 7, all < 3 ? Math.floor(all / 1.5) : 2 + Math.floor((all - 3) / 4.6), to.x, heart, {layer: all < 3 ? 'under' : 'top', scale: big * 1.05});
  }

  if (!over) for (let i = 0; i < 36; i++) { // current into the drums; sparks from the blow; and at the end
    const kind = i < 10 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? (tick - 50 - i * 2.6) % (waits ? 26 : 1e9) : (kind === 1 ? blown : all) - some(i, 1) * 5, life = kind ? 18 + 14 * some(i, 2) : 13; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, at = seat[i % 5], out = 1 - (1 - t) ** 2;
    const x = kind === 0 ? at.x + Math.cos(a) * 62 * (1 - t) * big : to.x + Math.cos(a) * (36 + 110 * some(i, 4) * out) * big, y = kind === 0 ? at.y + Math.sin(a) * 62 * (1 - t) * big : heart + (Math.sin(a) * (30 + 84 * some(i, 5) * out) + 50 * t * t) * big;
    still('spark', 4, kind ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 2 + i) % 3, x, y, {layer: kind && i % 3 && t > 0.4 ? 'top' : 'under', flip: side, scale: big * (kind ? 1.3 : 0.9)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...THUNDER_DRUMS, draw: drawThunderDrums});
