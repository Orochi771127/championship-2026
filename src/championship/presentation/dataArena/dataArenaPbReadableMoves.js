// Which drawn parts say each move's name, and where they stand (layout: dataArenaPbReadableInk.js).
//   boost   the older script keeps its motion; these of its parts are drawn larger, tinted, or as another part ("*" = all its own parts, 0 = gone)
//   slow    how much longer its contact pictures stay
//   keep    what the release draws plays to its end where the body last stood, also when the blow has ended the action
//   self    the whole picture of a gain on the caster's body, in place of the older one (its windup stays)
//   cast / release / shot / hit / beam / placed ...  replace that phase of the older script; "+hit" adds to it; solo mutes the rest
// A row is [part, scale, options]. One unit is one world pixel; a fighter stands about 85 tall.
//   only / not (of) which beat of a run of hits or shots draws this row
//   at foot|head · on foe · f ahead · q sideways · x y · r0 r1 ring radius (flat, spin, radial) · n copies (gap, qs, fan) · go ahead per s · up per s · fall from (land s)
//   aim turn with the aim · face mirror only · from to each s · pop open s · grow · loop s · still frame · under · tint · beam jet tile path
const GOLD = 0xffd23d, ORANGE = 0xff8a3a, RED = 0xff5a44, VIOLET = 0xb77bff, SHADE = 0x7d5cc8, ICE = 0x9fe6ff, AQUA = 0x62dcff,
  GREEN = 0x86f08a, STEEL = 0xc4d6e4, WHITE = 0xffffff, CREAM = 0xfff0c4, VENOM = 0xc06bea, SOUND = 0xb578ff;
const aura = (tint, s = 1.2) => [["kit-aura/halo-*", s, { at: "foot", under: 1, tint }], ["kit-aura/rear-*", s, { at: "foot", under: 1, tint }],
  ["kit-aura/front-*", s, { at: "foot", tint }], ["kit-aura/motes-*", s, { at: "foot", tint }]];
const bite = (tint, s = 1.3) => [["kit-jaws/jaws-snap-upper", s, { to: .36, tint, pop: 0 }], ["kit-jaws/jaws-snap-lower", s, { to: .36, tint, pop: 0 }],
  ["kit-jaws/jaws-end-upper", s, { from: .36, to: .56, tint, pop: 0 }], ["kit-jaws/jaws-end-lower", s, { from: .36, to: .56, tint, pop: 0 }]];
const openJaws = (tint, s = 1.1) => [["kit-jaws/jaws-start-upper", s, { f: 34, tint, face: 1 }], ["kit-jaws/jaws-start-lower", s, { f: 34, tint, face: 1 }]];
const rake = (tint, s = 1.35, o = {}) => [["kit-claw/rake", s, { to: .42, tint, pop: 0, face: 1, ...o }]];
const cross = (tint, s = 1.3) => [["kit-claw/rake", s, { to: .4, tint, pop: 0, only: 0 }], ["kit-claw/rake-b", s, { to: .4, tint, pop: 0, only: 1 }]];
const fist = (tint, s = 1.15, o = {}) => ["kit-fist/fist-*", s, { f: 16, aim: 1, tint, ...o }];
const punches = (tint, s, beats, gap = .1) => Array.from({ length: beats }, (_, i) =>
  ["kit-fist/punch", i === beats - 1 ? s * 1.2 : s, { from: i * gap, to: i * gap + (i === beats - 1 ? .34 : gap + .03), f: -44, q: [-24, 20, -6, 26, -16][i % 5], aim: 1, tint, pop: .04 }]);
const grab = (tint, s = 1.3, o = {}) => [["kit-hand/grab-*-rear", s, { under: 1, tint, ...o }], ["kit-hand/grab-*-front", s, { tint, ...o }]];
const orbit = (part, s, n, r, o = {}) => [part, s, { n, r0: r, spin: 3.4, ...o }];
const burst = (part, s, n, r, o = {}) => [part, s, { n, r0: 12, r1: r, flat: .8, ...o }];
const waves = (part, s, tint, o = {}) => [part, s, { n: 4, gap: .09, each: .5, go: 440, grow: 2, aim: 1, tint, loop: .5, f: 14, ...o }];
const yellowBolts = (o = {}) => [["kit-bolt/bolt-*", .9, { tint: GOLD, n: 5, r0: 40, flat: .8, radial: 1, spin: 7, front: 1, f: 12, ...o }]];

export const READABLE_MOVES = Object.freeze({
  // ---- On the caster's own body ----
  "pb-005": { life: .9, self: [["psion/swift", 2.4, { f: -66, aim: 1, tint: 0xffffff }], ["psion/swift", 1.9, { f: -58, q: -34, aim: 1 }], ["psion/swift", 1.9, { f: -58, q: 34, aim: 1 }], ["shared-ink/streak", 3.6, { n: 5, gap: .08, each: .34, f: 60, go: -420, qs: 20, aim: 1, tint: WHITE }], ...aura(AQUA, 1.15)] },
  "pb-008": { life: 1.3, self: [["psion/lens", 2.7, { loop: 1.1 }], ["psion/seal", 2.7, { at: "foot", under: 1, sy: .7 }]] },
  "pb-017": { boost: { ward: 0 }, life: 1, self: [["psion/ward", 2.3, { tint: 0xfff6c8, pop: .2 }], ["psion/ward", 2.6, { a: .45, grow: 1.35, from: .3, to: .7, tint: CREAM }], orbit("shared-ink/twinkle", 1.8, 6, 66, { tint: CREAM, flat: .8, front: 1 }), ...aura(CREAM, 1.1)] },
  "pb-034": { life: 1.2, self: [["psion/prayer", 2.4, { at: "head", y: -26 }], ["psion/seal", 3, { at: "foot", under: 1, sy: .7 }], orbit("psion/spindle", 1.3, 3, 58, { flat: .4 })] },
  "pb-036": { life: 1.2, self: [...aura(RED, 1.4), ["forge/ember", 1.5, { at: "foot", y: -6, n: 2, r0: 34, spin: 0, front: 1 }]] },
  "pb-039": { life: 1.1, self: [["psion/nova-star", 2.6, { at: "head", y: -24 }], orbit("psion/nova-star", 1.4, 5, 60, { flat: .4 })] },
  "pb-053": { boost: { shackle: 2.5, "shadow-seam": 1.2 }, "+release": [["wraith/shackle", 1.7, { n: 5, path: "still", to: .7 }]] },
  "pb-063": { life: 1.3, "+cast": [orbit("forge/flame-wake", 1.5, 3, 44, { spin: 7 })], self: [["forge/funnel-rear-*", 1.25, { at: "foot", under: 1 }], ["forge/funnel-front-*", 1.25, { at: "foot" }], orbit("forge/ember", 1.4, 4, 58, { spin: 5, at: "foot" })] },
  "pb-081": { life: 1.3, self: [["normal-ink/rim", 3, { at: "foot", under: 1 }], ["normal-ink/rim", 2.4, { at: "head", y: -12 }], orbit("normal-ink/note", 1.5, 5, 62, { flat: .5, spin: 2.6 })] },
  "pb-108": { life: 1, self: [...aura(ICE, 1.2), ["normal-ink/target", 3.4, { grow: .62 }]] },
  "pb-110": { life: 1.4, self: [["normal-ink/target", 2.5, {}], ["normal-ink/star", 1.2, { n: 7, r0: 120, r1: 14, spin: 1.2, flat: .7, front: 1, each: .75, gap: .1 }]] },
  "pb-129": { keep: 1, life: 1.3, self: [["kit-aura/halo-*", 1.3, { at: "foot", under: 1, tint: CREAM }], ["psion/prayer", 2.7, { at: "head", y: -50, up: 14 }], ["psion/star", .8, { n: 5, r0: 60, r1: 34, spin: 1.4, flat: .4, up: 46, at: "foot" }]] },
  "pb-142": { life: 1.2, self: [["psion/drowse", 2, { at: "head", y: -26 }], ["nocturne/pulse", 1.5, { n: 4, gap: .16, each: .66, path: "go", grow: 1.7 }], ["psion/drowse", 1.4, { on: "foe", at: "head", y: -16, from: .5 }]] },
  "pb-166": { life: 1.5, self: [["normal-ink/target", 4.4, { on: "foe", to: .4, grow: .6 }], ["normal-ink/target", 2.7, { on: "foe", from: .4 }], ["normal-ink/target", 2, { to: .4 }]] },
  "pb-175": { life: 1.3, self: [["alloy-mill/recoil-spring", 1.7, { f: 34, aim: 1 }], ["alloy-mill/armor-scale", .75, { n: 5, r0: 34, r1: 112, flat: .8, from: .35, to: .9, turn: 5 }], ["alloy-mill/shock-chip", 1.8, { f: 40, aim: 1, from: .35, to: .7 }]] },
  "pb-177": { boost: { "sound-ridge": 1.25 }, "+release": [["alloy-mill/sound-ridge", 1.5, { n: 4, gap: .1, each: .5, go: 420, grow: 1.7, aim: 1 }]] },
  "pb-183": { life: 1.2, self: [["fae-prism/moon", 3, { at: "head", y: -22 }], orbit("fae-prism/glint", 1.6, 5, 56, { flat: .5 }), ["psion/seal", 2.6, { at: "foot", under: 1, sy: .7 }]] },
  "pb-184": { life: 1.3, self: [["forge/sun-crown", 2.6, { at: "foot", y: -122, fall: -88, land: .7, under: 1, tint: 0xffe9b0 }], orbit("fae-prism/glint", 1.5, 5, 50, { up: 40, at: "foot" })] },
  "pb-189": { life: 1.2, "+cast": [["nocturne/scheme", 1.7, { at: "head", y: -20 }]], self: [["nocturne/scheme", 2.1, { at: "head", y: -22 }], orbit("nocturne/shiver", 1.5, 4, 54)] },
  "pb-225": { life: 1.1, self: [...aura(GREEN, 1.25), ["spores/mint-cloud", 2.1, { loop: .9, y: -8 }]] },
  "pb-227": { life: 1.2, self: [["normal-ink/bubble", 3.1, {}], ["normal-ink/bubble", 1.5, { n: 6, gap: .1, each: .7, r0: 44, at: "foot", up: 110, front: 1 }], orbit("fae-prism/glint", 1.5, 4, 52)] },
  "pb-228": { life: 1.4, self: [["psion/drowse", 2.1, { at: "head", y: -26 }], ["normal-ink/bubble", 1.2, { n: 4, gap: .26, each: .8, x: 20, up: 70, grow: 1.6 }]] },
  "pb-237": { life: 1.1, self: [["flight/pinion", 2, { x: 6 }], ["motion-ink/feather", 2.2, { n: 7, r0: 100, r1: 22, spin: 2, flat: .7, front: 1 }]] },
  "pb-258": { life: 1.3, self: [["normal-ink/bubble", 2.3, { at: "head", x: 24, y: -14, grow: 1.2 }], ["normal-ink/rim", 2.8, { at: "foot", under: 1 }], ["normal-ink/bubble", 1.2, { n: 4, gap: .22, each: .8, r0: 36, up: 80, front: 1 }]] },
  "pb-269": { life: 1.5, self: [["granite/trap-flint", 1, { on: "foe", at: "foot", n: 6, r0: 66, flat: .5, gap: .05, spin: 0, each: 1.1 }], ["terrain/caltrop", 1.7, { on: "foe", at: "foot", n: 6, r0: 38, flat: .5, phase: .5, gap: .05, spin: 0, each: 1.1, y: 4 }]] },
  "pb-273": { life: 1.2, self: [["normal-ink/rim", 1.7, { at: "foot", under: 1, n: 4, gap: .24, each: .5, grow: 2.1 }], ["normal-ink/note", 2, { n: 2, qs: 92, y: -36, loop: .3 }], ["normal-ink/pulse", 2, { y: 6 }]] },
  "pb-282": { life: 1.3, self: [["forge/sun-crown", 3.2, { at: "head", y: -52 }], ["forge/shock-rim", 2.4, { at: "foot", under: 1 }]] },
  "pb-284": { life: 1.1, self: [["motion-ink/sound-front", 1.9, { n: 9, r0: 26, r1: 96, spin: 5, flat: .62, radial: 1, front: 1, tint: SOUND, gap: .05, each: .7, loop: .5 }], ["motion-ink/sound-front", 1.5, { n: 5, r0: 34, spin: -6, flat: .62, radial: 1, front: 1, tint: 0xedb8ff, loop: .5 }], ["motion-ink/sound-front", 1.5, { on: "foe", n: 4, r0: 74, r1: 22, spin: 5, flat: .62, radial: 1, front: 1, tint: SOUND, from: .3 }], ["normal-ink/star", 1, { on: "foe", at: "head", y: 10, n: 5, r0: 36, spin: 6, flat: .4, front: 1, from: .45 }]] },
  "pb-292": { life: .7, cast: [["nocturne/jeer", 1.8, { f: 44, y: -22, rot: 1.05, face: 1, loop: .3 }]], self: [["nocturne/jeer", 2.1, { f: 46, y: -22, rot: 1.05, face: 1, loop: .3 }], ["nocturne/pulse", 1.5, { on: "foe", at: "head" }]] },

  // ---- Fists, palms and grabs ----
  "pb-037": { boost: { "jab-left": 0, "jab-right": 0, "hit-spark": .9 }, "+hit": [["kit-fist/punch", .72, { to: .24, f: -32, q: -16, aim: 1, tint: CREAM, only: 0, pop: .04 }], ["kit-fist/punch", .72, { to: .24, f: -32, q: 14, aim: 1, tint: CREAM, only: 1, pop: .04 }]] },
  "pb-046": { boost: { claw: 0, jab: 0, hit: 1.2 }, "+cast": [["kit-hand/palm", .85, { f: 30, still: .1, tint: STEEL }]], "+lift": [...grab(STEEL, 1.15, { to: .57 })], "+slam": [["alloy-mill/vent-shard", 1.3, { n: 6, r0: 16, r1: 100, flat: .7, turn: 6, to: .5 }]] },
  "pb-056": { boost: { jab: 0, hit: 1.5 }, "+cast": [fist(CREAM, .8)], "+hit": [["kit-fist/punch", .85, { to: .24, f: -44, aim: 1, tint: CREAM, pop: .04 }], ["normal-ink/star", 1.25, { at: "head", y: -4, n: 5, r0: 42, flat: .34, spin: 6, to: 1.1 }]] },
  "pb-087": { boost: { hit: 1.4, "speed-wake": 2.4, "speed-tap": 1.6 }, "+hit": [["kit-fist/punch", .75, { to: .2, f: -40, q: -14, aim: 1, tint: ICE, only: 0, pop: .03 }], ["kit-fist/punch", .75, { to: .2, f: -40, q: 14, aim: 1, tint: ICE, only: 1, pop: .03 }]] },
  "pb-089": { boost: { cross: 0, hit: 1.4 }, "+cast": [["kit-hand/palm", .8, { f: 20, y: -20, still: .1, tint: CREAM }]], "+hit": [["kit-hand/palm", 1.1, { to: .46, f: -10, y: -8, tint: CREAM, face: 1, pop: .05 }]] },
  "pb-111": { boost: { "palm-pulse": 1.15 }, "+hit": [["kit-hand/palm", 1.1, { to: .46, f: -16, tint: 0x6fb8ff, face: 1, pop: .05 }]], "+release": [["martial/palm-pulse", .9, { n: 3, gap: .08, each: .34, go: 360, f: 10, aim: 1 }]] },
  "pb-191": { boost: { jaw: 0 }, "+cast": [["kit-hand/palm", .85, { f: 26, still: .1, tint: SHADE }]], placed: [["wraith/shadow-seam", 2.6, { at: "foot", under: 1 }], ["nocturne/pulse", 2.2, { at: "foot", under: 1 }], ...grab(SHADE, 1.15)] },
  "pb-203": { cast: [["kit-bolt/spark-ring-*", 1.2, { at: "foot", under: 1, tint: GOLD }], fist(GOLD, .95), ...yellowBolts({ tint: 0xc8f4ff }), ["arc-contact/charge-flecks", 2, { f: 20 }]], release: [fist(GOLD, 1), ...yellowBolts({ tint: 0xc8f4ff })], hit: [...punches(GOLD, .8, 4), ["arc-contact/contact-splinters", 2.4, { n: 4, gap: .1, each: .22, r0: 10, front: 1 }], ["kit-bolt/bolt-*", 1.1, { tint: 0xc8f4ff, n: 5, r0: 46, flat: .8, radial: 1, spin: 5, front: 1, to: .5 }], ["kit-bolt/strike-*", 1.15, { at: "foot", from: .36, to: .8, tint: 0xfff0a0 }], ["kit-bolt/spark-ring-*", 1.3, { at: "foot", under: 1, from: .28, to: .9, tint: GOLD }]] },
  "pb-229": { boost: { cross: 0, claw: 0, hit: 1.4 }, "+cast": [fist(RED, .85)], "+hit": [["kit-fist/punch", .8, { to: .26, f: -44, q: -14, aim: 1, tint: RED, only: 0, pop: .03 }], ["kit-fist/punch", .92, { to: .28, f: -48, q: 12, aim: 1, tint: RED, only: 1, pop: .03 }]] },
  "pb-247": { boost: { knuckle: 0, "hit-spark": 1.4 }, "+cast": [fist(SHADE, .95)], "+placed": [["wraith/shadow-seam", 2, { at: "foot", under: 1 }]], "+burst": [["kit-fist/punch", 1.05, { to: .34, f: -50, aim: 1, tint: SHADE, pop: .03 }]] },
  "pb-283": { boost: { crystal: 0 }, "+cast": [fist(ORANGE, 1.15)], "+release": [fist(ORANGE, 1.15)], "+hit": punches(ORANGE, .98, 5, .13) },

  // ---- Tails, wings and other drawn bodies that carry the name (Owner 2026-12-28: redo the moves whose name could not be seen) ----
  "pb-153": { solo: 1, keep: 1, life: .6, stay: .5, cast: [["sweep-tails/steel-raise", 1, { aim: 1, under: 1, pop: 0 }]],
    release: [["sweep-tails/steel-sweep", 1, { aim: 1, pop: 0, to: .56 }]],
    hit: [["sweep-tails/steel-clang", .85, { from: .04, to: .42, pop: 0 }], burst("sweep-tails/plate", 1, 6, 96, { turn: 7, to: .46 })] },
  "pb-012": { solo: 1, keep: 1, life: .95, stay: .55, cast: [["sweep-tails/water-raise", 1, { aim: 1, under: 1, pop: 0 }]],
    release: [["sweep-tails/water-raise", 1, { aim: 1, under: 1, pop: 0, still: .8, to: .3 }], ["sweep-tails/water-sweep", 1, { aim: 1, pop: 0, from: .3, to: .86 }]],
    hit: [["sweep-tails/water-splash", .82, { to: .46, pop: 0 }]] },
  "pb-075": { solo: 1, life: .4, stay: .55, cast: [["beat-wings/wings-open", .95, { y: -12, under: 1, pop: 0 }]],
    release: [["beat-wings/wings-open", .95, { y: -12, under: 1, pop: 0, still: .7 }]],
    hit: [["beat-wings/wing-beat", .95, { on: "foe", aim: 1, alt: 1, pop: 0, to: .46 }], ["beat-wings/wing-gust", .6, { pop: 0, to: .34 }], burst("beat-wings/loose-feather", 1, 4, 92, { turn: 4, to: .55 })] },
  "pb-144": { solo: 1, life: .3, stay: .6, cast: [["rime-fangs/gape-rear", .62, { f: 40, under: 1, pop: 0 }], ["rime-fangs/gape-front", .62, { f: 40, pop: 0 }]],
    release: [["rime-fangs/gape-rear", .8, { f: 46, under: 1, pop: 0, still: .9 }], ["rime-fangs/gape-front", .8, { f: 46, pop: 0, still: .9 }]],
    hit: [["rime-fangs/snap-rear", 1, { under: 1, pop: 0, to: .56 }], ["rime-fangs/snap-front", 1, { pop: 0, to: .56 }], burst("rime-fangs/chip", 1.1, 8, 96, { turn: 6, from: .1, to: .56 })] },
  "pb-113": { solo: 1, life: .9, cast: [["rime-fangs/rime-flare", .8, { f: 30, pop: .25, loop: .3 }], ["glacier/snow-star", 1.6, { n: 6, r0: 78, r1: 16, spin: 2, f: 30, flat: .8, front: 1 }]],
    release: [["rime-fangs/ray-*", 1.15, { beam: 1, bare: 1, f: 30, range: 440 }], ["rime-fangs/rime-flare", 1, { f: 30, pop: 0, loop: .24 }]],
    burst: [["rime-fangs/rime-bloom", 1, { at: "foot", pop: 0, to: .8 }]] },
  "pb-092": { solo: 1, life: .3, cast: [["wrath-orb/orb-grow", 1, { at: "head", y: -34, pop: 0 }]],
    release: [["wrath-orb/comet", 1.1, { path: "go", land: .27, to: .3, aim: 1, pop: 0, loop: .16 }]],
    burst: [["wrath-orb/wrath-blast", .8, { pop: 0, to: .46 }], burst("wrath-orb/cinder", 1.2, 8, 104, { up: 40, to: .5 })] },

  "pb-103": { solo: 1, life: 1.1, stay: .5, cast: [["estuary/break-foam", 1.8, { at: "foot", under: 1, loop: .3 }]],
    release: [["estuary/break-foam", 1.6, { at: "foot", under: 1, loop: .24, to: .3 }], ["turning-tides/flip-wheel", .92, { y: 14, face: 1, from: .16, loop: .26 }]],
    hit: [["turning-tides/flip-heel", 1, { on: "foe", face: 1, pop: 0, to: .4 }], ["tidal/crown", 1.5, { at: "foot", to: .46, pop: 0 }]] },
  "pb-170": { solo: 1, life: .35, stay: .46, cast: [["swift-fists/mach-fist", .5, { f: 8, aim: 1, pop: .2, loop: .16 }]],
    release: [["swift-fists/mach-fist", 1, { f: 46, aim: 1, pop: .04, loop: .12 }]], hit: [["swift-fists/mach-hit", 1, { aim: 1, pop: 0, to: .44 }]] },
  "pb-222": { life: 1.36, "+cast": [["swift-fists/gale-rear", .8, { under: 1, pop: .25, loop: .2 }], ["swift-fists/gale-front", .8, { pop: .25, loop: .2 }]],
    "+release": [["swift-fists/gale-rear", 1, { under: 1, pop: 0, loop: .16 }], ["swift-fists/gale-front", 1, { pop: 0, loop: .16 }]],
    "+hit": [["swift-fists/gale-rear", 1, { on: "foe", under: 1, only: 1, pop: 0, loop: .16, to: .4 }], ["swift-fists/gale-front", 1, { on: "foe", only: 1, pop: 0, loop: .16, to: .4 }]] },

  // ---- Claws, bites and blades ----
  "pb-003": { "+hit": [["blades/crescent", 2.1, { n: 3, gap: .1, each: .26, f: -34, go: 260, qs: 22, aim: 1 }]] },
  "pb-045": { boost: { claw: 0, hit: 1.3 }, "+hit": [...rake(CREAM, 1.45), burst("alloy-mill/armor-scale", .9, 5, 84, { turn: 6 })] },
  "pb-048": { boost: { hit: 1.3 }, "+release": [["blades/crescent", 1.9, { f: 34, aim: 1 }]], "+hit": [["blades/crescent", 2.7, { f: -40, go: 260, aim: 1, to: .34 }]] },
  "pb-062": { boost: { talons: 0, "chime-scale": { as: "forge/ember", s: 1.6 }, "hit-spark": { as: "forge/flare-burst", s: 1 } }, "+release": [["forge/flame-wake", 2.2, { f: 10, aim: 1 }]], "+hit": [...cross(ORANGE, 1.05), ["forge/ember", 1.3, { y: 22, to: .5 }]] },
  "pb-071": { boost: { "*": 2 }, "+hit": bite(VIOLET, 1.4) },
  "pb-090": { boost: { claw: 0, hit: 1.3 }, "+hit": [["normal-ink/guard", 2.1, { f: -12, to: .14, pop: 0 }], ["kit-claw/rake", 1.1, { from: .06, to: .48, tint: CREAM, face: 1, pop: 0 }], ["normal-ink/chip", 1.1, { n: 6, r0: 14, r1: 90, flat: .8, turn: 6, from: .12, to: .5 }]] },
  "pb-112": { boost: { talons: 0, "vanish-smoke": 2.2, impact: 1.5, "wingtip-wake": 1.4 }, "+hit": rake(0xd65a8c, 1.4) },
  "pb-117": { boost: { "wind-cut": 0, "claw-arc": { s: 1.5, tint: 0x9dff7a } }, "+hit": [["foliage/incision", 2.8, { to: .34, alt: 1, aim: 1, rot: .5 }], ["foliage/willow", 2.6, { n: 5, r0: 14, r1: 84, flat: .8, turn: 8, to: .5 }]] },
  "pb-159": { boost: { willow: 2.6, ochre: 2.6 }, "+hit": [["foliage/incision", 3, { to: .34, alt: 1, aim: 1, rot: .5 }], ["foliage/willow", 2.6, { n: 6, gap: .04, each: .4, go: 150, f: -40, qs: 14, aim: 1 }]] },
  "pb-163": { boost: { tongue: 2.1, "hit-spark": 1.5 }, slow: 1.4 },
  "pb-176": { boost: { "back-cut": 0, "vent-shard": 1.9, "hit-spark": 1.3 }, "+hit": rake(STEEL, 1.5) },
  "pb-192": { boost: { "back-cut": 1.25, "hit-spark": 1.5 }, slow: 1.3 },
  "pb-201": { boost: { talon: 2.4, "shadow-seam": 1.3, "vanish-smoke": 1.8 }, "+hit": rake(SHADE, 1.5) },
  "pb-205": { boost: { fang: 0, contact: 1.4 }, "+cast": openJaws(VENOM), "+hit": [...bite(VENOM, 1.15)] },
  "pb-213": { boost: { upper: 0, lower: 0, shock: 1.8, lens: 2.2 }, "+cast": openJaws(VIOLET), "+hit": bite(VIOLET, 1.4) },
  "pb-217": { boost: { talons: 0, "back-cut": 1.4, impact: 1.4, "vanish-smoke": 1.6 }, "+hit": rake(0xd65a8c, 1.35) },
  "pb-246": { boost: { talon: 1.9, "hit-spark": 1.3 }, "+burst": rake(VIOLET, 1.5) },
  "pb-260": { boost: { claw: 0, hit: 1.4 }, "+hit": rake(WHITE, 1.45) },

  // ---- Rushes and kicks ----
  "pb-001": { boost: { ripple: 1.6, "shale-spray": 1.7, "grit-wake": 1.5 }, "+cast": [["granite/moss-boulder", .6, { n: 4, r0: 92, r1: 50, spin: 4, flat: .6 }]], "+release": [["granite/moss-boulder", .62, { n: 4, r0: 50, spin: 8, flat: .6, pop: 0 }]], "+hit": [burst("granite/moss-boulder", .7, 5, 112, { turn: 5, pop: 0 })] },
  "pb-068": { boost: { "rush-fin": { as: "forge/flame-wake", s: 2 }, "chime-scale": { as: "forge/ember", s: 2.4 }, "hit-spark": { as: "forge/flare-burst", s: 1.3 } }, "+cast": [["forge/ember", 1.9, { at: "foot", y: -14, under: 1 }]], "+release": [["forge/ember", 2.2, { y: 18, under: 1 }], ["forge/flame-wake", 2.8, { f: -14, aim: 1 }], ["forge/ember", 1.4, { n: 3, r0: 34, spin: 9 }]] },
  "pb-082": { boost: { horn: 2.6, hit: 1.7, "speed-wake": 2.2 }, "+cast": aura(RED, 1.05), "+release": [["normal-ink/horn", 2.8, { f: 40, aim: 1 }], ["motion-ink/wingtip-wake", 2.2, { f: -46, aim: 1 }]], "+hit": [["normal-ink/horn", 2.7, { f: -26, aim: 1, to: .3 }]] },
  "pb-116": { boost: { horn: 2, hit: 1.5 }, slow: 1.3 },
  "pb-128": { boost: { shell: 1.7, hit: 1.9, "speed-wake": 2, "speed-tap": 1.8 }, slow: 1.4, "+hit": [["normal-ink/shell", 1.6, { f: -26, to: .22, pop: 0 }]] },
  "pb-130": { boost: { ember: 1.5 }, "+cast": [["forge/ember", 2.3, { y: 16, under: 1 }], ["forge/ember", 1.5, { at: "foot", n: 3, r0: 36, spin: 4 }]] },
  "pb-136": { boost: { horn: { s: 2.1, tint: 0xcfe6ff }, hit: 1.6, "speed-wake": 2 }, slow: 1.3 },
  "pb-218": { boost: { "speed-wake": 2.5, "speed-breaker": 1.5, hit: 1.5 }, "+release": [["flight/sun-wake", 1.5, { f: -20, aim: 1, tint: CREAM }]], life: .55 },
  "pb-279": { "+cast": aura(ORANGE, 1.1), "+hit": [["martial/hit-petals", 1.35, { to: .45 }]], boost: { "sonic-impact": 1.2, cross: 1.8, "pillar-stone": 2.2, hit: 1.2, "speed-wake": 1.8 } },
  "pb-281": { boost: { "*": 1.6 }, "+hit": rake(SHADE, 1.3) },
  "pb-291": { boost: { "speed-wake": 2.5, hit: 1.4, "sonic-impact": 1.4, "speed-skid": 1.8 }, "+cast": aura(CREAM, 1.1), "+release": [["flight/sun-wake", 1.4, { f: -16, aim: 1, tint: CREAM }]] },
  "pb-301": { "+cast": [["kit-bolt/spark-ring-*", 1.1, { at: "foot", under: 1, tint: GOLD }]], "+release": [["kit-bolt/spark-ring-*", 1.1, { at: "foot", under: 1, tint: GOLD }], ["kit-bolt/bolt-*", .9, { at: "foot", y: -10, n: 4, r0: 30, radial: 1, spin: 8, flat: .7, front: 1, tint: GOLD }]], life: .66, "+hit": [["arc-contact/contact-splinters", 2.7, { to: .4 }], ["kit-bolt/spark-ring-*", 1.3, { at: "foot", under: 1, tint: GOLD, to: .7 }], ["kit-bolt/strike-*", 1, { at: "foot", tint: GOLD, to: .5, only: 1 }]] },
  "pb-324": { boost: { seal: 2.3, shock: 1.5, pulse: 2, swift: 1.9 }, slow: 1.3 },

  // ---- Shots ----
  "pb-035": { cast: [["forge/cinder-orb", 2.3, { f: 26, pop: .3 }], orbit("dragon-sigil/chime-scale", 1.2, 4, 46, { f: 26, flat: .8, front: 1, spin: 6 })], shot: [["forge/flame-wake", 2.4, { f: -40, aim: 1 }], ["forge/cinder-orb", 2.2, { pop: 0, loop: .35 }], orbit("dragon-sigil/chime-scale", 1, 5, 42, { flat: .85, front: 1, spin: 9 })], hit: [["forge/flare-burst", 2, { to: .5 }], burst("dragon-sigil/chime-scale", 1.05, 6, 90, { turn: 6 })], solo: 1 },
  "pb-061": { "+cast": [["forge/ember", 1.4, { f: 26, y: -8 }]], beam: [["forge/ember", 1, { jet: 1 }]], hit: [["forge/flare-burst", 2, { to: .4 }]], boost: { "chime-scale": 0, "fume-coil": 0 } },
  "pb-064": { boost: { "dragon-dart": { as: "forge/flame-wake", s: 2.4 }, "rush-fin": { as: "forge/ember", s: 1.7 }, "hit-spark": { as: "forge/flare-burst", s: 1.5 }, "chime-scale": { as: "forge/ember", s: 1.8 } } },
  "pb-065": { boost: { "horned-core": { as: "forge/cinder-orb", s: 2.8 }, lance: 0, "beam-gold": 0, "fume-coil": 0, "chime-scale": { as: "forge/ember", s: 2 }, "hit-spark": { as: "forge/flare-burst", s: 1.6 } }, "+shot": [["forge/cinder-orb", 3.1, { loop: .3, only: 1, of: 3 }], ["forge/ember", 1.3, { loop: .3, not: 1, of: 3 }]], beam: [["forge/ember", 1, { jet: 1, only: 1, of: 3 }]], "+hit": [["fire-salvo/fireball", 2.2, { y: 14, to: .7 }]] },
  "pb-066": { cast: [["forge/cinder-orb", 1.8, { f: 28, pop: .3 }]], release: [["kit-beam/body-*", 1.35, { beam: 1, f: 26, tint: ORANGE }]], life: .6, hit: [["forge/ember", 2, { y: 18, to: .6 }]], solo: 1 },
  "pb-067": { cast: [["forge/cinder-orb", 2.6, { f: 28, pop: .3 }], ["forge/ember", 1.5, { f: 28, y: 6 }]], beam: [["forge/flame-wake", 2.6, { path: "go", land: .2, to: .2, aim: 1, f: -40, pop: 0 }], ["forge/cinder-orb", 3.1, { path: "go", land: .2, to: .2, pop: 0, loop: .3 }]], hit: [["fire-salvo/fireball", 2.6, { y: 14, to: .7 }], ["forge/flare-burst", 2.5, { to: .5 }], ["fire-salvo/blast-smoke", 2.2, { from: .2, to: .9 }]], solo: 1 },
  "pb-074": { solo: 1, cast: [["normal-ink/drum", 1.6, { f: 24, y: 6, pop: .15, loop: .3 }]], release: [["normal-ink/drum", 1.9, { f: 26, y: 6, loop: .16 }]], shot: [["motion-ink/sound-front", 2.1, { aim: 1, loop: .3 }], ["motion-ink/sound-front", 1.7, { f: -30, aim: 1, loop: .3 }], ["motion-ink/sound-front", 1.3, { f: -56, aim: 1, loop: .3 }]], hit: [["normal-ink/hit", 2, { to: .3 }], ["normal-ink/sonic-pressure-wave", 1.5, { at: "foot", n: 3, gap: .14, each: .5 }]] },
  "pb-086": { solo: 1, cast: [["kit-eye/eye-*", 1.1, { at: "head", y: -34, tint: VIOLET }]], release: [["kit-eye/eye-fire", 1.1, { at: "head", y: -34, tint: VIOLET, pop: 0 }], ["psion/pulse", 1.9, { n: 3, gap: .06, each: .3, go: 700, f: 20, aim: 1 }]], hit: [["psion/shock", 2.1, { to: .4 }], ["motion-ink/bind-back", 1.6, { under: 1, y: 14, to: .7, loop: .7, tint: VIOLET }], ["motion-ink/bind-front", 1.6, { y: 14, to: .7, loop: .7, tint: 0xe2c0ff }], ["psion/lens", 2.6, { to: .7 }]] },
  "pb-093": { boost: { ember: 1.7 }, "+cast": [["forge/cinder-orb", 2.4, { f: 32, pop: .5, loop: .4 }]] },
  "pb-102": { boost: { "muzzle-iris": 1.5, "hit-spark": 1.2, "shock-chip": 1.6, rivet: 1.6 }, "+release": [["kit-beam/body-*", 1.1, { beam: 1, f: 24, tint: STEEL, to: .62 }]], life: .62 },
  "pb-114": { solo: 1, cast: [["kit-eye/eye-*", 1.15, { at: "head", y: -34, tint: VIOLET }]], release: [["kit-eye/eye-loop", 1.15, { at: "head", y: -34, tint: VIOLET, pop: 0, loop: .8 }], ["kit-beam/body-*", 1.2, { beam: 1, y: -84, tint: VIOLET }], ["kit-eye/eye-fire", 1.15, { at: "head", y: -34, tint: VIOLET, pop: 0, to: .4 }]], life: .62 },
  "pb-118": { boost: { comet: 2, shock: 1.4, "nova-star": 2.2 }, "+cast": [["psion/comet", 2, { on: "foe", at: "head", y: -70, rot: 1.57, pop: .5 }]], "+hit": [["psion/comet", 2.3, { rot: 1.57, fall: 60, land: .06, to: .16, pop: 0 }], burst("psion/nova-star", 1.4, 5, 96)] },
  "pb-120": { solo: 1, cast: [["grove/bud-core", 1.4, { f: 24 }]], release: [["kit-vine/vine-body", 1, { tile: 48, to: .62 }], ["kit-vine/vine-tip-*", 1.4, { on: "foe", face: 1, x: -30, to: .62 }], ["grove/sap", 1.9, { n: 6, gap: .08, each: .34, path: "back", from: .1, to: .85, tint: 0xc8ff9a }]], life: .85, hit: [["grove/bud-core", 1.8, { to: .4, tint: 0xc8ff9a }]] },
  "pb-141": { solo: 1, cast: [["motion-ink/sound-front", 1.7, { f: 20, aim: 1, tint: SOUND, loop: .2 }]], release: [waves("motion-ink/sound-front", 1.7, SOUND)], life: .85, hit: [["motion-ink/hit-spark", 2, { to: .34, tint: 0xe2baff }], ["motion-ink/sound-front", 1.7, { n: 6, r0: 20, r1: 84, flat: .8, radial: 1, front: 1, tint: 0xedb8ff }]] },
  "pb-143": { boost: { lance: 0 }, beam: [["kit-beam/body-*", 1.25, { beam: 1, tint: ICE }], ["glacier/snow-star", 1.8, { n: 6, gap: .08, each: .4, path: "go", wave: 12 }]], "+hit": [["ice-salvo/ice-shards", 1.7, { to: .5 }], ["kit-frost/bed-32-*", 1.3, { at: "foot", under: 1, to: .9, only: 1 }]] },
  "pb-146": { boost: { lance: 1.8, "ice-impact": 2.2, "ice-shards": 2 }, "+shot": [["kit-beam/thin-*", 1.4, { tile: 48, tint: ICE }]] },
  "pb-162": { boost: { "coil-back": 1.4, "coil-front": 1.4, "creeping-root": 1.4, "soil-sprout": 1.5, seed: 1.9 } },
  "pb-169": { boost: { lumen: 1.9, prayer: 2.2, shock: 1.8, star: 2.2 }, "+shot": [["psion/prayer", 1.9, {}]], "+hit": [["psion/prayer", 2.7, { to: .6 }]] },
  "pb-171": { boost: { willow: 1.9 } },
  "pb-182": { boost: { facet: 0, moon: 0, shards: 1.1 }, cast: [["fae-prism/moon", 2.6, { at: "head", y: -30, pop: .3 }]], "+release": [["fae-prism/moon", 2.6, { at: "head", y: -30, pop: 0 }], ["kit-beam/body-*", 1.3, { beam: 1, y: -80, tint: 0xcdb8ff, from: .4 }]], life: .95, "+placed": [["fae-prism/moon", 1.7, { at: "foot", under: 1, sy: .5 }]] },
  "pb-186": { boost: { "mud-dart": 2.1, "mud-splat": 1.4, "clay-clod": 1.8 }, "+hit": [burst("terrain/clay-clod", 1.3, 5, 76, { turn: 6 })] },
  "pb-196": { boost: { coin: 1.7, hit: 2 }, "+hit": [burst("normal-ink/coin", .9, 3, 88, { to: .6 })] },
  "pb-215": { boost: { spindle: 2.3, shock: 1.6 } },
  "pb-223": { boost: { "racing-edge": 2.9, incision: 1.6 }, "+shot": [["foliage/willow", 1.7, { n: 4, f: -34, qs: 13, spin: 0, turn: 9 }], ["shared-ink/streak", 3.4, { n: 3, f: -62, qs: 12, aim: 1, tint: GREEN }]], "+hit": [burst("foliage/willow", 1.6, 7, 84, { turn: 6 })] },
  "pb-249": { boost: { "hail-core": 2, "ice-shards": 2.4, "snow-star": 2.4 }, "+hit": [["ice-salvo/ice-impact", 1.7, { to: .5 }], ["kit-frost/bed-48-*", 1.2, { at: "foot", under: 1, to: 1.1 }]] },
  "pb-253": { boost: { "wing-scale": 2, contact: 1.6 }, "+shot": [["insect-wing/pollen-dust", 2.6, { loop: .4, tint: CREAM }], ["insect-wing/wake", 2, { n: 3, f: -34, qs: 24, aim: 1 }], orbit("insect-wing/wing-scale", 1, 4, 34, { spin: 9, flat: .8, front: 1 })], "+hit": [["insect-wing/pollen-dust", 3, { tint: CREAM, once: 1 }], burst("shared-ink/twinkle", 1.7, 7, 84, { tint: STEEL })] },
  "pb-276": { beam: [["kit-beam/body-*", 1.35, { beam: 1, tint: STEEL }], ["alloy-mill/rivet", 1.7, { n: 6, gap: .08, each: .3, path: "go" }]], boost: { "hit-spark": 1.4, "shock-chip": 1.6, "muzzle-iris": 1.2 } },
  "pb-296": { boost: { "charge-flecks": 1.3, "lance-head": 1.6, "coil-wake": 1.5 }, "+hit": [["kit-bolt/strike-*", .85, { at: "foot", n: 5, r0: 58, spin: 0, flat: .5, tint: GOLD, to: 1 }], ["kit-bolt/spark-ring-*", 1.4, { at: "foot", under: 1, tint: GOLD, to: 1.05 }], ["kit-bolt/spark-ring-*", 1.2, { y: -30, tint: GOLD, to: 1.05 }]] },
  "pb-300": { boost: { "lance-head": 0, "contact-splinters": 1.45 }, "+hit": [["kit-bolt/strike-*", 1.38, { at: "foot", tint: GOLD, to: .78 }], ["kit-bolt/spark-ring-*", 1.42, { at: "foot", under: 1, tint: GOLD, to: .88 }]] },

  // ---- Placed areas and falling things ----
  "pb-038": { boost: { lantern: 2, "hit-spark": .8 } },
  "pb-125": { boost: { "hail-core": 1.9 }, "+release": [["glacier/hail-core", 1.1, { n: 7, r0: 62, flat: .5, at: "foot", fall: 150, land: .4, gap: .09, each: .7, pop: 0, y: -10 }], ["glacier/snow-star", 1.9, { n: 5, r0: 54, spin: 2.4, y: -10 }]], life: 1.2 },
  "pb-148": { cast: [["kit-frost/mist-*", 1.2, { at: "foot", under: 1 }], ["glacier/snow-star", 2, { n: 5, r0: 60, flat: .5, spin: 3 }]], boost: { lance: 2.1, "ice-impact": 1.9, "ice-shards": 1.9, "frost-crack": 1.7 }, "+hit": [["glacier/ice-pillar", 1.7, { at: "foot", y: -30, to: .6, pop: 0 }]] },
  "pb-262": { boost: { bubble: 2, note: 1.6 } },

  // ---- Made clearer (Owner 2026-12-28): the older picture was too small or too pale to be read ----
  "pb-286": { boost: { star: 1.7 }, "+cast": [orbit("normal-ink/star", 1.1, 5, 46, { flat: .8, front: 1, spin: 7 })], "+shot": [["shared-ink/twinkle", 1.9, { n: 4, f: -36, qs: 9, tint: CREAM }], ["shared-ink/streak", 2.8, { f: -40, aim: 1, tint: GOLD }]], "+hit": [["psion/nova-star", 1.7, { to: .24, pop: 0 }]] },
  "pb-051": { boost: { prism: 1.6 }, "+cast": [["psion/nova-star", 1.5, { f: 30, loop: .3 }]], "+shot": [["psion/nova-star", 1.7, { loop: .3 }], orbit("fae-prism/glint", 1.8, 5, 34, { flat: .9, front: 1, spin: 7 })], "+hit": [["fae-prism/shards", 2.3, { once: 1 }], ["psion/nova-star", 2.4, { to: .32, grow: 1.3, pop: 0 }], burst("fae-prism/glint", 2, 7, 82, { turn: 3 })] },
  "pb-013": { boost: { "*": 1.35 }, "+cast": [["martial/aura-core", 1.3, { f: 32, loop: .3 }]], "+shot": [["martial/aura-core", 1.7, { loop: .3 }], ["shared-ink/streak", 3, { n: 3, f: -56, qs: 16, aim: 1, tint: AQUA }]], "+hit": [["martial/aura-core", 2, { to: .16, grow: 1.4, pop: 0 }], ["shared-ink/ring", 1.7, { to: .36, grow: 1.5, tint: AQUA, pop: 0 }]] },
  "pb-119": { boost: { "toothed-wheel": 1.6 }, "+cast": [["alloy-mill/toothed-wheel", 1.6, { f: 34, loop: .3, turn: 8 }]], "+shot": [["alloy-mill/toothed-wheel", 1.9, { turn: 14 }], ["alloy-mill/shock-chip", 1.7, { n: 2, f: -32, qs: 24, aim: 1, loop: .2 }]], "+hit": [["alloy-mill/toothed-wheel", 2.3, { to: .36, turn: 16, pop: 0 }], burst("alloy-mill/shock-chip", 1.7, 6, 74, { radial: 1 })] },
  "pb-179": { boost: { "*": 1.35 }, "+shot": [["shared-ink/orb", 1.9, { tint: STEEL }], ["shared-ink/orb", 1.1, { x: -5, y: -6, tint: WHITE, a: .8 }], ["shared-ink/streak", 3, { f: -44, aim: 1, tint: STEEL }]], "+hit": [["normal-ink/burst", 1.9, { to: .4, pop: 0 }], burst("shared-ink/orb", .8, 5, 72, { up: 24, tint: STEEL })] },
  "pb-030": { boost: { "cicada-wave": 1.7 }, "+cast": [["insect-wing/cicada-wave", 1.6, { f: 34, aim: 1, loop: .24, tint: GREEN }]], "+shot": [["insect-wing/cicada-wave", 2.5, { aim: 1, loop: .24, tint: GREEN }], ["insect-wing/cicada-wave", 1.8, { f: -40, aim: 1, loop: .24, tint: GREEN, a: .75 }]], "+hit": [["insect-wing/cicada-wave", 2.8, { to: .36, aim: 1, loop: .2, grow: 1.3, tint: GREEN, pop: 0 }]] },
  "pb-208": { boost: { "pollen-sac": 1.7, "pollen-dust": 1.5 }, "+shot": [["shared-ink/orb", 2, { tint: GOLD }], ["insect-wing/pollen-dust", 1.9, { loop: .4, tint: GOLD }]], "+hit": [["insect-wing/pollen-dust", 3.2, { once: 1, tint: GOLD }], ["insect-wing/pollen-dust", 2.2, { once: 1, from: .08, tint: CREAM }], burst("insect-wing/pollen-sac", 1, 5, 74, { up: 24, turn: 5 })] },
  "pb-241": { boost: { "pressure-stream": 1.9, "impact-spray": 1.6, steam: 1.1 }, "+cast": [["estuary/steam", 1.4, { n: 2, f: 26, qs: 20, up: 50 }]], "+shot": [["estuary/pressure-stream", 1.7, { aim: 1, f: -30 }]], "+hit": [["estuary/impact-spray", 2.2, { to: .4, once: 1 }], ["estuary/steam", 1.3, { n: 3, r0: 34, r1: 62, up: 74 }]] },
  "pb-181": { boost: { "sky-mirror": 1.2 }, "+cast": [["flight/sky-mirror", 1, { n: 2, f: 44, qs: 62 }]], "+release": [["flight/sky-mirror", 1, { n: 3, f: 56, qs: 40, a: .9 }], ["shared-ink/streak", 3.4, { n: 3, f: 40, fan: .5, go: 260, aim: 1, tint: ICE }]], life: .5, "+hit": [["flight/sky-mirror", .7, { n: 3, r0: 26, r1: 72, to: .34, turn: 4, front: 1 }], burst("shared-ink/twinkle", 1.9, 7, 74, { tint: ICE })] },
  "pb-319": { boost: { "wing-rising": 1.5, "wing-falling": 1.5 }, "+cast": [["beat-wings/wings-open", .62, { y: -18, under: 1, once: 1, pop: 0 }]], "+release": [["motion-ink/wingtip-wake", 2.4, { n: 2, f: -40, qs: 40, aim: 1 }]], "+hit": [["beat-wings/wing-beat", .74, { once: 1, to: .4, f: -16, face: 1, pop: 0 }], burst("beat-wings/loose-feather", 1.3, 5, 80, { up: 26, turn: 5 })] },
  "pb-220": { boost: { "sonic-rattling-stones": 1.3 }, "+release": [["normal-ink/horn", 1.9, { n: 2, f: 34, qs: 30, aim: 1, tint: CREAM }], ["normal-ink/dust", 1.2, { n: 2, f: -44, qs: 22, loop: .3, at: "foot" }]], life: 1, "+hit": [["normal-ink/horn", 2.6, { n: 2, qs: 34, f: -20, go: 150, aim: 1, to: .26, tint: CREAM, front: 1 }], ["rocks/fault", 1.8, { at: "foot", under: 1 }], ["normal-ink/dust", 1.1, { n: 5, r0: 34, r1: 90, at: "foot", under: 1 }]] },
  "pb-133": { boost: { "*": 1.4 }, "+hit": [["wraith/wraith", 2.3, { f: -30, go: 210, aim: 1, to: .3, pop: 0 }], ["wraith/talon", 2.2, { from: .08, to: .42, face: 1, pop: 0 }], burst("wraith/shadow-seam", 1.2, 5, 78, { radial: 1 })] },
  "pb-271": { boost: { "*": 1.35 }, "+hit": [["forge/wisp", 2.4, { f: 10, go: 190, aim: 0, up: 40, to: .5, tint: 0xcfe9ff, a: .95 }], ["psion/shock", 2, { to: .36, once: 1, tint: 0xcfe9ff, pop: 0 }], burst("forge/wisp", 1.1, 5, 74, { up: 34, tint: 0xcfe9ff })] },
  "pb-214": { boost: { "*": 1.5 }, "+release": [["blades/crescent", 2, { f: 36, aim: 1, tint: VIOLET }]], "+hit": [["blades/crescent", 2.7, { to: .28, f: -26, go: 170, aim: 1, tint: VIOLET, pop: 0 }], ["blades/cut-flash", 1.9, { from: .06, to: .32, tint: 0xe6d4ff, pop: 0 }]] },
  "pb-197": { boost: { "*": 1.2 }, "+release": [fist(RED, 1)], "+hit": punches(RED, .85, 1) },
  "pb-204": { boost: { "*": 1.3 }, "+hit": [...punches(0xff9ad8, .8, 1), ["fae-prism/heart", 1.2, { n: 2, r0: 34, r1: 58, up: 40, to: .4, front: 1 }]] },
  "pb-207": { boost: { needle: 1.3, vapor: 1.6 }, "+release": [["venom-mire/needle", 1.7, { f: 50, aim: 1 }]], "+hit": [["venom-mire/needle", 2.1, { f: -46, go: 260, aim: 1, to: .22, pop: 0 }], ["venom-mire/vapor", 2.6, { once: 1 }], burst("venom-mire/contact", 1, 3, 40, { tint: VENOM })] },
  "pb-124": { boost: { flywheel: 1.6 }, "+release": [["alloy-mill/flywheel", 2, { at: "foot", y: -6, loop: .16 }], ["alloy-mill/flywheel", 1.7, { y: 4, loop: .16 }], ["alloy-mill/flywheel", 1.3, { y: -26, loop: .16 }], ["normal-ink/dust", 1.4, { n: 2, f: -36, at: "foot", loop: .26 }]], life: 1, "+hit": [["alloy-mill/flywheel", 2.6, { to: .4, loop: .14, grow: 1.3 }], ["normal-ink/rotor", 1.8, { to: .34, turn: 18, tint: STEEL }], burst("alloy-mill/shock-chip", 1.6, 6, 78, { radial: 1 })] },
  "pb-059": { boost: { "speed-wake": 1.6 }, "+release": [["normal-ink/gust", 2, { n: 3, f: -44, qs: 24, aim: 1 }], ["kit-aura/rear-*", 1, { at: "foot", under: 1, tint: RED }], ["kit-aura/front-*", 1, { at: "foot", tint: RED }]], life: 1, "+hit": [["normal-ink/burst", 2.4, { to: .42, pop: 0 }], ["normal-ink/hit", 2.4, { to: .26, once: 1, pop: 0 }], ["shared-ink/ring", 1.7, { to: .34, grow: 1.5, pop: 0 }]] },
  "pb-289": { boost: { "speed-wake": 1.6, hit: 1.4 }, "+release": [["normal-ink/gust", 1.7, { n: 2, f: -44, qs: 26, aim: 1 }], ["normal-ink/dust", 1, { f: -34, at: "foot", loop: .3 }]], life: .8, "+hit": [["normal-ink/hit", 2.3, { to: .3, once: 1, pop: 0 }], ["shared-ink/ring", 1.4, { to: .32, grow: 1.5, pop: 0 }], ["normal-ink/dust", .9, { n: 4, r0: 30, r1: 74, at: "foot", under: 1 }]] },
  "pb-231": { boost: { chip: 1.6, "sonic-rattling-stones": 1.5 }, "+release": [["rocks/shale", 1.5, { n: 3, f: -40, qs: 20, turn: 6 }]], "+hit": [["rocks/boulder", 1.7, { fall: 130, land: .14, to: .3, turn: 4, pop: 0 }], ["rocks/fault", 1.8, { at: "foot", under: 1, from: .1 }], burst("rocks/shale", 1.5, 7, 90, { from: .1, up: 34, turn: 6 })] },
  "pb-161": { boost: { mandibles: 1.6, "vital-drop": 1.7 }, "+hit": [["insect-wing/vital-drop", 2.2, { on: "foe", n: 4, gap: .05, each: .34, path: "back", wave: 12, tint: RED }]] },
  "pb-224": { boost: { rotor: 1.6, gust: 1.5, arc: 1.4 }, "+shot": [["normal-ink/rotor", 2, { turn: 16, tint: GREEN }], ["normal-ink/gust", 1.6, { n: 3, r0: 36, spin: 9, flat: .6, front: 1 }]], "+hit": [["normal-ink/rotor", 2.3, { to: .3, turn: 18, tint: GREEN, pop: 0 }]] },
  "pb-299": { boost: { "*": 1.35 }, stay: .9, "+area": [["kit-bolt/spark-ring-*", 1.5, { at: "foot", y: -6, tint: GOLD }], ["kit-bolt/spark-ring-*", 1, { at: "foot", y: -8, from: .1, tint: 0xfff2a8 }], ["arc-contact/contact-splinters", 1.9, { n: 4, r0: 34, r1: 62, flat: .5, gap: .16, each: .4, at: "foot" }]] },
  "pb-198": { boost: { note: 1.9, rim: 1.5 }, stay: 1.4, "+placed": [["normal-ink/rim", 2.4, { at: "foot", under: 1, loop: .5, tint: SOUND }], orbit("normal-ink/note", 1.2, 4, 58, { from: .5, tint: SOUND, spin: 3 })] },
  "pb-047": { boost: { "*": 1.2 }, life: 1.1, self: [["wraith/lantern", 2, { y: -58, pop: .2 }], orbit("wraith/curse-nail", 1.4, 5, 62, { flat: .5, spin: 4 }), ["wraith/shadow-seam", 2.4, { at: "foot", under: 1 }], ...aura(SHADE, 1.2)] },
  "pb-151": { boost: { "*": 1.15 }, life: 1.1, self: [["alloy-mill/armor-scale", 1.15, { n: 6, r0: 78, r1: 56, flat: .5, spin: 1.6 }], ["alloy-mill/crowned-guard", 2, { from: .25, a: .95, pop: .16 }], orbit("shared-ink/twinkle", 1.7, 5, 58, { tint: STEEL, flat: .8, front: 1 }), ...aura(STEEL, 1.05)] },
  "pb-104": { boost: { "*": 1.4 }, life: 1.1, self: [orbit("fae-prism/flower", 1.4, 6, 60, { flat: .55, spin: 3 }), orbit("fae-prism/petal", 1.3, 8, 42, { flat: .7, spin: -3, up: 34, front: 1 }), ...aura(0xffa6d6, 1.15)] },
  "pb-164": { boost: { screen: { s: 1.55, tint: 0xffffff, a: .95 } }, life: .9, "+release": [["psion/ward", 0.9, { y: -66, tint: 0xffffff, pop: .2 }], orbit("shared-ink/twinkle", 2.4, 8, 74, { tint: CREAM, y: -14 }), ["shared-ink/ring", 1.1, { at: "foot", under: 1, grow: 1.6, tint: GOLD, pop: 0 }]] },
  "pb-026": { boost: { "sonic-pressure-wave": 1.4, "sonic-impact": 1.5 }, "+release": [["shared-ink/ring", 1.2, { n: 3, gap: .12, each: .42, grow: 2.1, tint: SOUND, pop: 0 }]], life: .75, "+hit": [["shared-ink/ring", 1.2, { to: .34, grow: 1.7, tint: SOUND, pop: 0 }], ["normal-ink/hit", 2, { to: .28, once: 1, pop: 0 }]] },
  "pb-123": { boost: { scrap: 1.3 }, "+burst": [["venom-mire/mire-splash", 2, { at: "foot", to: .45, under: 1 }], ["venom-mire/scrap", .7, { n: 5, r0: 14, r1: 78, up: 44, turn: 6, front: 1, to: .5 }], ["venom-mire/vapor", 1.7, { once: 1, y: -20, from: .1 }]] },
  "pb-209": { boost: { wraith: 1.25 }, "+release": [["wraith/wraith", 1.1, { n: 2, f: 30, qs: 44, aim: 1 }]], "+hit": [["wraith/wraith", 1.7, { f: -26, go: 220, aim: 1, to: .24, pop: 0 }], ["psion/shock", 1.7, { to: .3, once: 1, tint: VIOLET }]] },
});
