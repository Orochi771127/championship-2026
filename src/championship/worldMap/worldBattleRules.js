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
  tamer: Object.freeze({ hp: 200, speed: 118, radius: 5, hurtPause: 0.45, pickup: 24, magnet: 64 }),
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

  // Elite and boss attacks. `warn` is the wind-up the player gets to walk out; `weight`
  // tells the scene how hard it lands (hit-stop, shake, ground mark, sound).
  attacks: Object.freeze({
    SLAM: Object.freeze({ shape: 'CIRCLE', at: 'TARGET', radius: 46, warn: 0.9, damage: 34, range: 170, weight: 2 }),
    SWEEP: Object.freeze({ shape: 'CONE', radius: 120, spread: 0.6, warn: 0.85, damage: 32, range: 105, weight: 2 }),
    CHARGE: Object.freeze({ shape: 'LINE', length: 210, halfWidth: 18, warn: 0.95, damage: 38, range: 200, dash: true, weight: 2 }),
    BURSTING: Object.freeze({ shape: 'CIRCLE', at: 'SELF', radius: 84, warn: 1.0, damage: 36, range: 74, weight: 2 }),
    QUAKE: Object.freeze({ shape: 'CIRCLE', at: 'TARGET', radius: 66, warn: 1.1, damage: 52, range: 260, weight: 3 }),
    CLEAVE: Object.freeze({ shape: 'CONE', radius: 190, spread: 0.66, warn: 1.05, damage: 50, range: 170, weight: 3 }),
    RAIL: Object.freeze({ shape: 'LINE', length: 300, halfWidth: 24, warn: 1.1, damage: 54, range: 280, weight: 3 }),
    RINGWAVE: Object.freeze({ shape: 'RING', inner: 60, radius: 160, warn: 1.15, damage: 46, range: 170, weight: 3 }),
    CRATER: Object.freeze({ shape: 'CIRCLE', at: 'SELF', radius: 118, warn: 1.2, damage: 58, range: 110, weight: 3 }),
    // Three marks at once: one under each foe it can see, landing a beat apart.
    BARRAGE: Object.freeze({ shape: 'CIRCLE', at: 'EACH', radius: 44, warn: 0.95, stagger: 0.28, marks: 3, damage: 40, range: 300, weight: 2 })
  }),
  eliteAttacks: Object.freeze(['SLAM', 'SWEEP', 'CHARGE', 'BURSTING']),
  bossAttacks: Object.freeze(['QUAKE', 'CLEAVE', 'RAIL', 'RINGWAVE', 'CRATER', 'BARRAGE']),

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
