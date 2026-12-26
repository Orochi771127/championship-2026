// 曙光聖裁 of the halo paladin (AW22, move 370). A spiked halo is drawn on the floor round the foe, and a giant kite shield with
// white wings comes down behind it. The shutters of the cross in it turn open and dawn pours out; the halo drinks the light,
// then it rises round the foe as a ring of light, blades of light under it, and stands over its head till all goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `dawn-shield`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const DAWN_SHIELD = Object.freeze({pack: 'dawn-shield', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const LAND = 34; // the shield stands

export function drawDawnShield(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = DAWN_SHIELD;
  if (!parts.ready(pack) || tick < 0 || since >= DAWN_SHIELD.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - DAWN_SHIELD.strike, -0.01), waits = since == null && tick >= DAWN_SHIELD.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const stand = to.y - 128 * big, cross = stand - 34 * big; // the middle of the shield, and of the cross in it
  const ring = (i, y, look) => { still('back', 8, i, to.x, y, {layer: 'under', ...look}); still('front', 8, i, to.x, y, {layer: 'top', ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('shield', 13, blown < 0 ? 5 : 6, to.x, stand, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'under', alpha});
    ring(blown < 0 ? 1 : 3, blown < 0 ? to.y - 3 * big : to.y - to.height - 10 * big, {alpha});
    return true;
  }

  // The shield: 0 shut, 1-2 a shine, 3-4 the shutters turn, 5-7 dawn, 8 white, 9 dims, 10-12 to pieces.
  if (tick >= 22 && blown < 38) {
    const fall = clamp((tick - 22) / (LAND - 22)), high = 190 * (1 - fall ** 1.8), sway = tick >= LAND && tick < LAND + 9 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.7 : -1.7) * big : 0;
    const i = tick < 40 ? 0 : tick < 47 ? 1 + Math.floor((tick - 40) / 3.5) : tick < 52 ? 0 : tick < 60 ? 3 + Math.floor((tick - 52) / 4) : blown < -4 || waits ? 5 + Math.floor(tick / 5) % 3 : blown < 5 ? 8 : blown < 22 ? (blown < 15 ? 6 : 9) : 10 + Math.floor((blown - 22) / 5.4);
    if (tick >= 55 && blown < 9) still('rays', 6, blown >= 2 ? (blown < 5 ? 1 : 0) : tick < 60 ? 0 : tick < 65 ? 1 : 2 + Math.floor(tick / 5) % 4, to.x, cross, {layer: 'under', scale: big * (blown < 0 ? 1.34 : 1.5)});
    still('shield', 13, i, to.x + sway, stand - high * big, {layer: 'under', alpha: clamp(fall * 3), scale: big * (tick >= LAND && tick < LAND + 3 ? 1.03 : 1)});
  }

  // The halo: 0 a line of light, 1 gold, 2 shines, 3 lit, 4 white, 5-7 to pieces. It is drawn wide and closes; then it rises.
  if (tick >= 11 && blown < 48) {
    const rise = blown < 0 ? 0 : 1 - (1 - clamp(blown / 13)) ** 2.4, hang = blown > 13 ? 3 * Math.sin((blown - 13) / 5) : waits ? 2 + 2 * Math.sin(tick / 3) : 0;
    const y = to.y - 3 * big - ((to.height + 14 * big) * rise + hang * big), width = big * (tick < 26 ? mix(1.35, 1, smooth((tick - 11) / 13)) : mix(1, 0.7, rise));
    const i = tick < 21 ? 0 : tick < 44 ? 1 : tick < 50 ? 2 : tick < 62 ? 1 : blown < -8 ? 2 + Math.floor(tick / 5) % 2 : blown < 14 ? 4 : blown < 33 ? 2 + Math.floor(tick / 6) % 2 : 5 + Math.floor((blown - 33) / 5);
    if (blown >= 0 && blown < 11) for (const lag of [0.62, 0.34]) still('back', 8, 0, to.x, mix(to.y, y, lag), {layer: 'under', scale: width * 1.03});
    ring(i, y, {scale: width});
  }
  if (blown >= 0 && blown < 24) still('curtain', 6, blown < 3 ? 0 : blown < 6 ? 1 : 2 + Math.min(3, Math.floor((blown - 6) / 4.5)), to.x, to.y - 3 * big, {layer: 'under'});
  if (blown >= 0 && blown < 29) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 6 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 52; i++) { // plumes that come down with it; light that runs from the cross to the halo; feathers and splinters
    const kind = i < 9 ? 0 : i < 21 ? 1 : 2, age = kind === 0 ? tick - LAND + 5 - i * 2.4 : kind === 1 ? (tick - 58 - (i - 9) * 1.9) % (waits ? 24 : 1e9) : blown - (i % 3 ? 0 : 21) - some(i, 1) * 7, life = [40, 15, 24 + 18 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (kind === 0) still('plume', 4, Math.floor(age / 7 + i) % 4, to.x + side * (54 + 62 * some(i, 3) + 9 * Math.sin(age / 6)) * big, stand + (-92 + 150 * t + 30 * some(i, 4)) * big, {layer: i % 3 ? 'under' : 'top', flip: side, alpha, scale: big * 0.9});
    else if (kind === 1) { const a = i * 2.4; still('glint', 4, Math.floor(age / 4) % 4, mix(to.x, to.x + Math.cos(a) * 100 * big, t), mix(cross, to.y + Math.sin(a) * 38 * big, t ** 1.4), {layer: 'under'}); }
    else {
      const out = 1 - (1 - t) ** 1.9, a = some(i, 3) * Math.PI * 2, clip = ['chip', 'glint', 'plume'][i % 3], x = to.x + Math.cos(a) * (50 + 100 * some(i, 4) * out) * big;
      const y = i % 3 ? heart + (Math.sin(a) * (44 + 60 * out) - (clip === 'plume' ? 10 : 34 * Math.sin(Math.PI * t)) + (clip === 'plume' ? 40 * t : 70 * t * t)) * big : stand + ((some(i, 5) - 0.6) * 150 + 130 * t * t) * big;
      still(clip, 4, clip === 'glint' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 5 + i) % 4, x, y, {layer: i % 4 ? 'under' : 'top', flip: side, alpha, scale: big * (clip === 'chip' ? 1.2 - 0.4 * t : 1)});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...DAWN_SHIELD, draw: drawDawnShield});
