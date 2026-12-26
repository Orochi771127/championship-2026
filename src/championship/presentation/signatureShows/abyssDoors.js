// 邪神連擊 of the octopus priestess (AW17, move 356). Five eyes light up in a ring on the floor; over each a round door of violet
// stone and gold opens in the air, a great eye behind it. Out of the doors come long tentacles; they strike the foe in turn, one
// blow from each side after the other, and then door after door slams shut and goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Each later hit in `again` is the blow of the
// door whose turn it is by its time (pack `abyss-doors`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const ABYSS_DOORS = Object.freeze({pack: 'abyss-doors', strike: 86, lands: [76, 70, 0.29], latest: 112, ticks: 172, after: 84, echo: 24, leave: 132});

// The doors: which picture, which arm, where (over the floor under the foe), which way it looks. The first is on the caster's side.
const DOORS = [['side', 'side', -152, -58, 1], ['side', 'high', 116, -182, -1], ['front', 'top', 0, -232, 1], ['side', 'side', 152, -58, -1], ['side', 'high', -116, -182, 1]];

export function drawAbyssDoors(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = ABYSS_DOORS;
  if (!parts.ready(pack) || tick < 0 || since >= ABYSS_DOORS.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ABYSS_DOORS.strike, -0.01), waits = since == null && tick >= ABYSS_DOORS.strike, big = size * clamp(Math.max(to.height / 100, to.width / 88) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('pop', 5, 2, to.x, heart, {layer: 'top', scale: big * 1.2, alpha: 1 - age / 26}); // one still picture for each further hit
    if (since >= ABYSS_DOORS.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 7, 3, to.x, to.y, {layer: 'under', alpha});
    for (const [door, arm, x, y, way] of DOORS) { still(`door-${door}`, 9, 2, to.x + x * flip * big, to.y + y * big, {layer: 'under', flip: way * flip, alpha}); still(`arm-${arm}`, 6, blown < 0 ? 5 : 3, to.x + x * flip * big, to.y + y * big, {layer: 'under', flip: way * flip, alpha}); }
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The hits: [ticks since it, whose turn it is].
  const hits = again.map(age => { const k = Math.max(0, Math.round(blown - age)); return [age, k % 5, k]; });
  if (blown >= 0 && blown < 30) hits.push([blown, 0, 0]);
  const over = since >= ABYSS_DOORS.after;

  // The ring: 0-2 lights up, 3-4 glows, 5-6 goes out.
  if (tick >= 6 && blown < 74) still('seal', 7, tick < 24 ? Math.floor((tick - 6) / 6) : blown < 62 ? 3 + (hits.some(([age]) => age < 4) ? 1 : Math.floor(tick / 7) % 2) : 5 + Math.floor((blown - 62) / 6), to.x, to.y, {layer: 'under', scale: big * 1.08});

  // A door: 0 shut, 1 ajar, 2-3 the eye looks about, 4 it blinks, 5 it stares, 6 slams, 7-8 to pieces.
  // An arm: 0-1 sways, 2 draws back, 3 strikes, 4 coils up, 5 slips out or in.
  if (!over) for (const [n, [door, arm, dx, dy, way]] of DOORS.entries()) {
    const age = tick - 18 - n * 5, end = blown - 56 - n * 3; if (age < 0 || end >= 16) continue;
    const own = Math.min(99, ...hits.filter(hit => hit[1] === n).map(hit => hit[0])), x = to.x + dx * flip * big, y = to.y + (dy + 3 * Math.sin(tick / 8 + n * 1.3)) * big;
    const look = age < 13 ? 0 : age < 17 ? 1 : end >= 4 ? 7 + Math.floor((end - 4) / 6) : end >= 0 ? 6 : own < 7 || n === 0 && blown > -8 && blown < 0 ? 5 : (tick + n * 17) % 46 < 4 ? 4 : 2 + Math.floor((tick + n * 13) / 14) % 2;
    const pop = age < 9 ? 1.15 * Math.sin(Math.min(1, age / 6) * Math.PI / 2) - 0.15 * smooth((age - 5) / 4) : end >= 0 && end < 4 ? 0.94 : 1, kick = own < 6 ? -10 * Math.exp(-own / 3) : 0, shake = end >= 0 && end < 4 || age >= 13 && age < 17 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0;
    still(`door-${door}`, 9, look, x + (shake + (dx ? kick * way * flip : 0)) * big, y + (dx ? 0 : kick) * big, {layer: 'under', flip: way * flip, scale: big * Math.max(0.12, pop)});
    const out = tick - 48 - n * 3; if (out < 0 || end >= 0) continue;
    const i = own < 5 ? 3 : own < 10 ? 4 : n === 0 && blown < 0 && (waits || blown > -12) ? 2 : out < 5 || end > -5 ? 5 : Math.floor((tick + n * 6) / 9) % 2, trem = i === 2 || own < 4 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    still(`arm-${arm}`, 6, i, x + trem, y, {layer: own < 3 ? 'top' : 'under', flip: way * flip, scale: big * (own < 3 ? 1.05 : 1)});
  }

  for (const [age, n, k] of hits) if (k && age < 18) { // the light of each later blow, on the side it comes from; behind the foe, for they come fast
    const [, , dx, dy] = DOORS[n], x = to.x + Math.sign(dx) * flip * (16 + 8 * some(k, 1)) * big, y = heart + (dy < -200 ? -26 : dy < -100 ? -16 : 6 + 10 * some(k, 2)) * big;
    still('pop', 5, age < 3 ? 0 : 1 + Math.min(3, Math.floor((age - 3) / 3.8)), x, y, {layer: 'under', flip: k % 2 ? 1 : -1, scale: big * (age < 3 ? 1.7 : 1.3)});
    for (let i = 0; i < 5; i++) { const t = age / 18, a = i * 1.26 + k, r = (30 + 70 * (1 - (1 - t) ** 2)) * big; still(i % 2 ? 'drop' : 'chip', 4, Math.min(3, Math.floor(t * 4)), x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8 + 26 * t * t * big, {layer: i % 2 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big}); }
  }
  if (over) return true;
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big});

  for (let i = 0; i < 46; i++) { // chips as each door forms; drops from the arms; the first blow; then what is left of the doors
    const kind = i < 10 ? 0 : i < 18 ? 1 : i < 32 ? 2 : 3, n = i % 5, born = kind === 0 ? 18 + n * 5 + (i % 2) * 3 : kind === 1 ? 54 + (i - 10) * 4 : 0, age = kind < 2 ? tick - born : kind === 2 ? blown - some(i, 1) * 5 : blown - 60 - n * 3 - some(i, 1) * 2, life = [16, 18, 24 + 12 * some(i, 2), 12][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, out = 1 - (1 - t) ** 2, [, , dx, dy] = DOORS[n], x = to.x + dx * flip * big, y = to.y + dy * big;
    if (kind === 1) still('drop', 4, Math.min(3, Math.floor(t * 4)), x - Math.sign(dx) * flip * (20 + 40 * some(i, 3)) * big, y + (14 + 60 * t * t) * big, {layer: 'under', flip: side});
    else if (kind === 2) still(i % 3 ? 'drop' : 'chip', 4, Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * (40 + 100 * out * (0.5 + 0.5 * some(i, 4))) * big, heart + (Math.sin(a) * (36 + 70 * out) + 40 * t * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.2});
    else still('chip', 4, kind ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x + Math.cos(a) * (36 + 44 * out) * big, y + (Math.sin(a) * (36 + 36 * out) + 30 * t * t) * big, {layer: 'under', flip: side, scale: big * 1.3});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ABYSS_DOORS, draw: drawAbyssDoors});
