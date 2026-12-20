// Original Journey encounters. Distances are in relay world pixels, times in
// simulation seconds. Each inner list is one uninterrupted string, then rest.
// Kept apart from selectable battle fields, including their random draw.
export const BOSS_FIELDS = {
  field_zb02_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb02_01/frame-00.webp',
    sha256:'d8c76396b32a4279d484fd3236e362364ef37e1205dfb4c85c5b68d8074da8cd',
    particles:'motes', lamps:[]
  },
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


// Stage 2-6. The tree is about stepping out of broken ground; the tide is about
// where the ground still is. UNDERTOW floods the whole court but a few dry
// patches, and never the same ones twice running. CHAIN and TRAIL land in
// parts, one after the other; one warning costs at most one blow.
export const RISING_TIDE = {
  id: 'TIDE', kind: 'BOSS', field: 'field_zb02_01', speciesId: 'species-166',
  hp: 1700, maxHpStrike: .055, radius: 103, stride: 156, leash: 248, rest: 1.75, vulnerability: 1.25,
  moves: {
    undertow: { shape: 'UNDERTOW', radius: 122, patches: 3, windup: 1.9, damage: .24 },
    chain:    { shape: 'CHAIN', radius: 92, count: 8, first: 190, step: 138, sway: 44, gap: .1, windup: 1, damage: .2 },
    sweep:    { shape: 'TAIL', inner: 222, outer: 600, arc: 3.5, windup: 1.2, damage: .22 },
    column:   { shape: 'TRAIL', radius: 112, count: 3, gap: .42, windup: .95, damage: .2 },
    breach:   { shape: 'BREACH', radius: 330, windup: 1.1, damage: .28, rest: 2.5 }
  },
  phases: [
    { hp: 1, strings: [['undertow'], ['chain'], ['sweep', 'column']] },
    { hp: .66, strings: [['undertow', 'undertow'], ['column', 'sweep'], ['chain', 'undertow']] },
    { hp: .33, strings: [['breach'], ['undertow', 'undertow', 'undertow'], ['chain', 'sweep', 'column'], ['chain', 'breach']] }
  ]
};
