// The second half of moves that act on each other (3v3 only, Owner 2026-12-29; the first half: dataArenaReactions.js, which lends
// this one its helpers): wind carries off what is light and feeds or puts out a flame; a mind that gathers its power stops
// small things in the air and throws them back; a vine or a great log drinks a jet of water and grows, leaves and petals are
// swept along by it. As there: nothing here adds damage, a thing thrown back strikes as hard as it was thrown, and all of it
// follows from the moves and where they are, never from chance.

/** Moves of moving air. A cold gust and a beam of wind carry things off too, but only a loose gust feeds a flame. */
export const GUSTS = Object.freeze(['pb-004', 'pb-137', 'pb-224', 'pb-253']);
const WIND_BEAM = 'pb-140', WIND_CONE = 'pb-149';
/** What is light enough to be blown away besides the leaves: spores, and gas that hangs over a place. */
export const SPORES = Object.freeze(['pb-274']);
export const GAS = Object.freeze(['pb-206', 'pb-302']);
/** Moves of the mind that lift: while one gathers, small things that come near stand still. reach: from its middle (px).
 *  most: so many at once. radius: a plain shot no wider than this. back: how fast they return (px/s), one every `next` s. */
export const MINDS = Object.freeze(['pb-086', 'pb-118', 'pb-215', 'pb-216']);
export const MIND = Object.freeze({ reach: 104, most: 6, radius: 26, back: 760, next: 0.05 });
/** What a mind can take hold of, and what it looks like: things one could catch by hand, never a ray, a sound, a stream or a wave. */
export const CATCHABLE = Object.freeze({ 'pb-202': 'NEEDLE', 'pb-171': 'LEAF', 'pb-223': 'LEAF', 'pb-033': 'SEED', 'pb-242': 'SEED', 'pb-208': 'POLLEN', 'pb-196': 'COIN', 'pb-179': 'STEEL', 'pb-009': 'STONE', 'pb-185': 'MUD', 'pb-186': 'MUD',
  'pb-210': 'GEM', 'pb-035': 'GEM', 'pb-286': 'STAR', 'pb-006': 'BLADE', 'pb-181': 'BLADE', 'pb-188': 'FIRE', 'pb-013': 'ORB', 'pb-083': 'ORB', 'pb-245': 'ORB', 'pb-051': 'ORB' });
/** The great log is carried in a rush: it drinks what it runs into. */
export const LOG = 'pb-321';
/** The words two devices exchange about these. */
export const AIR_WORDS = Object.freeze(['A', 'G', 'W', 'C', 'V']);

/** Does this gust feed the flame, or is it too much for it? From the two moves alone. */
export const gustResult = (windPower, firePower, even = 8) => (windPower > firePower + even ? 'OUT' : 'FAN');

export function createAirReactions({ state, dt, emit, sideOf, waiting, crosses, meets, sweptGap, segmentGap, fiery, streamOf, movePower, leaves, wipe, drop, faltered, cutOff, say, net, spawn }) {
  const held = new Map(), fanned = new Set(); // mind action -> what it holds; flames that have been fed already
  const bodies = () => [state.player, ...state.rivals];
  const foeOf = (team) => (team === 'player' ? state.rivals[0] : state.player);
  const gust = (shot) => !shot.isBasic && GUSTS.includes(shot.moveId);
  const kindOfLeaf = (shot) => (shot.isBasic ? null : SPORES.includes(shot.moveId) ? 'SPORE' : leaves[shot.moveId] ?? null);
  const light = (shot) => { const kind = kindOfLeaf(shot); return kind && kind !== 'VINE' ? kind : null; };
  const vine = (shot) => !shot.isBasic && leaves[shot.moveId] === 'VINE';
  const heading = (angle) => ({ dirX: Math.cos(angle), dirY: Math.sin(angle) });
  const wayOf = (shot) => { const v = Math.hypot(shot.vx, shot.vy) || 1; return { dirX: shot.vx / v, dirY: shot.vy / v }; };

  /** Leaves, petals or spores are carried off along the wind, or along the water that swept them up. */
  function carry(shot, by, byAction, { dirX, dirY }, wet = false, told = false) {
    if (net && !told) say('A', shot.actionId, byAction, shot.burstIndex ?? 0, by);
    const leaf = light(shot), whole = wipe(shot);
    emit({ type: 'REACTION', kind: 'BLOWN', leaf, whole, wet, x: shot.x, y: shot.y, dirX, dirY, moveId: shot.moveId, actionId: shot.actionId, burstIndex: shot.burstIndex ?? 0, by });
  }
  /** Gas is torn apart before it has closed over anyone. */
  function clearGas(zone, by, byAction, { dirX, dirY }, told = false) {
    if (net && !told) say('G', zone.actionId, byAction, 0, by);
    state.zones = state.zones.filter((other) => other !== zone);
    wipe({ moveId: zone.moveId, actionId: zone.actionId, casterId: zone.caster });
    emit({ type: 'REACTION', kind: 'BLOWN', leaf: 'GAS', whole: true, wet: false, x: zone.x, y: zone.y, radius: zone.radius, dirX, dirY, moveId: zone.moveId, actionId: zone.actionId, burstIndex: 0, by });
  }
  /** A gust in a flame. `fire`: a stream or a thrown flame. The gust is spent either way: it became part of the fire, or put it out. */
  function feed(wind, fire, at, told = false) {
    const stream = 'len' in fire, mouth = stream ? { x: fire.o.x, y: fire.o.y } : null, result = gustResult(movePower(wind.moveId), fire.isBasic ? 0 : movePower(fire.moveId)), way = wayOf(wind);
    if (net && !told && !fire.isBasic) say('W', wind.actionId, fire.actionId, wind.burstIndex ?? 0, wind.moveId);
    if (result === 'FAN' || stream) wind.dead = true;
    if (result === 'OUT') { if (stream) drop(fire); else fire.dead = true; }
    else { fanned.add(fire.actionId); if (fanned.size > 12) fanned.delete(fanned.values().next().value); }
    emit({ type: 'REACTION', kind: result === 'OUT' ? 'SNUFFED' : 'FANNED', x: at.x, y: at.y, ...way, stream, mouth, basic: Boolean(fire.isBasic), moveId: fire.moveId ?? null, actionId: fire.actionId, shotId: stream ? null : fire.id, casterId: fire.casterId, wind: wind.actionId, by: wind.moveId });
  }

  // ---------------------------------------------------------------- the mind
  const small = (shot) => !shot.dead && !waiting(shot) && shot.moveType !== 'WAVE' && shot.kind !== 'WAVE' && !shot.isWallShard && !shot.thrownBack
    && (shot.isBasic ? shot.radius <= MIND.radius && shot.arenaElement !== 'storm' : shot.moveId in CATCHABLE && crosses(shot));
  const lookOf = (shot) => (shot.isBasic ? { fire: 'FIRE', water: 'DROP', frost: 'ICE', nature: 'SEED', earth: 'STONE' }[shot.arenaElement] ?? 'ORB' : CATCHABLE[shot.moveId]);
  function seize(shot, caster, actionId, told = false) {
    if (net && shot.isBasic) return; // a plain shot has no name the other device knows it by: there it would fly on and hit
    const group = held.get(actionId) ?? { caster, who: caster.partnerId, shots: [] };
    if (group.shots.length >= MIND.most) return;
    if (net && !told && !shot.isBasic) say('C', shot.actionId, actionId, shot.burstIndex ?? 0);
    held.set(actionId, group);
    group.shots.push(shot);
    shot.held = Infinity; shot.seized = state.time;
    emit({ type: 'REACTION', kind: 'SEIZED', x: shot.x, y: shot.y, shotId: shot.id, look: lookOf(shot), element: shot.arenaElement ?? null, angle: Math.atan2(shot.vy, shot.vx), moveId: shot.moveId ?? null, basic: Boolean(shot.isBasic), actionId: shot.actionId, casterId: caster.id, mind: actionId });
  }
  function release(group, actionId) {
    const { caster } = group, foe = foeOf(caster.team);
    group.shots.forEach((shot, i) => {
      if (shot.dead) return;
      shot.dead = true;
      const angle = Math.atan2(foe.y - shot.y, foe.x - shot.x), speed = Math.max(MIND.back, Math.hypot(shot.vx, shot.vy));
      // The same thing with the same force, now the other side's: a new shot, so that its picture turns round with it.
      const { id, life, dead, held: _, seized, ...same } = shot;
      const back = spawn({ ...same, owner: caster.team === 'player' ? 'player' : 'rival', kind: caster.team === 'player' ? 'PBOLT' : 'RBOLT', casterId: caster.id, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        homing: 0, fanFocus: 0, travelled: 0, range: 760, hits: new Set(), pierce: 0, hp: 0, thrownBack: lookOf(shot), lostRecallTarget: false });
      if (back) back.held = state.time + i * MIND.next;
      emit({ type: 'REACTION', kind: 'RETURNED', x: shot.x, y: shot.y, angle, order: i, delay: i * MIND.next, shotId: back?.id ?? null, look: lookOf(shot), element: shot.arenaElement ?? null, moveId: shot.moveId ?? null, basic: Boolean(shot.isBasic), actionId: shot.actionId, casterId: caster.id, mind: actionId });
    });
  }
  function stepMinds() {
    for (const [actionId, group] of held) {
      const { caster } = group;
      if (caster.cast?.actionId === actionId && !cutOff(caster)) continue;
      held.delete(actionId);
      const thrown = !cutOff(caster) && caster.partnerId === group.who && !((caster.hitstun ?? 0) > 0) && caster.action?.id === actionId && caster.action.releasedAt != null;
      if (thrown) release(group, actionId);
      else for (const shot of group.shots) { shot.dead = true; emit({ type: 'REACTION', kind: 'DROPPED', x: shot.x, y: shot.y, moveId: shot.moveId ?? null, actionId: shot.actionId }); }
    }
    for (const caster of bodies()) {
      const { cast } = caster;
      // Online the one whose mind it is says what it caught; the other device follows.
      if (!cast || !MINDS.includes(cast.moveId) || caster.remote || cutOff(caster) || (caster.hitstun ?? 0) > 0) continue;
      for (const shot of state.projectiles) {
        if (sideOf(shot) === caster.team || !small(shot)) continue;
        const dx = caster.x - shot.x, dy = caster.y - shot.y;
        if (Math.hypot(dx, dy) <= MIND.reach && dx * shot.vx + dy * shot.vy > 0) seize(shot, caster, cast.actionId);
      }
    }
  }

  // ---------------------------------------------------------------- wood and water
  /** The jet ends in the wood. `log`: it was the great log, not a thrown vine. */
  function drink(jet, wood, at, told = false) {
    const log = 'dirX' in wood;
    if (net && !told) say('V', jet.actionId, wood.actionId, wood.burstIndex ?? 0);
    const { caster } = jet;
    drop(jet);
    if (caster.hp > 0) { caster.playOut = caster.followThrough = 0; caster.recovery = Math.min(caster.recovery ?? 0, 0.2); }
    emit({ type: 'REACTION', kind: 'DRINK', log, x: at.x, y: at.y, mouth: { x: jet.o.x, y: jet.o.y }, dirX: jet.dirX, dirY: jet.dirY, water: jet.actionId, waterCaster: jet.casterId, moveId: wood.moveId, actionId: wood.actionId, casterId: wood.casterId, shotId: log ? null : wood.id });
  }
  const logOf = (body) => (body.lunge?.moveId === LOG && body.hp > 0 ? Object.assign(body.lunge, { casterId: body.id }) : null);
  const jetsOf = (streams) => streams.filter((one) => one.jet && !one.dead && !one.duel && !one.run && streamOf(one.moveId) === 'water' && !faltered(one));
  function stepWood(streams) {
    for (const jet of jetsOf(streams)) {
      const tip = { x: jet.o.x + jet.dirX * jet.len, y: jet.o.y + jet.dirY * jet.len };
      for (const body of bodies()) {
        const log = body.team !== jet.team && !body.remote ? logOf(body) : null;
        if (log && segmentGap(jet.o.x, jet.o.y, tip.x, tip.y, body.x, body.y, body.x, body.y).gap <= (body.radius ?? 20) + jet.width / 2 + 10) { drink(jet, log, body); break; }
      }
      if (jet.dead) continue;
      for (const shot of state.projectiles) {
        if (shot.dead || waiting(shot) || sideOf(shot) === jet.team || !crosses(shot) || !(vine(shot) || light(shot))) continue;
        const at = meets(jet, shot);
        if (!at) continue;
        if (vine(shot)) { drink(jet, shot, at); break; }
        carry(shot, jet.moveId, jet.actionId, jet, true);
      }
    }
  }

  // ---------------------------------------------------------------- wind
  /** Places a gust of this step covers: a flying gust, the beam, the cone of the cold wind. */
  function winds(streams) {
    const list = state.projectiles.filter((shot) => !shot.dead && !waiting(shot) && gust(shot)).map((shot) => ({ team: sideOf(shot), moveId: shot.moveId, actionId: shot.actionId, way: wayOf(shot), shot,
      over: (x, y, r) => sweptGap(shot, { x, y, vx: 0, vy: 0 }, dt) <= shot.radius + r, across: (other) => sweptGap(shot, other, dt) <= shot.radius + other.radius }));
    for (const beam of streams) if (!beam.jet && !beam.clash && beam.moveId === WIND_BEAM) list.push({ team: beam.team, moveId: beam.moveId, actionId: beam.actionId, way: beam, across: (other) => Boolean(meets(beam, other)),
      over: (x, y, r) => segmentGap(beam.o.x, beam.o.y, beam.o.x + beam.dirX * beam.len, beam.o.y + beam.dirY * beam.len, x, y, x, y).gap <= beam.width / 2 + r });
    for (const zone of state.zones) if (zone.moveId === WIND_CONE && zone.move?.windCone) {
      const way = heading(zone.angle), front = Math.min(zone.move.range, 32 + zone.t * zone.move.windCone);
      const over = (x, y, r) => { const dx = x - zone.x, dy = y - zone.y, along = dx * way.dirX + dy * way.dirY; return along > -r && along <= front + r && Math.abs(dy * way.dirX - dx * way.dirY) <= 20 + Math.max(0, along) * 0.34 + r; };
      list.push({ team: zone.team, moveId: zone.moveId, actionId: zone.actionId, way, over, across: (other) => over(other.x, other.y, other.radius) });
    }
    return list;
  }
  function stepWind(streams) {
    for (const wind of winds(streams)) {
      for (const shot of state.projectiles) if (!shot.dead && !waiting(shot) && sideOf(shot) !== wind.team && light(shot) && crosses(shot) && wind.across(shot)) carry(shot, wind.moveId, wind.actionId, wind.way);
      for (const zone of [...state.zones]) if (zone.team !== wind.team && GAS.includes(zone.moveId) && !zone.done && wind.over(zone.x, zone.y, zone.radius * 0.7)) clearGas(zone, wind.moveId, wind.actionId, wind.way);
      if (!wind.shot) continue;
      for (const fire of streams) {
        if (wind.shot.dead || fire.team === wind.team || fire.dead || fire.duel || fire.clash || streamOf(fire.moveId) !== 'fire') continue;
        const at = meets(fire, wind.shot);
        if (at) feed(wind.shot, fire, at);
      }
      for (const fire of state.projectiles) {
        if (wind.shot.dead) break;
        if (!fire.dead && !waiting(fire) && sideOf(fire) !== wind.team && fiery(fire) && !streamOf(fire.moveId) && crosses(fire) && wind.across(fire)) feed(wind.shot, fire, fire);
      }
    }
  }

  /** These two are settled here, not by their weight. */
  const pairs = (a, b) => (gust(a) && (Boolean(light(b)) || (fiery(b) && !streamOf(b.moveId)))) || (streamOf(a.moveId) === 'water' && !a.isBasic && (vine(b) || Boolean(light(b))));

  return {
    step(streams) { stepMinds(); stepWood(streams); stepWind(streams.filter((one) => !one.dead)); },
    mine: (a, b) => pairs(a, b) || pairs(b, a),
    clear() { held.clear(); fanned.clear(); },
    /** Shows what the other device saw; false while one of the two is not here yet. */
    follow(word, first, second, streams) {
      const shotOf = (actionId) => state.projectiles.find((one) => !one.dead && !one.isBasic && one.actionId === actionId && (one.burstIndex ?? 0) === word.index) ?? null;
      const stream = (actionId) => streams.find((one) => one.actionId === actionId && !one.dead);
      if (word.kind === 'A') {
        const shot = shotOf(first) ?? state.projectiles.find((one) => !one.dead && one.actionId === first && ['STORM', 'PETALS'].includes(light(one)));
        if (!shot || !light(shot)) return false;
        const wind = stream(second) ?? state.projectiles.find((one) => one.actionId === second), v = wayOf(shot);
        carry(shot, word.by, second, wind ? ('len' in wind ? wind : wayOf(wind)) : { dirX: -v.dirX, dirY: -v.dirY }, streamOf(word.by) === 'water', true);
        return true;
      }
      if (word.kind === 'G') {
        const zone = state.zones.find((one) => one.actionId === first && GAS.includes(one.moveId)), wind = state.projectiles.find((one) => one.actionId === second) ?? null;
        if (!zone) return false;
        const foe = foeOf(zone.team), d = Math.hypot(zone.x - foe.x, zone.y - foe.y) || 1;
        clearGas(zone, word.by, second, wind ? wayOf(wind) : { dirX: (zone.x - foe.x) / d, dirY: (zone.y - foe.y) / d }, true);
        return true;
      }
      if (word.kind === 'W') {
        const wind = shotOf(first), fire = stream(second) ?? state.projectiles.find((one) => !one.dead && one.actionId === second && fiery(one));
        if (!wind || !gust(wind) || !fire || (!('len' in fire) && !fiery(fire))) return false;
        feed(wind, fire, 'len' in fire ? meets(fire, wind) ?? wind : fire, true);
        return true;
      }
      if (word.kind === 'C') {
        const shot = shotOf(first), caster = bodies().find((body) => body.cast?.actionId === second);
        if (!shot || !caster || !MINDS.includes(caster.cast.moveId) || sideOf(shot) === caster.team || waiting(shot)) return false;
        seize(shot, caster, second, true);
        return true;
      }
      const jet = stream(first), wood = shotOf(second) ?? bodies().map(logOf).find((log) => log?.actionId === second);
      if (!jet?.jet || jet.duel || jet.run || !wood || !('dirX' in wood || vine(wood))) return false;
      drink(jet, wood, 'dirX' in wood ? bodies().find((body) => body.id === wood.casterId) : wood, true);
      return true;
    }
  };
}
