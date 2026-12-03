// World map battle: every number of the field fight in one place (batch 2, 2026-11-30).
//
// Product-authored for this mode. Nothing here converts a partner's individual stats:
// the player's partner arrives as an arena profile (contracts/productArenaProfile.js)
// and its moves are the 3v3's own; this file only says how far a field differs from an
// arena (distances, how much life a long trip needs) and how strong the mode's own
// enemies are. Distances are hunt world px (16 px a tile), times are seconds.

export const WORLD_BATTLE_RULES = Object.freeze({
  // A 3v3 arena is wider than what a phone shows of a zone, so reaches shrink.
  arenaDistance: 0.42,
  tamer: Object.freeze({ hp: 200, speed: 118, radius: 5, hurtPause: 0.45, pickup: 24, magnet: 64,
    // The player's own dodge (Owner 2026-12-01): a short dash the way they are walking, on a cooldown.
    // Nothing touches the tamer while it lasts, so it can go THROUGH a hit, not only away from one.
    dodge: Object.freeze({ distance: 64, seconds: 0.16, cooldown: 2.2 }) }),
  // Recall (Owner 2026-12-01): the partner drops what it chases, runs back (no teleport, no shield) and
  // deals with whoever is near its tamer, for this long or until the player points at an enemy again.
  recall: Object.freeze({ seconds: 8, pace: 1.3, arrive: 46 }),
  // One minion in this many goes for the tamer instead of whoever is nearest: the pack gets behind you
  // while your partner is busy. Every other minion a boss calls does too.
  hunterEvery: 3,
  partner: Object.freeze({
    hpScale: 3.0, speedScale: 0.62, radius: 6, think: 0.18,
    energyMax: 100, energyRegen: 14, energyDelay: 0.6, basicEnergy: 5,
    // How far from its tamer a partner goes: a phone shows about 250 px to each side, and a
    // balanced partner should stay in the picture. Only an attacking one may leave it.
    aggro: 190, leash: 230, guardRing: 96, attackLeash: 380, followGap: 30,
    dodgeLead: 0.9, downSeconds: 0, reviveShare: 0.5
  }),
  // Trip level: earned in the trip, gone when it ends. A modifier on top of the profile.
  level: Object.freeze({ max: 20, xpBase: 36, xpPower: 1.55, partnerPerLevel: 0.07, tamerPerLevel: 0.05, healShare: 0.25 }),
  xp: Object.freeze({ MINION: 6, ELITE: 34, BOSS: 220, RIVAL_PARTNER: 60, RIVAL_TAMER: 0 }),
  coins: Object.freeze({ MINION: [3, 7], ELITE: [28, 46], BOSS: [260, 380] }),
  damage: Object.freeze({ variance: 0.1, critChance: 0.08, critMultiplier: 1.5, weakPercent: 150, resistPercent: 75 }),

  // How strong the zone's own bodies are: a base, raised by the zone's tier and the danger level.
  scaling: Object.freeze({ hpPerTier: 0.16, attackPerTier: 0.1, hpPerDanger: 0.1, attackPerDanger: 0.08 }),
  minion: Object.freeze({
    hp: 46, speed: 86, radius: 5, guard: 1, aggro: 176, leash: 340, think: 0.32,
    // KITE keeps its distance and shoots; RUSH closes in and bites.
    kite: Object.freeze({ near: 78, far: 128, fireEvery: [1.7, 2.5] }),
    rush: Object.freeze({ reach: 20, biteEvery: 1.25, biteWindup: 0.32, bite: 7 })
  }),
  elite: Object.freeze({ hp: 320, speed: 78, radius: 7, guard: 1.15, aggro: 200, leash: 380, think: 0.2, attackGap: [1.5, 2.3], escort: [3, 5] }),
  boss: Object.freeze({
    hp: 2400, speed: 44, radius: 14, guard: 1.3, aggro: 270, leash: 300, think: 0.2, attackGap: [1.7, 2.4],
    escort: [4, 8], phases: Object.freeze([0.66, 0.33]), phaseSummon: [3, 5], phaseHaste: 0.86, comboGap: 0.42, comboChance: [0.2, 0.55, 0.85]
  }),

  // Minion fire: plain patterns of plain bullets. `cap` is every bullet alive in the zone.
  bullets: Object.freeze({ cap: 160, radius: 3.2, life: 2.4 }),
  patterns: Object.freeze({
    AIMED: Object.freeze({ shots: 1, spread: 0, speed: 132, damage: 6, repeat: 1 }),
    BURST: Object.freeze({ shots: 1, spread: 0, speed: 148, damage: 5, repeat: 3, repeatGap: 0.14 }),
    FAN: Object.freeze({ shots: 3, spread: 0.34, speed: 118, damage: 5, repeat: 1 }),
    WIDE: Object.freeze({ shots: 5, spread: 0.3, speed: 104, damage: 5, repeat: 1 }),
    RING: Object.freeze({ shots: 10, spread: Math.PI * 2 / 10, speed: 92, damage: 5, repeat: 1, ring: true })
  }),
  // Which pattern a minion gets: easy ones near the start, the full set further out.
  patternsByTier: Object.freeze([['AIMED', 'FAN'], ['AIMED', 'FAN', 'BURST'], ['FAN', 'BURST', 'WIDE'], ['FAN', 'BURST', 'WIDE', 'RING']]),
  rushShare: 0.3,

  // Elite and boss attacks (Owner 2026-11-30: bigger areas, more variety, wind-ups like a
  // hunting-action or souls-like boss). An attack is a string of BEATS. Each beat is one
  // area announced on the ground that lands `at` seconds after the attack starts:
  //   shape   CIRCLE, CONE, LINE, RING, or VOLLEY (rings of plain shots, no ground mark)
  //   aim     TARGET (under the foe), SELF, AIM (from the body toward the foe), MARCH
  //           (a circle `ahead` px down the aim line)
  //   lead    seconds before it lands that its mark appears (default: the whole wait)
  //   lock    the mark creeps after the foe (tracking.chase px/s, or turns tracking.swing
  //           rad/s) until this long before it lands, then commits. A foe who keeps
  //           walking gets out; one who steps aside and stops is caught up.
  //           No `lock`: the mark is placed once and never moves.
  //   turn    radians off the aim line (mirrored at random per attack)
  //   fixed   keep the aim the attack started with (sweeps, crosses)
  //   dash    the body runs down its own line as it lands; leap: it lands on its circle
  // `range` is the distance band at which the body chooses the attack; `spent` is how
  // long it stands open afterwards (it takes more damage then: the reward for dodging);
  // `tell` names the wind-up pose for the scene; `weight` is how hard it lands.
  attacks: Object.freeze({
    // ---- elites ----
    SLAM: { tell: 'RAISE', range: [0, 190], spent: 0.7, weight: 2, beats: [{ shape: 'CIRCLE', at: 1.05, radius: 72, lock: 0.4, damage: 34 }] },
    SWEEP: { tell: 'TWIST', range: [0, 130], spent: 0.7, weight: 2, beats: [{ shape: 'CONE', at: 1.0, radius: 155, spread: 0.8, lock: 0.35, damage: 32 }] },
    CHARGE: { tell: 'CROUCH', range: [90, 280], spent: 1.0, weight: 2, beats: [{ shape: 'LINE', at: 1.15, length: 310, halfWidth: 24, lock: 0.4, dash: true, damage: 38 }] },
    BURSTING: { tell: 'SWELL', range: [0, 100], spent: 0.9, weight: 2, beats: [{ shape: 'CIRCLE', aim: 'SELF', at: 1.2, radius: 125, damage: 36 }] },
    DOUBLE_SWIPE: { tell: 'TWIST', range: [0, 130], spent: 0.9, weight: 2, beats: [
      { shape: 'CONE', at: 0.95, turn: -0.45, radius: 145, spread: 0.6, lock: 0.3, damage: 24 },
      { shape: 'CONE', at: 1.6, lead: 0.55, turn: 0.45, radius: 145, spread: 0.6, lock: 0.25, damage: 26 }] },
    POUNCE: { tell: 'CROUCH', range: [100, 260], spent: 1.0, weight: 2, beats: [{ shape: 'CIRCLE', at: 1.1, radius: 66, lock: 0.35, leap: true, damage: 36 }] },
    ERUPT: { tell: 'STOMP', range: [80, 300], spent: 0.8, weight: 2, beats: [
      { shape: 'CIRCLE', aim: 'MARCH', ahead: 80, at: 1.0, radius: 46, damage: 26 },
      { shape: 'CIRCLE', aim: 'MARCH', ahead: 160, at: 1.25, lead: 0.8, radius: 46, fixed: true, damage: 26 },
      { shape: 'CIRCLE', aim: 'MARCH', ahead: 240, at: 1.5, lead: 0.8, radius: 46, fixed: true, damage: 26 }] },
    RINGPULSE: { tell: 'SWELL', range: [0, 140], spent: 0.9, weight: 2, beats: [{ shape: 'RING', at: 1.15, inner: 52, radius: 165, damage: 32 }] },

    // ---- bosses ----
    QUAKE: { tell: 'RAISE', range: [0, 320], spent: 0.8, weight: 3, beats: [{ shape: 'CIRCLE', at: 1.35, radius: 110, lock: 0.45, damage: 54 }] },
    CLEAVE: { tell: 'TWIST', range: [0, 220], spent: 0.9, weight: 3, beats: [{ shape: 'CONE', at: 1.3, radius: 270, spread: 0.85, lock: 0.4, damage: 52 }] },
    RAIL: { tell: 'BREATH', range: [120, 460], spent: 1.0, weight: 3, beats: [{ shape: 'LINE', at: 1.4, length: 440, halfWidth: 34, lock: 0.45, damage: 56 }] },
    // Stand close: the eye of the ring is safe.
    RINGWAVE: { tell: 'SWELL', range: [0, 200], spent: 1.0, weight: 3, beats: [{ shape: 'RING', at: 1.35, inner: 74, radius: 240, damage: 48 }] },
    // Get away from it.
    CRATER: { tell: 'RAISE', range: [0, 150], spent: 1.1, weight: 3, beats: [{ shape: 'CIRCLE', aim: 'SELF', at: 1.45, radius: 175, damage: 60 }] },
    // Two slams that follow the foe, then a long hold before the big one round itself.
    TRIPLE_SLAM: { tell: 'RAISE', range: [0, 300], spent: 1.6, weight: 3, beats: [
      { shape: 'CIRCLE', at: 1.15, radius: 84, lock: 0.35, damage: 36 },
      { shape: 'CIRCLE', at: 1.95, lead: 0.8, radius: 80, damage: 40 },
      { shape: 'CIRCLE', aim: 'SELF', at: 3.05, lead: 1.0, radius: 190, damage: 58 }] },
    // It holds the swing and keeps turning with the foe until the last third of a second.
    DELAYED_CLEAVE: { tell: 'HOLD', range: [0, 240], spent: 1.3, weight: 3, beats: [{ shape: 'CONE', at: 2.1, radius: 280, spread: 0.95, lock: 0.32, damage: 62 }] },
    // A spin close in, then the shock runs outward: stay near after the first.
    TAIL_SPIN: { tell: 'SPIN', range: [0, 170], spent: 1.2, weight: 3, beats: [
      { shape: 'CIRCLE', aim: 'SELF', at: 1.0, radius: 150, damage: 44 },
      { shape: 'RING', at: 1.75, lead: 0.7, inner: 150, radius: 285, damage: 44 }] },
    // Come in, then get out.
    IN_AND_OUT: { tell: 'SWELL', range: [0, 260], spent: 1.2, weight: 3, beats: [
      { shape: 'RING', at: 1.35, inner: 84, radius: 260, damage: 46 },
      { shape: 'CIRCLE', aim: 'SELF', at: 2.15, lead: 0.75, radius: 120, damage: 50 }] },
    LEAP: { tell: 'CROUCH', range: [140, 460], spent: 1.4, weight: 3, beats: [
      { shape: 'CIRCLE', at: 1.55, radius: 125, lock: 0.5, leap: true, damage: 58 },
      { shape: 'RING', at: 2.15, lead: 0.6, inner: 120, radius: 235, damage: 40 }] },
    DOUBLE_CHARGE: { tell: 'CROUCH', range: [120, 420], spent: 1.5, weight: 3, beats: [
      { shape: 'LINE', at: 1.25, length: 400, halfWidth: 30, lock: 0.4, dash: true, damage: 50 },
      { shape: 'LINE', at: 2.55, lead: 1.0, length: 400, halfWidth: 30, lock: 0.4, dash: true, damage: 50 }] },
    // A breath swept across: five narrow cones, one after another.
    BREATH: { tell: 'BREATH', range: [0, 340], spent: 1.3, weight: 3, beats: [-0.8, -0.4, 0, 0.4, 0.8].map((turn, index) => (
      { shape: 'CONE', at: 1.25 + index * 0.24, lead: 0.75, turn, fixed: true, radius: 320, spread: 0.24, damage: 30 })) },
    // The ground bursts in a row toward the foe.
    ERUPTIONS: { tell: 'STOMP', range: [100, 440], spent: 1.0, weight: 3, beats: [70, 140, 210, 280, 350, 420].map((ahead, index) => (
      { shape: 'CIRCLE', aim: 'MARCH', ahead, at: 1.15 + index * 0.2, lead: 0.75, fixed: true, radius: 58, damage: 34 })) },
    // A plus, then a saltire: the gaps of the first are the lines of the second.
    CROSS: { tell: 'RAISE', range: [0, 300], spent: 1.2, weight: 3, beats: [
      ...[0, 1, 2, 3].map(k => ({ shape: 'LINE', at: 1.4, turn: k * Math.PI / 2, fixed: true, length: 330, halfWidth: 28, damage: 46 })),
      ...[0, 1, 2, 3].map(k => ({ shape: 'LINE', at: 2.3, lead: 0.9, turn: Math.PI / 4 + k * Math.PI / 2, fixed: true, length: 330, halfWidth: 28, damage: 46 }))] },
    // Three rings of plain shots after a roar: nothing on the ground, read the gaps.
    STARFALL: { tell: 'ROAR', range: [0, 420], spent: 1.0, weight: 3, beats: [
      { shape: 'VOLLEY', at: 1.0, shots: 16, speed: 92, damage: 7 },
      { shape: 'VOLLEY', at: 1.45, shots: 16, speed: 92, damage: 7, turn: 0.196 },
      { shape: 'VOLLEY', at: 1.9, shots: 16, speed: 92, damage: 7 }] }
  }),
  eliteAttacks: Object.freeze(['SLAM', 'SWEEP', 'CHARGE', 'BURSTING', 'DOUBLE_SWIPE', 'POUNCE', 'ERUPT', 'RINGPULSE']),
  bossAttacks: Object.freeze(['QUAKE', 'CLEAVE', 'RAIL', 'RINGWAVE', 'CRATER', 'TRIPLE_SLAM', 'DELAYED_CLEAVE', 'TAIL_SPIN', 'IN_AND_OUT', 'LEAP',
    'DOUBLE_CHARGE', 'BREATH', 'ERUPTIONS', 'CROSS', 'STARFALL']),
  // How many of its kind's attacks one body knows; a boss learns one more at each phase.
  attackKit: Object.freeze({ ELITE: 3, BOSS: 5, bossPerPhase: 1 }),
  spentBonus: 1.25,
  // How fast a tracking mark follows: slower than a tamer walks (118 px/s), so walking away works.
  tracking: Object.freeze({ chase: 40, swing: 0.7 }),

  // Staying longer makes the zone harder (Owner: 「要讓玩家懂得知難而退」).
  danger: Object.freeze({ every: 120, max: 10, packGrowth: 3, ambushSize: [3, 5], ambushRange: [230, 320], eliteAmbushFrom: 4 }),
  respawn: Object.freeze({ base: 95, perDanger: 6, least: 35, away: 430 }),
  activeRadius: 720,          // bodies further than this from the tamer sleep
  aliveCap: 44,               // wild bodies alive in a zone at once

  // Burst gauge per point of damage. A trip is long, so it fills from the fight as a
  // whole (about a minute of it), not from one target's life as in a 3v3 round.
  burst: Object.freeze({ perDealt: 0.035, perTaken: 0.12, perTamerTaken: 0.2, healShare: 0.25 }),
  status: Object.freeze({
    burn: Object.freeze({ seconds: 3.6, perSecond: 5 }),
    slow: Object.freeze({ seconds: 1.6, move: 0.55 }),
    root: Object.freeze({ seconds: 1.2 }),
    freeze: Object.freeze({ seconds: 1.4 }),
    paralyze: Object.freeze({ seconds: 3.0, move: 0.65 }),
    poison: Object.freeze({ seconds: 4.5, share: 0.018 }),
    // A boss shrugs off most of a hold; an elite half of it.
    holdScale: Object.freeze({ MINION: 1, ELITE: 0.5, BOSS: 0.2, RIVAL_PARTNER: 0.6, RIVAL_TAMER: 0.6, PARTNER: 1, TAMER: 1 })
  }),
  chest: Object.freeze({ openSeconds: 1.5, reach: 26 })
});

export const WORLD_STRATEGIES = Object.freeze(['BALANCED', 'GUARD', 'ATTACK']);

/** XP a trip level needs to reach the next one. */
export const worldXpToNext = (level, rules = WORLD_BATTLE_RULES) => Math.round(rules.level.xpBase * Math.pow(level, rules.level.xpPower));

/** Life and hit strength of a zone body of `tier` at `danger`. */
export function worldEnemyScale(tier, danger, rules = WORLD_BATTLE_RULES) {
  const s = rules.scaling, level = Math.max(0, danger - 1);
  return { hp: (1 + s.hpPerTier * tier) * (1 + s.hpPerDanger * level), attack: (1 + s.attackPerTier * tier) * (1 + s.attackPerDanger * level) };
}
