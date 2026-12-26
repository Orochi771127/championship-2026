// 日影羽槍 of the black-red raven (AW44, move 428). A shadow with a jagged edge opens on the floor, and a golden sun rises behind the
// foe. A disc of black feathers slides over it until only a burning rim is left. Out of the rim grow long black feathers with
// red points, like the crown of a dark sun; they turn over in the air and all shoot to the middle, and the light breaks out.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `eclipse-spears`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const ECLIPSE_SPEARS = Object.freeze({pack: 'eclipse-spears', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const SPEARS = 13, FAN = 20; // so many spears, so many degrees between them; the middle one stands straight up

export function drawEclipseSpears(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ECLIPSE_SPEARS;
  if (!parts.ready(pack) || tick < 0 || since >= ECLIPSE_SPEARS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - ECLIPSE_SPEARS.strike, -0.01), waits = since == null && tick >= ECLIPSE_SPEARS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.82, 1.32);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 114 * big;
  // A spear that points along `deg` (0 to the right, 90 down).
  const spear = (deg, lit, x, y, look) => { const right = Math.cos(deg * Math.PI / 180) >= -0.001, turn = Math.atan2(Math.sin(deg * Math.PI / 180), Math.abs(Math.cos(deg * Math.PI / 180))) * 12 / Math.PI; still('spear', 26, clamp(Math.round(turn), -6, 6) + 6 + (lit ? 13 : 0), x, y, {flip: right ? 1 : -1, ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('shade', 5, 2, to.x, to.y, {layer: 'under', alpha}); still('sun', 13, blown < 0 ? 7 : 9, to.x, mid, {layer: 'under', alpha});
    for (let i = 0; i < 9; i++) { const a = -90 + (i - 4) * 26, c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); if (blown < 0) spear(a, false, to.x + c * 138 * big, mid + s * 138 * big, {layer: 'under', alpha}); else spear(a + 180, true, to.x + c * 100 * big, heart + s * 100 * big, {layer: 'under', alpha}); }
    return true;
  }

  // The shadow on the floor: 0-1 opens, 2 lies, 3-4 goes out.
  if (tick >= 9 && blown < 34) still('shade', 5, tick < 21 ? Math.floor((tick - 9) / 6) : blown < 22 ? 2 : 3 + Math.floor((blown - 22) / 6), to.x, to.y + 2 * big, {layer: 'under'});
  // The sun: 0-1 comes up, 2-3 stands, 4-6 is covered, 7-8 only its rim, 9 its light breaks out, 10-12 to pieces.
  if (tick >= 13 && blown < 27) {
    const i = tick < 25 ? Math.floor((tick - 13) / 6) : tick < 35 ? 2 + Math.floor((tick - 25) / 5) : tick < 47 ? 4 + Math.floor((tick - 35) / 4) : blown < 0 ? 7 + Math.floor(tick / 5) % 2 : blown < 9 ? 9 : 10 + Math.floor((blown - 9) / 6);
    const jolt = blown >= 0 && blown < 8 ? 2.4 : blown > -10 && blown < 0 ? 1.2 : 0, pop = tick >= 47 && tick < 54 ? 0.07 * Math.sin((tick - 47) / 7 * Math.PI) : blown >= 0 && blown < 5 ? 0.12 : 0;
    still('sun', 13, i, to.x + (tick % 4 < 2 ? jolt : -jolt) * big, mid, {layer: 'under', scale: big * (1 + pop)});
  }
  if (blown >= 0 && blown < 5) still('burst', 7, Math.min(1, Math.floor(blown / 2)), to.x, heart, {layer: 'under', scale: big * 1.28});

  // The spears: grow out of the rim from the top to both sides, tremble, turn over, shoot to the middle, stay a while.
  const target = heart + 2 * big;
  if (tick >= 48 && blown < 26) for (let i = 0; i < SPEARS; i++) {
    const n = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0, a = -90 + n * FAN, born = 48 + Math.abs(n) * 2, k = smooth((tick - born) / 7); if (tick < born) continue;
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), long = n % 2 ? 0.86 : 1.04, wave = 3.5 * Math.sin(tick / 3 + i * 1.7) * smooth((tick - born - 7) / 6);
    const flip = smooth((blown + 15) / 8), fly = waits || blown >= 0 ? 1 : clamp((blown + 5) / 5) ** 1.7, rim = mix(56, 136, k) + wave + 30 * Math.sin(Math.PI * clamp((blown + 15) / 8)) + (blown > -7 && blown < -5 ? 8 : 0);
    const x0 = to.x + c * rim * big, y0 = mid + s * rim * big, ex = c, ey = Math.min(s, 0.34), end = 98 * long + (waits ? 2 * Math.sin(tick + i) : 0) + (blown > 4 ? (blown - 4) * 0.8 : 0), lit = blown > -15 && Math.floor(tick / 3 + i) % 3 > 0 && blown < 3 || blown < 0 && Math.floor(tick / 6 + i) % 5 === 0;
    const x1 = to.x + ex * end * big, y1 = target + ey * end * big, aim = Math.atan2(target - y1, to.x - x1) * 180 / Math.PI, turn = blown < -7 ? a + 180 * flip * (n < 0 ? -1 : 1) : aim;
    spear(turn, lit, mix(x0, x1, fly), mix(y0, y1, fly), {layer: blown > -2 && blown < 1 && !waits ? 'top' : 'under', scale: big * long * mix(0.5, 1, k), alpha: blown > 18 ? clamp((26 - blown) / 8) : k < 0.3 ? k / 0.3 : 1});
  }
  if (blown >= 5 && blown < 30) still('burst', 7, 2 + Math.floor((blown - 5) / 5.1), to.x, heart, {layer: blown < 7 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 18; i++) { // sparks from the rim while it is dark
    const age = tick - 38 - i * 1.3; if (age < 0 || blown >= 0) continue;
    const t = age % 22 / 22, a = some(i, 3) * Math.PI * 2 + t * 0.8, r = 82 + 74 * t;
    still('spark', 4, Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r * big, mid + Math.sin(a) * r * big, {layer: 'under', scale: big * 0.9});
  }
  if (blown >= 0) for (let i = 0; i < 40; i++) { // sparks, and black feathers that sail down
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const down = i % 5 < 2, age = blown - (down ? 5 : 0) - some(i, 1) * 5, life = down ? 38 + 14 * some(i, 2) : 22 + 16 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2.2, r = 44 + (60 + 70 * some(i, 4)) * out;
    const x = to.x + (Math.cos(a) * r + (down ? 12 * Math.sin(age / 5 + i) : 0)) * big, y = heart + (Math.sin(a) * r * 0.86 + (down ? 88 * t * t - 24 : 20 * t * t)) * big;
    still(down ? 'plume' : 'spark', 4, down ? Math.floor(age / 6 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 && Math.abs(x - to.x) > 36 * big ? 'top' : 'under', flip: side, scale: big * (down ? 1.05 : 1.25), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ECLIPSE_SPEARS, draw: drawEclipseSpears});
