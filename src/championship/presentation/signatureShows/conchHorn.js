// 珊瑚激流 of the coral-armoured shell beast (MA32, move 212). A giant conch with coral on its back rises beside it and turns its
// mouth to the foe. Coral grows along the way, branch after branch, up to the foe's feet. The mouth fills with light, the conch
// blows, and a jet of water shoots out; where it strikes, a whole reef blooms behind the foe. Then all of it goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The conch and its jet turn to the foe in any
// direction (pack `conch-horn`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CONCH_HORN = Object.freeze({pack: 'conch-horn', strike: 86, lands: [107, 98, 0.25], latest: 112, ticks: 168, after: 66, leave: 132});

const FLIGHT = 9; // ticks from its mouth to the foe

export function drawConchHorn(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CONCH_HORN;
  if (!parts.ready(pack) || tick < 0 || since >= CONCH_HORN.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - CONCH_HORN.strike, -0.01), shot = blown + FLIGHT, big = size, bloom = size * clamp(Math.max(to.height / 112, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Over its head; where the foe is straight away from the viewer or towards him, beside it.
  const level = ux * ux, x = from.x - flip * mix(122, 18, level) * size, y = from.y - mix(from.height * 0.5, from.height + 58 * size, level);
  const dx = to.x - x, dy = heart - y, way = Math.atan2(dy, Math.abs(dx)), turn = dx < 0 ? -1 : 1, deg = way * 180 / Math.PI, far = Math.hypot(dx, dy) || 1;
  const conch = `conch-${clamp(Math.round(deg / 30), -2, 2) * 30}`, jet = `jet-${clamp(Math.round(deg / 15), -6, 6) * 15}`, cos = turn * Math.cos(way), sin = Math.sin(way);
  const lip = Math.min(66 * big, far * 0.5), end = Math.max(lip, far - to.width * 0.56);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(conch, 5, blown < 0 ? 0 : 2, x, y, {layer: 'under', flip: turn, alpha});
    for (let i = 1; i < 4; i++) still('coral', 6, 3, mix(from.x, to.x, i / 4), mix(from.y, to.y, i / 4) + 8 * size, {layer: 'under', scale: size * 0.8, alpha});
    if (blown >= 0) still('reef', 7, 3, to.x, to.y - 94 * bloom, {layer: 'under', scale: bloom, alpha});
    return true;
  }

  // The reef behind the foe: 0-2 blooms, 3 stands, 4-6 to pieces.
  if (blown >= 1 && blown < 54) still('reef', 7, blown < 10 ? Math.floor((blown - 1) / 3) : blown < 34 ? 3 : 4 + Math.floor((blown - 34) / 6.8), to.x, to.y - 94 * bloom, {layer: 'under', scale: bloom * 1.04});
  // Coral along the way, left and right of it by turns, then a ring of it at the foe's feet.
  const wx = to.x - from.x, wy = (to.y - from.y) / 0.6, floor = Math.hypot(wx, wy) || 1, count = Math.round(clamp(floor / (36 * size), 2, 11));
  for (let i = 0; i < count + 5; i++) {
    const ring = i - count, k = (i + 0.9) / (count + 0.6), off = (i % 2 ? 1 : -1) * (18 + 10 * some(i, 1)) * size, age = tick - 26 - (ring < 0 ? k * 34 : 34 + ring * 2.5); if (age < 0) continue;
    const a = (ring + 0.5) / 5 * Math.PI, px = ring < 0 ? from.x + wx * k - wy / floor * off : to.x + Math.cos(a) * 80 * bloom, py = ring < 0 ? from.y + (wy * k + wx / floor * off) * 0.6 : to.y + (Math.sin(a) * 26 - 4) * bloom;
    const over = blown - 26 - i * 1.2, j = over >= 10 ? 6 : over >= 5 ? 5 : over >= 0 ? 4 : Math.min(3, Math.floor(age / 4)); if (j > 5) continue;
    const pop = age < 12 ? 1 : 1 + 0.05 * Math.sin((tick + i * 9) / 6);
    still('coral', 6, j, px, py + 6 * size, {layer: ring >= 0 && py > to.y + 8 * bloom ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: (ring < 0 ? size * (0.66 + 0.3 * some(i, 2)) : bloom * (0.44 + 0.14 * some(i, 2))) * pop});
  }
  // The conch: 0 quiet, 1 its mouth fills with light, 2 blows, 3-4 to pieces.
  if (tick >= 12 && blown < 44) {
    const grow = smooth((tick - 12) / 13), draws = smooth((shot + 16) / 12), kick = shot < 0 ? -9 * draws : -20 * Math.exp(-shot / 7);
    const i = shot < -15 ? 0 : shot < 0 ? 1 : blown < 26 ? 2 : blown < 33 ? 0 : 3 + Math.floor((blown - 33) / 5.5), shake = shot > -12 && blown < 22 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still(conch, 5, i, x + cos * kick * big, y + sin * kick * big + (30 * (1 - grow) + 3 * Math.sin(tick / 9)) * big + shake, {layer: 'under', flip: turn, scale: big * (0.3 + 0.7 * grow) * (shot > -15 && shot < 0 ? 1 + 0.07 * draws : 1)});
  }
  // The jet: laid end to end from the mouth to the foe; when it stops, its tail runs after it.
  if (shot >= 0 && blown < 27) {
    const head = mix(lip, end, clamp(shot / FLIGHT)), tail = mix(lip, end, smooth((blown - 17) / 9)), step = 44 * big, n = Math.min(26, Math.ceil((head - tail) / step)), long = n ? (head - tail) / n : 0;
    for (let i = 0; i < n; i++) { const at = tail + (i + 0.5) * long, sway = Math.sin(tick / 2 + i) * 0.8 * big; still(jet, 2, Math.floor(tick / 2) % 2, x + cos * at - sin * sway, y + sin * at + cos * sway, {layer: 'top', flip: turn, scale: long < 26 * big ? big * 0.6 : big}); }
    if (n && blown < 0) still('burst', 6, 2 + Math.floor(tick / 3) % 2, x + cos * head, y + sin * head, {layer: 'top', scale: big * 0.34});
    if (n && blown < 17) still('burst', 6, 3 + Math.floor(tick / 2) % 2, x + cos * lip, y + sin * lip, {layer: 'under', scale: big * 0.6});
  }
  if (blown >= 0 && blown < 27) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: bloom * 1.08});

  for (let i = 0; i < 40; i++) { // water that runs off the conch; then spray from the foe
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const early = i < 12, age = early ? tick - 16 - i * 2.6 : blown - some(i, 1) * 16, life = early ? 22 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && shot > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    const px = early ? x + side * (20 + 60 * some(i, 3)) * big : to.x + side * (26 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7)) * bloom, py = early ? y + (34 + 74 * t * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (60 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * bloom;
    still('drop', 4, Math.min(3, Math.floor(t * 4)), px, py, {layer: i % 3 ? 'top' : 'under', flip: side, scale: early ? big : bloom * 1.15});
  }
  return true;
}

/** Its own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...CONCH_HORN, draw: drawConchHorn});
