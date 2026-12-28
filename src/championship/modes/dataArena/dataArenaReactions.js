// Moves that meet in the air behave like what they are made of (3v3 only, Owner 2026-12-29): a jet of water and a stream
// of fire push at each other in a cloud of steam until the stronger wins ground; leaves, petals and vines burn to ash
// while the fire goes on; ice melts to water in a flame, which is smaller afterwards; lightning runs along a jet of water
// to whoever stands at its other end; pillars of stone that rise from the floor stop lightning and lead it into the ground,
// but not the bolt that falls from above; a cannon of gathered light blows them to pieces and goes on. The show comes before the numbers: a reaction cancels or lets through what was thrown, it never
// adds damage. Everything here follows from the two moves and where they are, never from chance, so both devices of an
// online match see the same winner. There each device shows its own moves a little earlier than the other one does, so
// what meets on one screen may just miss on the other: whoever sees it first says so (an `m` event) and the other follows.
import { pb324Move } from './dataArenaPb324Catalog.js';
import { AIR_WORDS, createAirReactions } from './dataArenaAirReactions.js';

/** Jets of water: shots in the rules, drawn as one held column. The value is how long that column
 *  can meet a flame (seconds): a little less than it is seen, for the picture runs on through the stop of a hit. */
export const WATER_STREAM = Object.freeze({ 'pb-138': 1, 'pb-139': 0.6, 'pb-241': 0.4, 'pb-309': 0.5 });
/** Streams of fire. 0: a held beam that keeps its own time; else a shot drawn as a stream for so many seconds. */
export const FIRE_STREAM = Object.freeze({ 'pb-061': 0, 'pb-067': 0, 'pb-100': 0, 'pb-066': 0.48 });
/** Streams of ice, written like those of fire: they push at a flame too, and melt. */
export const ICE_STREAM = Object.freeze({ 'pb-143': 0, 'pb-113': 0.5 });
/** The sun cannon: one shot in the rules, drawn as a ray that crosses the way for so many seconds, by the way it is shown.
 *  It boils away water and ice, and sets nothing alight. */
export const SUN_STREAM = Object.freeze({ 'pb-266': Object.freeze({ sweep: 0.4, pour: 0.62 }) });
/** Thrown ice that freezes the water it meets (the streams above do too), and what is made of steel in the air. */
export const ICE_BOLTS = Object.freeze(['pb-146']);
export const STEEL = Object.freeze(['pb-179', 'pb-119', 'pb-196', 'pb-239']);
/** What burns. A STORM or PETALS is one whirl: it catches fire as a whole. */
export const LEAVES = Object.freeze({ 'pb-171': 'LEAF', 'pb-223': 'LEAF', 'pb-160': 'STORM', 'pb-199': 'PETALS', 'pb-115': 'VINE', 'pb-307': 'VINE' });

/** Most moves are shown in several ways, and only what is seen to touch may react (Owner 2026-12-29: leaves that fall from
 *  the sky never came near the flame). 1: this way goes straight across, at the height of a body. 0: from above, below the
 *  floor, in a high arc or round the side. A move that is not here has one way, and that one is straight. Names and order are
 *  those of the shows (dataArenaMoveVariants.js). */
export const WAYS = Object.freeze({
  'pb-160': { ring: 1, rain: 0, snake: 1 }, 'pb-115': { vinelash: 1, vineroot: 0, vinearch: 0 }, 'pb-199': { petalcards: 1, petalwhirl: 1, petalsash: 1 }, 'pb-307': { lash: 1, lasso: 1, burrow: 0 },
  'pb-080': { grow: 1, blink: 0, triad: 1 }, 'pb-296': { cagebars: 1, cagerings: 1, cagespider: 0 }, 'pb-300': { boltlance: 1, boltsky: 0, boltbranch: 1 },
  'pb-187': { muddyfront: 1, muddyflank: 0, muddyclose: 0 }, 'pb-265': { snipemark: 1, snipebow: 1, snipebounce: 0 }, 'pb-310': { pledgemarch: 1, pledgecircle: 0, pledgefist: 0 },
  'pb-311': { pulsehoops: 1, pulseripple: 0, pulsestar: 0 }, 'pb-313': { skypour: 0, skywalk: 1, skycloud: 0 }, 'pb-316': { maelpool: 0, maeldrill: 1, maelspout: 1 },
  'pb-065': { cannonsun: 1, cannonsalvo: 1, cannondragon: 1 }, 'pb-020': { sky: 0, skip: 0, trio: 1 }, 'pb-035': { scalechime: 1, scalefan: 1, scaleskip: 0 }, 'pb-091': { danceturn: 1, dancesnake: 1, dancesteps: 1 }, 'pb-131': { heatwall: 1, heatbreath: 1, heatfloor: 0 },
  'pb-077': { powerline: 1, powerswell: 0, powerfork: 0 }, 'pb-078': { ridge: 1, fling: 1, rift: 1 }, 'pb-235': { cleaveroll: 1, cleavesplit: 1, cleaveheave: 1 },
  'pb-266': { sweep: 1, pour: 1 },
  'pb-188': { mysticorbit: 1, mysticblink: 0, mysticring: 1 }, 'pb-194': { overheatswell: 1, overheatdrip: 1, overheatchain: 1 }
});
/** Moves that raise a row of stone on their way. stand: how long each one is up. way: only when it is shown so. ring: stones
 *  stand round the body too while it gathers. */
export const PILLARS = Object.freeze({ 'pb-278': { stand: 0.7, ring: true }, 'pb-077': { way: 'powerline', stand: 0.36 }, 'pb-078': { way: 'ridge', stand: 0.45 }, 'pb-235': { way: 'cleavesplit', stand: 0.32 } });
/** Cannons of light and gathered power: before one of these the whole row flies apart, and it goes on. */
export const CANNONS = Object.freeze(['pb-276', 'pb-140', 'pb-266', 'pb-065', 'pb-293', 'pb-107', 'pb-102', 'pb-114']);
/** gap: one stone every so many px. ring: how far round the body, up between these parts of the windup. again: a held beam strikes the same stone so often. */
export const STONE = Object.freeze({ radius: 22, gap: 34, ring: 52, up: Object.freeze([0.24, 0.85]), again: 0.22 });
/** The same number for the same words, always. */
export const noise = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
/** Which of its `total` ways the cast number `count` of a move is shown in: any but the one before it, the same on both devices. */
export function showTurn(moveId, total, count) {
  let index = noise(moveId) % total;
  for (let i = 1; i <= count; i++) index = (index + 1 + noise(`${moveId}:${i}`) % (total - 1)) % total;
  return index;
}

/** surge: how fast the head runs to the middle (px/s). brace: neither gives way. push: the winner drives it home
 *  (seconds, shorter the stronger it is). even: this near in power nobody wins. after: what the winner has left to land. */
export const STREAM_DUEL = Object.freeze({ facing: -0.5, surge: 900, brace: 0.34, push: Object.freeze({ slow: 0.75, fast: 0.45, perPower: 0.003 }), even: 8, after: 0.3, next: 0.09 });
/** Fire against ice. edge: what a flame counts for on top of its power. left: how long it still burns once the ice is gone. */
export const MELT = Object.freeze({ edge: 25, left: 0.2 });
/** Water against the sun. brace: how long the jet holds where they met, a jet of `strong` power and more longer; push: how fast it is boiled away after that, down to its mouth. */
export const BOIL = Object.freeze({ strong: 140, brace: 0.24, weak: 0.06, push: 0.24 });
/** Water that meets ice. speed: how fast a jet turns to ice, back to whoever holds it (px/s), between so many seconds; stand: how
 *  long the ice hangs there and stops the ray that made it; edge: a jet this much stronger than a thrown icicle carries it off. */
export const FREEZE = Object.freeze({ speed: 1700, least: 0.1, most: 0.22, stand: 0.3, edge: 80 });
/** Lightning in a jet of water. speed: how fast it runs back along it (px/s), between so many seconds; numb: how long whoever holds the jet is stiff. */
export const CONDUCT = Object.freeze({ speed: 2400, least: 0.07, most: 0.14, numb: 0.25 });
/** Who threw leaves that burn gets this share of their energy and wait back: they did nothing. */
export const BURNT_GIVES_BACK = 0.6;
/** Online: a word about a move that is not here yet waits this long for it (seconds). */
const WORD_WAITS = 0.25;
/** Online: a jet that ran dry or was struck off this short a time ago still carries the lightning the other device has seen in it (its last drops are in the air). */
const STILL_WET = 0.3;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const movePower = (moveId) => pb324Move(moveId)?.power ?? 0;
export const streamOf = (moveId) => (moveId in WATER_STREAM ? 'water' : moveId in FIRE_STREAM ? 'fire' : moveId in ICE_STREAM ? 'ice' : moveId in SUN_STREAM ? 'sun' : null);
const hot = (stream) => ['fire', 'sun'].includes(streamOf(stream.moveId));
const electric = (moveId) => pb324Move(moveId)?.element === 'THUNDER';

/** Who wins, from the two moves alone. The cold side is called water here and below, also when it is ice. */
export function streamDuelResult(waterMove, fireMove) {
  if (streamOf(fireMove) === 'sun') return { winner: 'fire', push: BOIL.push, brace: movePower(waterMove) >= BOIL.strong ? BOIL.brace : BOIL.weak, stay: true };
  const diff = movePower(waterMove) - movePower(fireMove) - (streamOf(waterMove) === 'ice' ? MELT.edge : 0), { push, even } = STREAM_DUEL;
  return { winner: Math.abs(diff) <= even ? null : diff > 0 ? 'water' : 'fire', push: clamp(push.slow - Math.abs(diff) * push.perPower, push.fast, push.slow) };
}
/** `stay`: they hold where they met instead of running to the middle first. */
/** Where the head stands `t` seconds in: 0 = at the mouth of the water, 1 = at the mouth of the fire. Neither gets further than its own reach. */
export function streamDuelAt({ t, from, gap, winner, push, brace = STREAM_DUEL.brace, stay = false, waterReach = Infinity, fireReach = Infinity }) {
  const least = clamp(1 - fireReach / gap, 0, 1), most = clamp(waterReach / gap, 0, 1), middle = Math.max(least, Math.min(most, stay ? from : 0.5));
  const surge = Math.abs(middle - from) * gap / STREAM_DUEL.surge;
  if (t < surge) return { phase: 'SURGE', s: from + (middle - from) * (t / surge) };
  const held = t - surge;
  if (held < brace) return { phase: 'BRACE', s: middle };
  if (!winner) return { phase: 'OVER', s: middle };
  // It gives way slowly at first, then all at once.
  const q = Math.min(1, (held - brace) / push);
  return { phase: q < 1 ? 'PUSH' : 'OVER', s: middle + ((winner === 'water' ? most : least) - middle) * q ** 2.2 };
}

/** Shortest way between two stretches, and how far along the first it lies (0..1). */
export function segmentGap(ax, ay, bx, by, cx, cy, dx, dy) {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy;
  const a = ux * ux + uy * uy, b = ux * vx + uy * vy, c = vx * vx + vy * vy, d = ux * wx + uy * wy, e = vx * wx + vy * wy, den = a * c - b * b;
  let s = a < 1e-9 ? 0 : den < 1e-6 * a * c ? clamp(-d / a, 0, 1) : clamp((b * e - c * d) / den, 0, 1);
  let t = c < 1e-9 ? 0 : clamp((b * s + e) / c, 0, 1);
  if (a >= 1e-9) s = clamp((b * t - d) / a, 0, 1);
  if (c >= 1e-9) t = clamp((b * s + e) / c, 0, 1);
  return { gap: Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t), s, t };
}
/** Nearest two shots came to each other during the last step: fast ones do not jump through one another. */
export function sweptGap(p, q, dt) {
  const rx = p.x - q.x, ry = p.y - q.y, vx = (p.vx - q.vx) * dt, vy = (p.vy - q.vy) * dt, v2 = vx * vx + vy * vy;
  const back = v2 > 1e-9 ? clamp((rx * vx + ry * vy) / v2, 0, 1) : 0;
  return Math.hypot(rx - vx * back, ry - vy * back);
}

/** What the fight lends the reactions: its state and a few of its own functions. `net`: the line to the other device, if any. */
export function createMoveReactions({ state, dt, emit, chain, mouthOf, coverLimit, endBeam, cutOff, spawn = null, net = null }) {
  const stones = [], blown = new Set(), ices = [], dry = [], jets = [], words = [], runs = [], met = new Set(), casts = new Map(), ways = state.shows = new Map(), forced = new Map();
  let duel = null, nextDuel = 1;
  const waiting = (shot) => (shot.held ?? 0) > state.time;
  const shotsOf = (stream) => state.projectiles.filter((shot) => !shot.dead && shot.actionId === stream.actionId && shot.casterId === stream.casterId && shot.moveId === stream.moveId);
  const sideOf = (shot) => (shot.owner === 'player' ? 'player' : 'rival');
  const tipOf = (stream) => ({ x: stream.o.x + stream.dirX * stream.len, y: stream.o.y + stream.dirY * stream.len });
  const steam = (x, y, size, by) => { chain('STEAM', x, y); emit({ type: 'REACTION', kind: 'STEAM', x, y, size, ...by }); };

  const seatOf = (body, moveId) => `${body.team}:${body.speciesId}:${moveId}`;
  const wayAt = (moveId, count) => { const names = Object.keys(WAYS[moveId]); return names[showTurn(moveId, names.length, count)]; };
  /** A move with several ways is named one as it begins; the picture asks for it here (state.shows). */
  function begun(caster, moveId, actionId) {
    if (!WAYS[moveId]) return;
    const seat = seatOf(caster, moveId), count = casts.get(seat) ?? 0;
    casts.set(seat, count + 1);
    ways.set(actionId, forced.get(moveId) ?? wayAt(moveId, count));
    if (ways.size > 24) ways.delete(ways.keys().next().value);
  }
  /** Online: a cast told but not played here. The other device counts it, so the next one is shown the same way on both. */
  function missed(caster, moveId) { if (caster && WAYS[moveId]) { const seat = seatOf(caster, moveId); casts.set(seat, (casts.get(seat) ?? 0) + 1); } }
  /** It is seen to go straight across: only then can it touch what is on the way. */
  const crosses = (shot) => shot.isBasic || (WAYS[shot.moveId]?.[ways.get(shot.actionId)] ?? 1) === 1;
  const raises = (shot) => { const row = shot.isBasic ? null : PILLARS[shot.moveId]; return Boolean(row) && (!row.way || ways.get(shot.actionId) === row.way); };
  /** A shot has left: the first of a jet raises its column. */
  function launched(shot, caster) {
    const seconds = shot && !shot.isBasic ? WATER_STREAM[shot.moveId] ?? FIRE_STREAM[shot.moveId] ?? SUN_STREAM[shot.moveId]?.[ways.get(shot.actionId) ?? 'pour'] : 0, v = seconds ? Math.hypot(shot.vx, shot.vy) || 1 : 1;
    if (seconds) raise(shot, caster, seconds, { dirX: shot.vx / v, dirY: shot.vy / v, speed: v, width: shot.radius * 2, maxLen: shot.range || 420 });
  }
  /** A ray that is a place on the floor in the rules (pb-113): it stands from the caster to there until it strikes. */
  function placed(zone, caster) {
    const seconds = ICE_STREAM[zone.moveId];
    if (seconds) raise(zone, caster, seconds, { dirX: Math.cos(zone.angle), dirY: Math.sin(zone.angle), speed: 2400, width: 30, maxLen: zone.move.range });
  }
  function raise({ moveId, actionId }, caster, duration, shape) {
    if (jets.some((jet) => jet.actionId === actionId)) return;
    const jet = { jet: true, team: caster.team, casterId: caster.id, caster, moveId, actionId, ...shape, len: 0, t: 0, duration, who: caster.partnerId, duel: null, run: null, dead: false };
    jet.o = mouthOf(jet);
    jets.push(jet);
  }
  const zonesOf = (stream) => state.zones.filter((zone) => zone.actionId === stream.actionId && zone.caster === stream.casterId);

  // ---------------------------------------------------------------- water or ice against a stream of fire
  function hold(stream) {
    const { caster } = stream;
    return { playOut: caster.playOut ?? 0, followThrough: caster.followThrough ?? 0, recovery: caster.recovery ?? 0 };
  }
  const pairOf = (water, fire) => `${water.actionId}:${fire.actionId}`;
  function begin(water, fire, told = false) {
    const pair = pairOf(water, fire), gap = Math.hypot(fire.o.x - water.o.x, fire.o.y - water.o.y) || 1;
    // The later one meets the other right at its own mouth and pushes out from there.
    const from = water.t <= fire.t ? water.len / gap : 1 - fire.len / gap;
    met.add(pair); if (met.size > 16) met.delete(met.values().next().value);
    if (net && !told) say('D', water.actionId, fire.actionId);
    duel = { id: nextDuel++, t: 0, from: clamp(from, 0.02, 0.98), ...streamDuelResult(water.moveId, fire.moveId), melt: streamOf(water.moveId) === 'ice', sun: streamOf(fire.moveId) === 'sun', phase: 'SURGE', s: from, x: 0, y: 0, waterReach: water.maxLen, fireReach: fire.maxLen, water, fire, waterHold: hold(water), fireHold: hold(fire) };
    water.duel = fire.duel = duel;
    state.duel = duel;
    place();
    for (const stream of [water, fire]) if (stream.jet) for (const zone of zonesOf(stream)) zone.held = true;
    chain('STEAM', duel.x, duel.y);
    emit({ type: 'REACTION', kind: 'DUEL_START', duelId: duel.id, melt: duel.melt, sun: duel.sun, x: duel.x, y: duel.y, water: water.actionId, fire: fire.actionId, waterMove: water.moveId, fireMove: fire.moveId, waterCaster: water.casterId, fireCaster: fire.casterId });
  }
  function place() {
    const { water, fire } = duel;
    water.o = mouthOf(water); fire.o = mouthOf(fire);
    duel.gap = Math.hypot(fire.o.x - water.o.x, fire.o.y - water.o.y);
    const at = streamDuelAt(duel);
    duel.phase = at.phase; duel.s = at.s;
    duel.x = water.o.x + (fire.o.x - water.o.x) * at.s; duel.y = water.o.y + (fire.o.y - water.o.y) * at.s;
    water.len = duel.gap * at.s; fire.len = duel.gap * (1 - at.s);
    // What the jet throws stops at the head; the rest of the volley comes up behind it.
    for (const stream of [water, fire]) if (stream.jet) for (const shot of shotsOf(stream)) {
      const along = (shot.x - stream.o.x) * stream.dirX + (shot.y - stream.o.y) * stream.dirY;
      if (!waiting(shot) && along + Math.hypot(shot.vx, shot.vy) * dt < stream.len - shot.radius) continue; // its rim must not reach the foe past the head
      shot.held = Infinity; shot.x = duel.x; shot.y = duel.y;
    }
  }
  /** One side can no longer keep its stream up: it was struck, put out, has left, or is at something else already.
   *  (A held flame burns on through a stagger, as it does without a jet against it.) */
  const broken = ({ dead, jet, caster, who }) => dead || cutOff(caster) || Boolean(jet && ((caster.hitstun ?? 0) > 0 || caster.partnerId !== who));
  const movedOn = ({ caster, actionId }) => Boolean(caster.cast && caster.cast.actionId !== actionId) || Boolean(caster.lunge) || Boolean(caster.action && caster.action.id !== actionId);
  const faltered = (stream) => broken(stream) || movedOn(stream);
  function drop(stream) {
    if (stream.jet) {
      stream.dead = true;
      for (const shot of shotsOf(stream)) shot.dead = true;
      if (stream.moveId in ICE_STREAM) state.zones = state.zones.filter((zone) => !zonesOf(stream).includes(zone));
      if (stream.caster.burstShots?.extra?.actionId === stream.actionId) stream.caster.burstShots = null;
    } else if (!stream.dead) endBeam(stream, 'OVERPOWERED');
  }
  function finish(winner) {
    const { water, fire, x, y, id, melt, sun } = duel, won = winner === 'water' ? water : winner === 'fire' ? fire : null;
    for (const stream of [water, fire]) {
      const own = stream === water ? duel.waterHold : duel.fireHold, { caster } = stream;
      stream.duel = null;
      if (stream === won) {
        caster.playOut = Math.max(own.playOut, STREAM_DUEL.after); caster.followThrough = own.followThrough; caster.recovery = Math.max(own.recovery, STREAM_DUEL.after);
        stream.duration = melt && !sun && stream === fire ? stream.t + MELT.left : Math.max(stream.duration, stream.t + STREAM_DUEL.after);
        if (stream.jet) for (const zone of zonesOf(stream)) zone.held = false;
        if (stream.jet) shotsOf(stream).filter((shot) => shot.held).forEach((shot, i) => { shot.held = i ? state.time + i * STREAM_DUEL.next : 0; });
      } else {
        drop(stream);
        if (caster.hp > 0) { caster.playOut = caster.followThrough = 0; caster.recovery = Math.min(own.recovery, 0.2); } // beaten: its feet are free at once
      }
    }
    duel = null; state.duel = null;
    emit({ type: 'REACTION', kind: 'DUEL_END', duelId: id, melt, sun, x, y, mouth: { x: water.o.x, y: water.o.y }, winner, winnerTeam: won?.team ?? null, water: water.actionId, fire: fire.actionId, waterCaster: water.casterId, fireCaster: fire.casterId });
  }
  function stepDuel() {
    const { water, fire } = duel, wet = broken(water), hot = broken(fire);
    if (wet || hot) { finish(wet && hot ? null : wet ? 'fire' : 'water'); return; }
    // Nobody can start another move while it pushes: on the other device the push is already over, and it ended as it must.
    if (movedOn(water) || movedOn(fire)) { finish(duel.winner); return; }
    duel.t += dt;
    for (const [stream, own] of [[water, duel.waterHold], [fire, duel.fireHold]]) Object.assign(stream.caster, { playOut: Math.max(own.playOut, dt * 2), followThrough: own.followThrough, recovery: Math.max(own.recovery, dt * 2) });
    // The bodies hold the pose they shoot with: the clock of the action stands still with the stream.
    for (const { caster, actionId } of [water, fire]) if (caster.action?.id === actionId && caster.action.releasedAt != null) caster.action.releasedAt += dt;
    place();
    if (duel.phase === 'OVER') finish(duel.winner);
  }
  const cold = (stream) => ['water', 'ice'].includes(streamOf(stream.moveId));
  /** Two held beams that melt or burn each other are no ordinary clash of beams. */
  const melts = (a, b) => (streamOf(a.moveId) === 'ice' && streamOf(b.moveId) === 'fire') || (streamOf(b.moveId) === 'ice' && streamOf(a.moveId) === 'fire');
  /** Online the other player's stream started earlier on its own screen: it must still be there when our word arrives. */
  const spent = (stream) => Boolean(net && stream.caster.remote && stream.t + net.trip() + 0.05 >= stream.duration);
  /** These two would push at each other if they touched. */
  const wouldPush = (water, fire) => fire.team !== water.team && !fire.clash && !water.clash && !water.run && cold(water) && hot(fire) && !water.dead && !fire.dead
    && !faltered(water) && !faltered(fire) && !spent(water) && !spent(fire) && !met.has(pairOf(water, fire)) && water.dirX * fire.dirX + water.dirY * fire.dirY <= STREAM_DUEL.facing;
  function findDuel(streams) {
    for (const water of streams) {
      if (!cold(water)) continue;
      for (const fire of streams) {
        if (!wouldPush(water, fire)) continue;
        const w = tipOf(water), f = tipOf(fire), reach = Math.min(water.width, 48) / 2 + fire.width / 2;
        if (segmentGap(water.o.x, water.o.y, w.x, w.y, fire.o.x, fire.o.y, f.x, f.y).gap > reach) continue;
        begin(water, fire);
        return;
      }
    }
  }

  // ---------------------------------------------------------------- loose shots and leaves
  const before = (shot) => [shot.x - shot.vx * dt, shot.y - shot.vy * dt];
  function meets(stream, shot) {
    const tip = tipOf(stream), at = segmentGap(stream.o.x, stream.o.y, tip.x, tip.y, ...before(shot), shot.x, shot.y);
    return at.gap <= stream.width / 2 + shot.radius * 0.6 ? { along: at.s * stream.len, x: stream.o.x + stream.dirX * at.s * stream.len, y: stream.o.y + stream.dirY * at.s * stream.len } : null;
  }
  /** A thrown drop, icicle or flame against a standing stream of the other kind. */
  function quench(stream, shot, at, told = false) {
    if (net && !told && !shot.isBasic) say('S', shot.actionId, stream.actionId, shot.burstIndex ?? 0);
    if (kindOf(stream) === 'ice' && shot.arenaElement === 'water') { chill(shot, at, stream.moveId); return; }
    const icy = shot.arenaElement === 'frost' || kindOf(stream) === 'ice', edge = icy ? (fiery(shot) ? MELT.edge : -MELT.edge) : 0;
    shot.dead = true;
    if (!shot.isBasic && movePower(shot.moveId) + edge > movePower(stream.moveId) + STREAM_DUEL.even) drop(stream); // too much for it: both are gone
    else if (!shot.isBasic && !stream.jet) stream.len = Math.min(stream.len, Math.max(24, at.along)); // the flame is beaten back and has to grow again
    steam(at.x, at.y, shot.isBasic ? 0.6 : 1, { moveId: shot.moveId, by: stream.moveId, melt: icy });
  }
  const fiery = (shot) => shot.arenaElement === 'fire' || (!shot.isBasic && shot.moveId in FIRE_STREAM);
  const kindOf = (stream) => streamOf(stream.moveId) ?? { fire: 'fire', frost: 'ice' }[stream.arenaElement] ?? null;
  const whirl = (shot) => ['STORM', 'PETALS'].includes(LEAVES[shot?.moveId]);
  function burn(shot, by, basic, told = false) {
    if (net && !told) say('L', shot.actionId, null, shot.burstIndex ?? 0, by, basic ? 1 : 0);
    const kind = LEAVES[shot.moveId], whole = wipe(shot, basic);
    emit({ type: 'REACTION', kind: 'LEAF_BURN', leaf: kind, whole, x: shot.x, y: shot.y, vx: shot.vx, vy: shot.vy, moveId: shot.moveId, actionId: shot.actionId, casterId: shot.casterId, shotId: shot.id, burstIndex: shot.burstIndex ?? 0, by });
  }
  /** Something light is gone in the air, a whirl of it all at once (true); its thrower gets a share of the cost back. */
  function wipe(shot, basic = false) {
    const whole = !basic && whirl(shot);
    const gone = whole ? state.projectiles.filter((other) => !other.dead && other.actionId === shot.actionId) : [shot];
    for (const leaf of gone) leaf.dead = true;
    const thrower = [state.player, ...state.rivals].find((body) => body.id === shot.casterId), { cooldown = 0, energy = 0 } = pb324Move(shot.moveId) ?? {};
    if (thrower?.hp > 0) {
      const count = shot.burstCount ?? 1, share = BURNT_GIVES_BACK * (whole ? count - (shot.burstIndex ?? 0) : 1) / count; // what has struck already is not given back
      if (thrower.cooldowns?.[shot.moveId] > 0) thrower.cooldowns[shot.moveId] = Math.max(0.3, thrower.cooldowns[shot.moveId] - cooldown * share);
      thrower.energy = Math.min(100, thrower.energy + energy * share);
      if (whole) { // nothing left to throw: its feet are free at once
        if (thrower.burstShots?.extra?.actionId === shot.actionId) thrower.burstShots = null;
        thrower.playOut = thrower.followThrough = 0; thrower.recovery = Math.min(thrower.recovery ?? 0, 0.2);
      }
    }
    return whole;
  }

  // ---------------------------------------------------------------- water that turns to ice
  const freezes = (moveId) => moveId in ICE_STREAM || ICE_BOLTS.includes(moveId);
  /** Thrown water is a lump of ice in the air: it drops and breaks. */
  function chill(shot, { x, y }, by) {
    shot.dead = true;
    emit({ type: 'REACTION', kind: 'FROZEN', x, y, vx: shot.vx, vy: shot.vy, size: shot.isBasic ? 0.6 : clamp(shot.radius / 22, 0.9, 1.5), moveId: shot.moveId, actionId: shot.actionId, by });
  }
  /** A jet turns to ice from where the ray met it back to its mouth. The ice hangs there a moment and is in the way of the ray. */
  function freeze(jet, ice, along, told = false) {
    const pair = pairOf(jet, ice), shot = 'vx' in ice ? ice : null;
    met.add(pair); if (met.size > 16) met.delete(met.values().next().value);
    if (net && !told) say('F', ice.actionId, jet.actionId, shot ? shot.burstIndex ?? 0 : 0, ice.moveId);
    const x = jet.o.x + jet.dirX * along, y = jet.o.y + jet.dirY * along;
    if (shot && movePower(jet.moveId) - movePower(ice.moveId) > FREEZE.edge) { shot.dead = true; emit({ type: 'REACTION', kind: 'FROZEN', x, y, vx: jet.dirX * 300, vy: jet.dirY * 300, size: 0.6, swept: true, moveId: ice.moveId, actionId: ice.actionId, by: jet.moveId }); return; }
    const seconds = clamp(along / FREEZE.speed, FREEZE.least, FREEZE.most);
    jet.run = { t: 0, along, seconds, frost: true }; jet.len = along;
    runs.push(jet);
    for (const drop of shotsOf(jet)) drop.dead = true;
    if (jet.caster.burstShots?.extra?.actionId === jet.actionId) jet.caster.burstShots = null;
    ices.push({ team: jet.team, ax: jet.o.x, ay: jet.o.y, bx: x, by: y, until: state.time + seconds + FREEZE.stand });
    if (shot) shot.dead = true; else if (ice.jet) drop(ice); // a held beam stands against the ice and goes on when it breaks
    emit({ type: 'REACTION', kind: 'FREEZE', x, y, seconds, stand: FREEZE.stand, moveId: ice.moveId, actionId: ice.actionId ?? null, water: jet.actionId, waterMove: jet.moveId, waterCaster: jet.casterId, along, angle: Math.atan2(-jet.dirY, -jet.dirX) });
  }
  function findFreeze(streams) {
    for (const jet of jets) {
      if (jet.dead || jet.duel || jet.run || streamOf(jet.moveId) !== 'water' || faltered(jet) || spent(jet)) continue;
      const ray = streams.find((one) => one.team !== jet.team && !one.dead && !one.clash && !one.duel && streamOf(one.moveId) === 'ice' && !met.has(pairOf(jet, one)));
      if (ray) {
        const j = tipOf(jet), b = tipOf(ray), at = segmentGap(jet.o.x, jet.o.y, j.x, j.y, ray.o.x, ray.o.y, b.x, b.y);
        const wide = (Math.min(jet.width, 48) + ray.width) / 2;
        if (at.gap <= wide) {
          // Head on, the two run through each other: halfway between their tips.
          const back = (b.x - jet.o.x) * jet.dirX + (b.y - jet.o.y) * jet.dirY, level = Math.abs((b.x - jet.o.x) * jet.dirY - (b.y - jet.o.y) * jet.dirX) <= wide && jet.dirX * ray.dirX + jet.dirY * ray.dirY < -0.5;
          freeze(jet, ray, level ? clamp((Math.max(24, back) + jet.len) / 2, 24, jet.len) : at.s * jet.len); continue;
        }
      }
      for (const shot of state.projectiles) {
        if (shot.dead || shot.isBasic || waiting(shot) || sideOf(shot) === jet.team || !ICE_BOLTS.includes(shot.moveId) || met.has(pairOf(jet, shot))) continue;
        const at = meets(jet, shot);
        if (at) { freeze(jet, shot, at.along); break; }
      }
    }
    // An icicle against thrown water: neither gets on.
    for (const shot of state.projectiles) {
      if (shot.dead || shot.isBasic || waiting(shot) || !ICE_BOLTS.includes(shot.moveId)) continue;
      const water = state.projectiles.find((one) => !one.dead && !waiting(one) && one.owner !== shot.owner && one.arenaElement === 'water' && crosses(one) && !(one.moveId in WATER_STREAM && !one.isBasic) && sweptGap(shot, one, dt) <= shot.radius + one.radius);
      if (!water) continue;
      if (net && !water.isBasic) say('F', shot.actionId, water.actionId, water.burstIndex ?? 0, shot.moveId);
      if (!water.isBasic) shot.dead = true; // a plain shot does not stop it
      chill(water, water, shot.moveId);
    }
  }

  // ---------------------------------------------------------------- steel that lightning jumps to
  const steel = (shot) => !shot.isBasic && STEEL.includes(shot.moveId);
  /** The bolt is in the steel now: it flies on, and whoever it hits is numbed as well. */
  function electrify(shot, bolt, told = false) {
    if (net && !told) say('M', bolt.actionId, shot.actionId, shot.burstIndex ?? 0, bolt.moveId);
    shot.live = true;
    if ('vx' in bolt) bolt.dead = true;
    emit({ type: 'REACTION', kind: 'CHARGED', x: shot.x, y: shot.y, shotId: shot.id, moveId: shot.moveId, actionId: shot.actionId, bolt: bolt.actionId, boltMove: bolt.moveId, radius: shot.radius });
  }
  function findSteel(streams) {
    for (const shot of state.projectiles) {
      if (shot.dead || shot.live != null || shot.hits?.size || waiting(shot) || !steel(shot)) continue;
      const beam = streams.find((one) => !one.jet && one.team !== sideOf(shot) && !one.clash && electric(one.moveId) && meets(one, shot));
      const bolt = beam ?? state.projectiles.find((one) => !one.dead && !one.isBasic && !waiting(one) && one.owner !== shot.owner && electric(one.moveId) && crosses(one) && sweptGap(shot, one, dt) <= shot.radius + one.radius);
      if (bolt) electrify(shot, bolt);
    }
  }
  /** A shot has hurt this body: what was in the steel goes into it. */
  function struck(shot, body) {
    if (!shot.live || !(body.hp > 0)) return;
    shot.live = false;
    if (!body.remote) body.hitstun = Math.max(body.hitstun ?? 0, CONDUCT.numb); // online each device says it of its own fighter
    emit({ type: 'REACTION', kind: 'NUMB', x: body.x, y: body.y, targetId: body.id, seconds: CONDUCT.numb });
  }

  // ---------------------------------------------------------------- lightning in a jet of water
  /** `bolt`: the shot or the held beam that touched the jet, `along` px from its mouth. */
  function conduct(jet, bolt, along, told = false) {
    const shot = 'vx' in bolt ? bolt : null, pair = pairOf(jet, bolt);
    met.add(pair); if (met.size > 16) met.delete(met.values().next().value);
    if (net && !told) say('Z', bolt.actionId, jet.actionId, shot ? shot.burstIndex ?? 0 : 0, bolt.moveId);
    jet.run = { t: 0, along, seconds: clamp(along / CONDUCT.speed, CONDUCT.least, CONDUCT.most), shot };
    runs.push(jet);
    if (shot) shot.held = Infinity; // it goes on inside the water
    const x = jet.o.x + jet.dirX * along, y = jet.o.y + jet.dirY * along;
    emit({ type: 'REACTION', kind: 'CONDUCT', x, y, seconds: jet.run.seconds, moveId: bolt.moveId, actionId: bolt.actionId, water: jet.actionId, waterMove: jet.moveId, waterCaster: jet.casterId, angle: Math.atan2(-jet.dirY, -jet.dirX) });
  }
  function stepRun(jet) {
    const { run, caster } = jet, { shot } = run, v = shot ? Math.hypot(shot.vx, shot.vy) || 1 : 1;
    const gone = jet.dead || cutOff(caster) || caster.partnerId !== jet.who || movedOn(jet); // a blow meanwhile does not stop it: it is in the water already
    run.t += dt;
    if (!gone && run.t < run.seconds) return true;
    jet.run = null;
    if (shot && !shot.dead) {
      // Out of the water at the one who holds the jet. Nobody left to run to: it is lost in the water.
      shot.held = 0;
      if (gone) shot.dead = true; else { const at = mouthOf(jet), off = v * dt; Object.assign(shot, { x: at.x + jet.dirX * off, y: at.y + jet.dirY * off, vx: -jet.dirX * v, vy: -jet.dirY * v, travelled: 0 }); }
    }
    if (gone) return false;
    jet.dead = true;
    const frost = run.frost;
    if (caster.burstShots?.extra?.actionId === jet.actionId) caster.burstShots = null; // what has left flies on, the rest stays in
    caster.playOut = caster.followThrough = 0; caster.recovery = Math.min(caster.recovery ?? 0, 0.2);
    // Online each player's own device says what happens to its own fighter.
    const safe = caster.remote || (caster.invulnerable ?? 0) > 0 || (caster.dashGrace ?? 0) > 0;
    if (!safe && !frost) { caster.hitstun = Math.max(caster.hitstun ?? 0, CONDUCT.numb); caster.vx = caster.vy = 0; }
    if (!frost) emit({ type: 'REACTION', kind: 'NUMB', x: caster.x, y: caster.y, targetId: caster.id, seconds: CONDUCT.numb, water: jet.actionId });
    return false;
  }
  function findConduct(streams) {
    for (const jet of jets) {
      if (jet.dead || jet.duel || jet.run || streamOf(jet.moveId) !== 'water' || faltered(jet) || spent(jet)) continue;
      const free = (bolt) => electric(bolt.moveId) && crosses(bolt) && !met.has(pairOf(jet, bolt));
      const beam = streams.find((one) => !one.jet && one.team !== jet.team && !one.dead && !one.clash && free(one));
      if (beam) {
        const j = tipOf(jet), b = tipOf(beam), at = segmentGap(jet.o.x, jet.o.y, j.x, j.y, beam.o.x, beam.o.y, b.x, b.y);
        if (at.gap <= (Math.min(jet.width, 48) + beam.width) / 2) { conduct(jet, beam, at.s * jet.len); continue; }
      }
      for (const shot of state.projectiles) {
        if (shot.dead || shot.isBasic || waiting(shot) || sideOf(shot) === jet.team || !free(shot)) continue;
        const at = meets(jet, shot);
        if (at) { conduct(jet, shot, at.along); break; }
      }
    }
  }

  // ---------------------------------------------------------------- lightning against standing stone
  const charged = (shot) => crosses(shot) && (shot.isBasic ? shot.arenaElement === 'storm' : electric(shot.moveId));
  function stepStones() {
    for (let i = stones.length - 1; i >= 0; i--) if (stones[i].until <= state.time) stones.splice(i, 1);
    for (const shot of state.projectiles) {
      if (shot.dead || !raises(shot)) continue;
      const last = stones.findLast((stone) => stone.shotId === shot.id);
      if (!last || Math.hypot(shot.x - last.x, shot.y - last.y) >= STONE.gap) stones.push({ x: shot.x, y: shot.y, shotId: shot.id, moveId: shot.moveId, actionId: shot.actionId, team: sideOf(shot), until: state.time + PILLARS[shot.moveId].stand });
    }
  }
  /** The first stone of the other side that a line of this width comes to: where its near face is, or null. */
  function stoneOn(team, ax, ay, bx, by, width = 0) {
    const long = Math.hypot(bx - ax, by - ay); let best = null;
    const face = (stone, radius) => {
      const { x, y, moveId, actionId } = stone;
      const at = segmentGap(ax, ay, bx, by, x, y, x, y), wide = radius + width / 2;
      if (at.gap > wide) return;
      const d = Math.max(0, at.s * long - Math.sqrt(Math.max(0, radius * radius - at.gap * at.gap)));
      if (!best || d < best.d) best = { d, moveId, actionId, stone, x: ax + (long ? (bx - ax) / long * d : 0), y: ay + (long ? (by - ay) / long * d : 0) };
    };
    for (const stone of stones) if (stone.team !== team) face(stone, STONE.radius);
    for (const { team: side, cast, x, y, hp } of [state.player, ...state.rivals]) {
      if (side === team || !(hp > 0) || !cast || !PILLARS[cast.moveId]?.ring || blown.has(cast.actionId)) continue;
      const q = cast.t / (cast.windup || 1);
      if (q >= STONE.up[0] && q <= STONE.up[1] && Math.hypot(x - ax, y - ay) > STONE.ring) face({ x, y, moveId: cast.moveId, actionId: cast.actionId, ring: true }, STONE.ring); // who is inside the ring already is not kept out
    }
    return best;
  }
  function ground(bolt, stone, more = {}) {
    emit({ type: 'REACTION', kind: 'GROUNDED', x: stone.x, y: stone.y, moveId: bolt.moveId, actionId: bolt.actionId, casterId: bolt.casterId, rock: stone.moveId, basic: Boolean(bolt.isBasic), angle: Math.atan2(bolt.vy ?? bolt.dirY ?? 0, bolt.vx ?? bolt.dirX ?? 0), ...more });
  }
  /** The light has come to a stone: the whole row flies apart. */
  function shatter(bolt, { x, y, moveId, actionId, stone }, told = false) {
    const broken = stone.ring ? [] : stones.filter((one) => one.actionId === actionId);
    if (net && !told && !stone.ring) say('B', bolt.actionId, actionId, bolt.burstIndex ?? 0);
    if (stone.ring) { blown.add(actionId); if (blown.size > 8) blown.delete(blown.values().next().value); }
    else {
      for (const one of broken) stones.splice(stones.indexOf(one), 1);
      // Nothing of that move is left: neither what is on its way nor what was still to rise.
      for (const shot of state.projectiles) if (shot.actionId === actionId && sideOf(shot) !== (bolt.team ?? sideOf(bolt))) shot.dead = true;
      for (const body of [state.player, ...state.rivals]) if (body.burstShots?.extra?.actionId === actionId) body.burstShots = null;
    }
    const places = stone.ring ? Array.from({ length: 6 }, (_, i) => [stone.x + Math.cos(i * Math.PI / 3 + 0.25) * STONE.ring, stone.y + Math.sin(i * Math.PI / 3 + 0.25) * STONE.ring * 0.45]) : broken.slice(-6).map((one) => [one.x, one.y]);
    emit({ type: 'REACTION', kind: 'SHATTER', x, y, ring: Boolean(stone.ring), stones: places, moveId: bolt.moveId, actionId: bolt.actionId, rock: moveId, rockAction: actionId, angle: Math.atan2(bolt.vy ?? bolt.dirY ?? 0, bolt.vx ?? bolt.dirX ?? 0) });
  }
  const cannon = (shot) => !shot.isBasic && CANNONS.includes(shot.moveId);
  function findStones(streams) {
    for (const shot of state.projectiles) {
      if (shot.dead || waiting(shot) || !cannon(shot)) continue;
      for (let hit = null; (hit = stoneOn(sideOf(shot), ...before(shot), shot.x, shot.y, shot.radius));) shatter(shot, hit);
    }
    for (const beam of streams) {
      if (beam.jet || beam.dead || beam.clash || !cannon(beam)) continue;
      for (let hit = null; (hit = stoneOn(beam.team, beam.o.x, beam.o.y, beam.o.x + beam.dirX * beam.len, beam.o.y + beam.dirY * beam.len, beam.width / 2));) shatter(beam, hit);
    }
    for (const shot of state.projectiles) {
      if (shot.dead || waiting(shot) || !charged(shot)) continue;
      const stone = stoneOn(sideOf(shot), ...before(shot), shot.x, shot.y, shot.radius);
      if (!stone) continue;
      if (net && !shot.isBasic) say('R', shot.actionId, stone.actionId, shot.burstIndex ?? 0);
      shot.dead = true;
      ground(shot, stone);
    }
    for (const beam of streams) {
      if (beam.jet || beam.dead || beam.clash || !electric(beam.moveId) || (beam.struckStone ?? 0) > state.time) continue;
      const tip = beam.len + 8, stone = stoneOn(beam.team, beam.o.x, beam.o.y, beam.o.x + beam.dirX * tip, beam.o.y + beam.dirY * tip, beam.width / 2);
      if (!stone) continue;
      ground(beam, stone, { held: beam.struckStone != null });
      beam.struckStone = state.time + STONE.again;
    }
  }
  /** How far a beam gets: lightning up to a stone, ice up to the water it has just frozen. */
  function stoneLimit(o, beam, len) {
    if (streamOf(beam.moveId) === 'ice') for (const ice of ices) {
      if (ice.team === beam.team) continue;
      const near = 24 + beam.width / 2, at = segmentGap(o.x, o.y, o.x + beam.dirX * len, o.y + beam.dirY * len, ice.ax, ice.ay, ice.bx, ice.by);
      if (at.gap > near) continue;
      // Head on, the two lie along one line: what counts is the nearer end of the ice.
      const ends = [[ice.ax, ice.ay], [ice.bx, ice.by]].filter(([x, y]) => Math.abs((x - o.x) * beam.dirY - (y - o.y) * beam.dirX) <= near).map(([x, y]) => (x - o.x) * beam.dirX + (y - o.y) * beam.dirY);
      len = Math.min(len, Math.max(20, Math.min(at.s * len, ...ends)));
    }
    if (!electric(beam.moveId)) return len;
    return Math.min(len, stoneOn(beam.team, o.x, o.y, o.x + beam.dirX * len, o.y + beam.dirY * len, beam.width / 2)?.d ?? len);
  }
  /** Lightning that leaves the body and is at the foe at once: does stone stand between them? */
  function shielded(caster, target, bolt) {
    const stone = stoneOn(caster.team, caster.x, caster.y, target.x, target.y);
    if (stone) ground({ ...bolt, casterId: caster.id, dirX: target.x - caster.x, dirY: target.y - caster.y }, stone, { from: caster.id });
    return Boolean(stone);
  }
  /** These two pass each other: one comes from above or runs below the floor, or stone meets lightning or a cannon (which is settled here, not by weight). */
  const boils = (a, b) => !a.isBasic && a.moveId in SUN_STREAM && ['water', 'frost'].includes(b.arenaElement);
  const apart = (a, b) => !crosses(a) || !crosses(b) || boils(a, b) || boils(b, a) || (steel(a) && !b.isBasic && electric(b.moveId)) || (steel(b) && !a.isBasic && electric(a.moveId)) || (raises(a) && (charged(b) || cannon(b))) || (raises(b) && (charged(a) || cannon(a))) || air.mine(a, b);

  const air = createAirReactions({ state, dt, emit, sideOf, waiting, crosses, meets, sweptGap, segmentGap, fiery, streamOf, movePower, leaves: LEAVES, wipe, drop, faltered, cutOff, net, spawn, say: (...word) => say(...word) });

  // ---------------------------------------------------------------- the word between two devices
  /** Both count the same casts, each side its own: [side, number], where side 0 is the one who speaks. */
  function say(kind, first, second, ...rest) {
    const one = net.casts.nameOf(first), two = second == null ? [0, 0] : net.casts.nameOf(second);
    if (one && two) net.tell('m', kind, ...one, ...two, ...rest);
  }
  const listed = (value) => [0, 1].includes(value);
  function heard([, kind, side, n, side2, n2, index, by, basic]) {
    if (!net || !['D', 'S', 'L', 'Z', 'R', 'B', 'F', 'M', ...AIR_WORDS].includes(kind) || !listed(side) || !listed(side2) || ![n, n2].every(Number.isInteger) || words.length > 32) return;
    words.push({ kind, first: [1 - side, n], second: [1 - side2, n2], index: Number.isInteger(index) ? index : 0, by: typeof by === 'string' && pb324Move(by) ? by : null, basic: basic === 1, until: state.time + WORD_WAITS });
  }
  /** Shows what the other device saw meet; false while one of the two is not here yet. */
  function follow(word, streams) {
    const first = net.casts.actionOf(...word.first), second = net.casts.actionOf(...word.second);
    if (first == null) return false;
    if (AIR_WORDS.includes(word.kind)) return air.follow(word, first, second, streams);
    const stream = (actionId) => streams.find((one) => one.actionId === actionId && !one.dead);
    if (word.kind === 'D') {
      if (met.has(`${first}:${second}`)) return true;
      const water = stream(first), fire = stream(second);
      if (!water || !fire || duel || fire.clash || water.clash || water.run || !cold(water) || !hot(fire) || water.team === fire.team || faltered(water) || faltered(fire)) return false;
      begin(water, fire, true);
      return true;
    }
    if (word.kind === 'Z') {
      const jet = stream(second) ?? dry.find((one) => one.actionId === second), beam = stream(first), shot = state.projectiles.find((one) => !one.dead && !one.isBasic && !waiting(one) && one.actionId === first && (one.burstIndex ?? 0) === word.index);
      if (jet && met.has(pairOf(jet, { actionId: first }))) return true;
      if (!jet?.jet || jet.duel || jet.run || streamOf(jet.moveId) !== 'water' || cutOff(jet.caster) || jet.caster.partnerId !== jet.who || movedOn(jet)) return false;
      // The bolt may have struck here before the word came: then it is only seen to run along the water. One that has not left yet is waited for.
      const coming = !shot && !beam && [state.player, ...state.rivals].some((body) => body.cast?.actionId === first);
      if (coming) { word.until = Math.max(word.until, state.time + 0.1); word.missed = 0; return false; }
      word.missed = (word.missed ?? 0) + 1;
      const bolt = shot ?? beam ?? (word.by && word.missed > 3 ? { moveId: word.by, actionId: first, team: word.first[0] ? 'rival' : 'player' } : null);
      if (!bolt || !electric(bolt.moveId) || (shot ? sideOf(shot) : bolt.team) === jet.team) return false;
      jet.dead = false;
      conduct(jet, bolt, shot ? clamp((shot.x - jet.o.x) * jet.dirX + (shot.y - jet.o.y) * jet.dirY, 0, jet.len) : jet.len, true);
      return true;
    }
    if (word.kind === 'B') {
      const stone = stones.findLast((one) => one.actionId === second), light = stream(first) ?? state.projectiles.find((one) => !one.dead && one.actionId === first && (one.burstIndex ?? 0) === word.index);
      if (!stone || !light || !cannon(light)) return false;
      shatter(light, { ...stone, stone }, true);
      return true;
    }
    if (word.kind === 'F') {
      const jet = stream(second) ?? dry.find((one) => one.actionId === second), water = jet ? null : state.projectiles.find((one) => !one.dead && !one.isBasic && one.actionId === second && (one.burstIndex ?? 0) === word.index);
      if (!word.by || !freezes(word.by)) return true;
      const ice = stream(first) ?? state.projectiles.find((one) => !one.dead && !one.isBasic && one.actionId === first) ?? { moveId: word.by, actionId: first, team: word.first[0] ? 'rival' : 'player' };
      if (water && water.arenaElement === 'water' && sideOf(water) !== (ice.team ?? sideOf(ice))) { if ('vx' in ice) ice.dead = true; chill(water, water, word.by); return true; }
      if (jet && met.has(pairOf(jet, { actionId: first }))) return true;
      if (!jet?.jet || jet.duel || jet.run || streamOf(jet.moveId) !== 'water' || (ice.team ?? sideOf(ice)) === jet.team || cutOff(jet.caster) || jet.caster.partnerId !== jet.who || movedOn(jet)) return false;
      jet.dead = false;
      freeze(jet, ice, 'vx' in ice ? clamp((ice.x - jet.o.x) * jet.dirX + (ice.y - jet.o.y) * jet.dirY, 24, Math.max(24, jet.len)) : Math.max(24, jet.len), true);
      return true;
    }
    if (word.kind === 'M') {
      const shot = state.projectiles.find((one) => !one.dead && !one.isBasic && one.actionId === second && (one.burstIndex ?? 0) === word.index), bolt = stream(first) ?? state.projectiles.find((one) => !one.dead && !one.isBasic && one.actionId === first);
      if (!shot || shot.live != null || shot.hits?.size) return Boolean(shot);
      if (!steel(shot) || !word.by || !electric(word.by)) return true;
      electrify(shot, bolt ?? { moveId: word.by, actionId: first }, true);
      return true;
    }
    const flying = state.projectiles.filter((one) => !one.dead && !one.isBasic && one.actionId === first);
    const shot = flying.find((one) => (one.burstIndex ?? 0) === word.index) ?? (whirl(flying[0]) ? flying[0] : null);
    if (!shot) return false;
    if (word.kind === 'R') {
      if (!electric(shot.moveId)) return true;
      shot.dead = true;
      ground(shot, { x: shot.x, y: shot.y, moveId: stones.find((stone) => stone.actionId === second)?.moveId ?? null });
      return true;
    }
    if (word.kind === 'L') { if (LEAVES[shot.moveId]) burn(shot, word.by, word.basic, true); return true; }
    const against = stream(second);
    if (against && against.team !== sideOf(shot)) quench(against, shot, { along: against.len, x: shot.x, y: shot.y }, true);
    return Boolean(against);
  }

  const burning = (stream) => streamOf(stream.moveId) === 'fire' || stream.arenaElement === 'fire';
  /** A computer player does not throw leaves at someone who is breathing fire or about to: it waits for the flame to end. */
  const wasted = (body, foe, moveId) => moveId in LEAVES && Boolean(foe) && (!WAYS[moveId] || WAYS[moveId][forced.get(moveId) ?? wayAt(moveId, casts.get(seatOf(body, moveId)) ?? 0)] === 1) && ((foe.cast && streamOf(foe.cast.moveId) === 'fire')
    || [...jets, ...state.beams].some((stream) => !stream.dead && stream.casterId === foe.id && burning(stream)));

  return {
    begun, missed, launched, placed, waiting, heard, wasted, melts, apart, stoneLimit, shielded, crosses, struck,
    /** Every jet and held beam that stands now. For other rules about what meets in the air. */
    streams: () => [...jets, ...state.beams.filter((beam) => beam.o)].filter((stream) => !stream.dead),
    /** Review and tests: every later cast of this move is shown this way. */
    showAs: (moveId, name) => { forced.set(moveId, name); },
    /** The meeting of these two shots is a reaction: it is judged by where they came past each other, not where they ended. */
    gapOf: (a, b) => {
      const wet = (p) => p.arenaElement === 'water' || p.arenaElement === 'frost';
      return (wet(a) && fiery(b)) || (wet(b) && fiery(a)) ? sweptGap(a, b, dt) : Math.hypot(a.x - b.x, a.y - b.y);
    },
    clear() {
      if (duel || runs.length) { if (duel) duel.water.duel = duel.fire.duel = null; for (const shot of state.projectiles) if (shot.held) shot.dead = true; state.zones = state.zones.filter((zone) => !zone.held); }
      air.clear();
      duel = null; state.duel = null; stones.length = ices.length = dry.length = jets.length = words.length = runs.length = 0;
    },
    step() {
      for (const jet of jets) {
        if (jet.dead || jet.duel || jet.run) continue;
        jet.t += dt;
        if (jet.t >= jet.duration || faltered(jet)) { jet.dead = true; if (net) dry.push(Object.assign(jet, { until: state.time + STILL_WET })); continue; }
        jet.o = mouthOf(jet);
        jet.len = coverLimit(jet.o, jet, Math.min(jet.maxLen, jet.len + jet.speed * dt));
      }
      const streams = [...jets, ...state.beams.filter((beam) => beam.o)].filter((stream) => !stream.dead);
      while (dry.length && dry[0].until <= state.time) dry.shift();
      while (ices.length && ices[0].until <= state.time) ices.shift();
      stepStones();
      findStones(streams);
      for (let i = 0; i < words.length; i++) if (follow(words[i], streams) || words[i].until <= state.time) words.splice(i--, 1);
      if (duel) stepDuel(); else findDuel(streams);
      for (let i = runs.length - 1; i >= 0; i--) if (!stepRun(runs[i])) runs.splice(i, 1);
      findConduct(streams);
      findFreeze(streams);
      findSteel(streams);
      air.step(streams);
      for (const shot of state.projectiles) {
        if (shot.dead || waiting(shot)) continue;
        const leaf = !shot.isBasic && LEAVES[shot.moveId], wet = ['water', 'frost'].includes(shot.arenaElement), warm = fiery(shot);
        if ((!leaf && !wet && !warm) || !crosses(shot)) continue;
        for (const stream of streams) {
          if (stream.dead || stream.team === sideOf(shot) || (stream.duel && [stream.duel.water.actionId, stream.duel.fire.actionId].includes(shot.actionId))) continue;
          const kind = kindOf(stream);
          if (!(kind === 'fire' && (leaf || wet)) && !(kind === 'sun' && wet) && !(['water', 'ice'].includes(kind) && warm) && !(kind === 'ice' && shot.arenaElement === 'water')) continue;
          if (spent(stream)) continue; // gone on its own screen before this gets there
          const at = meets(stream, shot);
          if (!at) continue;
          // The head of a volley runs a little ahead of its column: that is the column's meeting, not a loose shot's.
          const own = leaf || shot.isBasic ? null : streams.find((one) => one.jet && one.actionId === shot.actionId), [water, fire] = ['fire', 'sun'].includes(kind) ? [own, stream] : [stream, own];
          if (own && wouldPush(water, fire)) { if (!duel) begin(water, fire); break; }
          if (own?.run || (own && kind === 'ice' && shot.arenaElement === 'water')) continue; // its whole jet freezes (findFreeze)
          if (leaf) { shot.x = at.x; shot.y = at.y; burn(shot, stream.moveId, false); } else quench(stream, shot, at);
          break;
        }
        if (!leaf || shot.dead) continue;
        for (const fire of state.projectiles) {
          if (fire.dead || waiting(fire) || fire.owner === shot.owner || !fiery(fire) || !crosses(fire) || sweptGap(shot, fire, dt) > shot.radius + fire.radius) continue;
          burn(shot, fire.moveId, Boolean(fire.isBasic));
          if (fire.isBasic) fire.dead = true; // a spark is spent on one leaf
          break;
        }
      }
      for (let i = jets.length - 1; i >= 0; i--) if (jets[i].dead) jets.splice(i, 1);
      if (state.projectiles.some((shot) => shot.dead)) state.projectiles = state.projectiles.filter((shot) => !shot.dead);
    }
  };
}
