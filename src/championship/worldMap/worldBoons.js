// World map: boons, the choices that make one trip unlike the last (2026-12-01).
//
// Why: the trip already had a roguelike's shell (a new world each time, rising danger,
// lose what you carry) but no decision that shaped a build: a level was a flat bonus.
// Since the Owner's 2026-12-01 decision the player only walks the tamer and the partner
// fights by itself, so what the player CHOOSES is most of their say in the fight.
//
// How: at each trip level the player is offered three boons and takes one; beating an
// elite may offer better ones, beating a boss always does. A boon lasts for the trip and
// is never saved. Every boon is a row of numbers added to one table of modifiers (`mods`)
// that the fight reads at a few fixed places, so a new boon is a new row, not new code.
// Offers come from the trip's own seeded stream: the same trip offers the same boons.
//
// Design rules kept by tests and by scripts/world-map/sweep-boons.mjs:
//  - choices trade against each other (no boon is simply the best);
//  - some boons carry a cost (curse, glass);
//  - one rewards the player's own skill (a hit walked out of at the last moment).

/** Every modifier a boon may add to. The fight reads these and nothing else. */
export const WORLD_MOD_KEYS = Object.freeze([
  'partnerDamage', 'ultimateDamage', 'cooldown', 'partnerHp', 'energyRegen', 'killHeal', 'secondWind',
  'tamerHp', 'bulletWard', 'nearMissEnergy', 'magnet', 'coin', 'enemyHp', 'itemPower', 'cardCharge', 'guardAura', 'killHealTamer', 'basicHaste', 'tamerSpeed', 'dodgeCooldown'
]);
export const emptyWorldMods = () => Object.fromEntries(WORLD_MOD_KEYS.map(key => [key, 0]));

// family: which part of the trip it belongs to. rarity 1 common, 2 uncommon, 3 rare.
// max: how many times it can be taken. mods: added once per stack.
export const WORLD_BOONS = Object.freeze([
  { id: 'partner.might', family: 'PARTNER', rarity: 1, max: 5, mods: { partnerDamage: 0.12 } },
  // Shorter move cooldowns alone did little (measured: energy, not time, limits a partner's moves, and so did
  // more energy). Its plain attacks are half its damage and refill its energy, so this quickens those.
  { id: 'partner.swift', family: 'PARTNER', rarity: 1, max: 3, mods: { basicHaste: 0.2, cooldown: 0.08 } },
  // Measured: a trip ends when the TAMER falls, so a boon that only keeps the partner alive is worth nothing.
  // The partner's defensive boons therefore shelter the tamer too.
  { id: 'partner.vital', family: 'PARTNER', rarity: 1, max: 5, mods: { partnerHp: 0.18, guardAura: 0.08 } },
  { id: 'partner.ultimate', family: 'PARTNER', rarity: 2, max: 3, mods: { ultimateDamage: 0.35, energyRegen: 0.15 } },
  { id: 'partner.leech', family: 'PARTNER', rarity: 2, max: 2, mods: { killHeal: 0.04, killHealTamer: 0.02 } },
  { id: 'partner.secondWind', family: 'PARTNER', rarity: 3, max: 1, mods: { secondWind: 1 } },
  { id: 'tamer.vital', family: 'TAMER', rarity: 1, max: 4, mods: { tamerHp: 0.2 } },
  // Walking is all the player does, so walking faster is the boon they feel most (Owner 2026-12-01).
  // Three stacks make 146 px/s: just under the fastest shot (148), so shots must still be read, not outrun.
  { id: 'tamer.swift', family: 'TAMER', rarity: 1, max: 3, mods: { tamerSpeed: 0.08 } },
  { id: 'tamer.roll', family: 'TAMER', rarity: 2, max: 2, mods: { dodgeCooldown: 0.2 } },
  { id: 'tamer.ward', family: 'TAMER', rarity: 2, max: 3, mods: { bulletWard: 0.25 } },
  // The player's own skill: walk out of an announced hit in its last half second.
  { id: 'tamer.nearMiss', family: 'TAMER', rarity: 2, max: 2, mods: { nearMissEnergy: 25 } },
  { id: 'card.deck', family: 'CARD', rarity: 1, max: 3, mods: { cardCharge: 1 } },
  { id: 'supply.strong', family: 'CARD', rarity: 1, max: 2, mods: { itemPower: 0.5 } },
  { id: 'trip.magnet', family: 'TRIP', rarity: 1, max: 2, mods: { magnet: 0.25 } },
  { id: 'trip.greed', family: 'TRIP', rarity: 2, max: 3, mods: { coin: 0.25 } },
  // Costs as well as gains.
  { id: 'trip.curse', family: 'TRIP', rarity: 3, max: 2, mods: { coin: 0.45, enemyHp: 0.25 } },
  // Its price is paid by the tamer: a price on the partner's life alone was no price (measured).
  { id: 'trip.glass', family: 'TRIP', rarity: 3, max: 1, mods: { partnerDamage: 0.4, tamerHp: -0.2 } }
].map(boon => Object.freeze({ ...boon, mods: Object.freeze(boon.mods) })));
const byId = new Map(WORLD_BOONS.map(boon => [boon.id, boon]));
export const worldBoon = id => byId.get(id) ?? null;

export const WORLD_BOON_RULES = Object.freeze({
  options: 3,
  // Chance weights of each rarity, by what earned the offer.
  weights: Object.freeze({ LEVEL: [70, 26, 4], ELITE: [30, 55, 15], BOSS: [0, 60, 40],
    // Map events (worldEvents.js): what each one is worth.
    SHRINE: [0, 55, 45], CURSED: [0, 30, 70], TRIAL: [10, 60, 30], MERCHANT: [35, 50, 15] }),
  eliteChance: 0.35,
  // Each offer that shows no rare boon makes the next one likelier to; showing one resets it.
  pity: 3,
  // 'TIMED': the fight goes on and the first option is taken after this long (nothing can hang).
  // 'PAUSE': the fight waits for the choice.
  seconds: 8,
  caps: Object.freeze({ cooldown: 0.5, bulletWard: 0.6, guardAura: 0.3, basicHaste: 0.5, tamerSpeed: 0.24, dodgeCooldown: 0.5 }),
  guardRange: 90        // how near its partner a tamer must stand to be sheltered
});

/** Fill `mods` from the boons taken: { id: stacks } or a Map. The fight calls this before it places its first body. */
export function fillWorldMods(mods, taken, rules = WORLD_BOON_RULES) {
  for (const key of WORLD_MOD_KEYS) mods[key] = 0;
  for (const [id, stacks] of taken instanceof Map ? taken : Object.entries(taken ?? {})) {
    const boon = byId.get(id);
    if (!boon || !(stacks > 0)) continue;
    for (const [key, value] of Object.entries(boon.mods)) mods[key] += value * Math.min(boon.max, stacks);
  }
  for (const [key, cap] of Object.entries(rules.caps)) mods[key] = Math.min(cap, mods[key]);
  return mods;
}

/**
 * ctx: the fight's context. mods: the table the fight reads (filled in place).
 * choice: 'TIMED' (default), 'PAUSE', or 'OFF' (no offers at all).
 * extra: mods that come from outside the boons (a talent), added on top of them and past their caps.
 */
export function createWorldBoons(ctx, mods, { choice = 'TIMED', rules = WORLD_BOON_RULES, extra = null } = {}) {
  const { state, carry, random, emit } = ctx;
  // Each seat of a shared zone rolls its own offers (WORLD_ONLINE_20261218); one person's stream keeps its old name.
  const stream = random.fork(ctx.boonStream ?? 'boons');
  const taken = new Map(Object.entries(carry?.boons ?? {}).filter(([id, stacks]) => byId.has(id) && stacks > 0).map(([id, stacks]) => [id, Math.min(byId.get(id).max, stacks)]));
  const queue = [...(carry?.boonQueue ?? [])];
  let pity = carry?.boonPity ?? 0, offerSerial = carry?.boonSerial ?? 0;
  state.boons = []; state.offer = null; state.boonChoice = choice === 'PAUSE' ? 'PAUSE' : 'TIMED';

  function recompute() {
    fillWorldMods(mods, taken, rules);
    // WORLD_ONLINE_20261218: a talent used to be wiped here, so 疾步 never made the tamer faster on the world map.
    for (const [key, value] of Object.entries(extra ?? {})) mods[key] += value;
    state.boons.length = 0;
    for (const [id, stacks] of taken) { const boon = byId.get(id); state.boons.push({ id, stacks, max: boon.max, family: boon.family, rarity: boon.rarity }); }
  }

  function roll(reason) {
    const weights = rules.weights[reason] ?? rules.weights.LEVEL, open = WORLD_BOONS.filter(boon => (taken.get(boon.id) ?? 0) < boon.max);
    const options = [];
    for (let slot = 0; slot < rules.options; slot++) {
      const left = open.filter(boon => !options.includes(boon.id));
      if (!left.length) break;
      // A boss's first option is always a rare one, when one is left.
      const forced = (reason === 'BOSS' || reason === 'CURSED') && slot === 0 && left.some(boon => boon.rarity === 3);
      const table = left.map(boon => [forced ? (boon.rarity === 3 ? 1 : 0) : weights[boon.rarity - 1] + (boon.rarity === 3 ? pity * rules.pity : 0), boon.id]).filter(([weight]) => weight > 0);
      if (!table.length) break;
      options.push(stream.weighted(table));
    }
    pity = options.some(id => byId.get(id).rarity === 3) ? 0 : pity + 1;
    return options;
  }
  function present() {
    while (!state.offer && queue.length) {
      const reason = queue.shift(), options = roll(reason);
      if (options.length < 2) continue;      // nothing left worth a choice
      state.offer = { id: ++offerSerial, reason, options, until: state.time + rules.seconds };
      emit({ type: 'BOON_OFFER', id: state.offer.id, reason, options: [...options], pause: state.boonChoice === 'PAUSE' });
    }
  }
  function choose(index) {
    const offer = state.offer, id = offer?.options[index];
    if (!id) return false;
    const boon = byId.get(id), stacks = (taken.get(id) ?? 0) + 1;
    taken.set(id, stacks);
    state.offer = null;
    recompute();
    ctx.refreshStats();
    // A deck boon also hands out its charges at once.
    if (boon.mods.cardCharge) for (let n = 0; n < boon.mods.cardCharge * state.hand.length; n++) ctx.systems.items.addCharge();
    emit({ type: 'BOON_TAKEN', id, stacks, family: boon.family, rarity: boon.rarity, x: state.tamer.x, y: state.tamer.y });
    present();
    return true;
  }

  recompute();
  return Object.freeze({
    choose,
    /** Something earned a choice: 'LEVEL', 'ELITE' (by chance) or 'BOSS'. */
    earn(reason) {
      if (choice === 'OFF') return;          // measuring one boon at a time (sweep-boons.mjs)
      if (reason === 'ELITE' && !stream.chance(rules.eliteChance)) return;
      queue.push(reason);
      present();
    },
    /** True while the fight must wait for the player. */
    waiting: () => state.offer !== null && state.boonChoice === 'PAUSE',
    step() {
      if (state.offer && state.boonChoice === 'TIMED' && state.time >= state.offer.until) choose(0);
    },
    /** Called once the other systems exist: offers carried over from the last zone show again. */
    resume() { present(); },
    carryOut: () => ({ boons: Object.fromEntries(taken), boonQueue: [...(state.offer ? [state.offer.reason] : []), ...queue], boonPity: pity, boonSerial: offerSerial })
  });
}
