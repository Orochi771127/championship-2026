// 蝕影魂彈 of the eclipse ghost (MA49, move 245). Over the foe an old lantern comes down on its chain, as big as a house, with
// the horns of its master's mask; it is lit and swings. In its violet light the foe's shadow gets longer and longer, opens
// its eyes and struggles; then it is torn off the floor and sucked in. A face burns behind the glass, and the lantern bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `soul-lantern`, scripts/vfx/specials).
// The blow may come late: until then the shadow hangs between the floor and the lantern and holds on.
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SOUL_LANTERN = Object.freeze({pack: 'soul-lantern', strike: 86, lands: [85], latest: 150, ticks: 184, after: 66, leave: 132});

const SWINGS = [3, 4, 5, 4, 3, 2, 1, 2]; // its pictures from the middle to the right, back, and to the left

export function drawSoulLantern(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SOUL_LANTERN;
  if (!parts.ready(pack) || tick < 0 || since >= SOUL_LANTERN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SOUL_LANTERN.strike, -0.01), waits = since == null && tick >= SOUL_LANTERN.strike, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - Math.max(178 * big, to.height * 0.9 + 74 * big), low = mid + 80 * big; // its glass, and where its light comes out

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 6, 2, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('shade', 6, 3, to.x, to.y, {layer: 'under', flip, alpha});
    still('lantern', 14, blown < 0 ? 3 : 6, to.x, mid, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 1.1, alpha});
    return true;
  }

  // 0-1 spreads, 2-3 shimmers, 4-5 goes.
  if (tick >= 32 && blown < 14) {
    still('pool', 6, tick < 41 ? Math.floor((tick - 32) / 4.5) : blown < 4 ? 2 + Math.floor(tick / 7) % 2 : 4 + Math.floor((blown - 4) / 5), to.x, to.y + 6 * big, {layer: 'under', scale: big * 1.06});
    if (tick >= 34 && blown < 2) still('light', 3, Math.floor(tick / 6) % 3, to.x, low, {layer: 'under', scale: (to.y + 6 * big - low) / 128, alpha: 0.62 * clamp((tick - 34) / 8)});
  }

  // The shadow: 0-2 gets longer, 3-5 struggles; then it is torn off and goes up behind the foe, before the lantern, into its glass.
  const torn = blown >= -17;
  if (tick >= 40 && (!torn || blown < -15 && !waits)) still('shade', 6, tick < 55 ? Math.floor((tick - 40) / 5) : 3 + Math.floor(tick / 4) % 3, to.x, to.y - 2 * big, {layer: 'under', flip, scale: big * 1.02});

  // The lantern. 0 dark, 1-5 swings, 6-7 has a face, 8 white, 9-13 goes to pieces.
  if (tick >= 8 && blown < 26) {
    const swing = (((Math.floor((tick - 30) / 4.5) % 8) + 8) % 8), i = tick < 28 ? 0 : tick < 32 ? 3 : blown >= 3 ? 9 + Math.floor((blown - 3) / 4.6) : blown >= 0 ? 8 : waits || blown >= -11 ? 6 + Math.floor(tick / 3) % 2 : SWINGS[swing];
    const down = 1 - smooth((tick - 8) / 17), shake = i > 5 && i < 9 ? (tick % 4 < 2 ? 2 : -2) * big : 0, swell = blown < 0 && !waits ? 0.1 * clamp((blown + 9) / 9) ** 2 : waits ? 0.04 + 0.03 * Math.sin(tick / 3) : 0.12;
    still('lantern', 14, i, to.x + shake, mid - 150 * down * big, {layer: 'under', scale: big * (1.04 + swell), alpha: clamp((tick - 8) / 6)});
  }
  if (torn && blown < 0) {
    const go = waits ? 0.56 + 0.36 * Math.exp((SOUL_LANTERN.strike - tick) / 5) + 0.07 * Math.sin(tick / 4) : clamp((blown + 17) / 16) ** 1.5, thin = 1 - 0.72 * clamp((go - 0.35) / 0.65) ** 1.5;
    still('soul', 4, Math.floor(tick / 3) % 4, to.x + flip * 88 * Math.sin(Math.PI * Math.min(1, go * 1.04)) ** 0.8 * big, mix(to.y - 34 * big, mid + 14 * big, go), {layer: 'under', flip, scale: big * 1.05 * thin});
  }

  if (blown >= 0 && blown < 18) still('burst', 7, blown < 3 ? Math.floor(blown / 1.5) : 2 + Math.floor((blown - 3) / 3), to.x, mid, {layer: 'under', flip: -flip, scale: big * 0.9});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.5 : 1.24)});

  for (let i = 0; i < 50; i++) { // sparks drawn up into the glass; then panes and sparks fall, and small ghosts fly off
    const kind = i < 16 ? 0 : i < 38 ? 1 : 2, age = kind === 0 ? tick - 44 - i * 2.6 : kind === 1 ? blown - some(i, 1) * 5 : blown - 2 - (i - 38) * 0.9, life = [22, 26 + 18 * some(i, 2), 40 + 8 * some(i, 2)][kind];
    const own = kind === 0 && waits ? age % 42 : age; if (own < 0 || own >= life || kind === 0 && blown > 0) continue;
    const t = own / life, side = i % 2 ? 1 : -1;
    if (kind === 0) still('ember', 4, 3 - Math.min(3, Math.floor(t * 3)), to.x + side * (30 + 76 * some(i, 3)) * (1 - t ** 1.4) * big, mix(to.y + (some(i, 4) - 0.4) * 50 * big, mid + 20 * big, t ** 1.3), {layer: 'under', scale: big * 1.3});
    else if (kind === 1) {
      const pane = i % 3 > 0, x = to.x + side * (24 + 128 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big, y = mid + (some(i, 4) - 0.5) * 60 * big - 30 * Math.sin(Math.PI * t) * big + (to.y + 18 * big - mid) * t * t;
      still(pane ? 'glass' : 'ember', 4, pane ? Math.floor(own / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 2 ? 'under' : 'top', flip: side, scale: big * (1.3 - 0.5 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    } else {
      const a = (i - 38) / 12 * Math.PI * 2 + 0.3, r = (66 + 94 * (1 - (1 - t) ** 1.7)) * big, wave = 10 * Math.sin(own / 4 + i) * big;
      still('wisp', 4, Math.floor(own / 4 + i) % 4, to.x + Math.cos(a) * r, heart - 6 * big + Math.sin(a) * r * 0.86 - 24 * t * big + wave, {layer: Math.sin(a) > 0.2 ? 'top' : 'under', flip: Math.cos(a) < 0 ? -1 : 1, scale: big * (1.15 - 0.5 * t), alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SOUL_LANTERN, draw: drawSoulLantern});
