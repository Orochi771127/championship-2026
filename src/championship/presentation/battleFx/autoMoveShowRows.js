// Which drawn parts say a move's name in the normal battle (Owner 2026-12-28: redo the moves whose picture did not).
// Keys are battle records. The rows are those of the 3v3 table (dataArenaPbReadableMoves.js, laid out by
// dataArenaPbReadableInk.js), so a part drawn once serves both battles: [part, scale, options]; one unit is one world
// pixel of a body about 85 tall. cast = the last moments of the wind-up, release = as it goes, shot = what flies,
// hit = the blow on the foe (`blow`: its size, for partners small enough to stand in a cluster). `once` plays a clip through one time.
const GOLD = 0xffd75a, BLUE = 0x6fc6ff, CYAN = 0x86f4ff, GREEN = 0xb4f06a, SHADE = 0x9a6ae0, RED = 0xff7a5a, PINK = 0xff9ad8, CREAM = 0xfff0b8;
const ring = (part, scale, n, r1, o = {}) => [part, scale, { n, r0: 10, r1, flat: .8, front: 1, ...o }];
/** Lightning out of the sky, its foot on the floor. */
const strike = (tint, x = 0, from = 0, scale = 1.1) => ["kit-bolt/strike-*", scale, { at: "foot", x, y: 4, from, to: from + .34, tint, pop: 0 }];
const beam = (tint, scale, o = {}) => ["kit-beam/body-*", scale, { beam: 1, f: 34, tint, range: 420, ...o }];
const missiles = (pack, n, wide, o = {}) => [`${pack}/missile-direction`, 1.8, { n, qs: wide / n, still: 0, aim: 1, ...o }];
/** Missiles that come down on the foe one after another. */
const rain = (pack, n, wide) => [`${pack}/missile-direction`, 2.2, { n, gap: .05, each: .2, fall: 170, land: .16, qs: wide, still: .26, pop: 0 }];
const booms = (n, wide, scale, o = {}) => ["fire-salvo/fireball", scale, { n, gap: .07, each: .36, r0: wide, r1: wide, phase: .6, flat: .7, front: 1, pop: 0, ...o }];

export const AUTO_MOVE_SHOWS = Object.freeze({
  // ---- Fire ----
  267: { cast: [["fox-mask/tails", .62, { y: -8, under: 1, still: .5, pop: .2 }]], release: [["fox-mask/tails", .62, { y: -8, under: 1, still: .6 }]],           // 緋尾妖火
    shot: [["fox-mask/fire", 1.1, { loop: .3 }], ["fox-mask/ember", 1.6, { n: 4, r0: 34, spin: 9, flat: .8, front: 1 }]],
    hit: [["fox-mask/burst", .5, { to: .4, pop: 0 }], ["fox-mask/fire", .7, { n: 5, r0: 24, r1: 74, spin: 3, flat: .7, front: 1, loop: .3 }]] },
  543: { cast: [["fire-phoenix/open", .5, { once: 1, y: -30, under: 1, pop: 0 }]],                                                                             // 鳳凰涅槃火
    shot: [["fire-phoenix/bird0", .72, { aim: 1, loop: .3 }], ["fire-phoenix/flame", 1.3, { n: 3, f: -44, qs: 14, aim: 1 }]],
    hit: [["fire-phoenix/burst", .55, { to: .42, pop: 0 }], ring("fire-phoenix/plume", 1.3, 8, 100, { up: 30, turn: 4 }), ["fire-phoenix/open", .56, { once: 1, y: -40, from: .12, pop: 0 }]], stay: .8 },
  516: { cast: [["sun-roar/sun", .46, { once: 1, y: -20, under: 1, pop: 0 }]], release: [["sun-roar/ring-0", .4, { n: 3, gap: .12, each: .36, path: "go", aim: 1, loop: .2, grow: 1.25 }]], life: .7, // 焰番獅吼
    hit: [["sun-roar/ring-0", .52, { to: .3, aim: 1, loop: .2, grow: 1.2 }], ring("fire-phoenix/flame", .9, 6, 66, { up: 16, to: .44 })] },
  546: { cast: [["sonic-rings/ring-R", .3, { face: 1, f: 26, loop: .3, tint: PINK }]], release: [["sonic-rings/ring-R", .46, { n: 3, gap: .12, each: .42, path: "go", face: 1, loop: .3, tint: PINK, grow: 1.3 }], ["forge/wisp", 1.7, { n: 6, gap: .06, each: .42, path: "go", wave: 16 }]], life: .75, // 幻紋焰嘯
    hit: [["forge/wisp", 1.6, { n: 6, r0: 16, r1: 56, spin: 3, flat: .7, front: 1 }], ["sonic-rings/ring-R", .4, { to: .34, face: 1, loop: .3, tint: PINK, grow: 1.25 }]] },
  571: { hit: [["frostfire-cross/fire", .52, { once: 1, pop: 0, to: .5 }], ["frostfire-cross/fire", .52, { once: 1, pop: 0, from: .1, to: .6, sx: -1 }], ring("frostfire-cross/flame", 1.3, 8, 92, { from: .14, up: 20 })], stay: .7 }, // 焰耀十字斬

  // ---- Thunder ----
  312: { cast: [["kit-bolt/spark-ring-*", 1.1, { tint: BLUE }]], release: [["kit-bolt/bolt-*", 1.2, { n: 3, f: -58, qs: 24, aim: 1, tint: BLUE }], ["shared-ink/streak", 3, { n: 4, f: -76, qs: 16, aim: 1, tint: CYAN }], ["blades/crescent", 2, { f: 34, aim: 1, tint: BLUE }]], life: .5, // 蒼電迅衝
    hit: [["storm-eye/burst", .42, { to: .4, pop: 0 }], ring("kit-bolt/bolt-*", 1, 5, 74, { radial: 1, tint: BLUE })] },
  315: { cast: [["kit-bolt/spark-ring-*", 1, { tint: GOLD }]], hit: [["blades/crescent", 2.6, { to: .3, aim: 1, tint: GOLD, f: -8, go: 120 }], ["thunder-horn/bolt", .66, { once: 1, to: .4, y: -40, rot: .5, pop: 0 }], ["horn-rod/strike", .5, { once: 1, from: .08, to: .46, pop: 0 }]] }, // 曜脈雷斬
  352: { cast: [["thunder-horn/cloud", .5, { on: "foe", at: "head", y: -60, still: .4, pop: .2 }]], release: [["thunder-horn/cloud", .5, { on: "foe", at: "head", y: -60, still: .45, pop: 0 }]], life: .4, // 潮鑄落雷
    hit: [["thunder-horn/cloud", .5, { at: "head", y: -60, still: .5, pop: 0, to: .4 }], strike(GOLD, 0, 0, 1.25), ["tidal/crown", .95, { at: "foot", y: -8, once: 1, to: .4, pop: 0 }], strike(BLUE, 26, .2, .9)] },
  364: { cast: [["thunder-drums/wave", .5, { once: 1, pop: 0 }]], release: [["brass-gong/wave-0", .7, { n: 3, gap: .1, each: .4, path: "go", aim: 1, loop: .2 }], ["thunder-drums/wave", .7, { once: 1, pop: 0, to: .5 }]], life: .65, // 爵潮雷鳴
    hit: [["thunder-drums/wave", .7, { once: 1, pop: 0, to: .4 }], strike(BLUE, -18), strike(GOLD, 22, .12)] },
  368: { cast: [["thunder-horn/arc", .7, { once: 1, y: -18, pop: 0 }]], release: [["kit-bolt/spark-ring-*", 1.3, { tint: GOLD }], ["thunder-horn/arc", .8, { once: 1, y: -10, pop: 0 }]], life: .34,  // 熔角雷突
    hit: [["normal-ink/horn", 3.2, { to: .24, aim: 1, tint: 0xffe2a8, f: -20, go: 160 }], ["horn-rod/strike", .62, { once: 1, to: .46, pop: 0 }], strike(GOLD, 0, .1, 1.2)], stay: .6 },
  374: { cast: [["thunder-horn/cloud", .62, { on: "foe", at: "head", y: -66, still: .3, pop: .2 }]], release: [["thunder-horn/cloud", .62, { on: "foe", at: "head", y: -66, still: .4, pop: 0 }]], life: .4, // 虹嵐雷暴
    hit: [["thunder-horn/cloud", .66, { at: "head", y: -66, still: .45, pop: 0 }], strike(RED, -44), strike(GOLD, -20, .09), strike(GREEN, 6, .18), strike(BLUE, 30, .27), strike(SHADE, 52, .36)], stay: .8 },
  410: { cast: [["turning-tides/whirlpool", .5, { on: "foe", at: "foot", under: 1, still: .3, pop: .3 }]], release: [["turning-tides/whirlpool", .6, { on: "foe", at: "foot", under: 1, still: .4 }]], life: .4, // 蒼雷海暴
    hit: [["turning-tides/whirlpool", .82, { at: "foot", under: 1, once: 1, pop: 0 }], ["turning-tides/whirlpool-lip", .82, { at: "foot", once: 1, pop: 0 }], strike(BLUE, 0, 0, 1.3), strike(CYAN, -38, .14), strike(BLUE, 36, .26), ["storm-eye/burst", .4, { to: .36, pop: 0 }]], stay: .9 },
  605: { cast: [ring("spores/amber-specks", 1.6, 6, 40, { spin: 3 })], shot: [["spores/amber-cloud", 1.7, { loop: .5, tint: CYAN }], ["kit-bolt/bolt-*", .8, { n: 3, r0: 26, spin: 8, flat: .8, front: 1, tint: GOLD }]], // 電離光粉
    hit: [["spores/amber-cloud", 2.6, { tint: CYAN, once: 1 }], ["spores/amber-cloud", 1.8, { tint: CREAM, once: 1, from: .1 }], ["plasma-globe/burst", .36, { to: .4, pop: 0 }]], stay: .7 },

  // ---- Water ----
  377: { cast: [["great-wave/rise-r", .72, { once: 1, face: 1, at: "foot", f: 20, pop: 0 }]], shot: [["great-wave/roll-r", .86, { face: 1, at: "foot", loop: .4 }]],   // 海臣怒衝
    hit: [["great-wave/crash-r", .9, { once: 1, face: 1, at: "foot", pop: 0 }]], stay: .8 },
  562: { cast: [["great-wave/rise-r", .56, { once: 1, face: 1, at: "foot", f: 20, pop: 0 }]], shot: [["great-wave/roll-r", .66, { face: 1, at: "foot", loop: .4 }]],   // 深鎧怒潮
    hit: [["great-wave/crash-r", .74, { once: 1, face: 1, at: "foot", pop: 0 }], ring("alloy-mill/armor-scale", .8, 5, 84, { turn: 5, to: .5 })], stay: .8 },
  203: { cast: [["ink-core/pool", .3, { once: 1, at: "foot", under: 1, pop: 0 }]], shot: [["ink-core/drop", 2.4, { n: 5, r0: 14, spin: 6, flat: .8, front: 1 }], ["ink-core/pool", .3, { at: "foot", still: .6, under: 1 }]], // 深淵墨潮
    hit: [["ink-core/pool", .62, { once: 1, at: "foot", under: 1, pop: 0 }], ["ink-core/splash", .62, { once: 1, at: "foot", to: .5, pop: 0 }], ring("ink-core/drop", 2, 8, 84, { up: 34, to: .6 })], stay: .9 },
  291: { cast: [["moon-tide/moon", .36, { y: -46, under: 1, still: .05, pop: .2 }]], release: [["moon-tide/moon", .36, { y: -46, under: 1, still: .05 }]],             // 月影水箭
    shot: [["whale-spout/arrow", 1.1, { still: .05, aim: 1, rot: -Math.PI / 2 }], ["shared-ink/drop", 2, { n: 3, f: -34, qs: 12, aim: 1, tint: BLUE }]],
    hit: [["whale-spout/arrow", 1, { once: 1, aim: 1, rot: -Math.PI / 2, f: -14, to: .42, pop: 0 }], ring("shared-ink/drop", 2.4, 8, 84, { up: 20, tint: BLUE, to: .5 })] },
  487: { cast: [["rail-cannon/cannon-0", .56, { once: 1, face: 1, f: 26, y: 6, pop: 0 }]], release: [["rail-cannon/cannon-0", .56, { still: .7, face: 1, f: 26, y: 6 }], ["conch-horn/jet-0", .8, { beam: 1, bare: 1, tile: 50, f: 60, range: 420, loop: .2 }]], life: .7, // 深潮軌道砲
    hit: [["tidal/crown", 1.1, { at: "foot", y: -8, once: 1, to: .44, pop: 0 }], ["storm-eye/burst", .4, { to: .36, pop: 0 }]] },
  558: { cast: [["rime-fangs/rime-flare", .7, { f: 30, loop: .3 }]], release: [["rime-fangs/ray-*", 1.1, { beam: 1, bare: 1, f: 30, range: 420 }], ["rime-fangs/rime-flare", .9, { f: 30, loop: .24 }]], life: .8, // 零度射線
    hit: [["rime-fangs/rime-bloom", .86, { at: "foot", pop: 0 }]], stay: .8 },

  // ---- Ice and steel ----
  479: { cast: [["crystal-hammer/head", .5, { y: -64, turn: -4, still: 0 }]], hit: [["crystal-hammer/head", .74, { fall: 110, land: .12, to: .36, still: 0, y: -10 }], ["crystal-hammer/burst", .5, { from: .12, to: .5, pop: 0 }], ["rime-fangs/rime-bloom", .8, { at: "foot", from: .12, pop: 0 }]], stay: .8 }, // 霜灣戰鎚
  556: { cast: [["ice-salvo/muzzle-flash", 1.2, { n: 3, f: 26, qs: 24, aim: 1 }]], shot: [missiles("ice-salvo", 5, 96)],                                                        // 寒鋼飛彈群
    hit: [rain("ice-salvo", 5, 22), booms(5, 34, 1, { from: .12 }), ["rime-fangs/rime-bloom", .6, { at: "foot", from: .1, pop: 0 }]], stay: .7 },
  383: { cast: [["ball-mould/ball", .5, { y: -52, loop: .4 }]], release: [["ball-mould/ball", .84, { f: 50, loop: .3 }], ["fire-phoenix/flame", 1.5, { n: 3, f: -30, qs: 20, aim: 1 }]], life: .5,        // 巨核猛衝
    hit: [["ball-mould/ball", 1, { to: .14, loop: .3 }], ["ball-mould/burst", .56, { to: .46, pop: 0, from: .06 }], ring("ball-mould/scale", 1.6, 8, 100, { turn: 6 })], stay: .6 },
  385: { cast: [["corona-wheel/wheel-side", .4, { y: -56, loop: .3 }]], shot: [["corona-wheel/wheel-side", .56, { loop: .2 }]],                                                                          // 靈環天輪
    hit: [["corona-wheel/wheel-side", .66, { to: .5, loop: .16 }], ["corona-wheel/burst", .56, { from: .3, pop: 0 }]], stay: .75 },
  416: { cast: [["fire-salvo/muzzle-flash", 1.4, { f: 30, aim: 1 }]], shot: [missiles("fire-salvo", 3, 60)], hit: [rain("fire-salvo", 3, 30), booms(6, 40, 1.7, { from: .12 }), ["fire-salvo/blast-smoke", 1.7, { n: 4, from: .2, r0: 30, r1: 60, up: 40 }], ["forge/coal-scar", 2, { at: "foot", under: 1 }]], stay: .9 }, // 赤鋼轟爆
  419: { cast: [["ice-salvo/muzzle-flash", 1.4, { f: 30, aim: 1 }]], shot: [missiles("ice-salvo", 3, 60), ["silver-moon/slash", .42, { still: .1, face: 1, f: -20 }]],                                     // 蒼鋒轟爆
    hit: [["silver-moon/slash", .62, { once: 1, face: 1, to: .3, pop: 0 }], booms(5, 40, 1.6, { from: .12 }), rain("ice-salvo", 3, 30), ["storm-eye/burst", .5, { to: .4, pop: 0 }]], stay: .8 },
  522: { cast: [["root-hands/splinter", 1.7, { n: 5, r0: 44, spin: 3, y: -56, flat: .4, front: 1, still: .7 }]], hit: [["root-hands/splinter", 1.9, { n: 7, gap: .04, each: .32, fall: 150, land: .14, qs: 15, y: 14, still: .7, pop: 0 }], ["root-hands/splinter", 1.6, { n: 6, gap: .05, each: .32, from: .1, fall: 150, land: .14, qs: 17, y: 30, still: .7, pop: 0 }], ["terrain/clay-clod", .55, { n: 6, gap: .05, from: .16, each: .34, r0: 10, r1: 62, up: 26, flat: .6 }]], stay: .75 }, // 齒木釘雨

  // ---- Light ----
  432: { cast: [["fire-salvo/muzzle-flash", 1.2, { n: 5, f: 24, qs: 22, aim: 1 }]], shot: [missiles("fire-salvo", 9, 150), ["holy-cross/shell", .6, { aim: 1, f: 10 }]],                                  // 旭煌全彈發射
    hit: [rain("fire-salvo", 7, 20), booms(9, 52, 1.5, { gap: .05, from: .12 }), ["holy-cross/burst", .5, { from: .14, to: .56, pop: 0 }]], stay: .9 },
  463: { cast: [["falling-crown/front", .42, { at: "head", y: -30, once: 1, pop: 0 }]], release: [["falling-crown/front", .42, { at: "head", y: -30, still: .5 }], beam(GOLD, 1.9)], life: .8,            // 耀冠王者光
    hit: [["holy-bell/burst", .6, { to: .5, pop: 0 }], ring("shared-ink/twinkle", 1.8, 8, 90, { tint: CREAM })], stay: .6 },
  510: { cast: [["holy-cross/muzzle", 1, { f: 34, aim: 1, once: 1, pop: 0 }]], release: [["holy-cross/shell", .8, { on: "foe", n: 3, gap: .1, each: .3, fall: 260, land: .28, rot: Math.PI / 2, qs: 0 }]], life: .55, // 聖砲天轟
    hit: [["holy-cross/shell", .74, { n: 3, gap: .1, each: .22, fall: 240, land: .18, rot: Math.PI / 2, qs: 34, still: .3, pop: 0 }], ["holy-cross/burst", .62, { from: .16, to: .62, pop: 0 }], booms(5, 42, 1.4, { from: .2 })], stay: .8 },
  599: { cast: [["psion/nova-star", 1.6, { f: 24 }]], shot: [["horn-meteor/star", .72, { aim: 1, rot: -1.05, loop: .3 }], ["shared-ink/twinkle", 1.8, { n: 5, f: -56, qs: 9, aim: 1, tint: CREAM }], ["shared-ink/streak", 2.6, { n: 3, f: -50, qs: 14, aim: 1, tint: CYAN }]], // 彗星光軌
    hit: [["horn-meteor/burst", .46, { to: .46, pop: 0 }], ring("shared-ink/twinkle", 1.8, 9, 92, { tint: CREAM })] },
  612: { cast: [["blades/cut-flash", 1.4, { y: -20, tint: CYAN, still: 0 }]], hit: [["silent-line/line", .7, { once: 1, face: 1, to: .4, pop: 0 }], ["silent-line/line", .54, { once: 1, face: 1, from: .1, to: .5, rot: -.9, pop: 0 }], ["blades/cut-flash", 2.4, { to: .3, tint: CYAN, pop: 0 }]], stay: .6 }, // 青光一閃
  232: { cast: [["holy-bell/bell", .36, { y: -62, still: .2, pop: .2 }]], release: [["holy-bell/bell", .36, { y: -62, still: .5 }], beam(CREAM, 1.5, { y: -30 })], life: .7,                                 // 聖鈴瞳光
    hit: [["psion/eye", 2.2, { at: "head", y: -20, to: .5 }], ["holy-bell/burst", .46, { to: .46, pop: 0 }], ring("holy-bell/chime", 1.2, 6, 80, { up: 20, turn: 3 })] },
  392: { cast: [["star-badge/galaxy", .5, { y: -50, loop: .5 }]], shot: [["star-badge/galaxy", .7, { loop: .3 }]],                                                                                       // 星界侵蝕
    hit: [["nebula-jelly/pool", .44, { at: "foot", under: 1, once: 1, pop: 0 }], ["comet-boar/galaxy", .46, { y: -4, once: 1, pop: 0, from: .06 }], ring("shared-ink/twinkle", 1.6, 9, 14, { r0: 100, spin: 3, tint: PINK })], stay: 1 },

  // ---- Growing things, earth and shadow ----
  36: { cast: [["seeds/soil-sprout", 1.3, { at: "foot", pop: 0 }]], release: [["flight/beak-drill", 1.5, { f: 48, aim: 1, tint: GREEN, loop: .16 }]], life: .5,               // 螺旋芽擊
    hit: [["flight/beak-drill", 1.8, { f: -26, aim: 1, tint: GREEN, loop: .14, to: .42 }], ["foliage/willow", 1.5, { n: 7, r0: 20, r1: 90, spin: 8, flat: .8, front: 1 }]], stay: .6 },
  102: { cast: [["foliage/willow", 1.2, { n: 5, r0: 60, r1: 20, spin: 4, front: 1, flat: .8 }]], release: [["normal-ink/horn", 2.6, { f: 44, aim: 1, tint: GREEN }]], life: .5,                             // 冠角突刺
    hit: [["normal-ink/horn", 3, { to: .24, aim: 1, tint: GREEN, f: -24, go: 170 }], ["seeds/split-pod", 1.4, { to: .4 }], ring("foliage/willow", 1.4, 8, 92, { turn: 5 })] },
  438: { cast: [["spores/amber-specks", 1.8, { n: 6, r0: 60, r1: 10, spin: 4, front: 1, flat: .8 }]], release: [beam(GREEN, 1.5), ["spores/amber-cloud", 1.5, { n: 6, gap: .07, each: .5, path: "go" }]], life: .85, // 綻光花粉砲
    hit: [["petals/flip", 1.3, { n: 8, r0: 14, r1: 90, turn: 4, flat: .8, front: 1 }], ["spores/amber-cloud", 2.6, { once: 1 }]], stay: .7 },
  500: { cast: [["undergrowth/briar-s", 1.3, { at: "foot", once: 1, pop: 0 }]], hit: [["undergrowth/briar-l", 1.3, { at: "foot", n: 5, gap: .04, r0: 52, r1: 52, flat: .4, each: .7, once: 1, pop: 0 }], ["holy-bell/burst", .7, { from: .16, to: .66, pop: 0 }], ring("shared-ink/twinkle", 1.9, 9, 96, { from: .2, up: 24, tint: CREAM })], stay: .95 }, // 棘林聖光爆
  158: { cast: [["crystal-hammer/link", 1.4, { n: 7, r0: 46, spin: 6, flat: .5 }]], release: [["crystal-boulder/boulder-R", .42, { face: 1, loop: .3 }], ["crystal-hammer/link", 1.4, { n: 8, r0: 58, spin: 9, flat: .6 }]], life: .5, // 晶鏈翻滾
    hit: [["crystal-boulder/boulder-R", .5, { face: 1, loop: .2, to: .2 }], ["crystal-boulder/spray", .7, { once: 1, to: .5, pop: 0 }], ring("crystal-hammer/link", 1.5, 7, 96, { turn: 8 }), ring("crystal-boulder/crystal", 1.4, 6, 80, { turn: 6, up: 20 })] },
  459: { cast: [["terrain/fault", 2.2, { at: "foot", under: 1, once: 1 }]], release: [["granite/strata-pillar", .9, { n: 4, gap: .08, each: .5, path: "still", y: 30, pop: .12, open: .12 }]], life: .8,   // 地嘯大崩
    hit: [["granite/strata-pillar", 1.3, { at: "foot", n: 3, gap: .05, qs: 40, y: 8, open: .1, pop: 0, to: .6 }], ["rocks/shale", 1.6, { n: 9, r0: 10, r1: 110, up: 40, turn: 5, flat: .7, front: 1 }], ["granite/salt-dust", 2, { at: "foot", to: .6 }]], stay: .8 },
  42: { cast: [["kit-fist/fist-*", .8, { f: 10, aim: 1, tint: SHADE }]], release: [["kit-fist/fist-*", .95, { f: 26, aim: 1, tint: SHADE }]], life: .4,                                                    // 霧鬃猛擊
    hit: [["kit-fist/punch", 1.25, { to: .36, f: -40, aim: 1, tint: SHADE, pop: .03 }], ["kit-frost/mist-*", 1.2, { at: "foot", tint: 0x7a5aa8 }], ["wraith/talon", 1.6, { n: 6, r0: 20, r1: 84, radial: 1, flat: .8, front: 1, to: .5 }]], stay: .7 },
  473: { cast: [["nocturne/pulse", 1.4, { f: 26, grow: .5 }]], release: [beam(SHADE, 1.9), ["nocturne/pulse", 1.5, { n: 4, gap: .09, each: .4, path: "go" }]], life: .8,                                      // 影脈光砲
    hit: [["nocturne/impact", 2.6, { to: .5, pop: 0 }], ring("nocturne/talons", 1.2, 6, 84, { radial: 1 })], stay: .6 },
  251: { cast: [["flight/takeoff-dust", 1.4, { at: "foot", once: 1 }]], release: [["flight/pinion", 2, { aim: 1, f: 20, loop: .3 }], ["shared-ink/streak", 3, { n: 5, f: -56, qs: 18, aim: 1, tint: CREAM }]], life: .55, // 晨隼俯衝
    hit: [["flight/pinion", 2.5, { aim: 1, f: -30, go: 190, to: .32, loop: .3 }], ["flight/plume-burst", 1.8, { to: .46, pop: 0 }], ["wind/ground-dust-start", 1.1, { at: "foot", once: 1, to: .5 }]] },
  // ---- The youngest partners: small pictures, each its own thing ----
  32: { blow: .66, cast: [["holy-bell/chime", 2.2, { y: -46, still: .3, pop: .2 }]], release: [["holy-bell/chime", 2.2, { y: -46, still: .5 }], ["brass-gong/wave-0", .42, { n: 3, gap: .1, each: .4, path: "go", aim: 1, loop: .2 }]], life: .65, // 清鈴波動
    hit: [["brass-gong/ring", .42, { to: .4, pop: 0 }], ring("holy-bell/chime", 1.4, 6, 70, { up: 18, turn: 3 })] },
  34: { blow: .66, cast: [["water-ball/bubble", 1.4, { f: 24, still: .5, grow: 1.6, tint: 0xffb27a }]], shot: [["water-ball/bubble", 2.8, { still: .55, tint: 0xffb27a }], ["burning-moon/flame", 1.2, { y: 2, loop: .3 }], ["fire-walls/thorn", 1.1, { n: 2, r0: 34, spin: 5, flat: .8, front: 1 }]],         // 焰角泡泡
    hit: [["fire-walls/burst", .36, { to: .42, pop: 0 }], ring("burning-moon/flame", 1.1, 6, 66, { up: 18 }), ring("water-ball/bubble", 1.1, 5, 76, { up: 26, tint: 0xffb27a, from: .06 })] },
  38: { blow: .66, cast: [["moss-trap/puff", .3, { at: "foot", once: 1, pop: 0 }]], release: [["moss-trap/tuft", 1.3, { n: 5, r0: 40, spin: 10, flat: .7, front: 1 }], ["moss-trap/puff", .32, { n: 3, gap: .08, each: .3, path: "still", y: 14 }], ["crescent-horn/horn", .3, { f: 34, face: 1, still: .5 }]], life: .5, // 苔角猛衝
    hit: [["crescent-horn/horn", .4, { face: 1, still: .5, f: -18, go: 130, to: .26 }], ["moss-trap/puff", .5, { once: 1, to: .56, pop: 0 }], ring("moss-trap/tuft", 1.2, 7, 84, { turn: 6, up: 26 })], stay: .6 },
  40: { blow: .66, cast: [["dream-eater/fluff", 1.3, { n: 5, r0: 54, r1: 14, spin: 3, front: 1, flat: .8, tint: CREAM }]], shot: [["dream-eater/fluff", 1.8, { n: 5, r0: 20, spin: 5, flat: .8, front: 1, still: .1, tint: CREAM }], ["light-window/glint", 2, { n: 4, f: -34, qs: 14 }]],         // 聖暉光絮
    hit: [["light-window/burst", .42, { to: .4, pop: 0 }], ring("dream-eater/fluff", 1.6, 8, 78, { up: 22, still: .2, tint: CREAM }), ring("light-window/glint", 1.8, 6, 50, { turn: 3 })], stay: .6 },
  44: { blow: .66, cast: [["shadow-curtain/wisp", 1, { y: -44, loop: .3 }]], shot: [["seeds/seed", 2, { n: 3, r0: 15, spin: 7, flat: .8, front: 1, tint: 0xb08cff }], ["shadow-curtain/wisp", 1, { n: 2, f: -30, qs: 14, loop: .24 }]],                            // 幽豆暗擊
    hit: [["shadow-curtain/burst", .38, { to: .42, pop: 0 }], ring("seeds/split-pod", 1.4, 5, 70, { turn: 6, up: 24, tint: 0xb08cff })] },
  46: { blow: .66, cast: [["flower-wheel/bloom", 1.3, { y: -40, pop: 0 }]], shot: [["lotus-dew/pearl", .52, { still: .6 }], ["petals/flip", 1, { n: 4, f: -34, qs: 11 }]],                                                                                       // 花露彈
    hit: [["lotus-dew/splash", .38, { to: .4, pop: 0 }], ["flower-wheel/bloom", 1.7, { at: "foot", y: -6, to: .56 }], ring("lotus-dew/drop", 2, 7, 74, { up: 28 }), ring("petals/flip", 1, 6, 60, { turn: 4 })], stay: .6 },
  48: { blow: .66, cast: [["water-ball/bubble", 1.2, { n: 3, r0: 26, spin: 5, still: .6 }]], shot: [22, -4, -30, -56].map((f, i) => ["water-ball/bubble", 2.2 - i * .25, { f, q: i % 2 ? 7 : -7, still: .7 }]),                                                                                             // 潮泡連珠
    hit: [["water-ball/burst", .34, { to: .3, pop: 0 }], ["water-ball/bubble", 1.7, { n: 6, gap: .06, each: .26, r0: 34, r1: 44, phase: .6, flat: .8, front: 1 }], ["water-ball/ripple", .5, { at: "foot", under: 1, once: 1, pop: 0 }]], stay: .65 },
  50: { blow: .66, cast: [["forge/ember", 1.3, { y: -40, loop: .3 }]], shot: [["forge/cinder-orb", 1.7, { loop: .24 }], ["fire-phoenix/flame", .9, { n: 3, f: -30, qs: 12, aim: 1 }]],                                                                                // 熾芯火球
    hit: [["burning-moon/burst", .34, { to: .42, pop: 0 }], ["forge/ember", 1.7, { at: "foot", loop: .3 }], ring("fire-phoenix/ember", 1.6, 8, 76, { up: 22 })] },
  52: { blow: .66, cast: [["star-bear/star", 1.5, { y: -42, loop: .5 }]], shot: [["water-ball/bubble", 2.6, { still: .6, tint: PINK }], ["star-bear/star", 1.2, { loop: .5 }]],                                                                                    // 星糯泡泡
    hit: [["star-bear/burst", .36, { to: .44, pop: 0 }], ring("star-bear/star", 1.5, 7, 78, { up: 24, turn: 3 }), ring("water-ball/bubble", 1, 5, 54, { up: 20, tint: PINK })] },
  54: { blow: .66, cast: [["fire-walls/thorn", 1.4, { n: 2, r0: 26, spin: 6, y: -34 }]], shot: [["burning-moon/burst", .17, { still: .06 }], ["fire-walls/thorn", 1.7, { n: 5, r0: 28, spin: 7, radial: 1 }], ["burning-moon/flame", 1, { n: 3, f: -36, qs: 12 }]],                      // 焰角火球
    hit: [["fire-walls/burst", .44, { to: .42, pop: 0 }], ring("fire-walls/thorn", 1.7, 7, 90, { radial: 1 }), ring("burning-moon/flame", 1.1, 6, 58, { up: 26, from: .06 })] },
  56: { blow: .66, cast: [["low-sun/sun", .22, { y: -42, loop: .4, pop: .3 }]], shot: [["low-sun/sun", .24, { loop: .4 }], ["low-sun/ray", 1.1, { n: 6, r0: 40, spin: 4, radial: 1 }]],                                                                         // 曉暉光珠
    hit: [["low-sun/blast", .32, { to: .44, pop: 0 }], ring("low-sun/ray", 1.4, 8, 82, { radial: 1, from: .06 }), ring("light-window/glint", 1.8, 6, 54, { up: 16, tint: GOLD })] },
  58: { blow: .66, cast: [["moon-phases/sliver", 1.8, { y: -44, still: .2 }]], release: [["silver-moon/veil", .5, { on: "foe", at: "head", y: -34, still: .4, pop: .2 }]], life: .4,                                                                           // 朔月紗幕
    hit: [["shadow-curtain/curtain", .4, { still: .52, y: -8, to: .46, pop: .1 }], ["moon-phases/sliver", 1.6, { n: 6, r0: 20, r1: 74, turn: 5, flat: .7, front: 1, from: .1 }], ["silver-moon/veil", .56, { at: "foot", under: 1, still: .4 }]], stay: .7 }
});

/** The species that cast them: their sheets are loaded before the fight, or the first cast would miss its show. */
export const AUTO_MOVE_SHOW_CASTERS = Object.freeze({
  267: 118, 543: 208, 516: 199, 546: 209, 571: 217, 312: 134, 315: 135, 352: 147, 364: 151, 368: 152, 374: 154, 410: 166,
  605: 234, 377: 155, 562: 214, 203: 91, 291: 126, 487: 190, 558: 213, 479: 187, 556: 212, 383: 157, 385: 158, 416: 168,
  419: 169, 522: 201, 432: 173, 463: 182, 510: 197, 599: 232, 612: 236, 232: 103, 392: 160, 36: 22, 102: 63, 438: 175,
  500: 194, 158: 72, 459: 181, 42: 25, 473: 185, 251: 112,
  32: 20, 34: 21, 38: 23, 40: 24, 44: 26, 46: 27, 48: 28, 50: 29, 52: 30, 54: 31, 56: 32, 58: 33
});
