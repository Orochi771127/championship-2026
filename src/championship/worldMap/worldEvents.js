// World map: events on the ground, the places that make "where to go" a choice (2026-12-01).
//
// Five kinds, each a decision the player makes with their feet:
//   SPRING    rest   heals the tamer and the partner, and gets a fallen partner back up. Once.
//   MERCHANT  rest   sells supplies, card charges and a boon for CARRIED coins: power now, or
//                    those coins in the wallet if the tamer gets out.
//   SHRINE    risk   takes a quarter of the tamer's life for a choice of better boons.
//   CURSED    risk   a chest worth three, a rare boon, and a curse: an elite's ambush now and
//                    tougher enemies for the rest of the trip.
//   TRIAL     risk   stand inside the stone's ring while waves come; leave it and the trial is lost.
// Spring, shrine, cursed chest and trial start only when the player says so (activate()), so
// walking across one never costs anything; a merchant opens its stall while the tamer stands by.
//
// Placement is the trip's: the same world seed gives each zone the same events, used ones stay
// used when the player comes back, and a new trip rolls new ones. Pacing (level-design): a zone
// near the way in gets rest, further zones get more risk, and two events in a zone are never two
// risks. Pure: no DOM, no save; the fight calls step() every frame.

import { createWorldRandom, hashSeed } from './worldRandom.js';
import { WORLD_TILE, WORLD_ZONE_SIZE, WORLD_ZONE_TILES, worldReachable } from './worldZoneTerrain.js';

export const WORLD_EVENT_KINDS = Object.freeze(['SPRING', 'MERCHANT', 'SHRINE', 'CURSED', 'TRIAL']);
export const WORLD_EVENT_PACE = Object.freeze({ SPRING: 'rest', MERCHANT: 'rest', SHRINE: 'risk', CURSED: 'risk', TRIAL: 'risk' });

export const WORLD_EVENT_RULES = Object.freeze({
  // How many a zone holds, and which kinds, by the zone's tier.
  count: Object.freeze({ start: 1, base: 1, fromTier2: 1, extraChance: 0.35, max: 3 }),
  // [base, per tier]. Measured over five trips: about one in five events of each kind, risk rising with tier.
  weights: Object.freeze({ SPRING: [1.5, 0], MERCHANT: [2.2, 0.1], SHRINE: [1.4, 0.3], CURSED: [0.5, 0.5], TRIAL: [0.7, 0.45] }),
  startKinds: Object.freeze(['SPRING', 'MERCHANT']),
  // Where: open dry ground, away from what is already there (world px).
  spacing: 420, clearTiles: 3, keepFrom: Object.freeze({ door: 300, pack: 190, chest: 110, boss: 330, extraction: 170 }),
  reach: Object.freeze({ SPRING: 34, MERCHANT: 52, SHRINE: 36, CURSED: 30, TRIAL: 40 }),
  spring: Object.freeze({ heal: 0.45, revive: 0.35 }),
  shrine: Object.freeze({ cost: 0.25 }),
  merchant: Object.freeze({
    wares: 4, tierMarkup: 0.18,
    stock: Object.freeze([
      Object.freeze({ kind: 'ITEM', id: 'supply:vigor', price: 55, weight: 3 }),
      Object.freeze({ kind: 'ITEM', id: 'field:medkit', price: 45, weight: 3 }),
      Object.freeze({ kind: 'ITEM', id: 'field:revive', price: 110, weight: 2 }),
      Object.freeze({ kind: 'CHARGE', id: 'card:charge', price: 40, weight: 2 }),
      Object.freeze({ kind: 'PATCH', id: 'patch:both', price: 70, weight: 2, heal: 0.4 }),
      Object.freeze({ kind: 'BOON', id: 'boon:choice', price: 160, weight: 3 })
    ])
  }),
  cursed: Object.freeze({ coins: [130, 220], perTier: 0.2, enemyHpPerCurse: 0.1, ambushRadius: 130 }),
  trial: Object.freeze({ ring: 160, seconds: 26, waves: Object.freeze([0, 8, 16]), waveSize: 3, perTier: 0.5, eliteFromTier: 3, graceOutside: 2.5,
    coins: 70, perTierCoins: 0.25 })
});

const doorTile = exit => {
  const mid = (exit.from + exit.to) / 2;
  return exit.side === 'N' ? [mid, 0] : exit.side === 'S' ? [mid, WORLD_ZONE_TILES - 1] : exit.side === 'W' ? [0, mid] : [WORLD_ZONE_TILES - 1, mid];
};

/**
 * Where this trip puts its events in a zone, and what they are. Pure and seeded.
 * zone: one zone of buildTripWorld (mapId, tier, exits, warps, spawns). worldSeed: the trip's seed.
 * Returns [{ index, kind, x, y }].
 */
export function placeWorldEvents(zone, terrain, worldSeed, rules = WORLD_EVENT_RULES) {
  const random = createWorldRandom(hashSeed(`${worldSeed}:${zone.mapId}:events`));
  const tier = zone.tier ?? 0, start = (zone.stepsFromStart ?? 1) === 0 || zone.mapId === 'hm01';
  let count = start ? rules.count.start : rules.count.base + (tier >= 2 ? rules.count.fromTier2 : 0) + (random.chance(rules.count.extraChance) ? 1 : 0);
  count = Math.min(rules.count.max, count);
  // Kinds: no kind twice, never two risks side by side in one zone of two.
  const kinds = [];
  for (let n = 0; n < count; n++) {
    const risks = kinds.filter(kind => WORLD_EVENT_PACE[kind] === 'risk').length;
    const table = WORLD_EVENT_KINDS
      .filter(kind => !kinds.includes(kind) && (!start || rules.startKinds.includes(kind)))
      .filter(kind => !(WORLD_EVENT_PACE[kind] === 'risk' && risks >= Math.max(1, count - 1)))
      .map(kind => [rules.weights[kind][0] + rules.weights[kind][1] * tier, kind]);
    if (!table.length) break;
    kinds.push(random.weighted(table));
  }
  // Spots: every third tile, open dry ground with room round it, away from doors, packs, chests, the boss and the way out.
  const avoid = [
    ...zone.exits.map(exit => { const [x, y] = doorTile(exit); return [x * WORLD_TILE, y * WORLD_TILE, rules.keepFrom.door]; }),
    ...(zone.warps ?? []).flatMap(warp => [warp.a, warp.b]).map(([x, y]) => [x * WORLD_TILE, y * WORLD_TILE, rules.keepFrom.door * 0.5]),
    ...(zone.spawns?.packs ?? []).map(pack => [pack.x, pack.y, rules.keepFrom.pack]),
    ...(zone.spawns?.chests ?? []).map(chest => [chest.x, chest.y, rules.keepFrom.chest]),
    ...(zone.spawns?.boss ? [[zone.spawns.boss.x, zone.spawns.boss.y, rules.keepFrom.boss]] : []),
    ...(zone.spawns?.extraction ? [[zone.spawns.extraction.x, zone.spawns.extraction.y, rules.keepFrom.extraction]] : [])
  ];
  const room = rules.clearTiles * WORLD_TILE, candidates = [], reachable = worldReachable(zone, terrain);
  for (let ty = 6; ty < WORLD_ZONE_TILES - 6; ty += 3) for (let tx = 6; tx < WORLD_ZONE_TILES - 6; tx += 3) {
    const x = tx * WORLD_TILE + WORLD_TILE / 2, y = ty * WORLD_TILE + WORLD_TILE / 2;
    if (!reachable(x, y) || avoid.some(([ax, ay, gap]) => Math.hypot(x - ax, y - ay) < gap)) continue;
    let open = true;
    for (let dy = -room; dy <= room && open; dy += WORLD_TILE) for (let dx = -room; dx <= room; dx += WORLD_TILE) {
      if (!terrain.walkableAt(x + dx, y + dy) || terrain.waterAt(x + dx, y + dy)) { open = false; break; }
    }
    if (open) candidates.push([x, y]);
  }
  const order = random.shuffle(candidates), placed = [];
  for (const kind of kinds) {
    const spot = order.find(([x, y]) => placed.every(other => Math.hypot(other.x - x, other.y - y) >= rules.spacing));
    if (!spot) break;
    placed.push({ index: placed.length, kind, x: spot[0], y: spot[1] });
  }
  return placed;
}

/** What one merchant sells this trip: rolled from its own seed, priced by the zone's tier. */
export function rollMerchantWares(random, tier, rules = WORLD_EVENT_RULES) {
  const pool = rules.merchant.stock.slice(), wares = [];
  while (wares.length < rules.merchant.wares && pool.length) {
    const pick = random.weighted(pool.map(row => [row.weight, row]));
    pool.splice(pool.indexOf(pick), 1);
    wares.push({ index: wares.length, kind: pick.kind, id: pick.id, price: Math.round(pick.price * (1 + rules.merchant.tierMarkup * tier) / 5) * 5, heal: pick.heal ?? 0, sold: false });
  }
  return wares;
}

/**
 * The zone's events, shared by every seat in it (WORLD_ONLINE_20261218): where they are, what is used up,
 * and a trial that runs for the seat that started it. Each seat's own part (the event it stands at, a
 * merchant's open stall, starting and buying) comes from forSeat().
 */
export function createWorldEvents(ctx, rules = WORLD_EVENT_RULES) {
  const { state, zone, terrain, memory, emit, alive, world, tier } = ctx;
  const worldSeed = world?.seed ?? hashSeed(`solo:${zone.mapId}`);
  memory.events ??= {};
  state.curses = ctx.carry?.curses ?? 0;
  // A zone may name its events outright (a test, a QA page); otherwise the trip places them.
  const spots = Array.isArray(zone.events) ? zone.events.map((spot, index) => ({ index, ...spot })) : placeWorldEvents(zone, terrain, worldSeed, rules);
  state.events = spots.map(spot => {
    const saved = memory.events[spot.index] ?? {};
    const event = { id: ctx.nextId(), index: spot.index, kind: spot.kind, x: spot.x, y: spot.y, reach: rules.reach[spot.kind],
      status: saved.status ?? 'READY', progress: 0, startedAt: 0, until: 0, outsideSince: null, wave: 0 };
    if (spot.kind === 'MERCHANT') {
      event.wares = rollMerchantWares(createWorldRandom(hashSeed(`${worldSeed}:${zone.mapId}:merchant:${spot.index}`)), tier, rules);
      for (const index of saved.sold ?? []) if (event.wares[index]) event.wares[index].sold = true;
    }
    if (spot.kind === 'SHRINE') event.cost = rules.shrine.cost;
    if (spot.kind === 'TRIAL') event.ring = rules.trial.ring;
    // A trial left half done is lost: a trip does not keep one running across zones.
    if (event.status === 'ACTIVE') event.status = 'FAILED';
    return event;
  });

  const remember = event => {
    memory.events[event.index] = { status: event.status, ...(event.wares ? { sold: event.wares.filter(ware => ware.sold).map(ware => ware.index) } : {}) };
  };
  const finish = (event, result, extra = {}, say = emit) => {
    event.status = result === 'FAILED' ? 'FAILED' : 'DONE';
    remember(event);
    say({ type: 'EVENT_DONE', id: event.id, kind: event.kind, result, x: event.x, y: event.y, ...extra });
  };
  function ambush(x, y, { elite = false, size = 4 } = {}) {
    // Never past the zone's cap on live bodies: a smaller pack rather than none.
    const room = ctx.rules.aliveCap - ctx.wildAlive() - (elite ? 1 : 0);
    if (room < 2) return 0;
    const angle = ctx.random.next() * Math.PI * 2;
    const spot = terrain.nearestOpen(x + Math.cos(angle) * rules.cursed.ambushRadius, y + Math.sin(angle) * rules.cursed.ambushRadius, 8, 10) ?? { x, y };
    const index = ctx.packs.length, pack = { x: spot.x, y: spot.y, size: Math.min(size, room), elite, clearedAt: null, live: false, ambush: true, event: true };
    ctx.packs.push(pack);
    if (!ctx.spawnPack(pack, index, { announce: true })) return 0;
    let count = 0;
    for (const body of state.enemies) if (body.pack === index) { body.alert = true; body.sleep = false; count++; }
    return count;
  }

  // A trial belongs to the seat that started it: its tamer must stay in the ring, and the prize is theirs.
  function stepTrial(event) {
    const seat = ctx.seatById(event.by);
    if (!seat) { finish(event, 'FAILED'); return; }
    const rule = rules.trial, elapsed = state.time - event.startedAt, tamer = seat.tamer, say = seat.emit;
    event.progress = Math.min(1, elapsed / rule.seconds);
    while (event.wave < rule.waves.length && elapsed >= rule.waves[event.wave]) {
      const last = event.wave === rule.waves.length - 1;
      const size = Math.round(rule.waveSize + rule.perTier * tier);
      const foes = ambush(event.x, event.y, { elite: last && tier >= rule.eliteFromTier, size });
      event.wave++;
      say({ type: 'TRIAL_WAVE', id: event.id, wave: event.wave, of: rule.waves.length, foes, x: event.x, y: event.y });
    }
    const inside = alive(tamer) && Math.hypot(tamer.x - event.x, tamer.y - event.y) <= event.ring;
    if (inside) { if (event.outsideSince !== null) say({ type: 'TRIAL_BACK', id: event.id }); event.outsideSince = null; }
    else if (event.outsideSince === null) { event.outsideSince = state.time; say({ type: 'TRIAL_OUTSIDE', id: event.id, lostAt: state.time + rule.graceOutside }); }
    else if (state.time - event.outsideSince >= rule.graceOutside) { finish(event, 'FAILED', {}, say); return; }
    if (elapsed >= rule.seconds) {
      const coins = seat.systems.extraction.addCoins(Math.round(rule.coins * (1 + rule.perTierCoins * tier)));
      seat.systems.boons.earn('TRIAL');
      finish(event, 'CLEARED', { coins }, say);
    }
  }

  /** One seat's part. sctx: the seat's context (its state view, emit, systems). */
  function forSeat(sctx) {
    const st = sctx.state, say = sctx.emit, tamer = st.tamer, mate = st.partner;
    st.nearEvent = null; st.shop = null;
    const near = event => alive(tamer) && Math.hypot(tamer.x - event.x, tamer.y - event.y) <= event.reach + tamer.radius;
    const starters = {
      SPRING(event) {
        const revived = !alive(mate);
        if (revived) {
          const spot = terrain.nearestOpen(tamer.x + 14, tamer.y + 8, mate.radius, 5) ?? tamer;
          mate.x = spot.x; mate.y = spot.y; mate.hp = Math.max(1, Math.round(mate.maxHp * rules.spring.revive)); mate.cast = null; mate.order = null; mate.invulnUntil = st.time + 1;
          say({ type: 'PARTNER_UP', x: mate.x, y: mate.y, reason: 'SPRING' });
        } else sctx.heal(mate, mate.maxHp * rules.spring.heal, 'SPRING');
        sctx.heal(tamer, tamer.maxHp * rules.spring.heal, 'SPRING');
        finish(event, 'HEALED', { revived }, say);
        return true;
      },
      SHRINE(event) {
        const cost = Math.round(tamer.maxHp * rules.shrine.cost);
        if (tamer.hp <= cost) { say({ type: 'EVENT_REFUSED', id: event.id, kind: event.kind, reason: 'LIFE' }); return false; }
        tamer.hp -= cost; tamer.hitUntil = tamer.flashUntil = st.time + 0.3;
        say({ type: 'SHRINE_PAID', id: event.id, hp: cost, x: tamer.x, y: tamer.y });
        sctx.systems.boons.earn('SHRINE');
        finish(event, 'BOON', {}, say);
        return true;
      },
      CURSED(event) {
        const [low, high] = rules.cursed.coins, coins = sctx.systems.extraction.addCoins(Math.round(ctx.random.int(low, high) * (1 + rules.cursed.perTier * tier)));
        state.curses++;
        sctx.systems.boons.earn('CURSED');
        const foes = ambush(event.x, event.y, { elite: true });
        say({ type: 'CURSE', id: event.id, curses: state.curses, foes, x: event.x, y: event.y });
        finish(event, 'OPENED', { coins }, say);
        return true;
      },
      TRIAL(event) {
        event.status = 'ACTIVE'; event.startedAt = st.time; event.until = st.time + rules.trial.seconds; event.wave = 0; event.outsideSince = null; event.by = sctx.seat.id;
        remember(event);
        say({ type: 'TRIAL_START', id: event.id, x: event.x, y: event.y, ring: event.ring, until: event.until, waves: rules.trial.waves.length });
        return true;
      }
    };
    function wareFor(index) {
      const shop = st.shop;
      return shop ? shop.wares[index] ?? null : null;
    }
    return Object.freeze({
      /** Start the event the tamer stands at (spring, shrine, cursed chest, trial). */
      activate(id = st.nearEvent) {
        const event = state.events.find(entry => entry.id === id);
        if (st.status !== 'RUNNING' || !event || event.status !== 'READY' || !near(event) || !starters[event.kind]) return false;
        return starters[event.kind](event);
      },
      /** Buy ware `index` of the stall the tamer stands at, with carried coins. */
      buy(index) {
        const ware = wareFor(index), event = state.events.find(entry => entry.id === st.shop?.eventId);
        if (st.status !== 'RUNNING' || !ware || ware.sold || !event) return false;
        if (!sctx.systems.extraction.spendCoins(ware.price)) { say({ type: 'EVENT_REFUSED', id: event.id, kind: 'MERCHANT', reason: 'COINS', price: ware.price }); return false; }
        if (ware.kind === 'ITEM') sctx.systems.items.addItem(ware.id);
        else if (ware.kind === 'CHARGE') sctx.systems.items.addCharge();
        else if (ware.kind === 'PATCH') { sctx.heal(tamer, tamer.maxHp * ware.heal, 'MERCHANT'); if (alive(mate)) sctx.heal(mate, mate.maxHp * ware.heal, 'MERCHANT'); }
        else if (ware.kind === 'BOON') sctx.systems.boons.earn('MERCHANT');
        ware.sold = true;
        remember(event);
        say({ type: 'BOUGHT', id: event.id, ware: ware.id, kind: ware.kind, price: ware.price, x: tamer.x, y: tamer.y });
        return true;
      },
      /** The event this seat's tamer stands at, and a merchant's stall that opens and shuts. After the zone's step. */
      step() {
        let nearest = null, gap = Infinity;
        for (const event of state.events) {
          if (event.status !== 'READY' || !near(event)) continue;
          const far = Math.hypot(tamer.x - event.x, tamer.y - event.y);
          if (far < gap) { gap = far; nearest = event; }
        }
        const was = st.nearEvent;
        st.nearEvent = nearest?.id ?? null;
        if (st.nearEvent !== was && nearest) say({ type: 'EVENT_NEAR', id: nearest.id, kind: nearest.kind, x: nearest.x, y: nearest.y });
        // A merchant's stall is open while the tamer stands by it.
        const stall = nearest?.kind === 'MERCHANT' ? nearest : null;
        if (stall && st.shop?.eventId !== stall.id) { st.shop = { eventId: stall.id, wares: stall.wares }; say({ type: 'SHOP_OPEN', id: stall.id }); }
        else if (!stall && st.shop) { say({ type: 'SHOP_CLOSE', id: st.shop.eventId }); st.shop = null; }
      }
    });
  }

  return Object.freeze({
    forSeat,
    /** Trials running in the zone; each seat's own part steps after (forSeat().step). */
    step() { for (const event of state.events) if (event.status === 'ACTIVE' && event.kind === 'TRIAL') stepTrial(event); },
    /** A zone body's life is raised by the curses of this trip. */
    enemyHpScale: () => 1 + rules.cursed.enemyHpPerCurse * state.curses,
    carryOut: () => ({ curses: state.curses })
  });
}

export { WORLD_ZONE_SIZE };
