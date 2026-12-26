// 冰河霜砲 of the glacier mech beast (UL36, move 555). Crystals grow over its back, and out of them two giant barrels of steel and
// ice. They charge and fire: two streams of frost that freeze where they come down, so that a river of ice grows up to the foe.
// Where it arrives a snowflake as high as a house opens behind the foe, light runs over it, and it breaks.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The barrels and the river turn to the foe
// (pack `glacier-gun`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const GLACIER_GUN = Object.freeze({pack: 'glacier-gun', strike: 86, lands: [87, 81, 0.1], latest: 112, ticks: 170, after: 66, leave: 132});

// Where the barrels point on the floor and up (degrees), half the gap between them, and where they float from the feet of their master.
const WAYS = {R: [8, 12, 28, -16, -122], DR: [45, 4, 33, -8, -140], D: [90, -2, 42, 0, -158], UR: [-42, 14, 36, -14, -104], U: [-90, 12, 52, 0, -84]};
const FIRE = 54, FLIGHT = 9; // the first frost leaves the barrels; so many ticks it flies

export function drawGlacierGun(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = GLACIER_GUN;
  if (!parts.ready(pack) || tick < 0 || since >= GLACIER_GUN.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - GLACIER_GUN.strike, -0.01), waits = since == null && tick >= GLACIER_GUN.strike, blow = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const [turn, steep, gap, dx, dy] = WAYS[heading], rise = steep * Math.PI / 180, fx = Math.cos(turn * Math.PI / 180), fz = Math.sin(turn * Math.PI / 180), hub = {x: from.x + flip * dx * size, y: from.y + dy * size};
  const mouth = side => { const out = 104 * Math.cos(rise), s = side * gap; return {x: hub.x + flip * (out * fx - s * fz) * size, y: hub.y + ((out * fz + s * fx) * 0.6 - 104 * Math.sin(rise) * 0.8) * size}; };
  const clear = (x, y) => Math.hypot((x - to.x) / Math.max(to.width, 60 * blow), (y - heart) / Math.max(to.height, 60 * blow)) > 0.84 ? 'top' : 'under'; // nothing before the foe
  const star = to.y - 108 * blow; // the middle of the snowflake

  // The river: from before its feet to under the foe.
  const long = Math.hypot(to.x - from.x, (to.y - from.y) / 0.6), count = Math.round(clamp(long / (34 * size), 3, 14)), spot = k => ({x: mix(from.x, to.x, mix(clamp(46 * size / (long || 1), 0, 0.5), 1, k)), y: mix(from.y, to.y, mix(clamp(46 * size / (long || 1), 0, 0.5), 1, k))});
  const slabs = [...Array(count)].map((_, i) => [i, spot(i / (count - 1))]).sort((a, b) => a[1].y - b[1].y || a[0] - b[0]);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('star', 10, blown < 0 ? 0 : 5, to.x, star, {layer: 'under', scale: blow, alpha});
    for (const [i, at] of slabs) still(i % 2 ? 'slab-b' : 'slab-a', 4, blown < 0 ? 0 : 1, at.x, at.y, {layer: 'under', flip, alpha});
    still(`gun-${heading}`, 8, 3, hub.x, hub.y, {layer: 'under', flip, alpha});
    return true;
  }

  // The snowflake: 0-1 a bud, 2-3 opens at the blow, 4-5 light runs over it, 6-9 breaks.
  if (tick >= 72 && blown < 53) {
    const i = blown < 0 ? Math.floor(tick / 5) % 2 : blown < 2 ? 2 : blown < 6 ? 3 : blown < 29 ? 4 + Math.floor((blown - 6) / 4) % 2 : 6 + Math.floor((blown - 29) / 6);
    still('star', 10, i, to.x, star + (blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 2 : -2) : 0) * blow, {layer: 'under', scale: blow * (blown < 0 ? 0.4 + 0.6 * smooth((tick - 72) / 8) : blown < 6 ? 1.06 : 1)});
  }
  // The ice breaks from the gun to the foe.
  const reach = waits ? 0.93 : 1.02 * smooth((tick - FIRE - FLIGHT + 4) / (GLACIER_GUN.strike - FIRE - FLIGHT + 4)) ** 0.9, head = spot(clamp(reach));
  for (const [i, at] of slabs) {
    const k = i / (count - 1), age = blown >= 0 ? 99 : (reach - k) * 26, gone = blown - 18 - k * 18; if (tick < FIRE + 5 || age < 0 || gone >= 12) continue;
    const hop = age < 5 ? -5 * Math.sin(age / 5 * Math.PI) : 0;
    still(i % 2 ? 'slab-b' : 'slab-a', 4, gone >= 0 ? 2 + Math.floor(gone / 6) : age < 3 ? 0 : 1, at.x, at.y + hop * size, {layer: 'under', flip: some(i, 8) > 0.5 ? 1 : -1, scale: size * (0.92 + 0.2 * some(i, 9))});
  }

  // The gun: 0 crystals, 1-2 is built, 3-4 charges, 5 fires, 6-7 to pieces.
  const firing = tick >= FIRE && blown < 5;
  if (tick >= 12 && blown < 32) {
    const i = tick < 22 ? 0 : tick < 31 ? 1 : tick < 39 ? 2 : tick < FIRE ? 3 + Math.floor(tick / 4) % 2 : firing ? (Math.floor(tick / 3) % 2 ? 5 : 4) : blown < 20 ? 3 : 6 + Math.floor((blown - 20) / 6);
    const shake = tick < 39 && tick % 9 < 4 || tick > 46 && firing ? (tick % 4 < 2 ? 1.4 : -1.4) * size : 0, up = tick < 22 ? 0.6 + 0.4 * smooth((tick - 12) / 8) : 1;
    still(`gun-${heading}`, 8, i, hub.x + shake, hub.y, {layer: 'under', flip, scale: size * up});
  }

  // Two streams of frost, down to the head of the river.
  if (tick >= FIRE && blown < 2) for (const side of [-1, 1]) {
    const m = mouth(side), near = heading[0] === 'U' ? 'under' : 'top';
    still('frost', 5, 1 + Math.floor(tick / 2 + side) % 3, m.x, m.y, {layer: near, scale: size * 1.05});
    for (let n = 0; n < 7; n++) {
      const age = (tick + (side > 0 ? 0.7 : 0)) % 1.4 + n * 1.4, k = age / FLIGHT; if (k >= 1 || tick - FIRE < age) continue;
      const seed = Math.floor((tick + (side > 0 ? 0.7 : 0)) / 1.4) - n + side * 50, w = 9 * size * k;
      const x = mix(m.x, head.x, k) + (some(seed, 1) - 0.5) * w * 2, y = mix(m.y, head.y - 14 * size, k) - 26 * size * k * (1 - k) + (some(seed, 2) - 0.5) * w * 2;
      still('frost', 5, Math.min(4, Math.floor(k * 4)), x, y, {layer: n ? clear(x, y) : near, flip: seed % 2 ? 1 : -1, scale: size * (0.8 + 0.7 * k)});
    }
    if (tick > FIRE + FLIGHT) for (let n = 0; n < 4; n++) { const t = (tick / 9 + n / 4 + side * 0.12 + 1) % 1; const x = head.x + side * (12 + 46 * t) * size, y = head.y - (8 + 54 * Math.sin(Math.PI * t * 0.8)) * size * (0.7 + 0.2 * n); still('flake', 4, (n + (side > 0 ? 2 : 0)) % 4, x, y, {layer: clear(x, y), flip: side, scale: size * 1.1}); }
  }

  if (blown >= 0 && blown < 14) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 2.6), to.x, heart, {layer: blown < 9 ? 'under' : 'top', flip, scale: blow * 0.98});
  for (let i = 0; i < 38; i++) { // cold drawn into the barrels; at the blow; when the snowflake breaks
    const kind = i < 12 ? 0 : i < 26 ? 1 : 2, age = kind === 0 ? tick - 34 - i * 1.6 : blown - (kind === 2 ? 29 : 0) - some(i, 1) * 5, life = [15, 26 + 12 * some(i, 2), 24 + 8 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, m = mouth(side), out = 1 - (1 - t) ** 1.8, r = kind === 0 ? 84 * (1 - smooth(t)) * size : (58 + 110 * some(i, 4) * out) * blow;
    const x = (kind === 0 ? m.x : to.x) + Math.cos(a) * r, y = (kind === 0 ? m.y : kind === 1 ? heart : star) + Math.sin(a) * r * 0.8 + (kind ? 74 * t * t * blow : 0);
    still('flake', 4, (i + (kind ? Math.floor(age / 6) * 2 : 0)) % 4, x, y, {layer: i % 3 ? clear(x, y) : 'under', flip: side, scale: size * (kind ? 1.35 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...GLACIER_GUN, draw: drawGlacierGun});
