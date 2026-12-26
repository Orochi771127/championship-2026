// 潮鰭拍擊 of the azure-tide sea dragon (MA33, move 218). Water turns on the floor and rises as a serpent that winds itself round
// the foe, thin before it, thick behind; its head with golden antlers comes up over the foe, two great fins stand at its sides.
// They clap together on the foe, and then slap from left and right by turns; at last the serpent shoots up as a spout of water.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `water-wyrm`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const WATER_WYRM = Object.freeze({pack: 'water-wyrm', strike: 86, lands: [71], latest: 112, ticks: 170, after: 68, echo: 20, leave: 132});

export function drawWaterWyrm(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = WATER_WYRM;
  if (!parts.ready(pack) || tick < 0 || since >= WATER_WYRM.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WATER_WYRM.strike, -0.01), big = size * clamp(Math.max(to.height / 110, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 60 * big, neck = {x: to.x, y: to.y - 188 * big}; // the pivots of its body and of its neck
  const root = side => ({x: to.x - side * 112 * big, y: to.y - 34 * big}); // a fin at the left (1) slaps to the right
  const slap = (age, side, scale) => { const at = root(side); still('fin', 7, age < 5 ? 2 : age < 9 ? 3 : 4, at.x + side * (age < 5 ? 14 : 4) * big, at.y - 10 * big, {layer: 'under', flip: side, scale: big * scale}); };

  let busy = 0; // which fin has just slapped
  if (reducedMotion) for (const age of again) if (age < 20) still('burst', 6, 3, to.x, heart, {layer: 'top', scale: big * 0.75, alpha: 1 - age / 20}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // each further hit: the left or the right fin by turns, and a smaller crown of water
    const side = Math.round((since - age) / 6) % 2 ? 1 : -1; if (age < 13) { slap(age, side, 0.74); busy = busy && busy !== side ? 2 : side; }
    if (age < 20) still('burst', 6, 1 + Math.min(4, Math.floor(age / 4)), to.x - side * 26 * big, heart, {layer: 'under', flip: side, scale: big * 0.86}); // behind the foe: the hits come fast, it must stay in sight
    if (age < 9) still('burst', 6, 3 + Math.floor(age / 3), to.x - side * 44 * big, heart, {layer: 'top', flip: side, scale: big * 0.3});
  }
  if (since >= WATER_WYRM.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 9, 4, to.x, to.y, {layer: 'under', alpha}); still('head', 9, blown < 0 ? 2 : 4, neck.x, neck.y, {layer: 'under', flip, alpha}); still('back', 12, 4, to.x, mid, {layer: 'under', alpha}); still('front', 12, 4, to.x, mid, {layer: 'top', alpha});
    if (blown >= 0) still('burst', 6, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const leaves = 40; // so long after the first hit it shoots up
  if (tick >= 10 && blown < 62) still('pool', 9, tick < 25 ? Math.floor((tick - 10) / 5) : blown < 46 ? 3 + Math.floor(tick / 5) % 3 : 6 + Math.floor((blown - 46) / 5.4), to.x, to.y + 2 * big, {layer: 'under', scale: big * 1.05});
  if (blown >= leaves && blown < 67) still('geyser', 7, blown < leaves + 6 ? Math.floor((blown - leaves) / 3) : 2 + Math.floor((blown - leaves - 6) / 4.3), to.x, to.y - 126 * big, {layer: 'under'});
  // The body: 0-3 winds up, 4-7 flows, 8-11 turns to water again.
  if (tick >= 24 && blown < leaves + 14) {
    const i = tick < 48 ? Math.floor((tick - 24) / 6) : blown < leaves ? 4 + Math.floor(tick / 4) % 4 : 8 + Math.floor((blown - leaves) / 3.6), tight = 1 - 0.07 * smooth((blown + 10) / 9) * (blown < 6 ? 1 : 0) - 0.03 * Math.sin(tick / 7) ** 2;
    still('back', 12, i, to.x, mid, {layer: 'under', scale: big * tight}); if (i > 0 || tick > 26) still('front', 12, i, to.x, mid, {layer: 'top', scale: big * tight});
  }
  // The head: 0-1 comes up, 2-3 breathes, 4-5 roars, 6-8 to water while it shoots upwards.
  if (tick >= 46 && blown < leaves + 15) {
    const up = clamp((blown - leaves + 5) / 18), i = tick < 54 ? Math.floor((tick - 46) / 4) : up > 0.34 ? 6 + Math.floor((up - 0.34) / 0.221) : blown > -13 && blown < 10 || busy || up > 0 ? 4 + Math.floor(tick / 4) % 2 : 2 + Math.floor(tick / 9) % 2;
    const dip = blown < 0 ? -9 * smooth((blown + 14) / 9) : blown < 12 ? 12 * Math.exp(-blown / 5) : 0;
    still('head', 9, Math.min(8, i), neck.x + flip * (busy ? 4 : 0) * big, neck.y + (dip + 2.5 * Math.sin(tick / 8) + (up > 0 ? 8 * Math.sin(Math.PI * Math.min(1, up * 3)) - 130 * up * up : 0)) * big, {layer: 'under', flip});
  }
  // The fins: 0-1 raised, then both clap together; between the hits they stand up again.
  if (tick >= 54 && blown < leaves + 10) for (const side of [1, -1]) {
    if (blown >= 0 && blown < 9) { slap(blown, side, 0.82); continue; }
    if (busy === side || busy === 2) continue;
    const at = root(side), grow = smooth((tick - 54) / 9), back = smooth((blown + 12) / 9) * (blown < 0 ? 1 : 0);
    still('fin', 7, blown >= leaves ? 5 + Math.floor((blown - leaves) / 5) : blown >= 0 && blown < 13 ? 4 : Math.floor(tick / 8 + (side > 0 ? 0 : 0.5)) % 2, at.x - side * back * 14 * big, at.y - back * 8 * big, {layer: 'under', flip: side, scale: big * (0.3 + 0.7 * grow)});
  }
  if (blown >= 0 && blown < 24) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.1), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.1});

  for (let i = 0; i < 48; i++) { // drops that rise as it winds up; spray of the clap; rain at the end
    const kind = i < 14 ? 0 : i < 30 ? 1 : 2, age = kind === 0 ? tick - 22 - i * 3 : kind === 1 ? blown - some(i, 1) * 5 : blown - leaves - 2 - some(i, 1) * 5, life = [22, 22 + 12 * some(i, 2), 16 + 4 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7;
    const x = to.x + side * [96 + 26 * some(i, 3) + 6 * t, 40 + 130 * some(i, 3) * out, 20 + 120 * some(i, 3) * out][kind] * big;
    const y = to.y + [-6 - 40 * some(i, 4) - 60 * t, (some(i, 4) - 0.6) * 60 - (50 + 90 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t)), -(130 + 90 * some(i, 5)) * (1 - t * t)][kind] * big;
    still('drop', 4, Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.1});
  }
  return true;
}

/** Its own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...WATER_WYRM, draw: drawWaterWyrm});
