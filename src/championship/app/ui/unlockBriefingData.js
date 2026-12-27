// ONBOARDING_UNLOCK_BRIEFING_20261227: structured data for the 3-second Ai-chan
// Feature Unlock Briefing cards and the anytime-accessible Rookie Playbook.
// Every icon & screenshot points strictly to existing allowlisted production art.

export const UNLOCK_BRIEFING_IDS = Object.freeze([
  "SYNC_TOWER",
  "FUSION",
  "SHOP",
  "JOURNEY",
  "GACHA",
  "CAGE_LAYOUT",
  "ARENA",
  "TALENTS",
  "WORLD_MAP",
  "CHAMPIONSHIP"
]);

export const BRIEFING_ICONS = Object.freeze({
  tower: "assets/production/ui/talent-icons-r1/trader.tower_96.webp",
  patrol: "assets/production/ui/talent-icons-r1/trader.patrol_96.webp",
  exp: "assets/production/ui/tamer-emblems-r1/exp-crystal_96.webp",
  starOn: "assets/production/ui/tamer-emblems-r1/star-on_96.webp",
  starBurst: "assets/production/ui/tamer-emblems-r1/star-burst_96.webp",
  evolve: "assets/production/ui/tamer-emblems-r1/evolve-ready_96.webp",
  lock: "assets/production/ui/ui-icons-r2/lock.webp",
  lockLevel: "assets/production/ui/tamer-emblems-r1/lock-level_96.webp",
  fusion: "assets/production/ui/talent-icons-r1/breeder.syncFusion_96.webp",
  care: "assets/production/ui/talent-icons-r1/breeder.care_96.webp",
  hunt: "assets/production/ui/talent-icons-r1/hunter.chainHunt_96.webp",
  rope: "assets/production/ui/talent-icons-r1/hunter.ropeCare_96.webp",
  battle: "assets/production/ui/ui-icons-r1/battle.webp",
  arena: "assets/production/ui/online-ways-r1/arena.webp",
  gacha: "assets/production/ui/cyber-gacha-r1/gacha_ticket.webp",
  furnace: "assets/production/ui/cyber-gacha-r1/synth_furnace.webp",
  home: "assets/production/ui/ui-icons-r2/home-cozy.webp",
  altar: "assets/production/ui/ui-icons-r2/altar.webp",
  cardPlus: "assets/production/ui/world-loot-r1/card-plus_128.webp",
  lootBag: "assets/production/ui/wave-run-r1/loot-bag.webp",
  skillCard: "assets/production/ui/skill-cards-r1/commander.awaken_128.webp",
  tamerBadge: "assets/production/ui/tamer-emblems-r1/tamer-level-badge_96.webp",
  trophy: "assets/production/ui/ui-icons-r1/trophy.webp",
  titles: "assets/production/ui/ui-icons-r1/titles.webp",
  gift: "assets/production/ui/ui-icons-r1/gift.webp",
  lightning: "assets/production/ui/ui-icons-r2/lightning.webp",
  bits: "assets/production/public-media-clean-20261017/currency-hud-r1/bits-24.png"
});

const SHOTS = Object.freeze({
  journey: "assets/production/ui/mode-cards-r1/journey-1.webp",
  gacha: "assets/production/ui/mode-cards-r1/gacha-1.webp",
  cage: "assets/production/ui/mode-cards-r1/cage-1.webp",
  story: "assets/production/ui/mode-cards-r1/story-1.webp",
  talents: "assets/production/ui/mode-cards-r1/talents-1.webp",
  world: "assets/production/ui/mode-cards-r1/world-1.webp",
  title: "assets/production/ui/mode-cards-r1/title-1.webp"
});

const entry = (spec) => Object.freeze({
  ...spec,
  steps: Object.freeze(spec.steps.map((s) => Object.freeze(s))),
  rewards: Object.freeze(spec.rewards.map((r) => Object.freeze(r)))
});

export const UNLOCK_BRIEFINGS = Object.freeze({
  SYNC_TOWER: entry({
    id: "SYNC_TOWER",
    featureLock: null,
    icon: BRIEFING_ICONS.tower,
    demoKind: "level",
    shot: null,
    steps: [
      { icon: BRIEFING_ICONS.tower, textKey: "BRIEF_SYNC_TOWER_STEP_1" },
      { icon: BRIEFING_ICONS.battle, textKey: "BRIEF_SYNC_TOWER_STEP_2" },
      { icon: BRIEFING_ICONS.patrol, textKey: "BRIEF_SYNC_TOWER_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.exp, textKey: "BRIEF_SYNC_TOWER_REW_1", tone: "cyan" },
      { icon: BRIEFING_ICONS.lightning, textKey: "BRIEF_SYNC_TOWER_REW_2", tone: "warm" },
      { icon: BRIEFING_ICONS.evolve, textKey: "BRIEF_SYNC_TOWER_REW_3", tone: "mint" }
    ]
  }),
  FUSION: entry({
    id: "FUSION",
    featureLock: null,
    icon: BRIEFING_ICONS.fusion,
    demoKind: "star",
    shot: null,
    steps: [
      { icon: BRIEFING_ICONS.lock, textKey: "BRIEF_FUSION_STEP_1" },
      { icon: BRIEFING_ICONS.fusion, textKey: "BRIEF_FUSION_STEP_2" },
      { icon: BRIEFING_ICONS.starBurst, textKey: "BRIEF_FUSION_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.starOn, textKey: "BRIEF_FUSION_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.exp, textKey: "BRIEF_FUSION_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.lock, textKey: "BRIEF_FUSION_REW_3", tone: "mint" }
    ]
  }),
  SHOP: entry({
    id: "SHOP",
    featureLock: "SHOP",
    icon: BRIEFING_ICONS.cardPlus,
    demoKind: "shot",
    shot: SHOTS.story,
    steps: [
      { icon: BRIEFING_ICONS.bits, textKey: "BRIEF_SHOP_STEP_1" },
      { icon: BRIEFING_ICONS.cardPlus, textKey: "BRIEF_SHOP_STEP_2" },
      { icon: BRIEFING_ICONS.care, textKey: "BRIEF_SHOP_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.cardPlus, textKey: "BRIEF_SHOP_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.rope, textKey: "BRIEF_SHOP_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.care, textKey: "BRIEF_SHOP_REW_3", tone: "mint" }
    ]
  }),
  JOURNEY: entry({
    id: "JOURNEY",
    featureLock: null,
    icon: BRIEFING_ICONS.battle,
    demoKind: "shot",
    shot: SHOTS.journey,
    steps: [
      { icon: BRIEFING_ICONS.battle, textKey: "BRIEF_JOURNEY_STEP_1" },
      { icon: BRIEFING_ICONS.starOn, textKey: "BRIEF_JOURNEY_STEP_2" },
      { icon: BRIEFING_ICONS.gift, textKey: "BRIEF_JOURNEY_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.bits, textKey: "BRIEF_JOURNEY_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.tamerBadge, textKey: "BRIEF_JOURNEY_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.evolve, textKey: "BRIEF_JOURNEY_REW_3", tone: "mint" }
    ]
  }),
  GACHA: entry({
    id: "GACHA",
    featureLock: "GACHA",
    icon: BRIEFING_ICONS.gacha,
    demoKind: "shot",
    shot: SHOTS.gacha,
    steps: [
      { icon: BRIEFING_ICONS.gacha, textKey: "BRIEF_GACHA_STEP_1" },
      { icon: BRIEFING_ICONS.lootBag, textKey: "BRIEF_GACHA_STEP_2" },
      { icon: BRIEFING_ICONS.furnace, textKey: "BRIEF_GACHA_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.gacha, textKey: "BRIEF_GACHA_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.furnace, textKey: "BRIEF_GACHA_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.gift, textKey: "BRIEF_GACHA_REW_3", tone: "mint" }
    ]
  }),
  CAGE_LAYOUT: entry({
    id: "CAGE_LAYOUT",
    featureLock: "CAGE_LAYOUT",
    icon: BRIEFING_ICONS.home,
    demoKind: "shot",
    shot: SHOTS.cage,
    steps: [
      { icon: BRIEFING_ICONS.home, textKey: "BRIEF_CAGE_LAYOUT_STEP_1" },
      { icon: BRIEFING_ICONS.lightning, textKey: "BRIEF_CAGE_LAYOUT_STEP_2" },
      { icon: BRIEFING_ICONS.altar, textKey: "BRIEF_CAGE_LAYOUT_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.home, textKey: "BRIEF_CAGE_LAYOUT_REW_1", tone: "mint" },
      { icon: BRIEFING_ICONS.lightning, textKey: "BRIEF_CAGE_LAYOUT_REW_2", tone: "warm" },
      { icon: BRIEFING_ICONS.altar, textKey: "BRIEF_CAGE_LAYOUT_REW_3", tone: "cyan" }
    ]
  }),
  ARENA: entry({
    id: "ARENA",
    featureLock: "ARENA",
    icon: BRIEFING_ICONS.arena,
    demoKind: "shot",
    shot: SHOTS.journey,
    steps: [
      { icon: BRIEFING_ICONS.arena, textKey: "BRIEF_ARENA_STEP_1" },
      { icon: BRIEFING_ICONS.battle, textKey: "BRIEF_ARENA_STEP_2" },
      { icon: BRIEFING_ICONS.trophy, textKey: "BRIEF_ARENA_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.trophy, textKey: "BRIEF_ARENA_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.bits, textKey: "BRIEF_ARENA_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.gacha, textKey: "BRIEF_ARENA_REW_3", tone: "mint" }
    ]
  }),
  TALENTS: entry({
    id: "TALENTS",
    featureLock: "TALENTS",
    icon: BRIEFING_ICONS.skillCard,
    demoKind: "shot",
    shot: SHOTS.talents,
    steps: [
      { icon: BRIEFING_ICONS.tamerBadge, textKey: "BRIEF_TALENTS_STEP_1" },
      { icon: BRIEFING_ICONS.skillCard, textKey: "BRIEF_TALENTS_STEP_2" },
      { icon: BRIEFING_ICONS.battle, textKey: "BRIEF_TALENTS_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.skillCard, textKey: "BRIEF_TALENTS_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.exp, textKey: "BRIEF_TALENTS_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.hunt, textKey: "BRIEF_TALENTS_REW_3", tone: "mint" }
    ]
  }),
  WORLD_MAP: entry({
    id: "WORLD_MAP",
    featureLock: "WORLD_MAP",
    icon: BRIEFING_ICONS.lootBag,
    demoKind: "shot",
    shot: SHOTS.world,
    steps: [
      { icon: BRIEFING_ICONS.lootBag, textKey: "BRIEF_WORLD_MAP_STEP_1" },
      { icon: BRIEFING_ICONS.skillCard, textKey: "BRIEF_WORLD_MAP_STEP_2" },
      { icon: BRIEFING_ICONS.home, textKey: "BRIEF_WORLD_MAP_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.lootBag, textKey: "BRIEF_WORLD_MAP_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.exp, textKey: "BRIEF_WORLD_MAP_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.cardPlus, textKey: "BRIEF_WORLD_MAP_REW_3", tone: "mint" }
    ]
  }),
  CHAMPIONSHIP: entry({
    id: "CHAMPIONSHIP",
    featureLock: "CHAMPIONSHIP",
    icon: BRIEFING_ICONS.trophy,
    demoKind: "shot",
    shot: SHOTS.title,
    steps: [
      { icon: BRIEFING_ICONS.titles, textKey: "BRIEF_CHAMPIONSHIP_STEP_1" },
      { icon: BRIEFING_ICONS.battle, textKey: "BRIEF_CHAMPIONSHIP_STEP_2" },
      { icon: BRIEFING_ICONS.trophy, textKey: "BRIEF_CHAMPIONSHIP_STEP_3" }
    ],
    rewards: [
      { icon: BRIEFING_ICONS.titles, textKey: "BRIEF_CHAMPIONSHIP_REW_1", tone: "warm" },
      { icon: BRIEFING_ICONS.trophy, textKey: "BRIEF_CHAMPIONSHIP_REW_2", tone: "cyan" },
      { icon: BRIEFING_ICONS.bits, textKey: "BRIEF_CHAMPIONSHIP_REW_3", tone: "mint" }
    ]
  })
});

export const CORE_LOOP_NODES = Object.freeze([
  Object.freeze({ id: "care", icon: BRIEFING_ICONS.care, briefId: "CAGE_LAYOUT" }),
  Object.freeze({ id: "level", icon: BRIEFING_ICONS.tower, briefId: "SYNC_TOWER" }),
  Object.freeze({ id: "star", icon: BRIEFING_ICONS.fusion, briefId: "FUSION" }),
  Object.freeze({ id: "battle", icon: BRIEFING_ICONS.battle, briefId: "JOURNEY" })
]);

const FEATURE_TO_BRIEFING = Object.freeze({
  SHOP: "SHOP",
  GACHA: "GACHA",
  LAND: "FUSION",
  CAGE_LAYOUT: "CAGE_LAYOUT",
  ARENA: "ARENA",
  TALENTS: "TALENTS",
  SKILL_CARDS: "TALENTS",
  HUNT_MAP_2: "FUSION",
  WORLD_MAP: "WORLD_MAP",
  CHAMPIONSHIP: "CHAMPIONSHIP",
  SCHEDULE: "CHAMPIONSHIP"
});

const GOAL_TO_BRIEFING = Object.freeze({
  FIRST_BATTLE: "SYNC_TOWER",
  SYNC_TOWER_ONE: "FUSION",
  FUSE_ONE: "FUSION"
});

/** Pick the most helpful 3-second briefing card after claiming a goal, or null. */
export function briefingForGoalClaim(goalId, unlocks = []) {
  for (const feature of unlocks ?? []) {
    if (Object.hasOwn(FEATURE_TO_BRIEFING, feature)) return FEATURE_TO_BRIEFING[feature];
  }
  return Object.hasOwn(GOAL_TO_BRIEFING, goalId) ? GOAL_TO_BRIEFING[goalId] : null;
}
