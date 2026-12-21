// Original Journey encounters. Distances are in relay world pixels, times in
// simulation seconds. Each inner list is one uninterrupted string, then rest.
// Kept apart from selectable battle fields, including their random draw.
export const BOSS_FIELDS = {
  field_zb06_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb06_01/frame-00.webp',
    sha256:'77e112cc2a9a31ef4958ee222374dcad279205c497bd74318261a5aac484ab15',
    particles:'none', lamps:[]
  },
  field_zb05_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb05_01/frame-00.webp',
    sha256:'ea96ebd42bded0e8b284ef71d2771b48cb42c6da8ae5d1b4053b90a8cc2e0c9b',
    particles:'none', lamps:[]
  },
  field_zb04_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb04_01/frame-00.webp',
    sha256:'80ff3f8f937d9b137f2d8df1afe13ac6f5eca38cd754e03f49d5be353197b78c',
    particles:'none', lamps:[]
  },
  field_zb03_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb03_01/frame-00.webp',
    sha256:'be9dce2ef02d70aa4180c64d68ecf5d31bcaa464adf14cd715a559f726995277',
    particles:'motes', lamps:[]
  },
  field_zb02_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb02_01/frame-00.webp',
    sha256:'dc55dbff6b89cab4b179331fb689cba6321735275252dbbe886f18091776cc16',
    particles:'motes', lamps:[]
  },
  field_zb01_01: {
    src:'assets/production/battle/original-opus-canvas-r1/fields/field_zb01_01/frame-00.webp',
    sha256:'0f20848d1d722ba4250d7b6d5dd123e3f25a8501c3d7b9f138182ca631da6108',
    particles:'petals', lamps:[]
  }
};

// Owner 2026-12-20 「大王關卡，其實也不用做得太平衡，因為玩家需要征服感」: a gatekeeper is stronger than the team in front
// of it, and one partner is not enough (「玩家是有三隻…一隻就可以單幹了…王有點太弱」). Three clean hits end a partner. Its
// shell takes the edge off everything until it has spent itself; then it is open, and whoever stood through the
// whole-field attack gets it on its knees. Measured in tests/championship-boss-conquest-cases.mjs.
const CONQUEST = { armor: .8, vulnerability: 1.8, kneel: { seconds: 4, vulnerability: 2.4 } };
// Owner 2026-12-20: once all six zones and the three story parts are cleared, every gatekeeper can be fought again
// harder: attacks come faster and cover a little more ground, there is more of it to bring down, and it hits harder
// (「難度提升的話，王的血量也要變厚攻擊力也要變強」). At 巔峰 one clean hit ends a partner, and only there.
export const BOSS_TIERS = {
  NORMAL: { tempo: 1, reach: 1, hp: 1, power: 1 },
  HARD: { tempo: 1.15, reach: 1.06, hp: 1.2, power: 1.15 },
  HELL: { tempo: 1.3, reach: 1.12, hp: 1.4, power: 1.3 },
  APEX: { tempo: 1.45, reach: 1.18, hp: 1.6, power: 1.5, lethal: true }
};
export function bossAtTier(spec, tier = 'NORMAL') {
  const rule = BOSS_TIERS[tier];
  if (!rule) throw new RangeError('Unknown gatekeeper tier '+tier);
  if (spec?.kind !== 'BOSS' || tier === 'NORMAL') return spec;
  const { tempo, reach } = rule, moves = {};
  for (const [id, move] of Object.entries(spec.moves)) {
    const m = moves[id] = { ...move, windup:move.windup/tempo, damage:Math.min(.95,move.damage*rule.power) };
    if (m.gap) m.gap /= tempo;
    // Dry ground is what the wave leaves: there a harder fight means smaller patches.
    if (m.radius) m.radius *= move.shape === 'UNDERTOW' ? 1/reach : reach;
    if (m.width) m.width *= reach;
    if (m.outer) m.outer *= reach;
    if (m.band) m.band *= reach;
    if (move.shape === 'TAIL' || move.shape === 'CLOSE') m.inner /= reach;
    if (move.shape === 'GAPS') m.wedge = (move.wedge ?? .64)*reach;
    // The safe ring gets thinner but never closes: a partner pressed against the rim stands at .965.
    // Its tell shortens less, so that running for the ring stays a real answer for the slowest partner.
    if (move.shape === 'ALL') { m.reach = 1-(1-move.reach)/reach**3; m.windup = move.windup/tempo**.4; }
  }
  // These are wall-clock tells, shared by the three challenge tiers.
  const rage = {};
  if (spec.lamps) {
    const hard = tier === 'HARD';
    Object.assign(rage, {
      wings: { shape:'WINGS', radius:390, windup:1.15, gap:.8, damage:hard ? .32 : .36, rest:1.5 },
      cannons: { shape:'CANNONS', length:2800, width:180, windup:1.2, damage:hard ? .35 : .40, rest:1.6 },
      snuff: { shape:'SNUFF', radius:215, windup:1.7, damage:hard ? .38 : .43, rest:1.8 }
    });
  }
  // Owner 2026-12-21: from Hard up, 6-6 fights to its own track (its upright form to `rageMusic`).
  return { ...spec, ...(spec.lamps ? {rage} : {}), ...(spec.hardMusic ? {music:spec.hardMusic} : {}), hp:Math.round(spec.hp*rule.hp), tier, tempo, lethal:rule.lethal === true, moves };
}

export const OLD_GROWTH = {
  id: 'DUEL', kind: 'BOSS', field: 'field_zb01_01', music: 'titan_at_the_summit', speciesId: 'species-145',
  hp: 2100, maxHpStrike: .055, radius: 103, stride: 156, leash: 248, rest: 2, ...CONQUEST,
  moves: {
    roots:  { shape: 'LANE', length: 1460, width: 202, windup: 1.15, damage: .31 },
    canopy: { shape: 'FALL', radius: 146, windup: 1.35, damage: .29 },
    rings:  { shape: 'GAPS', inner: 202, outer: 620, windup: 1.55, damage: .34 },
    branch: { shape: 'ARC', radius: 548, arc: 2.12, windup: 1.2, damage: .32 },
    uproot: { shape: 'CHASE', radius: 348, windup: 1.05, damage: .39 },
    overgrowth: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['roots'], ['canopy'], ['branch', 'roots']] },
    { hp: .66, strings: [['rings', 'canopy'], ['roots', 'branch'], ['canopy', 'roots']] },
    { hp: .33, strings: [['overgrowth'], ['uproot', 'roots'], ['rings', 'branch', 'canopy'], ['roots', 'uproot']] }
  ]
};


// Stage 2-6. The tree is about stepping out of broken ground; the tide is about
// where the ground still is. UNDERTOW floods the whole court but a few dry
// patches, and never the same ones twice running. CHAIN and TRAIL land in
// parts, one after the other; one warning costs at most one blow.
export const RISING_TIDE = {
  id: 'TIDE', kind: 'BOSS', field: 'field_zb02_01', music: 'apex_of_the_tide', speciesId: 'species-166',
  hp: 2550, maxHpStrike: .055, radius: 103, stride: 156, leash: 248, rest: 1.75, ...CONQUEST,
  moves: {
    undertow: { shape: 'UNDERTOW', radius: 122, patches: 3, windup: 1.9, damage: .36 },
    chain:    { shape: 'CHAIN', radius: 92, count: 8, first: 190, step: 138, sway: 44, gap: .1, windup: 1, damage: .3 },
    sweep:    { shape: 'TAIL', inner: 222, outer: 600, arc: 3.5, windup: 1.2, damage: .33 },
    column:   { shape: 'TRAIL', radius: 112, count: 3, gap: .42, windup: .95, damage: .3 },
    breach:   { shape: 'BREACH', radius: 330, windup: 1.1, damage: .42, rest: 2.5 },
    maelstrom: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['undertow'], ['chain'], ['sweep', 'column']] },
    { hp: .66, strings: [['undertow', 'undertow'], ['column', 'sweep'], ['chain', 'undertow']] },
    { hp: .33, strings: [['maelstrom'], ['breach'], ['undertow', 'undertow', 'undertow'], ['chain', 'sweep', 'column'], ['chain', 'breach']] }
  ]
};

// Stage 3-6. An old wound in its left foot: the right one comes down first, the left half a beat late. Ground
// that was just struck has burnt out and is safe, so every attack is a step over a line and a step back.
// The heavy left foot leaves it limping, and that is the opening.
export const LAME_FOOT = {
  id: 'FOOT', kind: 'BOSS', field: 'field_zb03_01', music: 'crown_of_molten_iron', speciesId: 'species-096',
  hp: 2700, maxHpStrike: .055, radius: 103, stride: 138, leash: 248, rest: 1.6, ...CONQUEST,
  moves: {
    stomp:  { shape: 'FEET', radius: 430, lead: .26, gap: .8, windup: 1.05, damage: .34, rest: 2.2 },
    wave:   { shape: 'ROLL', inner: 112, band: 146, count: 3, gap: .5, windup: 1.2, damage: .3 },
    breath: { shape: 'FAN', radius: 560, count: 5, arc: .42, gap: .3, windup: 1, damage: .3 },
    rocks:  { shape: 'FALL', radius: 146, windup: 1.3, damage: .3 },
    leap:   { shape: 'CHASE', radius: 338, windup: 1.1, damage: .42 },
    eruption: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['stomp'], ['rocks', 'stomp'], ['breath', 'stomp']] },
    { hp: .66, strings: [['wave', 'stomp'], ['breath', 'rocks'], ['stomp', 'stomp']] },
    { hp: .33, strings: [['eruption'], ['leap', 'stomp'], ['wave', 'breath'], ['rocks', 'wave', 'stomp'], ['stomp', 'leap']] }
  ]
};

// Stage 4-6. A shield knight whose string never stops: it does what it was taught, to the beat, and looks at
// nobody. What stands in front of the shield hardly marks it; whoever gets round it does. Strings run two moves
// together with no gap between them, and only the shield driven into the ice gives an opening.
export const SHIELD_OATH = {
  id: 'SHIELD', kind: 'BOSS', field: 'field_zb04_01', music: 'the_glacial_bastion', speciesId: 'species-153',
  hp: 2050, maxHpStrike: .055, radius: 103, stride: 168, leash: 248, rest: 1.5, link: .2, ...CONQUEST,
  shield: { arc: 2.3, front: .35, back: 1.1 },
  moves: {
    slam: { shape: 'CRACK', radius: 272, rays: 7, width: 100, gap: .7, windup: 1.3, damage: .34, rest: 2.8 },
    bash: { shape: 'ARC', radius: 400, arc: 1.75, windup: 1.2, damage: .28 },
    rush: { shape: 'RUSH', length: 1460, width: 230, stop: 430, windup: 1.15, damage: .32 },
    wall: { shape: 'WALL', length: 1460, width: 190, count: 7, windup: 1.3, damage: .3 },
    whiteout: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['slam'], ['bash', 'bash'], ['rush', 'slam']] },
    { hp: .66, strings: [['bash', 'slam'], ['wall', 'rush'], ['bash', 'bash', 'slam']] },
    { hp: .33, strings: [['whiteout'], ['rush', 'rush', 'slam'], ['wall', 'bash'], ['bash', 'slam'], ['wall', 'slam']] }
  ]
};

// Stage 5-6. A hawk that left before it could be forgotten: it aims at whoever is farthest away and flies off when
// anybody comes near. So this is the other way round from the four before it. Far off is where the spears fall and
// where the wind takes the weight out of a blow; under its wings no spear falls, only the beat of them. It comes
// down of itself only to strike, and then its spear is stuck in the sand.
export const FAR_SIGHT = {
  id: 'FARSIGHT', kind: 'BOSS', field: 'field_zb05_01', music: 'strike_of_the_spear_hawk', speciesId: 'species-180',
  hp: 3100, maxHpStrike: .055, radius: 103, stride: 176, leash: 248, rest: 1.4, link: .3, ...CONQUEST,
  wind: { range: 330, near: 1.25, far: .45 }, shy: 260,
  moves: {
    volley: { shape: 'GAPS', inner: 215, outer: 1700, count: 12, wedge: .3, windup: 1.45, damage: .34 },
    javelin: { shape: 'LANE', from: 205, length: 2400, width: 250, windup: 1.15, damage: .32 },
    storm: { shape: 'CLOSE', inner: 230, band: 170, count: 4, gap: .45, windup: 1.15, damage: .3 },
    downdraft: { shape: 'DISC', radius: 300, windup: 1.1, damage: .3 },
    dive: { shape: 'DIVE', radius: 180, windup: 1.35, damage: .42, rest: 2.4 },
    spearfall: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['volley'], ['downdraft', 'dive'], ['javelin', 'dive']] },
    { hp: .66, strings: [['downdraft', 'volley'], ['storm', 'dive'], ['javelin', 'javelin', 'dive']] },
    { hp: .33, strings: [['spearfall'], ['dive', 'dive'], ['downdraft', 'storm'], ['volley', 'downdraft', 'dive'], ['javelin', 'volley']] }
  ]
};

// Stage 6-6. The sky dragon with the Lord inside it. He has eaten the names of the five before him and fights with
// what each of them did: the tree's root, the sea that leaves a little dry ground, the lame dragon's two feet, the
// shield that comes round once more, the spears. Nothing here is new to whoever got this far. What is his own is the
// dark. Five lamps stand round the court and one is lit at a time; a blow struck out of the dark hardly finds him.
export const LAST_LAMP = {
  id: 'LAMP', kind: 'BOSS', field: 'field_zb06_01', music: 'beneath_imperial_wings', hardMusic: 'the_emperors_final_blade', rageMusic: 'last_breath_of_heaven', rageMusicDrop: 16.114, speciesId: 'species-222',
  hp: 2700, maxHpStrike: .055, radius: 103, stride: 192, leash: 248, rest: 1.6, link: .36, ...CONQUEST,
  lamps: { count: 5, ring: .35, radius: 215, every: 2, lit: 1.35, dark: .35 },
  moves: {
    root:   { shape: 'LANE', length: 2400, width: 200, windup: 1.25, damage: .32 },
    feet:   { shape: 'FEET', radius: 440, lead: .26, gap: .8, windup: 1.15, damage: .34 },
    shield: { shape: 'FAN', radius: 470, count: 5, arc: Math.PI/2, lead: -.5, gap: .45, windup: 1.1, damage: .32 },
    tide:   { shape: 'UNDERTOW', radius: 124, patches: 3, windup: 1.85, damage: .36 },
    spears: { shape: 'GAPS', inner: 215, outer: 1700, count: 12, wedge: .3, windup: 1.45, damage: .34 },
    goodnight: { shape: 'ALL', reach: .87, windup: 3.2, damage: .7, rest: 2.6 }
  },
  phases: [
    { hp: 1, strings: [['root'], ['feet'], ['shield']] },
    { hp: .66, strings: [['tide'], ['spears', 'root'], ['feet', 'shield'], ['tide', 'spears']] },
    { hp: .33, strings: [['goodnight'], ['root', 'feet'], ['shield', 'tide'], ['spears', 'root', 'feet'], ['tide', 'shield']] }
  ]
};
