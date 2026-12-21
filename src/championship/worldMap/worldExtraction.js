// World map: what the trip is carrying, what is safe, and the way out (batch 3, 2026-11-30).
//
// Owner's rule: everything picked up in a trip is only "carried". It becomes the
// player's at an extraction point; a tamer knocked out loses all that is carried and
// the trip ends. An extraction point lets the player bank and stay, or bank and leave.
// Partner experience is kept either way, and supplements the player brought are only
// charged for what was used (both: defaults stated in the plan).
//
// This system owns coins and the bank/leave/lose flow; the item piles live in
// worldItems.js and follow the same three steps.

import { worldEntrantsLeft, worldSeatCount } from './worldEntrants.js';

export const WORLD_EXTRACTION_RULES = Object.freeze({
  radius: 44,           // world px round the point
  seconds: 3,           // standing still inside, unhurt, to open it
  calm: 1.2             // seconds without being hit before the count starts again
});

/**
 * Which way is out of a zone: here (point: the zone's extraction point, or null), or the neighbouring zone on
 * the shortest road to a zone that has one. world: buildTripWorld() or null.
 */
export function worldExtractionHint(zone, world, point) {
  if (point) return { here: true, mapId: zone.mapId, x: point.x, y: point.y, steps: 0 };
  if (!world) return null;
  const byMap = new Map(world.zones.map(entry => [entry.mapId, entry]));
  const seen = new Map([[zone.mapId, null]]), queue = [zone.mapId];
  for (let head = 0; head < queue.length; head++) {
    const at = byMap.get(queue[head]);
    if (at.spawns?.extraction && at.mapId !== zone.mapId) {
      let step = at.mapId, steps = 1;
      while (seen.get(step) !== zone.mapId) { step = seen.get(step); steps++; }
      const exit = zone.exits.find(candidate => candidate.toMap === step);
      return { here: false, mapId: at.mapId, via: step, side: exit?.side ?? null, steps };
    }
    for (const exit of at.exits) if (!seen.has(exit.toMap)) { seen.set(exit.toMap, at.mapId); queue.push(exit.toMap); }
  }
  return null;
}

export function createWorldExtraction(ctx, rules = WORLD_EXTRACTION_RULES) {
  const { state, zone, carry, world, emit, alive } = ctx;
  const carried = { coins: carry?.carried?.coins ?? 0 };
  const banked = { coins: carry?.banked?.coins ?? 0 };
  let hurtAt = -Infinity, coinBonus = carry?.coinBonus ?? 0;

  const point = zone.spawns?.extraction ?? null;
  state.extraction = point ? { x: point.x, y: point.y, radius: rules.radius, progress: 0, open: false, banks: ctx.memory.extractionUsed ?? 0 } : null;
  state.carried = carried; state.banked = banked; state.coins = carried.coins;

  // Which way is out: here, or the neighbouring zone on the shortest road to a zone that has a point.
  const hint = () => worldExtractionHint(zone, world, state.extraction);

  function summary() {
    const items = ctx.systems?.items;
    return {
      result: state.status, time: state.time, level: state.level, kills: state.kills, bossKills: state.bossKills, danger: state.danger,
      partnerDowns: state.partner.downs,
      banked: { coins: banked.coins, items: items ? items.pile('banked') : {} },
      carried: { coins: carried.coins, items: items ? items.pile('found') : {} },
      // Supplements of the player's own that the trip used up.
      spent: items ? items.pile('spent') : {},
      // WORLD_SIXTEEN_20261218: the trip's seats (how many people, how many played by the game) and who is still on it.
      entrants: { ...worldSeatCount(state.rivals), left: worldEntrantsLeft(state.rivals, state.status !== 'DEFEATED' && state.status !== 'EXTRACTED') }
    };
  }

  function bank() {
    const point = state.extraction;
    if (state.status !== 'RUNNING' || !point?.open) return false;
    const coins = carried.coins, items = ctx.systems.items.bank();
    banked.coins += coins; carried.coins = 0; state.coins = 0;
    point.banks++; ctx.memory.extractionUsed = point.banks;
    emit({ type: 'BANKED', coins, items, total: banked.coins, x: point.x, y: point.y });
    return true;
  }

  return Object.freeze({
    carried, banked, hint, summary, bank,
    /** Coins picked up. Returns what was added (a tamer card can raise it). */
    addCoins(amount) {
      const gained = Math.round(amount * (1 + coinBonus + (ctx.mods?.coin ?? 0)));
      carried.coins += gained; state.coins = carried.coins;
      return gained;
    },
    raiseCoinBonus(share) { coinBonus += share; },
    /** Pay from what is carried (a merchant). False, and nothing taken, when there is not enough. */
    spendCoins(amount) {
      if (!(amount > 0) || carried.coins < amount) return false;
      carried.coins -= amount; state.coins = carried.coins;
      emit({ type: 'COINS_SPENT', amount, left: carried.coins });
      return true;
    },
    /** Being hit restarts the count: a way out is not a place to hide. */
    interrupt() {
      hurtAt = state.time;
      const point = state.extraction;
      if (point && (point.progress > 0 || point.open)) { point.progress = 0; if (point.open) { point.open = false; emit({ type: 'EXTRACT_CLOSED', reason: 'HIT' }); } }
    },
    step(dt) {
      const point = state.extraction, tamer = state.tamer;
      if (!point || !alive(tamer)) return;
      const inside = Math.hypot(tamer.x - point.x, tamer.y - point.y) <= point.radius;
      if (!inside) { if (point.open) emit({ type: 'EXTRACT_CLOSED', reason: 'LEFT' }); point.progress = 0; point.open = false; return; }
      if (point.open || state.time - hurtAt < rules.calm) return;
      point.progress = Math.min(1, point.progress + dt / rules.seconds);
      if (point.progress >= 1) { point.open = true; emit({ type: 'EXTRACT_READY', x: point.x, y: point.y, carried: summary().carried }); }
    },
    /** Bank everything and end the trip. */
    leave() {
      if (!bank()) return false;
      state.status = 'EXTRACTED';
      emit({ type: 'RUN_END', result: 'EXTRACTED', summary: summary() });
      return true;
    },
    /** The tamer fell: what was carried is gone. Called before the status changes. */
    lose() {
      const coins = carried.coins, items = ctx.systems.items.lose();
      carried.coins = 0; state.coins = 0;
      emit({ type: 'CARRIED_LOST', coins, items });
    },
    carryOut: () => ({ carried: { coins: carried.coins }, banked: { coins: banked.coins }, coinBonus })
  });
}

/**
 * What a finished trip pays, from summary(): the player's own rewards owner applies it.
 * Banked loot is the player's; carried loot is only theirs if the trip ended at an
 * extraction point (leave() banks it first, so it is already inside `banked`).
 */
export function worldTripPayout(summary) {
  const bits = Math.max(0, Math.round(summary?.banked?.coins ?? 0));
  const items = {}, spent = {};
  for (const [id, count] of Object.entries(summary?.banked?.items ?? {})) if (count > 0) items[id] = count;
  for (const [id, count] of Object.entries(summary?.spent ?? {})) if (count > 0) spent[id] = count;
  return {
    extracted: summary?.result === 'EXTRACTED', bits, items, spent,
    // Experience is kept whether or not the tamer got out.
    battle: { kills: summary?.kills ?? 0, bossKills: summary?.bossKills ?? 0, level: summary?.level ?? 1, seconds: Math.round(summary?.time ?? 0) }
  };
}
