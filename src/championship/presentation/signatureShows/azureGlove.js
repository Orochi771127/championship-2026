// 蒼拳連打 of the blue-fist wolf (GR06, move 72). A boxing ring with glowing ropes comes up round the foe; two gloves of shadow
// take their guard on both sides of it and strike in turn, straight and from above; at the end a blue glove, bigger than the
// foe, breaks upwards out of the mat under it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Each later hit in `again` is a glove of its
// own, chosen by when it comes (pack `azure-glove`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const AZURE_GLOVE = Object.freeze({pack: 'azure-glove', strike: 86, lands: [74], latest: 112, ticks: 168, after: 72, echo: 24, leave: 132});

const REACH = 7; // ticks before the first blow in which its glove shoots forward

export function drawAzureGlove(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = AZURE_GLOVE;
  if (!parts.ready(pack) || tick < 0 || since >= AZURE_GLOVE.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - AZURE_GLOVE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 104) / size, 0.85, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('pow', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.7, alpha: 1 - age / 26});
    if (since >= AZURE_GLOVE.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ring-back', 10, 3, to.x, to.y - 4 * big, {layer: 'under', alpha}); still('ring-front', 10, 3, to.x, to.y - 4 * big, {layer: 'top', alpha}); if (blown >= 0) still('upper', 8, 2, to.x, to.y - 10 * big, {layer: 'under', alpha});
    return true;
  }

  // The hits: [ticks since it, which glove]. The first is straight, from the caster's side; the uppercut is the last.
  const hits = again.map(age => { const k = Math.round(blown - age); return [age, k < 14 ? 'jab' : k < 34 ? 'hook' : 'upper', k < 25 ? 1 : -1]; });
  if (blown >= 0 && blown < 24) hits.push([blown, 'jab', -1]);
  const jolt = hits.some(([age]) => age < 5), half = Math.max(30 * big, to.width * 0.3);

  // 0-2 rises, 3-4 stands, 5 the ropes give, 6-9 to pieces.
  if (tick >= 14 && blown < 68) {
    const i = tick < 29 ? Math.floor((tick - 14) / 5) : blown >= 48 ? 6 + Math.floor((blown - 48) / 5) : jolt ? 5 : 3 + (blown > -30 ? Math.floor(tick / 5) % 2 : 0), shake = jolt ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0;
    still('ring-back', 10, i, to.x + shake, to.y - 4 * big, {layer: 'under'}); still('ring-front', 10, i, to.x + shake, to.y - 4 * big, {layer: 'top'});
  }

  for (const [age, kind] of hits) if (age < 22) { // the light of a blow, behind the foe first
    const high = kind === 'upper' ? to.y - Math.max(170 * big, to.height * 0.9) : heart - (kind === 'hook' ? 12 : 0) * big;
    still('pow', 7, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 3.7), to.x, high, {layer: age < 4 || kind === 'upper' ? 'under' : 'top', scale: big * (kind === 'upper' ? 1.4 : age === blown ? 0.98 : 0.8)});
  }
  for (const [age, kind] of hits) if (kind === 'upper' && age < 24) still('upper', 8, age < 2 ? 0 : age < 4 ? 1 : age < 13 ? 2 : 3 + Math.floor((age - 13) / 2.3), to.x, to.y - 8 * big - (age < 8 ? 5 * Math.sin(age / 8 * Math.PI) * big : 0), {layer: 'under', flip, scale: big * 1.3});

  // The two gloves of shadow: they dance in their guard, feint, strike, and go back.
  for (const side of [-1, 1]) {
    const born = side < 0 ? 34 : 40, out = blown - 34; if (tick < born || out >= 12 || since >= AZURE_GLOVE.after) continue;
    const own = hits.filter(([, kind, from]) => kind !== 'upper' && from === side).sort((a, b) => a[0] - b[0])[0], age = own?.[0] ?? 99, kind = age < 15 ? own[1] : 'jab';
    const feint = blown < -10 ? 0.34 * Math.max(0, Math.sin((tick - 50) / 7 * Math.PI)) * (tick > 50 && Math.floor((tick - 50) / 7) % 4 === (side < 0 ? 0 : 2) ? 1 : 0) : 0;
    const push = age < 4 ? 1 : age < 15 ? 1 - smooth((age - 4) / 11) : side < 0 && blown < 0 && struck == null && tick < AZURE_GLOVE.strike ? blown > -REACH ? clamp((blown + REACH) / REACH) ** 1.6 : -0.3 * smooth((tick - 68) / 10) : feint;
    const come = smooth((tick - born) / 9), away = half + mix(96, 0, push) * big + 60 * (1 - come) * big, bob = Math.sin(tick / 4.2 + side) * 5 * big * (1 - clamp(push));
    const i = out >= 0 ? 3 + Math.floor(out / 3) : age < 4 ? 2 : Math.floor(tick / 3) % 2;
    // -side: it stands on this side and strikes to the other.
    still(kind, 7, i, to.x + side * away * flip, heart - (kind === 'hook' ? 18 + 60 * (1 - clamp(push)) : 6) * big + bob, {layer: age < 4 || push > 0.5 ? 'top' : 'under', flip: -side * flip, scale: big * mix(0.5, 1, come), alpha: come});
  }

  for (let i = 0; i < 44; i++) { // sparks from the ropes, chips from each blow, and the ring at the end
    const kind = i < 12 ? 0 : i < 30 ? 1 : 2, age = kind === 0 ? tick - 18 - i * 3 : kind === 1 ? blown - some(i, 1) * 4 : blown - 46 - some(i, 1) * 5, life = kind ? 18 + 8 * some(i, 2) : 18; if (age < 0 || age >= life || kind === 0 && blown > 0 || since >= AZURE_GLOVE.after) continue;
    const t = age / life, side = i % 2 ? 1 : -1, chip = kind && i % 3 === 0;
    const x = to.x + side * (kind === 0 ? 96 + 14 * some(i, 3) : 20 + 120 * some(i, 3) * (kind === 2 ? 0.4 + 0.6 * t : 1 - (1 - t) ** 1.8)) * big, y = kind === 0 ? to.y - (10 + 116 * t) * big : to.y - (kind === 2 ? 30 + 90 * some(i, 4) * (1 - t * t) : 34 + 90 * some(i, 5) * Math.sin(Math.PI * (0.2 + 0.75 * t))) * big;
    still(chip ? 'scrap' : 'spark', 4, chip ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (chip ? 1 : 1.4)});
  }
  for (const [age, kind] of hits) if (age !== blown && age < 20) for (let i = 0; i < 6; i++) { // and of the later ones
    const t = age / 20, a = some(i, 6) * Math.PI * 2, r = (30 + 90 * some(i, 7)) * (1 - (1 - t) ** 2) * big;
    still(i % 2 ? 'scrap' : 'spark', 4, i % 2 ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r, heart - (kind === 'upper' ? 110 : 0) * big + Math.sin(a) * r * 0.8, {layer: 'top', flip: i % 3 ? 1 : -1, scale: big * 1.2});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...AZURE_GLOVE, draw: drawAzureGlove});
