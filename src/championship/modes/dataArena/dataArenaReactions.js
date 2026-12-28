// Moves that meet in the air behave like what they are made of (3v3 only, Owner 2026-12-29): a jet of water and a stream
// of fire push at each other in a cloud of steam until the stronger wins ground; leaves, petals and vines burn to ash
// while the fire goes on. The show comes before the numbers: a reaction cancels or lets through what was thrown, it never
// adds damage. Everything here follows from the two moves and where they are, never from chance, so both devices of an
// online match see the same winner.
import { pb324Move } from './dataArenaPb324Catalog.js';

/** Jets of water: shots in the rules, drawn as one held column. The value is how long that column
 *  can meet a flame (seconds): a little less than it is seen, for the picture runs on through the stop of a hit. */
export const WATER_STREAM = Object.freeze({ 'pb-138': 1, 'pb-139': 0.6, 'pb-241': 0.4, 'pb-309': 0.5 });
/** Streams of fire. 0: a held beam that keeps its own time; else a shot drawn as a stream for so many seconds. */
export const FIRE_STREAM = Object.freeze({ 'pb-061': 0, 'pb-067': 0, 'pb-100': 0, 'pb-066': 0.48 });
/** What burns. A STORM or PETALS is one whirl: it catches fire as a whole. */
export const LEAVES = Object.freeze({ 'pb-171': 'LEAF', 'pb-223': 'LEAF', 'pb-160': 'STORM', 'pb-199': 'PETALS', 'pb-115': 'VINE', 'pb-307': 'VINE' });

/** surge: how fast the head runs to the middle (px/s). brace: neither gives way. push: the winner drives it home
 *  (seconds, shorter the stronger it is). even: this near in power nobody wins. after: what the winner has left to land. */
export const STREAM_DUEL = Object.freeze({ facing: -0.5, surge: 900, brace: 0.34, push: Object.freeze({ slow: 0.75, fast: 0.45, perPower: 0.003 }), even: 8, after: 0.3, next: 0.09 });

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const movePower = (moveId) => pb324Move(moveId)?.power ?? 0;
export const streamOf = (moveId) => (moveId in WATER_STREAM ? 'water' : moveId in FIRE_STREAM ? 'fire' : null);

/** Who wins, from the two moves alone. */
export function streamDuelResult(waterMove, fireMove) {
  const diff = movePower(waterMove) - movePower(fireMove), { push, even } = STREAM_DUEL;
  return { winner: Math.abs(diff) <= even ? null : diff > 0 ? 'water' : 'fire', push: clamp(push.slow - Math.abs(diff) * push.perPower, push.fast, push.slow) };
}
/** Where the head stands `t` seconds in: 0 = at the mouth of the water, 1 = at the mouth of the fire. Neither gets further than its own reach. */
export function streamDuelAt({ t, from, gap, winner, push, waterReach = Infinity, fireReach = Infinity }) {
  const least = clamp(1 - fireReach / gap, 0, 1), most = clamp(waterReach / gap, 0, 1), middle = Math.max(least, Math.min(most, 0.5));
  const surge = Math.abs(middle - from) * gap / STREAM_DUEL.surge;
  if (t < surge) return { phase: 'SURGE', s: from + (middle - from) * (t / surge) };
  const held = t - surge;
  if (held < STREAM_DUEL.brace) return { phase: 'BRACE', s: middle };
  if (!winner) return { phase: 'OVER', s: middle };
  // It gives way slowly at first, then all at once.
  const q = Math.min(1, (held - STREAM_DUEL.brace) / push);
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

/** `arena`: what the fight lends the reactions (its state and a few of its own functions). */
export function createMoveReactions({ state, dt, emit, chain, mouthOf, coverLimit, endBeam, cutOff }) {
  const jets = [];
  let duel = null, nextDuel = 1;
  const waiting = (shot) => (shot.held ?? 0) > state.time;
  const shotsOf = (stream) => state.projectiles.filter((shot) => !shot.dead && shot.actionId === stream.actionId && shot.casterId === stream.casterId && shot.moveId === stream.moveId);
  const sideOf = (shot) => (shot.owner === 'player' ? 'player' : 'rival');
  const tipOf = (stream) => ({ x: stream.o.x + stream.dirX * stream.len, y: stream.o.y + stream.dirY * stream.len });
  const steam = (x, y, size, by) => { chain('STEAM', x, y); emit({ type: 'REACTION', kind: 'STEAM', x, y, size, ...by }); };

  /** A shot has left: the first of a jet raises its column. */
  function launched(shot, caster) {
    const seconds = shot && !shot.isBasic ? WATER_STREAM[shot.moveId] ?? FIRE_STREAM[shot.moveId] : 0;
    if (!seconds || jets.some((jet) => jet.actionId === shot.actionId)) return;
    const v = Math.hypot(shot.vx, shot.vy) || 1;
    const jet = { jet: true, team: caster.team, casterId: caster.id, caster, moveId: shot.moveId, actionId: shot.actionId, dirX: shot.vx / v, dirY: shot.vy / v,
      len: 0, maxLen: shot.range || 420, speed: v, width: shot.radius * 2, t: 0, duration: seconds, who: caster.partnerId, duel: null, dead: false };
    jet.o = mouthOf(jet);
    jets.push(jet);
  }

  // ---------------------------------------------------------------- water jet against stream of fire
  function hold(stream) {
    const { caster } = stream;
    return { playOut: caster.playOut ?? 0, followThrough: caster.followThrough ?? 0, recovery: caster.recovery ?? 0 };
  }
  function begin(water, fire, from) {
    duel = { id: nextDuel++, t: 0, from: clamp(from, 0.02, 0.98), ...streamDuelResult(water.moveId, fire.moveId), phase: 'SURGE', s: from, x: 0, y: 0, waterReach: water.maxLen, fireReach: fire.maxLen, water, fire, waterHold: hold(water), fireHold: hold(fire) };
    water.duel = fire.duel = duel;
    state.duel = duel;
    place();
    chain('STEAM', duel.x, duel.y);
    emit({ type: 'REACTION', kind: 'DUEL_START', duelId: duel.id, x: duel.x, y: duel.y, water: water.actionId, fire: fire.actionId, waterMove: water.moveId, fireMove: fire.moveId, waterCaster: water.casterId, fireCaster: fire.casterId });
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
  const movedOn = ({ caster, actionId }) => Boolean(caster.cast) || Boolean(caster.lunge) || Boolean(caster.action && caster.action.id !== actionId);
  const faltered = (stream) => broken(stream) || movedOn(stream);
  function drop(stream) {
    if (stream.jet) {
      stream.dead = true;
      for (const shot of shotsOf(stream)) shot.dead = true;
      if (stream.caster.burstShots?.extra?.actionId === stream.actionId) stream.caster.burstShots = null;
    } else if (!stream.dead) endBeam(stream, 'OVERPOWERED');
  }
  function finish(winner) {
    const { water, fire, x, y, id } = duel, won = winner === 'water' ? water : winner === 'fire' ? fire : null;
    for (const stream of [water, fire]) {
      const own = stream === water ? duel.waterHold : duel.fireHold, { caster } = stream;
      stream.duel = null;
      if (stream === won) {
        caster.playOut = Math.max(own.playOut, STREAM_DUEL.after); caster.followThrough = own.followThrough; caster.recovery = Math.max(own.recovery, STREAM_DUEL.after);
        stream.duration = Math.max(stream.duration, stream.t + STREAM_DUEL.after);
        if (stream.jet) shotsOf(stream).filter((shot) => shot.held).forEach((shot, i) => { shot.held = i ? state.time + i * STREAM_DUEL.next : 0; });
      } else {
        drop(stream);
        if (caster.hp > 0) { caster.playOut = caster.followThrough = 0; caster.recovery = Math.min(own.recovery, 0.2); } // beaten: its feet are free at once
      }
    }
    duel = null; state.duel = null;
    emit({ type: 'REACTION', kind: 'DUEL_END', duelId: id, x, y, winner, winnerTeam: won?.team ?? null, water: water.actionId, fire: fire.actionId, waterCaster: water.casterId, fireCaster: fire.casterId });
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
  function findDuel(streams) {
    for (const water of streams) {
      if (streamOf(water.moveId) !== 'water' || faltered(water)) continue;
      for (const fire of streams) {
        if (fire.team === water.team || fire.clash || streamOf(fire.moveId) !== 'fire' || faltered(fire)) continue;
        if (water.dirX * fire.dirX + water.dirY * fire.dirY > STREAM_DUEL.facing) continue;
        const w = tipOf(water), f = tipOf(fire), reach = Math.min(water.width, 48) / 2 + fire.width / 2;
        if (segmentGap(water.o.x, water.o.y, w.x, w.y, fire.o.x, fire.o.y, f.x, f.y).gap > reach) continue;
        const gap = Math.hypot(fire.o.x - water.o.x, fire.o.y - water.o.y) || 1;
        // The later one meets the other right at its own mouth and pushes out from there.
        begin(water, fire, water.t <= fire.t ? water.len / gap : 1 - fire.len / gap);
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
  /** A thrown drop or flame against a standing stream of the other kind. */
  function quench(stream, shot, at) {
    shot.dead = true;
    if (!shot.isBasic && movePower(shot.moveId) > movePower(stream.moveId) + STREAM_DUEL.even) drop(stream); // too much for it: both are gone
    else if (!shot.isBasic && !stream.jet) stream.len = Math.min(stream.len, Math.max(24, at.along)); // the flame is beaten back and has to grow again
    steam(at.x, at.y, shot.isBasic ? 0.6 : 1, { moveId: shot.moveId, by: stream.moveId });
  }
  const fiery = (shot) => shot.arenaElement === 'fire' || (!shot.isBasic && shot.moveId in FIRE_STREAM);
  function burn(shot, by, basic) {
    const kind = LEAVES[shot.moveId], whole = !basic && (kind === 'STORM' || kind === 'PETALS');
    const gone = whole ? state.projectiles.filter((other) => !other.dead && other.actionId === shot.actionId) : [shot];
    for (const leaf of gone) leaf.dead = true;
    if (whole) for (const body of [state.player, ...state.rivals]) if (body.burstShots?.extra?.actionId === shot.actionId) body.burstShots = null;
    emit({ type: 'REACTION', kind: 'LEAF_BURN', leaf: kind, whole, x: shot.x, y: shot.y, vx: shot.vx, vy: shot.vy, moveId: shot.moveId, actionId: shot.actionId, casterId: shot.casterId, shotId: shot.id, burstIndex: shot.burstIndex ?? 0, by });
  }

  return {
    launched, waiting,
    /** The meeting of these two shots is a reaction: it is judged by where they came past each other, not where they ended. */
    gapOf: (a, b) => {
      const wet = (p) => p.arenaElement === 'water' || p.arenaElement === 'frost';
      return (wet(a) && fiery(b)) || (wet(b) && fiery(a)) ? sweptGap(a, b, dt) : Math.hypot(a.x - b.x, a.y - b.y);
    },
    clear() {
      if (duel) { duel.water.duel = duel.fire.duel = null; for (const shot of state.projectiles) if (shot.held) shot.dead = true; }
      duel = null; state.duel = null; jets.length = 0;
    },
    step() {
      for (const jet of jets) {
        if (jet.dead || jet.duel) continue;
        jet.t += dt;
        if (jet.t >= jet.duration || faltered(jet)) { jet.dead = true; continue; }
        jet.o = mouthOf(jet);
        jet.len = coverLimit(jet.o, jet, Math.min(jet.maxLen, jet.len + jet.speed * dt));
      }
      const streams = [...jets, ...state.beams.filter((beam) => beam.o)].filter((stream) => !stream.dead);
      if (duel) stepDuel(); else findDuel(streams);
      for (const shot of state.projectiles) {
        if (shot.dead || waiting(shot)) continue;
        const leaf = !shot.isBasic && LEAVES[shot.moveId], wet = shot.arenaElement === 'water', hot = fiery(shot);
        if (!leaf && !wet && !hot) continue;
        for (const stream of streams) {
          if (stream.dead || stream.team === sideOf(shot) || (stream.duel && [stream.duel.water.actionId, stream.duel.fire.actionId].includes(shot.actionId))) continue;
          const kind = streamOf(stream.moveId) ?? (stream.arenaElement === 'fire' ? 'fire' : null);
          if (!(kind === 'fire' && (leaf || wet)) && !(kind === 'water' && hot)) continue;
          const at = meets(stream, shot);
          if (!at) continue;
          if (leaf) { shot.x = at.x; shot.y = at.y; burn(shot, stream.moveId, false); } else quench(stream, shot, at);
          break;
        }
        if (!leaf || shot.dead) continue;
        for (const fire of state.projectiles) {
          if (fire.dead || waiting(fire) || fire.owner === shot.owner || !fiery(fire) || sweptGap(shot, fire, dt) > shot.radius + fire.radius) continue;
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
