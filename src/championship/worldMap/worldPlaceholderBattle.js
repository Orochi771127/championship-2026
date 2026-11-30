// World map: the PLACEHOLDER zone battle (batch 1, 2026-11-30).
//
// The zone scene talks to a battle only through createZoneBattle (WORLD_MAP_WORK_SPLIT_2026-11-30).
// Batch 2 replaces this file's body with the real battle rules and deletes worldPrototypeSim.js.
// Until then this adapter turns one zone's trip placements into the prototype simulation, so
// batch 1's walking, exits, warps, fog and HUD can be played end to end.

import { createWorldPrototypeSim } from './worldPrototypeSim.js';

/**
 * terrain: createWorldZoneTerrain(). zone: a buildTripWorld() zone (with spawns). entry: {x, y}.
 * carry: the previous zone's carryOut(), or null. partner: {speciesId, ...} (unused here).
 */
export function createZoneBattle({ terrain, zone, entry, carry = null, partner = null, seed = 1 }) {
  const spawns = zone.spawns ?? { packs: [], chests: [], boss: null, extraction: null };
  const start = terrain.nearestOpen(entry.x, entry.y, 6, 30) ?? entry;
  const sim = createWorldPrototypeSim({
    terrain, start, seed, carry,
    packs: spawns.packs.map(pack => ({ x: pack.x, y: pack.y, minions: pack.size, elite: pack.elite })),
    boss: spawns.boss ? { x: spawns.boss.x, y: spawns.boss.y, minions: 4 } : null,
    chests: spawns.chests
  });
  return Object.freeze({
    state: sim.state,
    partner,
    step: (dt, input) => sim.step(dt, input),
    takeEvents: () => sim.takeEvents(),
    setStrategy: id => sim.setStrategy(id),
    focus: id => sim.focus(id),
    castSkill: () => sim.castSkill(),
    burst: () => false,
    carryOut: () => sim.carryOut(),
    place: (x, y) => sim.place(x, y)
  });
}
