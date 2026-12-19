// Original Journey encounters. Distances are in relay world pixels, times in
// simulation seconds. Each inner list is one uninterrupted string, then rest.
// Kept apart from selectable battle fields, including their random draw.
export const BOSS_FIELDS = {
  field_zb01_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb01_01/frame-00.webp',
    sha256:'c0bcafbfa43549bf112ef69241012edce8d8682617a1aa4a77d1b5e21447fc58',
    particles:'petals', lamps:[[178,175],[1486,175],[856,123]]
  }
};

export const OLD_GROWTH = {
  id: 'DUEL', kind: 'BOSS', field: 'field_zb01_01', speciesId: 'species-145',
  hp: 1550, maxHpStrike: .055, radius: 83, stride: 98, leash: 172, rest: 2, vulnerability: 1.25,
  moves: {
    roots:  { shape: 'LANE', width: 154, windup: 1.15, damage: .22 },
    canopy: { shape: 'FALL', radius: 128, windup: 1.35, damage: .21 },
    rings:  { shape: 'GAPS', inner: 180, outer: 475, windup: 1.55, damage: .24 },
    branch: { shape: 'ARC', radius: 392, arc: 2.12, windup: 1.2, damage: .23 },
    uproot: { shape: 'CHASE', radius: 304, windup: 1.05, damage: .28 }
  },
  phases: [
    { hp: 1, strings: [['roots'], ['canopy'], ['branch', 'roots']] },
    { hp: .66, strings: [['rings', 'canopy'], ['roots', 'branch'], ['canopy', 'roots']] },
    { hp: .33, strings: [['uproot', 'roots'], ['rings', 'branch', 'canopy'], ['roots', 'uproot']] }
  ]
};

