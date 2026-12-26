// 獅鷲羽刃 of the griffin (UL09). Feathers fly together behind the foe and become its crest, a shield as high as a house; the
// griffin's eye lights up, and five feathers as long as lances come down one after the other, one for each of its blows.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `griffin-crest`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const GRIFFIN_CREST = Object.freeze({pack: 'griffin-crest', strike: 86, lands: [73], latest: 112, ticks: 172, after: 74, leave: 132});

// Where the five go in (across, down the floor) and how long after the first: the battle's own five blows.
const BLADES = Object.freeze([[-0.62, 0.1, 0], [0.66, -0.04, 7], [-0.34, -0.42, 15], [0.4, -0.5, 24], [0.06, -0.7, 34]]);

export function drawGriffinCrest(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = GRIFFIN_CREST;
  if (!parts.ready(pack) || tick < 0 || since >= GRIFFIN_CREST.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - GRIFFIN_CREST.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 34 * big, stand = ([u, v]) => ({x: to.x + flip * u * (72 * big + to.width * 0.24), y: to.y + (v * 40 + 6) * big});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('crest', 12, blown < 0 ? 4 : 5, to.x, foot, {layer: 'under', flip: -flip, alpha}); if (blown >= 0) for (const b of BLADES) { const p = stand(b); still('blade', 8, 0, p.x, p.y, {layer: b[1] > 0 ? 'top' : 'under', alpha}); }
    return true;
  }

  // 0-3 comes together, 4 whole, 5-6 lit, 7-11 to pieces.
  if (tick >= 16 && blown < 62) {
    const i = tick < 40 ? Math.floor((tick - 16) / 6) : tick < 62 ? 4 : blown < 42 ? 5 + Math.floor(tick / 5) % 2 : 7 + Math.floor((blown - 42) / 4);
    still('crest', 12, i, to.x, foot + 14 * (1 - smooth((tick - 16) / 24)) * big, {layer: 'under', flip: -flip});
  }
  for (const [k, b] of BLADES.entries()) {
    const age = blown - b[2], p = stand(b), layer = b[1] > 0 ? 'top' : 'under'; if (age < -14 || age >= 34 - k * 2) continue;
    const down = clamp((age + 6) / 6) ** 2, wait = smooth((age + 14) / 6), i = age < 0 ? 0 : age < 8 ? 2 + Math.floor(age / 2) % 2 : age < 18 ? 1 : 4 + Math.floor((age - 18) / 4);
    if (i < 8) still('blade', 8, i, p.x, p.y - (1 - down) * 210 * big, {layer, alpha: wait, scale: big * (0.86 - b[1] * -0.1)});
    if (age >= 0 && age < 15) still('cut', 5, Math.floor(age / 3), p.x, p.y - 4 * big, {layer, flip: k % 2 ? 1 : -1, scale: big * 0.8});
  }
  const last = blown - BLADES[4][2];
  if (blown >= 0 && blown < 20) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.7});
  if (last >= 0 && last < 26) still('burst', 7, 2 + Math.floor(last / 5.3), to.x, heart, {layer: 'top', scale: big * 1.06});

  for (let i = 0; i < 40; i++) { // feathers fly in to the crest; they all fall at the end
    const early = i < 14, age = early ? tick - 8 - i * 2 : blown - (i % 2 ? 2 : 36) - some(i, 1) * 7, life = early ? 20 : 24 + 12 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, bright = !early && i % 4 === 1, a = some(i, 3) * Math.PI * 2, far = early ? 150 * (1 - t * t) + 40 : 30 + 130 * some(i, 6) * (1 - (1 - t) ** 1.8);
    const x = to.x + Math.cos(a) * far * big, y = early ? foot - 96 * big + Math.sin(a) * far * 0.8 * big : to.y + Math.sin(a) * 30 * big - (120 * some(i, 5) * (1 - t * t) + 6 * Math.sin(age / 4 + i)) * big;
    still(bright ? 'spark' : 'plume', bright ? 4 : 6, bright ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 5 + i) % 6, x, y, {layer: early || i % 3 === 0 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the flight: nothing moves its body. */
export const show = Object.freeze({...GRIFFIN_CREST, draw: drawGriffinCrest});
