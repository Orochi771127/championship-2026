// Original Journey encounters. Distances are in relay world pixels, times in
// simulation seconds. Each inner list is one uninterrupted string, then rest.
// Kept apart from selectable battle fields, including their random draw.
export const BOSS_FIELDS = {
  field_zb01_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb01_01/frame-00.webp',
    sha256:'0f20848d1d722ba4250d7b6d5dd123e3f25a8501c3d7b9f138182ca631da6108',
    particles:'petals', lamps:[]
  }
};

export const OLD_GROWTH = {
  id: 'DUEL', kind: 'BOSS', field: 'field_zb01_01', speciesId: 'species-145',
  hp: 1550, maxHpStrike: .055, radius: 103, stride: 156, leash: 248, rest: 2, vulnerability: 1.25,
  moves: {
    roots:  { shape: 'LANE', length: 1460, width: 202, windup: 1.15, damage: .22 },
    canopy: { shape: 'FALL', radius: 146, windup: 1.35, damage: .21 },
    rings:  { shape: 'GAPS', inner: 202, outer: 620, windup: 1.55, damage: .24 },
    branch: { shape: 'ARC', radius: 548, arc: 2.12, windup: 1.2, damage: .23 },
    uproot: { shape: 'CHASE', radius: 348, windup: 1.05, damage: .28 }
  },
  phases: [
    { hp: 1, strings: [['roots'], ['canopy'], ['branch', 'roots']] },
    { hp: .66, strings: [['rings', 'canopy'], ['roots', 'branch'], ['canopy', 'roots']] },
    { hp: .33, strings: [['uproot', 'roots'], ['rings', 'branch', 'canopy'], ['roots', 'uproot']] }
  ]
};

