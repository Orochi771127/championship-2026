// 狼群雷陣 of the thunder war wolf (MA69, move 622). Three wolves of lightning, each as big as a house wall, jump out of it one
// after the other, run to the foe and round it, faster and faster, until a ring of thunder burns on the floor. They crouch, and
// all three leap at the middle in the same instant: a burst of fangs, and each wolf is a stroke of lightning again.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wolves look where they run, in any
// direction (pack `thunder-pack`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const THUNDER_PACK = Object.freeze({pack: 'thunder-pack', strike: 86, lands: [91, 85, 0.1], latest: 112, ticks: 166, after: 64, leave: 132});

const JOIN = 30, CROUCH = 72, LEAP = 77, TURN = Math.PI * 2 / 3; // the first is on the ring; they turn to the middle; they leap

export function drawThunderPack(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = THUNDER_PACK;
  if (!parts.ready(pack) || tick < 0 || since >= THUNDER_PACK.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - THUNDER_PACK.strike, -0.01), waits = since == null && tick >= THUNDER_PACK.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wolf = (clip, each, i, dx, dy, x, y, look) => { // the picture for the way it runs, seen from above at a slant
    const way = clamp(Math.round(Math.atan2(dy / 0.6, Math.abs(dx)) * 6 / Math.PI), -3, 3) + 3;
    still(clip, 7 * each, way * each + i, x, y, {flip: dx < 0 ? -1 : 1, layer: y > to.y ? 'top' : 'under', scale: big * 1.04, ...look});
  };
  const wide = 162 * big, spot = (a, r = 1) => [to.x + Math.cos(a) * wide * r, to.y + Math.sin(a) * wide * 0.6 * r];

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ring', 7, 3, to.x, to.y, {layer: 'under', alpha});
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TURN, [x, y] = spot(a, 0.94); wolf('leap', 2, 0, -Math.cos(a), -Math.sin(a) * 0.6, x, y, {alpha}); }
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The first wolf comes on to the ring on its caster's side; the pace is such that in the end one stands behind the foe and two beside it.
  const side = Math.hypot(from.x - to.x, from.y - to.y) > 4 ? Math.atan2((from.y - to.y) / 0.6, from.x - to.x) : flip > 0 ? Math.PI : 0;
  const rest = ((Math.PI / 6 - side) % TURN + TURN) % TURN, pace = (Math.PI * 8 / 3 + rest) / (CROUCH - JOIN), late = TURN / pace;
  const place = (i, t) => { // where wolf i is at tick t while it runs
    const ran = t - JOIN - i * late, a = side + pace * (ran > 0 ? ran : ran * 0.2), k = smooth((t - 10 - i * late) / 20), [x, y] = spot(a, 1);
    return [mix(from.x, x, k), mix(from.y, y, k), a];
  };

  // The ring: 0 three arcs, 1 longer, 2-4 closed, 5-6 breaks.
  const closed = 42 + 1.2 * late;
  if (tick >= 36 && blown < 16) {
    const i = tick < 44 ? 0 : tick < closed ? 1 : blown < 5 ? 2 + Math.floor(tick / 3) % 3 : 5 + Math.floor((blown - 5) / 5.5), draws = blown > -7 && !waits ? mix(1, 0.62, smooth((blown + 7) / 7)) : 1;
    still('ring', 7, i, to.x, to.y, {layer: 'under', scale: big * (blown < 0 ? draws : 0.7 + 0.034 * blown)});
  }

  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart, {layer: 'under', scale: big * 1.2});
  for (let i = 0; i < 3; i++) {
    const born = 10 + i * late; if (tick < born || blown >= 18) continue;
    const step = Math.floor(tick / 3 + i * 1.4) % 4;
    if (tick < CROUCH || waits) { // it gallops; while the blow is not there it runs on
      const [x, y] = place(i, tick), [x0, y0] = place(i, tick - 1), moves = Math.hypot(x - x0, y - y0) > 0.4 * size, a = place(i, tick)[2];
      wolf('run', 4, step, moves ? x - x0 : -Math.sin(a), moves ? y - y0 : Math.cos(a) * 0.6, x, y, tick < born + 4 ? {scale: big * mix(0.6, 1.04, (tick - born) / 4)} : undefined);
      continue;
    }
    const a = place(i, CROUCH)[2], t = clamp((tick - LEAP) / (THUNDER_PACK.strike - LEAP)), r = tick < LEAP ? 1 + 0.07 * smooth((tick - CROUCH) / 4) : blown < 0 ? mix(1.07, 0.8, t ** 2.2) : 0.8 - 0.04 * Math.min(blown, 3);
    const [x, y] = spot(a, r), lift = tick < LEAP ? 0 : (62 * Math.sin(Math.PI * Math.min(1, t * 0.86)) + (blown > 0 ? 4 : 0)) * big;
    if (blown < 4) { if (tick < LEAP) wolf('run', 4, 0, -Math.cos(a), -Math.sin(a) * 0.6, x + (tick % 4 < 2 ? 1.5 : -1.5) * big, y); else wolf('leap', 2, t < 0.7 ? 0 : 1, -Math.cos(a), -Math.sin(a) * 0.6, x, y - lift, {layer: 'under'}); } // behind the foe, whatever side they come from
    else still('boom', 4, Math.floor((blown - 4) / 3.5), x, y - lift - 50 * big, {layer: y > to.y && blown > 7 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * 1.1});
  }
  if (blown >= 4 && blown < 30) still('burst', 7, 2 + Math.floor((blown - 4) / 5.2), to.x, heart, {layer: 'top', scale: big * 1.24});

  for (let i = 0; i < 48; i++) { // sparks from their paws; then all of it as sparks
    const run = i < 18, age = run ? (tick - 14 - i * 2.4) % 43.2 : blown - some(i, 1) * 9, life = run ? 15 : 22 + 20 * some(i, 2); if (age < 0 || age >= life || run && (blown > 0 || tick - age > CROUCH && !waits)) continue;
    const t = age / life, turn = i % 2 ? 1 : -1, look = {flip: turn, scale: big * 1.2, alpha: t > 0.86 ? (1 - t) / 0.14 : 1};
    if (run) { const who = i % 3, [x, y] = place(who, tick - age); if (tick - age > 11 + who * late) still('spark', 4, Math.floor(age / 3 + i) % 4, x + turn * 20 * t * big, y - 34 * Math.sin(Math.PI * t) * big, {...look, layer: y > to.y ? 'top' : 'under'}); }
    else { const a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.8; still('spark', 4, Math.floor(age / 3 + i) % 4, to.x + Math.cos(a) * (44 + 120 * out) * big, heart + (Math.sin(a) * (36 + 80 * out) - 24 * Math.sin(Math.PI * t) + 40 * t * t) * big, {...look, layer: i % 3 ? 'top' : 'under'}); }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...THUNDER_PACK, draw: drawThunderPack});
