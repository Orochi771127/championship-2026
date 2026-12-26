// 銳啄連啄 of the sharp-beaked dawn falcon (MA53, move 253). Stars mark where the stitches will go, as on a pattern. A giant
// golden needle, tipped with beak horn, comes out of the caster's light with a thread of dawn in its eye and sews the foe into
// the air, a stitch behind it, a stitch before it, down and down. Then it pulls the thread tight, and that bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. A stitch takes 12 ticks, as the hits do; a
// later hit in `again` that comes when the needle has gone gets a thrust of its own (pack `sky-needle`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SKY_NEEDLE = Object.freeze({pack: 'sky-needle', strike: 86, lands: [76], latest: 112, ticks: 172, after: 74, echo: 22, leave: 132});

const SEW = 56, STITCH = 12, RUN = 8.6, PULL = 32, SNAP = 40; // the first stitch, how long one takes, how much of that is the run; tight, burst

export function drawSkyNeedle(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = SKY_NEEDLE;
  if (!parts.ready(pack) || tick < 0 || since >= SKY_NEEDLE.after && !again.length) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - SKY_NEEDLE.strike, -0.01), waits = since == null && tick >= SKY_NEEDLE.strike, big = size * clamp(Math.max(to.height / 108, to.width / 110) / size, 0.8, 1.3), over = since >= SKY_NEEDLE.after;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The holes, left and right by turns and each lower than the last; stitch n goes from n to n + 1 and is before the foe if even.
  const hole = n => ({x: to.x + flip * (n % 2 ? 128 : -128) * big, y: heart + (n - 2.5) * 36 * big}), way = n => flip * (n % 2 ? -1 : 1), level = n => heart + (n - 2) * 36 * big;

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.66, alpha: 1 - age / 26});
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (over || alpha <= 0) return true;
    for (let n = 0; n < 5; n++) still('stitch', 9, 3, to.x, level(n), {layer: n % 2 ? 'under' : 'top', flip: way(n), alpha});
    still('needle', 13, 7, to.x, level(1), {layer: 'under', flip: way(1), alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const u = (waits ? 80.6 + 0.5 * Math.sin(tick / 1.6) : 86 + blown) - SEW, now = Math.floor(u / STITCH), part = u - now * STITCH, squeeze = blown < PULL ? 1 : mix(1, 0.66, smooth((blown - PULL) / (SNAP - PULL)));
  // The marks of the pattern, then the stitches: 0-2 grow, 3-4 whole, 5 tight, 6-8 burst.
  for (let n = 0; n < 6; n++) {
    const age = tick - 10 - n * 4, at = hole(n); if (age < 0 || now >= n || blown > 0 && n < 3) continue;
    still('spark', 4, age < 3 ? 2 : age < 7 ? 0 : 1 + Math.floor(tick / 5 + n) % 2, at.x, at.y, {layer: 'under', scale: big * 1.1});
  }
  if (blown < SNAP + 15) for (let n = 0; n < 5; n++) {
    if (n > now) continue;
    const eye = n === now ? part / RUN * 1.55 - 0.42 : 9, i = blown >= SNAP ? 6 + Math.floor((blown - SNAP) / 5) : blown >= PULL + 2 ? 5 : eye > 1 ? 3 + Math.floor(tick / 5 + n) % 2 : eye > 0.8 ? 2 : eye > 0.55 ? 1 : eye > 0.3 ? 0 : -1;
    if (i >= 0) still('stitch', 9, i, to.x, heart + (level(n) - heart) * squeeze, {layer: n % 2 ? 'under' : 'top', flip: way(n), scale: big * squeeze * (n === 2 && blown >= 0 && blown < 4 ? 1.04 : 1)});
  }

  // Where the needle is at a time: out of the light, over to the first hole, along the stitches, up and away.
  const start = {x: from.x - flip * 8 * size, y: chest - 96 * size}, first = {x: to.x - flip * 200 * big, y: level(0) - 28 * big};
  const spot = v => {
    if (v < 0) { const k = smooth((v + 20) / 20); return {x: mix(start.x, first.x, k), y: mix(start.y, first.y, k) - 60 * size * Math.sin(Math.PI * k)}; }
    const n = Math.min(4, Math.floor(v / STITCH)), p = v - n * STITCH;
    if (n === 4 && p > RUN) { const k = (p - RUN) / 14; return {x: to.x + way(4) * mix(200, 90, k) * big, y: level(4) + 28 * big - 330 * k * k * big}; }
    if (p <= RUN) return {x: to.x + way(n) * mix(-200, 200, p / RUN) * big, y: level(n) + mix(-28, 28, p / RUN) * big};
    const k = (p - RUN) / (STITCH - RUN); return {x: to.x + way(n) * (200 + 16 * Math.sin(Math.PI * k)) * big, y: mix(level(n) + 28 * big, level(n + 1) - 28 * big, k)};
  };
  if (tick >= 18 && u < 4 * STITCH + RUN + 14) {
    const at = spot(u), next = spot(u + 0.6), runs = u >= 0 && now < 5 && (now < 4 ? part <= RUN : part <= RUN), come = smooth((tick - 18) / 14), before = now % 2 === 0;
    let a = u < -20 ? -Math.PI / 2 + 0.5 * (1 - come) : Math.atan2(next.y - at.y, next.x - at.x), side = u < -19 ? flip : Math.cos(a) < -0.02 ? -1 : 1;
    if (u >= 0 && !runs && now < 4) { const k = (part - RUN) / (STITCH - RUN); a = Math.PI / 2; side = k < 0.5 ? way(now) : -way(now); a = k < 0.3 || k > 0.7 ? 0.8 : a; } // it turns round
    else a = Math.atan2(Math.sin(a), Math.abs(Math.cos(a)));
    const look = {layer: u < 0 ? 'top' : before ? 'top' : 'under', flip: runs ? way(now) : side};
    // The thread it brings along until it is sewn in.
    if (tick >= 30 && u < 0) for (let n = 1; n < 9; n++) {
      const p = spot(u - 2.2 - n * 1.6), q = spot(u - 2.2 - (n - 1) * 1.6), long = Math.hypot(q.x - p.x, q.y - p.y); if (long < 4 * size) continue;
      const turn = ((Math.round(Math.atan2(q.y - p.y, q.x - p.x) * 12 / Math.PI) % 12) + 12) % 12; still('strand', 12, turn, (p.x + q.x) / 2, (p.y + q.y) / 2, {layer: 'under', scale: Math.max(size * 0.7, long / 30)});
    }
    if (runs && !waits) still('thrust', 2, Math.floor(tick / 2) % 2, at.x, at.y, look);
    else still('needle', 13, clamp(Math.round(a * 12 / Math.PI) + 6, 0, 12), at.x, at.y, {...look, scale: big * mix(0.25, 1, come) * (now >= 5 ? 1 - 0.4 * clamp((u - 57) / 14) : 1)});
    if (tick < 34) still('spark', 4, Math.floor(tick / 3) % 3, at.x + flip * 6 * size, at.y - 40 * come * size, {layer: 'top', scale: size * 1.7});
  }

  // The hits, first the light behind the foe.
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});
  for (const age of again) {
    const k = Math.round(blown - age), side = k % 2 ? 1 : -1, lift = (some(k, 1) - 0.5) * 44 * big;
    if (age < 20) still('burst', 7, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 3.3), to.x, heart + lift, {layer: 'under', scale: big * 0.8});
    if (age < 12) still('spark', 4, Math.floor(age / 3), to.x + side * 12 * big, heart + lift, {layer: 'top', scale: big * 1.9});
    if (k > 34 && age < 7) still('thrust', 2, Math.floor(age / 2) % 2, to.x + side * mix(-10, 210, age / 7) * big, heart + lift + mix(-2, 30, age / 7) * big, {layer: 'top', flip: side, scale: big * 0.86});
  }
  const end = blown - SNAP; if (end >= 0 && !over && end < 30) still('burst', 7, end < 4 ? Math.floor(end / 2) : 2 + Math.floor((end - 4) / 5.3), to.x, heart, {layer: end < 4 ? 'under' : 'top', scale: big * 1.22});

  if (!over) for (let i = 0; i < 44; i++) { // light that gathers for the needle; feathers and stars from the blow, and from the end
    const kind = i < 10 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - 12 - i * 1.8 : (kind === 1 ? blown : end) - some(i, 1) * 4, life = [14, 26 + 8 * some(i, 2), 22 + 8 * some(i, 2)][kind]; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2, star = kind === 0 || i % 3 === 0;
    const x = kind === 0 ? start.x + Math.cos(a) * 74 * (1 - t) * size : to.x + Math.cos(a) * (30 + 120 * some(i, 4) * out) * big, y = kind === 0 ? start.y + Math.sin(a) * 74 * (1 - t) * size : heart + (Math.sin(a) * (26 + 90 * some(i, 5) * out) + 54 * t * t) * big;
    still(star ? 'spark' : 'feather', star ? 4 : 5, star ? Math.min(3, 1 + Math.floor(t * 3)) : Math.floor(age / 4 + i) % 5, x, y, {layer: i % 3 || kind && t < 0.3 ? 'under' : 'top', flip: side, scale: kind ? big * 1.05 : size, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SKY_NEEDLE, draw: drawSkyNeedle});
