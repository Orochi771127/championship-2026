// 提線操擊 (the clockwork king's special). A golden puppeteer's bar comes down over the foe and its four strings take hold;
// it is jerked to one side and to the other, the strings are let go, and his mallet, as tall as he is, comes down on it.
// Cogs, springs and keys fly out and the mallet falls apart.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `puppet-mallet`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const PUPPET_MALLET = Object.freeze({pack: 'puppet-mallet', strike: 86, latest: 112, ticks: 164, after: 62, echo: 22, leave: 132});

// [until this tick, picture]: down, hold, left, right, left, right, straight; then the strings snap.
const TUGS = [[22, 0], [26, 1], [30, 2], [40, 3], [43, 4], [49, 5], [52, 3], [55, 6], [61, 7], [64, 3], [67, 4], [71, 5]];
const PIECES = ['gear', 'spring', 'key'];

export function drawPuppetMallet(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = PUPPET_MALLET;
  if (!parts.ready(pack) || tick < 0 || since >= PUPPET_MALLET.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - PUPPET_MALLET.strike, -0.01), big = size * clamp(to.height / (120 * size), 0.85, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const crown = to.y - to.height * 0.8; // the mallet lands on its head and shoulders

  if (reducedMotion) for (const age of again) if (age < 26) still('star', 6, 2, to.x, crown, {layer: 'top', scale: big * 0.8, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // it knocks on: a smaller mallet from the other side each time
    const side = Math.round((since - age) / 6) % 2 ? 1 : -1, x = to.x + side * 26 * big;
    if (age < 14) still('mallet', 12, age < 2 ? 5 : age < 8 ? 6 : 7 + Math.floor((age - 8) / 2), x, crown, {layer: age < 3 ? 'top' : 'under', flip: side, scale: big * 0.66});
    if (age < 16) still('star', 6, 1 + Math.floor(age / 3.4), x, crown, {layer: 'top', scale: big * 0.66});
  }
  if (since >= PUPPET_MALLET.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 10), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('bar', 12, 3, to.x, heart, {layer: 'top', flip, alpha});
    else { still('mallet', 12, 6, to.x, crown, {layer: 'under', flip, alpha}); still('star', 6, 2, to.x, crown, {layer: 'top', alpha}); }
    return true;
  }

  if (tick >= 18 && blown < 0) {
    const tug = TUGS.find(([until]) => tick < until), i = tug ? tug[1] : 8 + Math.floor((tick - 71) / 3.4);
    if (i < 12) still('bar', 12, i, to.x, heart, {layer: 'top', flip});
  }
  // It is raised behind the foe while it still dangles, and is before it only for the blow.
  if (tick >= 56 && blown < 28) {
    const i = blown < -9 ? 0 : blown < 0 ? 1 + Math.floor((blown + 9) / 9 * 5) : blown < 9 ? 6 : 7 + Math.floor((blown - 9) / 4);
    const grow = clamp((tick - 56) / 7), lift = blown >= 2 && blown < 9 ? 5 * big : 0;
    if (i < 12) still('mallet', 12, i, to.x, crown - lift, {layer: blown > -5 && blown < 5 ? 'top' : 'under', flip, scale: big * (0.35 + 0.8 * grow)});
  }
  if (blown >= 0 && blown < 20) still('ring', 5, Math.floor(blown / 4), to.x, to.y, {layer: 'under', scale: big * 1.1});
  if (blown >= 0 && blown < 20) still('star', 6, blown < 2 ? 0 : 1 + Math.floor((blown - 2) / 3.6), to.x, crown, {layer: 'top'});

  // What was in him: out of the blow, over the floor, and gone.
  for (let i = 0; i < 24; i++) {
    const age = blown - 1 - some(i, 1) * 4, life = 34 + some(i, 2) * 22; if (age < 0 || age >= life) continue;
    const t = age / life, way = (i % 2 ? 1 : -1) * (34 + 104 * some(i, 4)) * big, rise = (44 + 70 * some(i, 5)) * big, floor = to.y + (some(i, 6) * 26 - 6) * big;
    const hop = t < 0.6 ? Math.sin(Math.PI * t / 0.6) : 0.22 * Math.sin(Math.PI * (t - 0.6) / 0.4), base = t < 0.6 ? crown + (floor - crown) * (t / 0.6) ** 2 : floor;
    still(PIECES[i % 3], 4, Math.floor(age / 4 + i) % 4, to.x + way * (1 - (1 - t) ** 3), base - rise * hop, {layer: i % 4 ? 'top' : 'under', scale: big * (0.75 + 0.45 * some(i, 7)), alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** His own drawings carry the stroke: nothing moves his body. */
export const show = Object.freeze({...PUPPET_MALLET, draw: drawPuppetMallet});
